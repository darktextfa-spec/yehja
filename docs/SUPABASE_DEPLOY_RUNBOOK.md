# Runbook استقرار بک‌اند کوپن — Supabase (Yehja Store)

> **وضعیت: «فقط مستندات؛ اجرا نشده».** هیچ‌یک از دستورات این سند روی Production اجرا نشده‌اند و صرفاً برای اجرای دستیِ مالک در زمان مناسب تهیه شده‌اند. هیچ secret یا مقدار حساس در این سند نوشته نشده است.
> تاریخ نگارش: ۱۴۰۴/۰۹/۱۷ (2026-12-08) — امروز (طبق زمان محلی Asia/Tehran).
> منبع: فایل‌های داخل مخزن `darktextfa-spec/yehja` شاخهٔ `fix/coupon-production-parity` (بر پایهٔ `main` @ `3bd97e17395e06d895510473529a39b747294364`؛ سر شاخه بعد از افزودن این سند اعلام می‌شود).

---

## ۱. هدف و مرزبندی

بستن شکاف بین **کد موجود در مخزن** و **تولید** برای بک‌اندِ کوپن:

- باگ اصلی: مصرف / مصرف هم‌زمان کوپن به‌صورت غیرترنزاکشنال و غیر atomic؛ بازنویسی کل `data` با PATCH توسط پنل؛ شمارهٔ `usedByPhones` به‌جای شمارندهٔ پایدار مبنای تصمیم بود؛ policyهای عمومی روی `yehja_coupons` امکان enumeration کدها را می‌دادند.
- رفع: Migrationهای ۲۰۲۶۱۲۲۷ + RPC `yehja_admin_update_coupon` + نمونهٔ جدید `admin-api` (یکپارچه).

مرزهای صریح این سند:
- این سند فقط برای شاخهٔ `fix/coupon-production-parity` است؛ شاخهٔ `dev/yehja-store-build` و PRهای #1 و #2 خارج از دامنه‌اند.
- مرج PR به `main` در اختیار مالک است؛ این سند سفارش مرج نمی‌دهد.
- `send-sms-hook` در این PR **نیست** و تغییری نمی‌کند؛ روی Production در **v16** قرار دارد.
- هیچ migration روی Production اجرا نشده؛ اجرای هر دستور فقط با حضور مالک و بر اساس این سند است.

## ۲. وضعیت Production پیش از استقرار (برآورد از گزارش مالک — حقیقت آخرین گزارش مالک است)

| مورد | مقدار فعلی |
|---|---|
| تعداد migrationهای اعمال‌شده | ۱۶ migration؛ آخرین در ۱۸ دسامبر |
| `admin-api` | **v28** |
| `send-sms-hook` | **v16** |
| RPC `yehja_admin_update_coupon` | **موجود نیست** |
| وجود policy عمومی روی `yehja_coupons` | بله (طبق توضیح Migration rls_tightening — brute-force enumeration باز است) |
| اتمی بودن شمارندهٔ مصرف | خیر (مسیر قدیمی PATCH/upsert روی `data`) |

> این مقادیر توسط ایجنت اندازه‌گیری نشده‌اند؛ باید قبل از استقرار توسط مالک در داشبورد Supabase بازبینی شوند (بخش ۶).

## ۳. پیش‌نیازها و بررسی Backup

1. **Backup قابل بازگشت در اختیار باشد**: گرفتن/تأیید نسخهٔ پشتیبان از دیتابیس Production توسط مالک (از طریق داشبورد Supabase → Database → Backups یا `pg_dump` از طریق connection string سرویس‌رول؛ مقدارها اینجا نوشته نمی‌شوند). «backup گرفته شد» بدون تست بازگردانی، معادل نداشتن backup است — مالک باید بازگردانی را حداقل یک‌بار روی یک پروژهٔ تستی/Staging تأیید کند.
2. **دسترسی‌ها**: مالک باید دسترسی owner/admin به پروژهٔ Supabase و CLI با نسخهٔ معلوم داشته باشد.
3. **CLI**: نسخهٔ `supabase` CLI روی سیستم مالک مشخص شود (این سند نسخه‌ای تعیین نمی‌کند؛ نامعلوم است).
4. **ایستادگی ابزارها**: یک نمونهٔ محلی PostgreSQLِ تست (embedded-postgres) صرفاً برای بازتولید سناریوی هم‌زمانی ممکن است؛ اتصال به Production فقط با تأیید مالک.
5. **موارد نامعلوم که باید بازبینی شوند**: وضعیت JWT verification برای توابع در داشبورد، وجود/عدم وجود جدول `yehja_secrets`، بود/نبود دادهٔ خراب در کوپن‌ها (بخش ۶).

