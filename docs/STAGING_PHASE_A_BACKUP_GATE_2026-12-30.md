# Phase A Staging — Backup و Pre-Execution Gate (بدون Migration)

> **نوع سند:** گزارش گیت/شواهد، نه مجوز اجرا. هیچ migration، SQL تغییردهنده، DDL، DML، deploy، تغییر Auth/Secret/Settings/Storage، یا تغییر Production در این مأموریت انجام نشد.
> **Target:** Staging ماسک‌شده `cmxl…sib` (`Yehja-new`, eu-west-1, PG 17.12.0.009).
> **Production:** این مأموریت آن را حتی برای health/list صدا نزد؛ هیچ دسترسی یا تغییری انجام نشد.
> **artifact:** `artifacts/staging-migrations-1-9-2026-12-30/`؛ `#4` در `phase-b/` نگه داشته شد؛ Migration `#10` کاملاً غایب است.

## حکم نهایی

**Phase A آمادهٔ درخواست مجوز اجرا نیست.** موارد لازم برای «فقط بازبینی artifact» سبز هستند، ولی دو پیش‌نیاز اجرایی وجود ندارند:

1. backup تازهٔ رمزگذاری‌شده از Staging با checksum و decrypt/restore verification؛
2. dry-run واقعی و ایمن فقط از artifact مستقل Phase A.

بنابراین نه تأیید owner مفروض است و نه این سند اجازهٔ apply می‌دهد. فقط پس از رفع هر دو gate و تأیید صریح owner می‌توان برای فاز A به مجوز اجرا فکر کرد.

## ۱. دستورات/ابزارها و مسیر artifact

### artifact ورودی Phase A (هیچ root `supabase/migrations/` استفاده نشد)

```text
artifacts/staging-migrations-1-9-2026-12-30/phase-a/migrations/20261227081555_place_order_transactional.sql
artifacts/staging-migrations-1-9-2026-12-30/phase-a/migrations/20261227091500_cancel_order_transactional.sql
artifacts/staging-migrations-1-9-2026-12-30/phase-a/migrations/20261227093000_support_tickets.sql
artifacts/staging-migrations-1-9-2026-12-30/phase-a/migrations/20261227120000_coupon_admin_update_transactional.sql
artifacts/staging-migrations-1-9-2026-12-30/phase-a/migrations/20261229110400_quote_coupon_phone_audience_fail_closed.sql
artifacts/staging-migrations-1-9-2026-12-30/phase-a/migrations/20261229210000_coupon_check_rate_limit.sql
artifacts/staging-migrations-1-9-2026-12-30/phase-a/migrations/20261229211000_ticket_append_reply.sql
artifacts/staging-migrations-1-9-2026-12-30/phase-a/migrations/20261229212000_abandoned_cart_claim.sql
```

### Read-only evidence استفاده‌شده

- Supabase connector:
  - `get_project` فقط Staging؛
  - `get_project_health` برای serviceهای Staging؛
  - `list_migrations` فقط Staging؛
  - `list_edge_functions` فقط Staging؛
  - `execute_query` فقط SELECT/catalog/aggregates روی Staging. هیچ email/phone/order payload/feed حسابی خوانده نشد.
- shell:
  - بررسی وجود CLI، filesystem/artifact؛
  - `python3 artifacts/staging-migrations-1-9-2026-12-30/verify-artifact.py`؛
  - `sha256sum -c artifacts/staging-migrations-1-9-2026-12-30/SHA256SUMS`؛
  - `find` برای عدم وجود Migration 10 در artifact.

### عمداً اجرا نشد / ممنوع بود

- هیچ `supabase db push`, `migration repair`, `migration up`, `create_migration`, `psql -f`, یا `INSERT/UPDATE/DELETE/ALTER/DROP` اجرا نشد.
- هیچ backup dump/decrypt/restore ساخته یا امتحان نشد.
- هیچ Edge Function deploy، verify_jwt/setting، secret، auth، settings، یا storage تغییر داده نشد.
- هیچ Migration 4 یا 10 در هیچ worktree/artifact/dry-run Phase A وارد نشد.

