# بستهٔ تصمیم مالک — Staging (آمادهٔ تصمیم‌گیری، بدون اجرای عملیات)

> تاریخ: **۲۰۲۶‑۱۲‑۰۸ (Asia/Tehran)** · شاخه `fix/coupon-production-parity` · **HEAD `9aa4914`**
> CI روی HEAD: `PR Verify` Run `52771930744` ✅ · `staging-browser-e2e` Run `52771921174` ✅
> وضعیت working tree: همهٔ فایل‌های tracked پاک و commit شده‌اند؛ ۵۰ فایل untracked مالک **دست‌نخورده**.
> این بسته فقط **تحلیل و مستندات** است؛ **هیچ Deploy/SQL/Migration/Auth/Secret/ENV تغییر داده نشده و نخواهد شد.**
> Migration #10 = ممنوع در هر ردیف از این بسته. Migration #4 = فقط با مجوز مستقل، جدا از این مأموریت.
> هیچ Secret/مقدار حساس یا شماره/ایمیل واقعی در این سند نیست.

---

## ۱. تطبیق اسناد موجود با کد فعلی

| سند | HEADِ سند | وضعیت تطبیق با کد فعلی (`9aa4914`) |
|---|---|---|
| `ADMIN_API_STAGING_READINESS_2026-12-08.md` | `87b1a844` (قبل از BL‑02/BL‑04 fix) | **نیمه‌قدیمی**: بخش‌های BL‑02 (شکستن ارسال) و BL‑04 (CORS) **رفع شده‌اند**؛ حکم «BL‑01/BL‑05 باز» همچنان معتبر. جدول گیت‌ها (G‑01..G‑20) معتبر ماند؛ G‑12/BL‑02 انجام شده در کد |
| `ADMIN_API_STAGING_REMEDIATION_2026-12-08.md` | محتوای `36df6e4`، اضافه‌شده در `9aa4914` | **معتبر با HEAD**؛ حکم READY WITH BLOCKERS درست است؛ فقط E2E قبلی روی `b611a3b` failure داشت که ریشه‌یابی و در `36df6e4` رفع شد |
| `STAGING_EXECUTION_PREP_2026-12-08.md` | `9aa4914`-ready | **معتبر با HEAD**؛ فقط یک جمله‌اش stale است: «local deno absent ⇒ Deno tests BLOCKED» — امروز با Deno محلی (npm `deno@2.9.10`) تست‌ها **۴۲۷ passed** شده‌اند؛ CI هم سبز است |
| `STAGING_PROJECT_READINESS.md` / `STAGING_MIGRATION_ARTIFACT_2026-12-30.md` | artifacts قبلی | معتبر برای محدودهٔ artifact؛ شامل هر دو قرائت «#1 → #6» (به‌معنی «بعد از #1»، نه همجواری اجباری) — رجوع بخش ۲ |

هیچ سندی فقط به‌خاطر تاریخ نامعتبر فرض نشد؛ هر اختلاف ثبت‌شده در همین جدول و بخش ۲ آمده است.

---

## ۲. ترتیب Migration — حکم نهایی

### ۲.۱ وابستگی‌های واقعی (استخراج‌شده از خود SQL)

| # | فایل | چه می‌سازد / چه چیزی جایگزین می‌کند | پیش‌نیاز واقعی | وابستگی به Migrationهای دیگر |
|---|---|---|---|---|
| 1 | `20261227081555_place_order_transactional.sql` | ایندکس یکتای `(user_id, data->>'idempotencyKey')` روی `yehja_orders`؛ حذف ایندکس legacy `yehja_orders_idempotency_key_idx`؛ ایمن‌سازی trigger `yehja_decrement_stock()`؛ حذف تابع اشتباه `yehja_orders_decrement_stock()`؛ **می‌سازد:** `yehja_quote_coupon` و `yehja_place_order_transactional` | جداول پایه (`yehja_orders/coupons/products/settings/misc`) — همه موجود ✅ · اسکن duplicates داخل خود migration (abort در صورت تکراری) | هیچ؛ خودش پیش‌نیازِ **#6** است |
| 2 | `20261227091500_cancel_order_transactional.sql` | **می‌سازد:** `yehja_cancel_order` (SECURITY INVOKER) | جداول پایه ✅ | هیچ |
| 3 | `20261227093000_support_tickets.sql` | `CREATE/ALTER TABLE yehja_tickets` (IF NOT EXISTS — روی استیج no‑op برای ستون‌ها)؛ CHECK status؛ DROP سیاست‌های عمومی؛ ایندکس `ticket_number` | جدول `yehja_tickets` پایه ✅ (ستون‌ها/ایندکس از قبل موجود) | هیچ؛ خودش پیش‌نیازِ **#8** است |
| 5 | `20261227120000_coupon_admin_update_transactional.sql` | **می‌سازد:** `yehja_admin_update_coupon(text,integer,jsonb)` (SECURITY INVOKER) | `yehja_coupons` ✅ | هیچ |
| 6 | `20261229110400_quote_coupon_phone_audience_fail_closed.sql` | **CREATE OR REPLACE روی `yehja_quote_coupon` فقط** (همان امضا) — نسخهٔ fail‑closed برای `audience=phone` | وجود تابع #1 — **بدون #1 قبلی، این migration معنی ندارد** | **#1 → #6 الزامی** |
| 7 | `20261229210000_coupon_check_rate_limit.sql` | **می‌سازد:** جدول `yehja_rate_limits` (RLS بدون policy) + `yehja_rate_check_and_incr` + `yehja_rate_outcome` (فقط service_role) | هیچ | هیچ |
| 8 | `20261229211000_ticket_append_reply.sql` | **می‌سازد:** `yehja_ticket_append_reply(...)` (بدون تغییر ساختار جدول) | قرارداد `yehja_tickets` از #3 (`status/data/updated_at`) | **#3 → #8 الزامی** |
| 9 | `20261229212000_abandoned_cart_claim.sql` | ستون‌های `claimed_by`/`claim_expires_at` + ایندکس جزئی؛ **می‌سازد:** `yehja_claim_abandoned_carts(...)` | جدول پایه `yehja_abandoned_carts` ✅ (ایجاد IF NOT EXISTS فقط برای دیتابیس‌های تازه) | هیچ |

