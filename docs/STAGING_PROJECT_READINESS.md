# YEHJA — آماده‌سازی پروژهٔ Staging و تعیین هویت (STAGING_PROJECT_READINESS)

> نوع سند: راستی‌آزمایی و پاک‌سازی **محدود و مستندشده، فقط روی Staging**؛ Production مطلقاً دست‌نخورده. هیچ Deploy، Migration اپلیکیشن، یا تغییر auth/secret انجام نشده است.
> تاریخ‌ها: راستی‌آزمایی اولیه 2026-12-29 · تأیید فعال‌سازی 2026-12-29 · **پاک‌سازی disposable Staging با مجوز صریح مالک 2026-12-29** · **Dump (read-only) از Production + Restore به Staging + V-گیت‌ها 2026-12-30 (با مجوز مالک — جزئیات: پیوست ج Runbook)**.
> Refهای پروژه‌ها فقط **ماسک‌شده** نوشته می‌شوند: Production `mxok…cxt` · Staging `cmxl…sib`. هیچ secret/کلید/pasیword در این سند نیست.
> مرتبط: `docs/STAGING_RESTORE_RUNBOOK.md` · `docs/SUPABASE_DEPLOY_RUNBOOK.md` · `docs/LAUNCH_CLOSURE_PLAN.md` · `docs/ENVIRONMENT.md`

---

## ۰Ter) پاک‌سازی disposable Staging — لاگ عملیات (2026-12-29، با مجوز صریح مالک)

**پیش‌شرط اجرا:** هویت دوباره با `list_projects` + `get_project` تأیید شد: Staging = `cmxlepeywtauyvvcksib` (ACTIVE_HEALTHY، eu-west-1)؛ Production = `mxoklchpsqhkzanaxcxt` (ACTIVE_HEALTHY، us-east-2) — متمایز؛ هیچ عملیاتی روی Production نشد (فقط health فقط‌خواندنی).

**موجودی پیش (before):**
- public: `yehja_products` (594 ردیف، RLS فعال بدون policy) · `yehja_categories` (13 ردیف، RLS فعال بدون policy) — داده‌های prod-derived روز ساخت («catalog import»)
- هیچ FKey/view/وابسته‌ای روی این دو جدول نبود (فقط pkey خودشان)؛ vault خالی (0 secret)؛ صفر تابع app؛ صفر policy؛ کلیدها: default + legacy
- storage: باکت private `yehja-product-images` با **60 object** (تصاویر prod-derived)
- تاریخچه: 2 migration (`20261216143141 create_catalog_import_tables` · `20261216143157 copy_catalog_from_source`)
- function: `public.rls_auto_enable()` + event trigger `ensure_rls` (الگوی خودکار-فعال‌سازی RLS)

**عملیات انجام‌شده (همگی فقط روی Staging، با SQL محدود):**

| # | عملیات | دلیل | راستی‌آزمایی پس از اجرا |
|---|---|---|---|
| C-1 | `DROP TABLE public.yehja_products;` (594 ردیف) | دادهٔ disposable prod-derived؛ مانع restore/rehearsal؛ مالک صریحاً دادهٔ استیج را disposable اعلام کرد | `information_schema.tables` public ⇒ 0 جدول user |
| C-2 | `DROP TABLE public.yehja_categories;` (13 ردیف) | همان | همان |
| C-3 | `DELETE FROM supabase_migrations.schema_migrations WHERE version IN ('20261216143141','20261216143157');` | تاریخچه باید با واقعیت همخوان باشد؛ آن 2 migration دیگر هیچ شیئی ندارند | `count(*)` ⇒ **0**؛ `list_migrations` ⇒ items خالی |
| — | تابع `public.rls_auto_enable()` و event trigger `ensure_rls` **نگه داشته شدند** | الگوی ایمنی (auto-RLS روی جدول‌های public جدید)؛ حذف آن هیچ «پاکیِ» معناداری اضافه نمی‌کند و یک شبکهٔ ایمنی را کم می‌کند؛ Supabase-managed نیست ولی project-data هم نیست؛ تصمیم: retain | `information_schema.routines` public ⇒ هنوز فقط `rls_auto_enable` |
| — | باکت `yehja-product-images` (private، 60 object) **نگه داشته شد — اقدام مالک لازم** | کانکتور/مجوز فعلی فقط SQL دارد؛ حذف ردیف‌های `storage.objects` با SQL، blobهای بک‌اند را یتیم می‌کند و «تمیز و سازگار» نیست؛ سیاست «narrowly scoped deletion» رعایت شد | count=59 ثبت شد؛ حذف در Dashboard توسط مالک توصیه می‌شود |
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
| public schema | **۱۷ جدول `yehja_*`** (restored از dump prod، 2026-12-30؛ V-1..V-13 — پیوست ج Runbook) |
| تاریخچهٔ migration | **۱۶ نسخهٔ base** (از dump prod؛ V-10؛ منطبق با `list_migrations` استیج) |
| Edge Functions | صفر |
| Secrets | فقط ۷ `SUPABASE_*` پیش‌فرض (تنظیم مالک 2026-12-29T20:45Z؛ شناسه‌های متفاوت از prod)؛ **صفر secret برنامه‌ای/پروداکشن** |
| API Keys | default (publishable+secret) + legacy `anon`/`service_role`؛ بدون کلید سفارشی؛ هیچ تغییری در این مأموریت |
| Auth | `site_url=localhost:3000` · allow-list خالی · email فقط · phone off · SMS hook off · `password_min_length=6` · HIBP off · rotation on · smtp/sms خالی |
| Vault | 0 secret |
| Storage | باکت private `yehja-product-images` — 60 object (**اقدام مالک: حذف از Dashboard**) |
| Extensions | http · pgcrypto · pg_stat_statements · plpgsql · supabase_vault · uuid-ossp (بدون تغییر) |

