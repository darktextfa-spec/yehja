# YEHJA — آماده‌سازی پروژهٔ Staging و تعیین هویت (STAGING_PROJECT_READINESS)

> نوع سند: راستی‌آزمایی و پاک‌سازی **محدود و مستندشده، فقط روی Staging**؛ Production مطلقاً دست‌نخورده. هیچ Deploy، Migration اپلیکیشن، یا تغییر auth/secret انجام نشده است.
> تاریخ‌ها: راستی‌آزمایی اولیه 2026-12-29 · تأیید فعال‌سازی 2026-12-29 · **پاک‌سازی disposable Staging با مجوز صریح مالک 2026-12-29**.
> Refهای پروژه‌ها فقط **ماسک‌شده** نوشته می‌شوند: Production `mxok…cxt` · Staging `cmxl…sib`. هیچ secret/کلید/pasیword در این سند نیست.
> مرتبط: `docs/STAGING_RESTORE_RUNBOOK.md` · `docs/SUPABASE_DEPLOY_RUNBOOK.md` · `docs/LAUNCH_CLOSURE_PLAN.md` · `docs/ENVIRONMENT.md`

---

## ۰Ter) پاک‌سازی disposable Staging — لاگ عملیات (2026-12-29، با مجوز صریح مالک)

**پیش‌شرط اجرا:** هویت دوباره با `list_projects` + `get_project` تأیید شد: Staging = `cmxlepeywtauyvvcksib` (ACTIVE_HEALTHY، eu-west-1)؛ Production = `mxoklchpsqhkzanaxcxt` (ACTIVE_HEALTHY، us-east-2) — متمایز؛ هیچ عملیاتی روی Production نشد (فقط health فقط‌خواندنی).

**موجودی پیش (before):**
- public: `yehja_products` (594 ردیف، RLS فعال بدون policy) · `yehja_categories` (13 ردیف، RLS فعال بدون policy) — داده‌های prod-derived روز ساخت («catalog import»)
- هیچ FKey/view/وابسته‌ای روی این دو جدول نبود (فقط pkey خودشان)؛ vault خالی (0 secret)؛ صفر تابع app؛ صفر policy؛ کلیدها: default + legacy
- storage: باکت private `yehja-product-images` با **59 object** (تصاویر prod-derived)
- تاریخچه: 2 migration (`20261216143141 create_catalog_import_tables` · `20261216143157 copy_catalog_from_source`)
- function: `public.rls_auto_enable()` + event trigger `ensure_rls` (الگوی خودکار-فعال‌سازی RLS)

**عملیات انجام‌شده (همگی فقط روی Staging، با SQL محدود):**

| # | عملیات | دلیل | راستی‌آزمایی پس از اجرا |
|---|---|---|---|
| C-1 | `DROP TABLE public.yehja_products;` (594 ردیف) | دادهٔ disposable prod-derived؛ مانع restore/rehearsal؛ مالک صریحاً دادهٔ استیج را disposable اعلام کرد | `information_schema.tables` public ⇒ 0 جدول user |
| C-2 | `DROP TABLE public.yehja_categories;` (13 ردیف) | همان | همان |
| C-3 | `DELETE FROM supabase_migrations.schema_migrations WHERE version IN ('20261216143141','20261216143157');` | تاریخچه باید با واقعیت همخوان باشد؛ آن 2 migration دیگر هیچ شیئی ندارند | `count(*)` ⇒ **0**؛ `list_migrations` ⇒ items خالی |
| — | تابع `public.rls_auto_enable()` و event trigger `ensure_rls` **نگه داشته شدند** | الگوی ایمنی (auto-RLS روی جدول‌های public جدید)؛ حذف آن هیچ «پاکیِ» معناداری اضافه نمی‌کند و یک شبکهٔ ایمنی را کم می‌کند؛ Supabase-managed نیست ولی project-data هم نیست؛ تصمیم: retain | `information_schema.routines` public ⇒ هنوز فقط `rls_auto_enable` |
| — | باکت `yehja-product-images` (private، 59 object) **نگه داشته شد — اقدام مالک لازم** | کانکتور/مجوز فعلی فقط SQL دارد؛ حذف ردیف‌های `storage.objects` با SQL، blobهای بک‌اند را یتیم می‌کند و «تمیز و سازگار» نیست؛ سیاست «narrowly scoped deletion» رعایت شد | count=59 ثبت شد؛ حذف در Dashboard توسط مالک توصیه می‌شود |
| — | پلتفرم Supabase (auth/storage/realtime/vault/extensions/graphql_public/pg_stat_statements، event triggerهای pgrst_*/issue_*) | system schemas/managed — **لم نشده** | بعد از ops: health همهٔ 7 سرویس **ACTIVE_HEALTHY** |

