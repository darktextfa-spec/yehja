# Phase A Staging — برنامهٔ نهایی رفع موانع و مسیر تست فروشگاه (تصمیم‌محور، بدون اجرا)

> **نوع سند:** برنامهٔ اجرایی کوتاه. هیچ Migration، SQL تغییردهنده، deploy یا تغییر Auth/Secret/Settings/Storage/Supabase در این مأموریت انجام نشد؛ Production اصلاً صدا زده نشد؛ Migration `#10` ممنوع می‌ماند؛ `#4` بیرون از Phase A می‌ماند.
> **Target (فقط خواندنی):** Staging `cmxl…sib` (PG 17.12.0.009، eu-west-1). **artifact Phase A:** `artifacts/staging-migrations-1-9-2026-12-30/` (با `scripts/preflight-phase-a.mjs` صحت‌سنجی شد).

## ۰. پاسخ همان سؤال مأموریت: «با حداقل تصمیمات مالک، چه زمانی اولین تست واقعی؟»

| سطح تست | چه چیزی لازم است | چه زمانی ممکن می‌شود |
|---|---|---|
| مرور کاتالوگ + سبد خرید (بدون ورود) | فقط `.env.local` محلی با `VITE_SUPABASE_URL` + کلید **publishable** استیج (عمومی؛ مالک از داشبورد کپی می‌کند) — هیچ تغییری روی Supabase لازم نیست | **همین امروز، ~۵ دقیقه** |
| ثبت‌نام/ورود مشتری | یک تصمیم مالک: فعال‌سازی phone OTP تست (`external_phone_enabled` + `sms_test_otp` برای ۲–۳ شماره synthetic) — چون UI فعلی فقط مسیر phone OTP دارد و روی استیج غیرفعال است | **همان زمانی که مالک D3 را بدهد (~۵ دقیقه)** |
| سفارش COD واقعی (place_order) | D1 (تصمیم backup) + D2 (مجوز اجرای Phase A) + D3 (ورود) + D4 (مجوز deploy تابع `admin-api` روی استیج) — کلاینت فقط از طریق Edge Function سفارش ثبت می‌کند | **همان روز کاریِ دادن تصمیمات؛ برآورد ~۲–۴ ساعت** شامل اعمال مرحله‌ای + postcheck + S3 از E2E plan |