### ۲.۲) همچنان نامعلوم/خارج از اختیار

- هیچ تضمین runtime برای RLS/grants روی جداول آینده بدون بازبینی نمایش داده نمی‌شود.
- محتوای باقی‌ماندهٔ باکت `yehja-product-images` (59 فایل) بررسی/حذف نشد (نبود کانال حذف blob؛ بالا).
- `issuedCartId`، تکراری‌های idempotency — نامعلوم (هیچ داده‌ای نیست؛ پس از baseline این‌ها باید از نو ارزیابی/سند شوند).

### ۲.۳) مقایسهٔ Production — دست‌نخورده (metadata فقط، صفر تماس با داده)

- ACTIVE_HEALTHY؛ همه سرویس‌ها healthy؛ 16 migration (آخر `…20261218083612`)؛ Edge Functions: `admin-api` **v28**، `send-sms-hook` **v16**؛ `site_url=https://yehja.ir`؛ 14 secret (فقط نام‌ها ثبت شد). **صفر تغییر.**

---

## ۳) ماتریس سازگاری Migration (repo در برابر تاریخچه‌ها) — به‌روز

افسانه: ✔ موجود · ✖ غایب · **REPO** = `supabase/migrations/` · **PROD** = live Production · **STG** = Staging (پایه restored 2026-12-30؛ deltas ریپو ۱–۱۰ اجرا نشده)

| # | فایل (version) | REPO | PROD | STG | وضعیت | اقدام بعدی |
|---|---|---|---|---|---|---|
| 1–9 | deltas ریپو (place_order … abandoned_cart_claim) | ✔ | ✖ | ✖ | وابسته به **پایهٔ schema خارج از ریپو** | فقط پس از baseline/restore روی استیج؛ به‌ترتیب فایل |
| 10 | `20261230100000_abandoned_cart_coupon_issue_unique.sql` | ✔ | ✖ | ✖ | **گیت سخت‌گیر — فقط پس از اثبات issuedCartId=0 روی هر دو محیط** | همچنان ممنوع |
| — | 16 migration پایهٔ دسامبر (بیرون از repo) | ✖ | ✔ (16) | ✔ (2026-12-30، restored از dump prod؛ V-10) | provenance gap (baseline repo خارج از repo) | parity از طریق restore ثابت شد؛ برای CI/smoke به‌جای dump دوباره از این restore استفاده می‌شود |
| — | 2 migration catalog-import (استیج) | ✖ | ✖ | ~~✔~~ → **حذف شد (C-1..C-3)** | اشیاءشان حذف و رکوردها پاک شدند | — |

**نتیجهٔ ماتریس:** استیج دیگر پایهٔ صفر نیست — **پایهٔ واقعی prod ری‌استور شده (۱۶ migration base + ۱۷ جدول + auth data؛ اثبات‌شده با V-1..V-13)**. migrations ریپو (۱–۹) روی هیچ مقصد apply نشده‌اند؛ `db push` مستقیم همچنان شکست می‌خورد تا ۱–۹ به‌ترتیب روی استیج اعمال شوند (مجوز جدا لازم)؛ سپس gate migration ۱۰.

---

## ۴) جداسازی محیط‌ها (Environment Isolation)

