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

---

## ۰Quater/و — آماده‌سازی نهایی Staging برای تست فروشگاه (2026-12-30)

> نوع: امنیت + Preflight migrationها + طرح تست E2E — **هیچ migration، deploy، تغییر تنظیم یا سفارش/پیام واقعی اجرا نشد.** refها ماسک‌شده؛ شمارگان فقط تجمعی؛ هیچ کلید/رمز/secret در این سند نیست.

### و-۱) امنیت محیط Staging — وضعیت فعلی (۰ تغییر نسبت به پیش از این مأموریت)
| مورد | وضعیت (۲۰۲۶-۱۲-۳۰) | حکم |
|---|---|---|
| دسترسی عمومی | زیردامنهٔ پیش‌فرض `*.supabase.co` عمومی مسیر‌دهی می‌شود؛ بدون IP allowlist؛ بدون دامنهٔ سفارشی؛ آخرین اثبات HTTP (catalog `206` / private `401`) همین تاریخ ثبت است | برای دادهٔ واقعی نامناسب؛ برای تست synthetic: قابل تحمل |
| `disable_signup` | **false** (ثبت‌نام باز)؛ `external_email_enabled=true` · `mailer_autoconfirm=false` ⇒ حساب تأییدشده ساخته نمی‌شود مگر ایمیل تأیید برسد؛ `external_phone_enabled=false`؛ `sms_autoconfirm=false` | **تغییر نکرد — نیازمند تصمیم مالک** (توصیه: `true`) |
| امکان حساب عمومی در Auth | endpoint ثبت‌نام email از نظر فنی فعال است ولی: تأیید ایمیل با SMTP خالی نامطمئن (mailer میزبانی ≤ ۲/h) + rate_limit_email_sent=2 + هیچ فرانت‌اند/SDK به استیج وصل نیست ⇒ ریسک عملی پایین است ولی «بسته» نیست | ریسک واقعی باقی است تا تصمیم مالک گرفته شود |
| ایمیل | custom SMTP تنظیم نشده (`smtp_host=null`)؛ hook ارسال خاموش؛ Edge Functions=**۰**؛ `mailer_otp_exp=3600`؛ اعلان‌های ایمیلی خاموش | ارسال واقعی معتبر وجود ندارد؛ «خاموشِ قابل‌اثبات» هم نیست — مسئولیت: موضوع decision + smoke E2E بدون ارسال |
| SMS | provider=twilio ولی **همهٔ credentialها null**؛ `hook_send_sms_enabled=false`؛ `sms_test_otp=null` | ارسال واقعی **غیرممکن** |
| Webhookها | schemaهای `net`/`cron` وجود ندارند ⇒ هیچ مسیر DB-webhook/pg_net ممکن نیست؛ ۲ تابع پلتفرمی در `extensions` (`apply_pg_net_grants`, `grant_pg_net_access`) — managed و بدون مقصد؛ ۰ تابع app با ارجاع خروجی؛ ۱ trigger اپ (`yehja_orders_decrement_stock`) بدون ارجاع خروجی | مسیر خروجی از DB به بیرون بسته |
| Edge Functions | **۰** | admin-api هنوز برای استیج deploy نشده (نیازمند مجوز جدا) |
| Secrets | فقط ۷ پیش‌فرض پلتفرم `SUPABASE_*` (ثبت ۲۰۲۶-۱۲-۲۹/۳۰) | هیچ secret اپلیکیشن/PSP/SMS/ایمیل/prod در استیج نیست |
| Storage — `yehja-product-images` | private · **۵۹ object** (~29.5MB؛ prod-derived؛ بدون PII) | حفظ؛ حذف فقط با تأیید مالک (Dashboard) |
| Storage — `review-photos` | **public=true** · ۰ object (ساختهٔ migration پایه `20261218061322`) | **نیازمند تصمیم مالک** (public-by-design؟ یا private شود) |
| Storage — `yehja-deploy-temp` | private · ۱ object (~32MB): **`yehja-shop-chabokan.zip`** — created 2026-12-12 (پیش از ساخت استیج)؛ محتوا ناشناخته؛ احتمالاً build فروشگاه از هاست Chabokan؛ ممکن است شامل env/کلیدهای build-time باشد | **نیازمند تصمیم مالک: بازبینی/حذف (SQL ممنوع)؛ تا آن زمان هیچ خارج‌سازی انجام نشود** |
| `gh-token.txt` | `/home/user/uploads/gh-token.txt` · owner=user · mode **600** · 40 bytes · **تنها نسخه**؛ لازم برای push این سری و CI | پس از پایان گیت‌های مالک: حذف/چرخش توصیه می‌شود؛ هرگز در Git/docs جایی نرفته؛ محتوا هرگز نمایش داده نشده |

**حکم امنیت استیج برای تست فروشگاه:** برای **تست با داده و حساب synthetic** مناسب است؛ **برای دادهٔ واقعی هرگز**. پیش‌شرط‌های مالک قبل از دخیل‌کردن کاربر بیرونی: (الف) تصمیم `disable_signup`، (ب) تکلیف `deploy-temp`/`review-photos`، (ج) تصمیم دربارهٔ مسیر OTP تستی، (د) مجوز deploy admin-api + هاست فرانت استیج.

### و-۲) Migration Preflight کامل — فقط تحلیل، بدون اجرا (2026-12-30)

**وضعیت رکوردی این بخش — نه بیشتر و نه کمتر:** هیچ‌یک از migrationهای ۱–۹ روی Staging یا Production اعمال نشده است؛ هیچ‌کدام «PASS منطقی» یا «آمادهٔ Production» تلقی نمی‌شود. فقط فایل‌ها از شاخهٔ فعلی استخراج و اثر/ترتیب/پیش‌شرط بررسی گردید؛ آزمون‌های Embedded-PG محلی روی harnessهای دورریختنی اجرا شد و نتایج آن‌ها صریح «محلی» ثبت می‌شود. این بخش جای مجوز مالک، Backup تازه، `dry-run` بازبینی‌شده، یا postcheck پس از اعمال را نمی‌گیرد.