**موجودی پس (after):** public = **۰ جدول، ۰ policy، ۰ تابع app** (به‌جز `rls_auto_enable` retained) · تاریخچهٔ app = **۰** · vault = 0 · استیج = stock+rls_auto_enable، **بدون هیچ دادهٔ اپلیکیشن** · سرویس‌ها healthy · تاریخچه قابل خواندن (خالی).

**آنچه عمداً انجام نشد:** هیچ restore/dump از prod (نیازمند مجوز جداگانهٔ «production backup» که مالک همین مأموریت آن را صریحاً خارج از اختیار اعلام کرد) · هیچ migration ریپو (پایه نیست) · هیچ seed دادهٔ synthetic (قبل از تعیین baseline بی‌معناست — داده آمیخته با restore آینده می‌شود) · هیچ تغییری در auth/secret/MFA/كلیدها.

---

## ۱) تعیین هویت Staging — تأییدشده با metadata فقط‌خواندنی

روش: `list_projects` + `get_project` (همه فقط خواندن metadata؛ صفر SQL روی prod). Ref کامل پروژه‌ها راز نیست ولی این سند ماسک می‌کند.

| نقش | نام | Ref (ماسک) | Region | وضعیت (2026-12-29، پس از فعال‌سازی و پاک‌سازی) | PG | created_at |
|---|---|---|---|---|---|---|
| **Production** | yehja Project | `mxok…cxt` | us-east-2 | **ACTIVE_HEALTHY** — **بدون هیچ تغییر قابل مشاهده** (health سبز؛ 16 migration؛ admin-api v28؛ send-sms-hook v16؛ site_url=yehja.ir) | 17.12.0.002 (GA) | 2026-12-08 |
| **Staging (رسمی)** | Yehja-new | `cmxl…sib` | eu-west-1 | **ACTIVE_HEALTHY** — پاک‌سازی‌شده (۰ شیء اپلیکیشن) | 17.12.0.009 (GA) | 2026-12-16 |

- هر دو پروژه در **یک Organization** (`moaqtyfyifeqiiprijff`) با یک Owner **بدون MFA** هستند (ریسک L-17 باز).
- Refها متمایزند؛ هویت قطعی است؛ هیچ عملیاتی روی Production نشد.

**حکم هویت:** Staging = `cmxl…sib` — تأیید دوباره پیش از هر عملیات مخرب (همین مأموریت).

---

## ۲) موجودی زیرساخت Staging (پس از پاک‌سازی)

### ۲.۱) راستی‌آزمایی‌شده

| بخش | نتیجه |
|---|---|
| وضعیت/Region/PG | ACTIVE_HEALTHY · eu-west-1 · PG 17.12.0.009 |
| سرویس‌ها | auth(GoTrue v2.201.0) · db · db_postgres_user · pooler · realtime · rest(`public,graphql_public`) · storage · pg_bouncer — **همه healthy** |
| public schema | **۰ جدول** (دو جدول catalog-import حذف شدند) · ۰ policy · فقط `rls_auto_enable()` retained |
| تاریخچهٔ migration | **۰** (دو رکورد import حذف شدند)؛ `list_migrations` خالی |
| Edge Functions | صفر |
| Secrets | فقط ۷ `SUPABASE_*` پیش‌فرض (تنظیم مالک 2026-12-29T20:45Z؛ شناسه‌های متفاوت از prod)؛ **صفر secret برنامه‌ای/پروداکشن** |
| API Keys | default (publishable+secret) + legacy `anon`/`service_role`؛ بدون کلید سفارشی؛ هیچ تغییری در این مأموریت |
| Auth | `site_url=localhost:3000` · allow-list خالی · email فقط · phone off · SMS hook off · `password_min_length=6` · HIBP off · rotation on · smtp/sms خالی |
| Vault | 0 secret |
| Storage | باکت private `yehja-product-images` — 59 object (**اقدام مالک: حذف از Dashboard**) |
| Extensions | http · pgcrypto · pg_stat_statements · plpgsql · supabase_vault · uuid-ossp (بدون تغییر) |