قاعدهٔ قطعی استخراج‌شده:
1. **اگر #6 قبل از #1 اجرا شود**: #1 با `CREATE OR REPLACE` نسخهٔ fail‑openِ (غیر #6) را نصب می‌کند و **fail‑closed کوپنِ phone بی‌صدا از بین می‌رود** — خرابکاری ساکت، نه خطا.
2. **اگر #8 قبل از #3 اجرا شود**: تابع ساخته می‌شود ولی قرارداد tickets (`status`/`data`/`updated_at` و policyها) با admin‑api همخوان نیست؛ artifact آن را «پیش‌نیاز #3» اعلام می‌کند.
3. #2/#5/#7/#9 مستقل از بقیه‌اند.

### ۲.۲ بررسی دو ترتیب گزارش‌شده

- **ترتیب A**: `#1 → #6 → #2 → #3 → #8 → #5 → #7 → #9` — قید ۱ ✅ ، قید ۲ ✅ ⇒ **فنی معتبر است**.
- **ترتیب B**: `#1 → #2 → #3 → #5 → #6 → #7 → #8 → #9` — قید ۱ ✅ ، قید ۲ ✅ ⇒ **فنی معتبر است**.

هر دو دقیقاً همان ۸ migration را شامل می‌شوند؛ تنها تفاوت، محلِ نسبتِ #6 و #8 به #5/#7 است که هیچ‌یک بر هم اثر ندارند. **هیچ دلیلی بر ناسازگاری یکی از آن‌ها وجود ندارد.**

### ۲.۳ حکم نهایی و دلیل

**ترتیب مرجع/نهایی اجرا: B** — `#1 → #2 → #3 → #5 → #6 → #7 → #8 → #9`