| بُعد | وضعیت | نیاز |
|---|---|---|
| پروژهٔ مجزا | ✔ متمایز (eu-west-1/us-east-2) | — |
| دادهٔ اپلیکیشن در استیج | ⚠ **پر شد (2026-12-30): restore کامل از dump prod (۱۷ جدول؛ V-1..V-13 — پیوست ج)** — دیگر «صفر داده» نیست؛ فقط با مجوز مالک و فقط برای rehearsal | — |
| Frontend env | ⚠ build استیج وجود ندارد | مقادیر ref استیج + publishable استیج در `.env.production` هاست استیج (fail-fast؛ بدون fallback) |
| nginx CSP | ❌ ref prod هاردکد | nginx/CSP جدا برای استیج |
| Edge Functions | ✖ صفر در استیج | deploy از repo فقط با مجوز، پس از baseline |
| Secrets | ✔ صفر برنامه‌ای در استیج | ست Secretهای مجزا (نام‌ها: `OWNER_PHONE` تست · `ABANDONED_CART_CRON_SECRET` جدید · SMS/ایمیل sandbox) |
| Auth/Callback | ✔ بدون callback prod | تنظیم `site_url`/redirect استیج پیش از smoke |
| Storage | ⚠ باکت 60 object prod-derived باقی مانده | مالک: حذف از Dashboard هنگام آماده‌سازی smoke images |
| Organization | ⚠ مشترک با prod، Owner بدون MFA | L-17 باز است |

قاعده (بدون تغییر): هیچ secret پروداکشن در هیچ زمانی در استیج کپی نشود.

---

## ۵) آمادگی Backup / Restore

- Runbook موجود: `docs/STAGING_RESTORE_RUNBOOK.md` (v2) — A→D + V-1..V-13 + ACL gate + scratch ایزوله + GPG/verify-then-shred.
- **وضعیت پس از 2026-12-30 (اجرای واقعی با مجوز مالک):** Dump فقط‌خواندنی prod گرفته و رمزگذاری شد (SHA256 ثبت) · restore کامل (public+auth data) روی استیج انجام و V-1..V-11 PASS شد (V-3 N/A) · V-12 فقط ثبت پیش از #4 (HTTP blocked — کلید anon در فایل‌ها نبود) · V-13 PASS پس از حداقل GRANTهای استیج-only تأییدشدهٔ مالک · **migrations ۱–۹ اجرا نشدند** · Migration ۱۰ ممنوع · جزئیات کامل: پیوست ج Runbook.
- **ACL/patches پس از restore:** پس از restore، extensions/public/auth-data per Runbook + side-effect neutralization + V-1..V-13.
- **checklist مالک (بروز):** ① مجوز dump فقط‌خواندنی prod (off-peak)؛ ② ابزارها (Docker/PG17/GPG/دیسک رمزشده)؛ ③ حذف باکت تصاویر (اختیاری ولی توصیه‌شده قبل از smoke)؛ ④ ساخت scratch/pack؛ ⑤ restore استیج؛ ⑥ V-1..V-13؛ ⑦ migrations ۱–۹؛ ⑧ smoke؛ ⑨ ارائه/commit شواهد G2/G3.

---

## ۶) ایمنی و امنیت — یافته‌ها (بروز)

**مثبت:** صفر دادهٔ اپلیکیشن در استیج؛ صفر secret برنامه‌ای؛ صفر callback prod؛ Production بدون تغییر؛ حذف‌ها محدود (نه CASCADE، نه system schemas).
**باقی‌مانده/ریسک:** Owner org بدون MFA؛ `password_min_length=6`/HIBP off (استیج)؛ باکت images prod-derived (اقدام مالک)؛ `ensure_rls` retained (تصمیم آگاهانه)؛ nginx ref prod هاردکد؛ RLS آینده باید V-check شود؛ `rls_auto_enable` فقط DDL جدید را پوشش می‌دهد.
**ادعانرشده/تازه‌شده (2026-12-30):** RLS «سالم پس از #4» ادعا نمی‌شود (migration ۴ اعمال نشده)؛ تأیید لایهٔ HTTP با کلید anon انجام نشد (کلید در فایل‌های رمز نبود — V-12 فقط پیش از #4 ثبت شد)؛ **restore واقعی prod→staging انجام و V-1..V-11 PASS (V-3 N/A) و V-13 PASS شد؛ هیچ migration/deploy انجام نشد** (جزئیات: پیوست ج Runbook).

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
| S-11 | ~~جداول catalog-import~~ | **بسته شد (C-1..C-3)** | باکت 60 object باقی مانده → اقدام دستی مالک (Dashboard) |
| S-12 | **جدید:** هیچ baseline تأییدشده‌ای وجود ندارد (repo فاقد schema پایه؛ dump prod نیازمند مجوز جدا) | **BLOCKER برای هر migration** | مالک: یکی از مسیرهای §7-۳ را انتخاب کند |
| S-13 | **جدید:** باکت `yehja-product-images` با 60 object prod-derived | ریسک/احتیاط | حذف از Dashboard (مالک) — SQL آن‌ها را حذف نکند |

---

## ۹) مرز «واقعیت» (بروز)

