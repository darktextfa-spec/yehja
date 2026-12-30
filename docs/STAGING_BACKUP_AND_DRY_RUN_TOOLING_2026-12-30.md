# Phase A Staging — مسیر Backup و Migration Execution Tooling (تصمیم‌محور؛ بدون اجرا)

> **نوع سند:** سند تصمیم/ابزار، نه مجوز اجرا. هیچ Migration، SQL تغییردهنده، DDL، DML، deploy، تغییر Auth/Secret/Settings/Storage، تاریخچهٔ repair، یا تغییر Production در این مأموریت انجام نشد.
> **Target بررسی‌شده (فقط خواندنی):** Staging `cmxl…sib` (`Yehja-new`، eu-west-1، PG `17.12.0.009` GA). Production (`mxok…cxt`) در این مأموریت **اصلاً صدا زده نشد**.
> **artifact ورودی Phase A (تنها ورودی مجاز):** `artifacts/staging-migrations-1-9-2026-12-30/phase-a/migrations/`
> `20261227081555_place_order_transactional` (#1) · `20261227091500_cancel_order_transactional` (#2) · `20261227093000_support_tickets` (#3) · `20261227120000_coupon_admin_update_transactional` (#5) · `20261229110400_quote_coupon_phone_audience_fail_closed` (#6) · `20261229210000_coupon_check_rate_limit` (#7) · `20261229211000_ticket_append_reply` (#8) · `20261229212000_abandoned_cart_claim` (#9)
> `#4` (`20261227094500_rls_tightening`) فقط در `phase-b/` نگه داشته شد؛ `#10` (`20261230100000_abandoned_cart_coupon_issue_unique`) **کاملاً غایب** است (تأیید با `verify-artifact.py` و `sha256sum -c` در همین مأموریت: هر دو PASS). root `supabase/migrations/` در هیچ فرمانی استفاده نشد.

## ۰. خلاصه حکم

| Gate | وضعیت | شرط رفع |
|---|---|---|
| ابزار client (pg/gpg/openssl) | ✅ در دسترس (نسخه‌های §۱) | — |
| artifact Phase A و حذف #4/#10 | ✅ PASS (verifier + checksum) | — |
| drift تاریخچهٔ Staging (فقط‌خواندنی) | ✅ ۱۶ base، صفر delta | — |
| backup تازهٔ رمزگذاری‌شده از Staging | ⛔ **BLOCKED** | مجوز صریح مالک + مقصد امن غیر-repo + credential type §۲-۳ |
| decrypt/restore verification | ⛔ **BLOCKED** | پس از backup؛ scratch/host دارای Docker (مسیر §۲-۵) |
| dry-run واقعی Phase A | ⛔ **BLOCKED** | مجوز install CLI + login/token لحظه‌ای + §۳-۴ |
| تطابق محتوای ۱۶ base | ⛔ **غیرقابل اثبات از repo** | §۴-۳ |
| آمادگی Phase A برای درخواست مجوز اجرا | ❌ **خیر** | هر دو gate بالا |

هیچ‌کدام از BLOCKEDها با شبیه‌سازی رفع نمی‌شود. مقایسهٔ آفلاین (§۳-۵) فقط «اطلاعات» است و dry-run واقعی نیست.

## ۱. ابزارها و نسخه‌ها (بررسی همین مأموریت)

| ابزار | نسخه | یادداشت |
|---|---|---|
| `pg_dump` / `pg_restore` / `psql` | 17.12 (Debian) | هم‌major با PG استیج `17.12.0.009`؛ برای dump منطقی کافی است |
| `gpg` | 2.4.7 | رمزگذاری متقارن AES256 برای فایل dump |
| `openssl` | 3.5.10 | جایگزین/بررسی تکمیلی (checksum/cipher) |
| `python3` | 3.13.18 | verify-artifact و اسکریپت‌های checksum |
| `node` / `npm` / `npx` | v20.20.2 / 10.8.2 | پیش‌نیاز CLI نسخهٔ v3 (حداقل Node 20 ✓) |
| `git` | 2.47.3 · `tar` 1.35 · `sha256sum` 9.7 | FF-push و checksum |
| **docker / deno / supabase CLI** | **غایب** | پیامدها: §۲ و §۳ |

Connected apps در این گفتگو: `supabase` (فعال) و `google_drive` (استفاده نشد). connector استیج ابزار **backup ندارد**؛ `execute_query` و `create_migration` قابلیت write/DDL دارند و **هرگز** جایگزین backup یا dry-run نیستند. `list_migrations` فقط‌خواندنیِ همین connector برای §۳-۶ استفاده شد.

**دسترسی شبکه به npm registry:** `supabase@3.8.0` آخرین نسخهٔ strict است (`dist-tags.latest=3.8.0`؛ modified `2026-12-30T09:59:57Z`). assetهای رسمی v3.8.0 (2026-12-22، به تأیید GitHub release با API و `checksums.txt`): `supabase_linux_amd64.tar.gz` (sha256 `2400039a…`)، `checksums.txt` (sha256 `8a4b656c…`). **هیچ‌کدام دانلود/نصب/اجرا نشد**؛ نصب سیستمی در این مأموریت ممنوع است (§۳-۲).

## ۲. بخش اول — Backup

### ۲-۱. مسیرهای رسمی و موجود

1. **Backup خودکار Supabase** — پلتفرم برای پروژه‌های روی Postgres ≥ `15.8.1.079` از **physical backup** استفاده می‌کند و فایل قابل‌دانلود ارائه نمی‌دهد؛ PITR add-on هم در صورت فعال‌بودن physical است. این مسیر off-platform copy نمی‌دهد و on-demand trigger نمی‌شود؛ فقط «آخرین نقطهٔ بازیابی داخل پلتفرم» است ⇒ برای gate Phase A کافی نیست. منبع: docs «Database Backups» (physical default؛ دانلود فقط برای پروژه‌های قدیمی logical) و «Download logical backups».
2. **Logical dump رسمی Supabase (`supabase db dump --remote=…`)** — دو/سه فایل (`roles.sql --role-only`، `schema.sql`، `data.sql --data-only --use-copy`)؛ ولی **CLI اجرا را در داخل container داکر انجام می‌دهد** ⇒ با `docker: MISSING` در این محیط غیرممکن است. منبع: docs «Backup and Restore using the CLI» و reference `supabase db dump`.
3. **Logical dump مستقیم با `pg_dump 17.12`** — روی host دارای client هم‌major: `--format=custom --schema=public` (به‌اضافهٔ اختیاری `--schema=supabase_migrations` برای تاریخچه). ACL/گرانٹها داخل فایل می‌مانند (عمداً `--no-privileges` نمی‌دهیم). این مسیر **به connection string / پسورد DB نیاز دارد**.
4. **connector**: ابزاری برای backup وجود ندارد (§۱).

### ۲-۲. آیا با دسترسی‌های فعلی و بدون secret/تغییر تنظیمات می‌توان backup معتبر گرفت؟

**خیر.** سه مانع مستقل هر کدام کافی‌اند:

- هیچ credential برای DB استیج در دسترس این نشست نیست و درخواست/چاپ آن ممنوع است (مقدار نه، نوع فقط §۲-۳). `CONNECTIONS.md` قبلی مالک: «backup را فعلاً رد کرده است؛ بی‌صدا انجام نشود» ⇒ گرفتن backup حتی با ابزار حاضر = نقض مجوزها.
- `docker` غایب ⇒ مسیر رسمی CLI (`db dump`) و هر مسیر مبتنی بر container (restore rehearsal محلی) در این محیط غیرممکن است.
- این workspace برای نگهداری dump مناسب نیست: snapshot پایدار ~۱GB/۱۰k فایل زیر `/home/user` persist می‌شود؛ `/tmp` فقط ~۹۹۲MB tmpfs و ریست می‌شود؛ هیچ مقصد رمزگذاری‌شدهٔ خارجی پیکربندی نشده؛ dump هرگز نباید وارد Git/workspace شود.

### ۲-۳. دسترسی لازم (نوع، نه مقدار)

- connection استیج: **session pooler** `aws-0-eu-west-1.pooler.supabase.com:5432/postgres` (IPv4) یا direct (IPv6) — به‌صورت env `PGPASSWORD` یا `PGPASSFILE`/`.pgpass` خارج از repo و `chmod 600`؛ یا
- یا مالک backup را روی ماشین خودش اجرا کند و فقط فایل رمزشده + `SHA256SUMS` تحویل دهد؛
- مقصد: فضای ذخیره‌سازی رمزگذاری‌شدهٔ خارج از repo (volume رمزشده / bucket با SSE / KMS)؛ مسیر پیشنهاد: `…/yehja-phaseA-backup-<ts>/` با `umask 077`؛
- pass phrase رمزگذاری gpg: فایل `chmod 600` خارج از repo یا env `GPG_PASSPHRASE` (هرگز echo/لاگ/commit)؛
- restore rehearsal: **scratch project** از پیش ساخته‌شده توسط مالک یا ماشین دارای Docker Desktop (برای stub نقش‌ها و `pg_restore`)؛
- برای تاریخچه (اختیاری): dump جداگانهٔ `--schema=supabase_migrations` (فقط metadata؛ `statements` اکسپورت/خوانده نمی‌شود).

### ۲-۴. روش encryption / checksum / decrypt verification (آماده، اجرا نشده)

```bash
# NOT EXECUTED — فقط پس از مجوز صریح مالک؛ روی host مجاز با pg_dump 17.x و خارج از این repo
umask 077
install -d -m 700 /dest/outside/repo/yehja-backup-<ts> && cd /dest/outside/repo/yehja-backup-<ts>
pg_dump "$PG_URL" --format=custom --schema=public -f public-<ts>.dump
sha256sum public-<ts>.dump > SHA256SUMS                 # ثبت checksum plain dump
gpg --batch --yes --symmetric --cipher-algo AES256 \
    --passphrase-file "$GPG_PASS_FILE" -o public-<ts>.dump.gpg public-<ts>.dump
sha256sum public-<ts>.dump.gpg >> SHA256SUMS
# decrypt verification بدون نگهداری plaintext:
gpg --batch --yes --decrypt --passphrase-file "$GPG_PASS_FILE" -o verify.dump public-<ts>.dump.gpg
sha256sum -c SHA256SUMS        # فقط برای verify.dump باید جداگانه چک شود
pg_restore --list public-<ts>.dump > TOC.txt   # TOC سالم؛ بدون اجرای restore
rm -f verify.dump public-<ts>.dump            # plaintext حذف؛ فقط .gpg + SHA256SUMS می‌ماند
```

### ۲-۵. restore rehearsal (مسیر اثبات‌شدهٔ پیشین — با مجوز مالک، 2026-12-30)

روالی که قبلاً یک‌بار (dump پروداکشن → restore در استیج) با اجازهٔ مالک اجرا شد و در `docs/STAGING_RESTORE_RUNBOOK.md` §۲–§۳-۶ ثبت است، همان است که برای backup جدید باید تکرار شود:

1. restore به **scratch** (نه استیج، نه پروداکشن) روی host دارای Docker/PG17؛ stub نقش‌های Supabase (`anon/authenticated/service_role/supabase_admin`) و schema خالی auth مطابق runbook؛
2. `pg_restore --no-owner` (ACLها حفظ می‌شوند)؛
3. معیارهای **V-1..V-13** (§۳-۶ runbook): V-1 شمارش `yehja_*`، V-4 extensions، V-5 RLS، V-6 policies، V-7 توابع، V-8 constraints (c1/f1/p17/u6)، V-9 sequences، **V-10 برابری مجموعه `schema_migrations` با manifest dump (۱۶ base)**، V-11 side-effects صفر/N-A، V-12 رفتار anon، **V-13 گیت ACL**؛
4. امضای کتبی مالک «backup قابل بازیابی اثبات شد» — بدون آن gate سبز نمی‌شود.

**هیچ backup/restore بدون امکان حفاظت هم‌زمان file (مقصد رمزشده، خارج از repo، `umask 077`) و credential (env/فایل `600` خارج از repo) اجرا نمی‌شود. در این محیط هیچ‌کدام فراهم نیست ⇒ اجرا نشد.**

## ۳. بخش دوم — Dry-run Tooling

### ۳-۱. بررسی دسترسی رسمی/قابل‌اعتماد و نسخه‌ها

- **Supabase CLI نصب نیست** (`command -v supabase` → خالی؛ `deno` → خالی؛ `docker` → خالی). `node_modules/.bin` فقط tsc/vite.
- npm registry در دسترس است و `supabase@3.8.0` موجود است (آخرین strict؛ release `2026-12-22`؛ assetهای linux_amd64 و `checksums.txt` منتشرشده؛ §۱). **هیچ طبق همین پرونده دانلود/نصب نشد.**
- connector ابزار dry-run/preview ندارد. `execute_query` (SELECT) read-only است ولی «dry-run migration» نیست؛ `create_migration` apply می‌کند ⇒ ممنوع.

### ۳-۲. رفتار دقیق مستندشدهٔ نسخهٔ موردنظر (قبل از انتخاب فرمان)

بررسی‌شده از مستندات رسمی (نسخهٔ الگو `v3`، آخرین strict `v3.8.0`):

- reference `supabase db push`: «**--dry-run Optional Print the migrations that would be applied, but don't actually apply them.**»؛ hosted target نیازمند link یا `--remote`/`--db-url`؛ `--password` فقط برای hosted؛ اولین اجرای موفق جدول history می‌سازد و پس از هر migration موفق ردیف اضافه می‌کند (این «apply» است و نباید رخ دهد).
- راهنمای «migrating to v3»: دستورات DB به‌صورت پیش‌فرض local هستند؛ hosted نیازمند `--remote`؛ هر تغییر hosted پیش از اجرا **تأیید** می‌پرسد (پیش‌فرض **No**)؛ در CI/ایجنت بدون `--yes` خطای `HostedMutationConsentRequiredError` می‌دهد. **`--yes` هرگز اضافه نمی‌شود.**
- `migration list --remote` فقط مقایسهٔ local/remote است (query خواندنی)؛ `migration repair` **تغییردهندهٔ history** است ⇒ ممنوع مگر با مجوز مالک (انجام نشد).
- نتیجه: تنها فرمان قابل‌قبول برای dry-run واقعی `supabase db push --dry-run --remote` است؛ با وجود این، اجرای آن به پیش‌نیازهایی نیاز دارد که در این محیط فراهم/مجاز نیستند (§۳-۳).

### ۳-۳. چرا در این محیط BLOCKED است (بدون دور زدن)

1. CLI نصب نیست و **نصبِ سیستمی مجاز نیست**؛ `npx supabase` هم یعنی دانلود و اجرای ~۵۳MB کد خارجی + نوشتن cache و لاگ — «نصب/تغییر محیط» محسوب می‌شود و نیازمند مجوز صریح مالک است.
2. حتی پس از نصب: رسیدن به استیج نیازمند `supabase link` (نوشتن config/credential storage روی دیسک و native credential store) یا env `SUPABASE_ACCESS_TOKEN` + پسورد DB دارد — هیچ‌کدام فراهم نیست و ساختن secret/ذخیرهٔ credential در این مأموریت ممنوع است.
3. رفتار `--dry-run` باید از خروجی `--help`/رفتار **همان binary نصب‌شده** (نه فقط docs) تأیید و هر prompt با default-No رها شود؛ بدون binary این اثبات ممکن نیست.
4. این نشست اجازهٔ **فقط‌خواندنی** روی استیج دارد؛ حتی وصل‌کردن CLI برای dry-run هم قبل از اثبات بند ۳ و مجوز مالک انجام نمی‌شود.
5. connector هیچ ابزار read-only با معنای «چاپ migrationهای Pending» ندارد؛ جایگزینی وجود ندارد.

⇒ **Dry-run واقعی = BLOCKED.** مقایسهٔ آفلاین زیر (§۳-۵) فقط drift/حذف را نشان می‌دهد و **به هیچ‌وجه** اعتبارسنجی SQL (plpgsql semantics، RLS، trigger) نیست.

### ۳-۴. مسیر dry-run پس از مجوز مالک (اجرا نشده)

1. مجوز نصب CLI جای‌گذاری شود: npm dev-dependency پین‌شدهٔ `supabase@3.8.0` با `integrity` registry، یا GitHub release binary + `checksums.txt` (sha256 `2400039a…` برای linux_amd64) — هرگز global install.
2. worktree disposable خارج از repo با **فقط** `phase-a/migrations` + `config.jsonc`؛ قبل از هر فرمان: ثبت مسیر artifact، لیست ۸ فایل، `sha256sum -c SHA256SUMS` و `verify-artifact.py` (هر دو PASS)؛ اثبات غیاب `20261227094500` و `20261230100000` در درخت کاری (`find … ! -name` + grep خالی به‌جز MANIFEST/verifier).
3. `supabase link --project-ref cmxlepeywtauyvvcksib` فقط با حضور مالک؛ login با token لحظه‌ای؛ پس از کار `supabase unlink` و پاک‌سازی token.
4. `supabase db push --dry-run --remote` — **بدون** `--yes/--include-all`؛ هر prompt ⇒ خطای hard-stop؛ خروجی انتظار: دقیقاً ۸ نسخه (§۰)؛ هر اشاره به `094500`/`20261230100000` ⇒ توقف کامل و گزارش.
5. هیچ `migration repair` انجام نشود.

### ۳-۵. جایگزین آفلاین (اطلاعات صرفاً drift؛ dry-run واقعی نیست)

- artifact phase-a: ۸ فایل؛ `verify-artifact.py` → `VERIFY-ARTIFACT: PASS — phase A has migrations 1-3,5-9; phase B holds migration 4; migration 10 is absent; no database was contacted.`؛ `sha256sum -c` همه OK.
- grep artifact: `094500`/`20261227094500` و `20261230100000` فقط در `MANIFEST.json`/`README.md`/`SHA256SUMS`/`verify-artifact.py` به‌عنوان **حذف/مانع** ظاهر می‌شوند؛ هرگز به‌عنوان migration قابل‌اعمال.
- تاریخچهٔ استیج (connector `list_migrations`، همین مأموریت، فقط‌خواندنی): دقیقاً ۱۶ base، صفر delta؛ `094500` و `20261230100000` غایب ⇒ drift نسبت به baseline صفر؛ این یعنی **#4 و #10 در ورودی Phase A وجود ندارند** (§۶-۲ gate گزارش).

### ۳-۶. تطبیق تاریخچهٔ Migration (بخش سوم مأموریت)

**الف) نسخه/نام ۱۶ base — سه‌طرفه (staging live-read ↔ gate doc 2026-12-30 ↔ readiness doc): مطابقت کامل، همان ترتیب:**

