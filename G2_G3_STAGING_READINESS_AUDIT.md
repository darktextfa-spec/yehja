# G2 + G3 — ممیزی Migrationها و آمادگی Staging برای انتشار فروشگاه یه‌جا

> نوع سند: **ممیزی و آماده‌سازی فقط‌خواندنی** — هیچ Migration، Deploy، تغییر Production، مرج PR یا تغییری روی هیچ دیتابیس‌ای اجرا نشده است.
> شاخهٔ ممیزی: `fix/coupon-production-parity` @ **`3d2bc41c1cf3b9bc4978f6a4141093c46ccfac7b`** (محلی == remote == سر PR #3)
> Base: `main` @ `3bd97e17395e06d895510473529a39b747294364` (بدون تغییر؛ هرگز touch نشده)
> ریپوی PR: https://github.com/darktextfa-spec/yehja/pull/3 — در زمان نگارش: **OPEN، unmerged**
> زمان و شواهد زمان‌سنج: تاریخ سیستم و لاگ‌های GitHub Actions/ npm حاضر در این سشن (`2026-12-29T17:53Z` تا `2026-12-29T18:37Z`؛ Asia/Tehran ≈ 2026-12-29T22:2x). هیچ ساعت محلی دیگری مبنا نیست.
> Refهای پروژه‌ها فقط به‌شکل **ماسک‌شده** نوشته می‌شوند: پروداکشن `mxok…cxt` · پروژهٔ دوم `cmxl…sib`. هیچ secret/کلید/توکن/JWT/Passwordی در این گزارش نیست.

---

## ۱. چکیدهٔ مدیریتی (Executive Summary)

- **هیچ چیزی روی هیچ دیتابیس واقعی اجرا نشد** — نه Migration، نه `db push` (حتی dry-run)، نه SQL تغییردهنده، نه `link`، نه deploy. **صفر کوئری SQL** علیه هر پروژه‌ای اجرا شد؛ تنها `list_projects`/`get_project` (metadata فقط‌خواندنی) انجام شد.
- **هویت Staging تأیید نشد.** تنها پروژه‌های موجود: (۱) `mxok…cxt` — طبق اسناد ردیابی‌شدهٔ همین ریپو **پروداکشن زندهٔ yehja.ir** است؛ لمس آن در این مأموریت صراحتاً ممنوع است. (۲) `cmxl…sib` «Yehja-new» — eu-west-1، **INACTIVE و بدون هیچ سرویس فعالی** (پاسخ مستقیم get_project_health: «No active services for this project») و **هیچ ارجاعی در کل تاریخچهٔ tracked ریپو/Runbook ندارد**؛ استیج بودن آن اثبات‌ناپذیر و استفاده‌ناپذیر است (و restore/فعال‌سازی آن خارج از اختیار و خارج از این مأموریت است).
- **G2 (آمادگی ممیزی Migration): بخش ایستا = کامل و سالم؛ ولی G2 بسته نمی‌شود → BLOCKED.** وضعیت remote/تاریخچهٔ ثبت‌شده و dry-run قابل اجرا نبود.
- **G3 (پیش‌checkهای واقعی روی Staging): صفر مورد اجرا شد → BLOCKED.** شمارش تکراری `issuedCartId` (گیت migration ۱۰) **نامعلوم** است و migration ۱۰ تا ثبت آن = ممنوع.
- خطر ساختاری کشف‌شده: **پایهٔ اسکیمای پروداکشن در این ریپو نیست** (Runbook §2 از «۱۶ migration تا ۱۸ دسامبر» خبر می‌دهد؛ این شاخه hanya deltas را دارد). در نتیجه حتی با یک پروژهٔ تازه هم `db push` مستقیم **شکست می‌خورد**؛ Staging باید **clone/restore پروداکشن** باشد — پیش‌نیازی که امروز وجود ندارد.
- **برای بستن G2/G3 مالک باید (به‌ترتیب) بدهد/تأیید کند:** (۱) پروژهٔ Staging واقعی (clone پروداکشن) و فعال‌سازی آن؛ (۲) اثبات backup قابل بازیابی + یک restore آزمایشی؛ (۳) دسترسی CLI/link فقط‌خواندنی یا تأیید اجرای پیش‌checkها توسط مالک؛ (۴) ثبت نتیجهٔ migration ۱۰ (۰ ردیف) پیش از هر اعمالی.
- این گزارش **مجوز merge/deploy/migration صادر نمی‌کند** و هیچ قدمی از آن قابل برداشتن بدون دستور مستقل مالک نیست.

## ۲. راستی‌آزمایی Git / PR / CI

| مورد | مقدار (شواهد) |
|---|---|
| local HEAD | `3d2bc41c1cf3b9bc4978f6a4141093c46ccfac7b` == `origin/fix/coupon-production-parity` (fetch دوباره، این سشن) |
| branch | `fix/coupon-production-parity` (تنها شاخهٔ فعال locale) |
| `origin/main` | `3bd97e17395e06d895510473529a39b747294364` — **بدون تغییر**؛ merge-base همچنان همان |
| tracked modifications | **۰**؛ working tree فقط untracked دارد (artifactهای AUDIT/PHASE_*، `.github/workflows/ci.yml`، `deno.lock`، `scripts/.test-dist/`، `phase02-readiness/` …) — هرگز stage/commit نشده‌اند |
| PR #3 | **OPEN، unmerged**، head=`3d2bc41`، base=`3bd97e1…` (API زنده، این سشن) |
| G1 CI روی همین SHA | run `52587398406` — **success**؛ گام‌به‌گام ۱۶/۱۶ سبز (شامل `npm ci`، `npm test` 393/0، admin-api 282/0، `test:coupon-audience` PASS، `tsc`، `build`، harnesses Embedded-PG). جزئیات: `PR3_FINAL_GATE_AUDIT.md` و §۱۰ گزارش G1 |
| Secretها در diff شاخه | اسکن کل ۵۰+۱ فایل (PR + کامیت G1): بدون JWT/`sb_secret_`/`sk-`/کلید خصوصی/`AKIA`؛ `.env.example` فقط placeholder |
| Bundle (build پیشین) | ۰ literal JWT، ۰ ref واقعی؛ `sb_secret_`/`service_role` صرفاً به‌عنوان الگوی validator |

## ۳. تأیید هویت Staging (Staging Identity Verification)

روش: استعلام metadata فقط‌خواندنی از خود کانکتور (`list_projects`) — **بدون تماس با دیتابیس و بدون secret**.

| پروژه | Ref (ماسک‌شده) | Region | وضعیت | نسخهٔ PG | created_at | اسناد/هویت |
|---|---|---|---|---|---|---|
| «yehja Project» | `mxok…cxt` | us-east-2 | ACTIVE_HEALTHY | 17.12.0.002 | 2026-12-08 | **PRODUCTION** — با site زندهٔ yehja.ir در `AUDIT.md`، `HANDOVER.md`، گزارش Runbook §2 و چند طرح فاز ۰۱ (مثلاً «FATAL: production ref — هرگز») صریحاً تولیدی معرفی شده است. **صفر تماس در این مأموریت.** |
| «Yehja-new» | `cmxl…sib` | eu-west-1 | **INACTIVE / بدون سرویس فعال** (get_project_health ⇒ «No active services»؛ هیچ restore/activationای انجام نشد) | 17.12.0.009 | 2026-12-16 | **همان‌طور که هست ناشناخته.** صفر ارجاع در کل whitespaceهای tracked ریپو (`git grep cmxl…sib` ⇒ count=0) و صفر ارجاع در Runbook/docs. وجودش به‌تنهایی استیج بودنش را اثبات نمی‌کند. |

**نتیجهٔ هویت:** هیچ مقصد استیجِ **تأییدشده‌ای** وجود ندارد. طبق قواعد همین مأموریت («اگر نتوانستی Staging را از Production تفکیک کنی، تمام Queryهای متصل به دیتابیس را متوقف کن») **هیچ SQLای اجرا نشد**؛ نه روی `mxok…cxt` (پروداکشن — ممنوع) و نه روی `cmxl…sib` (هویت نامعلوم/غیرقابل استفاده).

**ابزارها:**
- Supabase CLI: نصب‌شدهٔ سراسری **نیست**؛ `npx supabase --version` ⇒ **v3.8.0** (فقط بررسی نسخه؛ هیچ `link`/`migration list`/`db push` حتی dry-run انجام نشد).
- Runbook صراحتاً از «CLI با نسخهٔ معلوم توسط مالک» می‌خواهد (§۳-۲) — نسخهٔ عملیاتی مالک نامعلوم است.
- کانکتور Supabase: فقط خواندن metadata استفاده شد؛ `execute_query`، `list_migrations`، `list_secrets` و `list_edge_functions` عمداً **فراخوانی نشدند** (§۶).

**چه چیزی کم است تا هویت/امکان استیج‌سازی برقرار شود** (دقیقاً): (۱) تأیید مکتوب مالک که کدام پروژه استیج است (یا دستور ساخت یکی به‌صورت clone از پروداکشن)؛ (۲) فعال/آماده بودن آن (امروز `cmxl…sib` هیچ سرویس فعالی ندارد)؛ (۳) ref تأییدشده + دستور اتصال read-only (CLI `link` یا دسترسی psql مستقیم با پسورد دیتابیس — **نه** service_role)؛ (۴) backup قابل بازیابیِ اثبات‌شده + یک restore آزمایشی روی همین مقصد (§۱۵).

## ۴. فهرست Migrationها (Migration Inventory)

همهٔ فایل‌های `supabase/migrations/` (۱۰ فایل، ۱۹۱۷ خط) — هیچ‌کدام تا امروز روی هیچ مقصد واقعی اجرا نشده‌اند (طبق خود فایل‌ها + Runbook §۲/§۴؛ راستی‌آزمایی مستقل روی مقصد واقعی انجام‌نشدنی بود و همین‌جا **BLOCKED** اعلام می‌شود).

| # | فایل (timestamp) | هدف و اثر واقعی | اشیای درگیر | تغییرات Schema / RLS / Function / Index | وابستگی | اجرای مجدد | قفل/اختلال | Rollback/بازیابی | پیش‌شرط داده‌ای | اثر بر دادهٔ موجود | اثر بر Frontend/Edge |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `20261227081555_place_order_transactional.sql` (772 خط) | RPC تراکنشی ثبت سفارش COD: advisory lock (user,idempotencyKey) + dedup + `FOR UPDATE` روی محصولات + اعتبارسنجی/کسر موجودی + مصرف کوپن اتمیک + درج سفارش؛ ایندکس یکتای جزئی `(user_id, data->>'idempotencyKey')` فقط روی ردیف‌های دارای کلید؛ حذف فقط-پس‌از-اعتبارسنجیِ ایندکس legacy `yehja_orders_idempotency_key_idx`؛ سخت‌سازی امنیتی تابع legacy `yehja_decrement_stock()` (DEFINER + `search_path=''` + REVOKE)؛ حذف تابع اشتباه `yehja_orders_decrement_stock()`؛ REVOKE عمومی از RPCها و GRANT فقط `service_role` | `yehja_orders`، `yehja_products`، `yehja_coupons`، تابع `yehja_quote_coupon`، `yehja_place_order_transactional` | Schema: ایندکس یکتا؛ Function×۳؛ REVOKE/GRANT | هیچ (اولین deltas شاخه) | بله (IF EXISTS / OR REPLACE + پیش‌abort) | قفل rows روی `yehja_products`/`yehja_coupons` فقط حین تراکنش؛ CREATE UNIQUE INDEX روی جدول بزرگ می‌تواند time/lock ببرد | نیازمند بازسازی ایندکس legacy اگر rollback لازم شد؛ دادهٔ دارای تکرار غیرقابل‌rollback بدون پاکسازی دستی (ممنوع بدون مالک) | **صفر ردیف تکراری** `(user_id, idempotencyKey)` — در غیر این صورت مرحلهٔ ۱ abort (بدون تغییر) | حذف legacy index؛ به‌روزرسانی شمارنده‌های مصرف کوپن (`usedCount` + `usedByPhoneCounts`)؛ رکورد ندارد | بدون تغییر مسیر مستقیمِ Frontend (سفارش فقط از `admin-api`)؛ Edge باید بعد از این migration (و ۷–۹) deploy شود |
| 2 | `20261227091500_cancel_order_transactional.sql` (118) | `yehja_cancel_order`: کنسل اتمیک (قفل محصولات به ترتیب id + برگشت موجودی + CAS روی status) | `yehja_orders`، `yehja_products` | Function×۱؛ REVOKE/GRANT | نیازمند #1 (همان الگوی claim/lock؛ منطقاً مستقل ولی جفتِ مسیر order) | بله | قفل rows محصولات هنگام کنسل | Forward-fix؛ rollback = drop function | سفارش‌ها با `status` معتبر (مستقیماً بررسی نمی‌شود؛ تابع fail-closed با P0006/P0007/P0004/P0009/P0005) | تغییر `status` سفارش فقط با ادعای claim | مسیر کنسل در `admin-api` به آن تکیه دارد |
| 3 | `20261227093000_support_tickets.sql` (68) | جدول `yehja_tickets` (IF NOT EXISTS) + افزودنی ستون‌ها؛ پیش‌abort روی `status ∉ (open,answered,closed)`؛ افزودن CHECK `yehja_tickets_status_check`؛ ایندکس‌های `user_id`/`created_at DESC`/unique `ticket_number`؛ **DROP ALL policyهای** `yehja_tickets` + ENABLE RLS | `yehja_tickets` | Table + 3 Index + CHECK + RLS + Policy×(*) | هیچ (مستقل) | بله | DDL کوتاه؛ قفل کوتاه schema | Forward-fix؛ drop policyها برگشت‌پذیر با ساخت مجدد دستی (مالک) | **صفر تیکت با status نامعتبر** — وگرنه abort | RLS روی جدول؛ ستون‌های جدید با DEFAULT | مسیر تیکت در `admin-api` مستقیماً به آن تکیه دارد |
| 4 | `20261227094500_rls_tightening.sql` (51) | **بستن enumeration/درج غیرمجاز:** ENABLE RLS روی `yehja_coupons`، `yehja_misc`، `yehja_reviews` + **DROP ALL policyهای عمومی** روی همان سه جدول؛ تأیید post-state با `pg_policies`/`pg_class` | `yehja_coupons`، `yehja_misc`، `yehja_reviews` | RLS + Policy×(همهٔ موجود) | پس از #1–3 توصیه نمی‌شود تقدم/تأخر اجباری داشته باشد؛ مستقل | بله (DO-block/IF EXISTS) | هیچ؛ DDL کوتاه | Forward-fix فقط؛ ساخت مجدد policyها دستی (مالک) | هیچ‌کدام؛ ولی **فرانت باید دیگر مستقیم نخواند** — در این ریپو تأیید شد: فقط `yehja_products`/`yehja_categories` با `.from()` | هیچ داده‌ای حذف/بازنویسی نمی‌شود؛ دسترسی anon/authenticated قطع می‌شود؛ `service_role` (BYPASSRLS) بدون تغییر | Frontend: فقط products/categories می‌خواند ⇒ سالم؛ coupon/review/misc از `admin-api` می‌روند ⇒ سالم؛ ریویو و کوپن‌های enumerable بسته می‌شوند |
| 5 | `20261227120000_coupon_admin_update_transactional.sql` (249) | `yehja_admin_update_coupon(text, integer, jsonb)`: قفل ردیف کوپن (`FOR UPDATE`) + merge اعتبارسنجی‌شده + `p_expected_used_count` اختیاری (CAS اختیاری)؛ REVOKE/GRANT فقط service_role | `yehja_coupons` | Function×۱؛ REVOKE/GRANT | بعد از #1 توصیه (همان جدول/داده) | بله | قفل ردیف کوپن فقط حین تراکنش | Forward-fix؛ drop function | دادهٔ کوپن خراب می‌تواند UPDATE را fail-closed کند (مورد انتظار) | بروزرسانی `data` کوپن‌ها فقط با مسیر جدید (PATCH قدیمی باید منسوخ شود — کد admin-api دیگر از RPC استفاده می‌کند) | admin-api: مسیر مدیریت کوپن روی RPC می‌رود؛ fallback مستقیم ندارد |
| 6 | `20261229110400_quote_coupon_phone_audience_fail_closed.sql` (272) | AUDIT-01: `yehja_quote_coupon` با **fail-closed audience**: `audience` فقط `all|new|phone` (غیرstring/ناشناخته ⇒ رد)؛ در `phone`: `phones` باید آرایهٔ غیرخالی با **همهٔ اعضا رشتهٔ canonical `^09[0-9]{9}$`** و عضویت دقیق شمارهٔ کاربر؛ در غیر این صورت کوپن «قابل‌مصرف» نیست؛ REVOKE/GRANT | `yehja_coupons` | Function×۱ (OR REPLACE)؛ REVOKE/GRANT | بعد از #1 (همان تابع را جایگزین می‌کند) | بله | هیچ | Forward-fix؛ برگشت به تعریف #1 ممکن ولی غلط (امنیت کمتر) — انجام نشود | هیچ؛ اما کوپن‌های phone-audience با `phones` خراب/مفقود/خالی **پس از اعمال دیگر قابل‌مصرف نیستند** (هدف همین است)؛ پیش‌بررسی ب-۵/ب-۶ برای **دانستن** لازم است | هیچ داده‌ای حذف/بازنویسی نمی‌شود | کد `admin-api` هم همین منطق را TS دارد (هم‌راستایی SQL↔TS)؛ deploy جداگانهٔ Function هم لازم است |
| 7 | `20261229210000_coupon_check_rate_limit.sql` (137) | AUDIT-02: جدول جدید `yehja_rate_limits` (key PK, window, counters) + `yehja_rate_check_and_incr` (پنجرهٔ ثابت + شمارش اتمیک زیر FOR UPDATE) + `yehja_rate_outcome` (موفقیت ⇒ صفر؛ شکست +۱؛ رسیدن به سقف ⇒ قفل زمانی)؛ هر دو INVOKER + GRANT فقط service_role؛ `CREATE TABLE IF NOT EXISTS` | `yehja_rate_limits` (جدید) | Table + Function×۲؛ REVOKE/GRANT | هیچ | بله | INSERT/UPDATE روی جدول جدید؛ بدون قفل روی جداول عملیاتی | rollback = DROP FUNCTION/TABLE (مالک؛ فقط اگر خالی شد) | هیچ | RLS روی جدول جدید | `coupon_check` در `admin-api` به آن تکیه دارد؛ بدون #7 ⇒ ۵۰۳ fail-closed (بدون data leak) |
| 8 | `20261229211000_ticket_append_reply.sql` (120) | AUDIT-03: `yehja_ticket_append_reply(text, text, text, boolean, text)` — append پاسخ به `data.replies` زیر `SELECT … FOR UPDATE`؛ errcodeهای `22023/P0020/P0021/P0022/P0023`؛ dedup با `clientRef` (`^[A-Za-z0-9_-]{1,64}$`)؛ اعتبارسنجی body (۱..۵۰۰۰)؛ `status`: user⇒`open`، admin⇒`answered`؛ REVOKE/GRANT | `yehja_tickets` | Function×۱؛ REVOKE/GRANT | بعد از #3 | بله | قفل ردیف تیکت فقط حین تراکنش | rollback = drop function؛ جدول دست‌نخورده | تیکت با `data` خراب (replies) ⇒ P0023، ردیف دست‌نخورده | `data.replies`/`status` تیکت‌ها فقط از مسیر RPC | `ticket_reply`/`ticket_admin_reply` به آن تکیه دارند؛ بدون #8 ⇒ ۵۰۰ fail-closed |
| 9 | `20261229212000_abandoned_cart_claim.sql` (100) | AUDIT-04: جدول `yehja_abandoned_carts` (IF NOT EXISTS؛ فقط برای دیتابیس تازه) + `claimed_by`/`claim_expires_at` + ایندکس partial claim؛ `yehja_claim_abandoned_carts(p_worker, p_limit, p_ttl_seconds, p_ids[])` — claim اتمیک `FOR UPDATE SKIP LOCKED` + TTL؛ eligibility (status=active، item_count>0، notify_count<3، last_seen_at>۲h، notified_at ≥۷d یا NULL) داخل تابع؛ REVOKE/GRANT | `yehja_abandoned_carts` | Table(IF NOT EXISTS)+۲ Column+Index+Function؛ REVOKE/GRANT | هیچ (رویمقصد زنده جدول موجود است) | بله | قفل rows سبد فقط حین claim | rollback = drop function (ستون‌ها بی‌اثر می‌مانند) یا DROP COLUMN دستی (مالک) | جدول موجود + ستون‌های claim (یا نبودشان — افزوده می‌شوند) | ستون‌های جدید سبدها؛ `claimed_by` موقتی | `abandoned_cart_run` به آن تکیه دارد؛ بدون #9 ⇒ صفر سبد پردازش (fail-closed) |
| 10 | `20261230100000_abandoned_cart_coupon_issue_unique.sql` (30) | **AUDIT-04 نهایی:** partial UNIQUE INDEX `yehja_coupons_abandoned_cart_issue_unique` روی `(data->>'issuedCartId')` فقط برای `issuedFor='abandoned_cart'` با `issuedCartId` غیر-NULL؛ اعمال دوبارهٔ migration ⇒ no-op؛ rollback = `DROP INDEX` | `yehja_coupons` | Index×۱ | پس از #9 (و پس از وجود دادهٔ coupon رهاشده) | بله | `CREATE UNIQUE INDEX` قفل کوتاه schema؛ جدول کوپن را نمی‌نویسد | `DROP INDEX IF EXISTS` (Runbook §۶الف/§۹)؛ هیچ داده‌ای تغییر نمی‌کند | **صفر ردیف تکراری `issuedCartId`** — کوئری بخش ۶الف؛ هر ردیف ⇒ **STOP** | بدون تغییر داده؛ صدور تکراری در لایهٔ برنامه نیز غیرممکن می‌شود | رفتار Edge: بدون تغییر API؛ ایمنی لایهٔ داده |

**جمع‌بندی فهرست:** ۱۰ migration، همگی `IF EXISTS`/`OR REPLACE`-محور؛ **هیچ‌کدام دادهٔ کاربر را حذف/بازنویسی نمی‌کند** (فقط #1 ایندکس legacy را حذف و #3/#4 policyهای عمومی را حذف می‌کنند — به‌عمد، برای امنیت).

### نکتهٔ ساختاری بحرانی
Runbook §2 (گزارش مالک): **۱۶ migration** روی پروداکشن تا ~۱۸ دسامبر اعمال شده — فایل‌های آن‌ها **در این ریپو نیستند**. در نتیجه:
- این ۱۰ فایل فقط «deltas» هستند؛ اسکیمای پایهٔ (`yehja_orders`، `yehja_coupons`، `yehja_products`، `yehja_carts`/`yehja_abandoned_carts`، `yehja_secrets?` …) در git موجود نیست.
- حتی یک پروژهٔ Supabase **تازه و خالی** با این شاخه قابل ساختن نیست؛ `db push` در مقصد خالی در همان migration شمارهٔ ۱ (روی نبودن `yehja_orders`) شکست می‌خورد.
- بنابراین Staging صرفاً باید **clone/restore از پروداکشن** باشد (یا dump پایهٔ معادل)؛ این پیش‌نیاز در Runbook §3 (backup/restore) آمده ولی صریح در یک جمله گفته نشده — **B2 (§۱۷)**.

## ۵. تحلیل وابستگی‌ها (Dependency Analysis)

ترتیب اعمال (Runbook §4 — با این شاخه سازگار): **1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10**.

- **#6 بعد از #1** الزامی است (همان تابع `yehja_quote_coupon` را `CREATE OR REPLACE` می‌کند؛ تقدم #6 ⇒ #1 تعریفش را بازنویسی می‌کند و fail-closed از دست می‌رود).
- **#8 بعد از #3** الزامی است (به ستون‌های `ticket_number`/`status` و CHECK تکیه دارد).
- **#10 بعد از #9** (و بعد از صفر شدن تکراری‌ها) — و هرگز قبل از اجرای کوئری ۶الف.
- **#5 بعد از #1** توصیه (همان جدول/داده) — ولی از نظر SYNTAX مستقل است.
- **#2/#4/#7/#9** مستقل‌اند؛ #4 بهتر است نزدیک به استقرار نهایی باشد (بستن enumeration تزریق نشده توسط مسیرهای دیگر).
- **Idempotency قفل‌ها:** فقط ردیفِ تراکنش (FOR UPDATE / SKIP LOCKED)؛ هیچ migration کل جدول را قفل نمی‌کند؛ `CREATE INDEX` روی ایندکس‌های جدید (`yehja_orders_user_idempotency_key`، `yehja_abandoned_carts_claim_idx`، unique #10) قفل نوشتنی کوتاه دارد.
- **idempotency کل migrationها:** همه idempotent طراحی شده‌اند؛ migration ۱ با **پیش‌abort** (تکراری‌ها ⇒ no-change) و **اعتبارسنجی ساختاری دقیق** پیش از حذف legacy index؛ migration ۳ پیش‌abort روی status نامعتبر؛ migration ۱۰ نیازمند ۰ تکراری بیرونی.
- **تداخل ترتیبی با deploy تابع:** اگر `admin-api` **قبل از** migrationهای ۷–۹ deploy شود: `coupon_check` ⇒ ۵۰۳، `ticket_reply`/`ticket_admin_reply` ⇒ ۵۰۰، `abandoned_cart_run` ⇒ صفر سبد — یعنی fail-closed بدون فساد داده؛ ولی ترتیب امن همان Runbook §4 است: **اول migrationها، دعوت‌شدهٔ تابع پس از آن**؛ migration ۱۰ مستقل است (فقط پس از کوئری ۶الف).
- تطبیق timestampها با وابستگی‌ها: ترتیب نام‌گذاری (۰۸۱۵۵۵ < ۰۹۱۵۰۰ < ۰۹۳۰۰۰ < ۰۹۴۵۰۰ < ۱۲۱۲۰۰۰ < ۲۹۱۱۰۴۰۰ < ۲۹۲۱۰۰۰۰ < ۲۹۲۱۱۰۰۰ < ۲۹۲۱۲000 < ۳۰۱۰۰۰۰۰) با زنجیرهٔ وابستگی سازگار است.
- اعتبارسنجی محلی (فقطEmbedded-PG دورریختنی، بدون ارتباط با هیچ پروژهٔ واقعی): **همهٔ ۱۰ migration حداقل یک‌بار در هارنست‌ها اعمال و سنجش شده‌اند و PASS گرفته‌اند**؛ نگاشت:
  - race_place_order_local.mjs ⇒ #1, #2, #3, #4, #5 — **RACE-PROOF: PASS**
  - quote_coupon_phone_audience_local.mjs ⇒ #1, #6 — **AUDIT-01 PASS**
  - rate_limit_local.mjs ⇒ #7 — **PASS (S1–S8)**
  - ticket_append_reply_local.mjs ⇒ #3, #8 — **PASS (S1–S11)**
  - abandoned_cart_claim_local.mjs ⇒ #9 — **PASS (S1–S10)**
  - abandoned_cart_coupon_unique_local.mjs ⇒ #10 — **PASS (S1–S7)**
  - این شواهد **محلی**اند و جایگزین مقصد واقعی نیستند؛ ولی ایراد نحوی/ترتیبی را حذف می‌کنند.

## ۶. وضعیت Local vs Remote تاریخچهٔ Migrationها

- **Local (ریپو):** ۱۰ فایل در `supabase/migrations/` (فهرست §4). هیچ فایل migration دیگری در ریپو نیست.
- **Remote (پروداکشن `mxok…cxt`):** طبق §2 Runbook (**گزارش مالک، راستی‌آزمایی‌نشده توسط این ممیزی**): ~۱۶ migration اعمال‌شده تا ~۲۰۲۶-۱۲-۱۸؛ تابع `yehja_admin_update_coupon` **وجود ندارد**؛ RLS public روی کوپن‌ها **فعال است** (policyها موجودند). **هیچ روش مجاز/تأییدشده‌ای برای خواندن تاریخچهٔ Remote در اختیار این ممیزی نبود و به‌عمد استفاده نشد** (پروداکشن = لمس ممنوع؛ استیج تأییدنشده).
- **Remote (`cmxl…sib`):** داده/تاریخچهٔ آن خوانده نشد؛ وضعیت سرویس: INACTIVE (§3).
- **`supabase migration list --remote`:** **اجرا نشد** — نیازمند `supabase link --project-ref <مقصد تأییدشده>` است؛ مقصدی وجود ندارد (§3).
- **migration drift:** **غیرقابل‌تعیین.** Runbook §7.1 صراحتاً مسیر «app manually applied migrations in SQL Editor + `migration repair --status applied`» را مستند کرده؛ وجود چنین درایفی قابل‌اثبات/نفی نیست بدون خواندن history مقصد.
- **نتیجهٔ این بخش: BLOCKED** (طبق طبقه‌بندی §۱۸ شما). نقض این بخش = نقض قید «لمس نکردن پروداکشن».

## ۷. Dry-run

- دستور هدف: `supabase db push --dry-run --remote` (v3؛ پیش‌فرض بدون `--yes` در حالت تعاملی «No» است).
- **وضعیت: NOT RUN (BLOCKED).** دلایل: (۱) مقصد تأییدشده‌ای برای link وجود ندارد (§3)؛ (۲) CLI محلی فقط v3.8.0 آن-دیماند است و هنوز به هیچ پروژه‌ای متصل نشده — همین‌جا هم نشد؛ (۳) اجرای آن روی پروداکشن صراحتاً ممنوع است؛ (۴) روی مقصد خالی (مثل `cmxl…sib` اگر فعال بود) **بی‌معنا و گمراه‌کننده** است (نبودن اسکیمای پایه ⇒ شکست #1 — نتیجهٔ «dry-run fail» به‌غلط به‌عنوان «migration خراب» تعبیر می‌شود).
- **انتظار مستندِ dry-run روی clone صحیح پروداکشن** (پس از بکاپ/restore): ۱۰ migration pending — به‌ترتیب §4؛ `migration list` باید ستون‌های Local/Remote را برای همان ۱۰ نسخه ناموجود در Remote نشان دهد؛ اگر هر کدامشان موجود بود (اجرای دستی قبلی) ⇒ **MIX ممنوع**؛ اول `repair --status applied` با تصمیم مالک، بعد push.
- هیچ خروجی واقعی dry-run تولید نشد؛ **ادعای PASS در این بخش ممنوع است.**

## ۸. ماتریس پیش‌بررسی‌ها (Precheck Matrix)

منبع: Runbook §6 و §6الف (متن کامل استخراج و تک‌تک خوانده شد). ستون «read-only» = بازبینی ایستا (بدون اجرا). ستون «اجرا روی مقصد تأییدشده» = **NOT RUN — BLOCKED (§3)**.

| ID | هدف | SQL (مرجع) | اشیاء خوانده‌شده | خروجی سالم | STOP / اقدام | read-only | سازگاری با schema |
|---|---|---|---|---|---|---|---|
| A | تکراری `(user_id, idempotencyKey)` پیش از #1 | §6-(الف) | `yehja_orders` | ۰ ردیف | هر ردیف ⇒ **migration 1 abort** (خود تابع هم abort می‌کند؛ no-change) | ✔ (فقط SELECT/GROUP BY) | وابسته به `yehja_orders.user_id` و `data` jsonb |
| B-1 | خود `data` کوپن object | §6-(ب-۱) | `yehja_coupons` | ۰ ردیف | هر ردیف ⇒ گزارش مالک؛ #1/#5/#6/#10 روی آن ردیف fail-closed می‌شوند (بدون data corruption) | ✔ | ✔ (jsonb_typeof گارد شده) |
| B-2 | `usedCount` صحیح نامنفی ≤2,147,483,647 | §6-(ب-۲) | `yehja_coupons` | ۰ ردیف | هر ردیف ⇒ گزارش مالک؛ اعمال #1 موجبات abort در مصرف آن کوپن نمی‌شود ولی #5 CAS را fail-closed می‌کند | ✔ | ✔ (cast فقط روی typeof=number) |
| B-3 | `usedByPhoneCounts` object؛ مقادیر صحیح نامنفی ≤1,000,000؛ کلیدها غیرخالی | §6-(ب-۳) | `yehja_coupons` | ۰ ردیف | هر ردیف ⇒ گزارش مالک | ✔ | ✔ (LATERAL + گارد) |
| B-4 | `usedByPhones` array؛ عناصر string غیرخالی | §6-(ب-۴) | `yehja_coupons` | ۰ ردیف | هر ردیف ⇒ گزارش مالک | ✔ | ✔ (ORDINALITY گارد) |
| B-5 | AUDIT-01: کوپن `audience='phone'` با `phones` مفقود/NULL/غیرarray/خالی | §6-(ب-۵) | `yehja_coupons` | **«تشخیص» کافی است؛ صفر اجباری نیست** | هر ردیف ⇒ این کوپن‌ها پس از #6 fail-closed می‌شوند؛ **تصمیم مالک: اصلاح دادهٔ آن‌ها یا پذیرش fail-closed** — بدون اصلاح، قابل مصرف نیستند | ✔ | ✔ (CASE-guarded) |
| B-6 | AUDIT-01: `audience` غیرstring/ناشناخته | §6-(ب-۶) | `yehja_coupons` | «تشخیص» کافی است | هر ردیف ⇒ پس از #6 نامعتبر اعلام می‌شود (هدف) — تصمیم مالک | ✔ | ✔ |
| B-و | آمار مصرف کوپن (مشاهده‌ای) | §6-(و) | `yehja_coupons` | مشاهده | — | ✔ | ✔ |
| C | تیکت `status ∉ (open,answered,closed)` پیش از #3 | §6-(ج) | `yehja_tickets` | ۰ ردیف | هر ردیف ⇒ **migration 3 abort** (بدون تغییر) | ✔ | ✔ (status text) |
| D | policyهای عمومی روی `yehja_coupons/misc/reviews` پیش از #4 | §6-(د) | `pg_policies` | (قبل از #4: موجود؛ بعد از #4: صفر) | اطلاعات؛ پس از #4 باید ۰ ردیف برای yehja_coupons باشد | ✔ | ✔ |
| E | نبود `yehja_admin_update_coupon` پیش از deploy/#5 | §6-(هـ) | `pg_proc` | ۰ ردیف | اگر موجود ⇒ push/deploy دوبار؛ **تصمیم مالک** | ✔ | ✔ |
| F-1 | وجود `yehja_abandoned_carts` و ستون‌های claim | §6الف | `information_schema.columns` | جدول موجود؛ `claimed_by`/`claim_expires_at` یا نبود (افزوده می‌شوند) | نبود جدول روی مقصد زنده ⇒ مشکوک (migration 9 می‌سازد؛ ولی جدول باید از قبل موجود باشد — گزارش مالک) | ✔ | ✔ |
| F-2 | نبود RPCهای #7/#8/#9 پیش از deploy | §6الف | `pg_proc` | ۰ ردیف | موجود ⇒ تابع از قبل deploy/اعمال شده؛ **تصمیم مالک** (MIX ممنوع) | ✔ | ✔ |
| G | **تکراری `issuedCartId` پیش از #10 (معیار STOP)** | §6الف | `yehja_coupons` | **۰ ردیف** | **≥۱ ردیف ⇒ اجرای #10 متوقف؛ فقط بازبینی دستی مالک؛ هیچ DELETE/UPDATE خودکار؛ index تا تصمیم صریح ساخته نمی‌شود** | ✔ | ✔ |
| H | `yehja_secrets` وجود دارد؟ | Runbook §5.4 | (نامعلوم — کوئری صریح در Runbook نیست) | مالک در داشبورد/SQL Editor تأیید کند | وجود/عدم‌وجود بر محل خواندن secretهای Snappay/Digipay/… اثر دارد | ✔ (اگر اجرا شود SELECT است) | نامعلوم |
| I | `verify_jwt` توابع | Runbook §5.2 | داشبورد Supabase (CLI: `functions list`; فقط metadata) | برای `admin-api`: هم‌ارز با الزامات پنل (پیش‌فرض gateway) | نادرست ⇒ یا درخواست معتبر رد می‌شود یا مسیر بی‌حفاظ می‌ماند؛ **تصمیم/اقدام صرفاً مالک** | ✔ (metadata) | نامعلوم |
| J | امضا/تعداد آرگومان RPCها بعد از اعمال | §8.1 | `pg_proc`، `aclexplode(p.proacl)` | 4 RPC (2\|4\|5\|4 args) + `yehja_rate_limits` موجود | انحراف ⇒ stop و گزارش | ✔ | فقط پس از اعمال (NOT RUN) |

**همهٔ این کوئری‌ها (A–J) «فقط خواندن»اند و در متن Runbook هیچ DML/DDL/DCL ندارند — بازبینی ایستا پاک است. اجرایی روی مقصد تأییدشده: صفر مورد (BLOCKED).**

## ۹. یکپارچگی داده‌های کوپن (Coupon Data Integrity)

- **وضعیت واقعی: UNKNOWN — BLOCKED (هیچ مقصدی برای خواندن وجود ندارد).**
- آنچه برای گزارش قطعیت دارد: (۱) تمام کوئری‌های ب-۱ تا ب-۶ و (و) read-only، بدون casting کور، با گارد `jsonb_typeof` و NULL-safe نوشته شده‌اند — **روی دادهٔ خراب هم ERROR نمی‌دهند** و ردیف پرمسئله را برمی‌گردانند؛ (۲) migration شمارهٔ ۶ پس از اعمال، کوپن‌های phone-audience با phones خراب را «غیرقابل‌مصرف» می‌کند (fail-closed؛ این رفتار خواسته‌شدهٔ AUDIT-01 است)؛ (۳) هیچ کوپنی توسط این ممیزی شناسایی، اصلاح، غیرفعال یا حذف **نشد** (هیچ مقصدی و هیچ مجوزی برای آن وجود نداشت)؛ (۴) تصمیم دربارهٔ سرنوشت کوپن‌های خراب قطعی واجب است: (الف) اصلاح دستی توسط مالک پیش از #6، (ب) پذیرش fail-closed آن‌ها.
- **یافتهٔ باز:** تا اجرای واقعی، تعداد/شناسهٔ کوپن‌های خراب نامعلوم است؛ G3 تا روشن‌شدنش بسته نمی‌شود.

## ۱۰. یکپارچگی Idempotency سفارش‌ها (Order Idempotency)

- کوئری A استخراج و بازبینی شد (§8)؛ **اجرا نشد** (BLOCKED). مقدار واقعی: UNKNOWN.
- مهاجرت #1 حتی بدون این کوئری هم در حضور تکراری‌ها **بدون هیچ تغییری** abort می‌کند (مرحلهٔ ۱ در فایل) — این یعنی ریسک داده‌ای مستقیم کم است؛ ولی **تا صفر نشدن تکراری‌ها، اصلاً migration 1 اعمال نمی‌شود** و سپس #2..#10 هم نمی‌توانند اعمال شوند (ترتیب §5).
- یافتهٔ باز: تعداد تکراری‌ها (یا صفر بودنشان) نامعلوم — **گیت اجباری پیش از هر چیز باقی است**.

## ۱۱. سلامت سبد رهاشده (Abandoned Cart Integrity)

- جدول هدف `yehja_abandoned_carts` (ساختار کامل در مهاجرت #9؛ روی مقصد زنده «موجود فرض»‌ می‌شود — تأیید مالک)؛ ستون‌های علاوه‌شده: `claimed_by`, `claim_expires_at` + ایندکس partial `yehja_abandoned_carts_claim_idx`.
- پیش‌بررسی‌های §6الف (F-1/F-2) استخراج شد؛ **اجرا نشدند** (BLOCKED). وضعیت claim/issue/finalize و پیوند `coupon_code`↔`issuedCartId` روی مقصد واقعی: UNKNOWN.
- **Migration #10 = دروازه:** بدون ۰ ردیف در کوئری G (§6الف) هیچ ایندکسی ساخته نمی‌شود و هیچ `DELETE/UPDATE`ای انجام نمی‌شود — تکراری‌ها (اگر یافت شوند) صرفاً برای **بازبینی دستی مالک** گزارش می‌شوند (مثلاً: کدام کوپن، برای کدام سبد، مصرف‌شده یا نه؟).
- **وضعیت گیت #10 در این ممیزی: ارزیابی‌نشده — STOP (دستور توقف پابرجاست).**

## ۱۲. تأیید RPC/Function

- فهرست مورد انتظار پس از اعمال: `yehja_quote_coupon(text,bigint,text)` (#1/#6)، `yehja_place_order_transactional(text,text,text,jsonb,text,text,text,text,text)` (#1)، `yehja_cancel_order(text)` (#2)، `yehja_admin_update_coupon(text,integer,jsonb)` (#5)، `yehja_rate_check_and_incr(text,integer,integer)` (#7)، `yehja_rate_outcome(text,boolean,integer,integer)` (#7)، `yehja_ticket_append_reply(text,text,text,boolean,text)` (#8)، `yehja_claim_abandoned_carts(text,integer,integer,text[])` (#9) — همه با `SECURITY INVOKER` + `search_path=''` + GRANT صرفاً به `service_role` (بازبینی فایل‌ها ✔).
- پیش‌وضعیت: همهٔ RPCهای جدید باید **قبل از deploy تابع** وجود داشته باشند؛ تست محلی/stub سبز است ولی **روی مقصد واقعی هیچ‌کدام تأیید نشده** (BLOCKED؛ §8-E/F-2).
- `verify_jwt` وضعیت فعلی هر دو تابع (`admin-api`، `send-sms-hook`) نامعلوم — **اقدام صرفاً مالک**؛ تغییر آن سیاست امنیتی است و در این مأموریت ممنوع بود.
- `yehja_secrets`: وجود/نبود روی مقصد نامعلوم (§8-H).

## ۱۳. تأیید RLS/Policy

- وضعیت **فعلی مقصد**: UNKNOWN (پروداکشن خوانده نشد؛ استیج وجود واقعیِ تأییدشده ندارد).
- **اثر مورد انتظار پس از #4** (اگر اعمال شود): هیچ policy عمومی روی `yehja_coupons`/`yehja_misc`/`yehja_reviews` باقی نمی‌ماند؛ دسترسی anon/authenticated به این سه جدول قطع؛ `service_role` (BYPASSRLS) و `admin-api` بدون تغییر؛ frontend مستقیماً فقط `yehja_products`/`yehja_categories` را از طریق `.from()` می‌خواند (در همین سشن در `src/` تأیید شد — هیچ `.from('yehja_coupons'|'yehja_misc'|'yehja_reviews')` وجود ندارد)؛ نمای public catalog سالم می‌ماند.
- `yehja_tickets` (خ #3): policyهای «INSERT عمومی» drop می‌شوند + RLS فعال — کاربر/ادمین فقط از `admin-api` (service_role) می‌رسند — سازگار با Frontend فعلی (تیکت‌ها از مسیر تابع).
- **verification واقعی پس از اعمال = §8.1 Runbook** (۰ policy روی yehja_coupons؛ RPCهای ۴تایی با proacl فقط service_role؛ `to_regclass('public.yehja_rate_limits')` NOT NULL) — **NOT RUN** (مقصد ندارد).
- **هرگونه تأیید RLS روی مقصد واقعی: BLOCKED** — طبقه‌بندی D/§14 طبق تعریف گزارش.

## ۱۴. دروازهٔ issuedCartId — Migration #10

| مورد | مقدار |
|---|---|
| کوئری | `SELECT data->>'issuedCartId' AS cart_id, COUNT(*) FROM public.yehja_coupons WHERE data->>'issuedFor' = 'abandoned_cart' AND NULLIF(data->>'issuedCartId','') IS NOT NULL GROUP BY 1 HAVING COUNT(*)>1;` |
| معیار | **۰ ردیف**؛ حتی ۱ ردیف ⇒ **STOP** (kein migration, kein DELETE/UPDATE، فقط بازبینی دستی مالک؛ ایندکس تا تصمیم صریح ساخته نمی‌شود) |
| ماهیت | partial UNIQUE INDEX روی `(data->>'issuedCartId')` فقط برای `issuedFor='abandoned_cart'`؛ legacy بدون issuedCartId پوشش داده نمی‌شود (به‌عمد) |
| rollback | `DROP INDEX IF EXISTS public.yehja_coupons_abandoned_cart_issue_unique;` — بدون تغییر داده |
| اجرای محلی (Embedded-PG) | S1–S7 **PASS** (درج یکتا، رد تکراری با خطای 23505، cartهای مختلف، legacy مجاز، ردیف‌های غیر-abandoned مجاز، S6 advisory re-apply، S7 rollback) |
| اجرای روی مقصد واقعی | **NOT RUN — BLOCKED** |
| **حکم این ممیزی** | **Migration #10 تا تسلیم/ثبت نمونهٔ صفر-ردیف و تأیید مالک ممنوع است. این شرط پابرجاست و با گذر زمان ضعیف نمی‌شود.** |

## ۱۵. آمادگی Backup/Restore

- **وضعیت: NOT VERIFIED — RELEASE BLOCKER بالقوه (OWNER DECISION).** هیچ ابزار/دسترسی/مجوزی برای بررسی backup در این ممیزی وجود نداشت (کانکتور Supabase ابزار backup ندارد؛ CLI نصب/link نشده؛ پروداکشن لمس ممنوع).
- حداقل‌های لازم تا رفع این بلوکر (Runbook §3، بازنویسی دقیق):
  1. **مقصد استیج clone پروداکشن** ساخته شود (مسیر restore همان Runbook §3)؛ restore یک‌بار روی همان مقصد اثبات شود — **قبل از هر migration**.
  2. dump منطقی اتمیک: `pg_dump "$DIRECT_URL" --format=custom --file=backup-$(date +%F).dump` با **پسورد دیتابیس** (نه service_role)؛ یا daily-backup/PITR داشبورد (PITR = افزونهٔ پولی؛ نسخهٔ روزانه نیست و snapshot فیزیکی است).
  3. Storage objectها و Vault هرگز در هیچ‌کدام از این‌ها نیستند (فقط metadata ردیف‌ها)؛ وجود object/secret در پروژه نامعلوم — مالک جداگانه dump کند.
  4. auth: ردیف‌های کاربران با dump روزانه برمی‌گردند ولی تنظیمات/JWT/own customs نه؛ پس از restore باید تنظیم/ریست شوند.
  5. **اگر مالک نمی‌تواند backup قابل بازیابیِ اثبات‌شده‌ای نشان دهد، این یک RELEASE BLOCKER است و هیچ migrationی نباید اعمال شود.**
- این ممیزی هیچ Restoreی اجرا نکرد (خارج از مجوز).

## ۱۶. تطابق با Runbook (`docs/SUPABASE_DEPLOY_RUNBOOK.md` در 3d2bc41)

Runbook به‌صورت کامل خوانده شد. تطابق با واقعیت ریپو: **به‌جز موارد زیر، هیچ گزارهٔ نادرستی نسبت به کد/ساختار دیده نشد؛ و تمام «بایدها» با کد سازگارند.** این ممیزی Runbook را **تغییر نداد** (مجاز نبود).

| # | مورد | وضعیت |
|---|---|---|
| R1 | §4 جدول ۱۰ migration + ترتیب + «اجرا نشده» — با فایل‌ها سازگار است | ✔ سازگار |
| R2 | §6 کوئری‌های پیش‌check دقیقاً read-onlyاند و با اسکیمای فایل‌های #1..#10 سازگارند (گاردها correct) | ✔ |
| R3 | §6الف کوئری migration ۱۰ + قاعدهٔ STOP اجباری — دقیقاً همان استاندارد ممیزی همین سند است | ✔ (افزودن آن (1944257) درست و کافی) |
| R4 | §7.2 بند ۱ می‌گوید «فایل‌ها را به‌ترتیب (**۱ → ۹**) اجرا کنید» — با وجود ۱۰ migration **قدیمی و ناسازگار** است؛ باید «۱ → ۱۰» باشد | **اختلاف کوچک (doc drift) — اصلاح توصیه می‌شود؛ انجام نشد (خارج از مجوز)** |
| R5 | §2 و §5 مقادیر را «گزارش مالک (راستی‌آزمایی‌نشده)» درست برچسب می‌زنند (۱۶ migration؛ admin-api v28؛ send-sms-hook v16؛ verify_jwt نامعلوم؛ yehja_secrets نامعلوم) | ✔ صادقانه؛ ولی تاریخ تکیه (۱۸ دسامبر) اکنون **قدیمی** است؛ پیش از اجرا باید تازه بازبینی شود |
| R6 | §4coupling «admin-api قبل از migrationهای ۷–۹ deploy نشود» با کد TS سازگار است (RPC ۷–۹ در کد فراخوانی می‌شوند و fail-closed می‌افتند) | ✔ سازگار |
| R7 | §7 در v3 از `--remote` استفاده می‌کند؛ `db push --remote --dry-run` قبل از هر اعمال؛ `repair --status applied` برای اجرای دستی؛ MIX ممنوع؛ forward-fix اولویت اول — همه با وضعیت واقعی ابزار و با اجازه‌بندی همین مأموریت سازگار است | ✔ |
| R8 | §9 rollback: «هرگز برگرداندن تابع به v28 با وجود RPCهای جدید» — صحیح و مهم؛ ثبت شد | ✔ |
| R9 | §8.3 (آزمون سفارش واقعی) و §8.1/«نامعلوم» برچسب‌گذاری صادقانه | ✔ |
| R10 | Runbook هرگز صریحاً نمی‌گوید «اسکیمای پایه در این ریپو نیست و استیج فقط clone پروداکشن است» — باید در «پیش‌نیازها» اضافه شود | **اختلاف ساختاری مهم (B2) — اصلاح توصیه می‌شود؛ انجام نشد** |
| R11 | §6الف پیش از migration ۱۰ اجباری است ولی در §7.2 «مسیر B» اشاره‌ای به آن ندارد (فقط §4/۶الف) — مالک ممکن است حین اجرای دستی از آن بگذرد | **اختلاف عملیاتی — در اجرای واقعی Runbook را دقیقاً دنبال کنید؛ اصلاح توصیه می‌شود؛ انجام نشد** |
| R12 | Runbook هیچ‌جا مقدار HEAD/شاخهٔ جدید (3d2bc41) را ثبت نکرده (SHA در سربرگ «SHA نهایی شاخه در گزارش اعلام می‌شود» عمداً به گزارش موکول شده — همین سند) | ✔ با طراحی سازگار |

## ۱۷. بلوکرها و ریسک‌ها (Blockers and Risks)

- **B1 — هویت Staging اثبات‌نشده (BLOCKER):** `cmxl…sib` INACTIVE/no active services و بی‌هویت مستند؛ `mxok…cxt` پروداکشن (ممنوع). هیچ مقصدی برای precheck وجود ندارد.
- **B2 — نبودن اسکیمای پایه در ریپو (BLOCKER):** ۱۶ migration اعمال‌شدهٔ واقعی (گزارش مالک) خارج از git؛ clone/restore تنها راه استیجِ معتبر؛ Runbook R10.
- **B3 — بکاپ/بازگردانی اثبات‌نشده (RELEASE BLOCKER):** بدون restore آزمایشی روی مقصد + dump منطقی؛ هیچ migration نباید زده شود (§۱۵).
- **B4 — صفر پیش‌check واقعی اجرا نشد (BLOCKER برای G3):** کوپن‌های خراب، تکراری idempotency، تیکت‌های status، جدول abandoned_carts، policyهای فعلی، migration-10 gate — همه UNKNOWN.
- **B5 — تاریخچهٔ remote و drift نامعلوم (BLOCKER برای G2):** `migration list --remote` هرگز خوانده نشد؛ احتمال MIX/اجرای دستی قبلی غیرقابل حذف؛ `repair` فقط پس از تصمیم مالک.
- **B6 — برد migration #4 (ریسک پذیرش‌شده):** drop تمام policyهای عمومی روی سه جدول؛ اگر فرانت/ابزاری ناشناختهٔ دیگری مستقیم می‌خواند، می‌شکند؛ verification فوری پس از اعمال لازم است (§8.1).
- **B7 — ترتیب deploy vs migrations (ریسک عملیاتی):** deploy تابع پیش از #۷–۹ ⇒ fail-closed (503/500/۰ سبد) — بدون فساد داده ولی قابلیت‌کشی؛ ترتیب §5 Runbook را مو به مو اجرا کنید.
- **B8 — تنظیمات تابع نامعلوم (OWNER):** `verify_jwt`، `OWNER_PHONE`، `ABANDONED_CART_CRON_SECRET`، جدول `yehja_secrets`؛ نبودشان ⇒ fail-closed ولی قابلیت ازکارافتاده.
- **B9 — انتظار خشک‌روی نامعتبر (آموزشی):** `db push --dry-run` روی مقصد خالی نتیجهٔ گمراه‌کننده می‌دهد؛ فقط روی clone معتبر معنا دارد.
- **B10 — وابستگی تست به شبکهٔ عمومی (یادداشت):** در CI (run 52587398406) deno وابسته‌های `@std/*` را از jsr.io دانلود کرد — با موفقیت؛ این ریسک فلکی کوچک در CI است، نه بلوکر.
- **B11 — doc drift کوچک (R4/R5/R10/R11):** ارزش اصلاح دارد ولی در این مأموریت تغییر docs ممنوع بود.
- **B12 — درایور نسخهٔ CLI:** Runbook برای «CLI v3» نوشته؛ نسخهٔ npx = 3.8.0 سازگار است (دستورات `--remote`/`--dry-run` معتبر)؛ ولی نسخهٔ نصب‌شدهٔ مالک نامعلوم است.
- **B13 — درخواست برای migration شماره ۱۰ بدون ۰-ردیف (یادآوری STOP):** هیچ امنیتی با سپر «اپلیکیشن deterministic id دارد» جایگزین کوئری ۶الف نمی‌شود.

## ۱۸. تصمیم‌های مورد نیاز از مالک (Owner Decisions Required)

1. **هویت مقصد استیج:** کدام پروژه؟ (یا دستور ساخت clone از `mxok…cxt` روی پروژهٔ جدید/داشبورد Branching اگر فعال است). فعال‌سازی/ایجاد آن با اوست؛ این ممیزی هیچ پروژه‌ای نمی‌سازد/فعال نمی‌کند.
2. **اثبات backup:** dump منطقی custom-format با پسورد دیتابیس + یک restore آزمایشی موفق روی همان استیج؛ یا تأیید PITR فعال + دامنهٔ پوشش (و بدون ادعای پوشش Storage/Vault).
3. **مجوز اجرای پیش‌checkها:** بله/خیر به اجرای §8-A..G توسط اپراتور (یا دستور به من برای اجرا پس از آماده‌سازی مقصد — سپس گزارش واقعی ضمیمه شود).
4. **تقدیر از کوپن‌های phone-audience خراب** (اصلاح دستی پیش از #6 یا پذیرش fail-closed آن‌ها مطابق ب-۵/ب-۶).
5. **ترتیب نهایی اعمال:** ۱..۹ → deploy تابع → build فرانت با env واقعی → §8 (Runbook) → migration ۱۰ فقط پس از ۶الف=۰ ردیف.
6. **راستی‌آزمایی `verify_jwt` و ست‌کردن `OWNER_PHONE`/`ABANDONED_CART_CRON_SECRET`** در محیط تابع (داشبورد/CLI) + تست probe.
7. **سرنوشت `cmxl…sib`:** استیج نگه داشته شود (فعال شود + مستند شود) یا paused/deleted شود؛ **حتی اگر «بی‌اهمیت» باشد، امروز استیج نیست و نباید در دیپلوی به کار رود.**
8. **اصلاح Runbook در یک کامیت جداگانه** (خارج از این مأموریت): §7.2 «۱→۱۰»؛ R10 (استیج=clone)؛ R11 (۶الف در مسیر دستی B)؛ R5 تازه‌سازی تاریخ‌ها؛ سپس SHA تازه در گزارش مستقل.
9. **merge PR #3** تنها پس از بستن همین گیت‌ها و با تأیید مالک؛ این گزارش خود مجوز مرج نیست.
10. **branch protection/required checks** روی `main` (پس از G1) — پیشنهادشده ولی انتخاب اوست؛ این ممیزی آن را تغییر نداد و نمی‌دهد.

## ۱۹. حکم نهایی G2 / G3

| گیت | شرط لازم | وضعیت شواهد | **حکم** |
|---|---|---|---|
| G2 | تمام Migrationها شناسایی شدند؛ ترتیب/وابستگی تأیید؛ Local vs Remote روشن؛ dry-run معتبر و بدون ابهام؛ بدون drift حل‌نشده | شناسایی ۱۰/۱۰ ✔ · ترتیب/وابستگی ✔ · Local روشن ✔ · **Remote/history = NOT READ** · **dry-run = NOT RUN** · drift **نامعلوم** | **BLOCKED / OPEN** |
| G3 | همهٔ پیش‌checkهای اجباری روی Staging واقعاً اجرا شده باشند؛ نتایج سازگار؛ **issuedCartId duplicate = ۰**؛ هیچ دادهٔ ناسالم حل‌نشده؛ هویت Staging + read-only تأییدشده | **۰ از ۸ گروه اجرا شد** (A,B,C,D,E,F,G,H) · فقط بازبینی ایستا ✔ · **issuedCartId count = UNKNOWN** · هویت مقصد: **تأییدنشده** | **BLOCKED / OPEN** |

**هیچ BLOCKED/NOT RUN به‌عنوان PASS گزارش نشد.** هیچ migrationی اجرا نشد؛ هیچ Edge Functionی deploy نشد؛ پروداکشن، main و PR دست‌نخورده‌اند؛ هیچ secretی در این سند نیست؛ همهٔ refها ماسک‌شده‌اند؛ همهٔ شواهد با SHA/run-id timestampe شده‌اند.

**وضعیت کلی انتشار: NOT READY.** مسیر فقط از این در باز می‌شود: (۱) استیج clone پروداکشن + restore اثبات‌شده فراهم شود → (۲) §8-A..G روی آن اجرا و ثبت شود (من می‌توانم در همین سند یا پیوست جدید آن‌ها را اجرا/ثبت کنم) → (۳) migration-10 = ۰ → (۴) ترتیب اعمال §5 مو به مو → (۵) گزارش بستن گیت → (۶) دستور صریح مالک برای اعمال واقعی روی پروداکشن.

---

### ضمیمه — فرمان‌های واقعاٌ اجراشده در این ممیزی (شبکه/ابزار)
1. `git fetch origin` ×۲؛ `git rev-parse HEAD/origin/...`؛ `git status --porcelain`؛ `git diff --name-only 3d2bc41^ 3d2bc41`؛ `git grep` — فقط خوانش.
2. GitHub API (با توکن فقط `repo`+`workflow`، بدون چاپ): `GET /pulls/3`, `GET /actions/runs?branch=…`, `GET /actions/runs/52587398406(/jobs)`, log job — **همه read-only**؛ هیچ merge/push/branch-protection/write‌ای انجام نشد.
3. Supabase connector (metadata فقط‌خواندنی): `list_projects`؛ `get_project(cnxl…sib)`؛ `get_project_health(cmxl…sib)` → «No active services for this project». **هیچ execute_query/list_migrations/list_secrets/list_edge_functions روی هیچ پروژه‌ای صدا زده نشد.** هیچ پروژه‌ای ساخته/فعال/pause/حذف نشد.
4. CLI: `npx supabase --version` ⇒ **3.8.0** (بدون link/execute).
5. فایل‌های ریپو: خواندن ۱۰ migration + Runbook کامل + `package.json` + `src/` (تأیید نخواندن مستقیم `yehja_coupons/misc/reviews`) + هارنست‌های Embedded-PG (نگاشت §۵).
6. **صفر** دستور SQL متصل به هر دیتابیس اجرا شد.
