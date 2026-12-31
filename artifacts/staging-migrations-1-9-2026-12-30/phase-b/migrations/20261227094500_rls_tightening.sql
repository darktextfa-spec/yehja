-- 20261227094500_rls_tightening.sql
-- محدودسازی سطح دسترسی مستقیم عمومی — آمادهٔ بازبینی مالک؛ روی production اجرا نشده است.
--
-- یافتهٔ ممیزی بند F: فرانت مستقیماً فقط از «yehja_products» و «yehja_categories» می‌خواند؛
-- سفارش‌ها/کاربران/Secretها/لاگ‌ها/تیکت‌ها/کوپن‌ها/نظرات/محتوا همگی از طریق Edge Function (admin-api) می‌روند.
-- بنابراین policyهای عمومی روی «yehja_coupons»، «yehja_misc» و «yehja_reviews» دسترسی مستقیم غیرضروری‌اند:
--   - کوپن‌های عمومی ⇒ کدها enumerable بودند (brute-force) — مصرف کوپن فقط از yehja_quote_coupon انجام می‌شود.
--   - yehja_misc عمومی ⇒ محتوای سایت (بنرها/FAQ) فقط از admin-api (store_info/misc_get) مصرف می‌شود.
--   - yehja_reviews عمومی (read + insert) ⇒ متن/دادهٔ خام کاربران بدون ماسک نام و خارج از moderation دیده/نوشته می‌شد؛
--     خواندن و ثبت نظرات فقط از reviews_list_public / review_submit می‌گذرد (ماسک نام، بررسی verifiedPurchase، صف moderation).
-- این Migration فقط policyها را حذف می‌کند؛ هیچ داده‌ای حذف/بازنویسی نمی‌شود. products/categories دست‌نخورده می‌مانند.
-- حذف policy = دسترسی anon/authenticated قطع می‌شود؛ service_role (BYPASSRLS) همیشه دسترسی دارد — admin-api بدون تغییر کار می‌کند.

-- حذف policy به‌تنهایی کافی نیست: RLS باید صریحاً فعال باشد وگرنه در محیطی که RLS غیرفعال است،
-- حذف policy هیچ سدی ایجاد نمی‌کند. این‌جا هر سه جدول صریحاً ENABLE می‌شوند و سپس فعال‌بودن تأیید می‌شود.
ALTER TABLE public.yehja_coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yehja_misc ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yehja_reviews ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  r record;
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['yehja_coupons', 'yehja_misc', 'yehja_reviews'] LOOP
    FOR r IN
      SELECT policyname FROM pg_policies
      WHERE schemaname = 'public' AND tablename = t
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', r.policyname, t);
    END LOOP;
  END LOOP;
END $$;

DO $$
DECLARE
  v_disabled text[];
BEGIN
  SELECT array_agg(c.relname) INTO v_disabled
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname IN ('yehja_coupons', 'yehja_misc', 'yehja_reviews')
    AND c.relrowsecurity = false;
  IF v_disabled IS NOT NULL THEN
    RAISE EXCEPTION 'migration aborted: RLS not enabled on: %', array_to_string(v_disabled, ', ');
  END IF;
END $$;

COMMENT ON TABLE public.yehja_coupons IS 'کوپن‌ها؛ خواندن/نوشتن فقط از admin-api (service_role). بدون policy عمومی.';
COMMENT ON TABLE public.yehja_misc IS 'محتوای misc سایت؛ خواندن فقط از admin-api (store_info/misc_get). بدون policy عمومی.';
COMMENT ON TABLE public.yehja_reviews IS 'نظرات؛ خواندن عمومی فقط از reviews_list_public (ماسک‌شده، approved). بدون policy عمومی؛ ثبت فقط از review_submit.';
