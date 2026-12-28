-- 20261227120000_coupon_admin_update_transactional.sql
-- اصلاح نهایی مسیرهای مدیریتی کوپن — آمادهٔ بازبینی مالک؛ روی production اجرا نشده است.
--
-- مشکل امروز (یافتهٔ ممیزی):
--   coupon_toggle / coupon_save کل «data» را می‌خواندند و نسخهٔ قدیمی‌اش را با PATCH/upsert بازنویسی می‌کردند؛
--   هر ثبت سفارشی که هم‌زمان «usedCount» / «usedByPhones» / «usedByPhoneCounts» را زیاد می‌کرد، از دست می‌رفت (lost update).
--
-- این Migration «yehja_admin_update_coupon» را می‌سازد: قفل ردیف کوپن (FOR UPDATE) +
-- ادغام فقط فیلدهای مدیریتیِ مجاز روی نسخهٔ تازه‌خوانده‌شده داخل همان تراکنش +
-- حفظ بی‌قیدوشرط شمارنده‌های مصرف از ردیف دیتابیس. مقادیر شمارنده هرگز از فراخواننده پذیرفته نمی‌شوند.
--
-- قرارداد:
--  - p_id: شناسهٔ کوپن (الزامی).
--  - p_expected_used_count: اگر null نباشد، باید دقیقاً با usedCount فعلیِ کوپن برابر باشد؛ در غیر این صورت P0011 (تغییر هم‌زمان).
--    null یعنی «بدون گارد» (برای toggle — ادغام همچنان امن است چون شمارنده‌ها از ردیف تازه خوانده می‌شوند).
--  - p_fields: فقط کلیدهای مجاز زیر؛ کلید ناشناخته یا کلید مصرف (usedCount/usedByPhones/usedByPhoneCounts/id) ⇒ P0013.
--    isActive   : boolean → روی ستون is_active و data.isActive (سازگاری قبلی) اعمال می‌شود.
--    code       : رشتهٔ ۳ تا ۴۰ کاراکتر [A-Z0-9_-] → روی ستون code و data.code؛ تکراری ⇒ P0015.
--    title      : رشته ≤ ۱۲۰ | type: 'percent'|'fixed' | value: عدد (۰،۱e12] | audience: 'all'|'new'|'phone'
--    usageLimit : عدد صحیح ۰..۲٬۱۴۷٬۴۸۳٬۶۴۷ (۰ = بدون سقف) | minOrderAmount/maxDiscountAmount: عدد ۰..۱e12 (rounded-down برای ذخیره)
--    maxUsesPerPhone: عدد صحیح ۰..۱۰۰ | phones: آرایهٔ رشته‌ها (≤ ۱۰۰۰ عضو، هرکدام ≤ ۲۰ کاراکتر)
--    expiresAt  : null یا رشتهٔ قابل‌تبدیل به timestamptz (یا رشتهٔ خالی = حذف انقضا)
--  - شمارنده‌های مصرف وقتی p_expected_used_count تهی باشد: بدون گارد ولی با قفل ردیف — مقدارهای مصرفی از ردیف تازه گرفته می‌شوند؛
--    هرگز از p_fields پذیرفته نمی‌شوند ⇒ lost update غیرممکن است.
--  - pg_net/هیچ سرویس خارجی دخیل نیست؛ فقط SQL داخلی همان دیتابیس.
--  - SECURITY INVOKER، search_path خالی، EXECUTE فقط service_role.
--  - errcodeها: P0010 کوپن یافت نشد · P0011 تضاد usedCount (تغییر هم‌زمان) · P0012 دادهٔ مصرفی خراب در DB · P0013 فیلد نامجاز/نوع نادرست · P0015 کد تکراری.
--  هیچ داده‌ای حذف/بازنویسی نمی‌شود مگر فیلدهای صریحِ ارسالی مدیر.

