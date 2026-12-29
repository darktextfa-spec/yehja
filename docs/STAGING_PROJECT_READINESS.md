# YEHJA — آماده‌سازی پروژهٔ Staging و تعیین هویت (STAGING_PROJECT_READINESS)

> نوع سند: راستی‌آزمایی **فقط‌خواندنی + مستند**؛ هیچ SQL، Migration، Deploy، تغییر پیکربندی یا تماسی با داده‌های هیچ پروژه‌ای انجام نشده است.
> تاریخ راستی‌آزمایی اولیه: 2026-12-29 · **به‌روزرسانی «تأیید فعال‌سازی»: 2026-12-29 (همان تاریخ، پس از فعال‌سازی توسط مالک)**.
> Refهای پروژه‌ها فقط **ماسک‌شده** نوشته می‌شوند: Production `mxok…cxt` · Staging `cmxl…sib`. هیچ secret/کلید/پسورد/توکن در این سند نیست.
> مرتبط: `docs/STAGING_RESTORE_RUNBOOK.md` · `docs/SUPABASE_DEPLOY_RUNBOOK.md` · `docs/LAUNCH_CLOSURE_PLAN.md` · `docs/ENVIRONMENT.md` · `G2_G3_STAGING_READINESS_AUDIT.md` (تاریخچهٔ قبلی)

---

## ۰Bis) تأیید فعال‌سازی Staging — راستی‌آزمایی دوم (2026-12-29)

پس از فعال‌سازی توسط مالک، با همان ابزارهای فقط‌خواندنی دوباره راستی‌آزمایی شد (صفر SQL، صفر تغییر):

| مورد | شواهد (ابزار) | نتیجه |
|---|---|---|
| وضعیت پروژه | `get_project` | **ACTIVE_HEALTHY** · eu-west-1 · PG 17.12.0.009 · created 2026-12-16 |
| سلامت سرویس‌ها | `get_project_health` (auth, db, db_postgres_user, pooler, realtime, rest, storage, pg_bouncer) | **همگی ACTIVE_HEALTHY/healthy** · rest: `db_schema=public,graphql_public` · auth: GoTrue v2.201.0 |
| تاریخچهٔ migration | `list_migrations` | **در دسترس و خواندنی** — دقیقاً **۲ migration** (هر دو 2026-12-16، روز ساخت پروژه): `20261216143141 create_catalog_import_tables` و `20261216143157 copy_catalog_from_source` |
| Edge Functions | `list_edge_functions` | **صفر تابع** (بدون تغییر) |
| Secrets | `list_secrets` (فقط نام‌ها) | **۷ Secret از نوع `SUPABASE_*` پیش‌فرض** (SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY / SUPABASE_PUBLISHABLE_KEYS / SUPABASE_SECRET_KEYS / SUPABASE_DB_URL / SUPABASE_JWKS) — مقدارها updated_at=`2026-12-29T20:45Z` (تنظیم توسط مالک هنگام/بعد از فعال‌سازی). **هیچ secret برنامه‌ای** (OWNER_PHONE / KAVENEGAR_* / RESEND_* / ABANDONED_CART_CRON_SECRET / SEND_SMS_HOOK_SECRET) وجود ندارد. شناسه‌های این Secretها با شناسه‌های ثبت‌شدهٔ Production متفاوت‌اند ⇒ هیچ نشانه‌ای از کپی‌شدن secretهای پروداکشن نیست |
| API Keys | `list_api_keys` | کلیدهای پیش‌فرض `default` (publishable + secret) از 2026-12-16 + **کلیدهای legacy `anon` و `service_role`** اکنون قابل مشاهده‌اند؛ هیچ کلید نام‌دار سفارشی نیست |
| Auth config | `get_auth_config` | بدون تغییر نسبت به قبل: `site_url=http://localhost:3000` · allow-list خالی · فقط email فعال · phone غیرفعال · بدون SMS hook · `mailer_autoconfirm=false` · HIBP off · `password_min_length=6` · refresh-token rotation on |
| Production (فقط metadata) | `get_project_health` + `list_migrations` + `list_edge_functions` | دست‌نخورده قابل مشاهده: همهٔ سرویس‌ها healthy؛ همان ۱۶ migration (`…20261218083612` آخرین)؛ همان `admin-api` **v28** و `send-sms-hook` **v16**؛ `site_url=https://yehja.ir` بدون تغییر |

