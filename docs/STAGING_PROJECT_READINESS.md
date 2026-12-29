# YEHJA — آماده‌سازی پروژهٔ Staging و تعیین هویت (STAGING_PROJECT_READINESS)

> نوع سند: آماده‌سازی و راستی‌آزمایی **فقط‌خواندنی + مستند**؛ هیچ Migration، Deploy، تغییر پیکربندی، یا تماسی با Production انجام نشده است.
> تاریخ راستی‌آزمایی (metadata فقط‌خواندنی): 2026-12-29 (Asia/Tehran، همان روز تقویمی UTC).
> Refهای پروژه‌ها فقط **ماسک‌شده** نوشته می‌شوند: Production `mxok…cxt` · Staging `cmxl…sib`. هیچ secret/کلید/پسورد/توکن در این سند نیست.
> وضعیت کار: این مأموریت هیچ تغییری در هیچ پروژه‌ای اعمال نکرد؛ پروژهٔ Staging فعال‌سازی/restore/`db push` **نشده** و نباید بدون مالک شود.
> مرتبط: `docs/STAGING_RESTORE_RUNBOOK.md` · `docs/SUPABASE_DEPLOY_RUNBOOK.md` · `docs/LAUNCH_CLOSURE_PLAN.md` · `docs/ENVIRONMENT.md` · `G2_G3_STAGING_READINESS_AUDIT.md` (تاریخچهٔ قبلی)

---

## ۱) تعیین هویت Staging — تأییدشده با metadata فقط‌خواندنی

روش: `list_projects` + `get_project` (هر دو فقط خواندن metadata؛ صفر SQL). Ref کامل پروژه‌ها در ریپو‌های دیگر افشاشده است و راز محسوب نمی‌شود، ولی این سند به روال ریپو ماسک می‌کند.

| نقش | نام | Ref (ماسک) | Region | وضعیت | PG | created_at |
|---|---|---|---|---|---|---|
| **Production** | yehja Project | `mxok…cxt` | us-east-2 | **ACTIVE_HEALTHY** | 17.12.0.002 (GA) | 2026-12-08 |
| **Staging (رسمی — با دستور مالک در این مأموریت)** | Yehja-new | `cmxl…sib` | eu-west-1 | **INACTIVE — بدون هیچ سرویس فعال** | 17.12.0.009 (GA) | 2026-12-16 |

- هر دو پروژه در **یک Organization** (`moaqtyfyifeqiiprijff`) و یک مالک واحد قرار دارند: عضویت با نقش **Owner** و **`mfa_enabled: false`** (تأیید با `list_organization_members`، فقط خواندن).
- Refها متمایزند؛ هیچ ابهام شناسایی‌ای وجود ندارد. هویت Production مطابق site زندهٔ `yehja.ir` در `HANDOVER.md` و `deploy/nginx.conf` است.
- **نکتهٔ بحرانی:** پروژهٔ Staging امروز **INACTIVE** است — `get_project_health` پاسخ داد «No active services for this project» و `list_migrations` با «Connection terminated due to connection timeout» شکست خورد. **Database Staging از طریق کانکتور دسترس‌پذیر نیست.** بنابراین هیچ موجودی DB (schema/RLS/داده/تاریخچه) قابل راستی‌آزمایی نیست تا مالک آن را فعال کند. فعال‌سازی پروژه خارج از اختیار این مأموریت و نیازمند تصمیم/هزینهٔ مالک است.

**حکم هویت:** هویت Staging = پروژهٔ دوم (`cmxl…sib`) — تعیین‌شده با دستور مالک و تأییدشده با metadata. **قابلیت استفادهٔ امروز: ندارد (INACTIVE).**

---

## ۲) موجودی زیرساخت Staging (همۀ آنچه راستی‌آزمایی شد — و آنچه ممکن نشد)

### ۲.۱) آنچه با metadata فقط‌خواندنی ممکن شد

