-- 20261227081555_place_order_transactional.sql
-- ساخته‌شده با «supabase migration new» (Supabase CLI v3.8.0)؛ روی دیتابیس production اجرا نشده است.
-- ثبت سفارش تراکنشی برای فروشگاه یه‌جا — آمادهٔ بازبینی مالک؛ روی دیتابیس واقعی اجرا نشده است.
--
-- اهداف:
--  ۱) قید یکتای دیتابیس روی (user_id, data->>'idempotencyKey') برای سفارش‌های دارای کلید.
--  ۲) RPC واحد و تراکنشی برای ثبت سفارش: قفل‌گذاری هم‌زمانی کلید، تشخیص سفارش قبلی،
--     اعتبارسنجی و کسر موجودی با FOR UPDATE، اعتبارسنجی کوپن (با قفل ردیف کوپن) و ارسال، درج سفارش — همگی در یک تراکنش.
--  ۳) شکست هر مرحله ⇒ Rollback کامل (هیچ موجودی‌ای بدون سفارش ثبت نمی‌ماند).
--  ۴) ایندکس یکتای سراسری قدیمی «yehja_orders_idempotency_key_idx» فقط پس از ساخت و اعتبارسنجی ساختاریِ دقیقِ ایندکس ترکیبی حذف می‌شود؛
--     تعریف اشتباه/ناقص/تنگ‌ترِ ایندکس ترکیبی یا باقی‌ماندن ایندکس قدیمی ⇒ Migration متوقف و هیچ داده‌ای تغییر نمی‌کند.
--  ۵) تابع واقعی تریگر «public.yehja_decrement_stock()» (بدون آرگومان، RETURNS trigger) فقط از نظر امنیتی ایمن می‌شود
--     (search_path خالی + اشیاء schema-qualified + REVOKE از PUBLIC)؛ امضا و رفتار کسر آن حفظ می‌شود؛
--     تابعِ ساخته‌شدهٔ اشتباه «public.yehja_orders_decrement_stock()» حذف می‌شود.
--  ۶) مصرف کوپن علاوه بر usedCount، در «usedByPhoneCounts» (شمارندهٔ پایدار per-phone) ثبت می‌شود؛
--     آرایهٔ قدیمی «usedByPhones» فقط برای سازگاری عقب‌رو نگه داشته می‌شود و دیگر مبنای تصمیم نیست.
--  اگر کلیدهای تکراری موجود باشند، مرحلهٔ ۱ با خطا متوقف می‌شود و هیچ داده‌ای دست نمی‌خورد.
--
-- نکات امنیتی:
--  - «yehja_quote_coupon» و «yehja_place_order_transactional» با SECURITY INVOKER ساخته می‌شوند (نه DEFINER):
--    مجوزهای واقعیِ فراخوانی‌کننده حاکم است؛ service_role در Supabase از RLS عبور می‌کند و فقط همان نقش EXECUTE دارد ⇒
--    مسیر anon/authenticated حتی در صورت اشتباه در مجوزها هم با RLS/نبودِ GRANT روی جدول‌ها fail-closed می‌ماند.
--    (تابعِ legacy تریگر «public.yehja_decrement_stock()» عمداً SECURITY DEFINER نگه داشته می‌شود — به مرحلهٔ ۴.۱ نگاه کنید.)
--  - search_path روی رشتهٔ خالی تنظیم شده و همهٔ اشیاء با public. کوالیفای شده‌اند.
--  - خطاهای کنترلی با errcode: 22023 ورودی نامعتبر · P0001 موجودی ناکافی · P0002 کوپن · P0003 روش ارسال · P0004 محصول · P0005 تنظیمات ارسال
--  - Trigger legacy «yehja_orders_decrement_stock» (AFTER INSERT روی yehja_orders) به تابع «public.yehja_decrement_stock()» وصل است؛
--    این تابع در مرحلهٔ ۴.۱ فقط از نظر امنیتی ایمن می‌شود (search_path خالی + اشیاء schema-qualified + REVOKE از PUBLIC) — امضا و رفتار حفظ می‌شود.
--    این تریگر عملاً بدون‌اثر است (به‌دنبال item->>'productId' می‌گردد، ولی اقلام با کلید «id» ذخیره می‌شوند).
--    اگر روزی کلید اقلام به productId تغییر کرد، این تریگر ناگهان فعال می‌شود و کسر موجودی تکراری رخ می‌دهد — قبل از چنین تغییری با مالک هماهنگ شود.
--  - search_path خالی است و همهٔ اشیاء با public. کوالیفای شده‌اند.
--  - هیچ دادهٔ کاربری یا secret در متن تابع وجود ندارد.