**کشف مهم (ثبت شد، تغییر نکرد):** Staging **خالی نیست و clone کامل Production هم نیست**. شامل جداول «catalog import» از روز ساخت (2026-12-16) است — یعنی احتمالاً زیرمجموعهٔ کاتالوگ پروداکشن هنگام ساخت کپی شده است. محتوای واقعی آن جدول‌ها در این مأموریت **قابل راستی‌آزمایی نیست** (SQL ممنوع بود). این موضوع برای rehearsal مهم است: (الف) هیچ پروداکشن-دیتا واقعی سفارش/کاربر در اینجا دیده نشده؛ (ب) «restore برای parity کامل با prod» همچنان لازم است؛ (ج) جداول import موجود نباید حذف/پاک شوند و باید در V-checkها حساب شوند.

**حکم این بخش:** دروازهٔ S-01 بسته شد. اتصال DB از منظر مدیریت پروژه در دسترس است؛ اما **هیچ SQL/Migration/Restoreای اجرا نشده و نباید بدون مجوز اجرایی مالک اجرا شود.**

---

## ۱) تعیین هویت Staging — تأییدشده با metadata فقط‌خواندنی

روش: `list_projects` + `get_project` (هر دو فقط خواندن metadata؛ صفر SQL). Ref کامل پروژه‌ها در ریپو‌های دیگر افشاشده است و راز محسوب نمی‌شود، ولی این سند به روال ریپو ماسک می‌کند.

| نقش | نام | Ref (ماسک) | Region | وضعیت | PG | created_at |
|---|---|---|---|---|---|---|
| **Production** | yehja Project | `mxok…cxt` | us-east-2 | **ACTIVE_HEALTHY** | 17.12.0.002 (GA) | 2026-12-08 |
| **Staging (رسمی — با دستور مالک)** | Yehja-new | `cmxl…sib` | eu-west-1 | **ACTIVE_HEALTHY** (فعال‌شده توسط مالک 2026-12-29) | 17.12.0.009 (GA) | 2026-12-16 |

- هر دو پروژه در **یک Organization** (`moaqtyfyifeqiiprijff`) و یک مالک واحد قرار دارند: عضویت با نقش **Owner** و **`mfa_enabled: false`** (تأیید با `list_organization_members`، فقط خواندن).
- Refها متمایزند؛ هیچ ابهام شناسایی‌ای وجود ندارد. هویت Production مطابق site زندهٔ `yehja.ir` در `HANDOVER.md` و `deploy/nginx.conf` است.

**حکم هویت:** هویت Staging = پروژهٔ دوم (`cmxl…sib`) — تعیین‌شده با دستور مالک و تأییدشده با metadata. **وضعیت امروز: ACTIVE_HEALTHY.**

---

## ۲) موجودی زیرساخت Staging (پس از فعال‌سازی)

### ۲.۱) آنچه با metadata فقط‌خواندنی راستی‌آزمایی شد

| بخش | نتیجه (شواهد ابزار) |
|---|---|
| وضعیت/Region/PG | ACTIVE_HEALTHY · eu-west-1 · PG 17.12.0.009 — §۰Bis |
| سرویس‌ها | auth · db · db_postgres_user · pooler · realtime · rest · storage · pg_bouncer — همگی healthy |
| تاریخچهٔ migration | ۲ migration: `create_catalog_import_tables 20261216143141` · `copy_catalog_from_source 20261216143157` — **نه** migrationهای پایهٔ prod (16 مورد) و **نه** ده migration ریپو |
| Edge Functions | **صفر تابع** |
| Secrets | فقط ۷ `SUPABASE_*` پیش‌فرض (مالک، 2026-12-29T20:45Z)؛ **صفر secret برنامه‌ای**؛ شناسه‌ها با prod متفاوت |
| API Keys | پیش‌فرض `default` (publishable+secret) + legacy `anon`/`service_role`؛ بدون کلید سفارشی |
| Auth config | `site_url=localhost:3000` · allow-list خالی · email فقط · phone غیرفعال · SMS hook غیرفعال · `password_min_length=6` · HIBP off · `mailer_autoconfirm=false` · rotation on · smtp/sms خالی |
| MFA | در سطح Organization: **Owner فاقد MFA** (همان org هر دو پروژه) |

