# Runbook Staging — بازیابی Backup و اثبات Restore (یه جا) — دستورالعمل اجرایی فقط برای مالک

> این سند دستورالعمل اجرایی است؛ **مسیر dump→restore در 2026-12-30 با مجوز صریح مالک واقعاً اجرا شد** (پیوست ج را ببینید). هر گام فقط پس از ثبت شواهد گام قبلی است؛ ترتیب را عوض نکنید.
> مرجع تصمیم: `G2_G3_BLOCKER_RESOLUTION_PLAN.md` (+ ضمیمهٔ A). این سند نسخهٔ **بازبینی‌شدهٔ فنی** است (2026-12-29، نسخهٔ 2 — اصلاحات A..G مأموریت FINAL TECHNICAL CORRECTION).
> refها فقط ماسک‌شده: پروداکشن `mxok…cxt` · مقصد استیج (نمونه): `<stage-ref>` · پسورد/کلید/secret **هرگز** در این سند نوشته نمی‌شوند و نباید commit شوند.
> **G2 و G3 تا تولید شواهد واقعی اجرا همچنان BLOCKED هستند؛ Migration ۱۰ تا تأیید صریح پیش‌شرط‌های خودش ممنوع است؛ این سند هیچ مجوز ضمنی برای هیچ کاری صادر نمی‌کند.**

---

## ۰. کنترل‌های پیش‌Restore (چک‌لیست اجباری — پیش از هر دستور)

**هر مورد باید «✔ مستند» یا «توقف» شود؛ «فرض می‌کنم» مجاز نیست.**

- [ ] **C-01 مقصد مستقل و هویتش تأیید شده**: ref استیج ≠ ref پروداکشن؛ اپراتور آن را در داشبورد تأیید می‌کند (عنوان + Region + ref در URL) و `SELECT current_database(), inet_server_addr(), version();` را صرفاً **مشاهده** ثبت می‌کند (IP شناسهٔ پروژه نیست؛ داشبورد + ref شناسهٔ واقعی است).
- [ ] **C-02 هیچ کلید/credential پروداکشن در استیج استفاده نمی‌شود**: `SUPABASE_URL`/publishable/service_role استیج **جدا و جدید**؛ پسورد DB استیج **جدا**؛ secretهای `admin-api` استیج **mock**؛ هیچ secret واقعی (Snappay/Digipay/پیامک/ایمیل) در استیج.
- [ ] **C-03 تمام خروجی‌های بیرونی مسدود و قابل اثبات**: `cron.job` خالی (یا N/A تأییدشده)؛ هیچ صف/webhook/scheduler خارجی به استیج اشاره نمی‌کند؛ هیچ endpoint پیامک/ایمیل/PSP واقعی با کلید واقعی در استیج نیست؛ تست فقط روی **sandbox**.
- [ ] **C-04 side-effectهای extensions فهرست و خنثی می‌شوند** (بخش ۳-۵) **قبل از هر تست**.
- [ ] **C-05 dump رمزگذاری‌شده و خارج از Git/SPA/CDN** است؛ SHA256 هر دو فایل (plaintext و encrypted) ثبت؛ فقط دیسک رمزشدهٔ مالک؛ روش و زمان پاک‌سازی plaintext (بخش ۱-۴) مستند.
- [ ] **C-06 دسترسی محدود**: فقط مالک + اپراتور با حساب اختصاصی استیج؛ service_role استیج چاپ/commit نمی‌شود؛ لاگ بدون مقادیر secret.
- [ ] **C-07 حداقل‌سازی PII**: انتقال فقط برای بستن G2/G3 ضروری؛ هرچه برای G3 نباشد منتقل/نگه‌داری نمی‌شود.
- [ ] **C-08 زمان و روش scrub/حذف پس از gateها ثبت شده** (scrub با UPDATE سریالی ساختگی، یا حذف کل پروژهٔ استیج؛ تاریخ + مسئول).
- [ ] **C-09 MFA روی حساب Owner سازمان روشن است.** بدون آن شروع نکنید.
- [ ] **C-10 مجوز کتبی مالک برای backup + restore + خنثی‌سازی** ثبت شده؛ در گزارش بستن گیت ارجاع داده می‌شود.

---

## ۱. پیش‌نیاز ابزاری و رویهٔ Backup

### ۱-۱. نسخهٔ ابزار (غیرقابل چشم‌پوشی)
پروداکشن **PostgreSQL 17.12** است.

```bash
pg_dump --version    # باید ≥ 17 گزارش کند
pg_restore --version # باید ≥ 17
psql --version       # باید ≥ 17
```
- `pg_dump` ≤ 16 با خطای `aborting because of server version mismatch` شکست می‌خورد — **اجرا نکنید**.
- مطمئن‌ترین راه: Docker تصویر رسمی `postgres:17`؛ یا `postgresql-client-17` نصب‌شده. Docker در scratch (بخش ۲) فقط برای بازیابی است، نه برای dump پروداکشن از داخل container (dump از Direct connection میزبان اپراتور گرفته می‌شود).
- اتصال: فقط **Direct connection** (`db.<ref>.supabase.co:5432`) یا حداکثر **Session pooler**؛ **نه** Transaction pooler؛ **پسورد دیتابیس**، **نه** service_role.
- فضای دیسک: ≥ ۲× حجم تخمینی dump + فضای scratch (+ همان pack دوباره).

### ۱-۲. dump از پروداکشن (فقط خواندن؛ OWNER-GATED؛ off-peak)
مقصد: فایل plaintext روی دیسک رمزشدهٔ مالک — فقط گذرا (حذف طبق ۱-۴).

```bash
# مقصد: فایل محلی رمزشدهٔ مالک · پیش‌شرط: C-01..C-10 و §۱-۱ · اثر: فایل plaintext فقط روی دیسک رمزشده · معیار: exit=0 و SHA256 ثبت · توقف: هر خطا
export PROD_DIRECT_URL='postgresql://postgres:<PROD_DB_PASSWORD>@db.<mxok…cxt>.supabase.co:5432/postgres'
DATE=$(date +%F-%H%M)
pg_dump "$PROD_DIRECT_URL" --format=custom --no-owner --no-privileges \
        --file="yehja-prod-$DATE.dump"
sha256sum "yehja-prod-$DATE.dump" > "SHA256SUMS-$DATE.txt"
```
- `--no-owner --no-privileges` **عمداً** است: ACL/ownership پروداکشن **انتقال نمی‌شود** (بخش ۲-۳ و گیت ACL در §۳-۶-V13). به‌جای آن، پس از restore، گیت ACL فقط حقوقِ **موردنیازِ** برنامه را بررسی/اعمال می‌کند. **هرگز dump بدون `--no-privileges` برای استیج نگیرید** (دریف ACL پروداکشن + GRANTهای ناخواسته).
- `pg_dump` قفل نوشتنی نمی‌گیرد؛ ولی I/O می‌گیرد — off-peak با مالک هماهنگ شود.
- اگر چند GB است: بعد از dump، integrity با `pg_restore --list` (بخش ۱-۵) بررسی شود؛ تفاوتی در خود dump ایجاد نمی‌کند.

### ۱-۳. رمزگذاری dump — رویهٔ کامل (مقصد: فایل `.gpg`؛ پیش‌شرط: dump سالم؛ اثر: فایل رمزشده؛ توقف: هر خطا)
**قاعدهٔ طلایی: plaintext تا اثبات کامل رمزگذاری و اعتبارسنجی فایل `.gpg` حذف نمی‌شود.**