-- ---------- مرحلهٔ ۱: پیش‌بررسی تکراری‌ها (بدون هیچ تغییری؛ در صورت وجود تکرار فقط abort) ----------
DO $$
DECLARE
  dup_groups integer;
BEGIN
  SELECT count(*) INTO dup_groups
  FROM (
    SELECT user_id, data->>'idempotencyKey' AS k
    FROM public.yehja_orders
    WHERE jsonb_typeof(data) = 'object' AND data ? 'idempotencyKey'
    GROUP BY user_id, k
    HAVING count(*) > 1
  ) d;
  IF dup_groups > 0 THEN
    RAISE EXCEPTION 'migration aborted: % duplicate (user_id, idempotencyKey) group(s) found; no data was changed', dup_groups;
  END IF;
END $$;

-- ---------- مرحلهٔ ۲: قید یکتای جزئی (فقط ردیف‌های دارای کلید معتبر) ----------
CREATE UNIQUE INDEX IF NOT EXISTS yehja_orders_user_idempotency_key
  ON public.yehja_orders (user_id, (data->>'idempotencyKey'))
  WHERE jsonb_typeof(data) = 'object' AND data ? 'idempotencyKey';

-- ---------- مرحلهٔ ۲.۱: اعتبارسنجی ساختاریِ دقیق ایندکس ترکیبی — بدون آن، حذف ایندکس قدیمی انجام نمی‌شود ----------
-- فقط «وجود» یا substring در definition کافی نیست؛ باید دقیقاً همان تعریفِ مورد انتظار را داشته باشد:
--   * روی جدول public.yehja_orders؛ indisvalid و indisunique؛
--   * دقیقاً دو key attribute (indnatts/indnkeyatts = 2) — نه بیشتر و نه کمتر؛
--   * کلید اول دقیقاً ستون user_id؛ کلید دوم یک expression (indkey=0) با عبارت «data->>'idempotencyKey'»؛
--   * predicate دقیقاً همان شرط جزئیِ مورد انتظار؛
--   * هیچ attribute اضافی یا predicate محدودتری وجود نداشته باشد.
-- مرجع: همان تعریف روی یک جدول موقتی ساخته و رندرینگ indexprs/indpred دو طرف مقایسه می‌شود (بدون وابستگی به قالب متن خام).
DO $$
DECLARE
  v_idx pg_index%ROWTYPE;
  v_keys smallint[];
  v_user_attnum smallint;
  v_real_expr text;
  v_real_pred text;
  v_tmp_expr text;
  v_tmp_pred text;
BEGIN
  SELECT i.* INTO v_idx
  FROM pg_index i
  JOIN pg_class c ON c.oid = i.indexrelid
  WHERE c.relname = 'yehja_orders_user_idempotency_key' AND c.relnamespace = 'public'::regnamespace;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'migration aborted: composite index yehja_orders_user_idempotency_key not present after creation; legacy index left untouched';
  END IF;

  IF v_idx.indisvalid IS DISTINCT FROM true OR v_idx.indisunique IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'migration aborted: composite index failed validation (valid=%, unique=%); legacy index left untouched', v_idx.indisvalid, v_idx.indisunique;
  END IF;
  IF v_idx.indrelid IS DISTINCT FROM 'public.yehja_orders'::regclass THEN
    RAISE EXCEPTION 'migration aborted: composite index failed validation (wrong relation); legacy index left untouched';
  END IF;
  IF v_idx.indnatts IS DISTINCT FROM 2 OR v_idx.indnkeyatts IS DISTINCT FROM 2 THEN
    RAISE EXCEPTION 'migration aborted: composite index failed validation (expected exactly 2 key attributes, got % attributes / % key attrs); legacy index left untouched', v_idx.indnatts, v_idx.indnkeyatts;
  END IF;

  -- int2vector::smallint[] آرایهٔ ۰-مبنایی می‌دهد؛ با string_to_array صریحاً ۱-مبنایی می‌گیریم
  v_keys := string_to_array(v_idx.indkey::text, ' ')::smallint[];
  SELECT a.attnum INTO v_user_attnum
  FROM pg_attribute a
  WHERE a.attrelid = 'public.yehja_orders'::regclass AND a.attname = 'user_id' AND NOT a.attisdropped;
  IF v_user_attnum IS NULL OR v_keys[1] IS DISTINCT FROM v_user_attnum THEN
    RAISE EXCEPTION 'migration aborted: composite index failed validation (first key attribute is not user_id); legacy index left untouched';
  END IF;
  IF v_keys[2] IS DISTINCT FROM 0 THEN
    RAISE EXCEPTION 'migration aborted: composite index failed validation (second key is not an expression); legacy index left untouched';
  END IF;

  v_real_expr := pg_get_expr(v_idx.indexprs, v_idx.indrelid);
  v_real_pred := pg_get_expr(v_idx.indpred, v_idx.indrelid);

  -- مرجع: ساخت همان تعریف روی جدول موقتی و مقایسهٔ ساختاریِ رندرینگ
  CREATE TEMP TABLE _yehja_idx_check (user_id text, data jsonb) ON COMMIT DROP;
  CREATE UNIQUE INDEX _yehja_idx_check_idx
    ON _yehja_idx_check (user_id, (data->>'idempotencyKey'))
    WHERE jsonb_typeof(data) = 'object' AND data ? 'idempotencyKey';
  SELECT pg_get_expr(i.indexprs, i.indrelid), pg_get_expr(i.indpred, i.indrelid)
  INTO v_tmp_expr, v_tmp_pred
  FROM pg_index i
  JOIN pg_class c ON c.oid = i.indexrelid
  WHERE c.relname = '_yehja_idx_check_idx';
  DROP TABLE _yehja_idx_check;

  IF v_real_expr IS DISTINCT FROM v_tmp_expr THEN
    RAISE EXCEPTION 'migration aborted: composite index failed validation (expression mismatch: %); legacy index left untouched', v_real_expr;
  END IF;
  IF v_real_pred IS DISTINCT FROM v_tmp_pred THEN
    RAISE EXCEPTION 'migration aborted: composite index failed validation (predicate mismatch: %); legacy index left untouched', v_real_pred;
  END IF;
