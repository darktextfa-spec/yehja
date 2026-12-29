-- 20261229212000_abandoned_cart_claim.sql
-- AUDIT-04: الگوی claim-then-send برای پردازش سبدهای رهاشده — جلوگیری از ارسال/کوپن تکراری در اجراهای هم‌زمان.
-- آمادهٔ بازبینی مالک؛ روی هیچ محیط واقعی اجرا نشده است.
--
-- هدف:
--   ۱) انتخاب + علامت‌گذاری (claim) اتمیک: فقط یک worker می‌تواند یک سبد را claim کند (FOR UPDATE SKIP LOCKED).
--   ۲) TTL برای claim: اگر worker پس از claim متوقف شد، claim بعد از p_ttl_seconds منقضی و سبد قابل بازیابی است.
--   ۳) eligibility داخل خودِ تابع (نه در لایهٔ REST): active + item_count>0 + notify_count<3 + last_seen_at قدیمی‌تر از ۲ ساعت
--      + (notified_at IS NULL یا قدیمی‌تر از ۷ روز) + (claim_expires_at NULL یا منقضی). ترتیب: گران‌ترین اول (subtotal DESC).
--   ۴) p_ids اختیاری: محدودکردن به شناسه‌های مشخص (برای action=cart_remind توسط ادمین) — eligibility همچنان اعمال می‌شود.
--
-- پیش‌نیاز: جدول public.yehja_abandoned_carts موجود است (جدول تولیدی قبلی از PR نیست) ولی باید ستون‌های claimed_by و claim_expires_at را بگیرد —
--   این migration فقط همین دو ستون را با ADD COLUMN IF NOT EXISTS اضافه می‌کند و هیچ داده‌ای تغییر/حذف نمی‌شود.
-- اثر: دو ستون کمکی + یک تابع yehja_claim_abandoned_carts(p_worker text, p_limit integer, p_ttl_seconds integer, p_ids text[] DEFAULT NULL) RETURNS SETOF yehja_abandoned_carts.
-- قرارداد پس از claim (سمت admin-api):
--   - ارسال فقط برای ردیف‌های برگردانده‌شده.
--   - پس از ساخت/استفادهٔ مجدد کوپن، coupon_code روی سبد ذخیره می‌شود (قبل از ارسال) تا crash پس از ساخت کوپن به کوپن تکراری منجر نشود.
--   - finalize/fail با شرط claimed_by=<worker> انجام می‌شود (compare-and-set)؛ اگر کارگر دیگری سبد را بازیابی کرده باشد، این به‌روزرسانی ۰ ردیف می‌زند و worker اول نباید بنویسد.
--   - شکست ⇒ notify_count+1 بدون تنظیم notified_at (retry محدود: حداکثر ۳ نوبت طبق eligibility؛ notified_at فقط بر موفقیت تنظیم می‌شود).
-- ترتیب/crash (صادقانه): exactly-once برای پیامک/ایمیل تضمین‌شده نیست (providerها idempotency ندارند)؛ پنجرهٔ تکرار به crash بین ارسال و finalize محدود است.
--   کوپن تکراری عملاً حذف می‌شود چون coupon_code ذخیره و در مجددگرایی استفادهٔ مجدد می‌شود.
-- مجوزها: SECURITY INVOKER، search_path خالی، EXECUTE فقط service_role. ستون‌های added nullable هستند (سازگار با جدول زنده).
-- rollback: DROP FUNCTION public.yehja_claim_abandoned_carts(text, integer, integer, text[]); — ستون‌های claimed_by/claim_expires_at بی‌اثر می‌مانند و می‌توانند بمانند (یا دستی DROP COLUMN پس از تخلیهٔ آن‌ها). هیچ داده‌ای حذف نمی‌شود.
CREATE TABLE IF NOT EXISTS public.yehja_abandoned_carts (
  id text PRIMARY KEY,
  user_id text,
  status text NOT NULL DEFAULT 'active',
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  item_count integer NOT NULL DEFAULT 0,
  subtotal bigint NOT NULL DEFAULT 0,
  phone text,
  email text,
  name text,
  notify_count integer NOT NULL DEFAULT 0,
  notified_at timestamptz,
  coupon_code text,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- توجه: CREATE TABLE IF NOT EXISTS فقط برای اجرای محلی/جدید است؛ روی دیتابیس واقعی که جدول موجود است بی‌اثر است.

ALTER TABLE public.yehja_abandoned_carts ADD COLUMN IF NOT EXISTS claimed_by text;
ALTER TABLE public.yehja_abandoned_carts ADD COLUMN IF NOT EXISTS claim_expires_at timestamptz;
CREATE INDEX IF NOT EXISTS yehja_abandoned_carts_claim_idx ON public.yehja_abandoned_carts (claim_expires_at) WHERE claimed_by IS NOT NULL;

CREATE OR REPLACE FUNCTION public.yehja_claim_abandoned_carts(
  p_worker text,
  p_limit integer DEFAULT 100,
  p_ttl_seconds integer DEFAULT 900,
  p_ids text[] DEFAULT NULL
)
RETURNS SETOF public.yehja_abandoned_carts
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $func$
DECLARE
  v_worker text := btrim(coalesce(p_worker, ''));
BEGIN
  IF length(v_worker) = 0 OR length(v_worker) > 80 THEN
    RAISE EXCEPTION 'invalid worker id' USING errcode = '22023';
  END IF;
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 100 THEN
    RAISE EXCEPTION 'invalid claim limit' USING errcode = '22023';
  END IF;
  IF p_ttl_seconds IS NULL OR p_ttl_seconds < 30 OR p_ttl_seconds > 86400 THEN
    RAISE EXCEPTION 'invalid claim ttl' USING errcode = '22023';
  END IF;

  RETURN QUERY
  WITH eligible AS (
    SELECT c.id
    FROM public.yehja_abandoned_carts AS c
    WHERE c.status = 'active'
      AND c.item_count > 0
      AND c.notify_count < 3
      AND c.last_seen_at < now() - interval '2 hours'
      AND (c.notified_at IS NULL OR c.notified_at < now() - interval '7 days')
      AND (c.claim_expires_at IS NULL OR c.claim_expires_at < now())
      AND (p_ids IS NULL OR c.id = ANY(p_ids))
    ORDER BY c.subtotal DESC NULLS LAST, c.id ASC
    LIMIT p_limit
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.yehja_abandoned_carts AS c
  SET claimed_by = v_worker,
      claim_expires_at = now() + make_interval(secs => p_ttl_seconds),
      updated_at = now()
  FROM eligible
  WHERE c.id = eligible.id
  RETURNING c.*;
END;
$func$;

REVOKE ALL ON FUNCTION public.yehja_claim_abandoned_carts(text, integer, integer, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.yehja_claim_abandoned_carts(text, integer, integer, text[]) TO service_role;

COMMENT ON FUNCTION public.yehja_claim_abandoned_carts(text, integer, integer, text[]) IS
  'AUDIT-04 — claim اتمیک سبدهای رهاشده برای یک worker (SKIP LOCKED + TTL). eligibility داخل تابع اعمال می‌شود؛ p_ids اختیاری برای cart_remind. SECURITY INVOKER؛ EXECUTE فقط service_role.';