**✅ تأیید‌شده (metadata فقط‌خواندنی + SQL محدود روی استیج؛ 2026-12-29 پاک‌سازی + 2026-12-30 dump/restore):**
- هویت دو پروژه (دوباره تأیید شد پیش از ops)؛ Production بدون تغییر (health سبز؛ 16 migration؛ admin-api v28؛ send-sms-hook v16؛ صفر query تغییردهنده).
- Staging: ACTIVE_HEALTHY؛ **پایهٔ prod ری‌استور شده**: ۱۷ جدول `yehja_*` · تاریخچهٔ **۱۶** migration base · auth data (شمارگان فقط تجمعی؛ V-1..V-13) · vault=0 · `public` USAGE برای سه نقش · grants حداقلی app (anon/authenticated فقط SELECT کاتالوگ؛ service_role همه‌چیز روی ۱۷ جدول اپ؛ PUBLIC صفر) — اثبات: V-13 PASS.
- حذف‌ها (2026-12-29): `yehja_products`(594)، `yehja_categories`(13)، 2 رکورد تاریخچه؛ `rls_auto_enable`/`ensure_rls` staging-only در reset 2026-12-30 حذف شدند (در manifest dump پروداکشن غایب بودند).
- Retain شده: باکت images (reason ثبت شد)؛ پلتفرم Supabase (auth/storage/realtime/vault/extensions/cron/net — لم نشدند؛ `cron`/`net` در استیج وجود ندارند).
- Restore prod→staging **اثبات شد** (V-1..V-11 PASS؛ V-10: ۱۶≡۱۶≡list_migrations؛ SHA256های dump/gpg ثبت؛ roundtrip تأیید شد).

**⚠️ نامعلوم/ادعا نشده:** محتوای 60 object باکت؛ وضعیت RLS پس از #4 و تأیید HTTP با anon key (migration ۴ و کلید anon هر دو pending)؛ parity رفتار runtime (فقط ساختار/داده اثبات‌شده)؛ هزینه/ظرفیت واقعی smoke.

**حکم امنیت:** هیچ secret چاپ/commit نشد؛ هیچ عملیاتی روی prod؛ هیچ migration ریپو apply نشد؛ هیچ merge؛ `main` دست‌نخورده.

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

## ۱۰) حکم نهایی پس از dump/restore اجرایی (2026-12-30)

## **RESTORE PROVEN — استیج = پایهٔ واقعی prod (schema+data) بازیابی و با V-گیت‌ها اثبات شد؛ فقط migration ۱۰ ممنوع است و migrations ۱–۹ اجرا نشده‌اند**

انجام‌شده: هویت ×۴ (تأیید مجدد پیش از dump و پیش از restore) · dump فقط‌خواندنی prod + رمزگذاری + تأیید roundtrip (SHA256) · بازگردانی کامل public+auth data به استیج · V-1..V-11 PASS (V-3 N/A) · V-12 فقط ثبت پیش از #4 · **V-13 PASS پس از حداقل GRANTهای استیج-only تأییدشدهٔ مالک** · Production untouched (health سبز فقط‌خواندنی) · migrations ۱–۹ اجرا نشدند (خارج از مجوز) · Migration ۱۰ ممنوع.

**هنوز BLOCKED/نیازمند مالک:** ① sign-off جدا برای migrations ۱–۹ به‌ترتیب (یا دستور صریح توقف) — Migration ۱۰ همچنان ممنوع و گیت `issuedCartId=0` روی هر دو محیط لازم دارد؛ ② V-12 پس از #4 با کلید anon (کلید در فایل‌های رمز نبود)؛ ③ باکت images (حذف دستی مالک)؛ ④ env/domain/secret/auth استیج برای smoke؛ ⑤ MFA؛ ⑥ ثبت شواهد G2/G3 (G2 همچنان BLOCKED).

این حکم **به‌معنی Production-ready نیست**؛ یعنی «rehearsal روی استیج انجام شد و بازیابی‌پذیری اثبات شد». Migration 10 و هر تغییر پروداکشن همچنان ممنوع‌اند.

---

## ۰Quater/ج — dump (read-only) + restore + V-گیت‌ها (2026-12-30، با مجوز صریح مالک)

> لاگ اجرایی واقعی — نه برنامه. refها ماسک‌شده؛ هیچ secret/دادهٔ شخصی در این سند نیست؛ شمارگان فقط تجمعی. جزئیات فنی کامل در `docs/STAGING_RESTORE_RUNBOOK.md` ← پیوست ج.

