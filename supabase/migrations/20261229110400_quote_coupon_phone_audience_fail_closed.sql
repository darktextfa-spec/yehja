-- 20261229110400_quote_coupon_phone_audience_fail_closed.sql
-- اصلاح AUDIT-01 (لایهٔ SQL): کوپن مخاطب «phone» فقط با فهرست معتبر و عضویت دقیق شماره کاربر قابل استفاده است.
-- رفع: پیش از این، اگر audience='phone' بود ولی phones مفقود/NULL/غیرآرایه/خالی بود، هیچ محدودیتی اعمال نمی‌شد (fail-open).
-- این Migration فقط «yehja_quote_coupon» را اصلاح می‌کند (CREATE OR REPLACE با همان امضا/return)؛ هیچ داده‌ای حذف/بازنویسی/تغییر نمی‌شود.
--
-- قانون جدید (هر سه‌حالتهٔ NULL دور می‌شود؛ هر مسیر بازگشت صریح است):
--   - audience فقط رشتهٔ دقیقِ یکی از {'all','new','phone'}؛ هر مقدار دیگر (عدد/object/رشتهٔ ناشناخته/null-JSON) ⇒ رد.
--   - audience='phone': phones باید (۱) موجود و (۲) jsonb array باشد ((۳) jsonb_typeof = 'array' با IS DISTINCT FROM) (۴) غیرخالی (۵) همهٔ اعضا دقیقاً ۱۱ نویسهٔ ASCII (char_length=11 و octet_length=11 برای ردِ چندبایتی‌ها) و مطابق ^09[0-9]{9}$ باشند (۶) شماره کاربر عضو باشد (@> روی آرایهٔ ۱۰۰٪ canonical ⇒ نتیجهٔ قطعی و غیر NULL).
--     در غیر این صورت ⇒ رد با پیام «این کد تخفیف برای این شمارهٔ همراه صادر نشده است.» یا «…قابل استفاده نیست.».
--   - audience='new': p_phone باید canonical باشد؛ منطق «اولین خرید» بدون تغییر رفتار حفظ می‌شود.
--   - audience='all' یا نبودِ کلید audience: رفتار قبلی حفظ می‌شود (بدون مخاطب خاص).
--   - p_phone برای audienceهای 'new'/'phone' باید دقیقاً ۱۱ نویسهٔ ASCII (char_length=11 و octet_length=11) و مطابق ^09[0-9]{9}$ باشد — حتی newline/CR/TAB/U+2028 پایانی یا هر نویسهٔ غیرASCII رد می‌شود.
--
-- نکات:
--   - Idempotent: CREATE OR REPLACE؛ اجرای دوباره بدون خطا.
--   - fail-safe: این migration هیچ precheck لازم ندارد — هیچ DDL/DML‌ای جز جایگزینی تابع ندارد.
--   - هیچ داده‌ای حذف یا بازنویسی نمی‌شود؛ شمارنده‌ها/کوپن‌های موجود دست نخورده‌اند.
--   - این Migration روی production/staging/هیچ Supabaseی اجرا نشده است — فقط فایل آمادهٔ بازبینی است.
--   - پیش از اجرای production، مالک باید پیش‌بررسی داده‌ها را اجرا کند (docs/SUPABASE_DEPLOY_RUNBOOK.md — «پیش‌بررسی کوپن‌های phone-audience»):
--     کوپن‌های audience='phone' با phones مفقود/NULL/غیرآرایه/خالی/عضو خراب شناسایی می‌شوند؛ قانون fail-closed یعنی آن‌ها پس از این Migration رد می‌شوند —
--     یعنی تا اصلاح داده، آن کوپن‌ها قابل استفاده نیستند (رفتار امن). تصمیم با مالک است (اصلاح داده یا انصراف از مصرف).
--   - مسیر مصرف واقعی (yehja_place_order_transactional → yehja_quote_coupon) همین تابع را صدا می‌زند؛ اصلاح بدون تغییر callerها اعمال می‌شود.

