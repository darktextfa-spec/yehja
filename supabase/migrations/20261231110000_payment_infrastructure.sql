-- 20261231110000_payment_infrastructure.sql
-- Server-side payment infrastructure for DigiPay / SnappPay / TorobPay.
-- Local review only; NOT executed on Staging or Production by this change.
--
-- Canonical internal money unit: Toman (IRT), integer — matches yehja_orders.total_amount.
-- Provider-facing amounts are stored separately in Rial (IRR) = Toman x 10 exactly.
-- Toman and Rial are never treated as interchangeable; conversion is explicit bigint math.
--
-- Provider configuration reuses public.yehja_service_configs (Phase 1) instead of a
-- duplicate payment_providers table; this migration only adds the missing columns.

-- =====================================================================
-- 1) Extend provider configuration (payment_providers equivalent)
-- =====================================================================
ALTER TABLE public.yehja_service_configs
  ADD COLUMN IF NOT EXISTS customer_visible boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS contract_status text NOT NULL DEFAULT 'pending'
    CHECK (contract_status IN ('pending', 'verified', 'blocked')),
  ADD COLUMN IF NOT EXISTS contract_confirmed_at timestamptz,
  ADD COLUMN IF NOT EXISTS ip_whitelisted boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.yehja_service_configs.customer_visible IS 'نمایش در تسویه برای مشتری؛ جدا از enabled. فقط وقتی customerAvailable سرور درست است در دسترس قرار می‌گیرد.';
COMMENT ON COLUMN public.yehja_service_configs.contract_status IS 'وضعیت قرارداد رسمی API: pending (پیش‌فرض)، verified (مستند رسمی تأیید شده)، blocked (مستند رسمی در دسترس نیست).';
COMMENT ON COLUMN public.yehja_service_configs.ip_whitelisted IS 'تأیید مالک که IP خروجی سرور نزد ارائه‌دهنده whitelist شده است (SnappPay/TorobPay).';

-- =====================================================================
-- 2) Payment transactions
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.yehja_payment_transactions (
  id text PRIMARY KEY,
  order_id text NOT NULL REFERENCES public.yehja_orders(id) ON DELETE RESTRICT,
  user_id text NOT NULL,
  provider_key text NOT NULL CHECK (provider_key IN ('digipay', 'snappay', 'torobpay')),
  environment text NOT NULL CHECK (environment IN ('sandbox', 'live')),
  status text NOT NULL DEFAULT 'created' CHECK (status IN (
    'created', 'eligibility_pending', 'eligibility_approved', 'payment_requested',
    'redirect_pending', 'callback_received', 'verification_pending', 'verified',
    'settlement_pending', 'settled', 'failed', 'cancel_pending', 'cancelled',
    'refund_pending', 'partially_refunded', 'refunded', 'expired', 'reconciliation_required'
  )),
  -- Canonical internal amount (Toman/IRT integer, authoritative, from the order row).
  amount bigint NOT NULL CHECK (amount > 0),
  currency text NOT NULL DEFAULT 'IRT' CHECK (currency = 'IRT'),
  -- Provider-facing amount (Rial/IRR integer) actually sent to the provider.
  provider_amount bigint NOT NULL CHECK (provider_amount > 0),
  provider_currency text NOT NULL DEFAULT 'IRR' CHECK (provider_currency = 'IRR'),
  merchant_reference text NOT NULL,
  idempotency_key text NOT NULL UNIQUE,
  provider_transaction_id text,
  provider_payment_token text,
  provider_reference text,
  redirect_url text,
  purchase_type text,
  callback_received_at timestamptz,
  verified_at timestamptz,
  settled_at timestamptz,
  failure_code text,
  safe_failure_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT yehja_payment_tx_merchant_ref_unique UNIQUE (provider_key, merchant_reference)
);

CREATE UNIQUE INDEX IF NOT EXISTS yehja_payment_tx_provider_txn_unique
  ON public.yehja_payment_transactions (provider_key, provider_transaction_id)
  WHERE provider_transaction_id IS NOT NULL;
