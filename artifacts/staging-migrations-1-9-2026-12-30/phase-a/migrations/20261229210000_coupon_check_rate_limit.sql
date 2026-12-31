-- 20261229210000_coupon_check_rate_limit.sql
-- AUDIT-02: محدودکنندهٔ نرخ واقعی، اتمیک و مبتنی بر دیتابیس برای action=coupon_check (ضد حدس‌زدن کد کوپن).
-- آمادهٔ بازبینی مالک؛ روی هیچ محیط واقعی (production/staging) اجرا نشده است.
--
-- هدف:
--   ۱) جلوگیری از enumeration کدهای کوپن با درخواست‌های مکرر از یک حساب احرازشدهٔ پیامکی.
--   ۲) قفل زمانیِ محدود پس از چند تلاش ناموفق متوالی (بدون افشای وجود/عدم وجود کد).
--   ۳) سازگاری چند instance — هیچ تکیه‌ای به حافظهٔ یک Edge instance نیست؛ همه‌چیز در یک ردیف قفل‌شده انجام می‌شود.
--
-- پیش‌نیاز: هیچ (جدول و توابع جدید). نیازی به تمدید جدول‌های قبلی ندارد.
-- اثر: جدول public.yehja_rate_limits (کلید → پنجره/شمارش/قفل) + دو تابع زیر که فقط service_role اجرا می‌کند.
--   yehja_rate_check_and_incr(p_key, p_limit, p_window_seconds): پنجرهٔ ثابت + شمارش اتمیک (INSERT ... ON CONFLICT + SELECT FOR UPDATE).
--     اگر ردیف قفل باشد (locked_until > now()) بدون افزایشِ شمارش allowed=false برمی‌گرداند.
--     در غیر این صورت پنجره را در صورت انقضا رول می‌کند و یک واحد مصرف می‌کند؛ allowed = (count <= limit).
--   yehja_rate_outcome(p_key, p_success, p_max_fails, p_lockout_seconds): نتیجهٔ تلاش را ثبت می‌کند —
--     موفقیت fail_count را صفر می‌کند؛ شکست fail_count را +۱ می‌کند؛ رسیدن به سقف ⇒ locked_until = now()+lockout و fail_count صفر.
--   هر دو تابع SECURITY INVOKER، search_path خالی، EXECUTE فقط service_role.
-- مجوزها: بدون policy عمومی روی جدول؛ فقط service_role به جدول دسترسی دارد (BYPASSRLS) و فقط او EXECUTE دارد.
-- rollback: این migration داده‌ای حذف نمی‌کند. برای برگشت:
--     DROP FUNCTION public.yehja_rate_outcome(text, boolean, integer, integer);
--     DROP FUNCTION public.yehja_rate_check_and_incr(text, integer, integer);
--     DROP TABLE public.yehja_rate_limits;
--   (توجه: قبل از rollback، نسخه‌ای از admin-api که fail-closed طراحی شده باید جایگزین شود،
--    وگرنه coupon_check با ۵۰۳ پاسخ می‌دهد — نه خطای امنیتی، بلکه انکار سرویسِ کنترل‌شده.)
-- کلید نرخ‌محدودکننده شامل اطلاعات حساس نیست: «coupon_check:u:<uuid profile>» — نه شماره تلفن، نه IP، نه توکن.
CREATE TABLE IF NOT EXISTS public.yehja_rate_limits (
  key text PRIMARY KEY,
  window_start timestamptz NOT NULL DEFAULT now(),
  count integer NOT NULL DEFAULT 0,
  fail_count integer NOT NULL DEFAULT 0,
  locked_until timestamptz
);

ALTER TABLE public.yehja_rate_limits ENABLE ROW LEVEL SECURITY;
-- هیچ policy عمومی ساخته نمی‌شود؛ دسترسی فقط از طریق service_role (BYPASSRLS) است.