| بخش | نتیجه (شواهد ابزار) |
|---|---|
| وضعیت/Region/PG | INACTIVE · eu-west-1 · PG 17.12.0.009 — بالا |
| Edge Functions | `list_edge_functions` ⇒ **صفر تابع** |
| Secrets | `list_secrets` ⇒ **صفر Secret** (هیچ secret پروداکشن در استیج کپی نشده — تأیید مثبت) |
| API Keys | فقط جفت پیش‌فرض `default` (publishable + secret، نوع `sb_publishable_…` / `sb_secret_…`، prefix فقط)؛ هیچ کلید نام‌دار سفارشی نیست |
| Auth config | `get_auth_config` ⇒ `site_url=http://localhost:3000` · `uri_allow_list` خالی · `external_email_enabled=true` · `external_phone_enabled=false` · هیچ hook اس‌ام‌اس فعالی نیست · `password_min_length=6` · `password_hibp_enabled=false` · `mailer_autoconfirm=false` · `security_refresh_token_rotation_enabled=true` · قالب‌ها/Rate-limit پیش‌فرض Supabase |
| MFA | در سطح Organization: **Owner فاقد MFA** (همان org هر دو پروژه) |

### ۲.۲) آنچه ممکن نشد (Database INACTIVE) — صفر مورد راستی‌آزمایی شد

- Schemas/tables موجود، تعداد ردیف‌ها، داده‌های orders/users/coupons/tickets
- تاریخچهٔ migration اعمال‌شدهٔ Staging (`list_migrations` ⇒ timeout)
- RLS/policies/grants جدول‌های `yehja_*`؛ توابع/triggers/indexها
- `issuedCartId`؛ تکراری‌های `(user_id, idempotencyKey)`؛ census کوپن phone-audience؛ دامنهٔ `ticket.status`
- Storage buckets/policies · Cron jobs · Realtime · Data API exposure · extensions

> هیچ‌کدام از این موارد «صفر» یا «سالم» گزارش نمی‌شوند؛ **نامعلوم (unverifiable)**اند و فقط پس از فعال‌سازی پروژه توسط مالک قابل راستی‌آزمایی‌اند.

### ۲.۳) مقایسهٔ Production (فقط metadata/تاریخچه — صفر تماس با داده)

- وضعیت: ACTIVE_HEALTHY (us-east-2). سرویس‌ها: auth (GoTrue v2.201.0)، db، pooler، realtime، rest (`db_schema=public,graphql_public`)، storage — همگی سالم (`get_project_health`).
- Edge Functions: `admin-api` **v28** (ACTIVE، verify_jwt=false، entrypoint مسیر `supabase/functions/admin-api/index.ts`) · `send-sms-hook` **v16** (ACTIVE، KaveNegar).
- Auth: `site_url=https://yehja.ir` · redirect `https://yehja.ir/**,https://www.yehja.ir/**,http://localhost:5173/**` · email + phone فعال · hook ارسال SMS فعال (به `send-sms-hook` همین پروژه).
- تاریخچهٔ migration اعمال‌شدهٔ Production (`list_migrations`، 16 مورد، همگی **پیش از** اولین migration ریپو): `init_yehja_store_schema 20261208220514` · `grant_service_role_yehja_tables …221114` · `rls_public_read_policies …16093845` · `grant_public_read …16093900` · `stock_decrement_trigger …16110552` · `hide_zero_price_products …16114855` · `stage_b_profile_fields …17190656` · `users_auth_user_id_uniq …17192120` · `create_email_logs_table …17195829` · `secrets_permissions …17233730` · `order_integrity_rls_and_rpcs …18001019` · `lock_down_public_grants …18001507` · `idempotency_index_and_audit_logs …18001748` · `abandoned_carts_and_review_photos …18061316` · `abandoned_carts_and_review_bucket …18061322` · `abandoned_cart_cron …18083612`.
- **Production هیچ‌یک از ۱۰ migration ریپو را ندارد** (آخرین prod = 2026-12-18؛ اولین repo = 2026-12-27) — همان چیزی است که Runbook/LAUNCH_CLOSURE_PLAN فرض می‌کنند («delltas اجرا نشده‌اند»).
- Secretهای Production: 14 مورد (نام‌های گروه: `SUPABASE_*` پیش‌فرض، `OWNER_PHONE`، `KAVENEGAR_API_KEY`، `KAVENEGAR_TEMPLATE`، `SEND_SMS_HOOK_SECRET`، `RESEND_API_KEY`، `RESEND_FROM`، `ABANDONED_CART_CRON_SECRET`) — **مقدارها در این سند نمی‌آیند و نباید بیایند**؛ مهم: **صفر مورد از اینها در Staging وجود ندارد.**