### ۲.۲) همچنان نامعلوم/خارج از اختیار

- هیچ تضمین runtime برای RLS/grants روی جداول آینده بدون بازبینی نمایش داده نمی‌شود.
- محتوای باقی‌ماندهٔ باکت `yehja-product-images` (59 فایل) بررسی/حذف نشد (نبود کانال حذف blob؛ بالا).
- `issuedCartId`، تکراری‌های idempotency — نامعلوم (هیچ داده‌ای نیست؛ پس از baseline این‌ها باید از نو ارزیابی/سند شوند).

### ۲.۳) مقایسهٔ Production — دست‌نخورده (metadata فقط، صفر تماس با داده)

- ACTIVE_HEALTHY؛ همه سرویس‌ها healthy؛ 16 migration (آخر `…20261218083612`)؛ Edge Functions: `admin-api` **v28**، `send-sms-hook` **v16**؛ `site_url=https://yehja.ir`؛ 14 secret (فقط نام‌ها ثبت شد). **صفر تغییر.**

---

## ۳) ماتریس سازگاری Migration (repo در برابر تاریخچه‌ها) — به‌روز

افسانه: ✔ موجود · ✖ غایب · **REPO** = `supabase/migrations/` · **PROD** = live Production · **STG** = Staging (اکنون خالی)

| # | فایل (version) | REPO | PROD | STG | وضعیت | اقدام بعدی |
|---|---|---|---|---|---|---|
| 1–9 | deltas ریپو (place_order … abandoned_cart_claim) | ✔ | ✖ | ✖ | وابسته به **پایهٔ schema خارج از ریپو** | فقط پس از baseline/restore روی استیج؛ به‌ترتیب فایل |
| 10 | `20261230100000_abandoned_cart_coupon_issue_unique.sql` | ✔ | ✖ | ✖ | **گیت سخت‌گیر — فقط پس از اثبات issuedCartId=0 روی هر دو محیط** | همچنان ممنوع |
| — | 16 migration پایهٔ دسامبر (بیرون از repo) | ✖ | ✔ (16) | ✖ | provenance gap — دلیل restore-first | بازیابی از backup prod (نیازمند مجوز جداگانه) یا baseline تأییدشدهٔ مالک |
| — | 2 migration catalog-import (استیج) | ✖ | ✖ | ~~✔~~ → **حذف شد (C-1..C-3)** | اشیاءشان حذف و رکوردها پاک شدند | — |

**نتیجهٔ ماتریس:** استیج اکنون **پایهٔ صفر** است؛ هیچ migration ریپو روی هیچ مقصد apply نشده؛ `db push` مستقیم همچنان شکست می‌خورد (پایه نیست). فقط مسیر مجاز برای parity: **(الف)** backup→restore طبق Runbook (نیازمند مجوز dump از prod) یا **(ب)** یک baseline SQL تأییدشدهٔ مالک؛ سپس ۱–۹ به‌ترتیب؛ سپس gate migration ۱۰.

---

## ۴) جداسازی محیط‌ها (Environment Isolation)

| بُعد | وضعیت | نیاز |
|---|---|---|
| پروژهٔ مجزا | ✔ متمایز (eu-west-1/us-east-2) | — |
| دادهٔ اپلیکیشن در استیج | ✔ **صفر** (پس از پاک‌سازی) — هیچ دادهٔ prod در استیج باقی نیست | — |
| Frontend env | ⚠ build استیج وجود ندارد | مقادیر ref استیج + publishable استیج در `.env.production` هاست استیج (fail-fast؛ بدون fallback) |
| nginx CSP | ❌ ref prod هاردکد | nginx/CSP جدا برای استیج |
| Edge Functions | ✖ صفر در استیج | deploy از repo فقط با مجوز، پس از baseline |
| Secrets | ✔ صفر برنامه‌ای در استیج | ست Secretهای مجزا (نام‌ها: `OWNER_PHONE` تست · `ABANDONED_CART_CRON_SECRET` جدید · SMS/ایمیل sandbox) |
| Auth/Callback | ✔ بدون callback prod | تنظیم `site_url`/redirect استیج پیش از smoke |
| Storage | ⚠ باکت 59 object prod-derived باقی مانده | مالک: حذف از Dashboard هنگام آماده‌سازی smoke images |
| Organization | ⚠ مشترک با prod، Owner بدون MFA | L-17 باز است |