| # | version | name | repo file? | checksum |
|---|---|---|---|---|
| 1 | 20261208220514 | init_yehja_store_schema | ❌ absent | n/a |
| 2 | 20261208221114 | grant_service_role_yehja_tables | ❌ absent | n/a |
| 3 | 20261216093845 | yehja_rls_public_read_policies | ❌ absent | n/a |
| 4 | 20261216093900 | yehja_grant_public_read | ❌ absent | n/a |
| 5 | 20261216110552 | yehja_stock_decrement_trigger | ❌ absent | n/a |
| 6 | 20261216114855 | yehja_hide_zero_price_products | ❌ absent | n/a |
| 7 | 20261217190656 | stage_b_profile_fields | ❌ absent | n/a |
| 8 | 20261217192120 | yehja_users_auth_user_id_uniq | ❌ absent | n/a |
| 9 | 20261217195829 | create_email_logs_table | ❌ absent | n/a |
| 10 | 20261217233730 | yehja_secrets_permissions | ❌ absent | n/a |
| 11 | 20261218001019 | order_integrity_rls_and_rpcs | ❌ absent | n/a |
| 12 | 20261218001507 | lock_down_public_grants | ❌ absent | n/a |
| 13 | 20261218001748 | idempotency_index_and_audit_logs | ❌ absent | n/a |
| 14 | 20261218061316 | abandoned_carts_and_review_photos | ❌ absent | n/a |
| 15 | 20261218061322 | yehja_abandoned_carts_and_review_bucket | ❌ absent | n/a |
| 16 | 20261218083612 | yehja_abandoned_cart_cron | ❌ absent | n/a |