-- N-1: database-enforced reservation — at most one in-flight payment attempt
-- per (order, provider). The row is inserted (and this index is claimed)
-- BEFORE any eligibility/provider network call, so two concurrent
-- payment_create requests with different idempotency keys can never mint two
-- provider tickets. A slot is released only by a definitive transition to a
-- non-reserved status (failed/cancelled/expired, or a settled/refund outcome),
-- so legitimate retries after a definitively failed/cancelled attempt remain
-- possible and no future attempt is permanently blocked.
-- single predicate covering BOTH in-flight statuses and uncertain creations:
-- an uncertain provider creation may already hold a ticket at the provider,
-- so it keeps the reservation until reconciliation resolves it (distinct
-- failure_code so other reconciliation_required reasons do not block a fresh
-- attempt). One index is essential: separate partial indexes would not
-- conflict with each other across the active -> uncertain transition.
CREATE UNIQUE INDEX IF NOT EXISTS yehja_payment_tx_order_provider_active_unique
  ON public.yehja_payment_transactions (order_id, provider_key)
  WHERE status IN ('created', 'eligibility_pending', 'eligibility_approved', 'payment_requested',
    'redirect_pending', 'callback_received', 'verification_pending', 'verified',
    'settlement_pending', 'refund_pending')
    OR (status = 'reconciliation_required' AND failure_code = 'PAYMENT_CREATE_UNCERTAIN');
CREATE INDEX IF NOT EXISTS yehja_payment_tx_order_idx ON public.yehja_payment_transactions (order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS yehja_payment_tx_status_idx ON public.yehja_payment_transactions (status, created_at DESC);

COMMENT ON TABLE public.yehja_payment_transactions IS 'تراکنش‌های پرداخت اقساطی/درگاهی؛ وضعیت مالی فقط با تأیید سروربه‌سرور ارائه‌دهنده تغییر می‌کند. دسترسی فقط service_role از admin-api.';
COMMENT ON COLUMN public.yehja_payment_transactions.amount IS 'مبلغ قطعی سفارش به تومان (عدد صحیح) — کانونیکال داخلی، از total_amount سفارش.';
COMMENT ON COLUMN public.yehja_payment_transactions.provider_amount IS 'مبلغ ارسالی به ارائه‌دهنده به ریال = amount × ۱۰ (bigint دقیق).';

-- =====================================================================
-- 3) Payment events (idempotent callback/event log; payload stored as hash only)
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.yehja_payment_events (
  id text PRIMARY KEY,
  transaction_id text NOT NULL REFERENCES public.yehja_payment_transactions(id) ON DELETE CASCADE,
  provider_key text NOT NULL,
  event_type text NOT NULL,
  event_reference text,
  payload_hash text NOT NULL,
  safe_payload_metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(safe_payload_metadata) = 'object'),
  processing_status text NOT NULL DEFAULT 'received'
    CHECK (processing_status IN ('received', 'processed', 'duplicate', 'failed')),
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS yehja_payment_events_dedupe_unique
  ON public.yehja_payment_events (transaction_id, event_type, payload_hash);
CREATE INDEX IF NOT EXISTS yehja_payment_events_tx_idx ON public.yehja_payment_events (transaction_id, received_at DESC);

COMMENT ON TABLE public.yehja_payment_events IS 'رویدادهای پرداخت (callback و…)؛ payload خام ذخیره نمی‌شود، فقط hash و فراداده امن. dedupe با unique روی (transaction_id,event_type,payload_hash).';

-- =====================================================================
-- 4) Payment refunds
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.yehja_payment_refunds (
  id text PRIMARY KEY,
  transaction_id text NOT NULL REFERENCES public.yehja_payment_transactions(id) ON DELETE RESTRICT,
  order_id text NOT NULL REFERENCES public.yehja_orders(id) ON DELETE RESTRICT,
  provider_key text NOT NULL CHECK (provider_key IN ('digipay', 'snappay', 'torobpay')),
  refund_reference text NOT NULL,
  idempotency_key text NOT NULL UNIQUE,
  amount bigint NOT NULL CHECK (amount > 0),
  currency text NOT NULL DEFAULT 'IRT' CHECK (currency = 'IRT'),
  provider_amount bigint NOT NULL CHECK (provider_amount > 0),
  provider_currency text NOT NULL DEFAULT 'IRR' CHECK (provider_currency = 'IRR'),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'succeeded', 'failed', 'reconciliation_required')),
  provider_reference text,
  safe_failure_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT yehja_payment_refunds_ref_unique UNIQUE (provider_key, refund_reference)
);