#### و-۲-الف) شرح فایل‌ها و ترتیب واقعی اجرا
مسیر همه فایل‌های delta: `supabase/migrations/`؛ ترتیب filesystem و تاریخ‌گذاری (idempotent ترتیب اجرای فایل‌ها):

| # | version / filename | sha256 کامل | نوع اثر | اعمال در DB |
|---|---|---|---|---|
| 1 | `20261227081555_place_order_transactional.sql` | `711d7e47dd99c1a51e0ed543bb7333bc8d0332a9d426af49b0f0e3c01e45e0bf` | DDL + جایگزینی تابع + index؛ بدون backfill | اجرا نشده |
| 2 | `20261227091500_cancel_order_transactional.sql` | `b82477bf057bfa4d492a4902607c4ecc23c8bc5b14b6d6881a631c4bff5ac6a6` | ساخت تابع؛ بدون backfill | اجرا نشده |
| 3 | `20261227093000_support_tickets.sql` | `9206566d339a57745b35498c301240c72d37f184224c43c9822b0b92bc95545a` | تثبیت ساختار tickets؛ DROP همه policyها | اجرا نشده |
| 4 | `20261227094500_rls_tightening.sql` | `97de9e81437ccefc075ded89fdbfb8ee7b660e2669f1e428150ea89ab5690368` | ENABLE RLS + DROP policyهای coupons/misc/reviews | اجرا نشده |
| 5 | `20261227120000_coupon_admin_update_transactional.sql` | `d21209c4dd6759ec1a023cbf512de5bf80a198a83c0c2d3b7f4a037cfa894fdf` | ساخت تابع administrative؛ بدون backfill | اجرا نشده |
| 6 | `20261229110400_quote_coupon_phone_audience_fail_closed.sql` | `291278b14f75483f4f4bb06ba4c018003287cd00869c3ef64a938be01825aecd` | CREATE OR REPLACE `yehja_quote_coupon` | اجرا نشده |
| 7 | `20261229210000_coupon_check_rate_limit.sql` | `78439eb62a693a7d17bcda6e6e43c44aad893c13b5278fe054ba5ec6ace99c32` | ساخت table/function جدید | اجرا نشده |
| 8 | `20261229211000_ticket_append_reply.sql` | `bcc0d231b2d509cd940bea27064a0b22d01fd540d107dbea71317d39b2cbc632` | ساخت تابع؛ بدون تغییر table | اجرا نشده |
| 9 | `20261229212000_abandoned_cart_claim.sql` | `1629bc995f6cd149dc2348e2d74f74b5d1344681dd33902603ab7a354f32178a` | دو ستون nullable + index جزئی + تابع | اجرا نشده |

**migration ۱۰** `20261230100000_abandoned_cart_coupon_issue_unique.sql` با sha256 `9678847e6787d65d92b42d39b0c563471c92c2ce517d3d63fd595590ce111e8c` در همین پوشه فیزیکی حاضر است ولی **از این مأموریت کاملاً جدا، مستقل، سخت‌گیر و ممنوع** است. نتیجهٔ هر `db push`ی که هر ده فایل را pending ببیند باید بدون اجرا متوقف شود؛ بازی با نام/timestamp/حذف این فایل از شاخه در این مأموریت ممنوع است. هر تصمیم دربارهٔ ۱۰ نیازمند مأموریت جداگانه و Backup/اثبات اختصاصی است.

#### و-۲-ب) پایهٔ ۱۶ migration ثبت‌شده در Staging و سازگاری
در `supabase_migrations.schema_migrations` (connector، فقط‌خواندنی، 2026-12-30) دقیقاً این ۱۶ مورد، به این ترتیب، ثبت شده‌اند: `20261208220514_init_yehja_store_schema`، `20261208221114_grant_service_role_yehja_tables`، `20261216093845_yehja_rls_public_read_policies`، `20261216093900_yehja_grant_public_read`، `20261216110552_yehja_stock_decrement_trigger`، `20261216114855_yehja_hide_zero_price_products`، `20261217190656_stage_b_profile_fields`، `20261217192120_yehja_users_auth_user_id_uniq`، `20261217195829_create_email_logs_table`، `20261217233730_yehja_secrets_permissions`، `20261218001019_order_integrity_rls_and_rpcs`، `20261218001507_lock_down_public_grants`، `20261218001748_idempotency_index_and_audit_logs`، `20261218061316_abandoned_carts_and_review_photos`، `20261218061322_yehja_abandoned_carts_and_review_bucket`، `20261218083612_yehja_abandoned_cart_cron`.