## ۴. ترتیب Migrationها و وابستگی‌ها

Migrationهای این شاخه **به‌ترتیب زیر** اعمال می‌شوند؛ فایل‌ها در `supabase/migrations/`:

| # | فایل | نام RPC/اثر | وابستگی |
|---|---|---|---|
| 1 | `20261227081555_place_order_transactional.sql` | `yehja_quote_coupon`، `yehja_place_order_transactional`، حذف ایندکس legacy و تابع تریگر اشتباه، اشتراک مجوزها | ابتدای کار — هیچ وابستگی به migrationهای دیگر این شاخه ندارد |
| 2 | `20261227091500_cancel_order_transactional.sql` | `yehja_cancel_order` | مورد نیاز `admin-api` (مسیر کنسل)؛ مستقل از کوپن ولی برای کارکرد تابع جدید الزامی |
| 3 | `20261227093000_support_tickets.sql` | افزودن ستون `user_id`، `ticket_number`، حذف policy عمومی INSERT روی `yehja_tickets` | مورد نیاز مسیر `ticket_create` در `admin-api` |
| 4 | `20261227094500_rls_tightening.sql` | فعال‌سازی RLS و حذف policyهای عمومی روی `yehja_coupons`/`yehja_misc`/`yehja_reviews` | **کوپن‌محور است**: بستن enumeration؛ قبل از استقرار نهایی تابع جدید توصیه می‌شود |
| 5 | `20261227120000_coupon_admin_update_transactional.sql` | `yehja_admin_update_coupon` (قفل ردیف + merge؛ expected_used_count اختیاری) | بعد از migration شمارهٔ ۱ (به ساختار دادهٔ کوپن وابسته است) |

نکته‌های کلیدی:
- قبل از هر migration، Migration شمارهٔ **۱** پیش‌بررسی دارد: اگر در `yehja_orders` برای `(user_id, idempotencyKey)` **تکرار وجود داشته باشد**، خطای `migration aborted: % duplicate (user_id, idempotencyKey) group(s) found; no data was changed` رخ می‌دهد و **هیچ تغییری** اعمال نمی‌شود.
- Migration شمارهٔ ۳ هم در صورت وجود تیکت با `status` خارج از `open/answered/closed` abort می‌شود — قبل از اعمال باید با کوئری بخش ۶ بررسی شود.
- Migrationها `CREATE OR REPLACE`/`IF EXISTS`-محورند و **ارجاع‌پذیر به عقب نیستند** (بخش ۷).
- اعمال دوبارهٔ Migrationها idempotent است (تست محلی روی اسکیمای پاک آن را تأیید کرده است).
- هیچ‌کدام از Migrationها دادهٔ کاربر را پاک نمی‌کند؛ فقط schema/policy/تابع و حذف کنترل‌شدهٔ ایندکس/تابع legacy را مدیریت می‌کنند.

## ۵. توابع Edge Function — نسخه‌ها، تنظیمات و دامنهٔ تغییر

| تابع | وضعیت Production (گزارش مالک) | این PR چه می‌کند |
|---|---|---|
| `admin-api` | v28 (قدیمی؛ مسیر قدیمی `usedByPhones` / PATCH غیرترنزاکشنال) | منبع جدید: `supabase/functions/admin-api/index.ts` (فایل یکپارچه: کوپن + سفارش + کنسل + تیکت + مدیریت) |
| `send-sms-hook` | v16 | **بدون تغییر** — خارج از این PR |

تنظیمات تابع `admin-api` (خوانده‌شده از خود فایل — مقدارها چاپ نمی‌شوند):
- متغیرهای محیطی الزامی: `SUPABASE_URL`، `SUPABASE_ANON_KEY`، `SUPABASE_SERVICE_ROLE_KEY` (خواندن مستقیم در ابتدای فایل).
- `OWNER_PHONE` فقط از **ENV** خوانده می‌شود (fail-closed اگر تنظیم نباشد ⇒ هیچ‌کس owner نیست)؛ مقدارش هرگز نمایش داده/ذخیره/لاگ نمی‌شود؛ از پنل قابل تغییر نیست.
- سایر کلیدهای «secret registry» (مثلاً `SNAPPAY_CLIENT_SECRET`، `DIGIPAY_CLIENT_SECRET`، `SECURITY_WEBHOOK_SECRET`) یا از ENV خوانده می‌شوند یا از جدول `yehja_secrets` (جدول در Production احتمالاً وجود دارد — بررسی شود). مقدارها اینجا نیستند.
- **تأیید JWT verification تابع در داشبورد Supabase نامعلوم است** و باید مالک آن را مطابق طرح فعلی Production (با همان سیاست فعلی) نگه دارد؛ این سند آن را تغییر نمی‌دهد.