CREATE OR REPLACE FUNCTION public.yehja_admin_update_coupon(
  p_id text,
  p_expected_used_count integer DEFAULT NULL,
  p_fields jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $func$
DECLARE
  v_id text := trim(coalesce(p_id, ''));
  v_coupon public.yehja_coupons%ROWTYPE;
  v_data jsonb;
  v_used integer;
  v_used_raw jsonb;
  v_num numeric;
  v_kv record;
  v_unknown text[];
  v_apply jsonb := '{}'::jsonb;
  v_key text;
  v_val jsonb;
  v_arr jsonb;
  v_el jsonb;
  v_code text;
  v_is_active boolean;
  v_updated public.yehja_coupons%ROWTYPE;
BEGIN
  IF length(v_id) = 0 OR length(v_id) > 80 THEN
    RAISE EXCEPTION 'invalid coupon id' USING errcode = 'P0013';
  END IF;
  IF p_fields IS NULL OR jsonb_typeof(p_fields) <> 'object' THEN
    RAISE EXCEPTION 'p_fields must be a JSONB object' USING errcode = 'P0013';
  END IF;

  -- کلیدهای مصرف هرگز پذیرفته نمی‌شوند (منبع حقیقت فقط ردیف قفل‌شدهٔ دیتابیس است)
  IF p_fields ? 'usedCount' OR p_fields ? 'usedByPhones' OR p_fields ? 'usedByPhoneCounts' OR p_fields ? 'id' OR p_fields ? 'issuedFor' THEN
    RAISE EXCEPTION 'p_fields must not contain usage-tracking keys' USING errcode = 'P0013';
  END IF;

  -- قفل ردیف کوپن؛ همهٔ مسیرهای مصرف و به‌روزرسانی مدیریت روی همین ردیف سریال می‌شوند
  SELECT * INTO v_coupon
  FROM public.yehja_coupons
  WHERE id = v_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'coupon not found: %', v_id USING errcode = 'P0010';
  END IF;

  v_data := coalesce(v_coupon.data, '{}'::jsonb);

  -- ---------- اعتبارسنجی fail-closed دادهٔ مصرفیِ موجود (هرگز به صفر تبدیل نمی‌شود) ----------
  v_used_raw := v_data->'usedCount';
  IF v_used_raw IS NULL THEN
    v_used := 0;
  ELSIF jsonb_typeof(v_used_raw) = 'number' THEN
    v_num := (v_used_raw::text)::numeric;
    IF v_num <> trunc(v_num) OR v_num < 0 OR v_num > 2147483647 THEN
      RAISE EXCEPTION 'coupon usedCount corrupt for %', v_id USING errcode = 'P0012';
    END IF;
    v_used := v_num::integer;
  ELSE
    RAISE EXCEPTION 'coupon usedCount corrupt for %', v_id USING errcode = 'P0012';
  END IF;

  IF v_data ? 'usedByPhoneCounts' THEN
    IF jsonb_typeof(v_data->'usedByPhoneCounts') <> 'object' THEN
      RAISE EXCEPTION 'coupon usedByPhoneCounts corrupt for %', v_id USING errcode = 'P0012';
    END IF;
    FOR v_kv IN SELECT key, value FROM jsonb_each(v_data->'usedByPhoneCounts') LOOP
      IF jsonb_typeof(v_kv.value) <> 'number' THEN
        RAISE EXCEPTION 'coupon usedByPhoneCounts[%] corrupt for %', v_kv.key, v_id USING errcode = 'P0012';
      END IF;
      v_num := (v_kv.value::text)::numeric;
      IF v_num <> trunc(v_num) OR v_num < 0 OR v_num > 1000000 THEN
        RAISE EXCEPTION 'coupon usedByPhoneCounts[%] out of range for %', v_kv.key, v_id USING errcode = 'P0012';
      END IF;
    END LOOP;
  END IF;

  IF v_data ? 'usedByPhones' THEN
    IF jsonb_typeof(v_data->'usedByPhones') <> 'array' THEN
      RAISE EXCEPTION 'coupon usedByPhones corrupt for %', v_id USING errcode = 'P0012';
    END IF;
    FOR v_kv IN SELECT t.value FROM jsonb_array_elements(v_data->'usedByPhones') AS t(value) LOOP
      IF jsonb_typeof(v_kv.value) <> 'string' THEN
        RAISE EXCEPTION 'coupon usedByPhones contains non-string entry for %', v_id USING errcode = 'P0012';
      END IF;
    END LOOP;
  END IF;

  -- ---------- گارد تضاد هم‌زمانی (اگر فراخواننده بخواهد) ----------
  IF p_expected_used_count IS NOT NULL AND v_used IS DISTINCT FROM p_expected_used_count THEN
    RAISE EXCEPTION 'coupon usedCount changed concurrently (expected %, actual %)', p_expected_used_count, v_used USING errcode = 'P0011';
  END IF;

  -- ---------- اعتبارسنجی ساختاری فیلدهای مدیریتی و ساخت شیء ادغام ----------
  FOREACH v_key IN ARRAY ARRAY['code', 'title', 'type', 'value', 'usageLimit', 'minOrderAmount', 'maxDiscountAmount',
                                'maxUsesPerPhone', 'audience', 'phones', 'expiresAt', 'isActive'] LOOP
    IF NOT (p_fields ? v_key) THEN
      CONTINUE;
    END IF;
    v_val := p_fields->v_key;
    CASE v_key
      WHEN 'code' THEN
        IF jsonb_typeof(v_val) <> 'string' THEN RAISE EXCEPTION 'code must be a string' USING errcode = 'P0013'; END IF;
        v_code := upper(trim(v_val #>> '{}'));
        IF v_code !~ '^[A-Z0-9_-]{3,40}$' THEN RAISE EXCEPTION 'code must match ^[A-Z0-9_-]{3,40}$' USING errcode = 'P0013'; END IF;
        v_apply := v_apply || jsonb_build_object('code', v_code);
      WHEN 'title' THEN
        IF jsonb_typeof(v_val) <> 'string' THEN RAISE EXCEPTION 'title must be a string' USING errcode = 'P0013'; END IF;
        v_apply := v_apply || jsonb_build_object('title', left(v_val #>> '{}', 120));
      WHEN 'type' THEN
        IF jsonb_typeof(v_val) <> 'string' OR (v_val #>> '{}') NOT IN ('percent', 'fixed') THEN
          RAISE EXCEPTION 'type must be percent or fixed' USING errcode = 'P0013';
        END IF;
        v_apply := v_apply || jsonb_build_object('type', v_val #>> '{}');
      WHEN 'value' THEN
        IF jsonb_typeof(v_val) <> 'number' THEN RAISE EXCEPTION 'value must be a number' USING errcode = 'P0013'; END IF;
        v_num := (v_val::text)::numeric;
        IF v_num IS NULL OR v_num <= 0 OR v_num > 1000000000000 THEN
          RAISE EXCEPTION 'value must be in (0, 1e12]' USING errcode = 'P0013';
        END IF;
        v_apply := v_apply || jsonb_build_object('value', v_val);
      WHEN 'usageLimit' THEN
        IF jsonb_typeof(v_val) <> 'number' THEN RAISE EXCEPTION 'usageLimit must be a number' USING errcode = 'P0013'; END IF;
        v_num := (v_val::text)::numeric;
        IF v_num <> trunc(v_num) OR v_num < 0 OR v_num > 2147483647 THEN
          RAISE EXCEPTION 'usageLimit must be an integer in [0, 2147483647]' USING errcode = 'P0013';
        END IF;
        v_apply := v_apply || jsonb_build_object('usageLimit', v_num::integer);
      WHEN 'minOrderAmount', 'maxDiscountAmount' THEN
        IF jsonb_typeof(v_val) <> 'number' THEN RAISE EXCEPTION '% must be a number', v_key USING errcode = 'P0013'; END IF;
        v_num := (v_val::text)::numeric;
        IF v_num IS NULL OR v_num < 0 OR v_num > 1000000000000 THEN
          RAISE EXCEPTION '% must be in [0, 1e12]', v_key USING errcode = 'P0013';
        END IF;
        v_apply := v_apply || jsonb_build_object(v_key, floor(v_num)::bigint);
      WHEN 'maxUsesPerPhone' THEN
        IF jsonb_typeof(v_val) <> 'number' THEN RAISE EXCEPTION 'maxUsesPerPhone must be a number' USING errcode = 'P0013'; END IF;
        v_num := (v_val::text)::numeric;
        IF v_num <> trunc(v_num) OR v_num < 0 OR v_num > 100 THEN
          RAISE EXCEPTION 'maxUsesPerPhone must be an integer in [0, 100]' USING errcode = 'P0013';
        END IF;
        v_apply := v_apply || jsonb_build_object('maxUsesPerPhone', v_num::integer);
      WHEN 'audience' THEN
        IF jsonb_typeof(v_val) <> 'string' OR (v_val #>> '{}') NOT IN ('all', 'new', 'phone') THEN
          RAISE EXCEPTION 'audience must be all, new or phone' USING errcode = 'P0013';
        END IF;
        v_apply := v_apply || jsonb_build_object('audience', v_val #>> '{}');
      WHEN 'phones' THEN
        IF jsonb_typeof(v_val) <> 'array' THEN RAISE EXCEPTION 'phones must be an array' USING errcode = 'P0013'; END IF;
        IF jsonb_array_length(v_val) > 1000 THEN RAISE EXCEPTION 'phones must have at most 1000 entries' USING errcode = 'P0013'; END IF;
        v_arr := '[]'::jsonb;
        FOR v_el IN SELECT value FROM jsonb_array_elements(v_val) AS t(value) LOOP
          IF jsonb_typeof(v_el) <> 'string' THEN RAISE EXCEPTION 'phones entries must be strings' USING errcode = 'P0013'; END IF;
          v_arr := v_arr || to_jsonb(left(trim(v_el #>> '{}'), 20));
        END LOOP;
        v_apply := v_apply || jsonb_build_object('phones', v_arr);
      WHEN 'expiresAt' THEN
        IF v_val = 'null'::jsonb OR v_val = '""'::jsonb THEN
          v_apply := v_apply || jsonb_build_object('expiresAt', null);
        ELSIF jsonb_typeof(v_val) = 'string' THEN
          BEGIN
            PERFORM (v_val #>> '{}')::timestamptz;
          EXCEPTION WHEN others THEN
            RAISE EXCEPTION 'expiresAt must be a valid ISO timestamp or empty' USING errcode = 'P0013';
          END;
          v_apply := v_apply || jsonb_build_object('expiresAt', v_val #>> '{}');
        ELSE
          RAISE EXCEPTION 'expiresAt must be null or a string' USING errcode = 'P0013';
        END IF;
      WHEN 'isActive' THEN
        IF jsonb_typeof(v_val) <> 'boolean' THEN RAISE EXCEPTION 'isActive must be a boolean' USING errcode = 'P0013'; END IF;
        v_apply := v_apply || jsonb_build_object('isActive', v_val);
      ELSE
        RAISE EXCEPTION 'unknown p_fields key: %', v_key USING errcode = 'P0013';
    END CASE;
  END LOOP;

  -- هر کلید خارج از فهرست بالا رد می‌شود
  SELECT ARRAY(SELECT k FROM jsonb_object_keys(p_fields) AS t(k)
               WHERE k NOT IN ('code', 'title', 'type', 'value', 'usageLimit', 'minOrderAmount',
                               'maxDiscountAmount', 'maxUsesPerPhone', 'audience', 'phones', 'expiresAt', 'isActive'))
  INTO v_unknown;
  IF coalesce(array_length(v_unknown, 1), 0) > 0 THEN
    RAISE EXCEPTION 'unknown p_fields key: %', v_unknown[1] USING errcode = 'P0013';
  END IF;

  -- ---------- ادغام: فیلدهای مدیریتی روی دادهٔ تازه، شمارنده‌ها دقیقاً همان نسخهٔ دیتابیس ----------
  v_is_active := CASE WHEN v_apply ? 'isActive' THEN (v_apply->>'isActive')::boolean ELSE v_coupon.is_active END;
  v_code := CASE WHEN v_apply ? 'code' THEN v_apply->>'code' ELSE v_coupon.code END;

  v_data := v_data || v_apply || jsonb_build_object('id', v_id);

  BEGIN
    UPDATE public.yehja_coupons
    SET code = v_code,
        is_active = v_is_active,
        data = v_data
    WHERE id = v_id
    RETURNING * INTO v_updated;
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'coupon code already in use: %', v_code USING errcode = 'P0015';
  END;

  RETURN jsonb_build_object(
    'ok', true,
    'coupon', jsonb_build_object('id', v_updated.id, 'code', v_updated.code, 'is_active', v_updated.is_active, 'data', v_updated.data),
    'usedCount', v_used
  );
END;
$func$;

REVOKE ALL ON FUNCTION public.yehja_admin_update_coupon(text, integer, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.yehja_admin_update_coupon(text, integer, jsonb) TO service_role;

COMMENT ON FUNCTION public.yehja_admin_update_coupon IS
  'به‌روزرسانی اتمیک کوپن توسط مدیر: قفل ردیف + اعتبارسنجی و ادغام فقط فیلدهای مدیریتی روی دادهٔ تازه؛ شمارنده‌های مصرف (usedCount/usedByPhones/usedByPhoneCounts) هرگز از فراخواننده پذیرفته نمی‌شوند. p_expected_used_count اختیاری (null = بدون گارد). errcode: P0010 ناموجود · P0011 تضاد هم‌زمانی · P0012 دادهٔ مصرفی خراب · P0013 فیلد نامجاز/نوع نادرست · P0015 کد تکراری.';