### ۲.۲) آنچه همچنان راستی‌آزمایی‌نشده (خارج از اختیار این مأموریت)

- محتوا/ساختار جداول catalog-import و تعداد ردیف‌ها؛ وجود یا نبود جداول `yehja_*` prod-baseline؛ RLS/policies/grants؛ extensions؛ cron؛ storage؛ realtime data؛ Data API exposure
- `issuedCartId`؛ تکراری‌های `(user_id, idempotencyKey)`؛ census کوپن phone-audience؛ دامنهٔ `ticket.status`
- هرگونه ادعای «RLS سالم/ناسالم» روی هیچ‌کدام از دو پروژه — **هرگز بدون اجرای کنترل‌شده اثبات نمی‌شود و در اینجا ادعا نمی‌شود.**

> این موارد فقط پس از rehearsal با SQLهای فقط‌خواندنی (با مجوز مالک) یا پس از restore قابل راستی‌آزمایی‌اند.

### ۲.۳) مقایسهٔ Production (فقط metadata/تاریخچه — صفر تماس با داده)

- وضعیت: ACTIVE_HEALTHY (us-east-2)؛ سرویس‌ها همگی healthy (auth GoTrue v2.201.0، db، pooler، realtime، rest `public,graphql_public`، storage) — **بدون تغییر نسبت به راستی‌آزمایی اولیه؛ هیچ تغییری مشاهده نشد.**
- Edge Functions: `admin-api` **v28** (ACTIVE، verify_jwt=false) · `send-sms-hook` **v16** (ACTIVE، KaveNegar) — **بدون تغییر.**
- Auth: `site_url=https://yehja.ir` · redirect `https://yehja.ir/**,https://www.yehja.ir/**,http://localhost:5173/**` · email + phone فعال · hook SMS فعال.
- تاریخچهٔ migration (`list_migrations`، 16 مورد، بدون تغییر): `init_yehja_store_schema 20261208220514` · `grant_service_role_yehja_tables …221114` · `rls_public_read_policies …16093845` · `grant_public_read …16093900` · `stock_decrement_trigger …16110552` · `hide_zero_price_products …16114855` · `stage_b_profile_fields …17190656` · `users_auth_user_id_uniq …17192120` · `create_email_logs_table …17195829` · `secrets_permissions …17233730` · `order_integrity_rls_and_rpcs …18001019` · `lock_down_public_grants …18001507` · `idempotency_index_and_audit_logs …18001748` · `abandoned_carts_and_review_photos …18061316` · `abandoned_carts_and_review_bucket …18061322` · `abandoned_cart_cron …18083612`.
- **Production هیچ‌یک از ۱۰ migration ریپو را ندارد** (آخرین prod = 2026-12-18؛ اولین repo = 2026-12-27).
- Secretهای Production: 14 مورد (گروه‌ها: `SUPABASE_*`، `OWNER_PHONE`، `KAVENEGAR_*`، `SEND_SMS_HOOK_SECRET`، `RESEND_*`، `ABANDONED_CART_CRON_SECRET`) — **مقدارها در این سند نمی‌آیند؛ مهم: هیچ‌کدام در Staging وجود ندارد.**

---

## ۳) ماتریس سازگاری Migration (repo در برابر تاریخچه‌ها)

افسانه: ✔ موجود · ✖ غایب · **REPO** = `supabase/migrations/` · **PROD** = تاریخچهٔ live Production · **STG** = تاریخچهٔ Staging (پس از فعال‌سازی، خواندنی است)

