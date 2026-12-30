# اجرای کنترل‌شدهٔ Migrationهای ۱ تا ۹ روی Staging — آماده‌سازی Artifact (بدون اجرا)

> **وضعیت قطعی:** آماده‌سازی مستند و artifact، فقط برای بازبینی و تأیید جداگانهٔ مالک. هیچ SQL/DDL/DML، migration، deploy، تغییر Auth/Secret/Storage/settings، یا عملیات Production در این مأموریت اجرا نشده است. Production در این مأموریت دست‌نخورده باقی ماند.
>
> **Migration 10 کاملاً خارج از محدوده است.** فایل `20261230100000_abandoned_cart_coupon_issue_unique.sql` در artifact نیست، در `MANIFEST.json` یا `apply_sequence` نیست، و هیچ مرحله‌ای از این سند آن را اصلاح، تست یا اجرا نمی‌کند.
>
> **هیچ تأیید owner فرض نشده است.** هر مرحلهٔ زیر تا وقتی مالک صریحاً مجوز ندهد متوقف است؛ backup و artifact verification جایگزین آن مجوز نیستند.

شماره‌گذاری migrationها در این سند همان ترتیب #1..#9 پیش‌تر در مأموریت استفاده‌شده است:

| task # | version | name |
|---|---|---|
| 1 | `20261227081555` | `place_order_transactional` |
| 2 | `20261227091500` | `cancel_order_transactional` |
| 3 | `20261227093000` | `support_tickets` |
| 4 | `20261227094500` | `rls_tightening` |
| 5 | `20261227120000` | `coupon_admin_update_transactional` |
| 6 | `20261229110400` | `quote_coupon_phone_audience_fail_closed` |
| 7 | `20261229210000` | `coupon_check_rate_limit` |
| 8 | `20261229211000` | `ticket_append_reply` |
| 9 | `20261229212000` | `abandoned_cart_claim` |

## ۰. خلاصهٔ وضعیت

این مأموریت فقط artifact مستقل و مستند زیر را تولید کرد:

- `artifacts/staging-migrations-1-9-2026-12-30/`
  - `phase-a/migrations/` — task #1، #2، #3، #5، #6، #7، #8، #9؛ پیش از deploy `admin-api`.
  - `phase-b/migrations/` — فقط task #4 (`20261227094500_rls_tightening.sql`)؛ پس از deploy و سلامت `admin-api` و با تأیید جدا.
  - `MANIFEST.json` — مسیرها، SHA-256، order اعمال، ممنوعیت #10، ممنوعیت `db push` کورکورانه/hand-`psql`، الزام تأیید owner.
  - `SHA256SUMS` — checksum هر نه SQL و فایل‌های artifact.
  - `verify-artifact.py` — verifier فقط‌خواندنی؛ هیچ دیتابیس/شبکه‌ای را وصل نمی‌کند.
  - `README.md` — دستورهای verify و مرز اجرا.

این artifact اجرایی نیست؛ در این مأموریت هیچ SQL اجرا نشده و هیچ dump/backup ساخته نشده است.

## ۱. اثبات exclusion و یکپارچگی Migration 10

ساخت artifact با کپی byte-for-byte از `supabase/migrations/` برای task #1..#9 انجام شد؛ هیچ SQL تغییر نکرد. Migration 10 عمداً کپی نشد.

برای اثبات exclusion، روی workspace:

```bash
art=artifacts/staging-migrations-1-9-2026-12-30
python3 "$art/verify-artifact.py"
(cd "$art" && sha256sum -c SHA256SUMS)
find "$art" -type f \( -name '*20261230100000*' -o -name '*abandoned_cart_coupon_issue_unique*' \) -print
python3 - <<'PY'
import json, pathlib
p=pathlib.Path('artifacts/staging-migrations-1-9-2026-12-30/MANIFEST.json')
m=json.loads(p.read_text(encoding='utf-8'))
assert m['migration_10_excluded'] is True
assert all('20261230100000' not in str(x) for x in m['apply_sequence'])
print('manifest: migration 10 excluded from files and apply_sequence')
PY
```