## ۶. اعتبارسنجی پیش از استقرار (بدون تغییر داده — فقط خواندن)

همهٔ کوئری‌های زیر «فقط مستندات؛ اجرا نشده»اند:

```sql
-- (الف) تکراری‌های (user_id, idempotencyKey) — باید صفر باشد، وگرنه migration شمارهٔ ۱ abort می‌شود
SELECT user_id, data->>'idempotencyKey' AS key, count(*)
FROM public.yehja_orders
WHERE data ? 'idempotencyKey'
GROUP BY user_id, key
HAVING count(*) > 1;

-- (ب) کوپن‌های با دادهٔ خراب — باید صفر ردیف باشد؛ در غیر این صورت admin-api با P0012 پاسخ می‌دهد و
-- نیازمند تصحیح داده توسط مالک است (هیچ راه‌حلی جایگزین ندارد)
SELECT id, code FROM public.yehja_coupons
WHERE (data ? 'usedCount' AND (jsonb_typeof(data->'usedCount') <> 'number'
        OR (data->'usedCount')::text::numeric <> trunc((data->'usedCount')::text::numeric)
        OR (data->'usedCount')::text::numeric < 0
        OR (data->'usedCount')::text::numeric > 2147483647))
   OR (data ? 'usedByPhoneCounts' AND jsonb_typeof(data->'usedByPhoneCounts') <> 'object')
   OR (data ? 'usedByPhones' AND jsonb_typeof(data->'usedByPhones') <> 'array');

-- (ج) تیکت‌های با status نامعتبر — باید صفر باشد (وگرنه migration شمارهٔ ۳ abort)
SELECT id, status FROM public.yehja_tickets WHERE status IS NULL OR status NOT IN ('open','answered','closed');

-- (د) وجود policyهای عمومی روی کوپن/misc/reviews (باید قبل از migration شمارهٔ ۴ «بله» باشند)
SELECT tablename, policyname FROM pg_policies
WHERE schemaname='public' AND tablename IN ('yehja_coupons','yehja_misc','yehja_reviews');

-- (هـ) وجود RPC (باید قبل از استقرار «خیر» باشد — مطابق گزارش مالک)
SELECT proname FROM pg_proc WHERE proname='yehja_admin_update_coupon';

-- (و) آمار کوپن‌ها برای ممیزی قبل از استقرار (فقط خواندن)
SELECT code, (data->>'usedCount')::int AS used_count,
       CASE WHEN data ? 'usedByPhoneCounts' THEN jsonb_object_length(data->'usedByPhoneCounts') ELSE 0 END AS phones
FROM public.yehja_coupons ORDER BY used_count DESC NULLS LAST;
```

## ۷. دستورات استقرار — «فقط مستندات؛ اجرا نشده»

> هیچ دستوری بدون تأیید مالک اجرا نشود. دستورات زیر صرفاً برای اجرای دستی مستند شده‌اند؛ خروجی/اجرای واقعی وجود ندارد.

```bash
# (۰) لینک پروژه توسط مالک (شناسهٔ پروژهٔ Production اینجا نوشته نمی‌شود)
supabase link --project-ref <PROJECT_REF>

# (۱) اعمال migrationها به‌ترتیب بخش ۴؛ pg_dump backup قبل از این مرحله الزامی است
supabase db push            # یا اعمال دستی هر فایل SQL به‌ترتیب بخش ۴ در SQL Editor داشبورد

# (۲) دپلوی تابع admin-api (send-sms-hook عمداً دپلوی نمی‌شود)
supabase functions deploy admin-api

# (۳) بررسی نسخهٔ دپلوی‌شده در داشبورد (باید بالاتر از v28 باشد)
supabase functions list
```

نکتهٔ «net در public schema» (هشدار Supabase Advisor): این سند آن را رفع نمی‌کند؛ جابجایی `pg_net` به schema اختصاصی فقط به‌شرط عدم وابستگی کدها ممکن است و باید جداگانه بررسی شود. **این هشدار در محدودهٔ این استقرار نیست.**