END $$;

-- ---------- مرحلهٔ ۲.۲: حذف کنترل‌شدهٔ ایندکس یکتای سراسری قدیمی ----------
-- فقط پس از ساخت و تأیید ایندکس ترکیبی. یکتایی ترکیبی (user_id, key) امنیت را تضعیف نمی‌کند:
-- dedup فقط به سفارش قبلیِ همان کاربر نیاز دارد و نباید کلید کاربر دیگری را لو بدهد.
-- اگر «yehja_orders_idempotency_key_idx» ایندکس نباشد (مثلاً constraint)، DROP INDEX شکست می‌خورد ⇒ کل Migration rollback می‌شود (ایمن).
DROP INDEX IF EXISTS public.yehja_orders_idempotency_key_idx;

-- ---------- مرحلهٔ ۲.۳: تأیید حذف ایندکس قدیمی ----------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public' AND indexname = 'yehja_orders_idempotency_key_idx'
  ) THEN
    RAISE EXCEPTION 'migration aborted: legacy index yehja_orders_idempotency_key_idx still exists';
  END IF;
END $$;

-- ---------- مرحلهٔ ۳: تابع کوپن تراکنشی (منبع واحد حقیقت برای اعتبارسنجی کوپن) ----------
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

  v_audience := coalesce(nullif(v_cd->>'audience', ''), 'all');
  IF v_audience = 'new' THEN
    IF EXISTS (
      SELECT 1 FROM public.yehja_orders
      WHERE customer_phone = p_phone AND status NOT IN ('cancelled', 'refunded')
      LIMIT 1
    ) THEN
      RETURN jsonb_build_object('ok', false, 'error', 'این کد فقط برای اولین خرید شما معتبر است.');
    END IF;
  ELSIF v_audience = 'phone' THEN
    v_phones := case when jsonb_typeof(v_cd->'phones') = 'array' then v_cd->'phones' else '[]'::jsonb END;
    IF jsonb_array_length(v_phones) > 0 AND NOT (v_phones @> to_jsonb(p_phone)) THEN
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

