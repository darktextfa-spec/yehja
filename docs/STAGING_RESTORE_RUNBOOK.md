# Runbook Staging — بازیابی Backup و اثبات Restore (یه جا) — دستورالعمل اجرایی فقط برای مالک

> **هیچ‌کدام از دستورها در این ریپو/برای این مأموریت اجرا نشده‌اند.** هر دستور «OWNER-GATED» است؛ ترتیب را عوض نکنید؛ هر گام را فقط پس از ثبت شواهد گام قبلی اجرا کنید.
> مرجع تصمیم و rationale: `G2_G3_BLOCKER_RESOLUTION_PLAN.md` (+ ضمیمهٔ A). این سند همان «پلن» را به **دستورالعمل قابل اجرا** تبدیل می‌کند و تعارضی با آن ندارد.
> Refها فقط ماسک‌شده: پروداکشن `mxok…cxt` · مقصد استیج (نمونه): `<stage-ref>` · پسوردها/کلیدها **هرگز** در این سند نوشته نمی‌شوند و هرگز نباید commit شوند.
> تاریخ نگارش: 2026-12-29 · وضعیت گیت‌ها در نگارش: **G2 BLOCKED · G3 BLOCKED · migration ۱۰ = شورون هیچ تا تأیید صریح پیش‌شرط‌هایش**.

---

## ۰. کنترل‌های پیش‌Restore (چک‌لیست اجباری — پیش از هر دستور)

**هر مورد باید «✔ مستند» یا «توقف مأموریت» شود؛ «فرض می‌کنم» مجاز نیست.**

- [ ] **C-01 مقصد مستقل و هویتش تأیید شده**: ref استیج ≠ ref پروداکشن؛ اپراتور آن را در داشبورد (عنوان/Region/ref در URL) تأیید می‌کند و `SELECT current_database(), inet_server_addr(), version();` را **فقط به‌عنوان مشاهده** ثبت می‌کند (IP شناسهٔ پروژه نیست؛ عنوان داشبورد + ref شناسهٔ واقعی است).
- [ ] **C-02 هیچ کلید/credential پروداکشن در استیج استفاده نمی‌شود**: `SUPABASE_URL`/publishable/service_role استیج **جدا و جدید**؛ پسورد دیتابیس استیج **جدا**؛ secret‌های `admin-api` استیج **mock/جعلی**؛ هیچ secret واقعی (Onboard/Snappay/Digipay/پیامک/ایمیل) در استیج.
- [ ] **C-03 تمام خروجی‌های بیرونی مسدود و قابل اثبات**: هیچ `cron.job` فعال؛ هیچ webhook/pg_net payload؛ هیچ endpoint پیامک/ایمیل/PSP واقعی؛ اثبات: خروجی `SELECT count(*) FROM cron.job;` (=۰) و عدم وجود scheduler خارجی؛ تست ارسال روی **sandbox فقط** انجام می‌شود.
- [ ] **C-04 extensions دارای side-effect خنثی می‌شوند** (§۳-۸) قبل از اولین تست.
- [ ] **C-05 dump رمزگذاری‌شده و خارج از Git/SPA/CDN/داشبورد** است: `gpg -c` حداقل؛ SHA256 ثبت؛ فقط روی دیسک رمزشدهٔ مالک؛ به‌هیچ‌وجه در ریپو، build artifacts، object storage عمومی یا ایمیل.
- [ ] **C-06 دسترسی محدود**: فقط مالک + اپراتور با حساب اختصاصی استیج؛ service_role استیج جایی چاپ/commit نمی‌شود؛ لاگ هر گام بدون مقادیر secret.
- [ ] **C-07 حداقل‌سازی PII**: انتقال فقط برای بستن G2/G3 ضروری است؛ هیچ dump/restore «برای بکاپ رهبری/تحلیل محصول» انجام نمی‌شود؛ هرچه برای G3 نباشد منتقل/نگه‌داری نمی‌شود.
- [ ] **C-08 زمان و روش scrub/حذف بعد از gateها** ثبت شده (تاریخ + روش: scrub با UPDATE ساختگی‌های سریال، یا حذف کل پروژهٔ استیج).
- [ ] **C-09 MFA روی حساب Owner سازمان روشن است**؛ بدون آن هیچ مرحله‌ای شروع نمی‌شود.
- [ ] **C-10 مجوز کتبی مالک برای پنجرهٔ backup + restore + خنثی‌سازی** ثبت شده (پیام/ایمیل/تیکت داخلی؛ ارجاع در گزارش بستن گیت).