- repo (`git ls-files supabase/migrations`) فقط ۱۰ دلتای `20261227…`/`20261229…`/`20261230…` را دارد؛ هیچ فایلی با version/name base وجود ندارد ⇒ تطابق محتوایی از repo **غیرممکن** است.
- `supabase_migrations.schema_migrations` ستون checksum کانونی ندارد؛ ستون `statements` وجود دارد ولی **خوانده/اکسپورت نشد** (حساس). بنابراین هیچ checksum مستقل از baseها در دسترس نیست.
- delta روی استیج: `#1..#10` ⇒ **۰ ردیف** (connector list_migrations بالا).

**ب) نتیجهٔ تطبیق:** نسخه/نام = **PASS**؛ محتوا = **BLOCKED/N/A** (نه «تأییدشده»، نه «نامنطبق» — فقط اثبات‌ناپذیر از منابع موجود).

**ج) مسیر معتبر تطبیق محتوا بدون خواندن `statements` (به ترتیب اولویت، همه نیازمند تصمیم مالک):**

1. اگر مالک repo مبدأ/بستهٔ dump اصلی base را دارد ⇒ تطبیق version+sha256 فایل‌ها (بدون لمس DB).
2. در غیر این صورت: یک **baseline ساختاری امضاشده** با مجوز مالک بگیر: `pg_dump --schema-only` → نرمال‌سازی (sed ترتیب/whitespace) → sha256 و نگهداری در artifact داخلی؛ از این پس هر drift ساختاری قابل‌اثبات است. این **checksum محتوای migration نیست** و نباید به‌عنوان آن معرفی شود؛ فقط fingerprint اسکیماست.
3. شاخص‌های کمکی مکمل (قبلاً در gate report ثبت شده‌اند): ۱۷ جدول RLS-on، ۴ policy عمومی، ۳۳ index، c=1/f=1/p=17/u=6، ۰ grant به `PUBLIC`.
4. **هیچ** `supabase migration repair` / `db pull` / بازنویسی تاریخچه انجام نشد و بدون مجوز صریح مالک هرگز انجام نمی‌شود.