- فایل‌های پایهٔ این ۱۶ مورد در ریشهٔ شاخه وجود ندارند؛ بررسی این مأموریت فقط با **version و نام ثبت‌شدهٔ DB + ساختار زنده + فایل‌های delta** انجام شد؛ ادعای برابری byte-level پایهٔ ۱۶ در این اجرا دوباره ساخته نشد. اگر مالک به بازاجرای byte-level نیاز دارد، نیازمند دسترسی separate به dump/ref production قدیمی یا خروجی `supabase migration list` از CLI لینک‌شده است.
- `public`: ۱۷ جدول `yehja_*`؛ RLS 17/17؛ policies فعلی دقیقاً: products/categories public read، coupons `is_active=true`، misc برای keys مشخص؛ reviews policy ندارد.
- `yehja_orders` زنده و خالی؛ `id`, `order_number`, `user_id`, `customer_name`, `customer_phone`, `total_amount`, `payment_provider`, `payment_status`, `status`, `data jsonb`, `created_at/updated_at`.
- توابع موجود: همان چهار تابع اپ (`yehja_decrement_stock()` trigger + `yehja_decrement_stock(text,integer)`, `yehja_increment_stock(text,integer)`, `yehja_bump_coupon(text)`).
- `yehja_tickets`: ۰ ردیف؛ `ticket_number` یکتا است؛ `status_check`، indexهای کمکی user/created ندارند؛ RLS فعال و policy ندارد.
- `yehja_coupons`: ستون `is_active` دارد؛ audience فعلی هر دو رکورد `<none>`؛ `usedCount/usageLimit/audience/usedByPhoneCounts` corrupt پیدا نشد؛ `orders=0` بنابراین duplicate `(user_id,data->>'idempotencyKey')` نیز غیرممکن است.
- `yehja_abandoned_carts`: ۰ ردیف؛ `claimed_by/claim_expires_at` غایبند.
- default ACL های زندهٔ Postgres مربوط به `postgres` برای tableهای `public` به `service_role` تمام DML table می‌دهند؛ برای table جدیدِ `yehja_rate_limits`، RLS فقط روی roleهای غیر-BYPASSRLS اثر می‌کند و owner-migration-runner باید پس از اعمال با `has_table_privilege('service_role',...)` راستی‌آزمایی شود. هیچ `ALTER DEFAULT PRIVILEGES` داخل #7 وجود ندارد؛ هر نتیجه‌گیری خلاف این، اشتباه است.
- هیچ تعارض نام/امضا با اشیا جدید دیده نشد: #1 indexهای `yehja_orders_user_idempotency_key`/`yehja_orders_idempotency_key_idx` و توابع place/quote؛ #2 cancel؛ #3 tickets؛ #4 policies؛ #5 admin coupon؛ #6 quote؛ #7 rate_limits؛ #8 ticket_reply؛ #9 abandoned_carts. مواردی که طبیعتاً منتظر action هستند: legacy index برای #1 وجود دارد و موجودیتهای #6/#1 و #8/#3 باید با ترتیب درست اجرا شوند.
- سازگاری با base: #1 با base #11/12/13 و legacy trigger همخوان است؛ #2 با همان مسیر COD همخوان است؛ #3 روی خروجی base `support/tickets` اجرا می‌شود؛ #4 policyهای پایهٔ public-read را کم می‌کند؛ #5/#6 روی قرارداد jsonb couponها؛ #7 مستقل؛ #8 روی `yehja_tickets`؛ #9 با base #14/15 سبدهای رهاشده همخوان است. #16 مربوط به cron است؛ schemas `cron/net` در استیج غایبند و #9 هیچ نیازی به آن‌ها ندارد.

#### و-۲-ج) baseline مشاهده‌شده در Staging (فقط‌خواندنی)
| شیء | مشاهده | کاربرد |
|---|---|---|
| `yehja_orders` | 0 row | dup check و #1 بی‌خطر |
| `yehja_orders_idempotency_key_idx` | 1 (تعریف: unique expression `data->>'idempotencyKey'`, predicate `data ? 'idempotencyKey'`) | #1 باید پس از ساخت/تأیید composite آن را DROP کند |
| `yehja_orders_user_idempotency_key` | غایب | انتظار ساخت توسط #1 |
| `yehja_quote_coupon(text,bigint,text)` | غایب | #1 آن را می‌سازد؛ #6 جایگزین می‌کند |
| `yehja_cancel_order(text)`، `yehja_admin_update_coupon` | غایب | #2/#5 |
| `yehja_tickets.ticket_number` | موجود و unique؛ 0 row | #3 فقط ساختار تکمیلی می‌سازد |
| RLS coupons/misc/reviews | هر سه ON | #4 فقط policies را DROP می‌کند |
| `yehja_rate_limits` | غایب | #7 |
| `yehja_abandoned_carts.claimed_by` / `claim_expires_at` | غایبند | #9 |

#### و-۲-د) پیش‌بررسی مشترک (Precheck — فقط با Backup تازه)
هیچ اجرایی بدون این مراحل آغاز نمی‌شود؛ همه queryها read-only هستند و فقط وضعیت را گزارش می‌کنند:
```text
SELECT count(*) FROM (
  SELECT user_id, data->>'idempotencyKey' AS k
  FROM public.yehja_orders
  WHERE jsonb_typeof(data)='object' AND data ? 'idempotencyKey'
  GROUP BY user_id, k HAVING count(*)>1
) AS d;                                        -- انتظار: ۰ (امروز orders=۰)
SELECT pg_get_indexdef('public.yehja_orders_idempotency_key_idx'::regclass);
SELECT c.relname, c.relrowsecurity
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='public' AND c.relname IN ('yehja_coupons','yehja_misc','yehja_reviews','yehja_tickets','yehja_abandoned_carts');
SELECT policyname, tablename FROM pg_policies WHERE schemaname='public';
SELECT version FROM supabase_migrations.schema_migrations
WHERE version IN ('20261227081555','20261227091500','20261227093000','20261227094500','20261227120000','20261229110400','20261229210000','20261229211000','20261229212000','20261230100000');
-- انتظار: فقط/یا none از deltaها؛ اگر یکی ثبت شده باشد باید بررسی دقیق دلیل شود.
```
Backup تازه اجباری است؛ چون dump محرمانه قدیمی دیگر در sandbox نیست و مستندات فعلی آن را اثبات نمی‌کند. Backup dump باید رمزنگاری‌شده، خارج از repo، و با owner-controlled retention باشد. بعد از Backup، `supabase login`/`link --project-ref` فقط Staging؛ هرگز Production ref. در این شاخه `20261230100000` فیزیکی است؛ هر command بانام `supabase db push` که هر ده فایل را pending نشان دهد باید به‌صورت خودکار متوقف شود. migration ۱۰ نباید select/apply شود.

#### و-۲-هـ) هر migration — اثر، وابستگی، precheck/apply/postcheck/rollback
«Apply command» در همه ردیف‌ها به معنی **artifact رسمی & approved runner** است: `supabase migration up`/CI migration job فقط پس از exclusion قطعی migration ۱۰ و تأیید مالک؛ hand-`psql -f` و `INSERT ... schema_migrations` دستی ممنوع (bookkeeping می‌شکند). هیچکدام را در این مأموریت اجرا نکردیم.