| # | فایل (version) | REPO | PROD | STG | وضعیت سازگاری | اقدام بعدی (مالک) |
|---|---|---|---|---|---|---|
| 1 | `20261227081555_place_order_transactional.sql` | ✔ | ✖ | ✖ | وابسته به **پایهٔ schema خارج از ریپو** ⇒ روی پروژهٔ خالی/catalog-import apply نمی‌شود | فقط پس از restore پایهٔ prod روی استیج؛ سپس به‌ترتیب (Runbook §۴/§۶) |
| 2 | `20261227091500_cancel_order_transactional.sql` | ✔ | ✖ | ✖ | جفت با #1 | همان |
| 3 | `20261227093000_support_tickets.sql` | ✔ | ✖ | ✖ | مستقل ولی بعد از #1-2 | همان |
| 4 | `20261227094500_rls_tightening.sql` | ✔ | ✖ | ✖ | RLS پس از اعمال به V-check نیاز دارد | همان + تأیید RLS |
| 5 | `20261227120000_coupon_admin_update_transactional.sql` | ✔ | ✖ | ✖ | بعد از #1 | همان |
| 6 | `20261229110400_quote_coupon_phone_audience_fail_closed.sql` | ✔ | ✖ | ✖ | پیش‌شرط فقط‌خواندنی: census کوپن phone-audience | precheck §۶ Runbook سپس apply |
| 7 | `20261229210000_coupon_check_rate_limit.sql` | ✔ | ✖ | ✖ | بعد از #6 | همان |
| 8 | `20261229211000_ticket_append_reply.sql` | ✔ | ✖ | ✖ | بعد از #3 | همان |
| 9 | `20261229212000_abandoned_cart_claim.sql` | ✔ | ✖ | ✖ | بعد از #1-5 | همان |
| 10 | `20261230100000_abandoned_cart_coupon_issue_unique.sql` | ✔ | ✖ | ✖ | **گیت سخت‌گیر: فقط پس از اثبات issuedCartId=0 روی Staging و Production** | همچنان **ممنوع** |
| — | 16 migration پایهٔ دسامبر (schema بیرون از repo) | ✖ | ✔ (16) | ✖ | **provenance gap ریپو** — پایهٔ schema در git نیست؛ دلیل الزام restore-first | بازیابی از backup prod طبق STAGING_RESTORE_RUNBOOK؛ نه `db push` روی پروژهٔ فعلی |
| — | 2 migration catalog-import (روز ساخت استیج) | ✖ | ✖ | ✔ (2) | فقط در استیج؛ ربطی به پایهٔ prod ندارند | قبل از restore: فهرست/طراحی بررسی شود (SQL فقط‌خواندنی با مجوز)؛ حذف/تغییر ممنوع |

**نتیجهٔ ماتریس (بدون تغییر در اصل):** صفر migration ریپو روی هیچ مقصد واقعی apply نشده. توالی مجاز = **۱ تا ۹، به‌ترتیب فایل، روی استیجِ restore‌شده**؛ migration ۱۰ تا اثبات `issuedCartId=0` **ممنوع**. `db push` مستقیم روی استیجِ فعلی **شکست می‌خورد** (پایه نیست). هیچ migration repair/history-edit انجام نمی‌شود.

---

## ۴) جداسازی محیط‌ها (Environment Isolation) — وضعیت واقعی