---

## ۱. پیش‌نیاز ابزاری — نسخه‌ها و سازگاری (غیرقابل چشم‌پوشی)

1. **PostgreSQL client tools نسخه ≥ 17**: پروداکشن روی **PG 17.12** اجرا می‌شود. `pg_dump` ≤ 16 با خطای `aborting because of server version mismatch` شکست می‌خورد.
   - مطمئن‌ترین راه: Docker تصویر رسمی `postgres:17` — اجرا از داخل آن با `--network host` یا از طریق connection string مستقیم؛ یا نصب `postgresql-client-17` روی سیستم عملگر.
   - پیش از هر چیز: `pg_dump --version` و `pg_restore --version` و `psql --version` — هر سه باید ≥ 17.
2. **اتصال مستقیم** (`db.<ref>.supabase.co:5432`) با **پسورد دیتابیس** — **نه** `service_role`؛ **نه** Transaction pooler (۶۵۴۳)؛ Session pooler فقط در نبود direct.
3. **فضای دیسک** ≥ ۲× حجم تخمینی dump + محاسبات restore؛ مسیر روی دیسک محلی رمزشده.
4. **CLI**: `npx supabase --version` باید گزارش شود (مرجع این سند: **3.8.0**؛ دستورات این سند با v3 نوشته شده‌اند: `--remote`، `migration list`، `--dry-run`). در v3 تأییدهای تعاملی پیش‌فرض **No** است؛ در اجرای غیرتعاملی فقط با `--yes` صریح — **در این runbook هیچ دستور تغییردهنده‌ای بدون تأیید مالک اجرا نمی‌شود**.
5. **هماهنگی زمانی**: پنجرهٔ restore در ساعت کم‌ترافیک؛ پروداکشن در این پنجره **فقط خواندنی** است (pg_dump قفل نمی‌گیرد؛ ولی فشار I/O می‌آورد؛ با مالک هماهنگ شود).

---

## ۲. پوشش کامل dump — دقیقاً چه چیزی می‌آید و چه چیزی نمی‌آید

### ۲-۱. اسکیماها و محتوای آن‌ها
| اسکیما | چه چیزی در آن است | شمول dump | اقدام روی استیج |
|---|---|---|---|
| `public` | همهٔ جداول برنامه (`yehja_*`)، توابع، triggers، RLS، policies، extensions که در public آمده‌اند | **DDL + data** (custom format) | بازیابی کامل — اسکیمای خالی است |
| `auth` | کاربران (hashed passwords، phone/email)، sessions، identities، hooks تنظیماتی نیست؛ `auth.schema_migrations` | **فقط data** با exclusions (§۳-۴) | درج در اسکیمای موجود قالب |
| `storage` | متادیتای `storage.objects`/`buckets` + `storage.migrations` | data-only **اختیاری**؛ تقریباً خالی در این پروژه | فقط bucketها بازسازی شوند (§۶) |
| `vault` | secrets رمزنگاری‌شده | ردیف‌ها می‌آیند ولی **بدون root key غیرقابل‌خواندن** | رد ignore؛ secrets استیج را جدا mock کنید |
| `supabase_migrations` | تاریخچهٔ اعمال (۱۶ base + deltas بعداً) | DDL+data یا data-only (جدول از قبل هست) | برای یک‌دستی `migration list` ضروری |
| `cron` (اگر وجود دارد) | jobهای زمان‌بندی | **مستثنی** | ساخت/حذف دستی پس از خنثی‌سازی (§۳-۸) |
| `realtime`/`graphql`/custom | تنظیمات realtime | عدم نیاز (تنظیمات در داشبورد است) | بازسازی دستی در صورت نیاز |