| # | اثر واقعی و اثر روی داده | وابستگی / ترتیب | Precheck اختصاصی | Apply (پس از مجوز) | Postcheck اختصاصی | Rollback / forward-fix |
|---|---|---|---|---|---|---|
| 1 | partial unique index `(user_id,data->>'idempotencyKey')`؛ ساخت `yehja_quote_coupon`؛ ساخت `yehja_place_order_transactional`؛ ایمن‌سازی `yehja_decrement_stock()` (search_path empty, secure defs, REVOKE PUBLIC)؛ REVOKE/GRANT سه تابع legacy؛ اعتبارسنجی ساختاری شدید؛ در صورت موفقیت DROP ایندکس legacy. هیچ row backfill | باید قبل از #6 اجرا شود؛ مستقل از #2/#5 | dup=0؛ legacy index تعریف دقیقاً `... WHERE (data ? 'idempotencyKey')`؛ توابع جدید غایب؛ `yehja_products` موجود | apply artifact #1 بعد از «و-۲-د» | composite index exists/valid/unique/2 cols/predicate برابر؛ legacy index غایب؛ `prosecdef` trigger = true ولی search_path empty؛ place/quote present; EXECUTE: service_role true، anon/authenticated/PUBLIC false | reverse #6→#1 قبل از drop؛ `DROP FUNCTION public.yehja_place_order_transactional(text,text,text,jsonb,text,text,text,text,text); DROP FUNCTION public.yehja_quote_coupon(text,bigint,text); DROP INDEX IF EXISTS public.yehja_orders_user_idempotency_key;` و بازسازی legacy فقط با تعریف ثبت‌شده: `CREATE UNIQUE INDEX yehja_orders_idempotency_key_idx ON public.yehja_orders USING btree (((data ->> 'idempotencyKey'::text))) WHERE (data ? 'idempotencyKey'::text);` پس از پاک‌سازی duplicateهای cross-user؛ restore کامل `yehja_decrement_stock()` فقط از Backup/Git مرجع؛ failure mode قبل از #6 باید نگه داشته شود |
| 2 | ساخت `yehja_cancel_order(text)`؛ restock و وضعیت سفارش اتمیک؛ هیچ داده‌ای تغییر نمی‌کند | بعد از #1 از نظر منطق مصرف، ولی filesystem independent؛ نیاز #1 نیست | `yehja_cancel_order` غایب؛ `yehja_orders` موجود؛ trigger فعلی no-op | apply artifact #2 | function exists؛ `prosecdef`=false؛ search_path empty؛ service_role EXECUTE=true؛ anon false؛ هیچ update زنده رخ نداده | `DROP FUNCTION IF EXISTS public.yehja_cancel_order(text);` بعد از redeploy مسیر لغو قبلی؛ forward-fix ترجیح دارد؛ هیچ دادهٔ برگشت‌خورده‌ای بازساخت نمی‌شود |
| 3 | تثبیت `yehja_tickets`: `CREATE TABLE IF NOT EXISTS`، ADD COLUMN IF NOT EXISTS، CHECK status، unique ticket_number، دو index، ENABLE RLS، DROP همه policies عمومی | قبل از #8 | 0 invalid status در tickets؛ table exists/0 rows؛ تفکیک unique existing از index؛ RLS روی همین جدول ON (هست) | apply artifact #3 | `ticket_number unique`/`status_check`/۲ index موجود؛ RLS=true؛ policy tickets=0؛ 0 row | forward-fix: constraint/index را فقط در backup وجود داشته باشند؛ عمداً DROP نکنید؛ برای rollback code-only دستور `DROP FUNCTION` مربوطه بعداً کافی نیست چون #3 تابع ندارد. اگر حذف لازم است: اول #8 rollback، سپس drop فقط index/CHECK اضافه‌شده توسط این apply (با Backup)؛ هرگز drop table/column |
| 4 | فقط policyهای عمومی coupons/misc/reviews حذف؛ RLS هر سه صراحتاً ON؛ products/categories و داده‌ها دست‌نخورده | همراه/بعد از deploy admin-api با مسیرهای `misc_get`/`reviews_list_public`/`review_submit`؛ قبل از access عمومی امن نیست | RLS هر سه true؛ policies فعلی: coupons_public_read, misc_public_content؛ reviews no policy؛ هیچ dependant قدیمی خارج admin-api وجود نداشته باشد | apply artifact #4 پس از sign-off admin-api | policies coupons/misc/reviews = 0؛ RLS همچنان true؛ products/categories public policies باقی‌مانده؛ catalog read anon هنوز 200/206؛ هیچ داده تغییر نکرده | re-create only owner-approved: `CREATE POLICY coupons_public_read ON public.yehja_coupons FOR SELECT USING (is_active=true);` و `CREATE POLICY yehja_misc_public_content ON public.yehja_misc FOR SELECT USING (key = any(ARRAY['banners','pages','faqs','shippingMethods']));` — recreate ناامن و نیازمند owner؛ reviews policy هرگز توسط این delta حذف نشده است؛ forward-fix preferred |
| 5 | ساخت `yehja_admin_update_coupon(text,integer,jsonb)`؛ whitelist fields؛ شمارنده‌های مصرف فقط از locked row؛ no backfill | مستقل؛ بعد از deploy admin-api | `yehja_coupons` موجود؛ `is_active` موجود؛ corruption scan همه rows را رد کند (امروز 0) | apply artifact #5 | function exists؛ invoker (`prosecdef`=false)؛ search_path empty؛ anon/authenticated false؛ service_role true؛ dataها unchanged | `DROP FUNCTION IF EXISTS public.yehja_admin_update_coupon(text,integer,jsonb);` بعد از redeploy مسیر coupon_toggle/save قبلی؛ هیچ داده‌ای عوض نشده است |
| 6 | جایگزینی `yehja_quote_coupon` با نسخهٔ fail-closed phone audience؛ all/new/no-audience رفتار قبلی | **اجباری پس از #1**؛ معکوس= downgrade امنیتی | coupon audience canon scan = فقط two `<none>`; corrupt counts را رد؛ function from #1 exists | apply artifact #6 بعد از #1 | definition contains canonical membership/ASCII 11/phone audience rules؛ anon EXECUTE=false؛ smoke فقط در local/rehearsal، نه روی Staging بدون مجوز؛ 0 row changed | forward-fix: اصلاح coupon data (phones arrays canonical) و reissue؛ بازگرداندن fail-open فقط با Backup و تصمیم owner؛ `CREATE OR REPLACE` نسخهٔ پیش از #6 از dump مرجع restore شود |
| 7 | ساخت `public.yehja_rate_limits` + RLS + دو RPC؛ no public policy؛ فقط service_role EXECUTE | مستقل | table/functionهای #7 غایبند؛ default public-table ACL service_role DML در scope ستون/ردیف را تأیید کن | apply artifact #7 | table exists؛ RLS=true؛ no policy؛ `has_table_privilege('service_role','public.yehja_rate_limits','SELECT|INSERT|UPDATE|DELETE')` همگی true؛ EXECUTE anon/authenticated=false؛ service_role=true | `DROP FUNCTION public.yehja_rate_outcome(text,boolean,integer,integer);` و `DROP FUNCTION public.yehja_rate_check_and_incr(text,integer,integer);` سپس `DROP TABLE public.yehja_rate_limits;`؛ قبل از rollback، admin-api را هم deploy کنید (fail-closed 503 کنترل‌شدهٔ سرویس‌دهی ولی نه خطای امنیتی) |
| 8 | `yehja_ticket_append_reply(text,text,text,boolean,text)`؛ append اتمیک و idempotent با `clientRef`؛ no table change | **اجباری پس از #3** | tickets structure + admin-api ticket routes؛ هیچ row ticket موجود یا migration 3 pending نباشد | apply artifact #8 بعد از #3 | function exists؛ invoker؛ search_path empty؛ anon/auth false؛ service_role true؛ 0 row changed | `DROP FUNCTION IF EXISTS public.yehja_ticket_append_reply(text,text,text,boolean,text);` بعد از revert admin-api به نسخهٔ قبلی؛ forward-fix ترجیح؛ هیچ backward migration لازم نیست |
| 9 | دو ستون nullable + `yehja_abandoned_carts_claim_idx` + `yehja_claim_abandoned_carts(... )` | مستقل؛ پیش از abandoned-cart worker | table exists؛ 0 active candidate unexpected؛ columns غایب | apply artifact #9 | `claimed_by`, `claim_expires_at` موجود و nullable؛ partial index present where predicate؛ function exists؛ invoker؛ service_role EXECUTE true | `DROP FUNCTION IF EXISTS public.yehja_claim_abandoned_carts(text,integer,integer,text[]); DROP INDEX IF EXISTS public.yehja_abandoned_carts_claim_idx;` ستون‌ها را فقط بعد از تخلیهٔ/ Backup می‌توانند drop شوند؛ prefer keep columns |