-- ---------- مرحلهٔ ۴: ثبت سفارش تراکنشی ----------
CREATE OR REPLACE FUNCTION public.yehja_place_order_transactional(
  p_user_id text,
  p_customer_name text,
  p_customer_phone text,
  p_items jsonb,
  p_address_line text,
  p_note text,
  p_shipping_method_id text,
  p_coupon_code text,
  p_idempotency_key text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $func$
DECLARE
  v_key text := trim(coalesce(p_idempotency_key, ''));
  v_now timestamptz := now();
  v_order_id text;
  v_code text;
  v_item jsonb;
  v_id text;
  v_qty integer;
  v_prod record;
  v_sale numeric;
  v_price bigint;
  v_unit bigint;
  v_subtotal bigint := 0;
  v_lines jsonb := '[]'::jsonb;
  v_quote jsonb;
  v_discount bigint := 0;
  v_coupon_code text := upper(trim(coalesce(p_coupon_code, '')));
  v_settings jsonb;
  v_misc jsonb;
  v_methods jsonb;
  v_free_threshold bigint := 0;
  v_default_cost bigint := 0;
  v_shipping_cost bigint := 0;
  v_shipping_name text := 'ارسال استاندارد فروشگاه یه جا';
  v_shipping_method_id text := trim(coalesce(p_shipping_method_id, ''));
  v_total bigint;
  v_existing public.yehja_orders%ROWTYPE;
  v_nrows integer;
  v_used_by text[];
  v_coupon_data jsonb;
  v_counts jsonb;
  v_phone_count integer;
  v_raw jsonb;
  v_num numeric;
  v_used_consume integer;
BEGIN
  -- (۱) کلید: الزامی و معتبر (هم‌ردیف با اعتبارسنجی Edge)
  IF length(v_key) < 8 OR length(v_key) > 80 OR v_key !~ '^[A-Za-z0-9][A-Za-z0-9_:.-]{7,79}$' THEN
    RAISE EXCEPTION 'invalid idempotency key' USING errcode = '22023';
  END IF;

  -- (۲) سبد: ۱..۳۰ آیتم، qty ۱..۹۹
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array'
     OR jsonb_array_length(p_items) = 0 OR jsonb_array_length(p_items) > 30 THEN
    RAISE EXCEPTION 'invalid items' USING errcode = '22023';
  END IF;

  -- (۳) قفل تراکنشی روی جفت (کاربر، کلید) — سریال‌سازی تلاش‌های هم‌زمان همین تلاش
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id || ':' || v_key, 0));

  -- (۴) سفارش قبلی همین کاربر با همین کلید → همان برگردد؛ هیچ تغییری انجام نمی‌شود
  SELECT * INTO v_existing
  FROM public.yehja_orders
  WHERE user_id = p_user_id
    AND jsonb_typeof(data) = 'object'
    AND data ? 'idempotencyKey'
    AND data->>'idempotencyKey' = v_key
  LIMIT 1;
  IF FOUND THEN
    RETURN jsonb_build_object('deduplicated', true, 'order', to_jsonb(v_existing));
  END IF;

  -- (۵) محصولات: قفل FOR UPDATE با ترتیب id (جلوگیری از deadlock)، اعتبارسنجی و قیمت قطعی
  FOR v_item IN
    SELECT value FROM jsonb_array_elements(p_items) AS t(value) ORDER BY t.value->>'id'
  LOOP
    v_id := trim(coalesce(v_item->>'id', ''));
    BEGIN
      v_qty := (v_item->>'qty')::integer;
    EXCEPTION WHEN others THEN
      RAISE EXCEPTION 'invalid qty for item %', v_id USING errcode = '22023';
    END;
    IF length(v_id) = 0 OR length(v_id) > 120 OR v_qty IS NULL OR v_qty < 1 OR v_qty > 99 THEN
      RAISE EXCEPTION 'invalid item' USING errcode = '22023';
    END IF;

    SELECT id, title, price, stock, is_active, data INTO v_prod
    FROM public.yehja_products
    WHERE id = v_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'product not found: %', v_id USING errcode = 'P0004';
    END IF;
    IF v_prod.is_active = false THEN
      RAISE EXCEPTION 'product inactive: %', left(coalesce(v_prod.title, v_id), 80) USING errcode = 'P0004';
    END IF;

    v_price := greatest(0, coalesce(floor(coalesce(v_prod.price, 0))::bigint, 0));
    v_unit := v_price;
    BEGIN
      v_sale := nullif(v_prod.data->>'salePrice', '')::numeric;
      IF v_sale IS NOT NULL AND v_sale > 0 AND v_sale < v_price THEN
        v_unit := floor(v_sale)::bigint;
      END IF;
    EXCEPTION WHEN others THEN
      v_unit := v_price; -- دادهٔ مخدوش salePrice → قیمت مبنا
    END;

    IF v_prod.stock < v_qty THEN
      RAISE EXCEPTION 'insufficient stock for: %', left(coalesce(v_prod.title, v_id), 80) USING errcode = 'P0001';
    END IF;

    UPDATE public.yehja_products
    SET stock = stock - v_qty
    WHERE id = v_id AND stock >= v_qty;
    GET DIAGNOSTICS v_nrows = ROW_COUNT;
    IF v_nrows <> 1 THEN
      RAISE EXCEPTION 'insufficient stock for: %', left(coalesce(v_prod.title, v_id), 80) USING errcode = 'P0001';
    END IF;

    v_subtotal := v_subtotal + v_unit * v_qty;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'id', v_id,
      'title', left(coalesce(v_prod.title, 'محصول'), 180),
      'qty', v_qty,
      'unitPrice', v_unit
    ));
  END LOOP;

  -- (۶) کوپن داخل همین تراکنش (منبع واحد حقیقت)
  IF v_coupon_code <> '' THEN
    v_quote := public.yehja_quote_coupon(v_coupon_code, v_subtotal, p_customer_phone);
    IF (v_quote->>'ok')::boolean = false THEN
      RAISE EXCEPTION '%', coalesce(v_quote->>'error', 'کد تخفیف نامعتبر است.') USING errcode = 'P0002';
    END IF;
    v_discount := coalesce((v_quote->>'discount')::bigint, 0);
    v_coupon_code := coalesce(v_quote->>'code', v_coupon_code);
  END IF;

  -- (۷) ارسال: از تنظیمات/متادیتا خوانده می‌شود؛ روش ناشناختهٔ صریح = خطا (نه ارسال مجانی خاموش)
  SELECT data INTO v_settings FROM public.yehja_settings WHERE id = 'main' LIMIT 1;
  IF NOT FOUND THEN
    -- بدون ردیف تنظیمات، «حمل مجانی خاموش» می‌شود — سفارش نباید با پیش‌فرض خاموش ثبت شود
    RAISE EXCEPTION 'shipping settings unavailable' USING errcode = 'P0005';
  END IF;
  BEGIN
    v_free_threshold := greatest(0, coalesce(nullif(v_settings->>'freeShippingThreshold', '')::bigint, 0));
    v_default_cost := greatest(0, coalesce(nullif(v_settings->>'defaultShippingCost', '')::bigint, 0));
  EXCEPTION WHEN others THEN
    RAISE EXCEPTION 'shipping settings unreadable' USING errcode = 'P0005';
  END;
  v_shipping_cost := v_default_cost;

  IF v_shipping_method_id <> '' THEN
    SELECT data INTO v_misc FROM public.yehja_misc WHERE key = 'shippingMethods' LIMIT 1;
    v_methods := case when v_misc IS NOT NULL AND jsonb_typeof(v_misc) = 'array' then v_misc else '[]'::jsonb END;
    PERFORM 1
    FROM jsonb_array_elements(v_methods) AS m
    WHERE coalesce(m->>'id', '') = v_shipping_method_id
      AND coalesce((m->>'isActive')::text, 'true') <> 'false'
    LIMIT 1;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'invalid shipping method' USING errcode = 'P0003';
    END IF;
    SELECT greatest(0, coalesce(nullif(m->>'cost', '')::bigint, 0)),
           left(coalesce(nullif(m->>'title', ''), v_shipping_name), 120)
    INTO v_shipping_cost, v_shipping_name
    FROM jsonb_array_elements(v_methods) AS m
    WHERE coalesce(m->>'id', '') = v_shipping_method_id
    LIMIT 1;
  END IF;

  IF v_free_threshold > 0 AND (v_subtotal - v_discount) >= v_free_threshold THEN
    v_shipping_cost := 0;
  END IF;

  v_total := greatest(0, v_subtotal - v_discount + v_shipping_cost);
  -- شناسهٔ داخلی: uuid کامل بدون خط تیره (نمایش ۱۲۸ بیتی UUIDv4 — ۱۲۲ بیت تصادفی) — هیچ برخورد عملی ندارد؛ id موجود «o-...» فقط برای سفارش‌های قبلی حفظ می‌شود
  v_order_id := 'o-' || replace(gen_random_uuid()::text, '-', '');
  -- شناسهٔ عمومی سفارش: ۱۶ رقم hex نخستِ uuid v4؛ UUIDv4 در کل ۱۲۲ بیت تصادفی دارد، اما نویسهٔ سیزدهم UUID ثابتِ نسخه («4») است،
  -- پس این ۱۶ نویسه عملاً ۶۰ بیت فضای تصادفی دارند (≈ ۱.۱۵×۱۰^۱۸ ترکیب — حدود ۱.۳×۱۰^۱۲ برابر بزرگ‌تر از ۶ رقم قبلی)؛
  -- یکتایی با ایندکس یکتای موجود order_number حفظ و تضمین می‌شود؛ هیچ سفارش موجودی بازنویسی نمی‌شود.
  v_code := 'YHJ-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16));

  -- (۸) درج سفارش + مصرف اتمیک کوپن (usedCount + شمارندهٔ پایدار usedByPhoneCounts + آرایهٔ قدیمی usedByPhones) داخل همان تراکنش
  INSERT INTO public.yehja_orders (
    id, order_number, user_id, customer_name, customer_phone,
    total_amount, payment_provider, payment_status, status, data, created_at, updated_at
  ) VALUES (
    v_order_id, v_code, p_user_id, left(coalesce(p_customer_name, ''), 120), p_customer_phone,
    v_total, 'cod', 'pending', 'pending',
    jsonb_build_object(
      'items', v_lines,
      'subtotal', v_subtotal,
      'shippingCost', v_shipping_cost,
      'shippingMethod', v_shipping_name,
      'shippingMethodId', nullif(v_shipping_method_id, ''),
      'discount', v_discount,
      'couponCode', nullif(v_coupon_code, ''),
      'addressLine', p_address_line,
      'note', coalesce(p_note, ''),
      'idempotencyKey', v_key,
      'createdAt', (extract(epoch from v_now) * 1000)::bigint,
      'note_internal', 'پرداخت هنگام تحویل — تأیید نهایی بعد از دریافت وجه توسط تیم یه جا'
    ),
    v_now, v_now
  )
  RETURNING * INTO v_existing;

  IF v_coupon_code <> '' THEN
    -- زیر همان قفل ردیف کوپنی که در «yehja_quote_coupon» گرفته شد، مصرف ثبت می‌شود.
    -- منبع حقیقت: شمارندهٔ پایدار «usedByPhoneCounts» (شیء JSON: شماره → تعداد). بریده‌شدن آرایهٔ قدیمی
    -- هیچ اثر کاهشی روی شمارنده ندارد.
    SELECT coalesce(data, '{}'::jsonb) INTO v_coupon_data
    FROM public.yehja_coupons WHERE code = v_coupon_code;
    -- اعتبارسنجی سخت «usedCount» قبل از مصرف (دفاع در عمق؛ اعتبارسنجی یکسان در quote انجام شده است)
    IF v_coupon_data ? 'usedCount' THEN
      IF jsonb_typeof(v_coupon_data->'usedCount') <> 'number' THEN
        RAISE EXCEPTION 'کد تخفیف در حال حاضر قابل استفاده نیست.' USING errcode = 'P0002';
      END IF;
      v_num := (v_coupon_data->'usedCount')::text::numeric;
      IF v_num <> trunc(v_num) OR v_num < 0 OR v_num > 2147483647 THEN
        RAISE EXCEPTION 'کد تخفیف در حال حاضر قابل استفاده نیست.' USING errcode = 'P0002';
      END IF;
      v_used_consume := v_num::integer;
    ELSE
      v_used_consume := 0;
    END IF;
    IF jsonb_typeof(v_coupon_data->'usedByPhoneCounts') = 'object' THEN
      v_counts := v_coupon_data->'usedByPhoneCounts';
      -- اعتبارسنجی کل شمارنده‌ها (fail-closed): هر کلید باید عددِ صحیحِ غیرمنفیِ ≤ ۱٬۰۰۰٬۰۰۰ باشد
      FOR v_raw IN SELECT value FROM jsonb_each(v_counts) LOOP
        IF jsonb_typeof(v_raw) <> 'number' THEN
          RAISE EXCEPTION 'کد تخفیف در حال حاضر قابل استفاده نیست.' USING errcode = 'P0002';
        END IF;
        v_num := (v_raw::text)::numeric;
        IF v_num <> trunc(v_num) OR v_num < 0 OR v_num > 1000000 THEN
          RAISE EXCEPTION 'کد تخفیف در حال حاضر قابل استفاده نیست.' USING errcode = 'P0002';
        END IF;
      END LOOP;
    ELSIF v_coupon_data ? 'usedByPhoneCounts' THEN
      -- کلید موجود ولی نه object ⇒ دادهٔ خراب ⇒ fail-closed
      RAISE EXCEPTION 'کد تخفیف در حال حاضر قابل استفاده نیست.' USING errcode = 'P0002';
    ELSE
      v_counts := '{}'::jsonb;
    END IF;
    -- «usedByPhones» در صورت وجود باید آرایهٔ رشته‌ها باشد (مستقل از سقف هر شماره)؛ در غیر این‌صورت P0002
    IF v_coupon_data ? 'usedByPhones' THEN
      IF jsonb_typeof(v_coupon_data->'usedByPhones') <> 'array' THEN
        RAISE EXCEPTION 'کد تخفیف در حال حاضر قابل استفاده نیست.' USING errcode = 'P0002';
      END IF;
      FOR v_raw IN SELECT value FROM jsonb_array_elements(v_coupon_data->'usedByPhones') LOOP
        IF jsonb_typeof(v_raw) <> 'string' THEN
          RAISE EXCEPTION 'کد تخفیف در حال حاضر قابل استفاده نیست.' USING errcode = 'P0002';
        END IF;
      END LOOP;
    END IF;
    IF v_counts ? p_customer_phone THEN
      -- سخت‌گیری fail-closed: فقط نبودنِ کلید به fallback آرایهٔ قدیمی می‌رود؛ کلید خراب = خطای P0002 و rollback کامل
      v_raw := v_counts->p_customer_phone;
      IF jsonb_typeof(v_raw) <> 'number' THEN
        RAISE EXCEPTION 'کد تخفیف در حال حاضر قابل استفاده نیست.' USING errcode = 'P0002';
      END IF;
      v_num := (v_raw::text)::numeric;
      IF v_num <> trunc(v_num) OR v_num < 0 OR v_num > 1000000 THEN
        RAISE EXCEPTION 'کد تخفیف در حال حاضر قابل استفاده نیست.' USING errcode = 'P0002';
      END IF;
      v_phone_count := v_num::integer;
    ELSE
      -- ارتقای کوپن legacy (بدون شمارنده): از occurrenceهای آرایهٔ قدیمی مقداردهی می‌شود
      SELECT count(*) INTO v_phone_count
      FROM jsonb_array_elements_text(coalesce(v_coupon_data->'usedByPhones', '[]'::jsonb)) AS t(p)
      WHERE t.p = p_customer_phone;
    END IF;
    -- مرز کران شمارندهٔ هر شماره: اگر روی ۱٬۰۰۰٬۰۰۰ باشد، مصرف قبل از عبور رد می‌شود (fail-closed)
    IF v_phone_count >= 1000000 THEN
      RAISE EXCEPTION 'کد تخفیف در حال حاضر قابل استفاده نیست.' USING errcode = 'P0002';
    END IF;
    -- مرز کران شمارندهٔ کل: اگر روی ۲٬۱۴۷٬۴۸۳٬۶۴۷ باشد، مصرف قبل از overflow رد می‌شود (fail-closed)
    IF v_used_consume >= 2147483647 THEN
      RAISE EXCEPTION 'کد تخفیف در حال حاضر قابل استفاده نیست.' USING errcode = 'P0002';
    END IF;
    v_phone_count := v_phone_count + 1;
    v_counts := jsonb_set(v_counts, ARRAY[p_customer_phone], to_jsonb(v_phone_count), true);
    -- آرایهٔ قدیمی فقط برای سازگاری عقب‌رو نگه داشته می‌شود (بریده به ۱۰۰۰ ورود)؛ هرگز مبنای تصمیم نیست
    SELECT coalesce(array_agg(p ORDER BY ord), '{}') INTO v_used_by
    FROM (
      SELECT jsonb_array_elements_text(
               coalesce(v_coupon_data->'usedByPhones', '[]'::jsonb)
             ) AS p,
             row_number() OVER () AS ord
    ) s;
    v_used_by := array_append(v_used_by, p_customer_phone);
    IF coalesce(array_length(v_used_by, 1), 0) > 1000 THEN
      v_used_by := v_used_by[array_length(v_used_by, 1) - 999:array_length(v_used_by, 1)];
    END IF;
    UPDATE public.yehja_coupons
    SET data = jsonb_set(
          jsonb_set(
            jsonb_set(coalesce(data, '{}'::jsonb), '{usedCount}',
                      to_jsonb(v_used_consume + 1), true),
            '{usedByPhones}',
            to_jsonb(v_used_by),
            true
          ),
          '{usedByPhoneCounts}',
          v_counts,
          true
        )
    WHERE code = v_coupon_code;
  END IF;

  RETURN jsonb_build_object('deduplicated', false, 'order', to_jsonb(v_existing));

