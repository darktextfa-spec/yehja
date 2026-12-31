-- 20261231100000_service_management.sql
-- Phase 1 owner service-management foundation.
-- Local review only; NOT executed on Staging or Production by this change.
--
-- Purpose:
--   persisted, owner-managed service/provider state without storing secret values in
--   ordinary JSON. Secret values remain only in yehja_secrets / Edge Function env.
--   This table stores non-secret metadata and status only.
--
-- Security:
--   RLS enabled, no public/anon/authenticated policies. Only service_role (used by
--   admin-api after server-side owner authorization) can read/write via PostgREST.
--   Browser clients never access this table directly.

CREATE TABLE IF NOT EXISTS public.yehja_service_configs (
  provider_id text PRIMARY KEY,
  kind text NOT NULL,
  mode text NOT NULL DEFAULT 'sandbox' CHECK (mode IN ('sandbox', 'live')),
  enabled boolean NOT NULL DEFAULT false,
  commercial_status text NOT NULL DEFAULT 'not_active'
    CHECK (commercial_status IN ('not_active', 'pending', 'active', 'suspended')),
  verification_status text NOT NULL DEFAULT 'unverified'
    CHECK (verification_status IN ('unverified', 'config_checked', 'sandbox_verified', 'live_verified', 'failed')),
  verification_mode text CHECK (verification_mode IS NULL OR verification_mode IN ('sandbox', 'live')),
  last_verified_at timestamptz,
  last_verification_result text,
  last_error_summary text,
  config_data jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(config_data) = 'object'),
  updated_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.yehja_service_configs IS 'تنظیمات و وضعیت خدمات/ارائه‌دهندگان برای پنل مالک؛ بدون مقدار secret. دسترسی فقط از admin-api با service_role پس از احراز مالک.';
COMMENT ON COLUMN public.yehja_service_configs.provider_id IS 'شناسه ثابت ارائه‌دهنده، مانند zibal, zarinpal, snappay, digipay, torobpay, wallet, phone_sms, email, shipping, merchant_enamad.';
COMMENT ON COLUMN public.yehja_service_configs.mode IS 'محیط sandbox یا live؛ در دسترس مشتری فقط در live و پس از سایر پیش‌شرط‌ها.';
COMMENT ON COLUMN public.yehja_service_configs.commercial_status IS 'وضعیت قرارداد/تأیید تجاری که مالک ثبت/تأیید می‌کند: not_active, pending, active, suspended.';
COMMENT ON COLUMN public.yehja_service_configs.verification_status IS 'unverified, config_checked, sandbox_verified, live_verified, failed. config_checked اتصال واقعی نیست.';
COMMENT ON COLUMN public.yehja_service_configs.config_data IS 'فقط فراداده غیرمحرمانه؛ هرگز secret/token/password در این ستون ذخیره نشود.';

CREATE INDEX IF NOT EXISTS yehja_service_configs_updated_at_idx
  ON public.yehja_service_configs (updated_at DESC);

ALTER TABLE public.yehja_service_configs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.yehja_service_configs FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.yehja_service_configs TO service_role;

-- Fail-closed self-check: RLS is enabled after this migration.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'yehja_service_configs' AND c.relrowsecurity = true
  ) THEN
    RAISE EXCEPTION 'migration aborted: RLS not enabled on public.yehja_service_configs';
  END IF;
END $$;

-- Rollback (manual, only if the owner explicitly wants to remove the feature):
-- DROP TABLE IF EXISTS public.yehja_service_configs;
