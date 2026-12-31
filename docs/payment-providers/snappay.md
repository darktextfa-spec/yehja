# SnappPay — وضعیت قرارداد: BLOCKED_PENDING_OFFICIAL_SPEC

**وضعیت:** `blocked` — هیچ فراخوانی شبکه‌ای انجام نمی‌شود تا مالک قرارداد رسمی را تأیید کند.
**منابع بررسی‌شده (2026-12-08):**
- صفحات رسمی آکادمی اسنپ‌پی (`academy.snapppay.ir` — راهنمای اتصال/فعال‌سازی): Base URL تولید `https://api.snapppay.ir`، کلیدها از پرتال پذیرندگان (`portal.snapppay.ir` ← «توسعه فنی» ← «دسترسی‌های فنی»): Client ID، Username، Client Secret، Password (نمایش Secret/Password یک‌بارمصرف است؛ بازتولید، قبلی‌ها را باطل می‌کند)؛ whitelist کردن IP خروجی سرور از طریق تیکت پرتال الزامی است.
- مستند کامل API فقط پشت ورود پرتال منتشر شده و در دسترس نبود؛ دو تلاش برای `developers.snapppay.ir` و `docs.snapppay.ir` ناموفق بود.
- مستند ثالث (wpirani.ir) و چند کلاینت متن‌باز جامعه (payvand، Laravel/Bagisto و…) — فقط برای شناخت خانوادهٔ endpointها خوانده شدند و **قرارداد رسمی محسوب نمی‌شوند**.

## آنچه فعلاً در کد وجود دارد (غیرفعال)

آداپتر `payments/snappay.ts` رابط کامل را پیاده کرده اما هر عملیات شبکه‌ای پشت دروازهٔ `BLOCKED_PENDING_OFFICIAL_SPEC` است. شکل‌های زیر از منابع ثالث/جامعه آمده‌اند و **تأییدنشده**‌اند؛ صرفاً ساختار DTO/پیکربندی را آماده نگه می‌دارند:

- OAuth Password Grant با Basic (`scope=online-merchant`) روی `POST /api/online/v1/oauth/token`
- `GET /api/online/offer/v1/eligible?amount=` (ریال)
- `POST /api/online/payment/v1/token` با `paymentMethodTypeDto=INSTALLMENT` و cartList؛ قاعدهٔ `sum(items) − discount == amount`
- Callback با `state=OK` (فقط راهنما)
- `POST .../verify` سپس `POST .../settle` (در منابع ثالث هر دو الزامی دانسته شده‌اند؛ پرداخت Verify‌شدهٔ تسویه‌نشده توسط اسنپ‌پی برگشت داده می‌شود)
- `POST .../cancel` و `.../revert`، `GET .../status?paymentToken=`، `POST .../update`
- عودت جزئی: پشتیبانی نمی‌شود → عودت کامل با Cancel (در صورت تأیید قرارداد)

## برای فعال‌سازی (اقدام مالک)

1. مستند رسمی API را از پرتال فنی اسنپ‌پی دریافت و با جدول بالا تطبیق دهید؛ اختلاف‌ها (endpoint، فیلدها، ترتیب Verify/Settle، کدهای خطا، واحد مبلغ) باید به‌روزرسانی شوند.
2. در پنل مالک گزینهٔ «قرارداد رسمی API پرتال را خوانده و تأیید می‌کنم» را روشن کنید و ثبت کنید.
3. IP خروجی Edge Function را whitelist کنید و گزینهٔ مربوط را در پنل علامت بزنید.
4. چهار کلید (`SNAPPAY_CLIENT_ID/SECRET/USERNAME/PASSWORD`) را فقط در «تنظیمات ← کلیدها» ثبت کنید.
5. ابتدا تیکت تست Sandbox از پنل ساخته و تأیید سروربه‌سرور بررسی شود؛ سپس Live.

تا این مراحل، پرداخت اسنپ‌پی در Checkout نمایش داده نمی‌شود (ردیف «فعلاً در دسترس نیست» حفظ می‌شود).
