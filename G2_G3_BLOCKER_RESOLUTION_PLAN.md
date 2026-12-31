# G2/G3-BLOCKER-RESOLUTION — مسیر قطعی ساخت Staging و اثبات Backup/Restore (یه جا)

> نوع سند: **طرح اجرایی + آماده‌سازی — هیچ اقدام زیرساختی اجرا نشده است.**
> شاخه: `fix/coupon-production-parity` @ **`63e7d7d556c40e1a9253df08f09c8ff623870a19`** (محلی == remote == سر PR #3) · base `main` @ `3bd97e1…` (بدون تغییر)
> PR #3: **OPEN، unmerged** · وضعیت گیت‌ها: **G1 PASS · G2 BLOCKED · G3 BLOCKED** (این مأموریت آن‌ها را نمی‌بندد؛ فقط مسیر رفع موانع را مشخص می‌کند)
> Refها فقط ماسک‌شده: پروداکشن `mxok…cxt` · پروژهٔ دوم `cmxl…sib` · هیچ secret/کلید/پسورد/توکنی در این سند نیست؛ هیچ دادهٔ مشتری نمایش داده نشده است.
> زمان نگارش: 2026-12-29 (UTC؛ Asia/Tehran ≈ 2026-12-29T22:3x). شواهد: لاگ‌های این سشن + API زندهٔ GitHub + metadata فقط‌خواندنی Supabase (§۷ ضمیمه).

---

## ۱. وضعیت واقعی پروژه‌های Supabase (شواهد زنده، 2026-12-29T18:5xZ)

| مورد | پروژهٔ A — «yehja Project» | پروژهٔ B — «Yehja-new» |
|---|---|---|
| Ref (ماسک‌شده) | `mxok…cxt` | `cmxl…sib` |
| نام | «yehja Project» | «Yehja-new» |
| Region | `us-east-2` | `eu-west-1` |
| وضعیت | **ACTIVE_HEALTHY** | **INACTIVE** (بدون هیچ سرویس فعالی — `get_project_health`: «No active services for this project») |
| created_at | 2026-12-08 | 2026-12-16 |
| PostgreSQL | 17.12.0.002 (GA) | 17.12.0.009 (GA) |
| هویت مستند در ریپو | **PRODUCTION** — زندهٔ yehja.ir؛ `AUDIT.md`/`HANDOVER.md`/Runbook §۲ و طرح‌های فاز ۰۱ («FATAL: production ref — هرگز») | **هیچ ارجاعی** در tracked ریپو/Runbook/docs (`git grep cmxl…sib` ⇒ ۰) |
| Branching (لیست) | `list_branches` ⇒ `[]` | `list_branches` ⇒ `[]` |
| Backup/PITR | **از ابزارهای این ممیزی قابل مشاهده نیست** — داشبورد → Database → Backups لازم است (مذاکرهٔ آن با مالک است) | همان — نامعلوم |
| Backup به این ممیزی | — | — |
| نوع دسترسی این سشن | metadata فقط‌خواندنی؛ **صفر کوئری SQL** | metadata فقط‌خواندنی؛ **صفر کوئری SQL** |
| ارزیابی | **پروداکشن — فقط شناسایی؛ هیچ تغییری ندهید.** | **غیرقابل استفاده به‌همان‌گونه که هست؛ استیج بودن اثبات‌ناپذیر.** فعال‌سازی آن خارج از اختیار این مأموریت بود و انجام نشد. |

**سازمان:** یک عضو (`darktextfa-spec`، نقش Owner) و **MFA غیرفعال است** — ریسک سطح سازمان است؛ فعال‌سازی MFA با مالک است (بخش ۸).
**هیچ پروژه‌ای حذف/reset/pause/resume/بازسازی نشد. هیچ پروژهٔ جدیدی ایجاد نشد.**

## ۲. علت دقیق نبود Staging معتبر

1. **قدیمی‌ترین و بزرگترین شکاف: اسکیمای پایه در git نیست.** Runbook §۲ (گزارش مالک): ~۱۶ migration روی پروداکشن تا ~۲۰۲۶-۱۲-۱۸ اعمال شده؛ فایل هیچ‌کدام در `supabase/migrations/` نیست. این PR فقط ۱۰ migration دلتا دارد (هیچ‌کدام تا امروز اعمال نشده‌اند). در نتیجه:
   - یک پروژهٔ خالی + `db push` شکست می‌خورد (migration ۱ روی نبودن `yehja_orders` abort می‌کند)؛
   - یک **persistent branch** (Branching 2.0) نیز از **migrationهای ریپو** ساخته می‌شود — یعنی چیزی جز همین ۱۰ دلتا وجود ندارد؛ اسکیمای پایه بازتولید نمی‌شود (مگر با `db pull` — §۳-مسیر B، پیش‌شرط).
2. **پروژهٔ دوم (`cmxl…sib`) نه استیج تأییدشده است و نه فعال** — و حتی فعال هم که شود، به‌خاطر Region متفاوت (eu-west-1) گزینهٔ restore مستقیم نیست (مسیر C فیزیکی فقط هم‌Region است).
3. **هیچ backup قابل بازیابی اثبات نشده است** (§۱۵ گزارش ممیزی قبلی) — یعنی نه restore آزمایشی داریم و نه dump منطقی تأییدشده.
4. **Storage/Auth/Vault/PITR وضعیت واقعی نامعلوم** است (ما نمی‌توانیم dashboard را ببینیم؛ مالک باید تأیید کند).
5. **MFA غیرفعال روی حساب Owner سازمان** — ریسک جمع‌شوندهٔ زیرساختی.

به‌بیان کوتاه: **Stagingِ معتبر = (i) اسکیمای پروداکشنِ واقعی + (ii) داده‌ای در حد نیاز پیش‌checkها + (iii) اثبات restore + (iv) انزوای امنیتی از مشتریان واقعی + (v) هزینهٔ کشوری/Region سازگار.** امروز هیچ‌یک برقرار نیست.

## ۳. مقایسهٔ سه مسیر ایجاد Staging

### مسیر A — پروژهٔ Supabase مستقل + انتقال کنترل‌شدهٔ Schema و دادهٔ لازم
- **امکان‌پذیری فنی:** بالا (روزول: dump schema-only + تعریف migration history + seed مصنوعی). **اما:** چون ۱۶ migration پایه در ریپو نیستند، «انتقال schema» باید به‌جای replay migration، از `pg_dump --schema-only` روی پروداکشن (خوانده‌شده، بدون داده) گرفته شود؛ سپس ریپو «migration history» را با `supabase migration repair` ثبت کند — این کار در پروژهٔ تازه لازم است وگرنه ۱۰ migration جدید روی schema اعمال‌نشده می‌افتند.
- **هزینه:** یک پروژهٔ اضافه (Free plan محدودیت پروژه دارد؛ احتمالاً باید Pro باشد — تأیید مالک). میکرو ≈ مشابه Micro project.
- **سازگاری Schema/history/constraints:** کامل اگر schema-only dump + history repair؛ Drift/manual-editهای پروداکشن هم منتقل می‌شوند (+) (و همچنین هر drift نامطلوب هم می‌آید — باید انتظارش را داشت).
- **ریسک دادهٔ مشتری:** **صفر برای دادهٔ مشتری** اگر فقط schema + seed مصنوعی رود — **برترین مزیت این مسیر برای محافظت داده**.
- **Auth/Storage:** خالی → باید کاربران تستی ساخته شوند؛ bucketها بازایجاد؛ ایمیل/پیامک واقعی **هرگز** نباید مسلح باشد.
- **بازگردانی:** خود مسیر «بازگردانی» نیست؛ برای اثبات backup کافی نیست (پیش‌نیازِ gate §۱۵ را **برآورده نمی‌کند** مگر با ترکیب با یک dump/restore واقعی).
- **اثر بر پروداکشن:** هیچ (فقط خواندن schema)؛ ولی هیچ guarantee دادهٔ واقعی برای پیش‌checkها فراهم نمی‌کند — یعنی **G3 را صرفاً با دادهٔ مصنوعی نمی‌توان صادقانه بست.**

### مسیر B — Branching رسمی Supabase (Branching 2.0 / Persistent branch)
- **امکان‌پذیری فنی:** شرط‌دار — نیازمند **Pro plan و branching فعال** (entitlement این سازمان از این‌جا قابل تأیید نیست؛ `list_branches` خالی است)؛ branch از migration history ساخته می‌شود؛ **persistent branch دقیقاً همان چیزی است که Supabase برای Staging توصیه می‌کند**؛ Functions/config هم clone می‌شوند.
- **هزینه:** per-hour؛ میکرو Micro ≈ **$0.01344/h ≈ $9.7/ماه** (persistent ≈ هزینهٔ یک پروژهٔ اضافه)؛ «Include data» فقط با **PITR add-on** ممکن است و داده را مثل پروداکشن می‌کند.
- **سازگاری Schema/history:** **ریزش حیاتی**: branch فقط migrationهای ریپو را اعمال می‌کند؛ چون ۱۶ migration پایه در ریپو نیستند → branch **بدون اسکیمای پایه** است و اپلیکیشن روی آن بالا نمی‌آید؛ پیش‌شرط: `supabase db pull --remote <url> -f supabase/migrations/00000000000000_base.sql` توسط مالک (changes ownership ریپو → خارج از این مأموریت؛ نیازمند تأیید).
- **Data copy:** پیش‌فرض هیچ (+ برای PII)؛ با PITR دادهٔ کامل پروداکشن (− برای PII).
- **Auth/Storage/Vault:** branch شامل config می‌شود ولی دادهٔ auth/storage نمی‌آید؛ Vault root key clone بسته به مسیر؛ Functions deploy می‌شوند (risk: با secretهای branch؟ نه — secrets جدا).
- **مرج به main:** Branch فقط به «main branch» مرج می‌شود؛ مناسب «staging→prod promotion» ولی برای این تیم کوچکی/ریسک فعلی حفظ نمی‌شود.
- **اثر بر پروداکشن:** none؛ ریسک branch به‌مختصر: پیچیدگی چرخهٔ حیات + وابستگی به پرداخت + شکاف migration history.

### مسیر C — Backup/Restore به پروژهٔ مستقل (دو زیرشاخه)
**C1 — صوری/رسمی (Restore to a New Project):**
- **نیازمند:** paid plan + **physical backups فعال** روی سورس (نامعلوم؛ داشبورد).
- **نتیجه:** پروژهٔ **جدید مستقل** در **همان Region** (us-east-2) با: schema کامل + همهٔ داده + indexes + roles/permissions + **کاربران auth (hashed passwords)** + **encryption root key (Vault قابل خواندن!)** + تنظیمات کلیدی (اندازه compute، disk، SSL، network restrictions).
- **هرگز منتقل نمی‌شود:** Storage objectها (فقط متادیتای `storage.objects`)، Edge Functions، تنظیمات Auth/API keys/Realtime/Database settings/integrations/add-ons.
- **هشدار بازگشت‌ناپذیری:** restore **binary** است — jobهای **pg_cron / pg_net / wrappers (extensions) بلافاصله بعد از restore اجرا می‌شوند**؛ چون پروداکشن می‌تواند cronهای مربوط به SMS/سبد رهاشده داشته باشد، **Staging بازیابی‌شده ممکن است SMS واقعی به مشتریان ارسال کند** — باید قبل/به‌محض restore خنثی شوند (§۶/§۷).
- **PII:** **کل دادهٔ پروداکشن می‌آید** — Staging از لحظه restore «مثل پروداکشن» محرمانه است؛ دسترسی/کلیدها باید جدا و حداقلی باشند؛ ماندگاری آن باید کوتاه‌مدت باشد یا پس از gateها پاک/mask شود.
- **هزینه:** mirror سورس (compute/disk) + پروژهٔ جدید؛ بدون PITR (physical backups کافی است).
- **اثرات:** مستقل کامل؛ restore «اثبات recoverability» را به‌طور ذاتی انجام می‌دهد؛ سپس روی آن staging کامل با دادهٔ واقعی برای G3 ساخته می‌شود — **همان چیزی که گیت‌ها لازم دارند.**

**C2 — منطقی (pg_dump → پروژهٔ تازه/`cmxl…sib` فعال‌شده با مالک):**
- **هزینه:** پروژهٔ میزبان (کوچک/میکرو) + هزینهٔ یک‌بار dump/transfer؛ بدون وابستگی به physical backups/PITR.
- **کنترل:** کامل؛ می‌توان extensionهای خطرناک را prune/ignore کرد؛ می‌توان schemas را فیلتر و سپس selective data را وارد کرد؛ **فایل dump خودش backup مستقل و اثبات‌شده‌ای است** (bridges به گیت backup).
- **هزینه‌های پنهان:** root key منتقل نمی‌شود (Vault غیرقابل‌خواندن — طبیعی؛ در Staging به secrets جعلی/mock تکیه کنید)؛ auth users منتقل می‌شوند (PII!)؛ Storage objectها جدا (احتمالاً خالی — src از Storage استفاده نمی‌کند؛ §۴-۵)؛ cross-region ممکن (eu-west-1 اگر `cmxl…sib` بازیافت شود — ارتباط مستقیم غیرممکن؛ ولی restore منطقی there ممکن است).
- **MIX با dump خط لوله:** چون `supabase_migrations` schema همراه dump آمده، تاریخچهٔ ۱۶ base + ۱۰ deltas ثبت می‌شود؛ بعد از restore باید `migration repair --status applied` برای base‌ها فقط در صورت خطای تاریخچه انجام شود (owner).

### جدول مقایسه (خلاصه)

| معیار | A — مستقل + انتقال کنترل‌شده | B — Persistent branch | C1 — Restore to new project | C2 — pg_dump منطقی → پروژهٔ تازه |
|---|---|---|---|---|
| آمادگی داده‌ای برای پیش‌checkهای G3 (تکراری‌ها/corrupt) | ✘ (دادهٔ مصنوعی) | ✘ (پیش‌فرض خالی) / ✔⚠️ با PITR ($$$) | ✔ (کامل) | ✔ (کامل یا selective) |
| اثبات restore/backup (گیت §۱۵) | ✘ به‌تنهایی | ✘ | ✔ (بازتابناک) | ✔ |
| اسکیمای پایه در ریپو نبود | ✅ با schema-dump + repair | ✘ بدون `db pull` اولیه | ✔ (dump کامل) | ✔ (dump کامل) |
| PII در استیج | **صفر** (اگر فقط schema+seed) | صفر (پیش‌فرض) / همه (با PITR) | **همه** | **همه** (یا selective) |
| ریسک side-effect (pg_cron/pg_net) | صفر | صفر | **بالا — باید خنثی شود** | **کنترل‌شده (prune ممکن)** |
| هزینهٔ تقریبی | پروژۀ اضافه (~Micro) | ~$9.7/mo (Branching) + Pro | 1 پروژهٔ mirror + قبض سورس | 1 پروژۀ کوچک (~Micro) |
| Vault/root key | حفظ نمی‌گذارد | حفظ می‌گذارد (؟) | **حفظ می‌گذارد** | **حفظ نمی‌گذارد** |
| Storage objects | دستی (خالی OK) | دستی (خالی OK) | متادیتا می‌آید؛ فایل نه | متادیتا؛ فایل جدا |
| Region | هر کجا | همان Region سورس (us-east-2) | **فقط us-east-2** | هر کجا (incl. eu-west-1) |
| وابستگی به entitlement | Pro/free (1 extra project) | **Pro + Branching** | **Pro + physical backups** | Pro/Free (1 extra project) |
| اثبات مستقل و جابجایی‌پذیری backup | ✘ (خودش restore نیست) | ✘ | ✔ (binary) | ✔ (logical + portable) |

## ۴. معماری پیشنهادی (گزینهٔ منتخب + دلیل)

**توصیه: مسیر C2 (Backup منطقی → پروژهٔ استیج مستقل)، با fallback روی C1 (Restore to a New Project) فقط در صورتی که physical backups روی سورس فعال باشد و مالک هزینهٔ mirror و PII کامل را بپذیرد.**

دلایل انتخاب C2 به‌عنوان مسیر اول:
1. **همان‌زمان دو شرط غیرمذاکره‌ای را برآورده می‌کند:** اثبات Backup/Restore (گیت §۱۵) و دادهٔ واقعیِ کافی برای پیش‌checkهای G3 (گیت migration-۱۰/تکراری‌ها/corrupt) — بدون آن G3 هرگز صادقانه بسته نمی‌شود.
2. **بدون هرگونه entitlement خاص** (branching/PITR لازم نیست؛ physical backups هم لازم نیست) و با **Region آزاد**؛ روی `cmxl…sib` (پس از فعال‌سازی و مالکیت صریح توسط مالک) یا یک پروژهٔ تازهٔ کوچک قابل اجرا است.
3. **کنترل کامل روی extensionهای خطرناک** (pg_cron/pg_net/wrappers) — بزرگ‌ترین ریسک C1 (ارسال SMS واقعی به مشتریان از restore!) قابل پیش‌گیری/خنثی‌سازی است.
4. فایل dump تولیدشده **خود یک backup مستقل رمزگذاری‌شده** است (اینجا زاده می‌شود، نه فرض) — gیت §۱۵ را با شواهد می‌بندد.
5. هزینهٔ کمتر و چرخهٔ حیات مستقل (می‌توان پس از گیت‌ها حذف/پاک کرد — §۶-۷).

**محدودیت‌های C2 که باید پذیرفته شوند:**
- root key منتقل نمی‌شود → Vault/encrypted columns در استیج غیرقابل‌خواندن؛ از secrets **جعلی/mock** مخصوص استیج استفاده شود (هرگز secret واقعی پروداکشن).
- Auth users (با تلفن/همش hash) می‌آیند → استیج باید **کاملاً خصوصی** بماند (§۶).
- Storage objectها منتقل نمی‌شوند؛ در این پروژه src هیچ `.from('storage…')` مستقیم ندارد (تأیید این سشن: `git grep` = ۰) → استقرار استیج بدون فایل‌های واقعی ممکن است؛ فقط بازسازی bucketهای خالی لازم است (اگر bucketی وجود دارد، مالک با API/rclone جدا کپی کند — §۷).
- اگر پروداکشن object/داده‌های عظیمی داشته باشد، dump ممکن است حجیم باشد؛ off-peak و مستقیم روی disk با SHA256 چک شود.

**طرح تفکیکی میانی برای حداقل PII در استیج طولانی‌مدت (پس از بستن G2/G3):** دادهٔ مشتری در استیج را یا (الف) کلاً پاک و با seed مصنوعی جایگزین کنید (re-seed؛ سپس استیج به‌عنوان «integration environment» دائمی می‌ماند)، یا (ب) پروژهٔ استیج را حذف کنید. تصمیم مالک است (بخش ۸).

**چرا نه A اول:** مسیر A برای استیجِ «همیشه‌سبز» ایده‌آل است ولی **اثبات restore را فراهم نمی‌کند** و G3 را با دادهٔ مصنوعی نمی‌توان صادقانه بست؛ توصیه: A را **برای طولانی‌مدت** انتخاب کنید و C2 را **برای گیت‌بستن و اثبات** انجام دهید — یعنی: **C2 اول، سپس (اختیاری) scrub/reseed یا انتقال به الگوی A.**
**چرا نه B:** پیش‌شرط `db pull` (تغییر ریپو) + entitlement + branch از history ناقص (16 پایهٔ مفقود) → در وضعیت امروز **کار نمی‌کند**.

## ۵. برنامهٔ Backup / Restore (پس از تأیید مالک — اجرا نشده)

### ۵-۱. گام صفر — تصمیم‌ها و پیش‌نیازها (مالک)
- تعیین مقصد استیج: **پروژهٔ تازهٔ کوچک** (توصیه) یا **بازیافت `cmxl…sib`** (فعال‌سازی فقط با مالک؛ Region eu-west-1 OK برای C2).
- تعیین پنجرهٔ off-peak؛ **MFA روی حساب Owner** روشن شود.
- تأیید plan و physical-backup status از داشبورد → تعیین می‌کند C1 fallback فعال است یا نه.
- ساخت کلید GPG عمومی برای رمزگذاری dump + جایگاه نگهداری آفلاین (حداقل: روی disk رمزشدهٔ مالک؛ بهتر: + نسخهٔ دوم در محل فیزیکی دیگر).

### ۵-۲. گام ۱ — Backup منطقی از پروداکشن (فقط خواندن؛ شخص مالک یا اپراتور با حضور او)
```bash
# پیشنهاد — فقط پس از تأیید کتبی مالک؛ اجرا در این ممیزی ممنوع بود.
export PROD_DIRECT_URL='postgresql://postgres:<PASSWORD>@db.<mxok…cxt>.supabase.co:5432/postgres'   # host واقعی؛ در گزارش نمی‌آید
DATE=$(date +%F-%H%M)
pg_dump "$PROD_DIRECT_URL" --format=custom --no-owner --no-privileges --file="yehja-prod-$DATE.dump"
supabase db dump --remote --role-only -f "roles-$DATE.sql"     # یا از dashboard schema editor
supabase migration list --remote                                  # ثبت تاریخچه در گزارش بستن گیت
sha256sum "yehja-prod-$DATE.dump" > "SHA256SUMS-$DATE.txt"
gpg --yes --encrypt --recipient <BACKUP_GPG_RECIPIENT> "yehja-prod-$DATE.dump"
```
- **نکات:** پسورد دیتابیس فقط در دست مالک؛ dump **فقط شامل داده+schema** است و فایل رمزگذاری نشده نباید جایی بماند؛ `pg_dump` نسخه ≥ سرور (17) لازم است — اگر سیستم مالک قدیمی است، از Docker رسمی postgres:17 استفاده شود.
- **Auth/Storage/Vault:** auth ردیف‌ها داخل dump هستند؛ تنظیمات Auth (SMTP/redirect URLs/hooks/MFA settings) **در dump نیست** — باید روی استیج بازسازی شود؛ Storage objectها جدا (§۵-۴)؛ Vault secrets به‌جایش secrets جعلی.

### ۵-۳. گام ۲ — Restore روی مقصد استیج
```bash
# پیشنهاد — مالک یا اپراتور تحت نظارت او اجرا کند
export STAGE_DIRECT_URL='postgresql://postgres:<PASSWORD>@db.<stage-ref>.supabase.co:5432/postgres'
psql "$STAGE_DIRECT_URL" -v ON_ERROR_STOP=1 -f "roles-$DATE.sql"                 # اگر جدا گرفته شده
pg_restore --no-owner --no-privileges --jobs=4 -d "$STAGE_DIRECT_URL" "yehja-prod-$DATE.dump"
```
**قبل از هر چیز پس از restore (بحرانی):**
```sql
-- پیشنهاد — فقط روی استیج، صفر روی پروداکشن
-- الف) اجرای cron/webhookها را قطع کنید (اگر جدول pg_cron استفاده می‌شود؛ در غیر این صورت no-op):
SELECT jobid, jobname, schedule, command FROM cron.job;      -- بازرسی
-- ب) jobهای ناخواسته را unschedule کنید (فقط استیج!): SELECT cron.unschedule(jobid);
-- ج) هیچ endpoint خارجی نباید از استیج صدا زده شود تا verify کامل نشده.
```
سپس extensions را با `SELECT * FROM pg_extension;` مقایسه کنید؛ اگر `pg_net`/`pg_cron`/`wrappers` وجود دارد، **همان‌جا خنثی** (در استیج مجاز است) و هیچ تابع/edge functionی با credential واقعی پروداکشن deploy نشود.

### ۵-۴. گام ۳ — Storage (در صورت وجود object)
- اگر در پروداکشن bucket و objectی وجود دارد: از داشبورد/S3-compatible با `rclone sync` (یا `supabase storage` API) به bucketهای هم‌نام در استیج کپی شود؛ تعداد و حجم ثبت شود.
- تأیید این سشن: در فرانت `.from('...storage...')` استفاده نشده؛ **احتمالاً objectی وجود ندارد** — مالک فقط تأیید نهایی کند.

### ۵-۵. گام ۴ — تأیید صحت restore (Acceptance Evidence)
روی استیج (همه read-only جز بند خنثی‌سازی):
1. `SELECT count(*) FROM auth.users;` در مقابل همان عدد از پروداکشن (اپراتور دو عدد را مقایسه می‌کند؛ خود داده نمایش داده نمی‌شود).
2. ردیف‌شمار همهٔ `yehja_*` بین dump source و restore (اپراتور با `SELECT count(*) …` دو سمت).
3. `pg_dump "$STAGE_DIRECT_URL" --schema-only | sha256sum` در مقابل `pg_dump "$PROD_DIRECT_URL" --schema-only | sha256sum` — **هش‌ها باید برابر باشند** (با `--no-owner`/normalize؛ تفاوت‌های جزئی مستند می‌شوند).
4. `supabase migration list` در استیج: ۱۶ base + ۱۰ deltas باید ثبت/اعمال‌شده نشان داده شوند؛ اگر deltas «pending» هستند → مسیر طبیعی: `db push --dry-run` روی استیج (مجاز پس از این مرحله، با مجوز مالک) → سپس ۱..۹ → verify → ۱۰ (پس از ۶الف=۰).
5. کلیدها/CRUD‌ها: spot-check روی ۵ جدول (`count`, sample range) + FK/checkها از `pg_constraint`.
6. تست RLS: با anon key استیج، `select count(*) from yehja_coupons` باید خطا/عدم دسترسی بدهد؛ `yehja_products` موفق.
7. `verify_jwt` و توابع: deploy `admin-api` جدید روی استیج؛ probeهای smoke (coupon_check 429/503؛ ticket flow؛ abandoned_cart_run claim).
8. `security_events` استیج بعد از restore باید **صفر ردیف** باشند یا پاک/بایگانی (مالک تصمیم می‌گیرد) — نباید دادهٔ امنیتی واقعی پروداکشن جایی دیده شود.

## ۶. برنامهٔ حفاظت و Masking داده (PII)

**اصل اول: هیچ PII واقعی مشتری بدون نیاز G3 وارد استیج نمی‌شود — و G3 دقیقاً نیاز دارد؛ پس حضور PII موقتی و کنترل‌شده است.**

1. **انزوا:** استیج آدرس عمومی ندارد و هرگز در دسترس کاربران قرار نمی‌گیرد؛ مرورگر تست فقط از شبکهٔ امن مالک؛ `VITE_SUPABASE_URL` استیج فقط در buildهای داخلی.
2. **دسترسی:** فقط مالک + اپراتور با حساب اختصاصی استیج؛ service_role استیج هرگز commit/print نمی‌شود؛ هر کلید استیج از پروداکشن **جدا و جدید** است؛ پسورد DB استیج جدا.
3. **شبکه:** اگر پل Pro فعال است، IP allow-list برای استیج (Project Settings → Network restrictions)؛ در غیر این صورت فقط از VPN/شبکهٔ مالک.
4. **قطع قطعیِ خروجی‌های واقعی:** استیج هرگز نباید بتواند پیامک/ایمیل/پرداخت **واقعی** بفرستد: هیچ کلید sms/email/psp واقعی در secrets استیج؛ `ABANDONED_CART_CRON_SECRET` جدا و **هیچ schedulerی** در استیج ثبت نشود؛ `cron.job` پروداکشن بعد از restore خنثی شود (§۵-۳)؛ Snappay/Digipay در حالت **mock/sandbox** یا خالی.
5. **PII ماندگار نمی‌ماند:** پس از بستن G2/G3 (به‌ویژه پس از اجرای پیش‌checkهای §8):
   - گزینهٔ (الف) scrub: `UPDATE` روی ستون‌های PII در استیج (orders.phone/address، users، carts، tickets) با الگوهای ساختگی — فقط در استیج و فقط پس از استخراج همهٔ شواهد؛
   - گزینهٔ (ب) حذف کل پروژهٔ استیج (پاک‌سازی کامل)؛
   - تصمیم مالک ثبت می‌شود (بخش ۸).
6. **گزارش‌ها:** هیچ‌کدام از این گزارش‌ها PII نشان نمی‌دهند؛ اعداد فقط count/boolean/هش هستند.
7. **لاگ:** که محتوای dump هرگز چاپ نشود؛ در صورت اشتراک‌گذاری گزارش‌ها فقط ارجاع (aks) داده شود، نه داده.

## ۷. دستورهای آمادهٔ اجرا (پیشنهاد؛ **هیچ‌کدام اجرا نشده‌اند**)

> برچسب کلی: **OWNER-GATED** — هر دستوری که به هر طریقی به پروداکشن، billing، یا secrets اثر می‌گذارد، قبل از اجرا به تأیید کتبی مالک نیاز دارد. من در این ممیزی هیچ‌کدام را اجرا نکردم.

**۷٫۱ آماده‌سازی مقصد (یکی):**
- (پیشنهاد ۱ — repurpose) مالک از داشبورد `cmxl…sib` را **Restore** می‌کند (مصرف billing) و Region eu-west-1 می‌ماند؛ تنظیمات پروژه را «Yehja-staging» نام‌گذاری می‌کند؛ سپس ref جدید (یا همان) اعلام می‌کند. **یا**
- (پیشنهاد ۲ — تازه) مالک پروژهٔ تازهٔ میکرو در us-east-2/eu-west-1 می‌سازد (Cost تأییدشده)، نام «yehja-staging». **یا**
- (پیشنهاد ۳ — branch رسمی) فقط اگر مالک `db pull` و Pro+Branching را بپذیرد؛ فعلاً توصیه نمی‌شود.

**۷٫۲ Backup → restore (بخش ۵)** — با `pg_dump`/`pg_restore` مطابق بالا؛ dump → encrypt → SHA256 → انتقال امن؛ restore در پنجرهٔ off-peak؛ ۵-۳/۵-۵ اجرا.

**۷٫۳ خنثی‌سازی (فقط استیج):**
- بازرسی و unschedule `cron.job`؛ حذف/تعویض webhookها؛ چک `pg_net` آخر؛ تأیید zero external calls.

**۷٫۴ ثبت تاریخچه و dry-run (فقط استیج):**
```bash
# پیشنهاد — روی استیج لینک‌شده:
supabase link --project-ref <STAGE_REF>          # پس از تنظیم STAGE_DIRECT_URL
supabase migration list                            # انتظار: ۱۶ ردیف applied (base) + deltas pending/applied طبق restore
supabase db push --dry-run                         # انتظار: ۱۰ migration در صف (اگر تاریخچه درست ثبت شده)
```
- اگر `migration list` deltas را «applied» نشان دهد ولی واقعاً نباشند ⇒ `repair --status reverted` **با تأیید مالک**؛ اگر base‌ها unverified ⇒ `repair --status applied` برای هر ۱۶ (فقط پس از تأیید restore صحیح).
- اگر صفحهٔ «MIX» پیش آمد (پولی دستی + push)، **push را متوقف** و فقط با تأیید مالک `repair` انجام شود.

**۷٫۵ Precheckهای G3 (فقط استیج؛ read-only):**
```sql
-- پیشنهاد — §6/§6الف Runbook دقیقاً همان‌طور که در report ممیزی آمده: A..G؛ خروجی‌ها ضمیمهٔ گزارش بستن گیت می‌شوند.
```
**G7 (معیار STOP):** کوئری `issuedCartId` باید ۰ ردیف باشد؛ در غیر این صورت migration ۱۰ ممنوع.

**۷٫۶ اعمال migrationها (فقط استیج، با تأیید مالک):** ترتیب §4 Runbook: ۱→۲→…→۹ (`db push` یا Path B دستی + `repair`)؛ پس از تأیید استیج، تصمیم دربارهٔ پروداکشن جداگانه از این سند.

## ۸. مجوزهای لازم از مالک (دقیقاً چه چیزی باید تأیید شود)

| # | تصمیم/اجازه | پیش‌فرض امن اگر تأیید نشود |
|---|---|---|
| 1 | انتخاب مقصد استیج (repurpose `cmxl…sib` / پروژهٔ تازه / branch رسمی) | **هیچ مقصدی ساخته/فعال نمی‌شود؛ G2/G3 همچنان BLOCKED** |
| 2 | فعال‌سازی پروژهٔ غیرفعال (اگر repurpose) — مصرف billing | بدون فعال‌سازی؛ استیج ایجاد نمی‌شود |
| 3 | پنجرهٔ off-peak و اجرای `pg_dump` پروداکشن (فقط توسط مالک/زیر نظر او؛ **پسورد هرگز به عامل داده نمی‌شود**) | هیچ backup ساخته نمی‌شود؛ گیت §۱۵ باز می‌ماند |
| 4 | plan و physical-backup/PITR status تأیید شود → تعیین C1 fallback | fallback C1 غیرفعال می‌ماند (مشکلی ندارد) |
| 5 | اجازهٔ ساخت secrets مخصوص استیج (نام‌تنها؛ مقادیر در داشبورد) | هیچ deploy در استیج انجام نمی‌شود |
| 6 | خنثی‌سازی cron/webhook روی استیج (پس از restore) | cron ممکن است SMS/ایمیل واقعی در استیج بفرستد — **بدون این مجوز ریسک بالا** |
| 7 | اجرای precheckهای §8 (read-only) روی استیج و ثبت خروجی در گزارش بستن گیت | G3 اجرا نمی‌شود |
| 8 | اعمال ۱..۹ روی استیج + deploy تابع استیج + smoke | G2/G3 بسته نمی‌شوند |
| 9 | تصمیم ماندگاری: scrub/mask در استیج یا حذف کامل پروژهٔ استیج پس از gateها | استیج با PII می‌ماند — **پذیرفتنی نیست بدون تصمیم** |
| 10 | merge PR #3 و هر اقدام روی پروداکشن | **هرگز — مستقیماً دارد نگه داشته می‌شود** |
| 11 | اصلاح Runbook (R4/R5/R10/R11) در کامیت جداگانه | Runbook همین‌طور می‌ماند |
| 12 | فعال‌سازی MFA روی حساب Owner سازمان (اکنون false) | ریسک حساب بالا می‌ماند |
| 13 | تعیین مالک/اپراتور اجرای restore + امضای «backup قابل بازیابی اثبات شد» در گزارش بستن گیت | گیت §۱۵ باز می‌ماند |

## ۹. معیارهای پذیرش Staging (Acceptance Criteria — همه باید PASS شوند)

1. **هویت مستقل تأییدشده**: ref/پروژهٔ استیج مستند؛ هیچ endpoint پروداکشن در آن ست نشده؛ هیچ secret پروداکشن استفاده نشده.
2. **Restore اثبات‌شده**: count(*) جدول‌های کلیدی، auth.users، FK از `pg_constraint`، indexهای `yehja_*`، RLS flags — همه برابر با سورس (اختلافات صفر یا مستند).
3. **Schema-only hash برابر** (normalized) بین پروداکشن و استیج.
4. **Migration history یک‌دست**: `migration list` = ۱۶ applied + deltas (پس از push: ۱۰ applied)؛ **بدون drift حل‌نشده**.
5. **پیش‌checkهای G3**: A/B-1..6/C/D/E/F/G واقعاً اجرا و خروجی ثبت‌شده؛ **issuedCartId = ۰**؛ تیکت status: ۰؛ تکراری idempotency: ۰ (وگرنه migration 1 abort).
6. **خنثی‌سازی اثبات‌شده**: صفر `cron.job` فعال؛ صفر webhook/وصلهٔ خارجی فعال؛ تست واقعی هیچ SMS/ایمیل/psp به بیرون ارسال نمی‌کند (با mock).
7. **RLS posture بعد از #4**: صفر policy روی yehja_coupons/misc/reviews؛ products/categories عمومی؛ service_role دسترسی دارد؛ پنل admin کار می‌کند.
8. **smoke کامل**: coupon_check 429/503؛ place_order تراکنشی در استیج (سفارشیِ تستی)؛ cancel_order؛ ticket flow؛ abandoned_cart_run claim-then-send (mock provider).
9. **گزارش بستن گیت** با شواهد و timestamps + ثبت‌شده در ریپو (docs) — پس از تأیید مالک.
10. **تصمیم ماندگاری ثبت‌شده**: scrub/delete/keep-masked (بخش ۸-۹).
11. **بدون secret در هر artifacte**؛ همهٔ dumpها encrypted + خارج از ریپو + خارج از SPA/CDN.
12. اگر restore روی `cmxl…sib` انجام شد: نام پروژه به «yehja-staging» تغییر و Region مستند شود (فقط metadata؛ admin action مالک).

## ۱۰. مسیر نهایی بستن G2 و G3 (توالی دقیق)

1. مالک بخش ۸ را تصویب/رد می‌کند (۱..۱۳).
2. پنجرهٔ backup باز: `pg_dump` پروداکشن + encrypt + hash ثبت (§۵-۲) → **اولین مدرک واقعی Backup**
3. مقصد استیج آماده می‌شود (§۷٫۱)؛ restore اجرا (§۵-۳)؛ خنثی‌سازی (§۵-۳/۷٫۳)؛ Storage در صورت نیاز (§۵-۴).
4. **Restore proof ثبت می‌شود** (§۵-۵) → گیت Backup بسته می‌شود (با امضای مالک).
5. `migration list` + `db push --dry-run` روی استیج (§۷٫۴) → انتظار: ۱۰ در صف؛ بدون drift(اگر بود → repair با تأیید مالک) → **G2 می‌تواند بسته شود.**
6. Precheckهای §8-A..G روی استیج (§۷٫۵) → خروجی‌ها ثبت → **اگر issuedCartId=۰ و بقیه PASS** → **G3 بسته می‌شود.**
7. (همه تحت مالک) اعمال ۱..۹ → deploy تابع استیج → build استیج → smoke (§۵-۵-۶/۷) → گزارش نهاییبستن گیت در ریپو (`docs/...`) + commit/push.
8. تصمیم مالک: migration ۱۰ (فقط پس از مرحلهٔ ۶)؛ پروداکشن: clone-و-اجرا فقط با دستور صریح بعدی (این سند هرگز مجوز پروداکشن نیست).
9. پس از gateها: scrub یا حذف استیج (§۸-۹)؛ dump رمزگذاری‌شده در انبار مالک می‌ماند.
10. **G1 همچنان PASS** است (CI روی این شاخه)؛ merge PR #3 تنها پس از مراحل ۲–۸ + تأیید مالک — **این سند آن را مجاز نمی‌داند.**

**وضعیت این ممیزی در پایان این سند: G2=BLOCKED · G3=BLOCKED · پروداکشن untouched · هیچ پروژه‌ای ساخته/تغییر نیافته · هیچ دستور زیرساختی اجرا نشده.**

---

### ضمیمهٔ شواهد و منابع

**شواهد این سشن (read-only):**
- Git: fetch + rev-parse روی `fix/coupon-production-parity` ⇒ `63e7d7d`؛ merge-base/main=`3bd97e1…`؛ PR #3 open/unmerged؛ CI run روی `63e7d7d` ⇒ success (job `Verify (tests + typecheck + build)`).
- Supabase connector (فقط metadata): `list_projects` (۲ پروژه؛ §۱)؛ `get_project(cmxl…sib)`؛ `get_project_health(cmxl…sib)` ⇒ provider_unavailable «No active services for this project» (تکرار نشد)؛ `list_branches` روی هر دو پروژه ⇒ `[]`؛ `list_organization_members` ⇒ 1 owner, MFA=false.
- هیچ `execute_query`/`list_migrations`/`list_secrets`/`list_edge_functions` فراخوانی نشد. هیچ پروژه‌ای ساخته/pause/restore/delete نشد. هیچ secretی خوانده/چاپ نشد.
- `src/`: `git grep "storage.from|storage bucket|getPublicUrl"` ⇒ **۰ تطابق**؛ `git grep "cmxl…sib"` ⇒ **۰ تطابق**.

**منابع فنی (Supabase Docs/گردآوری عمومی، دسترسی 2026-12-29):**
- Restore to a new project (clone, physical backups, همان Region؛ auth/root key می‌آید؛ Storage objects/Functions/auth-settings نمی‌آیند؛ extensions binary restore بلافاصله اجرا می‌شوند): https://supabase.com/docs/guides/platform/clone-project
- Database Backups & PITR (PITR = add-on پولی Pro/team؛ restore in-place؛ daily backups روی Pro): https://supabase.com/docs/guides/platform/backups
- GitHub integration / Branching 2.0 (branch از migration history ساخته می‌شود؛ داده پیش‌فرض نمی‌آید؛ «Include data» فقط با PITR؛ persistent branch = توصیهٔ رسمی برای استیج؛ میکرو Micro ≈ $0.01344/h): https://supabase.com/docs/guides/deployment/branching/github-integration
- بحث تیم Supabase دربارهٔ persistent branch به‌عنوان استیج (مورد تأیید maintainer): https://github.com/orgs/supabase/discussions/27860
- مقایسهٔ Branching vs پروژهٔ جدا (هزینه/محدودیت؛ branch فقط از history؛ (persistent ≈ هزینهٔ Micro)): https://www.supaclone.io/blog/supabase-branching-vs-separate-projects · https://dev.to/supabase/introducing-branching-20-37oc
- الگوی «دو پروژه (استیج/پروداکشن) + db push --non-interactive» و هشدار `db pull`/repair برای sync کردن history: https://lauraesteves.com/programming/postgres-migrations-on-supabase/
- Restore drill / checklist restore مستقل و auth rebind + storage objects جدا: https://www.hesham.us/supabase-field-manual/supabase-daily-backups-vs-pitr-run-a-restore-drill

**کاراکتر ممیزی:** هیچ دستور داده‌ای/billing/restore اجرا نشده؛ planها «پیشنهاد»اند؛ اجرای آن‌ها صرفاً با تأیید صریح مالک.

---

## ضمیمهٔ «A» — POST-REPORT COMMIT AND CI VERIFICATION (افزوده‌شده در 2026-12-29، بدون بازنویسی تاریخچه)

این ضمیمه پس از تحویل نسخهٔ اولیهٔ همین سند (commit `35d972c`) اضافه شده است؛ هیچ بخشی از شواهد قبلی بازنویسی یا حذف نشده است.

- **Commit `35d972c` دقیقاً چیست:** `docs(audit): G2/G3 blocker-resolution plan — verified staging absent; backup/restore plan proposed; no infra executed`؛ والد `63e7d7d`؛ فقط `G2_G3_BLOCKER_RESOLUTION_PLAN.md` (+۲۸۵) را اضافه کرده؛ نویسنده `yehja-bot <bot@yehja.ir>`؛ **روی remote است** (`origin/fix/coupon-production-parity` شامل آن است؛ تأیید با `git branch -r --contains`).
- **push آن fast-forward بود:** `63e7d7d..35d972c` — بدون force/rebase/reset.
- **این سند روی remote است و سرِ شاخهٔ PR #3 است.**
- **CI run `52593699147` به SHA دقیق متصل شد و مستقلاً تأیید شد:** `head_sha=35d972cc689766cf3b8410221c2066d32d16ec3e`؛ event=`pull_request`؛ workflow «PR Verify»؛ کلاد job «Verify (tests + typecheck + build)» ⇒ **conclusion=success** (created 2026-12-29T19:11:59Z؛ همهٔ stepها سبز — همان الگوی run قبلی).
- **وضعیت PR #3 در زمان این ضمیمه (GitHub API زنده):** `state=open`, `merged=false`, `head=35d972cc68`, `base=3bd97e1739`, `commits=32`, `changed_files=53`؛ `main` = `3bd97e1…` بدون تغییر.
- **موارد نادقیق نسخهٔ اولیه که این ضمیمه اصلاح می‌کند (بدون بازنویسی متن اصلی):**
  1. سند وعده می‌داد اجرای precheckها صرفاً «پیشنهاد» است — این موضع پابرجاست و ضمیمهٔ فنی جدید (`docs/STAGING_RESTORE_RUNBOOK.md`) جزئیات غیرقابل‌اجرا را به دستورالعمل دقیق owner تبدیل می‌کند.
  2. توالی «۷٫۶» و بخش ۱۰ که اشاره داشت اعمال ۱..۹ بعد از مراحل بستن است — در runbook جدید توالی **A..I** شفاف شده و migration ۱۰ صریحاً تا تأیید تمام پیش‌شرط‌های خودش ممنوع باقی می‌ماند.
  3. هر دستور `pg_dump`/`pg_restore` که در نسخهٔ اولیه «پیشنهادی» آمده، در runbook جدید با **پیش‌نیاز نسخه (PG 17 clients)**، **exclusions** و **گیت‌های SAFETY** دقیق‌تر شده است؛ هیچ‌یک از دستورها در این مأموریت اجرا نشده‌اند.
- **G2/G3 همچنان BLOCKED هستند** — این ضمیمه و runbook هیچ شواهد اجرایی تولید نمی‌کنند؛ فقط ابهام دستورالعمل را حذف می‌کنند.