قاعده (بدون تغییر): هیچ secret پروداکشن در هیچ زمانی در استیج کپی نشود.

---

## ۵) آمادگی Backup / Restore

- Runbook موجود: `docs/STAGING_RESTORE_RUNBOOK.md` (v2) — A→D + V-1..V-13 + ACL gate + scratch ایزوله + GPG/verify-then-shred.
- **وضعیت پس از پاک‌سازی:** استیج **مقصدِ restore آماده و سالم است** (serviceها healthy؛ عمومی/vault/تاریخچه خالی؛ هیچ تداخل نام شیئی وجود ندارد). این یعنی بخش «مقصد» حل شده؛ بخش «منبع» (backup prod + scratch) هنوز **صفر اجرا شده** و فقط با مجوز اجرایی جدا از مالک مجاز است.
- **ACL/patches پس از restore:** پس از restore، extensions/public/auth-data per Runbook + side-effect neutralization + V-1..V-13.
- **checklist مالک (بروز):** ① مجوز dump فقط‌خواندنی prod (off-peak)؛ ② ابزارها (Docker/PG17/GPG/دیسک رمزشده)؛ ③ حذف باکت تصاویر (اختیاری ولی توصیه‌شده قبل از smoke)؛ ④ ساخت scratch/pack؛ ⑤ restore استیج؛ ⑥ V-1..V-13؛ ⑦ migrations ۱–۹؛ ⑧ smoke؛ ⑨ ارائه/commit شواهد G2/G3.

---

## ۶) ایمنی و امنیت — یافته‌ها (بروز)

**مثبت:** صفر دادهٔ اپلیکیشن در استیج؛ صفر secret برنامه‌ای؛ صفر callback prod؛ Production بدون تغییر؛ حذف‌ها محدود (نه CASCADE، نه system schemas).
**باقی‌مانده/ریسک:** Owner org بدون MFA؛ `password_min_length=6`/HIBP off (استیج)؛ باکت images prod-derived (اقدام مالک)؛ `ensure_rls` retained (تصمیم آگاهانه)؛ nginx ref prod هاردکد؛ RLS آینده باید V-check شود؛ `rls_auto_enable` فقط DDL جدید را پوشش می‌دهد.
**ادعانرشده:** RLS «سالم» هیچ‌جا اثبات نشده؛ هیچ dump/restore/migration/deploy انجام نشده.

---

## ۷) برنامهٔ آماده‌سازی استیج (بروز — فقط با مجوز مالک)

۰. ✅ هویت+فعال‌سازی (2026-12-29) · ۰Bis. ✅ پاک‌سازی disposable (این بخش) — محیط **پایهٔ صفر تمیز** است.
۱. **جداسازی env:** دامنهٔ استیج + هاست + nginx/CSP جدا + `VITE_SUPABASE_*` استیج.
۲. **پیکربندی استیج:** `site_url`/redirect استیج؛ Secretهای مجزا (CLI)؛ auth سخت‌گیرتر (توصیه)؛ SMS/ایمیل sandbox.
۳. **منبع baseline (انتخاب مالک):** (الف) dump prod + restore (مجوز جدا لازم) — توصیه‌شده (parity واقعی)؛ یا (ب) baseline SQL تأییدشده توسط مالک؛ یا (ج) schema تازهٔ synthetic برای تمرین migrations (کمتر واقع‌گرایانه).
۴. **Restore/rehearsal اجرایی:** Runbook A→D؛ V-1..V-13؛ ACL gate.
۵. **Migrations:** ۱ تا ۹ به‌ترتیب؛ `issuedCartId` شمارش فقط‌خواندنی؛ migration ۱۰ ممنوع تا gate سبز.
۶. **Edge/Frontend/Smoke:** پس از baseline؛ با چک‌لیست LAUNCH_CLOSURE_PLAN §4.
۷. **G2/G3 closure:** با شواهد اجرایی.

---

