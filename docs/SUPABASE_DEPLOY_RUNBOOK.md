# Runbook استقرار بک‌اند کوپن — Supabase (Yehja Store)

> **وضعیت: «فقط مستندات؛ اجرا نشده».** هیچ‌یک از دستورات این سند روی Production اجرا نشده‌اند؛ صرفاً برای اجرای دستیِ مالک تهیه شده‌اند. هیچ secret یا مقدار حساس در این سند نوشته نشده است.
> تاریخ نگارش: **۱۴۰۵/۰۹/۱۷ (2026-12-08، Asia/Tehran)** (سند اولیه در commit `e225a5e`).
> تاریخ آخرین بازبینی: **۱۴۰۵/۱۰/۰۷ (2026-12-28)** — بازبینی چهارم (Storage/PITR/Auth/Vault صریح؛ این commit)؛ بازبینی‌های قبلی: ۱۴۰۵/۰۹/۱۷ (نگارش)، ۱۴۰۵/۰۹/۱۷ (بازبینی دوم — `ca3a6f4`)، ۱۴۰۵/۰۹/۱۷ (بازبینی سوم — `6f84977`).
> آخرین SHA شاخه در زمان این بازبینی: `5e3a30278d8f554c34d7812f21a3ee4ea204cc5a`.
> منبع: فایل‌های داخل مخزن `darktextfa-spec/yehja` شاخهٔ `fix/coupon-production-parity` (بر پایهٔ `main` @ `3bd97e17395e06d895510473529a39b747294364`؛ این سند در همین شاخه (PR #3) بازبینی و اصلاح می‌شود؛ SHA نهایی سر شاخه در گزارش اعلام می‌شود).

---

## ۱. هدف و مرزبندی

بستن شکاف بین **کد موجود در مخزن** و **تولید** برای بک‌اندِ کوپن:

- باگ اصلی: مصرف / مصرف هم‌زمان کوپن به‌صورت غیرترنزاکشنال و غیر atomic؛ بازنویسی کل `data` با PATCH توسط پنل؛ شمارندهٔ `usedByPhones` (آرایه‌ای از رشته‌ها) به‌جای شمارندهٔ پایدار `usedByPhoneCounts` مبنای تصمیم بود؛ policyهای عمومی روی `yehja_coupons` امکان enumeration کدها را می‌دادند.
- رفع: Migrationهای `20261227*` + RPC `yehja_admin_update_coupon` + نمونهٔ جدید `admin-api` (یکپارچه).

مرزهای صریح این سند:
- این سند فقط برای شاخهٔ `fix/coupon-production-parity` است؛ شاخهٔ `dev/yehja-store-build` و PRهای #1 و #2 خارج از دامنه‌اند.
- مرج PR به `main` در اختیار مالک است؛ این سند سفارش مرج نمی‌دهد.
- `send-sms-hook` در این PR **نیست** و تغییری نمی‌کند؛ روی Production در **v16** قرار دارد.
- هیچ migration روی Production اجرا نشده؛ اجرای هر دستور فقط با حضور مالک و بر اساس این سند است.
- هیچ سفارش واقعی/دادهٔ زنده صرفاً با این سند روی Production ثبت/تغییر نمی‌شود.

## ۲. وضعیت Production پیش از استقرار (برآورد از گزارش مالک — حقیقت آخرین گزارش مالک است)

| مورد | مقدار فعلی |
|---|---|
| تعداد migrationهای اعمال‌شده | ۱۶ migration؛ آخرین در ۱۸ دسامبر |
| `admin-api` | **v28** |
| `send-sms-hook` | **v16** |
| RPC `yehja_admin_update_coupon` | **موجود نیست** |
| policy عمومی روی `yehja_coupons` | بله (طبق توضیح Migration `rls_tightening` — brute-force enumeration باز است) |
| اتمی بودن شمارندهٔ مصرف | خیر (مسیر قدیمی PATCH/upsert روی `data`) |

> این مقادیر توسط ایجنت اندازه‌گیری نشده‌اند؛ باید قبل از استقرار توسط مالک در داشبورد Supabase بازبینی شوند (بخش ۶ و ۷).

## ۳. پیش‌نیازها و بررسی Backup

1. **Backup قابل بازگشت در اختیار باشد** — این شرط قبل از هر دستور اجرایی است:
   - مسیر اول (توصیه می‌شود): داشبورد Supabase → Database → Backups (پشتیبان خودکار روزانه/PITR حسب پلن؛ PITR افزونهٔ پولی Pro/تیم/Enterprise است و در صورت فعال‌سازی، نسخهٔ روزانه نیست).
     - **این Backupها فقط دیتابیس Postgres را پوشش می‌دهند** — snapshot فیزیکی کاملِ دیتابیس، شامل دادهٔ `auth` (کاربران/هویت‌ها)، دادهٔ schema `storage` (ردیف‌های `storage.objects` — یعنی متادیتای فایل‌ها) و ردیف‌های رمزنگاری‌شدهٔ `vault`.
     - **هرگز فایل‌های واقعی Storage (محتوای objectها) در این Backupها نیستند**؛ دیتابیس فقط متادیتای objectها را دارد. «Backup کامل Storage با این مسیر» ادعای غلط است و در این سند ممنوع است.
     - `auth`: دادهٔ Auth (کاربران/س션‌ها) ردیف‌های همان DB است و توسط این Backup بازیابی می‌شود؛ ولی **تنظیمات Auth، کلیدها و رمز custom roles** در backup نیستند (daily backups رمز custom roles را نگه نمی‌دارند) و بعد از restore باید تنظیم/ریست شوند.
     - `vault`: این Backupها ردیف‌های **رمزنگاری‌شده** را نگه می‌دارند، ولی **root encryption key را هرگز**. روی restore **در همان پروژه** معمولاً مشکلی نیست چون کلید عوض نمی‌شود؛ ولی در restore به **پروژهٔ جدید**، secrets با کلید جدید قابل decrypt نیستند مگر root key را از پروژهٔ قدیمیِ هنوز فعال (قبل از pause/حذف) بازیابی و کپی کنید (مسیر Clone/Branching کلید را خودکار کپی می‌کند).
   - مسیر دوم (logical، **اتمیک** — برای نگهداری خارج از پروژه): `pg_dump` روی اتصال مستقیم **PostgreSQL** با **پسورد دیتابیس** — نه کلید `service_role`:
     - `pg_dump "$DB_URL" --format=custom --file=backup-$(date +%F).dump`
     - `$DB_URL`: connection string از داشبورد → Database → Connection string؛ از **Direct connection** (`db.<ref>.supabase.co:5432`) یا **Session pooler** (port 5432، نه Transaction pooler ۶۵۴۳) استفاده کنید؛ host و ref اینجا نوشته نمی‌شود.
     - این dump اتمیِ schema+data است؛ نسخهٔ `pg_dump` باید همتراز/بالاتر از سرور باشد.
     - `pg_dump` بدون فلگ schema+data را می‌گیرد (با دسترسی مناسب، شامل schemaهای `auth`/`storage`/`vault` هم می‌تواند باشد؛ ولی ردیف‌های vault همچنان رمزنگاری‌شده و بدون root key بی‌معنا هستند)؛ `--schema=public` فقط public را می‌گیرد و **auth/storage/vault را نمی‌گیرد** و backup کامل نیست؛ `--schema-only` هم فقط schema است، نه backup کامل.
   - مسیر سوم (CLI v3؛ سه فایل جدا — **غیراتمیک**؛ schema به‌تنهایی backup نیست):
     - `supabase db dump --remote -f schema.sql` — **خروجی پیش‌فرض فقط schema است (بدون داده و بدون custom roles)**؛ این فایل به‌تنهایی backup محسوب نمی‌شود.
     - `supabase db dump --remote --data-only --use-copy -f data.sql` — داده‌ها (شامل schemaهای auth و storage به‌صورت خودکار).
     - `supabase db dump --remote --role-only -f roles.sql` — نقش‌های custom.
     - این سه snapshot جدا و غیراتمیک‌اند؛ بین آن‌ها نباید deploy/تغییر داده انجام شود (یا از مسیر دوم استفاده کنید).
     - ترتیب restore: roles → schema → data؛ schema dump شامل schemaهای managed (`auth`/`storage`/`vault`) نیست. data dump مطابق راهنمای انتقال رسمی شامل ردیف‌های auth/storage هم می‌شود (شامل رمزهای hash شدهٔ کاربران — رفتار آن مثل فایل رمز است)؛ Vault secrets و root key هرگز در dump نمی‌آیند.
   - **تفاوت حیاتی**: کلید `service_role` فقط برای PostgREST/Auth/Storage API است؛ **نه** پسورد دیتابیس و **نه** جایگزین `pg_dump`.
   - اتصال مستقیم Postgres (پورت ۵۴۳۲؛ Session pooler) **متفاوت** از فراخوانی API با کلید `service_role` است.
   - **Storage جداگانه است**: فایل‌های واقعی objectها (عکس‌ها/ویدیوها) در **هیچ‌کدام** از پشتیبان‌های دیتابیس (daily/PITR) و **هیچ** `pg_dump`/`db dump` نیستند؛ فقط metadata ردیف‌های `storage.objects` هستند. Backup و بازیابی objectها باید جداگانه انجام و **بازیابی آن‌ها تست شود** (انتقال bucket با روش S3-compatible/ابزار رسمی Supabase؛ وجود/تعداد objectها در این پروژه نامعلوم است).
   - **Vault هرگز در هیچ dump/backup به‌صورت قابل خواندن نیست**: root key فقط روی پروژهٔ فعال و از Management API قابل بازیابی است (بعد از pause/حذف پروژه دیگر ممکن نیست)؛ بدون آن، دادهٔ رمزنگاری‌شدهٔ قدیمی بازیابی‌ناپذیر است.
   - فایل backup (در هر مسیر) حاوی دادهٔ حساس (تلفن مشتریان، hashهای پسورد auth و …) است؛ در جای امن و رمزشده نگهداری شود؛ مقدارش جایی نوشته/چاپ نشود. اگر backup اکسترنال گرفته می‌شود، دسترسی به آن فقط‌خواندنی و با اصل کمترین امتیاز باشد.
   - «backup گرفته شد» بدون تست بازگردانی معادل نداشتن backup است — مالک باید بازگردانی را حداقل یک‌بار روی یک پروژهٔ تستی/Staging اثبات کند.
2. **دسترسی‌ها**: مالک باید دسترسی owner/admin به پروژهٔ Supabase و CLI با نسخهٔ معلوم داشته باشد.
3. **CLI**: نسخهٔ `supabase` CLI روی سیستم مالک مشخص شود (این سند نسخه‌ای تعیین نمی‌کند؛ **نامعلوم** است).
4. **ایستادگی ابزارها**: یک نمونهٔ محلی PostgreSQLِ تست (embedded-postgres) صرفاً برای بازتولید سناریوی هم‌زمانی ممکن است؛ اتصال به Production فقط با تأیید مالک.
5. **موارد نامعلوم که باید بازبینی شوند**: وضعیت verify_jwt توابع در داشبورد؛ وجود/عدم وجود جدول `yehja_secrets`؛ بود/نبود دادهٔ خراب در کوپن‌ها (بخش ۶)؛ تعداد واقعی ردیف‌های خراب؛ نسخهٔ نهایی `admin-api` بعد از استقرار؛ وجود/ساختار واقعی جدول `yehja_abandoned_carts` روی مقصد (ستون‌های `claimed_by`/`claim_expires_at` یا نبودشان).

## ۴. ترتیب Migrationها و وابستگی‌ها

Migrationهای این شاخه **به همین ترتیب** اعمال می‌شوند؛ فایل‌ها در `supabase/migrations/`:

| # | فایل | نام RPC/اثر | وابستگی |
|---|---|---|---|
| 1 | `20261227081555_place_order_transactional.sql` | `yehja_quote_coupon`، `yehja_place_order_transactional`، حذف ایندکس legacy `yehja_orders_idempotency_key_idx` و تابع تریگر اشتباه `yehja_orders_decrement_stock()`، محروم‌سازی مجوزهای عمومی | ابتدای کار — هیچ وابستگی به migrationهای دیگر این شاخه ندارد |
| 2 | `20261227091500_cancel_order_transactional.sql` | `yehja_cancel_order` | مورد نیاز `admin-api` (مسیر کنسل)؛ مستقل از کوپن ولی برای کارکرد تابع جدید الزامی |
| 3 | `20261227093000_support_tickets.sql` | افزودن ستون `user_id` و `ticket_number`، حذف policy عمومی INSERT روی `yehja_tickets`، افزودن قید `status` | مورد نیاز مسیر `ticket_create` در `admin-api` |
| 4 | `20261227094500_rls_tightening.sql` | فعال‌سازی RLS و حذف policyهای عمومی روی `yehja_coupons`/`yehja_misc`/`yehja_reviews` | **کوپن‌محور**: بستن enumeration؛ قبل از استقرار نهایی تابع جدید توصیه می‌شود |
| 5 | `20261227120000_coupon_admin_update_transactional.sql` | `yehja_admin_update_coupon` (قفل ردیف `FOR UPDATE` + merge؛ `p_expected_used_count` اختیاری) | بهتر است بعد از migration شمارهٔ ۱ اعمال شود (همان جدول `yehja_coupons` و همان دادهٔ کوپن را مصرف می‌کند) |
| 6 | `20261229110400_quote_coupon_phone_audience_fail_closed.sql` | `yehja_quote_coupon` با مخاطب **fail-closed**: `audience` فقط دقیقاً `all|new|phone` (مقدار موجود غیررشته/ناشناخته/JSON-null ⇒ رد)؛ در `audience='phone'`، `phones` باید آرایهٔ **غیرخالی** با **همهٔ اعضا رشتهٔ canonical `^09[0-9]{9}$`** و **عضویت دقیق** شماره کاربر باشد — در غیر این صورت کوپن «قابل استفاده» اعلام نمی‌شود | بعد از migration شمارهٔ ۱ (همان تابع را با `CREATE OR REPLACE` جایگزین می‌کند؛ اعمال‌نکردن آن یعنی رفتار قبلی باقی می‌ماند)؛ بدون وابستگی به migrationهای ۲ تا ۵؛ هیچ داده‌ای حذف/بازنویسی نمی‌شود (idempotent) |
| 7 | `20261229210000_coupon_check_rate_limit.sql` | جدول جدید `yehja_rate_limits` + دو تابع **AUDIT-02**: `yehja_rate_check_and_incr(text, integer, integer)` (پنجرهٔ ثابت + شمارش اتمیک زیر `FOR UPDATE`) و `yehja_rate_outcome(text, boolean, integer, integer)` (موفقیت fail_count را صفر می‌کند؛ شکست +۱؛ رسیدن به سقف ⇒ قفل زمانی). هر دو `SECURITY INVOKER`، `EXECUTE` فقط برای `service_role` | مستقل؛ هیچ وابستگی به migrationهای قبلی ندارد؛ داده‌ای حذف/بازنویسی نمی‌شود؛ `CREATE TABLE IF NOT EXISTS` |
| 8 | `20261229211000_ticket_append_reply.sql` | RPC **AUDIT-03**: `yehja_ticket_append_reply(p_ticket_id text, p_body text, p_actor_user_id text, p_is_admin boolean, p_client_ref text DEFAULT NULL)` — افزودن پاسخ به آرایهٔ `data.replies` به‌صورت اتمیک زیر `SELECT … FOR UPDATE`؛ خطاهای `P0020` (تیکت یافت نشد / برای کاربر، وجود تیکت افشا نمی‌شود)، `P0021` (ردِ مالکیت — فقط برای مسیر ادمین‌نا‌معتبر؛ عملاً رخ نمی‌دهد چون ادمین مس مجاز است)، `P0022` (تیکت بسته)، `P0023` (دادهٔ `replies` خراب)؛ اعتبارسنجی `p_body` (۱..۵۰۰۰ نویسه پس از trim) و `p_client_ref` (الگوی `^[A-Za-z0-9_-]{1,64}$`) با `22023`؛ پاسخ تکراری همان `clientRef` ⇒ `deduplicated:true` بدون افزودن پاسخ؛ `status`: کاربر ⇒ `open`، ادمین ⇒ `answered`؛ `SECURITY INVOKER`، `search_path=''`، `EXECUTE` فقط `service_role` | بعد از migration شمارهٔ ۳ (همان جدول `yehja_tickets` را با `ticket_number`/`status` مصرف می‌کند)؛ هیچ داده‌ای حذف/بازنویسی نمی‌شود |
| 9 | `20261229212000_abandoned_cart_claim.sql` | RPC **AUDIT-04**: `yehja_claim_abandoned_carts(p_worker text, p_limit integer, p_ttl_seconds integer, p_ids text[] DEFAULT NULL)` — claim اتمیک با `FOR UPDATE SKIP LOCKED` و TTL (`claimed_by`/`claim_expires_at` روی جدول)؛ واجد شرایط بودن (status=active، `item_count>0`، `notify_count<3`، `last_seen_at` قدیمی‌تر از ۲ ساعت، و `notified_at` حداقل ۷ روز قبل یا NULL) **داخل تابع** بررسی می‌شود؛ `CREATE TABLE IF NOT EXISTS public.yehja_abandoned_carts` فقط برای محیط تازه/محلی؛ `SECURITY INVOKER`، `search_path=''`، `EXECUTE` فقط `service_role` | مستقل؛ به جدول `yehja_abandoned_carts` تکیه می‌کند (روی مقصد زنده جدول موجود است — پیش‌بررسی ۶ آن را تأیید می‌کند)؛ داده‌ای حذف نمی‌شود؛ ستون‌های جدید `claimed_by`/`claim_expires_at` در صورت نبود افزوده می‌شوند |
| 10 | `20261230100000_abandoned_cart_coupon_issue_unique.sql` | **AUDIT-04 نهایی**: partial UNIQUE INDEX روی `(data->>'issuedCartId')` فقط برای `issuedFor='abandoned_cart'` (+`issuedCartId` غیرNULL) | فقط فایل آمادهٔ بازبینی؛ **اجرا نشده**؛ به `yehja_coupons` هیچ ستون/تغییر داده‌ای نمی‌دهد؛ rollback = `DROP INDEX`؛ **پیش‌بررسی اجباری قبل از اعمال: کوئری تکراری `issuedCartId` در بخش ۶الف باید صفر ردیف بدهد؛ حتی یک ردیف ⇒ توقف اجرای migration** |

**رفتار ارسال سبد رهاشده (AUDIT-04، دقیق و صریح):**

- «تحویل» یعنی **حداقل یک کانال موفق** (ایمیل **یا** پیامک) — هرگز موفقیتِ هر دو کانال ادعا نمی‌شود. اگر دقیقاً یک کانال موفق باشد (**partial delivery**): همان اجرا «موفق» حساب می‌شود، `notified_at` ثبت می‌شود، `notify_count` یک واحد افزایش می‌یابد، و audit (`cart_remind`) با `email_delivered`/`sms_delivered` جداگانه (و **بدون شماره تلفن**) ثبت می‌شود. **کانال ناموفق در اجرای بعدی retry نمی‌شود** (چون `notified_at` ثبت شده و eligibility فاصله حداقل ۷ روز را می‌خواهد) — این تصمیم آگاهانه و مستند است، نه باگ.
- **هر دو کانال شکست خوردند**: `notified_at` هرگز تنظیم نمی‌شود؛ claim با CAS و شرط `claimed_by=<worker>` آزاد می‌شود؛ `notify_count` یک واحد افزایش می‌یابد (تلاش مصرف‌شده، کنترل‌شده)؛ retry مجاز است تا سقف فعلی (`notify_count<3` ⇒ حداکثر ۳ تلاش).
- اگر release PATCH با شکست مواجه شود/claim از دست رفته باشد: سبد دست‌نخورده می‌ماند، `security_event` (`abandoned_cart_release_failed`) ثبت می‌شود، و claim با TTL (پیش‌فرض ۱۵ دقیقه) منقضی و بازیابی می‌شود.
- `coupon_code` پایدارِ ماندگارشده روی سبد در retryها reuse می‌شود (هیچ کد جدیدی ساخته نمی‌شود).
- **finalize** فقط پس از ≥۱ کانال موفق و با CAS روی `claimed_by=<worker>` انجام می‌شود؛ اگر claim در میانهٔ پرواز از دست رفته باشد، چیزی نوشته نمی‌شود، `sent` افزایش نمی‌یابد، و `security_event` (`abandoned_cart_finalize_lost`) ثبت می‌شود. ارسال در آن لحظه ممکن است انجام شده باشد — **at-least-once** صادقانه برقرار است.
- محدودیت ساختاری at-least-once (providerها idempotency ندارند) و پنجرهٔ crash بین ارسال و finalize: **حذف‌نشدنی بدون idempotency-key سمت provider یا صف بیرونی با deduplication**؛ فقط مستند شده است.
- دو worker هرگز claim یکسانی ندارند (SKIP LOCKED). هیچ worker نمی‌تواند claim متعلق به worker دیگر را آزاد/finalize کند (CAS روی `claimed_by`).
- **صدور کوپن exactly-once در فاصلهٔ crash (AUDIT-04 نهایی)**: کوپن یادآوری با **شناسهٔ قطعیِ** مشتق از سبد (`cpn-ac-<safe>-<fnv1a(cartId)>`) و با گره `data.issuedFor='abandoned_cart'` و `data.issuedCartId=<cartId>` ساخته می‌شود. قبل از ساخت، lookup با `data->>issuedCartId` انجام می‌شود؛ پس از crash (حتی اگر `coupon_code` روی سبد هیچ‌گاه ثبت نشده باشد) اجرای مجدد همان کوپن را پیدا و reuse می‌کند — کوپن تکراری عملاً حذف می‌شود. کوپنِ گره‌خورده به یک سبد هرگز برای سبد دیگر reuse نمی‌شود (هم توسط فیلتر lookup و هم توسط assert دیفنس-در-عمق روی `issuedCartId`).
- **persist `coupon_code` و claim ownership**: ذخیرهٔ `coupon_code` فقط با CAS روی `claimed_by=<worker>` و با تأییدِ **دقیقاً یک ردیفِ تغییرکرده** (`return=representation`) انجام می‌شود. **HTTP موفق با صفر ردیف تغییرکرده ⇒ claim مالِ ما نیست**: هیچ ایمیل/SMS ارسال نمی‌شود، هیچ ردیفی دست‌نخورده نمی‌ماند (release هم زده نمی‌شود)، و `security_event` (`abandoned_cart_claim_lost_before_send`) ثبت می‌شود.
- **revalidation مالکیت قبل از ارسال**: درست پیش از ارسال یک خواندن ساده (`claimed_by=<worker>`) انجام می‌شود؛ اگر صفر ردیف برگردد (claim بین persist و ارسال از دست رفته) هیچ ارسالی انجام نمی‌شود و `security_event` ثبت می‌شود. پنجرهٔ باقی‌مانده (بعد از revalidation تا رسیدن به provider) ناگزیر است و در at-least-once مستند است.
- **فایل migration آمادهٔ بازبینی (اجرا نشده)**: `20261230100000_abandoned_cart_coupon_issue_unique.sql` — partial UNIQUE INDEX روی `(data->>'issuedCartId')` فقط برای `issuedFor='abandoned_cart'`؛ صدور تکراری برای یک cart حتی در صورت بروز باگ در لایهٔ اپلیکیشن هم ممکن نخواهد بود. این migration فقط فایل است؛ بازبینی و اعمال آن به‌عهدهٔ مالک است. بدون آن هم مسیر اپلیکیشن (شناسهٔ قطعی + persist-CAS با تأیید یک ردیف) کوپن تکراری تولید نمی‌کند — و پنجرهٔ بسیار کوچکِ اجرای هم‌زمان ساخت کوپن نیز توسط همین CAS خنثی می‌شود (یک worker ارسال می‌کند و دیگری متوقف می‌شود). هارنِس محلی `abandoned_cart_coupon_unique_local.mjs` روی Embedded-PG پاس کرده است (S1–S7، فقط محلی؛ روی مقصد واقعی اجرا نشده).

نکته‌های کلیدی:
- Migration شمارهٔ **۱** پیش‌بررسی دارد: اگر در `yehja_orders` برای `(user_id, idempotencyKey)` **تکرار وجود داشته باشد**، خطای `migration aborted: % duplicate (user_id, idempotencyKey) group(s) found; no data was changed` رخ می‌دهد و **هیچ تغییری** اعمال نمی‌شود (بدون rollback نیاز است).
- Migration شمارهٔ **۶** جدید است (رفع AUDIT-01): `yehja_quote_coupon` را فقط با `CREATE OR REPLACE` جایگزین می‌کند؛ **هیچ داده‌ای را لمس نمی‌کند** و هیچ precheck لازم ندارد. اعمال آن «رفتار امن» برای کوپن‌های phone-audience با `phones` خراب/مفقود/خالی فعال می‌کند؛ تا **قبل** از اعمال آن، کوپن‌های خراب همچنان توسط تابع فعلی «قابل‌مصرف» اعلام می‌شوند — به همین دلیل پیش‌بررسی (ب-۵) باید **قبل** از تصمیمِ اعمال اجرا شود.
- Migration شمارهٔ ۳ هم در صورت وجود تیکت با `status` خارج از `open/answered/closed` abort می‌شود — قبل از اعمال باید با کوئری بخش ۶ بررسی شود.
- Migrationها `CREATE OR REPLACE`/`IF EXISTS`/`ADD COLUMN IF NOT EXISTS`-محورند و **ارجاع‌پذیر به عقب نیستند** (بخش ۹).
- اعمال دوبارهٔ Migrationها idempotent است (تست محلی روی اسکیمای پاک آن را تأیید کرده است).
- هیچ‌کدام از Migrationها دادهٔ کاربر را پاک نمی‌کند؛ فقط schema/policy/تابع و حذف کنترل‌شدهٔ ایندکس/تابع legacy را انجام می‌دهند.
- **coupling لایهٔ TypeScript با migrationها (AUDIT-02/03/04)**: کد `admin-api` جدید به‌جای PATCHها از RPCهای شمارهٔ ۷–۹ صدا می‌زند. اگر Edge Function جدید **قبل** از اعمال migrationهای ۷ تا ۹ deploy شود: `coupon_check` با `۵۰۳` (fail-closed) پاسخ می‌دهد؛ `ticket_reply`/`ticket_admin_reply` با `۵۰۰` (RPC پیدا نمی‌شود) پاسخ می‌دهند؛ `abandoned_cart_run` با **صفر** سبد پردازش می‌کند (fail-closed؛ هیچ ارسالی انجام نمی‌شود) — یعنی هیچ فساد داده‌ای رخ نمی‌دهد ولی قابلیت‌ها از کار می‌افتند. **ترتیب امن: اول migrationهای ۷ تا ۹ (یا حداقل ۸)، بعد deploy تابع.** اگر deploy تابع زودتر انجام شد، SQL را با تأخیر اعمال کنید یا قبل از deploy تابع منتظر بمانید.
- **لایهٔ TypeScript (`admin-api`)**: اصلاح AUDIT-01 در `couponQuote` همراه همین PR در `supabase/functions/admin-api/index.ts` است؛ اثر واقعی آن با **deploy جداگانهٔ Edge Function** اعمال می‌شود. migration شمارهٔ ۶ مستقل از deploy است؛ هر دو (SQL + Edge) لازم‌اند؛ deploy فقط با تصمیم مالک.

## ۵. توابع Edge Function — نسخه‌ها، تنظیمات و تفکیک مسئولیت‌ها

| تابع | وضعیت Production (گزارش مالک) | این PR چه می‌کند |
|---|---|---|
| `admin-api` | v28 (قدیمی؛ مسیر قدیمی `usedByPhones` / PATCH غیرترنزاکشنال) | منبع جدید: `supabase/functions/admin-api/index.ts` (فایل یکپارچه: کوپن + سفارش + کنسل + تیکت + مدیریت + پروفایل) |
| `send-sms-hook` | v16 | **بدون تغییر** — خارج از این PR |

تفکیک صریح متغیرهای محیطی تابع `admin-api` (مقادیر **نمایش داده نمی‌شوند**):

**۵.۱ متغیرهای پیش‌فرض reserved (Runtime تامینی Supabase)** — این‌ها توسط Runtime لبه (به هر تابع) به‌صورت خودکار تزریق می‌شوند و **هرگز نباید دستی override/unset شوند**:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

**۵.۲ تنظیم `verify_jwt` (سطح gateway، نه کد تابع)** — کنترل می‌کند که آیا هر درخواست بدون JWT معتبرِ Supabase رد می‌شود یا خیر:
- وضعیت فعلی `verify_jwt` روی Production **نامعلوم** است و باید قبل از استقرار توسط مالک در داشبورد/CLI بررسی شود (برای هر تابع جداگانه).
- این سند `verify_jwt` را تغییر نمی‌دهد؛ تغییر آن به‌معنای تغییر سیاست احراز هویت پنل مدیریت است و صرفاً با تصمیم مالک.
- اگر `verify_jwt` درست تنظیم نشده باشد، یا درخواست معتبر (پنل admin) رد می‌شود، یا مسیرهای احرازشده بی‌حفاظ می‌مانند — هر دو حالت باید قبل از deploy شناسایی و توسط مالک اصلاح شوند.

**۵.۳ متغیر custom (اختصاصی admin-api؛ توسط مالک set می‌شود)**
- `OWNER_PHONE`: فقط برای allow-list مالک؛ از ENV خوانده می‌شود؛ **fail-closed** (در صورت unset/نامعتبر ⇒ هیچ‌کس owner نیست)؛ مقدارش هرگز نمایش/لاگ/ذخیره نمی‌شود؛ از پنل قابل تغییر نیست؛ از table `yehja_secrets` خوانده نمی‌شود.

**۵.۴ Secret registry ادمین (سایر کلیدها — نه پیش‌فرض Supabase و نه OWNER_PHONE)**
- مثال‌ها: `SNAPPAY_CLIENT_SECRET`، `DIGIPAY_CLIENT_SECRET`، `SECURITY_WEBHOOK_SECRET`، `SEND_SMS_HOOK_SECRET` — هرکدام یا از ENV خواندنی‌اند یا از جدول `yehja_secrets` (وجود جدول روی Production **نامعلوم** — بررسی شود). مقدارها اینجا نیستند و نباید در گزارش‌ها چاپ شوند.

## ۶. اعتبارسنجی پیش از استقرار (بدون تغییر داده — فقط خواندن)

همهٔ کوئری‌های زیر «فقط مستندات؛ اجرا نشده»اند. همگی read-onlyاند و روی Production صرفاً پس از تأیید مالک اجرا می‌شوند.

```sql
-- (الف) تکراری‌های (user_id, idempotencyKey) — باید صفر باشد، وگرنه migration شمارهٔ ۱ abort می‌شود
SELECT user_id, data->>'idempotencyKey' AS key, count(*)
FROM public.yehja_orders
WHERE data ? 'idempotencyKey'
GROUP BY user_id, key
HAVING count(*) > 1;
```

```sql
-- (ب) کوپن‌های با دادهٔ خراب — باید صفر ردیف باشد
-- (ب-۱) خودِ ستون data باید object باشد
SELECT id, code, 'data_not_object' AS issue
FROM public.yehja_coupons
WHERE data IS NULL OR jsonb_typeof(data) <> 'object';

-- (ب-۲) usedCount: عدد صحیحِ نامنفیِ ≤ ۲٬۱۴۷٬۴۸۳٬۶۴۷
SELECT id, code, 'usedCount' AS issue
FROM public.yehja_coupons
WHERE jsonb_typeof(data) = 'object' AND data ? 'usedCount'
  AND CASE
        WHEN jsonb_typeof(data->'usedCount') = 'number'
        THEN trunc((data->'usedCount')::text::numeric) <> (data->'usedCount')::text::numeric
             OR (data->'usedCount')::text::numeric < 0
             OR (data->'usedCount')::text::numeric > 2147483647
        ELSE TRUE
      END;

-- (ب-۳) usedByPhoneCounts: object باشد و تمام مقادیر آن عدد صحیحِ نامنفی ≤ ۱٬۰۰۰٬۰۰۰ (همان مرز RPCها) و تمام کلیدها غیرخالی
SELECT id, code, 'usedByPhoneCounts_not_object' AS issue
FROM public.yehja_coupons
WHERE jsonb_typeof(data) = 'object' AND data ? 'usedByPhoneCounts'
  AND jsonb_typeof(data->'usedByPhoneCounts') <> 'object';

SELECT c.id, c.code, 'usedByPhoneCounts[' || kv.key || ']' AS issue
FROM public.yehja_coupons c
CROSS JOIN LATERAL jsonb_each(c.data->'usedByPhoneCounts') AS kv(key, value)
WHERE jsonb_typeof(c.data) = 'object'
  AND jsonb_typeof(c.data->'usedByPhoneCounts') = 'object'
  AND (coalesce(btrim(kv.key), '') = ''                       -- کلید خالی
       OR CASE
            WHEN jsonb_typeof(kv.value) = 'number'
            THEN trunc((kv.value)::text::numeric) <> (kv.value)::text::numeric  -- غیرصحیح
                 OR (kv.value)::text::numeric < 0
                 OR (kv.value)::text::numeric > 1000000                          -- فراتر از مرز per-phone RPCها
            ELSE TRUE
          END);

-- (ب-۴) usedByPhones: array باشد و تمام عناصر آن رشتهٔ غیرخالی باشند
SELECT id, code, 'usedByPhones_not_array' AS issue
FROM public.yehja_coupons
WHERE jsonb_typeof(data) = 'object' AND data ? 'usedByPhones'
  AND jsonb_typeof(data->'usedByPhones') <> 'array';

SELECT c.id, c.code, 'usedByPhones[' || a.ord || ']' AS issue
FROM public.yehja_coupons c
CROSS JOIN LATERAL jsonb_array_elements(c.data->'usedByPhones') WITH ORDINALITY AS a(value, ord)
WHERE jsonb_typeof(c.data) = 'object'
  AND jsonb_typeof(c.data->'usedByPhones') = 'array'
  AND (jsonb_typeof(a.value) <> 'string' OR coalesce(a.value#>>'{}', '') = '');
```

```sql
-- (ج) تیکت‌های با status نامعتبر — باید صفر باشد (وگرنه migration شمارهٔ ۳ abort)
SELECT id, status FROM public.yehja_tickets WHERE status IS NULL OR status NOT IN ('open','answered','closed');

-- (د) policyهای عمومی روی کوپن/misc/reviews (باید قبل از migration شمارهٔ ۴ موجود باشند)
SELECT tablename, policyname FROM pg_policies
WHERE schemaname='public' AND tablename IN ('yehja_coupons','yehja_misc','yehja_reviews');

-- (هـ) وجود RPC (باید قبل از استقرار صفر ردیف باشد — مطابق گزارش مالک)
SELECT proname FROM pg_proc WHERE proname='yehja_admin_update_coupon';

-- (ب-۵) پیش‌بررسی AUDIT-01: کوپن‌های مخاطب «phone» با phones مفقود/NULL/غیرآرایه/خالی/عضو غیر canonical —
--       باید توسط مالک بررسی شوند (صفر ردیف ایده‌آل نیست؛ «تشخیص» کافی است — این کوئری چیزی را تغییر نمی‌دهد).
--       نکته ۱ (NULL): predicateها به‌گونه‌ای نوشته شده‌اند که NULL هرگز ردیفی را حذف نمی‌کند.
--       نکته ۲ (ترتیب ارزیابی): هیچ تابعی آرایه‌ای خارج از «CASE» صدا زده نمی‌شود؛ بنابراین صحت کوئری
--       وابسته به ترتیبِ ارزیابیِ AND/OR در WHERE نیست و روی ورودی غیرآرایه ERROR نمی‌دهد.
SELECT id, code, 'audience_missing_phones' AS issue
FROM public.yehja_coupons
WHERE data IS NOT NULL
  AND jsonb_typeof(data) = 'object'
  AND jsonb_typeof(data->'audience') = 'string'
  AND data->>'audience' = 'phone'
  AND (
        NOT (data ? 'phones')                      -- کلید مفقود
        OR data->'phones' IS NULL                  -- JSON null
        OR jsonb_typeof(data->'phones') IS DISTINCT FROM 'array'
        OR CASE WHEN jsonb_typeof(data->'phones') = 'array'
                THEN jsonb_array_length(data->'phones') = 0
                ELSE false END                      -- آرایهٔ خالی (CASE ⇒ jsonb_array_length فقط روی آرایه اجرا می‌شود)
      );

SELECT c.id, c.code, 'phone_member[' || a.ord || ']' AS issue
FROM public.yehja_coupons c
CROSS JOIN LATERAL (
  SELECT value, ord
  FROM jsonb_array_elements(
         CASE WHEN jsonb_typeof(c.data->'phones') = 'array'
              THEN c.data->'phones' ELSE '[]'::jsonb END   -- هرگز روی غیرآرایه اجرا نمی‌شود
       ) WITH ORDINALITY AS x(value, ord)
) AS a(value, ord)
WHERE jsonb_typeof(c.data) = 'object'
  AND jsonb_typeof(c.data->'audience') = 'string'
  AND c.data->>'audience' = 'phone'
  AND (jsonb_typeof(a.value) <> 'string'
       OR (a.value #>> '{}') !~ '^09[0-9]{9}$'
       OR char_length(a.value #>> '{}') <> 11
       OR octet_length(a.value #>> '{}') <> 11);

-- (ب-۶) پیش‌بررسی AUDIT-01 (لایهٔ audience): مقدار audience موجود که رشتهٔ معتبر نباشد یا ناشناخته باشد —
--       این کوپن‌ها پس از اعمال migration شمارهٔ ۶ «نامعتبر» اعلام می‌شوند (fail-closed) — قبل از اعمال باید مشخص شوند.
SELECT id, code, 'audience_value' AS issue
FROM public.yehja_coupons
WHERE data IS NOT NULL
  AND jsonb_typeof(data) = 'object'
  AND (data ? 'audience')
  AND ( jsonb_typeof(data->'audience') IS DISTINCT FROM 'string'
        OR data->>'audience' NOT IN ('all', 'new', 'phone') );

-- (و) آمار کوپن‌ها برای ممیزی قبل از استقرار (فقط خواندن)
SELECT code,
       CASE WHEN jsonb_typeof(data) = 'object' AND jsonb_typeof(data->'usedCount') = 'number'
            THEN (data->'usedCount')::text::numeric ELSE NULL END AS used_count,
       CASE WHEN jsonb_typeof(data->'usedByPhoneCounts') = 'object'
            THEN (SELECT count(*) FROM jsonb_each(data->'usedByPhoneCounts')) ELSE 0 END AS phones
FROM public.yehja_coupons
ORDER BY used_count DESC NULLS LAST;
```

> توجه:
> - کوئری‌های (ب-۲ تا ب-۴) هیچ casting کور ندارند: اول `jsonb_typeof` بررسی می‌شود و cast فقط روی مقادیری انجام می‌شود که نوعشان `number` است. این کوئری‌ها روی دادهٔ خراب **ارور نمی‌دهند** و ردیف پرمسئله را برمی‌گردانند.
> - **(ب-۵/ب-۶ — AUDIT-01)** پیش‌بررسی‌ها از الگوی `NOT (data ? 'phones')` استفاده می‌کنند؛ چون `data ? 'phones'` برای مفقود بودن FALSE است، سه‌-حالتیِ NULL نمی‌تواند ردیفی را از گزارش بیرون کند. **نکتهٔ مهم (ترتیب ارزیابی)**: `jsonb_array_length`/`jsonb_array_elements` فقط داخل شاخهٔ درستِ `CASE` صدا زده می‌شوند؛ چون در SQL ترتیب ارزیابیٔ شرط‌های WHERE تضمین‌شده نیست، این CASE امنیت اجرای کوئری را روی دادهٔ غیرآرایه تضمین می‌کند (این نسخهٔ جدید، معادل قدیمی که `jsonb_array_elements` را در FROM با فیلتر WHERE محافظت می‌کرد، بازنویسی‌شدهٔ امن‌تر است). اگر کوئری (ب-۵/ب-۶) ردیفی برگرداند، اعمال migration شمارهٔ ۶ باعث می‌شود آن کوپن‌ها (فقط آن‌ها) دیگر قابل مصرف نباشند — **این همان هدف fail-closed است**؛ تصمیم با مالک است که قبل از اعمال، دادهٔ آن کوپن‌ها اصلاح شود یا خروجی migration همان‌گونه پذیرفته شود. هیچ‌کدام از این کوئری‌ها داده‌ای را تغییر نمی‌دهند.
> - **سخت‌گیری canonical (نسخهٔ strict)**: عضویت/canonical بودن شمارهٔ همراه اکنون دقیقاً «۱۱ نویسهٔ ASCII» است (`char_length = 11` و `octet_length = 11` به‌همراه `^09[0-9]{9}$`)؛ newline/CR/TAB/U+2028 پایانی، فاصلهٔ ابتدایی/انتهایی، ارقام غیرASCII و طول ≠ ۱۱ همه رَد می‌شوند — هم در لایهٔ SQL (کوئری بالا و تابع migration شمارهٔ ۶) و هم در لایهٔ TS (`isCanonicalPhone`).
> - **دو مرز مختلف**: `usedCount` باید صحیح نامنفی ≤ ۲٬۱۴۷٬۴۸۳٬۶۴۷ (سقف int4) باشد، ولی هر مقدار `usedByPhoneCounts` باید صحیح نامنفی ≤ **۱٬۰۰۰٬۰۰۰** باشد (همان مرزی که `yehja_quote_coupon`، `yehja_place_order_transactional` و `yehja_admin_update_coupon` بررسی می‌کنند).
> - کوئری (ب-۲) کوپن‌های متداول با شمارندهٔ بالا را «خراب» اعلام نمی‌کند؛ ولی هر `usedCount` خارج از int4 (مثلاً ۲٬۱۴۷٬۴۸۳٬۶۴۹) یا غیرصحیح/منفی/رشته‌ای را می‌گیرد.

## ۷. دستورات استقرار — «فقط مستندات؛ اجرا نشده»

> هیچ دستوری بدون تأیید مالک اجرا نشود. دستورات زیر صرفاً برای اجرای دستی مستند شده‌اند؛ خروجی/اجرای واقعی وجود ندارد.
> دستورات این بخش مطابق **Supabase CLI v3** نوشته شده‌اند: دستورات دیتابیس (`db push`، `migration list`، `migration repair`، `db dump`) به‌طور پیش‌فرض روی **stack محلی** اجرا می‌شوند و برای مقصد Production باید حتماً `--remote` داشته باشند؛ در CLI v2 به‌جای `--remote` از `--linked` استفاده می‌شد (در v3 منسوخ، در v4 حذف می‌شود). نسخهٔ CLI مالک مشخص نیست — قبل از اجرا `supabase --version` را بررسی کنید.
> در v3 هر تغییر روی میزبان قبل از اجرا از شما تأیید می‌گیرد (پیش‌فرض **No**)؛ در اجراهای غیرتعاملی (اسکریپت/CI/ایجنت) باید `--yes` صریحاً اضافه شود.

### ۷.۱ بررسی تاریخچهٔ Remote و پیش‌نمایش migrationهای در صف — **قبل از هر push اجباری است**

```bash
# (۰) اتصال پروژه توسط مالک (شناسهٔ پروژهٔ Production اینجا نوشته نمی‌شود)
supabase link --project-ref <PROJECT_REF>

# (۱) بررسی تاریخچهٔ Remote مرتبط با مقصد linked — خروجی دو تاریخچهٔ Local/Remote را کنار هم نشان می‌دهد
supabase migration list --remote

# (۲) پیش‌نمایش دقیق (roles/migrations/seed) روی همان مقصد؛ چیزی اعمال نمی‌شود و سؤالی نمی‌پرسد
supabase db push --dry-run --remote
```

قرائت خروجی `supabase migration list --remote`:
- مقصد دستور دیتابیس روی linked project است (`--remote`)؛ بدون آن، در v3 تاریخچهٔ **محلی** خوانده می‌شود و به‌درد Production نمی‌خورد.
- خروجی دو ستون تاریخچه (`Local` و `Remote`) برای هر نسخه نشان می‌دهد.
- **اگر هر دو یکسان باشند و همهٔ نسخه‌های Local در Remote هم باشند** ⇒ فقط migrationهای جدید اعمال می‌شوند.
- **اگر ناسازگاری بود** (معمولاً migrationهایی که مالک قبلاً دستی در SQL Editor اعمال کرده و در تاریخچهٔ CLI ثبت نشده‌اند): در v3، `db push --remote` می‌خواهد آن‌ها را **دوباره** اجرا کند. ادامه ندهید؛ اول آن‌ها را روی **همان مقصد Remote** ثبت کنید:
  - `supabase migration repair <MIGRATION_TIMESTAMP> --status applied --remote`
  - (`<MIGRATION_TIMESTAMP>` یعنی همان پیشوند timestamp فایل، مثلاً `20261227081555` — آن را با نام فایل تطبیق دهید.)
  - اگر migrationی به‌اشتباه به‌عنوان اعمال‌شده ثبت شده ولی اجرا نشده: `supabase migration repair <MIGRATION_TIMESTAMP> --status reverted --remote`
  - این دستور **فقط** جدول تاریخچه (`supabase_migrations.schema_migrations`) را اصلاح می‌کند؛ نه SQLای اجرا می‌کند و نه داده‌ای را تغییر می‌دهد؛ با این حال با تصمیم مالک انجام شود. ارجاع: `supabase migration repair --help`.
- اگر هر نسخهٔ Remote در Local نیست (Remote جلوتر است)، `db push --remote` انجام ندهید.

### ۷.۲ مسیر اجرا — یکی از این دو، نه هر دو به‌صورت ترکیبی ناقص:

**مسیر A — `db push` (توصیه می‌شود برای یک‌دستگی تاریخچه):**
```bash
supabase db push --remote   # اعمال migrationهای در صف روی مقصد linked project، به‌ترتیب بخش ۴؛ backup قبل از این مرحله الزامی است
# در v3 اجرا در محیط غیرتعاملی نیازمند --yes است؛ در حالت تعاملی پیش‌فرض «No» است
```

**مسیر B — اجرای دستی SQL Editor در داشبورد (وقتی CLI در دسترس نیست):**
1. هر فایل SQL بخش ۴ را **به‌ترتیب** در SQL Editor باز کنید (۱ → ۹).
2. فایل را **یک‌بار** کامل و به‌صورت atomically اجرا کنید؛ نیمه‌کاره رها نکنید.
3. **نکتهٔ حیاتی**: اجرای دستی در SQL Editor نسخه‌ها را در تاریخچهٔ migrationهای CLI **ثبت نمی‌کند**. در اجرای بعدی `db push --remote`، CLI همان migrationها را دوباره می‌بیند و ممکن است دوباره اجرا کند (هرچند `CREATE OR REPLACE`/`IF NOT EXISTS`-محورند، ایندکس‌حذفِ legacy و قیدها re-entrant هستند ولی ریسک بی‌معنی نیست).
4. پس از اجرای دستی، تاریخچه را برای **هر** migration اعمال‌شده با `supabase migration repair <MIGRATION_TIMESTAMP> --status applied --remote` ثبت کنید تا بعد از آن `supabase migration list --remote` و `supabase db push --remote` یک‌دست شوند. این مرحله را حتماً با مالک تأیید کنید.
5. **MIX ممنوع**: بخشی را دستی و بخش دیگر را با push انجام ندهید مگر اینکه هر دو مرحله مستند و ثبت شده باشند.

### ۷.۳ دپلوی تابع

```bash
# (۳) دپلوی تابع admin-api روی مقصد linked project (دستورات hosted-only مثل functions deploy در v3 به‌طور پیش‌فرض روی linked project اجرا می‌شوند؛ send-sms-hook عمداً دپلوی نمی‌شود)
supabase functions deploy admin-api
# در اجرای غیرتعاملی باید --yes اضافه شود؛ در حالت تعاملی پیش‌فرض «No» است

# (۴) بررسی نسخهٔ دپلوی‌شده در داشبورد (باید بالاتر از v28 باشد)
supabase functions list
```

### ۷.۴ نکتهٔ «pg_net در public schema» (هشدار Supabase Advisor)
این سند آن را رفع نمی‌کند؛ جابجایی `pg_net` به schema اختصاصی فقط به‌شرط عدم وابستگی کدها ممکن است و باید جداگانه بررسی شود. **این هشدار در محدودهٔ این استقرار نیست و حل‌نشده باقی می‌ماند.**

## ۸. اعتبارسنجی پس از استقرار

### ۸.۱ وجود RPC و حذف policyهای عمومی (کوئری‌های فقط‌خواندنی — بدون گرفتن قفل)

```sql
-- وجود RPC و امضای آن
SELECT proname, pronargs FROM pg_proc WHERE proname='yehja_admin_update_coupon';  -- انتظار: yehja_admin_update_coupon | 3

-- RPCهای AUDIT-02/03/04 (انتظار: هرکدام یک ردیف)
SELECT proname, pronargs FROM pg_proc
WHERE proname IN ('yehja_rate_check_and_incr', 'yehja_rate_outcome', 'yehja_ticket_append_reply', 'yehja_claim_abandoned_carts')
ORDER BY proname;  -- انتظار: 4 ردیف (2|4|5|4 آرگومان)
SELECT to_regclass('public.yehja_rate_limits');  -- انتظار: yehja_rate_limits (نه NULL)

-- GRANT ها: فقط service_role (انتظار: 4 تابع، همگی service_role)
SELECT p.proname, r.rolname FROM pg_proc p JOIN aclexplode(p.proacl) a ON true
JOIN pg_roles r ON r.oid = a.grantee
WHERE p.proname IN ('yehja_rate_check_and_incr', 'yehja_rate_outcome', 'yehja_ticket_append_reply', 'yehja_claim_abandoned_carts');

-- policyهای عمومی روی کوپن‌ها حذف شده باشند
SELECT tablename, policyname FROM pg_policies
WHERE schemaname='public' AND tablename='yehja_coupons';  -- انتظار: ۰ ردیف

-- نمونه خواندن از کوپن‌ها (فقط مشاهده؛ PostgREST قفل ردیف نمی‌گیرد)
SELECT code,
       CASE WHEN jsonb_typeof(data) = 'object' AND jsonb_typeof(data->'usedCount') = 'number'
            THEN (data->'usedCount')::text::numeric END AS used_count
FROM public.yehja_coupons
ORDER BY 1
LIMIT 5;
```

> **توجه صادقانه**: PostgREST/SQLِ بالا **هیچ قفل `FOR UPDATE` نمی‌گیرد** (REST روی PostgREST قفل ردیف نمی‌گذارد). قفل ردیف کوپن فقط داخل RPCها (`yehja_admin_update_coupon`، `yehja_place_order_transactional`) انجام می‌شود. این کوئری‌ها فقط «وضعیت بعد از استقرار» را مشاهده می‌کنند؛ نه اثبات احراز هویت/مجوز service_role و نه قفل‌گذاری را نمی‌سنجند. آن‌ها را روی Production فقط با تأیید مالک و به‌عنوان مشاهدهٔ یک‌باره اجرا کنید.

### ۸.۲ آزمون هم‌زمانی و حفظ شمارنده (فقط روی Staging/لوکال — روی Production اجرا نشود)

```bash
npm i --prefix /tmp/pg-tool embedded-postgres pg
PG_TOOL=/tmp/pg-tool node supabase/tests/race_place_order_local.mjs   # انتظار: «RACE-PROOF: PASS»
PG_TOOL=/tmp/pg-tool node supabase/tests/rate_limit_local.mjs          # انتظار: «RATE-LIMIT LOCAL-PG: PASS (S1–S8)»
PG_TOOL=/tmp/pg-tool node supabase/tests/ticket_append_reply_local.mjs # انتظار: «TICKET-APPEND-REPLY LOCAL-PG: PASS (S1–S11)»
PG_TOOL=/tmp/pg-tool node supabase/tests/abandoned_cart_claim_local.mjs # انتظار: «ABANDONED-CART-CLAIM LOCAL-PG: PASS (S1–S10)»
npm run test:admin-api                                                # انتظار: ۲۶۱ passed | ۱ ignored
```

چک‌های کلیدی که باید عبور کنند (هم‌زمانیِ مصرف کوپن):
- چند مصرف‌کنندهٔ هم‌زمان روی یک کوپن ⇒ `usedCount` دقیقاً به تعداد مصرف‌های موفق increment می‌شود و هیچ مصرفی گم نمی‌شود؛ «مجموع شمارنده‌ها = مجموع مصرف‌ها».
- سقف per-phone (`maxUsagePerPhone`) زیر بار هم‌زمان نقض نمی‌شود (سریالی‌سازی روی قفل ردیف کوپن).
- `expected_used_count` درست ⇒ موفق؛ غلط ⇒ خطای `P0011`؛ ارسال `usedCount` از سوی فراخواننده ⇒ `P0013`؛ دادهٔ خراب ⇒ `P0012`.
- `yehja_quote_coupon` و `yehja_place_order_transactional` «مصرف» را فقط داخل تراکنش انجام می‌دهند؛ رقابت روی همان ردیف کوپن lock می‌شود (lost-update رخ نمی‌دهد).
- کوپن خراب (مثلاً `usedByPhones` غیراصلی) هرگز «صفر» یا بازنویسی نمی‌شود؛ با `P0012` رد می‌شود.

> این آزمون‌ها نیازمند یک نمونهٔ PostgreSQLِ تستی هستند؛ اجرا روی دادهٔ Production **تأیید نشده** و **نباید** انجام شود.

### ۸.۳ آزمون سفارش واقعی (فقط Staging / محیط تست)

هیچ سفارش واقعی‌ای روی Production با اجرای این سند ثبت نمی‌شود. در Staging:

1. یک کوپن تستی با `usageLimit=1` و `maxUsagePerPhone` دلخواه بسازید.
2. از **دو حساب کاربری تستی متفاوت** دو سفارش هم‌زمان حاوی همان کد ثبت کنید؛ فقط یک سفارش باید کوپن را اعمال کند و موفق شود؛ سفارش دیگر باید با خطای کوپن (P0002) رد شود (نه موجودی دوبار decrement و نه usedCount دوبار increment).
3. `usedCount` نهایی کوپن را بررسی کنید (انتظار: ۱).
4. یک سفارش دیگر با همان کوپن بدون کد پرتکرار ثبت کنید و رفتار `usageLimit` و per-phone را تأیید کنید.
5. سفارش‌های تستی و کوپن تستی را پاک/غیرفعال کنید (دادهٔ دورریختنی).
6. اگر در Staging اجرا نداشته‌اید، این بخش «نامعلوم» باقی می‌ماند و دلیل عدم اجرا در گزارش ثبت می‌شود.

## ۶الف. اعتبارسنجی‌های پیش‌استقرار مشابه migrationهای ۷ تا ۹ (فقط خواندن)

```sql
-- وجود جدول سبدهای رهاشده و ستون‌های claim (پیش از migration ۹ باید هردو یا نباشند یا اضافه شوند)
SELECT to_regclass('public.yehja_abandoned_carts');                  -- انتظار: جدول موجود یا NULL
SELECT column_name FROM information_schema.columns
WHERE table_schema='public' AND table_name='yehja_abandoned_carts'
ORDER BY ordinal_position;                                            -- presence/absence of claimed_by/claim_expires_at مشخص می‌شود

-- RPCهای جدید نباید قبل از deploy وجود داشته باشند (اگر داشته باشند، push با خطای «duplicate» متوقف می‌شود — تصمیم با مالک)
SELECT proname FROM pg_proc
WHERE proname IN ('yehja_rate_check_and_incr', 'yehja_rate_outcome', 'yehja_ticket_append_reply', 'yehja_claim_abandoned_carts');  -- انتظار: ۰ ردیف

-- پیش‌بررسی migration ۱۰ (partial UNIQUE INDEX روی issuedCartId): هیچ issuedCartId نباید تکراری باشد
-- (کوپن‌های legacy بدون issuedCartId در data عمداً پوشش داده نمی‌شوند؛ این کوئری فقط صدورهای گره‌خورده را می‌شمارد)
SELECT data->>'issuedCartId' AS cart_id,
       COUNT(*) AS duplicate_count
FROM public.yehja_coupons
WHERE data->>'issuedFor' = 'abandoned_cart'
  AND NULLIF(data->>'issuedCartId', '') IS NOT NULL
GROUP BY data->>'issuedCartId'
HAVING COUNT(*) > 1;   -- انتظار: ۰ ردیف
```

**قاعدهٔ توقف migration ۱۰ (اجباری):** اگر کوئری بالا حتی یک ردیف برگرداند، اعمال migration ۱۰ باید **متوقف** شود و تکراری‌ها فقط به‌صورت دستی و با تصمیم مالک بررسی شوند (مثلاً «کدام کوپن کدام سبد صادر شده و آیا مصرف شده؟»). هیچ `DELETE`/`UPDATE` خودکاری نباید انجام شود؛ هیچ داده‌ای نباید حذف/بازنویسی شود؛ حتی اگر تکراری‌ها «بی‌خطر» به‌نظر برسند، index ساخته نمی‌شود تا تصمیم صریح ثبت شود. اگر صفر ردیف برگردد، اعمال migration ۱۰ از نظر داده‌ای بی‌خطر است (جز ساخت index، هیچ تغییری ایجاد نمی‌شود).

## ۹. Rollback / Forward-fix و محدودیت‌های Migration

- Migrationها `CREATE OR REPLACE` هستند؛ **drop برگشتی خودکار ندارند**؛ فایل‌های down وجود ندارند.
- `20261227081555` ایندکس legacy `yehja_orders_idempotency_key_idx` را **حذف می‌کند** — بازگردانی آن نیازمند بازسازی ایندکس است و روی دادهٔ دارای تکرار ممکن نیست مگر با پاکسازی دستی (**انجام نشود**).
- **rollback یکپارچه و بدون تناقض**:
  1. **اولویت ۱ — Forward fix**: در صورت خطای پس از استقرار، یک migration/commit اصلاحیِ کوچک ساخته و اعمال کنید (شاخهٔ اصلاحی روی همان `main`+PR #3). این مسیر فقط forward است و داده را حفظ می‌کند.
  2. **اولویت ۲ — Restore کامل از backup**: در شکست شدید (مثلاً دادهٔ خراب گسترده)، کل دیتابیس را از backup ازپیش‌آماده بازگردانید. این یعنی: تابع/SQL به نسخهٔ قبل برمی‌گردد و **دادهٔ بین backup و لحظهٔ restore از بین می‌رود**. اجرای این گزینه فقط با تأیید کتبی مالک است.
  3. **به‌هیچ‌وجه** تابع `admin-api` را به نسخهٔ v28 برنگردانید درحالی‌که اسکیما/RPC جدید روی دیتابیس اعمال شده است: v28 بدون RPC جدید و بدون Migration به‌درستی کار نمی‌کند و ترکیبِ تابع قدیمی با SQL جدید ناسازگار است. برگرداندن جزئیِ تابع به‌عنوان «rollback مستقل» مجاز نیست.
  4. **هرگز SQL را «تکه‌تکه Revert» نکنید**؛ هرگز restore روی Production بدون تأیید مالک انجام نشود.
  5. **rollback محدود migrationهای ۷ تا ۹** (فقط پس از اینکه تابع `admin-api` به نسخه‌ای جایگزین شد که از RPCهای جدید صدا نمی‌زند — هرگز روی ترکیب تابع-جدید + SQL-قدیم):
     - migration ۷: `DROP FUNCTION public.yehja_rate_outcome(text, boolean, integer, integer); DROP FUNCTION public.yehja_rate_check_and_incr(text, integer, integer); DROP TABLE public.yehja_rate_limits;`
     - migration ۸: `DROP FUNCTION public.yehja_ticket_append_reply(text, text, text, boolean, text);` — دادهٔ تیکت‌ها دست‌نخورده می‌ماند؛ فقط قابلیت اتمیک append از دست می‌رود.
     - migration ۹: `DROP FUNCTION public.yehja_claim_abandoned_carts(text, integer, integer, text[]); ALTER TABLE public.yehja_abandoned_carts DROP COLUMN IF EXISTS claimed_by, DROP COLUMN IF EXISTS claim_expires_at;` — سبدها و کوپن‌های قبلاً ساخته‌شده دست‌نخورده می‌مانند.
     - ترتیب اجباری در هر سه حالت: **اول تابع، بعد SQL**. برگرداندن SQL قبل از جایگزینی تابع = از دست رفتن قابلیت‌ها به شکل fail-closed (۵۰۳/۵۰۰/صفر پردازش) — انکار سرویسِ کنترل‌شده، نه فساد داده.

## ۱۰. معیارهای توقف / شکست (Stop & Failure Criteria)

استقرار را **متوقف** کنید اگر هر یک از موارد زیر رخ داد:
1. قبل از migration شمارهٔ ۱: پیدا شدن حتی یک گروه تکراری در `(user_id, idempotencyKey)` در `yehja_orders`.
2. `migration aborted` به‌دلیل تیکت با status نامعتبر (شمارهٔ ۳).
3. هر کوئری بخش ۶ (الف تا ج) ردیفی برگرداند.
4. `supabase migration list --remote` ناسازگاری Local/Remote نشان داد (و مالک تصمیمِ `migration repair … --remote` نگرفته است).
5. `supabase db push --dry-run --remote` migrationهایی را نشان داد که مالک انتظارشان را ندارد.
6. پس از استقرار، هر یک از این‌ها: RPC موجود نیست؛ policy عمومی روی `yehja_coupons` بازمانده؛ ۸.۱ ردیف غیرمنتظره برگرداند؛ یا خطای ۵xx روی `/admin-api` در ۵ درخواست اول.
7. هر نشانهٔ از دست رفتن/دور خوردن شمارندهٔ مصرف (باید از لاگ/smoke test Staging مشخص شود).
8. اختلاف بین نسخهٔ دپلوی‌شدهٔ `admin-api` در داشبورد و نسخهٔ گزارش‌شده توسط CLI/داشبورد.

در صورت توقف: تصمیم با مالک است؛ این Runbook بدون تأیید مالک rollback/ترمیم انجام نمی‌دهد و **Rollback همیشه مسیر بخش ۹ را طی می‌کند**.

## ۱۱. چک‌لیست قبل از استقرار مالک (Pre-deploy)

- [ ] بخش ۶الف (وجود جدول/ستون‌های `yehja_abandoned_carts` و نبود RPCهای AUDIT-02/03/04) بررسی شد.
- [ ] ترتیب «اول SQL، بعد deploy تابع» رعایت شد (بخش ۴ — یادداشت coupling)؛ در صورت deploy زودتر تابع، تصمیم توقف/ادامه در جلسهٔ مالک ثبت شد.
- [ ] backup دیتابیس گرفته و بازگردانی آن روی نمونهٔ تستی/Staging اثبات شده (بخش ۳).
- [ ] فایل‌های Storage (اگر objectی وجود دارد) جداگانه backup شده و **بازیابی آن‌ها روی Staging تست شده**؛ یا در گزارش ثبت شد که objectای وجود ندارد.
- [ ] بخش ۶ (الف تا ج) بدون ردیف اجرا و تأیید شد.
- [ ] بخش ۶ (د و هـ) مطابق انتظار است (policyهای عمومی باز؛ RPC غایب).
- [ ] `supabase migration list --remote` یکدستی Local/Remote را تأیید کرد؛ در صورت ناسازگاری، `migration repair … --remote` با تصمیم مالک انجام شد.
- [ ] `supabase db push --dry-run --remote` دقیقاً migrationهای بخش ۴ را به‌همین ترتیب نشان داد (در نسخهٔ فعلی «۹» migration؛ ۱۶+۳ جدید).
- [ ] مسیر اجرا (A یا B) با دلیل انتخاب شد؛ اگر B، ثبت تاریخچه با `migration repair … --remote` برنامه‌ریزی شد.
- [ ] `OWNER_PHONE` و سایر ENVها بدون تغییر باقی می‌مانند؛ هیچ secret جدیدی ساخته/حذف نمی‌شود.
- [ ] `verify_jwt` تابع `admin-api` در داشبورد بررسی و تأیید شد (بدون تغییر).
- [ ] تأیید شده که `send-sms-hook` دپلوی نمی‌شود (v16 بدون تغییر).
- [ ] یک «پنجرهٔ نگهداری» انتخاب شده و کاربران/پنل در جریان قرار گرفته‌اند (یا تصمیم گرفته شده بدون توقف اجرا شود).
- [ ] مالک می‌داند rollback یعنی بخش ۹ (forward fix یا restore کامل backup + از دست رفتن داده).
- [ ] بعد از استقرار، بخش ۸ کامل اجرا و نتیجه ثبت شود؛ بخش ۸.۳ (Staging) قبل/بعد استقرار مستند شود.
- [ ] نسخهٔ CLI (`supabase --version`) مشخص شد و دستورات دیتابیس با `--remote` اجرا شدند (در v3 الزامی است).

## ۱۲. کنترل‌ها، هشدارهای حل‌نشده و نامعلوم‌ها

- هیچ‌یک از دستورات این سند اجرا نشده؛ خروجی ادعاشده‌ای در گزارش مالک ثبت **نمی‌شود** مگر زمانی که واقعاً اجرا و خروجی گرفته شده باشد.
- مرز مسئولیت: این سند جایگزین تصمیم مالک نیست؛ تمام «اجرا» با تأیید مالک و ترجیحاً در یک پنجرهٔ نگهداری انجام می‌شود.
- **هشدارهای امنیتی حل‌نشده (اعلام صریح — رفع‌نشده‌اند):**
  1. leaked-password protection در Supabase Auth خاموش است.
  2. `pg_net` در schema عمومی است (advisor).
- **نامعلوم‌ها (باید در اجرای واقعی پر شوند — این سند آن‌ها را حل‌شده اعلام نمی‌کند):**
  - نسخهٔ CLI روی سیستم مالک (و اینکه پیش‌فرض مقصد دستورات دیتابیس در آن نسخه چیست؛ در CLI v3 دیتابیس‌ها `--remote` لازم دارند).
  - تعداد دقیق و هویت ردیف‌های خراب در کوپن‌ها (کوئری ۶-ب).
  - وضعیت `verify_jwt` توابع در داشبورد.
  - وجود جدول `yehja_secrets` و مقادیر آن.
  - شمارهٔ نسخهٔ نهایی `admin-api` بعد از دپلوی.
  - وجود/تعداد objectهای Storage و اندازهٔ bucketها (تعیین می‌کند که آیا backup جداگانهٔ objectها لازم است).
  - سازگاری نسبت نسخهٔ CLI با زیرفرمان `db dump`/`migration repair` (با `--help` بررسی شود).
- هیچ سکرتی در این سند نوشته نشده؛ هر مثال شامل مقدار ساختگی/جای‌گذار (`<PROJECT_REF>`, `<HOST>`) است.

---
پایان سند.
