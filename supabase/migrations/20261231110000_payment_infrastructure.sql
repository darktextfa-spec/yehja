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

-- A2: payment-creation lease (one authorized worker at a time; see the
-- claim RPCs in section 6). Null when no worker currently owns creation.
ALTER TABLE public.yehja_payment_transactions
  ADD COLUMN IF NOT EXISTS lease_token text,
  ADD COLUMN IF NOT EXISTS lease_expires_at timestamptz;

-- F-A2-1: durable provider-call intent. Recorded by the lease owner (via
-- yehja_payment_record_call_intent) immediately before ANY provider network
-- activity (including OAuth/token acquisition). Once recorded, no other
-- worker may issue a provider request for this transaction: a reclaim
-- attempt returns an ambiguous result (no lease granted) and routes the transaction to
-- reconciliation_required/PAYMENT_CREATE_UNCERTAIN instead of blindly
-- creating a second ticket. At most one external create request can ever
-- be issued per transaction; its outcome is either persisted by its owner
-- or reconciled under the same merchant_reference.
ALTER TABLE public.yehja_payment_transactions
  ADD COLUMN IF NOT EXISTS provider_call_intent_token text,
  ADD COLUMN IF NOT EXISTS provider_call_intended_at timestamptz;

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
-- so it keeps the reservation until reconciliation resolves it (uncertain
-- failure codes match LIKE '%UNCERTAIN%', so other reconciliation_required
-- reasons do not block a fresh
-- attempt). One index is essential: separate partial indexes would not
-- conflict with each other across the active -> uncertain transition.
CREATE UNIQUE INDEX IF NOT EXISTS yehja_payment_tx_order_provider_active_unique
  ON public.yehja_payment_transactions (order_id, provider_key)
  WHERE status IN ('created', 'eligibility_pending', 'eligibility_approved', 'payment_requested',
    'redirect_pending', 'callback_received', 'verification_pending', 'verified', 'cancel_pending',
    'settlement_pending', 'refund_pending')
    OR (status = 'reconciliation_required' AND failure_code LIKE '%UNCERTAIN%');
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