---

## ۳) ماتریس سازگاری Migration (repo در برابر تاریخچه‌ها)

افسانه: ✔ موجود · ✖ غایب · ؟ نامعلوم (DB استیج غیرفعال) · **REPO** = `supabase/migrations/` · **PROD** = تاریخچهٔ live Production · **STG** = تاریخچهٔ Staging

| # | فایل (version) | REPO | PROD | STG | وضعیت سازگاری | اقدام بعدی (مالک) |
|---|---|---|---|---|---|---|
| 1 | `20261227081555_place_order_transactional.sql` | ✔ | ✖ | ؟ | وابسته به **پایهٔ schema خارج از ریپو** (۱۶ migration دسامبر در repo نیستند) ⇒ روی پروژهٔ خالی apply نمی‌شود | فقط پس از restore پایهٔ prod روی استیج؛ سپس به‌ترتیب (Runbook §۴/§۶) |
| 2 | `20261227091500_cancel_order_transactional.sql` | ✔ | ✖ | ؟ | جفت با #1 | همان |
| 3 | `20261227093000_support_tickets.sql` | ✔ | ✖ | ؟ | مستقل ولی بعد از #1-2 | همان |
| 4 | `20261227094500_rls_tightening.sql` | ✔ | ✖ | ؟ | RLS پس از اعمال به V-check نیاز دارد | همان + تأیید RLS |
| 5 | `20261227120000_coupon_admin_update_transactional.sql` | ✔ | ✖ | ؟ | بعد از #1 | همان |
| 6 | `20261229110400_quote_coupon_phone_audience_fail_closed.sql` | ✔ | ✖ | ؟ | پیش‌شرط فقط‌خواندنی: census کوپن phone-audience | precheck §۶ Runbook سپس apply |
| 7 | `20261229210000_coupon_check_rate_limit.sql` | ✔ | ✖ | ؟ | بعد از #6 | همان |
| 8 | `20261229211000_ticket_append_reply.sql` | ✔ | ✖ | ؟ | بعد از #3 | همان |
| 9 | `20261229212000_abandoned_cart_claim.sql` | ✔ | ✖ | ؟ | بعد از #1-5 | همان |
| 10 | `20261230100000_abandoned_cart_coupon_issue_unique.sql` | ✔ | ✖ | ؟ | **گیت سخت‌گیر: فقط پس از اثبات issuedCartId=0 روی Staging و Production** | در این مأموریت/فعلاً **ممنوع** |
| — | 16 migration پایهٔ دسامبر (schema بیرون از repo) | ✖ | ✔ (16) | ؟ | **provenance gap ریپو** — پایهٔ schema در git نیست؛ دلیل الزام restore-first | بازیابی از backup prod طبق STAGING_RESTORE_RUNBOOK؛ هرگز `db push` روی پروژهٔ خالی |

**نتیجهٔ ماتریس:** صفر migration روی هیچ مقصد واقعی apply نشده. توالی مجاز = **۱ تا ۹، به‌ترتیب فایل، روی استیجِ restore‌شده**؛ migration ۱۰ تا اثبات `issuedCartId=0` (استیج و prod) **حذف/مسدود** است. `db push` مستقیم روی پروژهٔ خالی **قطعاً شکست می‌خورد** (پایه نیست). هیچ migration repair/history-edit انجام نمی‌شود.

---

## ۴) جداسازی محیط‌ها (Environment Isolation) — وضعیت واقعی