### ۲-۲. چه چیزی هرگز با dump نمی‌آید
- **Roles کلاستری** (pg_dump هیچ‌گاه role تعریف نمی‌کند)؛ Supabase-managed roles (`anon`, `authenticated`, `service_role`, `supabase_auth_admin`, `supabase_storage_admin`, `supabase_realtime_admin`, `supabase_replication_admin`, `supabase_read_only_user`, `dashboard_user`, `supabase_admin`, `postgres`) **هر دو پروژه از قبل دارند** — دست نزنید؛ **هرگز** `CREATE/DROP/ALTER` روی آن‌ها نزنید؛ dump منطقی ACLها را با نام roleها ذخیره می‌کند و چون نام‌ها یکسان‌اند، GRANTها روی استیج درست اعمال می‌شوند.
- **Custom roles**: اگر پروداکشن role سفارشی دارد (باید با `SELECT rolname FROM pg_roles WHERE rolname NOT LIKE 'pg\_%' AND rolname NOT LIKE 'supabase%'` فهرست و مستند شود)، باید به‌صورت دستی روی استیج ساخته شوند (فقط با مجوز مالک؛ معمولاً هیچ).
- **پسورد roleها**: ناشناخته/غیرضروری — از `--role-only` فقط برای بازسازی **custom** roles استفاده کنید و خروجی را **هرگز commit نکنید**.
- **Auth settings** (Site URL، redirects، SMTP، hooks، MFA policy، JWT expiry، captcha): در DB نیست — از داشبورد به‌صورت دستی در استیج بازسازی کنید؛ هیچ secret آن‌ها در این ریپو نمی‌آید.
- **Storage object bytes** (خود فایل‌ها): dump فقط متادیتا را دارد؛ اگر objectی هست، انتقال جدا با API/rclone (§۶-۳).
- **Vault root key**: همراه restore فیزیکی می‌آید؛ با مسیر منطقی **هرگز** — یعنی secrets در استیج بی‌معنا هستند؛ mock کنید.
- **Realtime publication/replication slots**: به‌صورت صحیح منتقل نمی‌شوند؛ اگر realtime لازم است، در استیج بازسازی دستی کنید.

---

## ۳. راه صحیح dump → restore (نسخهٔ فنی سخت‌شده)

**اصل طلایی: اول روی یک کانتینر/محیط scratch کاملاً خالی بازیابی کنید، صحت آن را اثبات کنید، و تازه سپس همان نتیجه را به استیج Supabase منتقل کنید. ریستور مفصل مستقیم روی استیج ممنوع است.**

### ۳-۱. dump از پروداکشن (فقط خواندن؛ OWNER-GATED؛ پنجرهٔ off-peak)
```bash
# OWNER-GATED — اجرا نشده. pg_dump ≥ 17.
export PROD_DIRECT_URL='postgresql://postgres:<PROD_DB_PASSWORD>@db.<mxok…cxt>.supabase.co:5432/postgres'
DATE=$(date +%F-%H%M)
pg_dump "$PROD_DIRECT_URL" --format=custom --no-owner --no-privileges \
        --file="yehja-prod-$DATE.dump"
sha256sum "yehja-prod-$DATE.dump" > "SHA256SUMS-$DATE.txt"
gpg --yes --cipher-algo AES256 --symmetric "yehja-prod-$DATE.dump"   # یا --recipient برای کلید pub
```
- **مهم:** dump شامل همهٔ اسکیماهاست (نیازی به فهرست نیست)؛ `cron` و `pg_net` داده‌های صفشان را می‌گیرند — **حذفشان بعد از restore اجباری است (§۳-۸)**؛ گزینهٔ تمیزتر: داشبورد → Database → Extensions بررسی کنید و اگر `cron` استفاده می‌شود، **ابتدا jobها را در پروداکشن دست نخورده رها کنید و در dump واقعاً نادیده نگیرید** — چون pg_dump امکان نادیده‌گرفتن یک‌جدول را تمیز می‌دهد ولی اثبات‌پذیری را سخت می‌کند؛ خنثی‌سازی پس از restore قطعی است.
- `pg_dump` قفل نوشتنی نمی‌گیرد؛ ولی I/O و حافظه می‌گیرد؛ off-peak.
- اگر پروداکشن بسیار بزرگ است (چند GB+)، به جای `--format=custom` از dump مستقیم با `--jobs` برای restore روی scratch استفاده کنید؛ restore به استیج هم `--jobs=4`.