دلیل انتخاب B بر A:
1. **دقیقاً همان `apply_sequence` artifact تأییدشده است** (`artifacts/staging-migrations-1-9-2026-12-30/MANIFEST.json`، گام‌های ۱–۸) که `scripts/preflight-phase-a.mjs` روی همین شاخه `PASS` داد و hashهایش سه‌جانبه (repo ↔ artifact ↔ docs) برابرند (مثلاً #1 = `711d7e47…`، #6 = `291278b1…`). رفتن به A یعنی رها کردنِ ترتیب پیـن‌شدهٔ artifact یا ساختنِ artifact جدید + بازتأیید hashها — هزینهٔ واقعی بدون سود واقعی.
2. **پنجرهٔ «quote fail-open» در A عملاً صفر است در B هم صفر است**: تا پایان Phase A (و پیش از C‑6) هیچ Edge Function‌ای deploy نشده و هیچ چیزی `yehja_quote_coupon` را در DB صدا نمی‌زند؛ پس «مزایای همجواری #1→#6» فرضی است.
3. نتیجهٔ نهایی DB در هر دو ترتیب یکسان است: نسخهٔ fail‑closed روی `yehja_quote_coupon`.

**A فقط به‌عنوان جایگزین معتبر** پذیرفته است اگر مالک صریحاً بخواهد همجواری #1→#6 را در اجرا ببیند؛ فایل‌ها و hashهای artifact در هر دو ترتیب دقیقاً یکی‌اند و `preflight-phase-a.mjs` ترتیب را کنترل نمی‌کند (فقط فهرست فایل‌ها و SHA256)؛ تنها تفاوت، ترتیب اجرای ۸ migration است و اینکه `MANIFEST.json`/`apply_sequence` باید با ترتیب اجراشده هم‌خوانده شود (به‌علاوهٔ PASS مجدد preflight).
**صریح و قطعی**: #6 همیشه **بعد از** #1؛ #8 همیشه **بعد از** #3. غیر از این دو قید، ترتیب آزاد است ولی B انتخاب می‌شود.

> **BLOCKED (به‌صراحت):** هیچ حکمی دربارهٔ *موفقیت اعمال* این migrationها روی استیج صادر نمی‌شود — این فقط حکمِ ترتیبی/وابستگی است. اسکن داخلی #1 (duplicates `(user_id, idempotencyKey)`) و رفتار واقعی روی DB استیج امروز تأیید نشده و بدون مجوز G‑04..G‑09 + اجرا (فقط توسط مالک/گرداننده) قابل تأیید نیست. هیچ Migration در این مأموریت اجرا نشد.

---

## ۳. جدول تصمیم مالک (یک‌صفحه‌ای)

> «مجوز صریح؟» = آیا اعمال این تصمیم، تغییر روی استیج/DB ایجاد می‌کند یا معماری را عوض می‌کند → بله، همهٔ ردیف‌های زیر نیاز به تصمیم کتبی مالک دارند. «پیشنهاد فنی» از شواهد این شاخه می‌آید، نه نظر سلیقه.

| تصمیم | چرا لازم است | پیشنهاد فنی | اثر امنیتی/عملیاتی | پیش‌نیاز | مجوز صریح مالک؟ |
|---|---|---|---|---|---|
| **G‑01** Deploy تابع `admin-api` روی استیج | امروز ۰ Edge Function استیج (همهٔ مسیرها 404)؛ پیش‌شرط هر E2E | پس از Phase A کامل و backup (C‑1..C‑5) با CLI/CI با token مالک؛ **بدون psql** | Auto: همهٔ مسیرها fail‑closed با ۵۰۳ شروع می‌شوند (امن ولی بی‌فایده) تا RPCها برسند؛ health/store_info سبز کافی برای ادامه | C‑1..C‑4 + G‑02..G‑09 اعمال‌شده | **بله** |
| **G‑02** Migration #1 (place_order, quote, ایندکس ترکیبی) | پیش‌نیاز همهٔ مسیر سفارش/کوپن | اعمال با runner تأییدشده، ترتیب B، stop‑on‑first‑failure؛ **backup اول** | اسکن داخلی abort در duplicate (امن)؛ حذف ایندکس legacy فقط بعد از ساخت+اعتبارسنجی ایندکس جدید | C‑1 backup ✅ + تائيد hash (C‑2) | **بله** |
| **G‑03** Migration #6 (quote phone fail-closed) | fail-open کوپنِ phone | هرگز قبل از #1 اجرا نشود. در ترتیب B (مرجع، منطبق artifact): گام ۵. اگر مالک همجواری #1→#6 بخواهد، ترتیب A گام ۲ جایگزین معتبر است (بخش ۲.۲/۲.۳) | بدون این، audience=phone fail-open می‌ماند | #1 اعمال شده | **بله** |
| **G‑04** Migration #2 (cancel transactional) | لغو سفارش اتمیک | ترتیب B گام ۲ (یا قبل از #5 — اثر مستقل) | SECURITY INVOKER؛ بدون تغییر دادهٔ قدیمی | backup | **بله** |
| **G‑05** Migration #3 (tickets policies/CHECK) | بستن INSERT/SELECT عمومی tickets | ترتیب B گام ۳؛ روی استیج ساختار از قبل موجود → اثر اصلی policyها و CHECK است؛ **نکته: اگر در `yehja_tickets` ردیف با status خارج از `open/answered/closed` باشد، ADD CONSTRAINT خطا می‌دهد — قبل اجرا `SELECT DISTINCT status` (فقط‌خواندنی) توصیه می‌شود** | public writes بسته؛ فقط service_role | backup + sanity query اختیاری | **بله** |
| **G‑06** Migration #8 (ticket_append_reply) | پاسخ اتمیک تیکت | بعد از #3 (قید)؛ بدون تغییر ساختار | فقط تابع جدید؛ دادهٔ tickets دست‌نخورده | #3 اعمال | **بله** |
| **G‑07** Migration #5 (coupon_admin_update) | save/toggle کوپن ادمین تراکنشی | ترتیب B گام ۴ | فقط SECURITY INVOKER؛ قفل ردیف کوپن | backup | **بله** |
| **G‑08** Migration #7 (rate_limits + دو RPC) | `coupon_check` به‌جای ۵۰۳؛ قفل بروت‌فورس کوپن روی استیج | ترتیب B گام ۶ | جدول `yehja_rate_limits` با RLS بدون policy؛ EXECUTE فقط service_role؛ دادهٔ حساس ندارد | backup | **بله** |
| **G‑09** Migration #9 (abandoned_cart_claim) | ادمینی که claim سبد رهاشده را می‌خواهد | ترتیب B گام ۸؛ستون‌های اضافه‌شده بی‌اثر تا deploy cron | `CREATE TABLE IF NOT EXISTS` روی استیج no‑op؛ claim امن (TTL) | backup | **بله** |
| **G‑11** تنظیم `OWNER_PHONE` (Edge ENV استیج) | نقش owner/admin از پنل؛ phone ادمین | **اختیاریِ این موج**. بدون آن owner fail‑closed و پنل ادمین در استیج در دسترس نیست. تنظیم فقط با تصمیم مالک: مقدار = شمارهٔ واقعی **مالک**؛ هرگز در سند/لاگ/CI | strict: فقط همان یک شماره owner است؛ بقیه fail‑closed ۴۰۳ | تصمیم «آیا E2E ادمین لازم است؟» | **بله** (و هرگز مقدارش اینجا) |
| **G‑13** تنظیم `YEHJA_EXTRA_ALLOWED_ORIGINS` روی **استیج** (مثلاً `http://127.0.0.1:4173`) | E2E مرورگری با Origin لوکال؛ preflight CI | تنظیم فقط روی env تابع استیج + redeploy؛ مقدارها ≤۸، https یا http روی localhost؛ بدون wildcard. **پروداکشن این ENV را نمی‌گیرد** | بیش از حد نباشد: فقط Originهای لازم تستی؛ prod دست‌نخورده | G‑01 + انتخاب دقیق originها | **بله** |
| **G‑14** مسیر احراز سنتتیک | BL‑05: بدون آن هیچ ورود واقعی ممکن نیست (phone خاموش + SMTP خالی) | **توصیه: کاربر ایمیل سنتتیک از Auth Admin API** با `example.invalid` (بخش ۴)؛ اگر مالک E2E واقعی OTP بخواهد → جداگانه مجوز فعال‌سازی phone+send‑sms‑hook فقط روی استیج | Admin API فقط با service_role لحظه‌ای مالک؛ هیچ Custom/OTP پروداکشن تضعیف نمی‌شود؛ TLD غیرقابل تحویل ⇒ ایمیل اسپم نمی‌رود | مالک بخواهد Auth سنتتیک ساخته شود + تنظیم نخواهد شد | **بله** |
| **G‑15** اجازهٔ نوشتن سنتتیک (place_order/review/ticket با کاربر test) | E2E Checkout COD روی استیج بدون آن قفل است | سفارش‌های فقط با آدرس «تهران، خیابان تستی…» و idempotencyKey یونیک؛ بدون کد واقعی تخفیف مگر تصمیم جدا | نوشتن روی دیتابیس بازیابی‌شدهٔ پروداکشن — باید برچسب synthetic داشته باشد؛ تصمیم صریح «می‌ماند یا پاک می‌شود» (بخش ۴.۴) | G‑14 ✅ + G‑02 (place_order) اعمال‌شده | **بله** |
| **G‑16** سیاست ایمیل سفارش (Resend) | اگر RESEND_API_KEY ندارد، ایمیل fail می‌شود ولی **سفارش ثبت می‌شود** (sendResend قبل از network fail می‌دهد و فقط `yehja_email_logs` ثبت می‌شود) | برای استیج **بدون کلید Resend جلو برو**؛ `orderEmailNotifications` نیازی به تغییر ندارد (fail ایمن). فقط اگر مالک ایمیل واقعی می‌خواهد → کلید/Domain Resend فقط استیج (تصمیم جدا) | هیچ ایمیل واقعی به مشتری استیج نمی‌رود مگر کلید اضافه شود | تصمیم مالک | **بله** |
| **G‑17** ممنوعیت `cart_remind` تا تکلیف #10 | #10 (unique issue کوپن) ممنوع است؛ `abandoned_cart_run` بدون آن می‌تواند کوپن تکراری صادر کند | `abandoned_cart_run`/`cart_remind` **در استیج و پروداکشن فعال نشود**؛ cron استیج ساخته نشود؛ رفرنس: G‑17 سند قبلی | جلوگیری از دادهٔ بد؛ ریسک صفر چون هیچ cron فعالی نیست | هیچ‌کدام (پیش‌فرض = ممنوع) | **بله** (برای هر تصمیم خلاف) |

> یادآوری: **#4 (RLS tightening)** گیت **G‑10** — جدا از این بسته، فقط Phase B، فقط با مجوز مستقل و پس از health/admin-api. **#10** گیت ندارد — **ممنوع مطلق**.
> وضعیت گیت‌های کد (نه استیج): **G‑12/BL‑02 رفع شد در کد** (`36df6e4`)؛ **G‑18 انجام شد** (CI سبز روی `9aa4914`)؛ **G‑19** پروداکشن دست‌نخورده ماند؛ **G‑20** همهٔ موارد نیازمند Auth/Write استیج در این بسته «BLOCKED» درج شده‌اند، نه PASS.

---

## ۴. Synthetic Auth — طراحی بدون اجرا

### ۴.۱ مسیر دقیق ایجاد کاربر تست (توسط مالک/گرداننده، نه CI و نه این مأموریت)

```
POST https://cmxlepeywtauyvvcksib.supabase.co/auth/v1/admin/users
apikey: <SERVICE_ROLE_KEY — از منبع معتبر مالک>
Authorization: Bearer <SERVICE_ROLE_KEY>
Content-Type: application/json

{
  "email": "staging-e2e-<UNIX_TS>@example.invalid",
  "password": "<پسورد تصادفی ≥32 بایت از /dev/urandom>",
  "email_confirm": true,
  "user_metadata": { "synthetic": true, "mission": "staging-readiness" }
}
```

- `example.invalid` یک TLD رزروشدهٔ آزمایش (RFC 2606) است ⇒ **هیچ ایمیلی قابل تحویل نیست** و هیچ inboxی لازم نیست؛ GoTrue آن را می‌پذیرد چون `email_confirm: true` را خودمان می‌چسبانیم.
- نرمال‌سازی شماره: کاربر **بدون phone** ساخته می‌شود؛ هیچ شماره‌ای (واقعی یا آزمایشی) استفاده نمی‌شود.
- uniqueness: فقط با پسوند زمان/تصادفی در local‑part رعایت شود (`staging-e2e-<ts>@example.invalid`).
- رمز: هرگز وارد سند/لاگ/commit نمی‌شود؛ تنها در همان ترمینال اجرا در حافظه می‌ماند؛ پس از اجرا پاک/فراموش می‌شود.

### ۴.۲ تأیید ایمیل و تنظیم رمز — صریح

- **تأیید ایمیل**: در همین یک درخواست با `email_confirm: true` انجام می‌شود؛ **هیچ لینک / OTP / SMTP / mailer لازم نیست**. (به‌همین دلیل محدودیت `mailer_autoconfirm=false` و نبود SMTP بی‌اثر می‌شود.)
- **رمز**: صریحاً در بدنه تنظیم می‌شود (`password`)؛ پسورد ساده‌نشده policy ممکن است نیاز به ≥۶ کاراکتر داشته باشد — تصادفی‌ ≥۳۲ کاراکتر قطعاً کافی است.
- پروفایل اپ (`yehja_users`)؟: تابع admin‑api هنگام اولین احراز، ردیف را با نقش `customer` **auto‑provision** می‌کند (مکانیزم خود تابع) — هیچ INSERT دستی لازم نیست.

### ۴.۳ ورود واقعی از Frontend — پاسخ صریح

**با کاربر سنتتیکِ ایمیل‑محور، ورود از طریق Frontend امکان‌پذیر نیست.**
- `src/pages/Login.tsx` امروز فقط دو مسیر دارد: فرم محلی (state محلی؛ **access_token تولید نمی‌کند** و با admin‑api کار نمی‌کند) و **Phone‑OTP** (`signInWithOtp` + `verifyOtp` type `sms`) — برای عملکرد phone‑auth لازم است که روی استیج `external_phone_enabled=false` و send‑sms hook خاموش است ⇒ **نمی‌شود**.
- نتیجه: E2E Auth (place_order/coupon_check/review_submit با توکن) فقط **سطح API (curl/Playwright با fetch مستقیم، بدون UI)** یا پس از تصمیم مالک با یکی از این دو:
  1. فعال‌سازی phone provider + send‑sms‑hook **فقط روی استیج** (تغییر Auth — فقط با مجوز جدا و صرفاً برای تست؛ نه پروداکشن)، یا
  2. افزودن مسیر «ورود با ایمیل/رمز واقعی» به فرانت (feature جدید — خارج از محدودهٔ این مأموریت).

کورل واقعی (بعد از G‑14):
```
POST /auth/v1/token?grant_type=password
{ "email": "staging-e2e-<TS>@example.invalid", "password": "<same>" }
⇒ { "access_token": "<TOKEN>", ... }
curl .../functions/v1/admin-api?action=profile_get -H "Authorization: Bearer <TOKEN>"
```

### ۴.۴ پاک‌سازی کاربر و دادهٔ آزمایشی

| شیء | پاک‌سازی | یادداشت |
|---|---|---|
| کاربر Auth سنتتیک | `DELETE /auth/v1/admin/users/<USER_ID>` (Admin API، کاربر service_role مالک) | تنها روش؛ حذف auth.users |
| ردیف `yehja_users` | حذف دستی توسط مالک اگر بخواهد (`DELETE FROM yehja_users WHERE id = '<id>'`) — **SQL ⇒ مجوز جدا** | دادهٔ synthetic برچسب‌دار با ایمیل invalid |
| سفارش‌های آزمایشی (`yehja_orders`) | ردیف‌ها می‌مانند مگر تصمیم مالک؛ باید با آدرس «تهران، خیابان تستی…» و `idempotencyKey` پیشوند `e2e-` قابل تشخیص باشند | هیچ دادهٔ شخصی واقعی در آن‌ها نیست |
| reviews / tickets / reviews_submit | با همان برچسب synthetic؛ حذف نیازمند SQL جدا | — |
| `yehja_email_logs` / `yehja_rate_limits` | فقط کلیدها/شمارنده‌ها؛ بدون PII؛ حذف نیاز نیست | — |

**پیش‌فرض پیشنهادی**: دادهٔ synthetic **باقی بماند** (برچسب‌دار) تا پس از deploy قابل تفکیک باشد و فقط با تصمیم جدا پاک شود؛ احراز auth **بعد از هر E2E پاک می‌شود** (DELETE admin/users) تا هویتی در سیستم نماند.

### ۴.۴.۱ چه کار امروز ممکن نیست

| هدف | امروز ممکن؟ | چرا |
|---|---|---|
| ورود customer سنتتیک + `place_order` | ❌ تا G‑14 + G‑01/G‑02 | Auth کاربر وجود ندارد؛ تابع و RPCها deploy/اعمال نشده‌اند |
| ورود owner + هر مسیر ادمین | ❌ **حتی با G‑14** هم نه | owner نیازمند `OWNER_PHONE` (G‑11) و phone/Auth owner است — عمداً خارج از محدوده |
| E2E مرورگری | ❌ | (الف) Frontend فقط phone‑OTP دارد و phone خاموش است؛ (ب) CORS تا G‑13 |
| هیچ PASS برای تست‌های نیازمند Auth/Write | ❌ | هیچ‌کدام اجرا نشده‌اند — در گزارش‌ها PASS نبندید |

---

## ۵. چک‌لیست Deploy Staging (هیچ گامی اجرا نشده؛ فقط فهرست)

### ۵.۱ Secrets / ENV (نام‌ها فقط — هرگز مقدار در سند)

| کلید | اجباری؟ | منبع | یادداشت |
|---|---|---|---|
| `SUPABASE_URL` | ✅ | پلتفرم (خودکار برای هر Edge Function) | نباید ست دستی شود |
| `SUPABASE_ANON_KEY` | ✅ | پلتفرم | احراز کاربر پلی |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | پلتفرم | فقط سمت تابع؛ هرگز در فرانت/CI |
| `OWNER_PHONE` | ❌ اختیاری | **ENV Edge (فقط)** — جدول `yehja_secrets` بی‌اثر و پنل توان حذف ندارد | فقط اگر نقش owner لازم است (G‑11) |
| `YEHJA_EXTRA_ALLOWED_ORIGINS` | ❌ اختیاری | ENV Edge (فقط) | فقط برای E2E مرورگری/CI (G‑13)؛ ≤۸؛ https یا http روی localhost؛ بدون wildcard؛ normalizes lowercase/tail‑slash |
| `YEHJA_DISABLE_SECRET_CACHE` | ❌ فقط تست | ENV Edge | روی استیج ننهید؛ cache با kill true کار می‌کند |
| `RESEND_API_KEY` / `RESEND_FROM` | ❌ | ترجیحاً جدول `yehja_secrets` | بدون آن ایمیل fail ولی سفارش ثبت می‌شود (G‑16) |
| `KAVENEGAR_API_KEY` | ❌ | secrets table | بدون آن SMS fail-closed؛ `sms.provider=demo` فعلاً |
| `CHABOKAN_AI_API_KEY` / `CHABOKAN_AI_BASE_URL` / `CHABOKAN_AI_MODEL` | ❌ | secrets table | فقط دستیار owner؛ بدون owner بی‌مصرف |
| `OPENAI_API_KEY` / `OPENAI_BASE_URL` / `OPENAI_MODEL` | ❌ | secrets table | جایگزین اختیاری |
| `DIGIPAY_CLIENT_ID/SECRET`, `TOROBPAY_API_KEY` | ❌ | secrets table | درگاه‌ها — خارج از محدوده |
| `SECURITY_WEBHOOK_SECRET` | ❌ | secrets table | وبهوک امنیتی — خارج از محدوده |
| `ABANDONED_CART_CRON_SECRET` | ❌ | secrets table | فقط برای cron؛ **cart_remind تا #10 ممنوع (G‑17)** |

**توصیه صریح**: روی استیج فقط پلتفرم + (اختیاری) `YEHJA_EXTRA_ALLOWED_ORIGINS` + (تصمیم جدا) `OWNER_PHONE` تنظیم شود؛ بقیه خالی بماند.

### ۵.۲ CORS Originهای لازم

- سخت‌کد (Prod): `https://yehja.ir`, `https://www.yehja.ir` — **دست‌نخورده**.
- استیج (اختیاری، فقط با G‑13): `http://127.0.0.1:4173` و/یا origin واقعی preview استیج.
- ردشده‌ها: wildcard، `*`، http روی دامنهٔ غیردومحلی، بیش از ۸ مورد — بدون استثناء.

### ۵.۳ وابستگی‌های DB و RPCهای لازم (پس از Phase A)

جداول پایه (همه موجود ✅): `yehja_orders, yehja_coupons, yehja_products, yehja_categories, yehja_tickets, yehja_abandoned_carts, yehja_misc, yehja_settings, yehja_users, yehja_reviews, yehja_user_permissions, yehja_secrets, yehja_security_events, yehja_audit_logs, yehja_email_logs, yehja_sms_logs` + **`yehja_rate_limits`** (#7).
توابع/RPC لازم: `yehja_quote_coupon` (#1→#6 نهایی)، `yehja_place_order_transactional` (#1) · `yehja_cancel_order` (#2) · `yehja_admin_update_coupon` (#5) · `yehja_rate_check_and_incr`, `yehja_rate_outcome` (#7) · `yehja_ticket_append_reply` (#8) · `yehja_claim_abandoned_carts` (#9) · trigger `yehja_decrement_stock` ایمن‌شده (#1).
Post-deploy sanity: `SELECT proname FROM pg_proc WHERE proname IN (...)` ⇒ هر ۸؛ `SELECT relname FROM pg_class WHERE relname='yehja_rate_limits'` ⇒ ۱ ردیف.

### ۵.۴ Health checks (پس از deploy؛ curl، بدون/با Origin)

| چک | انتظار |
|---|---|
| `GET ...?action=health` بدون Origin | ۲۰۰ `{"ok":true,"service":"yehja-admin-api"}` بدون ACAO |
| همان با Origin پروداکشنِ غیرفعال/مجاز | ۲۰۴/۲۰۰ با ACAO فقط برای Origin مجاز |
| همان با Origin ناشناخته | **۴۰۳** `ORIGIN_NOT_ALLOWED` بدون ACAO |
| `GET ...?action=store_info` | ۲۰۰ با `{"store":{... freeShippingThreshold:3000000, shippingMethods:[ship-standard]...}}` |
| `GET ...?action=reviews_list_public&productId=<id استیج>` | ۲۰۰ `{"reviews":[...]}` (بدون PII اضافه) |
| action ناشناس | ۴۰۴ |
| بدون Authorization روی مسیر احرازدار | ۴۰۱ |
| `coupon_check` با توکن سنتتیک (بعد از G‑14) | ۲۰۰/۴۰۰/۴۲۹ — **هرگز ۵۰۳** (اگر ۵۰۳ ⇒ #7 اعمال نشده ⇒ توقف) |

### ۵.۵ تست‌های پس از Deploy

1. هیچ تغییر داده‌ای تا این‌جا انجام نشده باشد؛ CI شاخه پس از redeploy/ENV (G‑18) سبز بماند (PR Verify + staging-browser-e2e).
2. ۱..۴ بالا (health/store_info/reviews/CORS).
3. `profile_get` با توکن سنتتیک ⇒ ۲۰۰ (G‑14).
4. `place_order` COD با کالای واقعی استیج + آدرس تستی + `idempotencyKey` uniqueness ⇒ ۲۰۰ `cod/pending`؛ تلاش مجدد با همان کلید ⇒ همان سفارش (G‑15).
5. `POST coupon_check` با کد نامعتبر ⇒ ۴۰۰ (نه ۵۰۳).
6. Playwright فقط با G‑13+G‑14 (E2E Checkout پس از آن فعال می‌شود)؛ health آدرس‌های محلی.
7. هیچ Secret/PII در خروجی لاگ‌ها (G‑20).

### ۵.۶ معیار rollback / توقف (فوراً توقف کن اگر…)

- `health` غیر ۲۰۰ یا `store_info` غیر ۲۰۰/JSON بدشکل؛
- Origin مجاز ۴۰۳ بگیرد یا Origin ناشناخته ACAO بگیرد (CORS regression)؛
- هر 5xx پایدار روی health/store_info/reviews؛
- `coupon_check` ⇒ ۵۰۳ (نشانهٔ #7 ناموجود)؛
- هر درجِ Secret در لاگ/پاسخ یا خطای auth systemic (401 همگانی با توکن معتبر)؛
- هر خطای SQL یا abort در precheck #1؛
- هر اشاره‌ای به Production.

**اقدام rollback**: (الف) ENV استیج اصلاح فقط با redeploy تابع (`YEHJA_EXTRA_ALLOWED_ORIGINS` را بردار ⇒ CORS به prod-only برمی‌گردد)؛ (ب) redeploy نسخهٔ قبلی تابع (artifact/کد HEADِ قبلی)؛ (ج) DB: فقط **restore snapshot** (C‑1) توسط مالک؛ **هیچ SQL/DROP دستی توسط هیچ‌کس**؛ (د) حذف کاربر سنتتیک (DELETE admin/users) و گزارش مکتوب.

---

## ۶. بلوکرهای واقعی باقی‌مانده (صادقانه)

| شناسه | شرح | نوع | مالک اقدام |
|---|---|---|---|
| BL‑01 | تابع `admin-api` روی استیج اصلاً deploy نشده (۰ Edge Function؛ همهٔ مسیرها 404) | استقرار | G‑01 |
| BL‑02/BL‑03 | (رفع شده در کد — `36df6e4`/`9aa4914`؛ **نه در اجرای استیج**) | کد ✅ | تأیید نهایی فقط پس از C‑6..C‑9 |
| BL‑04 | CORS درست در کد؛ روی استیج اثر ندارد تا deploy+ENV | استقرار | G‑01 + G‑13 |
| BL‑05 | Auth سنتتیک ساخته نشده؛ phone خاموش ⇒ ورود واقعی صفر | Auth/تصمیم | G‑14 (+G‑11 فقط برای owner) |
| BL‑06 | هیچ‌کدام از RPCهای #1/#2/#5/#6/#7/#8/#9 روی استیج وجود ندارد ⇒ place_order/coupon_check/cancel/ticket فقط ۵۰۳ | Migration | G‑02..G‑09 |
| BL‑07 | cart_remind/abandoned_cart_run بدون #10 ناامن — **ممنوعیت به قوت خود باقی** | داده/تصمیم | G‑17 (پیش‌فرض ممنوع) |
| — | #4 RLS: مستقل؛ فقط Phase B بعد از health؛ **مجوز جدا لازم** | RLS | G‑10 (این بسته پوشش نمی‌دهد) |
| — | Secret/OWNER/SMTP/Storage: **عمداً خالی نگه داشته شدند** | پیکربندی | تصمیم جدا مالک |
| — | تست‌های Deno این شاخه محلی سبز (۴۲۷) ولی **تست‌های نیازمند Staging واقعی/Auth = BLOCKED** تا G‑14/G‑15 | راستی‌آزمایی | مالک |

**هیچ بلوکر کدشناخته‌شدهٔ دیگری باقی نمانده است؛ همهٔ موارد بالا گیت‌های تصمیم/استقرارند نه نقص کد.**

---

## ۷. دقیقاً چه مجوزهایی برای قدم عملیاتی بعدی لازم است

قدم عملیاتی بعدی = گام‌های **C‑1 → C‑2 → C‑3 → C‑4 → C‑5 → C‑6 … C‑10** (سند `STAGING_EXECUTION_PREP_2026-12-08.md`). بدون مجوز حتی C‑1 انجام نمی‌شود.

**حداقل مجوز برای شروع (۲ مورد):**
1. **مجوز C‑1+C‑2** — گرفتن snapshot تازه از استیج (یا تأیید PITR/backup روزانه با تست بازگردانی اخیر) و تطبیق `list_migrations` (باید ۱۶ پایه باشد) + `sha256sum` هشت فایل Phase A با artifact.
   - نیازمند: دسترسی Owner/گرداننده به داشبورد/DB استیج (نه service_role در CI؛ نه در سند).
   - **هیچ SQL writing لازم نیست**؛ ولی اگر backup به `pg_dump` مستقیم باشد، DB URL لازم است (مجوز جدا).
2. **مجوز C‑4** — تأیید کتبی مالک بر هشت نسخهٔ دقیق Phase A (به ترتیب اجرایی B): `20261227081555, 20261227091500, 20261227093000, 20261227120000, 20261229110400, 20261229210000, 20261229211000, 20261229212000`. **#4 و #10 یا استثنا نیستند؛ در هیچ ردیف مجوزی قرار ندارند.**

**مجوزهای مرحله‌ای پس از آن (به‌ترتیب):**

| گام | مجوز لازم | مدرک پیش از اجرا |
|---|---|---|
| C‑3 dry-run | تأیید اجرای harness محلی (embedded PG در CI همان شاخه موجود) — بدون نوشتن روی استیج | CI سبزِ فعلی HEAD `9aa4914` |
| C‑5 اعمال Phase A | همان مجوز C‑4؛ backup معتبر C‑1 | PASS preflight (هشت hash) |
| C‑6 deploy استیج | **G‑01** | C‑5 ✅ + health استیج |
| C‑7 health/store_info | همان C‑6 (بدون مجوز جدا) | — |
| C‑8 کاربر سنتتیک + ورود | **G‑14** (ایجاد با Admin API توسط مالک؛ هیچ تغییر Auth) | B.3 همان |
| C‑9 place_order آزمایشی | **G‑15** | C‑8 ✅ + آدرس/توکن تستی |
| C‑10 Browser E2E | **G‑13** + **G‑14** (+ `STAGING_STORE_INFO_READY=1` پس از deploy در CI) | C‑7 ✅ |
| ایمیل سفارش | **G‑16** | تصمیم جدا؛ Resend فقط با کلید استیج |
| هر چیز مربوط به #4 | **G‑10** (مستقل) | پس از health |
| cart_remind/#10 | **هیچ مجوزی پذیرفته نیست در این مأموریت** | #10 ممنوع |

**مجوزی که داده نباید شود**: هر مجوزی شامل Production، هر مجوزی شامل #10، هر مجوزی که فیلتر «فقط backup+snapshot» را دور می‌زند.

---

## ۸. لینک‌های مرجع (همه در همین repo)

- `docs/ADMIN_API_STAGING_READINESS_2026-12-08.md` — بررسی اولیه (حکم READY WITH BLOCKERS)
- `docs/ADMIN_API_STAGING_REMEDIATION_2026-12-08.md` — BL‑02/BL‑04 fix + حکم نهایی
- `docs/STAGING_EXECUTION_PREP_2026-12-08.md` — Runbook C‑1..C‑10 + بخش A(Task4)/B(Task3)
- این سند — بستهٔ تصمیم مالک (مرجع واحد برای تصمیم‌ها)
- artifact: `artifacts/staging-migrations-1-9-2026-12-30/` (MANIFEST/README/hashها) + `scripts/preflight-phase-a.mjs` (PASS)
- CI HEAD `9aa4914`: PR Verify `52771930744` ✅ · staging-browser-e2e `52771921174` ✅

**جمع‌بندی یک‌خطی**: کد آماده است (BL‑02/BL‑04 رفع + CI سبز)؛ آنچه می‌ماند فقط **مجوز مالک** بر Snapshot → اعمال هشت migration → deploy استیج → Auth سنتتیک → تست است؛ Migration #10 مطلقاً ممنوع و Migration #4 فقط با مجوز مستقل.