| بُعد | وضعیت | شواهد/نیاز |
|---|---|---|
| پروژهٔ مجزا | ✔ Staging ref ≠ Production ref (متمایز، eu-west-1/us-east-2) | بالا |
| متغیرهای Frontend | ⚠ جداسازی انجام نشده — هنوز هیچ build استیج ساخته نشده | `.env.example` + `docs/ENVIRONMENT.md`: `VITE_SUPABASE_URL` + `VITE_SUPABASE_PUBLISHABLE_KEY` همان محیط؛ fail-fast بدون fallback (`src/lib/envCore.ts` + gate `scripts/check-public-env.mjs`). برای استیج: مقادیر ref استیج + publishable همان استیج |
| Service-role در bundle | ✔ طراحی/تست‌شده: validator کلیدهای `sb_secret_*`/JWT با `role=service_role` را fail-fast رد می‌کند؛ CI سبز | `src/lib/envCore.ts`، `npm run build` |
| nginx CSP | ❌ **`deploy/nginx.conf` ref پروداکشن را در `connect-src` هاردکد کرده** (`mxok…cxt` + wss) | برای استیج یک nginx/CSP جدا با ref استیج لازم است — تغییر نکرد |
| Edge Functions استیج | ✖ صفر تابع — `admin-api` و `send-sms-hook` استیج وجود ندارد | پس از restore/rehearsal و با تأیید مالک: deploy نسخهٔ repo؛ `send-sms-hook` فقط سندباکس/test |
| Secrets استیج | ✔ هیچ secret پروداکشن/برنامه‌ای کپی نشده | فقط ۷ `SUPABASE_*` پیش‌فرض (تنظیم مالک هنگام فعال‌سازی)؛ لازم است (نام‌ها، نه مقدارها): `OWNER_PHONE` تست · `ABANDONED_CART_CRON_SECRET` جدید · SMS/ایمیل فقط sandbox (`KAVENEGAR_*` تست یا hook غیرفعال + `sms_test_otp`) · `RESEND_*` تست یا غیرفعال |
| Auth/Callback | ✔ استیج امروز `site_url=localhost:3000`، بدون هیچ callback پروداکشن | قبل از smoke: `site_url`/redirect = دامنهٔ استیج |
| اتصالات DB مشترک | ✔ هیچ اتصال مشترکی وجود ندارد | پس از restore: اتصال‌ها فقط از secretهای خود استیج |
| Organization مشترک | ⚠ **ریسک باقی‌مانده:** هر دو پروژه در یک org با یک Owner بدون MFA | تصمیم L-17 همچنان باز |
| دادهٔ کاتالوگ | ⚠ استیج احتمالاً زیرمجموعهٔ کاتالوگ prod از روز ساخت را دارد («copy_catalog_from_source») | نه دلیل اتصال به prod است و نه تأییدکنندهٔ parity؛ محتوا فقط با SQL فقط‌خواندنی (با مجوز) قابل شمارش است |

**قاعده (بدون تغییر):** هرگز هیچ secret پروداکشن در استیج کپی نشود؛ هر secret استیج باید مجزا/جدید باشد. اگر مقداری کم است، فقط **نام متغیر** ثبت می‌شود؛ مقدار هرگز درخواست/چاپ نمی‌شود.

---

## ۵) آمادگی Backup / Restore — وضعیت پس از فعال‌سازی (هیچ restore اجرا نشد)

- Runbook موجود: `docs/STAGING_RESTORE_RUNBOOK.md` (v2) — مسیر A→D + معیارهای V-1..V-13 + ACL gate (§۳-۴/V-13: `has_table_privilege` مستقل + صفر ردیف PUBLIC grant) + scratch کاملاً ایزوله (`--network none`، `/restore:ro`، `docker exec`) + رمزگذاری GPG و verify-then-shred + `--legacy-net` ممنوع.
- **وضعیت فنی امروز:** Staging مقصدِ restore **در دسترس و سالم است** (ACTIVE_HEALTHY؛ DB/pooler/rest/storage/auth/pg_bouncer)؛ تاریخچهٔ migration آن **خواندنی است** (۲ مورد). Backup پروداکشن **اجرا نشده**؛ restore به هیچ مقصد **انجام نشده**؛ هیچ ادعای موفقیت backup/restore وجود ندارد و نباید داشته باشد.
- **امکان‌سنجی:** ابزارهای مالک (Docker، `pg_dump/pg_restore` سازگار PG17، GPG، دیسک رمزشده) باید راستی‌آزمایی شود؛ این مأموریت اجرا/نصب نکرد.
- **جدید پس از فعال‌سازی:** جداول catalog-import موجود در استیج باید پیش از restore در نظر گرفته شوند (نوع/مالکیت/وابستگی — با SQL فقط‌خواندنی و مجوز مالک؛ یا حداقل در برنامهٔ V-checks وارد شوند). restore روی استیج **جایگزینی داده نیست**؛ Runbook به‌صراحت مسیر extensions→public(DDL+data)→auth-data-only→ACL را OWNER-GATED می‌داند.
- **checklist پیش‌نیازهای دقیق مالک (بدون اجرا):**
  1. تأیید مکتوب ref مقصد (`cmxl…sib`) و پنجرهٔ off-peak برای dump **فقط‌خواندنی** از prod؛
  2. ابزارها: Docker + PG17 client tools + GPG + دیسک رمزشده؛
  3. تصمیم دربارهٔ جداول catalog-import استیج (نگه‌داری/مستندسازی؛ نه حذف)؛
  4. اجرای scratch و ساخت «بستهٔ استیج» طبق Runbook؛ verify-then-shred + SHA256؛
  5. ساخت extensions app در استیج؛ restore public/auth-data؛ ACL check؛
  6. V-1..V-13 سبز؛ **سپس** migrations ۱–۹ به‌ترتیب؛ **سپس** smoke؛ **سپس** و فقط اگر `issuedCartId=0`: migration ۱۰.