## ۸. اعتبارسنجی پس از استقرار

### ۸.۱ آزمون تابع/RPC (به‌ترتیب)
```sql
-- وجود RPC و امضای آن
SELECT proname, pronargs FROM pg_proc WHERE proname='yehja_admin_update_coupon';  -- انتظار: yehja_admin_update_coupon | 3

-- policyهای عمومی روی کوپن‌ها حذف شده باشند
SELECT tablename, policyname FROM pg_policies
WHERE schemaname='public' AND tablename='yehja_coupons';  -- انتظار: ۰ ردیف

-- نمونهٔ واقعی خواندن کوپن با قفل (فقط خواندنی — با service_role)
SELECT code, (data->>'usedCount')::int FROM public.yehja_coupons LIMIT 5;
```

### ۸.۲ آزمون هم‌زمانی و حفظ شمارنده (فقط روی Staging/لوکال — روی Production اجرا نشود)

سناریوی ۱۵۲-گانهٔ PG race test (در این PR: `supabase/tests/race_place_order_local.mjs`) را روی یک نمونهٔ تستی اجرا کنید:

```bash
npm i --prefix /tmp/pg-tool embedded-postgres pg
PG_TOOL=/tmp/pg-tool node supabase/tests/race_place_order_local.mjs   # انتظار: «RACE-PROOF: PASS»
npm run test:admin-api                                                # انتظار: ۴۳ passed
```

چک‌های کلیدی که باید عبور کنند (هم‌زمانیِ مصرف کوپن):
- چند مصرف‌کنندهٔ هم‌زمان روی یک کوپن ⇒ `usedCount` دقیقاً به تعداد واقعی increment می‌شود و هیچ مصرفی گم نمی‌شود؛ «مجموع شمارنده‌ها = مجموع مصرف‌ها».
- سقف per-phone (`maxUsagePerPhone`) زیر بار هم‌زمان نقض نمی‌شود (سریالی‌سازی روی قفل ردیف کوپن).
- `expected_used_count` درست ⇒ موفق؛ غلط ⇒ خطای `P0011`؛ ارسال `usedCount` از سوی فراخواننده ⇒ `P0013`؛ دادهٔ خراب ⇒ `P0012`.
- `yehja_quote_coupon` و `yehja_place_order_transactional` «استفاده» را فقط داخل تراکنش انجام می‌دهند؛ رقابتی روی همان ردیف کوپن lock می‌شود (lost-update رخ نمی‌دهد).
- کوپن خراب (usedByPhones غیراصلی) هرگز «صفر» یا بازنویسی نمی‌شود؛ با `P0012` رد می‌شود.

### ۸.۳ آزمون پنل ادمین (به‌عنوان smoke test روی Production — فقط با اجرای دستی مالک)
1. یک کوپن تستی با `usageLimit=1` بسازید. دو تلاش هم‌زمان مصرف از دو شمارهٔ مختلف انجام دهید؛ فقط یکی باید موفق شود (در عمل از طریق دو حساب تستی).
2. کوپن سقف صفر/بدون سقف را toggle کنید؛ بررسی کنید `usedCount` حفظ می‌شود.
3. کوپن تستی سپس پاک/غیرفعال شود (تست با دادهٔ دورریختنی).

## ۹. Rollback / Forward-fix و محدودیت‌های Migration

- Migrationها `CREATE OR REPLACE` هستند؛ **drop برگشتی خودکار ندارند**. rollback به نسخهٔ قبلی تابع/RPC با اجرای فایل‌های SQL معکوس امکان‌پذیر نیست (فایل‌های down وجود ندارند).
- `20261227081555`: ایندکس legacy `yehja_orders_idempotency_key_idx` را **حذف می‌کند** — بازگردانی آن نیازمند بازسازی ایندکس است و روی دادهٔ با تکرار ممکن نیست بدون پاکسازی دستی (انجام نشود).
- بنابراین: **rollback = forward fix**؛ اگر خطایی در استقرار رخ داد: (الف) تابع `admin-api` را به نسخهٔ v28 قبلی بازگردانید (داشبورد Supabase → Functions → admin-api → پنل نسخه‌ها) — اما توجه کنید v28 بدون RPC جدید و بدون Migration کار نمی‌کند مگر SQLها هم Revert شوند که **توصیه نمی‌شود**؛ (ب) برای migrationها، فقط با restore از backup (که فقط توسط مالک و با پذیرش از دست رفتن داده بین backup و لحظه انجام می‌شود).
- هرگز migrationهای نیمه‌اعمال‌شده را «دستی تکه تکه» اصلاح نکنید؛ تولید را در حالتی رها نکنید که `yehja_place_order_transactional` وجود دارد ولی `yehja_admin_update_coupon` نه.