| بُعد | وضعیت | شواهد/نیاز |
|---|---|---|
| پروژهٔ مجزا | ✔ Staging ref ≠ Production ref (متمایز، هر دو us-…/eu-…) | بالا |
| متغیرهای Frontend | ⚠ جداسازی انجام نشده — هنوز هیچ build استیج ساخته نشده | `.env.example` + `docs/ENVIRONMENT.md` قرارداد را دارند: `VITE_SUPABASE_URL` + `VITE_SUPABASE_PUBLISHABLE_KEY` همان محیط، fail-fast بدون fallback (`src/lib/envCore.ts`، gate `scripts/check-public-env.mjs`). برای استیج: مقادیر ref استیج + publishable همان استیج |
| Service-role در bundle | ✔ طراحی شده و تست‌شده: validator کلیدهای `sb_secret_*`/JWT با `role=service_role` را fail-fast رد می‌کند؛ CI build روی f5662fd سبز است | `src/lib/envCore.ts`، `npm run build` |
| nginx CSP | ❌ **`deploy/nginx.conf` ref پروداکشن را در `connect-src` هاردکد کرده** (`mxok…cxt` + wss) | برای استیج یک nginx/CSP جدا با ref استیج لازم است — این مأموریت nginx را تغییر نمی‌دهد |
| Edge Functions استیج | ✖ صفر تابع — `admin-api` و `send-sms-hook` استیج وجود ندارد | پس از فعال‌سازی: deploy نسخهٔ repo (admin-api ≥ v29-equivalent) فقط با تأیید مالک؛ `send-sms-hook` فقط با **سندباکس/شمارهٔ تست**، هرگز با KaveNegar production |
| Secrets استیج | ✔ صفر secret — هیچ secret پروداکشن کپی نشده | `list_secrets` ⇒ خالی. لازم است (نام‌ها، نه مقدارها): `SUPABASE_URL`، `SUPABASE_ANON_KEY`، `SUPABASE_SERVICE_ROLE_KEY` (تولیدِ خودِ استیج)، `OWNER_PHONE` (شمارهٔ تست)، `ABANDONED_CART_CRON_SECRET` (جدید و مجزا)، و برای SMS/ایمیل فقط **sandbox** (`KAVENEGAR_*` تست یا `hook_send_sms` غیرفعال + `sms_test_otp`)، `RESEND_*` تست یا غیرفعال |
| Auth/Callback | ✔ استیج امروز `site_url=localhost:3000`، بدون هیچ callback پروداکشن | قبل از smoke: `site_url`/redirect استیج = دامنهٔ استیج (مثلاً `https://staging.yehja.ir/**`) — نیاز به دامنه/میزبان استیج دارد |
| اتصالات DB مشترک | ✔ هیچ اتصال مشترکی وجود ندارد (استیج خالی/غیرفعال) | پس از restore: اتصال‌ها فقط از secretهای خود استیج |
| Organization مشترک | ⚠ **ریسک باقی‌مانده:** هر دو پروژه در یک org با یک Owner بدون MFA | ایزولاسیون فقط در سطح پروژه است؛ تصمیم L-17 (MFA + سرنوشت `cmxl…sib`) همچنان باز |

**قاعده:** هرگز هیچ secret پروداکشن در استیج کپی نشود؛ هر secret استیج باید مجزا/جدید باشد. اگر مقداری کم است، فقط **نام متغیر** در اینجا ثبت می‌شود؛ مقدار هرگز درخواست/چاپ نمی‌شود.

---

## ۵) آمادگی Backup / Restore — فقط آماده‌سازی (هیچ restore اجرا نشد)