**بدون این تصمیمات، COD هرگز تست نمی‌شود** (نه به‌خاطر ابهام، بلکه چون هیچ مسیر place_order بدون آن‌ها وجود ندارد: phone OTP غیرفعال است، `admin-api` روی استیج ۰ تابع است، و migrationهای #1/#2 اعمال نشده‌اند).

## ۱. تفکیک موانع Phase A

ستون «بدون Migration آماده شد؟» = آیا بدون اعمال هیچ migration می‌توان آن را آماده/اثبات کرد.

| مانع | واقعاً ضروری برای اجرای امن؟ | جایگزین فنی معتبر؟ | دسترسی/تصمیم لازم از مالک | بدون Migration آماده شد؟ |
|---|---|---|---|---|
| Backup + restore verification | **بله — پیش‌شرط ایمنی داده** (برگشت‌ناپذیر). backup خودکار فیزیکی Supabase دانلود نمی‌شود؛ logical dump رمزشده + rehearsal تنها مسیر off-platform است | معادل کامل ندارد؛ **حداقل پذیرفتنی** = dump منطقی رمزشده + decrypt roundtrip + restore rehearsal در scratch (مسیر §۲-۵ سند قبلی). physical/PITR جایگزین off-platform نیست | D1: مجوز + مقصد خارج از repo + نوع credential (env `PGPASSWORD`/پسورد pooler) **بدون چاپ**؛ یا waiver کتبی (گیت را سبز نمی‌کند؛ ریسک منتقل می‌شود) | **بله** — encryption/checksum/roundtrip/V-gateها همه بدون migration اجرا می‌شوند (امروز آمادهٔ اجرا هستند ولی اجرا نشدند) |
| Dry-run واقعی | برای safety داده لازم نیست (backup لازم است)؛ برای **اطمینان از «چه apply می‌شود»** قویاً توصیه می‌شود | جزئی/ناقص: preflight script (این مأموریت) + `verify-artifact.py` + خواندن دستی ۸ فایل SQL + smoke پس از هر migration — ریسک semantic را کامل حذف نمی‌کند و dry-run محسوب نمی‌شود | D2b: مجوز نصب موقت CLI pinned در worktree disposable + حضور مالک/token لحظه‌ای برای `link` — هرگز `--yes` | **بله** — چیزی apply نمی‌کند؛ اما بدون مجوز، حتی `--dry-run` هم اجرا نمی‌شود |
| تطبیق محتوایی ۱۶ base | **نه برای Phase A ضروری نیست** (baseها از قبل اعمال‌اند؛ Phase A فقط ۸ migration جدید است و `schema_migrations` ستون checksum کانونی ندارد؛ `statements` حساس است و خوانده نمی‌شود) | **بله**: fingerprint ساختاری ثبت‌شده (۱۷ RLS / ۴ policy / ۳۳ index / c1/f1/p17/u6 / ۰ grant به PUBLIC) به‌عنوان baseline مرجع — checksum migration نیست و ادعای آن نمی‌شود | اختیاری: repo مبدأ baseها **یا** مجوز baseline ساختاری یک‌بار مصرف | **بله — کامل** |
| آماده‌سازی CLI استیج (محیط موقت) | لازم برای dry-run واقعی و برای خود اعمال (اگر مسیر CLI انتخاب شود)؛ نه برای ایمنی داده به‌تنهایی | ندارد برای «apply»؛ برای بازبینی فقط مراحل بالا | D2b: مجوز دانلود/اجرای کد خارجی (dev-dep پین‌شده با integrity، یا binary v3.8.0 + `checksums.txt`) | **بله — بررسی انجام شد؛ هیچ نصبی صورت نگرفت** (§۲-۱) |
| جداسازی Phase A از #4/#10 | **بله — مطلق** | ندارد (ساختاری) | هیچ — فقط انضباط اجرایی + preflight (آماده شد) | **بله — انجام شد** (§۲-۲) |

## ۲. آماده‌سازی‌های مستقل از Migration (انجام‌شده)

### ۲-۱. امکان ساخت محیط CLI موقت و نسخه‌پین‌شده — **امکان‌پذیر است، با مجوز مالک؛ چیزی نصب نشد**

- گزینهٔ الف: worktree disposable + `package.json` مجزا با `supabase` پین‌شدهٔ `3.8.0` و `.npmrc` روی registry رسمی با integrity از `npm view` (`dist.integrity` موجود؛ latest strict = `3.8.0`، منتشرشدهٔ `2026-12-22`).
- گزینهٔ ب: binary رسمی `supabase_linux_amd64.tar.gz` (sha256 `2400039a…`) + `checksums.txt` (sha256 `8a4b656c…`) از GitHub release v3.8.0 — تأیید این دو sha256 در گزارش قبلی ثبت است.
- npm registry در دسترس است (تأیید شد). **docker غایب** است ⇒ `supabase db dump` (که pg_dump را داخل container اجرا می‌کند) در این محیط **غیرممکن** است و با نصب CLI هم حل نمی‌شود. `db push --dry-run --remote` به docker نیاز ندارد ولی به `link` + token + پسورد نیاز دارد و تا اثبات no-write روی همان binary، اجرا نمی‌شود.
- نتیجه: مسیر فنی سالم وجود دارد؛ تنها بلوکر **مجوز مالک** است. هیچ binary دانلود/اجرا/نصب نشد؛ هیچ link ساخته نشد؛ هیچ credential ذخیره نشد.

### ۲-۲. اسکریپت preflight — `scripts/preflight-phase-a.mjs` (جدید؛ بدون شبکه/DB/git)

چک‌ها: ساختار دقیق artifact (بدون فایل اضافه/گم‌شده؛ ۱۳ فایل مجاز) · SHA256 همهٔ فایل‌های `SHA256SUMS` · دقیقاً ۸ migration مورد انتظار phase-a با نام و ترتیب دقیق · `#4` فقط در phase-b · `#10` و هیچ `.sql` با `20261230100000` در artifact · فرمت نام `YYYYMMDDHHMMSS_slug.sql` · نبود فایل‌های حساس (`.dump/.gpg/.key/.env`) · چاپ «artifact path + ترتیب اعمال» برای ثبت در هر فرمان بعدی.

شواهد اجرا (همین مأموریت):

```text
$ node scripts/preflight-phase-a.mjs   → PASS (ساختار ۱۳ فایل؛ ۸ migration؛ SHA256 تعداد ۱۲؛ #4 فقط phase-b)
negative test (حذف یک فایل)            → exit 1 (FAIL)
negative test (تزریق #4 در phase-a)    → exit 1 (FAIL: «migration #4 در phase-a است»)
```

استفاده: `node scripts/preflight-phase-a.mjs [--root <dir>]` — با `--root` برای کپی disposable artifact در گام dry-run.

### ۲-۳. چک‌لیست اجرای مرحله‌ای و postcheckها (پس از تصمیمات؛ اجرا نشده)

**پیش از هر گام:** preflight PASS + ثبت مسیر artifact و لیست فایل‌ها در لاگ اجرا · ترتیبی که artifact اعلام می‌کند (#1،#2،#3،#5،#6،#7،#8،#9) · هرگز root `supabase/migrations/`.

| گام | postcheck فقط‌خواندنی بلافاصله بعد |
|---|---|
| #1 `place_order_transactional` | `pg_proc`: تابع `yehja_place_order_transactional` موجود؛ هیچ جدول/policy تغییر نکرده (catalog diff از baseline §۵) |
| #2 `cancel_order_transactional` | تابع `yehja_cancel_order_transactional` موجود |
| #3 `support_tickets` | جدول `yehja_tickets` موجود؛ RLS آن `relrowsecurity=t` |
| #5 `coupon_admin_update_transactional` | تابع update کوپن موجود؛ `yehja_coupons` row count تغییری نکرده (۲) |
| #6 `quote_coupon_phone_audience_fail_closed` | تابع/منطق fail-closed موجود؛ **هیچ** کوپن/کاربر جدیدی ساخته نشده |
| #7 `coupon_check_rate_limit` | جدول `yehja_rate_limits` موجود و خالی (۰) |
| #8 `ticket_append_reply` | تابع/trigger ضمیمهٔ پاسخ موجود |
| #9 `abandoned_cart_claim` | تابع claim + ستون‌های `claimed_by/claim_expires_at` روی `yehja_abandoned_carts` |

**پس از همهٔ گام‌ها:** RLS/ACL دست‌نخورده (۱۷/۴/۰ و ۰ grant به PUBLIC) · catalog ثابت: products=594، categories=13، coupons=2، settings=1، orders=0 (پیش از E2E) · `schema_migrations` = ۱۶ base + دقیقاً همان ۸ = **۲۴** · `#4` غایب · `#10` غایب.

### ۲-۴. برنامهٔ توقف و بازیابی در صورت شکست

- **preflight FAIL** → هیچ فرمانی اجرا نشود؛ artifact را دور بریزید، از منبع دوباره بسازید/تأیید کنید.
- **backup میسر نشد / verify شکست خورد** → **اجرا ممنوع**؛ به مالک برگردید (D1).
- **dry-run نامنطبق** (نشان‌دادن #4/#10 یا نسخهٔ غیرمنتظره) → توقف کامل؛ artifact قرنطینه؛ گزارش.
- **migration k ناموفق** → توقف در همان گام؛ خروجی کامل خطا نگه داشته شود؛ **retry کور ممنوع**؛ تصمیم مالک بین (الف) restore از backup تأییدشده به scratch سپس بازگردانی استیج (V-1..V-13 + ACL V-13) یا (ب) fix-forward صریح با مجوز کتبی (forward-only). هرگز `migration repair`/تغییر دستی history بدون مجوز.
- **postcheck شکست خورد** → توقف؛ بدون ادامه به گام بعد؛ مقایسه با baseline §۵؛ در صورت ناهماهنگی: §۲-۴ restore path.
- **بازیابی نهایی:** فقط از dump رمزشدهٔ همان لحظه؛ پس از restore باید دقیقاً baseline §۵ دیده شود؛ امضای مالک «backup قابل بازیابی تأیید شد» پیش از هر تلاش مجدد لازم است.

### ۲-۵. Frontend جداگانه با env استیج — **بدون هیچ deploy یا اتصال؛ کاملاً بررسی شد**

- `.gitignore` پوشش `.env.local` و `.env.*.local` دارد ✓؛ الگوی env: `.env.example` فقط placeholder دارد.
- build gate (`scripts/check-public-env.mjs`) جلوی ورود کلید secret به bundle را می‌گیرد؛ bundle فقط کلید **publishable** حمل می‌کند — و چون در `npm run build` هیچ prerender/شبکه‌ای نیست (build = `tsc --noEmit` + env check + `vite build`)، حتی build با env استیج هم به Supabase وصل نمی‌شود.
- گام‌های توصیه‌شده (توسط مالک روی ماشین خودش، نه از این نشست): (1) کپی `.env.example` → `.env.local`؛ (2) فقط دو مقدار: `VITE_SUPABASE_URL=https://<ref-استیج>.supabase.co` و `VITE_SUPABASE_PUBLISHABLE_KEY=<publishable key همان پروژه>` ( عمومی؛ از dashboard)؛ (3) `npm run dev` → `http://localhost:5173` (Vite با `allowedHosts: true` و `host 0.0.0.0`)؛ (4) تست؛ (5) **هیچ deploy** به هاست واقعی انجام نمی‌شود. `ADMIN_API_URL` خودکار از URL مشتق می‌شود (`src/lib/env.ts`) و تابع `admin-api` استیج را هدف می‌گیرد.

### ۲-۶. E2E plan

آماده شد: `docs/STAGING_STORE_E2E_PLAN_2026-12-30.md` — سناریوهای S0..S6 با حساب‌های synthetic (شماره‌های test OTP)، گام‌ها، انتظارات، postcheckهای فقط‌خواندنی، معیار توقف و پاک‌سازی. تا D1–D4 داده نشود، فقط S0–S1 اجراپذیر است.

## ۳. خروجی تصمیم مالک

**اجباری (برای اولین تست COD؛ برای دسته‌های اول/دوم فقط D3 لازم است):**

| شناسه | تصمیم | بدون آن |
|---|---|---|
| D1 | تأیید backup (مجوز + مقصد امن + نوع credential) **یا** waiver کتبی با آگاهی ریسک | اجرای «امن» Phase A ممکن نیست |
| D2 | مجوز لحظه‌ای اجرای Phase A روی استیج برای این artifact (#1,#2,#3,#5,#6,#7,#8,#9) پس از D1 و preflight PASS | سفارش COD و هر تابع Transactional #1/#2 |
| D3 | فعال‌سازی ورود: (الف) `external_phone_enabled=true` + `sms_test_otp` برای ۲–۳ شماره synthetic — یا (ب) deploy `send-sms-hook`+Twilio (پرهزینه) — یا (ج) تأیید افزودن مسیر ورود ایمیلی (تغییر کد؛ خارج از تأیید فعلی) | ثبت‌نام/ورود اصلاً؛ در نتیجه همه‌چیز |
| D4 | مجوز deploy تابع `admin-api` روی استیج (client فقط از طریق آن سفارش ثبت می‌کند) | ثبت سفارش COD از UI |
| D5 | ساخت synthetic admin برای پنل مدیریت (کاربر + مجوز/permissions) | تست پنل مدیریت |

**اختیاری (ارزش تثبیتی، نه مانع):** dry-run واقعی با CLI مجوزدار (قویاً توصیه می‌شود) · تطبیق محتوای ۱۶ base از repo مبدأ یا baseline ساختاری · baseline اسکیمای امضاشده به‌عنوان مرجع آینده · PITR برای آینده.

**حتی با تأیید مالک در این نشست هم انجام نمی‌شود:** اجرای هر Migration/SQL تغییردهنده (ممنوع صریح این مأموریت؛ نیازمند مجوز لحظه‌ای جدا) · `#10` تحت هر شرایطی · هر تغییر روی Production · هر تغییر secret/Auth setting بدون D-مکتوب جدید · merge/rebase/reset/force-push.

**کمترین اقدام لازم برای شروع تست واقعی Staging:**
1. «امروز»: `.env.local` + `npm run dev` ⇒ کاتالوگ و سبد خرید قابل تست (۰ تغییر روی Supabase).
2. «ورود»: D3(الف) ⇒ S2 قابل تست.
3. «COD»: D1 → D2 → preflight → اعمال مرحله‌ای (یا dry-run) → D4 → S3–S4. **برآورد زمانی: همان روز کاری، ~۲–۴ ساعت.**

## ۴. توالی اجرایی پیشنهادی پس از تصمیمات (اجرا نشده)

```text
1) node scripts/preflight-phase-a.mjs                          # باید PASS باشد
2) backup (§۲-۵ قبلی) → decrypt roundtrip → restore rehearsal → امضای مالک
3) [اختیاری] dry-run با CLI مجوزدار (§۳-۴ سند قبلی؛ بدون --yes)
4) apply #1 → postcheck → apply #2 → postcheck → … → #9         # هر گام فقط در صورت PASS گام قبل
5) بررسی نهایی: schema_migrations = ۲۴ (۱۶+۸)؛ products=594؛ orders=0؛ RLS ۱۷/۴/۰؛ #4/#10 غایب
6) deploy admin-api (D4) → S0 از E2E plan → … → S6 (cleanup)
```

## ۵. شواهد read-only همین مأموریت (هیچ تغییری انجام نشد)

| بررسی | نتیجه |
|---|---|
| `list_migrations` (connector، استیج) | دقیقاً ۱۶ base، صفر delta؛ `094500` و `20261230100000` غایب |
| catalog row counts (SELECT) | products=594 · categories=13 · coupons=2 · orders=0 · yehja_users=0 · auth_users=0 · settings=1 · tickets=0 |
| Edge Functions استیج | **۰** — `admin-api` deploy نشده |
| Auth (read-only) | `external_phone_enabled=false` · `disable_signup=false` · `mailer_autoconfirm=false` · `site_url=http://localhost:3000` · `rate_limit_email_sent=2` |
| artifact | verifier PASS؛ `sha256sum -c` OK؛ `preflight-phase-a.mjs` PASS (+۲ negative test) |
| Production | اصلاً صدا زده نشد |
| SQL تغییردهنده / Migration / Deploy / Auth / Secret | **صفر اجرا شد** |

## ۶. فایل‌های این مأموریت

`scripts/preflight-phase-a.mjs` · `docs/STAGING_PHASE_A_FINAL_PLAN_2026-12-30.md` · `docs/STAGING_STORE_E2E_PLAN_2026-12-30.md` — همین و بس؛ سایر untrackedها دست‌نخورده. ارجاع: `docs/STAGING_PHASE_A_BACKUP_GATE_2026-12-30.md`، `docs/STAGING_BACKUP_AND_DRY_RUN_TOOLING_2026-12-30.md`، `docs/STAGING_RESTORE_RUNBOOK.md`، `docs/STAGING_MIGRATION_ARTIFACT_2026-12-30.md`.