## ۲. وضعیت فقط‌خواندنی Staging

- پروژه: `ACTIVE_HEALTHY`؛ eu-west-1؛ PG 17.12.0.009 GA.
- سرویس‌های Staging همگی healthy/ACTIVE_HEALTHY: `auth` (GoTrue v2.201.0)، `db`، `db_postgres_user`، `pooler`، `realtime`، `rest` (`public,graphql_public`)، `storage`، `pg_bouncer`.
- `admin-api`: **صفر Edge Function در Staging**. هیچ نسخه‌ای برای deploy ثبت/فعال نیست؛ این وضعیت با phase A قبل از deploy سازگار است اما تا health deploy نشود phase B قابل بازبینی اجرایی نیست.

جدول‌های اپ: ۱۷ جدول `yehja_*`؛ RLS=true برای هر ۱۷؛ forced=false. تقریبی aggregate rows (فقط audience catalog؛ بدون PII): products=594، categories=13، misc=6، coupons=2، settings=1؛ بقیه 0.

Catalog constraints/indexes:

- `pg_constraint`: `p=17`، `c=1`، `f=1`، `u=6`.
- public indexes: 33.
- relevant objectها: legacy `yehja_orders_idempotency_key_idx` حاضر (1)؛ composite `yehja_orders_user_idempotency_key` غایب (0)؛ `yehja_rate_limits` غایب (0)؛ توابع delta غایب؛ `yehja_abandoned_carts.claimed_by/claim_expires_at` غایب؛ `yehja_tickets.ticket_number` حاضر و تیکت‌ها 0 ردیف.
- policies دقیقاً چهار عدد: `yehja_products_public_read`، `yehja_categories_public_read`، `yehja_coupons_public_read`، `yehja_misc_public_content`. policy روی reviews/tickets/orders/etc موجود نیست.

## ۳. تطبیق تاریخچهٔ ۱۶ migration با repo/artifact

`list_migrations` exactly این ۱۶ version را به همان ترتیب نشان داد:

```text
20261208220514_init_yehja_store_schema
20261208221114_grant_service_role_yehja_tables
20261216093845_yehja_rls_public_read_policies
20261216093900_yehja_grant_public_read
20261216110552_yehja_stock_decrement_trigger
20261216114855_yehja_hide_zero_price_products
20261217190656_stage_b_profile_fields
20261217192120_yehja_users_auth_user_id_uniq
20261217195829_create_email_logs_table
20261217233730_yehja_secrets_permissions
20261218001019_order_integrity_rls_and_rpcs
20261218001507_lock_down_public_grants
20261218001748_idempotency_index_and_audit_logs
20261218061316_abandoned_carts_and_review_photos
20261218061322_yehja_abandoned_carts_and_review_bucket
20261218083612_yehja_abandoned_cart_cron
```

تطبیق با workspace/artifact:

- هیچ‌کدام از این ۱۶ version file در `supabase/migrations/` یا `artifacts/staging-migrations-1-9-2026-12-30/` وجود ندارد (`find ... ABSENT` برای هر ۱۶). این mismatch نیست؛ baseline این ۱۶ migration خارج از repo است و باید ثابت/مستند نگه داشته شود.
- نسخهٔ live دقیقاً با baseline ثبت‌شده در `docs/STAGING_PROJECT_READINESS.md` و `list_migrations` قبلی هم‌نام است؛ هیچ version حذف/بازنویسی/repair نشده است.
- مد delta (#1..#10) در `schema_migrations`: تعداد `0`. هیچ delta ریپو روی Staging اعمال نشده.
- `schema_migrations` ستون‌های `version`, `statements`, `name`, `created_by`, `idempotency_key`, `rollback` دارد؛ **checksum مستقل canonical در این history ثبت نمی‌شود**. به همین دلیل byte-level comparison برای ۱۶ base ممکن نبود و `statements` هم عمداً خوانده/منتشر نشد. این مورد PASS نیست.

نتیجه تطبیق:

- **version/name:** PASS برای 16 base؛ هیچ تفاوت نام/count/order دیده نشد.
- **executability mismatch:** repo/artifact delta #1..#10 روی live history نیست؛ مورد انتظار است؛ برای Phase A باید مراحل dry-run بتواند دقیقاً #1,#2,#3,#5,#6,#7,#8,#9 را pending نشان دهد؛ هنوز انجام نشده.
- **checksum/content base:** BLOCKED/N/A — no independent checksum available; #10 و #4 هنوز حتی نباید دیده شوند.

## ۴. Backup

Backup تازه ساخته نشد و قابل اثبات نبود:

- permission dump/restore 2026-12-30 فقط برای همان پنجره و عمل restore بوده؛ ciphertext قدیمی (`prod.custom.gpg`) در filesystem نیست و طبق cleanup docs shred/پاک شده است.
- هیچ فایل DB credential در `/home/user/uploads` وجود ندارد؛ عمداً `gh-token.txt` استفاده یا چاپ نشد.
- در `/tmp` مسیر `/tmp/yehja-rehearsal-1798611313` یافته نشد.
- ایجاد secret/setting/password جدید برای backup مساوی تغییر محیط بوده و ممنوع بود.
- استفاده از Production به‌عنوان منبع/مقصد Backup مطلقاً اجرا نشد و مجاز نبود.

وضعیت recoverability: **BLOCKED**. هیچ تضمین خروج از failure mode با Backup تازه وجود ندارد.

Gate لازم قبل از هر پیشنهاد اجرای Phase A:

```text
pg_dump --format=custom --no-owner --no-privileges \
  --file=staging-phase-a-<timestamp>.dump <owner-provided staging connection>
sha256sum staging-phase-a-<timestamp>.dump > staging-phase-a-<timestamp>.dump.sha256
gpg --symmetric --cipher-algo AES256 staging-phase-a-<timestamp>.dump
sha256sum staging-phase-a-<timestamp>.dump.gpg > staging-phase-a-<timestamp>.dump.gpg.sha256
pg_restore --list staging-phase-a-<timestamp>.dump > staging-phase-a-<timestamp>.restore-manifest
# restore محرمانه در scratch disposable و V-gate: 17 جداول / RLS / 4 policy / 16 history / grants / row counts
```

فقط پس از `pg_restore --list` exit=0 و restore-rehearsal قابل تکرار می‌توان recoverability را PASS اعلام کرد.

## ۵. Dry-run Phase A

dry-run واقعی اجرا نشد:

- `supabase` روی PATH نصب نیست (`supabase: command not found`).
- استفادهٔ root `supabase/migrations/` ممنوع است چون `#4` و `#10` در آن‌اند.
- مسیر artifact مشخص شده و verifier آن را سالم می‌داند، ولی نصب CLI موقت/`npx` یا link جدید بدون permission صریح و بدون اثبات «عدم نوشتن» انجام نشد.
- connector هیچ ابزار read-only dry-run ندارد؛ فقط `create_migration` دارد که اعمال/apply است و **اصلاً صدا زده نشد**.
- بنابراین هیچ خروجی dry-run برای گزارش نیست و هر ادعای PASS برای dry-run کاذب خواهد بود.

وضعیت: **BLOCKED**.

حداقل dry-run ناکافی است؛ dry-run باید ثابت کند:

1. project linked = Staging (`cmxl…sib`)؛ Production نیست.
2. ورودی‌ها دقیقاً 8 فایل phase A هستند.
3. ترتیب دقیقاً #1,#2,#3,#5,#6,#7,#8,#9.
4. `#4`/`#10` هیچ‌جا دیده نمی‌شوند.
5. هیچ data/DDL/target mutation رخ نمی‌دهد؛ خروجی و policy/schema_migrations بعد از فرمان باید صفر diff باشد.

## ۶. Artifact verification

روی همین branch/HEAD `ec9a199`:

```text
python3 artifacts/staging-migrations-1-9-2026-12-30/verify-artifact.py
VERIFY-ARTIFACT: PASS — phase A has migrations 1-3,5-9; phase B holds migration 4; migration 10 is absent; no database was contacted.
```

```text
sha256sum -c .../SHA256SUMS
MANIFEST.json: OK
README.md: OK
all phase-a/phase-b SQL and verify-artifact.py: OK
```

`find` برای filename/marker Migration 10 هیچ خروجی نداد.

Phase A allowed list (فقط همین هشت):

| step | task # | file |
|---|---|---|
| 1 | 1 | `phase-a/migrations/20261227081555_place_order_transactional.sql` |
| 2 | 2 | `phase-a/migrations/20261227091500_cancel_order_transactional.sql` |
| 3 | 3 | `phase-a/migrations/20261227093000_support_tickets.sql` |
| 4 | 5 | `phase-a/migrations/20261227120000_coupon_admin_update_transactional.sql` |
| 5 | 6 | `phase-a/migrations/20261229110400_quote_coupon_phone_audience_fail_closed.sql` |
| 6 | 7 | `phase-a/migrations/20261229210000_coupon_check_rate_limit.sql` |
| 7 | 8 | `phase-a/migrations/20261229211000_ticket_append_reply.sql` |
| 8 | 9 | `phase-a/migrations/20261229212000_abandoned_cart_claim.sql` |

`phase-b/migrations/20261227094500_rls_tightening.sql` همچنان hold است؛ `20261230100000_abandoned_cart_coupon_issue_unique.sql` کاملاً خارج است.

## ۷. Pre/postcheckهای هشت Migration (مستند؛ اجرا نشده)

Backup و dry-run هر دو precheck سخت‌اند. پس از هر اعمال آینده، live DB باید دوباره inspect و با baseline این سند و artifact doc مقایسه شود.

| task | artifact | precheck | postcheck / اثبات |
|---|---|---|---|
| 1 | `phase-a/.../20261227081555_place_order_transactional.sql` | `orders=0` یا dup=0؛ legacy index present; place/quote absent؛ backup§۴ | composite index valid/unique; legacy غایب; place/quote present; service_role EXECUTE only; no row drift; history version 20261227081555 only |
| 2 | `phase-a/.../20261227091500_cancel_order_transactional.sql` | `yehja_cancel_order` غایب؛ orders/products snapshot | function exists; service_role only; no live order/stock mutation |
| 3 | `phase-a/.../20261227093000_support_tickets.sql` | tickets invalid=0؛ ticket_number unique؛ RLS true؛ row count | status_check + 2 indexes present; policies tickets=0; row count unchanged |
| 5 | `phase-a/.../20261227120000_coupon_admin_update_transactional.sql` | coupon usedCount/phoneCounts/usedByPhones sane; is_active present; function absent | function exists; invoker/empty path; service_role only; coupon row count/code unchanged |
| 6 | `phase-a/.../20261229110400_quote_coupon_phone_audience_fail_closed.sql` | #1 present; phone-audience corrupt=0; usage counters sane | quote definition fail-closed; service_role only; no rows changed |
| 7 | `phase-a/.../20261229210000_coupon_check_rate_limit.sql` | table/functions absent; ACL snapshot | table exists with RLS/zero policy; ACL service_role DML; RPC EXECUTE only service_role |
| 8 | `phase-a/.../20261229211000_ticket_append_reply.sql` | #3 applied; tickets rows/status recorded; function absent | function exists/invoker/empty path/service-only; tickets rows/replies unchanged |
| 9 | `phase-a/.../20261229212000_abandoned_cart_claim.sql` | claims absent; abandoned_carts exists; function absent | `claimed_by`/`claim_expires_at` nullable; partial index predicate درست؛ RPC service-only; rows unchanged |

این جدول فقط قرارداد postcheck است؛ هیچ postcheck live پس از apply اجرا نشده چون apply انجام نشده است.

## ۸. توقف روی اولین ناسازگاری

قبل از هر future apply، اگر یکی از این موارد رخ دهد: **STOP**.

- target ref غیر `cmxl…sib` یا هر touch Production؛
- artifact checksum/SHA/verifier FAIL یا file خارج phase A؛
- #4 یا #10 در phase A worktree/dry-run؛
- `migration list` ناسازگار یا remote جلوتر/عقب‌تر از انتظار؛
- هر delta version در live history که artifact آماده نکرده یا جز 8 مورد phase A نیست؛
- Backup encode/checksum/decrypt/restore rehearsal fail؛
- dry-run غیر از هشت version یا با پیام write؛
- هر SQL file متفاوت با SHA manifest؛
- any failure/warning منتهی به غیرقابل‌تکرار بودن عملیات؛
- هر گونه درخواست تغییر setting/secret/auth/storage یا deploy در حین gate.

rolback/forward-fix فقط پس از توقف و تصمیم جدای owner؛ هیچ خودکار-برگشت کورکورانه.

## ۹. جدول PASS/BLOCKED

| پیش‌نیاز | وضعیت | شاهد |
|---|---|---|
| identity Staging `cmxl…sib` | PASS | get_project؛eu-west-1؛ACTIVE_HEALTHY؛PROD remote حتی صدا نخورد |
| service health | PASS | all 8 services healthy |
| read-only schema/RLS/policy/ACL catalog | PASS | 17 tables, RLS 17/17, public index/constraint/policy aggregates recorded |
| delta objects preconditions (before phase A) | PASS | candidate delta objects/history #1..#10 absent; #4 hold file not in phase A |
| 16 base version/name reconciliation | PASS | list_migrations matches recorded baseline exactly |
| 16 base content/checksum reconciliation | **BLOCKED/N/A** | no standalone canonical checksum in history; base files absent; statements deliberately not exported |
| artifact verification | PASS | verify-artifact.py؛ SHA256SUMS؛ #10 absent |
| phase B/#10 exclusion from phase A | PASS | artifact lists/find/verifier |
| fresh encrypted backup | **BLOCKED** | no credentials/new setting allowed; old backup deleted |
| decrypt + restore rehearsal proof | **BLOCKED** | not executed; no dump available |
| independent phase A dry-run | **BLOCKED** | CLI absent/no safe read-only dry-run; output cannot be captured |
| admin-api staging health (for after phase A) | **NOT-DEPLOYED / INFO** | zero Edge Functions; required only after phase A and before phase B |
| owner execution authorization | **BLOCKED** | not requested/granted; no approval assumed |

## ۱۰. نتیجه برای مالک

این گزارش **آماده‌باش اجرا** ایجاد نمی‌کند. برای رساندن Phase A به «قابل درخواست مجوز» مالک باید دقیقاً یکی از این دو مسیر را تعیین کند:

1. فراهم کردن مسیر backup فقط‌خواندنی و owner-authorized بدون تغییر setting/secret (یا مجوز صریح برای ایجاد موقت credential در scope خارج Git)، همراه با restore rehearsal؛ سپس dry-run در disposable worktree فقط با هشت فایل؛ یا
2. اعلام رسمی اینکه backup/recovery برای این Staging در حال حاضر binding نیست و پذیرش صریح ریسک توسط owner (که این سند آن را توصیه نمی‌کند و بدون دستور کتبی قابل اتکا نیست).

تا وقتی مسیر ۱ کامل نشده، تصمیم صحیح این است: **Phase A متوقف؛ Migration 4/10 خارج؛ Production untouched.**
