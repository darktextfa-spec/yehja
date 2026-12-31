# PAYMENT_PROVIDER_TEST_REPORT — گزارش تست پرداخت‌ها (Phase 2)

**تاریخ:** 2026-12-08 · **محیط:** محلی فقط — هیچ فراخوانی واقعی به ارائه‌دهندگان انجام نشده است. همهٔ تست‌های ارائه‌دهنده **mock** هستند و صریحاً با برچسب mock مشخص شده‌اند.

## دستور اجرا

```bash
~/.deno/bin/deno test --allow-env --allow-net supabase/tests/payment_providers_test.ts
~/.deno/bin/deno test --allow-env --allow-net supabase/tests/admin_api_auth_model_test.ts
~/.deno/bin/deno check supabase/functions/admin-api/index.ts
npm test            # idempotency + service-status (شامل تست جدید Phase 2)
npx tsc --noEmit
npm run build
```

## نتایج (اجرای نهایی)

| مجموعه | نتیجه |
|---|---|
| `payment_providers_test.ts` | **9 passed / 0 failed** |
| `admin_api_auth_model_test.ts` | **17 passed / 0 failed** (۱۶ تست قبلی + تست‌های Phase 1) |
| `deno check admin-api/index.ts` | ✅ بدون خطا |
| `npm test` | ✅ همه سبز — شامل تست جدید «پرداخت فقط با هر شش پیش‌شرط در دسترس است» |
| `npx tsc --noEmit` | ✅ exit 0 |
| `npm run build` | ✅ built (prerender 590 محصول) |

## پوشش تست‌های پرداخت (همه mock)

### واحد — آداپترها (fetch mock)

1. **DigiPay parseCallback:** GET خالی → `cancel_hint`؛ `result=FAILURE` → `failure_hint`؛ callback کیف پول → `success_hint` با مبلغ ریال صحیح.
2. **DigiPay Sandbox بدون Endpoint:** `NOT_CONFIGURED` با پیام صریح `ENDPOINT_SANDBOX_URL` و **بدون هیچ فراخوانی** (URL حدسی UAT ساخته نمی‌شود).
3. **DigiPay ساخت تیکت + Verify:** مبلغ تومان ۲۵۰٬۰۰۰ دقیقاً به ریال ۲٬۵۰۰٬۰۰۰ تبدیل می‌شود؛ عدم تطابق مبلغ پاسخ Verify → `AMOUNT_MISMATCH` (uncertain) و پرداخت نهایی نمی‌شود.
4. **DigiPay نگاشت نوع عودت:** خرید اعتباری type=24 با نوع عودت رسمی 0 ثبت می‌شود.
5. **SnappPay/TorobPay دروازهٔ BLOCKED:** بدون تأیید قرارداد مالک، ساخت پرداخت و Verify هر دو `BLOCKED_PENDING_OFFICIAL_SPEC` و صفر فراخوانی شبکه (fetch شمارش‌شده = ۰). وضعیت قرارداد هر دو `blocked` و DigiPay `verified`.
6. **SnappPay (با تأیید قراردادِ فرضی در تست):** جریان eligible/token با مبلغ ریال و قاعدهٔ cart (`items 2,000,000 + shipping 600,000 − discount 100,000 = 2,500,000`) درست ساخته می‌شود.

### یکپارچه — handler با PostgREST/RPC mock کامل

7. **چرخهٔ کامل DigiPay:** `payment_create` سفارش را پرداخت‌شده نمی‌کند؛ فقط تراکنش `redirect_pending` با مبلغ تومان/ریال درست می‌سازد؛ ساخت تکراری با همان idempotency key → `deduplicated` و بدون تیکت دوم؛ Callback + Verify → سفارش دقیقاً یک‌بار `paid` می‌شود (`finalizeCalls === 1`)؛ Callback تکراری اثر ثانویه ندارد.
8. **حالت‌های fail-closed:** مبلغ Callback ناهماهنگ → `reconciliation_required` + سفارش unpaid؛ شکست Verify (با وجود راهنمای SUCCESS مرورگر) → `failed` + سفارش unpaid + صفر finalize؛ مرجع اشتباه → redirect خطا و تراکنش دست‌نخورده.
9. **دروازهٔ قرارداد + مجوز عودت:** ساخت پرداخت SnappPay پیش از تأیید قرارداد با 409 `CONTRACT_NOT_VERIFIED` و صفر فراخوانی رد می‌شود؛ عودت توسط ادمین و مشتری 403؛ عودت مالک با کلید یکتا → `processing` با مبلغ ریال درست و Audit ثبت‌شده؛ تکرار همان کلید → `deduplicated` (بدون درخواست دوم)؛ استعلام وضعیت عودت → `succeeded` و تراکنش `refunded`؛ عودت بیش از مانده (پس از عودت کامل) → 409.

## اصلاحات اعمال‌شده بر مبنای تست

- باگ اولویت عملگر در پیام خطای `service_test_ticket` (قبل از type-check).
- ترتیب dedupe در `payment_refund_create` (idempotency قبل از وضعیت تراکنش) تا retry امن باشد.
- شرط stub تست برای مسیر `/refunds` (pathname در برابر query).
- seed تست Phase 1 برای کلیدهای OAuth جدید (بدون تغییر قصد تست عدم نشت secret).

## آنچه این تست‌ها اثبات نمی‌کنند

- رفتار واقعی ارائه‌دهندگان (-endpoint، کدهای خطا، واحد مبالغ SnappPay/TorobPay) — تا تأیید قرارداد رسمی و تست Sandbox واقعی.
- مهاجرت SQL روی دیتابیس واقعی (فقط بازبینی دستی انجام شد؛ اجرا نشده است).
- پرداخت/عودت واقعی، ایمیل/SMS واقعی و هر اثر محیطی.