### ۳-۲. بازیابی روی scratch (اثبات صحت — هرگز روی پروداکشن)
```bash
# OWNER-GATED — روی یک PostgreSQL 17 داخلی/داکر، بدون هیچ ارتباطی با پروداکشن.
docker run -d --name yehja-scratch -e POSTGRES_PASSWORD=scratch-only -p 55444:5432 postgres:17
docker exec -i yehja-scratch pg_restore -U postgres --no-owner --no-privileges --jobs=4 \
       -d postgres < "yehja-prod-$DATE.dump"
```
- روی scratch: **هیچ** سرویس/شبکهٔ بیرونی نباید تعریف شود؛ این مرحله فقط صحت dump را اثبات می‌کند و پایگاه evidence است.
- اگر scratch خطا داد (مثلاً object از extension نبود): **توقف**؛ گزارش؛ repair از مسیر مالک.

### ۳-۳. ساخت «بستهٔ استیج» از scratch (دو فایل جدا + exclusions)
```bash
# OWNER-GATED — روی scratch:
pg_dump "$SCRATCH_URL" --format=custom --schema=public  --file=public-$DATE.dump
# دادهٔ auth بغیر از bookkeepingهای قالب تازه:
pg_dump "$SCRATCH_URL" --format=custom --schema=auth --data-only \
        --exclude-table-data=auth.schema_migrations \
        --exclude-table-data=auth.refresh_tokens \
        --file=auth-data-$DATE.dump          # refresh_tokens را برای امنیت دستور می‌دهیم حذف شوند
# تاریخچهٔ migration (DDL لازم نیست — جدول در پروژهٔ تازه هست):
pg_dump "$SCRATCH_URL" --format=custom --schema=supabase_migrations --data-only --file=migrations-data-$DATE.dump
sha256sum public-$DATE.dump auth-data-$DATE.dump migrations-data-$DATE.dump > SHA256SUMS-PACK-$DATE.txt
```
- **چرا این تفکیک؟** پروژهٔ تازهٔ Supabase از قبل `auth`/`storage`/`supabase_migrations` را دارد؛ بازیابی DDLهای آن‌ها خطا/تکرار می‌دهد. public خالی است → DDL+data سالم بازیابی می‌شود.
- اگر پروژهٔ مقصد از **Restore to a New Project** (مسیر C1) استفاده شود، این تفکیک حذف می‌شود و کل DB فیزیکی بازیابی می‌شود — ولی side-effectهای §۳-۸ و PII کامل را همراه دارد (تصمیم مالک).

### ۳-۴. ریستور روی استیج Supabase (OWNER-GATED؛ به ترتیب؛ هر گام با تأیید قبلی)
```bash
# 1) extensions موردنیاز از قبل ساخته شوند (نام‌ها از scratch/pg_extension):
psql "$STAGE_DIRECT_URL" -v ON_ERROR_STOP=1 -c "CREATE EXTENSION IF NOT EXISTS pgcrypto; CREATE EXTENSION IF NOT EXISTS \"uuid-ossp\"; …"
# 2) public — DDL+data (خالی ⇒ بدون تداخل):
pg_restore --no-owner --no-privileges --jobs=4 -d "$STAGE_DIRECT_URL" "public-$DATE.dump"
# 3) auth — فقط داده (حذف refresh tokens):
pg_restore --no-owner --no-privileges --data-only --disable-triggers -d "$STAGE_DIRECT_URL" "auth-data-$DATE.dump"
# 4) تاریخچهٔ migration:
pg_restore --no-owner --no-privileges --data-only -d "$STAGE_DIRECT_URL" "migrations-data-$DATE.dump"
```
- `--disable-triggers` فقط برای data-only مرحله؛ بعد از restore، triggerها دوباره فعال می‌مانند (triggerها روی session کار می‌کنند؛ پس از خروج session فعال می‌شوند).
- اگر خطای `duplicate key` روی `auth.*` رخ داد: جدول قالب استیج ردیف‌هایی داشته — فقط همان exclusions را تقویت کنید (نه پاک‌کردن دستی دادهٔ کاربر)؛ چون استیج تازه است، انتظار نمی‌رود.