روش پیشنهادی (بدون passphrase) — با کلید عمومی GPG مالک:
```bash
# مقصد: <file>.gpg · اثر: فایل رمزشده · بدون نمایش passphrase
gpg --batch --yes --encrypt --recipient <OWNER_GPG_KEY_ID> "yehja-prod-$DATE.dump"
```
روش جایگزین (متقارن) — passphrase **هرگز** inline/تاریخچه/چت/ریپو:
```bash
# passphrase فقط از طریق pinentry تعاملی یا فایل mode-600 خارج از ریپو وارد می‌شود:
gpg --batch --yes --symmetric --cipher-algo AES256 \
    --passphrase-file /secure/off-repo/gpg-pass.txt "yehja-prod-$DATE.dump"
```
- **هرگز:** `gpg --passphrase 'text'` (shell history)، `export GPG_PASSPHRASE=…` در shell اشتراکی، قراردادن passphrase در `.env` ریپو.
- ثبت **دو** hash جدا:
```bash
sha256sum "yehja-prod-$DATE.dump"      > "SHA256SUMS-$DATE.txt"       # plaintext
sha256sum "yehja-prod-$DATE.dump.gpg"  > "SHA256SUMS-$DATE.gpg.txt"   # encrypted
```

### ۱-۴. اعتبارسنجی فایل رمزشده و حذف plaintext (مقصد: حذف ایمن؛ توقف: هر ناهماهنگی)
```bash
# روی همان دیسک رمزشده — فایل verify نباید فضای دیگری بگیرد:
gpg --batch --yes --decrypt "yehja-prod-$DATE.dump.gpg" > "yehja-prod-$DATE.verify"
[ "$(sha256sum "yehja-prod-$DATE.verify" | cut -d' ' -f1)" = "$(sha256sum "yehja-prod-$DATE.dump" | cut -d' ' -f1)" ] \
  && echo "VERIFY-OK" || { echo "VERIFY-FAIL — فایل plaintext و verify را دست نزن؛ توقف"; exit 1; }
shred -u "yehja-prod-$DATE.dump" "yehja-prod-$DATE.verify"
```
- اگر `VERIFY-FAIL`: **توقف قطعی**؛ فایل‌ها نگه‌داشته می‌شوند؛ خرابی/کلید اشتباه بررسی؛ فقط مالک تصمیم می‌گیرد.
- `shred` روی SSD/NVMe تضمین مطلق ندارد؛ کنترل اصلی همان **رمزگذاری دیسک + mode 600/700** است — پس plaintext فقط روی همان دیسک رمزشده ساخته و حذف می‌شود.
- مسیر نگهداری: فقط همین دامنه؛ هرگز در `/tmp` بدون رمزگذاری، هرگز در ریپو/build/CDN/ایمیل؛ دسترسی فقط مالک؛ نام فایل بدون محتوای حساس (تاریخ کافی است).

### ۱-۵. بررسی کامل‌بودن dump (بدون اتصال؛ روی فایل)
```bash
pg_restore --list "yehja-prod-$DATE.dump" > dump-manifest-$DATE.txt
wc -l dump-manifest-$DATE.txt
grep -cE ' TABLE( DATA)? ' dump-manifest-$DATE.txt
grep -E ' EXTENSION' dump-manifest-$DATE.txt          # وابستگی‌های واقعی dump — ورودی بخش ۲-۲
grep -E ' (FUNCTION|TRIGGER|POLICY|RULE) ' dump-manifest-$DATE.txt | wc -l
```
- manifest فقط شامل نام objectهاست (بدون داده) و با احتیاط قابل الصاق به گزارش است؛ با این حال آن را هم محتوای حساس بدانی.

---

## ۲. Scratch — بازیابی اثباتی کاملاً ایزوله

**اصل: اول روی scratch بازیابی کنید؛ صحت را اثبات کنید؛ سپس pack را به استیج منتقل کنید. بازیابی مستقیم (یا «--jobs روی stdin») ممنوع است.**

### ۲-۱. ایزوله‌سازی عملی و قابل اثبات
```bash
# مقصد: scratch داخلی · پیش‌شرط: dump verify‌شده · اثر: کانتینر بدون شبکه/پورت
# scratch بی‌پورت/بی‌شبکه؛ بدون پسورد؛ دسترسی فقط از طریق docker exec:
docker run -d --name yehja-scratch --network none --memory 4g \
       -e POSTGRES_HOST_AUTH_METHOD=trust \
       -v "$(pwd)/secure/$DATE:/restore:ro" postgres:17
docker port yehja-scratch        # باید هیچ خروجی‌ای نداشته باشد (هیچ پورت publish نشده)
docker exec yehja-scratch pg_restore --version
```
- `--network none` ⇒ scratch **هیچ ارتباط بیرونی ندارد**؛ حتی DNS. side-effect از scratch غیرممکن است.
- `-v <DIR>:/restore:ro` ⇒ فایل dump به‌صورت **فایلِ قابل‌دسترس** داخل container است؛ `pg_restore --jobs=N` نیازمند seekable file است — **stdin را هرگز با موازی‌سازی ترکیب نکنید** (قبلاً حذف شد).
- همهٔ عمل‌ها با `docker exec` انجام می‌شوند (psql/pg_restore) — هیچ پورتی publish نمی‌شود؛ هیچ رابط شبکه‌ای میزبان درگیر نیست.
- scratch حاوی **کل** DB پروداکشن است (incl. دادهٔ مشتریان) ⇒ مثل پروداکشن محرمانه؛ روی همان دیسک رمزشده؛ پس از ساخت pack: `docker rm -f yehja-scratch` و حذف/shred فایل‌های موقت (§۲-۴).

### ۲-۲. وابستگی‌های واقعی dump و سازگاری scratch (مهم — قبل از restore)
وابستگی‌ها از خود dump خوانده می‌شوند (بخش ۱-۵) — **نه** با اتصال به پروداکشن:
```bash
grep -E ' EXTENSION' dump-manifest-$DATE.txt | awk '{print $NF}' | sort -u
```
- **app/contrib (در تصویر استاندارد postgres:17 موجودند)**: `plpgsql` (built-in)، `pgcrypto`، `uuid-ossp`، `pg_trgm`، `unaccent`، معمولاً `pg_stat_statements` (contrib).
- **Supabase-managed (در postgres:17 خام نیستند)**: `pg_net`، `pg_cron`، `pgsodium`، `pgjwt`، `wrappers`، `pg_graphql`، `pg_net` نسخهٔ جدیدتر… — این‌ها **هدف scratch را تغییر نمی‌دهند**؛ صرفاً اشیاء آن‌ها restore خطا می‌دهند.
- **راهکار scratch**: فقط پیش‌ساخت app extensions:
  ```bash
  docker exec yehja-scratch psql -U postgres -v ON_ERROR_STOP=1 \
     -c 'CREATE EXTENSION IF NOT EXISTS pgcrypto; CREATE EXTENSION IF NOT EXISTS "uuid-ossp"; CREATE EXTENSION IF NOT EXISTS pg_trgm;'
  ```
  و سپس restore با **triage خطا** (نه `--exit-on-error`):
  ```bash
  docker exec -w /restore yehja-scratch pg_restore -U postgres --no-owner --no-privileges --jobs=4 \
         -d postgres yehja-prod-$DATE.dump > scratch_restore.log 2> scratch_restore.err || true
  grep -vE '(net|cron|vault|pgsodium|pg_net|pg_graphql|wrappers)\.' scratch_restore.err > scratch_errors_unexplained.log
  wc -l scratch_errors_unexplained.log   # باید ۰ باشد
  ```
