# DigiPay — قرارداد تأییدشدهٔ API

**وضعیت:** `verified` — پیاده‌سازی کامل و فعال (مشروط به پیکربندی مالک).
**منبع:** مستندات رسمی UPG دیجی‌پی — https://www.mydigipay.com/developers/docs/upg/
**نسخه/تاریخ بررسی:** 2026-12-08 (دسترسی از طریق صفحهٔ رسمی؛ هدر نسخهٔ API برابر `2022-02-02`).

## قرارداد

| مورد | مقدار رسمی |
|---|---|
| Base URL (Live) | `https://api.mydigipay.com/digipay/api` |
| واحد مبلغ | ریال (IRR) — تبدیل از مبلغ داخلی تومان ×۱۰ دقیقاً با bigint |
| احراز هویت | OAuth2 Password Grant: `POST oauth/token` با فرم `username,password,grant_type=password` و هدر Basic (`client_id`/`client_secret`)؛ `expires_in≈3599` |
| هدرهای ثابت | `Authorization: Bearer …`، `Agent: WEB`، `Digipay-Version: 2022-02-02` |
| Sandbox | در صفحات رسمی خوانده‌شده تأیید نشد (منابع ثالث `https://uat.mydigipay.info/digipay/api` را ذکر می‌کنند) → Endpoint محیط تست باید توسط مالک از دیجی‌پی دریافت و در پنل ثبت شود؛ در غیر این صورت Sandbox عمداً `NOT_CONFIGURED` است و هیچ آدرس حدسی فراخوانی نمی‌شود |

### عملیات

| عملیات | endpoint رسمی | نکات قراردادی پیاده‌سازی‌شده |
|---|---|---|
| ساخت تیکت خرید | `POST tickets/business?type=11` | بدنه: `amount` (ریال)، `cellNumber` (09…)، `providerId` یکتا ≤۱۰۰ کاراکتر، `callbackUrl`، اختیاری `basketDetailsDto`؛ پاسخ موفق: `redirectUrl` + `ticket` |
| بررسی واجد شرایط بودن (eligibility) | — | در UPG وجود ندارد → `UNSUPPORTED`؛ تصمیم نهایی هنگام ساخت تیکت گرفته می‌شود |
| Callback مرورگر | پارامترهای `amount,providerId,trackingCode,result(SUCCESS/FAILURE),type(11/5/13/24),isCredit,rrn,psp` | فقط «راهنما» است؛ GET خالی پس از لغو ممکن است. نوع خرید callback ممکن است با نوع تیکت فرق کند و مبنای Verify است |
| Verify | `POST purchases/verify?type={type callback}` با `{trackingCode,providerId}` | Idempotent؛ پنجرهٔ ۳ دقیقه‌ای (پس از آن Auto-Reverse، کد 9009)؛ موفقیت فقط HTTP 200 + `result.status=0`؛ سپس کنترل amount/providerId/trackingCode با رکورد ذخیره‌شده |
| تحویل خرید (Delivery) | `POST purchases/deliver` | فقط برای خریدهای اعتباری (type 5 و 13) و فقط پس از Verify موفق الزامی است |
| Settle | — | تسویهٔ جداگانه وجود ندارد؛ Verify نهایی‌سازی است |
| استعلام وضعیت خرید | — | در UPG وجود ندارد → `UNSUPPORTED` |
| لغو/برگشت دستی | — | وجود ندارد → `UNSUPPORTED`؛ Auto-Reverse پس از مهلت Verify انجام می‌شود |
| ثبت عودت | `POST refunds?type={0,11,5,13}` با `{providerId یکتا, amount ریال, saleTrackingCode}` | HTTP 200 فقط یعنی «ثبت شد»؛ نگاشت نوع خرید به نوع عودت از جدول رسمی (11→11، 5→5، 13→13، 24→0)؛ تکرار با id یکسان و دادهٔ متفاوت = 6024 |
| استعلام عودت | `GET refunds/{trackingCode}?type=…` | وضعیت 0/1/2 (موفق/ناموفق/در حال انجام)؛ 1121 = یافت نشد |

### کدهای خطای مهم (مستند رسمی)

| کد | معنا | رفتار پیاده‌سازی |
|---|---|---|
| 9009 | مهلت Verify تمام شده (Auto-Reverse) | failed — تلاش خودکار مجدد انجام نمی‌شود |
| 9011 | نتیجه نامشخص | `reconciliation_required` |
| 9022 | مبلغ عودت بیش از مانده | رد قبل/حین ثبت عودت |
| 6312 / 6313 | سرویس غیرفعال / ناموفق بدون retry خودکار | failed |
| 10205 | بازهٔ مبلغ نامعتبر | failed |

## محدودیت‌های شناخته‌شده

- Sandbox رسمی در مستند خوانده‌شده مشخص نشد → مالک باید Base URL محیط تست را از پشتیبانی دیجی‌پی بگیرد.
- Verify باید حداکثر تا ۳ دقیقه پس از پرداخت انجام شود؛ callback سمت سرور ما بلافاصله Verify می‌کند.