- Runbook موجود: `docs/STAGING_RESTORE_RUNBOOK.md` (v2) — مسیر A→D + معیارهای V-1..V-13 + ACL gate (§۳-۴/V-13: `has_table_privilege` مستقل + صفر ردیف PUBLIC grant) + scratch کاملاً ایزوله (`--network none`، `/restore:ro`، `docker exec`) + رمزگذاری GPG و verify-then-shred + `--legacy-net` ممنوع.
- **وضعیت فنی امروز:** Backup پروداکشن **اجرا نشده**؛ restore به هیچ مقصد **انجام نشده**؛ هیچ ادعای موفقیت backup/restore وجود ندارد و نباید داشته باشد.
- **امکان‌سنجی:** ابزارهای لازم (Docker، `pg_dump/pg_restore` سازگار PG17، GPG) باید روی میز مالک وجود داشته باشد — این مأموریت آن‌ها را اجرا/نصب نکرد؛ Runbook §۱-۱ نسخهٔ دقیق ابزار را اجباری می‌داند.
- **بازیابی روی استیج:** پروژهٔ `cmxl…sib` INACTIVE است ⇒ تا فعال‌سازی مالک، حتی مقصد هم آمادهٔ restore نیست؛ و طبق Runbook، extensions اول (§۳-۱)، سپس public (§۳-۲)، سپس auth-data فقط (§۳-۳) و ACL audit (§۳-۴) — همه OWNER-GATED.
- **ACL/ایزولاسیون:** پس از فعال‌سازی، ACL قابل راستی‌آزمایی است؛ امروز نامعلوم.
- **checklist پیش‌نیازهای دقیق مالک (بدون اجرا):**
  1. فعال‌سازی Staging (هزینه/سهمیهٔ plan) و تأیید مکتوب ref مقصد؛
  2. دسترسی read-only به Production فقط برای dump (off-peak؛ با `--no-owner --no-privileges` و الگوی Runbook)؛
  3. دیسک رمزشدهٔ کافی + GPG + Docker + ابزار PG17؛
  4. اجرای scratch و ساخت «بستهٔ استیج» طبق Runbook؛
  5. verify-then-shred فایل plaintext؛ ثبت SHA256؛
  6. ساخت extensions app در استیج؛ restore public/auth-data؛ ACL check؛
  7. V-1..V-13 سبز؛ **سپس** migrations ۱–۹ به‌ترتیب؛ **سپس** smoke؛ **سپس** و மட்டும் اگر `issuedCartId=0`: migration ۱۰.

---

## ۶) ایمنی و امنیت — یافته‌ها

**یافته‌های مثبت (تأییدشده):**
- صفر secret پروداکشن در استیج؛ صفر Edge Function استیج؛ صفر callback پروداکشن در auth استیج.
- Frontend: هیچ `service_role`/`sb_secret_` در سورس/bundle الگو نیست (validator + CI)؛ `.env.example` فقط placeholder است؛ `.gitignore` شامل `.env.local`/`.env.*.local`/`.env.production`.
- Production: hook SMS فعال ولی فقط داخل خود Production (هیچ وابستگی استیج ندارد)؛ prod secret values افشا نشدند.

**یافته‌های منفی/ریسک‌ها:**
- Staging **INACTIVE** ⇒ هیچ تضمین امنیتی runtime قابل راستی‌آزمایی نیست (RLS/grants/Functions همگی نامعلوم).
- مالک org **بدون MFA** — هر دو پروژه با یک حساب؛ نقض حساب = از دست رفتن هر دو محیط.
- `password_hibp_enabled=false` و `password_min_length=6` در استیج (و همین‌گونه در prod) — برای استیج حداقل توصیهٔ سخت‌گیرتر است (تصمیم مالک؛ تغییر auth در این مأموریت **ممنوع** است).
- `deploy/nginx.conf` ref پروداکشن را هاردکد کرده — یک build استیج پشت همان nginx، CSP را به پروداکشن وصل می‌کند ⇒ **نباید برای استیج استفاده شود** (سند این مأموریت nginx را عوض نمی‌کند).
- Auth استیج `email_enabled=true` با `mailer_autoconfirm=false` — خوب است؛ ولی بدون SMTP تنظیم‌شده (استیج smtp_* خالی است) ایمیل‌های تأیید واقعاً ارسال نمی‌شوند ⇒ smoke باید با flow ایمیل/OTP-تست یا autoconfirm **فقط با تصمیم مالک** انجام شود (تغییر تنظیمات auth ممنوع بدون مالک).
- Production health: storage/realtime سالم ولی realtime بدون db_connected — خارج از دامنهٔ این مأموریت؛ فقط ثبت شد.

**آنچه نباید ادعا شود:** RLS فعال/سیاست‌ها روی هیچ جدولی اثبات نشده؛ نه روی prod (ممنوعیت مأموریت) و نه روی staging (دسترس‌ناپذیر). هر ادعای «RLS سالم» در این مرحله دروغ است.

---

## ۷) برنامهٔ آماده‌سازی استیج (finite plan — هیچ‌کدام در این مأموریت اجرا نشدند)