- **قواعد triage (قطعی):**
  - خطا فقط روی objectهای متعلق به managed extensions (`net.*`، `cron.*`، `vault.*`، `pgsodium.*` …) ⇒ **PASS-WITH-NOTES**؛ فهرست در گزارش درج؛ چون این objectها هرگز به استیج منتقل نمی‌شوند (§۲-۳).
  - **هر خطا روی `public.*` یا `auth.*` یا `supabase_migrations.*` ⇒ FAIL — توقف؛ dump/محیط مشکوک؛ هیچ packی ساخته نمی‌شود تا ریشه‌یابی شود.**
- **جداسازی پس از اثبات scratch:** اگر scratch موفق باشد، خطاهای managed-extension نباید مانع بسته‌بندی شوند؛ اگر scratch شکست خورد به‌علت نبود extension مدیریتی، **آن را خرابی dump فرض نکنید** — آن objectها intentionally منتقل نمی‌شوند.

### ۲-۳. ساخت «بستهٔ استیج» (فقط آنچه باید بیاید؛ بقیه هرگز)
**منتقل نمی‌شوند به‌طور مطلق:** schema `cron` و داده‌هایش، schema `net` (صف pg_net)، schema `vault` و root key، realtime publication/slots، storage **bytes** (فقط metadata در صورت وجود — اختیاری)، roles، Auth settings (داشبورد)، هرچیزی با secret واقعی.
**منتقل می‌شوند:** `public` (DDL+data)، دادهٔ `auth` (با exclusions)، دادهٔ `supabase_migrations`.
```bash
# مقصد: pack در همان پوشهٔ رمزشده · پیش‌شرط: scratch triage PASS · اثر: ۳ فایل + hash · توقف: خطا در هر گام
docker exec yehja-scratch pg_dump -U postgres --format=custom --schema=public  --file=/restore/public-$DATE.dump
docker exec yehja-scratch pg_dump -U postgres --format=custom --schema=auth --data-only \
        --exclude-table-data=auth.schema_migrations \
        --exclude-table-data=auth.refresh_tokens \
        --file=/restore/auth-data-$DATE.dump
docker exec yehja-scratch pg_dump -U postgres --format=custom --schema=supabase_migrations --data-only \
        --file=/restore/migrations-data-$DATE.dump
sha256sum public-$DATE.dump auth-data-$DATE.dump migrations-data-$DATE.dump > SHA256SUMS-PACK-$DATE.txt
```
- `auth.refresh_tokens` عمداً **حذف** می‌شود (کاربران استیج دوباره login می‌کنند — امن‌تر).
- `auth.schema_migrations` حذف می‌شود (قالب پروژهٔ تازه نسخه‌های خودش را دارد؛ کپی ⇒ تداخل بی‌حاصل).
- چرا این تفکیک: پروژهٔ تازهٔ Supabase از قبل `auth`/`supabase_migrations` را با قالب دارد؛ restore DDL آن‌ها تداخل دارد؛ `public` خالی است → سالم بازیابی می‌شود.

### ۲-۴. پاک‌سازی scratch و فایل‌های موقت (اجباری؛ پس از ساخت pack)
```bash
docker rm -f yehja-scratch
# فایل‌های verify/manifest محرمانه‌اند؛ روی همان دیسک رمزشده حذف شوند:
shred -u scratch_restore.log scratch_restore.err scratch_errors_unexplained.log dump-manifest-$DATE.txt 2>/dev/null || rm -f scratch_restore.log scratch_restore.err scratch_errors_unexplained.log dump-manifest-$DATE.txt
```
- scratch دادهٔ واقعی دارد ⇒ **اصلاً** دیگر بالا نمی‌آید؛ اگر لازم شد دوباره restore از pack انجام می‌شود؛ باز هم از dump اصلی (که encrypted است).

---

## ۳. ریستور روی استیج Supabase

### ۳-۱. پیش‌ساخت extensions app در استیج (مقصد: خودِ پروژهٔ استیج؛ OWNER-GATED)
```bash
# پیش‌شرط: V-چک‌های scratch PASS · اثر: وجود extensions ضروری · معیار: همه ساخته می‌شوند · توقف: هر خطا
psql "$STAGE_DIRECT_URL" -v ON_ERROR_STOP=1 <<'SQL'
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS pg_trgm;
SQL
```
- هیچ extension مدیریتی (`pg_net`، `pg_cron`، `pgsodium`، `wrappers`، `pg_graphql`) در استیج ساخته **نمی‌شود** مگر با تصمیم صریح مالک پس از بررسی side-effects — و حتی آن‌وقت با خنثی‌سازی بخش ۳-۵.

### ۳-۲. بازیابی public (DDL+data؛ OWNER-GATED)
```bash
pg_restore --no-owner --no-privileges --jobs=4 -d "$STAGE_DIRECT_URL" "$PACK_DIR/public-$DATE.dump"
```
- **مقصد:** DB استیج · **اثر:** schema+data اپلیکیشن · **معیار:** exit=0 و بدون خطای `public.`/`auth.` · **توقف:** هر خطا روی `public.*`/`auth.*`/`supabase_migrations.*`.

### ۳-۳. بازیابی auth (فقط data؛ OWNER-GATED) و تاریخچهٔ migration
```bash
pg_restore --no-owner --no-privileges --data-only --disable-triggers -d "$STAGE_DIRECT_URL" "$PACK_DIR/auth-data-$DATE.dump"
pg_restore --no-owner --no-privileges --data-only -d "$STAGE_DIRECT_URL" "$PACK_DIR/migrations-data-$DATE.dump"
```
- خطای duplicate-key روی جدول‌های bookkeeping ⇒ **توقف**؛ exclusions را تقویت کنید (هرگز دادهٔ کاربر را دستی پاک نکنید).