### ۳-۵. خنثی‌سازی side-effectها (بلافاصله و اجباری — فقط استیج)
```sql
-- OWNER-GATED (فقط استیج؛ صفر روی پروداکشن)
SELECT jobid, jobname, schedule, command FROM cron.job;                 -- بازرسی
SELECT cron.unschedule(jobid) FROM cron.job;                            -- قطع همه (استیج!)
SELECT url FROM public.pg_net_http_request_queue;                        -- اگر وجود دارد: بازرسی
TRUNCATE TABLE …                                                        -- صف pg_net (فقط استیج)
-- webhookها / database webhooks در داشبورد: همه غیرفعال؛ endpoints به http://127.0.0.1:9 (discard) یا حذف
```
- هر integration خارجی (کاوه‌نگار/Resend/…) با کلید mock جایگزین شود؛ **حتی اگر کلید واقعی هم ست شود، هیچ schedulerی نباید آن را صدا کند.**

### ۳-۶. اثبات بازیابی — پارامترهای اجباری (همه باید PASS)
**تفاوت «هش برابر اسکیما» با «اثبات restore»:** هش فقط DDL را مقایسه می‌کند؛ **داده/روابط/auth/تاریخچه/RLS را اثبات نمی‌کند**. پس هر دو لازم‌اند:

| # | چک | روش | معیار |
|---|---|---|---|
| V-1 | row counts هر `yehja_*` در scratch == dump | `SELECT count(*)` دو سمت (اپراتور؛ مقادیر نمایش نمی‌دهد) | ۱۰۰٪ برابر |
| V-2 | `auth.users` count == | همین | برابر |
| V-3 | checksum schema-only برابر | `pg_dump --schema-only` دو سمت → نرمال‌سازی (sed حذف خط‌های timestamp/comment) → `sha256sum` | برابر یا تفاوت مستند (0 object) |
| V-4 | extensions | `SELECT extname FROM pg_extension ORDER BY 1` | مجموعه برابر |
| V-5 | RLS فعال | `SELECT relname, relrowsecurity FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r'` | برای همهٔ `yehja_*` برابر |
| V-6 | policies count/names | `pg_policies` دو سمت | برابر |
| V-7 | functions count | `pg_proc` دو سمت | برابر (پس از deltas، +۱۰ تابع/RPC) |
| V-8 | FK/check constraints | `pg_constraint` دو سمت (count by contype) | برابر |
| V-9 | sequences atval | `SELECT last_value FROM pg_sequences` on ۵ جدول کلیدی | برابر (یا بالاتر در استیج — مستند) |
| V-10 | migration history | `SELECT version, name FROM supabase_migrations.schema_migrations ORDER BY version` | ۱۶ base ثبت‌شده؛ deltas «pending» تا push |
| V-11 | صفر اتصال خارجی | `cron.job` خالی؛ هیچ pg_net queued؛ و تست smoke با sandbox | ۰ |
| V-12 | RLS behavior | با anon key استیج: coupons/misc/reviews ⇒ denial؛ products/categories ⇒ ok | دقیقاً همان |

### ۳-۷. تکمیل — تاریخچه و dry-run (فقط استیج؛ پس از V-1..12 PASS)
```bash
# OWNER-GATED
supabase link --project-ref <stage-ref>          # فقط استیج
supabase migration list                            # انتظار: 16 applied
supabase db push --dry-run                         # انتظار: 10 در صف (1..10)
```
- اگر `supabase migration list` deltas را «applied» نشان داد ولی در واقع اعمال نشده‌اند ⇒ `supabase migration repair --status reverted <version>` **فقط با تأیید مالک**؛ اگر baseها «pending» بودند ولی واقعاً اعمال شده‌اند ⇒ `repair --status applied` برای همان ۱۶ **فقط پس از V-3 PASS** (با تأیید مالک).