۰. **هویت و فعال‌سازی (مالک):** فعال‌سازی `cmxl…sib`؛ تأیید مکتوب: ref ماسک `cmxl…sib` = Staging رسمی؛ Production دست‌نخورده.
۱. **جداسازی env (مالک/این ریپو):** دامنهٔ استیج (مثلاً `staging.yehja.ir`) + هاست استیج؛ `VITE_SUPABASE_URL/PUBLISHABLE_KEY` استیج؛ nginx/CSP جدا؛ بدون هیچ secret پروداکشن؛ `OWNER_PHONE` تست.
۲. **پیکربندی استیج (مالک):** `site_url` و redirect استیج؛ `password_min_length≥10`+HIBP (توصیه)؛ SMTP sandbox یا Resend تست؛ SMS فقط test-OTP یا hook غیرفعال؛ `ABANDONED_CART_CRON_SECRET` جدید؛ `OWNER_PHONE` تست؛ Secretها یک‌به‌یک با `supabase secrets set` (نه در git).
۳. **Backup از prod (مالک، off-peak):** dump طبق Runbook §۱؛ GPG؛ verify؛ shred؛ SHA256 ثبت.
۴. **Scratch + pack (مالک):** docker `--network none`؛ restore آزمایشی؛ V-1..V-13؛ بستهٔ استیج.
۵. **Restore روی استیج (مالک):** extensions app → public (DDL+data) → auth **فقط data** → ACL audit → side-effect neutralization (fail-closed) → V-1..V-13 → migration-history reconcile (فقط با تأیید).
۶. **Migrations (مالک):** ۱۰ فایل به‌ترتیب **۱ تا ۹**؛ `issuedCartId` **شمارش** (فقط خواندن)؛ migration **۱۰ ممنوع** تا `issuedCartId=0` روی استیج **و** prod اثبات شود.
۷. **Edge Functions (مالک):** deploy `admin-api` از repo (نسخهٔ بالاتر از v28)؛ `verify_jwt=false` طبق طراحی؛ `send-sms-hook` فقط sandbox/test؛ cron abandoned-cart با secret استیج.
۸. **Frontend (مالک):** build با env استیج (`npm run build` + gate)؛ bundle-scan (صفر literal ref، صفر `sb_secret_`)؛ nginx استیج.
۹. **Smoke (مالک):** Auth (email + phone test-OTP) · browsing محصولات (شامل hide_zero_price) · cart · COD checkout end-to-end · ثبت تراکنشی سفارش (idempotency) · coupon validation (fail-closed phone-audience) · ticket reply (RPC append) · abandoned-cart run (dry) · admin-api operations (coupon_check 429/503، cancel order) · ۷‌روز watch `security_events`.
۱۰. **G2/G3 closure:** ثبت شواهد در `G2_G3_STAGING_READINESS_AUDIT.md` یا سند successor؛ بدون evidence ⇒ G2/G3 همچنان BLOCKED.

**هیچ گامی بدون «مالک» اجرا نمی‌شود؛ این مأموریت صفر گام را اجرا نکرد.**

---

## ۸) موانع و اقدام اصلاحی

| # | مانع | نوع | اقدام اصلاحی مالک |
|---|---|---|---|
| S-01 | Staging INACTIVE؛ DB دسترس‌ناپذیر | **BLOCKER** | فعال‌سازی پروژهٔ `cmxl…sib` (هزینه/سهمیه) — سپس راستی‌آزمایی دوبارهٔ این سند (list_migrations، health) |
| S-02 | Backup/restore هرگز اجرا/اثبات نشده | **BLOCKER** | اجرای کامل Runbook A→D (بالا)؛ بدون آن migration روی استیج بی‌پشتوانه است |
| S-03 | پایهٔ schema در repo نیست (16 migration دسامبر غایب) | ریسک ساختاری | restore-first اجباری است؛ `db push` روی پروژهٔ خالی ممنوع |
| S-04 | Migration 10 gated (`issuedCartId=0` اثبات‌نشده) | **BLOCKER (hard gate)** | precheck شمارش `issuedCartId` روی استیج و prod؛ هر دو باید 0 باشند و مستند شوند |
| S-05 | Owner org فاقد MFA | ریسک امنیتی | فعال‌سازی MFA (L-17)؛ هر دو محیط در یک org هستند |
| S-06 | دامنه/هاست/CSP استیج موجود نیست | نیاز آماده‌سازی | دامنهٔ استیج + nginx مجزا؛ تغییر CSP برای استیج |
| S-07 | Secretهای استیج ست نشده‌اند | نیاز آماده‌سازی | ست کردن Secretهای جداگانه (نام‌ها در §۴) با CLI؛ هرگز در git |
| S-08 | Provenance: prod migrations در git نیستند | ریسک مستندسازی | مالک باید تصمیم بگیرد آیا baseline را export به repo کند (مستند؛ خارج از این مأموریت) |
| S-09 | Auth استیج بدون SMTP/SMS واقعی | نیاز آماده‌سازی | sandbox/test-OTP یا SMTP تست؛ ارسال واقعی SMS/ایمیل تستی در این مرحله ممنوع |
| S-10 | PR #3 unmerged — کد migrationها وارد main نشده | وابستگی | ترتیب ادغام L-15 (#3 سپس #2 با rebase) همچنان باز است |