CREATE OR REPLACE FUNCTION public.yehja_rate_check_and_incr(p_key text, p_limit integer, p_window_seconds integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $func$
DECLARE
  v_key text := btrim(coalesce(p_key, ''));
  v_row public.yehja_rate_limits%ROWTYPE;
  v_now timestamptz := now();
  v_allowed boolean;
BEGIN
  IF length(v_key) = 0 OR length(v_key) > 200 THEN
    RAISE EXCEPTION 'invalid rate limit key' USING errcode = '22023';
  END IF;
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 10000 THEN
    RAISE EXCEPTION 'invalid rate limit' USING errcode = '22023';
  END IF;
  IF p_window_seconds IS NULL OR p_window_seconds < 1 OR p_window_seconds > 86400 THEN
    RAISE EXCEPTION 'invalid rate limit window' USING errcode = '22023';
  END IF;

  -- ردیف را در صورت نبود بساز و سپس قفل کن؛ همهٔ رقابت‌ها روی همین ردیف سریال می‌شوند
  INSERT INTO public.yehja_rate_limits (key) VALUES (v_key) ON CONFLICT (key) DO NOTHING;
  SELECT * INTO v_row FROM public.yehja_rate_limits WHERE key = v_key FOR UPDATE;

  -- قفل زمانی فعال است ⇒ بدون مصرف از پنجره رد شو
  IF v_row.locked_until IS NOT NULL AND v_row.locked_until > v_now THEN
    RETURN jsonb_build_object('allowed', false, 'locked_until', v_row.locked_until, 'count', v_row.count);
  END IF;

  -- رول پنجرهٔ ثابت در صورت انقضا
  IF v_now >= v_row.window_start + make_interval(secs => p_window_seconds) THEN
    v_row.window_start := v_now;
    v_row.count := 0;
  END IF;

  v_row.count := v_row.count + 1;
  UPDATE public.yehja_rate_limits
  SET window_start = v_row.window_start, count = v_row.count
  WHERE key = v_key;

  v_allowed := v_row.count <= p_limit;
  RETURN jsonb_build_object('allowed', v_allowed, 'count', v_row.count, 'remaining', greatest(0, p_limit - v_row.count));
END;
$func$;

CREATE OR REPLACE FUNCTION public.yehja_rate_outcome(p_key text, p_success boolean, p_max_fails integer, p_lockout_seconds integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $func$
DECLARE
  v_key text := btrim(coalesce(p_key, ''));
  v_row public.yehja_rate_limits%ROWTYPE;
  v_now timestamptz := now();
  v_fail integer;
BEGIN
  IF length(v_key) = 0 OR length(v_key) > 200 THEN
    RAISE EXCEPTION 'invalid rate limit key' USING errcode = '22023';
  END IF;
  IF p_max_fails IS NULL OR p_max_fails < 1 OR p_max_fails > 10000 THEN
    RAISE EXCEPTION 'invalid max fails' USING errcode = '22023';
  END IF;
  IF p_lockout_seconds IS NULL OR p_lockout_seconds < 1 OR p_lockout_seconds > 86400 THEN
    RAISE EXCEPTION 'invalid lockout' USING errcode = '22023';
  END IF;

  INSERT INTO public.yehja_rate_limits (key) VALUES (v_key) ON CONFLICT (key) DO NOTHING;
  SELECT * INTO v_row FROM public.yehja_rate_limits WHERE key = v_key FOR UPDATE;

  IF coalesce(p_success, false) THEN
    UPDATE public.yehja_rate_limits SET fail_count = 0 WHERE key = v_key;
    RETURN jsonb_build_object('locked', false, 'fail_count', 0);
  END IF;

  v_fail := v_row.fail_count + 1;
  IF v_fail >= p_max_fails THEN
    UPDATE public.yehja_rate_limits
    SET fail_count = 0, locked_until = v_now + make_interval(secs => p_lockout_seconds)
    WHERE key = v_key;
    RETURN jsonb_build_object('locked', true, 'locked_until', v_now + make_interval(secs => p_lockout_seconds));
  END IF;

  UPDATE public.yehja_rate_limits SET fail_count = v_fail WHERE key = v_key;
  RETURN jsonb_build_object('locked', false, 'fail_count', v_fail);
END;
$func$;

REVOKE ALL ON FUNCTION public.yehja_rate_check_and_incr(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.yehja_rate_check_and_incr(text, integer, integer) TO service_role;
REVOKE ALL ON FUNCTION public.yehja_rate_outcome(text, boolean, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.yehja_rate_outcome(text, boolean, integer, integer) TO service_role;

COMMENT ON TABLE public.yehja_rate_limits IS
  'AUDIT-02 — وضعیت محدودیت نرخ مبتنی بر دیتابیس (پنجرهٔ ثابت + شمارندهٔ شکست + قفل زمانی). کلید: coupon_check:u:<profile uuid>. بدون policy عمومی؛ فقط service_role.';
COMMENT ON FUNCTION public.yehja_rate_check_and_incr(text, integer, integer) IS
  'AUDIT-02 — شمارش اتمیک یک تلاش در پنجرهٔ ثابت؛ اگر locked_until فعال باشد allowed=false بدون مصرفِ پنجره برمی‌گرداند. SECURITY INVOKER؛ EXECUTE فقط service_role.';
COMMENT ON FUNCTION public.yehja_rate_outcome(text, boolean, integer, integer) IS
  'AUDIT-02 — ثبت نتیجهٔ تلاش: موفقیت fail_count را صفر می‌کند؛ شکست +۱؛ رسیدن به سقف ⇒ قفل زمانیِ محدود. SECURITY INVOKER؛ EXECUTE فقط service_role.';