---

## ۶) ایمنی و امنیت — یافته‌ها

**یافته‌های مثبت (تأییدشده):**
- صفر secret برنامه‌ای/پروداکشن در استیج؛ صفر Edge Function؛ صفر callback پروداکشن؛ `site_url=localhost:3000`.
- ۷ `SUPABASE_*` پیش‌فرض استیج شناسه‌های متفاوت از prod دارند (نشانهٔ کلیدهای خودِ استیج، نه کپی prod) — و هیچ‌کدام در bundle/git نیستند (env fail-fast + validator).
- Frontend: هیچ `service_role`/`sb_secret_` در سورس/bundle؛ `.env.example` placeholder؛ gitignore پوشش می‌دهد.
- Production بدون هیچ تغییر قابل مشاهده (health، 16 migration، admin-api v28، send-sms-hook v16، site_url).

**یافته‌های منفی/ریسک‌ها:**
- RLS/grants/Functions استیج — **همچنان نامعلوم** (SQL اجرا نشد؛ ادعایی نمی‌شود).
- مالک org **بدون MFA** — هر دو پروژه با یک حساب.
- `password_hibp_enabled=false` و `password_min_length=6` در استیج (توصیهٔ سخت‌گیرتر با تصمیم مالک؛ تغییر auth خارج از این مأموریت).
- `deploy/nginx.conf` ref پروداکشن را هاردکد کرده — برای استیج استفاده نشود.
- Auth استیج بدون SMTP/SMS — smoke باید با sandbox/test-OTP انجام شود (با تصمیم مالک؛ تغییر auth ممنوع بدون مالک).
- کلیدهای legacy `anon`/`service_role` استیج وجود دارند — مدیریت/چرخش آن‌ها تصمیم مالک است (این مأموریت هیچ کلیدی نساخت/تغییر نداد).
- Production health: realtime بدون db_connected — خارج از دامنه؛ ثبت شد.

**آنچه نباید ادعا شود:** RLS فعال/سیاست‌ها روی هیچ جدولی اثبات نشده؛ نه روی prod و نه روی staging. هر ادعای «RLS سالم» در این مرحله دروغ است.

---

## ۷) برنامهٔ آماده‌سازی استیج (finite plan — هیچ‌کدام در این مأموریت اجرا نشدند)