---

## ۹) مرز «واقعیت» — verified facts vs assumptions

**✅ راستی‌آزمایی‌شده (metadata فقط‌خواندنی، این مأموریت، 2026-12-29):**
- Refها، region، status، PG version هر دو پروژه؛ تمایز قطعی؛ org مشترک؛ Owner بدون MFA.
- Staging: INACTIVE ⇒ health "No active services"؛ migrations list = timeout (دوباره تلاش نشد).
- Staging: صفر Edge Function؛ صفر Secret؛ کلیدهای فقط default؛ Auth پیش‌فرض ایمیل‌فقط با localhost:3000؛ SMS hook غیرفعال.
- Production: health همه سرویس‌ها سبز؛ `admin-api` v28 + `send-sms-hook` v16؛ Auth با site_url=yehja.ir؛ 14 secret (نام‌ها، بدون مقدار)؛ 16 migration تاریخچه (اسامی/گیت‌ها ثبت شد).
- Repo: 10 migration (شمارش/اسامی)، هیچ‌یک در prod نیست؛ پایهٔ prod در repo نیست؛ nginx ref پروداکشن هاردکد؛ CI سبز روی `f5662fd`.

**⚠️ فرضیات/نامعلوم (هیچ‌کدام ادعا نشده‌اند):**
- schema/RLS/داده/extensions/cron/storage استیج — **نامعلوم** (باز نشد).
- قابلیت restore واقعی روی `cmxl…sib` — اثبات‌نشده؛ فقط Runbook و ابزارها وجود دارند.
- صحت دادهٔ prod برای idempotency (تکراری‌ها) و `issuedCartId` — اثبات‌نشده (عددی نیست در این مأموریت).
- اینکه پروژهٔ فعال‌سازی‌شده واقعاً «staging» نامیده/تنظیم می‌شود — تصمیم مالک است؛ این سند پروژهٔ دوم را بر اساس دستور مالک «Staging رسمی» می‌نامد.
- اینکه Owner فعال‌سازی را می‌پذیرد (هزینه/سهمیهٔ eu-west-1) — نامعلوم.

**حکم امنیت:** هیچ secret افشا نشد؛ هیچ تغییری اعمال نشد؛ هیچ SQL اجرا نشد (نه روی prod نه روی staging)؛ هیچ migration apply نشد؛ هیچ deploy نشد؛ هیچ merge‌ای انجام نشد؛ `main` دست‌نخورده (`3bd97e17395e06d895510473529a39b747294364`).

---

## ۱۰) حکم نهایی این مأموریت

**NOT READY — با یک گام بحرانی واضح: فعال‌سازی Staging توسط مالک.**

به محض آنکه مالک (۱) پروژهٔ `cmxl…sib` را فعال کند و (۲) تأیید کند این پروژه «Staging رسمی» است، این سند می‌تواند با داده‌های تازه به‌روزرسانی شود (list_migrations/health/schema inventory) و حکم به **CONDITIONALLY READY (FOR STAGING REHEARSAL)** تغییر کند — **تنها پس از** اجرای Backup/Restore rehearsal طبق Runbook (V-1..V-13) و پیش‌checkهای خوانده‌تنها.

«READY FOR STAGING REHEARSAL» به معنای Production-ready **نیست**. Production مطلقاً دست‌نخورده باقی ماند؛ هیچ عملیاتی روی آن انجام نشد.