**ترتیب apply معتبر:** `#1 → #6`، `#3 → #8`، #2/#4/#5/#7/#9 به ترتیب filesystem. اگر #4 زودتر از readiness admin-api اعمال شود، `misc`/`reviews` برای فرانت‌اند مستقیم ناموجود می‌شوند؛ products/categories مستقیم می‌مانند ولی site content/review UX می‌شکند. #6 پیش از #1 اجرا شود ⇒ overwrite fail-open quote. #8 پیش از #3 اجرا شود ⇒ `public.yehja_tickets%ROWTYPE` ممکن است ساخته شود ولی قرارداد admin-api/status/data/RPC همخوان نیست و migration نباید گزینهٔ جداگانه تلقی شود.

#### و-۲-و) آزمون‌های محلی انجام‌شده (نه postcheck Staging)
- `race_place_order_local.mjs` — **PASS** (scenario ۰ abort on duplicate؛ happy path؛ coupon guards؛ concurrency Admin vs place_order؛ stock not oversold؛ shipping totals؛ rollback).
  این harness fatally هم #1، #5 و #6 را در PG محلی بازی می‌کند.
- `quote_coupon_phone_audience_local.mjs` — **PASS** (audience phone/new/all; corrupt phones; place_order integration).
- `rate_limit_local.mjs` — **PASS** (#7).
- `ticket_append_reply_local.mjs` — **PASS** (#8).
- `abandoned_cart_claim_local.mjs` — **PASS** (#9).
- `abandoned_cart_coupon_unique_local.mjs` — **PASS** (s1–s7؛ این آزمون migration ۱۰ را بررسی می‌کند، نه اینکه آن را مجاز کند؛ ۱۰ همچنان ممنوع).
- `npx tsc --noEmit`، `npm run build`, `test:coupon-audience`, `test:abandoned-coupon-unique` — **PASS**. Deno در sandbox موجود نبود؛ `npm test`/`test:admin-api` در این دستگاه اجرا نشدند، اما CI سابق `f4b39c1` (**PR Verify success**) شامل آن‌ها بود؛ در این مأموریت فقط docs تغییر می‌کند و پس از push CI جدید الزامی است.
- هیچ harness مستقیمی برای `cancel_order_transactional.sql` در branch نیست ⇒ وضعیت #2 صرفاً **review + SQL** است و بدون پس‌بررسی واقعی «PASS» محسوب نمی‌شود. این نکته یک شکاف گزارش واقعی است، نه تست پنهان.


### و-۳) برنامهٔ تست E2E فروشگاه — Synthetic-first، قابل توقف، بدون پیام/سفارش واقعی

**وضعیت امروز:** این مأموریت هیچ تست E2Eای را اجرا نمی‌کند و هیچ Account/سفارش/پیام واقعی نمی‌سازد. این بخش فقط قرارداد تست کامل و gateهای abort است. هر تست باید با `synthetic_run_id`، زمان شروع/پایان، env، commit و cleanup evidence کامل شود. هیچ شماره/ایمیل/آدرس/نام واقعی مجاز نیست؛ placeholderها فقط هنگام اجرا توسط مالک ساخته می‌شوند؛ هرگز در گزارش Commit وارد نمی‌شوند.

#### و-۳-الف) گیت‌های ورود (هر کدام به‌صورت fail-closed)
1. **Backup تازه و رمزنگاری‌شدهٔ Staging** + سند checksum/retention؛ بدون آن حتی test setup شروع نمی‌شود.
2. **حذف خطر اجرای Migration ۱۰:** deployment artifact فقط ۱–۹؛ `db push` وقتی branch شامل `20261230100000` است، بدون exclusion/rework باید متوقف شود.
3. **Migrationهای ۱–۹ روی Staging فقط**، به ترتیب «و-۲»؛ postcheckها PASS؛ اگر یکی fail شد، متوقف؛ هیچ quote test واقعی قبل از #1/#6 اجرا نمی‌شود.
4. **admin-api روی Staging** با Service Role همان Staging فقط؛ بدون prod secret؛ `GET https://<staging>/functions/v1/admin-api?action=health` → `{ok:true, service:'yehja-admin-api'}`؛ V-12 پس از #4 فقط ثبت HTTP می‌شود.
5. **فرانت‌اند جداگانهٔ Staging** با `VITE_SUPABASE_URL` و `VITE_SUPABASE_PUBLISHABLE_KEY` همان Staging؛ هیچ fallback یا CDN prod؛ `site_url`/URI allowlist فعلی (`http://localhost:3000`) با این env mismatch دارد و هر محیط غیرمحلی باید فقط پس از تصمیم مالک باز شود.
6. **Accountهای synthetic مالک‌ساخته:** customer A/B، seller، admin/manager، owner؛ MFA/تأیید و رمزها runtime؛ phones/emails placeholders unallocated؛ هیچکدام به شماره/ایمیل واقعی مالک نیست.
7. **نوار عدم ارسال:** SMS/email/payment gateway production credentials در Staging صفر؛ هر تلاش ارسال واقعی ⇒ STOP و ثبت FAIL؛ هیچ سفارش «واقعی» حتی synthetic به حساب واقعی وصل نمی‌شود.

#### و-۳-ب) نقش‌ها و حق‌های واقعی در کد فعلی
| نقش تست | role DB/Auth | اجازه‌های مورد انتظار | نکته طراحی |
|---|---|---|---|
| مشتری A | `customer` | profile/orders خودش؛ cart/order خودش | بدون دسترسی ticket دیگران، team list یا coupon admin |
| مشتری B | `customer` | مستقل از A | برای IDOR/horizontal privilege escalation |
| فروشنده | `seller` | دسترس محدود فروش/محصول طبق `DEFAULT_PERMS`؛ بدون owner/admin | نگاشت «seller» فقط؛ اگر rol جدا «manager» مورد انتظار است، یا role `admin` استفاده شود یا جداسازی نیاز به تغییر کد دارد |
| مدیر | `admin` | manager-like operations؛ team list؛ coupon/orders/reviews | در این کد role جدا «manager» وجود ندارد؛ مدیر به `admin` نگاشت می‌شود مگر مالک طراحی جدا تأیید کند |
| مالک | `owner` + `OWNER_PHONE` + phone match | همه؛ owner phone mismatch ⇒ fail-closed و security_event | مالک باید synthetic باشد؛ ممنوعیت reuse شماره واقعی؛ login password UI در build فعلی production نیست |

Client-side toggle/hide هرگز مدرکی از authorization نیست؛ همه assertions در سطح admin-api/DB انجام می‌شود.

#### و-۳-ج) fixture و حدود synthetic
- `synthetic_run_id = e2e-YYYYMMDD-<random>` و همه rowها با tag را در notes/meta وارد می‌شوند.
- محصولات تست از کاتالوگ موجود (مثلاً 2 محصول با `stock >= 2`) استفاده می‌شوند؛ اگر قیمت/موجودی خاص لازم است، با مجوز مالک محصول «E2E-SYNTH» ساخته می‌شود.
- آدرس فقط `SYNTHETIC E2E ADDRESS #001`؛ کدپستی تستی واضح؛ نام `SYNTH CUSTOMER A`؛ note `[SYNTHETIC]`.
- coupons تستی: `SYNTH10FIXED`, `SYNTH20PERCENT`, `SYNTHPHONE`, `SYNTHNEW`؛ audience/usageLimit جدا؛ هیچ کد prod کپی نمی‌شود.
- هیچ شماره واقعی مالک/پرسنل/مشتری وارد نمی‌شود؛ هر count غیرمنتظره خارج از synthetic scope ⇒ abort.

#### و-۳-د) ماتریس کامل تست E2E
| ID | سناریو و پیش‌شرط | گام‌ها / داده synthetic | انتظار دقیق | PASS/بلوکر |
|---|---|---|---|---|
| E2E-01 | کاتالوگ anon — env/frontend و #4 انجام | مرورگر ناشناس وارد `/shop`، filter/search desktop+mobile | products rendered؛ categories؛ فقط visible rows؛ هیچ row private؛ image از bucket private via signed path/Admin-safe | PASS: ≥1 product و 13 category visible؛ errors surface=none؛ BLOCK، چنانچه bundled fallback بدون اتصال فعال شود ( console/network must point to staging ) |
| E2E-02 | ثبت‌نام موبایلی + phone verification — gate ۳/۶ | شماره placeholder A؛ `signInWithOtp(... shouldCreateUser:true)`؛ OTP code از مسیر approved test-only (نه SMS واقعی)؛ verify؛ ساخت profile/yehja row | انتظار: user با phone_confirm=true فقط از admin API یا auth test-hook approved؛ سپس verify؛ 401/403 قبل confirm و 200 بعد confirm؛ `sms_logs` ساخته می‌شود فقط اگر provider test host واقعی نبود ⇒ هیچ پیام واقعی | **BLOCKED امروز:** `external_phone_enabled=false`، همه Twilio credentials null، SMS test OTP unset، و frontend production فقط OTP می‌پذیرد. بدون مجوز/تغییر owner، این تست نباید «پاس» اعلام شود. گزینهٔ مجاز: مالک `sms_test_otp` موقت با whitelist و سپس restore/حذف؛ یا ساخت user از admin API با `phone_confirm=true` و گزارش صریح «OTP اجرا نشد» |
| E2E-03 | ورود با شمارهٔ موبایل + رمز — test password | مالک pass موقتی برای synthetic user می‌سازد | این repository در build production مسیر password sign-in را نمایش نمی‌دهد؛ `login()` فقط localStorage mock و در DEV است؛ `supabase.auth.signInWithPassword` مستقیم در UI استفاده نمی‌شود | **BLOCKED / MISMATCH**؛ بدون تغییر محصول/UI یا سناریوی Auth REST می‌ماند. اگر API direct test می‌شود، نتیجه فقط Auth contract را می‌سنجد، نه «login phone+password در فروشگاه»؛ owner تصمیم محصول جدا می‌گیرد |
| E2E-04 | ورود OTP valid/invalid (gate ۳) | invalid token؛ rate/attempt (#7 active)؛ valid verify | invalid: پیام عمومی و no session؛ success: session access/refresh در storage؛ token type `sms` | بدون SMS واقعی ممنوع؛ با test-hook approved: 200؛ بدون آن STOP |
| E2E-05 | Logout & session expiry | login A؛ logout؛ restore؛ refresh token reuse stale؛ صبر به jwt_exp=3600 (یا کوتاه‌سازی موقت فقط با مجوز) | logout: `signOut` ثم 401/no private data؛ expired/reuse: refresh endpoint fail closed؛ UI به `/login`؛ localStorage yehja-otp-session clear | PASS: هیچ private request با token کهنه 200 نمی‌شود؛ no token در docs/log |
| E2E-06 | پروفایل خواندن/ویرایش (gate admin-api) | GET `profile_get`؛ PATCH `profile_update` first/last/province/city/address/email/postal | ردیف خودِ auth user تغییر می‌کند؛ B نمی‌تواند A بخواند/بنویسد؛ validation postal 10 digits/email؛ audit row با actor | PASS فقط payload server-side؛ stale optimistic local UI ممنوع؛ A/B cross-access=FAIL |
| E2E-07 | نمایش products/categories/images | catalog RLS؛ product detail؛ stock display؛ zero-price hidden؛ image path | 200 catalog؛ only active/visible؛ 0 private columns leaked؛ images served | PASS: status 200؛ counts برابر DB |
| E2E-08 | سبد و محاسبه — client و server | افزودن 2 محصول؛ تغییر qty؛ coupon fixed/percent/new/phone؛ remove | subtotal=DB item prices، discount≤subtotal، shipping از settings، total exact؛ reload cart — persistence فقط local non-sensitive | PASS: server RPC response equals UI; client cannot lower price |
| E2E-09 | ثبت سفارش COD — اجباری پس از #1 | انتخاب آدرس synthetic؛ `shippingMethodId`; place order؛ مشاهده clear order | `paymentProvider='cod'`, `payment_status='pending'`؛ ردیف `yehja_orders`; use phone synthetic; stock--; PSP gateway NOT called; no email/SMS | PASS فقط پس از migration #1/#2؛ اگر function missing → FAIL not workaround |
| E2E-10 | idempotency / retry & offline ambiguity | همان `idempotencyKey` با same payload؛ دوباره؛ سپس same key different qty | deduplicated=true همان order؛ no double stock/coupon; mismatch→409 `IDEMPOTENCY_KEY_PAYLOAD_MISMATCH`; ambiguous UI preserves key | PASS: exactly one order; stock delta once; retries safe |
| E2E-11 | order status & cancellation | A sees own recent orders؛ B not；customer repeat cancel؛ admin set shipped؛ repeat | my_orders فقط user_id session؛ cancel→`cancelled` و stock restock; shipped→P0007; paid→P0009؛ status timeline UI; no real order | PASS: idempotency cancellation؛ notification states |
| E2E-12 | order/history authorization | A/B interchange ids؛ direct REST anon/auth؛ admin lists | customer sees own only؛ seller/admin per permission؛ no orders/secrets for anon؛ 401/403 consistent | Any cross-tenant leak=P0 |
| E2E-13 | customer/seller/admin/owner matrix | هر 5 role لاگین؛ #12 team/order/coupon/reviews operations | owner phone mismatch denied; owner can settings/team; admin حسب perms; seller product/orders scoped; customer blocked | امروز owner/staff synthetic absent → precondition؛ no manager role |
| E2E-14 | admin/manager role and permissions | `team_list`, `update_order`, `coupon_toggle`, `reviews_list`; disabled permission | matrix permission→true/false؛ audit row مرجع actor | PASS: server responses، not hidden buttons؛ no privilege leak |
| E2E-15 | خطاهای کاربر و UI notifications | invalid phone/postal/email/coupon; out of stock; network disconnect؛ server 4xx/5xx | role=alert/status; Persian text; no stack trace; ambiguous orders keep idem key | PASS: no crash, no sensitive value; messages actionable |
| E2E-16 | شکست تمام مراحل و rollback | network drop before/after response; double click; back/forward | refresh page؛ order state from server source; local stale pending only | PASS: no fabricated success |
| E2E-17 | cleanup/verification synthetic | script owner-approved lists by run_id؛ no broad delete | synthetic users/rows enumeration + anonymization/delete approved result؛ catalog/ref unchanged | PASS: 0 unexpected orphan؛ no real deletion؛ repeat audit |
| E2E-18 | V-12 پس از #4 | real HTTP با anon key; catalog 200/206 and private coupons/misc/reviews 0 rows 200/401 as decided؛ no keys logged | فقط بعد از #4؛ ثبت نتیجه بدون leak | PASS/blocked جدا؛ قبل از #4 فقط BLOCKED |
| E2E-19 | outbound kill-switch proof | tentative abandoned_cart/remind/email_order with test config | صفر sent SMS/email/payment callbacks; all attempts fail-closed/logged | Any real outbound=P0 immediately |

#### و-۳-هـ) پانچ و معیارهای پایان
- P0 (real message, cross-tenant leak, duplicate/cumulative order, stock drift, production write, lost coupon) = abort و revert؛ بدون استثنا ادامه نمی‌شود.
- P1 (UI misleading but persisted correct) = fixed before demo؛ P2 = documented.
- Atomic handoff: migration set sequential, no step skipped; HTTP and DB postchecks recorded in this or successor docs.
- نتیجه لازم: `GO` فقط وقتی gates 1–7 و E2E-01..19 همه greenند. امروز همه non-green؛ بنابراین «**آمادهٔ E2E**» ادعا نمی‌شود.
- اگر E2E انجام شد، گزارش باید شامل command/environment/commit/run_id and counts؛ هیچ key/phone/email/password.

#### و-۳-و) محدودیت‌های صادقانهٔ build فعلی که تست را تغییر می‌دهند
- build تولیدی روی روتین Login فقط OTP phone را نمایش می‌دهد؛ phone+password و email+password در UI وجود ندارند.
- profile/address/cart در localStorage mirror شده‌اند و خودشان منبع server نیستند؛ `order` و `reviews` و `coupon_check` از admin-api می‌آیند؛ E2E باید UI state از localStorage را از DB truth جدا نگه دارد.
- path production shipping likely expects admin-deploy; بدون آن `health`, place_order, reviews, tickets، cart/profile all fail; fallback to bundled catalog is allowed visually but must not mask backend failure.
- `VITE_OWNER_PHONE` فقط نمایش shortcut است؛ server-side owner check بر پایه `OWNER_PHONE` secret/env Edge Function و phone match است؛ client value مدرکی نیست.


### و-۴) Git/گزارش
فقط این مستند و هیچ فایل دیگر به commit اضافه نمی‌شود. Untrackedهای عظیم archive/phase/test-dist بخشی از مالکیت این مأموریت نیستند و عمداً حذف/استیج/پاک نمی‌شوند. اصلاح فعلی `docs/STAGING_PROJECT_READINESS.md` شامل هر دو Part ۲ و Part ۳ است؛ هیچ migration/deploy/تغییر تنظیم یا production اجرا نشد. پیش از push، diff و secret scan بررسی می‌شود؛ تست‌ها (typecheck/build/local embedded-PG و CI پیشین) ثبت می‌شوند؛ branch فقط FF push می‌شود؛ main دست نمی‌خورد.

**پاسخ به معیارهای پایان مأموریت:**
۱. **امنیت Staging برای تست فروشگاه:** فقط برای **synthetic و داخلی** مناسب است؛ Production/real data هرگز. Staging عمومی است، signup policy تغییر نکرده، هیچ اپلیکیشن عمومی به آن وصل نیست، Edge Functions صفر است و ارسال واقعی پیام امکان‌پذیر نیست؛ اما برای کاربری بیرونی و حتی تست کامل موبایل، تصمیمات مالک و deploy ایزوله لازم است.
۲. **تنظیمات نیازمند تصمیم مالک:** A) `disable_signup=true` یا یک مدل بسیار محدود test-only؛ B) تکلیف storage: `yehja-deploy-temp` (~32MB ناشناخته)، `review-photos` public=true، ۵۹ تصویر private؛ C) `site_url`/URI allowlist برای محیط غیرمحلی (فعلی `http://localhost:3000`)؛ D) مسیر OTP تستی یا ساخت Account تاییدشده با admin API (بدون ارسال واقعی)؛ E) optional CAPTCHA/key rotation در مأموریت جدا؛ F) Backup تازه. هیچ‌یک در این مأموریت تغییر نکرده‌اند.
۳. **پیش‌نیازهای migrationهای ۱–۹:** Backup تازه؛ artifact تأییدشده فقط ۱–۹ (حذف/جداسازی قطعی `20261230100000`؛ امروز dry-run ممکن است ۱۰ را هم نشان دهد)؛ dependency #1→#6 و #3→#8؛ readiness admin-api پیش از #4؛ migration runner با bookkeeping، نه psql hand-run؛ postcheck اختصاصی؛ migration ۱۰ هرگز. `#2` نیاز به آزمون لغو در مأموریت اجرا دارد چون harness اختصاصی در branch نیست.
۴. **آیا اجرای مرحله‌ای migration را می‌توان آغاز کرد؟** **خیر.** فنی از نظر اسکن live-green است، اما مجوز مالک نیست، Backup fresh اثبات نشده است، و commandهای CLI در این branch به دلیل وجود migration ۱۰ نمی‌توانند blind اجرا شوند. هیچ migration اجرا نشده؛ پس از مجوز و exclusion، ابتدا `#1→#6` و `#3→#8` باید با postcheck انجام شود. Migration ۱۰ ممنوع و مستقل می‌ماند.
۵. **بلوکرهای E2E فعلی:** Backup؛ migrationهای ۱–۹؛ artifact-exclusion migration ۱۰؛ owner decisions؛ admin-api deploy؛ frontend staging جدا و env درست؛ ساخت synthetic roles/accounts؛ تصمیم phone-auth/password mismatch؛ #4 + V-12؛ هیچ SMS/email/payment واقعی اختیاری لازم نیست (باید صفر بماند). یعنی امروز **هیچ تست E2E کامل اجرا/پاس نمی‌شود** و فقط طرح کامل و آماده است.

**وضعیت کنترل کیفیت این docs:** `npx tsc --noEmit`، `npm run build` و آزمون‌های Embedded-PG محلی مورد اشاره در و-۲-و اجرا شد؛ Deno در sandbox موجود نبود؛ commit قبلی `f4b39c1` روی PR Verify موفق بود. پس از push این commit، اجباراً PR Verify باید سبز شود؛ وگرنه نتیجهٔ این commit فقط در pending/failed اعلام می‌شود، نه موفقیت.