- **Dump:** `pg_dump 17.12` `--format=custom --no-owner --no-privileges` از prod (read-only، off-peak) → رمزگذاری AES256 (gpg 2.4.7) → SHA256 ثبت‌شده برای هر دو (`a269b73e…` / `c5ed1773…`) → **roundtrip تأیید شد** → plaintext پاک شد (بخش cleanup).
- **Restore روی استیج (disposable):** reset دستی (`DROP SCHEMA public CASCADE` + recreate + GRANT USAGE) چون `--clean` روی مقصد خالی غیرقابل استفاده بود؛ `supabase_migrations` + public restore با `--exit-on-error` → exit=0، صفر خطا؛ auth data per-table با `-L` (در وابستگی) — **همه ۲۶ جدول auth بارگذاری شد** (مهم: per-table اولیه با `--table=…` بی‌صدا صفر ردیف داد؛ درس در پیوست ج).
- **V-gateها:** V-1 **PASS** (۱۷/۱۷ جدول ≡ scratch) · V-2 **PASS** (`auth.users` ۲≡۲ پس از همگام‌سازی) · V-3 **N/A** (اطلاعاتی؛ scratch = PG 19.0 در برابر pg_dump 17) · V-4 **PASS با استثناهای ثبت‌شده** (pg_cron/pg_net غایب — managed؛ `http 1.6` اضافی و از قبل موجود در استیج؛ app set حاضر و برابر) · V-5 **PASS** · V-6 **PASS** (۴ policy برابر) · V-7 **PASS** (۴ تابع app برابر؛ extension-members اسکرچ کنار گذاشته شد) · V-8 **PASS (p/u/f/c/x: 17/6/1/1)** · V-9 **PASS** (۰ sequence عمومی) · V-10 **PASS** (۱۶ نسخه ≡ scratch ≡ `list_migrations`) · V-11 **PASS** (schemaهای `cron`/`net` در استیج وجود ندارند ⇒ cron.job و queue = N/A تأییدشده؛ vault=0؛ ۱ trigger اپ بدون ارجاع خروجی) · V-12 **فقط ثبت پیش از #4** (anon products=۵۹۰/categories=۱۳؛ coupons/misc/reviews/orders deny؛ HTTP-layer BLOCKED چون کلید anon در فایل‌های رمز نبود) · V-13 **PASS** پس از حداقل GRANTهای استیج-only تأییدشدهٔ مالک.
- **گیت ACL (V-13) پس از اعمال:** anon/authenticated فقط SELECT روی products+categories؛ service_role (119 grant=7×17) همه‌چیز روی ۱۷ جدول اپ؛ GRANT به PUBLIC = **۰**؛ `ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public … TO service_role`؛ `yehja_rate_limits` در source/dump/استیج **وجود ندارد → N/A (ساخته نشد)**؛ RLS ۱۷/۱۷ فعال؛ هیچ policy حذف/تضعیف نشد.
- **انحراف ثبت‌شده:** یک اجرای `-L` با گرانج اشتباه دستور data-only را برای همهٔ schemaها صادر کرد — ~۱۱۱ خطا، **همه** روی اشیای Supabase-managed با «owner/permission denied» رد شدند؛ هیچ ساختار managed ساخته/تغییر/حذف نشد؛ `vault.secrets`=۰ باقی ماند. (اثر فقط روی استیج بود.)
- **Migrations ۱–۹: اجرا نشدند** (خارج از مجوز ACL). **Migration ۱۰: همچنان ممنوع** تا اثبات مستقل `issuedCartId=0` روی هر دو محیط. **`issuedCartId` در این مأموریت خوانده/ثبت نشد.**
- **Production:** صفر تغییر (dump فقط‌خواندنی؛ تأیید مجدد health پس از dump سبز). **G2/G3:** همچنان BLOCKED تا تکمیل gateها. **`main`:** دست‌نخورده. **هیچ merge/rebase/force-push/reset انجامنشد.**
- **پاک‌سازی:** plaintext/keyfile/scratch passphrase/scratch-db پاک شدند؛ `/tmp` ریست شد و `prod.custom.gpg` دیگر وجود ندارد (2026-12-30)؛ **هر چهار فایل credential موقت و قدیمی shred شدند** (پس از تأیید صحت restore + V-gateها)؛ docs commit `49cdc0f`.

---

## ۰Quater/د — Post-Restore Security Closure (2026-12-30، Production حذف نشد؛ فقط استیج)

> نوع: مأموریت امنیتی پس از restore — **پیش از هر migration**. refها ماسک‌شده‌اند؛ شمارگان فقط تجمعی؛ هیچ secret/کلید/رمز/دادهٔ شخصی در این سند نیست.
> قانون: **هیچ migration / deploy / تغییر Production / PR / main تغییر نکرد. ACLهای تأییدشده دست نخوردند.**

### ۱) توقف عملیات توسعه‌ای
هیچ migration، deployment، تغییر Production، تغییر PR/branch/main انجام نشد. `fix/coupon-production-parity` همچنان @ `49cdc0f` با CI سبز (PR Verify). Migration ۱۰ همچنان **ممنوع**؛ migrations ۱–۹ همچنان **اجرا نشده** (نیازمند مجوز جدا).