CREATE INDEX IF NOT EXISTS yehja_payment_refunds_tx_idx ON public.yehja_payment_refunds (transaction_id, created_at DESC);

COMMENT ON TABLE public.yehja_payment_refunds IS 'عودت‌های پرداخت؛ ثبت درخواست ≠ انجام قطعی (وضعیت با Inquiry ارائه‌دهنده نهایی می‌شود). مبلغ هرگز از سقف قابل‌عودت بیشتر نمی‌شود.';

-- =====================================================================
-- 5) RLS: no public access; service_role (admin-api) only
-- =====================================================================
ALTER TABLE public.yehja_payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yehja_payment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yehja_payment_refunds ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.yehja_payment_transactions, public.yehja_payment_events, public.yehja_payment_refunds
  FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.yehja_payment_transactions TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.yehja_payment_events TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.yehja_payment_refunds TO service_role;

DO $$
DECLARE
  v_disabled text[];
BEGIN
  SELECT array_agg(c.relname) INTO v_disabled
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname IN ('yehja_payment_transactions', 'yehja_payment_events', 'yehja_payment_refunds', 'yehja_service_configs')
    AND c.relrowsecurity = false;
  IF v_disabled IS NOT NULL THEN
    RAISE EXCEPTION 'migration aborted: RLS not enabled on: %', array_to_string(v_disabled, ', ');
  END IF;
END $$;