### ۳-۴. ACL — صریحاً: چه چیزی منتقل نمی‌شود و چه چیزی بررسی/اعمال می‌شود
**Dump به‌عمد بدون ACL گرفته شده است.** بنابراین:
1. **هیچ GRANT/REVOKE پروداکشن کپی نمی‌شود.**
2. استیج روی **default privilege**های پروژهٔ تازهٔ Supabase می‌ماند؛ correctness برنامه با گیت **V-13** (§۳-۶) اثبات/رفع می‌شود.
3. اگر V-13 شکست بخورد، فقط **حداقل GRANTهای لازمِ مستند** اعمال می‌شوند (هرگز همهٔ GRANTهای پروداکشن):
```sql
-- فقط پس از تأیید مالک و فقط روی استیج؛ هر دستور با کامنت «why»:
GRANT SELECT ON public.yehja_products, public.yehja_categories TO anon, authenticated;   -- catalog عمومی
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;                                 -- مسیر admin-api
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;             -- جداول آینده
```
- **Gate مستقل ACL (V-13) — جایگزین کپی ACL:**
```sql
-- همه read-only؛ خروجی: متن بررسی، نه دادهٔ کاربر
SELECT has_table_privilege('anon','public.yehja_products','SELECT') AS anon_products_select,
       has_table_privilege('anon','public.yehja_categories','SELECT') AS anon_categories_select,
       has_table_privilege('service_role','public.yehja_orders','SELECT,INSERT,UPDATE,DELETE') AS sr_orders_dml,
       has_table_privilege('service_role','public.yehja_coupons','SELECT,UPDATE') AS sr_coupons_du,
       has_table_privilege('service_role','public.yehja_rate_limits','SELECT,INSERT,UPDATE') AS sr_ratelimits,
       has_table_privilege('PUBLIC','public.yehja_orders','INSERT,UPDATE,DELETE') AS public_orders_write;  -- انتظار: f
```
- **معیار PASS V-13**: چهار مورد اول `t`؛ `public_orders_write=f`؛ و **هیچ** GRANT به `PUBLIC` روی جداول `yehja_*` نباشد (`information_schema.role_table_grants WHERE grantee='PUBLIC'` = ۰ ردیف برای `yehja_%`). هر انحراف ⇒ restore پذیرفته نمی‌شود.
- RLS و ACL مستقل‌اند: GRANT بدون policy ⇒ ۰ ردیف (deny-by-RLS)؛ policy بدون GRANT ⇒ خطای permission؛ هر دو باید green باشند.

### ۳-۵. side-effects پس از restore — کشف ساختاری و خنثی‌سازی fail-closed (فقط استیج)
**هرگز** جدول/schema حدس نزنید؛ اول ساختار واقعی را فهرست کنید:
```sql
-- کشف (read-only؛ خروجی فقط نام‌ها):
SELECT nspname FROM pg_namespace WHERE nspname IN ('net','cron','vault','realtime','storage','auth');
SELECT extname, extversion FROM pg_extension ORDER BY 1;
-- اگر schema cron هست:
SELECT count(*) AS cron_jobs FROM cron.job;
-- اگر schema net هست و جدول صف وجود دارد (نام دقیق از اطلاعات همین‌جا معین می‌شود؛ نسخهٔ pg_net تعیین‌کننده است: pg_net ≥0.6 → net.http_request_queue):
SELECT count(*) FROM net.http_request_queue;   -- فقط اگر وجود داشت؛ در غیر این صورت: N/A ثبت شود
-- هر چیزی در public که به pg_net ارجاع می‌دهد:
SELECT n.nspname, p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE p.prosrc ILIKE '%net.http%' OR p.prosrc ILIKE '%pg_net%';
SELECT tgname, tgrelid::regclass AS t FROM pg_trigger WHERE NOT tgisinternal;
```
- **اولین خط دفاعی**: بستهٔ استیج (§۲-۳) شامل `net`/`cron`/`vault` نیست ⇒ **در استیج چنین اشیائی وجود ندارد**؛ `cron.job` و `net.*` فقط در صورت وجود schema گزارش می‌شوند (حالت «N/A تأییدشده»).
- اگر تابع/تریگری در `public` ارجاع به `net.http%` داشت ⇒ **STOP؛ مسیر خارج‌شونده نباید هیچ‌وقت اجرا شود؛ گزارش؛ هیچ deploy/traffic؛ خنثی‌سازی فقط با دستور مستقل مالک.**
- webhookها/FK‌های خارجی: در DB نیستند؛ در داشبورد استیج صفر یا غیرفعال؛ تست با sandbox فقط.
- هرگز `TRUNCATE …` placeholder در runbook نماند؛ هر پاک‌سازی فقط پس از نام‌گذاری دقیق جدول (از همین کوئری‌ها) و با تأیید مالک، در استیج/اسکرچ.
- **Fail-closed نهایی**: تا V-11/V-12/V-13 pass نشده، هیچ env/URL استیج جایی استفاده نمی‌شود.

### ۳-۶. اثبات بازیابی — معیارها (V-1..V-13)؛ محل اجرا و معیار مستقل
**هش اسکیما (V-3) فقط اطلاعات است؛ اثبات restore نیست.** معیارها دو زنجیره‌اند: `scratch == dump-restore` و سپس `staging == scratch` (برای داده/DDL).