۰. **هویت و فعال‌سازی (مالک):** ✅ انجام شد (2026-12-29) — ref `cmxl…sib` = Staging رسمی؛ Production دست‌نخورده تأیید شد.
۱. **جداسازی env (مالک/این ریپو):** دامنهٔ استیج (مثلاً `staging.yehja.ir`) + هاست استیج؛ `VITE_SUPABASE_URL/PUBLISHABLE_KEY` استیج؛ nginx/CSP جدا؛ `OWNER_PHONE` تست.
۲. **پیکربندی استیج (مالک):** `site_url` و redirect استیج؛ سخت‌گیرترکردن password/HIBP (توصیه)؛ SMTP sandbox یا Resend تست؛ SMS فقط test-OTP یا hook غیرفعال؛ `ABANDONED_CART_CRON_SECRET` جدید؛ `OWNER_PHONE` تست؛ Secretهای مجزا با CLI (نه در git).
۳. **Backup از prod (مالک، off-peak):** dump طبق Runbook §۱؛ GPG؛ verify؛ shred؛ SHA256 ثبت.
۴. **Scratch + pack (مالک):** docker `--network none`؛ restore آزمایشی؛ V-1..V-13؛ بستهٔ استیج.
۵. **Restore روی استیج (مالک):** extensions app → public (DDL+data) → auth **فقط data** → ACL audit → side-effect neutralization (fail-closed) → V-1..V-13 → migration-history reconcile (فقط با تأیید).
۶. **Migrations (مالک):** **۱ تا ۹** به‌ترتیب؛ `issuedCartId` **شمارش**؛ migration **۱۰ ممنوع** تا `issuedCartId=0` روی استیج و prod اثبات شود.
۷. **Edge Functions (مالک):** deploy `admin-api` از repo (بالاتر از v28)؛ `verify_jwt=false` طبق طراحی؛ `send-sms-hook` فقط sandbox/test؛ cron abandoned-cart با secret استیج.
۸. **Frontend (مالک):** build با env استیج (`npm run build` + gate)؛ bundle-scan (صفر literal ref، صفر `sb_secret_`)؛ nginx استیج.
۹. **Smoke (مالک):** Auth (email + phone test-OTP) · browsing (hide_zero_price) · cart · COD checkout · ثبت تراکنشی سفارش · coupon validation (fail-closed) · ticket reply (RPC append) · abandoned-cart dry · admin-api (coupon_check 429/503، cancel order) · ۷‌روز watch `security_events`.
۱۰. **G2/G3 closure:** ثبت شواهد؛ بدون evidence ⇒ G2/G3 همچنان BLOCKED.

**هیچ گامی جز «تأیید فعال‌سازی (۰)» اجرا نشده؛ rehearsal بدون مجوز اجرایی مالک اجرا نمی‌شود.**

---

## ۸) موانع و اقدام اصلاحی

| # | مانع | نوع | اقدام اصلاحی مالک |
|---|---|---|---|
| S-01 | Staging INACTIVE/DB دسترس‌ناپذیر | ~~BLOCKER~~ **بسته شد (2026-12-29): ACTIVE_HEALTHY؛ health همه سرویس‌ها سبز؛ history خواندنی** | — |
| S-02 | Backup/restore هرگز اجرا/اثبات نشده | **BLOCKER** | اجرای کامل Runbook A→D؛ نیاز به مجوز اجرایی و ابزارهای مالک |
| S-03 | پایهٔ schema در repo نیست (16 migration دسامبر غایب) | ریسک ساختاری | restore-first اجباری؛ `db push` روی استیج فعلی ممنوع |
| S-04 | Migration 10 gated (`issuedCartId=0` اثبات‌نشده) | **BLOCKER (hard gate)** | precheck شمارش روی استیج و prod؛ هر دو باید 0 شوند و مستند شوند |
| S-05 | Owner org فاقد MFA | ریسک امنیتی | فعال‌سازی MFA (L-17) |
| S-06 | دامنه/هاست/CSP استیج موجود نیست | نیاز آماده‌سازی | دامنهٔ استیج + nginx مجزا |
| S-07 | Secretهای برنامه‌ای استیج ست نشده‌اند | نیاز آماده‌سازی | Secretهای جداگانه (نام‌ها در §۴)؛ فقط با CLI؛ هرگز در git |
| S-08 | Provenance: prod migrations در git نیستند | ریسک مستندسازی | تصمیم مالک دربارهٔ export baseline به repo (مستند؛ خارج از این مأموریت) |
| S-09 | Auth استیج بدون SMTP/SMS واقعی | نیاز آماده‌سازی | sandbox/test-OTP یا SMTP تست |
| S-11 | **جدید:** جداول catalog-import در استیج (2 migration روز ساخت) | ریسک/احتیاط | پیش از restore با SQL فقط‌خواندنی (با مجوز) بررسی و در V-checks حساب شوند؛ حذف ممنوع |
| S-10 | PR #3 unmerged | وابستگی | ترتیب ادغام L-15 همچنان باز |