## ۱۰. معیارهای توقف / شکست / Rollback (Stop & Failure Criteria)

استقرار را **متوقف** کنید اگر هر یک از موارد زیر رخ داد:
1. قبل از migration شمارهٔ ۱: پیدا شدن حتی یک گروه تکراری در `(user_id, idempotencyKey)` در `yehja_orders`.
2. `migration aborted` به‌دلیل تیکت با status نامعتبر (شمارهٔ ۳).
3. هر کوئری بخش ۶ (الف تا ج) ردیفی برگرداند.
4. پس از استقرار، هر یک از این‌ها: RPC موجود نیست؛ policy عمومی روی `yehja_coupons` بازمانده؛ smoke test بخش ۸.۳ موفق نشد؛ خطای ۵xx روی `/admin-api` در ۵ درخواست اول.
5. هر نشانهٔ از دست رفتن شمارندهٔ مصرف یا افزایش بیشتر از شمارهٔ تلاش‌های واقعی (باید از smoke test/لاگ مشخص شود).
6. اختلاف بین نسخهٔ دپلوی‌شدهٔ `admin-api` و نسخهٔ گزارش‌شده در داشبورد (مثلاً پایین‌تر از v28 یا عدم افزایش).

در صورت توقف: تصمیم با مالک است؛ این Runbook بدون تأیید مالک rollback/ترمیم انجام نمی‌دهد.

## ۱۱. چک‌لیست قبل از استقرار مالک (Pre-deploy)

- [ ] backup دیتابیس گرفته و بازگردانی آن روی نمونهٔ تستی اثبات شده.
- [ ] بخش ۶ الف تا ج بدون ردیف اجرا و تأیید شد.
- [ ] بخش ۶ د و هـ مطابق انتظار است (policyهای عمومی باز؛ RPC غایب).
- [ ] ترتیب اعمال migrationها به‌ترتیب بخش ۴ تعیین شد (push یک‌جا یا مرحله‌ای در SQL Editor).
- [ ] مالک تصمیم گرفت که اعمال با `supabase db push` (همهٔ فایل‌ها فوری) یا مرحله‌ای (تک‌تک فایل‌ها در SQL Editor) انجام شود.
- [ ] `OWNER_PHONE` و سایر ENVهای تابع بدون تغییر باقی می‌مانند؛ هیچ secret جدیدی ساخته/حذف نمی‌شود.
- [ ] تأیید شده که `send-sms-hook` دپلوی نمی‌شود (v16 بدون تغییر).
- [ ] یک «پنجرهٔ نگهداری» انتخاب شده و کاربران/پنل در جریان قرار گرفته‌اند (یا تصمیم گرفته شده بدون توقف اجرا شود).
- [ ] مالک می‌داند که rollback یعنی «بازگردانی backup» و دادهٔ بین backup و استقرار از بین خواهد رفت.
- [ ] بعد از استقرار، بخش ۸ کامل اجرا و نتیجه ثبت شود.

## ۱۲. کنترل‌ها و صداقت گزارش

- هیچ‌یک از دستورات این سند اجرا نشده؛ خروجی ادعاشده‌ای در گزارش مالک ثبت **نمی‌شود** مگر زمانی که واقعاً اجرا و خروجی گرفته شده باشد.
- مرز مسئولیت: این سند جایگزین تصمیم مالک نیست؛ تمام «اجرا» با تأیید مالک و ترجیحاً در یک پنجرهٔ نگهداری انجام می‌شود.
- هشدارهای بازدارندهٔ شناخته‌شده که این سند رفع نمی‌کند: (۱) leaked-password protection خاموش در Supabase Auth؛ (۲) `pg_net` در schema عمومی.
- نامعلوم‌ها (باید در اجرا پر شوند): نسخهٔ CLI؛ تعداد دقیق ردیف‌های خراب در کوپن‌ها؛ verify_jwt تابع در داشبورد؛ وجود جدول `yehja_secrets`؛ شمارهٔ نسخهٔ نهایی `admin-api` بعد از دپلوی.

---
پایان سند.