### ۳-۸. چک‌لیست خنثی‌سازی cron/webhook/pg_net — اجباری و قابل اثبات
- [ ] `cron.job` = ۰ ردیف (گر جدول وجود دارد؛ در غیر این صورت: «N/A تایید شد»).
- [ ] هیچ `pg_net` pending وجود ندارد (`SELECT count(*) FROM net.http_request_queue;` اگر schema `net` وجود دارد) یا صف پاک شده.
- [ ] Database webhooks در داشبورد استیج صفر یا غیرفعال‌اند.
- [ ] هیچ edge functionی در استیج سرویس‌های بیرونی را با کلید واقعی صدا نمی‌زند (فقط mock/sandbox).
- [ ] هیچ سیستم خارجی (scheduler/CRON/queue) به URL استیج اشاره نمی‌کند مگر عمداً و با mock.
- [ ] `.env`/secrets استیج فقط کلیدهای mock دارد؛ هیچ `SNAPPAY_CLIENT_SECRET`/API پیامک واقعی.

---

## ۴. توالی بسته‌شدن گیت‌ها (بدون ابهام — A تا I)

- **A. تأیید مقصد و مجوزها**: مقصد استیج (§۷٫۱ پلن) + مجوز کتبی مالک (backup window، restore، خنثی‌سازی) + MFA (C-09/C-10). **بدون A شروع نکنید.**
- **B. Backup و ثبت**: dump → SHA256 → encrypt → ثبت hash + زمان + اندازه در گزارش بستن گیت (نام فایل بدون محتوا). **تنها مالک/اپراتور او.**
- **C. Restore + خنثی‌سازی**: scratch restore (§۳-۲) → pack (§۳-۳) → restore روی استیج (§۳-۴) → **خنثی‌سازی side-effects (§۳-۵/۳-۸) — پیش از هر تست.**
- **D. اثبات بازیابی**: V-1..V-12 ثبت‌شده + **امضای مالک** («backup قابل بازیابی اثبات شد»).
- **E. تاریخچهٔ migration + dry-run**: §۳-۷ — یک‌دستی ۱۶ applied؛ dry-run = ۱۰ در صف؛ drift حل شود **فقط با repair با تأیید مالک**.
- **F. Precheckهای G3 فقط روی استیج** (read-only؛ مطابق Runbook §6/§6الف): A (idempotency duplicates)، B-1..B-6 (coupons)، C (tickets status)، D (pg_policies)، E (pg_proc برای #5)، F (abandoned_carts/RPC absence) — خروجی‌ها با timestamp ثبت می‌شوند.
- **G. گیت STOP**: کوئری `issuedCartId` (۶الف) باید **دقیقاً ۰ ردیف** باشد؛ هر ردیف ⇒ **migration ۱۰ ممنوع** + گزارش مالک + هیچ DELETE/UPDATE؛ همین معیار برای «تیکت status نامعتبر» و «idempotency duplicates» هم تکرار می‌شود (اگر >۰ هرگز ادامه ندهید).
- **H. فقط پس از PASS**: آماده‌سازی اعمال **۱ تا ۹** روی **استیج** (ترتیب Runbook §4)؛ هر migration به‌ترتیب و با `--dry-run` پیش از push واقعی؛ بدون ادغام. **migration ۱۰ هنوز ممنوع است.**
- **I. تست نهایی استیج + گزارش بستن گیت‌ها**: smoke (`place_order` + `cancel_order` تستی؛ `coupon_check` تعاملی؛ `ticket_append_reply` round-trip؛ `abandoned_cart_run` با mock provider) → سپس **گزارش بستن گیت‌ها** با شواهد؛ **سپس و فقط سپس** تصمیم دربارهٔ migration ۱۰، پروداکشن، merge — هرکدام با دستور مستقل مالک.

**Migration ۱۰ دقیقاً تا تأیید صریح این پیش‌شرط‌ها ممنوع است:** (F,G=۰ ردیف) + تکمیل I + تأیید کتبی مالک. هیچ توافق اعلامی (deterministic id در کد) جایگزین این نیست.

---

## ۵. ماتریس اختیارات (دقیقاً چه کسی چه کاری را)

| دسته | مثال اقدامات | مجری | نیازمند مجوز جدا |
|---|---|---|---|
| **مالک — فقط خودش** | تعیین مقصد؛ فعال‌سازی/ساخت پروژه؛ پنجرهٔ backup؛ `pg_dump` پروداکشن (یا حضور و نظارت)؛ تأیید خنثی‌سازی؛ restore نهایی؟ (§۵ «اپراتور با حضور مالک»)؛ امضای گزارش؛ هر تغییر billing/secrets/auth settings | مالک | همه (صریح) |
| **اپراتور با حضور + مجوز مالک** | اجرای scratch restore؛ انتقال pack به استیج؛ §۳-۵ خنثی‌سازی؛ §۳-۷ repairهای لازم | اپراتور + مالک حاضر | yes, per-step |
| **مالک — تصمیم مستقل هرکدام** | scrub/mask داده یا حذف کامل استیج؛ اعمال ۱..۹ روی استیج؛ deploy تابع استیج؛ migration ۱۰؛ merge PR؛ هر کار روی پروداکشن | مالک | **حتماً و فقط با دستور مستقل** |
| **این مأموریت/هر عامل خودکار — مطلقاً ممنوع** | هر SQL روی هر پروژه؛ هر backup/restore واقعی؛ ساخت/فعال/حذف/pause پروژه؛ deploy؛ migration execution؛ تغییر secret؛ تغییر main/merge؛ force-push/rebase/reset؛ هر print/commit secret | — | ممنوع — هیچ مجوزی از این خوانده نمی‌شود |

**نکتهٔ قرمز:** هیچ‌کدام از اجرای بالا به‌صورت **ضمنیی** از این سند برداشت نمی‌شود؛ هر گام نیازمند تایید لحظه‌ای مالک است.

---

## ۶. استثناها و نکات عملیاتی

1. **Storage**: اگر bucket/object وجود داشت (فرض این سند: احتمالاً ۰ — `src/` بدون `.from('storage')` است)، انتقال جدا با `rclone sync --progress` از طریق S3-compatible هر دو پروژه؛ ثبت counts در V. اگر وجود ندارد: همین را در گزارش ثبت کنید (۰/۰).
2. **Auth hooks/SMTP/redirect URLs**: در DB نیستند؛ در داشبورد استیج بازسازی کنید؛ هرگز مقادیر واقعی پروداکشن در مستندات نمی‌آیند.
3. **Vault**: جایگزینی با mock؛ هیچ root keyای منتقل/کپی/ثبت نمی‌شود.
4. **Realtime**: اگر استفاده می‌شود، publicationها/slotها را در استیج بازسازی کنید؛ اگر نه، N/A ثبت شود.
5. **OOM در scratch**: اگر DB بزرگ است، `pg_dump --format=custom` با `--jobs=4` و container با رم کافی؛ اگر scratch خراب شد: تصحیح و تکرار؛ **پروداکشن هرگز دوباره dump نمی‌شود مگر خطای واضح** ( هر dump اضافه = فشار اضافه).
6. **dump رمزگذاری‌شده**: هرگز در ریپو/ایمیل/چت؛ فقط مسیر آفلاین رمزشده.

---

## ۷. پیوست — commandهای کمکیِ فقط‌خواندنی برای ثبت شواهد (همه بدون تغییر داده)
```bash
# OWNER/OPERATOR — همه read-only
pg_dump --version && psql --version
psql "$STAGE_DIRECT_URL" -Atc "SELECT version();"
psql "$STAGE_DIRECT_URL" -Atc "SELECT count(*) FROM information_schema.tables WHERE table_schema='public';"
psql "$STAGE_DIRECT_URL" -Atc "SELECT relname, relrowsecurity FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r' ORDER BY 1;"
psql "$STAGE_DIRECT_URL" -Atc "SELECT count(*) FROM pg_policies WHERE schemaname='public';"
psql "$STAGE_DIRECT_URL" -Atc "SELECT extname FROM pg_extension ORDER BY 1;"
psql "$STAGE_DIRECT_URL" -Atc "SELECT version FROM supabase_migrations.schema_migrations ORDER BY 1;"
npx supabase --version
```
- خروجی‌ها بدون any row-level data نمایش داده و در گزارش درج می‌شوند (فقط اعداد/نام‌ها).

---

**وضعیت در نگارش: هیچ‌کدام اجرا نشده‌اند؛ G2/G3 همچنان BLOCKED؛ اجرای هر بخش فقط با مجوز مرحله‌به‌مرحلهٔ مالک.**