### ۲) وضعیت داده‌های واقعی Auth در Staging — یافته‌ها (پیش از پاک‌سازی) و اقدام انجام‌شده
| موضوع | یافته (پیش از purge) | اقدام |
|---|---|---|
| `auth.users` | ۲ حساب واقعی prod-derived (شماره تلفن‌دار؛ `email` خالی — phone-auth؛ `encrypted_password` پر) | **حذف شد (Batch B)** → ۰ |
| `auth.sessions` | ۷ نشست واقعی (IP و user-agent ثبت‌شده؛ `not_after` NULL؛ AMR=password) | **حذف شد (Batch C)** → ۰ |
| `auth.identities` | ۲ identity (phone) وابسته به همان حساب‌ها | **حذف شد (Batch C)** → ۰ |
| `auth.refresh_tokens` | **۷ refresh token فعال (نه revoked)** — کلیدنامهٔ اعتبار نشست؛ تاریخ‌ها از 2026-12-17 | **حذف شد (Batch C)** → ۰ |
| tokenهای بازیابی/تأیید | recovery/confirmation/email_change/phone_change/reauth = **طول ۰** (خالی؛ غیرقابل استفاده) | حذف همراه users (Batch C) |
| `mfa_amr_claims` | ۷ ردیف (AMR=password) | **حذف شد (Batch C)** → ۰ |
| audit/other auth tables | همگی ۰ | دست‌نخورد |

ترتیب حذف با رعایت وابستگی‌ها (فرزند→والد، یک transaction): mfa_amr_claims → refresh_tokens → sessions → identities → users؛ تأیید ref `cmxl…sib` با connector بلافاصله پیش از هر Batch انجام شد. **نتیجه: هیچ چیزی از داده‌های واقعی Auth prod-derived در استیج باقی نمانده ⇒ خطر استفاده از session/refresh token منتقل‌شده: حذف کامل.**

### ۳) داده‌های شخصی/اپلیکیشن در جداول عمومی — حذف شد (Batch A؛ فرزند→والد؛ یک transaction)
حذف شدند: `yehja_user_permissions`(0) · `yehja_reviews`(1) · `yehja_ai_chats`(0) · `yehja_tickets`(0) · `yehja_abandoned_carts`(0) · `yehja_orders`(1 — شامل `customer_name`/`customer_phone`) · `yehja_sms_logs`(6 — گیرنده واقعی) · `yehja_email_logs`(2) · `yehja_audit_logs`(0) · `yehja_security_events`(0) · `yehja_secrets`(1 ردیف شامل مقدار واقعی secret اپلیکیشن) · `yehja_users`(2 — نام/تلفن/نشانی).
**حفظ شدند:** ۱۷ جدول + schema/constraint/index/trigger/RPC/RLS/policy/ACL · کاتالوگ (products ۵۹۴ · categories ۱۳ — **بدون PII**) · coupons(۲؛ کدهای واقعی ولی غیرشخصی — طبق انتخاب مالک) · settings(۱) · misc(۶) · تاریخچهٔ **۱۶** migration · vault=0.
یادداشت: stock یک محصول پس از حذف سفارش real تغییر نمی‌کند (trigger فقط روی INSERT است) — انحراف کاتالوگ ۱ واحدی، بی‌اثر برای rehearsal.

### ۴) ایزوله‌سازی Staging — وضعیت فعلی (بدون تغییر تنظیمات؛ مالک «بدون تغییر تنظیمات» را تأیید کرد)
- **قابلیت دسترسی عمومی:** بله — زیردامنهٔ پیش‌فرض `*.supabase.co` عمومی و قابل‌مشاهده است؛ هیچ IP allowlist تنظیم نشده؛ هیچ دامنهٔ سفارشی نیست؛ **تست HTTP واقعی (2026-12-30، anon key از منبع معتبر استیج) اثبات کرد:** products/categories ⇒ `206` (محدود به visible=590/594 به‌خاطر RLSِ «مخفی کردن قیمت صفر») · بقیهٔ جداول ⇒ `401`/`42501` (orders/coupons/misc/reviews/users/sms_logs/email_logs/audit_logs/secrets). هیچ فرانت‌اند/Edge Function/env استیج‌به‌وب وصل نیست (Edge Functions استیج = **۰**) ⇒ هیچ اپلیکیشن عمومی به استیج متصل نیست.
- **ارسال پیام واقعی:** SMS ⇒ **غیرفعال/غیرممکن** (provider=twilio ولی **صفر** credential؛ hook ارسال SMS غیرفعال؛ `external_phone_enabled=false`) · ایمیل ⇒ custom SMTP تنظیم نشده (`smtp_host=null`)؛ ارسال از طریق mailer پیش‌فرض میزبانی محدود است (rate_limit_email_sent=2/h) و **قابل اثبات نیست که خاموش است** — هیچ اپلیکیشنی در استیج برای تریگر ایمیل وجود ندارد · `mailer_autoconfirm=false` · `rate_limit_sms_sent=30` ولی بدون creds عملیاتی نیست.
- **وضعیت فرانت‌اند/کاربران:** هنوز هیچ کاربر/فروشنده‌ای به استیج هدایت نشده؛ پیشنهاد: تا پیش از smoke، disable کردن signup (`disable_signup=true`) — **تغییر نکرد (نیازمند مجوز جداگانه)** · حذف bucket تصاویر prod-derived (**۶۰** object) فقط از Dashboard مالک — SQL عمداً انجام نشد.
- **هیچ credential مربوط به Production در استیج نیست:** secrets صرفاً ۷ پیش‌فرض پلتفرم `SUPABASE_*` (۲۰۲۶-۱۲-۲۹/۳۰، ایجادشده توسط مالک/این تعامل؛ همگی به‌صورت masked ثبت) · هیچ کلید PSP/SMS/email/prod API در استیج وجود ندارد · service_role/password استیج جدا است و در Git/repo/docs نیست.