## ۴. وضعیت نهایی هر gate (راهنمای تصمیم)

`PASS` = اثبات‌شده در این مأموریت · `BLOCKED` = بدون مجوز/ملزومات مالک رفع نمی‌شود · `N/A-ممنوع` = آگاهانه انجام نمی‌شود.

| Gate | وضعیت | مدرک |
|---|---|---|
| artifact Phase A معتبر و #4/#10 غایب | PASS | verifier PASS؛ `sha256sum -c`؛ §۰/§۳-۵ |
| drift استیج = ۰ (۱۶ base، بدون delta) | PASS | connector `list_migrations` (read-only، همین مأموریت) §۳-۶ |
| ابزار client و رمزگذاری آماده | PASS | §۱ (pg 17.12 هم‌major؛ gpg 2.4.7) |
| backup تازه | BLOCKED | §۲-۲/۲-۳؛ مالک backup را 2026-12-30 «فعلاً رد» کرده بود |
| decrypt/restore verification | BLOCKED | وابسته به backup؛ سناریوی §۲-۴/§۲-۵ آماده |
| dry-run واقعی CLI | BLOCKED | §۳-۳ (CLI/credential/link/no-install) |
| تطابق نسخه/نام base | PASS | §۳-۶(الف) |
| تطابق محتوای base | BLOCKED/N/A | §۳-۶(ب/ج) |
| اجرای هر migration | N/A-ممنوع | خارج از مأموریت |