## ۸) موانع و اقدام اصلاحی (بروز)

| # | مانع | نوع | اقدام |
|---|---|---|---|
| S-01 | Activate | ~~BLOCKER~~ **بسته** | — |
| S-02 | Backup/restore never rehearsed | **BLOCKER** | Runbook A→D با مجوز اجرایی مالک؛ مقصد استیج اکنون آماده است |
| S-03 | Base schema خارج از repo | ریسک ساختاری | restore-first (یا baseline تأییدشده) |
| S-04 | Migration 10 gate (`issuedCartId=0`) | **BLOCKER (hard gate)** | precheck روی استیج و prod |
| S-05 | Owner بدون MFA | ریسک امنیتی | L-17 |
| S-06 | دامنه/CSP استیج نیست | آماده‌سازی | هاست+nginx جدا |
| S-07 | Secretهای برنامه‌ای استیج نیستند | آماده‌سازی | ست مجزا با CLI |
| S-08 | provenance پایه | مستند | تصمیم مالک |
| S-09 | SMTP/SMS واقعی نیست | آماده‌سازی | sandbox/test-OTP |
| S-11 | ~~جداول catalog-import~~ | **بسته شد (C-1..C-3)** | باکت 59 object باقی مانده → اقدام دستی مالک (Dashboard) |
| S-12 | **جدید:** هیچ baseline تأییدشده‌ای وجود ندارد (repo فاقد schema پایه؛ dump prod نیازمند مجوز جدا) | **BLOCKER برای هر migration** | مالک: یکی از مسیرهای §7-۳ را انتخاب کند |
| S-13 | **جدید:** باکت `yehja-product-images` با 59 object prod-derived | ریسک/احتیاط | حذف از Dashboard (مالک) — SQL آن‌ها را حذف نکند |

---

## ۹) مرز «واقعیت» (بروز)

**✅ تأیید‌شده (این مأموریت، فقط‌خواندنی metadata + SQL محدود روی استیج):**
- هویت دو پروژه (دوباره تأیید شد پیش از ops)؛ Production بدون تغییر (health؛ 16 migration؛ admin-api v28؛ send-sms-hook v16).
- Staging: ACTIVE_HEALTHY؛ همه سرویس‌های اصلی healthy؛ **public=0 جدول/policy**؛ تاریخچهٔ app=**0**؛ vault=0؛ extensions بدون تغییر؛ 0 Edge Function؛ 7 `SUPABASE_*` متفاوت از prod؛ کلیدهای default+legacy؛ Auth localhost:3000/email-only.
- حذف‌ها: `yehja_products`(594)، `yehja_categories`(13)، 2 رکورد تاریخچه — هر کدام با کوئری پس‌ازاجرا تأیید شد.
- Retain شده: `rls_auto_enable`/`ensure_rls` (reason ثبت شد)؛ باکت images (reason ثبت شد)؛ پلتفرم Supabase (لم نشد).

**⚠️ نامعلوم/ادعا نشده:** محتوای 59 object باکت؛ هرگونه وضعیت RLS آینده؛ parity با prod (فعلاً صفر است، به‌طور عمدی)؛ بازیابی‌پذیری backup (آزمایش‌نشده).

**حکم امنیت:** هیچ secret چاپ/commit نشد؛ هیچ عملیاتی روی prod؛ هیچ SQL روی prod؛ هیچ migration ریپو apply نشد؛ هیچ merge؛ `main` دست‌نخورده (`3bd97e1…`).

---

## ۰Quater/ب) Murghzaneh — تلاش دوم با فایل‌های رمز مالک (2026-12-29 ~21:45 UTC) — **BLOCKED: هر دو رمز رد شد**

> تلاش واقعی با مجوز مالک. هیچ dump/restore انجام نشد؛ Production فقط handshake احراز هویت (بدون query)؛ هیچ secret در هیچ لاگ/فایلی ذخیره نشد.
- `prod-dbpass.txt` (chmod 600): shard `aws-0-us-east-2` صحیح (tenant found) ولی **password rejected** (۲ تلاش، سپس توقف).
- `staging-dbpass.txt` (chmod 600): `aws-0-eu-west-1` ⇒ tenant not found؛ `aws-1-eu-west-1` ⇒ tenant found ولی **password rejected** (۱ تلاش). shard صحیح staging کشف شد.
- هر دو فایل اندازه یکسان (46 بایت) و محتوای متفاوت؛ هر دو رد شدند ⇒ رمزها صحیح نیستند (یا منسوخ/اشتباه‌پروژه).
- هیچ عملیات دیتابیسی انجام نشد؛ V-gateها BLOCKED؛ migrations 1–9 اجرا نشدند؛ Migration ۱۰ ممنوع.
- اقدام لازم مالک: Reset database password در Dashboard برای هر دو پروژه + بازنویسی فایل‌ها → «آماده است».