CREATE OR REPLACE FUNCTION public.yehja_quote_coupon(p_code text, p_subtotal bigint, p_phone text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $func$
DECLARE
  v_code text := upper(trim(coalesce(p_code, '')));
  v_coupon record;
  v_cd jsonb;
  v_used integer;
  v_limit integer;
  v_min bigint;
  v_exp timestamptz;
  v_audience text;
  v_phones jsonb;
  v_max_per_phone integer;
  v_used_by jsonb;
  v_count integer;
  v_raw jsonb;
  v_member text;
  v_num numeric;
  v_type text;
  v_val numeric;
  v_discount bigint := 0;
  v_cap bigint;
BEGIN
  IF v_code = '' THEN
    RETURN jsonb_build_object('ok', true, 'discount', 0, 'code', '');
  END IF;

  -- قفل ردیف کوپن تا پایان تراکنش: validation و مصرف اتمیک می‌شوند؛
  -- usageLimit و maxUsesPerPhone در درخواست‌های هم‌زمان دور زده نمی‌شوند.
  SELECT id, code, is_active, data INTO v_coupon
  FROM public.yehja_coupons
  WHERE code = v_code
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND OR v_coupon.is_active = false THEN
    RETURN jsonb_build_object('ok', false, 'error', 'کد تخفیف نامعتبر است.');
  END IF;

  v_cd := coalesce(v_coupon.data, '{}'::jsonb);
  -- اعتبارسنجی سخت «usedCount»: هر مقدار موجود باید عددِ صحیحِ غیرمنفیِ ≤ ۲٬۱۴۷٬۴۸۳٬۶۴۷ باشد؛ خراب ⇒ رد
  IF v_cd ? 'usedCount' THEN
    IF jsonb_typeof(v_cd->'usedCount') <> 'number' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'کد تخفیف در حال حاضر قابل استفاده نیست.');
    END IF;
    v_num := (v_cd->'usedCount')::text::numeric;
    IF v_num <> trunc(v_num) OR v_num < 0 OR v_num > 2147483647 THEN
      RETURN jsonb_build_object('ok', false, 'error', 'کد تخفیف در حال حاضر قابل استفاده نیست.');
    END IF;
    v_used := v_num::integer;
  ELSE
    v_used := 0;
  END IF;
  -- سقف فنی شمارندهٔ کل (همان گیت مصرف): روی int4 max، سفارش بعداً با P0002 رد می‌شود — quote هم باید رد کند
  IF v_used >= 2147483647 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'کد تخفیف در حال حاضر قابل استفاده نیست.');
  END IF;
  -- اعتبارسنجی «usageLimit»: فقط نبودنِ کلید یا عددِ صحیحِ غیرمنفی مجاز است؛ ۰ = بدون سقف؛ خراب ⇒ رد
  IF v_cd ? 'usageLimit' THEN
    IF jsonb_typeof(v_cd->'usageLimit') <> 'number' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'کد تخفیف در حال حاضر قابل استفاده نیست.');
    END IF;
    v_num := (v_cd->'usageLimit')::text::numeric;
    IF v_num <> trunc(v_num) OR v_num < 0 OR v_num > 2147483647 THEN
      RETURN jsonb_build_object('ok', false, 'error', 'کد تخفیف در حال حاضر قابل استفاده نیست.');
    END IF;
    v_limit := v_num::integer;
  ELSE
    v_limit := 0;
  END IF;
  IF v_limit > 0 AND v_used >= v_limit THEN
    RETURN jsonb_build_object('ok', false, 'error', 'ظرفیت این کد تخفیف تکمیل شده است.');
  END IF;

  IF v_cd ? 'minOrderAmount' THEN
    IF jsonb_typeof(v_cd->'minOrderAmount') <> 'number' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'کد تخفیف نامعتبر است.');
    END IF;
    v_num := (v_cd->'minOrderAmount')::text::numeric;
    IF v_num < 0 OR v_num > 1000000000000 THEN
      RETURN jsonb_build_object('ok', false, 'error', 'کد تخفیف نامعتبر است.');
    END IF;
    v_min := floor(v_num)::bigint;
  ELSE
    v_min := 0;
  END IF;
  IF p_subtotal < v_min THEN
    RETURN jsonb_build_object('ok', false, 'error', 'حداقل خرید برای این کد ' || v_min::text || ' تومان است.');
  END IF;

  IF coalesce(v_cd->>'expiresAt', '') <> '' THEN
    BEGIN
      v_exp := (v_cd->>'expiresAt')::timestamptz;
      IF v_exp < now() THEN
        RETURN jsonb_build_object('ok', false, 'error', 'این کد تخفیف منقضی شده است.');
      END IF;
    EXCEPTION WHEN others THEN
      NULL; -- تاریخ مخدوش: کد رد شود نه سفارش
      RETURN jsonb_build_object('ok', false, 'error', 'کد تخفیف نامعتبر است.');
    END;
  END IF;

  -- مخاطب (audience): نبودنِ کلید ⇒ پیش‌فرض all؛ هر مقدارِ موجودِ غیررشته (شامل JSON null/عدد/object/آرایه/بولین) ⇒ رد؛ رشتهٔ ناشناخته ⇒ رد (fail-closed)
  IF jsonb_typeof(v_cd->'audience') IS NULL THEN
    v_audience := 'all';
  ELSIF jsonb_typeof(v_cd->'audience') = 'string' THEN
    v_audience := v_cd->>'audience';
  ELSE
    RETURN jsonb_build_object('ok', false, 'error', 'کد تخفیف نامعتبر است.');
  END IF;
  IF v_audience NOT IN ('all', 'new', 'phone') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'کد تخفیف نامعتبر است.');
  END IF;

  IF v_audience IN ('new', 'phone')
     AND (p_phone IS NULL OR char_length(p_phone) <> 11 OR octet_length(p_phone) <> 11 OR p_phone !~ '^09[0-9]{9}$') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'این کد تخفیف برای این شمارهٔ همراه صادر نشده است.');
  END IF;

  IF v_audience = 'new' THEN
    IF EXISTS (
      SELECT 1 FROM public.yehja_orders
      WHERE customer_phone = p_phone AND status NOT IN ('cancelled', 'refunded')
      LIMIT 1
    ) THEN
      RETURN jsonb_build_object('ok', false, 'error', 'این کد فقط برای اولین خرید شما معتبر است.');
    END IF;
  ELSIF v_audience = 'phone' THEN
    -- fail-closed کامل: «phones» باید آرایهٔ غیرخالیِ رشته‌های canonical باشد و شماره کاربر عضو آن باشد.
    -- هیچ شبه‌شرطِ سه‌حالتهٔ NULL اینجا وجود ندارد؛ هر وضعیت غیرمنتظره ⇒ رد.
    IF v_cd->'phones' IS NULL OR jsonb_typeof(v_cd->'phones') IS DISTINCT FROM 'array' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'این کد تخفیف برای این شمارهٔ همراه صادر نشده است.');
    END IF;
    v_phones := v_cd->'phones';
    IF jsonb_array_length(v_phones) = 0 THEN
      RETURN jsonb_build_object('ok', false, 'error', 'این کد تخفیف برای این شمارهٔ همراه صادر نشده است.');
    END IF;
    -- هر عضو باید رشتهٔ دقیقاً ۱۱ نویسهٔ ASCII «09»+۹ رقم باشد؛ پس از این حلقه، @> نتیجهٔ قطعی و عضویت دقیق دارد
    FOR v_raw IN SELECT value FROM jsonb_array_elements(v_phones) LOOP
      v_member := v_raw #>> '{}';
      IF jsonb_typeof(v_raw) IS DISTINCT FROM 'string'
         OR char_length(v_member) <> 11
         OR octet_length(v_member) <> 11
         OR v_member !~ '^09[0-9]{9}$' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'این کد تخفیف در حال حاضر قابل استفاده نیست.');
      END IF;
    END LOOP;
    -- عضویت دقیق پس از اعتبارسنجی کامل آرایه (همگی رشتهٔ canonical ⇒ @> نتیجهٔ قطعی و غیر NULL دارد)
    IF NOT (v_phones @> to_jsonb(p_phone)) THEN
      RETURN jsonb_build_object('ok', false, 'error', 'این کد تخفیف برای این شمارهٔ همراه صادر نشده است.');
    END IF;
  END IF;

  IF v_cd ? 'maxUsesPerPhone' THEN
    IF jsonb_typeof(v_cd->'maxUsesPerPhone') <> 'number' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'کد تخفیف در حال حاضر قابل استفاده نیست.');
    END IF;
    v_num := (v_cd->'maxUsesPerPhone')::text::numeric;
    IF v_num <> trunc(v_num) OR v_num < 0 OR v_num > 100 THEN
      RETURN jsonb_build_object('ok', false, 'error', 'کد تخفیف در حال حاضر قابل استفاده نیست.');
    END IF;
    v_max_per_phone := v_num::integer;
  ELSE
    v_max_per_phone := 0;
  END IF;
  -- «usedByPhones» در صورت وجود باید آرایهٔ رشته‌ها باشد؛ فقط نبودنِ کامل کلید به fallback خالی می‌رسد (هر مسیر، مستقل از سقف)
  IF v_cd ? 'usedByPhones' THEN
    IF jsonb_typeof(v_cd->'usedByPhones') <> 'array' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'کد تخفیف در حال حاضر قابل استفاده نیست.');
    END IF;
    FOR v_raw IN SELECT value FROM jsonb_array_elements(v_cd->'usedByPhones') LOOP
      IF jsonb_typeof(v_raw) <> 'string' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'کد تخفیف در حال حاضر قابل استفاده نیست.');
      END IF;
    END LOOP;
  END IF;
  -- «usedByPhoneCounts» باید مستقل از فعال‌بودن سقف هر شماره اعتبارسنجی شود (ساختار + تمام مقدارها)
  IF v_cd ? 'usedByPhoneCounts' THEN
    IF jsonb_typeof(v_cd->'usedByPhoneCounts') <> 'object' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'کد تخفیف در حال حاضر قابل استفاده نیست.');
    END IF;
    FOR v_raw IN SELECT value FROM jsonb_each(v_cd->'usedByPhoneCounts') LOOP
      IF jsonb_typeof(v_raw) <> 'number' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'کد تخفیف در حال حاضر قابل استفاده نیست.');
      END IF;
      v_num := (v_raw::text)::numeric;
      IF v_num <> trunc(v_num) OR v_num < 0 OR v_num > 1000000 THEN
        RETURN jsonb_build_object('ok', false, 'error', 'کد تخفیف در حال حاضر قابل استفاده نیست.');
      END IF;
    END LOOP;
  END IF;
  -- شمارندهٔ شمارهٔ جاری را مستقل از سقف هر شماره می‌خوانیم (همان گیت مصرف)؛
  -- اگر روی ۱٬۰۰۰٬۰۰۰ باشد، سفارش با P0002 رد می‌شود — quote هم باید رد کند
  IF jsonb_typeof(v_cd->'usedByPhoneCounts') = 'object' AND v_cd->'usedByPhoneCounts' ? p_phone THEN
    -- کلید هدف قبلاً در حلقهٔ بالا اعتبارسنجی شده است
    v_count := (v_cd->'usedByPhoneCounts'->p_phone)::text::numeric::integer;
  ELSE
    v_used_by := case when v_cd ? 'usedByPhones' then v_cd->'usedByPhones' else '[]'::jsonb end;
    SELECT count(*) INTO v_count FROM jsonb_array_elements_text(v_used_by) AS t(p) WHERE t.p = p_phone;
  END IF;
  IF v_count >= 1000000 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'کد تخفیف در حال حاضر قابل استفاده نیست.');
  END IF;
  IF v_max_per_phone > 0 THEN
    -- منبع حقیقت: شمارندهٔ پایدار «usedByPhoneCounts»؛ فقط نبودنِ کلید به fallback آرایهٔ قدیمی می‌رود.
    IF v_count >= v_max_per_phone THEN
      RETURN jsonb_build_object('ok', false, 'error', 'این کد تخفیف قبلاً برای این شماره استفاده شده است.');
    END IF;
  END IF;

  v_type := coalesce(nullif(v_cd->>'type', ''), 'percent');
  BEGIN
    v_val := (v_cd->>'value')::numeric;
  EXCEPTION WHEN others THEN
    v_val := -1;
  END;

  IF v_type = 'percent' THEN
    IF v_val IS NULL OR v_val < 1 OR v_val > 100 THEN
      RETURN jsonb_build_object('ok', false, 'error', 'کد تخفیف نامعتبر است.');
    END IF;
    v_discount := floor((p_subtotal * v_val) / 100);
    v_cap := coalesce(nullif(v_cd->>'maxDiscountAmount', '')::bigint, 0);
    IF v_cap > 0 AND v_discount > v_cap THEN
      v_discount := v_cap;
    END IF;
  ELSE
    IF v_val IS NULL OR v_val < 1000 THEN
      RETURN jsonb_build_object('ok', false, 'error', 'کد تخفیف نامعتبر است.');
    END IF;
    v_discount := least(round(v_val)::bigint, p_subtotal);
  END IF;

  RETURN jsonb_build_object('ok', true, 'discount', v_discount, 'code', v_code);
END;
$func$;



-- ---------- فقط نقش سروری می‌تواند اجرا کند ----------
REVOKE ALL ON FUNCTION public.yehja_quote_coupon(text, bigint, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.yehja_quote_coupon(text, bigint, text) TO service_role;

COMMENT ON FUNCTION public.yehja_quote_coupon(text, bigint, text) IS
  'کوپن تراکنشی (fail-closed برای audience=phone: phones آرایهٔ غیرخالیِ دقیقاً ۱۱ نویسهٔ ASCII (char_length=11، octet_length=11) مطابق ^09[0-9]{9}$ + عضویت دقیق شماره کاربر — در غیر این صورت رد؛ audience فقط all|new|phone). خطاهای کاربر با ok:false برمی‌گردد؛ مصرف واقعی داخل yehja_place_order_transactional همان تراکنش انجام می‌شود.';