### ۵) V-12 — وضعیت دقیق و پیش‌نیازهای پس از Migration 4
**نتیجه: BLOCKED (فقط ثبت پیش از #4)؛ PASS اعلام نمی‌شود.**
- شواهد امروز: catalog read با کلید anon (products/categories `206`) · private denial (`401`/`42501` روی orders/coupons/misc/reviews/users/secrets/sms/email/audit) · `SET ROLE` emulation هم‌راستا (deny) — **به‌عنوان PASS پذیرفته نمی‌شود.**
- پیش‌نیازهای V-12 پس از اجرای migration ۴ (هیچ‌کدام هنوز فراهم نیست): ① migration ۴ روی **استیج فقط** اعمال و تأیید شود؛ ② کلید anon از منبع معتبر استیج (connector `list_api_keys` — امروز به‌صورت transient مصرف و در هیچ فایلی ذخیره نشد)؛ ③ مسیر شبکه‌ای `https://<stage-ref>.supabase.co/rest/v1` (2026-12-30 تأیید شد: `206`/`401`)؛ ④ محیط ایزوله برای تست HTTP؛ ⑤ انتظارات پس از #۴: products/categories ⇒ `200`+ردیف؛ **coupons/misc/reviews ⇒ `200` با ۰ ردیف (deny-by-RLS، نه auth error)**؛ orders طبق سیاست قدیمی؛ ⑥ ثبت نتایج بدون هیچ کلید/token. **تا اجرای migration ۴ + تست HTTP واقعی، V-12 = BLOCKED.**

### ۶) فایل‌های حساس — فهرست بدون محتوا و تعیین تکلیف (پس از اثبات صحت restore/CI/docs)
| فایل | مسیر | perm | اندازه | وضعیت 2026-12-30 |
|---|---|---|---|---|
| encrypted dump | `/tmp/yehja-rehearsal-1798611313/prod.custom.gpg` | 644 (dir 700) | 448,309 B | **دیگر وجود ندارد** (sandbox `/tmp` ریست شد؛ بررسی مجدد: یافت نشد) — شواهد restore مستقل ثبت‌شده؛ هیچ نسخه‌ای در Git/Library/فضای عمومی نیست |
| پسورد موقت prod | `/home/user/uploads/prod-dbpass-2.txt` | 600 | 16 B | **shred شد** |
| پسورد موقت staging | `/home/user/uploads/staging-dbpass-2.txt` | 600 | 16 B | **shred شد** |
| پسورد قدیمی prod | `/home/user/uploads/prod-dbpass.txt` | 600 | 46 B | **shred شد** (هرگز باز/چاپ نشد؛ publishable keys) |
| پسورد قدیمی staging | `/home/user/uploads/staging-dbpass.txt` | 600 | 46 B | **shred شد** (همان) |
| GitHub token | `/home/user/uploads/gh-token.txt` | 644→**600** | 40 B | باقی ماند (برای push لازم است) — از محدودهٔ حذف این مأموریت خارج است |

### ۷) گیت‌ها و ادعاهای درست
- restore/V-gateهای 2026-12-30 معتبر می‌مانند (docs `49cdc0f`؛ CI سبز) — اما V-1/V-2 (row-count equality با scratch) پس از purge/reset scratch دیگر قابل بازاجرا نیستند ⇒ در این مرز به‌طور صریح «**superseded by purge**» ثبت می‌شود؛ ساختار/RLS/ACL/grants (V-13) سالم و اثبات‌شده‌اند.
- **این مأموریت Production readiness اعلام نمی‌کند.** G2/G3 ادامه دارند؛ Migration ۱۰ ممنوع؛ migrations ۱–۹ نیازمند مجوز جدا.

---

## ۰Quater/هـ — راستی‌آزمایی پس از پاک‌سازی (بازصدور مأموریت، 2026-12-30)

> نوع: راستی‌آزمایی فقط‌خواندنی روی Staging پس از اجرای ۰Quater/د — هیچ جهش داده‌ای اجرا نشد؛ فقط کنترل صحت و ثبت. refها ماسک‌شده؛ شمارگان فقط تجمعی.

- **هویت/سلامت (connector، 2026-12-30):** Staging `cmxl…sib` = ACTIVE_HEALTHY — auth(GoTrue v2.201.0) · db · db_postgres_user · pooler · realtime · rest(`public,graphql_public`) · storage · pg_bouncer — **همه healthy**. Production `mxok…cxt` = ACTIVE_HEALTHY (فقط health فقط‌خواندنی؛ صفر تغییر).
- **بازشمارش داده‌های حذف‌شده (همگی ۰):** `auth.users` · `auth.sessions` · `auth.identities` · `auth.refresh_tokens` · `auth.mfa_amr_claims` · `yehja_users` · `yehja_orders` · `yehja_sms_logs` · `yehja_email_logs` · `yehja_reviews` · `yehja_audit_logs` · `yehja_security_events` · `yehja_abandoned_carts` · `yehja_tickets` · `yehja_ai_chats` · `yehja_user_permissions` · `yehja_secrets`.
- **نگه‌داری‌شده (تأیید مجدد):** products=۵۹۴ · categories=۱۳ · coupons=۲ · settings=۱ · misc=۶ · تاریخچهٔ migration=**۱۶** · vault=۰ · Edge Functions=**۰**.
- **اسکن هدفمند PII باقی‌مانده (فقط تجمعی؛ بدون چاپ مقادیر):** الگوی موبایل ایرانی در products/categories/coupons/misc/settings = **۰**؛ الگوی IP در misc/settings = **۰**؛ الگوی email در products/categories/coupons = **۰**؛ در `yehja_misc`: ردیف‌های حاوی-email = `faqs` و `pages` (تماس عمومی فروشگاه — غیرشخصی مشتری)؛ `otpStore` = ۲ بایت (خالی)؛ در `yehja_settings`: `main` شامل ایمیل/تلفنِ تماسِ فروشگاه (اطلاعات عمومی فروشگاه؛ غیرشخصی مشتری). **هیچ PII مشتری باقی نمانده.**
- **صحت ساختار/FK/RLS/ACL (دقیقاً یکسان با وضعیت مرجع «پس از restore»):** ۱۷ جدول app · RLS **۱۷/۱۷** · policies=**۴** · trigger app=**۱** (`yehja_orders_decrement_stock`) · توابع app=**۴** · contype (PG17): p=17 · u=6 · f=1 · c=1 (f=۱ همان FK ساختاری `yehja_user_permissions→yehja_users` است؛ ردیف‌ها=۰ ⇒ هیچ یتیم/orphan‌ای ممکن نیست) · ستون‌های not-null=**۲۱۲** (برابر با قبل) · migration history=**۱۶** · GRANT به PUBLIC روی `yehja_*` = **۰** · anon/authenticated = فقط SELECT ×۲ جدول (products/categories) · service_role = **۱۱۹** grant روی ۱۷ جدول · vault=۰ · cron/net غایب (سابق) · storage.objects = **۶۰** (بدون PII؛ تصاویر محصول).
- **بار HTTP (وضعیت ۲۰۲۶-۱۲-۳۰، بدون تکرار تست):** آخرین تست واقعی کلید anon (همین تاریخ): catalog `206`، private tables `401`/`42501` — مستند در ۰Quater/د. **V-12 همچنان BLOCKED** (فقط ثبت پیش از #4؛ تست پس از Migration ۴ با پیش‌نیازهای مستند در §۵-۰Quater/د لازم است).
- **فایل‌های حساس:** هر چهار فایل رمز shred شده؛ `prod.custom.gpg` (sandbox `/tmp` ریست شد) یافت نمی‌شود؛ `gh-token.txt` باقی ماند (mode ۶۰۰؛ لازم برای push این گزارش)؛ هیچ نسخهٔ dump/پسورد/token در Git یا docs نیست.
- **گیت‌ها:** هیچ migration/deploy/تغییر Production/PR/main؛ Migration ۱۰ همچنان **ممنوع**؛ migrations ۱–۹ اجرا نشده‌اند؛ G2/G3 باز؛ **این بازصدور Production-readiness اعلام نمی‌کند.**