EXCEPTION
  WHEN unique_violation THEN
    -- قید یکتا: رقیب با همین (کاربر، کلید) commit کرده؛ هیچ تغییری از این تراکنش نمی‌ماند
    SELECT * INTO v_existing
    FROM public.yehja_orders
    WHERE user_id = p_user_id
      AND jsonb_typeof(data) = 'object'
      AND data ? 'idempotencyKey'
      AND data->>'idempotencyKey' = v_key
    LIMIT 1;
    IF FOUND THEN
      RETURN jsonb_build_object('deduplicated', true, 'order', to_jsonb(v_existing));
    END IF;
    RAISE;
END;
$func$;

-- ---------- مرحلهٔ ۴.۱: اصلاح تابع واقعیِ تریگر «yehja_decrement_stock()» (امضا دقیقاً حفظ می‌شود) ----------
-- پیش‌زمینهٔ ممیزی (راستی‌آزمایی‌شده): Trigger «yehja_orders_decrement_stock» AFTER INSERT روی yehja_orders
-- به تابع public.yehja_decrement_stock() (بدون آرگومان، RETURNS trigger، plpgsql، SECURITY DEFINER،
-- search_path=public) متصل است. تابع به‌دنبال item->>'productId' می‌گردد و اقلام سفارش‌های ما کلیدِ id دارند
-- ⇒ عملاً no-op است (کسر موجودی دوبار رخ نمی‌دهد).
-- این‌جا فقط امنیت تابع بسته می‌شود — نه امضا، نه نوع بازگشتی، نه رفتار:
--   * SECURITY DEFINER عمداً حفظ می‌شود (رفتار همان رفتار فعلی تولید می‌ماند؛ INSERT سفارش از نقش‌های مختلف
--     از جمله service_role بدون تغییر کار می‌کند)؛
--   * search_path = ''' خالی می‌شود و تمام اشیاء غیرسیستمی (public.yehja_products) schema-qualified می‌مانند
--     (pg_catalog همیشه به‌طور ضمنی جست‌وجو می‌شود)؛
--   * منطق کسر (فقط با productId) عیناً حفظ می‌شود.
CREATE OR REPLACE FUNCTION public.yehja_decrement_stock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $func$
DECLARE
  v_item jsonb;
  v_id text;
  v_qty integer;
BEGIN
  FOR v_item IN
    SELECT value FROM jsonb_array_elements(coalesce(NEW.data->'items', '[]'::jsonb)) AS t(value)
  LOOP
    v_id := nullif(v_item->>'productId', '');
    IF v_id IS NULL THEN
      CONTINUE; -- اقلام فعلی (کلید id) ⇒ no-op، همان رفتار production امروز
    END IF;
    BEGIN
      v_qty := (v_item->>'qty')::integer;
    EXCEPTION WHEN others THEN
      v_qty := 0;
    END;
    IF v_qty > 0 THEN
      UPDATE public.yehja_products SET stock = stock - v_qty WHERE id = v_id;
    END IF;
  END LOOP;
  RETURN NEW;
END;
$func$;

REVOKE ALL ON FUNCTION public.yehja_decrement_stock() FROM PUBLIC, anon, authenticated;
COMMENT ON FUNCTION public.yehja_decrement_stock() IS
  'تابع تریگر «yehja_orders_decrement_stock» (AFTER INSERT روی yehja_orders)؛ فقط با item->>''productId'' کسر می‌کند (اقلام id ⇒ no-op). SECURITY DEFINER با search_path خالی؛ اشیاء schema-qualified.';

-- ---------- مرحلهٔ ۴.۲: حذف تابعِ ساخته‌شدهٔ اشتباه (نام آن متعلق به Trigger است، نه تابع) ----------
-- نسخهٔ قبلی همین migration تابع trigger را با «yehja_orders_decrement_stock()» CREATE OR REPLACE می‌کرد؛
-- آن تابع هرگز به Trigger متصل نبود و بلااستفاده است (وابستگی مستند یا واقعی برایش یافت نشد؛
-- مرجع Trigger واقعی pg_proc با proname='yehja_decrement_stock' و pronargs=0 است).
DROP FUNCTION IF EXISTS public.yehja_orders_decrement_stock();

-- ---------- مرحلهٔ ۴.۳: محدودسازی EXECUTE RPCهای legacy (بدنه بدون تغییر) ----------
-- ممیزی: «yehja_decrement_stock(p_id text, p_qty integer) → boolean» (ACL تولید: postgres+service_role)،
-- «yehja_increment_stock(p_id text, p_qty integer) → boolean» و «yehja_bump_coupon(p_code text) → void».
-- بدنهٔ این‌ها خوانده/تغییر داده نمی‌شود؛ فقط EXECUTE از PUBLIC/anon/authenticated گرفته و به service_role داده می‌شود.
-- (تابع تریگر، بدون آرگومان، هم در این حلقه قرار می‌گیرد و فقط REVOKE بی‌اثرِ مضاعف می‌گیرد — GRANT به service_role بی‌ضرر است.)
DO $$
DECLARE
  r record;
  fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY['yehja_decrement_stock', 'yehja_increment_stock', 'yehja_bump_coupon'] LOOP
    FOR r IN
      SELECT p.oid,
             p.proname,
             pg_get_function_identity_arguments(p.oid) AS args
      FROM pg_proc p
      WHERE p.proname = fn AND p.pronamespace = 'public'::regnamespace
    LOOP
      EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM PUBLIC, anon, authenticated', r.proname, r.args);
      EXECUTE format('GRANT EXECUTE ON FUNCTION public.%I(%s) TO service_role', r.proname, r.args);
    END LOOP;
  END LOOP;
END $$;

-- ---------- مرحلهٔ ۵: فقط نقش سروری می‌تواند اجرا کند ----------
REVOKE ALL ON FUNCTION public.yehja_quote_coupon(text, bigint, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.yehja_place_order_transactional(text, text, text, jsonb, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.yehja_quote_coupon(text, bigint, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.yehja_place_order_transactional(text, text, text, jsonb, text, text, text, text, text) TO service_role;

COMMENT ON FUNCTION public.yehja_place_order_transactional IS
  'ثبت سفارش COD به‌صورت تراکنشی: advisory lock (user, idempotencyKey) + dedup + FOR UPDATE روی محصولات + اعتبارسنجی کوپن/ارسال + درج سفارش؛ همه اتمیک. خطاها با errcode: 22023 ورودی نامعتبر، P0001 موجودی ناکافی، P0002 کوپن، P0003 روش ارسال، P0004 محصول، P0005 تنظیمات ارسال.';