-- =====================================================================
-- 6) Transactional helpers (service_role only)
-- =====================================================================
-- Finalize an order as paid exactly once. Locks the order row; a duplicate callback
-- returns {already:true} without side effects; a different payer raises P0031.
-- Defense in depth: the transaction row is locked and cross-checked against the
-- order/provider inside the same transaction before any write (P0033 unknown
-- transaction, P0034 transaction/order mismatch, P0035 transaction not verified).
CREATE OR REPLACE FUNCTION public.yehja_payment_finalize_order(
  p_order_id text,
  p_provider_key text,
  p_transaction_id text,
  p_provider_ref text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $func$
DECLARE
  v_order public.yehja_orders%ROWTYPE;
  v_tx public.yehja_payment_transactions%ROWTYPE;
BEGIN
  IF length(coalesce(p_order_id, '')) = 0 OR p_provider_key NOT IN ('digipay', 'snappay', 'torobpay') OR length(coalesce(p_transaction_id, '')) = 0 THEN
    RAISE EXCEPTION 'invalid finalize arguments' USING errcode = '22023';
  END IF;

  SELECT * INTO v_order FROM public.yehja_orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'order not found' USING errcode = 'P0030';
  END IF;

  -- Cross-check inside the same locking boundary: the transaction must exist,
  -- belong to this order and provider, and already be server-verified.
  SELECT * INTO v_tx FROM public.yehja_payment_transactions WHERE id = p_transaction_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'payment transaction not found' USING errcode = 'P0033';
  END IF;
  IF v_tx.order_id <> p_order_id OR v_tx.provider_key <> p_provider_key THEN
    RAISE EXCEPTION 'payment transaction does not belong to order/provider' USING errcode = 'P0034';
  END IF;
  IF v_tx.status NOT IN ('verified', 'settlement_pending', 'settled') THEN
    RAISE EXCEPTION 'payment transaction is not verified' USING errcode = 'P0035';
  END IF;

  IF coalesce(v_order.payment_status, '') = 'paid' THEN
    IF coalesce(v_order.payment_provider, '') = p_provider_key THEN
      RETURN jsonb_build_object('finalized', false, 'already', true, 'order_id', p_order_id);
    END IF;
    RAISE EXCEPTION 'order already paid by another provider' USING errcode = 'P0031';
  END IF;

  UPDATE public.yehja_orders
  SET payment_status = 'paid',
      payment_provider = p_provider_key,
      status = CASE WHEN coalesce(status, 'pending') = 'pending' THEN 'paid' ELSE status END,
      data = CASE
        WHEN p_provider_ref IS NOT NULL THEN coalesce(data, '{}'::jsonb) || jsonb_build_object('paymentReference', p_provider_ref, 'paymentTransactionId', p_transaction_id)
        ELSE coalesce(data, '{}'::jsonb) || jsonb_build_object('paymentTransactionId', p_transaction_id)
      END,
      updated_at = now()
  WHERE id = p_order_id;

  RETURN jsonb_build_object('finalized', true, 'already', false, 'order_id', p_order_id);
END
$func$;

-- Guarded payment-transaction status transition. Raises P0032 when the current status
-- is not in the expected set (prevents duplicate/racy transitions and double effects).
CREATE OR REPLACE FUNCTION public.yehja_payment_set_status(
  p_transaction_id text,
  p_expected_statuses text[],
  p_new_status text,
  p_failure_code text DEFAULT NULL,
  p_safe_message text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $func$
DECLARE
  v_tx public.yehja_payment_transactions%ROWTYPE;
BEGIN
  IF length(coalesce(p_transaction_id, '')) = 0 OR p_new_status IS NULL OR coalesce(array_length(p_expected_statuses, 1), 0) = 0 THEN
    RAISE EXCEPTION 'invalid transition arguments' USING errcode = '22023';
  END IF;

  SELECT * INTO v_tx FROM public.yehja_payment_transactions WHERE id = p_transaction_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'payment transaction not found' USING errcode = 'P0033';
  END IF;
  IF v_tx.status <> ALL (p_expected_statuses) THEN
    RAISE EXCEPTION 'unexpected payment status % (expected one of %)', v_tx.status, p_expected_statuses USING errcode = 'P0032';
  END IF;

  UPDATE public.yehja_payment_transactions
  SET status = p_new_status,
      failure_code = CASE WHEN p_new_status IN ('failed', 'reconciliation_required', 'cancelled') THEN p_failure_code ELSE failure_code END,
      safe_failure_message = CASE WHEN p_new_status IN ('failed', 'reconciliation_required', 'cancelled') THEN p_safe_message ELSE safe_failure_message END,
      verified_at = CASE WHEN p_new_status = 'verified' THEN now() ELSE verified_at END,
      settled_at = CASE WHEN p_new_status = 'settled' THEN now() ELSE settled_at END,
      updated_at = now()
  WHERE id = p_transaction_id;

  RETURN jsonb_build_object('transaction_id', p_transaction_id, 'status', p_new_status);
END
$func$;

REVOKE ALL ON FUNCTION public.yehja_payment_finalize_order(text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.yehja_payment_set_status(text, text[], text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.yehja_payment_finalize_order(text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.yehja_payment_set_status(text, text[], text, text, text) TO service_role;

COMMENT ON FUNCTION public.yehja_payment_finalize_order IS 'نهایی‌سازی پرداخت سفارش دقیقاً یک‌بار با قفل ردیف؛ callback تکراری بی‌اثر است.';
COMMENT ON FUNCTION public.yehja_payment_set_status IS 'تغییر وضعیت محافظت‌شده تراکنش پرداخت؛ وضعیت غیرمنتظره ⇒ P0032.';

-- Rollback (manual, only if the owner explicitly removes payment infrastructure):
-- DROP FUNCTION IF EXISTS public.yehja_payment_set_status(text, text[], text, text, text);
-- DROP FUNCTION IF EXISTS public.yehja_payment_finalize_order(text, text, text, text);
-- DROP TABLE IF EXISTS public.yehja_payment_refunds, public.yehja_payment_events, public.yehja_payment_transactions;
-- ALTER TABLE public.yehja_service_configs DROP COLUMN customer_visible, DROP COLUMN contract_status,
--   DROP COLUMN contract_confirmed_at, DROP COLUMN ip_whitelisted;
