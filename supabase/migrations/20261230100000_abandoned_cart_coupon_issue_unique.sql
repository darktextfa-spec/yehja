-- 20261230100000_abandoned_cart_coupon_issue_unique.sql
-- AUDIT-04 (بستن شکاف remaining): جلوگیری سختِ سطح دیتابیس از صدور کوپن تکراری برای یک سبد رهاشده.
-- آمادهٔ بازبینی مالک؛ روی هیچ محیط واقعی اجرا نشده است (شاخهٔ PR #3 فقط فایل را آماده می‌کند).
--
-- زمینه:
--   admin-api کوپن یادآوری سبد رهاشده را با شناسهٔ قطعیِ مشتق از cart (cpn-ac-<safe>-<fnv1a(cartId)>) و با
--   data.issuedFor='abandoned_cart' و data.issuedCartId=<cartId> صادر می‌کند و قبل از ارسال، coupon_code را روی سبد
--   با CAS روی claimed_by ذخیره می‌کند. بازیابی پس از crash کوپن قبلی را از روی issuedCartId پیدا و reuse می‌کند.
--   بدون UNIQUE INDEX زیر، دو worker (یا retry پس از crash بسیار دیرهنگام) در پنجره‌ای کوچک می‌توانند دو ردیف کوپن بسازند؛
--   این شاخص می‌بندد این پنجره را در خودِ دیتابیس — فارغ از هر باگی در لایهٔ اپلیکیشن.
--
-- پیش‌نیاز: جدول public.yehja_coupons موجود است (جدول تولیدی قبلی؛ schema کامل آن در این ریپو نیست).
--   این migration هیچ ستون جدیدی نمی‌سازد و هیچ داده‌ای را تغییر/حذف/بازنویسی نمی‌کند.
-- اثر: یک partial UNIQUE INDEX روی (data->>'issuedCartId') فقط برای کوپن‌های صادرشده برای سبد رهاشده.
--   ردیف‌های قبلیِ abandoned_cart تداخل‌دار (اگر وجود داشته باشند) باعث شکستِ ساخت index می‌شوند — نه حذف؛
--   در این حالت migration عمداً fail می‌کند تا مالک تداخل را دستی بررسی کند (داده‌ها حذف نمی‌شوند).
-- سازگاری: دادهٔ زنده دست‌نخورده می‌ماند؛ index اضافه‌شده فقط روی کوپن‌های جدید/موجودِ این نوع اثر می‌گذارد.
--   کوپن‌های یک‌بارمصرف قبلی (abandoned_cart قدیمی بدون issuedCartId در data) زیر این شاخص قرار نمی‌گیرند
--   چون data->>'issuedCartId' برایشان NULL است و partial index آن‌ها را پوشش نمی‌دهد — دست‌نخورده می‌مانند.
-- rollback: DROP INDEX IF EXISTS public.yehja_coupons_abandoned_cart_issue_unique; — هیچ داده‌ای از بین نمی‌رود.
CREATE UNIQUE INDEX IF NOT EXISTS yehja_coupons_abandoned_cart_issue_unique
  ON public.yehja_coupons ((data->>'issuedCartId'))
  WHERE data->>'issuedFor' = 'abandoned_cart'
    AND data->>'issuedCartId' IS NOT NULL
    AND length(data->>'issuedCartId') > 0;

COMMENT ON INDEX public.yehja_coupons_abandoned_cart_issue_unique IS
  'AUDIT-04 — تضمین یکتاییِ صدور کوپن یادآوری سبد رهاشده: دقیقاً یک کوپن abandoned_cart برای هر issuedCartId. '
  'مکملِ مسیر اپلیکیشنی (شناسهٔ قطعی + reuse از روی issuedCartId + CAS ذخیرهٔ coupon_code). '
  'IF NOT EXISTS: اجرای مجدد بی‌خطر؛ rollback = DROP INDEX. هیچ داده‌ای حذف نمی‌شود.';