## ۵. حداقل اقدام لازم از مالک (کمترین مسیر برای سبزکردن هر gate)

1. **تصمیم Backup (یکی):** الف) مجوز کتبی backup تازهٔ رمزشدهٔ استیج + مقصد خارج از repo + نوع credential (env `PGPASSWORD`/پسورد pooler؛ **بدون چاپ**)؛ یا ب) رد صریح و کتبی backup با آگاهی از ریسک (gate همچنان BLOCKED؛ اجرا هرگز مجاز نمی‌شود).
2. **Scratch برای rehearsal:** ساخت scratch project/VM با Docker یا تأیید استفادهٔ host شخصی مالک؛ سپس اجرای §۲-۵ و صدور امضای «backup قابل بازیابی تأیید شد».
3. **اگر dry-run واقعی می‌خواهی:** مجوز نصب CLI پین‌شدهٔ `3.8.0` (dev-dep یا binary+checksums) + حضور/token لحظه‌ای برای `link` + رعایت §۳-۴ بدون `--yes`.
4. **اگر تطبیق محتوا می‌خواهی:** repo مبدأ baseها یا مجوز baseline ساختاری §۳-۶(ج-۲).
5. Production در هیچ گام نیست؛ Migration `#4` فقط پس از استقرار admin-api و تأیید جدا؛ Migration `#10` **ممنوع** تا اثبات مستقل `issuedCartId = 0` روی هر دو محیط.