انتظار:

- `VERIFY-ARTIFACT: PASS — phase A has migrations 1-3,5-9; phase B holds migration 4; migration 10 is absent; no database was contacted.`
- همهٔ checksumها `OK`.
- `find` هیچ خروجی نمی‌دهد.
- verifier به‌صورت recursive دقیقاً ۹ فایل SQL را می‌پذیرد؛ مسیرها، bytes و SHA-256 را با manifest مقایسه می‌کند؛ filename/version/marker `yehja_coupons_abandoned_cart_issue_unique` را رد می‌کند؛ sequence را دقیقاً برابر phase A + phase B می‌داند؛ و `SHA256SUMS` را کنترل می‌کند.

اگر این خروجی‌ها با هم فرق کنند: **STOP**؛ artifact دوباره تولید شود و هیچ اعمالی انجام نشود.

## ۲. وضعیت baseline (شواهد read-only قبل از artifact؛ نه postcheck)

- Staging schema = پایهٔ real prod restored؛ `orders=0`؛ RLS روی هر ۱۷ جدول `yehja_*` فعال؛ grants به `PUBLIC` روی `yehja_*` =۰؛ `service_role` روی هر ۱۷ جدول عملیات لازم را دارد؛ anon/authenticated فقط `SELECT` روی catalog (`yehja_products` و `yehja_categories`) دارند.
- تاریخچهٔ migration =۱۶ نسخهٔ base؛ هیچ مد delta ریپو (#1..#10) روی Staging یا Production apply نشده است.
- `yehja_orders_idempotency_key_idx` موجود است؛ `yehja_orders_user_idempotency_key` و توابع delta غایب‌اند.
- `yehja_tickets`: ۰ ردیف؛ `ticket_number` موجود و unique؛ `status_check` و دو index تکمیلی از task #3 غایب‌اند.
- `yehja_coupons`/`yehja_misc`/`yehja_reviews`: هر سه RLS=true؛ policy عمومی برای coupons/misc وجود دارد؛ reviews policy ندارد؛ coupon audienceهای phone با corrupt count یافت نشد.
- `yehja_abandoned_carts.claimed_by` / `claim_expires_at` و `yehja_rate_limits` غایب‌اند.
- هیچ dump تازه‌ای در این مأموریت تولید نشده است. Backup قدیمی در sandbox غایب است؛ بنابراین هر اجرایی نیازمند backup تازه است.

## ۳. Artifact layout و ترتیب تأییدشده

| apply step | task # | version | phase | دلیل ترتیب |
|---|---|---|---|---|
| 1 | 1 | `20261227081555` | A | `yehja_quote_coupon` و composite partial index می‌سازد؛ باید قبل از #6 باشد |
| 2 | 2 | `20261227091500` | A | مستقل؛ همگام‌سازی منطق product/order؛ قبل از smoke مربوط به cancel |
| 3 | 3 | `20261227093000` | A | ساختار tickets را تثبیت می‌کند؛ باید قبل از #8 باشد |
| 4 | 5 | `20261227120000` | A | مستقل؛ مصرف coupon admin-api را تراکنشی می‌کند؛ قبل از deploy admin-api |
| 5 | 6 | `20261229110400` | A | #1 را `CREATE OR REPLACE` می‌کند؛ باید بعد از #1 باشد |
| 6 | 7 | `20261229210000` | A | مستقل؛ `coupon_check` برای admin-api |
| 7 | 8 | `20261229211000` | A | به tickets از #3 وابسته است؛ بعد از #3 |
| 8 | 9 | `20261229212000` | A | مستقل؛ `abandoned_cart_run` برای admin-api |
| 9 | 4 | `20261227094500` | **B** | تنها پس از deploy/health `admin-api`؛ همراه تأیید جدا |

ترتیب اجرایی phase A = task **1 → 2 → 3 → 5 → 6 → 7 → 8 → 9**. ترتیب phase B = فقط task **4**. ترتیب blanket filesystem `1 → … → 10` و هر شامل‌کردن #4 در phase A استفاده نمی‌شود.

الزامات:

- `#1 → #6` (#6 جایگزینی تابع #1 است).
- `#3 → #8` (#8 همان `yehja_tickets` تثبیت‌شدهٔ #3 را مصرف می‌کند).
- `phase A (#1,#2,#3,#5,#6,#7,#8,#9) → admin-api staging healthy → phase B (#4) → V-12`.
- هیچ یک از این‌ها به Migration 10 نیاز یا اجازه ندارند.

## ۴. وابستگی `admin-api` و #4

کد `admin-api` از همین branch برای coupon/check/ticket/cart/reviews استفاده می‌شود و باید دقیقاً با همان artifact به Staging برسد. چون Migration 10 وارد محدوده نیست، هیچ path runtime نباید بر آن تکیه کند.

اگر `admin-api` قبل از phase A deploy شود: `coupon_check` با `503` (fail-closed)، `ticket_reply`/`ticket_admin_reply` با `500`، و `abandoned_cart_run` بدون claim/send عمل می‌کنند. این‌ها data corruption نیستند، ولی سرویس آسیب‌دیده است. ترتیب ایمن: backup → verify artifact → phase A dry-run/apply → postcheck → deploy admin-api staging → health check و synthetic E2E غیرارسالی → phase B dry-run/apply #4 → V-12 staging.

**اگر admin-api healthy نشد: STOP.** #4 اعمال نمی‌شود و phase A هم به‌عنوان جبرانِ مشکل به #4 وصل نمی‌شود.

## ۵. backup تازه و روش اثبات recoverability

وجود یک فایل dump یا success message کافی نیست. پیش از هر apply، همهٔ این شرط‌ها لازم است:

1. **انتخاب owner-controlled target** — فقط Staging؛ Production هرگز مقصد نیست. `supabase status`/`migration list` باید project ref Staging را نشان دهد یا اپراتور آن را از outside Git تأیید کند.
2. **Backup تازه و مستقل** — ترجیحاً logical custom-format (`pg_dump 17.x --format=custom --no-owner --no-privileges`) از direct/session-pooler اتصال. dump در Git/artifact/worktree قرار نمی‌گیرد؛ با permission 600 و passphrase مستقل رمزگذاری می‌شود. Auth/Storage caveatها جدا ثبت شوند (schema/data auth در صورت scope، Storage objects جداگانه).
3. **checksum قبل و بعد از انتقال** — `sha256sum backup.dump >backup.dump.sha256`؛ byte count و mode ثبت؛ ciphertext و manifest دست‌نخورده به مقصد امن.
4. **فهرست و integrity** — `pg_restore --list backup.dump > restore.manifest`؛ exit=0. فهرست باید schema `public`، extensionها، tableهای app و (اگر scope داشت) auth را شامل باشد؛ فقط لیست کافی نیست.
5. **rehearsal بازیابی** — restore در scratch disposable (نه Staging/Production) انجام شود؛ سپس V-گیت‌های restore: تعداد 17 جدول `yehja_*`، RLS 17/17، 4 policy پایهٔ پیش از #4، migration history 16، products 594/categories 13 (یا هر snapshot reference همان backup)، orders/purge retention برابر source، grants PUBLIC=0 / anon فقط catalog / service_role DML کامل. scratch سپس shred/drop شود.
6. **نتیجه** — اگر checksum/integrity/restore rehearsal fail یا دسترس نباشد: backup «قابل بازیابی اثبات‌شده» نیست؛ مرحلهٔ ۶ آغاز نمی‌شود.

هیچ Restore آزمایشی در این مأموریت اجرا نشده است؛ این‌جا فقط gate تعریف شده است.

## ۶. فرم اجرای آینده — فقط در disposable worktree

هیچ دستور اجرایی تحت `supabase db push` از `/home/user/yehja` صادر نکنید؛ #10 در همین working tree فیزیکی است.

طرح future run (اجرا نشده):

```bash
sha=$(git rev-parse HEAD)    # همان SHA که artifact در آن commit/verify شده
git worktree add /tmp/yehja-stage-a-$sha $sha
# در worktree:
#   rm supabase/migrations/*.sql
#   cp art/phase-a/migrations/*.sql supabase/migrations/
#   supabase link --project-ref <staging-ref>   # فقط Staging؛ هرگز Production
#   supabase migration list --remote            # v3 syntax؛ برای v2 --linked
#   supabase db push --dry-run --remote
```

قواعد Stage A:

- dry-run دقیقاً باید task #1، #2، #3، #5، #6، #7، #8، #9 را به همین ترتیب نشان دهد.
- اگر Migration 4 یا 10 در phase A خشک‌اجرا دیده شد: **STOP**.
- از `psql -f` برای apply استفاده نکنید.
- از SQL Editor فقط با owner approval و همان هشت فایل استفاده کنید؛ سپس برای هر version اعمال‌شده `supabase migration repair <version> --status applied --remote` با تأیید صریح owner لازم است.
- اگر `migration list` ناسازگاری نشان داد یا remote جلوتر از local بود: **STOP**؛ هیچ push.

Phase A apply فقط با یکی از این دو مسیر ثبت‌شده می‌تواند انجام شود:

- **A. CLI/db push از disposable worktree** (توصیه‌شده برای history)، به‌شرط backup/verify/dry-run سبز؛
- **B. migration runner دستی/CI** که هر فایل را به ترتیب دقیقاً اجرا کند و متعاقباً `schema_migrations` را برای versionهای اعمال‌شده ثبت/راستی‌آزمایی کند؛ بدون ثبت history و artifact verification قابل قبول نیست.

Phase B (task #4) در disposable worktree جدا یا runner جدا با فقط `phase-b/migrations/20261227094500_rls_tightening.sql` انجام می‌شود؛ سپس dry-run باید فقط همین یک version را نشان دهد.

## ۷. تحلیل هر migration

«اثر روی data» یعنی effect روی rowهای زندهٔ Staging؛ DDL/catalog effects در ستون objectها آمده‌اند.

| task # | objectها/اثر ساختاری | اثر روی داده | پیش‌نیاز | precheck اختصاصی | postcheck / اثبات موفقیت | STOP / forward-fix |
|---|---|---|---|---|---|---|
| **1** | index `yehja_orders_user_idempotency_key`؛ `yehja_quote_coupon`؛ `yehja_place_order_transactional`؛ `yehja_decrement_stock()` امن‌سازی؛ REVOKE/GRANT سه legacy RPC؛ DROP کنترل‌شدهٔ `yehja_orders_idempotency_key_idx`؛ حذف تابع اشتباه `yehja_orders_decrement_stock()` | هیچ row backfill؛ فقط partial unique index، legacy index drop و آیندهٔ runtime consume | orders=0 یا dup=0؛ `yehja_products` موجود؛ legacy index definition دقیقاً expected؛ new names غایب؛ backup §5 | duplicate groups=0؛ structural index check (valid/unique/2 attrs/predicate)؛ orders/policies/grants snapshot | composite present/valid؛ legacy absent؛ place/quote present؛ invoker/empty path؛ `anon/authenticated/PUBLIC` EXECUTE=false؛ `service_role=true`؛ no row drift | duplicate, index mismatch, legacy remains ⇒ STOP؛ شکست قبل از DROP معمولاً transactional-safe؛ پس از apply ناقص: restore یا forward-fix با owner؛ هرگز legacy را روی duplicateهای cross-user rebuild نکنید. |
| **2** | `public.yehja_cancel_order(text)`؛ restock و status در یک تراکنش؛ EXECUTE service-only | هیچ migration-row write؛ هنگام استفاده future restock انجام می‌دهد | order table موجود؛ `yehja_cancel_order` غایب؛ orders snapshot | function absent؛ baseline orders/products aggregates | function exists؛ invoker/empty path؛ EXECUTE فقط service_role؛ no live order mutated | هر order/stock drift ⇒ STOP؛ code-only rollback = `DROP FUNCTION public.yehja_cancel_order(text)` بعد از revert مسیر cancel؛ data reversal ناخودکار نیست. |
| **3** | تثبیت `yehja_tickets` (IF NOT EXISTS)؛ ستون‌ها/CHECK/unique/2 index؛ RLS و drop public policies | هیچ row rewrite؛ فقط constraints/index/RLS | tickets invalid=0؛ `ticket_number` unique expected؛ RLS true؛ tickets count recorded | `status IN ('open','answered','closed')`؛ policies recorded؛ row count=0 | `status_check`, unique, `yehja_tickets_user_id_idx`, `yehja_tickets_created_at_idx` present؛ RLS true؛ public policies tickets=0؛ count unchanged | invalid status یا policy/create unexpected ⇒ STOP؛ DROP فقط constraint/index افزوده‌شده با owner؛ هرگز table/column drop؛ forward-fix ترجیح. |
| **4** | فقط RLS enable سه جدول `yehja_coupons`/`yehja_misc`/`yehja_reviews`؛ drop همه policyهای عمومی آن‌ها؛ comments | هیچ row change؛ coupon/misc/reviews مستقیم برای anon/auth deny؛ pathway admin-api باقی | **admin-api staging healthy**؛ مسیرهای `misc_get`/`store_info`/`reviews_list_public`/`review_submit` verified؛ owner signoff جدا برای phase B | RLS هر سه true؛ policies دقیقاً expected؛ products/categories public SELECT unchanged؛ health OK | policies هر سه =0؛ RLS=true؛ products/categories public policies پابرجا؛ catalog read OK؛ coupon/misc/reviews direct deny by RLS؛ reviews public فقط از مسیر admin-api masked | هر health/integration failure قبل از dry-run ⇒ STOP؛ re-enable فقط owner و محدود به coupons/misc؛ reviews هرگز توسط دلتا سیاست عمومی حذف‌نشده داشت تا بازگردانده شود؛ forward-fix مسیر admin-api ترجیح. |
| **5** | `public.yehja_admin_update_coupon(text,integer,jsonb)`؛ atomic row lock و CAS روی expected usage | هیچ data rewrite در migration؛ future admin updates | coupon usage corrupt count=0؛ `is_active` exists؛ function absent | coupon usage-counter sanity read-only؛ row count و codes recorded؛ function absent | function exists؛ invoker/empty path؛ service_role-only؛ row counts/codes unchanged؛ P0010/P0011/P0012/P0013/P0015 contract documented | corrupt یا row drift ⇒ STOP؛ rollback = `DROP FUNCTION public.yehja_admin_update_coupon(text,integer,jsonb)` بعد از revert admin-api؛ هیچ backfill دستی. |
| **6** | جایگزینی `yehja_quote_coupon`؛ phone-audience fail-closed؛ سخت‌گیری روی `usedCount/usedByPhoneCounts/usedByPhones` | هیچ row rewrite؛ فقط runtime decision future RPC | #1 applied؛ phone audience corrupt=0؛ usage counters sane | phone audience=0 یا validated؛ corrupt count=0؛ #1 function exists | fail-closed definition؛ EXECUTE service-only؛ expected quote behavior در synthetic test (با مجوز جدا)؛ orders/coupons unchanged | invalid phone-audience/counters ⇒ STOP؛ هیچ اصلاح دستی؛ forward-fix data/phone؛ fail-open فقط با owner restore؛ #10 غیرمربوط. |
| **7** | `public.yehja_rate_limits` + RLS + `yehja_rate_check_and_incr` + `yehja_rate_outcome`؛ no public policy | فقط جدول rate-limit (خالی)؛ no customer rows | tables/functions absent؛ RLS standard؛ admin-api behavior known | ACL/RLS snapshot؛ table/function absent؛ default ACL برای table جدید مشخص | table exists؛ RLS=true؛ public policies=0؛ SELECT/INSERT/UPDATE/DELETE برای service_role؛ EXECUTE دو RPC فقط service_role | ACL/RLS fail ⇒ STOP؛ rollback = drop دو RPC سپس table بعد از revert admin-api؛ no business data lost. |
| **8** | `public.yehja_ticket_append_reply(...)`؛ append atomic + clientRef dedup | هیچ row rewrite؛ future replies locked to row | #3 applied؛ tickets rows recorded؛ function absent | tickets status/count valid؛ clientRef contract reviewed | function exists؛ invoker/empty path؛ EXECUTE service-only؛ ticket rows/replies unchanged؛ P0020..P0023 documented | ticket drift ⇒ STOP؛ rollback = `DROP FUNCTION public.yehja_ticket_append_reply(text,text,text,boolean,text)` بعد از revert admin-api؛ ردیف‌ها دستی تغییر نکنند. |
| **9** | `public.yehja_abandoned_carts`: `claimed_by`, `claim_expires_at`; partial index `yehja_abandoned_carts_claim_idx`; `yehja_claim_abandoned_carts` | columns nullable؛ هیچ update؛ فقط schema/index | carts empty یا claims absent؛ abandoned_carts exists؛ function absent | claim values null/count=0؛ columns/index snapshot | two columns nullable؛ predicate دقیقاً `WHERE claimed_by IS NOT NULL`؛ function exists/invoker/path؛ EXECUTE service-only؛ counts unchanged | existing claims یا index error ⇒ STOP؛ rollback = drop function/index؛ columns فقط با owner/backup؛ ترجیح retain nullable columns. |

## ۸. backup/restore scope و بازیابی

Restore فقط وقتی استفاده شود که:

- owner دستور واضح دهد؛
- backup ثبت §5 rehearsed شده؛
- scope (public only vs public+auth+storage) مشخص؛
- پنجرهٔ زمان و از دست رفتن داده از آخرین backup مشخص؛
- پس از restore دوباره V-gate ساخته شود؛
- migrations 1–9 باید از صفر بازنگری و artifact دوباره verify شود.

بازیابی مرحله‌ای «نیمه‌کاره» قابل اتکا نیست. اگر هر مرحله شکست خورد، تصمیم پیش‌فرض متوقف‌کردن pipeline است، نه ادامه. برای هر مسیر restore:

1. از هر write جدید روی staging در طول عمل جلوگیری شود.
2. ارتباط با app/admin-api قطع/متوقف باشد تا app با restored DB mis-match نباشد.
3. scratch اثبات‌شده از همین dump استفاده شود.
4. post-restore شامل RLS/ACL/migration history/counts باشد.
5. هر تفاوت غیرقابل‌تفسیر ⇒ staging blocked؛ «احتمالاً خوب است» کافی نیست.

## ۹. STOP criteria per step

### Hard gates پیش از هر اجرای واقعی

- Artifact verifier FAIL.
- هر checksum/SHA256 mismatch.
- backup/restore rehearsal کامل نیست.
- target/ref نامعلوم یا Production.
- owner checklist امضا نشده.
- #4 یا Migration 10 در dry-run phase A دیده شود.
- SQL غیر artifact یا hash تغییر یافته.

### Stop on first failure هر مرحله

| step/migration | immediate STOP |
|---|---|
| Stage 0 | backup/restore/artifact/target/checklist fail |
| phase A #1 | duplicate groups؛ composite validation؛ legacy drop؛ ACL differential |
| phase A #2 | unexpected order/stock/cancel mutation |
| phase A #3 | invalid status؛ tickets policy leak؛ row drift |
| phase A #5 | corrupt usage counters؛ coupon row drift |
| phase A #6 | invalid phone audience یا corrupt counters |
| phase A #7 | RLS/ACL failure |
| phase A #8 | tickets closed/corrupt expectations؛ ticket drift |
| phase A #9 | non-null claims یا cart drift؛ index error |
| after phase A / before phase B | admin-api health fail؛ outbound SMS/email unapproved |
| phase B #4 | admin-api unhealthy؛ dry-run extra version؛ catalog policy loss |
| هر نقض env/secret/Auth/main/PR rule | توقف کامل |

در failure: هیچ retry کورکورانه؛ هیچ migration بعدی؛ هیچ workaround. مالک دلیل را بررسی می‌کند؛ forward-fix یا restore فقط با دستور جدا.

## ۱۰. Migration 10 — حتی مشاهده در dry-run ممنوع

- Artifact شامل آن نیست.
- Disposable worktree phase A شامل آن نیست.
- phase-b artifact شامل آن نیست.
- source `supabase/migrations/` همچنان فیزیکی شامل #10 است؛ بنابراین هر root-level command که همهٔ SQLها را انتخاب کند آلوده است و ممنوع.
- dry-run هر مرحله باید output را fingerprint کند؛ هر mention #10 ⇒ کل عملیات fail.
- حتی "just dry-run #10 to see" مجاز نیست.
- هیچ precheck `issuedCartId=0` در این سند یا این artifact انجام نشده و هیچ اجرای Migration 10 مجاز نیست؛ اگر مالک در آینده بخواهد، آن mission مستقل است و این artifact اجازه‌اش را نمی‌دهد.

## ۱۱. owner approval checklist — هیچ مورد مفروض نیست

مالک باید هر مورد را جداگانه و کتبی تأیید کند:

- [ ] این شاخه و commit SHA حاوی artifact بررسی شد؛ `verify-artifact.py` و `sha256sum -c SHA256SUMS` روی همین SHA اجرا شد.
- [ ] backup تازهٔ Staging با checksum و restore rehearsal در scratch اثبات شد؛ نتایج gate (17 tables / 16 history / 4 policies / RLS / grants) دیده شد.
- [ ] target صریحاً Staging تعیین شد؛ Production تاچ نمی‌شود؛ disposable worktree/artifact پذیرفته شد.
- [ ] phase A فقط هشت فایل task #1,#2,#3,#5,#6,#7,#8,#9 را اجرا می‌کند؛ Migration 4/10 در phase A حضور ندارند؛ dry-run دقیقاً همان هشت version را نشان داد.
- [ ] migration runner/CI یا SQL Editor/CLI path مشخص شد و history bookkeeping پذیرفته شد؛ هیچ `psql` کورکورانه نیست.
- [ ] پس از phase A، postchecks سبز و ticket/coupon/cart behavior بررسی شد؛ هیچ outbound واقعی بدون sandbox/kill switch.
- [ ] deploy `admin-api` staging با همان commit/branch انجام و health=`{ok:true,service:'yehja-admin-api'}` تأیید شد.
- [ ] phase B dry-run دقیقاً #4 را نشان داد؛ Migration 10 حضور ندارد؛ owner تأیید جدا برای #4 داد.
- [ ] پس از #4، V-12 با anon key و route masking بررسی شد؛ regression در catalog read ممنوع.
- [ ] rollback plan و named decision-maker برای failure مشخص است؛ forward-fix فقط با review.
- [ ] Migration 10 همچنان از این مسیر خارج است و هیچ دستور contain یا mention نمی‌شود.

## ۱۲. وضعیت نهایی این مأموریت

**آماده برای owner review = بله، فقط به‌عنوان artifact و مستند.** آماده برای اجرا = **خیر**. آماده برای production = **خیر**. Migration 10 = **غایب و ممنوع**.

انجام‌شده در این مأموریت: ساخت artifact، manifest/checksum و verifier، مستندسازی تحلیل #1..#9، ترتیب #1/#3 coupling، backup/restore criteria، STOP gates، owner checklist.

انجام‌نشده/مجاز نیست: apply هیچ migration؛ deploy؛ تغییر env/secret/Auth؛ backup اجرا؛ Production access؛ build/runtime E2E؛ merge؛ تغییر main؛ Migration 10.

اگر هر یک از خروجی‌های §۱ تغییر کرده باشد، این نتیجه اعتبار ندارد و اجرا متوقف می‌شود.