---

## ۹) مرز «واقعیت» — verified facts vs assumptions

**✅ راستی‌آزمایی‌شده (metadata فقط‌خواندنی، این مأموریت، 2026-12-29 — دور دوم پس از فعال‌سازی):**
- Refها، region، status، PG version هر دو پروژه؛ تمایز قطعی؛ org مشترک؛ Owner بدون MFA.
- Staging: **ACTIVE_HEALTHY**؛ health همهٔ ۸ سرویس سبز؛ `list_migrations` خواندنی: ۲ migration catalog-import (16291413141/…157)؛ صفر Edge Function؛ ۷ `SUPABASE_*` (تنظیم مالک، شناسه‌های متفاوت از prod)؛ کلیدهای default + legacy anon/service_role؛ Auth ایمیل‌فقط با localhost:3000.
- Production: health سبز؛ همان 16 migration؛ admin-api v28 + send-sms-hook v16؛ site_url=yehja.ir؛ **بدون هیچ تغییر قابل مشاهده.**
- Repo: 10 migration؛ هیچ‌یک در prod/استیج نیست؛ پایهٔ prod در repo نیست؛ nginx ref پروداکشن هاردکد؛ CI سبز روی `9acb89d`.

**⚠️ فرضیات/نامعلوم (هیچ‌کدام ادعا نشده‌اند):**
- ساختار/محتوای جداول catalog-import؛ RLS/grants/extensions/cron/storage استیج؛ تعداد ردیف‌ها — **نامعلوم** (SQL اجرا نشد).
- سازگاری dump prod با PG استیج و نتیجهٔ واقعی restore — اثبات‌نشده.
- `issuedCartId` و تکراری‌های idempotency — اثبات‌نشده.
- اینکه جداول catalog-import شامل دادهٔ حساس prod هستند یا نه — نامعلوم.

**حکم امنیت:** هیچ secret افشا نشد؛ هیچ تغییری اعمال نشد؛ هیچ SQL اجرا نشد (نه روی prod نه روی staging)؛ هیچ migration apply نشد؛ هیچ deploy نشد؛ هیچ merge‌ای انجام نشد؛ `main` دست‌نخورده (`3bd97e17395e06d895510473529a39b747294364`).

---

## ۱۰) حکم نهایی پس از تأیید فعال‌سازی

## **CONDITIONALLY READY — FOR BACKUP/RESTORE REHEARSAL (آماده برای بازبینی/اجرای rehearsal با مجوز مالک)**

**آماده است به شرط:**
1. تجهیزات مالک راستی‌آزمایی شود (Docker + PG17 + GPG + دیسک رمزشده) و dump **فقط‌خواندنی** از prod در پنجرهٔ off-peak **با مجوز اجرایی صریح مالک** انجام شود؛
2. جداول catalog-import استیج پیش از restore دیده و در برنامهٔ V-checks وارد شوند (SQL فقط‌خواندنی با مجوز)؛
3. restore فقط روی استیج؛ هیچ عملیاتی روی prod؛ dump هرگز روی دیسک plaintext رها نشود (verify-then-shred)؛
4. پس از V-1..V-13: migrations **۱ تا ۹**؛ migration ۱۰ همچنان ممنوع تا `issuedCartId=0` مستند شود؛
5. این حکم **آمادهٔ rehearsal است، نه Production-ready** — smoke/deploy/G2-G3 closure همچنان بعد از rehearsal و فقط با شواهد.

**انجام‌نشده و ادعانشده:** backup، scratch restore، staging restore، هر migration، هر deploy، G2/G3 closure — **صفر مورد انجام شد.**