## ۶. شواهد و فایل‌ها

- همین مأموریت: **فقط** `list_migrations` (read-only) روی استیج + ابزارهای محلی + `npm view`/GitHub API برای احراز نسخهٔ CLI (دانلود/نصب نشد). هیچ SQL/DDL/DML روی هیچ پروژه اجرا نشد؛ پروداکشن صدا زده نشد؛ هیچ فایل/دایرکتوری خارج از `docs/` تغییر نکرد.
- artifact دوباره صحت‌سنجی شد: `verify-artifact.py` → PASS؛ `sha256sum -c SHA256SUMS` → همه OK (خروجی §۳-۵).
- این سند تنها تغییر git این مأموریت است؛ `scripts/.test-dist/`، `.github/workflows/ci.yml` و سایر untrackedهای موجود **دست‌نخورده** ماندند؛ هیچ مسیر نامرتبطی stage نشد.
- ارجاع‌ها: `docs/STAGING_PHASE_A_BACKUP_GATE_2026-12-30.md`، `docs/STAGING_MIGRATION_ARTIFACT_2026-12-30.md`، `docs/STAGING_RESTORE_RUNBOOK.md` (§۲، §۳-۶)، `docs/STAGING_PROJECT_READINESS.md` (infra PG 17.12.0.009)، artifact بالا.