| # | اجرا روی | چک | معیار مستقل |
|---|---|---|---|
| V-1 | SCRATCH و STAGE | `SELECT count(*)` هر `yehja_*` | staging == scratch برای ۱۰۰٪ جداول (اپراتور اعداد را مقایسه می‌کند؛ نمایش نمی‌دهد) |
| V-2 | SCRATCH و STAGE | `SELECT count(*) FROM auth.users` | برابر در هر دو |
| V-3 | SCRATCH | `pg_dump --schema-only` → نرمال‌سازی sed → sha256 | راجب «ثبات ساختاری» — **فقط اطلاعات؛ معیار PASS نیست** |
| V-4 | SCRATCH و STAGE | فهرست app extensions: `SELECT extname FROM pg_extension WHERE extname NOT IN (Supabase-managed list) ORDER BY 1` | **برابری مجموعه**؛ managedها فقط ثبت می‌شوند و نبودشان در استیج شکست نیست |
| V-5 | SCRATCH و STAGE | `relrowsecurity` برای همهٔ `yehja_*` | staging == scratch برای هر جدول (توقع ثابت نداریم — به migration 4 بستگی دارد) |
| V-6 | SCRATCH و STAGE + STAGE (پس از #4) | `SELECT tablename, policyname FROM pg_policies WHERE schemaname='public' ORDER BY 1,2` | قبل از #4: staging == scratch؛ **پس از #4**: ۰ policy روی `yehja_coupons`/`yehja_misc`/`yehja_reviews` |
| V-7 | SCRATCH و STAGE + STAGE (پس از deltas) | `SELECT proname, pronargs FROM pg_proc WHERE pronamespace='public'::regnamespace ORDER BY 1,2` | staging == scratch (لیست کامل، نه شمار ثابت)؛ پس از اعمال deltas: باید همان لیست + توابع جدیدِ migration باشد |
| V-8 | SCRATCH و STAGE | `SELECT contype, count(*) FROM pg_constraint c JOIN pg_class r ON r.oid=c.conrelid WHERE r.relnamespace='public'::regnamespace GROUP BY 1` | شمارگان per contype برابر (p/u/f/c/x) |
| V-9 | SCRATCH و STAGE | `SELECT schemaname, sequencename, last_value FROM pg_sequences WHERE schemaname='public' ORDER BY 1,2` | last_value برابر scratch↔staging برای همه |
| V-10 | SCRATCH و STAGE | `SELECT version FROM supabase_migrations.schema_migrations ORDER BY 1` | مجموعه و تعداد برابر با manifest dump (۱۶ base) و scratch |
| V-11 | STAGE | side-effects (§۳-۵): `cron.job` count؛ `net.*` در صورت وجود؛ webhooks داشبورد | **صفر** یا «N/A تأییدشده» با مدرک |
| V-12 | STAGE (دو فاز) | رفتار RLS با anon key: `yehja_products`/`yehja_categories` ⇒ 200+ردیف؛ `yehja_coupons`/`yehja_misc`/`yehja_reviews` **پس از #4** ⇒ 200 با **۰ ردیف** (deny-by-RLS؛ نه auth error)؛ `yehja_orders` ⇒ انتظار 200 با ۰ ردیف (هیچ policy عمومی شناخته‌شده‌ای برای آن ثبت نشده) — **هر ردیفی غیر از ۰ ⇒ FAIL/BLOCKED و توقف؛ حدس زده نمی‌شود** | **پیش از #4**: فقط ثبت وضعیت (policies قدیمی)؛ هر resource نامشخص ⇒ **BLOCKED** (حدس ممنوع) |
| V-13 | STAGE | گیت ACL (§۳-۴): `has_table_privilege` ×۶ + `role_table_grants grantee='PUBLIC'` | معیارها در §۳-۴؛ همه باید pass |

- مرحلهٔ D توالی A–I (§۴) فقط پس از PASS همهٔ Vها + امضای مالک بسته می‌شود.

### ۳-۷. تکمیل — تاریخچه و dry-run (فقط استیج؛ پس از V-1..V-13)
```bash
# OWNER-GATED
supabase link --project-ref <stage-ref>
supabase migration list                # انتظار: ۱۶ base = applied (+ deltas pending)
supabase db push --dry-run             # انتظار: ۱۰ در صف، به‌ترتیب؛ هیچ تغییری روی DB نیست
```
- «deltas shown as applied» ⇒ **فقط با `--yes`/تأیید مالک**: `supabase migration repair --status reverted <version>`.
- «base shown pending» ولی restore تأیید شده (V-10) ⇒ **فقط با تأیید مالک**: `repair --status applied` برای همان ۱۶.
- MIX (CLI push + اجرای دستی همزمان) ممنوع.

---

## ۴. توالی بسته‌شدن گیت‌ها (A تا I — بدون تغییر)

- **A. تأیید مقصد و مجوزها** (C-01..C-10؛ MFA؛ مجوز کتبی). **بدون A شروع ممنوع.**
- **B. Backup + ثبت** (dump → verify → encrypt → hashes طبق §۱؛ هیچ plaintext باقی نماند).
- **C. Restore + خنثی‌سازی**: scratch (§۲) → pack → restore استیج (§۳-۱..۳-۴) → **side-effects خنثی (§۳-۵) پیش از هر تست**.
- **D. اثبات بازیابی**: V-1..V-13 (§۳-۶) + امضای مالک («backup قابل بازیابی اثبات شد»).
- **E. تاریخچه + dry-run** (§۳-۷).
- **F. precheckهای G3 روی استیج**: A، B-1..B-6، C، D، E، F (مطابق Runbook §6/§6الف؛ read-only)؛ خروجی با timestamp.
- **G. گیت STOP**: `issuedCartId` (۶الف) باید دقیقاً **۰ ردیف**؛ همچنین تیکت status نامعتبر = ۰ و idempotency duplicates = ۰؛ هر انحراف ⇒ **توقف و مالک**.
- **H. فقط پس از PASS:** آماده‌سازی اعمال **۱ تا ۹** روی استیج (به‌ترتیب)؛ هرکدام با `--dry-run` پیش از push؛ **migration ۱۰ ممنوع**.
- **I. تست نهایی + گزارش بستن گیت‌ها**؛ سپس تصمیم‌های جداگانهٔ مالک (migration ۱۰، پروداکشن، merge).

**Migration ۱۰ تا تأیید صریح همهٔ پیش‌شرط‌هایش (F,G=۰ + I + دستور کتبی مالک) ممنوع. G2/G3 تا شواهد واقعی اجرا همچنان BLOCKED.**

---

## ۵. ماتریس اختیارات (بدون تغییرٔ اساسی — اصلاح مرجع)

| دسته | اقدامات | مجری | مجوز جدا؟ |
|---|---|---|---|
| مالک — فقط خودش | مقصد؛ فعال‌سازی/ساخت؛ پنجرهٔ backup؛ `pg_dump` پروداکشن (یا حضور/نظارت)؛ تأیید خنثی‌سازی؛ امضای D؛ هر billing/secrets/auth settings | مالک | همه — صریح |
| اپراتور + حضور/مجوز مالک | scratch (§۲)؛ pack→staging (§۳)؛ ACL fix در صورت V-13 fail (§۳-۴)؛ repair (§۳-۷) | اپراتور + مالک | yes, per-step |
| مالک — تصمیم مستقل | scrub/حذف استیج؛ اعمال ۱..۹ استیج؛ deploy تابع استیج؛ migration ۱۰؛ merge؛ هر چیز پروداکشن | مالک | **دستور مستقل** |
| این مأموریت — مطلقاً ممنوع | هر SQL روی هر پروژه؛ هر backup/restore واقعی؛ ساخت/فعال/حذف پروژه؛ deploy؛ migration؛ تغییر secret/main؛ force-push؛ print secret؛ **هر استفاده/چاپ PAT یا credential** | — | ممنوع |

**هیچ مجوزی از این سند به‌صورت ضمنی برداشت نمی‌شود؛ هر گام تایید لحظه‌ای جداگانه می‌خواهد.**

---

## ۶. استثناها و نکات عملیاتی

1. **Storage**: `src/` هیچ `.from('storage')` ندارد ⇒ احتمالاً ۰ object؛ در صورت وجود: کپی با `rclone sync` فقط پس از تأیید؛ counts در گزارش.
2. **Auth hooks/SMTP/redirect URLs/MFA policy**: فقط داشبورد؛ بازسازی دستی در استیج؛ هیچ مقدار واقعی پروداکشن در هیچ فایلی نمی‌آید.
3. **Vault/secrets**: mock در استیج؛ هیچ root key منتقل نمی‌شود؛ unreadable بودن در استیج **طبیعی و موردانتظار** است.
4. **Realtime/GraphQL**: اگر استفاده می‌شود، publicationها در استیج بازسازی؛ وگر N/A.
5. **OOM در scratch**: `--jobs=4` یا کمتر؛ اگر scratch خراب شد: تصحیح محیط؛ **پروداکشن دوباره dump نمی‌شود مگر با تأیید مالک**.
6. **محل فایل‌ها**: همه تحت `$PACK_DIR` روی دیسک رمزشده؛ هیچ‌کدام در ریپو؛ پایان کار: shred/`docker rm -f`.

---

## ۷. پیوست — فرمان‌های فقط‌خواندنی ثبت شواهد (همه بدون تغییر داده)
```bash
# OWNER/OPERATOR — read-only
pg_dump --version && pg_restore --version && psql --version
psql "$STAGE_DIRECT_URL" -Atc "SELECT version();"
psql "$STAGE_DIRECT_URL" -Atc "SELECT count(*) FROM information_schema.tables WHERE table_schema='public';"
psql "$STAGE_DIRECT_URL" -Atc "SELECT relname, relrowsecurity FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r' ORDER BY 1;"
psql "$STAGE_DIRECT_URL" -Atc "SELECT count(*) FROM pg_policies WHERE schemaname='public';"
psql "$STAGE_DIRECT_URL" -Atc "SELECT extname FROM pg_extension ORDER BY 1;"
psql "$STAGE_DIRECT_URL" -Atc "SELECT count(*) FROM supabase_migrations.schema_migrations;"
npx supabase --version
```

---

**وضعیت: مسیر dump→restore در 2026-12-30 با مجوز مالک اجرا شد — نتیجه و شواهد: پیوست ج. G3 همچنان باز (نیازمند migration ۴ + V-12 پس از #4 + گیت issuedCartId)؛ G2 BLOCKED؛ Migration ۱۰ ممنوع.**

---

## پیوست الف — لاگ تلاش اجرایی Dump/Restore (2026-12-29 21:1x UTC) — **متوقف شد در گیت اعتبارنامه**

> نوع: لاگ واقعیِ تلاشِ اجرایی — نه موفقیت. هیچ dump/restore انجام نشد؛ هیچ داده‌ای از Production خارج نشد؛ Production دست‌نخورده باقی ماند.

### هویت (دوباره‌تأیید 2026-12-29 ~21:0x UTC)
- Production source: `mxoklchpsqhkzanaxcxt` — us-east-2 — ACTIVE_HEALTHY (فقط‌خواندنی) — ref کامل ثبت شد و ماسک‌ها برای مستندات رعایت می‌شود.
- Staging destination: `cmxlepeywtauyvvcksib` — eu-west-1 — ACTIVE_HEALTHY — پس از پاک‌سازی disposable (۰ شیء/تاریخچهٔ اپلیکیشن).

### ابزار و نسخه‌ها
- pg_dump / pg_restore / psql: **17.12 (Debian 17.12-0+deb13u1)** — هم‌خوان با PG اصلی هر دو پروژه (17.12 GA) ✔
- gpg 2.4.7 ✔ · openssl 3.5.10 ✔ · فضای دیسک /home/user: ~18GB آزاد · /tmp: ~989MB · **docker: MISSING** (scratch ایزولهٔ Runbook قابل اجرا نیست)

### شبکه (فقط probe؛ بدون هیچ احراز هویتی)
- `db.mxoklchpsqhkzanaxcxt.supabase.co` و `db.cmxlepeywtauyvvcksib.supabase.co` ⇒ **فقط IPv6**؛ از این sandbox: `Network is unreachable` ⇒ اتصال مستقیم dump غیرممکن.
- Session pooler (aws-0-us-east-2.pooler.supabase.com:5432 / aws-0-eu-west-1.pooler.supabase.com:5432) ⇒ tcp/5432 **reachable** (IPv4) — مسیر بالقوهٔ standard PostgreSQL برای pg_dump/pg_restore در Session mode.

### گیت‌های پیش از Dump — نتیجه
- هویت دو پروژه ✔ · سازگاری نسخه‌ها ✔ · کانال انتقال: جلسهٔ pooler در دسترس است ✔ (با پسورد) · **اعتبارنامهٔ دیتابیس Production: موجود نیست** ✘ — `list_secrets` مقادیر را mask/hash می‌کند (قابل استخراج نیست)؛ هیچ `.env`/پسورد/URL در workspace نیست (بررسی‌شده)؛ `CONNECTIONS.md` هیچ credential ای ندارد.
- طبق گیت توقف مأموریت («اگر امکان dump بدون تغییر Production قابل اثبات نیست، متوقف شو»): **توقف**. هیچ دستور dump/restore اجرا نشد.
- مالک سوالات مسیریابی را بدون پاسخ گذاشت (رد شد/skip) ⇒ هیچ مسیری (direct-to-disposable-staging یا owner-runs) تأیید نشد و **داکر absent** است ⇒ هیچ restoreای شروع نشد.

### آنچه انجام نشد (و نباید به‌عنوان «انجام‌شده» ادعا شود)
Dump · انتقال · restore · V-1..V-13 · ACL gate · migrationهای 1–9 · هر تنظیم auth/secret/Edge · هر تغییر Production — **صفر اجرا شد.**

### اقدام‌های دقیق مالک برای ادامه (به‌ترتیب)
1. Providing پایگاه‌رمز: دو فایل mode-600 خارج از git بساز — `/home/user/uploads/prod-db.pass` و `/home/user/uploads/staging-db.pass` (فقط پسورد DB؛ نه service_role). من آن‌ها را فقط به‌عنوان `PGPASSWORD` برای pg_dump/pg_restore استفاده می‌کنم، هرگز echo/commit نمی‌کنم، بعد از تأیید restore با shred حذف می‌کنم.
2. تأیید صریح مسیر restore: مستقیم روی استیجِ disposable از طریق session pooler (`aws-0-eu-west-1.pooler.supabase.com:5432`) — یا اجرای dump/restore توسط خود مالک (من فقط راستی‌آزمایی می‌کنم).
3. پنجرهٔ off-peak (Asia/Tehran) برای dump از prod.
4. تأیید مقصد پس از انجام کار: من post-restore با metadata (list_migrations/health/inventory SQL فقط‌خواندنی روی استیج) شواهد می‌گیرم و فقط پس از PASS کامل V-1..V-13 و ACL gate، migrations ۱ تا ۹ مجاز می‌شوند — Migration ۱۰ همچنان ممنوع تا اثبات مستقل `issuedCartId = 0` روی هر دو محیط.
5. Production پس از هر مرحله فقط read-only راستی‌آزمایی می‌شود.

## پیوست ب — اجرای واقعی با فایل‌های رمز مالک (2026-12-29 ~21:45 UTC) — **توقف: رمزها رد شدند**

> نوع: تلاش اجرایی با مجوز مالک — **ناموفق در گیت احراز هویت**. هیچ dump/restore انجام نشد؛ Production صفر تغییر (فقط handshake احراز هویت، بدون هیچ query)؛ هیچ credential در هیچ فایلی ذخیره نشد.

- فایل‌ها: `/home/user/uploads/prod-dbpass.txt` و `staging-dbpass.txt` — مالک ساخت (chmod 600 توسط من؛ 0 خط، 46 بایت هر دو؛ FILES_DIFFER ولی اندازه/ساختار یکسان؛ بدون هیچ کاراکتر غیر [A-Za-z0-9_] — فقط 43 alnum + 3 underscore).
- **Production** (`mxok…cxt` @ `aws-0-us-east-2.pooler.supabase.com:5432`، session pooler): tenant یافت شد؛ `password authentication failed` — **دو تلاش (با و بدون trim فاصله)** — بیش از این تلاش نشد (بدون brute-force).
- **Staging** (`cmxl…sib`): روی `aws-0-eu-west-1.pooler.supabase.com:5432` ⇒ `tenant/user not found` (shard اشتباه) ⇒ DNS discovery shardها؛ روی `aws-1-eu-west-1.pooler.supabase.com:5432` ⇒ tenant یافت شد ولی `password authentication failed` — **یک تلاش**.
- نتیجه: **هر دو رمز ارائه‌شده رد می‌شوند.** اما shardهای صحیح کشف شد: prod → `aws-0-us-east-2`، staging → `aws-1-eu-west-1`.
- هیچ dump/restore/migration اجرا نشد؛ V-1..V-13 و ACL gate همه **BLOCKED**؛ Migrationهای 1–9 اجرا نشدند؛ Migration ۱۰ همچنان ممنوع.
- فایل‌های رمز (نامعتبر) untouched باقی ماندند (mode 600)؛ حذف/تعویض آن‌ها فقط توسط مالک.

### اقدام مالک (لازم برای ادامه)
1. در Supabase Dashboard هر پروژه → Project Settings → Database → **Reset database password** (prod و staging جداگانه)، یا تأیید رمز فعلی صحیح؛
2. بازنویسی دو فایل با رمزهای جدید (plain text، یک خط)؛
3. اعلام «آماده است» — سپس من بدون هیچ تلاش اضافه، sequence کامل (dump→encrypt→pg_restore --list verify→restore روی استیج→V-1..V-13+ACL gate→prechecks→migrations ۱ تا ۹ به‌ترتیب) را اجرا می‌کنم.

## پیوست ج — اجرای واقعی: Dump Production (Read-only) + Restore Staging + V-Gateها (2026-12-30، با مجوز صریح مالک)

> نوع: لاگ اجرایی واقعی و شواهد راستی‌آزمایی. refها ماسک‌شده‌اند: پروداکشن `mxok…cxt` · استیج `cmxl…sib`. هیچ secret/کلید/pasیword/دادهٔ شخصی در این سند نیست؛ شمارگان فقط تجمعی است.
> مجوزها: (۱) dump فقط‌خواندنی از پروداکشن + انتقال رمزشده + restore فقط در استیج (صدور دوبارهٔ مأموریت 2026-12-30)؛ (۲) دو فایل رمز موقت مالک (`prod-dbpass-2.txt` / `staging-dbpass-2.txt` — ۱۶ بایت، chmod 600، فقط از طریق env `PGPASSWORD` مصرف شد؛ هرگز echo/لاگ/commit نشد)؛ (۳) تأیید مالک 2026-12-30 برای اعمال حداقل GRANTهای §۳-۴ **فقط روی استیج** (جزئیات در V-13 همین پیوست). این مجوزها شامل هیچ migration/deploy/تغییر Production/migration ۱۰/secret نبود.

### هویت (دوباره‌تأیید با connector بلافاصله پیش از هر دسته عملیات)
- Production (source): `mxok…cxt` — us-east-2 — aws-0-us-east-2.pooler.supabase.com — ACTIVE_HEALTHY — PG **17.12.0.002 GA**. **فقط‌خواندنی؛ صفر تغییر.**
- Staging (destination): `cmxl…sib` — eu-west-1 — aws-1-eu-west-1.pooler.supabase.com — ACTIVE_HEALTHY — PG **17.12.0.009 GA**.
- ابزار: pg_dump/pg_restore/psql **17.12 (Debian 17.12-0+deb13u1)** · gpg **2.4.7** · openssl 3.5.10 · scratch (کمکی، PG **19.0** — هم‌خوان‌سازی نشده؛ فقط helper زمخت برای شمارش ردیف/DDL تقریبی).

### Dump (فقط خواندن؛ off-peak؛ Production دست‌نخورده)
- `pg_dump --format=custom --no-owner --no-privileges` → `/tmp/yehja-rehearsal-1798611313/prod.custom` (۴۴۸٬۲۲۵ بایت) — SHA256 `a269b73e9c12b0aa93fa6a5eb22549ee0d1f1611ec5cffdb355efc4df277ed11`
- رمزگذاری متقارن AES256 (gpg، passphrase مستقل، فایل 600) → `prod.custom.gpg` — SHA256 `c5ed17735cf6ed9572dcfd3868d6d57a69eab3a32d39e664bcb427c97710b8e1` — **roundtrip تأیید شد** (decrypt→sha256 = مقدار بالا). plaintext پس از تأیید حذف شد (بخش cleanup همین پیوست).
- هیچ SQL/DDL/DML روی Production اجرا نشد؛ پس از dump فقط health فقط‌خواندنی سبز بود.

### Restore روی استیج — توالی دقیق اجرا‌شده
1. پیش‌پاک‌سازی: staging-only artifacts (`ensure_rls` event trigger و `public.rls_auto_enable()`) که در manifest dump پروداکشن **نیستند** حذف شدند؛ خطای اول `--clean --if-exists` (DROP POLICY روی empty destination) → استراتژی به reset دستی تغییر کرد: `DROP SCHEMA public CASCADE` (۲۱ شیء) + recreate + `GRANT USAGE` به anon/authenticated/service_role. (فقط استیج disposable؛ پروداکشن untouched.)
2. `pg_restore --schema=public --schema=supabase_migrations --no-owner --no-privileges --exit-on-error` → **exit=0، ~۲۱ ثانیه، stderr صفر خط**. جدول‌های app: ۱۷ عدد (rename شده `yehja_*` در dump).
3. auth فقط DATA: تلاش اول per-table با `--table=auth.<name>` **بی‌سر و صدا صفر ردیف بارگذاری کرد** (هیچ خطایی چاپ نشد) — درس: هر per-table restore باید با `count(*)` راستی‌آزمایی شود. مسیر نهایی: `-L` با خطوط دقیق `TABLE DATA auth <name>` از manifest، به‌ترتیب وابستگی (instances→users→sessions→mfa_*→identities→refresh_tokens→…) → همهٔ ۲۶ جدول auth بارگذاری شد. (`auth.schema_migrations` بازیابی نشده — owner آن supabase_auth_admin است و توسط پلتفرم مدیریت می‌شود؛ شمارشش ادعا نمی‌شود.)
4. `supabase_migrations.schema_migrations` از dump → ۱۶ نسخهٔ base (برابری staging≡scratch، و منطبق با `list_migrations` استیج = ۱۶).
5. انحراف ثبت‌شده: یک اجرای `-L` اشتباه‌گرانج (intended auth data) دستورالعمل data-only را برای همهٔ schemaها صادر کرد؛ ~۱۱۱ خطا که **همه** روی اشیای Supabase-managed بودند با «owner/permission denied» رد شدند؛ هیچ ساختار managed (storage/realtime/vault/mfa/oauth/webauthn) ساخته/تغییر/حذف نشد؛ `vault.secrets` = ۰ باقی ماند؛ `cron.job` در استیج وجود ندارد. فقط استیج بود. درس: فیلتر `-L` باید با `TABLE DATA <schema> <name>` دقیق + شمارش خطوط + مسیر فایل باشد.
6. نکتهٔ restore=V-gate: شمارش ردیف per-table روی auth بعد از مرحلهٔ ۳ همه برابر scratch است (به «جدول نتایج» پایین).

### جدول نتایج V-1 تا V-13 و گیت ACL (مقایسهٔ الزام runbook: staging == scratch / criteria §۳-۶)

| # | نتیجه | شاهد/یادداشت (فقط تجمعی/نام اشیاء؛ بدون دادهٔ شخصی) |
|---|---|---|
| V-1 | **PASS** | count(*) روی همهٔ ۱۷ جدول `yehja_*`: staging ≡ scratch (اپراتور مقایسه کرد؛ اعداد در سند نمی‌آید) |
| V-2 | **PASS** | `auth.users`: ۲ ≡ ۲ (پس از همگام‌سازی دوبارهٔ ۵ جدول عقب‌مانده با `-L`)؛ دستیابی per-table + تأیید count |
| V-3 | **N/A (اطلاعاتی)** | scratch سرور PG 19.0 در برابر pg_dump 17 ⇒ schema-dump scratch غیرممکن؛ هش اطلاعات‌سنجی از خود استیج گرفته شد (`d5578125…`) — معیار PASS نبود/نیست |
| V-4 | **PASS با استثناهای ثبت‌شده** | app set {pg_stat_statements 1.11 · pgcrypto 1.3 · uuid-ossp 1.1} حاضر و برابر؛ managedها ثبت شدند: `pg_cron`/`pg_net` در استیج غایب (قالب تازه؛ نبودن managed شکست نیست)؛ `http 1.6` در استیج **اضافی و موجود از قبل** (نه از restore؛ این مأموریت آن را نساخت)؛ plpgsql/supabase_vault حاضر |
| V-5 | **PASS** | `relrowsecurity` برابر در هر ۱۷ جدول (همگی `t`) |
| V-6 | **PASS** | ۴ policy برابر (`yehja_categories/yehja_coupons/yehja_misc/yehja_products` — `public_read`/`public_content`) staging ≡ scratch |
| V-7 | **PASS** | توابع public (`proname+pronargs`) staging ≡ scratch — ۴ تابع app (`yehja_bump_coupon:1`, `yehja_decrement_stock:0/:2`, `yehja_increment_stock:2`)؛ در scratch باید memberهای extension کنار گذاشته می‌شدند (artifact نصب extension در schema public اسکرچ) |
| V-8 | **PASS (p/u/f/c/x)** | شمارگان per contype برابر: p=17 · u=6 · f=1 · c=1؛ `n`=110 فقط در scratch (نمایش not-null از PG18 به بعد در pg_constraint است) — خارج از معیار §۳-۶؛ not-null ستونی هم ۲۱۲ ≡ ۲۱۲ |
| V-9 | **PASS** | ۰ sequence در schema public در هر دو (last_value برابر/N/A)؛ dump نیز sequence عمومی ندارد |
| V-10 | **PASS** | `supabase_migrations.schema_migrations`: ۱۶ نسخه، staging ≡ scratch؛ منطبق با `list_migrations` استیج (۱۶، آخرین `20261218083612`) و با data TOC dump |
| V-11 | **PASS (N/A تأییدشده)** | schema های `cron` و `net` در استیج **وجود ندارند** ⇒ `cron.job` و `net.http_request_queue` = N/A (با مدرک موجودیت schema)؛ ۰ تابع public ارجاع‌دهنده به `net.http`/`pg_net`؛ ۰ ارجاع خروجی در source توابع app؛ `vault.secrets`=۰؛ triggerهای non-internal: ۱ trigger app (`yehja_orders_decrement_stock` روی `yehja_orders`؛ بدون ارجاع خروجی) + ۱۲ trigger پلتفرمی storage/realtime (لم نشدند)؛ webhookهای داشبورد از SQL قابل بازرسی نیستند — چون مسیر خروجی DB (net) غایب است، N/A تأییدشده با احتیاط ثبت می‌شود (توصیه: چک دستی داشبورد استیج توسط مالک) |
| V-12 | **PRE-#۴ ثبت شد؛ PASS اعلام نمی‌شود** | فاز پیش از migration ۴ فقط «ثبت وضعیت» است و ممنوعیت حدس داریم. کلید anon در فایل‌های رمز 2026-12-30 وجود نداشت (فقط DB password) ⇒ تأیید لایهٔ HTTP (status 200) **BLOCKED**؛ جایگزین: `SET ROLE` emulation — anon: `yehja_products`=۵۹۰ و `yehja_categories`=۱۳ خواندنی‌اند؛ `yehja_coupons`/`yehja_misc`/`yehja_reviews`/`yehja_orders` ⇒ permission denied (deny-by-RLS+ACL) — مطابق سیاست‌های قدیمی؛ authenticated نیز همان‌طور؛ service_role همه را می‌خواند. فاز پس از migration ۴ (🔒 deny-by-RLS برای coupons/misc/reviews) **هنوز اجرا نشده** — به‌همراه V-12 کامل با کلید anon باید بعد از اعمال migration ۴ انجام شود |
| V-13 | **PASS (پس از حداقل GRANTهای استیج-only با تأیید مالک)** | قبل: SELECT روی products/categories برای anon/authenticated = `f`؛ DML service_role = `f`؛ GRANT به PUBLIC روی `yehja_*` = **۰** ✔. پس از اجرا: `anon_products_select=t` · `anon_categories_select=t` · `sr_orders_dml=t` · `sr_coupons_du=t` · `sr_all_17=t` · GRANT به PUBLIC = **۰** ✔ · بدون هیچ چک‌نویس برای anon/authenticated · RLS ۱۷/۱۷ فعال · ۴ policy بدون تغییر |

**گیت ACL (V-13) — SQL دقیق اجراشده (همه با پیش‌تأیید ref `cmxl…sib` و یک transaction؛ کامنت «why» در اسکریپت):**
```sql
GRANT SELECT ON public.yehja_products, public.yehja_categories TO anon;            -- کاتالوگ عمومی؛ فقط SELECT
GRANT SELECT ON public.yehja_products, public.yehja_categories TO authenticated;   -- همان برای کاربران لاگین‌شده؛ فقط SELECT
GRANT ALL ON <همهٔ ۱۷ جدول app به‌صورت صریح> TO service_role;                      -- مسیر admin-api
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;             -- no-op: ۰ sequence در public (هیچ‌چیزی ساخته/حذف نشد)
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO service_role;  -- جداول آیندهٔ اپ؛ owner واقعی=postgres (تأییدشده)؛ scope فقط public+TABLES
```
- `yehja_rate_limits`: در پروداکشن/dump/استیج **وجود ندارد** ⇒ **N/A ثبت شد؛ ساخته نشد**.
- هیچ GRANT به PUBLIC ساخته نشد؛ anon/authenticated هیچ دسترسی نوشتن ندارند؛ هیچ policy/RLS حذف/تضعیف نشد؛ هیچ شیء غیر-app یا schema مدیریت‌شده مجوز نگرفت؛ `schema public` USAGE از قبل برای سه نقش وجود داشت (از مرحلهٔ reset).
- **migrationهای ۱ تا ۹ اجرا نشدند** (مجوز مالک فقط ACL استیج را پوشش می‌داد) — نیازمند sign-off جدا. **migration ۱۰ همچنان ممنوع** (تا اثبات مستقل `issuedCartId = 0` روی هر دو محیط).

### پاک‌سازی (وضعیت نهایی پس از مأموریت 2026-12-30 — Post-Restore Security Closure)
- shred: `prod.custom` (plaintext) · `.gpgpass` · `.scratch_pass` · `toc.filtered` · `staging_restore_*.err` — scratch-db (`/tmp/yehja-rehearsal-1798611313/scratch-pg2`, PG19) متوقف و پاک شده است.
- **⚠️ `/tmp` بین turnها reset شد: مسیر `/tmp/yehja-rehearsal-1798611313/` و فایل `prod.custom.gpg` دیگر وجود ندارند** (بررسی مجدد 2026-12-30: یافته نشد؛ هیچ نسخهٔ اضافه‌ای از dump در Git/workspace نیست). شواهد restore در همین سند و `STAGING_PROJECT_READINESS.md` ثبت شده‌اند.
- **هر چهار فایل credential shred شدند (2026-12-30، با تأیید مالک پس از اثبات صحت restore):** `prod-dbpass-2.txt` · `staging-dbpass-2.txt` · `prod-dbpass.txt` (قدیمی، publishable keys؛ هرگز باز/چاپ نشد) · `staging-dbpass.txt` (همان). `gh-token.txt` باقی ماند (مورد نیاز push؛ mode به 600 تنگ شد).

### آنچه هنوز درست است
Dump≠گواهی sync برنامه؛ restore≠Production-ready؛ G3 منتظر عملیات migration ۴ + V-12 پس از #4 + گیت issuedCartId است؛ G2 BLOCKED؛ هیچ secret/Edge/Auth/site_url در استیج تغییری نکرده؛ `main` دست‌نخورده.