-- A2: payment-creation lease. Exactly one worker may drive a reserved
-- transaction into (and through) a provider ticket call at a time. The claim
-- is acquired for a bounded lease with compare-and-set semantics inside the
-- row lock: a paused worker whose lease expired and was reclaimed by another
-- worker can neither persist its provider result nor transition the
-- transaction (P0036 lease held by another worker, P0037 lease lost/expired).
CREATE OR REPLACE FUNCTION public.yehja_payment_claim_creation(
  p_transaction_id text,
  p_expected_statuses text[],
  p_new_status text,
  p_claim_token text,
  p_lease_seconds integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $func$
DECLARE
  v_tx public.yehja_payment_transactions%ROWTYPE;
BEGIN
  IF length(coalesce(p_transaction_id, '')) = 0 OR p_new_status IS NULL OR coalesce(array_length(p_expected_statuses, 1), 0) = 0
    OR length(coalesce(p_claim_token, '')) = 0 OR p_lease_seconds IS NULL OR p_lease_seconds < 1 OR p_lease_seconds > 3600 THEN
    RAISE EXCEPTION 'invalid claim arguments' USING errcode = '22023';
  END IF;

  SELECT * INTO v_tx FROM public.yehja_payment_transactions WHERE id = p_transaction_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'payment transaction not found' USING errcode = 'P0033';
  END IF;
  IF v_tx.status <> ALL (p_expected_statuses) THEN
    RAISE EXCEPTION 'unexpected payment status % (expected one of %)', v_tx.status, p_expected_statuses USING errcode = 'P0032';
  END IF;
  IF v_tx.lease_token IS NOT NULL AND v_tx.lease_token <> p_claim_token AND v_tx.lease_expires_at > clock_timestamp() THEN
    RAISE EXCEPTION 'payment creation lease held by another worker' USING errcode = 'P0036';
  END IF;
  -- F-A2-1: a previous worker durably recorded provider-call intent but its
  -- result was never persisted. It may already have reached the provider, so
  -- this worker must not issue a second external request: route the
  -- transaction to reconciliation (same merchant_reference retained) and
  -- return an ambiguous result WITHOUT granting a lease. (Returning, rather
  -- than raising, is essential: an exception would roll back the routing
  -- transition above.) Same-token reclaim (the intent owner itself
  -- renewing) is unaffected. External exactly-once still cannot be
  -- guaranteed against a crash after provider success; that window is
  -- contained here as uncertain creation, never a blind second ticket.
  IF v_tx.provider_call_intent_token IS NOT NULL AND v_tx.provider_call_intent_token <> p_claim_token THEN
    UPDATE public.yehja_payment_transactions
    SET status = 'reconciliation_required',
        failure_code = 'PAYMENT_CREATE_UNCERTAIN',
        safe_failure_message = 'نتیجهٔ ساخت پرداخت نزد ارائه‌دهنده نامشخص است؛ پرداخت تکراری ساخته نشد.',
        lease_token = NULL,
        lease_expires_at = NULL,
        provider_call_intent_token = NULL,
        provider_call_intended_at = NULL,
        updated_at = clock_timestamp()
    WHERE id = p_transaction_id;
    RETURN jsonb_build_object('transaction_id', p_transaction_id, 'status', 'reconciliation_required', 'failure_code', 'PAYMENT_CREATE_UNCERTAIN', 'ambiguous', true);
  END IF;

  UPDATE public.yehja_payment_transactions
  SET status = p_new_status,
      lease_token = p_claim_token,
      lease_expires_at = clock_timestamp() + make_interval(secs => p_lease_seconds),
      updated_at = clock_timestamp()
  WHERE id = p_transaction_id;

  RETURN jsonb_build_object('transaction_id', p_transaction_id, 'status', p_new_status, 'lease_token', p_claim_token,
    'lease_expires_at', clock_timestamp() + make_interval(secs => p_lease_seconds));
END
$func$;

-- Lease-guarded variant of yehja_payment_set_status: the caller must still
-- own a live lease. On terminal-for-creation states the lease is released.
CREATE OR REPLACE FUNCTION public.yehja_payment_set_status_with_lease(
  p_transaction_id text,
  p_expected_statuses text[],
  p_new_status text,
  p_failure_code text DEFAULT NULL,
  p_safe_message text DEFAULT NULL,
  p_claim_token text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $func$
DECLARE
  v_tx public.yehja_payment_transactions%ROWTYPE;
BEGIN
  IF length(coalesce(p_transaction_id, '')) = 0 OR p_new_status IS NULL OR coalesce(array_length(p_expected_statuses, 1), 0) = 0 OR length(coalesce(p_claim_token, '')) = 0 THEN
    RAISE EXCEPTION 'invalid transition arguments' USING errcode = '22023';
  END IF;

  SELECT * INTO v_tx FROM public.yehja_payment_transactions WHERE id = p_transaction_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'payment transaction not found' USING errcode = 'P0033';
  END IF;
  IF v_tx.status <> ALL (p_expected_statuses) THEN
    RAISE EXCEPTION 'unexpected payment status % (expected one of %)', v_tx.status, p_expected_statuses USING errcode = 'P0032';
  END IF;
  IF v_tx.lease_token IS NULL OR v_tx.lease_token <> p_claim_token OR v_tx.lease_expires_at IS NULL OR v_tx.lease_expires_at <= clock_timestamp() THEN
    RAISE EXCEPTION 'payment creation lease lost or expired' USING errcode = 'P0037';
  END IF;

  UPDATE public.yehja_payment_transactions
  SET status = p_new_status,
      failure_code = CASE WHEN p_new_status IN ('failed', 'reconciliation_required', 'cancelled') THEN p_failure_code ELSE failure_code END,
      safe_failure_message = CASE WHEN p_new_status IN ('failed', 'reconciliation_required', 'cancelled') THEN p_safe_message ELSE safe_failure_message END,
      verified_at = CASE WHEN p_new_status = 'verified' THEN now() ELSE verified_at END,
      settled_at = CASE WHEN p_new_status = 'settled' THEN now() ELSE settled_at END,
      lease_token = CASE WHEN p_new_status IN ('redirect_pending', 'failed', 'reconciliation_required', 'cancelled') THEN NULL ELSE lease_token END,
      lease_expires_at = CASE WHEN p_new_status IN ('redirect_pending', 'failed', 'reconciliation_required', 'cancelled') THEN NULL ELSE lease_expires_at END,
      provider_call_intent_token = CASE WHEN p_new_status IN ('redirect_pending', 'failed', 'reconciliation_required', 'cancelled') THEN NULL ELSE provider_call_intent_token END,
      provider_call_intended_at = CASE WHEN p_new_status IN ('redirect_pending', 'failed', 'reconciliation_required', 'cancelled') THEN NULL ELSE provider_call_intended_at END,
      updated_at = clock_timestamp()
  WHERE id = p_transaction_id;

  RETURN jsonb_build_object('transaction_id', p_transaction_id, 'status', p_new_status);
END
$func$;

-- Persist a created provider ticket ONLY for the current lease owner while
-- the transaction is still in the claimed state. A stale worker that lost
-- its lease (or whose transaction was completed by the new owner) is
-- rejected with P0037 and can never overwrite the newer result.
CREATE OR REPLACE FUNCTION public.yehja_payment_persist_ticket(
  p_transaction_id text,
  p_claim_token text,
  p_provider_payment_token text,
  p_provider_transaction_id text,
  p_redirect_url text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $func$
DECLARE
  v_tx public.yehja_payment_transactions%ROWTYPE;
BEGIN
  IF length(coalesce(p_transaction_id, '')) = 0 OR length(coalesce(p_claim_token, '')) = 0 OR length(coalesce(p_redirect_url, '')) = 0 THEN
    RAISE EXCEPTION 'invalid persist arguments' USING errcode = '22023';
  END IF;

  SELECT * INTO v_tx FROM public.yehja_payment_transactions WHERE id = p_transaction_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'payment transaction not found' USING errcode = 'P0033';
  END IF;
  IF v_tx.status <> 'payment_requested' OR v_tx.lease_token IS NULL OR v_tx.lease_token <> p_claim_token OR v_tx.lease_expires_at IS NULL OR v_tx.lease_expires_at <= clock_timestamp() THEN
    RAISE EXCEPTION 'payment creation lease lost or transaction not in claimed state' USING errcode = 'P0037';
  END IF;

  UPDATE public.yehja_payment_transactions
  SET provider_payment_token = p_provider_payment_token,
      provider_transaction_id = p_provider_transaction_id,
      redirect_url = p_redirect_url,
      provider_call_intent_token = NULL,
      provider_call_intended_at = NULL,
      updated_at = clock_timestamp()
  WHERE id = p_transaction_id;

  RETURN jsonb_build_object('transaction_id', p_transaction_id, 'status', v_tx.status);
END
$func$;


-- F-A2-1: durably record that the current lease owner is about to perform
-- provider network activity (OAuth/token acquisition and ticket creation).
-- Atomic under the row lock: the caller must still own a live lease in
-- payment_requested. Only the first intent is recorded (same-token calls
-- are idempotent); once recorded, claim_creation refuses any other worker
-- (ambiguous result -> reconciliation) so at most one external create request can ever
-- be issued for this transaction. Cleared when the ticket is persisted or
-- the creation reaches a lease-terminal state.
CREATE OR REPLACE FUNCTION public.yehja_payment_record_call_intent(
  p_transaction_id text,
  p_claim_token text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $func$
DECLARE
  v_tx public.yehja_payment_transactions%ROWTYPE;
BEGIN
  IF length(coalesce(p_transaction_id, '')) = 0 OR length(coalesce(p_claim_token, '')) = 0 THEN
    RAISE EXCEPTION 'invalid intent arguments' USING errcode = '22023';
  END IF;

  SELECT * INTO v_tx FROM public.yehja_payment_transactions WHERE id = p_transaction_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'payment transaction not found' USING errcode = 'P0033';
  END IF;
  IF v_tx.status <> 'payment_requested' OR v_tx.lease_token IS NULL OR v_tx.lease_token <> p_claim_token OR v_tx.lease_expires_at IS NULL OR v_tx.lease_expires_at <= clock_timestamp() THEN
    RAISE EXCEPTION 'payment creation lease lost or transaction not in claimed state' USING errcode = 'P0037';
  END IF;
  IF v_tx.provider_call_intent_token IS NOT NULL AND v_tx.provider_call_intent_token <> p_claim_token THEN
    RAISE EXCEPTION 'provider call intent already recorded by another worker' USING errcode = 'P0038';
  END IF;

  UPDATE public.yehja_payment_transactions
  SET provider_call_intent_token = coalesce(provider_call_intent_token, p_claim_token),
      provider_call_intended_at = coalesce(provider_call_intended_at, clock_timestamp()),
      updated_at = clock_timestamp()
  WHERE id = p_transaction_id;

  RETURN jsonb_build_object('transaction_id', p_transaction_id, 'status', v_tx.status, 'intent_recorded', true);
END
$func$;

REVOKE ALL ON FUNCTION public.yehja_payment_record_call_intent(text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.yehja_payment_claim_creation(text, text[], text, text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.yehja_payment_set_status_with_lease(text, text[], text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.yehja_payment_persist_ticket(text, text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.yehja_payment_finalize_order(text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.yehja_payment_set_status(text, text[], text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.yehja_payment_finalize_order(text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.yehja_payment_set_status(text, text[], text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.yehja_payment_claim_creation(text, text[], text, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.yehja_payment_record_call_intent(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.yehja_payment_set_status_with_lease(text, text[], text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.yehja_payment_persist_ticket(text, text, text, text, text) TO service_role;

COMMENT ON FUNCTION public.yehja_payment_finalize_order IS 'نهایی‌سازی پرداخت سفارش دقیقاً یک‌بار با قفل ردیف؛ callback تکراری بی‌اثر است.';
COMMENT ON FUNCTION public.yehja_payment_set_status IS 'تغییر وضعیت محافظت‌شده تراکنش پرداخت؛ وضعیت غیرمنتظره ⇒ P0032.';

-- Rollback (manual, only if the owner explicitly removes payment infrastructure):
-- DROP FUNCTION IF EXISTS public.yehja_payment_set_status(text, text[], text, text, text);
-- DROP FUNCTION IF EXISTS public.yehja_payment_finalize_order(text, text, text, text);
-- DROP TABLE IF EXISTS public.yehja_payment_refunds, public.yehja_payment_events, public.yehja_payment_transactions;
-- ALTER TABLE public.yehja_service_configs DROP COLUMN customer_visible, DROP COLUMN contract_status,
--   DROP COLUMN contract_confirmed_at, DROP COLUMN ip_whitelisted;