---

## ۰Quater/الف) تلاش اجرایی Dump/Restore (2026-12-29 ~21:1x UTC) — **متوقف در گیت اعتبارنامه**

> لاگ واقعی تلاش — نه موفقیت. هیچ dump/restore/migration اجرا نشد؛ Production دست‌نخورده ماند؛ هیچ V-checkی PASS اعلام نمی‌شود (همه BLOCKED).

- **هویت دوباره تأیید شد:** source `mxok…cxt` (us-east-2، ACTIVE_HEALTHY) · destination `cmxl…sib` (eu-west-1، ACTIVE_HEALTHY پس از پاک‌سازی) — تمایز قطعی؛ فقط‌خواندنی.
- **ابزار:** pg_dump/pg_restore/psql **17.12** (هم‌خوان با PG هر دو پروژه) · gpg 2.4.7 · openssl 3.5.10 · دیسک کافی (~18GB) · **docker: MISSING**.
- **شبکه (no-auth probe):** db میزبان‌ها فقط IPv6 و از این sandbox unreachable؛ Session pooler IPv4: us-east-2:5432 و eu-west-1:5432 هر دو **reachable** — مسیر بالقوهٔ standard PG.
- **بلوکر اصلی:** اعتبارنامهٔ DB (پسورد) Production و Staging وجود ندارد/قابل استخراج نیست (Secretهای connector masked؛ workspace بدون پسورد؛ CONNECTIONS.md فاقد credential). طبق گیت توقف مأموریت ⇒ **توقف در همین‌جا**.
- **تصمیم مسیریابی (direct-to-disposable-staging vs owner-runs vs pause) بدون پاسخ ماند** (مالک سوال‌ها را رد/skip کرد) ⇒ هیچ مسیری اجرا نشد.
- **وضعیت V-1..V-13 / ACL gate:** BLOCKED (چیزی restore نشده). **Migrations 1–9: اجرا نشد (مجاز نیست). Migration 10: همچنان ممنوع.**
- **Production:** هیچ SQL تغییردهنده/migration/secret/Edge/Auth changes — صفر؛ فقط health فقط‌خواندنی (همه سرویس‌ها سالم، بدون تغییر قابل مشاهده).
- **جزئیات و اقدام‌های مالک:** پیوست الف `docs/STAGING_RESTORE_RUNBOOK.md` — ساخت دو فایل پسورد mode-600 (`prod-db.pass`, `staging-db.pass`)، تأیید مسیر restore (session pooler مستقیم روی استیجِ disposable یا اجرای owner)، پنجرهٔ off-peak.

---

## ۱۰) حکم نهایی پس از پاک‌سازی

## **READY FOR REHEARSAL PREPARATION — محیط استیج «پایهٔ صفر تمیز» است**

انجام‌شده: هویت تأییدشده ×۳ · پاک‌سازی کامل اشیاء/دادهٔ اپلیکیشن استیج (با مجوز مالک) · Production untouched (تأیید health) · محیط مقصد برای backup/restore/rehearsal آماده است.

**هنوز BLOCKED/نیازمند مالک:** ① منبع baseline (مجوز dump از prod یا baseline SQL تأییدشده) — **هیچ migration قبل از این نباید اجرا شود**؛ ② اجرای backup/restore rehearsal با مجوز اجرایی؛ ③ باکت images (دستی مالک)؛ ④ env/domain/secret/auth استیج؛ ⑤ MFA؛ ⑥ ثبت شواهد G2/G3.

این حکم **به‌معنی Production-ready یا حتی «staging آمادهٔ deploy» نیست**؛ فقط یعنی استیج اکنون تمیز، سالم و بدون مانع شیئی برای rehearsal است. Migration 10 همچنان ممنوع.
