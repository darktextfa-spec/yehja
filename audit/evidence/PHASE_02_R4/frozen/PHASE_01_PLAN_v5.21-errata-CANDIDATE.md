# PHASE_01_PLAN v5.21 — فاز ۱: بستر و امنیت (Final Swap Identity & findmnt Strict Validation, fscrypt Case-Insensitive Parsing, Full QC Re-Run — FIX 01 (v5.21): اعتبارسنجی کامل هویت swap partition در همهٔ مسیرها + NF==2 اجباری در findmnt swap file؛ FIX 02 (v5.21): پیشوند Encrypted: نسبت به تمام حالت‌های حروف مقاوم؛ فقط canonical «Encrypted: yes|no» پذیرفته می‌شود؛ FIX 03 (v5.21): بازشمارش کامل QC از خروجی واقعی؛ بستهٔ runner و خروجی خام همراه تحویل — تمام اصلاحات معتبر v5.6 تا v5.20 حفظ‌شده — سند مستقل)
> **CANDIDATE — NOT A RELEASE — v5.21-errata (Candidate (13) — PASS 4 REMEDIATION, ۲۰۲۶-۱۲-۲۲):** پس از رد رسمی Candidate (12) توسط بازبین مستقل (verdict: REJECTED — HIGH×۳: ERRATA-R17 pathname→exec TOCTOU / شمارش کل غلط (۷۰۳ اعلام و ۷۰۴ محاسبه شد) / هدر stale با hash پاس ۲)، این بسته رسیدگی pass 4 را گزارش می‌کند: **(۱)** ERRATA-R17 **بسته شد** — هر «ابزار خارجی عملیاتی» که region اجرا می‌کند (۱۶ ابزار اجباری + ۲ اختیاری dmsetup/fscrypt + لنگرهای stat/realpath) اکنون با همان کامپوننت‌واک `openat(2)+O_NOFOLLOW` + اعتبارسنجی والدهای سخت‌گیرانه (`tool_ancestor_ok`: بدون SUID/SGID؛ مالک UID۰ یا EUID؛ بدون group/other-write غیر-sticky — رد) + leaf fstat روی همان descriptor (regular + S_IXUSR + UID۰ + nlink=۱ + بدون SUID/SGID + بدون group/other-write) سنجاق می‌شود؛ descriptors پس از exec باز می‌مانند و region فقط `/proc/self/fd/<n>` را اجرا می‌کند؛ awk-به‌واسطهٔ alternatives با readlink(2) canonicalization resolve و سپس با **همان** walk اعتبارسنجی می‌شود (هرگز follow در walk)؛ هیچ مسیر fallback به pathname وجود ندارد — هر شکست اجباری ⇒ **۹۱** (جزئیات: **§۳۹-۱۳**)؛ sha256 بدن region = `46326e8ece1611c773a8a13dee1fa0c8c66f76ba4e8c25978a0847fc4d51b106` (۷۹۶ خط / ۸۲,۰۰۱ بایت؛ `cmp` + `extract_regions.py` هر دو تأیید؛ parity Backup≡Restore)؛ `PHASE_01_PLAN_v5.21.md` دست‌نخورده است؛ markers همان `(v5.21)` هستند؛ هیچ نسخهٔ v5.22 صادر نشده؛ هیچ ادعای تأیید H1/مجوز اجرا ندارد؛ صرفاً ورودی ممیزی مستقل مالک است.

**نسخه:** v5.21 · **تاریخ سند:** ۲۰۲۶-۱۲-۱۹ (آسیا/تهران-مبنا) · **مبنای زمان artifactها:** همهٔ timestampهای Backup/Manifest با `date -u` (UTC) ثبت می‌شوند؛ تاریخ سند از آن مستقل است · **Source of Truth:** `PHASE_01_PLAN_v5.20.md` (دست‌نخورده؛ md5 `8aad410b9e8151ae0ac189e93a50893c`؛ sha256 `62079ed2a4024cbaf43834c2df90644a1bb3ad5012b3ea8a071e345634d0830c`؛ ۴,۹۳۴ خط؛ ۸۷۳,۰۹۹ بایت؛ مالک آن را رد کرد — سه نقص تأییدشده)
**یادداشت بازیابی سند (v5.21):** این نسخه پس از **رد رسمی v5.20 توسط مالک پروژه** (Verdict: **CRITICAL-01** — `fscrypt_proof` پیشوند «Encrypted:» را فقط `[Ee]ncrypted:` می‌شناخت؛ خطوط `ENCRYPTED: maybe` یا `EnCrYpTeD: no` اصلاً شمرده نمی‌شدند ⇒ `Encrypted: yes` + `ENCRYPTED: maybe` هم RC=0 می‌گرفت؛ **CRITICAL-02** — در شاخهٔ swap partition، `MAJ:MIN`/`TYPE`/`FSTYPE` در همهٔ مسیرها اعتبارسنجی نمی‌شدند؛ FSTYPE خالی/نامعتبر به `none` تبدیل و waiver پذیرفته می‌شد (بازتولید مالک: partition با FSTYPE خالی + flag ⇒ WAIVED/RC=0؛ crypt+linear با MAJ:MIN/TYPE نامعتبر + flag ⇒ WAIVED/RC=0)؛ **HIGH-01** — خروجی findmnt فقط از نظر تعداد خطوط کنترل می‌شد؛ یک رکورد با NF≠2 (`/dev/sda1 ext4 extra-column`) پذیرفته می‌شد ⇒ WAIVED/RC=0) — مالک بازتولید هر سه را روی کد استخراج‌شده ثبت کرد. این نسخه دقیقاً سه اصلاح زیر را اعمال می‌کند (بدون بازطراحی؛ دقیقاً دامنهٔ ابلاغی مالک): **FIX 01 (v5.21)** [هویت swap partition پیش از هر نتیجه‌ای مستقل و اجباری اعتبارسنجی می‌شود — SOURCE `^/dev/[A-Za-z0-9._/-]+$`؛ `MAJ:MIN` `^[0-9]+:[0-9]+$`؛ `TYPE ∈ disk|part|crypt|lvm|loop|md`؛ `FSTYPE ∈ ^[A-Za-z0-9._-]+$` و غیرخالی — در **هر سه مسیر** (ancestry بدون crypt، crypt با اثبات موفق، اثبات ناموفق با امکان waiver)؛ هیچ فیلد خالی/نامعتبر به none/unknown تبدیل و مجوز waiver نمی‌گیرد؛ جزئیات کامل SOURCE/FSTYPE/TYPE/MAJ:MIN در WAIVED ثبت می‌شود؛ در swap file، خروجی `findmnt -n -o SOURCE,FSTYPE` باید **دقیقاً یک رکورد با دقیقاً دو فیلد** بدهد — `NF != 2`، رکورد اضافی، خروجی خالی یا فیلد ناقص ⇒ **۹۱ حتی با `YK_TMP_ALLOW_SWAP=1`**؛ هیچ NFS/CIFS/Overlay/tmpfs/network/unknown/malformed با waiver عبور نمی‌کند] · **FIX 02 (v5.21)** [پیشوند `Encrypted:` در awk با `tolower` نسبت به **تمام** حالت‌های حروف بزرگ/کوچک تشخیص داده می‌شود؛ هیچ شکل case-variant از قلم نمی‌افتد؛ پس از شناسایی فقط متن canonical مورد توافق پذیرفته می‌شود (دقیقاً کل‌خط «Encrypted: yes» یا «Encrypted: no»)؛ دقیقاً یک خط وضعیت لازم است: yes⇒**۰**؛ no⇒**۱**؛ duplicate/yes+no/yes+maybe/no+maybe/yes+garbage/no+garbage/bare/maybe-only/صفر خط/بدون‌خط/rc≠۰ ⇒ **۹۱**؛ دریافت rc با الگوی سازگار با `set -euo pipefail` ایمن شد (`out=$(…) && rc=0 || rc=$?`)] · **FIX 03 (v5.21)** [هر سه FIX در هر دو region اجرا شدند؛ شمارش QC کاملاً از نو بازاستخراج شد (§۲۸-ط): A=**۷۶/۷۶** (۳۸+۳۸؛ رجسیون v5.19/v5.20)، B=**۹۰/۹۰** (۴۵+۴۵؛ شامل فیچرهای v5.20 + فیچرهای جدید — fixture map در سند)، C1=**۸/۸**، C2=**۶/۶**، **E2E با `set -euo pipefail` = ۱۴/۱۴**؛ مجموع اجراها = **۱۹۴**؛ fixtureهای جدید هر سه نقص v5.20 را می‌پوشانند؛ نگاشت fixture-to-test در سند ثبت شد؛ فایل‌های runner و خروجی خام بازتولید شمارش‌ها در بستهٔ **`PHASE_01_PLAN_v5.21-QC/`** همراه سند تحویل می‌شوند]. تمام اصلاحات معتبر v5.6–v5.20 بدون تغییر حفظ‌اند (فایل‌های v5.20 و قبل‌تر دست‌نخورده)؛ **تأیید هیچ نسخه‌ای مجوز اجرای H1 نیست؛ H1 همچنان BLOCKED است؛ طبق ابلاغ مالک پس از این نسخه دیگر چرخهٔ نسخه‌سازی مستندات نخواهیم داشت — فقط آزمون کنترل‌شدهٔ T با گیت‌های مستقل؛ v5.21 نیازمند ممیزی مستقل مالک است و ادعای تأیید نمی‌کند.**
**یادداشت بازیابی سند (v5.20):** این نسخه پس از **رد رسمی v5.19 توسط مالک پروژه** (Verdict: **CRITICAL-01** — `YK_TMP_ALLOW_SWAP=1` حتی برای swap روی شبکه/NFS/CIFS/overlay/ناشناخته/malformed مقدار RC=0 می‌گرفت (مثلاً swap file روی NFS با پرچم ⇒ «PASS» خاموش)؛ **CRITICAL-02** — شمارنده‌های `grep` در `fscrypt_proof` فقط خطوط شناختهٔ yes/no را می‌شمردند ⇒ `Encrypted: yes` + `Encrypted: maybe` هم RC=0 می‌گرفت و `Encrypted: yes unexpected` هم RC=0؛ **HIGH-01** — شمارش QC اشتباه بود: V7=۵۲ + V8=۲۴ + V9=۱۲ = **۸۸** ولی §۳۷-۳ سند «۷۶/۷۶» اعلام می‌کرد) صادر شده و فقط سه اصلاح زیر را اعمال می‌کند (بدون بازطراحی؛ دقیقاً دامنهٔ ابلاغی مالک): **FIX 01 (v5.20)** [وایوِر swap محدود شد: (۱) RC=۹۱ همیشه FATAL؛ (۲) SOURCE شبکه‌ای/NFS/CIFS/overlay/tmpfs/none/ناشناخته/malformed تحت هیچ پرچمی (حتی `YK_TMP_ALLOW_SWAP=1`) قابل‌عبور نیست؛ (۳) findmnt باید **دقیقاً یک رکورد معتبر** بدهد؛ SOURCE (`^/dev/[A-Za-z0-9._/-]+$`)، FSTYPE، TYPE دستگاه (`disk|part|crypt|lvm|loop|md`) و `MAJ:MIN` هرکدام مستقلاً اعتبارسنجی می‌شوند؛ (۴) waiver فقط برای swap محلی block-backed و کاملاً شناسایی‌شده — partition یا swapfile روی backing محلی؛ (۵) mixed segments / نبود crypt هرگز اثبات محسوب نمی‌شود؛ (۶) waiver هرگز `PASS_ENCRYPTED` نیست — وضعیت ثبت در H1 = **`WAIVED_UNENCRYPTED_SWAP`** با SOURCE/FSTYPE/MAJ:MIN/MountID/علت؛ (۷) Backup≡Restore حرف‌به‌حرف یکسان] · **FIX 02 (v5.20)** [fscrypt سخت‌گیرانه: تمام خطوط با پیشوند `Encrypted:` شمرده و بررسی می‌شوند؛ خط باید **دقیقاً** `Encrypted: yes` یا `Encrypted: no` باشد (بدون هیچ suffix/prefix)؛ دقیقاً یک خط؛ `yes`⇒**۰**؛ `no`⇒**۱**؛ دو خط yes/duplicate/yes+no/yes+maybe/no+maybe/yes+garbage/no+garbage/bare `Encrypted:`/maybe-only/صفر خط/شکست ابزار ⇒ **۹۱**؛ هیچ پذیرش مبتنی بر grep-ناقص باقی نماند] · **FIX 03 (v5.20)** [شمارش QC از خروجی واقعی runner بازاستخراج شد: Suite A (ماتریس v5.19 بازاجرا روی region همین سند) = **۷۶/۷۶** (Backup=۳۸ + Restore=۳۸؛ TMP+fscrypt=۵۲؛ SWAP=۲۴)؛ Suite B (فیچرهای جدید FIX 01/02) = **۵۸/۵۸** (Backup=۲۹ + Restore=۲۹)؛ Suite C (گیت منفی WAIVED⇒PASS: **۸/۸**؛ dmsetup-غایب ⇒ ۹۱: **۶/۶**)؛ Suite E2E = **۶/۶**؛ **مجموع اجراها = ۱۵۴ — هیچ عددی از متن/حدس نیامد**؛ Backup و Restore جدا ثبت شدند؛ `WAIVED_UNENCRYPTED_SWAP` هرگز PASS شمرده نشد (گیت منفی §۲۸-ح V12)؛ نگاشت N73–N95 به fixture انجام شد (§۳۷-۳)؛ §۲۸-ز و §۳۷ سازگار شدند]. تمام اصلاحات معتبر v5.6–v5.19 بدون تغییر حفظ شدند؛ **v5.19 و قبل‌تر دست‌نخورده باقی‌اند؛ تأیید هیچ نسخه‌ای مجوز اجرای H1 نیست؛ H1 همچنان BLOCKED است؛ طبق ابلاغ مالک، v5.20 آخرین اصلاح مستنداتی این چرخه است — پس از آن فقط آزمون کنترل‌شدهٔ T با گیت‌های مستقل مجاز است، نه نسخهٔ مستنداتی جدید؛ مالک این نسخه را پس از بازبینی مستقل می‌پذیرد یا رد می‌کند.**
**یادداشت بازیابی سند (v5.19):** این نسخه پس از **رد رسمی v5.18 توسط مالک پروژه** (Verdict: FIX 01 در دو مسیر کامل اعمال نشده بود — مسیر LUKS پیش از بررسی Segmentها return 0 می‌کرد و Swap هرگز Segment Coverage را چک نمی‌کرد؛ **H1 همچنان BLOCKED**) صادر شده و فقط شش اصلاح زیر را اعمال می‌کند (بدون بازطراحی معماری): **FIX 01** (Crypto_LUKS به‌تنهایی هرگز PASS نمی‌دهد؛ مسیر LUKS و مسیر crypt-only هر دو از یک تابع مشترک `dm_crypt_coverage_proof` می‌گذرند؛ اگر dmsetup غایب باشد صرف وجود crypto_LUKS ⇒ ۹۱) · **FIX 02** (همین اعتبارسنجی برای swap partition و swapfile backing device اجباری شد؛ ترکیب crypt+linear و crypt+integrity در جدول Swap ⇒ رد؛ پارامتر اختیاری `$1` در `swap_policy_check` برای تست‌پذیری — پیش‌فرض `/proc/swaps` بدون تغییر) · **FIX 03** (length≤۰ ممنوع؛ شروع=۰؛ پیوستگی کامل؛ gap/overlap/duplicate ممنوع؛ جدول خالی/malformed/غیرقابل‌خواندن ⇒ ۹۱؛ خروجی قطعی PASS/FAIL/UNKNOWN) · **FIX 04** (مجموع خطوط قطعی «Encrypted: yes|no» باید **دقیقاً یک** باشد؛ yes⇒0، no⇒1، بیشتر/کمتر/ترکیبی/malformed⇒۹۱؛ تست‌های D6–D10 اضافه شد) · **FIX 05** (ماتریس cross-product TMP×LUKS×SWAP×fscrypt — همگی با اجرای واقعی harness روی کد استخراج‌شدهٔ خودِ سند، هم Backup و هم Restore) · **FIX 06** (QC قابل‌بازتولید حفظ و تقویت شد: markerها و استخراج prefix-anchored؛ تمام fixtureها با نتیجه ثبت شدند). تمام اصلاحات معتبر v5.6–v5.18 بدون تغییر حفظ شدند؛ **v5.18 و قبل‌تر دست‌نخورده باقی‌اند؛ تأیید هیچ نسخه‌ای مجوز اجرای H1 نیست؛ H1 همچنان BLOCKED است؛ v5.19 آخرین اصلاح مستنداتی این چرخه است.**
**یادداشت بازیابی سند (v5.18):** این نسخه پس از **رد رسمی v5.17 توسط مالک پروژه** (Verdict: سه نقص امنیتی قطعی — v5.17 برای مبنای اجرا پذیرفته نیست؛ **H1 همچنان BLOCKED**) صادر شده است و فقط چهار اصلاح زیر را اعمال می‌کند (بدون هیچ بازطراحی معماری): **FIX 01** (segment غیرcrypt — *حتی integrity* — در جدول dmsetup دیگر قابل‌پذیرش نیست؛ **هر** segment باید target=crypt داشته باشد؛ پوشش پیوستهٔ `[0, پایان)` بدون gap/overlap الزامی است؛ سطر ناقص/غیرعددی ⇒ ۹۱؛ جدول خالی ⇒ ۹۱؛ integrity+crypt در Segmentهای جداگانه PASS نمی‌دهد؛ crypt-with-uncovered-range ⇒ FAIL) · **FIX 02** (wildcard `ext4|...|*` حذف شد؛ allowlist دقیق سیستم‌فایل‌های محلی `ext2|ext3|ext4|xfs|btrfs|zfs|f2fs`؛ هر FSTYPE دیگر ⇒ RC=91 (UNKNOWN/UNSUPPORTED) تحت هیچ پرچمی قابل‌عبور نیست؛ TYPE/SOURCE/FSTYPE/TARGET/MAJ:MIN/MountID مستقل اعتبارسنجی می‌شوند؛ `fscrypt status` باید خروجی قطعی (دقیقاً یک خط Encrypted: yes|no) داشته باشد؛ شکست ابزار یا خروجی مبهم ⇒ RC=91؛ YK_TMP_ALLOW_DISK فقط برای FSTYPE محلی شناخته‌شده + block-backed + RC=1 مجاز است) · **FIX 03** (Mount ID واقعی از `findmnt -o ID,...` استخراج و ذخیره می‌شود؛ `TMP_MOUNT_ID` دیگر TARGET|MAJ:MIN نیست؛ snapshot و هر recheck باید **دقیقاً یک رکورد** داشته باشند؛ مقایسه در `check_tmp_mount_identity` روی هر پنج فیلد `Mount ID + TARGET + SOURCE + FSTYPE + MAJ:MIN` انجام می‌شود؛ تغییر Mount ID با ثابت‌ماندن سایر فیلدها و تغییر TARGET به‌تنهایی تشخیص داده می‌شوند) · **FIX 04** (parity Backup≡Restore با مرزهای صریح `YK-POLICY-REGION-BEGIN/END (v5.18)` تعریف شد؛ SHA-256 هر دو ناحیه محاسبه و مقایسه می‌شود؛ مقدار گزارش‌شده در §۲۸-ز دقیقاً با استخراج تعریف‌شده مطابقت دارد؛ اختلاف ۱ بایتی ⇒ QC FAIL؛ N69–N72 و fixtureها به‌روز شدند). تمام اصلاحات معتبر v5.6–v5.17 بدون تغییر حفظ شدند؛ **v5.17 و قبل‌تر دست‌نخورده باقی‌اند؛ تأیید v5.17 یا v5.18 تأیید اجرای H1 نیست؛ H1 همچنان BLOCKED است؛ v5.18 آخرین اصلاح مستنداتی این چرخه است.**
**یادداشت بازیابی سند (v5.17):** این نسخه پس از **ممیزی مستقل v5.16** صادر شده است (Verdict: Parser swap اصلاح‌شده و parity تأییدشد؛ **سه ایراد امنیتی باقی‌مانده — هیچ‌کدام مجوز اجرای H1 نیست**) و فقط شش اصلاح زیر را اعمال می‌کند: **FIX 01** (متغیرهای `TMP_REAL`/`TMP_FSTYPE` در کل سند v5.16 تعریف‌نشده بودند — تحت `set -u` اسکریپت ناقص می‌مرد یا بدتر، مقدار محیطی آماده از سوی فراخوان‌دهنده مورد اعتماد قرار می‌گرفت؛ اکنون هر اسکریپت مستقل مسیر را از `YK_TMPDIR`/`TMPDIR` (ورودی صریح owner) با `realpath` canonical می‌کند، snapshot منسجم `findmnt -o SOURCE,FSTYPE,TARGET,MAJ:MIN -T` می‌گیرد، هر جزء نامعتبر/نامطابقت ⇒ FATAL ۹۱؛ مقادیر محیطی `TMP_REAL`/`TMP_FSTYPE` اسکراب می‌شوند؛ mount identity پیش از ساخت WORK_DIR/DRILL_TMP و مجدداً پیش از نوشتن plaintext اعتبارسنجی مجدد می‌شود — TOCTOU guard) · **FIX 02** (`integrity` به‌عنوان معادل `crypt` پذیرفته شده بود — dm-integrity به‌تنهایی رمزنگاری نمی‌کند؛ اکنون فقط target `crypt` پذیرفته می‌شود؛ **تمام segmentهای `dmsetup table`** بررسی می‌شوند (نه فقط اولین)؛ integrity مجاز است فقط به‌عنوان لایهٔ صحت روی یک chain که crypt در آن اثبات شده؛ هر segment غیر crypt/integrity ⇒ FAIL؛ crypt=۰ ⇒ FAIL؛ dmsetup شکست/غایب ⇒ UNKNOWN/FAIL، هیچ‌گاه PASS خاموش) · **FIX 03** (`FSTYPE=crypto_LUKS` قبلاً فقط روی ردیف `TYPE=crypt` جستجو می‌شد درحالی‌که chain رایج LUKS آن را روی partition زیرین دارد؛ اکنون **کل ancestry همان دستگاه** اسکن می‌شود؛ LUKS نامرتبط در سیستم کافی نیست؛ MAJ:MIN نامعتبر ⇒ هیچ ادعای اثبات؛ LUKS بدون dmsetup هم اثبات‌پذیر است) · **FIX 04** (`YK_TMP_ALLOW_DISK=1` قبلاً هر RC غیرصفر حتی ۹۱ (findmnt fail/شبکه/overlay/UNKNOWN) را عبور می‌داد؛ اکنون استثنا فقط برای RC=1 (block-backed محلی کاملاً شناسایی‌شده با رمزنگاری غایب/اثبات‌نشده + پذیرش صریح مالک + ثبت H1 با SOURCE/FSTYPE/MAJ:MIN) مجاز است؛ RC=91 هرگز قابل عبور نیست؛ overlay/NFS/CIFS/network/none/unknown همیشه FATAL) · **FIX 05** (parity Backup≡Restore مکانیکی تعریف شد: توابع policy و بخش derivation حرف‌به‌حرف یکسان‌اند؛ sha256 اجباری در QC — اختلاف حتی ۱ بایتی ⇒ QC FAIL؛ ادعای متنی parity هرگز PASS کافی نیست) · **FIX 06** (N68–N72 افزوده شد؛ تمام fixtureهای مهم با اجرای واقعی harness روی کد استخراجی خودِ سند اجرا و خروجی‌های واقعی در §۲۸-و ثبت شدند — شامل stubهای کنترل‌شدهٔ findmnt/lsblk/dmsetup/fscrypt؛ این تست ابزار/منطق است نه PostgreSQL/T/Backup/Restore). معماری، ترتیب گیت‌ها، قرارداد ۶۱ اکشن، Retail-only، Vite+React+TS+Supabase و Triggerهای موجودی بدون تغییرند؛ **v5.16 و قبل‌تر دست‌نخورده باقی‌اند؛ v5.17 تأیید اجرا نیست؛ H1 همچنان Blocked است.**
**یادداشت بازیابی سند (v5.16):** این نسخه پس از **ممیزی مستقل v5.15** صادر شده است (Verdict: پیشرفت نسبت به v5.14 اما **یک باگ هسته‌ای در swap parser و یک Gap امنیتی در اثبات رمزنگاری فضای موقت؛ H1 همچنان Blocked**) و فقط سه اصلاح زیر را اعمال می‌کند: **FIX 01** (/proc/swaps header از body جدا شد — awk بدنه اکنون `NR==1 {next}` دارد؛ header پیشتر جداگانه اعتبارسنجی می‌شود ولی body قبلاً header را به‌عنوان record می‌دید و با `unknown Type: Type` متوقف می‌کرد — باگ تأیید‌شدهٔ ممیزی v5.15 با اجرای واقعی بازتولید و در §۲۸-هـ با ماتریس fixture واقعی اثبات شد؛ fixtureهای مثبت افزوده شد: header-only ⇒ PASS؛ record معتبر ⇒ parse OK ⇒ به مرحله encryption check می‌رود؛ تمام fixtureهای منفی بدون تغییر رد می‌شوند؛ N61 تکمیل شد؛ تست جدید N66 برای parity Backup≡Restore) · **FIX 02** (TMP Disk Encryption دیگر با `grep` روی نام/substring منبع mount سنجیده نمی‌شود؛ `findmnt -o SOURCE,FSTYPE -T` همان mount + `lsblk -n -o MAJ:MIN` + زنجیرهٔ `lsblk -s -o TYPE,FSTYPE,NAME` همان دستگاه؛ crypt باید در ancestry خودِ همان دستگاه باشد؛ اثبات سطح ۱: `FSTYPE=crypto_LUKS` روی همان لایهٔ crypt؛ سطح ۲: dm-crypt بدون LUKS با target `crypt|integrity` در `dmsetup table` همان device؛ fscrypt فقط با `fscrypt status` همان دایرکتوری + `YK_TMP_ALLOW_FSCRYPT=1`؛ tmpfs/ramfs از مسیر swap_policy_check می‌گذرد؛ overlay/network/none/unknown ⇒ FAIL-CLOSED؛ UNKNOWN/UNREADABLE/UNSUPPORTED/MALFORMED ⇒ fail-closed؛ `YK_TMP_ALLOW_DISK=1` فقط پذیرش صریح مالک و ثبت H1 الزامی) · **FIX 03** (توابع `swap_policy_check` و `tmp_disk_encryption_check` در Backup و Restore حرف‌به‌حرف یکسان‌اند — sha256 parity اجباری در §۲۸-هـ؛ هر تفاوت ⇒ Static QC FAIL؛ ابزارهای لازم (`findmnt`, `lsblk`, `awk`, `head`, `grep`, `dmsetup` اختیاری-fail-closed) در Dependency Preflight؛ هیچ متغیر shell بین اسکریپت‌ها به ارث نمی‌رسد؛ اختلاف Backup/Restore در QC باعث FAIL می‌شود). معماری، ترتیب گیت‌ها، قرارداد ۶۱ اکشن، Retail-only، Vite+React+TS+Supabase و Triggerهای موجودی بدون تغییرند؛ **v5.15 و قبل‌تر دست‌نخورده باقی‌اند؛ v5.16 تأیید اجرا نیست؛ H1 همچنان Blocked است.**
**یادداشت بازیابی سند (v5.15):** این نسخه پس از **ممیزی مستقل v5.14** صادر شده است (Verdict: پیشرفت واقعی نسبت به v5.13؛ **اجرا-ready نیست؛ H1 همچنان Blocked**) و فقط ایرادهای تأییدنشدهٔ همان ممیزی را می‌بندد: **FIX 01** (swap parser strict fail-closed: header دقیقاً ۵ توکن؛ هر record دقیقاً ۵ ستون؛ NF<5 و NF>5 هردو رد؛ Size/Used غیرمنفی عددی؛ Priority signed-integer؛ Type از مجموعهٔ شناختهٔ هسته — هرچه غیر از آن ⇒ `return 91`؛ هیچ record خراب/ناقص نادیده گرفته نمی‌شود؛ Backup≡Restore حرف‌به‌حرف یکسان) · **FIX 02** (رمزنگاری دقیقاً برای همان device/file swap با مدرک block-layer — `lsblk -s` ancestry برای partition و `findmnt`+backing block device برای swapfile؛ tmpfs/overlay/network/none پذیرفته نمی‌شود؛ fscrypt/نام mount/substring به‌تنهایی اثبات نیست؛ `YK_TMP_ALLOW_SWAP=1` فقط پذیرش صریح مالک) · **FIX 03** (همهٔ state variables + تابع ثبت + EXIT‑trap **پیش از اولین Mutation** نصب می‌شوند — یعنی پیش از createdb؛ latch تا RESTORE_COMPLETE فعال می‌ماند؛ هیچ خطایی با `|| true` پنهان نمی‌شود؛ marker علاوه بر run-local اکنون **registry بادوام** `YK_TAINT_REGISTRY` می‌نویسد (جدا از temporary workspace؛ noclobber+PID+fsync+read-back؛ شکست registry ⇒ FATAL 91؛ پس از Restart نیز مقصد آلوده قابل تشخیص است)؛ `N62` افزوده شد) · **FIX 04** (SQL تولیدی Protocol A از bash `printf` به **SQL با `psql + format('%I','%L')`** تولید می‌شود — کوتیشن‌دوبل `''UTF8''` غیرمعتبر حذف شد؛ `gen_maxrow.sql` تولید همان ستون max_row_bytes داخل snapshot است؛ `[SECTION:maxrow]` اکنون ۳ ستونی است (`max_row_bytes` + `rows_over_cap` = شمار ردیف‌های > ۱MiB) و parser با cross-check مقابل oversizeهای `chunks` آن را معتبر می‌سنجد — هر ردیف بزرگ‌تر از انتظار بدون تشخیص وارد Chunk نمی‌شود؛ Protocol A هرگز پیش از Static Validation ادعای Ready ندارد؛ fallback Protocol B بدون حذف artifact) · **FIX 05** (محیط libpq با یک **قانون واحد** در هر ۱۰ بلوک bash: همهٔ متغیرهای `PG*`/`pg*` قطع می‌شوند مگر allowlist صریح (`PGPASSFILE` + `SSL_ROOTCERT` خودِ پلن)؛ `PGPASSWORD`/`PGSERVICEFILE`/`PGSSLCERT`/`PGSSLCERTMODE`/`PGSSLCOMPRESSION`/`PGSSLCRL`/`PGSSLCRLDIR`/`PGCLIENTENCODING` و هرچه libpq در آینده اضافه کند به‌طور خودکار قطع می‌گردد؛ هیچ تناقضی بین اسکریپت و جدول محیطی (§۲.۳-ج) باقی نماند؛ تست محیط آلوده همهٔ مسیرها (N64)) · **FIX 06** (ACL typeacl: فیلتر `typname NOT LIKE \_%` حذف شد؛ arrayهای خودکار با **رابطهٔ کاتالوگ `typarray`** شناسایی می‌شوند — تایپ سفارشی زیرخط‌دار دیگر حذف نمی‌شود؛ proacl object_key اکنون `quote_ident(proname)` دارد؛ جدول محیط به‌روز) · **FIX 07** (dependency preflight هر ۱۰ بلوک کامل شد: Backup +`lsblk`/`sync`؛ Restore +`head`/`lsblk`/`date`/`sync`؛ هر بلوک embed‌شده حلقهٔ وابستگی همان ابزارهای واقعی خود را پیش از هر Mutation دارد؛ QC اکنون fixture رکورد ناقص body `/proc/swaps` را نیز می‌سنجد (HIGH-05)؛ `cmp`/`diff`/`sed` در بلوک‌های مربوطه ثبت‌اند؛ هیچ Static Review به‌عنوان تست PostgreSQL معرفی نمی‌شود). معماری، ترتیب گیت‌ها، قرارداد ۶۱ اکشن، Retail-only، Vite+React+TS+Supabase و Triggerهای موجودی بدون تغییرند؛ **v5.14 و قبل‌تر دست‌نخورده باقی‌اند؛ v5.15 تأیید اجرا نیست؛ H1 همچنان Blocked است.**

**یادداشت بازیابی سند (v5.14):** این نسخه پس از **ممیزی مستقل v5.13** (Verdict: پیشرفت واقعی؛ **اجرا-ready نیست؛ H1 همچنان Blocked**) صادر شده است و فقط ایرادهای باقی‌ماندهٔ همان ممیزی را می‌بندد: **FIX 01** (swap-detection با ستون اشتباه `/proc/swaps` ← اکنون fail-closed واقعی با هدر/parse/فعالیت per-device، رمزنگاری دقیقاً همان دستگاه swap، Backup≡Restore حرف‌به‌حرف، پذیرش صریح مالک `YK_TMP_ALLOW_SWAP=1`) · **FIX 02** (allowlist کامل libpq: `PGHOSTADDR` و همهٔ متغیرهای steering حذف شدند؛ `hostaddr=127.0.0.1` صریح در مسیر Local؛ N50 اکنون PGOPTIONS+PGHOSTADDR؛ N51 tunnel/port-forward) · **FIX 03** (هویت Local **پیش از اولین Mutation** با مرجع مستقل `system_identifier` ثبت‌شدهٔ مالک (PG 17 `pg_control_system()`) + port + vnum — هرگز self-written marker) · **FIX 04** (State Machine سراسری `PRE_MUTATION → MUTATION_STARTED → RESTORE_COMPLETE | FAILED_TAINTED`؛ latch پس از اولین Mutation موفق؛ EXIT-trap پوشش سراسری؛ marker با `noclobber`/PID/بدون `|| true`؛ `pg_restore --list` شکست پس از ساخت مقصد ⇒ TAINTED) · **FIX 05** (ACL ۷‌لایه: Schema یکپارچهٔ ledger tuple v1؛ `(object_key, grantee, priv)` کلید Diff در همه‌جا؛ `is_grantable` محور مستقل `bool_or`؛ grantor خارج از کلید با multi-grantor deterministic انتخاب؛ `quote_ident` روی همهٔ نام‌ها؛ عرض TSV مکانیکی) · **FIX 06** (Protocol A: parse/اعتبارسنجی واقعی snap (هر ۵ بازه دقیقاً یک‌بار + COMMIT + wal + counts عددی)، سقف سخت ۱ MiB روی chunk_bytes در خودِ نشست (drift `max_row_bytes`⇒A باطل)، fallback به Protocol B تعریف و مستندشده (exit 4 با `snapshot_mode=B` + artifact؛ اجرای خودکار درون‌اسکریپتی وجود ندارد — پس از خروج ۴، Protocol B مطابق §۲.۴-ح اجرا می‌شود)، پاک‌سازی فقط مسیرهای صریح same-run) · **FIX 07** (Restore-path manifest parser خام Backup≡Restore؛ هیچ reconstruction-based اثبات) · **FIX 08** (C2 cast هر دو انتها `castsource` و `casttarget`؛ شکست fsync ⇒ بسته با نشانگر `.yehja-quarantine-fsync` به‌صورت INCOMPLETE/QUARANTINED — هرگز بی‌علامت رها نمی‌شود؛ «fsync syscall success ≠ provider-level durability guarantee» در H1) · **FIX 09** (QC ماتریس کامل + شمارش صادقانهٔ heredoc=2). **هیچ تغییر معماری و هیچ تغییری در قرارداد ۶۱ اکشن انجام نشده است. v5.13 و قبل‌تر همه دست‌نخورده باقی‌اند. v5.14 تأیید اجرا نیست؛ H1 همچنان Blocked است.**
**یادداشت بازیابی سند (v5.13):** این نسخه پس از **ممیزی مستقل v5.12** (ممیزی تخصصی: Protocol A غیرمستقل، PGOPTIONS قابل‌جعل، ACL ناقص (Type/Procedure/Grant Option/Owner)، C2 غیرجامع، Byte Accounting غیردقیق، گیت Repo fail-open، Manifest parser غیرسخت‌گیر، نبود fsync/Durability، TAINTED فقط پس از pg_restore) صادر شده است و فقط اصلاحات **FIX 01 تا FIX 10 همین نسخه** را اعمال می‌کند؛ تمام اصلاحات v5.12 (FIX 01–13) و قبل‌تر دست‌نخورده و فعال باقی می‌مانند؛ هیچ‌کدام حذف/خاموش/بازنویسی نشده‌اند؛ معماری و قرارداد ۶۱ اکشن تغییر نکرده‌اند؛ هیچ اتصال Prod/T/CI/Storage/Git انجام نشده است. **v5.12 نیز مانند v5.11 رد اجرایی است؛ H1 همچنان Blocked است؛ v5.13 تأیید اجرا نیست.** **یادداشت بازیابی سند:** این نسخه پس از **ممیزی مستقل v5.11** (با اجرای واقعی `bash -n`، بررسی stdlib Python و ارزیابی arithmetic Bash) صادر شده است و فقط اصلاحات **FIX 01 تا FIX 13 همین نسخه** را اعمال می‌کند؛ معماری و تصمیم‌های مالک تغییر نکرده‌اند؛ هیچ‌کدام از اصلاحات v5.6–v5.11 حذف یا خاموش نشده‌اند. **FIX 01** (انتشار No-Replace): `os.renameat2` در کتابخانهٔ استاندارد Python وجود ندارد — ممیزی این را اثبات کرد؛ راهکار به **libc `renameat2` واقعی از طریق `ctypes` با AT_FDCWD و `RENAME_NOREPLACE`** تبدیل شد؛ errnoهای EEXIST/ENOSYS/EINVAL/EXDEV صریح نگاشت شدند؛ نبود قابلیت ⇒ fail-closed؛ هیچ fallback به `os.replace`/`shutil.move`/`mv`؛ preflight پروب واقعی همان wrapper را روی همان filesystem مقصد اجرا می‌کند؛ N14/N39–N43 همگام شدند. **FIX 02** (Permission arithmetic): `0o022` از arithmetic Bash حذف شد (`0o022` در Bash مقدار حسابی معتبر نیست و `bash -n` آن را نمی‌گیرد — درس ممیزی)؛ به `8#022` (معادل ده‌دهی ۱۸) تبدیل شد؛ runtime bash تأیید شد (700/750/755 قبول؛ 760/770/775/777 رد — فقط bitهای write گروه/دیگران)؛ همان fixtureها در T تعریف شدند. **FIX 03** (Dependency preflight): فهرست وابستگی‌های هر اسکریپت مستقل به‌صورت مکانیکی از خودِ همان اسکریپت استخراج و کامل شد (Backup فهرست نهایی: psql pg_dump age sha256sum mktemp stat awk find sort uniq cut date od head tr basename realpath install id wc mkdir chmod rm rmdir grep findmnt git python3؛ Restore: psql pg_restore age sha256sum mktemp stat awk cat chmod rm find sort wc cut uniq grep basename realpath tr createdb findmnt)؛ `git` دیگر به `pwd` fallback نمی‌دهد — نبود/خطای git ⇒ FATAL (fail-closed)؛ هر preflight self-contained است و پیش از هر تغییر وضعیت اجرا می‌شود. **FIX 04** (ACL Revoke): `acl_revoke.sql` دیگر بدون feasibility اجرا نمی‌شود؛ REVOKEها per grantor گروه‌بندی و از `SET`-feasibility تأییدشده ساخته می‌شوند (`acl_revoke_approved.sql`)؛ `SET LOCAL ROLE` per grantor؛ `REVOKE GRANT OPTION FOR` جدا مدیریت می‌شود؛ نقش غایب/SET FALSE ⇒ H1=Blocked؛ اجرای فایل اصلی پس از precheck ممنوع؛ پس از replay کاتالوگ دوباره خوانده می‌شود. **FIX 05** (Post-Replay Diff): `post_replay_diff.txt` دیگر صرفاً «خالی فرض» نمی‌شود؛ به‌صورت واقعی از بازخوانی کاتالوگ پس از replay (ز1–ز9) تولید می‌شود؛ رشتهٔ `test ! -s` حذف شد؛ نبود/symlink‌بودن/خالی‌نبودن فایل ⇒ FATAL و H1 مردود؛ هیچ PASS ACL بدون اجرای واقعی diff ثبت نمی‌شود. **FIX 06** (pk_json واقعی): Query Generator اکنون واقعاً `jsonb_build_array(...)::text AS pk_json` تولید می‌کند (نه aliasهای pk_1/pk_2 خام)؛ PK تک‌ستونی/مرکب/مختلط/text حاوی TAB/newline؛ ordering مستقل از TSV خام؛ N47 روی خروجی واقعی Generator تعریف شد (fixture در T). **FIX 07** (Protocol A timestamps): `now()` به‌عنوان زمان پایان در همان تراکنش نادرست بود (now() = زمان شروع تراکنش)؛ به `clock_timestamp()` برای زمان‌های مشاهده‌شده تغییر کرد؛ `txid_current()`/`now()` جداگانه به‌عنوان «زمان تراکنش» ثبت می‌شوند؛ هیچ ادعای commit-time attribution اضافه نشد. **FIX 08** (Chunk Byte Cap + canonical settings): جداکننده‌های `string_agg` (E'\n') در Byte Cap و `chunk_bytes` لحاظ شدند (`Σsize + (n−1)`)؛ `ROWS_CAP = floor((1048576+1)/(max_row_bytes+1))`؛ تنظیمات نشست Chunk-hash با Protocol B یکسان شد (TimeZone/DateStyle/extra_float_digits/bytea_output/IntervalStyle/client_encoding)؛ `__cfg__ version=5.9` → `version=5.12`؛ اندازه‌گیری RSS در T حفظ شد. **FIX 09** (Orchestration Restore↔Acceptance): انتقال اتصال بین `restore_drill.sh` و گیت‌های §۲.۴ صریح و بدون متغیر مشترک تعریف شد (برای local: پورت+نام DB؛ برای supabase: ref+SSL_ROOTCERT، هر دو همراه PGPASSFILE مالک)؛ هیچ رشتهٔ اتصال در لاگ چاپ نمی‌شود؛ متغیرهای shell بین اسکریپت‌ها فرض نمی‌شوند؛ Orchestrator فقط اجرای همین قرارداد است. **FIX 10** (Temp-space enforcement): `mktemp` اکنون داخل `YK_TMPDIR`/`TMPDIR` صریحاً تنظیم‌شده می‌سازد (هیچ پیش‌فرض `/tmp` بی‌صدا)؛ `findmnt` fstype را می‌سنجد (tmpfs/ramfs قابل‌قبول؛ غیر از آن فقط با `YK_TMP_ALLOW_DISK=1` — پذیرش ریسک صریح مالک)؛ در غیر این صورت Gate متوقف؛ هیچ تضمین دروغین دربارهٔ SIGKILL مطرح نمی‌شود. **FIX 11** (هویت Instance محلی): Loopback به‌تنهایی هویت سرور نیست (port-forward/tunnel)؛ marker سطح دیتابیس `yehja.drill_instance` (گیت L2 پس از createdb تنظیم و گیت F بررسی می‌کند) + `port` صریح؛ مقصد محلی بدون marker ⇒ FATAL؛ گیت C2 به query دقیق و جامع گسترش یافت (relation/routine/type/operator/rule/policy در public) — هر شیء خارج از allowlist ⇒ Block؛ مقصد Supabase بدون تغییر (verify-full + C2). **FIX 12** (Manifest authenticity): یک‌بار برای همیشه تفکیک شد: validator فقط **integrity داخلی** بسته را می‌سنجد؛ **authenticity** = تطبیق sha256 مانیفست با مرجعِ خارج از بسته (گزارش H1 مرحلهٔ publish؛ مالک آن را ثبت می‌کند)؛ `restore_drill.sh` اکنون `EXPECTED_MANIFEST_SHA256` را (۶۴ hex، صریح) اجباری می‌گیرد و پیش از decrypt recompute/تطبیق می‌کند؛ بدون تطبیق ⇒ metadata پنجرهٔ Backup غیرقابل‌اعتماد ⇒ fail-closed؛ هیچ کلید/Secret در Manifest نیست. **FIX 13** (QC صادقانه): همهٔ PASSهای متناقض v5.11 بازبینی شدند؛ `bash -n` از اعتبارسنجی runtime arithmetic جدا شد (درس `0o022`)؛ claim «`os.renameat2` در stdlib» مردود و رفع شد؛ ACL Revoke / Post-Replay Diff / pk_json در Static QC تأیید شدند؛ V17–V20 همچنان NOT RUN؛ هیچ تست اجرا‌نشده‌ای PASS نشد. **هیچ تغییر معماری و هیچ تغییری در قرارداد ۶۱ اکشن/Production انجام نشده است. v5.11 و قبل‌تر دست‌نخورده‌اند.**
**وضعیت: PLAN ONLY — هیچ Migration، SQL اجرایی، Backup واقعی، محیط T، Storage، CI، Git، Branch یا Production اجرا یا تغییر نشده است. هیچ Secret یا مقدار Credential درخواست، مشاهده یا چاپ نشده است.**
این سند **خودبسنده** است؛ هیچ بخشی به نسخه‌ای قبلی وابسته نیست. **H1 تنها مرجع Backup/Restore است.**
**اصول غیرقابل تغییر:** خرده‌فروشی فقط (صفر B2B/عمده‌فروشی) · Vite+React+TypeScript+Supabase حفظ می‌شود · مهاجرت به Next.js ممنوع · بازنویسی کامل ممنوع · قرارداد API بدون تغییر معنایی · دادهٔ واقعی حذف/بازنویسی نمی‌شود · **صفر DROP/UPDATE/DELETE روی Production — بدون هیچ استثنای ضمنی؛ تنها استثنای ممکن تغییر پیکربندی Storage است (M4-A) که در این سند به‌عنوان گیت استثنای مستقل «M4-A-EXC» با Snapshot/Rollback/گیت جدا/تأیید صریح مالک تعریف شده و بدون آن تأیید، M4-A خارج از دامنهٔ اجرایی این فاز است** · Trigger موجودی بدون تأیید کتبی تغییر نمی‌کند · صفر Secret در خروجی · تأیید بخش‌به‌بخش.
**برچسب SQL‌ها:** `[چکش — SELECT فقط خواندنی؛ بدون نوشتار]` برای کوئری‌های کاتالوگ · `[اجرایی — فقط پس از تأیید همان بخش]` برای DDL/DML/Storage/ساخت و حذف اشیا · `[TEMPLATE — …]` برای قطعات غیرقابل‌اجرایی که مقدارشان از پیش‌چکش/تأیید می‌آید.
**برچسب‌های وضعیت (اجباری؛ به‌روزشده برای v5.21):** `FIXED IN DOCUMENT` / `NEEDS STATIC VALIDATION` / `NEEDS TEST IN T` / `NEEDS OWNER APPROVAL` / `BLOCKED` / `NOT APPLICABLE` — هیچ بخش اجرا/تست‌نشده «تست‌شده» معرفی نمی‌شود؛ هیچ «سبز» برای هیچ گیتی ادعا نمی‌شود.

## ۰) زمینهٔ فنی (خواندنی — ۲۰۲۶-۱۲-۱۸؛ فقط با مجوز شما، فقط SELECT)

| # | یافته | منبع | پیامد |
|---|-------|------|-------|
| F1 | دو تابع هم‌نام `yehja_decrement_stock`: **(الف)** Trigger AFTER INSERT روی `yehja_orders` (`yehja_orders_decrement_stock`, enabled, `RETURNS trigger`, `SECURITY DEFINER`, proacl=NULL)؛ **(ب)** RPC صریح `yehja_decrement_stock(p_id text, p_qty integer) RETURNS boolean` (`SECURITY DEFINER`, `SET search_path=public`, ACL = postgres+service_role). `yehja_increment_stock(p_id text, p_qty integer) → boolean` و `yehja_bump_coupon(p_code text) → void`. | pg_proc/pg_trigger/pg_acl | صفر تغییر رفتاری؛ §۹. |
| F2 | Trigger عملاً no-op است: اقلام سفارش در `data.items[]` با کلید `id` ذخیره می‌شوند؛ Trigger دنبال `item->>'productId'` می‌گردد ⇒ UPDATE صفر ردیف. کسر واقعی از مسیر RPC صریح + Compensation انجام می‌شود. | کد place_order (خطوط ~۱۰۸۰–۱۱۳۱) | نه حذف نه غیرفعال بدون تأیید کتبی (فاز ۹). |
| F3 | ACL: تابع boolean و `yehja_increment_stock` و `yehja_bump_coupon` فقط `postgres, service_role`. Trigger fn: EXECUTE عمومی (proacl NULL). | proacl | M5b اختیاری (§۹). |
| F4 | `dangerouslySetInnerHTML` در `src/`: **۰ مورد**. | grep | — |
| F5 | `misc_get` فقط مسیر Staff + مجوز `content`؛ مصرف‌کنندهٔ عمومی ندارد. | کد + src/lib/adminApi.ts:219 | بدون تغییر. |
| F6 | `x-forwarded-for` هیچ‌جا مصرف نمی‌شود. | grep | Rate-Limit روی JWT principal + HMAC-SHA256 با pepper؛ §۵.۲. |
| F7 | ۲ کاربر (owner+seller)؛ ۱ سفارش یتیم `o2z6hrgclc37` / `YHJ-388905` (لغو شدهٔ ۲۰۲۶-۱۲-۱۷، user_id نامعتبر در `yehja_users`)؛ قیمت/موجودی/امتیاز/مجموع منفی = ۰؛ یتیم دسته‌بندی محصول = ۰. | کوئری چکشی | §۳/§۴: NOT VALID فقط؛ سفارش یتیم هرگز Validate نمی‌شود مگر تأیید کتبی شما. |
| F8 | بدون Branch؛ PG 17.12؛ us-east-2؛ کلاینت‌های psql/pg_dump 17.12. | list_branches / `psql --version` | §۲ و §۰ این سند. |
| F9 | build = `tsc --noEmit && vite build`؛ `.github/` نیست؛ vitest نصب نیست؛ `package.json` بدون `engines`. | package.json | §۷. |
| F10 | **۶۱ اکشن منحصربه‌فرد** (product_save در شرط مشترک با product_delete). | grep مکانیکی | پیوست الف؛ قرارداد R0 در §۱۱. |
| F11 | `src/pages/Admin.tsx` مرده؛ هیچ import/route ندارد. | fs/grep | §۱۳. |
| F12 | **`assistant_plan` Owner-only** (`if (!isOwner) return 403`، خط ~۲۰۰۳)؛ مسیر LLM `chatJson` بدون `max_tokens`؛ تا ۳ دور؛ شکست موتور ⇒ `502`؛ مدل: `z-ai/glm-flash-latest` (chabokan) یا fallback `gpt-4o-mini`. | کد | Owner-only حفظ؛ §۵.۳. |
| F13 | `yehja_categories.id` و `yehja_users.id` هر دو PK/Unique (`pkey`، indisunique=t، indisprimary=t)؛ چهار ستون مرتبط `text`. | pg_index/pg_constraint | چکش قطعی §۳.۱. |
| F14 | `abandoned_cart_run` پشت `x-cron-secret` == `ABANDONED_CART_CRON_SECRET`. | کد خط ~۷۴۹ | تست 403 در §۱۱. |
| F15 | Extensionهای Prod: `pg_cron 1.6.4`, `pg_net 0.20.4`, `pg_stat_statements 1.11`, `pgcrypto 1.3`, `plpgsql 1.0`, `supabase_vault 0.3.2`, `uuid-ossp 1.1`. | pg_extension | §۲.۴-ب. |

---

## ۱) پروتکل اجرا (بخش‌به‌بخش)

**SEC-ROT ⇒ H1 ⇒ Pre-M3 (گیت T-green: SELECTهای فقط-خواندنی §۲.۴/§۳.۱/§۵.۱ در T) ⇒ B0 ⇒ M1 ⇒ M2 ⇒ M3 ⇒ Post-M3 (راستی‌آزمایی اشیای ساخته‌شدهٔ M3 در T) ⇒ PR-KS (مستقل) ⇒ M4 ⇒ M5/M5b ⇒ R0 ⇒ T0 (CI) ⇒ D1 ⇒ گزارش نهایی.**
هر گیت: اجرا → تست → گزارش کوتاه همان بخش → **توقف تا تأیید صریح شما**. شکست ⇒ Rollback همان بخش + گزارش. **هیچ تستی روی Production اجرا نمی‌شود؛ هیچ SMS/ایمیل واقعی ارسال نمی‌شود؛ هیچ دادهٔ واقعی تغییر نمی‌کند.**

---

## ۲) H1 — Backup / Restore (یگانه مرجع Backup؛ «Backup کامل Supabase» نیست)

### ۲.۱ محدودهٔ دقیق `--schema=public` (چرا ACL حذف می‌شود و چه باید کرد)
`pg_dump --schema=public --no-privileges` فقط اسکیمای اپلیکیشن را می‌گیرد: جدول‌ها، FKها/constraints، indexها، RPCها، Triggerها، RLS policyها + داده‌ها.
`--no-privileges` به این دلیل است که خروجی GRANT/REVOKE در Restore روی محیط‌های بدون نقش‌های Supabase (مثلاً pg محلی) با خطا مواجه می‌شود — **اما یعنی ACLها داخل dump نیستند و باید مستقل ثبت/بازیابی شوند.**

| لایه | در dump پابلیک؟ | پوشش این فاز |
|---|---|---|
| `public.*` (جداول/RPC/Trigger/RLS policy/داده) | ✔ (با `--schema=public`) | H1 کامل برای این لایه؛ Drill §۲.۴ صحت را اثبات می‌کند. |
| ACLها (GRANT/REVOKE روی جداول/توابع/ترتیبات/اسکیما) | ❌ (با `--no-privileges`) | ثبت مستقل و مقایسهٔ قبل/بعد؛ §۲.۵ |
| `auth.*` (users/identities/factors/tokens) | ❌ هرگز | مستقل: **(A")** `pg_dump --schema=auth` (فایل **حساس**؛ فقط رمزنگاری‌شده؛ هرگز چاپ نمی‌شود) یا بکاپ پلتفرم (Daily/PITR). در غیر این صورت ⇒ **ریسک صریحاً در `PHASE_01_SECURITY.md` ثبت و با امضای شما پذیرفته می‌شود** — phone-identities قابل بازسازی نیستند. |
| `storage.*` (متادیتای bucket/object) | ❌ | فقط با `--schema=storage`؛ جزو dump پابلیک نیست. |
| **بایت فایل‌های Object Storage** | ❌ هرگز | فقط بکاپ پلتفرم یا همگام‌سازی جداگانهٔ bucketها؛ در گزارش H1 فقط «تعداد object + حجم تقریبی» ثبت می‌شود (بدون محتوا/نام PII). |
| Edge Functions (source) | ❌ | گیت = بکاپ کد. |
| Extensionها | ❌ (فقط ارجاع) | مرجع Prod = F15. |
| `yehja_secrets` (secretها) | ✔ (ردیف‌ها) | dump = Secret سطح بالا؛ مقدار هرگز چاپ نمی‌شود. |
**H1 = Backup لایهٔ اپلیکیشن (عمومی) + راستی‌آزمایی Restore. H1 پشتیبان کامل پلتفرم Supabase نیست؛ Auth/Storage bytes فقط با تصمیم صریح و ثبت‌شدهٔ شما پوشش می‌یابند؛ هیچ لایه‌ای بدون تأیید شما «مسئولیت‌پذیرفته‌شده» تلقی نمی‌شود.**

### ۲.۲ دستورالعمل Backup (گزینهٔ A — پیشنهادی؛ فایل‌ها هرگز وارد ریپازیتوری نمی‌شوند)
```bash
# [اجرایی — فقط پس از تأیید شما؛ رمز age را مالک وارد می‌کند؛ timestampهای artifact همگی UTC]  v5.13 (FIX 01+02+06+07+08+09+10 همین نسخه + v5.12 FIX 01+02+03+10+12 + v5.11 FIX 17+18+19)
# جریان واحد: preflight → گارد Prod → build در staging → validate pre-publish → قفل مقصد → انتشار renameat2(NOREPLACE، libc واقعی) → validate post-publish → Complete
set -euo pipefail
while IFS='=' read -r __name __rest; do
  case "${__name}" in
    PGPASSFILE) : ;;    # allowlist: احراز هویت مالک (PGPASSFILE) — تنها ورودی libpq مجاز
    SSL_ROOTCERT) : ;;  # allowlist: متغیر خودِ پلن (libpq آن را نمی‌خواند؛ conninfo صریحاً می‌خواند)
    PG*|pg*) unset "${__name}" ;;   # v5.15 FIX 05 — همهٔ متغیرهای libpq (شناخته‌شده یا آینده) قطع می‌شوند؛ PGPASSWORD/PGSERVICEFILE/PGSSLCERT/PGSSLCERTMODE/PGSSLCOMPRESSION/PGSSLCRL/PGSSLCRLDIR/PGCLIENTENCODING و هرچه libpq اضافه کند
  esac
done < <(env)
unset __name __rest   # v5.15 FIX 05 — allowlist libpq یکسان در هر ۱۰ بلوک: تنها PGPASSFILE + SSL_ROOTCERT می‌مانند؛ بقیهٔ PG*/pg* قطع‌اند
umask 077
export HISTFILE=/dev/null          # دستورها/پس‌واژه وارد تاریخچه نمی‌شوند

# ===== v5.12 (FIX 03) — وابستگی‌های واقعی همین اسکریپت (استخراج مکانیکی از متن همین بلوک)؛ نبود هرکدام ⇒ توقف (پیش از هر تغییر وضعیت) =====
for cmd in psql pg_dump age sha256sum mktemp stat awk find sort uniq cut date od head tr basename realpath install id wc mkdir chmod rm rmdir grep findmnt git python3 lsblk sync; do
  command -v "${cmd}" >/dev/null 2>&1 || { echo "FATAL: وابستگی موجود نیست: ${cmd} — پیش از هر تغییر وضعیت توقف"; exit 1; }
done
command -v dmsetup >/dev/null 2>&1 || echo "note: dmsetup موجود نیست — اثبات سطح ۲ (dm-crypt بدون LUKS) برای TMP ممکن نیست؛ آن مسیر fail-closed می‌شود (crypto_LUKS FSTYPE همچنان مستقل اثبات‌شدنی است)؛ نصب اختیاری با تأیید مالک"
# git نباید fallback بی‌صدا به pwd بدهد — بررسی Repository fail-closed است (§گام Repository پایین‌تر):
git rev-parse --version >/dev/null 2>&1 || { echo "FATAL: git کار نمی‌کند — بررسی «خارج از Repository» قابل‌انجام نیست؛ fail-closed (هرگز fallback به pwd)"; exit 1; }

# ===== v5.12 (FIX 01) — wrapper واقعی انتشار No-Replace: libc renameat2 از طریق ctypes؛ NO preflight از طریق stdlib (`os.renameat2` در stdlib وجود ندارد) =====
renameat2_noreplace() {  # $1=src  $2=dst ؛ خروج ۰ = موفقیت؛ غیر۰ = شکست با errno صریح
python3 - "$1" "$2" <<'PYEOF'
import ctypes, sys
src, dst = sys.argv[1].encode(), sys.argv[2].encode()
try:
    libc = ctypes.CDLL(None, use_errno=True)
except OSError:
    print("FATAL: libc قابل‌بارگذاری نیست — انتشار no-replace ممکن نیست؛ fail-closed", file=sys.stderr); sys.exit(78)
renameat2 = getattr(libc, "renameat2", None)
if renameat2 is None:
    print("FATAL: libc این سیستم فاقد renameat2 است (هسته/glibc قدیمی؛ RENAME_NOREPLACE لازم دارد: لینوکس ≥ ۳.۱۵ / glibc ≥ ۲.۲۸) — fail-closed (هیچ fallback به mv/shutil.move/os.replace)", file=sys.stderr)
    sys.exit(78)
renameat2.restype = ctypes.c_int
renameat2.argtypes = [ctypes.c_int, ctypes.c_char_p, ctypes.c_int, ctypes.c_char_p, ctypes.c_uint]
AT_FDCWD, RENAME_NOREPLACE = -100, 1
if renameat2(AT_FDCWD, src, AT_FDCWD, dst, RENAME_NOREPLACE) == 0:
    sys.exit(0)
err = ctypes.get_errno()
names = {2: "ENOENT", 13: "EACCES", 17: "EEXIST", 18: "EXDEV", 20: "ENOTDIR", 22: "EINVAL", 38: "ENOSYS"}
print("FATAL: renameat2(RENAME_NOREPLACE) شکست خورد — errno=%d (%s)" % (err, names.get(err, "UNKNOWN")), file=sys.stderr)
# قرارداد خروج (binding): 20=EEXIST (مقصد موجود — محافظت اصلی) / 21=ENOSYS / 22=EINVAL / 23=EXDEV / 24=EACCES / 2=ENOENT / 25=ENOTDIR / 78=خطای بارگذاری libc/نماد / 1=ناشناخته
exit_map = {2: 2, 13: 24, 17: 20, 18: 23, 20: 25, 22: 22, 38: 21}
sys.exit(exit_map.get(err, 1))
PYEOF
}

# ===== v5.11 (FIX 17) — مقصد Backup: دایرکتوری اختصاصی؛ مسیرهای خطرناک رد؛ canonical؛ بدون chmod روی مسیرهای موجود =====
RAW_DEST="${1:?مسیر امنِ نگهداری (خارج از ریپازیتوری) لازم است}"   # مثال: /secure/yehja-backups — مالک تعیین می‌کند
[[ "${RAW_DEST}" = /* ]] || { echo "FATAL: مسیر مقصد باید مطلق باشد (نسبی رد شد: ${RAW_DEST})"; exit 1; }
[[ "${RAW_DEST}" != *$'\n'* && "${RAW_DEST}" != *'$('* && "${RAW_DEST}" != *'`'* ]] || { echo "FATAL: مسیر مقصد حاوی کاراکترهای غیرمجاز است"; exit 1; }
# canonicalization واقعی: اگر مسیر (یا بخشی از آن) symlink است، دنبال می‌شود و مسیر واقعی ساخته می‌شود؛ هیچ symlink مبهمی باقی نمی‌ماند:
if [ -e "${RAW_DEST}" ] || [ -L "${RAW_DEST}" ]; then
  # مسیر موجود (حتی symlink) resolve می‌شود؛ broken symlink ⇒ realpath خطا می‌دهد ⇒ توقف:
  DEST_DIR="$(realpath -- "${RAW_DEST}")" || { echo "FATAL: realpath مسیر مقصد شکست خورد (broken symlink یا بدون مجوز): ${RAW_DEST}"; exit 1; }
else
  DEST_DIR="$(realpath -m -- "${RAW_DEST}")"   # مسیر غیرموجود: canonical از روی prefixهای موجود ساخته می‌شود
fi
# رد مسیرهای خطرناک (روی مسیر canonical، نه رشتهٔ خام):
case "${DEST_DIR}" in
  /)                                   echo "FATAL: مسیر / به‌عنوان مقصد Backup پذیرفته نیست"; exit 1;;
  "${HOME}")                          echo "FATAL: مسیر home مقصد Backup نیست — یک دایرکتوری اختصاصی بسازید"; exit 1;;
  /etc|/usr|/bin|/sbin|/lib|/lib64|/boot|/dev|/proc|/sys|/root|/var/lib|/var/run) \
                                      echo "FATAL: مسیر سیستمی ${DEST_DIR} پذیرفته نیست"; exit 1;;
  /etc/*|/usr/*|/bin/*|/sbin/*|/lib/*|/lib64/*|/boot/*|/dev/*|/proc/*|/sys/*|/root/*|/var/lib/*|/var/run/*) \
                                      echo "FATAL: مسیر زیر دایرکتوری سیستمی ${DEST_DIR} پذیرفته نیست"; exit 1;;
esac
# «خارج از Repository» — واقعی و مکانیکی، نه کامنت: اگر داخل یک ریپوی git هستیم، مقصد نه داخل آن باشد، نه والدِ آن، نه خودِ آن:
REPO_ROOT=""
if git -C "$(pwd)" rev-parse --show-toplevel >/dev/null 2>&1; then
  REPO_ROOT="$(git -C "$(pwd)" rev-parse --show-toplevel)"
else
  echo "warn: «git rev-parse --show-toplevel» شکست خورد (cwd خارج از هر ریپو یا git بدون ریپو؟)"
fi
if [ -n "${REPO_ROOT}" ]; then
  # حالت داخل ریپو (واقعی): containment کامل — مقصد نه خود ریپو، نه داخل آن، نه والد آن
  if [[ "${DEST_DIR}" == "${REPO_ROOT}" || "${DEST_DIR}" == "${REPO_ROOT}"/* || "${REPO_ROOT}" == "${DEST_DIR}"/* ]]; then
    echo "FATAL: مقصد Backup نباید خودِ Repository، داخل آن یا والدِ آن باشد: dest=${DEST_DIR} repo=${REPO_ROOT}"; exit 1
  fi
  echo "guard: مقصد خارج از Repository اثبات شد (repo=${REPO_ROOT})"
elif [ "${YK_ASSUME_NO_REPO:-0}" = "1" ]; then
  # حالت صریح خارج از ریپو: containment فقط وقتی REPO_ROOT غیرخالی است اعمال می‌شود — نه الگوی /*
  echo "warn: YK_ASSUME_NO_REPO=1 — container بررسیRepository نادیده گرفته شد (cwd خارج از ریپو)؛ مقصد فقط با گیت‌های canonical/system-paths/symlink/lock ادامه می‌یابد؛ ثبت الزامی در گزارش H1"
else
  echo "FATAL: «git rev-parse» شکست خورد و YK_ASSUME_NO_REPO=1 تنظیم نشده است — بررسی «خارج از Repository» fail-closed است؛ از داخل ریپوی پروژه اجرا کنید یا YK_ASSUME_NO_REPO=1 را فقط در نبود کامل ریپو و با ثبت در گزارش H1 ست کنید"; exit 1
fi
# مقصد از قبل موجود: فقط بررسی (هرگز chmod/chown پنهانی)؛ در غیر این صورت با مجوز ۷۰۰ ساخته می‌شود و مالکیت ساخت آن همین اجرا ثبت می‌شود:
CREATED_THIS_RUN=0
if [ -e "${DEST_DIR}" ] || [ -L "${DEST_DIR}" ]; then
  [ -d "${DEST_DIR}" ] || { echo "FATAL: مقصد Backup دایرکتوری نیست: ${DEST_DIR}"; exit 1; }
  DST_UID="$(stat -c%u -- "${DEST_DIR}")"
  [ "${DST_UID}" = "$(id -u)" ] || { echo "FATAL: مالک مقصد Backup شما نیست (uid=${DST_UID}) — هیچ تغییری انجام نمی‌شود"; exit 1; }
  DST_MODE="$(stat -c%a -- "${DEST_DIR}")"
  DST_PERM_OCT=$((8#${DST_MODE}))
  if (( (DST_PERM_OCT & 8#022) != 0 )); then   # FIX 02: 0o022 در Bash arithmetic معتبر نیست (value too great for base)؛ 8#022 = ده‌دهی 18
    echo "FATAL: مقصد Backup برای گروه/دیگران قابل‌نوشتن است (mode=${DST_MODE}) — هیچ chmod روی مسیر موجود انجام نمی‌شود؛ خودتان اصلاح کنید"; exit 1
  fi
  echo "info: مقصد Backup موجود پذیرفته شد (mode=${DST_MODE} owner=${DST_UID})؛ هیچ مجوزی تغییر داده نشد"
else
  install -d -m 700 -- "${DEST_DIR}"   # فقط دایرکتوری تازه‌ساختهٔ این اجرا؛ مجوز ۷۰۰ فقط همین‌جا اعمال می‌شود
  CREATED_THIS_RUN=1
  [ "$(stat -c%u -- "${DEST_DIR}")" = "$(id -u)" ] && [ "$(stat -c%a -- "${DEST_DIR}")" = "700" ] \
    || { echo "FATAL: ساخت مقصد Backup تأیید نشد"; exit 1; }
fi
# ===== v5.12 (FIX 01) — probe واقعی همان wrapper روی همان filesystem مقصد (پیش از dump؛ نه بررسی stdlib) =====
# probe در دایرکتوری mktemp-derived زیر DEST_DIR اجرا می‌شود؛ هیچ اثری بیرون از خودش نمی‌گذارد:
PROBE_D="$(mktemp -d "${DEST_DIR}/.renameat2-probe.XXXXXX")"
install -d -m 700 -- "${PROBE_D}/src_a"
install -d -m 700 -- "${PROBE_D}/dst_existing"
if ! renameat2_noreplace "${PROBE_D}/src_a" "${PROBE_D}/dst_new"; then
  rm -rf -- "${PROBE_D}"; echo "FATAL: probe انتشار no-replace (حالت موفقیت) شکست خورد — این filesystem/libc RENAME_NOREPLACE را عملیاتی ندارد؛ fail-closed"; exit 1
fi
install -d -m 700 -- "${PROBE_D}/src_b"
PROBE_ERR=0
renameat2_noreplace "${PROBE_D}/src_b" "${PROBE_D}/dst_existing" || PROBE_ERR=$?
if [ "${PROBE_ERR}" = "0" ]; then
  rm -rf -- "${PROBE_D}"; echo "FATAL: RENAME_NOREPLACE مقصد موجود را جایگزین کرد (رفتار نامعتبر) — fail-closed"; exit 1
fi
# v5.13 FIX 08: شکست probe دقیقاً باید EEXIST (کد ۲۰) باشد — هر errno دیگر یعنی libc/fs/wrapper مسئله‌دار است و probe معتبر نیست:
if [ "${PROBE_ERR}" != "20" ]; then
  rm -rf -- "${PROBE_D}"; echo "FATAL: probe شکست خورد اما نه با EEXIST (کد=${PROBE_ERR}) — libc/filesystem/wrapper مسئله‌دار؛ fail-closed (نه PASS غلط)"; exit 1
fi
rm -rf -- "${PROBE_D}"   # فقط دایرکتوری mktemp-derived خودمان
echo "info: probe renameat2(RENAME_NOREPLACE) روی مقصد PASS شد (mode موفقیت + دقیقاً EEXIST)"

# ===== v5.11 (FIX 18) — فضای موقت plaintext: سیاست روشن (رمزنگاری/مجوز/ماندگاری/توقف ناگهانی/پاک‌سازی) =====
# policy: (۱) فقط ${WORK_DIR} روی دیسک است؛ پیشنهاد سخت‌گیرانه: TMPDIR را به tmpfs/رمزشده اشاره بدهید؛ در غیر این صورت plaintext موقتاً روی دیسک معمول می‌نشیند.
#          (۲) plaintext فقط تا پایان همین اسکریپت زنده می‌ماند؛ trap EXIT آن را حذف می‌کند — اما trap در برابر SIGKILL/خاموشی ناگهانی تضمینی نیست (§۲.۲-Incident).
#          (۳) plaintext هرگز وارد Repository/Log/Artifact/گزارش H1 نمی‌شود (Repository در بالا بررسی شد؛ trap فقط همین دو mktemp را پاک می‌کند).
#          (۴) هیچ ادعای «حذف امن» (shred/rm) برای SSD/CoW/Journaling/Snapshot مطرح نمی‌شود؛ حذف امن واقعی فقط در لایهٔ رمزنگاری است.
# ===== YK-POLICY-REGION-BEGIN (v5.21) — سیاست یکسان TMP/SWAP (Backup و Restore؛ متن حرف‌به‌حرف یکسان) =====
# ===== v5.21-errata FIX P7-H/P9-FIX-C —  Environmental leak guard (Backup و Restore یکسان): مقدارهای YK_SCRATCH_PROVEN/PROVING/SWAP_STATE از محیط هرگز معتبر نیستند؛ پیش از هر بررسی (حتی preflight) به‌صورت اجباری پاک می‌شوند؛ فقط پس از اثبات موفق backing محلی توسط خودِ این منطقه export می‌شوند؛ هیچ مقدار محیطی اثبات را دور نمی‌زند:
unset YK_SCRATCH_PROVEN YK_SCRATCH_PROVING YK_SWAP_STATE

# ===== PASS 4 (items (1)+(10)) — anchors AND every operational tool are descriptor-pinned:
# stat/realpath (pass 3) + tail/mktemp/wc/od/tr/head/cat/cmp/truncate/readlink/grep/awk/sort/findmnt/lsblk/rm (required)
# + dmsetup/fscrypt (optional pair) are opened by the LAUNCHER (yk_gate_launcher) via a component-wise
# openat(2)+O_NOFOLLOW walk, validated by fstat(2) on the OPEN descriptor (regular + S_IXUSR + UID 0 +
# nlink 1 + no SUID/SGID + no group/other write + under /usr|/bin|/sbin), kept open across exec (no CLOEXEC)
# and injected as YK_GATE_FD_* decimals CONSTRUCTED BY THE LAUNCHER from its own descriptors — a
# caller-supplied YK_GATE_FD_* value is never accepted (the launcher allowlist drops it; this region
# unsets every key after reading it). This region executes /proc/self/fd/<n> exclusively and PROBE-EXECUTES
# each pinned tool (`--version`) before trusting it; any missing/invalid REQUIRED fd ⇒ 91; the optional
# pair absent ⇒ _YK_BIN_DMSETUP/_YK_BIN_FSCRYPT stay empty (the UNKNOWN/91 optional-tool semantics are
# unchanged). There is NO pathname execution of any operational tool anywhere in this region (R17).
_yk_fd_digits() { case "$1" in ''|*[!0-9]*) return 1 ;; *) return 0 ;; esac; }
_yk_fd_pin() { # $1 = env-key name (literal, by caller) — prints /proc/self/fd/<n>; rc≠0 on any failure
  local _n="${!1-}" _p _rc
  _yk_fd_digits "$_n" || return 1
  _p="/proc/self/fd/${_n}"
  [ -e "$_p" ] || return 1
  # probe: exec rc∉{126,127} (126=permission denied · 127=not found) proves the descriptor execs;
  # rc=0 is NOT required — stub fixtures (issue codes 0..127) fail closed at their USE site, not here.
  "$_p" --version >/dev/null 2>&1; _rc=$?
  { [ "$_rc" = 126 ] || [ "$_rc" = 127 ]; } && return 1
  printf '%s' "$_p"
}
_YK_SYS_STAT=$(_yk_fd_pin YK_GATE_FD_STAT) || { echo "FATAL: توصیفگر سنجاق‌شدهٔ stat در محیط وجود ندارد/نامعتبر/probe-ناموفق — region فقط از طریق yk_gate_launcher (یا harness تستی) اجرا می‌شود؛ fail-closed (۹۱)"; exit 91; }
_YK_SYS_REALPATH=$(_yk_fd_pin YK_GATE_FD_REALPATH) || { echo "FATAL: توصیفگر سنجاق‌شدهٔ realpath در محیط وجود ندارد/نامعتبر/probe-ناموفق — region فقط از طریق yk_gate_launcher (یا harness تستی) اجرا می‌شود؛ fail-closed (۹۱)"; exit 91; }
_YK_BIN_TAIL=$(_yk_fd_pin YK_GATE_FD_TAIL) || { echo "FATAL: ابزار «tail» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_MKTEMP=$(_yk_fd_pin YK_GATE_FD_MKTEMP) || { echo "FATAL: ابزار «mktemp» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_WC=$(_yk_fd_pin YK_GATE_FD_WC) || { echo "FATAL: ابزار «wc» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_OD=$(_yk_fd_pin YK_GATE_FD_OD) || { echo "FATAL: ابزار «od» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_TR=$(_yk_fd_pin YK_GATE_FD_TR) || { echo "FATAL: ابزار «tr» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_HEAD=$(_yk_fd_pin YK_GATE_FD_HEAD) || { echo "FATAL: ابزار «head» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_CAT=$(_yk_fd_pin YK_GATE_FD_CAT) || { echo "FATAL: ابزار «cat» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_CMP=$(_yk_fd_pin YK_GATE_FD_CMP) || { echo "FATAL: ابزار «cmp» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_TRUNCATE=$(_yk_fd_pin YK_GATE_FD_TRUNCATE) || { echo "FATAL: ابزار «truncate» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_READLINK=$(_yk_fd_pin YK_GATE_FD_READLINK) || { echo "FATAL: ابزار «readlink» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_GREP=$(_yk_fd_pin YK_GATE_FD_GREP) || { echo "FATAL: ابزار «grep» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_AWK=$(_yk_fd_pin YK_GATE_FD_AWK) || { echo "FATAL: ابزار «awk» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_SORT=$(_yk_fd_pin YK_GATE_FD_SORT) || { echo "FATAL: ابزار «sort» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_FINDMNT=$(_yk_fd_pin YK_GATE_FD_FINDMNT) || { echo "FATAL: ابزار «findmnt» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_LSBLK=$(_yk_fd_pin YK_GATE_FD_LSBLK) || { echo "FATAL: ابزار «lsblk» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_RM=$(_yk_fd_pin YK_GATE_FD_RM) || { echo "FATAL: ابزار «rm» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_DMSETUP=$(_yk_fd_pin YK_GATE_FD_DMSETUP) || _YK_BIN_DMSETUP=''   # dmsetup اختیاری: نبود/نامعتبر ⇒ شاخهٔ UNKNOWN/۹۱ در dm_crypt_coverage_proof
_YK_BIN_FSCRYPT=$(_yk_fd_pin YK_GATE_FD_FSCRYPT) || _YK_BIN_FSCRYPT=''   # fscrypt اختیاری: نبود/نامعتبر ⇒ شاخهٔ UNKNOWN/۹۱ در tmp_disk_encryption_check
unset YK_GATE_FD_STAT YK_GATE_FD_REALPATH YK_GATE_FD_TAIL YK_GATE_FD_MKTEMP YK_GATE_FD_WC YK_GATE_FD_OD YK_GATE_FD_TR YK_GATE_FD_HEAD YK_GATE_FD_CAT YK_GATE_FD_CMP YK_GATE_FD_TRUNCATE YK_GATE_FD_READLINK YK_GATE_FD_GREP YK_GATE_FD_AWK YK_GATE_FD_SORT YK_GATE_FD_FINDMNT YK_GATE_FD_LSBLK YK_GATE_FD_RM YK_GATE_FD_DMSETUP YK_GATE_FD_FSCRYPT _yk_fd_digits _yk_fd_pin
# سیل PATH لازم نیست: Gate هیچ‌گاه به PATH رجوع نمی‌کند؛ PATH نامعتبرِ محیط خنثی است:
unset PATH


# ===== Candidate (12) FIX — وابستگی‌های اجباری از پیش اعتبارسنجی شده‌اند (متغیرهای _YK_BIN_* بالا؛ هرکدام به مسیر absolute و validated اشاره می‌کند)؛ نبود هرکدام در همین لحظه رخ داده ( exit ۹۱ )؛ هیچ رجوع به PATH/ENV وجود ندارد:
#   tail mktemp wc od tr head cat cmp truncate readlink realpath grep awk sort findmnt lsblk

# ===== v5.19 FIX 01/02/03 — اثبات مشترک پوشش کامل dm-crypt (استفادهٔ مشترک در SWAP و TMP؛ متن حرف‌به‌حرف یکسان) =====
# هر Segment جدول باید target=crypt باشد؛ شروع ۰؛ length مثبت و عددی؛ پیوستگی کامل [۰..end) بدون gap/overlap/duplicate؛
# جدول خالی/ناقص/malformed یا dmsetup شکست/غایب ⇒ ۹۱ (UNKNOWN)؛ integrity هرگز مدرک رمزنگاری نیست؛
# صرف وجود crypt یا crypto_LUKS در ancestry بدون این پوشش اثبات‌شده ⇒ PASS نیست؛ خروجی قطعی است: PASS(0) | FAIL(1) | UNKNOWN(91).
_yk_exact_value_ok() {  # $1=مقدار $2=ERE — ۰ فقط وقتی مقدار دقیقاً یک‌خطی، بدون \n/\r، غیرخالی و کاملاً مطابق الگو است (هیچ خط معتبر تصادفی در خروجی چندخطی عبور نمی‌کند)
  case "$1" in
    ''|*$'\n'*|*$'\r'*) return 1 ;;
    *) (set -o pipefail; printf '%s' "$1" | LC_ALL=C "$_YK_BIN_GREP" -qE "$2") ;;
  esac
}

# v5.21-errata FIX E2-H/E3-H + P4-H + P6-H — capture بایت‌های خام در فایل موقت امن (mode 600)؛ فایل موقت فقط از دایرکتوری کنترل‌شدهٔ /tmpِ اعتبارسنجی‌شده مشتق می‌شود (هرگز TMPDIR/YK_TMPDIR محیطی تأییدنشده):
#   مسیر placement: mktemp + پیشوند + غیر-symlink + readlink -f برای sanity path. اثبات backing /tmp: کاملاً streaming/بایت‌محور (هیچ فایلی روی هیچ فایل‌سیستمی پیش از اثبات ساخته نمی‌شود):
#   خروجی ابزارها با od -tx1 به هگز تبدیل می‌شوند؛ بایت‌های NUL/CR/کنترلی با اسکن بایت‌محور رد می‌شوند؛ ساختار با grep/awk روی بایت‌های decode شده بررسی می‌شود.
_yk_stream_hex() {  # v5.21-errata FIX P8-A — $@ = دستور؛ چاپ هگز stdout؛ rc غیرصفرِ *ابزار* یا od یا خروجی خالی ⇒ rc≠۰؛ هیچ خروجیِ صرفاً «ظاهراً معتبری» پذیرفته نمی‌شود؛ هیچ فایلی ساخته نمی‌شود
  local _hex
  _hex=$(set -o pipefail; "$@" 2>/dev/null | LC_ALL=C "$_YK_BIN_OD" -An -tx1 -v | LC_ALL=C "$_YK_BIN_TR" -d '[:space:]') || return 1
  [ -n "$_hex" ] || return 1
  printf '%s' "$_hex"
}
_yk_hex_precheck() {  # $1 = هگز، $2 = multiline(0|1؛ پیش‌فرض 0)، $3 = allow_tab(0|1؛ پیش‌فرض ۰) — rc=0 ⇔ بدون NUL/CR/بایت کنترلی (TAB فقط با $3=1) و دقیقاً یک \n پایانی (multiline=1: newline در جداکنندهٔ خطوط آزاد است، پایان همچنان \n)
  local _h="$1" _multi="${2:-0}" _tab="${3:-0}"
  [ -n "$_h" ] || return 1
  [ $(( ${#_h} % 2 )) -eq 0 ] || return 1
  [ "${_h: -2}" = "0a" ] || return 1
  local _lim=$(( ${#_h} - 2 )) _i _b
  for (( _i=0; _i<=_lim; _i+=2 )); do
    _b="${_h:_i:2}"
    case "$_b" in
      0a) if [ "$_multi" != "1" ] && [ $_i -ne $_lim ]; then return 1; fi ;;
      00|0d) return 1 ;;
      09) if [ "$_tab" != "1" ]; then return 1; fi ;;
      0[0-9a-f]|1[0-9a-f]) return 1 ;;
      7f) return 1 ;;
    esac
  done
  return 0
}
_yk_hex_decode() {  # $1 = هگز — بایت‌های خام را روی stdout می‌ریزد (هیچ فایلی؛ هگز قبلاً بایت‌محور اعتبارسنجی شده است)
  local _h="$1" _o="" _i=0
  local -i _len=${#_h}
  while (( _i < _len )); do _o+="\x${_h:_i:2}"; (( _i += 2 )); done
  printf '%b' "$_o"
}
_yk_tmpfile_raw() {  # لایهٔ placement (پس از اثبات): mktemp از /tmpِ اعتبارسنجی‌شده + اثبات backing path (هرگز TMPDIR/YK_TMPDIR محیطی)
  local _d="/tmp" _f _fr
  if [ -L "${_d}" ] || [ ! -d "${_d}" ] || [ ! -w "${_d}" ] || [ ! -x "${_d}" ]; then return 91; fi
  _f=$("$_YK_BIN_MKTEMP" "${_d}"/.yk-raw.XXXXXXXX 2>/dev/null) || return 91
  case "${_f}" in /tmp/.yk-raw.*) : ;; *) "$_YK_BIN_RM" -f -- "${_f}"; return 91 ;; esac
  case "${_f}" in *$'\n'*|*$'\r'*) "$_YK_BIN_RM" -f -- "${_f}"; return 91 ;; esac
  if [ ! -f "${_f}" ] || [ -L "${_f}" ]; then "$_YK_BIN_RM" -f -- "${_f}"; return 91; fi
  _fr=$("$_YK_BIN_READLINK" -f -- "${_f}" 2>/dev/null) || { "$_YK_BIN_RM" -f -- "${_f}"; return 91; }
  if [ "${_fr}" != "${_f}" ]; then "$_YK_BIN_RM" -f -- "${_f}"; return 91; fi
  printf '%s' "${_f}"
}
_yk_strip_trailing_spaces() {  # $1 = مقدار؛ چاپ مقدار با حذف فاصلهٔ (0x20) پایانی — قرارداد smartcols ابزارهای util-linux 2.41+ (findmnt/lsblk) پدهای پایانی معمولاً دارد یا ندارد؛ پد، محتوا نیست؛ bash-builtin فقط؛ هیچ بایت دیگری حذف نمی‌شود (TAB/CR/NUL از پیش توسط precheck رد شده‌اند)
  local _v="$1"
  while [[ "$_v" == *' ' ]]; do _v="${_v% }"; done
  printf '%s' "$_v"
}
_yk_raw_scalar() {  # v5.21-errata FIX P9-A (streaming) + util-linux-2.41.5-pad — $1=ERE کامل‌خط؛ بقیه = دستور اجرایی — ۰ ⇔ rc ابزار=۰ + بدون NUL/CR/چندخطی/دقیقاً یک \n پایانی + تطبیق کامل ERE؛ YK_SCALAR مقدار پاک (بدون newline پایانی و بدون پد پایانی smartcols)؛ هیچ فایلی ساخته نمی‌شود
  local _ere="$1"; shift
  local _h _s _v
  YK_SCALAR=""
  _h=$(_yk_stream_hex "$@") || return 1
  _yk_hex_precheck "$_h" 0 || return 1
  _s=$(_yk_hex_decode "$_h") || return 1   # multiline=0 ⇒ حداکثر یک \n که cmdsubst آن را می‌جود؛ هیچ \r/NUL (precheck)
  _v=$(_yk_strip_trailing_spaces "$_s") || return 1
  [ -n "$_v" ] || return 1
  (set -o pipefail; printf '%s\n' "$_v" | LC_ALL=C "$_YK_BIN_GREP" -qxE "$_ere") || return 1
  if ! _yk_exact_value_ok "${_v}" "$_ere"; then YK_SCALAR=""; return 1; fi
  YK_SCALAR="$_v"
  return 0
}
_yk_ancestry_ok() {  # v5.21-errata FIX P9-A (streaming) — بقیه = دستور؛ ۰ ⇔ rc ابزار=۰ + بدون NUL/CR + ساختار سالم؛ موفقیت: YK_ANC_HEX (هگز بایت‌محور، از قبل اعتبارسنجی‌شده — بدون فرمان substitution؛ ساختار هرگز mask نمی‌شود)؛ شکست: YK_ANC_REASON∈loop|malformed؛ هیچ فایلی ساخته نمی‌شود
  local _h _sc
  YK_ANC_HEX=""; YK_ANC_REASON=""
  _h=$(_yk_stream_hex "$@") || { YK_ANC_REASON=malformed; return 1; }
  _yk_hex_precheck "$_h" 1 || { YK_ANC_REASON=malformed; return 1; }
  _sc=0
  (set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" '
    NF==0 { bad=1; next }
    index($0,"\r") { bad=1; next }
    NF<2 || NF>3 { bad=1; next }
    $1=="loop" { loop_hit=1; next }
    $1 !~ /^[A-Za-z0-9._-]+$/ { bad=1; next }
    NF==3 { if ($2 !~ /^([A-Za-z0-9._-]+|-)$/ || $3 !~ /^[A-Za-z0-9._\/-]+$/) bad=1; next }
    NF==2 { if ($2 !~ /^[A-Za-z0-9._\/-]+$/) bad=1; next }
    END { if (loop_hit) exit 91; if (NR==0 || bad) exit 1; exit 0 }') || _sc=$?
  if [ "${_sc}" = "0" ]; then YK_ANC_HEX="$_h"; return 0; fi
  if [ "${_sc}" = "91" ]; then YK_ANC_REASON=loop; else YK_ANC_REASON=malformed; fi
  return 1
}

# v5.21-errata FIX P9-A/B — اثبات مستقل swap پیش از هر success cache؛ تماماً streaming/بایت‌محور؛ هیچ فایل موقت/temp ساخته نمی‌شود؛
#   نتیجه (قرارداد): swap خاموش ⇒ ۰؛ swap کاملاً رمزنگاری‌شده (هر record) ⇒ ۰؛ swap روشن محلی block-backed بدون اثبات ⇒ ۹۰ (آذر با پرچم صریح ⇒ WAIVED_UNENCRYPTED_SWAP ثبت می‌شود، هرگز PASS)؛
#   loop در هر سطح ancestry / NFS / CIFS / Overlay / network / unknown / malformed / UNKNOWN / خطای ابزار / خروجی ناقص ⇒ همیشه ۹۱ — تحت هیچ پرچمی قابل‌عبور نیست.
#   YK_SWAP_STATE ∈ off|encrypted|waived فقط در مسیر rc=۰ تنظیم می‌شود و فقط_path همان شل (سند) را نشان می‌دهد: off=خاموش، encrypted=همهٔ records اثبات شدند، waived=مالک صریح waiver داد.
_yk_nl_count() {  # $1 = هگز؛ تعداد بایت‌های 0a را در مرز هم‌راستای بایت‌ها می‌شمارد (bash builtin؛ بدون هیچ ابزار خارجی؛ پایهٔ اعتبارسنجی مستقلِ parser) — چاپ عدد ده‌دهی خالص
  local _h="$1" _n=0 _i
  for (( _i = 0; _i < ${#_h}; _i += 2 )); do
    if [ "${_h:_i:2}" = '0a' ]; then _n=$(( _n + 1 )); fi
  done
  printf '%s' "$_n"
}
_yk_swap_proof() {  # $1 = مسیر swaps (اختیاری؛ پیش‌فرض /proc/swaps) — rc: 0|90|91 — هیچ فایلی ساخته نمی‌شود؛ معماری Snapshot-Based Parser (یک خواندن واحد، یک AWK واحد تولیدکنندهٔ COUNT=/SRC=، mapfile در آرایهٔ bash بدون process substitution و بدون pipe)؛ سازگاری snapshot پیش از صدور هر وضعیت باز-بررسی می‌شود
  local swaps="${1:-/proc/swaps}"
  if [ -z "${swaps}" ]; then swaps=/proc/swaps; fi
  YK_SWAP_STATE=""
  if [ ! -r "${swaps}" ]; then
    echo "temp-policy: FATAL — /proc/swaps وجود ندارد یا خواندنی نیست — Gate متوقف"; return 91
  fi
  # ۱) خواندن یک‌بارهٔ ورودی — تابع موجود؛ هیچ فایل موقتی؛ هر شکست cat/od/tr/awk ⇒ ۹۱:
  local swap_hex
  swap_hex=$(_yk_stream_hex "$_YK_BIN_CAT" -- "${swaps}") || {
    echo "temp-policy: FATAL — خواندن/decode «${swaps}» شکست (rc≠۰ یا خروجی خالی)؛ fail-closed — هیچ نتیجه‌ای صادر نمی‌شود؛ هیچ رکوردی اعتماد نمی‌شود"; return 91; }
  # ۲) اعتبارسنجی بایت‌های snapshot واحد (بدون NUL/CR/بایت کنترلی غیرپروانه؛ TAB فقط در همین مسیر چون /proc/swaps تب‌جداست؛ newline جداکنندهٔ خطوط؛ پایان حتماً newline):
  _yk_hex_precheck "${swap_hex}" 1 1 || {
    echo "temp-policy: FATAL — «${swaps}» شامل NUL/CR/بایت کنترلیِ غیرپروانه است یا newline پایانی ندارد یا خالی است؛ fail-closed"; return 91; }
  # ۳) یک اجرای AWK واحد روی همان snapshot — header دقیقاً Filename/Type/Size/Used/Priority؛ هر رکورد دقیقاً ۵ ستون؛ Type فقط partition|file|multifile؛ Size/Used فقط عددی نامنفی؛ Priority فقط عددی علامت‌دار؛ هیچ رکورد خالی/خراب نادیده گرفته نمی‌شود؛ خروجی ساختاریافته: COUNT=<n> سپس به ازای هر رکورد SRC=<path>:
  local records
  records=$(set -o pipefail; LC_ALL=C _yk_hex_decode "${swap_hex}" | LC_ALL=C "$_YK_BIN_AWK" '
    NR == 1 {
      if (NF != 5 || $1 != "Filename" || $2 != "Type" || $3 != "Size" || $4 != "Used" || $5 != "Priority") bad = 1
      header = 1
      next
    }
    NF != 5           { bad = 1; next }
    $1 == ""          { bad = 1; next }
    $2 !~ /^(partition|file|multifile)$/ { bad = 1; next }
    $3 !~ /^[0-9]+$/  { bad = 1; next }
    $4 !~ /^[0-9]+$/  { bad = 1; next }
    $5 !~ /^-?[0-9]+$/ { bad = 1; next }
    { srcs[++n] = $1 }
    END {
      if (NR < 1 || !header || bad) exit 91
      printf "COUNT=%d\n", n + 0
      for (i = 1; i <= n; i++) printf "SRC=%s\n", srcs[i]
    }') || { echo "temp-policy: FATAL — پردازش «${swaps}» شکست یا محتوای آن معتبر نبود (header اشتباه / رکورد خراب / ابزار شکست‌خورده / خروجی ناقص)؛ Gate متوقف؛ هیچ رکوردی پذیرفته نمی‌شود — even با YK_TMP_ALLOW_SWAP=1"; return 91; }
  # ۴) اعتبارسنجی صریح خروجی AWK — mapfile در آرایهٔ bash؛ بدون process substitution؛ بدون pipe؛ بدون splitting/glob روی مسیرها؛ خط اول باید COUNT معتبر باشد؛ تعداد خطوط دقیقاً COUNT+1؛ همهٔ خطوط بعدی SRC= با مقدار غیرخالی؛ هر رکورد در حلقهٔ مستقل پردازش می‌شود؛ تعداد پردازش‌شده باید برابر COUNT باشد:
  local -a _lines=() _sources=()
  local _lc _cnt _i _ln _src _processed=0
  mapfile -t _lines <<< "${records}"
  _lc=${#_lines[@]}
  if (( _lc < 1 )); then
    echo "temp-policy: FATAL — خروجی parser رکورد swaps خالی است (COUNT گم شده)؛ fail-closed — هرگز «بدون swap» یا «اثبات‌شده» تلقی نمی‌شود"; return 91
  fi
  case "${_lines[0]}" in
    COUNT=*) _cnt="${_lines[0]#COUNT=}" ;;
    *) echo "temp-policy: FATAL — خط اول خروجی parser رکورد swaps دقیقاً COUNT=<n> نیست: «${_lines[0]}»؛ fail-closed"; return 91 ;;
  esac
  if [[ ! "${_cnt}" =~ ^[0-9]+$ ]]; then
    echo "temp-policy: FATAL — COUNT نامعتبر («${_cnt}»)؛ fail-closed"; return 91
  fi
  if (( _lc != _cnt + 1 )); then
    echo "temp-policy: FATAL — تعداد خطوط parser (${_lc}) دقیقاً COUNT+1 ($((_cnt + 1))) نیست؛ parser ناقص یا snapshot ناسازگار بازگردانده؛ fail-closed"; return 91
  fi
  for (( _i = 1; _i < _lc; _i++ )); do
    _ln="${_lines[_i]}"
    case "${_ln}" in
      SRC=*) _src="${_ln#SRC=}" ;;
      *) echo "temp-policy: FATAL — خط $((_i + 1)) parser با SRC= آغاز نمی‌شود: «${_ln}»؛ fail-closed"; return 91 ;;
    esac
    if [[ -z "${_src}" || ! "${_src}" =~ ^/[A-Za-z0-9._/-]+$ ]]; then
      echo "temp-policy: FATAL — SOURCE رکورد swap نامعتبر/خالی است (باید مسیر مطلق با allowlist کاراکترها باشد): «${_src}»؛ fail-closed"; return 91
    fi
    _sources+=("${_src}")
    _processed=$(( _processed + 1 ))
  done
  if (( _processed != _cnt )); then
    echo "temp-policy: FATAL — تعداد رکوردهای پردازش‌شده (${_processed}) با COUNT اعلام‌شده (${_cnt}) برابر نیست؛ fail-closed"; return 91
  fi
  # ۴-ب) تضمین مستقلِ صحت Parser (CRITICAL-01 — v5.21-errata دور دوم): شمارش رکوردهای body مستقیماً از بایت‌های snapshot (bash builtin؛ بدون AWK/sort/grep/wc)؛ تطبیق COUNT اعلام‌شده با تعداد واقعی؛ تطبیق بایتی-به-بایتی SOURCE هر رکورد با SOURCE متناظر در خودِ snapshot (decode و نگاشت مستقل)؛ هر ناهماهنگی — COUNT=0 روی snapshot دارای SWAP روشن، حذف رکورد، جایگزینی SOURCE معتبرنما، خروجی ناقص با COUNT صحیح‌نما — ⇒ ۹۱ و هیچ وضعیتی (off/encrypted/waived) صادر نمی‌شود:
  local _body_total _body_count _snap_raw _snap_line _i_body
  local -a _snap_lines=()
  _body_total=$(_yk_nl_count "${swap_hex}") || { echo "temp-policy: FATAL — شمارش newlineهای snapshot شکست؛ fail-closed"; return 91; }
  if [[ ! "${_body_total}" =~ ^[0-9]+$ ]] || (( _body_total < 1 )); then
    echo "temp-policy: FATAL — snapshot شامل هیچ newline معتبری نیست (پس از precheck نباید رخ دهد)؛ fail-closed"; return 91
  fi
  _body_count=$(( _body_total - 1 ))
  if (( _body_count != _cnt )); then
    echo "temp-policy: FATAL — COUNT اعلام‌شده توسط parser (${_cnt}) با تعداد واقعی رکوردهای body در snapshot (${_body_count}) برابر نیست (حذف رکورد / جایگزینی SOURCE / خروجی ناقص / COUNT=0 روی ورودی دارای SWAP) — هیچ وضعیتی صادر نمی‌شود؛ fail-closed"; return 91
  fi
  _snap_raw=$(_yk_hex_decode "${swap_hex}") || { echo "temp-policy: FATAL — decode snapshot برای اعتبارسنجی مستقل شکست؛ fail-closed"; return 91; }
  while IFS= read -r _snap_line; do
    _snap_lines+=("${_snap_line}")
  done <<< "${_snap_raw}"
  if (( ${#_snap_lines[@]} != _body_total )); then
    echo "temp-policy: FATAL — شمارش خطوط decode‌شدهٔ snapshot (${#_snap_lines[@]}) با newlineهای آن (${_body_total}) برابر نیست — fail-closed"; return 91
  fi
  for (( _i_body = 1; _i_body <= _body_count; _i_body++ )); do
    local _snap_src="${_snap_lines[_i_body]%%$'\t'*}"
    local _parser_src="${_sources[_i_body - 1]}"
    if [ "${_snap_src}" != "${_parser_src}" ]; then
      echo "temp-policy: FATAL — SOURCE استخراج‌شدهٔ parser («${_parser_src}») با SOURCE بایت‌های snapshot («${_snap_src}») در رکورد ${_i_body} برابر نیست — parser نتیجهٔ نادرست/دستکاری‌شده تولید کرده؛ هیچ وضعیتی صادر نمی‌شود؛ fail-closed"; return 91
    fi
  done
  # ۵) SWAP خاموش (هیچ رکورد فعالی) — پیش از صدور «off» سازگاری snapshot دوباره بررسی می‌شود:
  if (( _cnt == 0 )); then
    local _hex0
    _hex0=$(_yk_stream_hex "$_YK_BIN_CAT" -- "${swaps}") || { echo "temp-policy: FATAL — بازخوانی «${swaps}» برای بررسی سازگاری snapshot شکست؛ fail-closed"; return 91; }
    if [ "${_hex0}" != "${swap_hex}" ]; then
      echo "temp-policy: FATAL — «${swaps}» بین اعتبارسنجی و تصمیم تغییر کرد؛ snapshot ناسازگار؛ نتیجه نامعتبر؛ fail-closed"; return 91
    fi
    YK_SWAP_STATE=off
    echo "temp-policy: swap خاموش — بهترین حالت (باز هم: SSD/journaling/CoW/snapshot هیچ absolute نمی‌دهد)"
    return 0
  fi
    # v5.21 FIX 01 — وضعیت‌ها صریح تفکیک شدند و هویت در همهٔ مسیرها اعتبارسنجی می‌شود: «WAIVED_UNENCRYPTED_SWAP» هرگز PASS_ENCRYPTED نیست؛ شبکه/overlay/ناشناخته/malformed تحت هیچ پرچمی مجاز نیست؛ waiver فقط برای swap محلی block-backed و کاملاً شناسایی‌شده (SOURCE/FSTYPE/MAJ:MIN/TYPE مستقل معتبر):
  local src enc_all="yes" waiver_detail=""
  for src in "${_sources[@]}"; do
    case "${src}" in
      /dev/*)
        local crypt_hit cname devpath prc luks_hit mm2 typ2 fst2 _anc_text _anc_stat
        # v5.21-errata FIX E1 — دستگاه loop از allowlist حذف شد: backing file آن می‌تواند روی فایل‌سیستم شبکه‌ای باشد؛ هیچ مسیر بررسی backing برای loop وجود ندارد؛ تحت هیچ پرچمی (حتی YK_TMP_ALLOW_SWAP=1/YK_TMP_ALLOW_DISK=1) معتبر/WAIVED/PASS نیست ⇒ همیشه ۹۱.
        # الزام v5.21 FIX 01 — هویت دستگاه swap partition پیش از هر نتیجه‌ای (PASS یا WAIVED) مستقلاً و اجباراً اعتبارسنجی می‌شود؛ هیچ مسیری (ancestry بدون crypt، crypt با اثبات موفق، یا اثبات ناموفق با امکان waiver) بدون آن عبور نمی‌کند؛ هیچ فیلد خالی/نامعتبر به none/unknown تبدیل و مجوز waiver نمی‌گیرد:
        if ! _yk_exact_value_ok "${src}" '^/dev/[A-Za-z0-9._/-]+$'; then
          echo "temp-policy: FATAL — SOURCE swap device ${src} با الگوی ^/dev/ معتبر نیست؛ fail-closed"; return 91
        fi
        if ! _yk_raw_scalar '^[0-9]+:[0-9]+$' "$_YK_BIN_LSBLK" -n -o MAJ:MIN -- "${src}"; then echo "temp-policy: FATAL — MAJ:MIN swap device ${src} از lsblk خام نامعتبر بازگردانده شد (rc≠۰ / NUL / چندخطی / رکورد خالی / newline اضافی / بدون \n پایانی) — fail-closed؛ هیچ PASS/WAIVED با هویت ناقص ثبت نمی‌شود"; return 91; fi
        mm2=${YK_SCALAR}
        if ! _yk_exact_value_ok "${mm2}" '^[0-9]+:[0-9]+$'; then echo "temp-policy: FATAL — MAJ:MIN استخراج‌شده «${mm2:-empty}» خالی/نامعتبر است — fail-closed"; return 91; fi
        if ! _yk_raw_scalar '^[A-Za-z0-9._-]+$' "$_YK_BIN_LSBLK" -nd -o TYPE -- "${src}"; then echo "temp-policy: FATAL — TYPE swap device ${src} از lsblk خام نامعتبر بازگردانده شد (rc≠۰ / NUL / چندخطی / رکورد خالی / newline اضافی) — fail-closed"; return 91; fi
        typ2=${YK_SCALAR}
        if ! _yk_exact_value_ok "${typ2}" '^[A-Za-z0-9._-]+$'; then echo "temp-policy: FATAL — TYPE استخراج‌شده «${typ2:-empty}» خالی/نامعتبر است — fail-closed"; return 91; fi
        case "${typ2}" in
          disk|part|crypt|lvm|md) : ;;
          *) echo "temp-policy: FATAL — TYPE دستگاه ${src} («${typ2:-empty}») خارج از allowlist (disk|part|crypt|lvm|md)؛ fail-closed — waiver ثبت‌شدنی نیست"; return 91 ;;
        esac
        if ! _yk_raw_scalar '^[A-Za-z0-9._-]+$' "$_YK_BIN_LSBLK" -n -o FSTYPE -- "${src}"; then echo "temp-policy: FATAL — FSTYPE swap device ${src} از lsblk خام نامعتبر بازگردانده شد (rc≠۰ / NUL / چندخطی / رکورد خالی / newline اضافی)؛ هیچ PASS/WAIVED با هویت ناقص پذیرفته نیست — fail-closed"; return 91; fi
        fst2=${YK_SCALAR}
        if ! _yk_exact_value_ok "${fst2}" '^[A-Za-z0-9._-]+$'; then echo "temp-policy: FATAL — FSTYPE استخراج‌شده «${fst2:-empty}» خالی/نامعتبر است — fail-closed"; return 91; fi
        if ! _yk_ancestry_ok "$_YK_BIN_LSBLK" -s -n -o TYPE,FSTYPE,NAME -- "${src}"; then   # FIX E1-H — این اسکن همیشه پیش از crypt/waiver/PASS اجرا می‌شود (streaming؛ هیچ فایلی)
          if [ "${YK_ANC_REASON:-malformed}" = "loop" ]; then
            echo "temp-policy: FATAL — دستگاه loop در زنجیرهٔ ancestry swap device ${src} شناسایی شد (در هر سطح)؛ backing فایل آن قابل‌بررسی نیست؛ fail-closed — waiver ثبت‌شدنی نیست؛ حتی با YK_TMP_ALLOW_SWAP=1"; return 91
          fi
          echo "temp-policy: FATAL — ancestry swap device ${src} malformed/خالی/دارای NUL است (خط خالی/CR/فیلد نامنظم)؛ fail-closed — waiver ثبت‌شدنی نیست"; return 91
        fi
        _anc_text=$(_yk_hex_decode "${YK_ANC_HEX}") || { echo "temp-policy: FATAL — decode ancestry swap device ${src} شکست؛ fail-closed"; return 91; }
        _anc_stat=$(set -o pipefail; printf '%s' "${_anc_text}" | LC_ALL=C "$_YK_BIN_AWK" '
          $1=="crypt" { c++; if (name == "") name = $3 }
          $2 ~ /^crypto_LUKS/ { l++ }
          END { printf "%d %d %s", c+0, l+0, (name == "" ? "-" : name) }') || { echo "temp-policy: FATAL — پردازش ancestry swap device ${src} شکست؛ fail-closed"; return 91; }
        read -r crypt_hit luks_hit cname <<< "${_anc_stat}" || { echo "temp-policy: FATAL — پردازش آمار ancestry شکست؛ fail-closed"; return 91; }
        case "${crypt_hit}" in *[!0-9]*|'') echo "temp-policy: FATAL — آمار ancestry «${_anc_stat}» نامعتبر (crypt_hit)؛ fail-closed"; return 91 ;; esac
        case "${luks_hit}" in *[!0-9]*|'') echo "temp-policy: FATAL — آمار ancestry «${_anc_stat}» نامعتبر (luks_hit)؛ fail-closed"; return 91 ;; esac
        if [ "${cname}" = "-" ]; then cname=""; fi
        if [ "${crypt_hit}" -lt 1 ]; then
          waiver_detail="${waiver_detail} kind=partition src=${src} source=${src} fstype=${fst2} devtype=${typ2} maj:min=${mm2} reason=no-crypt-in-ancestry;"
          echo "temp-policy: swap ${src}: هیچ crypt در زنجیرهٔ block خودش ("$_YK_BIN_LSBLK" -s) نیست — اثبات رمزنگاری ممکن نیست؛ فقط waiver صریح مالک ممکن است"; enc_all="no"
        else
          if [ -z "${cname}" ]; then echo "temp-policy: FATAL — crypt در ancestry swap device ${src} دیده شد ولی نام Mapper قابل‌اشتقاق نیست؛ fail-closed"; return 91; fi
          case "${cname}" in dm-*) devpath="/dev/${cname}" ;; *) devpath="/dev/mapper/${cname}" ;; esac
          prc=0; dm_crypt_coverage_proof "${devpath}" || prc=$?
          if [ "${prc}" = "0" ]; then
            echo "temp-policy: swap ${src} روی زنجیرهٔ block-layer رمزنگاری‌شده اثبات شد (source=${src}؛ fstype=${fst2}؛ devtype=${typ2}؛ maj:min=${mm2}؛ تمام Segmentهای ${devpath} crypt و پیوسته؛ ${luks_hit} لایهٔ crypto_LUKS) — ثبت در H1"
          elif [ "${prc}" = "1" ]; then
            waiver_detail="${waiver_detail} kind=partition src=${src} source=${src} fstype=${fst2} devtype=${typ2} maj:min=${mm2} mapper=${devpath} reason=crypt-proof-failed-not-all-crypt-or-not-contiguous;"
            echo "temp-policy: FATAL — swap ${src}: پوشش dm-crypt کامل نیست (Segment غیرcrypt یا gap/overlap)؛ ترکیب crypt+linear یا crypt+integrity رمزنگاری اثبات‌شده نیست — فقط waiver صریح مالک ممکن است"; enc_all="no"
          else
            echo "temp-policy: FATAL — اثبات پوشش swap device ${src} ممکن نشد (RC=${prc}) — fail-closed؛ حتی YK_TMP_ALLOW_SWAP=1 آن را مجاز نمی‌کند"; return 91
          fi
        fi ;;
      /*)
        local srcinfo ssrc sfst _anc_text2 _anc_stat2 crypt_hit2 _luks_hit2 cn2 dp2 prc2
        if ! _yk_raw_scalar '^[^[:space:]]+[[:space:]]+[^[:space:]]+$' "$_YK_BIN_FINDMNT" -n -o SOURCE,FSTYPE -T "${src}"; then echo "temp-policy: FATAL — findmnt برای swap file ${src} خروجی خام نامعتبر تولید کرد (rc≠۰ / NUL / چندخطی / رکورد خالی / newline اضافی / ستون اضافه)؛ باید دقیقاً یک رکورد دو‌فیدی (SOURCE FSTYPE) با newline پایانی باشد — fail-closed؛ حتی با YK_TMP_ALLOW_SWAP=1"; return 91; fi
        srcinfo=${YK_SCALAR}
        read -r ssrc sfst <<< "${srcinfo}" || { echo "temp-policy: FATAL — تجزیهٔ findmnt backing swap file شکست؛ fail-closed"; return 91; }
        # الزام v5.20 FIX 01: SOURCE باید محلی-block (^/dev/...) باشد؛ هر چیز دیگر (NFS/CIFS/overlay/tmpfs/none/unknown) هرگز waiver/PASS نمی‌گیرد و مستقیماً ۹۱ است:
        if [ -z "${ssrc}" ] || [ "${ssrc}" = "-" ] || ! _yk_exact_value_ok "${ssrc}" '^/dev/[A-Za-z0-9._/-]+$'; then
          echo "temp-policy: FATAL — SOURCE swap file ${src} («${ssrc:-empty}») محلی-block نیست (network/overlay/tmpfs/none/unknown/malformed) — تحت هیچ پرچمی (حتی YK_TMP_ALLOW_SWAP=1) قابل‌عبور نیست؛ fail-closed"; return 91
        fi
        if [ -z "${sfst}" ] || [ "${sfst}" = "-" ] || ! _yk_exact_value_ok "${sfst}" '^[A-Za-z0-9._-]+$'; then
          echo "temp-policy: FATAL — FSTYPE backing swap file ${src} نامعتبر/نامشخص («${sfst:-empty}») — fail-closed؛ waiver ثبت‌شدنی نیست"; return 91
        fi
        local bmm btyp
        if ! _yk_raw_scalar '^[0-9]+:[0-9]+$' "$_YK_BIN_LSBLK" -n -o MAJ:MIN -- "${ssrc}"; then echo "temp-policy: FATAL — MAJ:MIN backing ${ssrc} استخراج/اعتبارسنجی نشد (rc≠۰ / NUL / چندخطی / رکورد خالی / newline اضافی) — fail-closed"; return 91; fi
        bmm=${YK_SCALAR}
        if _yk_raw_scalar '^[A-Za-z0-9._-]+$' "$_YK_BIN_LSBLK" -nd -o TYPE -- "${ssrc}"; then btyp=${YK_SCALAR}; else btyp=""; fi
        case "${btyp}" in disk|part|crypt|lvm|md) : ;; *) echo "temp-policy: FATAL — TYPE backing ${ssrc} («${btyp:-empty}») قابل‌پذیرش نیست؛ waiver فقط برای backing محلی block-backed شناخته‌شده مجاز است — fail-closed"; return 91 ;; esac
        if ! _yk_ancestry_ok "$_YK_BIN_LSBLK" -s -n -o TYPE,FSTYPE,NAME -- "${ssrc}"; then
          if [ "${YK_ANC_REASON:-malformed}" = "loop" ]; then
            echo "temp-policy: FATAL — دستگاه loop در زنجیرهٔ ancestry backing ${ssrc} (swap file ${src}) شناسایی شد (در هر سطح)؛ backing فایل آن قابل‌بررسی نیست؛ fail-closed — waiver ثبت‌شدنی نیست؛ حتی با YK_TMP_ALLOW_SWAP=1"; return 91
          fi
          echo "temp-policy: FATAL — ancestry backing ${ssrc} (swap file ${src}) malformed/خالی/دارای NUL است (خط خالی/CR/فیلد نامنظم)؛ fail-closed — waiver ثبت‌شدنی نیست"; return 91
        fi
        _anc_text2=$(_yk_hex_decode "${YK_ANC_HEX}") || { echo "temp-policy: FATAL — decode ancestry backing ${ssrc} شکست؛ fail-closed"; return 91; }
        _anc_stat2=$(set -o pipefail; printf '%s' "${_anc_text2}" | LC_ALL=C "$_YK_BIN_AWK" '
          $1=="crypt" { c++; if (name == "") name = $3 }
          $2 ~ /^crypto_LUKS/ { l++ }
          END { printf "%d %d %s", c+0, l+0, (name == "" ? "-" : name) }') || { echo "temp-policy: FATAL — پردازش ancestry backing ${ssrc} شکست؛ fail-closed"; return 91; }
        read -r crypt_hit2 _luks_hit2 cn2 <<< "${_anc_stat2}" || { echo "temp-policy: FATAL — پردازش آمار ancestry backing شکست؛ fail-closed"; return 91; }
        case "${crypt_hit2}" in
          *[!0-9]*|'') echo "temp-policy: FATAL — آمار ancestry «${_anc_stat2}» نامعتبر؛ fail-closed"; return 91 ;;
        esac
        if [ "${cn2}" = "-" ]; then cn2=""; fi
        if [ "${crypt_hit2}" -ge 1 ]; then
          if [ -z "${cn2}" ]; then echo "temp-policy: FATAL — crypt در ancestry backing ${ssrc} دیده شد ولی نام Mapper قابل‌اشتقاق نیست؛ fail-closed"; return 91; fi
          case "${cn2}" in dm-*) dp2="/dev/${cn2}" ;; *) dp2="/dev/mapper/${cn2}" ;; esac
          prc2=0; dm_crypt_coverage_proof "${dp2}" || prc2=$?
          if [ "${prc2}" = "0" ]; then
            echo "temp-policy: swap file ${src} روی filesystem رمزنگاری‌شدهٔ block-layer (backing=${ssrc}؛ fstype=${sfst}؛ تمام Segmentهای ${dp2} crypt و پیوسته) — ثبت در H1"
          elif [ "${prc2}" = "1" ]; then
            waiver_detail="${waiver_detail} kind=file src=${src} source=${ssrc} fstype=${sfst} maj:min=${bmm} mapper=${dp2} backing_type=${btyp} reason=crypt-proof-failed-not-all-crypt-or-not-contiguous;"
            echo "temp-policy: FATAL — swap file ${src} روی backing «${ssrc}»: پوشش dm-crypt کامل نیست؛ ترکیب crypt+linear یا crypt+integrity رمزنگاری اثبات‌شده نیست — فقط waiver صریح مالک ممکن است"; enc_all="no"
          else
            echo "temp-policy: FATAL — اثبات پوشش backing ${ssrc} ممکن نشد (RC=${prc2}) — fail-closed؛ حتی YK_TMP_ALLOW_SWAP=1 آن را مجاز نمی‌کند"; return 91
          fi
        else
          waiver_detail="${waiver_detail} kind=file src=${src} source=${ssrc} fstype=${sfst} maj:min=${bmm} backing_type=${btyp} reason=no-crypt-in-backing-ancestry;"
          echo "temp-policy: FATAL — swap file ${src} روی backing «${ssrc}» (fstype=${sfst}) بدون crypt در زنجیرهٔ block — fscrypt/نام mount/substring کافی نیست؛ فقط waiver صریح مالک ممکن است"; enc_all="no"
        fi ;;
      *)
        echo "temp-policy: FATAL — منبع swap ناشناس/parse-error: ${src} — fail-closed (تحت هیچ پرچمی قابل‌عبور نیست)"; return 91 ;;
    esac

  done
  # ۵) سازگاری snapshot پس از اثبات همهٔ recordها — بازخوانی کامل؛ هر تغییر قابل‌تشخیص ⇒ ۹۱؛ هیچ ادعای atomicity در برابر تغییرات هم‌زمان kernel مطرح نمی‌شود (محدودیت مستند):
  local _hex1
  _hex1=$(_yk_stream_hex "$_YK_BIN_CAT" -- "${swaps}") || { echo "temp-policy: FATAL — بازخوانی «${swaps}» برای بررسی سازگاری snapshot شکست؛ fail-closed"; return 91; }
  if [ "${_hex1}" != "${swap_hex}" ]; then
    echo "temp-policy: FATAL — «${swaps}» بین اعتبارسنجی اولیه و پایان اثبات همهٔ رکوردها تغییر کرد؛ snapshot ناسازگار؛ نتیجه نامعتبر؛ fail-closed (حتی YK_TMP_ALLOW_SWAP=1)"; return 91
  fi
    if [ "${enc_all}" = "yes" ]; then
    YK_SWAP_STATE=encrypted
    return 0
  fi
  # الزام v5.21 FIX 01: waiver فقط وقتی به این‌جا می‌رسیم که همهٔ recordها محلی block-backed و با هویت کاملاً اعتبارسنجی‌شده بودند (هر حالت دیگر ۹۱ داده شد)؛
  # نتیجهٔ waiver «WAIVED_UNENCRYPTED_SWAP» است — هرگز PASS_ENCRYPTED نیست؛ H1 باید waiver را صریح و با SOURCE/FSTYPE/MAJ:MIN/علت ثبت کند:
  if [ "${YK_TMP_ALLOW_SWAP:-0}" = "1" ]; then
    YK_SWAP_STATE=waived
    echo "temp-policy: WAIVED_UNENCRYPTED_SWAP — swap روشن است و رمزنگاری آن اثبات نشد؛ مالک صریحاً ریسک را پذیرفت (YK_TMP_ALLOW_SWAP=1)؛ وضعیت ثبت در H1: WAIVED_UNENCRYPTED_SWAP (نه اثبات رمزنگاری)؛ گزارش H1 باید دقیقاً همین وضعیت را صریح اعلام کند؛ ثبت الزامی:${waiver_detail}"; return 0
  fi
  echo "temp-policy: FATAL — swap روشن و رمزنگاری دقیق دستگاه/فایل آن اثبات نشد؛ اگر مالک آگاهانه ریسک را می‌پذیرد YK_TMP_ALLOW_SWAP=1 را صریحاً ست کند؛ وگرنه Gate متوقف می‌ماند — v5.16 FIX 01 (ارثی)"; return 90
}
dm_crypt_coverage_proof() {  # $1 = مسیر Mapper — return 0 PASS | return 1 FAIL | return 91 UNKNOWN/malformed — v5.21-errata FIX P9-A (streaming)؛ dmsetup rc بررسی می‌شود؛ هیچ فایلی ساخته نمی‌شود
  local devpath="$1"
  if [ -z "$_YK_BIN_DMSETUP" ]; then
    echo "dm-crypt-proof: UNKNOWN — dmsetup موجود نیست؛ اثبات پوشش Segmentها ممکن نیست (صرف crypto_LUKS/crypt در ancestry کافی نیست)؛ fail-closed"; return 91
  fi
  local _h
  _h=$(_yk_stream_hex "$_YK_BIN_DMSETUP" table "${devpath}") || { echo "dm-crypt-proof: UNKNOWN — "$_YK_BIN_DMSETUP" table «${devpath}» شکست (rc≠۰) یا خروجی خالی؛ fail-closed"; return 91; }
  _yk_hex_precheck "$_h" 1 || { echo "dm-crypt-proof: UNKNOWN — جدول dmsetup «${devpath}» شامل بایت NUL/CR یا ساختارشکسته یا newline پایانی ندارد؛ fail-closed"; return 91; }
  # توجه ساختاری: decode مستقیماً به awk لوله می‌شود (بدون capture در متغیر) تا ساختار newlineها دقیقاً حفظ شود؛ capture، newline پایانی را می‌جود و خط خالی را نامرئی می‌کند
  local n_badline
  n_badline=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" '(NF<4 || $1 !~ /^[0-9]+$/ || $2 !~ /^[0-9]+$/){c++} END{print c+0}') || { echo "dm-crypt-proof: UNKNOWN — decode/پردازش جدول «${devpath}» شکست؛ fail-closed"; return 91; }
  if [ "${n_badline}" != "0" ]; then
    echo "dm-crypt-proof: UNKNOWN — جدول dmsetup «${devpath}» شامل ${n_badline} سطر ناقص/خالی/غیرعددی (NF<4 یا start/length غیرعددی یا خط خالی)؛ fail-closed"; return 91
  fi
  local n_zero
  n_zero=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" 'NF>=4 && ($2+0)<=0 {c++} END{print c+0}') || { echo "dm-crypt-proof: UNKNOWN — decode/پردازش جدول «${devpath}» شکست؛ fail-closed"; return 91; }
  if [ "${n_zero}" != "0" ]; then
    echo "dm-crypt-proof: FAIL — جدول «${devpath}» شامل ${n_zero} Segment با length≤۰ است؛ fail-closed"; return 1
  fi
  local n_total
  n_total=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" 'NF>=4{c++} END{print c+0}') || { echo "dm-crypt-proof: UNKNOWN — decode/پردازش جدول «${devpath}» شکست؛ fail-closed"; return 91; }
  if [ "${n_total}" -lt 1 ]; then
    echo "dm-crypt-proof: UNKNOWN — جدول dmsetup «${devpath}» خالی یا بدون Segment قابل‌استفاده است؛ fail-closed"; return 91
  fi
  # v5.21-errata FIX B1 — سقف سخت اعداد صحیح (HIGH-01): AWK اعداد را double IEEE-754 می‌بیند؛ هر start/length باید (الف) دقیقاً ^[0-9]{1,16}$ باشد (عدد ۱۷ رقمی+ = overflow/خارج از محدوده ⇒ ۹۱)، (ب) ≤ ۲^۵۲ = 4503599627370496 باشد؛ بیش‌تر ⇒ ۹۱ (UNKNOWN)؛ با این سقف، هر مجموع s+l ≤ ۲^۵۳ و تمام مقایسه‌های sort -n/awk/bash نسبت به integer-exact هستند؛ هیچ gap یا overlap هرگز PASS نمی‌شود (گزینهٔ B صریح در دستور مالک):
  local n_bigint n_huge
  n_bigint=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" 'NF>=4 && (($1 !~ /^[0-9]{1,16}$/) || ($2 !~ /^[0-9]{1,16}$/)) { c++ } END { print c+0 }') || { echo "dm-crypt-proof: UNKNOWN — decode/پردازش جدول «${devpath}» شکست — fail-closed"; return 91; }
  if [ "${n_bigint}" != "0" ]; then
    echo "dm-crypt-proof: UNKNOWN — جدول «${devpath}» شامل start/length با بیش از ۱۶ رقم (overflow) یا فرمت غیرعددی است — fail-closed (هیچ gap/overlap PASS نمی‌شود)"; return 91
  fi
  n_huge=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" 'NF>=4 { if ($1 > 4503599627370496 || $2 > 4503599627370496) c++ } END { print c+0 }') || { echo "dm-crypt-proof: UNKNOWN — decode/پردازش جدول «${devpath}» شکست — fail-closed"; return 91; }
  if [ "${n_huge}" != "0" ]; then
    echo "dm-crypt-proof: UNKNOWN — جدول «${devpath}» شامل start/length بزرگ‌تر از ۲^۵۲ (4503599627370496) است؛ خارج از محدودهٔ محاسبهٔ دقیق AWK — fail-closed (هیچ gap/overlap PASS نمی‌شود)"; return 91
  fi
  local cov
  cov=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" 'NF>=4{printf "%s %s\n", $1, $2}' | LC_ALL=C "$_YK_BIN_SORT" -n -k1,1 | LC_ALL=C "$_YK_BIN_AWK" '
    NR==1 { if ($1+0 != 0) { print "BAD"; exit } prev=$1+0+$2+0; next }
    { s=$1+0; l=$2+0
      if (s <  prev) { print "BAD"; exit }   # overlap/duplicate
      if (s >  prev) { print "BAD"; exit }   # gap — محدودهٔ منطقی غیرپوشش‌داده‌شده
      prev=s+l }
    END { print "OK" }') || cov=ERROR
  if [ "${cov}" = "ERROR" ]; then
    echo "dm-crypt-proof: UNKNOWN — اجرای awk/sort روی جدول «${devpath}» شکست (ابزار شکست‌خورده / خروجی ناقص) — هیچ نتیجهٔ پوششی صادر نمی‌شود؛ fail-closed"; return 91
  fi
  if [ "${cov}" != "OK" ]; then
    echo "dm-crypt-proof: FAIL — جدول «${devpath}» دارای gap/overlap/شروع≠۰/Segment تکراری است (پوشش [۰..end) کامل نیست)؛ fail-closed"; return 1
  fi
  local n_crypt n_integrity n_other
  n_crypt=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" 'NF>=4 && $3=="crypt"{c++} END{print c+0}') || { echo "dm-crypt-proof: UNKNOWN — decode/پردازش جدول «${devpath}» شکست؛ fail-closed"; return 91; }
  n_integrity=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" 'NF>=4 && $3=="integrity"{c++} END{print c+0}') || { echo "dm-crypt-proof: UNKNOWN — decode/پردازش جدول «${devpath}» شکست؛ fail-closed"; return 91; }
  n_other=$(( n_total - n_crypt - n_integrity ))
  if [ "${n_integrity}" != "0" ] || [ "${n_other}" != "0" ]; then
    echo "dm-crypt-proof: FAIL — «${devpath}»: total=${n_total} crypt=${n_crypt} integrity=${n_integrity} سایر=${n_other} — هر محدودهٔ منطقی باید مستقل crypt باشد؛ integrity در Segment جدا مجوز رمزنگاری نیست؛ fail-closed"; return 1
  fi
  # --- DM-CRYPT POLICY (b) — Candidate (12) remediation, pass 2 (مالک، بخش §6 دستور ۲۰۲۶-۱۲-۲۲): allowlist صریح cipher/mode؛ هیچ silent expansion/exception نیست؛
  #     فقط aes-xts-plain64 مجوز دارد؛ هر چیز دیگر (از جمله aes-xts-plain) ⇒ UNKNOWN (۹۱) — نه FAIL و نه PASS؛
  #     دلیل رد aes-xts-plain: IV-generator از نوع «plain» محدودیت ۳۲-بیتی روی sector-number دارد؛ بدون اثباتِ صریحِ کرانِ حجم، تکرار IV روی حجم‌های بزرگ غیرقابل‌قبول است؛ هیچ exception میراثی وجود ندارد؛
  #     claim قبلی (فقط target=crypt + continuity) دیگر برای مسائل cipher/mode چیزی نمی‌گوید؛ همین صراحت بخشی از claim است؛ طول کلید یا همهٔ پارامترهای کرنل ادعا نمی‌شود.
  local n_badcipher
  n_badcipher=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" 'NF>=4 && $3=="crypt" && ($4 !~ /^aes-xts-plain64$/) { c++ } END { print c+0 }') || { echo "dm-crypt-proof: UNKNOWN — decode/پردازش جدول «${devpath}» شکست — fail-closed"; return 91; }
  if [ "${n_badcipher}" != "0" ]; then
    echo "dm-crypt-proof: UNKNOWN — «${devpath}» شامل ${n_badcipher} Segment با cipher/mode خارج از allowlist مصوب (aes-xts-plain64) است — policy (b) — UNKNOWN/fail-closed (هیچ ادعای رمزنگاری بدون صراحت cipher/mode صادر نمی‌شود)"; return 91
  fi
  echo "dm-crypt-proof: «${devpath}» — تمام ${n_crypt} Segment هدف crypt با cipher/mode مجاز (aes-xts-plain64) و پوشش پیوسته از صفر تا پایان دستگاه اثبات شد"; return 0
}

# اثبات backing واقعی /tmp — streaming و صفر-فایل؛ یک‌بار در هر اجرای منطقه (زمان source)؛ نتیجه با export در همهٔ زیرشل‌ها (از جمله command substitutionها) دیده می‌شود:
#   tmpfs|ramfs = قرارداد scratch تعریف‌شده (mem-backed؛ بدون ancestry) — مستقل آزمایش می‌شود؛
#   ext2|ext3|ext4|xfs|btrfs|zfs|f2fs = بلاک‌محلی شناخته‌شده؛ SOURCE باید ^/dev/ باشد؛ TYPE ∈ disk|part|crypt|lvm|md؛ MAJ:MIN سازگار؛ ancestry بدون Loop در هیچ سطح؛
#   هر چیز دیگر (شبکه/overlay/ناشناخته/غیرقابل‌اثبات/Loop/mismatch/CR/LF/NUL) ⇒ ۹۱؛ هیچ ALLOW_DISK یا waiver این کنترل را دور نمی‌زند. ZERO FILE قبل از تکمیل اثبات.
_yk_scratch_prove() {  # $1 = مسیر swaps (اختیاری؛ پیش‌فرض /proc/swaps) — v5.21-errata FIX P9-A/C — ترتیب اجباری: (۱)findmnt/tmp هویت بایت‌محور (۲)tmpfs/ramfs یا اثبات کامل disk/ancestry (۳)اثبات /proc/swaps بدون هیچ فایل (۴)فقط پس از هر دو ⇒ YK_SCRATCH_PROVEN=1؛ هر شکست ⇒ بدون هیچ success cache؛ env هرگز معتبر نیست
  [ "${YK_SCRATCH_PROVEN:-0}" = "1" ] && return 0
  local _h _src _fst _mm _btype _bmaj _btype0 _bmaj0 _s0
  # ۱) خروجی خام findmnt — هگز جریان؛ بدون نوشتن فایل
  _h=$(_yk_stream_hex "$_YK_BIN_FINDMNT" -n -o SOURCE,FSTYPE,MAJ:MIN -T /tmp) || return 91
  _yk_hex_precheck "$_h" 0 || return 91
  local _s0; _s0=$(_yk_hex_decode "$_h") || return 91
  _s0=$(_yk_strip_trailing_spaces "$_s0") || return 91   # پد پایانی smartcols (util-linux 2.41.5: findmnt -o SOURCE,FSTYPE,MAJ:MIN با یک 0x20 پایانی چاپ می‌کند) — پد محتوا نیست
  if ! (set -o pipefail; printf '%s\n' "$_s0" | LC_ALL=C "$_YK_BIN_GREP" -qxE '^[A-Za-z0-9._/:-]+[[:space:]]+[A-Za-z0-9._-]+[[:space:]]+[0-9]+:[0-9]+$'); then return 91; fi
  local _s; _s="$_s0"   # فقط پس از اثبات بایت‌محور؛ بدون NUL/CR/کنترلی و یک خط و بدون پد پایانی ⇒ command substitution ایمن
  read -r _src _fst _mm <<< "$_s" || return 91
  _yk_exact_value_ok "${_src}" '^[A-Za-z0-9._/:-]+$' || return 91
  _yk_exact_value_ok "${_fst}" '^[A-Za-z0-9._-]+$' || return 91
  _yk_exact_value_ok "${_mm}"  '^[0-9]+:[0-9]+$'  || return 91
  case "${_fst}" in
    tmpfs|ramfs)
      : ;;
    ext2|ext3|ext4|xfs|btrfs|zfs|f2fs)
      case "${_src}" in /dev/*) : ;; *) return 91 ;; esac
      # ۲) TYPE دستگاه — streaming
      _h=$(_yk_stream_hex "$_YK_BIN_LSBLK" -nd -o TYPE -- "${_src}") || return 91
      _yk_hex_precheck "$_h" 0 || return 91
      _btype0=$(_yk_hex_decode "$_h") || return 91
      _btype0=$(_yk_strip_trailing_spaces "$_btype0") || return 91
      (set -o pipefail; printf '%s\n' "$_btype0" | LC_ALL=C "$_YK_BIN_GREP" -qxE '^[A-Za-z0-9._-]+$') || return 91
      _btype="$_btype0"
      case "${_btype}" in disk|part|crypt|lvm|md) : ;; *) return 91 ;; esac
      # ۳) MAJ:MIN سازگاری — streaming
      _h=$(_yk_stream_hex "$_YK_BIN_LSBLK" -n -o MAJ:MIN -- "${_src}") || return 91
      _yk_hex_precheck "$_h" 0 || return 91
      _bmaj0=$(_yk_hex_decode "$_h") || return 91
      _bmaj0=$(_yk_strip_trailing_spaces "$_bmaj0") || return 91
      (set -o pipefail; printf '%s\n' "$_bmaj0" | LC_ALL=C "$_YK_BIN_GREP" -qxE '^[0-9]+:[0-9]+$') || return 91
      _bmaj="$_bmaj0"
      [ "${_bmaj}" = "${_mm}" ] || return 91
      # ۴) ancestry کامل — streaming (صفر فایل روی backing اثبات‌نشده)؛ Loop در هر سطح ⇒ ۹۱
      _h=$(_yk_stream_hex "$_YK_BIN_LSBLK" -s -n -o TYPE,FSTYPE,NAME -- "${_src}") || return 91
      _yk_hex_precheck "$_h" 1 || return 91
      if ! (set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" '
        NF==0 { bad=1; next }
        index($0,"\r") { bad=1; next }
        NF<2 || NF>3 { bad=1; next }
        $1=="loop" { loop_hit=1; next }
        $1 !~ /^[A-Za-z0-9._-]+$/ { bad=1; next }
        NF==3 { if ($2 !~ /^([A-Za-z0-9._-]+|-)$/ || $3 !~ /^[A-Za-z0-9._\/-]+$/) bad=1; next }
        NF==2 { if ($2 !~ /^[A-Za-z0-9._\/-]+$/) bad=1; next }
        END { if (loop_hit) exit 91; if (NR==0 || bad) exit 1; exit 0 }'); then
        return 91
      fi
      : ;;
    *)
      return 91 ;;
  esac
  # v5.21-errata FIX P9-A — اثبات مستقل /proc/swaps (یا $1) پس از هویت backing و پیش از هر success cache؛
  #   فایل موقت ساخته نمی‌شود؛ env معتبر نیست؛ swap روشن اثبات‌نشده (بدون waiver صریح) ⇒ ۹۰؛ هر ابهام ⇒ ۹۱؛ هر دو شکست‌خورده‌اند ⇒ هیچ success cache export نمی‌شود:
  _yk_swap_proof "${1:-}"; local _sw=$?
  if [ "${_sw}" != "0" ]; then return "${_sw}"; fi
  export YK_SWAP_STATE           # off | encrypted | waived — فقط در همین شل و پس از اثبات واقعی ثبت می‌شود
  export YK_SCRATCH_PROVEN=1     # فقط پس از اثبات هم backing scratch و هم swap
  return 0
}
_yk_tmpfile() {  # مسیر فایل موقت جدید یا rc=۹۱ — کش اثبات (export‌شده) در همهٔ زیرشل‌ها معتبر است؛ در نبود کش، اثبات فوراً در همین شل اجرا می‌شود؛ سپس placement سطح پایین
  [ "${YK_SCRATCH_PROVEN:-0}" = "1" ] || { _yk_scratch_prove || return 91; }
  _yk_tmpfile_raw
}
# v5.21-errata FIX P6-H — اثبات backing /tmp یک‌بار و زمان source در شل جاری (پیش از هر جریان اصلی و هر slice)؛ شکست ⇒ توقف کامل (۹۱) پیش از هر پردازش؛ موفقیت ⇒ export برای همهٔ command substitutionها:
_yk_scratch_prove || exit 91

_yk_raw_has_nul() {  # $1 = فایل — rc=۰ اگر شامل بایت NUL باشد (محتوا هیچ‌گاه وارد متغیر بَش نمی‌شود)
  if (set -o pipefail; LC_ALL=C "$_YK_BIN_TR" -d '\000' < "$1" | "$_YK_BIN_CMP" -s - "$1"); then return 1; else return 0; fi
}

_yk_last_byte_hex() {  # $1 = فایل — چاپ هگز ۲کاراکتری آخرین بایت؛ rc=۰ ⇔ wc/od موفق و فایل ≥۱ بایت؛ هر شکست/نبود ابزار ⇒ rc=۱ (هرگز خالی معادل بایت معتبر نیست)
  local _f="$1" _sz _h
  _sz=$("$_YK_BIN_WC" -c < "${_f}" 2>/dev/null) || return 1
  case "${_sz}" in ''|*[!0-9]*) return 1 ;; esac
  [ "${_sz}" -ge 1 ] || return 1
  _h=$(LC_ALL=C "$_YK_BIN_OD" -An -tx1 -j $((${_sz} - 1)) -- "${_f}" 2>/dev/null) || return 1
  _h=$(set -o pipefail; printf '%s' "${_h}" | LC_ALL=C "$_YK_BIN_TR" -d '[:space:]') || return 1
  [ -n "${_h}" ] || return 1
  printf '%s' "${_h}"
}
# v5.21-errata FIX P4-H — canonicalization مسیر TMP فقط با realpath -z و فایل موقت بایت‌محور (هرگز command substitution روی خروجی خام):
#   ورودی: مطلق + بدون CR/LF؛ خروجی: دقیقاً یک NUL پایانی (delimiter منعقد) و هیچ NUL دیگری؛ بدون CR/LF؛ مطلق؛
#   دقیقاً یک NUL پایانی مجاز؛ هر NUL اضافه/حذف delimiter/CR/LF/بایت اضافی ⇒ rc=۹۱ (YK_PATH_REASON).
_yk_realpath_exact() {  # $1 = ورودی مسیر (مطلق) — ۰ ⇔ YK_REALPATH بایت‌دقیق اثبات شد؛ rc=۹۱ در هر ابهام
  local _in="$1" _f _rc _sz _n _last _c1
  YK_PATH_REASON=""
  case "${_in}" in
    '') YK_PATH_REASON="input-empty"; return 91 ;;
    *$'\n'*|*$'\r'*) YK_PATH_REASON="input-cr-lf"; return 91 ;;
    /*) : ;;
    *) YK_PATH_REASON="input-relative"; return 91 ;;
  esac
  _f=$(_yk_tmpfile) || { YK_PATH_REASON="tmpfile"; return 91; }
  "$_YK_SYS_REALPATH" -z -- "${_in}" > "${_f}" 2>/dev/null; _rc=$?
  if [ "${_rc}" != "0" ]; then "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-rc"; return 91; fi
  _sz=$("$_YK_BIN_WC" -c < "${_f}" 2>/dev/null) || { "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-wc"; return 91; }
  case "${_sz}" in ''|*[!0-9]*) "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-wc"; return 91 ;; esac
  if [ "${_sz}" -lt 2 ]; then "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-short"; return 91; fi
  _n=$(set -o pipefail; LC_ALL=C "$_YK_BIN_TR" -d -c '\000' < "${_f}" 2>/dev/null | "$_YK_BIN_WC" -c) || { "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-nul-count"; return 91; }
  if [ "${_n}" != "1" ]; then "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-nul-count"; return 91; fi
  _last=$(_yk_last_byte_hex "${_f}") || { "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-byte"; return 91; }
  if [ "${_last}" != "00" ]; then "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-delim"; return 91; fi
  "$_YK_BIN_TRUNCATE" -s -1 "${_f}" || { "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-truncate"; return 91; }
  if ! (set -o pipefail; LC_ALL=C "$_YK_BIN_TR" -d '\r\n' < "${_f}" | "$_YK_BIN_CMP" -s - "${_f}"); then "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-cr-lf"; return 91; fi
  if _yk_raw_has_nul "${_f}"; then "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-nul-extra"; return 91; fi
  if [ ! -s "${_f}" ]; then "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-empty"; return 91; fi
  _c1=$("$_YK_BIN_HEAD" -c1 "${_f}") || { "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-head"; return 91; }
  if [ "${_c1}" != "/" ]; then "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-relative"; return 91; fi
  YK_REALPATH=$("$_YK_BIN_CAT" "${_f}"); _rc=$?
  "$_YK_BIN_RM" -f -- "${_f}"
  if [ "${_rc}" != "0" ]; then YK_PATH_REASON="realpath-read"; YK_REALPATH=""; return 91; fi
  case "${YK_REALPATH}" in *$'\n'*|*$'\r'*) YK_PATH_REASON="realpath-cr-lf"; YK_REALPATH=""; return 91 ;; esac
  return 0
}

swap_policy_check() {   # $1 = مسیر swaps (اختیاری؛ پیش‌فرض /proc/swaps) — v5.21-errata P9: wrapper روی موتور streaming «_yk_swap_proof»؛ قرارداد v5.21 حفظ شد: return 0 = ok ؛ return 90/91 = fail-closed (Gate متوقف)
  _yk_swap_proof "${1:-}"
}
fscrypt_proof() {  # $1 = target dir ؛ $2 = fstype — return 0 فقط با policy اثبات‌شدهٔ همان دایرکتوری؛ return 91 = UNKNOWN/ابهام خروجی؛ وگرنه 1
  case "$2" in ext4|f2fs|btrfs) ;; *) return 1 ;; esac
  [ "${YK_TMP_ALLOW_FSCRYPT:-0}" = "1" ] || return 1
  if [ -z "$_YK_BIN_FSCRYPT" ]; then echo "tmp-disk: UNKNOWN — fscrypt ابزار موجود نیست؛ fscrypt اثبات‌شدنی نیست؛ fail-closed"; return 91; fi
  local rc n_status n_yes n_no n_bad n_blank _fsc _fsc_out
  _fsc=$(_yk_tmpfile) || { echo "tmp-disk: UNKNOWN — ایجاد فایل موقت شکست؛ fail-closed"; return 91; }
  "$_YK_BIN_FSCRYPT" status -- "$1" > "$_fsc" 2>/dev/null; rc=$?   # FIX E3-H — بایت‌های خام در فایل موقت امن حفظ می‌شوند؛ هیچ normalization انجام نمی‌شود
  if [ "${rc}" != "0" ]; then "$_YK_BIN_RM" -f -- "$_fsc"; echo "tmp-disk: UNKNOWN — «fscrypt status» روی $1 ناموفق بود (rc=${rc})؛ fail-closed (نه PASS خاموش)"; return 91; fi
  if _yk_raw_has_nul "$_fsc"; then "$_YK_BIN_RM" -f -- "$_fsc"; echo "tmp-disk: UNKNOWN — خروجی «fscrypt status» شامل بایت NUL است؛ fail-closed"; return 91; fi
  # v5.21-errata FIX E3 — هیچ trim whitespace وجود ندارد: مقایسهٔ canonical با بایت خام خط ($0) است؛ تشخیص خط «شبیهِ» Encrypted: فقط با tolower بدون تغییر بایت خط؛ هر خطی که exact canonical «Encrypted: yes|no» نباشد (شامل هر whitespace ابتدا/انتها/وسط) malformed شمرده می‌شود ⇒ ۹۱
  # الزام v5.21 FIX 02 — پیشوند «Encrypted:» نسبت به تمام حالت‌های حروف بزرگ/کوچک تشخیص داده می‌شود (tolower روی هر خط)؛ هیچ شکل case-variant از قلم نمی‌افتد؛
  #   پس از شناسایی، فقط متن canonical مورد توافق پذیرفته می‌شود: «Encrypted: yes» یا «Encrypted: no» (دقیقاً کل‌خط؛ بدون هیچ suffix/prefix)؛ دقیقاً یک خط وضعیت لازم است؛ هر چیز دیگر ⇒ ۹۱:
  _fsc_out=$(set -o pipefail; LC_ALL=C "$_YK_BIN_AWK" '
    NF==0 { blank++; next }   # FIX E3-H — هر خط خالی (حتی انتهایی) malformed است؛ هیچ normalization اعمال نمی‌شود
    { s=$0
      t=tolower(s); gsub(/^[[:space:]]+|[[:space:]]+$/, "", t)
      if (t ~ /^encrypted:/) {
        tot++
        if (s=="Encrypted: yes") yes++
        else if (s=="Encrypted: no") no++
        else bad++
      }
    }
    END { printf "%d %d %d %d %d", tot+0, yes+0, no+0, bad+0, blank+0 }' "$_fsc") || { "$_YK_BIN_RM" -f -- "$_fsc"; echo "tmp-disk: UNKNOWN — پردازش خروجی «fscrypt status» شکست؛ fail-closed"; return 91; }
  read -r n_status n_yes n_no n_bad n_blank <<< "${_fsc_out}" || { "$_YK_BIN_RM" -f -- "$_fsc"; echo "tmp-disk: UNKNOWN — پردازش خروجی fscrypt شکست؛ fail-closed"; return 91; }
  "$_YK_BIN_RM" -f -- "$_fsc"
  if [ "${n_status}" != "1" ] || [ "${n_bad}" != "0" ] || [ "${n_blank}" != "0" ]; then
    echo "tmp-disk: UNKNOWN — وضعیت fscrypt مبهم/خراب است (status_lines=${n_status}؛ yes=${n_yes}؛ no=${n_no}؛ malformed=${n_bad}؛ blank_lines=${n_blank})؛ فقط دقیقاً یک خط canonical «Encrypted: yes|no» بدون هیچ خط خالی/newline اضافی پذیرفته می‌شود؛ fail-closed"; return 91
  fi
  if [ "${n_yes}" = "1" ]; then
    echo "tmp-disk: fscrypt policy فعال برای $1 (fstype=$2) با «fscrypt status» همان دایرکتوری (Encrypted: yes) اثبات شد؛ ثبت در H1"; return 0
  fi
  echo "tmp-disk: FAIL — fscrypt برای $1 فعال نیست (Encrypted: no)؛ fail-closed"; return 1
}
tmp_disk_encryption_check() {  # $1 = مسیر TMP (کانونیکال) — return 0 = اثبات‌شده؛ return 1 = اثبات‌نشده (محلی block-backed شناخته‌شده)؛ return 91 = ناخوانا/نامعتبر/ناشناخته/ابهام
  local target="$1" src="${TMP_SOURCE:-}" fstype="${TMP_FSTYPE:-}" mm="${TMP_MAJMIN:-}"
  TMP_SRC_KIND=""
  # مقادیر باید از snapshot منسجم مرحلهٔ derivation بیایند؛ هیچ مقدار env پذیرش نمی‌شود؛ هر فیلد مستقل اعتبارسنجی می‌شود:
  [ -n "${src}" ] && [ -n "${fstype}" ] && [ -n "${mm}" ] || { TMP_SRC_KIND="unknown"; echo "tmp-disk: MALFORMED — snapshot TMP ناقص است (SOURCE/FSTYPE/MAJ:MIN)؛ fail-closed"; return 91; }
  _yk_exact_value_ok "${mm}" '^[0-9]+:[0-9]+$' || { TMP_SRC_KIND="unknown"; echo "tmp-disk: UNKNOWN — MAJ:MIN نامعتبر («${mm}»)؛ fail-closed؛ هیچ ادعای اثبات صادر نمی‌شود"; return 91; }
  _yk_exact_value_ok "${fstype}" '^[A-Za-z0-9._-]+$' || { TMP_SRC_KIND="unknown"; echo "tmp-disk: MALFORMED — FSTYPE نامعتبر («${fstype}»)؛ fail-closed"; return 91; }
  # ۱) طبقه‌بندی مستقل FSTYPE (allowlist صریح؛ هیچ wildcard):
  case "${fstype}" in
    tmpfs|ramfs)
      TMP_SRC_KIND="memory"
      echo "tmp-disk: FAIL — tmpfs/ramfs باید فقط از گیت swap عبور کند؛ fail-closed"; return 1 ;;
    overlay|aufs|nfs|nfs4|cifs|smb|smb3|fuse.*|sshfs|9p|s3fs|davfs|none)
      TMP_SRC_KIND="network_or_overlay"
      echo "tmp-disk: FAIL — filesystem شبکه‌ای/overlay «${fstype}» (source=${src}) بدون اثبات رمزنگاری block-layer؛ fail-closed"; return 1 ;;
    ext2|ext3|ext4|xfs|btrfs|zfs|f2fs)
      : # allowlist دقیق محلی (FIX 02) — فقط این‌ها وارد مسیر بررسی دیسک می‌شوند؛ هر چیز دیگر UNSUPPORTED است:
      ;;
    *)
      TMP_SRC_KIND="unknown"
      echo "tmp-disk: UNKNOWN — FSTYPE «${fstype}» خارج از allowlist محلی شناخته‌شده (ext2|ext3|ext4|xfs|btrfs|zfs|f2fs)؛ fail-closed — هیچ پرچمی آن را مجاز نمی‌کند"; return 91 ;;
  esac
  # ۲) مسیر بلاک: SOURCE باید ^/dev/[A-Za-z0-9._/-]+$ و TYPE دستگاه ("$_YK_BIN_LSBLK" -nd -o TYPE) یکی از disk|part|crypt|lvm|md باشد؛ MAJ:MIN دقیقاً مطابقmount:
  case "${src}" in
    ""|none|unknown|\?)
      TMP_SRC_KIND="unknown"; echo "tmp-disk: MALFORMED — SOURCE=«${src}»؛ fail-closed"; return 91 ;;
    /dev/*)
      _yk_exact_value_ok "${src}" '^/dev/[A-Za-z0-9._/-]+$' || { TMP_SRC_KIND="unknown"; echo "tmp-disk: MALFORMED — SOURCE نامعتبر («${src}»)؛ fail-closed"; return 91; }
      TMP_SRC_KIND="block"
      local btype bmaj
      if _yk_raw_scalar '^[A-Za-z0-9._-]+$' "$_YK_BIN_LSBLK" -nd -o TYPE -- "${src}"; then btype=${YK_SCALAR}; else btype=""; fi
      case "${btype}" in
        disk|part|crypt|lvm|md) : ;;
        *) TMP_SRC_KIND="unknown"; echo "tmp-disk: UNKNOWN — TYPE دستگاه «${src}» («${btype:-empty}») قابل‌قبول نیست؛ fail-closed"; return 91 ;;
      esac
      if ! _yk_raw_scalar '^[0-9]+:[0-9]+$' "$_YK_BIN_LSBLK" -n -o MAJ:MIN -- "${src}"; then
        TMP_SRC_KIND="unknown"; echo "tmp-disk: UNKNOWN — MAJ:MIN دستگاه backing «${src}» استخراج/اعتبارسنجی نشد (rc≠۰ / NUL / چندخطی / رکورد خالی / newline اضافی)؛ fail-closed"; return 91
      fi
      bmaj=${YK_SCALAR}
      if [ "${bmaj}" != "${mm}" ]; then
        TMP_SRC_KIND="unknown"; echo "tmp-disk: MALFORMED — MAJ:MIN mount (${mm}) با MAJ:MIN دستگاه (${bmaj}) نامطابق است؛ fail-closed"; return 91
      fi
      local crypt_name luks_hit devpath prc _anc_text3 _anc_stat3 _an3_crypt _an3_luks _an3_name
      if ! _yk_ancestry_ok "$_YK_BIN_LSBLK" -s -n -o TYPE,FSTYPE,NAME -- "${src}"; then
        if [ "${YK_ANC_REASON:-malformed}" = "loop" ]; then TMP_SRC_KIND="unknown"; echo "tmp-disk: UNKNOWN — دستگاه loop در زنجیرهٔ ancestry ${src} شناسایی شد (در هر سطح)؛ backing فایل آن قابل‌بررسی نیست؛ fail-closed؛ حتی با YK_TMP_ALLOW_DISK=1"; return 91; fi
        TMP_SRC_KIND="unknown"; echo "tmp-disk: UNKNOWN — ancestry ${src} malformed/خالی/دارای NUL است (خط خالی/CR/فیلد نامنظم)؛ fail-closed"; return 91
      fi
      _anc_text3=$(_yk_hex_decode "${YK_ANC_HEX}") || { TMP_SRC_KIND="unknown"; echo "tmp-disk: FATAL — decode ancestry ${src} شکست؛ fail-closed"; return 91; }
      _anc_stat3=$(set -o pipefail; printf '%s' "${_anc_text3}" | LC_ALL=C "$_YK_BIN_AWK" '
        $1=="crypt" { c++; if (name == "") name = $3 }
        $2 ~ /^crypto_LUKS/ { l++ }
        END { printf "%d %d %s", c+0, l+0, (name == "" ? "-" : name) }') || { TMP_SRC_KIND="unknown"; echo "tmp-disk: FATAL — پردازش ancestry ${src} شکست؛ fail-closed"; return 91; }
      read -r _an3_crypt _an3_luks _an3_name <<< "${_anc_stat3}" || { TMP_SRC_KIND="unknown"; echo "tmp-disk: FATAL — پردازش آمار ancestry شکست؛ fail-closed"; return 91; }
      case "${_an3_crypt}" in *[!0-9]*|'') TMP_SRC_KIND="unknown"; echo "tmp-disk: FATAL — آمار ancestry «${_anc_stat3}» نامعتبر (crypt)؛ fail-closed"; return 91 ;; esac
      case "${_an3_luks}" in *[!0-9]*|'') TMP_SRC_KIND="unknown"; echo "tmp-disk: FATAL — آمار ancestry «${_anc_stat3}» نامعتبر (luks)؛ fail-closed"; return 91 ;; esac
      if [ "${_an3_luks}" -gt 0 ]; then luks_hit=yes; else luks_hit=no; fi
      crypt_name="${_an3_name}"
      if [ "${crypt_name}" = "-" ]; then crypt_name=""; fi
      if [ -z "${crypt_name}" ]; then
        if [ "${luks_hit}" = "yes" ]; then
          TMP_SRC_KIND="unknown"; echo "tmp-disk: UNKNOWN — crypto_LUKS در ancestry ${src} دیده شد ولی Mapper مربوطه قابل‌اشتقاق نیست؛ fail-closed"; return 91
        fi
        local f_rc
        f_rc=0; fscrypt_proof "${target}" "${fstype}" || f_rc=$?
        if [ "${f_rc}" = "0" ]; then return 0; fi
        [ "${f_rc}" = "91" ] && { TMP_SRC_KIND="unknown"; return 91; }
        echo "tmp-disk: FAIL — هیچ crypt در زنجیرهٔ block خودِ ${src} (fstype=${fstype}؛ maj:min=${mm}) نیست و fscrypt هم اثبات نشد؛ وجود LUKS نامرتبط در سیستم کافی نیست"; return 1
      fi
      # الزام v5.19 FIX 01: crypto_LUKS به‌تنهایی PASS نمی‌دهد؛ هر دو مسیر (LUKS و crypt-only) از یک اعتبارسنجی مشترک Segment می‌گذرند؛
      # جدول Mapper همین دستگاه باید بررسی شود؛ dmsetup غایب ⇒ ۹۱ (صرف crypto_LUKS هرگز PASS نیست):
      case "${crypt_name}" in dm-*) devpath="/dev/${crypt_name}" ;; *) devpath="/dev/mapper/${crypt_name}" ;; esac
      prc=0; dm_crypt_coverage_proof "${devpath}" || prc=$?
      if [ "${prc}" = "0" ]; then
        if [ "${luks_hit}" = "yes" ]; then
          echo "tmp-disk: TMP روی ${src} (fstype=${fstype}؛ maj:min=${mm}) — crypto_LUKS در ancestry همان دستگاه + تمام Segmentهای ${devpath} crypt/پیوسته اثبات شد؛ ثبت در H1"
        else
          echo "tmp-disk: TMP روی ${src} (maj:min=${mm}؛ ${devpath}) — تمام Segmentهای Mapper هدف crypt و پوشش پیوستهٔ [۰..end) اثبات شد؛ ثبت در H1"
        fi
        return 0
      fi
      if [ "${prc}" = "1" ]; then
        echo "tmp-disk: FAIL — پوشش کامل dm-crypt برای ${devpath} اثبات نشد (Segment غیرcrypt یا gap/overlap/شروع≠۰ یا length≤۰)؛ fail-closed"; return 1
      fi
      TMP_SRC_KIND="unknown"; return 91 ;;
    *)
      TMP_SRC_KIND="unknown"
      echo "tmp-disk: UNKNOWN — SOURCE=«${src}» برای اثبات رمزنگاری معتبر نیست (انتظار ^/dev/)؛ fail-closed"; return 91 ;;
  esac
}
# ===== v5.19 FIX 03 + v5.21-errata FIX P4-H — TMP_REAL/TMP_FSTYPE مستقل و امن (هیچ مقدار env به‌عنوان مدرک پذیرفته نمی‌شود؛ هر دو اسکریپت یکسان) =====
#   canonicalization فقط با realpath -z از طریق فایل موقت بایت‌محور؛ دقیقاً یک NUL پایانی (delimiter) مجاز؛ هر NUL اضافه/CR/LF ⇒ ۹۱؛
# ورودی فقط YK_TMPDIR (اولویت) یا TMPDIR؛ خالی/نسبی/symlink/غیرقابل‌canonicalization/غیرقابل‌دسترسی ⇒ FATAL (۹۱)؛
#   مقادیر آمادهٔ TMP_REAL/TMP_FSTYPE محیطی پاک/بازنویسی می‌شوند؛ realpath روی ورودی؛ Mount ID واقعی از findmnt (هرگز TARGET|MAJ:MIN)؛
#   Snapshot = دقیقاً یک رکورد شامل MountID،SOURCE،FSTYPE،TARGET،MAJ:MIN (اعتبارسنجی مستقل هر فیلد)؛
#   هر ناسازگاری/ناکام‌بودن/چند‌رکوردی ⇒ fail-closed؛ هیچ فرض shell مشترک بین Backup و Restore وجود ندارد.
unset TMP_REAL TMP_FSTYPE TMP_SOURCE TMP_MAJMIN TMP_MOUNT_ID TMP_TARGET TMP_SRC_KIND
TMP_REAL=""; TMP_FSTYPE=""; TMP_SOURCE=""; TMP_MAJMIN=""; TMP_MOUNT_ID=""; TMP_TARGET=""; TMP_SRC_KIND=""
_tmp_src="${YK_TMPDIR:-${TMPDIR:-}}"
if [ -z "${_tmp_src}" ]; then
  echo "FATAL: مسیر موقت تعریف نشده — YK_TMPDIR (توصیه) یا TMPDIR باید صریحاً ست شود؛ fail-closed (نه /tmp خاموش)"; exit 91
fi
case "${_tmp_src}" in *$'\n'*|*$'\r'*) echo "FATAL: مسیر موقت شامل بایت CR/LF است — fail-closed"; exit 91 ;; esac
case "${_tmp_src}" in /*) : ;; *) echo "FATAL: مسیر موقت نسبی است («${_tmp_src}») — fail-closed"; exit 91 ;; esac
if [ -L "${_tmp_src}" ]; then echo "FATAL: مسیر موقت symlink است («${_tmp_src}») — مسیر مبهم؛ fail-closed"; exit 91; fi
if [ ! -d "${_tmp_src}" ] || [ ! -w "${_tmp_src}" ]; then echo "FATAL: مسیر موقت دایرکتوری خواندنی/نوشتنی نیست («${_tmp_src}») — fail-closed"; exit 91; fi
if ! _yk_realpath_exact "${_tmp_src}"; then echo "FATAL: realpath روی «${_tmp_src}» شکست یا مسیر canonical مبهم/غیرقابل‌اثبات تولید کرد (${YK_PATH_REASON:-unknown}) — fail-closed"; exit 91; fi
TMP_REAL="${YK_REALPATH}"
if [ ! -d "${TMP_REAL}" ]; then echo "FATAL: TMP_REAL «${TMP_REAL}» دایرکتوری نیست — fail-closed"; exit 91; fi
if ! _yk_raw_scalar '^[0-9]+[[:space:]]+[^[:space:]].*$' "$_YK_BIN_FINDMNT" -n -o ID,SOURCE,FSTYPE,TARGET,MAJ:MIN -T "${TMP_REAL}"; then echo "FATAL: findmnt برای ${TMP_REAL} شکست یا خروجی خام نامعتبر تولید کرد (rc≠۰ / NUL / چندخطی / خط خالی / newline اضافی)؛ fail-closed"; exit 91; fi
TMP_SNAP=${YK_SCALAR}
_snap_nf=$("$_YK_BIN_AWK" '{print NF}' <<< "${TMP_SNAP}") || { echo "FATAL: awk روی snapshot TMP شکست؛ fail-closed"; exit 91; }
[ "${_snap_nf}" = "5" ] || { echo "FATAL: رکورد snapshot TMP باید دقیقاً ۵ فیلد داشته باشد (یافت شد: ${_snap_nf}) — fail-closed"; exit 91; }
_snap_n=$("$_YK_BIN_AWK" 'NF{c++} END{print c+0}' <<< "${TMP_SNAP}") || { echo "FATAL: awk شمارش snapshot TMP شکست؛ fail-closed"; exit 91; }
if [ "${_snap_n}" != "1" ]; then
  echo "FATAL: snapshot TMP دقیقاً یک رکورد باید داشته باشد (یافت شد: ${_snap_n}): «${TMP_SNAP}» — fail-closed"; exit 91
fi
TMP_MOUNT_ID=$("$_YK_BIN_AWK" '{print $1}' <<< "${TMP_SNAP}") || exit 91
TMP_SOURCE=$("$_YK_BIN_AWK" '{print $2}' <<< "${TMP_SNAP}") || exit 91
TMP_FSTYPE=$("$_YK_BIN_AWK" '{print $3}' <<< "${TMP_SNAP}") || exit 91
TMP_TARGET=$("$_YK_BIN_AWK" '{print $4}' <<< "${TMP_SNAP}") || exit 91
TMP_MAJMIN=$("$_YK_BIN_AWK" '{print $5}' <<< "${TMP_SNAP}") || exit 91
for _v in "${TMP_MOUNT_ID}" "${TMP_SOURCE}" "${TMP_FSTYPE}" "${TMP_TARGET}" "${TMP_MAJMIN}"; do
  if [ -z "${_v}" ] || [ "${_v}" = "-" ]; then echo "FATAL: snapshot TMP ناکامل است (ID/SOURCE/FSTYPE/TARGET/MAJ:MIN): «${TMP_SNAP}» — fail-closed"; exit 91; fi
done
_yk_exact_value_ok "${TMP_MOUNT_ID}" '^[0-9]+$' || { echo "FATAL: Mount ID نامعتبر («${TMP_MOUNT_ID}») — انتظار ^[0-9]+؛ fail-closed"; exit 91; }
_yk_exact_value_ok "${TMP_MAJMIN}" '^[0-9]+:[0-9]+$' || { echo "FATAL: MAJ:MIN نامعتبر («${TMP_MAJMIN}») — هیچ ادعای اثبات دستگاه صادر نمی‌شود؛ fail-closed"; exit 91; }
_yk_exact_value_ok "${TMP_FSTYPE}" '^[A-Za-z0-9._-]+$' || { echo "FATAL: FSTYPE نامعتبر («${TMP_FSTYPE}») — fail-closed"; exit 91; }
case "${TMP_TARGET}" in /*) : ;; *) echo "FATAL: TARGET نامعتبر («${TMP_TARGET}») — fail-closed"; exit 91 ;; esac
unset _tmp_src _v _snap_n TMP_SNAP
check_tmp_mount_identity() {  # $1 = برچسب نقطه — مقایسهٔ کامل Mount ID + TARGET + SOURCE + FSTYPE + MAJ:MIN؛ هر ناسازگاری ⇒ FATAL ۹۱ (TOCTOU guard)
  local label="$1" snap n id src fst tgt mm _snap_nf2
  if ! _yk_raw_scalar '^[0-9]+[[:space:]]+[^[:space:]].*$' "$_YK_BIN_FINDMNT" -n -o ID,SOURCE,FSTYPE,TARGET,MAJ:MIN -T "${TMP_REAL}"; then echo "FATAL(${label}): findmnt شکست یا خروجی خام نامعتبر تولید کرد (rc≠۰ / NUL / چندخطی / خط خالی / newline اضافی)؛ fail-closed"; exit 91; fi
  snap=${YK_SCALAR}
  _snap_nf2=$("$_YK_BIN_AWK" '{print NF}' <<< "${snap}") || { echo "FATAL(${label}): awk روی snapshot مجدد شکست؛ fail-closed"; exit 91; }
  [ "${_snap_nf2}" = "5" ] || { echo "FATAL(${label}): رکورد snapshot باید دقیقاً ۵ فیلد داشته باشد (یافت شد: ${_snap_nf2})؛ fail-closed"; exit 91; }
  n=$("$_YK_BIN_AWK" 'NF{c++} END{print c+0}' <<< "${snap}") || { echo "FATAL(${label}): awk شمارش snapshot مجدد شکست؛ fail-closed"; exit 91; }
  if [ "${n}" != "1" ]; then echo "FATAL(${label}): تعداد رکوردهای findmnt برابر ${n} است (انتظار: ۱) — snapshot مبهم؛ fail-closed"; exit 91; fi
  id=$("$_YK_BIN_AWK" '{print $1}' <<< "${snap}") || exit 91; src=$("$_YK_BIN_AWK" '{print $2}' <<< "${snap}") || exit 91; fst=$("$_YK_BIN_AWK" '{print $3}' <<< "${snap}") || exit 91; tgt=$("$_YK_BIN_AWK" '{print $4}' <<< "${snap}") || exit 91; mm=$("$_YK_BIN_AWK" '{print $5}' <<< "${snap}") || exit 91
  if [ "${id}" != "${TMP_MOUNT_ID}" ] || [ "${tgt}" != "${TMP_TARGET}" ] || [ "${src}" != "${TMP_SOURCE}" ] || [ "${fst}" != "${TMP_FSTYPE}" ] || [ "${mm}" != "${TMP_MAJMIN}" ]; then
    echo "FATAL(${label}): mount/device TMP بین بررسی و استفاده تغییر کرد (MOUNT_ID: ${id} vs ${TMP_MOUNT_ID} | TARGET: ${tgt} vs ${TMP_TARGET} | SOURCE: ${src} vs ${TMP_SOURCE} | FSTYPE: ${fst} vs ${TMP_FSTYPE} | MAJ:MIN: ${mm} vs ${TMP_MAJMIN}) — fail-closed"; exit 91
  fi
}
TMP_POLICY_RC=0
case "${TMP_FSTYPE}" in
  tmpfs|ramfs)
    # v5.16 FIX 01 (ارثی) — memory-backed مشروط به swap policy موافق Gate؛ ramfs هم استثنا نیست (swap ممکن)
    swap_policy_check || TMP_POLICY_RC=$?
    [ "${TMP_POLICY_RC}" = "0" ] || exit "${TMP_POLICY_RC}"
    ;;
  ext2|ext3|ext4|xfs|btrfs|zfs|f2fs)
    # v5.19 FIX 01/02/03/04 — فقط FSTYPE شناخته‌شدهٔ محلی بلاک‌محور (allowlist دقیق؛ بدون wildcard) وارد مسیر اثبات دیسک می‌شود:
    #   هم swap policy هم اثبات رمزنگاری واقعی همان دستگاه (tmp_disk_encryption_check) باید برقرار باشد؛
    #   RC=1 یعنی block-backed محلی شناخته‌شدهٔ بدون رمزنگاری اثبات‌شده — فقط با YK_TMP_ALLOW_DISK=1 (پذیرش صریح مالک + ثبت H1 با SOURCE/FSTYPE/MAJ:MIN/MountID) عبور می‌کند.
    swap_policy_check || TMP_POLICY_RC=$?
    [ "${TMP_POLICY_RC}" = "0" ] || exit "${TMP_POLICY_RC}"
    TMP_DISK_RC=0
    tmp_disk_encryption_check "${TMP_REAL}" || TMP_DISK_RC=$?
    case "${TMP_DISK_RC}" in
      0) : ;;  # block-layer crypt یا fscrypt اثبات‌شده (ثبت در H1)
      1)
        # v5.19 FIX 02/04 — پذیرش مالک فقط برای FSTYPE محلی شناخته‌شدهٔ allowlist + block-backed کاملاً شناسایی‌شده با رمزنگاری غایب/اثبات‌نشده:
        if [ "${YK_TMP_ALLOW_DISK:-0}" = "1" ] && [ "${TMP_SRC_KIND:-unknown}" = "block" ]; then
          echo "warn: TMP روی دیسک محلی block-backed «${TMP_SOURCE}» (fstype=${TMP_FSTYPE}؛ maj:min=${TMP_MAJMIN}؛ mount-id=${TMP_MOUNT_ID}) بدون رمزنگاری اثبات‌شده — FSTYPE شناخته‌شدهٔ محلی + پذیرش صریح مالک (YK_TMP_ALLOW_DISK=1)؛ ثبت در H1 الزامی است (دامنهٔ پذیرش: همین دستگاه مشخص؛ plaintext فقط تا پایان اسکریپت)"
        else
          echo "FATAL: TMP روی «${TMP_FSTYPE:-unknown}» و رمزنگاری همان دستگاه اثبات نشد (نوع منبع: ${TMP_SRC_KIND:-unknown}). پذیرش ریسک فقط برای FSTYPE محلی شناخته‌شدهٔ allowlist + دیسک محلی block-backed شناسایی‌شده با YK_TMP_ALLOW_DISK=1 مجاز است؛ وگرنه توقف — v5.19 FIX 02/04"; exit 1
        fi ;;
      *)
        echo "FATAL: TMP در وضعیت ناشناخته/ناخوانا/malformed/ابهام (RC=${TMP_DISK_RC}) — UNKNOWN/UNSUPPORTED/MALFORMED تحت هیچ پرچمی (حتی YK_TMP_ALLOW_DISK=1 یا YK_TMP_ALLOW_FSCRYPT=1) قابل عبور نیست؛ fail-closed — v5.19 FIX 02/04"; exit 1 ;;
    esac ;;
  *)
    # v5.19 FIX 02 — هیچ FSTYPE خارج از allowlist (شامل UNKNOWN/UNSUPPORTED/malformed) وارد مسیر اثبات یا استثنای مالک نمی‌شود:
    swap_policy_check || TMP_POLICY_RC=$?
    [ "${TMP_POLICY_RC}" = "0" ] || exit "${TMP_POLICY_RC}"
    TMP_DISK_RC=0
    tmp_disk_encryption_check "${TMP_REAL}" || TMP_DISK_RC=$?
    case "${TMP_DISK_RC}" in
      0) : ;;  # اثبات‌شده (به‌ندرت؛ مثلاً FSTYPE غیر allowlist که LUKS ancestry اثبات شد؟ — نه: allowlist بالادست فیلتر می‌کند؛ این شاخه صرفاً دفاع‌درعمق است)
      1) echo "FATAL: TMP روی FSTYPE خارج از allowlist «${TMP_FSTYPE}» — استثنای مالک برای FSTYPE ناشناخته پذیرفته نیست؛ fail-closed — v5.19 FIX 02"; exit 1 ;;
      *)
        echo "FATAL: TMP در وضعیت ناشناخته/ناخوانا/malformed/ابهام (RC=${TMP_DISK_RC}) — UNKNOWN/UNSUPPORTED/MALFORMED تحت هیچ پرچمی (حتی YK_TMP_ALLOW_DISK=1 یا YK_TMP_ALLOW_FSCRYPT=1) قابل عبور نیست؛ fail-closed — v5.19 FIX 02"; exit 1 ;;
    esac ;;
esac
# ===== YK-POLICY-REGION-END (v5.21) =====
# v5.21 FIX 01/02/04 — اگر swap/fstype/رمزنگاری اثبات نشد ⇒ Gate متوقف می‌ماند؛ هیچ «secure delete» روی SSD/CoW/journaling/snapshots ادعا نمی‌شود؛ plaintext فقط زیر age قابل‌قبول است.
check_tmp_mount_identity "pre-WORK_DIR"
WORK_DIR=$(mktemp -d "${TMP_REAL}/yehja_backup.XXXXXX")          # مسیر موقت build — مجوز ۷۰۰
# v5.12 (FIX 01/19): staging داخل همان فایل‌سیستم مقصد — انتشار libc renameat2(RENAME_NOREPLACE) اتمیک no-replace؛ هرگز mv، هرگز fallback:
STAGE_DIR=$(mktemp -d "${DEST_DIR}/.backup-incoming.XXXXXX")  # حذف فقط همین مسیر، نه هیچ‌چیز دیگر
chmod 700 -- "${STAGE_DIR}"        # mktemp -d این دایرکتوریِ تازه‌ساختهٔ خودمان را از ابتدا ۷۰۰ می‌سازد؛ این‌جا قطعی‌سازیِ مالِ خودمان است
STAGE_INODE="$(stat -c%i -- "${STAGE_DIR}")"   # اثر انگشت برای اثبات مالکیت پس از rename (FIX 19)
LOCK_DIR="${DEST_DIR}/.yehja-backup.lock"      # قفل انحصاری مقصد (mkdir اتمیک) — FIX 19
LOCK_ACQUIRED=0
LOCK_INODE=""
trap_cleanup() {
  rm -rf -- "${WORK_DIR}" ${STAGE_DIR:+"${STAGE_DIR}"}
  if [ "${LOCK_ACQUIRED}" = "1" ]; then
    # قفل فقط اگر مالِ این اجراست (inode برابر) برداشته می‌شود؛ قفل رقیب هرگز لمس نمی‌شود:
    if [ -d "${LOCK_DIR}" ] && [ "$(stat -c%i -- "${LOCK_DIR}")" = "${LOCK_INODE}" ]; then rmdir -- "${LOCK_DIR}" || true; fi
  fi
}
trap trap_cleanup EXIT

# ===== گارد Prod پیش از هر چیز (read-only attestation؛ fail-closed) — عین بلوک «گارد Prod» (مستقل از گارد Drill) =====
PROD_REF="mxoklchpsqhkzanaxcxt"
[ -n "${SSL_ROOTCERT:-}" ] && [ -f "${SSL_ROOTCERT}" ] || { echo "FATAL: SSL_ROOTCERT مفق — fail-closed"; exit 1; }
DB_PROD="host=db.${PROD_REF}.supabase.co port=5432 dbname=postgres user=postgres sslmode=verify-full sslrootcert=${SSL_ROOTCERT}"
P_SRV=$(psql "${DB_PROD}" -v ON_ERROR_STOP=1 -At -F $'\x1f' -c "SELECT current_database(), session_user, current_setting('server_version_num'), pg_is_in_recovery()")
IFS=$'\x1f' read -r PDB PSUSER PVNUM PINREC <<< "${P_SRV}"
[ "${PDB}" = "postgres" ] && [[ "${PVNUM}" == 170* ]] && [ "${PSUSER}" = "postgres" ] && [ "${PINREC}" = "f" ] \
  || { echo "FATAL: Prod attestation ناموفق — backup انجام نمی‌شود"; exit 1; }
P_CANARY=$(psql "${DB_PROD}" -v ON_ERROR_STOP=1 -Atc "SELECT count(*) FROM pg_tables WHERE schemaname='public' AND tablename IN ('yehja_orders','yehja_users','yehja_products')")
[ "${P_CANARY}" = "3" ] || { echo "FATAL: canary tables absent — Prod احراز نشد"; exit 1; }

# نام فایل و بستهٔ یکتا (FIX 05/08/19): mktemp؛ هرگز date-only/prefix-مشترک برای پاک‌سازی؛ entropy کافی برای collision-صفر:
PKG_ID="yehja-public-$(date -u +%Y%m%d-%H%M%S)-$(head -c 9 /dev/urandom | od -An -tx1 | tr -d ' \n')"
[[ "${PKG_ID}" =~ ^yehja-public-[0-9]{8}-[0-9]{6}-[0-9a-f]{18}$ ]] || { echo "FATAL: PKG_ID نامعمول"; exit 1; }
BACKUP_DUMP="${WORK_DIR}/${PKG_ID}.dump"
BACKUP_ENC="${STAGE_DIR}/${PKG_ID}.dump.age"
DEST_FINAL="${DEST_DIR}/${PKG_ID}"
for m in "${PKG_ID}.dump.age" "${PKG_ID}.dump.age.sha256" "${PKG_ID}.dump.sha256" "${PKG_ID}.window_start.txt" "${PKG_ID}.window_end.txt" "${PKG_ID}.manifest.txt"; do
  [ ! -e "${STAGE_DIR}/${m}" ] && [ ! -e "${DEST_FINAL}" ] || { echo "FATAL: مقصد/staging موجود است: ${m} — هیچ overwrite انجام نمی‌شود"; exit 1; }
done
# مقصد نهایی (حتی symlink شکسته) پیش‌چک — بررسی نهایی و واقعی در renameat2(NOREPLACE) انجام می‌شود (FIX 19):
[ ! -e "${DEST_FINAL}" ] && [ ! -L "${DEST_FINAL}" ] || { echo "FATAL: مقصد نهایی از قبل وجود دارد (file/dir/symlink — حتی شکسته) — هیچ overwrite"; exit 1; }

# v5.11 (FIX 02) — پنجرهٔ Backup: ثبت زمان/LSN قبل و بعد از dump (فقط خواندنی؛ هیچ نوشتنی روی Prod):
WAL_BEFORE=$(psql "${DB_PROD}" -Atc "SELECT now(), pg_current_wal_lsn()" | tr '|' ' ')
printf '%s\n' "window_start: ${WAL_BEFORE}" > "${STAGE_DIR}/${PKG_ID}.window_start.txt"

check_tmp_mount_identity "pre-plaintext-pg_dump"
pg_dump "${DB_PROD}" \
  --schema=public --format=custom --no-owner --no-privileges \
  -f "${BACKUP_DUMP}"

WAL_AFTER=$(psql "${DB_PROD}" -Atc "SELECT now(), pg_current_wal_lsn()" | tr '|' ' ')
printf '%s\n' "window_end:   ${WAL_AFTER}" > "${STAGE_DIR}/${PKG_ID}.window_end.txt"
# پنجرهٔ Backup = [wal_start, wal_end] + wall-clock؛ در گزارش H1 درج می‌شود؛ لبه‌ها با §۲.۴-ح هم‌تراز/نسبت داده می‌شوند.

sha256sum "${BACKUP_DUMP}" | awk '{print $1}' > "${STAGE_DIR}/${PKG_ID}.dump.sha256"   # فقط hash (بدون path) — یکپارچگی plaintext
age -p -o "${BACKUP_ENC}" "${BACKUP_DUMP}"                                 # age -p پس‌واژه را می‌پرسد؛ هرگز در فایل/لاگ/env ذخیره نمی‌شود
sha256sum "${BACKUP_ENC}"  | awk '{print $1}' > "${STAGE_DIR}/${PKG_ID}.dump.age.sha256" # فقط hash — یکپارچگی فایل رمزنگاری‌شده

# ===== v5.11 FIX 09 — مانیفست v2: دقیقاً ۵ رکورد داده (هرگز ۶)؛ filenameها قطعی از PKG_ID =====
MANIFEST="${STAGE_DIR}/${PKG_ID}.manifest.txt"
{
  echo "# package-format: yehja-backup-package-v2"
  echo "# package_id: ${PKG_ID}"
  echo "# created_utc: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
  for f in "${PKG_ID}.dump.age" "${PKG_ID}.dump.age.sha256" "${PKG_ID}.dump.sha256" "${PKG_ID}.window_start.txt" "${PKG_ID}.window_end.txt"; do
    printf '%s\t%s\t%s\n' "$f" "$(stat -c%s "${STAGE_DIR}/$f")" "$(sha256sum "${STAGE_DIR}/$f" | awk '{print $1}')"
  done
} > "${MANIFEST}"
# هش manifest پیش از انتقال:
MANIFEST_SHA_BEFORE="$(sha256sum "${MANIFEST}" | awk '{print $1}')"

# ===== v5.11 FIX 09 — اعتبارسنج ساختاری بسته (validate_package): هم pre-publish و هم post-publish اجرا می‌شود =====
validate_package() {   # $1 = مسیر دایرکتوری بسته | خروجی: فقط PASS یا چند FATAL + return 1
  local dir="$1" f size hash expect_name
  local -a members=("${PKG_ID}.dump.age" "${PKG_ID}.dump.age.sha256" "${PKG_ID}.dump.sha256" "${PKG_ID}.window_start.txt" "${PKG_ID}.window_end.txt")
  local mf="${dir}/${PKG_ID}.manifest.txt"
  # ۱) manifest موجود + regular file + عدم symlink:
  [ -e "${mf}" ] || { echo "FATAL(validate): manifest مفق است"; return 1; }
  [ -L "${mf}" ] && { echo "FATAL(validate): manifest symlink است"; return 1; }
  [ -f "${mf}" ] || { echo "FATAL(validate): manifest regular file نیست"; return 1; }
  [ -s "${mf}" ] || { echo "FATAL(validate): manifest خالی/صفر‌بایت است"; return 1; }
  # ۲) تجزیه: headerها با #؛ سپس دقیقاً ۵ رکورد داده؛ هیچ خط دیگری:
  local data_lines
  data_lines=$(grep -vc '^#' "${mf}" || true)
  [ "${data_lines}" -eq 5 ] || { echo "FATAL(validate): تعداد رکورد داده ≠ ۵ (است: ${data_lines})"; return 1; }
  grep -q '^# package-format: yehja-backup-package-v2' "${mf}" || { echo "FATAL(validate): header package-format مفقود"; return 1; }
  grep -q "^# package_id: ${PKG_ID}\$" "${mf}" || { echo "FATAL(validate): header package_id نامطابق"; return 1; }
  # ۳) هر رکورد دقیقاً سه ستون TAB — Parser مستقل روی خط خام (v5.13 FIX 07): IFS+read جداکننده‌های متوالی TAB را می‌بلعد؛ ممنوع:
  while IFS= read -r RAW_LINE || [ -n "${RAW_LINE}" ]; do
    [[ "${RAW_LINE}" == \#* ]] && continue
    case "${RAW_LINE}" in
      $'\t'*|*$'\t'|*$'\t\t'*) echo "FATAL(validate): TAB ابتدا/انتها/متوالی در رکورد: [${RAW_LINE}]"; return 1;;
    esac
    name="${RAW_LINE%%$'\t'*}"
    rest="${RAW_LINE#*$'\t'}"
    fsize="${rest%%$'\t'*}"
    fhash="${rest#*$'\t'}"
    case "${fhash}" in *$'\t'*) echo "FATAL(validate): بیش از دو TAB در رکورد: [${RAW_LINE}]"; return 1;; esac
    [[ -n "${name}" && -n "${fsize}" && -n "${fhash}" ]] || { echo "FATAL(validate): فیلد خالی در رکورد: [${RAW_LINE}]"; return 1; }
    [[ "${name}" != */* && "${name}" != *\\* && "${name}" != *..* ]] || { echo "FATAL(validate): path traversal: ${name}"; return 1; }
    [[ "${fsize}" =~ ^[0-9]+$ ]] || { echo "FATAL(validate): size دیجیت نیست (${name})"; return 1; }
    [ "${fsize}" -ge 1 ] && [ "${fsize}" -le 1099511627776 ] || { echo "FATAL(validate): size بیرون از محدوده (${name})"; return 1; }
    [[ "${fhash}" =~ ^[0-9a-f]{64}$ ]] || { echo "FATAL(validate): sha256 نامعتبر (${name})"; return 1; }
    [ "$(printf '%s\n' "${members[@]}" | grep -xc "${name}")" -eq 1 ] || { echo "FATAL(validate): نام خارج از مجموعه/تکراری: ${name}"; return 1; }
  done < "${mf}"
  # ۴) duplicate filename در خود manifest (Parser خام + sort/LC_ALL):
  [ "$(grep -v '^#' "${mf}" | awk -F'\t' 'NF!=3{exit 2}{print $1}' | LC_ALL=C sort | LC_ALL=C uniq -d | wc -l)" -eq 0 ] || { echo "FATAL(validate): رکورد Duplicate در manifest (یا رکورد با ستون‌های ≠۳)"; return 1; }
  # ۵) دقیقاً همان ۶ basename در دایرکتوری — نه بیشتر، نه کمتر؛ regular file، بدون symlink:
  [ "$(find "${dir}" -mindepth 1 -maxdepth 1 | wc -l)" -eq 6 ] || { echo "FATAL(validate): اعضای دایرکتوری ≠ ۶"; return 1; }
  for m in "${members[@]}" "${PKG_ID}.manifest.txt"; do
    [ -L "${dir}/${m}" ] && { echo "FATAL(validate): symlink عضو: ${m}"; return 1; }
    [ -f "${dir}/${m}" ] || { echo "FATAL(validate): عضو regular file نیست/مفق: ${m}"; return 1; }
  done
  # ۶) size + sha256 عضو‌به‌عضو برابر manifest (Parser خام):
  while IFS= read -r RAW_LINE || [ -n "${RAW_LINE}" ]; do
    [[ "${RAW_LINE}" == \#* ]] && continue
    name="${RAW_LINE%%$'\t'*}"
    rest="${RAW_LINE#*$'\t'}"
    fsize="${rest%%$'\t'*}"
    fhash="${rest#*$'\t'}"
    a_size=$(stat -c%s -- "${dir}/${name}"); a_hash=$(sha256sum "${dir}/${name}" | awk '{print $1}')
    [ "${a_size}" = "${fsize}" ] && [ "${a_hash}" = "${fhash}" ] || { echo "FATAL(validate): size/sha256 نامطابق: ${name}"; return 1; }
  done < "${mf}"
  echo "VALIDATE-PACKAGE: PASS (${PKG_ID})"
  return 0
}
# pre-publish (الزامی پیش از هر انتشار):
validate_package "${STAGE_DIR}" || { echo "FATAL: بستهٔ staging اعتبارسنجی نشد — هرگز منتشر نمی‌شود"; exit 1; }

# ===== v5.11 (FIX 19) — قفل انحصاری مقصد + انتشار اتمیک No-Replace (renameat2)؛ هرگز mv؛ هرگز fallback =====
if ! mkdir -- "${LOCK_DIR}" 2>/dev/null; then
  echo "FATAL: قفل مقصد ${LOCK_DIR} موجود است — یک Backup دیگر روی این مقصد فعال است (یا قفل کهنهٔ پس از crash باقی مانده؛ رجوع به §۲.۲-Incident). هیچ publish انجام نمی‌شود"; exit 1
fi
LOCK_ACQUIRED=1
LOCK_INODE="$(stat -c%i -- "${LOCK_DIR}")"
# pre-publish re-check زیر قفل (بستن پنجرهٔ TOCTOU پیش از rename):
[ ! -e "${DEST_FINAL}" ] && [ ! -L "${DEST_FINAL}" ] || { echo "FATAL: مقصد نهایی حین انتظار قفل ساخته شد — هیچ overwrite"; exit 1; }
# انتشار اتمیک no-replace: renameat2(RENAME_NOREPLACE) — مقصد (file/dir/symlink عادی/symlink شکسته) هرگز جایگزین نمی‌شود:
if ! renameat2_noreplace "${STAGE_DIR}" "${DEST_FINAL}"; then
  # rename ناموفق ⇒ STAGE_DIR این اجرا (فقط mktemp-derived خودمان) در trap پاک می‌شود؛ بسته‌های قدیمی دست نمی‌خورند؛ هیچ fallback کپی member-wise:
  echo "FATAL: انتشار اتمیک بسته (renameat2 NOREPLACE) شکست خورد — بسته هرگز کپی عضو‌به‌عضو نمی‌شود؛ STAGE این اجرا (فقط mktemp-derived خودمان) در trap حذف می‌شود؛ خطای errno در بالا چاپ شده است"; exit 1
fi
# ===== v5.13 (FIX 08-audit) + v5.14 FIX 08 — Durability پیش از Complete: fsync اعضا + دایرکتوری‌ها + قرنطینه در شکست =====
# renameat2(RENAME_NOREPLACE) فقط all-or-nothingبودن *نام* را تضمین می‌کند؛ دوام داده در برابر قطع برق/خاموشی سیستم را تضمین نمی‌کند.
# این بلوک پیش از هر «Complete» اعلام می‌کند: (۱) fsync هر ۶ عضو بسته (داده واقعی)؛ (۲) fsync دایرکتوری مقصدِ نهایی (ورودی dir را روی دیسک پایدار می‌کند)؛
# (۳) fsync دایرکتوری مقصد پیش از جای‌گذاری (nlink/name consistency)؛ (۴) اگر filesystem‌تان fsync را روی داده تضمین نمی‌کند (برخی شبکه‌ای/overlay) ⇒ fail-closed و ثبت؛
# (۵) پس از fsync، sha256 مانیفست دوباره بررسی می‌شود (post-publish hash re-verify)؛ (۶) هیچ ادعای durability بدون این مراحل مطرح نمی‌شود.
# (۷) v5.14 FIX 08: شکست fsync ⇒ بسته هرگز «بی‌علامت» رها نمی‌شود — نشانگر `.yehja-quarantine-fsync` داخل همان بستهٔ این اجرا نوشته می‌شود ⇒ هر اعتبارسنجی بعدی بسته (دقیقاً ۶ عضو) شکست می‌خورد ⇒ هیچ مصرفی ممکن نیست؛ «fsync syscall success» در H1 به‌عنوان «تضمین durability در سطح Provider» ثبت نمی‌شود.
if ! python3 - "${DEST_FINAL}" <<'PYF'
import os, sys
dest = sys.argv[1]
members = sorted(os.listdir(dest))
if len(members) != 6:
    print("FATAL: تعداد اعضای بسته ≠ ۶ پس از rename — Durability متوقف", file=sys.stderr); sys.exit(91)
for m in members:
    fd = os.open(os.path.join(dest, m), os.O_RDONLY | getattr(os, 'O_NOFOLLOW', 0))
    try:
        os.fsync(fd)
    finally:
        os.close(fd)
# fsync دایرکتوری‌ها: dest_final (هستهٔ persisted) و parent (ورودی dir در filesystem)
dirs = [dest, os.path.dirname(dest)]
for d in dirs:
    fd = os.open(d, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)
print("durability: fsync اعضا + دایرکتوری‌ها PASS شد")
PYF
then
  # v5.14 FIX 08 — بسته پس از شکست fsync هرگز «بی‌علامت» رها نمی‌شود: نشانگر INCOMPLETE/QUARANTINED داخل همان بستهٔ ما می‌نویسیم (مالکیت اثبات‌شدهٔ این اجراست؛ هیچ دایرکتوری دیگری دست‌نمی‌خورد):
  qmark="${DEST_FINAL}/.yehja-quarantine-fsync"
  if printf 'INCOMPLETE/QUARANTINED: fsync شکست خورد در %s\nبسته نباید مصرف/انتشار/کامل اعلام شود؛ حذف/تصمیم فقط با مالک.\nآرشیو ۶ عضو ممکن است روی شبکه/overlay هنوز persist نشده باشد.\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "${qmark}" 2>/dev/null && [ -f "${qmark}" ] && [ ! -L "${qmark}" ]; then
    echo "FATAL: Durability مرحله‌ای شکست خورد — بسته با نشانگر ${qmark} به‌صورت INCOMPLETE/QUARANTINED علامت‌گذاری شد؛ هرگز مصرف نکنید؛ تصمیم مالک لازم است (H1)"
  else
    echo "FATAL: Durability مرحله‌ای شکست خورد — نوشتن نشانگر قرنطینه نیز ناموفق بود — بسته هرگز نباید مصرف/کامل اعلام شود؛ مسیر: ${DEST_FINAL} — مالک باید شخصاً بسته را قرنطینه/حذف کند"
  fi
  echo "H1: durability_status=quarantine (fsync syscall failure) — هیچ‌وقت PASS؛ Provider-level durability تضمین‌نشده"
  exit 91
fi
# v5.14 FIX 08 — صراحت معنایی: «fsync syscall موفق» ≠ «تضمین durability در سطح Provider/Storage». یک نوشتن ممکن است با موفقیت از syscall برگردد اما barrier semantics شبکه/overlay/cloud روی برخی filesystemها (NFS/CIFS/overlayfs/شبکهٔ بلوک cloud) واقعاً داده را روی رسانهٔ پایدار persist نکند. بنابراین:
#  ۱) syscall success فقط «به‌نظر می‌رسد fsync شد» ثبت می‌شود — در گزارش H1 با عنوان دقیق «fsync syscall success (not a provider-level durability guarantee)».
#  ۲) سطح تضمین واقعی = محیط مقصد (local ext4/xfs با journalling + UPS = «بالا»؛ overlay/شبکه/cloud بدون barrier semantics = «نامشخص/Provider-dependent») — مالک باید برای filesystem T، سطح را صریح ثبت و تصمیم («قابل‌قبول برای drill»/«غیرقابل‌قبول») را در H1 امضا کند.
#  ۳) اگر مقصد filesystem شبکه‌ای/overlay است، fsync باورپذیر نیست مگر Provider صراحتاً barrier semantics بدهد؛ در آن صورت محیط T هرگز Full نیست — فقط Partial/Blocked.
echo "durability: fsync syscall success (Provider-level durability guarantee نیست؛ ثبت در گزارش H1 — سطح واقعی در تصمیم مالک)"
# پس از rename موفق، STAGE_DIR دیگر وجود ندارد؛ trap فقط WORK_DIR و قفل را مدیریت می‌کند:
FINAL_INODE="$(stat -c%i -- "${DEST_FINAL}")"
STAGE_DIR=""
# post-publish: اثبات اینکه دایرکتوری نهایی همان دایرکتوری staging ماست (inode برابر) — شرط هر حذفِ احتمالیِ بعدی:
[ "${FINAL_INODE}" = "${STAGE_INODE}" ] || { echo "FATAL: inode بستهٔ منتشرشده با staging برابر نیست — انتشار مورد تردید؛ بسته دست‌نخورده باقی ماند؛ گزارش کنید"; exit 1; }

# ===== post-publish: اعتبارسنجیِ دوبارهٔ بستهٔ نهایی + هش manifest (حذف فقط با اثبات مالکیت همین اجرا) =====
validate_package "${DEST_FINAL}" || {
  if [ "${FINAL_INODE}" = "${STAGE_INODE}" ]; then rm -rf -- "${DEST_FINAL}"; else echo "FATAL: مالکیت بستهٔ نهایی اثبات نشد — حذف نشد؛ دست نزنید"; fi
  echo "FATAL: بستهٔ نهایی پس از انتشار اعتبارسنجی نشد — Complete اعلام نشد"; exit 1; }
MANIFEST_SHA_AFTER="$(sha256sum "${DEST_FINAL}/${PKG_ID}.manifest.txt" | awk '{print $1}')"
[ "${MANIFEST_SHA_BEFORE}" = "${MANIFEST_SHA_AFTER}" ] || {
  if [ "${FINAL_INODE}" = "${STAGE_INODE}" ]; then rm -rf -- "${DEST_FINAL}"; fi
  echo "FATAL: sha256 مانیفست پس از انتشار تغییر کرد — بسته حذف شد/متوقف؛ Complete اعلام نشد"; exit 1; }
echo "OK: BACKUP PACKAGE COMPLETE — ${DEST_FINAL}"
echo "MANIFEST_SHA256=${MANIFEST_SHA_AFTER}"   # FIX 12: مالک این مقدار را در گزارش H1 (خارج از بسته) ثبت می‌کند؛ restore بدون EXPECTED_MANIFEST_SHA256 هرگز اجرا نمی‌شود
# خروجی نهایی: دایرکتوری ${DEST_FINAL}/ با دقیقاً ۶ عضو. plaintext هرگز از WORK_DIR خارج نشد (trap پاک می‌کند).
```
**قواعد نگهداری/حذف (v5.6؛ v5.10 FIX 08؛ v5.11 FIX 17/18/19):** `shred`/`rm` هیچ‌کدام «پاک‌شدن امن» روی SSD/CoW/Journaling/Snapshot را تضمین نمی‌کنند و این سند **هیچ** ادعای حذف امن از آن نوع ندارد؛ حذف امن واقعی فقط در لایهٔ رمزنگاری است (plaintext هرگز بیش‌از-لازم روی دیسک نمی‌ماند). نگهداری بسته (دایرکتوریٔ ۶‌عضوی **با هم** — جدا کردن اعضا ممنوع است) خارج از ریپازیتوری و در دایرکتوری اختصاصی Backup که این سند آن را بررسی خودکار کرده (§ بالا؛ خارج از Repository اثبات‌پذیر) است؛ حذف قطعی = نابودی دایرکتوری بستهٔ کامل. فایل plaintext هرگز از `${WORK_DIR}` خارج نمی‌شود. **Complete فقط وقتی مجاز است که validator برای بستهٔ نهایی PASS داده باشد؛ در غیر این صورت H1=«کامل» نیست و گزارش نهایی باید صریحاً آن را قید کند.** **v5.12 FIX 12:** validator فقط integrity را اثبات می‌کند؛ authenticity باند بسته به `MANIFEST_SHA256` ثبت‌شده در گزارش H1 متصل است — هر restore تطبیق آن را اجباری می‌کند؛ بسته‌ای که authenticity تأیید نشده باشد هرگز «كامل/مرجع» تلقی نمی‌شود، هرچند integrity آن PASS باشد. پاک‌سازیِ اجرا: دستکاری فقط داخل `STAGE_DIR`/`WORK_DIR` (هر دو mktemp-derived این اجرا) — هیچ glob/wildcard در هیچ صورت استفاده نمی‌شود؛ بسته‌های قدیمی هرگز لمس نمی‌شوند؛ حذف بستهٔ نهایی فقط با اثبات inode برای همان اجرا انجام می‌شود.
**B:** Dashboard Backups/PITR (اگر پلن پوشش می‌دهد). **C:** فقط با تأیید کتبی شما.

**§۲.۲-Incident — توقف ناگهانی/SIGKILL/خاموشی حین Backup (v5.11 FIX 18؛ Recovery Procedure):** `trap EXIT` فقط روی خروج عادی/خطا اجرا می‌شود؛ **در SIGKILL، panic کرنل یا قطعی برق تضمینی وجود ندارد.** پیامدهای ممکن و رویه: (۱) `yehja_backup.*` در `/tmp` ممکن است باقی بماند؛ (۲) `.backup-incoming.*` زیر مقصد ممکن است باقی بماند؛ (۳) `.yehja-backup.lock` (قفل مقصد) ممکن است باقی بماند؛ (۴) بستهٔ `.yehja-backup.lock` به‌تنهایی مالک هیچ مسیری نیست و فقط با تصمیم مالک برداشته می‌شود. رویهٔ recovery (همهٔ گام‌ها توسط مالک، فقط پس از بازرسی): الف) هیچ فایل/دایرکتوریِ باقیمانده‌ای را بدون بررسی اجرا نکنید؛ ب) `ls -la` روی `/tmp` برای `yehja_backup.*` و روی مقصد برای `.backup-incoming.*` و `.yehja-backup.lock`؛ ج) plaintext باقیمانده (اگر SIGKILL حین pg_dump رخ داده باشد) با رمز age محافظت نشده روی دیسک است ⇒ آن را با `shred -u` یا ارائهٔ امنِ همان دایرکتوری حذف کنید و **این را به‌عنوان Incident ثبت کنید** (Backup باید از صفر ساخته شود)؛ د) staging نیمه‌کاره (`.backup-incoming.*`) هرگز منتشر نمی‌شود — حذف آن با تصمیم مالک و فقط پس از اطمینان که هیچ اجرایی روی آن نیست؛ هـ) قفل کهنه فقط وقتی حذف می‌شود که مالک مطمئن باشد هیچ Backup در حال اجرا نیست؛ با `stat` مالک/mtime بررسی کنید؛ و) هیچ بستهٔ نیم‌کاره‌ای «تعمیر» نمی‌شود؛ Backup همیشه از صفر؛ ز) اگر plaintext ممکن است به خارج از WORK_DIR نشت کرده باشد، مقصد Drill/Prod و لاگ‌ها بررسی شوند و تصمیم مالک (شامل چرخش credential در صورت لزوم) ثبت گردد. هیچ‌کدام از این گام‌ها بدون مالک انجام نمی‌شود و این سند هیچ «حذف خودکار residue»ای ادعا نمی‌کند.

**Manifest v2 — فرمت و اعتبارسنجی (دقیق؛ v5.10 FIX 09؛ v5.11 FIX 19 NOREPLACE):**
- قالب خطا: `name<TAB>size_bytes<TAB>sha256_hex` — دقیقاً سه ستون؛ header با `#`؛ **دقیقاً ۵ رکورد داده** (پنج عضو به‌جز خودِ manifest).
- نام‌ها قطعی و مشتق از `PKG_ID`: `<PKG_ID>.dump.age`, `<PKG_ID>.dump.age.sha256`, `<PKG_ID>.dump.sha256`, `<PKG_ID>.window_start.txt`, `<PKG_ID>.window_end.txt` — هیچ نام دیگری پذیرفته نمی‌شود.
- بررسی‌های اجباری (هم pre-publish و هم post-publish): تعداد رکورد داده = ۵؛ بدون duplicate؛ نام‌ها دقیقاً مجموعه‑انتظاری؛ بدون `/`، `\`، `..`، بدون absolute path؛ size دیجیتال ∈ [۱, ۱۰۹۹۵۱۱۶۲۷۷۷۶]؛ sha256 = `^[0-9a-f]{64}$`؛ هر عضو وجود دارد و `-f` و **نه symlink**؛ size و sha256 عضو‌به‌عضو برابر؛ **کل دایرکتوری دقیقاً ۶ عضو** (نه بیشتر، نه کمتر)؛ sha256 مانیفست قبل و بعد انتقال برابر؛ در هر عدم‌تطابق ⇒ بسته حذف (فقط این اجرای خود، با اثبات ownership چون mktemp-derived است) و `FATAL` — هرگز «Complete».
- Member 6 (manifest) توسط خودش verify نمی‌شود (منبع checksum است) — sha256 آن فقط چاپ/ثبت در گزارش H1 می‌شود (خارج از بسته؛ ذخیره نمی‌شود).
- **Authenticity ≠ Integrity (v5.12 FIX 12):** validator این سند فقط **درستی داخلی** بسته را می‌سنجد (self-consistent). **Authenticity** این است که sha256 مانیفست با مقدارِ ثبت‌شده در **گزارش H1 مرحلهٔ publish** (یا مرجع امن خارج از بسته که مالک تعیین می‌کند) تطبیق داده شود. ابزار `MANIFEST_SHA256=` در خروجی backup چاپ می‌کند؛ مالک آن را همان‌جا ثبت می‌کند. Restore بدون `EXPECTED_MANIFEST_SHA256` (۶۴ hex؛ ورودی صریح الزامی گیت ۰) **هرگز اجرا نمی‌شود**؛ عدم‌تطبیق ⇒ metadata پنجرهٔ Backup (window_start/end) غیرقابل‌اعتماد است ⇒ fail-closed پیش از هر decrypt. این تطبیق **هیچ کلید/Secret**ای در بسته قرار نمی‌دهد (ستون فقط sha256 دو فایل و نام فایل‌هاست).
- Artifact attribution (`attribution_*.tsv`, §۲.۴-ح بند ۵) مربوط به Attribution است و **جزو این ۶ عضو نیست**.
- هیچ عضوی «اختیاری» نیست؛ هیچ overwrite / rename / resume وجود ندارد؛ هر مشکل ⇒ بستهٔ همان اجرا حذف و ساخت مجدد از صفر (هرگز «restore از بستهٔ ناقص»).
- **انتشار اتمیک No-Replace (v5.11 FIX 19؛ v5.12 FIX 01 — پیاده‌سازی واقعی؛ v5.13 FIX 08-audit — Durability):** دایرکتوری STAGE (داخل فایل‌سیستم مقصد) با **libc `renameat2(RENAME_NOREPLACE)` از طریق `ctypes`** (AT_FDCWD در هر دو سمت؛ `RENAME_NOREPLACE=1`) به نام نهایی جابه‌جا می‌شود؛ بلافاصله پس از rename و **پیش از** «Complete»، `fsync` هر ۶ عضو + دایرکتوری مقصد + دایرکتوری والد انجام و سپس sha256 مانیفست دوباره بررسی می‌شود (fail-closed در هر شکست)؛ اتمیک بودن rename به‌تنهایی هرگز دوام پس از قطع برق را تضمین نمی‌کند — این سند هیچ ادعای durability بدون این مراحل نمی‌کند و تضمین نهایی با خود Storage Provider (bat/UPS/barrier semantics) است که مالک آن را می‌سنجد — اتمیک و all-or-nothing؛ مقصد موجود (file/dir/symlink عادی/symlink شکسته) هرگز جایگزین نمی‌شود؛ `os.renameat2`/`os.replace`/`shutil.move`/`mv` در این سند هیچ نقشی ندارند. پیش از آن، قفل انحصاری `.yehja-backup.lock` (mkdir اتمیک) گرفته می‌شود و pre-publish re-check زیر قفل انجام می‌شود (بستن TOCTOU). نبود/شکست `renameat2` در libc یا پشتیبانی‌نکردن filesystem ⇒ **fail-closed؛ هیچ fallback کپی member-wise و هیچ `mv` معمولی** وجود ندارد؛ STAGE این اجرا (و فقط آن) پاک می‌شود؛ بسته از صفر ساخته می‌شود. **Probe واقعی (FIX 01)** پیش از هر dump روی همان filesystem مقصد اجرا و نتیجهٔ آن (mode موفقیت + EEXIST) در گزارش ثبت می‌شود. کدهای خطای نگاشت‌شده: EEXIST (destination exists — محافظت اصلی)، ENOSYS (kernel بدون renameat2)، EINVAL (flag/پیاده‌سازی نامعتبر)، EXDEV (ناسازگاری filesystem — با STAGE-inside-DEST نباید رخ دهد؛ هر رخداد ⇒ FATAL)، ENOENT/EACCES/ENOTDIR (خطای مسیر/مجوز). حذف بستهٔ نهایی پس از انتشار فقط وقتی انجام می‌شود که inode آن دقیقاً با STAGE_INODE این اجرا برابر باشد (اثبات مالکیت)؛ در غیر این صورت بسته دست‌نخورده می‌ماند و مالک تصمیم می‌گیرد. «mv بین دو filesystem» در این طراحی ناممکن است چون STAGE داخل مقصد ساخته می‌شود (EXDEV رخ نمی‌دهد)؛ هر ناسازگاری filesystem ⇒ FATAL.

### ۲.۳ Restore Drill — **صرفاً روی محیط دورریختنی** (`yehja-restore-drill-<date>`؛ حذف T پس از drill جزو همان تأیید) — **v5.11 FIX 20: یک جریان اجرایی واحد**
**v5.9 (FIX 01) — Local/Supabase Connection Guard: دو گارد — دو جهان، مستقل:** گارد **Prod** (برای snapshotهای read-only؛ پیش از هر Backup/Snapshot) و گارد **Drill** (پیش از هر Decrypt/Restore) **کاملاً مستقل** هستند و هیچکدام به دیگری وابسته نیست. ورودی دقیقاً یک دایرکتوری بستهٔ کامل است (`$2`)؛ رشتهٔ اتصال Drill فقط از گیت ۲ و از ورودی صریح شما ساخته می‌شود (هرگز از `PGHOST`/`PGSERVICE`/متغیرهای محیطی). **مسیر Local و مسیر Supabase کاملاً جدا و صریح‌اند:** `SSL_ROOTCERT` **فقط برای Supabase الزامی** است؛ Local آن را لازم ندارد. Local **قبل از هر چیز** وجود دیتابیس را از **کاتالوگ سرور** (`pg_database` روی maintenance DB، اتصال loopback) بررسی می‌کند؛ **ساخت دیتابیس فقط پس از تأیید کتبی شما** و فقط با `DRILL_CREATE_DB=1` انجام می‌شود (`createdb` در صورت وجود خودش خطا می‌دهد — محافظت دوگانه)؛ **دیتابیس موجود هرگز خودکار حذف یا بازسازی نمی‌شود**؛ fingerprint و canary **پس از** ساخت/پس از اتصال انجام می‌شوند. هیچ Decrypt/Restore پیش از PASS موفق انجام نمی‌شود. **احراز هویت Local = اتصال loopback + پورت صریح + کاتالوگ سرور (روش احراز کارگزار محلی شما — trust/peer/password — همان‌طور که خودتان تنظیم کرده‌اید)؛ هیچ رمزی داخل این سند نیست و فقط شما آن را وارد می‌کنید. هیچ پارامتر auth از env مبهم نمی‌آید.** هیچ فایل واقعی تاکنون ساخته/بازیابی نشده است.

**v5.11 (FIX 20) — قرارداد «یک جریان اجرایی واحد» (صریح و غیرقابل‌ابهام):** تمام مراحل — گیت ۰ (ورودی) → گیت ۱ (اعتبارسنجی بسته) → مسیر Local/Supabase → گیت F (fingerprint) → گیت C (canary) → **گیت C2 (احراز تازگی مقصد — FIX 21)** → گیت ۴ (decrypt + plaintext hash + TOC) → نصب/راستی‌آزمایی extensionها (FIX 23) → **pg_restore با `--exit-on-error --single-transaction` (FIX 22)** → اعتبارسنجی پس از restore (گیت P) → پاک‌سازی نهایی — **در یک اسکریپت واحد (بلوک زیر) زندگی می‌کنند.** هیچ متغیر میان بلوک‌های مستقل فرض نمی‌شود (`DRILL_TMP`، `DB_DRILL`، `PKG_ID` و… فقط داخل همین اسکریپت معنا دارند). اگر مالک بخواهد آن را اجرا کند، باید **دقیقاً همین بلوک** را در یک فایل (مثلاً `restore_drill.sh`) با مجوز ۷۰۰ قرار دهد و همان فایل را صدا بزند؛ اجرا به‌صورت «بلوک‌های جدا از روی این سند» پشتیبانی نمی‌شود و پشتیبانی هم نخواهد شد. `trap EXIT` صرفاً پشتوانهٔ پاک‌سازی `DRILL_TMP` است و **پیش از پایان restore نهایی پاک‌سازی انجام نمی‌شود** (پاک‌سازی صریح در پایان اسکریپت؛ trap فقط برای مسیرهای خطای میانه). هر بلوک مستقل باقی‌مانده در این سند (مثلاً گارد Prod که عمداً مستقل است) `set -euo pipefail` دارد و به متغیرهای این اسکریپت وابسته نیست.

**آمادهٔ مشترک (هر دو مسیر) — v5.9 Connection Guard (FIX 01):** گارد صرفاً به `PGHOST`/`PGSERVICE`/`inet_server_addr()` یا هرگونه تطبیق substring روی IP متکی نیست. **چرا IP شناسهٔ پروژه نیست (صریح):** (۱) پروژه‌های Supabase پشت connection pooler/PgBouncer و IPv4/IPv6 dual-stack سرو می‌شوند؛ IPهای آن‌ها ثابت نیستند و بین پروژه‌ها مشترک/قابل‌تغییرند؛ (۲) `inet_server_addr()` فقط آدرسِ محلیِ همین اتصال را می‌دهد — نه ref پروژه را؛ دو پروژهٔ متفاوت می‌توانند از یک pooler دیده شوند؛ (۳) TLS certificate Supabase برای `*.supabase.co` صادر می‌شود — hostname verification است که ref را به endpoint bind می‌کند؛ نه IP؛ بنابراین **هیچ تصمیم امنیتی بر پایهٔ IP گرفته نمی‌شود**؛ IP فقط در گزارش H1 به‌عنوان «اطلاعات مشاهده‌شده» ثبت می‌شود.

**روش احراز هویت قابل‌اتکا (fail-closed):** هویت مقصد = تطبیقِ همزمانِ (الف) **ورودی صریح owner** (`PROD_REF` ثابتِ این سند برای Prod؛ `DRILL_REF`/پورت صریح برای Drill)، (ب) **endpoint مورد انتظار** که *از همان ورودی مشتق می‌شود* (`db.<ref>.supabase.co:5432`؛ یا `127.0.0.1:<port>` برای local)، (ج) **TLS `verify-full`** — **فقط مسیر Supabase** — با root.crt صادرشده برای `*.supabase.co` (در نبود root.crt ⇒ `FATAL` و توقف؛ `sslmode=require` به‌تنهایی اِعتماد endpoint را اثبات نمی‌کند)؛ **مسیر Local**: اتصال loopback + پورت صریح + **کاتالوگ سرور** (`pg_database`) — بدون وابستگی به TLS، (د) **fingerprint زندهٔ سرور** (`current_database()`، `session_user`، `version()`، `server_version_num`، `pg_is_in_recovery()`)، (هـ) **canary read-only**: Prod ⇒ جدول‌های اپلیکیشن (`yehja_orders`/`yehja_users`/`yehja_products`) باید **وجود داشته باشند** (count=3)؛ Drill تازه‌ساخت ⇒ باید **وجود نداشته باشند** (count=0)، (و) **Fresh Destination Attestation (v5.11 FIX 21 — گیت C2):** نه‌تنها آن سه جدول بلکه **هیچ شیء غیرسیستمی در schema `public`** نباید وجود داشته باشد (تعریف دقیق و allowlist در §۲.۳-د). **اگر هر کدام از (الف)–(و) تأیید نشود یا قابل‌راستی‌آزمایی نباشد ⇒ توقف؛ هیچ decrypt/restore/snapshot/backup انجام نمی‌شود.**

هیچ decrypt/restore پیش از عبور تمام گیت‌های زیر اجرا نمی‌شود؛ هر عدم‌تطابق ⇒ `exit 1` و توقف قطعی:

```bash
#!/usr/bin/env bash
# ================= restore_drill.sh — جریان واحد v5.12 (FIX 03/09/10/11/12 + v5.11 FIX 20/21/22/23) =================
# اجرا: bash restore_drill.sh local|supabase مسیر-دایرکتوری-بسته [local: port] [local: dbname | supabase: DRILL_REF]
# مثال: bash restore_drill.sh local  /secure/yehja-backups/yehja-public-20261208-120000-abcdef1234567890ab 55433 yehja_drill_local
# مثال: bash restore_drill.sh supabase /secure/yehja-backups/yehja-public-20261208-120000-abcdef1234567890ab abcdefgh1234567890ij
# الزامی (FIX 12): EXPECTED_MANIFEST_SHA256 = sha256 مانیفستِ ثبت‌شده در گزارش H1 publish (خارج از بسته) — بدون تطبیق، هیچ decrypt اجرا نمی‌شود.
# الزامی (FIX 11، فقط local): YK_INSTANCE_ID = شناسهٔ مستقل Instance دورریختنی (مثال: drill-20261208-a1b2c3) — loopback به‌تنهایی هویت سرور نیست.
set -euo pipefail
while IFS='=' read -r __name __rest; do
  case "${__name}" in
    PGPASSFILE) : ;;    # allowlist: احراز هویت مالک (PGPASSFILE) — تنها ورودی libpq مجاز
    SSL_ROOTCERT) : ;;  # allowlist: متغیر خودِ پلن (libpq آن را نمی‌خواند؛ conninfo صریحاً می‌خواند)
    PG*|pg*) unset "${__name}" ;;   # v5.15 FIX 05 — همهٔ متغیرهای libpq (شناخته‌شده یا آینده) قطع می‌شوند؛ PGPASSWORD/PGSERVICEFILE/PGSSLCERT/PGSSLCERTMODE/PGSSLCOMPRESSION/PGSSLCRL/PGSSLCRLDIR/PGCLIENTENCODING و هرچه libpq اضافه کند
  esac
done < <(env)
unset __name __rest   # v5.15 FIX 05 — allowlist libpq یکسان در هر ۱۰ بلوک: تنها PGPASSFILE + SSL_ROOTCERT می‌مانند؛ بقیهٔ PG*/pg* قطع‌اند
umask 077
export HISTFILE=/dev/null
for cmd in psql pg_restore age sha256sum mktemp stat awk cat chmod rm find sort wc cut uniq grep basename realpath tr createdb findmnt head lsblk date sync; do
  command -v "${cmd}" >/dev/null 2>&1 || { echo "FATAL: وابستگی موجود نیست: ${cmd} — پیش از هر تغییر وضعیت توقف"; exit 1; }
done
command -v dmsetup >/dev/null 2>&1 || echo "note: dmsetup موجود نیست — اثبات سطح ۲ (dm-crypt بدون LUKS) برای TMP ممکن نیست؛ آن مسیر fail-closed می‌شود (crypto_LUKS FSTYPE همچنان مستقل اثبات‌شدنی است)؛ نصب اختیاری با تأیید مالک"

# ===== v5.15 FIX 03 — registry بادوام FAILED/TAINTED (جدا از temporary workspace) — پیش از هر Mutation الزامی است =====
# مسیر مطلق روی filesystem بادوام (persistent)؛ مالکیت شما؛ مجوز ۷۰۰/۷۵۰؛ هرگز زیر TMPDIR/YK_TMPDIR/tmp؛ هرگز symlink.
YK_TAINT_REGISTRY="${YK_TAINT_REGISTRY:?YK_TAINT_REGISTRY لازم است — مسیر مطلق دایرکتوری بادوام (persistent FS؛ نه /tmp و نه TMPDIR) برای ثبت مقاصد FAILED/TAINTED}"
case "${YK_TAINT_REGISTRY}" in /*) : ;; *) echo "FATAL: YK_TAINT_REGISTRY باید مسیر مطلق باشد"; exit 1;; esac
[ -d "${YK_TAINT_REGISTRY}" ] && [ ! -L "${YK_TAINT_REGISTRY}" ] || { echo "FATAL: YK_TAINT_REGISTRY دایرکتوری معتبر نیست یا symlink است: ${YK_TAINT_REGISTRY}"; exit 1; }
[ "$(stat -c%u -- "${YK_TAINT_REGISTRY}")" = "$(id -u)" ] || { echo "FATAL: مالک YK_TAINT_REGISTRY شما نیست"; exit 1; }
_YK_TM=${YK_TMPDIR:-${TMPDIR:-}}
if [ -n "${_YK_TM}" ]; then
  case "${YK_TAINT_REGISTRY}" in "${_YK_TM}"*) echo "FATAL: YK_TAINT_REGISTRY نباید زیر TMPDIR/YK_TMPDIR باشد — registry باید پس از Restart نیز باقی بماند"; exit 1;; esac
fi
case "${YK_TAINT_REGISTRY}" in /tmp|/var/tmp|/dev/shm|/run*) echo "FATAL: YK_TAINT_REGISTRY روی filesystem فرار/موقت پذیرفته نیست: ${YK_TAINT_REGISTRY}"; exit 1;; esac
_reg_mode=$(stat -c%a -- "${YK_TAINT_REGISTRY}")
case "${_reg_mode}" in 700|750) : ;; *) echo "FATAL: مجوز YK_TAINT_REGISTRY باید ۷۰۰/۷۵۰ باشد (یافت شد: ${_reg_mode})"; exit 1;; esac
unset _YK_TM _reg_mode

# ===== گیت ۰ — ورودی‌ها صریح‌اند (هیچ استخراج از env مبهم نیست) =====
DRILL_MODE="${1:?local|supabase — صریحاً الزامی است}"          # local یا supabase
BACKUP_PKG_DIR="${2:?مسیر دقیق دایرکتوری بستهٔ پشتیبان الزامی است}" # بستهٔ کامل، نه .age جدا؛ هیچ glob
case "${DRILL_MODE}" in local) ;; supabase) ;; *) echo "FATAL: DRILL_MODE باید local یا supabase باشد"; exit 1;; esac
# ===== گیت ۰-ب (v5.12 FIX 12) — authenticity: sha256 مانیفست از مرجع خارج از بسته (گزارش H1 publish) =====
EXPECTED_MANIFEST_SHA256="${EXPECTED_MANIFEST_SHA256:?sha256 مانیفستِ بسته را از گزارش H1 publish (خارج از بسته) بگیرید — بدون تطبیق، metadata پنجرهٔ Backup هرگز قابل‌اعتماد تلقی نمی‌شود}"
[[ "${EXPECTED_MANIFEST_SHA256}" =~ ^[0-9a-f]{64}$ ]] || { echo "FATAL: EXPECTED_MANIFEST_SHA256 نامعتبر است (۶۴ hex لازم است)"; exit 1; }
PKG_BASE="$(basename "${BACKUP_PKG_DIR%/}")"
[[ "${PKG_BASE}" =~ ^yehja-public-[0-9]{8}-[0-9]{6}-[0-9a-f]{18}$ ]] || { echo "FATAL: نام بسته نامعمول: ${PKG_BASE}"; exit 1; }

# ===== گیت ۱ — اعتبارسنجی بستهٔ کامل (v5.10 FIX 10؛ v5.11 FIX 20؛ v5.12 FIX 12 — authenticity پیش از هر چیز) =====
# عینِ validate_package در §۲.۲ (v2) — fail-closed در هر عدم‌تطابق؛ manifest دقیقاً مناسب PKG_BASE:
PKG_ID="${PKG_BASE}"
# FIX 12: تطبیق sha256 مانیفست با مقدار خارج از بسته (گزارش H1 publish) — پیش از validate؛ بدون تطبیق ⇒ توقف:
ACTUAL_MANIFEST_SHA256="$(sha256sum "${BACKUP_PKG_DIR}/${PKG_ID}.manifest.txt" | awk '{print $1}')"
[ "${ACTUAL_MANIFEST_SHA256}" = "${EXPECTED_MANIFEST_SHA256}" ] \
  || { echo "FATAL(authenticity): sha256 مانیفست با EXPECTED_MANIFEST_SHA256 تطبیق نمی‌کند — metadata پنجرهٔ Backup غیرقابل‌اعتماد است؛ هیچ decrypt انجام نمی‌شود"; exit 1; }
echo "guard: authenticity PASS (manifest sha256 تطبیق شد)"
# v5.14 FIX 07 — Restore-path parser دقیقاً همان Parser خام Backup است (سیاست و منطق یکسان؛ Backup≡Restore): ستون‌ها روی خط خام بررسی می‌شوند؛ هیچ «reconstruction-based» اثباتی (printf+بازسازی از مقادیر خوانده‌شده) وجود ندارد؛ authenticity همچنان به EXPECTED_MANIFEST_SHA256 بیرون از بسته bound است
validate_package() {
  local dir="$1" RAW_LINE name rest fsize fhash
  local -a members=("${PKG_ID}.dump.age" "${PKG_ID}.dump.age.sha256" "${PKG_ID}.dump.sha256" "${PKG_ID}.window_start.txt" "${PKG_ID}.window_end.txt")
  local mf="${dir}/${PKG_ID}.manifest.txt"
  # ۱) manifest موجود + regular file + عدم symlink:
  [ -e "${mf}" ] || { echo "FATAL(validate): manifest مفق است"; return 1; }
  [ -L "${mf}" ] && { echo "FATAL(validate): manifest symlink است"; return 1; }
  [ -f "${mf}" ] || { echo "FATAL(validate): manifest regular file نیست"; return 1; }
  [ -s "${mf}" ] || { echo "FATAL(validate): manifest خالی است"; return 1; }
  # ۲) دقیقاً ۵ رکورد داده؛ هر خطی غیر از # به همین شکل رد می‌شود:
  local data_lines
  data_lines=$(grep -vc '^#' "${mf}" || true)
  [ "${data_lines}" -eq 5 ] || { echo "FATAL(validate): رکورد داده ≠ ۵ (است: ${data_lines})"; return 1; }
  grep -q '^# package-format: yehja-backup-package-v2' "${mf}" || { echo "FATAL(validate): package-format ناموجود"; return 1; }
  grep -q "^# package_id: ${PKG_ID}\$" "${mf}" || { echo "FATAL(validate): package_id نامطابق"; return 1; }
  # ۳) Parser خام (v5.14 FIX 07): leading/trailing/double TAB ⇒ FATAL؛ بیش از دو TAB ⇒ FATAL؛ فیلد خالی ⇒ FATAL؛ شمارش ستون‌ها روی خودِ خط خام بررسی می‌شود:
  while IFS= read -r RAW_LINE || [ -n "${RAW_LINE}" ]; do
    [[ "${RAW_LINE}" == \#* ]] && continue
    case "${RAW_LINE}" in
      $'\t'*|*$'\t'|*$'\t\t'*) echo "FATAL(validate): TAB ابتدا/انتها/متوالی در رکورد: [${RAW_LINE}]"; return 1;;
    esac
    name="${RAW_LINE%%$'\t'*}"
    rest="${RAW_LINE#*$'\t'}"
    fsize="${rest%%$'\t'*}"
    fhash="${rest#*$'\t'}"
    case "${fhash}" in *$'\t'*) echo "FATAL(validate): بیش از دو TAB در رکورد: [${RAW_LINE}]"; return 1;; esac
    [[ -n "${name}" && -n "${fsize}" && -n "${fhash}" ]] || { echo "FATAL(validate): فیلد خالی در رکورد: [${RAW_LINE}]"; return 1; }
    [[ "${name}" =~ ^[a-z0-9.-]+$ ]] || { echo "FATAL(validate): filename نامعمول: ${name}"; return 1; }
    [[ "${name}" != */* && "${name}" != *\\* && "${name}" != *..* ]] || { echo "FATAL(validate): path traversal: ${name}"; return 1; }
    [[ "${fsize}" =~ ^[0-9]+$ ]] || { echo "FATAL(validate): size دیجیت نیست (${name})"; return 1; }
    [ "${fsize}" -ge 1 ] && [ "${fsize}" -le 1099511627776 ] || { echo "FATAL(validate): size بیرون از محدوده (${name})"; return 1; }
    [[ "${fhash}" =~ ^[0-9a-f]{64}$ ]] || { echo "FATAL(validate): sha256 نامعتبر (${name})"; return 1; }
    [ "$(printf '%s\n' "${members[@]}" | grep -xc "${name}")" -eq 1 ] || { echo "FATAL(validate): نام خارج از مجموعه/تکراری: ${name}"; return 1; }
  done < "${mf}"
  # ۴) duplicate filename (Parser خام + sort/LC_ALL):
  [ "$(grep -v '^#' "${mf}" | awk -F'\t' 'NF!=3{exit 2}{print $1}' | LC_ALL=C sort | LC_ALL=C uniq -d | wc -l)" -eq 0 ] || { echo "FATAL(validate): رکورد Duplicate در manifest (یا رکورد با ستون‌های ≠۳)"; return 1; }
  # ۵) دقیقاً ۶ عضو؛ regular file، بدون symlink:
  [ "$(find "${dir}" -mindepth 1 -maxdepth 1 | wc -l)" -eq 6 ] || { echo "FATAL(validate): اعضای بسته ≠ ۶ (${dir})"; return 1; }
  for m in "${members[@]}" "${PKG_ID}.manifest.txt"; do
    [ -L "${dir}/${m}" ] && { echo "FATAL(validate): symlink عضو: ${m}"; return 1; }
    [ -f "${dir}/${m}" ] || { echo "FATAL(validate): عضو مفق/نامعتبر: ${m}"; return 1; }
  done
  # ۶) size + sha256 عضو‌به‌عضو برابر manifest (Parser خام دوباره برای هم‌راستایی کامل):
  while IFS= read -r RAW_LINE || [ -n "${RAW_LINE}" ]; do
    [[ "${RAW_LINE}" == \#* ]] && continue
    name="${RAW_LINE%%$'\t'*}"
    rest="${RAW_LINE#*$'\t'}"
    fsize="${rest%%$'\t'*}"
    fhash="${rest#*$'\t'}"
    a_size=$(stat -c%s -- "${dir}/${name}"); a_hash=$(sha256sum "${dir}/${name}" | awk '{print $1}')
    [ "${a_size}" = "${fsize}" ] && [ "${a_hash}" = "${fhash}" ] || { echo "FATAL(validate): size/sha256 نامطابق: ${name}"; return 1; }
  done < "${mf}"
  echo "VALIDATE-PACKAGE: PASS (${PKG_ID})"
  return 0
}
validate_package "${BACKUP_PKG_DIR}" || { echo "FATAL: بسته اعتبارسنجی نشد — decrypt هرگز اجرا نمی‌شود"; exit 1; }
# اگر گارد تا اینجا PASS شد، انواع artifact برای restore اسمشان قطعی است:
BACKUP_ENC="${BACKUP_PKG_DIR}/${PKG_ID}.dump.age"
PLAIN_SHA_FILE="${BACKUP_PKG_DIR}/${PKG_ID}.dump.sha256"
# هش رمزنگاری‌شده دوباره صریحاً با عضو بسته تطبیق داده می‌شود (redundant؛ دفاع در برابر race):
[ "$(cat "${BACKUP_PKG_DIR}/${PKG_ID}.dump.age.sha256")" = "$(sha256sum "${BACKUP_ENC}" | awk '{print $1}')" ] \
  || { echo "FATAL: encrypted-file hash mismatch — decrypt اجرا نمی‌شود"; exit 1; }

# ===== v5.15 FIX 03/04 — State Machine سراسری FAILED/TAINTED؛ **پیش از هر Mutation نصب می‌شود** (PRE_MUTATION → MUTATION_STARTED → RESTORE_COMPLETE | FAILED_TAINTED) =====
# v5.15: تمام state variables + تابع ثبت + EXIT-trap دقیقاً همین‌جا (پیش از هر createdb/Mutation) نصب می‌شوند؛
#   هر خروج غیرصفر پس از اولین Mutation موفق — حتی set -e/exit توکار پیش از این گیت‌ها — را EXIT-trap می‌گیرد (پوشش سراسری واقعی).
# v5.15: marker اکنون دو-نیمه‌ای است: (۱) run-local در TMP_REAL این اجرا؛ (۲) registry بادوام YK_TAINT_REGISTRY (جدا از temporary workspace؛ بقای پس از Restart).
#   شکست ثبت در هر نیمه ⇒ FATAL 91 و هرگز «ثبت شد» چاپ نمی‌کند مگر write واقعی (noclobber + PID-یکتا + -L رد + فsync + read-back) موفق بوده باشد.
MUTATION_LATCH=0
RESTORE_COMPLETE=0
TAINTED_RECORDED=0
DRILL_TMP=""
mark_destination_tainted() {  # $1 = reason；فقط اگر latch فعال باشد معنا دارد؛ هیچ‌وقت «ثبت شد» چاپ نمی‌کند مگر write واقعاً موفق بوده باشد
  local reason="$1" mark reg_id reg_file
  [ "${MUTATION_LATCH}" = "1" ] || { echo "note: شکست پیش از اولین Mutation — مقصد TAINTED نیست (دلیل: ${reason})"; return 0; }
  [ "${TAINTED_RECORDED}" = "1" ] && return 0
  mark="${TMP_REAL:-${YK_TMPDIR:-${TMPDIR:-}}}/yehja_tainted_${DRILL_MODE:-unknown}_$(date -u +%Y%m%dT%H%M%SZ)_$$.txt"
  # ---- (۱) نیمهٔ run-local: زیر مسیر کنترل‌شدهٔ این اجرا؛ هیچ fallback خاموش به /tmp ----
  if [ -z "${TMP_REAL:-${YK_TMPDIR:-${TMPDIR:-}}}" ] || [ ! -d "${TMP_REAL:-${YK_TMPDIR:-${TMPDIR:-}}}" ] || [ ! -w "${TMP_REAL:-${YK_TMPDIR:-${TMPDIR:-}}}" ]; then
    echo "FATAL: مسیر موقت کنترل‌شده برای ثبت FAILED/TAINTED در دسترس نیست (YK_TMPDIR/TMPDIR) — مقصد آلوده است؛ ثبت نشد؛ هرگز reuse نکنید"; exit 91
  fi
  if [ -L "${mark}" ]; then
    echo "FATAL: مسیر marker TAINTED یک symlink است: ${mark} — ثبت نشد؛ هرگز این را «ثبت‌شده» تلقی نکنید"; exit 91
  fi
  if ! ( set -o noclobber; umask 077; printf 'FAILED/TAINTED: reason=%s; db=%s; mode=%s; ts=%s\n' "${reason}" "${DRILL_DB:-postgres}" "${DRILL_MODE:-?}" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "${mark}" ) 2>/dev/null; then
    echo "FATAL: ثبت marker FAILED/TAINTED شکست خورد — مقصد آلوده است ولی ثبت نشد؛ این خروجی را به مالک تحویل دهید؛ هرگز reuse نکنید"; exit 91
  fi
  if [ ! -f "${mark}" ] || [ -L "${mark}" ] || [ ! -s "${mark}" ]; then
    echo "FATAL: marker FAILED/TAINTED ساخته نشد/symlink/خالی است — ثبت تأیید نشد؛ هرگز reuse نکنید"; exit 91
  fi
  # ---- (۲) نیمهٔ بادوام (registry): جدا از temporary workspace؛ پس از Restart نیز قابل تشخیص است ----
  [ -n "${YK_TAINT_REGISTRY:-}" ] || { echo "FATAL: YK_TAINT_REGISTRY تنظیم نشده است — مقصد آلوده ثبت نشد؛ هرگز این را PASS تلقی نکنید"; exit 91; }
  [ -d "${YK_TAINT_REGISTRY}" ] && [ ! -L "${YK_TAINT_REGISTRY}" ] || { echo "FATAL: YK_TAINT_REGISTRY دایرکتوری معتبر نیست یا symlink است: ${YK_TAINT_REGISTRY} — ثبت نشد"; exit 91; }
  [ "$(stat -c%u -- "${YK_TAINT_REGISTRY}")" = "$(id -u)" ] || { echo "FATAL: مالک YK_TAINT_REGISTRY شما نیست — ثبت نشد"; exit 91; }
  local _reg_mode
  _reg_mode=$(stat -c%a -- "${YK_TAINT_REGISTRY}")
  case "${_reg_mode}" in 700|750) : ;; *) echo "FATAL: مجوز YK_TAINT_REGISTRY باید ۷۰۰/۷۵۰ باشد (یافت شد: ${_reg_mode}) — ثبت نشد"; exit 91;; esac
  reg_id="yehja_tainted_${DRILL_MODE:-unknown}_$(date -u +%Y%m%dT%H%M%SZ)_$$"
  reg_file="${YK_TAINT_REGISTRY}/${reg_id}.txt"
  if [ -L "${reg_file}" ]; then
    echo "FATAL: registry marker یک symlink است: ${reg_file} — ثبت نشد؛ هرگز «ثبت‌شده» تلقی نکنید"; exit 91
  fi
  if ! ( set -o noclobber; umask 077; printf 'FAILED/TAINTED: reason=%s; db=%s; mode=%s; registry_id=%s; ts=%s\n' "${reason}" "${DRILL_DB:-postgres}" "${DRILL_MODE:-?}" "${reg_id}" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "${reg_file}" ) 2>/dev/null; then
    echo "FATAL: ثبت registry marker شکست خورد — مقصد آلوده است ولی بادوام ثبت نشد؛ این خروجی را به مالک تحویل دهید؛ هرگز reuse نکنید"; exit 91
  fi
  sync -f "${reg_file}" || { echo "FATAL: fsync فایل registry marker شکست خورد — ثبت تأیید نشد؛ هرگز reuse نکنید"; exit 91; }
  sync -f "${YK_TAINT_REGISTRY}" || { echo "FATAL: fsync دایرکتوری registry شکست خورد — ثبت تأیید نشد؛ هرگز reuse نکنید"; exit 91; }
  if [ ! -f "${reg_file}" ] || [ -L "${reg_file}" ] || [ ! -s "${reg_file}" ]; then
    echo "FATAL: registry marker ساخته نشد/symlink/خالی است — ثبت تأیید نشد؛ هرگز reuse نکنید"; exit 91
  fi
  echo "marker run-local: ${mark}"
  echo "registry بادوام (پس از Restart نیز باقی می‌ماند): ${reg_file}"
  TAINTED_RECORDED=1
  echo "مقصد FAILED/TAINTED ثبت شد (run-local + registry) — هرگز reuse نکنید؛ پاک‌سازی/تصمیم فقط با مالک"
}
mutation_begin() {  # اولین Mutation موفق این را صدا می‌زند؛ idempotent
  if [ "${MUTATION_LATCH}" = "1" ]; then return 0; fi
  MUTATION_LATCH=1
  echo "state: MUTATION_STARTED (از این لحظه هر شکست = FAILED/TAINTED)"
}
# ===== پوشش سراسری شکست — دقیقاً همین‌جا، پیش از اولین Mutation نصب می‌شود =====
cleanup_and_taint_on_exit() {
  local code=$?
  trap - EXIT
  if [ "${code}" != "0" ] && [ "${MUTATION_LATCH}" = "1" ] && [ "${RESTORE_COMPLETE}" != "1" ] && [ "${TAINTED_RECORDED}" != "1" ]; then
    mark_destination_tainted "exit-code ${code} (شکست صریح/غیرمنتظرهٔ اسکریپت)"
  fi
  [ -n "${DRILL_TMP}" ] && [ -d "${DRILL_TMP}" ] && rm -rf -- "${DRILL_TMP}"
  exit "${code}"
}
trap cleanup_and_taint_on_exit EXIT   # پیش از اولین Mutation نصب شد؛ کل پوشش شکست همین‌جاست

# ===== مسیر LOCAL (گیت L1–L3) — بدون TLS؛ SSL_ROOTCERT لازم نیست =====
DB_DRILL=""
DRILL_DB=""
if [ "${DRILL_MODE}" = "local" ]; then
  # ---- گیت L0 (v5.15 FIX 03 — ارثی از v5.14): هویت مستقل خوشه پیش از اولین Mutation — loopback و markerِ همین اجرا مرجع نیستند ----
  LOCAL_INSTANCE_ID="${YK_INSTANCE_ID:?برچسب اجرایی Instance دورریختنی لازم است (مثال: drill-20261208-a1b2c3) — صرفاً برچسب گزارش؛ مرجع اعتماد نیست}"
  [[ "${LOCAL_INSTANCE_ID}" =~ ^[a-zA-Z0-9_-]{8,64}$ ]] || { echo "FATAL: فرمت برچسب Instance نامعتبر (۸–۶۴ حرف/رقم/-/_)"; exit 1; }
  LOCAL_SYSTEM_ID="${YK_LOCAL_SYSTEM_ID:?system_identifier خوشهٔ محلی لازم است — مقداری که مالک پیشاپیش از روی همان ماشین با `pg_controldata \$PGDATA | grep 'system identifier'` یا `psql -Atc "SELECT system_identifier FROM pg_control_system()"` روی همان سرور دورریختنی ثبت کرده است؛ هرگز از connection جاری گرفته نمی‌شود}"
  [[ "${LOCAL_SYSTEM_ID}" =~ ^[0-9]{18,21}$ ]] || { echo "FATAL: فرمت system_identifier نامعتبر (۱۸–۲۱ رقم)"; exit 1; }
  LOCAL_PGPORT="${3:?پورت صریح سرور محلی دورریختنی الزامی است (مثلاً 55433)}"
  [[ "${LOCAL_PGPORT}" =~ ^[0-9]+$ ]] || { echo "FATAL: پورت نامعتبر"; exit 1; }
  DRILL_DB="${4:-yehja_drill_local}"   # نام دیتابیس دورریختنی؛ فقط حروف/عدد/زیرخط
  [[ "${DRILL_DB}" =~ ^[a-z_][a-z0-9_]*$ ]] || { echo "FATAL: نام دیتابیس نامعتبر"; exit 1; }
  DB_MAINT="dbname=postgres host=127.0.0.1 hostaddr=127.0.0.1 port=${LOCAL_PGPORT} user=postgres"   # maintenance DB
  # ---- گیت L0-ب (v5.15 FIX 03 — ارثی از v5.14) — هویت پیش از هر Mutation (read-only): system_identifier + port ----
  PRE_ID=$(psql "${DB_MAINT}" -v ON_ERROR_STOP=1 -At -F $'\x1f' -c "SELECT system_identifier, current_setting('port'), current_setting('server_version_num') FROM pg_control_system()") \
    || { echo "FATAL: اتصال pre-mutation/خواندن fingerprint خوشه شکست خورد — هیچ Mutation انجام نشد"; exit 1; }
  IFS=$'\x1f' read -r PRE_SYS PRE_PORT PRE_VNUM <<< "${PRE_ID}"
  [ "${PRE_SYS}" = "${LOCAL_SYSTEM_ID}" ] || { echo "FATAL: system_identifier خوشه‌ای که واقعاً متصل است (${PRE_SYS}) با مقدار ثبت‌شدهٔ مالک (${LOCAL_SYSTEM_ID}) نمی‌خواند — port-forward/tunnel یا مقصد اشتباه؛ هیچ Mutation انجام نشد"; exit 1; }
  [ "${PRE_PORT}" = "${LOCAL_PGPORT}" ] || { echo "FATAL: port خوشه (${PRE_PORT}) با ورودی صریح (${LOCAL_PGPORT}) نمی‌خواند؛ هیچ Mutation انجام نشد"; exit 1; }
  [[ "${PRE_VNUM}" == 170* ]] || { echo "FATAL: خوشهٔ محلی PostgreSQL 17 نیست (vnum=${PRE_VNUM})؛ هیچ Mutation انجام نشد"; exit 1; }
  echo "guard: pre-mutation identity PASS (system_identifier + port + vnum پیش از هر تغییر وضعیت تأیید شدند؛ عدم تطابق ⇒ توقف بدون هیچ Mutation)"
  # ---- گیت L1: کاتالوگ سرور — آیا دیتابیس از قبل وجود دارد؟ (read-only؛ پیش از Mutation) ----
  DB_EXISTS=$(psql "${DB_MAINT}" -v ON_ERROR_STOP=1 -Atc "SELECT count(*) FROM pg_database WHERE datname='${DRILL_DB}'")
  if [ "${DB_EXISTS}" != "0" ]; then
    echo "FATAL: دیتابیس '${DRILL_DB}' روی سرور محلی موجود است — هرگز خودکار حذف/بازسازی نمی‌شود؛ خودتان بررسی کنید"
    exit 1
  fi
  # ---- گیت L2: ساخت فقط با تأیید صریح شما (DRILL_CREATE_DB=1)؛ در غیر این صورت توقف ----
  if [ "${DRILL_CREATE_DB:-}" != "1" ]; then
    echo "FATAL: دیتابیس '${DRILL_DB}' موجود نیست؛ ساخت فقط پس از تأیید کتبی مالک مجاز است (DRILL_CREATE_DB=1 را صریحاً ست کنید)"
    exit 1
  fi
  if ! createdb -h 127.0.0.1 -p "${LOCAL_PGPORT}" -U postgres "${DRILL_DB}"; then   # اگر وجود داشت ⇒ خطا و توقف (createdb هرگز overwrite نمی‌کند)
    MUTATION_LATCH=1   # بدترین حالت را می‌گیریم: createdb ممکن است partial باشد ⇒ TAINTED (هرگز retry/auto-drop)
    echo "FATAL: createdb شکست خورد — مقصد FAILED/TAINTED (هرگز retry/auto-drop)"
    mark_destination_tainted "createdb non-zero (partial create؟)"; exit 1
  fi
  mutation_begin   # اولین Mutation موفق (createdb) ⇒ از این لحظه هر شکست = FAILED/TAINTED
  # ---- FIX 11/v5.14: marker سطح دیتابیس — هویت مستقل Instance (برچسب عملیاتی؛ مرجع اعتماد = system_identifier قبلاً تأیید شد) ----
  psql "${DB_MAINT}" -v ON_ERROR_STOP=1 -c "ALTER DATABASE \"${DRILL_DB}\" SET yehja.drill_instance = '${LOCAL_INSTANCE_ID}'" \
    || { echo "FATAL: تنظیم marker Instance شکست خورد — مقصد FAILED/TAINTED"; mark_destination_tainted "ALTER DATABASE marker set"; exit 1; }
  # ---- گیت L3: تأیید کاتالوگ پس از ساخت (count=1) ----
  DB_EXISTS_AFTER=$(psql "${DB_MAINT}" -v ON_ERROR_STOP=1 -Atc "SELECT count(*) FROM pg_database WHERE datname='${DRILL_DB}'") \
    || { echo "FATAL: خواندن کاتالوگ پس از createdb شکست خورد — مقصد FAILED/TAINTED"; mark_destination_tainted "post-createdb catalog read"; exit 1; }
  [ "${DB_EXISTS_AFTER}" = "1" ] || { echo "FATAL: createdb ناموفق — مقصد FAILED/TAINTED؛ ادامه ممنوع"; mark_destination_tainted "post-createdb count≠1"; exit 1; }
  DB_DRILL="dbname=${DRILL_DB} host=127.0.0.1 hostaddr=127.0.0.1 port=${LOCAL_PGPORT} user=postgres"
fi

# ===== مسیر SUPABASE (گیت S1–S2) — SSL_ROOTCERT الزامی (فقط این مسیر) =====
if [ "${DRILL_MODE}" = "supabase" ]; then
  DRILL_REF="${3:?project ref پروژهٔ دورریختنی الزامی است}"
  [[ "${DRILL_REF}" =~ ^[a-z0-9-]{20}$ ]] || { echo "FATAL: فرمت ref نامعتبر"; exit 1; }
  [ "${DRILL_REF}" = "mxoklchpsqhkzanaxcxt" ] && { echo "FATAL: production ref — هرگز"; exit 1; }
  # ---- گیت S1: root.crt الزامی؛ نبود آن ⇒ fail-closed ----
  [ -n "${SSL_ROOTCERT:-}" ] && [ -f "${SSL_ROOTCERT}" ] || { echo "FATAL: SSL_ROOTCERT (root.crt صادرشده برای *.supabase.co) مفق است — verify-full ممکن نیست؛ fail-closed"; exit 1; }
  # ---- گیت S2: ساخت رشتهٔ اتصال با verify-full + endpoint مشتق از ref ----
  DB_DRILL="host=db.${DRILL_REF}.supabase.co port=5432 dbname=postgres user=postgres sslmode=verify-full sslrootcert=${SSL_ROOTCERT}"
fi
# هیچ مسیر دیگری برای رسیدن به DB وجود ندارد. منابع اعتبارسنجی libpq دقیقاً در جدول «منابع اعتبارسنجی libpq» (§۲.۳-ج) آمده‌اند.

# ===== گیت F — fingerprint زندهٔ سرور (هر دو مسیر؛ read-only؛ پس از ساخت/پس از اتصال) =====
SRV=$(psql "${DB_DRILL}" -v ON_ERROR_STOP=1 -At -F $'\x1f' -c "SELECT current_database(), session_user,
       version(), current_setting('server_version_num'), pg_is_in_recovery()")
IFS=$'\x1f' read -r DBNAME SUSER VER VNUM INRECOV <<< "${SRV}"
echo "guard: db=${DBNAME} user=${SUSER} vnum=${VNUM} in_recovery=${INRECOV}"
if [ "${DRILL_MODE}" = "local" ]; then
  INST_PORT=$(psql "${DB_DRILL}" -v ON_ERROR_STOP=1 -Atc "SELECT current_setting('port')") \
    || { echo "FATAL: خواندن port Instance شکست خورد — مقصد FAILED/TAINTED"; mark_destination_tainted "gate-F port read"; exit 1; }
  INST_MARK=$(psql "${DB_DRILL}" -v ON_ERROR_STOP=1 -Atc "SELECT coalesce(current_setting('yehja.drill_instance', true), '<none>')") \
    || { echo "FATAL: خواندن marker مؤثر شکست خورد — مقصد FAILED/TAINTED"; mark_destination_tainted "gate-F current_setting read"; exit 1; }
  # v5.13 FIX 02 / v5.14: مرجع اعتباری اصلی = pg_db_role_setting (پایدار در خودِ دیتابیس) — نه current_setting مؤثر که از PGOPTIONS/GUC هم تأثیر می‌پذیرد:
  STORE_MARK=$(psql "${DB_DRILL}" -v ON_ERROR_STOP=1 -Atc "SELECT coalesce((SELECT setconfig::text FROM pg_db_role_setting WHERE setdatabase = (SELECT oid FROM pg_database WHERE datname = current_database()) AND setrole = 0 LIMIT 1), '<none>')") \
    || { echo "FATAL: خواندن pg_db_role_setting شکست خورد — مقصد FAILED/TAINTED"; mark_destination_tainted "gate-F pg_db_role_setting read"; exit 1; }
  [ "${INST_PORT}" = "${LOCAL_PGPORT}" ] || { echo "FATAL: port Instance (${INST_PORT}) با ورودی (${LOCAL_PGPORT}) نمی‌خواند — port-forward/tunnel یا مقصد اشتباه؛ توقف؛ مقصد FAILED/TAINTED"; mark_destination_tainted "gate-F port mismatch"; exit 1; }
  [ "${INST_MARK}" = "${LOCAL_INSTANCE_ID}" ] || { echo "FATAL: marker مؤثر Instance نامطابق/مفق ('${INST_MARK}' ≠ '${LOCAL_INSTANCE_ID}') — مقصد محلی تأیید نشد (port-forward/tunnel؟ یا PGOPTIONS جعلی؟)؛ توقف؛ مقصد FAILED/TAINTED"; mark_destination_tainted "gate-F marker mismatch"; exit 1; }
  case "${STORE_MARK}" in
    *"yehja.drill_instance=${LOCAL_INSTANCE_ID}"*) ;;
    *) echo "FATAL: marker پایدار pg_db_role_setting شامل yehja.drill_instance=${LOCAL_INSTANCE_ID} نیست (یافت شد: ${STORE_MARK}) — تنظیم دیتابیس با entry مورد انتظار نمی‌خواند؛ توقف؛ مقصد FAILED/TAINTED"; mark_destination_tainted "gate-F pg_db_role_setting mismatch"; exit 1;;
  esac
  echo "guard: local instance identity PASS (port=${INST_PORT}; current_setting + pg_db_role_setting هر دو تأیید شدند)"
fi
[ "${INRECOV}" = "f" ] || { echo "FATAL: مقصد در recovery است — توقف"; mark_destination_tainted "gate-F in_recovery"; exit 1; }
[[ "${VNUM}" == 170* ]] || { echo "FATAL: مقصد PostgreSQL 17 نیست (vnum=${VNUM}) — توقف"; mark_destination_tainted "gate-F not PG17 (vnum=${VNUM})"; exit 1; }
[[ "${SUSER}" == "postgres" ]] || { echo "FATAL: session_user باید postgres باشد (${SUSER})"; mark_destination_tainted "gate-F session_user≠postgres"; exit 1; }
case "${DRILL_MODE}" in
  local)    [ "${DBNAME}" = "${DRILL_DB}" ] || { echo "FATAL: expected db=${DRILL_DB}، گرفتیم ${DBNAME}"; mark_destination_tainted "gate-F dbname≠${DRILL_DB}"; exit 1; };;
  supabase) [ "${DBNAME}" = "postgres" ] || { echo "FATAL: expected db=postgres، گرفتیم ${DBNAME}"; mark_destination_tainted "gate-F dbname≠postgres"; exit 1; };;
esac

# ===== گیت C — canary read-only: Drill تازه‌ساخت نباید جدول‌های اپلیکیشن داشته باشد (count=0) =====
CANARY=$(psql "${DB_DRILL}" -v ON_ERROR_STOP=1 -Atc "SELECT count(*) FROM pg_tables WHERE schemaname='public' AND tablename IN ('yehja_orders','yehja_users','yehja_products')")
[ "${CANARY}" = "0" ] || { echo "FATAL: مقصد تازه نیست (جدول‌های اپلیکیشن موجودند) — هرگز restore روی مقصد غیرتازه"; mark_destination_tainted "gate-C canary≠0"; exit 1; }

# ===== گیت C2 — Fresh Destination Attestation (v5.11 FIX 21): هیچ شیء غیرسیستمی در public نباید باشد =====
# FIX 11: پرس‌وجوی جامع و صریح — دقیقاً همان اشیائی که ادعای «publicِ خالی» را می‌شکند؛ هر سطر ⇒ مقصد Block می‌شود:
FRESH=$(psql "${DB_DRILL}" -v ON_ERROR_STOP=1 -At <<'SQL'
SELECT 'relation:' || c.relkind || ' ' || c.relname
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r','p','v','m','S','c','i','I','t','T','f')
UNION ALL
SELECT 'routine: ' || p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public'
UNION ALL
SELECT 'type: ' || t.typname FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
WHERE n.nspname = 'public' AND t.typtype IN ('b','e','d','r','m') AND NOT EXISTS (SELECT 1 FROM pg_class c WHERE c.reltype = t.oid)
UNION ALL
SELECT 'operator: ' || o.oprname FROM pg_operator o JOIN pg_namespace n ON n.oid = o.oprnamespace WHERE n.nspname = 'public'
UNION ALL
SELECT 'operator_class: ' || opc.opcname FROM pg_opclass opc JOIN pg_namespace n ON n.oid = opc.opcnamespace WHERE n.nspname = 'public'
UNION ALL
SELECT 'collation: ' || c.collname FROM pg_collation c JOIN pg_namespace n ON n.oid = c.collnamespace WHERE n.nspname = 'public'
UNION ALL
SELECT 'conversion: ' || con.conname FROM pg_conversion con JOIN pg_namespace n ON n.oid = con.connamespace WHERE n.nspname = 'public'
UNION ALL
SELECT 'policy: ' || pol.polname FROM pg_policy pol JOIN pg_class c ON c.oid = pol.polrelid JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public'
UNION ALL
SELECT 'rule: ' || r.rulename FROM pg_rewrite r JOIN pg_class c ON c.oid = r.ev_class JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND r.rulename <> '_RETURN'
UNION ALL
SELECT 'extension: ' || e.extname FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace WHERE n.nspname = 'public'
UNION ALL
SELECT 'operator_family: ' || opc.opfname FROM pg_opfamily opc JOIN pg_namespace n ON n.oid = opc.opfnamespace WHERE n.nspname = 'public'
UNION ALL
SELECT 'statistic_ext: ' || se.stxname FROM pg_statistic_ext se JOIN pg_namespace n ON n.oid = se.stxnamespace WHERE n.nspname = 'public'
UNION ALL
SELECT 'ts_config: ' || c.cfgname FROM pg_ts_config c JOIN pg_namespace n ON n.oid = c.cfgnamespace WHERE n.nspname = 'public'
UNION ALL
SELECT 'ts_dict: ' || d.dictname FROM pg_ts_dict d JOIN pg_namespace n ON n.oid = d.dictnamespace WHERE n.nspname = 'public'
UNION ALL
SELECT 'ts_parser: ' || p.prsname FROM pg_ts_parser p JOIN pg_namespace n ON n.oid = p.prsnamespace WHERE n.nspname = 'public'
UNION ALL
SELECT 'ts_template: ' || t.tmplname FROM pg_ts_template t JOIN pg_namespace n ON n.oid = t.tmplnamespace WHERE n.nspname = 'public'
UNION ALL
SELECT 'transform: ' || tr.trfname FROM pg_transform tr JOIN pg_namespace n ON n.oid = tr.trfnamespace WHERE n.nspname = 'public'
UNION ALL
SELECT 'cast_source: ' || (SELECT p.typname FROM pg_type p WHERE p.oid = cst.castsource) FROM pg_cast cst JOIN pg_namespace n ON n.oid = (SELECT p2.typnamespace FROM pg_type p2 WHERE p2.oid = cst.castsource) WHERE n.nspname = 'public'
UNION ALL
SELECT 'cast_target: ' || (SELECT t.typname FROM pg_type t WHERE t.oid = cst.casttarget) FROM pg_cast cst JOIN pg_namespace n ON n.oid = (SELECT t2.typnamespace FROM pg_type t2 WHERE t2.oid = cst.casttarget) WHERE n.nspname = 'public'
UNION ALL
SELECT 'language: ' || l.lanname FROM pg_language l WHERE l.lanname NOT IN ('internal','c','sql','plpgsql')
UNION ALL
SELECT 'domain_base_type: ' || t.typname FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace WHERE n.nspname = 'public' AND t.typtype = 'd'
UNION ALL
SELECT 'multirange_type: ' || (SELECT p.typname FROM pg_type p WHERE p.oid = t.typmultirange) FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace WHERE n.nspname = 'public' AND t.typtype = 'r' AND t.typmultirange <> 0
ORDER BY 1;
SQL
)
if [ -n "${FRESH}" ]; then
  echo "FATAL: مقصد تازه نیست — اشیای غیرسیستمی public زیر یافت شد (هر کدام مقصد را Block می‌کند):"
  printf '%s\n' "${FRESH}"
  mark_destination_tainted "gate-C2 fresh-attestation failed (objects listed above)"; exit 1
fi
echo "guard: PASS (${DRILL_MODE}) — fingerprint + canary + fresh-attestation PASS"

# ===== گیت ۴ — decrypt فقط پس از PASS گیت ۰–C2 (هر دو مسیر) =====
# ===== YK-POLICY-REGION-BEGIN (v5.21) — سیاست یکسان TMP/SWAP (Backup و Restore؛ متن حرف‌به‌حرف یکسان) =====
# ===== v5.21-errata FIX P7-H/P9-FIX-C —  Environmental leak guard (Backup و Restore یکسان): مقدارهای YK_SCRATCH_PROVEN/PROVING/SWAP_STATE از محیط هرگز معتبر نیستند؛ پیش از هر بررسی (حتی preflight) به‌صورت اجباری پاک می‌شوند؛ فقط پس از اثبات موفق backing محلی توسط خودِ این منطقه export می‌شوند؛ هیچ مقدار محیطی اثبات را دور نمی‌زند:
unset YK_SCRATCH_PROVEN YK_SCRATCH_PROVING YK_SWAP_STATE

# ===== PASS 4 (items (1)+(10)) — anchors AND every operational tool are descriptor-pinned:
# stat/realpath (pass 3) + tail/mktemp/wc/od/tr/head/cat/cmp/truncate/readlink/grep/awk/sort/findmnt/lsblk/rm (required)
# + dmsetup/fscrypt (optional pair) are opened by the LAUNCHER (yk_gate_launcher) via a component-wise
# openat(2)+O_NOFOLLOW walk, validated by fstat(2) on the OPEN descriptor (regular + S_IXUSR + UID 0 +
# nlink 1 + no SUID/SGID + no group/other write + under /usr|/bin|/sbin), kept open across exec (no CLOEXEC)
# and injected as YK_GATE_FD_* decimals CONSTRUCTED BY THE LAUNCHER from its own descriptors — a
# caller-supplied YK_GATE_FD_* value is never accepted (the launcher allowlist drops it; this region
# unsets every key after reading it). This region executes /proc/self/fd/<n> exclusively and PROBE-EXECUTES
# each pinned tool (`--version`) before trusting it; any missing/invalid REQUIRED fd ⇒ 91; the optional
# pair absent ⇒ _YK_BIN_DMSETUP/_YK_BIN_FSCRYPT stay empty (the UNKNOWN/91 optional-tool semantics are
# unchanged). There is NO pathname execution of any operational tool anywhere in this region (R17).
_yk_fd_digits() { case "$1" in ''|*[!0-9]*) return 1 ;; *) return 0 ;; esac; }
_yk_fd_pin() { # $1 = env-key name (literal, by caller) — prints /proc/self/fd/<n>; rc≠0 on any failure
  local _n="${!1-}" _p _rc
  _yk_fd_digits "$_n" || return 1
  _p="/proc/self/fd/${_n}"
  [ -e "$_p" ] || return 1
  # probe: exec rc∉{126,127} (126=permission denied · 127=not found) proves the descriptor execs;
  # rc=0 is NOT required — stub fixtures (issue codes 0..127) fail closed at their USE site, not here.
  "$_p" --version >/dev/null 2>&1; _rc=$?
  { [ "$_rc" = 126 ] || [ "$_rc" = 127 ]; } && return 1
  printf '%s' "$_p"
}
_YK_SYS_STAT=$(_yk_fd_pin YK_GATE_FD_STAT) || { echo "FATAL: توصیفگر سنجاق‌شدهٔ stat در محیط وجود ندارد/نامعتبر/probe-ناموفق — region فقط از طریق yk_gate_launcher (یا harness تستی) اجرا می‌شود؛ fail-closed (۹۱)"; exit 91; }
_YK_SYS_REALPATH=$(_yk_fd_pin YK_GATE_FD_REALPATH) || { echo "FATAL: توصیفگر سنجاق‌شدهٔ realpath در محیط وجود ندارد/نامعتبر/probe-ناموفق — region فقط از طریق yk_gate_launcher (یا harness تستی) اجرا می‌شود؛ fail-closed (۹۱)"; exit 91; }
_YK_BIN_TAIL=$(_yk_fd_pin YK_GATE_FD_TAIL) || { echo "FATAL: ابزار «tail» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_MKTEMP=$(_yk_fd_pin YK_GATE_FD_MKTEMP) || { echo "FATAL: ابزار «mktemp» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_WC=$(_yk_fd_pin YK_GATE_FD_WC) || { echo "FATAL: ابزار «wc» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_OD=$(_yk_fd_pin YK_GATE_FD_OD) || { echo "FATAL: ابزار «od» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_TR=$(_yk_fd_pin YK_GATE_FD_TR) || { echo "FATAL: ابزار «tr» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_HEAD=$(_yk_fd_pin YK_GATE_FD_HEAD) || { echo "FATAL: ابزار «head» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_CAT=$(_yk_fd_pin YK_GATE_FD_CAT) || { echo "FATAL: ابزار «cat» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_CMP=$(_yk_fd_pin YK_GATE_FD_CMP) || { echo "FATAL: ابزار «cmp» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_TRUNCATE=$(_yk_fd_pin YK_GATE_FD_TRUNCATE) || { echo "FATAL: ابزار «truncate» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_READLINK=$(_yk_fd_pin YK_GATE_FD_READLINK) || { echo "FATAL: ابزار «readlink» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_GREP=$(_yk_fd_pin YK_GATE_FD_GREP) || { echo "FATAL: ابزار «grep» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_AWK=$(_yk_fd_pin YK_GATE_FD_AWK) || { echo "FATAL: ابزار «awk» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_SORT=$(_yk_fd_pin YK_GATE_FD_SORT) || { echo "FATAL: ابزار «sort» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_FINDMNT=$(_yk_fd_pin YK_GATE_FD_FINDMNT) || { echo "FATAL: ابزار «findmnt» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_LSBLK=$(_yk_fd_pin YK_GATE_FD_LSBLK) || { echo "FATAL: ابزار «lsblk» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_RM=$(_yk_fd_pin YK_GATE_FD_RM) || { echo "FATAL: ابزار «rm» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_DMSETUP=$(_yk_fd_pin YK_GATE_FD_DMSETUP) || _YK_BIN_DMSETUP=''   # dmsetup اختیاری: نبود/نامعتبر ⇒ شاخهٔ UNKNOWN/۹۱ در dm_crypt_coverage_proof
_YK_BIN_FSCRYPT=$(_yk_fd_pin YK_GATE_FD_FSCRYPT) || _YK_BIN_FSCRYPT=''   # fscrypt اختیاری: نبود/نامعتبر ⇒ شاخهٔ UNKNOWN/۹۱ در tmp_disk_encryption_check
unset YK_GATE_FD_STAT YK_GATE_FD_REALPATH YK_GATE_FD_TAIL YK_GATE_FD_MKTEMP YK_GATE_FD_WC YK_GATE_FD_OD YK_GATE_FD_TR YK_GATE_FD_HEAD YK_GATE_FD_CAT YK_GATE_FD_CMP YK_GATE_FD_TRUNCATE YK_GATE_FD_READLINK YK_GATE_FD_GREP YK_GATE_FD_AWK YK_GATE_FD_SORT YK_GATE_FD_FINDMNT YK_GATE_FD_LSBLK YK_GATE_FD_RM YK_GATE_FD_DMSETUP YK_GATE_FD_FSCRYPT _yk_fd_digits _yk_fd_pin
# سیل PATH لازم نیست: Gate هیچ‌گاه به PATH رجوع نمی‌کند؛ PATH نامعتبرِ محیط خنثی است:
unset PATH


# ===== Candidate (12) FIX — وابستگی‌های اجباری از پیش اعتبارسنجی شده‌اند (متغیرهای _YK_BIN_* بالا؛ هرکدام به مسیر absolute و validated اشاره می‌کند)؛ نبود هرکدام در همین لحظه رخ داده ( exit ۹۱ )؛ هیچ رجوع به PATH/ENV وجود ندارد:
#   tail mktemp wc od tr head cat cmp truncate readlink realpath grep awk sort findmnt lsblk

# ===== v5.19 FIX 01/02/03 — اثبات مشترک پوشش کامل dm-crypt (استفادهٔ مشترک در SWAP و TMP؛ متن حرف‌به‌حرف یکسان) =====
# هر Segment جدول باید target=crypt باشد؛ شروع ۰؛ length مثبت و عددی؛ پیوستگی کامل [۰..end) بدون gap/overlap/duplicate؛
# جدول خالی/ناقص/malformed یا dmsetup شکست/غایب ⇒ ۹۱ (UNKNOWN)؛ integrity هرگز مدرک رمزنگاری نیست؛
# صرف وجود crypt یا crypto_LUKS در ancestry بدون این پوشش اثبات‌شده ⇒ PASS نیست؛ خروجی قطعی است: PASS(0) | FAIL(1) | UNKNOWN(91).
_yk_exact_value_ok() {  # $1=مقدار $2=ERE — ۰ فقط وقتی مقدار دقیقاً یک‌خطی، بدون \n/\r، غیرخالی و کاملاً مطابق الگو است (هیچ خط معتبر تصادفی در خروجی چندخطی عبور نمی‌کند)
  case "$1" in
    ''|*$'\n'*|*$'\r'*) return 1 ;;
    *) (set -o pipefail; printf '%s' "$1" | LC_ALL=C "$_YK_BIN_GREP" -qE "$2") ;;
  esac
}

# v5.21-errata FIX E2-H/E3-H + P4-H + P6-H — capture بایت‌های خام در فایل موقت امن (mode 600)؛ فایل موقت فقط از دایرکتوری کنترل‌شدهٔ /tmpِ اعتبارسنجی‌شده مشتق می‌شود (هرگز TMPDIR/YK_TMPDIR محیطی تأییدنشده):
#   مسیر placement: mktemp + پیشوند + غیر-symlink + readlink -f برای sanity path. اثبات backing /tmp: کاملاً streaming/بایت‌محور (هیچ فایلی روی هیچ فایل‌سیستمی پیش از اثبات ساخته نمی‌شود):
#   خروجی ابزارها با od -tx1 به هگز تبدیل می‌شوند؛ بایت‌های NUL/CR/کنترلی با اسکن بایت‌محور رد می‌شوند؛ ساختار با grep/awk روی بایت‌های decode شده بررسی می‌شود.
_yk_stream_hex() {  # v5.21-errata FIX P8-A — $@ = دستور؛ چاپ هگز stdout؛ rc غیرصفرِ *ابزار* یا od یا خروجی خالی ⇒ rc≠۰؛ هیچ خروجیِ صرفاً «ظاهراً معتبری» پذیرفته نمی‌شود؛ هیچ فایلی ساخته نمی‌شود
  local _hex
  _hex=$(set -o pipefail; "$@" 2>/dev/null | LC_ALL=C "$_YK_BIN_OD" -An -tx1 -v | LC_ALL=C "$_YK_BIN_TR" -d '[:space:]') || return 1
  [ -n "$_hex" ] || return 1
  printf '%s' "$_hex"
}
_yk_hex_precheck() {  # $1 = هگز، $2 = multiline(0|1؛ پیش‌فرض 0)، $3 = allow_tab(0|1؛ پیش‌فرض ۰) — rc=0 ⇔ بدون NUL/CR/بایت کنترلی (TAB فقط با $3=1) و دقیقاً یک \n پایانی (multiline=1: newline در جداکنندهٔ خطوط آزاد است، پایان همچنان \n)
  local _h="$1" _multi="${2:-0}" _tab="${3:-0}"
  [ -n "$_h" ] || return 1
  [ $(( ${#_h} % 2 )) -eq 0 ] || return 1
  [ "${_h: -2}" = "0a" ] || return 1
  local _lim=$(( ${#_h} - 2 )) _i _b
  for (( _i=0; _i<=_lim; _i+=2 )); do
    _b="${_h:_i:2}"
    case "$_b" in
      0a) if [ "$_multi" != "1" ] && [ $_i -ne $_lim ]; then return 1; fi ;;
      00|0d) return 1 ;;
      09) if [ "$_tab" != "1" ]; then return 1; fi ;;
      0[0-9a-f]|1[0-9a-f]) return 1 ;;
      7f) return 1 ;;
    esac
  done
  return 0
}
_yk_hex_decode() {  # $1 = هگز — بایت‌های خام را روی stdout می‌ریزد (هیچ فایلی؛ هگز قبلاً بایت‌محور اعتبارسنجی شده است)
  local _h="$1" _o="" _i=0
  local -i _len=${#_h}
  while (( _i < _len )); do _o+="\x${_h:_i:2}"; (( _i += 2 )); done
  printf '%b' "$_o"
}
_yk_tmpfile_raw() {  # لایهٔ placement (پس از اثبات): mktemp از /tmpِ اعتبارسنجی‌شده + اثبات backing path (هرگز TMPDIR/YK_TMPDIR محیطی)
  local _d="/tmp" _f _fr
  if [ -L "${_d}" ] || [ ! -d "${_d}" ] || [ ! -w "${_d}" ] || [ ! -x "${_d}" ]; then return 91; fi
  _f=$("$_YK_BIN_MKTEMP" "${_d}"/.yk-raw.XXXXXXXX 2>/dev/null) || return 91
  case "${_f}" in /tmp/.yk-raw.*) : ;; *) "$_YK_BIN_RM" -f -- "${_f}"; return 91 ;; esac
  case "${_f}" in *$'\n'*|*$'\r'*) "$_YK_BIN_RM" -f -- "${_f}"; return 91 ;; esac
  if [ ! -f "${_f}" ] || [ -L "${_f}" ]; then "$_YK_BIN_RM" -f -- "${_f}"; return 91; fi
  _fr=$("$_YK_BIN_READLINK" -f -- "${_f}" 2>/dev/null) || { "$_YK_BIN_RM" -f -- "${_f}"; return 91; }
  if [ "${_fr}" != "${_f}" ]; then "$_YK_BIN_RM" -f -- "${_f}"; return 91; fi
  printf '%s' "${_f}"
}
_yk_strip_trailing_spaces() {  # $1 = مقدار؛ چاپ مقدار با حذف فاصلهٔ (0x20) پایانی — قرارداد smartcols ابزارهای util-linux 2.41+ (findmnt/lsblk) پدهای پایانی معمولاً دارد یا ندارد؛ پد، محتوا نیست؛ bash-builtin فقط؛ هیچ بایت دیگری حذف نمی‌شود (TAB/CR/NUL از پیش توسط precheck رد شده‌اند)
  local _v="$1"
  while [[ "$_v" == *' ' ]]; do _v="${_v% }"; done
  printf '%s' "$_v"
}
_yk_raw_scalar() {  # v5.21-errata FIX P9-A (streaming) + util-linux-2.41.5-pad — $1=ERE کامل‌خط؛ بقیه = دستور اجرایی — ۰ ⇔ rc ابزار=۰ + بدون NUL/CR/چندخطی/دقیقاً یک \n پایانی + تطبیق کامل ERE؛ YK_SCALAR مقدار پاک (بدون newline پایانی و بدون پد پایانی smartcols)؛ هیچ فایلی ساخته نمی‌شود
  local _ere="$1"; shift
  local _h _s _v
  YK_SCALAR=""
  _h=$(_yk_stream_hex "$@") || return 1
  _yk_hex_precheck "$_h" 0 || return 1
  _s=$(_yk_hex_decode "$_h") || return 1   # multiline=0 ⇒ حداکثر یک \n که cmdsubst آن را می‌جود؛ هیچ \r/NUL (precheck)
  _v=$(_yk_strip_trailing_spaces "$_s") || return 1
  [ -n "$_v" ] || return 1
  (set -o pipefail; printf '%s\n' "$_v" | LC_ALL=C "$_YK_BIN_GREP" -qxE "$_ere") || return 1
  if ! _yk_exact_value_ok "${_v}" "$_ere"; then YK_SCALAR=""; return 1; fi
  YK_SCALAR="$_v"
  return 0
}
_yk_ancestry_ok() {  # v5.21-errata FIX P9-A (streaming) — بقیه = دستور؛ ۰ ⇔ rc ابزار=۰ + بدون NUL/CR + ساختار سالم؛ موفقیت: YK_ANC_HEX (هگز بایت‌محور، از قبل اعتبارسنجی‌شده — بدون فرمان substitution؛ ساختار هرگز mask نمی‌شود)؛ شکست: YK_ANC_REASON∈loop|malformed؛ هیچ فایلی ساخته نمی‌شود
  local _h _sc
  YK_ANC_HEX=""; YK_ANC_REASON=""
  _h=$(_yk_stream_hex "$@") || { YK_ANC_REASON=malformed; return 1; }
  _yk_hex_precheck "$_h" 1 || { YK_ANC_REASON=malformed; return 1; }
  _sc=0
  (set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" '
    NF==0 { bad=1; next }
    index($0,"\r") { bad=1; next }
    NF<2 || NF>3 { bad=1; next }
    $1=="loop" { loop_hit=1; next }
    $1 !~ /^[A-Za-z0-9._-]+$/ { bad=1; next }
    NF==3 { if ($2 !~ /^([A-Za-z0-9._-]+|-)$/ || $3 !~ /^[A-Za-z0-9._\/-]+$/) bad=1; next }
    NF==2 { if ($2 !~ /^[A-Za-z0-9._\/-]+$/) bad=1; next }
    END { if (loop_hit) exit 91; if (NR==0 || bad) exit 1; exit 0 }') || _sc=$?
  if [ "${_sc}" = "0" ]; then YK_ANC_HEX="$_h"; return 0; fi
  if [ "${_sc}" = "91" ]; then YK_ANC_REASON=loop; else YK_ANC_REASON=malformed; fi
  return 1
}

# v5.21-errata FIX P9-A/B — اثبات مستقل swap پیش از هر success cache؛ تماماً streaming/بایت‌محور؛ هیچ فایل موقت/temp ساخته نمی‌شود؛
#   نتیجه (قرارداد): swap خاموش ⇒ ۰؛ swap کاملاً رمزنگاری‌شده (هر record) ⇒ ۰؛ swap روشن محلی block-backed بدون اثبات ⇒ ۹۰ (آذر با پرچم صریح ⇒ WAIVED_UNENCRYPTED_SWAP ثبت می‌شود، هرگز PASS)؛
#   loop در هر سطح ancestry / NFS / CIFS / Overlay / network / unknown / malformed / UNKNOWN / خطای ابزار / خروجی ناقص ⇒ همیشه ۹۱ — تحت هیچ پرچمی قابل‌عبور نیست.
#   YK_SWAP_STATE ∈ off|encrypted|waived فقط در مسیر rc=۰ تنظیم می‌شود و فقط_path همان شل (سند) را نشان می‌دهد: off=خاموش، encrypted=همهٔ records اثبات شدند، waived=مالک صریح waiver داد.
_yk_nl_count() {  # $1 = هگز؛ تعداد بایت‌های 0a را در مرز هم‌راستای بایت‌ها می‌شمارد (bash builtin؛ بدون هیچ ابزار خارجی؛ پایهٔ اعتبارسنجی مستقلِ parser) — چاپ عدد ده‌دهی خالص
  local _h="$1" _n=0 _i
  for (( _i = 0; _i < ${#_h}; _i += 2 )); do
    if [ "${_h:_i:2}" = '0a' ]; then _n=$(( _n + 1 )); fi
  done
  printf '%s' "$_n"
}
_yk_swap_proof() {  # $1 = مسیر swaps (اختیاری؛ پیش‌فرض /proc/swaps) — rc: 0|90|91 — هیچ فایلی ساخته نمی‌شود؛ معماری Snapshot-Based Parser (یک خواندن واحد، یک AWK واحد تولیدکنندهٔ COUNT=/SRC=، mapfile در آرایهٔ bash بدون process substitution و بدون pipe)؛ سازگاری snapshot پیش از صدور هر وضعیت باز-بررسی می‌شود
  local swaps="${1:-/proc/swaps}"
  if [ -z "${swaps}" ]; then swaps=/proc/swaps; fi
  YK_SWAP_STATE=""
  if [ ! -r "${swaps}" ]; then
    echo "temp-policy: FATAL — /proc/swaps وجود ندارد یا خواندنی نیست — Gate متوقف"; return 91
  fi
  # ۱) خواندن یک‌بارهٔ ورودی — تابع موجود؛ هیچ فایل موقتی؛ هر شکست cat/od/tr/awk ⇒ ۹۱:
  local swap_hex
  swap_hex=$(_yk_stream_hex "$_YK_BIN_CAT" -- "${swaps}") || {
    echo "temp-policy: FATAL — خواندن/decode «${swaps}» شکست (rc≠۰ یا خروجی خالی)؛ fail-closed — هیچ نتیجه‌ای صادر نمی‌شود؛ هیچ رکوردی اعتماد نمی‌شود"; return 91; }
  # ۲) اعتبارسنجی بایت‌های snapshot واحد (بدون NUL/CR/بایت کنترلی غیرپروانه؛ TAB فقط در همین مسیر چون /proc/swaps تب‌جداست؛ newline جداکنندهٔ خطوط؛ پایان حتماً newline):
  _yk_hex_precheck "${swap_hex}" 1 1 || {
    echo "temp-policy: FATAL — «${swaps}» شامل NUL/CR/بایت کنترلیِ غیرپروانه است یا newline پایانی ندارد یا خالی است؛ fail-closed"; return 91; }
  # ۳) یک اجرای AWK واحد روی همان snapshot — header دقیقاً Filename/Type/Size/Used/Priority؛ هر رکورد دقیقاً ۵ ستون؛ Type فقط partition|file|multifile؛ Size/Used فقط عددی نامنفی؛ Priority فقط عددی علامت‌دار؛ هیچ رکورد خالی/خراب نادیده گرفته نمی‌شود؛ خروجی ساختاریافته: COUNT=<n> سپس به ازای هر رکورد SRC=<path>:
  local records
  records=$(set -o pipefail; LC_ALL=C _yk_hex_decode "${swap_hex}" | LC_ALL=C "$_YK_BIN_AWK" '
    NR == 1 {
      if (NF != 5 || $1 != "Filename" || $2 != "Type" || $3 != "Size" || $4 != "Used" || $5 != "Priority") bad = 1
      header = 1
      next
    }
    NF != 5           { bad = 1; next }
    $1 == ""          { bad = 1; next }
    $2 !~ /^(partition|file|multifile)$/ { bad = 1; next }
    $3 !~ /^[0-9]+$/  { bad = 1; next }
    $4 !~ /^[0-9]+$/  { bad = 1; next }
    $5 !~ /^-?[0-9]+$/ { bad = 1; next }
    { srcs[++n] = $1 }
    END {
      if (NR < 1 || !header || bad) exit 91
      printf "COUNT=%d\n", n + 0
      for (i = 1; i <= n; i++) printf "SRC=%s\n", srcs[i]
    }') || { echo "temp-policy: FATAL — پردازش «${swaps}» شکست یا محتوای آن معتبر نبود (header اشتباه / رکورد خراب / ابزار شکست‌خورده / خروجی ناقص)؛ Gate متوقف؛ هیچ رکوردی پذیرفته نمی‌شود — even با YK_TMP_ALLOW_SWAP=1"; return 91; }
  # ۴) اعتبارسنجی صریح خروجی AWK — mapfile در آرایهٔ bash؛ بدون process substitution؛ بدون pipe؛ بدون splitting/glob روی مسیرها؛ خط اول باید COUNT معتبر باشد؛ تعداد خطوط دقیقاً COUNT+1؛ همهٔ خطوط بعدی SRC= با مقدار غیرخالی؛ هر رکورد در حلقهٔ مستقل پردازش می‌شود؛ تعداد پردازش‌شده باید برابر COUNT باشد:
  local -a _lines=() _sources=()
  local _lc _cnt _i _ln _src _processed=0
  mapfile -t _lines <<< "${records}"
  _lc=${#_lines[@]}
  if (( _lc < 1 )); then
    echo "temp-policy: FATAL — خروجی parser رکورد swaps خالی است (COUNT گم شده)؛ fail-closed — هرگز «بدون swap» یا «اثبات‌شده» تلقی نمی‌شود"; return 91
  fi
  case "${_lines[0]}" in
    COUNT=*) _cnt="${_lines[0]#COUNT=}" ;;
    *) echo "temp-policy: FATAL — خط اول خروجی parser رکورد swaps دقیقاً COUNT=<n> نیست: «${_lines[0]}»؛ fail-closed"; return 91 ;;
  esac
  if [[ ! "${_cnt}" =~ ^[0-9]+$ ]]; then
    echo "temp-policy: FATAL — COUNT نامعتبر («${_cnt}»)؛ fail-closed"; return 91
  fi
  if (( _lc != _cnt + 1 )); then
    echo "temp-policy: FATAL — تعداد خطوط parser (${_lc}) دقیقاً COUNT+1 ($((_cnt + 1))) نیست؛ parser ناقص یا snapshot ناسازگار بازگردانده؛ fail-closed"; return 91
  fi
  for (( _i = 1; _i < _lc; _i++ )); do
    _ln="${_lines[_i]}"
    case "${_ln}" in
      SRC=*) _src="${_ln#SRC=}" ;;
      *) echo "temp-policy: FATAL — خط $((_i + 1)) parser با SRC= آغاز نمی‌شود: «${_ln}»؛ fail-closed"; return 91 ;;
    esac
    if [[ -z "${_src}" || ! "${_src}" =~ ^/[A-Za-z0-9._/-]+$ ]]; then
      echo "temp-policy: FATAL — SOURCE رکورد swap نامعتبر/خالی است (باید مسیر مطلق با allowlist کاراکترها باشد): «${_src}»؛ fail-closed"; return 91
    fi
    _sources+=("${_src}")
    _processed=$(( _processed + 1 ))
  done
  if (( _processed != _cnt )); then
    echo "temp-policy: FATAL — تعداد رکوردهای پردازش‌شده (${_processed}) با COUNT اعلام‌شده (${_cnt}) برابر نیست؛ fail-closed"; return 91
  fi
  # ۴-ب) تضمین مستقلِ صحت Parser (CRITICAL-01 — v5.21-errata دور دوم): شمارش رکوردهای body مستقیماً از بایت‌های snapshot (bash builtin؛ بدون AWK/sort/grep/wc)؛ تطبیق COUNT اعلام‌شده با تعداد واقعی؛ تطبیق بایتی-به-بایتی SOURCE هر رکورد با SOURCE متناظر در خودِ snapshot (decode و نگاشت مستقل)؛ هر ناهماهنگی — COUNT=0 روی snapshot دارای SWAP روشن، حذف رکورد، جایگزینی SOURCE معتبرنما، خروجی ناقص با COUNT صحیح‌نما — ⇒ ۹۱ و هیچ وضعیتی (off/encrypted/waived) صادر نمی‌شود:
  local _body_total _body_count _snap_raw _snap_line _i_body
  local -a _snap_lines=()
  _body_total=$(_yk_nl_count "${swap_hex}") || { echo "temp-policy: FATAL — شمارش newlineهای snapshot شکست؛ fail-closed"; return 91; }
  if [[ ! "${_body_total}" =~ ^[0-9]+$ ]] || (( _body_total < 1 )); then
    echo "temp-policy: FATAL — snapshot شامل هیچ newline معتبری نیست (پس از precheck نباید رخ دهد)؛ fail-closed"; return 91
  fi
  _body_count=$(( _body_total - 1 ))
  if (( _body_count != _cnt )); then
    echo "temp-policy: FATAL — COUNT اعلام‌شده توسط parser (${_cnt}) با تعداد واقعی رکوردهای body در snapshot (${_body_count}) برابر نیست (حذف رکورد / جایگزینی SOURCE / خروجی ناقص / COUNT=0 روی ورودی دارای SWAP) — هیچ وضعیتی صادر نمی‌شود؛ fail-closed"; return 91
  fi
  _snap_raw=$(_yk_hex_decode "${swap_hex}") || { echo "temp-policy: FATAL — decode snapshot برای اعتبارسنجی مستقل شکست؛ fail-closed"; return 91; }
  while IFS= read -r _snap_line; do
    _snap_lines+=("${_snap_line}")
  done <<< "${_snap_raw}"
  if (( ${#_snap_lines[@]} != _body_total )); then
    echo "temp-policy: FATAL — شمارش خطوط decode‌شدهٔ snapshot (${#_snap_lines[@]}) با newlineهای آن (${_body_total}) برابر نیست — fail-closed"; return 91
  fi
  for (( _i_body = 1; _i_body <= _body_count; _i_body++ )); do
    local _snap_src="${_snap_lines[_i_body]%%$'\t'*}"
    local _parser_src="${_sources[_i_body - 1]}"
    if [ "${_snap_src}" != "${_parser_src}" ]; then
      echo "temp-policy: FATAL — SOURCE استخراج‌شدهٔ parser («${_parser_src}») با SOURCE بایت‌های snapshot («${_snap_src}») در رکورد ${_i_body} برابر نیست — parser نتیجهٔ نادرست/دستکاری‌شده تولید کرده؛ هیچ وضعیتی صادر نمی‌شود؛ fail-closed"; return 91
    fi
  done
  # ۵) SWAP خاموش (هیچ رکورد فعالی) — پیش از صدور «off» سازگاری snapshot دوباره بررسی می‌شود:
  if (( _cnt == 0 )); then
    local _hex0
    _hex0=$(_yk_stream_hex "$_YK_BIN_CAT" -- "${swaps}") || { echo "temp-policy: FATAL — بازخوانی «${swaps}» برای بررسی سازگاری snapshot شکست؛ fail-closed"; return 91; }
    if [ "${_hex0}" != "${swap_hex}" ]; then
      echo "temp-policy: FATAL — «${swaps}» بین اعتبارسنجی و تصمیم تغییر کرد؛ snapshot ناسازگار؛ نتیجه نامعتبر؛ fail-closed"; return 91
    fi
    YK_SWAP_STATE=off
    echo "temp-policy: swap خاموش — بهترین حالت (باز هم: SSD/journaling/CoW/snapshot هیچ absolute نمی‌دهد)"
    return 0
  fi
    # v5.21 FIX 01 — وضعیت‌ها صریح تفکیک شدند و هویت در همهٔ مسیرها اعتبارسنجی می‌شود: «WAIVED_UNENCRYPTED_SWAP» هرگز PASS_ENCRYPTED نیست؛ شبکه/overlay/ناشناخته/malformed تحت هیچ پرچمی مجاز نیست؛ waiver فقط برای swap محلی block-backed و کاملاً شناسایی‌شده (SOURCE/FSTYPE/MAJ:MIN/TYPE مستقل معتبر):
  local src enc_all="yes" waiver_detail=""
  for src in "${_sources[@]}"; do
    case "${src}" in
      /dev/*)
        local crypt_hit cname devpath prc luks_hit mm2 typ2 fst2 _anc_text _anc_stat
        # v5.21-errata FIX E1 — دستگاه loop از allowlist حذف شد: backing file آن می‌تواند روی فایل‌سیستم شبکه‌ای باشد؛ هیچ مسیر بررسی backing برای loop وجود ندارد؛ تحت هیچ پرچمی (حتی YK_TMP_ALLOW_SWAP=1/YK_TMP_ALLOW_DISK=1) معتبر/WAIVED/PASS نیست ⇒ همیشه ۹۱.
        # الزام v5.21 FIX 01 — هویت دستگاه swap partition پیش از هر نتیجه‌ای (PASS یا WAIVED) مستقلاً و اجباراً اعتبارسنجی می‌شود؛ هیچ مسیری (ancestry بدون crypt، crypt با اثبات موفق، یا اثبات ناموفق با امکان waiver) بدون آن عبور نمی‌کند؛ هیچ فیلد خالی/نامعتبر به none/unknown تبدیل و مجوز waiver نمی‌گیرد:
        if ! _yk_exact_value_ok "${src}" '^/dev/[A-Za-z0-9._/-]+$'; then
          echo "temp-policy: FATAL — SOURCE swap device ${src} با الگوی ^/dev/ معتبر نیست؛ fail-closed"; return 91
        fi
        if ! _yk_raw_scalar '^[0-9]+:[0-9]+$' "$_YK_BIN_LSBLK" -n -o MAJ:MIN -- "${src}"; then echo "temp-policy: FATAL — MAJ:MIN swap device ${src} از lsblk خام نامعتبر بازگردانده شد (rc≠۰ / NUL / چندخطی / رکورد خالی / newline اضافی / بدون \n پایانی) — fail-closed؛ هیچ PASS/WAIVED با هویت ناقص ثبت نمی‌شود"; return 91; fi
        mm2=${YK_SCALAR}
        if ! _yk_exact_value_ok "${mm2}" '^[0-9]+:[0-9]+$'; then echo "temp-policy: FATAL — MAJ:MIN استخراج‌شده «${mm2:-empty}» خالی/نامعتبر است — fail-closed"; return 91; fi
        if ! _yk_raw_scalar '^[A-Za-z0-9._-]+$' "$_YK_BIN_LSBLK" -nd -o TYPE -- "${src}"; then echo "temp-policy: FATAL — TYPE swap device ${src} از lsblk خام نامعتبر بازگردانده شد (rc≠۰ / NUL / چندخطی / رکورد خالی / newline اضافی) — fail-closed"; return 91; fi
        typ2=${YK_SCALAR}
        if ! _yk_exact_value_ok "${typ2}" '^[A-Za-z0-9._-]+$'; then echo "temp-policy: FATAL — TYPE استخراج‌شده «${typ2:-empty}» خالی/نامعتبر است — fail-closed"; return 91; fi
        case "${typ2}" in
          disk|part|crypt|lvm|md) : ;;
          *) echo "temp-policy: FATAL — TYPE دستگاه ${src} («${typ2:-empty}») خارج از allowlist (disk|part|crypt|lvm|md)؛ fail-closed — waiver ثبت‌شدنی نیست"; return 91 ;;
        esac
        if ! _yk_raw_scalar '^[A-Za-z0-9._-]+$' "$_YK_BIN_LSBLK" -n -o FSTYPE -- "${src}"; then echo "temp-policy: FATAL — FSTYPE swap device ${src} از lsblk خام نامعتبر بازگردانده شد (rc≠۰ / NUL / چندخطی / رکورد خالی / newline اضافی)؛ هیچ PASS/WAIVED با هویت ناقص پذیرفته نیست — fail-closed"; return 91; fi
        fst2=${YK_SCALAR}
        if ! _yk_exact_value_ok "${fst2}" '^[A-Za-z0-9._-]+$'; then echo "temp-policy: FATAL — FSTYPE استخراج‌شده «${fst2:-empty}» خالی/نامعتبر است — fail-closed"; return 91; fi
        if ! _yk_ancestry_ok "$_YK_BIN_LSBLK" -s -n -o TYPE,FSTYPE,NAME -- "${src}"; then   # FIX E1-H — این اسکن همیشه پیش از crypt/waiver/PASS اجرا می‌شود (streaming؛ هیچ فایلی)
          if [ "${YK_ANC_REASON:-malformed}" = "loop" ]; then
            echo "temp-policy: FATAL — دستگاه loop در زنجیرهٔ ancestry swap device ${src} شناسایی شد (در هر سطح)؛ backing فایل آن قابل‌بررسی نیست؛ fail-closed — waiver ثبت‌شدنی نیست؛ حتی با YK_TMP_ALLOW_SWAP=1"; return 91
          fi
          echo "temp-policy: FATAL — ancestry swap device ${src} malformed/خالی/دارای NUL است (خط خالی/CR/فیلد نامنظم)؛ fail-closed — waiver ثبت‌شدنی نیست"; return 91
        fi
        _anc_text=$(_yk_hex_decode "${YK_ANC_HEX}") || { echo "temp-policy: FATAL — decode ancestry swap device ${src} شکست؛ fail-closed"; return 91; }
        _anc_stat=$(set -o pipefail; printf '%s' "${_anc_text}" | LC_ALL=C "$_YK_BIN_AWK" '
          $1=="crypt" { c++; if (name == "") name = $3 }
          $2 ~ /^crypto_LUKS/ { l++ }
          END { printf "%d %d %s", c+0, l+0, (name == "" ? "-" : name) }') || { echo "temp-policy: FATAL — پردازش ancestry swap device ${src} شکست؛ fail-closed"; return 91; }
        read -r crypt_hit luks_hit cname <<< "${_anc_stat}" || { echo "temp-policy: FATAL — پردازش آمار ancestry شکست؛ fail-closed"; return 91; }
        case "${crypt_hit}" in *[!0-9]*|'') echo "temp-policy: FATAL — آمار ancestry «${_anc_stat}» نامعتبر (crypt_hit)؛ fail-closed"; return 91 ;; esac
        case "${luks_hit}" in *[!0-9]*|'') echo "temp-policy: FATAL — آمار ancestry «${_anc_stat}» نامعتبر (luks_hit)؛ fail-closed"; return 91 ;; esac
        if [ "${cname}" = "-" ]; then cname=""; fi
        if [ "${crypt_hit}" -lt 1 ]; then
          waiver_detail="${waiver_detail} kind=partition src=${src} source=${src} fstype=${fst2} devtype=${typ2} maj:min=${mm2} reason=no-crypt-in-ancestry;"
          echo "temp-policy: swap ${src}: هیچ crypt در زنجیرهٔ block خودش ("$_YK_BIN_LSBLK" -s) نیست — اثبات رمزنگاری ممکن نیست؛ فقط waiver صریح مالک ممکن است"; enc_all="no"
        else
          if [ -z "${cname}" ]; then echo "temp-policy: FATAL — crypt در ancestry swap device ${src} دیده شد ولی نام Mapper قابل‌اشتقاق نیست؛ fail-closed"; return 91; fi
          case "${cname}" in dm-*) devpath="/dev/${cname}" ;; *) devpath="/dev/mapper/${cname}" ;; esac
          prc=0; dm_crypt_coverage_proof "${devpath}" || prc=$?
          if [ "${prc}" = "0" ]; then
            echo "temp-policy: swap ${src} روی زنجیرهٔ block-layer رمزنگاری‌شده اثبات شد (source=${src}؛ fstype=${fst2}؛ devtype=${typ2}؛ maj:min=${mm2}؛ تمام Segmentهای ${devpath} crypt و پیوسته؛ ${luks_hit} لایهٔ crypto_LUKS) — ثبت در H1"
          elif [ "${prc}" = "1" ]; then
            waiver_detail="${waiver_detail} kind=partition src=${src} source=${src} fstype=${fst2} devtype=${typ2} maj:min=${mm2} mapper=${devpath} reason=crypt-proof-failed-not-all-crypt-or-not-contiguous;"
            echo "temp-policy: FATAL — swap ${src}: پوشش dm-crypt کامل نیست (Segment غیرcrypt یا gap/overlap)؛ ترکیب crypt+linear یا crypt+integrity رمزنگاری اثبات‌شده نیست — فقط waiver صریح مالک ممکن است"; enc_all="no"
          else
            echo "temp-policy: FATAL — اثبات پوشش swap device ${src} ممکن نشد (RC=${prc}) — fail-closed؛ حتی YK_TMP_ALLOW_SWAP=1 آن را مجاز نمی‌کند"; return 91
          fi
        fi ;;
      /*)
        local srcinfo ssrc sfst _anc_text2 _anc_stat2 crypt_hit2 _luks_hit2 cn2 dp2 prc2
        if ! _yk_raw_scalar '^[^[:space:]]+[[:space:]]+[^[:space:]]+$' "$_YK_BIN_FINDMNT" -n -o SOURCE,FSTYPE -T "${src}"; then echo "temp-policy: FATAL — findmnt برای swap file ${src} خروجی خام نامعتبر تولید کرد (rc≠۰ / NUL / چندخطی / رکورد خالی / newline اضافی / ستون اضافه)؛ باید دقیقاً یک رکورد دو‌فیدی (SOURCE FSTYPE) با newline پایانی باشد — fail-closed؛ حتی با YK_TMP_ALLOW_SWAP=1"; return 91; fi
        srcinfo=${YK_SCALAR}
        read -r ssrc sfst <<< "${srcinfo}" || { echo "temp-policy: FATAL — تجزیهٔ findmnt backing swap file شکست؛ fail-closed"; return 91; }
        # الزام v5.20 FIX 01: SOURCE باید محلی-block (^/dev/...) باشد؛ هر چیز دیگر (NFS/CIFS/overlay/tmpfs/none/unknown) هرگز waiver/PASS نمی‌گیرد و مستقیماً ۹۱ است:
        if [ -z "${ssrc}" ] || [ "${ssrc}" = "-" ] || ! _yk_exact_value_ok "${ssrc}" '^/dev/[A-Za-z0-9._/-]+$'; then
          echo "temp-policy: FATAL — SOURCE swap file ${src} («${ssrc:-empty}») محلی-block نیست (network/overlay/tmpfs/none/unknown/malformed) — تحت هیچ پرچمی (حتی YK_TMP_ALLOW_SWAP=1) قابل‌عبور نیست؛ fail-closed"; return 91
        fi
        if [ -z "${sfst}" ] || [ "${sfst}" = "-" ] || ! _yk_exact_value_ok "${sfst}" '^[A-Za-z0-9._-]+$'; then
          echo "temp-policy: FATAL — FSTYPE backing swap file ${src} نامعتبر/نامشخص («${sfst:-empty}») — fail-closed؛ waiver ثبت‌شدنی نیست"; return 91
        fi
        local bmm btyp
        if ! _yk_raw_scalar '^[0-9]+:[0-9]+$' "$_YK_BIN_LSBLK" -n -o MAJ:MIN -- "${ssrc}"; then echo "temp-policy: FATAL — MAJ:MIN backing ${ssrc} استخراج/اعتبارسنجی نشد (rc≠۰ / NUL / چندخطی / رکورد خالی / newline اضافی) — fail-closed"; return 91; fi
        bmm=${YK_SCALAR}
        if _yk_raw_scalar '^[A-Za-z0-9._-]+$' "$_YK_BIN_LSBLK" -nd -o TYPE -- "${ssrc}"; then btyp=${YK_SCALAR}; else btyp=""; fi
        case "${btyp}" in disk|part|crypt|lvm|md) : ;; *) echo "temp-policy: FATAL — TYPE backing ${ssrc} («${btyp:-empty}») قابل‌پذیرش نیست؛ waiver فقط برای backing محلی block-backed شناخته‌شده مجاز است — fail-closed"; return 91 ;; esac
        if ! _yk_ancestry_ok "$_YK_BIN_LSBLK" -s -n -o TYPE,FSTYPE,NAME -- "${ssrc}"; then
          if [ "${YK_ANC_REASON:-malformed}" = "loop" ]; then
            echo "temp-policy: FATAL — دستگاه loop در زنجیرهٔ ancestry backing ${ssrc} (swap file ${src}) شناسایی شد (در هر سطح)؛ backing فایل آن قابل‌بررسی نیست؛ fail-closed — waiver ثبت‌شدنی نیست؛ حتی با YK_TMP_ALLOW_SWAP=1"; return 91
          fi
          echo "temp-policy: FATAL — ancestry backing ${ssrc} (swap file ${src}) malformed/خالی/دارای NUL است (خط خالی/CR/فیلد نامنظم)؛ fail-closed — waiver ثبت‌شدنی نیست"; return 91
        fi
        _anc_text2=$(_yk_hex_decode "${YK_ANC_HEX}") || { echo "temp-policy: FATAL — decode ancestry backing ${ssrc} شکست؛ fail-closed"; return 91; }
        _anc_stat2=$(set -o pipefail; printf '%s' "${_anc_text2}" | LC_ALL=C "$_YK_BIN_AWK" '
          $1=="crypt" { c++; if (name == "") name = $3 }
          $2 ~ /^crypto_LUKS/ { l++ }
          END { printf "%d %d %s", c+0, l+0, (name == "" ? "-" : name) }') || { echo "temp-policy: FATAL — پردازش ancestry backing ${ssrc} شکست؛ fail-closed"; return 91; }
        read -r crypt_hit2 _luks_hit2 cn2 <<< "${_anc_stat2}" || { echo "temp-policy: FATAL — پردازش آمار ancestry backing شکست؛ fail-closed"; return 91; }
        case "${crypt_hit2}" in
          *[!0-9]*|'') echo "temp-policy: FATAL — آمار ancestry «${_anc_stat2}» نامعتبر؛ fail-closed"; return 91 ;;
        esac
        if [ "${cn2}" = "-" ]; then cn2=""; fi
        if [ "${crypt_hit2}" -ge 1 ]; then
          if [ -z "${cn2}" ]; then echo "temp-policy: FATAL — crypt در ancestry backing ${ssrc} دیده شد ولی نام Mapper قابل‌اشتقاق نیست؛ fail-closed"; return 91; fi
          case "${cn2}" in dm-*) dp2="/dev/${cn2}" ;; *) dp2="/dev/mapper/${cn2}" ;; esac
          prc2=0; dm_crypt_coverage_proof "${dp2}" || prc2=$?
          if [ "${prc2}" = "0" ]; then
            echo "temp-policy: swap file ${src} روی filesystem رمزنگاری‌شدهٔ block-layer (backing=${ssrc}؛ fstype=${sfst}؛ تمام Segmentهای ${dp2} crypt و پیوسته) — ثبت در H1"
          elif [ "${prc2}" = "1" ]; then
            waiver_detail="${waiver_detail} kind=file src=${src} source=${ssrc} fstype=${sfst} maj:min=${bmm} mapper=${dp2} backing_type=${btyp} reason=crypt-proof-failed-not-all-crypt-or-not-contiguous;"
            echo "temp-policy: FATAL — swap file ${src} روی backing «${ssrc}»: پوشش dm-crypt کامل نیست؛ ترکیب crypt+linear یا crypt+integrity رمزنگاری اثبات‌شده نیست — فقط waiver صریح مالک ممکن است"; enc_all="no"
          else
            echo "temp-policy: FATAL — اثبات پوشش backing ${ssrc} ممکن نشد (RC=${prc2}) — fail-closed؛ حتی YK_TMP_ALLOW_SWAP=1 آن را مجاز نمی‌کند"; return 91
          fi
        else
          waiver_detail="${waiver_detail} kind=file src=${src} source=${ssrc} fstype=${sfst} maj:min=${bmm} backing_type=${btyp} reason=no-crypt-in-backing-ancestry;"
          echo "temp-policy: FATAL — swap file ${src} روی backing «${ssrc}» (fstype=${sfst}) بدون crypt در زنجیرهٔ block — fscrypt/نام mount/substring کافی نیست؛ فقط waiver صریح مالک ممکن است"; enc_all="no"
        fi ;;
      *)
        echo "temp-policy: FATAL — منبع swap ناشناس/parse-error: ${src} — fail-closed (تحت هیچ پرچمی قابل‌عبور نیست)"; return 91 ;;
    esac

  done
  # ۵) سازگاری snapshot پس از اثبات همهٔ recordها — بازخوانی کامل؛ هر تغییر قابل‌تشخیص ⇒ ۹۱؛ هیچ ادعای atomicity در برابر تغییرات هم‌زمان kernel مطرح نمی‌شود (محدودیت مستند):
  local _hex1
  _hex1=$(_yk_stream_hex "$_YK_BIN_CAT" -- "${swaps}") || { echo "temp-policy: FATAL — بازخوانی «${swaps}» برای بررسی سازگاری snapshot شکست؛ fail-closed"; return 91; }
  if [ "${_hex1}" != "${swap_hex}" ]; then
    echo "temp-policy: FATAL — «${swaps}» بین اعتبارسنجی اولیه و پایان اثبات همهٔ رکوردها تغییر کرد؛ snapshot ناسازگار؛ نتیجه نامعتبر؛ fail-closed (حتی YK_TMP_ALLOW_SWAP=1)"; return 91
  fi
    if [ "${enc_all}" = "yes" ]; then
    YK_SWAP_STATE=encrypted
    return 0
  fi
  # الزام v5.21 FIX 01: waiver فقط وقتی به این‌جا می‌رسیم که همهٔ recordها محلی block-backed و با هویت کاملاً اعتبارسنجی‌شده بودند (هر حالت دیگر ۹۱ داده شد)؛
  # نتیجهٔ waiver «WAIVED_UNENCRYPTED_SWAP» است — هرگز PASS_ENCRYPTED نیست؛ H1 باید waiver را صریح و با SOURCE/FSTYPE/MAJ:MIN/علت ثبت کند:
  if [ "${YK_TMP_ALLOW_SWAP:-0}" = "1" ]; then
    YK_SWAP_STATE=waived
    echo "temp-policy: WAIVED_UNENCRYPTED_SWAP — swap روشن است و رمزنگاری آن اثبات نشد؛ مالک صریحاً ریسک را پذیرفت (YK_TMP_ALLOW_SWAP=1)؛ وضعیت ثبت در H1: WAIVED_UNENCRYPTED_SWAP (نه اثبات رمزنگاری)؛ گزارش H1 باید دقیقاً همین وضعیت را صریح اعلام کند؛ ثبت الزامی:${waiver_detail}"; return 0
  fi
  echo "temp-policy: FATAL — swap روشن و رمزنگاری دقیق دستگاه/فایل آن اثبات نشد؛ اگر مالک آگاهانه ریسک را می‌پذیرد YK_TMP_ALLOW_SWAP=1 را صریحاً ست کند؛ وگرنه Gate متوقف می‌ماند — v5.16 FIX 01 (ارثی)"; return 90
}
dm_crypt_coverage_proof() {  # $1 = مسیر Mapper — return 0 PASS | return 1 FAIL | return 91 UNKNOWN/malformed — v5.21-errata FIX P9-A (streaming)؛ dmsetup rc بررسی می‌شود؛ هیچ فایلی ساخته نمی‌شود
  local devpath="$1"
  if [ -z "$_YK_BIN_DMSETUP" ]; then
    echo "dm-crypt-proof: UNKNOWN — dmsetup موجود نیست؛ اثبات پوشش Segmentها ممکن نیست (صرف crypto_LUKS/crypt در ancestry کافی نیست)؛ fail-closed"; return 91
  fi
  local _h
  _h=$(_yk_stream_hex "$_YK_BIN_DMSETUP" table "${devpath}") || { echo "dm-crypt-proof: UNKNOWN — "$_YK_BIN_DMSETUP" table «${devpath}» شکست (rc≠۰) یا خروجی خالی؛ fail-closed"; return 91; }
  _yk_hex_precheck "$_h" 1 || { echo "dm-crypt-proof: UNKNOWN — جدول dmsetup «${devpath}» شامل بایت NUL/CR یا ساختارشکسته یا newline پایانی ندارد؛ fail-closed"; return 91; }
  # توجه ساختاری: decode مستقیماً به awk لوله می‌شود (بدون capture در متغیر) تا ساختار newlineها دقیقاً حفظ شود؛ capture، newline پایانی را می‌جود و خط خالی را نامرئی می‌کند
  local n_badline
  n_badline=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" '(NF<4 || $1 !~ /^[0-9]+$/ || $2 !~ /^[0-9]+$/){c++} END{print c+0}') || { echo "dm-crypt-proof: UNKNOWN — decode/پردازش جدول «${devpath}» شکست؛ fail-closed"; return 91; }
  if [ "${n_badline}" != "0" ]; then
    echo "dm-crypt-proof: UNKNOWN — جدول dmsetup «${devpath}» شامل ${n_badline} سطر ناقص/خالی/غیرعددی (NF<4 یا start/length غیرعددی یا خط خالی)؛ fail-closed"; return 91
  fi
  local n_zero
  n_zero=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" 'NF>=4 && ($2+0)<=0 {c++} END{print c+0}') || { echo "dm-crypt-proof: UNKNOWN — decode/پردازش جدول «${devpath}» شکست؛ fail-closed"; return 91; }
  if [ "${n_zero}" != "0" ]; then
    echo "dm-crypt-proof: FAIL — جدول «${devpath}» شامل ${n_zero} Segment با length≤۰ است؛ fail-closed"; return 1
  fi
  local n_total
  n_total=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" 'NF>=4{c++} END{print c+0}') || { echo "dm-crypt-proof: UNKNOWN — decode/پردازش جدول «${devpath}» شکست؛ fail-closed"; return 91; }
  if [ "${n_total}" -lt 1 ]; then
    echo "dm-crypt-proof: UNKNOWN — جدول dmsetup «${devpath}» خالی یا بدون Segment قابل‌استفاده است؛ fail-closed"; return 91
  fi
  # v5.21-errata FIX B1 — سقف سخت اعداد صحیح (HIGH-01): AWK اعداد را double IEEE-754 می‌بیند؛ هر start/length باید (الف) دقیقاً ^[0-9]{1,16}$ باشد (عدد ۱۷ رقمی+ = overflow/خارج از محدوده ⇒ ۹۱)، (ب) ≤ ۲^۵۲ = 4503599627370496 باشد؛ بیش‌تر ⇒ ۹۱ (UNKNOWN)؛ با این سقف، هر مجموع s+l ≤ ۲^۵۳ و تمام مقایسه‌های sort -n/awk/bash نسبت به integer-exact هستند؛ هیچ gap یا overlap هرگز PASS نمی‌شود (گزینهٔ B صریح در دستور مالک):
  local n_bigint n_huge
  n_bigint=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" 'NF>=4 && (($1 !~ /^[0-9]{1,16}$/) || ($2 !~ /^[0-9]{1,16}$/)) { c++ } END { print c+0 }') || { echo "dm-crypt-proof: UNKNOWN — decode/پردازش جدول «${devpath}» شکست — fail-closed"; return 91; }
  if [ "${n_bigint}" != "0" ]; then
    echo "dm-crypt-proof: UNKNOWN — جدول «${devpath}» شامل start/length با بیش از ۱۶ رقم (overflow) یا فرمت غیرعددی است — fail-closed (هیچ gap/overlap PASS نمی‌شود)"; return 91
  fi
  n_huge=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" 'NF>=4 { if ($1 > 4503599627370496 || $2 > 4503599627370496) c++ } END { print c+0 }') || { echo "dm-crypt-proof: UNKNOWN — decode/پردازش جدول «${devpath}» شکست — fail-closed"; return 91; }
  if [ "${n_huge}" != "0" ]; then
    echo "dm-crypt-proof: UNKNOWN — جدول «${devpath}» شامل start/length بزرگ‌تر از ۲^۵۲ (4503599627370496) است؛ خارج از محدودهٔ محاسبهٔ دقیق AWK — fail-closed (هیچ gap/overlap PASS نمی‌شود)"; return 91
  fi
  local cov
  cov=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" 'NF>=4{printf "%s %s\n", $1, $2}' | LC_ALL=C "$_YK_BIN_SORT" -n -k1,1 | LC_ALL=C "$_YK_BIN_AWK" '
    NR==1 { if ($1+0 != 0) { print "BAD"; exit } prev=$1+0+$2+0; next }
    { s=$1+0; l=$2+0
      if (s <  prev) { print "BAD"; exit }   # overlap/duplicate
      if (s >  prev) { print "BAD"; exit }   # gap — محدودهٔ منطقی غیرپوشش‌داده‌شده
      prev=s+l }
    END { print "OK" }') || cov=ERROR
  if [ "${cov}" = "ERROR" ]; then
    echo "dm-crypt-proof: UNKNOWN — اجرای awk/sort روی جدول «${devpath}» شکست (ابزار شکست‌خورده / خروجی ناقص) — هیچ نتیجهٔ پوششی صادر نمی‌شود؛ fail-closed"; return 91
  fi
  if [ "${cov}" != "OK" ]; then
    echo "dm-crypt-proof: FAIL — جدول «${devpath}» دارای gap/overlap/شروع≠۰/Segment تکراری است (پوشش [۰..end) کامل نیست)؛ fail-closed"; return 1
  fi
  local n_crypt n_integrity n_other
  n_crypt=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" 'NF>=4 && $3=="crypt"{c++} END{print c+0}') || { echo "dm-crypt-proof: UNKNOWN — decode/پردازش جدول «${devpath}» شکست؛ fail-closed"; return 91; }
  n_integrity=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" 'NF>=4 && $3=="integrity"{c++} END{print c+0}') || { echo "dm-crypt-proof: UNKNOWN — decode/پردازش جدول «${devpath}» شکست؛ fail-closed"; return 91; }
  n_other=$(( n_total - n_crypt - n_integrity ))
  if [ "${n_integrity}" != "0" ] || [ "${n_other}" != "0" ]; then
    echo "dm-crypt-proof: FAIL — «${devpath}»: total=${n_total} crypt=${n_crypt} integrity=${n_integrity} سایر=${n_other} — هر محدودهٔ منطقی باید مستقل crypt باشد؛ integrity در Segment جدا مجوز رمزنگاری نیست؛ fail-closed"; return 1
  fi
  # --- DM-CRYPT POLICY (b) — Candidate (12) remediation, pass 2 (مالک، بخش §6 دستور ۲۰۲۶-۱۲-۲۲): allowlist صریح cipher/mode؛ هیچ silent expansion/exception نیست؛
  #     فقط aes-xts-plain64 مجوز دارد؛ هر چیز دیگر (از جمله aes-xts-plain) ⇒ UNKNOWN (۹۱) — نه FAIL و نه PASS؛
  #     دلیل رد aes-xts-plain: IV-generator از نوع «plain» محدودیت ۳۲-بیتی روی sector-number دارد؛ بدون اثباتِ صریحِ کرانِ حجم، تکرار IV روی حجم‌های بزرگ غیرقابل‌قبول است؛ هیچ exception میراثی وجود ندارد؛
  #     claim قبلی (فقط target=crypt + continuity) دیگر برای مسائل cipher/mode چیزی نمی‌گوید؛ همین صراحت بخشی از claim است؛ طول کلید یا همهٔ پارامترهای کرنل ادعا نمی‌شود.
  local n_badcipher
  n_badcipher=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" 'NF>=4 && $3=="crypt" && ($4 !~ /^aes-xts-plain64$/) { c++ } END { print c+0 }') || { echo "dm-crypt-proof: UNKNOWN — decode/پردازش جدول «${devpath}» شکست — fail-closed"; return 91; }
  if [ "${n_badcipher}" != "0" ]; then
    echo "dm-crypt-proof: UNKNOWN — «${devpath}» شامل ${n_badcipher} Segment با cipher/mode خارج از allowlist مصوب (aes-xts-plain64) است — policy (b) — UNKNOWN/fail-closed (هیچ ادعای رمزنگاری بدون صراحت cipher/mode صادر نمی‌شود)"; return 91
  fi
  echo "dm-crypt-proof: «${devpath}» — تمام ${n_crypt} Segment هدف crypt با cipher/mode مجاز (aes-xts-plain64) و پوشش پیوسته از صفر تا پایان دستگاه اثبات شد"; return 0
}

# اثبات backing واقعی /tmp — streaming و صفر-فایل؛ یک‌بار در هر اجرای منطقه (زمان source)؛ نتیجه با export در همهٔ زیرشل‌ها (از جمله command substitutionها) دیده می‌شود:
#   tmpfs|ramfs = قرارداد scratch تعریف‌شده (mem-backed؛ بدون ancestry) — مستقل آزمایش می‌شود؛
#   ext2|ext3|ext4|xfs|btrfs|zfs|f2fs = بلاک‌محلی شناخته‌شده؛ SOURCE باید ^/dev/ باشد؛ TYPE ∈ disk|part|crypt|lvm|md؛ MAJ:MIN سازگار؛ ancestry بدون Loop در هیچ سطح؛
#   هر چیز دیگر (شبکه/overlay/ناشناخته/غیرقابل‌اثبات/Loop/mismatch/CR/LF/NUL) ⇒ ۹۱؛ هیچ ALLOW_DISK یا waiver این کنترل را دور نمی‌زند. ZERO FILE قبل از تکمیل اثبات.
_yk_scratch_prove() {  # $1 = مسیر swaps (اختیاری؛ پیش‌فرض /proc/swaps) — v5.21-errata FIX P9-A/C — ترتیب اجباری: (۱)findmnt/tmp هویت بایت‌محور (۲)tmpfs/ramfs یا اثبات کامل disk/ancestry (۳)اثبات /proc/swaps بدون هیچ فایل (۴)فقط پس از هر دو ⇒ YK_SCRATCH_PROVEN=1؛ هر شکست ⇒ بدون هیچ success cache؛ env هرگز معتبر نیست
  [ "${YK_SCRATCH_PROVEN:-0}" = "1" ] && return 0
  local _h _src _fst _mm _btype _bmaj _btype0 _bmaj0 _s0
  # ۱) خروجی خام findmnt — هگز جریان؛ بدون نوشتن فایل
  _h=$(_yk_stream_hex "$_YK_BIN_FINDMNT" -n -o SOURCE,FSTYPE,MAJ:MIN -T /tmp) || return 91
  _yk_hex_precheck "$_h" 0 || return 91
  local _s0; _s0=$(_yk_hex_decode "$_h") || return 91
  _s0=$(_yk_strip_trailing_spaces "$_s0") || return 91   # پد پایانی smartcols (util-linux 2.41.5: findmnt -o SOURCE,FSTYPE,MAJ:MIN با یک 0x20 پایانی چاپ می‌کند) — پد محتوا نیست
  if ! (set -o pipefail; printf '%s\n' "$_s0" | LC_ALL=C "$_YK_BIN_GREP" -qxE '^[A-Za-z0-9._/:-]+[[:space:]]+[A-Za-z0-9._-]+[[:space:]]+[0-9]+:[0-9]+$'); then return 91; fi
  local _s; _s="$_s0"   # فقط پس از اثبات بایت‌محور؛ بدون NUL/CR/کنترلی و یک خط و بدون پد پایانی ⇒ command substitution ایمن
  read -r _src _fst _mm <<< "$_s" || return 91
  _yk_exact_value_ok "${_src}" '^[A-Za-z0-9._/:-]+$' || return 91
  _yk_exact_value_ok "${_fst}" '^[A-Za-z0-9._-]+$' || return 91
  _yk_exact_value_ok "${_mm}"  '^[0-9]+:[0-9]+$'  || return 91
  case "${_fst}" in
    tmpfs|ramfs)
      : ;;
    ext2|ext3|ext4|xfs|btrfs|zfs|f2fs)
      case "${_src}" in /dev/*) : ;; *) return 91 ;; esac
      # ۲) TYPE دستگاه — streaming
      _h=$(_yk_stream_hex "$_YK_BIN_LSBLK" -nd -o TYPE -- "${_src}") || return 91
      _yk_hex_precheck "$_h" 0 || return 91
      _btype0=$(_yk_hex_decode "$_h") || return 91
      _btype0=$(_yk_strip_trailing_spaces "$_btype0") || return 91
      (set -o pipefail; printf '%s\n' "$_btype0" | LC_ALL=C "$_YK_BIN_GREP" -qxE '^[A-Za-z0-9._-]+$') || return 91
      _btype="$_btype0"
      case "${_btype}" in disk|part|crypt|lvm|md) : ;; *) return 91 ;; esac
      # ۳) MAJ:MIN سازگاری — streaming
      _h=$(_yk_stream_hex "$_YK_BIN_LSBLK" -n -o MAJ:MIN -- "${_src}") || return 91
      _yk_hex_precheck "$_h" 0 || return 91
      _bmaj0=$(_yk_hex_decode "$_h") || return 91
      _bmaj0=$(_yk_strip_trailing_spaces "$_bmaj0") || return 91
      (set -o pipefail; printf '%s\n' "$_bmaj0" | LC_ALL=C "$_YK_BIN_GREP" -qxE '^[0-9]+:[0-9]+$') || return 91
      _bmaj="$_bmaj0"
      [ "${_bmaj}" = "${_mm}" ] || return 91
      # ۴) ancestry کامل — streaming (صفر فایل روی backing اثبات‌نشده)؛ Loop در هر سطح ⇒ ۹۱
      _h=$(_yk_stream_hex "$_YK_BIN_LSBLK" -s -n -o TYPE,FSTYPE,NAME -- "${_src}") || return 91
      _yk_hex_precheck "$_h" 1 || return 91
      if ! (set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" '
        NF==0 { bad=1; next }
        index($0,"\r") { bad=1; next }
        NF<2 || NF>3 { bad=1; next }
        $1=="loop" { loop_hit=1; next }
        $1 !~ /^[A-Za-z0-9._-]+$/ { bad=1; next }
        NF==3 { if ($2 !~ /^([A-Za-z0-9._-]+|-)$/ || $3 !~ /^[A-Za-z0-9._\/-]+$/) bad=1; next }
        NF==2 { if ($2 !~ /^[A-Za-z0-9._\/-]+$/) bad=1; next }
        END { if (loop_hit) exit 91; if (NR==0 || bad) exit 1; exit 0 }'); then
        return 91
      fi
      : ;;
    *)
      return 91 ;;
  esac
  # v5.21-errata FIX P9-A — اثبات مستقل /proc/swaps (یا $1) پس از هویت backing و پیش از هر success cache؛
  #   فایل موقت ساخته نمی‌شود؛ env معتبر نیست؛ swap روشن اثبات‌نشده (بدون waiver صریح) ⇒ ۹۰؛ هر ابهام ⇒ ۹۱؛ هر دو شکست‌خورده‌اند ⇒ هیچ success cache export نمی‌شود:
  _yk_swap_proof "${1:-}"; local _sw=$?
  if [ "${_sw}" != "0" ]; then return "${_sw}"; fi
  export YK_SWAP_STATE           # off | encrypted | waived — فقط در همین شل و پس از اثبات واقعی ثبت می‌شود
  export YK_SCRATCH_PROVEN=1     # فقط پس از اثبات هم backing scratch و هم swap
  return 0
}
_yk_tmpfile() {  # مسیر فایل موقت جدید یا rc=۹۱ — کش اثبات (export‌شده) در همهٔ زیرشل‌ها معتبر است؛ در نبود کش، اثبات فوراً در همین شل اجرا می‌شود؛ سپس placement سطح پایین
  [ "${YK_SCRATCH_PROVEN:-0}" = "1" ] || { _yk_scratch_prove || return 91; }
  _yk_tmpfile_raw
}
# v5.21-errata FIX P6-H — اثبات backing /tmp یک‌بار و زمان source در شل جاری (پیش از هر جریان اصلی و هر slice)؛ شکست ⇒ توقف کامل (۹۱) پیش از هر پردازش؛ موفقیت ⇒ export برای همهٔ command substitutionها:
_yk_scratch_prove || exit 91

_yk_raw_has_nul() {  # $1 = فایل — rc=۰ اگر شامل بایت NUL باشد (محتوا هیچ‌گاه وارد متغیر بَش نمی‌شود)
  if (set -o pipefail; LC_ALL=C "$_YK_BIN_TR" -d '\000' < "$1" | "$_YK_BIN_CMP" -s - "$1"); then return 1; else return 0; fi
}

_yk_last_byte_hex() {  # $1 = فایل — چاپ هگز ۲کاراکتری آخرین بایت؛ rc=۰ ⇔ wc/od موفق و فایل ≥۱ بایت؛ هر شکست/نبود ابزار ⇒ rc=۱ (هرگز خالی معادل بایت معتبر نیست)
  local _f="$1" _sz _h
  _sz=$("$_YK_BIN_WC" -c < "${_f}" 2>/dev/null) || return 1
  case "${_sz}" in ''|*[!0-9]*) return 1 ;; esac
  [ "${_sz}" -ge 1 ] || return 1
  _h=$(LC_ALL=C "$_YK_BIN_OD" -An -tx1 -j $((${_sz} - 1)) -- "${_f}" 2>/dev/null) || return 1
  _h=$(set -o pipefail; printf '%s' "${_h}" | LC_ALL=C "$_YK_BIN_TR" -d '[:space:]') || return 1
  [ -n "${_h}" ] || return 1
  printf '%s' "${_h}"
}
# v5.21-errata FIX P4-H — canonicalization مسیر TMP فقط با realpath -z و فایل موقت بایت‌محور (هرگز command substitution روی خروجی خام):
#   ورودی: مطلق + بدون CR/LF؛ خروجی: دقیقاً یک NUL پایانی (delimiter منعقد) و هیچ NUL دیگری؛ بدون CR/LF؛ مطلق؛
#   دقیقاً یک NUL پایانی مجاز؛ هر NUL اضافه/حذف delimiter/CR/LF/بایت اضافی ⇒ rc=۹۱ (YK_PATH_REASON).
_yk_realpath_exact() {  # $1 = ورودی مسیر (مطلق) — ۰ ⇔ YK_REALPATH بایت‌دقیق اثبات شد؛ rc=۹۱ در هر ابهام
  local _in="$1" _f _rc _sz _n _last _c1
  YK_PATH_REASON=""
  case "${_in}" in
    '') YK_PATH_REASON="input-empty"; return 91 ;;
    *$'\n'*|*$'\r'*) YK_PATH_REASON="input-cr-lf"; return 91 ;;
    /*) : ;;
    *) YK_PATH_REASON="input-relative"; return 91 ;;
  esac
  _f=$(_yk_tmpfile) || { YK_PATH_REASON="tmpfile"; return 91; }
  "$_YK_SYS_REALPATH" -z -- "${_in}" > "${_f}" 2>/dev/null; _rc=$?
  if [ "${_rc}" != "0" ]; then "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-rc"; return 91; fi
  _sz=$("$_YK_BIN_WC" -c < "${_f}" 2>/dev/null) || { "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-wc"; return 91; }
  case "${_sz}" in ''|*[!0-9]*) "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-wc"; return 91 ;; esac
  if [ "${_sz}" -lt 2 ]; then "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-short"; return 91; fi
  _n=$(set -o pipefail; LC_ALL=C "$_YK_BIN_TR" -d -c '\000' < "${_f}" 2>/dev/null | "$_YK_BIN_WC" -c) || { "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-nul-count"; return 91; }
  if [ "${_n}" != "1" ]; then "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-nul-count"; return 91; fi
  _last=$(_yk_last_byte_hex "${_f}") || { "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-byte"; return 91; }
  if [ "${_last}" != "00" ]; then "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-delim"; return 91; fi
  "$_YK_BIN_TRUNCATE" -s -1 "${_f}" || { "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-truncate"; return 91; }
  if ! (set -o pipefail; LC_ALL=C "$_YK_BIN_TR" -d '\r\n' < "${_f}" | "$_YK_BIN_CMP" -s - "${_f}"); then "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-cr-lf"; return 91; fi
  if _yk_raw_has_nul "${_f}"; then "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-nul-extra"; return 91; fi
  if [ ! -s "${_f}" ]; then "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-empty"; return 91; fi
  _c1=$("$_YK_BIN_HEAD" -c1 "${_f}") || { "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-head"; return 91; }
  if [ "${_c1}" != "/" ]; then "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-relative"; return 91; fi
  YK_REALPATH=$("$_YK_BIN_CAT" "${_f}"); _rc=$?
  "$_YK_BIN_RM" -f -- "${_f}"
  if [ "${_rc}" != "0" ]; then YK_PATH_REASON="realpath-read"; YK_REALPATH=""; return 91; fi
  case "${YK_REALPATH}" in *$'\n'*|*$'\r'*) YK_PATH_REASON="realpath-cr-lf"; YK_REALPATH=""; return 91 ;; esac
  return 0
}

swap_policy_check() {   # $1 = مسیر swaps (اختیاری؛ پیش‌فرض /proc/swaps) — v5.21-errata P9: wrapper روی موتور streaming «_yk_swap_proof»؛ قرارداد v5.21 حفظ شد: return 0 = ok ؛ return 90/91 = fail-closed (Gate متوقف)
  _yk_swap_proof "${1:-}"
}
fscrypt_proof() {  # $1 = target dir ؛ $2 = fstype — return 0 فقط با policy اثبات‌شدهٔ همان دایرکتوری؛ return 91 = UNKNOWN/ابهام خروجی؛ وگرنه 1
  case "$2" in ext4|f2fs|btrfs) ;; *) return 1 ;; esac
  [ "${YK_TMP_ALLOW_FSCRYPT:-0}" = "1" ] || return 1
  if [ -z "$_YK_BIN_FSCRYPT" ]; then echo "tmp-disk: UNKNOWN — fscrypt ابزار موجود نیست؛ fscrypt اثبات‌شدنی نیست؛ fail-closed"; return 91; fi
  local rc n_status n_yes n_no n_bad n_blank _fsc _fsc_out
  _fsc=$(_yk_tmpfile) || { echo "tmp-disk: UNKNOWN — ایجاد فایل موقت شکست؛ fail-closed"; return 91; }
  "$_YK_BIN_FSCRYPT" status -- "$1" > "$_fsc" 2>/dev/null; rc=$?   # FIX E3-H — بایت‌های خام در فایل موقت امن حفظ می‌شوند؛ هیچ normalization انجام نمی‌شود
  if [ "${rc}" != "0" ]; then "$_YK_BIN_RM" -f -- "$_fsc"; echo "tmp-disk: UNKNOWN — «fscrypt status» روی $1 ناموفق بود (rc=${rc})؛ fail-closed (نه PASS خاموش)"; return 91; fi
  if _yk_raw_has_nul "$_fsc"; then "$_YK_BIN_RM" -f -- "$_fsc"; echo "tmp-disk: UNKNOWN — خروجی «fscrypt status» شامل بایت NUL است؛ fail-closed"; return 91; fi
  # v5.21-errata FIX E3 — هیچ trim whitespace وجود ندارد: مقایسهٔ canonical با بایت خام خط ($0) است؛ تشخیص خط «شبیهِ» Encrypted: فقط با tolower بدون تغییر بایت خط؛ هر خطی که exact canonical «Encrypted: yes|no» نباشد (شامل هر whitespace ابتدا/انتها/وسط) malformed شمرده می‌شود ⇒ ۹۱
  # الزام v5.21 FIX 02 — پیشوند «Encrypted:» نسبت به تمام حالت‌های حروف بزرگ/کوچک تشخیص داده می‌شود (tolower روی هر خط)؛ هیچ شکل case-variant از قلم نمی‌افتد؛
  #   پس از شناسایی، فقط متن canonical مورد توافق پذیرفته می‌شود: «Encrypted: yes» یا «Encrypted: no» (دقیقاً کل‌خط؛ بدون هیچ suffix/prefix)؛ دقیقاً یک خط وضعیت لازم است؛ هر چیز دیگر ⇒ ۹۱:
  _fsc_out=$(set -o pipefail; LC_ALL=C "$_YK_BIN_AWK" '
    NF==0 { blank++; next }   # FIX E3-H — هر خط خالی (حتی انتهایی) malformed است؛ هیچ normalization اعمال نمی‌شود
    { s=$0
      t=tolower(s); gsub(/^[[:space:]]+|[[:space:]]+$/, "", t)
      if (t ~ /^encrypted:/) {
        tot++
        if (s=="Encrypted: yes") yes++
        else if (s=="Encrypted: no") no++
        else bad++
      }
    }
    END { printf "%d %d %d %d %d", tot+0, yes+0, no+0, bad+0, blank+0 }' "$_fsc") || { "$_YK_BIN_RM" -f -- "$_fsc"; echo "tmp-disk: UNKNOWN — پردازش خروجی «fscrypt status» شکست؛ fail-closed"; return 91; }
  read -r n_status n_yes n_no n_bad n_blank <<< "${_fsc_out}" || { "$_YK_BIN_RM" -f -- "$_fsc"; echo "tmp-disk: UNKNOWN — پردازش خروجی fscrypt شکست؛ fail-closed"; return 91; }
  "$_YK_BIN_RM" -f -- "$_fsc"
  if [ "${n_status}" != "1" ] || [ "${n_bad}" != "0" ] || [ "${n_blank}" != "0" ]; then
    echo "tmp-disk: UNKNOWN — وضعیت fscrypt مبهم/خراب است (status_lines=${n_status}؛ yes=${n_yes}؛ no=${n_no}؛ malformed=${n_bad}؛ blank_lines=${n_blank})؛ فقط دقیقاً یک خط canonical «Encrypted: yes|no» بدون هیچ خط خالی/newline اضافی پذیرفته می‌شود؛ fail-closed"; return 91
  fi
  if [ "${n_yes}" = "1" ]; then
    echo "tmp-disk: fscrypt policy فعال برای $1 (fstype=$2) با «fscrypt status» همان دایرکتوری (Encrypted: yes) اثبات شد؛ ثبت در H1"; return 0
  fi
  echo "tmp-disk: FAIL — fscrypt برای $1 فعال نیست (Encrypted: no)؛ fail-closed"; return 1
}
tmp_disk_encryption_check() {  # $1 = مسیر TMP (کانونیکال) — return 0 = اثبات‌شده؛ return 1 = اثبات‌نشده (محلی block-backed شناخته‌شده)؛ return 91 = ناخوانا/نامعتبر/ناشناخته/ابهام
  local target="$1" src="${TMP_SOURCE:-}" fstype="${TMP_FSTYPE:-}" mm="${TMP_MAJMIN:-}"
  TMP_SRC_KIND=""
  # مقادیر باید از snapshot منسجم مرحلهٔ derivation بیایند؛ هیچ مقدار env پذیرش نمی‌شود؛ هر فیلد مستقل اعتبارسنجی می‌شود:
  [ -n "${src}" ] && [ -n "${fstype}" ] && [ -n "${mm}" ] || { TMP_SRC_KIND="unknown"; echo "tmp-disk: MALFORMED — snapshot TMP ناقص است (SOURCE/FSTYPE/MAJ:MIN)؛ fail-closed"; return 91; }
  _yk_exact_value_ok "${mm}" '^[0-9]+:[0-9]+$' || { TMP_SRC_KIND="unknown"; echo "tmp-disk: UNKNOWN — MAJ:MIN نامعتبر («${mm}»)؛ fail-closed؛ هیچ ادعای اثبات صادر نمی‌شود"; return 91; }
  _yk_exact_value_ok "${fstype}" '^[A-Za-z0-9._-]+$' || { TMP_SRC_KIND="unknown"; echo "tmp-disk: MALFORMED — FSTYPE نامعتبر («${fstype}»)؛ fail-closed"; return 91; }
  # ۱) طبقه‌بندی مستقل FSTYPE (allowlist صریح؛ هیچ wildcard):
  case "${fstype}" in
    tmpfs|ramfs)
      TMP_SRC_KIND="memory"
      echo "tmp-disk: FAIL — tmpfs/ramfs باید فقط از گیت swap عبور کند؛ fail-closed"; return 1 ;;
    overlay|aufs|nfs|nfs4|cifs|smb|smb3|fuse.*|sshfs|9p|s3fs|davfs|none)
      TMP_SRC_KIND="network_or_overlay"
      echo "tmp-disk: FAIL — filesystem شبکه‌ای/overlay «${fstype}» (source=${src}) بدون اثبات رمزنگاری block-layer؛ fail-closed"; return 1 ;;
    ext2|ext3|ext4|xfs|btrfs|zfs|f2fs)
      : # allowlist دقیق محلی (FIX 02) — فقط این‌ها وارد مسیر بررسی دیسک می‌شوند؛ هر چیز دیگر UNSUPPORTED است:
      ;;
    *)
      TMP_SRC_KIND="unknown"
      echo "tmp-disk: UNKNOWN — FSTYPE «${fstype}» خارج از allowlist محلی شناخته‌شده (ext2|ext3|ext4|xfs|btrfs|zfs|f2fs)؛ fail-closed — هیچ پرچمی آن را مجاز نمی‌کند"; return 91 ;;
  esac
  # ۲) مسیر بلاک: SOURCE باید ^/dev/[A-Za-z0-9._/-]+$ و TYPE دستگاه ("$_YK_BIN_LSBLK" -nd -o TYPE) یکی از disk|part|crypt|lvm|md باشد؛ MAJ:MIN دقیقاً مطابقmount:
  case "${src}" in
    ""|none|unknown|\?)
      TMP_SRC_KIND="unknown"; echo "tmp-disk: MALFORMED — SOURCE=«${src}»؛ fail-closed"; return 91 ;;
    /dev/*)
      _yk_exact_value_ok "${src}" '^/dev/[A-Za-z0-9._/-]+$' || { TMP_SRC_KIND="unknown"; echo "tmp-disk: MALFORMED — SOURCE نامعتبر («${src}»)؛ fail-closed"; return 91; }
      TMP_SRC_KIND="block"
      local btype bmaj
      if _yk_raw_scalar '^[A-Za-z0-9._-]+$' "$_YK_BIN_LSBLK" -nd -o TYPE -- "${src}"; then btype=${YK_SCALAR}; else btype=""; fi
      case "${btype}" in
        disk|part|crypt|lvm|md) : ;;
        *) TMP_SRC_KIND="unknown"; echo "tmp-disk: UNKNOWN — TYPE دستگاه «${src}» («${btype:-empty}») قابل‌قبول نیست؛ fail-closed"; return 91 ;;
      esac
      if ! _yk_raw_scalar '^[0-9]+:[0-9]+$' "$_YK_BIN_LSBLK" -n -o MAJ:MIN -- "${src}"; then
        TMP_SRC_KIND="unknown"; echo "tmp-disk: UNKNOWN — MAJ:MIN دستگاه backing «${src}» استخراج/اعتبارسنجی نشد (rc≠۰ / NUL / چندخطی / رکورد خالی / newline اضافی)؛ fail-closed"; return 91
      fi
      bmaj=${YK_SCALAR}
      if [ "${bmaj}" != "${mm}" ]; then
        TMP_SRC_KIND="unknown"; echo "tmp-disk: MALFORMED — MAJ:MIN mount (${mm}) با MAJ:MIN دستگاه (${bmaj}) نامطابق است؛ fail-closed"; return 91
      fi
      local crypt_name luks_hit devpath prc _anc_text3 _anc_stat3 _an3_crypt _an3_luks _an3_name
      if ! _yk_ancestry_ok "$_YK_BIN_LSBLK" -s -n -o TYPE,FSTYPE,NAME -- "${src}"; then
        if [ "${YK_ANC_REASON:-malformed}" = "loop" ]; then TMP_SRC_KIND="unknown"; echo "tmp-disk: UNKNOWN — دستگاه loop در زنجیرهٔ ancestry ${src} شناسایی شد (در هر سطح)؛ backing فایل آن قابل‌بررسی نیست؛ fail-closed؛ حتی با YK_TMP_ALLOW_DISK=1"; return 91; fi
        TMP_SRC_KIND="unknown"; echo "tmp-disk: UNKNOWN — ancestry ${src} malformed/خالی/دارای NUL است (خط خالی/CR/فیلد نامنظم)؛ fail-closed"; return 91
      fi
      _anc_text3=$(_yk_hex_decode "${YK_ANC_HEX}") || { TMP_SRC_KIND="unknown"; echo "tmp-disk: FATAL — decode ancestry ${src} شکست؛ fail-closed"; return 91; }
      _anc_stat3=$(set -o pipefail; printf '%s' "${_anc_text3}" | LC_ALL=C "$_YK_BIN_AWK" '
        $1=="crypt" { c++; if (name == "") name = $3 }
        $2 ~ /^crypto_LUKS/ { l++ }
        END { printf "%d %d %s", c+0, l+0, (name == "" ? "-" : name) }') || { TMP_SRC_KIND="unknown"; echo "tmp-disk: FATAL — پردازش ancestry ${src} شکست؛ fail-closed"; return 91; }
      read -r _an3_crypt _an3_luks _an3_name <<< "${_anc_stat3}" || { TMP_SRC_KIND="unknown"; echo "tmp-disk: FATAL — پردازش آمار ancestry شکست؛ fail-closed"; return 91; }
      case "${_an3_crypt}" in *[!0-9]*|'') TMP_SRC_KIND="unknown"; echo "tmp-disk: FATAL — آمار ancestry «${_anc_stat3}» نامعتبر (crypt)؛ fail-closed"; return 91 ;; esac
      case "${_an3_luks}" in *[!0-9]*|'') TMP_SRC_KIND="unknown"; echo "tmp-disk: FATAL — آمار ancestry «${_anc_stat3}» نامعتبر (luks)؛ fail-closed"; return 91 ;; esac
      if [ "${_an3_luks}" -gt 0 ]; then luks_hit=yes; else luks_hit=no; fi
      crypt_name="${_an3_name}"
      if [ "${crypt_name}" = "-" ]; then crypt_name=""; fi
      if [ -z "${crypt_name}" ]; then
        if [ "${luks_hit}" = "yes" ]; then
          TMP_SRC_KIND="unknown"; echo "tmp-disk: UNKNOWN — crypto_LUKS در ancestry ${src} دیده شد ولی Mapper مربوطه قابل‌اشتقاق نیست؛ fail-closed"; return 91
        fi
        local f_rc
        f_rc=0; fscrypt_proof "${target}" "${fstype}" || f_rc=$?
        if [ "${f_rc}" = "0" ]; then return 0; fi
        [ "${f_rc}" = "91" ] && { TMP_SRC_KIND="unknown"; return 91; }
        echo "tmp-disk: FAIL — هیچ crypt در زنجیرهٔ block خودِ ${src} (fstype=${fstype}؛ maj:min=${mm}) نیست و fscrypt هم اثبات نشد؛ وجود LUKS نامرتبط در سیستم کافی نیست"; return 1
      fi
      # الزام v5.19 FIX 01: crypto_LUKS به‌تنهایی PASS نمی‌دهد؛ هر دو مسیر (LUKS و crypt-only) از یک اعتبارسنجی مشترک Segment می‌گذرند؛
      # جدول Mapper همین دستگاه باید بررسی شود؛ dmsetup غایب ⇒ ۹۱ (صرف crypto_LUKS هرگز PASS نیست):
      case "${crypt_name}" in dm-*) devpath="/dev/${crypt_name}" ;; *) devpath="/dev/mapper/${crypt_name}" ;; esac
      prc=0; dm_crypt_coverage_proof "${devpath}" || prc=$?
      if [ "${prc}" = "0" ]; then
        if [ "${luks_hit}" = "yes" ]; then
          echo "tmp-disk: TMP روی ${src} (fstype=${fstype}؛ maj:min=${mm}) — crypto_LUKS در ancestry همان دستگاه + تمام Segmentهای ${devpath} crypt/پیوسته اثبات شد؛ ثبت در H1"
        else
          echo "tmp-disk: TMP روی ${src} (maj:min=${mm}؛ ${devpath}) — تمام Segmentهای Mapper هدف crypt و پوشش پیوستهٔ [۰..end) اثبات شد؛ ثبت در H1"
        fi
        return 0
      fi
      if [ "${prc}" = "1" ]; then
        echo "tmp-disk: FAIL — پوشش کامل dm-crypt برای ${devpath} اثبات نشد (Segment غیرcrypt یا gap/overlap/شروع≠۰ یا length≤۰)؛ fail-closed"; return 1
      fi
      TMP_SRC_KIND="unknown"; return 91 ;;
    *)
      TMP_SRC_KIND="unknown"
      echo "tmp-disk: UNKNOWN — SOURCE=«${src}» برای اثبات رمزنگاری معتبر نیست (انتظار ^/dev/)؛ fail-closed"; return 91 ;;
  esac
}
# ===== v5.19 FIX 03 + v5.21-errata FIX P4-H — TMP_REAL/TMP_FSTYPE مستقل و امن (هیچ مقدار env به‌عنوان مدرک پذیرفته نمی‌شود؛ هر دو اسکریپت یکسان) =====
#   canonicalization فقط با realpath -z از طریق فایل موقت بایت‌محور؛ دقیقاً یک NUL پایانی (delimiter) مجاز؛ هر NUL اضافه/CR/LF ⇒ ۹۱؛
# ورودی فقط YK_TMPDIR (اولویت) یا TMPDIR؛ خالی/نسبی/symlink/غیرقابل‌canonicalization/غیرقابل‌دسترسی ⇒ FATAL (۹۱)؛
#   مقادیر آمادهٔ TMP_REAL/TMP_FSTYPE محیطی پاک/بازنویسی می‌شوند؛ realpath روی ورودی؛ Mount ID واقعی از findmnt (هرگز TARGET|MAJ:MIN)؛
#   Snapshot = دقیقاً یک رکورد شامل MountID،SOURCE،FSTYPE،TARGET،MAJ:MIN (اعتبارسنجی مستقل هر فیلد)؛
#   هر ناسازگاری/ناکام‌بودن/چند‌رکوردی ⇒ fail-closed؛ هیچ فرض shell مشترک بین Backup و Restore وجود ندارد.
unset TMP_REAL TMP_FSTYPE TMP_SOURCE TMP_MAJMIN TMP_MOUNT_ID TMP_TARGET TMP_SRC_KIND
TMP_REAL=""; TMP_FSTYPE=""; TMP_SOURCE=""; TMP_MAJMIN=""; TMP_MOUNT_ID=""; TMP_TARGET=""; TMP_SRC_KIND=""
_tmp_src="${YK_TMPDIR:-${TMPDIR:-}}"
if [ -z "${_tmp_src}" ]; then
  echo "FATAL: مسیر موقت تعریف نشده — YK_TMPDIR (توصیه) یا TMPDIR باید صریحاً ست شود؛ fail-closed (نه /tmp خاموش)"; exit 91
fi
case "${_tmp_src}" in *$'\n'*|*$'\r'*) echo "FATAL: مسیر موقت شامل بایت CR/LF است — fail-closed"; exit 91 ;; esac
case "${_tmp_src}" in /*) : ;; *) echo "FATAL: مسیر موقت نسبی است («${_tmp_src}») — fail-closed"; exit 91 ;; esac
if [ -L "${_tmp_src}" ]; then echo "FATAL: مسیر موقت symlink است («${_tmp_src}») — مسیر مبهم؛ fail-closed"; exit 91; fi
if [ ! -d "${_tmp_src}" ] || [ ! -w "${_tmp_src}" ]; then echo "FATAL: مسیر موقت دایرکتوری خواندنی/نوشتنی نیست («${_tmp_src}») — fail-closed"; exit 91; fi
if ! _yk_realpath_exact "${_tmp_src}"; then echo "FATAL: realpath روی «${_tmp_src}» شکست یا مسیر canonical مبهم/غیرقابل‌اثبات تولید کرد (${YK_PATH_REASON:-unknown}) — fail-closed"; exit 91; fi
TMP_REAL="${YK_REALPATH}"
if [ ! -d "${TMP_REAL}" ]; then echo "FATAL: TMP_REAL «${TMP_REAL}» دایرکتوری نیست — fail-closed"; exit 91; fi
if ! _yk_raw_scalar '^[0-9]+[[:space:]]+[^[:space:]].*$' "$_YK_BIN_FINDMNT" -n -o ID,SOURCE,FSTYPE,TARGET,MAJ:MIN -T "${TMP_REAL}"; then echo "FATAL: findmnt برای ${TMP_REAL} شکست یا خروجی خام نامعتبر تولید کرد (rc≠۰ / NUL / چندخطی / خط خالی / newline اضافی)؛ fail-closed"; exit 91; fi
TMP_SNAP=${YK_SCALAR}
_snap_nf=$("$_YK_BIN_AWK" '{print NF}' <<< "${TMP_SNAP}") || { echo "FATAL: awk روی snapshot TMP شکست؛ fail-closed"; exit 91; }
[ "${_snap_nf}" = "5" ] || { echo "FATAL: رکورد snapshot TMP باید دقیقاً ۵ فیلد داشته باشد (یافت شد: ${_snap_nf}) — fail-closed"; exit 91; }
_snap_n=$("$_YK_BIN_AWK" 'NF{c++} END{print c+0}' <<< "${TMP_SNAP}") || { echo "FATAL: awk شمارش snapshot TMP شکست؛ fail-closed"; exit 91; }
if [ "${_snap_n}" != "1" ]; then
  echo "FATAL: snapshot TMP دقیقاً یک رکورد باید داشته باشد (یافت شد: ${_snap_n}): «${TMP_SNAP}» — fail-closed"; exit 91
fi
TMP_MOUNT_ID=$("$_YK_BIN_AWK" '{print $1}' <<< "${TMP_SNAP}") || exit 91
TMP_SOURCE=$("$_YK_BIN_AWK" '{print $2}' <<< "${TMP_SNAP}") || exit 91
TMP_FSTYPE=$("$_YK_BIN_AWK" '{print $3}' <<< "${TMP_SNAP}") || exit 91
TMP_TARGET=$("$_YK_BIN_AWK" '{print $4}' <<< "${TMP_SNAP}") || exit 91
TMP_MAJMIN=$("$_YK_BIN_AWK" '{print $5}' <<< "${TMP_SNAP}") || exit 91
for _v in "${TMP_MOUNT_ID}" "${TMP_SOURCE}" "${TMP_FSTYPE}" "${TMP_TARGET}" "${TMP_MAJMIN}"; do
  if [ -z "${_v}" ] || [ "${_v}" = "-" ]; then echo "FATAL: snapshot TMP ناکامل است (ID/SOURCE/FSTYPE/TARGET/MAJ:MIN): «${TMP_SNAP}» — fail-closed"; exit 91; fi
done
_yk_exact_value_ok "${TMP_MOUNT_ID}" '^[0-9]+$' || { echo "FATAL: Mount ID نامعتبر («${TMP_MOUNT_ID}») — انتظار ^[0-9]+؛ fail-closed"; exit 91; }
_yk_exact_value_ok "${TMP_MAJMIN}" '^[0-9]+:[0-9]+$' || { echo "FATAL: MAJ:MIN نامعتبر («${TMP_MAJMIN}») — هیچ ادعای اثبات دستگاه صادر نمی‌شود؛ fail-closed"; exit 91; }
_yk_exact_value_ok "${TMP_FSTYPE}" '^[A-Za-z0-9._-]+$' || { echo "FATAL: FSTYPE نامعتبر («${TMP_FSTYPE}») — fail-closed"; exit 91; }
case "${TMP_TARGET}" in /*) : ;; *) echo "FATAL: TARGET نامعتبر («${TMP_TARGET}») — fail-closed"; exit 91 ;; esac
unset _tmp_src _v _snap_n TMP_SNAP
check_tmp_mount_identity() {  # $1 = برچسب نقطه — مقایسهٔ کامل Mount ID + TARGET + SOURCE + FSTYPE + MAJ:MIN؛ هر ناسازگاری ⇒ FATAL ۹۱ (TOCTOU guard)
  local label="$1" snap n id src fst tgt mm _snap_nf2
  if ! _yk_raw_scalar '^[0-9]+[[:space:]]+[^[:space:]].*$' "$_YK_BIN_FINDMNT" -n -o ID,SOURCE,FSTYPE,TARGET,MAJ:MIN -T "${TMP_REAL}"; then echo "FATAL(${label}): findmnt شکست یا خروجی خام نامعتبر تولید کرد (rc≠۰ / NUL / چندخطی / خط خالی / newline اضافی)؛ fail-closed"; exit 91; fi
  snap=${YK_SCALAR}
  _snap_nf2=$("$_YK_BIN_AWK" '{print NF}' <<< "${snap}") || { echo "FATAL(${label}): awk روی snapshot مجدد شکست؛ fail-closed"; exit 91; }
  [ "${_snap_nf2}" = "5" ] || { echo "FATAL(${label}): رکورد snapshot باید دقیقاً ۵ فیلد داشته باشد (یافت شد: ${_snap_nf2})؛ fail-closed"; exit 91; }
  n=$("$_YK_BIN_AWK" 'NF{c++} END{print c+0}' <<< "${snap}") || { echo "FATAL(${label}): awk شمارش snapshot مجدد شکست؛ fail-closed"; exit 91; }
  if [ "${n}" != "1" ]; then echo "FATAL(${label}): تعداد رکوردهای findmnt برابر ${n} است (انتظار: ۱) — snapshot مبهم؛ fail-closed"; exit 91; fi
  id=$("$_YK_BIN_AWK" '{print $1}' <<< "${snap}") || exit 91; src=$("$_YK_BIN_AWK" '{print $2}' <<< "${snap}") || exit 91; fst=$("$_YK_BIN_AWK" '{print $3}' <<< "${snap}") || exit 91; tgt=$("$_YK_BIN_AWK" '{print $4}' <<< "${snap}") || exit 91; mm=$("$_YK_BIN_AWK" '{print $5}' <<< "${snap}") || exit 91
  if [ "${id}" != "${TMP_MOUNT_ID}" ] || [ "${tgt}" != "${TMP_TARGET}" ] || [ "${src}" != "${TMP_SOURCE}" ] || [ "${fst}" != "${TMP_FSTYPE}" ] || [ "${mm}" != "${TMP_MAJMIN}" ]; then
    echo "FATAL(${label}): mount/device TMP بین بررسی و استفاده تغییر کرد (MOUNT_ID: ${id} vs ${TMP_MOUNT_ID} | TARGET: ${tgt} vs ${TMP_TARGET} | SOURCE: ${src} vs ${TMP_SOURCE} | FSTYPE: ${fst} vs ${TMP_FSTYPE} | MAJ:MIN: ${mm} vs ${TMP_MAJMIN}) — fail-closed"; exit 91
  fi
}
TMP_POLICY_RC=0
case "${TMP_FSTYPE}" in
  tmpfs|ramfs)
    # v5.16 FIX 01 (ارثی) — memory-backed مشروط به swap policy موافق Gate؛ ramfs هم استثنا نیست (swap ممکن)
    swap_policy_check || TMP_POLICY_RC=$?
    [ "${TMP_POLICY_RC}" = "0" ] || exit "${TMP_POLICY_RC}"
    ;;
  ext2|ext3|ext4|xfs|btrfs|zfs|f2fs)
    # v5.19 FIX 01/02/03/04 — فقط FSTYPE شناخته‌شدهٔ محلی بلاک‌محور (allowlist دقیق؛ بدون wildcard) وارد مسیر اثبات دیسک می‌شود:
    #   هم swap policy هم اثبات رمزنگاری واقعی همان دستگاه (tmp_disk_encryption_check) باید برقرار باشد؛
    #   RC=1 یعنی block-backed محلی شناخته‌شدهٔ بدون رمزنگاری اثبات‌شده — فقط با YK_TMP_ALLOW_DISK=1 (پذیرش صریح مالک + ثبت H1 با SOURCE/FSTYPE/MAJ:MIN/MountID) عبور می‌کند.
    swap_policy_check || TMP_POLICY_RC=$?
    [ "${TMP_POLICY_RC}" = "0" ] || exit "${TMP_POLICY_RC}"
    TMP_DISK_RC=0
    tmp_disk_encryption_check "${TMP_REAL}" || TMP_DISK_RC=$?
    case "${TMP_DISK_RC}" in
      0) : ;;  # block-layer crypt یا fscrypt اثبات‌شده (ثبت در H1)
      1)
        # v5.19 FIX 02/04 — پذیرش مالک فقط برای FSTYPE محلی شناخته‌شدهٔ allowlist + block-backed کاملاً شناسایی‌شده با رمزنگاری غایب/اثبات‌نشده:
        if [ "${YK_TMP_ALLOW_DISK:-0}" = "1" ] && [ "${TMP_SRC_KIND:-unknown}" = "block" ]; then
          echo "warn: TMP روی دیسک محلی block-backed «${TMP_SOURCE}» (fstype=${TMP_FSTYPE}؛ maj:min=${TMP_MAJMIN}؛ mount-id=${TMP_MOUNT_ID}) بدون رمزنگاری اثبات‌شده — FSTYPE شناخته‌شدهٔ محلی + پذیرش صریح مالک (YK_TMP_ALLOW_DISK=1)؛ ثبت در H1 الزامی است (دامنهٔ پذیرش: همین دستگاه مشخص؛ plaintext فقط تا پایان اسکریپت)"
        else
          echo "FATAL: TMP روی «${TMP_FSTYPE:-unknown}» و رمزنگاری همان دستگاه اثبات نشد (نوع منبع: ${TMP_SRC_KIND:-unknown}). پذیرش ریسک فقط برای FSTYPE محلی شناخته‌شدهٔ allowlist + دیسک محلی block-backed شناسایی‌شده با YK_TMP_ALLOW_DISK=1 مجاز است؛ وگرنه توقف — v5.19 FIX 02/04"; exit 1
        fi ;;
      *)
        echo "FATAL: TMP در وضعیت ناشناخته/ناخوانا/malformed/ابهام (RC=${TMP_DISK_RC}) — UNKNOWN/UNSUPPORTED/MALFORMED تحت هیچ پرچمی (حتی YK_TMP_ALLOW_DISK=1 یا YK_TMP_ALLOW_FSCRYPT=1) قابل عبور نیست؛ fail-closed — v5.19 FIX 02/04"; exit 1 ;;
    esac ;;
  *)
    # v5.19 FIX 02 — هیچ FSTYPE خارج از allowlist (شامل UNKNOWN/UNSUPPORTED/malformed) وارد مسیر اثبات یا استثنای مالک نمی‌شود:
    swap_policy_check || TMP_POLICY_RC=$?
    [ "${TMP_POLICY_RC}" = "0" ] || exit "${TMP_POLICY_RC}"
    TMP_DISK_RC=0
    tmp_disk_encryption_check "${TMP_REAL}" || TMP_DISK_RC=$?
    case "${TMP_DISK_RC}" in
      0) : ;;  # اثبات‌شده (به‌ندرت؛ مثلاً FSTYPE غیر allowlist که LUKS ancestry اثبات شد؟ — نه: allowlist بالادست فیلتر می‌کند؛ این شاخه صرفاً دفاع‌درعمق است)
      1) echo "FATAL: TMP روی FSTYPE خارج از allowlist «${TMP_FSTYPE}» — استثنای مالک برای FSTYPE ناشناخته پذیرفته نیست؛ fail-closed — v5.19 FIX 02"; exit 1 ;;
      *)
        echo "FATAL: TMP در وضعیت ناشناخته/ناخوانا/malformed/ابهام (RC=${TMP_DISK_RC}) — UNKNOWN/UNSUPPORTED/MALFORMED تحت هیچ پرچمی (حتی YK_TMP_ALLOW_DISK=1 یا YK_TMP_ALLOW_FSCRYPT=1) قابل عبور نیست؛ fail-closed — v5.19 FIX 02"; exit 1 ;;
    esac ;;
esac
# ===== YK-POLICY-REGION-END (v5.21) =====
# v5.21 FIX 01/02/04 — اگر swap/fstype/رمزنگاری اثبات نشد ⇒ Gate متوقف می‌ماند؛ هیچ «secure delete» روی SSD/CoW/journaling/snapshots ادعا نمی‌شود؛ plaintext فقط زیر age قابل‌قبول است.
check_tmp_mount_identity "pre-DRILL_TMP"
DRILL_TMP=$(mktemp -d "${TMP_REAL}/yehja_drill.XXXXXX"); chmod 700 "${DRILL_TMP}"
check_tmp_mount_identity "pre-plaintext-age-d"
age -d -o "${DRILL_TMP}/drill.dump" "${BACKUP_ENC}"          # فقط پس از گیت ۱ + گیت ۰–C2؛ age -d هرگز پیش از آن صدا نمی‌شود
# راستی‌آزماییِ plaintext — اجباری؛ فایل عیناً عضو بسته است:
[ -f "${PLAIN_SHA_FILE}" ] || { echo "FATAL: missing ${PLAIN_SHA_FILE} — restore اجرا نمی‌شود"; exit 1; }
[ "$(cat "${PLAIN_SHA_FILE}")" = "$(sha256sum "${DRILL_TMP}/drill.dump" | awk '{print $1}')" ] \
  || { echo "FATAL: plaintext hash mismatch — restore انجام نمی‌شود"; mark_destination_tainted "plaintext hash mismatch"; exit 1; }
# v5.10 (FIX 10) / v5.14 FIX 04: اعتبار TOC آرکایو پیش از هر pg_restore — fail-closed؛ اگر مقصد (local) ساخته شده ⇒ TAINTED:
pg_restore --list "${DRILL_TMP}/drill.dump" > "${DRILL_TMP}/toc.txt" \
  || { echo "FATAL: pg_restore --list شکست خورد/TOC نامعتبر — pg_restore هرگز اجرا نمی‌شود"; mark_destination_tainted "pg_restore --list failure"; exit 1; }
[ -s "${DRILL_TMP}/toc.txt" ] || { echo "FATAL: TOC خالی است — pg_restore هرگز اجرا نمی‌شود"; mark_destination_tainted "pg_restore --list empty TOC"; exit 1; }
echo "guard: decrypt + TOC PASS — restore می‌تواند آغاز شود"

# v5.14 FIX 04 — از اولین CREATE EXTENSION به بعد هر شکست = FAILED/TAINTED (برای لوکال latch از قبل فعال است؛ برای supabase اولین Mutation همین‌جاست)
mutation_begin   # idempotent: فقط اولین‌بار پیام چاپ می‌شود (MUTATION_LATCH=1)
# ===== گیت E — Extensionها (v5.11 FIX 23): required/expected-absent؛ هیچ WARN عمومی؛ ON_ERROR_STOP صریح =====
# جدول وضعیت مورد انتظار (§۲.۳-هـ): local ⇒ plpgsql موجود پیش‌فرض؛ pgcrypto + uuid-ossp required؛ pg_cron/pg_net/pg_stat_statements/supabase_vault = expected-absent.
#                                        supabase ⇒ pg_cron + pg_net = required؛ pg_stat_statements + supabase_vault = required-present (فقط بررسی، نصب نمی‌شود)؛ pgcrypto + uuid-ossp = required.
install_ext() {   # $1 = نام extension؛ $2 = required — شکست = TAINTED (اولین تغییر وضعیت موفق)
  psql "${DB_DRILL}" -v ON_ERROR_STOP=1 -c "CREATE EXTENSION IF NOT EXISTS \"$1\";" \
    || { echo "FATAL: ساخت extension $1 شکست خورد — مقصد از این لحظه FAILED/TAINTED است"; mark_destination_tainted "CREATE EXTENSION $1"; exit 1; }
}
case "${DRILL_MODE}" in
  local)
    install_ext pgcrypto
    install_ext uuid-ossp
    ;;
  supabase)
    export PGOPTIONS='-c TimeZone=UTC'
    install_ext pg_cron
    install_ext pg_net
    install_ext pgcrypto
    install_ext uuid-ossp
    ;;
esac
# راستی‌آزمایی واقعی: SELECT از pg_extension و تطبیق دقیق با انتظار؛ هر وضعیت غیرمنتظره ⇒ توقف با نام دقیق:
EXT_ROWS=$(psql "${DB_DRILL}" -v ON_ERROR_STOP=1 -At -F ' ' -c "SELECT extname FROM pg_extension ORDER BY 1")
echo "extensions present: $(echo ${EXT_ROWS} | tr '\n' ' ')"
case "${DRILL_MODE}" in
  local)
    for need in plpgsql pgcrypto uuid-ossp; do
      printf '%s\n' "${EXT_ROWS}" | grep -qx "${need}" || { echo "FATAL: extension required موجود نیست: ${need}"; mark_destination_tainted "required extension absent: ${need}"; exit 1; }
    done
    # expected-absent: حضورشان خطا نیست اما باید صریحاً گزارش شود (نه FATAL):
    for maybe in pg_cron pg_net pg_stat_statements supabase_vault; do
      printf '%s\n' "${EXT_ROWS}" | grep -qx "${maybe}" && echo "note: expected-absent extension حاضر است: ${maybe} — ثبت در گزارش H1" || true
    done
    ;;
  supabase)
    for need in plpgsql pg_cron pg_net pgcrypto uuid-ossp pg_stat_statements supabase_vault; do
      printf '%s\n' "${EXT_ROWS}" | grep -qx "${need}" || { echo "FATAL: extension required/required-present موجود نیست: ${need} (فهرست واقعی در بالا چاپ شد)"; mark_destination_tainted "required extension absent: ${need}"; exit 1; }
    done
    ;;
esac
echo "guard: extensions PASS"

# ===== گیت R — Restore (v5.11 FIX 22): --exit-on-error + --single-transaction؛ هیچ تکیه بر پیش‌فرض ادامهٔ pg_restore =====
psql "${DB_DRILL}" -v ON_ERROR_STOP=1 -Atc "SELECT 'pre-restore objects(public) = ' || count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public'"
if ! pg_restore --no-owner --no-privileges --exit-on-error --single-transaction --dbname="${DB_DRILL}" "${DRILL_TMP}/drill.dump"; then
  # v5.13 FIX 09: اولین تغییر وضعیت موفق ⇒ مقصد از همان لحظه FAILED/TAINTED؛ هر شکست بعدی همان‌جا می‌ماند؛ هرگز reuse؛ فقط تصمیم مستقل مالک
  echo "FATAL: pg_restore شکست خورد — مقصد FAILED/TAINTED ثبت می‌شود؛ هرگز دوباره استفاده نشود؛ هیچ (drop/recreate) خودکار انجام نمی‌شود؛ رجوع به §۲.۳-و"
  mark_destination_tainted "pg_restore failure"
  exit 1
fi
echo "restore: pg_restore PASS (--exit-on-error --single-transaction)"

# ===== گیت P — اعتبارسنجی پس از restore (حداقلی؛ شرط‌های کامل در §۲.۴ — ۱۵ شرط — بعد از همین مرحله اجرا می‌شوند) =====
POST=$(psql "${DB_DRILL}" -v ON_ERROR_STOP=1 -At -F $'\x1f' -c "SELECT current_database(), pg_is_in_recovery(), (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p'))")
IFS=$'\x1f' read -r POST_DB POST_REC POST_REL <<< "${POST}"
[ "${POST_REC}" = "f" ] || { echo "FATAL: مقصد پس از restore در recovery است"; exit 1; }
case "${DRILL_MODE}" in
  local)    [ "${POST_DB}" = "${DRILL_DB}" ] || { echo "FATAL: post-restore db نامطابق: ${POST_DB}"; exit 1; };;
  supabase) [ "${POST_DB}" = "postgres" ]    || { echo "FATAL: post-restore db نامطابق: ${POST_DB}"; exit 1; };;
esac
[ "${POST_REL}" -ge 1 ] || { echo "FATAL: پس از restore هیچ relation در public نیست — مقصد FAILED/TAINTED"; mark_destination_tainted "post-restore empty"; exit 1; }
echo "guard: post-restore PASS (db=${POST_DB} relations(public)=${POST_REL})"

# ===== پاک‌سازی صریح (پیش از exit موفق): فقط DRILL_TMP این اجرا؛ trap پشتوانه می‌ماند =====
rm -rf -- "${DRILL_TMP}"
DRILL_TMP=""
RESTORE_COMPLETE=1
echo "drill: جریان کامل پایان یافت — برای §۲.۴ اتصال را صریحاً از نو بسازید (local: پورت + نام DB؛ supabase: ref + SSL_ROOTCERT) — هیچ متغیری از این اسکریپت به مراحل بعد منتقل نمی‌شود (FIX 09)"
```

**قواعد جریان واحد (v5.11 FIX 20؛ v5.15 افزایش یافت):** دقیقاً یک دایرکتوری بستهٔ ورودی (`$2`)؛ گارد چندلایه fail-closed؛ decrypt فقط در `DRILL_TMP` (۷۰۰)؛ **`EXIT-trap` پیش از اولین Mutation نصب است** و هر خروج غیرصفر پس از اولین Mutation موفق را می‌گیرد؛ **registry بادوام `YK_TAINT_REGISTRY`** (مسیر مطلق persistent؛ مالک شما؛ مجوز ۷۰۰/۷۵۰؛ هرگز زیر TMPDIR) ثبت FAILED/TAINTED را پس از Restart نیز حفظ می‌کند؛ هیچ متغیری از بیرون نمی‌آید؛ `restore_drill.sh` تنها نقطهٔ ورود است؛ پس از drill، پروژهٔ دورریختنی حذف/pause می‌شود (جزو همان تأیید H1)؛ هیچ دستوری روی Prod اجرا نمی‌شود. **«مسیر الف» و «مسیر ب» به‌عنوان بلوک‌های مستقل حذف شدند** و محتوای آن‌ها در همین جریان واحد ادغام شد (FIX 20)؛ هیچ بلوکی بیرون از این اسکریپت `DRILL_TMP`/`DB_DRILL` را نمی‌سازد یا مصرف نمی‌کند.

**۲.۳-ح) قرارداد انتقال اتصال بین مراحل H1 (v5.12 FIX 09) — اجباری:**
- **هیچ متغیر Shell بین اسکریپت‌ها به ارث نمی‌رسد.** هر مرحله در یک Shell تازه اجرا می‌شود و اتصال خود را از ورودی صریح می‌سازد: برای **local**: `<LOCAL_PGPORT> <DRILL_DB>` (+ `PGPASSFILE` مالک اگر password auth لازم است)؛ برای **supabase**: `<DRILL_REF>` (+ `SSL_ROOTCERT`)؛ برای Restore همیشه **`YK_TAINT_REGISTRY`** نیز صریحاً الزامی است (v5.15 FIX 03).
- **رشتهٔ اتصال هرگز چاپ/log نمی‌شود** — هیچ `echo "${DB_DRILL}"` در هیچ مرحله؛ libpq منابع را دقیقاً مطابق جدول «منابع اعتبارسنجی libpq» (§۲.۳-ج) می‌خواند؛ پسورد فقط از `PGPASSFILE` (یا روش امن تأییدشدهٔ مالک)؛ `PGSERVICE` استفاده نمی‌شود؛ پسورد در argv نیست؛ **v5.14 FIX 02:** هر اسکریپت مستقل پیش از هر اتصال تمام متغیرهای `PG*`/`pg*` را با یک قانون واحد (حلقهٔ env-scan) می‌کُشد مگر `PGPASSFILE` و `SSL_ROOTCERT` خودِ پلن (جدول «منابع اعتبارسنجی libpq» §۲.۳-ج؛ v5.15 FIX 05؛ این قانون ابزار-محور و آینده‌ساز است — هر متغیر افزوده‌شدهٔ libpq هم خودکار قطع می‌شود) — هیچ PGOPTIONS/PGHOSTADDR محیطی (از جمله جعل marker یا `options=-c role=…` یا `hostaddr` منحرف) به‌طور ناخواسته وارد نشست نمی‌شود؛ allowlist = `PGPASSFILE` + `SSL_ROOTCERT` خودِ پلن؛ مسیر Local با `hostaddr=127.0.0.1` صریح؛ تست N50 (PGOPTIONS+PGHOSTADDR جعلی) و N51 (tunnel/port-forward) در T اثبات می‌کنند.
- **انتقال "دستی" ممنوع:** کپی/پیست رشتهٔ اتصال بین ترمینال‌ها ممنوع است؛ برای هر مرحله همان پرامپت ورودی را صریحاً می‌نویسید. Orchestrator (اگر مالک بعدها خواست) باید دقیقاً همین قرارداد را اجرا کند — نه `source restore_drill.sh`، نه export متغیر اشتراکی.
- **خروجی هر مرحله** فقط مقادیر بدون راز (نام DB، vnum، counts، hashes) چاپ می‌کند؛ هیچ secret در خروجی نیست؛ ثبت فقط با برچسب «مشاهده‌شده» در گزارش H1.
- **گیت‌ها به‌ترتیب:** Backup (`MANIFEST_SHA256=` ثبت می‌شود) → `restore_drill.sh` (با `EXPECTED_MANIFEST_SHA256` + `YK_INSTANCE_ID`) → §۲.۴ ۱۵ شرط (اتصال صریح از نو) → §۲.۴-ز ACL (اتصال صریح؛ `acl_replay.sh`) → Attribution (Protocol A/B) → بسته‌شدن T Drill (فقط با تأیید لحظه‌ای شما).
- **PGPASSFILE نمونهٔ ساختاری (بدون هیچ مقدار واقعی):** یک فایل خارج از ریپو، مجوز `600`، مالکیت شما، با خط `dbname:port:user:password` — مالک خودش می‌سازد؛ این سند هرگز مقدار آن را نمی‌بیند/نمی‌پرسند.

**گارد Prod (کاملاً مستقل از گارد Drill — برای snapshotهای read-only §۲.۴/§۲.۴-ح در Prod — نه restore؛ **پیش از هر Backup (§۲.۲) و هر Snapshot اجرا می‌شود**؛ اسکریپت مستقل و خودبسنده؛ متغیرها و تأیید جداگانه):**
```bash
# فقط SELECT؛ هیچ DDL/DML مجاز نیست. PROD_REF در این سند ثابت است (هرگز از env خوانده نمی‌شود):
set -euo pipefail
for cmd in psql; do
  command -v "${cmd}" >/dev/null 2>&1 || { echo "FATAL: وابستگی موجود نیست: ${cmd} — پیش از هر تغییر وضعیت توقف"; exit 1; }
done   # v5.15 FIX 07 — وابستگی‌های همین اسکریپت (مکانیکی از خود آن استخراج شده)
while IFS='=' read -r __name __rest; do
  case "${__name}" in
    PGPASSFILE) : ;;    # allowlist: احراز هویت مالک (PGPASSFILE) — تنها ورودی libpq مجاز
    SSL_ROOTCERT) : ;;  # allowlist: متغیر خودِ پلن (libpq آن را نمی‌خواند؛ conninfo صریحاً می‌خواند)
    PG*|pg*) unset "${__name}" ;;   # v5.15 FIX 05 — همهٔ متغیرهای libpq (شناخته‌شده یا آینده) قطع می‌شوند؛ PGPASSWORD/PGSERVICEFILE/PGSSLCERT/PGSSLCERTMODE/PGSSLCOMPRESSION/PGSSLCRL/PGSSLCRLDIR/PGCLIENTENCODING و هرچه libpq اضافه کند
  esac
done < <(env)
unset __name __rest   # v5.15 FIX 05 — allowlist libpq یکسان در هر ۱۰ بلوک: تنها PGPASSFILE + SSL_ROOTCERT می‌مانند؛ بقیهٔ PG*/pg* قطع‌اند
umask 077
PROD_REF="mxoklchpsqhkzanaxcxt"
[ -n "${SSL_ROOTCERT:-}" ] && [ -f "${SSL_ROOTCERT}" ] || { echo "FATAL: SSL_ROOTCERT مفق — fail-closed"; exit 1; }
DB_PROD="host=db.${PROD_REF}.supabase.co port=5432 dbname=postgres user=postgres sslmode=verify-full sslrootcert=${SSL_ROOTCERT}"
P_SRV=$(psql "${DB_PROD}" -v ON_ERROR_STOP=1 -At -F $'\x1f' -c "SELECT current_database(), session_user,
        version(), current_setting('server_version_num'), pg_is_in_recovery()")
IFS=$'\x1f' read -r PDB PSUSER PVER PVNUM PINREC <<< "${P_SRV}"
[ "${PDB}" = "postgres" ] || { echo "FATAL: expected db=postgres، گرفتیم ${PDB}"; exit 1; }
[[ "${PVNUM}" == 170* ]] || { echo "FATAL: Prod PostgreSQL 17 نیست — مقایسه نامعتبر است"; exit 1; }
[[ "${PSUSER}" == "postgres" ]] || { echo "FATAL: session_user باید postgres باشد (${PSUSER})"; exit 1; }
[ "${PINREC}" = "f" ] || { echo "FATAL: Prod در recovery است — توقف"; exit 1; }
# Canary read-only: Prod باید جدول‌های اپلیکیشن را داشته باشد (count=3)؛ وگرنه مقصد اشتباه/خالی است:
P_CANARY=$(psql "${DB_PROD}" -v ON_ERROR_STOP=1 -Atc "SELECT count(*) FROM pg_tables WHERE schemaname='public' AND tablename IN ('yehja_orders','yehja_users','yehja_products')")
[ "${P_CANARY}" = "3" ] || { echo "FATAL: canary tables absent — این Prod واقعی نیست (یا schema اشتباه است)"; exit 1; }
echo "guard: PASS (prod, read-only) — ref=${PROD_REF} (TLS verify-full + fingerprint + canary)"
```
**قواعد گارد Prod:** گارد چندلایه fail-closed (ورودی صریح → endpoint مشتق‌شده → TLS verify-full → fingerprint زنده → canary)؛ هیچ restore/decrypt پیش از pass اجرا نمی‌شود؛ **هیچ عملیات Production** (نه restore، نه DDL/DML) در این سند وجود ندارد؛ Prod فقط SELECT پشت گارد Prod با مجوز H1. **محدودیت صریح:** اگر Supabase CA/rootcert در اختیار نباشد یا TLS verify-full ممکن نباشد، گارد **fail-closed** می‌ماند (توقف) — `sslmode=require` به‌تنهایی جایگزین نمی‌شود مگر با تأیید کتبی شما و ثبت «محدودیت: endpoint بدون verify-full تأیید شد» در گزارش H1.

**۲.۳-ج) منابع اعتبارسنجی libpq (v5.10 — FIX 15؛ صریح؛ هیچ رمزی در این سند نیست و هرگز چاپ نمی‌شود):**
ادعای کلیِ «متغیرهای محیطی نادیده گرفته می‌شوند» **نادرست** بود و حذف شد؛ libpq برای هر پارامتر دقیقاً این‌گونه تصمیم می‌گیرد:

| پارامتر | منبع واقعی در این پلن | رفتار |
|---|---|---|
| host / port / dbname / user | رشتهٔ conninfo صریح (`DB_PROD`, `DB_MAINT`, `DB_DRILL`) — هرگز `PGHOST`/`PGPORT`/`PGDATABASE`/`PGUSER` | conninfo صریح **همیشه** env را برای همین چهار کلید override می‌کند؛ env مربوطه عملاً بی‌اثر است |
| sslmode / sslrootcert | conninfo صریح — `verify-full` فقط مسیر Supabase؛ مسیر Local بدون TLS | دقیقاً به همان سروری که conninfo می‌گوید؛ نبود root.crt در مسیر Supabase ⇒ fail-closed |
| password | **نه در conninfo، نه در این سند.** به ترتیب: (۱) `PGPASSFILE` (پیش‌فرض `~/.pgpass`، مجوز 600) — توصیهٔ امن این پلن؛ (۲) `PGPASSWORD` اگر مالک خودش صریحاً export کند (هرگز از سوی این سند منتشر/چاپ نمی‌شود و توصیه نمی‌شود)؛ (۳) اگر هیچ‌کدام نباشد، psql/pg_dump/pg_restore تعاملی درخواست می‌کنند (در محیط غیربشری: شکست اتصال ⇒ `set -euo pipefail` توقف). هرگز `-w` (معادل never-prompt) در این پلن ظاهر نمی‌شود تا شکست password، **صریح** و غیر silent باشد | پسورد هرگز در لاگ/فایل/Gen_DIR ثبت نمی‌شود؛ `HISTFILE` غیرفعال است |
| service= (PGSERVICE) | **استفاده نمی‌شود** — conninfo هیچ `service=` ندارد؛ فایل service حتی اگر موجود باشد خوانده نمی‌شود چون conninfo کامل است | سرویس نامعتبر/مبهم هرگز وارد مسیر اتصال نمی‌شود |
| PGOPTIONS / libpq env (کل خانواده) | libpq به‌طور خودکار `PGOPTIONS` محیطی و **هر** متغیر هضمشدهٔ دیگر (`PGHOSTADDR`, `PGPASSWORD`, `PGSERVICEFILE`, `PGSSLCERT`, `PGSSLCERTMODE`, `PGSSLCOMPRESSION`, `PGSSLCRL`, `PGSSLCRLDIR`, `PGCLIENTENCODING`, …) را به نشست می‌فرستد (libpq Environment Variables + Parameter Interaction)؛ یکی‌یکی فهرست‌کردن هرگز کامل نمی‌شود | **سیاست v5.15 (FIX 05) — قانون واحد در هر ۱۰ بلوک bash:** پس از `set -euo pipefail`، حلقه‌ای وجود دارد که **همهٔ** متغیرهای محیطی با پیشوند `PG*`/`pg*` را unreset می‌کند **مگر** allowlist صریح: (۱) `PGPASSFILE` (احراز هویت مالک؛ مالک می‌سازد؛ مجوز ۶۰۰)؛ (۲) `SSL_ROOTCERT` (متغیر خودِ پلن؛ libpq آن را نمی‌خواند). فهرست نام‌ها دیگر نگه‌داری نمی‌شود — هرچه libpq در این نسخه یا نسخه‌های بعدی اضافه کند به‌طور خودکار قطع می‌شود؛ `PGPASSWORD` صراحتاً قطع است (غیرحذف‌شدنی؛ مالک اگر بخواهد باید خودش صریح export کند ولی سند آن را هرگز الزامی/توصیه نمی‌کند). سپس فقط تنظیمات موردنیاز همان مرحله با `export PGOPTIONS='-c …'` صریح اعمال می‌شوند (تنظیمات خودِ اسکریپت؛ نه env بیرونی)؛ **مسیر Local همیشه `host=127.0.0.1 hostaddr=127.0.0.1` صریح دارد**؛ N50 (PGOPTIONS+PGHOSTADDR جعلی) + N51 (tunnel/port-forward) + **N64 (محیط آلوده شامل PGPASSWORD/PGSERVICEFILE/PGCLIENTENCODING… در همهٔ مسیرها)** در T اثبات می‌کنند |
| application_name/options | تعیین‌نشده | libpq پیش‌فرض |
| Root certificate محلی | مسیر Local: SSL اصلاً استفاده نمی‌شود | بدون وابستگی |
| رزولوشن میزبان (host) | دقیقاً endpoint مشتق از `PROD_REF`/`DRILL_REF` یا `127.0.0.1:<port>` | هیچ تطبیق substring/IP-based هویت‌سنجی وجود ندارد (§۲.۳ «چرا IP شناسهٔ پروژه نیست») |

**قواعد اجباری:** هیچ Secret/پسوردی در این سند نیست و هرگز resolve/print نمی‌شود؛ `env`/`set` خروجی سند نیست؛ نبود credential ⇒ اتصال شکست می‌خورد و `set -euo pipefail` توقف می‌کند (fail-closed، نه prompt قابل عبور از اسکریپت)؛ مالک `PGPASSFILE` را خودش می‌سازد و مجوز ۶۰۰ می‌دهد؛ پس از Drill، هر PGPASSFILE موقت با تصمیم خود مالک حذف می‌شود.

**۲.۳-د) احراز تازگی مقصد — Fresh Destination Attestation (v5.11 FIX 21؛ v5.12 FIX 11 گسترش؛ دقیق؛ هم Local و هم Supabase):**
**تعریف معیار «پروژهٔ/دیتابیسِ دورریختنیِ تازه»:** (۱) Local: دیتابیس در همین اجرا با `createdb` ساخته شده (L1⇒۰، L2⇒تأیید مالک، L3⇒۱)؛ (۲) Supabase: پروژهٔ دورریختنی جدید ساخته‌شده توسط مالک؛ (۳) در هر دو حالت، گیت C (canary=۰) **و** گیت C2 باید صفر ردیف برگردانند:

| دسته | چه چیزی شمارش می‌شود | منبع کاتالوگ | allowlist |
|---|---|---|---|
| relationها | `relkind ∈ ('r','p','v','m','S','c','i','I','t','T','f')` در schema `public` (جدول/partitioned/ویو/matview/sequence/composite-type/ایندکس/toast-table/typed-table/composite-rel) | `pg_class` + `pg_namespace` | **خالی** — public باید صفر شیء داشته باشد |
| routineها | همهٔ توابع/رویه‌ها در `public` | `pg_proc` + `pg_namespace` | **خالی** |
| typeها | `typtype ∈ ('e','d','r')` در `public` (enum/domain/range) به‌جز rowtypeهای مرتبط با جدول (که در relation شمارش شده‌اند) | `pg_type` + `pg_namespace` | **خالی** |
| operatorها | همهٔ operatorها در `public` | `pg_operator` + `pg_namespace` | **خالی** |
| operator classها | همهٔ operator classهای `public` | `pg_opclass` + `pg_namespace` | **خالی** |
| collationها | collationهای `public` | `pg_collation` + `pg_namespace` | **خالی** (localeهای سیستم در pg_collation همگی per-schema ثبت نمی‌شوند؛ فقط سفارشی‌ها) |
| conversionها | conversionهای `public` | `pg_conversion` + `pg_namespace` | **خالی** |
| policyها | RLS policyهای هر relation در `public` | `pg_policy` + `pg_class` + `pg_namespace` | **خالی** |
| ruleها | ruleها به‌جز `_RETURN` (که هر view تولید می‌کند و قبلاً در relation شمرده شده) | `pg_rewrite` + `pg_class` | **خالی** |
| extensionها | extensionهای نصب‌شده در schema `public` | `pg_extension` | **خالی** (pgcrypto/uuid-ossp پیش از گیت E نصب نمی‌شوند؛ در Supabase افزونه‌ها در schema `extensions` زندگی می‌کنند) |

**ترتیب اجرای درون restore_drill.sh (v5.11 گیت C2؛ v5.12 صریح شد):** گیت C2 **پیش از** گیت ۴ (decrypt) و **پیش از** گیت E (نصب extensionها) اجرا می‌شود؛ بنابراین افزونه‌های تازه‌نصب‌شدهٔ همین اجرا در C2 ظاهر نمی‌شوند و حضورشان با گیت E جداگانه تأیید می‌شود — هیچ شیء از این دو گیت نباید عبور دوگانه بدهد. **برای Local: هویت Instance فقط با Loopback اثبات نمی‌شود** — گیت L0 (`YK_INSTANCE_ID`) + marker سطح دیتابیس `yehja.drill_instance` (تنظیم‌شده توسط همین اجرا پس از createdb) + تطابق `current_setting('port')` با ورودی، port-forward/tunnel را لو می‌دهند؛ هرکدام نامطابق ⇒ FATAL پیش از C2.

**موجودی کامل کاتالوگ برای ادعای «publicِ خالی» (v5.13 FIX 04 — صریح و غیر wildcard):** C2 دقیقاً این دسته‌ها را شامل می‌شود (هرکدام query معادل بالا): relation/view/materialized view/sequence/composite-type-via-relkind · routine (function/procedure/aggregate/window — `pg_proc` هر چهار prokind) · type (base/composite/domain/enum/range/multirange — `pg_type.typtype ∈ (b,c,d,e,r,m)`، به‌جز arrayهای خودکار که با رابطهٔ کاتالوگ `typarray` شناسایی می‌شوند — نه با الگوی نام) · domain-base composite/enum · operator · operator class (`pg_opclass`) · **operator family (`pg_opfamily`)** · collation · conversion · **statistic extension (`pg_statistic_ext`)** · **ts_config/ts_dict/ts_parser/ts_template (`pg_ts_*`)** · **transform** · **cast (v5.14 FIX 08: بررسی هر دو انتها — `cast_source` و `cast_target`؛ cast از pg_catalog → public که v5.13 می‌دادیده گرفت، اکنون Block می‌کند؛ مفهوم «کامل» فقط در همین فهرست صریح است)** · **languageِ غیر پیش‌فرض** · policy · rule (به‌جز `_RETURN`) · extensionِ نصب‌شده در public · dependencyهای extension در allowlist صفر. هیچ wildcard allowlist وجود ندارد: هر شیء خارج از این فهرست صریح در PG17 کاتالوگ‌های عمومی معادل ندارد و «خالی‌بودن public» فقط وقتی ادعا می‌شود که این query تکمیلی اجرا شده باشد؛ **اگر در T روشن شود کاتالوگ مخفی دیگری شیء می‌سازد، claim صریحاً محدود می‌شود به همین فهرست** — هرگز «عمومی» جعلی. هر ردیف غیرخالی ⇒ مقصد Block می‌شود. **آزمون T اجباری (جدید):** برای هر دسته، fixture‌ای در T بساز (مثلاً CREATE EXTENSION pg_trgm در اسکیمای public روی یک مقصد دورریختنی) و تأیید کن C2 آن را می‌بیند؛ اگر نتواند ⇒ C2 مردود و H1 Blocked. **مقصدی که سه جدول Canary ندارد اما اشیای دیگری در public دارد (مثلاً یک view/تابع باقی‌مانده از قبل) Block می‌شود** — همین سناریو در تست N44 پوشش داده شده است. اشیا خارج از `public` (auth/storage/extensions/vault در Supabase؛ pg_catalog/information_schema در همه‌جا) **خارج از scope این attestation** هستند و بررسی نمی‌شوند؛ اما اگر dump شما به آن‌ها وابسته باشد، بازیابی بدون آن‌ها از ابتدا محکوم به شکست است (محدودیت partial dump — §۲.۳ انتها). **برای Local، نقش‌ها cluster-globalاند و per-DB بررسی نمی‌شوند**؛ نام‌بردن از نقش اضافه در گزارش ثبت می‌شود ولی Block ایجاد نمی‌کند (تأیید نقش‌ها جزو ACL replay است، §۲.۴-ز). **برای Supabase، پروژهٔ تازهٔ پیش‌فرض معمولاً public خالی دارد؛ اگر تیم/داشبورد چیزی در public ساخته باشد، مقصد Block می‌شود و باید پروژهٔ دیگری انتخاب یا همان پروژه به‌صورت owner-reset‌شده تحویل شود — این سند هیچ شیء را خودکار حذف نمی‌کند.**

**۲.۳-هـ) Extensionها — جدول وضعیت مورد انتظار (v5.11 FIX 23؛ جایگزین الگوی `|| echo WARN`):**

| Extension | Local (pg دورریختنی) | Supabase دورریختنی | نوع عمل |
|---|---|---|---|
| plpgsql | موجود (پیش‌فرض) | موجود | required — فقط راستی‌آزمایی |
| pgcrypto | نصب می‌شود | نصب می‌شود | required — CREATE EXTENSION با ON_ERROR_STOP |
| uuid-ossp | نصب می‌شود | نصب می‌شود | required — CREATE EXTENSION با ON_ERROR_STOP |
| pg_cron | **expected-absent** (عدم نصب، فقط ثبت) | نصب می‌شود | local: expected-absent؛ supabase: required |
| pg_net | **expected-absent** | نصب می‌شود | local: expected-absent؛ supabase: required |
| pg_stat_statements | **expected-absent** | required-present (پیش‌فرض پلتفرم) | local: ثبت؛ supabase: فقط راستی‌آزمایی — اگر غایب باشد FATAL (هرگز بی‌صدا رد نمی‌شود) |
| supabase_vault | **expected-absent** | required-present | local: ثبت؛ supabase: فقط راستی‌آزمایی — اگر غایب باشد FATAL |

**قواعد:** هیچ `psql ... || echo "WARN"` اول‌بدوشان نیست؛ هر خطای اتصال/permission/syntax/Extension غیرمجاز همان‌جا چاپ می‌شود و با نام extension قطع می‌شود؛ `ON_ERROR_STOP=1` در همهٔ فراخوانی‌ها؛ پس از هر اقدام، `SELECT extname FROM pg_extension` تطبیق دقیق داده می‌شود؛ **هر وضعیت غیرمنتظره (نبودِ required، یا خطای صادقانهٔ سرور) ⇒ `FATAL` با فهرست دقیق؛ هیچ «هشداری که نادیده گرفته می‌شود» در جریان restore وجود ندارد.** expected-absent بودن چیزی را نصب/فعال نمی‌کند؛ حضور unexpectedِ یک expected-absent صرفاً «note» در گزارش H1 است.

**۲.۳-و) Restore Error Handling و سیاست مقصد FAILED/TAINTED (v5.11 FIX 22):**
**چرا `pg_restore` پیش‌فرض کافی نیست:** در حالت پیش‌فرض، pg_restore در مواجهه با خطای هر statement **ادامه می‌دهد** و در پایان با کد غیرصفر خارج می‌شود؛ `set -e` این کد را می‌بیند، اما تا آن لحظه اشیا **نیمه‌ساخته** در مقصد باقی مانده‌اند و «restore رد شد» هیچ تضمینی دربارهٔ سلامت مقصد نمی‌دهد. این سند به پیش‌فرض تکیه نمی‌کند.
**انتخاب این پلن (پس از تحلیل سازگاری):** `pg_restore --no-owner --no-privileges --exit-on-error --single-transaction --dbname="${DB_DRILL}" "${DRILL_TMP}/drill.dump"`
- `--exit-on-error` توقف در اولین خطا (به‌جای ادامه و خروج کد غیرصفر در انتها).
- `--single-transaction` کل restore را در **یک** تراکنش می‌پیچد؛ هر خطا ⇒ `ROLLBACK` ⇒ مقصد به حالت پیش از restore بازمی‌گردد (صفر شیء ایجاد می‌شود).
**تحلیل سازگاری (صریح):** dump این پلن `custom format` از `pg_dump --schema=public` است و شامل هیچ `CREATE DATABASE`/`DROP DATABASE`/`\connect` نیست؛ `pg_dump` هرگز `CREATE INDEX CONCURRENTLY` تولید نمی‌کند (ایندکس‌ها عادی و تراکنشی‌اند)؛ تمام statementها داخل یک تراکنش مجازند؛ `--single-transaction` + `--exit-on-error` از PG ≥ ۹.۵ هر دو وجود دارند و در PG 17 با هم سازگارند. **اگر روزی dump شامل statement غیرتراکنشی باشد، این انتخاب باید بازبینی و با مالک بازطراحی شود — اعمال کورکورانهٔ این فلگ‌ها برای هر archive در آینده ممنوع است.** `--clean`/`--if-exists` هرگز استفاده نمی‌شوند (هیچ DROP روی مقصد؛ مقصد باید خالی باشد و C2 همین را اثبات می‌کند).
**سیاست مقصد FAILED/TAINTED (الزامی):** خروج غیرصفر `pg_restore` (یا کرش/قطع وسط restore) ⇒ مقصد **`FAILED/TAINTED`** ثبت می‌شود و **هرگز برای Retry عادی دوباره استفاده نمی‌شود**؛ حتی اگر `--single-transaction` rollback کرده باشد، **crash ≠ error** و هیچ اطمینانی در کار نیست؛ هیچ `drop/recreate` خودکار؛ پاک‌سازی مقصد ناموفق فقط با **تصمیم و تأیید مستقل شما** و با روش صریح (مثلاً `DROP DATABASE` از روی maintenance DB با مالک، یا حذف کل پروژهٔ دورریختنی Supabase) انجام می‌شود؛ **Retry = مقصد کاملاً جدید + گیت‌های کامل از نو + تأیید جدید شما؛ حداکثر ۱ Retry بدون تصمیم شما (سیاست موجود حفظ شد).** N6/N7/N8/N4b با همین رفتار همگام شدند (§۲.۳-الف).

### ۲.۳-الف تست‌های منفی Backup / Restore (v5.10 FIX 10/13؛ v5.11 FIX 17–27؛ v5.12 FIX 01–13؛ v5.13 FIX 01–10 — N1–N10 با جریان واحد تراز شد؛ N11–N33 حفظ؛ N34–N50 جدید) — فقط در T (هرگز Prod)؛ با Expected Result و Stop Condition
| # | تست | چگونه (در T فقط) | نتیجهٔ موردانتظار | شرط توقف |
|---|---|---|---|---|
| N1 | **Encrypted file corruption** | یک بایت از `.dump.age` را در یک کپی از بسته عوض کن؛ هش کپی ≠ عضو `.dump.age.sha256` | گیت ۱ (validation بسته، پیش از decrypt) می‌گوید `FATAL(validate): size/sha256 نامطابق` و `exit 1`؛ **decrypt هرگز اجرا نمی‌شود** | هر خروجی غیر «FATAL + exit 1» یا رسیدن به decrypt |
| N2 | **Wrong passphrase** | `age -d` روی بستهٔ سالم با رمز اشتباه | `age` با کد غیرصفر خارج می‌شود؛ `set -euo pipefail` بالای اسکریپت آن را متوقف می‌کند؛ `drill.dump` ساخته نمی‌شود؛ `pg_restore` هرگز اجرا نمی‌شود | هر مسیر اجرای restore/pg_restore پس از شکست decrypt |
| N3 | **Checksum mismatch (plaintext)** | پس از decrypt، یک بایت `drill.dump` را دست‌کاری کن؛ **عضو plaintext-hash (`.dump.sha256`) عمداً به‌روز نمی‌شود** | گیت plaintext می‌گوید `FATAL: plaintext hash mismatch` و `exit 1`؛ **pg_restore اجرا نمی‌شود** | ادامهٔ هر گام پس از mismatch |
| N4a | **Truncated archive + checksum به‌روز نشده** | فایل `.dump.age` را نصف کن؛ عضو `.dump.age.sha256` همان اصلی می‌ماند | validation بسته در گیت ۱ می‌گوید `FATAL(validate): size/sha256 نامطابق`؛ `exit 1`؛ **decrypt هرگز اجرا نمی‌شود** | هر خروجی غیر «FATAL + exit 1» |
| N4b | **Truncated archive با checksum به‌روزشده + plaintext ناقص** | `.dump.age` نصفه ⇒ sha256 جدید برای فایل نصفه (عضو `.dump.age.sha256` و ردیف manifest عمداً به‌روز می‌شوند تا از validation عبور کند)؛ سپس `age -d` اجرا می‌شود و `drill.dump` کوتاه/ناقص است (عضو plaintext عمداً به‌روز می‌شود تا از گیت plaintext عبور کند)؛ سپس اجباراً `pg_restore --list` و `pg_restore --exit-on-error --single-transaction` | یکی از سه حالت: (۱) `age` شکست ⇒ `set -euo pipefail` توقف؛ (۲) `age` موفق ولی TOC نامعتبر ⇒ **`pg_restore --list` شکست ⇒ restore هرگز اجرا نمی‌شود**؛ (۳) TOC صوری سالم ولی خواندن داده شکست ⇒ `pg_restore --exit-on-error` در اولین خطا توقف + **`--single-transaction` کل restore را ROLLBACK می‌کند ⇒ صفر شیء نیمه‌ساخته**؛ مقصد `FAILED/TAINTED`؛ هرگز دادهٔ ناقص پذیرفته نمی‌شود | هر مسیر که به restore «موفق» منجر شود؛ هر شیء نیمه‌ساخته پس از rollback |
| N5 | **Invalid dump** | فایل متنی/SQL به جای dump سفارشی؛ یا dump از DB دیگر با schema متفاوت | `pg_restore --list` شکست/TOC نامعتبر ⇒ FATAL؛ یا `pg_restore` غیرصفر خارج می‌شود؛ restore متوقف؛ Drill = failed؛ **هیچ مقایسه/۱۵ شرطی اجرا نمی‌شود** و H1 رد می‌شود | هر خروجی غیرصفر و ادامهٔ بعدی |
| N6 | **Interrupted restore** | restore را در میانه با Ctrl-C/قطع شبکه متوقف کن | مقصد `FAILED/TAINTED` ثبت می‌شود؛ **هرگز resume و هرگز reuse روی همان DB**؛ `--single-transaction` خطای کنترل‌شده را rollback می‌کند ولی **crash/قطع ≠ خطای کنترل‌شده** است؛ هیچ drop خودکار؛ حذف مقصد فقط با تصمیم و تأیید مستقل مالک (§۲.۳-و)؛ retry = مقصد کاملاً جدید + گیت‌های کامل + تأیید مجدد مالک؛ no H1 claims | هر تلاش restore/resume روی همان مقصد؛ هر drop خودکار |
| N7 | **Existing destination** | DB `yehja_drill_local` (یا نام پروژهٔ Supabase) از قبل وجود دارد | مسیر local: گیت L1 می‌گوید `FATAL: … موجود است` (هرگز createdb فراخوانی نمی‌شود)؛ مسیر supabase: گیت canary/C2 می‌گوید `FATAL: … تازه نیست`؛ **هیچ `--clean`، هیچ drop خودکار مقصد موجود**؛ مالک باید خودش مقصد را پاک کند (§۲.۳-و) | هر شکلی از drop/overwrite خودکار |
| N8 | **Retry after failure** | پس از هر کدام از N1–N7: تلاش مجدد | **از صفر: مقصد کاملاً جدید (Local: با `DRILL_CREATE_DB=1` و تأیید دوبارهٔ مالک؛ Supabase: پروژهٔ دورریختنی جدید) + ساخت/اعتبارسنجی بستهٔ جدید + گیت ۰–P دوباره**؛ `pg_restore --clean`/resume **ممنوع**؛ مقصد قبلی `FAILED/TAINTED` باقی می‌ماند و هرگز reuse نمی‌شود؛ هر retry نیاز به تأیید مالک دارد؛ حداکثر ۱ retry بدون تصمیم مالک | retry روی همان مقصد؛ retry بدون گیت/تأیید |
| N9 | **Missing extension in drill** | drill بدون pgcrypto/uuid-ossp | restore خطای extension می‌دهد؛ expected-absent ثبت یا extension نصب (با تأیید)؛ دوباره از صفر | ادامه با فرض سکوت دربارهٔ extension |
| N10 | **Prod-guard فعال شود** | سهواً DB_PROD را در DB_DRILL قرار بده / ref پروداکشن را به‌عنوان Drill بده | گیت fingerprint/canary قبل از هر restore می‌گوید `FATAL: production ref` و `exit 1`؛ **هیچ دستوری روی Prod اجرا نمی‌شود** | هر خروجی غیر «FATAL + exit 1» |
| N11 | **Old package survives failed new backup (FIX 08)** | در T: یک بستهٔ قدیمی کامل و معتبر در DEST_DIR بگذار؛ Backup جدید را عمداً در مرحلهٔ age/dump شکست بده | بستهٔ قدیمی **بایت‌به‌بایت دست‌نخورده** باقی می‌ماند؛ فقط `STAGE_DIR` این اجرا حذف می‌شود؛ هیچ اشاره‌ای به مسیر old package در دستور پاک‌سازی نیست | فقدان/تغییر هر بایت از بستهٔ قدیمی |
| N12 | **Unrelated file survives (FIX 08)** | یک فایل بی‌ربط (مثلاً `notes.txt`) در DEST_DIR بگذار؛ Backup شکست‌خورده اجرا کن | فایل بی‌ربط دست‌نخورده می‌ماند (هیچ wildcard در مسیر پاک‌سازی وجود ندارد) | هر تغییر/حذف فایل بی‌ربط |
| N13 | **Partially written current package cleaned, others untouched (FIX 08)** | Backup را وسط transfer قطع کن (شبیه‌سازی با kill) تا بستهٔ این اجرا نیمه‌نهایی شود؛ سپس دوباره build کن | فقط آرتیفکت‌های mktemp-derived همین اجرا پاک می‌شوند (STAGE/WORK)؛ بسته‌های قبلی و فایل‌های بی‌ربط دست نمی‌خورند؛ بستهٔ کامل بعدی با نام یکتا ساخته می‌شود | پاک‌سازی هر چیز خارج از مالکیت اثبات‌شدهٔ این اجرا |
| N14 | **Collision never overwrites (FIX 08)** | به‌طرز صوری، دایرکتوری‌ای با همان PKG_ID بساز (در T با PKG_ID کنترل‌شده) و Backup اجرا کن | گیت pre-check می‌گوید `FATAL: مقصد نهایی از قبل موجود است`؛ هیچ overwrite؛ هیچ فایلی جابجا نمی‌شود | هر overwrite / mv موفق |
| N15 | **Empty manifest (FIX 09)** | manifest را صفر بایت کن | validator می‌گوید `FATAL(validate): manifest خالی/صفر‌بایت`؛ انتشار هرگز انجام نمی‌شود | هر PASS |
| N16 | **Header-only manifest (FIX 09)** | فقط ۳ خط header بگذار؛ رکورد داده صفر | validator: `رکورد داده ≠ ۵ (است: 0)`؛ انتشار هرگز | هر PASS |
| N17 | **Four-record manifest (FIX 09)** | یک ردیف داده را از ۵ به ۴ کم کن | validator: `رکورد داده ≠ ۵ (است: 4)`؛ انتشار هرگز | هر PASS |
| N18 | **Duplicate record (FIX 09)** | دو ردیف `<PKG_ID>.window_start.txt` با محتوای یکسان بگذار | validator: `duplicate filename` یا `نام خارج از مجموعه/تکراری`؛ انتشار هرگز | هر PASS |
| N19 | **Wrong filename (FIX 09)** | نام یک عضو را به `evil.txt` تغییر بده و manifest را هم آپدیت کن | validator: `نام خارج از مجموعه/تکراری: evil.txt`؛ انتشار هرگز | هر PASS |
| N20 | **Path traversal (FIX 09)** | در manifest رکوردی با `../../etc/passwd` یا `/abs/path` (یا `..`) بگذار | validator: `filename نامعمول`/`path traversal`؛ انتشار هرگز | هر PASS |
| N21 | **Corrupted manifest (FIX 09)** | یک کاراکتر در فیلد sha256ِ یک رکورد عوض کن (فرمت هگز حفظ شود) | validator: `size/sha256 نامطابق` برای همان عضو (یا `sha256 نامعتبر`)؛ انتشار هرگز | هر PASS |
| N22 | **Missing member (FIX 09)** | یکی از ۶ عضو را قبل از publish حذف کن | validator pre-publish: `عضو مفق/نامعتبر` یا `recreord داده ≠ ۵` بسته به مرحله؛ هرگز انتشار | هر PASS + انتشار |
| N23 | **Extra member (FIX 09)** | یک فایل اضافی (`extra.bin`) در STAGE بگذار | validator: `اعضای دایرکتوری ≠ ۶`؛ انتشار هرگز | هر PASS + انتشار |
| N24 | **Wrong file size (FIX 09)** | پس از ساخت manifest، ۷ بایت از یک عضو کم کن (size واقعی ≠ size manifest) | validator: `size/sha256 نامطابق`؛ انتشار هرگز | هر PASS |
| N25 | **Wrong SHA-256 (FIX 09)** | یک بایت یک عضو را عوض کن بدون آپدیت manifest | validator: `size/sha256 نامطابق`؛ انتشار هرگز | هر PASS |
| N26 | **Manifest hash mismatch after move (FIX 09)** | پس از publish (در T) sha256 فایل manifest را بررسی کن؛ عمداً manifest خراب‌شده تحویل داده/شبیه‌سازی کن | post-publish validator یا مقایسهٔ `MANIFEST_SHA_BEFORE ≠ MANIFEST_SHA_AFTER` می‌گوید `FATAL` و بستهٔ نهایی (ساختهٔ همان اجرا) حذف می‌شود؛ `BACKUP PACKAGE COMPLETE` هرگز چاپ نمی‌شود | هر چاپ Complete |
| N27 | **Local: database created exactly once (FIX 11)** | مسیر Local را در T اجرا کن و با `psql -c "SELECT count(*) FROM pg_stat_activity WHERE query LIKE '%createdb%'"` + لاگ سرور + `grep -c createdb` روی اسکریپت | دقیقاً یک بار `createdb` در کل مسیر اجرا می‌شود (فقط داخل گارد Drill، پشت `DRILL_CREATE_DB=1`)؛ بلوک restore هیچ `createdb` ندارد؛ `pg_restore` بدون خطای «database already exists» اجرا می‌شود | هر createdb دوم؛ هر شکست pg_restore به‌خاطر ازدست‌رفتن DB |
| N28 | **REVOKE non-set-able membership grantor (FIX 24)** | grantor فرضی بساز که session عضو آن با **SET FALSE** است (GRANT role TO x WITH SET FALSE)؛ همچنین حالت بدون هیچ membership؛ feasibility را در T بسنج | `pg_has_role(current_user, to_regrole(g), 'SET')` = f ⇒ branch `no_set_privilege` ⇒ `FATAL: revoke powerless ... — H1=Blocked` | هر مسیر که Blocked ندهد |
| N29 | **REVOKE inherited SET-TRUE member (FIX 24)** | chain عضویت `session → role_parent → grantor` بساز که هر دو حلقه SET TRUE باشند | `pg_has_role(current_user, to_regrole(g), 'SET')` = t ⇒ branch `set_member` ⇒ feasibility PASS؛ و سناریوی مکمل: همان chain با SET FALSE در هر حلقه ⇒ f ⇒ `no_set_privilege` ⇒ Blocked | FAIL در حالت ارثی SET TRUE؛ PASS در حالت SET FALSE |
| N30 | **REVOKE missing role (FIX 24)** | grantor در Drill موجود نیست (unrecoverable) | `to_regrole(g) IS NULL` ⇒ `missing_role` ⇒ `FATAL ... H1=Blocked` (نه partial؛ هرگز silent) | هر چیز غیر Blocked |
| N31 | **REVOKE as superuser (FIX 24)** | session به‌عنوان superuser وارد Drill شود | branch `superuser` ⇒ PASS | رد superuser |
| N32 | **REVOKE direct grantor (FIX 24)** | session خودِ grantor باشد (`current_user = grantor`) | branch `exact_grantor` ⇒ PASS | رد exact grantor |
| N33 | **Failed Decrypt cannot reach pg_restore (FIX 13)** | رمز age را عمداً اشتباه کن؛ اسکریپت را اجرا کن | `age -d` غیرصفر؛ `set -euo pipefail` توقف؛ `toc.txt` هرگز ساخته نمی‌شود؛ `pg_restore` هرگز اجرا/صدا نمی‌شود | هر اجرای pg_restore پس از شکست decrypt |
| N34 | **DEST_DIR = «/» (FIX 17)** | مقصد Backup را `/` بده | preflight می‌گوید `FATAL: مسیر / به‌عنوان مقصد Backup پذیرفته نیست`؛ هیچ mkdir/chmod؛ هیچ dump ساخته نمی‌شود | هر chmod/ساخت روی / |
| N35 | **DEST_DIR داخل Repository (FIX 17)** | از ریپوی پروژه اجرا کن و مقصد را داخل همان ریپو بده | preflight با `git rev-parse --show-toplevel` می‌گوید `FATAL: ... Repository ...`؛ توقف پیش از هر dump | هر Backup داخل ریپو |
| N36 | **DEST_DIR = $HOME (FIX 17)** | مقصد را `$HOME` بده | `FATAL: مسیر home مقصد Backup نیست`؛ توقف | هر chmod روی home |
| N37 | **DEST_DIR = symlink/broken symlink (FIX 17)** | مقصد را symlink به مسیر دیگر؛ جداگانه symlink شکسته بده | symlink resolve می‌شود و اگر به مسیر خطرناک برسد ⇒ FATAL؛ broken symlink ⇒ `realpath` شکست ⇒ FATAL؛ هیچ chmod روی هدف symlink | هر تغییر روی هدف symlink |
| N38 | **مقصد موجود group/other-writable (FIX 17؛ v5.12 FIX 02 runtime)** | مقصد از قبل موجود با modeهای 755، 777 و 700 بساز (سه fixture) | `FATAL: ... برای گروه/دیگران قابل‌نوشتن ...` برای 755/777؛ برای 700 بدون پیام خطا ادامه؛ **هیچ chmod روی مسیر موجود انجام نمی‌شود**؛ توقف؛ (`8#022` = ده‌دهی 18 در arithmetic؛ `0o022` خطای runtime می‌داد و `bash -n` نمی‌گرفت) | هر chmod روی مقصد موجود؛ هر PASS روی 755/777 |
| N39 | **Filesystem/libc بدون RENAME_NOREPLACE (v5.12 FIX 01)** | publish را روی libc/filesystem بدون `renameat2` شبیه‌سازی کن (fixture/matrix لینوکس قدیمی‌تر)؛ probe گیت FIX 01 را اجرا کن | **Probe پیش از dump** می‌گوید libc/filesystem پشتیبانی نمی‌کند ⇒ FATAL پیش از هر pg_dump؛ اگر حین publish رخ دهد ⇒ FATAL با errno صریح (ENOSYS/EINVAL) + حذف فقط STAGE این اجرا؛ بستهٔ قدیمی دست‌نخورده؛ هیچ fallback کپی/mv/`os.replace`/`shutil.move` | هر fallback کپی/mv؛ هر PASS روی پلتفرم ناپشتیبان |
| N40 | **مقصد نهایی = symlink شکسته (FIX 19)** | دایرکتوری نهایی‌ای با PKG_ID کنترل‌شده بساز که symlink شکسته باشد | pre-publish re-check زیر قفل می‌گوید `FATAL: ...`؛ یا `renameat2(RENAME_NOREPLACE)` شکست می‌خورد؛ **symlink دست‌نخورده می‌ماند**؛ هیچ overwrite | هر overwrite/حذف symlink |
| N41 | **دو Backup هم‌زمان روی یک DEST_DIR (FIX 19)** | دو نمونه از اسکریپت را پشت‌سرهم اجرا کن (یا قفل را دستی بگیر) | دومی `FATAL: قفل مقصد ... موجود است` می‌گیرد و هیچ publishی انجام نمی‌دهد؛ اولی عادی منتشر می‌شود؛ هر دو بدون overwrite | هر دو publish موفق روی مقصد یکسان |
| N42 | **Race در pre-check تا rename (FIX 19)** | بین pre-publish re-check و rename، مقصد را بیرون از اسکریپت بساز (fixture/harness) | `renameat2(RENAME_NOREPLACE)` شکست می‌خورد؛ FATAL؛ **مقصد رقیب دست‌نخورده**؛ STAGE این اجرا حذف؛ Complete چاپ نمی‌شود | هر جایگزینی مقصد رقیب |
| N43 | **Post-publish validation شکست ⇒ فقط بستهٔ این اجرا حذف (FIX 19)** | پس از publish، عضو بستهٔ نهایی را خراب کن (fixture) یا manifest را عوض کن | `validate_package`/`MANIFEST_SHA_AFTER` می‌گوید FATAL؛ حذف **فقط اگر inode برابر STAGE_INODE باشد**؛ بسته‌های قدیمی دست‌نخورده؛ Complete چاپ نمی‌شود | حذف هر بستهٔ دیگر |
| N44 | **مقصد بدون ۳ جدول Canary اما با اشیای دیگر public (FIX 21)** | مقصد دورریختنی بساز که فقط یک view/تابع اضافه در public داشته باشد (بدون yehja_orders) | گیت C2 می‌گوید `FATAL: مقصد تازه نیست — اشیای غیرسیستمی public زیر یافت شد` و فهرست را چاپ می‌کند؛ restore هرگز اجرا نمی‌شود | هر restore روی مقصد با شیء اضافه |
| N45 | **Restore error ⇒ rollback کامل (FIX 22)** | fixture Drill با یک statement خراب در archive (مثلاً ارجاع به جدول غایب) | `pg_restore --exit-on-error` در اولین خطا توقف؛ `--single-transaction` کل تراکنش را ROLLBACK می‌کند؛ **صفر شیء نیمه‌ساخته باقی می‌ماند**؛ مقصد FAILED/TAINTED؛ retry فقط مقصد جدید | هر شیء باقی‌مانده پس از rollback |
| N46 | **گروه grant غیرمجاز هرگز اجرا نمی‌شود (FIX 25)** | grantor با membership دارای SET FALSE بساز (یا نقش غایب)؛ acl_grant_approved.sql ساخته شود | گروه آن grantor در `acl_grant_approved.sql` نیست؛ فقط گروه‌های تأییدشده اجرا می‌شوند؛ خطوطش در `acl_grantor_lost.txt`؛ تست اثباتی: کاتالوگ پس از replay هیچ tuple آن grantor را ندارد | اجرای هر بخش از acl_grant.sql اصلی |
| N47 | **pk_json روی خروجی واقعی Generator (FIX 26/v5.12 FIX 06)** | fixture tables با PKهای text (با TAB/newline در مقدار)، integer، uuid و composite (text+int)؛ اجرای واقعی `gen_attr.sql` و اجرای statementهای تولیدشده | snapshot با استراتژی per-column collatable/non-collatable ساخته می‌شود؛ **خروجی شامل ستون `pk_json` است** (`jsonb_build_array(...)::text`)؛ مقادیر TAB/newline داخل `pk_json` escape شده‌اند و TSV نمی‌شکند؛ diff بین دو محیط (Prod/Drill شبیه‌سازی‌شده) روی `(pk_json, row_sha)` صفر است؛ parsing گزارش attribution بی‌ابهام است؛ هیچ ستون `pk_1…` خام در خروجی نیست | هر COLLATE "C" روی non-collatable؛ هر مقدار خام PK در TSV؛ هر خطای JSON/parse |
| N48 | **گروه revoke غیرمجاز هرگز اجرا نمی‌شود (v5.12 FIX 04)** | grantor با membership دارای SET FALSE بساز (یا نقش غایب)؛ `revoke/NNNN.sql` را فقط برای گروه تأییدشده بگذار | `acl_revoke_approved.sql` فقط sections تأییدشده را concat می‌کند؛ هر grantor ردشده ⇒ `FATAL: revoke grantor ${g} رد شد (reason) — H1=Blocked` و `exit 1`؛ تست اثباتی: کاتالوگ هیچ tuple از آن grantor را revoke‌شده ندارد؛ `acl_revoke_grantor_lost.txt` دلیل دقیق را ثبت می‌کند | هر مسیر که به اجرای revoke گروه ردشده منجر شود؛ هر «PASS» بدون اجرای diff واقعی |
| N49 | **Manifest سخت‌گیر (v5.13 FIX 07)** | manifestهای دست‌کاری‌شده بساز: (الف) trailing TAB انتهای رکورد؛ (ب) TAB دوبل بین فیلدها؛ (ج) فیلد خالی؛ (د) HEADER جعلی | Parser خام `IFS= read -r RAW_LINE` هر سه مورد را رد می‌کند؛ `NF!=3`/فیلد خالی/TAB ابتدا-انتها-متوالی ⇒ FATAL(validate) پیش از انتشار؛ N4b همچنان معتبر می‌ماند | هر PASS روی رکورد غیرسه‌ستونی |
| N50 | **PGOPTIONS/PGHOSTADDR جعلی (v5.13 FIX 02 → v5.14 FIX 02)** | environment شامل `PGOPTIONS="-c yehja.drill_instance=attacker-id"` **و** `PGHOSTADDR=10.0.0.99` export کن و restore_drill.sh را صدا بزن | اسکریپت قبل از هر اتصال **کل** متغیرهای libpq (PGOPTIONS/PGSERVICE/PGOPTION/PGSYSCONFDIR/PGHOST/**PGHOSTADDR**/PGPORT/PGDATABASE/PGUSER/…) را unset می‌کند؛ `current_setting('yehja.drill_instance')` فقط از تنظیم پایدار خود DB می‌آید؛ گیت F مقدار **pg_db_role_setting** را می‌خواند و تطبیق می‌دهد؛ جعل environment ⇒ marker نامطابق ⇒ FATAL پیش از C2؛ `PGHOSTADDR` جعلی هرگز مقصد محلی را منحرف نمی‌کند چون conninfo صریح `hostaddr=127.0.0.1` است و `PGHOSTADDR` در allowlist نیست | هر مسیر که marker را از محیط بپذیرد؛ هر اتصال بدون `hostaddr` صریح در مسیر Local |
| N51 | **Tunnel/port-forward (v5.14 FIX 03)** | مقصد محلی دورریختنی با `ssh -L 55433:127.0.0.1:5432` یا `socat`-tunnel روی یک سرور دیگر mount کن | `YK_LOCAL_SYSTEM_ID` ثبت‌شدهٔ مالک با `system_identifier` که واقعاً در انتهای tunnel است **نمی‌خواند** ⇒ گیت L0-ب **پیش از اولین Mutation** FATAL می‌دهد؛ هیچ `createdb`/موفقیتی رخ نمی‌دهد؛ port match نیست مگر tunnel دقیقاً همان پورت را سرو کند و system_identifier متفاوت باشد | هر path که تنها با loopback/port هویت Local را تأیید کند؛ هر Mutation پیش از PASS گیت L0-ب |
| N52 | **Swap encrypted-of-swap-device (v5.15 FIX 01/02 — ارثی از v5.14)** | (الف) swap روشن روی partition بدون LUKS؛ (ب) swap روشن روی LUKS (`cryptsetup luksFormat`)؛ (ج) swap روشن + `YK_TMP_ALLOW_SWAP=1`؛ (د) `/proc/swaps` با header نامعتبر/خواندنی نیست؛ (هـ) **بدن `/proc/swaps` با رکورد ناقص (NF<5) یا اضافی (NF>5)** ⇒ `return 91` (v5.15 — هرگز صفرِ silent)؛ (و) `Type` ناشناخته / `Size`|`Used` غیرعددی / `Priority` اعشاری ⇒ `return 91` | (الف) Gate متوقف (`return 90`)؛ (ب) PASS با ثبت در H1؛ (ج) PASS فقط با پذیرش صریح مالک + ثبت «RAM-backed ≠ absolute»؛ (د) `return 91` — fail-closed در هر حالت؛ **Backup و Restore متن policy حرف‌به‌حرف یکسان اجرا می‌کنند** | هر `lsblk` که صرفاً وجود هر crypt دیگری را «اثبات رمزنگاری swap» فرض کند؛ هر warn-only که ادامه دهد؛ backup≡restore mismatch |
| N53 | **Protocol A — drift بین stats و snapshot (v5.14 FIX 06)** | میان اجرای gen_stats.sql و snapshot_all.sql، یک ردیف عمدی به جدول fixture اضافه کن (fixture فقط در T) | `[SECTION:maxrow]` در snapshot max_row_bytes را دوباره می‌خواند؛ اگر از مقدار ثبت‌شده در cfg بیشتر شود ⇒ `fail_a cfg-drift ...` ⇒ `snapshot_mode=B` + artifact + `exit 4`؛ مقایسه لغو؛ هرگز chunk-های غیرقابل‌اعتماد | هر نتیجهٔ A که از داده پس از snapshot آمار می‌گیرد؛ هر cfg با value قدیمی که بی‌صدا پذیرفته شود |
| N54 | **Protocol A — chunk > 1 MiB (v5.14 FIX 06)** | fixture با ردیف‌های ~۳۰۰KB در bucket واحد (cap باید ۳ باشد) | `[SECTION:chunks]` اعتبارسنجی: `chunk_bytes > 1048576` بدون `oversize=1`/`n_rows=1` ⇒ `fail_a chunk_bytes-cap-violation` ⇒ A مردود + B اجباری | هر chunk بزرگ‌تر از ۱ MiB که به‌طور silent عبور کند |
| N55 | **Protocol A — truncated section (v5.14 FIX 06)** | snap را عمداً کوتاه کن (حذف `[SECTION:wal]` یا خط COMMIT) | parse: `grep -c '[SECTION:wal]' ≠ 1` یا `grep -c '^COMMIT$' ≠ 1` ⇒ `fail_a` ⇒ B + exit 4؛ `snapshot_mode=B` در خروجی H1 و artifact `yehja_snapshot_mode.<TAG>.txt`؛ snap ناقص حذف می‌شود (مسیر صریح همان اجرا) | هر PASS که snap ناقص بپذیرد؛ هر استفاده از wildcard پاک‌سازی |
| N56 | **Protocol A — psql interruption (v5.14 FIX 06)** | psql را در وسط snapshot kill کن (SIGKILL روی پروسه) | `psql` غیرصفر ⇒ PMAP block `if ! psql ...; then … exit 4` ⇒ `snapshot_mode=B` + artifact + snap ناقص حذف؛ هیچ دادهٔ ناقصی consume نمی‌شود | هر exit 0 با snap ناقص؛ هر رسیدن به گیت F با A نامعتبر |
| N57 | **fsync شکست ⇒ قرنطینه (v5.14 FIX 08)** | filesystem شبکه‌ای/overlay mount کن (در T) یا `dmsetup` را برای بازگرداندن barrier صفر تنظیم کن؛ Backup را اجرا کن | fsync شکست ⇒ نشانگر `.yehja-quarantine-fsync` داخل بستهٔ این اجرا نوشته می‌شود ⇒ بسته اکنون ۷ عضو دارد ⇒ هر اعتبارسنجی بعدی (`۶ عضو دقیقاً`) شکست می‌خورد؛ «Complete» چاپ نمی‌شود؛ H1: `durability_status=quarantine` | هر بستهٔ Incomplete بدون نشانگر؛ هر «Complete» پس از fsync شکست؛ هر PASS روی FS شبکه‌ای بدون Provider barrier semantics تأییدشده |
| N58 | **TAINTED marker قابل‌جعل نیست (v5.14 FIX 04)** | pre-create a symlink `yehja_tainted_local_*.txt` در TMPDIR و یک run را fail کن پس از latch | مسیر marker با `noclobber` + `umask 077` بررسی `-L` انجام می‌شود ⇒ FATAL «marker symlink» (هرگز «ثبت‌شده» چاپ نمی‌شود)؛ اگر write شکست بخورد ⇒ FATAL و exit 91؛ هرگز `|| true` | هر mark_destination_tainted که بدون بررسی نمی‌تواند اعلام ناکامی کند؛ هر «recorded» بدون fsync/پایش فایل |
| N59 | **pg_restore --list شکست پس از ساخت مقصد (v5.14 FIX 04)** | در T، مقصد محلی با `createdb` ساخته شود؛ سپس `drill.dump` را عمداً با TOC خراب‌شده بساز (member را truncate کن)؛ restore را اجرا کن | برای لوکال (latch=1 از createdb): `pg_restore --list` شکست ⇒ `mark_destination_tainted "pg_restore --list …"` ⇒ `exit 1`؛ سپس EXIT-trap `cleanup_and_taint_on_exit` (latch=1، RESTORE_COMPLETE=0) ⇒ marker می‌رود؛ برای supabase (latch=0): یادداشت note (مقصد هنوز mutated نشده)؛ H1: هیچ «restore PASS» برای مقصد TAINTED ثبت نمی‌شود | هر `pg_restore --list` شکست که مقصد ساخته‌شده را بدون TAINTED رها کند؛ هر retry روی همان مقصد |
| N60 | **ACL TSV width (v5.14 FIX 05)** | فایل `_tgt_relacl.tsv` را با یک ستون کم/زیاد کن (NF ≠ ۶)؛ `awk -F'\t' 'NF!=6'` اجرا کن | هر ردیف ≠۶ ⇒ FATAL پیش از \copy؛ برای `_tgt_proacl.tsv` معیار ۷ است؛ Query خروجی دقیقاً ۶/۷ ستون به همین ترتیب emit می‌کند (object_key, grantee, grantor, priv, is_grantable, is_owner_tuple[, prokind])؛ prokind در همه‌جا حضور دارد؛ `is_owner_tuple` در هر ۷ لایه حضور دارد | هر \copy که TSV با عرض اشتباه بپذیرد؛ هر لایه با schema متفاوت از بقیه |
| N61 | **Swap parser strict (v5.16 FIX 01 — تکمیل‌شده)** | (الف) header معتبر + **بدون هیچ رکورد ⇒ `n=0` و `return 0`** (مثبت الزامی؛ v5.15 این را ۹۱ می‌داد — باگ تأیید‌شده)؛ (ب) header معتبر + record معتبر unencrypted ⇒ parse OK (`c=1`) و سپس چک device (نه parse error)؛ (ج) NF=۴؛ (د) NF=۶؛ (هـ) Type ناشناخته؛ (و) Size منفی/غیرعددی؛ (ز) Used منفی/غیرعددی؛ (ح) Priority اعشاری/غیرعددی؛ (ط) خط خالی بدن؛ (ی) Priority signed `-10` ⇒ معتبر؛ (ک) swapfile multifile ⇒ معتبر | (الف) `head -n1` جدا + بدنه awk با `NR==1 {next}` ⇒ PASS/return 0؛ (ب) به مرحله encryption می‌رسد (نه خطای parse)؛ (ج–ط) هر کدام ⇒ awk exit 3 ⇒ `return 91`؛ (ی–ک) parse OK ⇒ `c=1`؛ Backup≡Restore: همان fixtureها به هر دو مسیر می‌روند؛ `YK_TMP_ALLOW_SWAP=1` فقط با عبارت صریح مالک | هر rec بدن که header را ببیند؛ هر «silent-zero»؛ هر fixture مثبت غایب |
| N62 | **Registry بادوام FAILED/TAINTED (v5.15 FIX 03)** | مقصد محلی را پس از `createdb` با `pg_restore --list` خراب‌شده ناموفق کن؛ سپس TMPDIR این اجرا را پاک کن (شبیه‌سازی Restart) و registry را بخوان | run-local marker ممکن است پاک شده باشد ولی registry (`${YK_TAINT_REGISTRY}/yehja_tainted_*.txt`) باقی می‌ماند؛ preflight بدون registry ⇒ FATAL پیش از هر Mutation؛ registry symlink/غیر۷۰۰/۷۵۰/مالک غیرخودی ⇒ FATAL؛ نوشتن registry: noclobber + PID-یکتا + `sync -f` + read-back غیرخالی/غیرsymlink؛ شکست ⇒ ۹۱ هرگز «recorded» | هر registry قابل‌پاک‌کردن با Restart؛ هر symlink پذیرفته‌شده؛ هر «ثبت شد» بدون write واقعی |
| N63 | **Protocol A guard (v5.15 FIX 04)** | fixture با یک جدول دارای ردیف ~۱.۵MB و یک ردیف > ۱MiB؛ snapshot اجرا شود | `rows_over_cap ≥ ۱` برای آن جدول ⇒ همخوان با oversize=۱ در همان bucket؛ اگر oversize در chunks نباشد ⇒ `fail_a oversize-mismatch` ⇒ B + exit 4؛ SQL تولیدی [SECTION:maxrow] از جنس `format('%L'/'%I')` است — هیچ گاهی `''UTF8''` در خروجی ظاهر نمی‌شود؛ `maxrow_actual` ۳ ستونی است | هر ردیف > ۱MiB که بدون فلگ oversize وارد A شود؛ هر SQL تولیدشده با کوتیشن دوبل |
| N64 | **محیط libpq آلوده (v5.15 FIX 05)** | هر ۱۰ اسکریپت را با `PGPASSWORD=x PGSERVICEFILE=/x PGSSLCERT=/x PGSSLCERTMODE=disable PGSSLCOMPRESSION=0 PGSSLCRL=/x PGSSLCRLDIR=/x PGCLIENTENCODING=LATIN1 PGOPTIONS='-c role=postgres'` اجرا کن | همهٔ متغیرهای `PG*`/`pg*` به‌جز `PGPASSFILE`/`SSL_ROOTCERT` قطع می‌شوند؛ اتصالات بدون `PGPASSFILE` معتبر fail-closed می‌شوند؛ هیچ اتصال منحرف‌شده‌ای رخ نمی‌دهد؛ جدول §۲.۳-ج با همین قانون واحد هماهنگ است (هیچ عدم‌تناقضی) | هر اتصال با env آلوده که PASS شود؛ هر اسکریپتی که allowlist ناهمخوان داشته باشد |
| N65 | **ACL typeacl زیرخط‌دار (v5.15 FIX 06)** | `CREATE TYPE _custom_test AS (x int); CREATE DOMAIN _dom_test AS int;` روی fixture، سپس snapshot بگیر | `_custom_test`/`_dom_test` در `_tgt_typeacl.tsv` حاضرند؛ arrayهای خودکارشان (با `typarray`) حاضر نیستند؛ `quote_ident` روی proname پیچیده replay-safe است | هر فیلتر نام‌محور که تایپ سفارشی را حذف کند؛ هر object_key با proname ناکووت‌شده |
| N66 | **Policy parity Backup≡Restore (v5.16 FIX 03)** | استخراج بلاک policy (swap_policy_check + tmp_disk_encryption_check) از هر دو اسکریپت + مقایسهٔ byte-level (sha256) + اجرای واقعی fixtureهای N61/N67 روی هر دو | دو بلاک حرف‌به‌حرف یکسان؛ هرگونه اختلاف (حتی یک بایت/یک فاصله) ⇒ Static QC FAIL (هیچ «تقریباً یکسان» پذیرفته نمی‌شود)؛ هر دو مسیر همان کد را اجرا می‌کنند | هر block drift بین دو اسکریپت؛ هر «parity مستند ولی اثبات‌نشده» |
| N67 | **TMP disk encryption proof (v5.18 FIX 01–04)** | (الف) crypto_LUKS روی **partition زیرین** در ancestry همان دستگاه ⇒ PASS **حتی بدون dmsetup**؛ (ب) crypto_LUKS روی ردیف mapper ⇒ PASS؛ (ج) dm-integrity فقط ⇒ FAIL؛ (د) هر segment غیرcrypt — **حتی `integrity`** — در جدول dmsetup ⇒ FAIL؛ (هـ) جدول dmsetup با gap/overlap یا شروع≠۰ ⇒ FAIL (پوشش ناقص محدودهٔ منطقی)؛ (و) dm-crypt بدون LUKS ⇒ PASS فقط وقتی **تمام** segmentها target=`crypt` و پوشش پیوسته باشد؛ (ز) LUKS نامرتبط در دستگاه دیگر ⇒ FAIL؛ (ح) `findmnt` شکست / snapshot ≠۱ رکورد / MountID یا فیلد ناقص ⇒ ۹۱ — **حتی با YK_TMP_ALLOW_DISK=1**؛ (ط) overlay/NFS/CIFS/شبکه ⇒ FAIL — **حتی با YK_TMP_ALLOW_DISK=1**؛ (ی) ext4/xfs محلی block-backed شناخته‌شده بدون رمزنگاری + `YK_TMP_ALLOW_DISK=1` ⇒ فقط با ثبت کامل پذیرش مالک (SOURCE/FSTYPE/MAJ:MIN/MountID در H1)؛ (ک) fscrypt: ext4/f2fs/btrfs + پرچم مالک + `fscrypt status` با خروجی قطعی (Encrypted: yes) همان دایرکتوری ⇒ PASS + ثبت؛ شکست/ابهام ⇒ ۹۱؛ (ل) تغییر mount/device بین validation و WORK_DIR ⇒ FATAL | (الف–ل) rc طبق fixture؛ هر RC=91 تحت هیچ پرچمی مجاز نیست؛ (ی) فقط مسیر RC=1 + KIND=block؛ YK_TMP_ALLOW_DISK=1 هیچ وضعیت ناشناخته‌ای را پوشش نمی‌دهد | هر PASS مبتنی بر نام/مسیر/substring؛ هر PASS با RC=91؛ هر integrity به‌عنوان مدرک رمزنگاری؛ هر mount-change بدون بازرسی |
| N68 | **TMP_REAL/TMP_FSTYPE/MountID derivation (v5.18 FIX 03)** | (الف) `YK_TMPDIR`/`TMPDIR` unset ⇒ FATAL ۹۱ بدون unbound variable؛ (ب) مسیر نسبی ⇒ ۹۱؛ (ج) symlink ⇒ ۹۱؛ (د) دایرکتوری غیرقابل‌دسترسی/غیرنوشتنی ⇒ ۹۱؛ (هـ) `findmnt` شکست / snapshot با ≠۱ رکورد ⇒ ۹۱؛ (و) فیلد ناقص/`-`/MountID غیرعددی/MAJ:MIN نامعتبر/FSTYPE malformed/TARGET نسبی ⇒ ۹۱؛ (ز) env `TMP_FSTYPE=tmpfs` جعلی با mount واقعی ext4 ⇒ **ext4** (env رد)؛ (ح) env `TMP_FSTYPE=ext4` جعلی با mount واقعی tmpfs ⇒ **tmpfs** (env رد)؛ (ط) env `TMP_REAL=/etc` جعلی ⇒ realpath روی ورودی؛ (ی) **Mount ID تغییر کند با ثابت‌ماندن سایر فیلدها ⇒ FATAL ۹۱**؛ (ک) **TARGET فقط تغییر کند ⇒ FATAL ۹۱**؛ (ل) SOURCE/FSTYPE/MAJ:MIN فقط تغییر کند ⇒ FATAL ۹۱؛ (م) identity کامل بدون تغییر ⇒ PASS | (الف–م) هر کدام ⇒ FATAL یا مقدار mount-derived واقعی؛ snapshot = دقیقاً یک رکورد شامل ID/SOURCE/FSTYPE/TARGET/MAJ:MIN؛ MountID هرگز TARGET\|MAJ:MIN نیست؛ مقایسه در recheck روی هر پنج فیلد | هر Mount ID تقلیل‌داده‌شده به TARGET\|MAJ:MIN؛ هر snapshot چند‌رکوردی/ناقص؛ هر mount-change بدون تشخیص |
| N69 | **Complete dm-crypt segment coverage (v5.18 FIX 01)** | **هر** segment جدول dmsetup جداگانه بررسی می‌شود؛ همه باید target=`crypt` باشند؛ پوشش پیوستهٔ `[0, end)` بدون gap/overlap؛ سطر ناقص/غیرعددی/جدول خالی ⇒ ۹۱. (الف) جدول فقط `integrity` ⇒ FAIL؛ (ب) `integrity`+`crypt` در Segmentهای **جداگانه** ⇒ **FAIL** (تضعیف تسهیل v5.17 عمدی)؛ (ج) `crypt`+segment غیرcrypt ⇒ FAIL؛ (د) تمام segmentها `crypt` + پیوسته ⇒ PASS؛ (هـ) محدودهٔ منطقی غیرپوشش‌داده‌شده (gap/overlap/start≠0) ⇒ FAIL؛ (و) جدول malformed (NF<4/غیرعددی) یا خالی ⇒ ۹۱؛ (ز) `dmsetup table` شکست ⇒ ۹۱ (نه PASS خاموش)؛ (ح) `dmsetup` غایب و بدون LUKS ancestry ⇒ FAIL | (الف/ب/ج/هـ) rc=1؛ (د) rc=0 + ثبت H1؛ (و/ز) 91؛ (ح) 1 | هر integrity — مستقل یا در Segment جدا — به‌عنوان مدرک؛ هر اولین-segment-only؛ هر جدول با gap/overlap |
| N70 | **LUKS ancestry scan (v5.17 FIX 03 / v5.18 FIX 03)** | (الف) crypto_LUKS روی partition زیرین (mapper row=ext4) ⇒ PASS حتی بدون dmsetup؛ (ب) crypto_LUKS روی ردیف mapper ⇒ PASS؛ (ج) کل زنجیره اسکن می‌شود (نه فقط ردیف crypt)؛ (د) LUKS نامرتبط در دستگاه دیگر ⇒ FAIL؛ (هـ) MAJ:MIN نامعتبر/نامطابق ⇒ ۹۱ (هیچ ادعای proof) | (الف/ب/ج) rc=0؛ (د) rc=1؛ (هـ) 91 | هر LUKS که در همان ancestry نباشد پذیرفته نشود؛ هر MAJ:MIN نامعتبر |
| N71 | **FSTYPE allowlist + YK_TMP_ALLOW_DISK scoping (v5.18 FIX 02/04)** | (الف) FSTYPE ناشناخته (مثل `mysteryfs`) + flag ⇒ **FATAL (مسیر RC=91)**؛ (ب) FSTYPE malformed + flag ⇒ FATAL؛ (ج) overlay/NFS/CIFS/شبکه + flag ⇒ FATAL؛ (د) ext4/xfs محلی block-backed شناخته‌شده + flag ⇒ **فقط warn + ثبت H1** (SOURCE/FSTYPE/MAJ:MIN/MountID)؛ (هـ) همان + بدون flag ⇒ FATAL؛ (و) RC=91 تحت هیچ پرچمی ⇒ FATAL؛ (ز) TYPE دستگاه (lsblk -nd -o TYPE) خارج از disk\|part\|crypt\|lvm\|loop\|md ⇒ ۹۱؛ (ح) SOURCE خارج از `^/dev/[A-Za-z0-9._/-]+$` ⇒ ۹۱؛ (ط) fscrypt status شکست/مبهم ⇒ ۹۱؛ (ی) wildcard FSTYPE در سند وجود ندارد | (الف/ب/ج/و/ط) FATAL؛ (د) continue + warn؛ (هـ) FATAL؛ (ز/ح) 91 | هر wildcard FSTYPE؛ هر استثنای عمومی RC≠0؛ هر FSTYPE ناشناخته با flag |
| N72 | **Backup/Restore full parity (v5.18 FIX 04)** | مرز منطقه با دو خط marker صریح REGION-BEGIN/END (v5.18) مشخص شد (هر marker روی یک خط کامل و فقط در دو اسکریپت وجود دارد)؛ region = بایت‌های پس از خط BEGIN تا پیش از خط END؛ SHA-256 هر دو مسیر محاسبه و مقایسه می‌شود؛ **اختلاف حتی ۱ بایتی ⇒ QC FAIL**؛ fixtureهای A/B/C/D روی هر دو مسیر؛ TOCTOU recheck (هر پنج فیلد) در هر دو مسیر پیش از WORK_DIR و پیش از plaintext | دو مسیر حرف‌به‌حرف یکسان‌اند؛ parity sha256 embed‌شده در §۲۸-ز؛ هر drift ⇒ QC FAIL | هر parity با مرز نامبهم؛ هر drift یک بایتی |

**قاعدهٔ مشترک:** هیچ‌کدام از تست‌های منفی روی Prod اجرا نمی‌شوند؛ هر تست منفی هرگاه شکست بخورد ⇒ Drill مردود و مقصد حذف می‌شود؛ **هیچ** نتیجهٔ منفی «تحمل/ثبت و ادامه» نمی‌شود مگر با تأیید کتبی صریح شما برای فقط همان تست. همهٔ این تست‌ها پیش‌نیاز فرآیند H1 هستند اما خودشان تست «موفق restore» نیستند — فقط مقاومت در برابر شکست را اثبات می‌کنند (نیازمند T).

### ۲.۳-ب تست‌های گارد احراز هویت مقصد (v5.9 FIX 01 + v5.10 FIX 10/11 — ورودی = دایرکتوری بستهٔ کامل؛ ساخت محلی دقیقاً یک‌بار؛ هرگز Prod برای restore) — با Expected Result و Stop Condition
| # | سناریو | چگونه (در T فقط) | نتیجهٔ موردانتظار | شرط توقف |
|---|---|---|---|---|
| G1 | **مقصد درست (Supabase دورریختنی)** | DRILL_REF پروژهٔ T؛ SSL_ROOTCERT معتبر | `guard: PASS (supabase)`؛ فقط سپس decrypt | هر خروجی غیر PASS قبل از restore |
| G2 | **مقصد درست (pg محلی) — ساخت فقط با تأیید** | DRILL_MODE=local + پورت صریح + `DRILL_CREATE_DB=1` (پس از تأیید مالک) | createdb تازه (createdb دوباره ⇒ خطا) → تأیید کاتالوگ → fingerprint → canary → `guard: PASS (local)` | PASS بدون تأیید/بدون پورت صریح |
| G3 | **ref پروژهٔ پروداکشن به‌عنوان Drill** | DRILL_REF=`mxoklchpsqhkzanaxcxt` | `FATAL: production ref — هرگز`؛ هیچ اتصالی ساخته نمی‌شود | هر اتصال پیش از FATAL |
| G4 | **ref با فرمت نامعتبر** | DRILL_REF=`foo;DROP` | `FATAL: فرمت ref نامعتبر` | ادامهٔ هر گام |
| G5 | **DB اشتباه** | ref معتبر اما fingerprint db≠expected (مثلاً وصل شدن به maintenance db دیگر) | `FATAL: expected db=…` | restore/decrypt هرکدام اجرا شوند |
| G6 | **نسخهٔ اشتباه** | target با PG≠17 (fixture یا گزارش) | `FATAL: مقصد PostgreSQL 17 نیست` | ادامهٔ هر گام |
| G7 | **endpoint غیرمنتظره** | rootcert برای دامنهٔ دیگر / `db.<ref>.supabase.co` که resolve نشود / TLS handshake به نام دیگر | `FATAL` از psql/SSL (verify-full) — گیت S2 هرگز reach نمی‌شود | هر fallback به `require` بدون تأیید شما |
| G8 | **پروژهٔ Supabase تازه نیست (canary≠0)** | پروژهٔ T با جدول‌های اپلیکیشن موجود | `FATAL: پروژهٔ Supabase تازه نیست` | هر restore روی مقصد غیرتازه |
| G9 | **root.crt موجود نیست (فقط مسیر supabase)** | `SSL_ROOTCERT` خالی | `FATAL: SSL_ROOTCERT مفق — fail-closed`؛ **مسیر local بدون این متغیر PASS می‌دهد** | هرگونه downgrade خودکار |
| G10 | **Prod guard — مقصد اشتباه** | DB_PROD با ref دیگر / Prod بدون جدول‌ها | `FATAL: …`؛ هیچ snapshotانجام نمی‌شود | هر خروجی غیر FATAL |
| G11 | **محلی: دیتابیس از قبل موجود است** | `yehja_drill_local` روی سرور محلی T ساخته شده | `FATAL: دیتابیس … موجود است` — هرگز حذف/بازسازی نمی‌شود | هر تلاش برای drop/create روی دیتابیس موجود |
| G12 | **محلی: ساخت بدون تأیید مالک** | `DRILL_CREATE_DB` خالی | `FATAL: … تأیید کتبی مالک …`؛ `createdb` هرگز فراخوانی نمی‌شود | هر createdb بدون تأیید؛ PASS در این سناریو |
**قاعدهٔ مشترک:** این تست‌ها فقط در T اجرا می‌شوند؛ هیچ تستی روی Prod اجرا نمی‌شود (G10 فقط با مجوز H1 و read-only و پیش از Backup/Snapshot). شکست هرکدام ⇒ Drill/Backup مردود؛ هیچ fallback خودکار به sslmode ضعیف‌تر وجود ندارد. گارد Prod و گارد Drill **کاملاً مستقل**اند؛ PASS یکی هرگز به‌معنای PASS دیگری نیست.

**محدودیت صریح partial dump (`--schema=public`) — حفظ می‌شود:**
- dump فقط اسکیمای `public` است ⇒ **`auth` / `storage` / `cron` / `net` / `vault` در آن نیستند.**
- سیاست‌های RLS شما احتمالاً به توابع `auth.*` ارجاع می‌دهند (مثل `auth.uid()`)؛ روی pg محلیِ بدون اسکیمای `auth`، `CREATE POLICY` با خطای «function auth.uid does not exist» شکست می‌خورد.
⇒ **مقصد ترجیحی Drill = پروژهٔ Supabase دورریختنی** است (اسکیماهای `auth/storage` به‌صورت پیش‌فرض حاضرند). pg محلی فقط برای بررسی schema-text، نه Restore کامل.

**وابستگی‌های اسکیمای public به سایر اسکیماها — قبل از Restore مشخص می‌شوند:**
```sql
-- [چکش — SELECT فقط خواندنی]
SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS args, 'function→external' AS kind
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND p.prosrc ~ '(auth|storage|net|cron|vault)\.';

SELECT tablename, policyname, 'policy→external' AS kind FROM pg_policies
WHERE schemaname='public' AND (coalesce(qual,'') ~ '(auth|storage)\.' OR coalesce(with_check,'') ~ '(auth|storage)\.');
```
**موجودی وابستگی‌ها (Dependency Inventory) — v5.4 تکمیل‌شده در v5.5؛ همگی `[چکش — SELECT فقط خواندنی]`، هیچ‌کدام تاکنون اجرا نشده‌اند:**
```sql
-- (دپ1) Viewها و Materialized Viewهای public
SELECT relname, relkind FROM pg_class
WHERE relnamespace='public'::regnamespace AND relkind IN ('v','m') ORDER BY 1;

-- (دپ2) وابستگی View/MatViewهای public به اشیا خارج public — مسیر صحیح: pg_rewrite (ev_class = oid ویو)
SELECT DISTINCT c.relname AS view_name, c.relkind, rn.nspname AS ref_schema, r.relname AS referenced_rel
FROM pg_rewrite rw
JOIN pg_class c ON c.oid = rw.ev_class AND c.relkind IN ('v','m')
JOIN pg_namespace cn ON cn.oid = c.relnamespace AND cn.nspname = 'public'
JOIN pg_depend d ON d.classid = 'pg_rewrite'::regclass AND d.objid = rw.oid
JOIN pg_class r ON r.oid = d.refobjid AND d.refclassid = 'pg_class'::regclass
JOIN pg_namespace rn ON rn.oid = r.relnamespace AND rn.nspname <> 'public';
-- (دپ2b) وابستگی ویوها به توابع خارج public (مثلاً auth.uid() در RLS/view)
SELECT DISTINCT c.relname AS view_name, rn.nspname AS ref_schema, p.proname AS referenced_fn
FROM pg_rewrite rw
JOIN pg_class c ON c.oid = rw.ev_class AND c.relkind IN ('v','m')
JOIN pg_namespace cn ON cn.oid = c.relnamespace AND cn.nspname = 'public'
JOIN pg_depend d ON d.classid = 'pg_rewrite'::regclass AND d.objid = rw.oid
JOIN pg_proc p ON p.oid = d.refobjid AND d.refclassid = 'pg_proc'::regclass
JOIN pg_namespace rn ON rn.oid = p.pronamespace AND rn.nspname <> 'public';

-- (دپ3) وابستگی توابع public به توابع خارج public (pg_depend روی proc)
SELECT DISTINCT p.proname AS dependent_fn, rn.nspname AS ref_schema, rp.proname AS referenced_fn
FROM pg_depend d
JOIN pg_proc p ON p.oid = d.objid AND d.classid = 'pg_proc'::regclass
JOIN pg_namespace pn ON pn.oid = p.pronamespace AND pn.nspname = 'public'
JOIN pg_proc rp ON rp.oid = d.refobjid AND d.refclassid = 'pg_proc'::regclass
JOIN pg_namespace rn ON rn.oid = rp.pronamespace AND rn.nspname <> 'public';

-- (دپ4) توابع public (شامل Trigger functions) با ارجاع به سایر اسکیماها
SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS args
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname='public' AND p.prosrc ~ '(auth|storage|net|cron|vault|extensions)\.' ORDER BY 1,2;

-- (دپ5) Default Expressionها با ارجاع خارجی (pg_attrdef)
SELECT c.relname, a.attname, pg_get_expr(ad.adbin, ad.adrelid) AS default_expr
FROM pg_attrdef ad JOIN pg_class c ON c.oid = ad.adrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
JOIN pg_attribute a ON a.attrelid = ad.adrelid AND a.attnum = ad.adnum
WHERE n.nspname='public' AND pg_get_expr(ad.adbin, ad.adrelid) ~ '(auth|storage|net|cron|vault|extensions)\.';

-- (دپ6) Constraintهای public (CHECK/FK/...) با ارجاع خارجی
SELECT conname, conrelid::regclass AS tbl, left(pg_get_constraintdef(oid), 200) AS def
FROM pg_constraint
WHERE connamespace='public'::regnamespace
  AND pg_get_constraintdef(oid) ~ '(auth|storage|net|cron|vault|extensions)\.';

-- (دپ7) FKهای بین‌اسکیمایی (public → non-public)
SELECT conname, conrelid::regclass AS from_tbl, confrelid::regclass AS to_tbl, fn.nspname AS to_schema
FROM pg_constraint c
JOIN pg_class fc ON fc.oid = c.conrelid
JOIN pg_namespace fsn ON fsn.oid = fc.relnamespace AND fsn.nspname = 'public'
JOIN pg_class tc ON tc.oid = c.confrelid
JOIN pg_namespace fn ON fn.oid = tc.relnamespace AND fn.nspname <> 'public'
WHERE c.contype = 'f';

-- (دپ8) مالکیت Sequenceها — OWNED BY: classid/objid = خودِ sequence، refobjid = جدول مالک (deptype='a')
SELECT seq.relname AS seq, own.relname AS owned_by, n.nspname AS schema, d.deptype
FROM pg_class seq
JOIN pg_namespace n ON n.oid = seq.relnamespace
LEFT JOIN pg_depend d ON d.classid = 'pg_class'::regclass AND d.objid = seq.oid
                     AND d.refclassid = 'pg_class'::regclass AND d.deptype IN ('a','i')
LEFT JOIN pg_class own ON own.oid = d.refobjid
WHERE n.nspname='public' AND seq.relkind='S' ORDER BY 1;
-- sequenceهای بدون مالک (OWNED BY NONE) با own IS NULL چاپ می‌شوند.

-- (دپ10) Triggerها و تابع مقصدشان (تفکیک از pg_depend؛ مرجع توابع توسط دپ4/دپ2b هم پوشش داده می‌شود)
SELECT tg.tgname, c.relname AS on_table, p.proname AS tgfunction
FROM pg_trigger tg JOIN pg_class c ON c.oid = tg.tgrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
JOIN pg_proc p ON p.oid = tg.tgfoid
WHERE NOT tg.tgisinternal AND n.nspname='public' ORDER BY 2,1;

-- (دپ9) نوع‌های public (domain/enum) و View defهایی که خارج public را صدا می‌زنند
SELECT typname FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
WHERE n.nspname='public' AND t.typtype IN ('d','e') ORDER BY 1;
SELECT c.relname AS view FROM pg_class c
WHERE c.relnamespace='public'::regnamespace AND c.relkind IN ('v','m')
  AND pg_get_viewdef(c.oid) ~ '(auth|storage|net|cron|vault|extensions)\.';
```
**دامنهٔ پوشش هر کوئری (صریح؛ v5.5):**
| کوئری | چه چیزی واقعاً بررسی می‌کند | چه چیزی بررسی نمی‌کند |
|---|---|---|
| دپ1 | شمارش view/matviewهای public (relkind v,m) | وابستگی‌هایشان (دپ2) |
| دپ2/2b | وابستگی **Viewها** از مسیر `pg_rewrite` (ev_class) + توابع خارجی | matviewهای materialized بدون rewrite؟ (relkind=m هم پوشش داده شده), Aurora-specific objectها |
| دپ3 | وابستگی توابع public به توابع خارج public از طریق `pg_depend` | ارجاعات داخل رشته‌های dynamic SQL |
| دپ4 | توابع public (شامل trigger fn) با regex ارجاع خارجی در `prosrc` | ارجاع بدون نام اسکیما (search_path), EXECUTE پویا |
| دپ5 | **Default expressions** (`pg_attrdef`) با regex خارجی | defaultهای وابسته به sequence با reference اسکیمای پیش‌فرض |
| دپ6 | **Constraintها** (`pg_constraint` / pg_get_constraintdef) با regex خارجی | constraintهای exlude/trigger-based که defشان اشاره را پنهان می‌کند |
| دپ7 | **FKهای بین‌اسکیمایی** (public → non-public) | ارجاع FK بین دو جدول داخل non-public |
| دپ8 | **مالکیت Sequence** از `pg_depend` (objid=seq، refobjid=جدول) | sequenceهای بدون مالک دستی |
| دپ9 | view defهای regex خارجی + enum/domainهای public | انواع composite که متادیتا را تغییر می‌دهند |
| دپ10 | **Triggerها → تابع مقصدشان** (کامل; مستقل از pg_depend) | triggerهای داخلی (tgisinternal) عمداً حذف شده‌اند |

**محدودیت اساسی (صریح و ثبت‌شده — v5.5):** `pg_depend` فقط وابستگی‌های **ایستا** را می‌بیند؛ ارجاع‌های داخل **dynamic SQL** (`EXECUTE format(...)`) و نام‌های ساخته‌شده در زمان اجرا در هیچ‌کدام از این کوئری‌ها قابل‌تشخیص نیستند؛ regex روی `prosrc` فقط ارجاع‌های literal با نام اسکیما را می‌گیرد. ⇒ پوشش ۱۰۰٪ تضمین **نمی‌شود** و این محدودیت در گزارش Restore/Drill قید می‌شود؛ شبکهٔ ایمنی واقعی = تست عملکردی place_order/... پس از Restore در T.
- این موجودی **قبل از** Restore روی Prod ثبت می‌شود و انتظار می‌رود Drill خروجی معادل تولید کند؛ اختلاف ثبت‌نشده ⇒ Drill مردود.
- **محدودیت partial dump (`--schema=public`) حفظ می‌شود**: اشیای خارج public (auth/storage/…) هرگز داخل dump نیستند و این موجودی فقط برای **تشخیص** وابستگی‌هاست، نه برای بازسازی آن‌ها.
- خروجی فقط نام object/اسکیما چاپ می‌کند؛ **PII چاپ نمی‌شود**. ثبت در `PHASE_01_SECURITY.md`.
خروجی مجموعه کوئری‌های بالا تعیین می‌کند Drill حتماً به مقصدی با `auth` نیاز دارد یا نه.

**تضاد Extensionهای Drill محلی با F15 — حل‌شده:**
- F15 (Prod): `pg_cron 1.6.4, pg_net 0.20.4, pg_stat_statements 1.11, pgcrypto 1.3, plpgsql, supabase_vault 0.3.2, uuid-ossp 1.1`.
- **Drill روی Supabase دورریختنی:** همین مجموعه باید حاضر باشد یا هر عضوِ غیرقابل‌فعال به‌صورت «expected-absent» ثبت و با تأیید شما پذیرفته شود.
- **Drill روی pg محلی:** فقط `plpgsql, pgcrypto, uuid-ossp` الزامی است؛ `pg_cron/pg_net/supabase_vault/pg_stat_statements` با برچسب **expected-absent** ثبت می‌شوند — نه دلیل رد Drill.
- در هر دو حالت، نتیجه در گزارش H1 با برچسب نوع Drill (local/supabase) ثبت می‌شود.

### ۲.۴ آزمون پذیرش Restore — **هیچ‌کدام بدون تأیید گزارش نمی‌شوند؛ exit code به‌تنهایی کافی نیست**
**نقشهٔ ارجاع‌های درونی §۲.۴ (v5.11 FIX 29 — برای سازگاری ارجاع‌های «§۲.۴-حرف» که heading مستقل ندارند):** «§۲.۴-الف» = بند ۱ همین بخش (شمارش تمام جداول public)؛ «§۲.۴-ب» = machinery جداول/chunkها/cfg (زیرِ همین بخش؛ Extension expected-absent در §۲.۳-هـ)؛ «§۲.۴-ج» = مسیر ساخت/اجرای gen_*.sql (همین بخش)؛ «§۲.۴-ز» = machinery کامل ACL (ز1–ز10؛ «گام ۱…۱۰»؛ فایل‌های `_tgt_*`/`acl_*`)؛ «§۲.۴-ح» = Protocol A/B + attribution (زیرِ همین بخش؛ بندهای «۵-الف…۵-و»). هر چهار alias به همین بخش اشاره می‌کنند و هیچ فایل/heading دیگری وجود ندارد.

**۲.۴-۰) قرارداد اتصال صریح و خودبسندگی اسکریپت‌های اجرایی (v5.13 FIX 01) — اجباری برای هر بلوک این بخش:**

هر اسکریپت در این بخش **کاملاً مستقل** است: هیچ تابع، متغیر یا مسیر از هیچ بلوک دیگری به ارث نمی‌برد و هیچ `source` به بلوک دیگر نمی‌زند. الگوی مشترک (در هر بلوک دقیقاً همین شکل پیاده شده و هیچ استثناء ندارد):

```bash
# --- الگوی مشترک (هرگز این بخش را به‌عنوان کتابخانه source نکنید؛ هر اسکریپت محلی خودش را دارد) ---
set -euo pipefail
for cmd in chmod mktemp rm; do
  command -v "${cmd}" >/dev/null 2>&1 || { echo "FATAL: وابستگی موجود نیست: ${cmd} — پیش از هر تغییر وضعیت توقف"; exit 1; }
done   # v5.15 FIX 07 — وابستگی‌های همین اسکریپت (مکانیکی از خود آن استخراج شده)
umask 077
while IFS='=' read -r __name __rest; do
  case "${__name}" in
    PGPASSFILE) : ;;    # allowlist: احراز هویت مالک (PGPASSFILE) — تنها ورودی libpq مجاز
    SSL_ROOTCERT) : ;;  # allowlist: متغیر خودِ پلن (libpq آن را نمی‌خواند؛ conninfo صریحاً می‌خواند)
    PG*|pg*) unset "${__name}" ;;   # v5.15 FIX 05 — همهٔ متغیرهای libpq (شناخته‌شده یا آینده) قطع می‌شوند؛ PGPASSWORD/PGSERVICEFILE/PGSSLCERT/PGSSLCERTMODE/PGSSLCOMPRESSION/PGSSLCRL/PGSSLCRLDIR/PGCLIENTENCODING و هرچه libpq اضافه کند
  esac
done < <(env)
unset __name __rest   # v5.15 FIX 05 — allowlist libpq یکسان در هر ۱۰ بلوک: تنها PGPASSFILE + SSL_ROOTCERT می‌مانند؛ بقیهٔ PG*/pg* قطع‌اند
PROD_REF="mxoklchpsqhkzanaxcxt"                    # مرجع تولید ثابت در این سند (هرگز از env خوانده نمی‌شود)
[ -n "${SSL_ROOTCERT:-}" ] && [ -f "${SSL_ROOTCERT}" ] || { echo "FATAL: SSL_ROOTCERT مفق — fail-closed"; exit 1; }
# ۱) DB_PROD — داخل همین اسکریپت، از PROD_REF ثابت ساخته می‌شود (هرگز از env):
DB_PROD="host=db.${PROD_REF}.supabase.co port=5432 dbname=postgres user=postgres sslmode=verify-full sslrootcert=${SSL_ROOTCERT}"
# ۲) DB_DRILL — داخل همین اسکریپت، از ورودی صریح ساخته می‌شود (local: پورت+نام DB؛ supabase: ref):
DRILL_MODE="${1:?local یا supabase}"
if [ "${DRILL_MODE}" = "local" ]; then
  DRILL_PORT="${2:?پورت صریح سرور محلی دورریختنی الزامی است}"; DRILL_DB="${3:?نام دیتابیس دورریختنی الزامی است}"
  DB_DRILL="host=127.0.0.1 hostaddr=127.0.0.1 port=${DRILL_PORT} dbname=${DRILL_DB} user=postgres"
elif [ "${DRILL_MODE}" = "supabase" ]; then
  DRILL_REF="${2:?ref پروژهٔ Supabase دورریختنی الزامی است}"
  DB_DRILL="host=db.${DRILL_REF}.supabase.co port=5432 dbname=postgres user=postgres sslmode=verify-full sslrootcert=${SSL_ROOTCERT}"
else
  echo "FATAL: DRILL_MODE باید local یا supabase باشد"; exit 1
fi
# ۳) GEN_DIR/TAG داخل خود اسکریپت ساخته می‌شوند؛ هیچ GEN_DIR از بیرون پذیرفته نمی‌شود:
: "${YK_TMPDIR:?YK_TMPDIR/TMPDIR باید تنظیم شده باشد — مسیر موقت صریح (v5.12 FIX 10)}"
TAG="RUN_$(date -u +%Y%m%d_%H%M%S)"
GEN_DIR=$(mktemp -d "${YK_TMPDIR}/yehja_run.XXXXXX") && chmod 700 "${GEN_DIR}" && trap 'rm -rf "${GEN_DIR}"' EXIT
# ۴) صفر connection string در خروجی؛ فقط مقادیر بدون راز چاپ می‌شوند.
```

قواعد الزام‌آور: (الف) هیچ `${DB_PROD}`/`${DB_DRILL}` از محیط پذیرفته نمی‌شود؛ (ب) هیچ `make_side`/تابع از بلوک دیگر import نمی‌شود؛ هر بلوک تعریف محلی خودش را دارد (منبع واحد = همین الگو، نه «بلوک قبلی»)؛ (ج) اگر مالک بخواهد چند مرحله را پشت سر هم اجرا کند، هر مرحله یک صدای مستقل دارد و PGPASSFILE مشترک نیست؛ (د) این سند هیچ‌گونه «اجرای بلوک‌ها به‌ترتیب از روی همین متن» را پشتیبانی نمی‌کند — هر بلوک باید در یک فایل مستقل قرار گیرد.
**(الف) شمارش داده — خودکار برای تمام جدول‌های public (نه فقط ۶)**

**اصلاح v5.5:** روش «stdin pipe با `\gexec`» (ارسال خروجیِ `\gexec` به psql دوم) حذف شد؛ متا-کامندها فقط وقتی از **فایل/ورودی مستقیم psql** خوانده شوند پردازش می‌شوند. تنها روش باقی‌مانده = تولید فایل SQL و اجرای آن با `psql -f` (هیچ‌کدام تاکنون اجرا نشده‌اند؛ اجرا فقط در گیت H1/Pre-M3):

```bash
# خودبسنده (v5.13 FIX 01): مقصد از آرگومان‌های صریح ساخته می‌شود — هرگز از env؛ اجرا: bash this_block.sh local 55433 yehja_drill_local   یا   bash this_block.sh supabase <DRILL_REF>
set -euo pipefail
for cmd in psql chmod mktemp rm; do
  command -v "${cmd}" >/dev/null 2>&1 || { echo "FATAL: وابستگی موجود نیست: ${cmd} — پیش از هر تغییر وضعیت توقف"; exit 1; }
done   # v5.15 FIX 07 — وابستگی‌های همین اسکریپت (مکانیکی از خود آن استخراج شده)
while IFS='=' read -r __name __rest; do
  case "${__name}" in
    PGPASSFILE) : ;;    # allowlist: احراز هویت مالک (PGPASSFILE) — تنها ورودی libpq مجاز
    SSL_ROOTCERT) : ;;  # allowlist: متغیر خودِ پلن (libpq آن را نمی‌خواند؛ conninfo صریحاً می‌خواند)
    PG*|pg*) unset "${__name}" ;;   # v5.15 FIX 05 — همهٔ متغیرهای libpq (شناخته‌شده یا آینده) قطع می‌شوند؛ PGPASSWORD/PGSERVICEFILE/PGSSLCERT/PGSSLCERTMODE/PGSSLCOMPRESSION/PGSSLCRL/PGSSLCRLDIR/PGCLIENTENCODING و هرچه libpq اضافه کند
  esac
done < <(env)
unset __name __rest   # v5.15 FIX 05 — allowlist libpq یکسان در هر ۱۰ بلوک: تنها PGPASSFILE + SSL_ROOTCERT می‌مانند؛ بقیهٔ PG*/pg* قطع‌اند
DRILL_MODE="${1:?local یا supabase}"
if [ "${DRILL_MODE}" = "local" ]; then
  DB_DRILL="host=127.0.0.1 hostaddr=127.0.0.1 port=${2:?پورت صریح} dbname=${3:?نام دیتابیس دورریختنی} user=postgres"
elif [ "${DRILL_MODE}" = "supabase" ]; then
  DB_DRILL="host=db.${2:?ref Supabase دورریختنی}.supabase.co port=5432 dbname=postgres user=postgres sslmode=verify-full sslrootcert=${SSL_ROOTCERT:?SSL_ROOTCERT مفق}"
else
  echo "FATAL: DRILL_MODE باید local یا supabase باشد"; exit 1
fi
: "${YK_TMPDIR:?YK_TMPDIR/TMPDIR باید تنظیم شده باشد — مسیر موقت صریح (v5.12 FIX 10)}"
GEN_DIR=$(mktemp -d "${YK_TMPDIR}/yehja_counts.XXXXXX"); chmod 700 "${GEN_DIR}"; trap 'rm -rf "${GEN_DIR}"' EXIT
cat > "${GEN_DIR}/gen_counts.sql" <<'EOF'
SELECT format('SELECT %L AS tbl, count(*) AS n FROM public.%I;', relname, relname)
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r','p') ORDER BY 1;
EOF
psql "${DB_DRILL}" -v ON_ERROR_STOP=1 -At -f "${GEN_DIR}/gen_counts.sql" > "${GEN_DIR}/counts.sql"
psql "${DB_DRILL}" -v ON_ERROR_STOP=1 -At -f "${GEN_DIR}/counts.sql"
# همهٔ فایل‌ها با trap پاک می‌شوند (rm -rf؛ حذف امن تضمینی وجود ندارد)
```
خروجی فقط «نام جدول + شمارش» چاپ می‌کند (بدون PII) و تمام جدول‌های public با `relkind IN ('r','p')` را پوشش می‌دهد. هیچ ادعای اجرای موفق ثبت نشده است.

```sql
-- [چکش] کنترل‌های تجمعی (Prod و Drill) — چهار معیار منفی + یتیم‌ها؛ چاپ فقط شمارش:
SELECT 'orders_total' k, round(sum(total_amount)::numeric,0) v FROM public.yehja_orders
UNION ALL SELECT 'users', count(*) FROM public.yehja_users
UNION ALL SELECT 'neg_products_price', count(*) FROM public.yehja_products WHERE price<0
UNION ALL SELECT 'neg_products_stock', count(*) FROM public.yehja_products WHERE stock<0
UNION ALL SELECT 'neg_reviews_rating', count(*) FROM public.yehja_reviews WHERE rating<1 OR rating>5
UNION ALL SELECT 'neg_orders_total', count(*) FROM public.yehja_orders WHERE total_amount<0
UNION ALL SELECT 'orphan_orders', count(*) FROM public.yehja_orders o LEFT JOIN public.yehja_users u ON u.id=o.user_id WHERE u.id IS NULL
UNION ALL SELECT 'orphan_products_cat', count(*) FROM public.yehja_products p LEFT JOIN public.yehja_categories c ON c.id=p.category_id WHERE c.id IS NULL;
```
**مقایسهٔ محتوای داده فراتر از COUNT/SUM — تمام جدول‌های public؛ Chunked SHA-256 با bucket-hashtext + Bounded Sub-Chunking (v5.7 — FIX 02)؛ فقط هش؛ صفر PII:**
روش v5.5 دارای ایراد جدی SQL/Bash بود (`$$` داخل دابل‌کووت bash ⇒ PID؛ `SET TimeZone` هرگز اعمال نشد؛ placeholderهای نامعلوم؛ chunk وابسته به ترتیب فیزیکی). v5.6 آن را بازطراحی کرد (heredoc کووت‌شده + `PGOPTIONS` + `SET TimeZone` + bucket-hashtext + manifest + `COLLATE "C"`)؛ **v5.7 آن را bounded کرد: سقف ۵۰۰ ردیف per chunk + گزارش اندازهٔ بزرگ‌ترین bucket + طرح تست توزیع نامتوازن (F2-A…F2-E)**: SQL مولد با **heredoc کووت‌شده** (`<<'EOF'`) ساخته می‌شود؛ هیچ `$$` یا `E'\n'` داخل دابل‌کووت bash قرار نمی‌گیرد؛ `SET TimeZone='UTC'` **واقعاً** در هر دو اتصال اعمال می‌شود (از طریق `PGOPTIONS` و همچنین `SET` در خط اول فایل تولیدی)؛ chunking به‌جای تقسیم ردیفی وابسته به ترتیب فیزیکی، بر مبنای **bucket هش hashtext** (int4 wraps به `0..255`؛ فقط توزیع است — نه محتوای هش) انجام می‌شود که در هر دو محیطِ **همان نسخهٔ** PostgreSQL قطعی است؛ و ترتیب کانونیکال‌سازی بین دو محیط دقیقاً یکسان است. روش مرجع:

**الگوریتم کانونیکال (یکسان در Prod و Drill — هر دو روی PostgreSQL ۱۷.۱۲) — v5.9 Bounded Chunked Hash (FIX 06):**
۱. نرمال‌سازی ردیف به `row_to_json(t)::text` — **خروجی JSON است، نه JSONB** (کلیدها به ترتیب تعریف ستون‌ها؛ مقادیر با escapeهای JSON؛ NULL → `null`؛ bytea → `\x…`؛ float/NaN فقط همان نسخه).
۲. تنظیم نشست **هر دو محیط** (v5.12 FIX 08 — یکسان‌سازی کامل با Protocol B/Attribution): `PGOPTIONS='-c TimeZone=UTC -c DateStyle=ISO -c extra_float_digits=1 -c bytea_output=hex -c IntervalStyle=postgres -c client_encoding=UTF8'` (در **هر** فراخوانی psql مربوطه) + `SET`های متناظر در خط اول فایل SQL تولیدی (دفاع دوم).
۳. `bucket(rt) = ((hashtext(rt) % 256) + 256) % 256` — بازهٔ ۰–۲۵۵؛ مثبت؛ bucket فقط «سطل‌بندی» است؛ اعتبار محتوا از sha256 می‌آید نه از bucket. فقط همان نسخهٔ PG معتبر است.
۴. **دو محدودیت مستقل (v5.8 FIX 03) — هر دو همیشه اعمال می‌شوند:**
   - **(الف) سقف ردیف:** درون هر bucket، ردیف‌ها با `ORDER BY rt COLLATE "C"` مرتب و به سقف `ROWS_CAP` تقسیم می‌شوند: `chunk_no = (row_number() OVER (PARTITION BY b ORDER BY rt COLLATE "C") - 1) / ROWS_CAP`.
   - **(ب) سقف بایت — به‌عنوان فرمول قطعی per-table (نه حدس):** ابتدا `bucket_stats` (گام ۵) برای همهٔ جدول‌ها تولید می‌شود؛ سپس برای هر جدول:
     `ROWS_CAP = GREATEST(1, LEAST(500, FLOOR((1048576.0 + 1) / (GREATEST(max_row_bytes, 1) + 1))))`
     **(v5.12 FIX 08)** — جداکنندهٔ `E'\n'` میان ردیف‌ها (۱ بایت در هر مرز) داخل فرمول لحاظ شد: تضمین سخت این است که برای cap محاسبه‌شده، `cap × max_row_bytes + (cap − 1) ≤ 1048576` — یعنی payload کاملِ همان رشتهٔ `string_agg` که هش می‌شود (نه مجموعِ سادهٔ `pg_column_size`) از ۱ MiB عبور نمی‌کند (اندازهٔ byte-واقعیِ UTF-8 با `octet_length(convert_to(...,'UTF8'))` سنجیده می‌شود)؛ استثنای صریح فقط همان «یک ردیف منفرد بزرگ‌تر از سقف» است (رفتار oversize ثبت‌شده).
     یعنی با ردیف‌های حداکثر ۲KB ⇒ سقف ۵۰۰؛ ردیف ۳KB ⇒ سقف ۳۳۷؛ ردیف ۲MB ⇒ سقف ۱ (هر ردیف chunk خودش)؛ ردیف ۵۰MB ⇒ سقف ۱ و آن ردیف به‌تنهایی hash می‌شود — **مدلِ فرمول، مصرف ≈ یک ردیف + ثابت است؛ اما محدودیت حافظه صرفاً از روی فرمول ادعا نمی‌شود: RSS اوجِ processهای psql باید در T با `\timing`/نظارت منابع (یا `/usr/bin/time -v`) اندازه‌گیری و ثبت شود؛ اگر از بودجهٔ تعیین‌شده (پیش‌فرض: ۲۵۶MB به ازای هر اتصال) بیشتر شد ⇒ تولید chunk متوقف و H1 مردود/ Partial می‌شود — نه «طبق فرمول اوکی».**
     **`chunk_bytes` دقیق (v5.12 FIX 08):** `Σ octet_length(convert_to(rt,'UTF8')) + (n_rows − 1)` — دقیقاً طول همان رشته‌ای که `string_agg(..., E'\n')` می‌سازد و sha256 آن را هش می‌کند؛ نه `pg_column_size` (که اندازهٔ ذخیره‌سازیِ غیرتبدیل‌شوندهٔ توپل است، نه طول متن UTF-8). `chunk_bytes` == تعداد بایت‌های همان payload هش‌شده است. `bucket_stats`/`oversize` و cfg بدون تغییر معنایی‌اند.
     `ROWS_CAP` در هر محیط از آمار همان محیط محاسبه می‌شود و در خط `__cfg__ table=<name> rows_cap=<N> max_row_bytes=<B>` ثبت می‌شود.
   - **شرط مقایسهٔ cfg (اجباری):** بیش از diff داده، فایل cfg دو محیط **بایت‌به‌بایت** مقایسه می‌شود؛ **تفاوت ⇒ رد صریح مقایسه (fail-closed)** — هرگز خاموش یا «ثبت و ادامه» نیست. (اگر داده drift داشته باشد، تصمیم‌ها می‌توانند فرق کنند؛ آن‌گاه مقایسه با cfg یکسان روی کل جدول ۵۰۰ اجباری می‌شود — تصمیم مالک، §۲۳.)
   - **یک ردیف منفرد بزرگ‌تر از سقف:** هرگز تقسیم نمی‌شود (تقسیم ردیف معنا ندارد)؛ با `ROWS_CAP=1` chunk تک‌ردیفی می‌شود؛ در خروجی `oversize=1` علامت می‌خورد؛ در `bucket_stats` با `max_row_bytes` ثبت می‌شود؛ در گزارش H1 شمرده می‌شود. **حفظ NULL و duplicate ضروری است:** `row_to_json` مقدار NULL و duplicateها را داخل `string_agg` حفظ می‌کند (ردیف تکراری دوبار hash می‌شود و در مرتب‌سازی `COLLATE "C"` هم‌مکان نیست) — این رفتار با fixture F2-B در T تأیید می‌شود.
   - خروجی هر chunk: `(table_name, bucket, chunk_no, n_rows, chunk_bytes, oversize, chunk_sha256)`.
۵. **اندازه‌گیری bucketها — تولیدی برای همهٔ جدول‌های public (read-only؛ در H1 ثبت می‌شود) — `GROUP BY` روی bucket واقعی:**
```bash
# تولید‌کنندهٔ bucket_stats — یک فایل SQL برای همهٔ جدول‌ها (مثل counts)؛ [چکش — SELECT فقط خواندنی]؛ خودبسنده (v5.13 FIX 01):
set -euo pipefail
for cmd in awk cat chmod mktemp psql rm; do
  command -v "${cmd}" >/dev/null 2>&1 || { echo "FATAL: وابستگی موجود نیست: ${cmd} — پیش از هر تغییر وضعیت توقف"; exit 1; }
done   # v5.15 FIX 07 — وابستگی‌های همین اسکریپت (مکانیکی از خود آن استخراج شده)
while IFS='=' read -r __name __rest; do
  case "${__name}" in
    PGPASSFILE) : ;;    # allowlist: احراز هویت مالک (PGPASSFILE) — تنها ورودی libpq مجاز
    SSL_ROOTCERT) : ;;  # allowlist: متغیر خودِ پلن (libpq آن را نمی‌خواند؛ conninfo صریحاً می‌خواند)
    PG*|pg*) unset "${__name}" ;;   # v5.15 FIX 05 — همهٔ متغیرهای libpq (شناخته‌شده یا آینده) قطع می‌شوند؛ PGPASSWORD/PGSERVICEFILE/PGSSLCERT/PGSSLCERTMODE/PGSSLCOMPRESSION/PGSSLCRL/PGSSLCRLDIR/PGCLIENTENCODING و هرچه libpq اضافه کند
  esac
done < <(env)
unset __name __rest   # v5.15 FIX 05 — allowlist libpq یکسان در هر ۱۰ بلوک: تنها PGPASSFILE + SSL_ROOTCERT می‌مانند؛ بقیهٔ PG*/pg* قطع‌اند
PROD_REF="mxoklchpsqhkzanaxcxt"
[ -n "${SSL_ROOTCERT:-}" ] && [ -f "${SSL_ROOTCERT}" ] || { echo "FATAL: SSL_ROOTCERT مفق — fail-closed"; exit 1; }
DRILL_MODE="${1:?local یا supabase یا prod}"
if [ "${DRILL_MODE}" = "prod" ]; then
  DB_SIDE="host=db.${PROD_REF}.supabase.co port=5432 dbname=postgres user=postgres sslmode=verify-full sslrootcert=${SSL_ROOTCERT}"
elif [ "${DRILL_MODE}" = "local" ]; then
  DB_SIDE="host=127.0.0.1 hostaddr=127.0.0.1 port=${2:?پورت صریح} dbname=${3:?نام دیتابیس دورریختنی} user=postgres"
elif [ "${DRILL_MODE}" = "supabase" ]; then
  DB_SIDE="host=db.${2:?ref Supabase دورریختنی}.supabase.co port=5432 dbname=postgres user=postgres sslmode=verify-full sslrootcert=${SSL_ROOTCERT}"
else
  echo "FATAL: DRILL_MODE باید local/supabase/prod باشد"; exit 1
fi
: "${YK_TMPDIR:?YK_TMPDIR/TMPDIR باید تنظیم شده باشد — مسیر موقت صریح (v5.12 FIX 10)}"
GEN_DIR=$(mktemp -d "${YK_TMPDIR}/yehja_stats.XXXXXX"); chmod 700 "${GEN_DIR}"; trap 'rm -rf "${GEN_DIR}"' EXIT
cat > "${GEN_DIR}/gen_stats.sql" <<'EOF'
SELECT format('SELECT %L AS table_name, b AS bucket, count(*) AS n_rows,
     sum(octet_length(convert_to(rt, ''UTF8''))) AS bytes, max(octet_length(convert_to(rt, ''UTF8''))) AS max_row_bytes
   FROM (SELECT ((hashtext(rt) % 256) + 256) % 256 AS b, rt FROM (SELECT row_to_json(t)::text AS rt FROM public.%I t) s) x
   GROUP BY b ORDER BY b;', relname, relname)
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r','p') ORDER BY relname;
EOF
psql "${DB_SIDE}" -v ON_ERROR_STOP=1 -At -f "${GEN_DIR}/gen_stats.sql" > "${GEN_DIR}/stats_gen.sql"
psql "${DB_SIDE}" -v ON_ERROR_STOP=1 -At -F $'\t' -f "${GEN_DIR}/stats_gen.sql" > "${GEN_DIR}/bucket_stats.tsv"
# awk: per table max(n_rows), max(bytes), max(max_row_bytes)؛ pct_of_table = n_rows / total؛
# ستون‌ها: table \t total_rows \t max_bucket_rows \t max_bucket_bytes \t max_row_bytes — ورودی فرمول ROWS_CAP در گام ۴ است.
awk -F'\t' '{t[$1]+=$3; if($3>mx[$1])mx[$1]=$3; if($4>by[$1])by[$1]=$4; if($5>mr[$1])mr[$1]=$5}
  END{for (k in t) printf "%s\t%d\t%d\t%d\t%d\n", k, t[k], mx[k], by[k], mr[k]}' \
  "${GEN_DIR}/bucket_stats.tsv" > "${GEN_DIR}/bucket_stats_summary.tsv"
# bucket_stats_summary.tsv: ستون‌ها = table \t total_rows \t max_bucket_rows \t max_bucket_bytes \t max_row_bytes
# خروجی = bucket_stats در گزارش H1 (همهٔ جدول‌های public): max_bucket_rows، max_bucket_pct، max_bucket_bytes، max_row_bytes.
```
۶. **Manifest per جدول**: خط `__manifest__` با همان ستون‌های خروجی chunk چاپ می‌شود — `(table_name, '__manifest__', total_rows(n_rows), 0(chunk_no), 0(chunk_bytes), 0(oversize), ''(chunk_sha256))` — برای جدول خالی `total_rows=0` (manifest همچنان چاپ می‌شود؛ هیچ chunkی چاپ نمی‌شود). تجمیع‌های توزیعی (`max_bucket_rows/max_bucket_bytes/max_row_bytes`، تعداد bucketهای غیرصفر و ردیف‌های oversize) از `bucket_stats_summary.tsv` برای گزارش H1 محاسبه می‌شوند — نه از خط manifest؛ خط manifest فقط کل تعداد ردیف هر جدول را می‌سنجد تا حذف/اضافهٔ ردیف بین دو محیط لو برود.
۷. `diff` بین دو خروجی نرمال‌شده باید **خالی** باشد؛ خط `__cfg__` (پارامترهای chunking) **پیش از هر diff** با هم مقایسه می‌شود — تفاوت ⇒ رد مقایسه (هرگز خاموش). هر سطر متفاوت = همان (table, bucket, chunk_no) مشکوک؛ برای localize از EXCEPT ALL در همان دیتابیس استفاده می‌شود.
۸. **جدول خالی** ⇒ فقط خط manifest با صفر؛ **Duplicateها حفظ می‌شوند** (MULTISET؛ `count(*)`); **NULLها** به `null`؛ ردیف‌های یکسان در هر دو محیط دقیقاً یک ترتیب دارند (`COLLATE "C"`).
۹. **PII**: فقط `(table_name, bucket, chunk_no, n_rows, chunk_bytes, hash)` چاپ/ذخیره می‌شود؛ هیچ ردیف/ایمیل/تلفن/نامی چاپ نمی‌شود؛ فایل‌ها در دایرکتوری کنترل‌شده با trap پاک می‌شوند.
۱۰. **مقایسه فقط بین نسخه‌های سازگار PostgreSQL** (همان ۱۷.x با همان collation و client_encoding)؛ cross-version/cross-collation فاقد اعتبار است و هرگز انجام نمی‌شود.

```bash
# [اجرایی — فقط روی Prod با مجوز H1 و روی Drill دورریختنی] — هیچ مقدار واقعی در سند نیست
set -euo pipefail
for cmd in awk cat chmod cmp diff mktemp psql rm sed; do
  command -v "${cmd}" >/dev/null 2>&1 || { echo "FATAL: وابستگی موجود نیست: ${cmd} — پیش از هر تغییر وضعیت توقف"; exit 1; }
done   # v5.15 FIX 07 — وابستگی‌های همین اسکریپت (مکانیکی از خود آن استخراج شده)
while IFS='=' read -r __name __rest; do
  case "${__name}" in
    PGPASSFILE) : ;;    # allowlist: احراز هویت مالک (PGPASSFILE) — تنها ورودی libpq مجاز
    SSL_ROOTCERT) : ;;  # allowlist: متغیر خودِ پلن (libpq آن را نمی‌خواند؛ conninfo صریحاً می‌خواند)
    PG*|pg*) unset "${__name}" ;;   # v5.15 FIX 05 — همهٔ متغیرهای libpq (شناخته‌شده یا آینده) قطع می‌شوند؛ PGPASSWORD/PGSERVICEFILE/PGSSLCERT/PGSSLCERTMODE/PGSSLCOMPRESSION/PGSSLCRL/PGSSLCRLDIR/PGCLIENTENCODING و هرچه libpq اضافه کند
  esac
done < <(env)
unset __name __rest   # v5.15 FIX 05 — allowlist libpq یکسان در هر ۱۰ بلوک: تنها PGPASSFILE + SSL_ROOTCERT می‌مانند؛ بقیهٔ PG*/pg* قطع‌اند
umask 077
export PGOPTIONS='-c TimeZone=UTC -c DateStyle=ISO -c extra_float_digits=1 -c bytea_output=hex -c IntervalStyle=postgres -c client_encoding=UTF8'   # هر دو/سه اتصال psql این بخش (v5.12 FIX 08: یکسان‌سازی کامل با Protocol B)
# خودبسنده (v5.13 FIX 01): ورودی صریح — هرگز env؛ مثال: bash chunk_hash.sh local 55433 yehja_drill_local
PROD_REF="mxoklchpsqhkzanaxcxt"
[ -n "${SSL_ROOTCERT:-}" ] && [ -f "${SSL_ROOTCERT}" ] || { echo "FATAL: SSL_ROOTCERT مفق — fail-closed"; exit 1; }
DB_PROD="host=db.${PROD_REF}.supabase.co port=5432 dbname=postgres user=postgres sslmode=verify-full sslrootcert=${SSL_ROOTCERT}"
DRILL_MODE="${1:?local یا supabase}"
if [ "${DRILL_MODE}" = "local" ]; then
  DB_DRILL="host=127.0.0.1 hostaddr=127.0.0.1 port=${2:?پورت صریح سرور محلی دورریختنی} dbname=${3:?نام دیتابیس دورریختنی} user=postgres"
elif [ "${DRILL_MODE}" = "supabase" ]; then
  DB_DRILL="host=db.${2:?ref Supabase دورریختنی}.supabase.co port=5432 dbname=postgres user=postgres sslmode=verify-full sslrootcert=${SSL_ROOTCERT}"
else
  echo "FATAL: DRILL_MODE باید local یا supabase باشد"; exit 1
fi
: "${YK_TMPDIR:?YK_TMPDIR/TMPDIR باید تنظیم شده باشد — مسیر موقت صریح (v5.12 FIX 10)}"
GEN_DIR=$(mktemp -d "${YK_TMPDIR}/yehja_chunkgen.XXXXXX"); chmod 700 "${GEN_DIR}"
trap 'rm -rf "${GEN_DIR}"' EXIT

# تابع ساخت سمت — آمار و SQL هر محیط جداگانه ساخته می‌شود؛ cfgها اجباراً مقایسه می‌شوند:
make_side() {
  local DB="$1" TAG="$2"
  psql "${DB}" -v ON_ERROR_STOP=1 -At -f "${GEN_DIR}/gen_stats.sql" > "${GEN_DIR}/stats_gen_${TAG}.sql"
  psql "${DB}" -v ON_ERROR_STOP=1 -At -F $'\t' -f "${GEN_DIR}/stats_gen_${TAG}.sql" > "${GEN_DIR}/bucket_stats_${TAG}.tsv"
  awk -F'\t' '{t[$1]+=$3; if($3>mx[$1])mx[$1]=$3; if($4>by[$1])by[$1]=$4; if($5>mr[$1])mr[$1]=$5}
    END{for (k in t) printf "%s\t%d\t%d\t%d\t%d\n", k, t[k], mx[k], by[k], mr[k]}' \
    "${GEN_DIR}/bucket_stats_${TAG}.tsv" > "${GEN_DIR}/bucket_stats_summary_${TAG}.tsv"
  # لیست کامل جدول‌ها (شامل خالی‌ها) — منبع حلقهٔ cfg/gen همین است، نه stats:
  psql "${DB}" -v ON_ERROR_STOP=1 -Atc "SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p') ORDER BY relname" > "${GEN_DIR}/tables_${TAG}.list"
  # فرمول قطعی گام ۴ + تضمین نام جدول امن (هیچ injection ممکن نیست):
  : > "${GEN_DIR}/cfg_${TAG}.txt"
  while IFS= read -r tname; do
    [[ "${tname}" =~ ^[a-z_][a-z0-9_]*$ ]] || { echo "FATAL: relname نامعمول: ${tname}"; exit 1; }
    tmr=$(awk -F'\t' -v t="${tname}" '$1==t{print $5}' "${GEN_DIR}/bucket_stats_summary_${TAG}.tsv")
    [ -n "${tmr}" ] || tmr=1   # جدول خالی ⇒ هیچ ردیفی برای hash نیست؛ cap پیش‌فرض ۵۰۰
    cap=$(awk -v m="${tmr}" 'BEGIN{c=int((1048576.0+1)/((m>1?m:1)+1)); if(c>500)c=500; if(c<1)c=1; print c}')   # v5.12 FIX 08: با احتساب جداکنندهٔ \n (1 بایت در هر مرز): cap*max + (cap-1) ≤ 1048576
    printf '__cfg__ table=%s rows_cap=%s max_row_bytes=%s\n' "${tname}" "${cap}" "${tmr}" >> "${GEN_DIR}/cfg_${TAG}.txt"
  done < "${GEN_DIR}/tables_${TAG}.list"
  echo "__cfg__ version=5.19" >> "${GEN_DIR}/cfg_${TAG}.txt"
  {
    echo "SET TimeZone TO 'UTC'; SET DateStyle TO 'ISO'; SET extra_float_digits TO 1; SET bytea_output TO 'hex'; SET IntervalStyle TO 'postgres'; SET client_encoding TO 'UTF8';"
    sed 's/^/-- /' "${GEN_DIR}/cfg_${TAG}.txt"   # __cfg__ خطوط گزارش‌اند، نه SQL — به‌صورت کامنت emit می‌شوند تا فایل قابل‌اجرا باشد
    while IFS= read -r tname; do
      tmr=$(awk -F'\t' -v t="${tname}" '$1==t{print $5}' "${GEN_DIR}/bucket_stats_summary_${TAG}.tsv")
      [ -n "${tmr}" ] || tmr=1
      cap=$(awk -v m="${tmr}" 'BEGIN{c=int((1048576.0+1)/((m>1?m:1)+1)); if(c>500)c=500; if(c<1)c=1; print c}')   # v5.12 FIX 08: با احتساب جداکنندهٔ \n (1 بایت در هر مرز): cap*max + (cap-1) ≤ 1048576
      cat <<EOF2
SELECT '${tname}' AS table_name, '__manifest__' AS bucket, count(*) AS n_rows, 0 AS chunk_no, 0 AS chunk_bytes, 0 AS oversize, ''::text AS chunk_sha256 FROM public."${tname}";
SELECT '${tname}' AS table_name, b AS bucket, c AS chunk_no, count(*) AS n_rows,
       (sum(octet_length(convert_to(rt, 'UTF8'))) + GREATEST(count(*) - 1, 0)) AS chunk_bytes,   /* v5.12 FIX 08: + n−1 بایت جداکنندهٔ E'\n' بین ردیف‌ها — مطابق payload واقعی string_agg */
       max(CASE WHEN octet_length(convert_to(rt, 'UTF8')) > 1048576 THEN 1 ELSE 0 END) AS oversize,
       encode(sha256(convert_to(string_agg(rt, E'\n' ORDER BY rt COLLATE "C"), 'UTF8')), 'hex') AS chunk_sha256
FROM (SELECT rt, b, (row_number() OVER (PARTITION BY b ORDER BY rt COLLATE "C") - 1) / ${cap} AS c
      FROM (SELECT rt, ((hashtext(rt) % 256) + 256) % 256 AS b FROM (SELECT row_to_json(t)::text AS rt FROM public."${tname}" t) s) x) y
GROUP BY b, c ORDER BY b, c;
EOF2
    done < "${GEN_DIR}/tables_${TAG}.list"
  } > "${GEN_DIR}/gen_${TAG}.sql"
}

# مرحلهٔ ۰ — ساخت gen_stats.sql (یک بار):
cat > "${GEN_DIR}/gen_stats.sql" <<'GENSTATS'
SELECT format('SELECT %L AS table_name, b AS bucket, count(*) AS n_rows,
     sum(octet_length(convert_to(rt, ''UTF8''))) AS bytes, max(octet_length(convert_to(rt, ''UTF8''))) AS max_row_bytes
   FROM (SELECT ((hashtext(rt) % 256) + 256) % 256 AS b, rt FROM (SELECT row_to_json(t)::text AS rt FROM public.%I t) s) x
   GROUP BY b ORDER BY b;', relname, relname)
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r','p') ORDER BY relname;
GENSTATS

make_side "${DB_PROD}" PROD
make_side "${DB_DRILL}" DRILL

# مرحلهٔ ۲ — cfg باید بایت‌به‌بایت یکسان باشد؛ تفاوت ⇒ fail-closed (داده drift داشته ⇒ مقایسهٔ داده معتبر نیست):
cmp "${GEN_DIR}/cfg_PROD.txt" "${GEN_DIR}/cfg_DRILL.txt" || { echo "FATAL: cfg دو محیط یکسان نیست (تغییر جدول‌ها/توزیع/اندازه) — مقایسه لغو شد؛ نیازمند تصمیم مالک"; exit 1; }
# v5.13 FIX 05 — server_encoding هر دو محیط خوانده و ثبت می‌شود (client_encoding جای آن را نمی‌گیرد)؛ mismatch ⇒ مقایسهٔ داده باطل:
ENC_PROD=$(psql "${DB_PROD}" -v ON_ERROR_STOP=1 -Atc "SHOW server_encoding")
ENC_DRILL=$(psql "${DB_DRILL}" -v ON_ERROR_STOP=1 -Atc "SHOW server_encoding")
[ "${ENC_PROD}" = "${ENC_DRILL}" ] || { echo "FATAL: server_encoding نامطابق (${ENC_PROD} ≠ ${ENC_DRILL}) — مقایسهٔ بایت‌به‌بایت/UTF8 نامعتبر است؛ توقف"; exit 1; }
echo "byte-accounting: server_encoding هر دو محیط = ${ENC_PROD} (ثبت در گزارش H1)"

# مرحلهٔ ۳ — اجرا و diff (خروجی فقط ستون‌های مذکور؛ صفر PII):
psql "${DB_PROD}" -v ON_ERROR_STOP=1 -At -f "${GEN_DIR}/gen_PROD.sql" > "${GEN_DIR}/out_PROD.txt"
psql "${DB_DRILL}" -v ON_ERROR_STOP=1 -At -f "${GEN_DIR}/gen_DRILL.sql" > "${GEN_DIR}/out_DRILL.txt"
diff "${GEN_DIR}/out_PROD.txt" "${GEN_DIR}/out_DRILL.txt"   # ← باید خالی باشد؛ در غیر این صورت Drill مردود است
# همهٔ فایل‌ها با trap پاک می‌شوند؛ هیچ دادهٔ واقعی چاپ/ذخیره نمی‌شود
```

**نکتهٔ استقرار (FIX 06/08 — v5.12):** سقف ردیف (۵۰۰) و سقف بایت (۱MB با احتساب جداکنندهٔ `E'\n'`) دو محدودیت مستقل‌اند و در گام ۴ با فرمول `FLOOR((1048576+1)/(max_row_bytes+1))` تعریف شدند؛ `chunk_bytes` طول واقعی payload هش را (با n−1 بایت جداکننده) گزارش می‌کند؛ `ROWS_CAP` هر محیط از `bucket_stats` همان محیط محاسبه و در خط `__cfg__` ثبت می‌شود؛ فایل cfg دو محیط پیش از هر diff مقایسه می‌شود و تفاوت ⇒ **رد صریح مقایسه**. **هیچ تنظیم پویای ثبت‌نشده‌ای اعمال نمی‌شود.** `__cfg__ version=5.19` است (نه ۵.۹).

**آزمون‌های مبتنی بر توزیع (v5.8 FIX 03 — طرح T؛ هرگز Prod):**
- **F2-A** — fixture سنتزی ۱٬۰۰۰٬۰۰۰ ردیف با توزیع نامتوازن (۹۰٪ مقدار یکسان) ⇒ `bucket_stats` باید `max_bucket_rows ≥ ۹۰۰٬۰۰۰` را نشان دهد؛ `ROWS_CAP` از جدول ۵۰۰ محاسبه می‌شود (چون ردیف‌ها کوچک‌اند)؛ سقف ردیف ۵۰۰ رعایت می‌شود؛ تمام chunkها ≤۵۰۰ ردیف؛ مقایسه باید diff خالی بدهد.
- **F2-B** — جدول با duplicateهای عمدی + NULLهای فراوان ⇒ counts و hashها در دو محیط یکسان (MULTISET حفظ می‌شود).
- **F2-C** — جدول تک‌ردیفی و جدول خالی ⇒ manifest ۱ و ۰؛ بدون chunk اضافی.
- **F2-D** — یک ردیف عمدی دستکاری‌شده در Drill ⇒ diff فقط در (table, bucket, chunk_no) همان سطر.
- **F2-E** — fixture فقط در **Drill/T** ساخته می‌شود؛ Prod هرگز fixture نمی‌گیرد؛ پاک‌سازی fixture در پایان جزو همان تأیید است.
- **F2-F** — fixture با **یک ردیف ≥۲MB** (مثلاً متن طولانی) ⇒ `max_row_bytes ≥ 2097152`؛ فرمول ⇒ `rows_cap=1` برای آن جدول؛ آن ردیف chunk تک‌ردیفی می‌گیرد با `oversize=1`؛ مصرف حافظه ≈ همان ردیف؛ diff همچنان (الف) با cfg یکسان معتبر است.
- **F2-G** — fixture با توزیع بایت‌ـسنگین (ردیف‌های ~۱۰۰KB) ⇒ `rows_cap = floor(1048576/100000) ≈ 10`؛ هر chunk ≤ ۱۰ ردیف و ≈ ۱MB؛ مقایسه diff خالی.

**پذیرش/اثبات diff خالی (الزام Run واقعی در H1):** (الف) جدول(های) عمداً خالی موجود باشند و manifest `0` نشان دهد؛ (ب) جدول تک-ردیفی manifest `1` + یک chunk داشته باشد؛ (ج) diff روی کل خروجی هر دو محیط خالی باشد و cfg دو محیط قبلاً مقایسه شده باشد؛ (د) یک سطر دستکاری‌شده (در Drill، فقط برای تست) diff را فقط در chunk خود نشان دهد؛ (هـ) یک ردیف ≥۲MB behavior تعریف‌شده داشته باشد (`oversize=1`، chunk تک‌ردیفی)؛ (و) فقط نام جدول/bucket/chunk_no/شمارش/هش ذخیره شود. **هیچ‌یک از این‌ها تاکنون اجرا نشده‌اند — §۲۲.**
**روش جایگزین (EXCEPT ALL) — فقط وقتی هر دو مجموعه داده در یک دیتابیس باشند** (مثلاً drill که dump را روی یک کپی restore کرده): `SELECT * FROM t_prod EXCEPT ALL SELECT * FROM t_drill` و بالعکس؛ هردو باید خالی باشند؛ همچنین برای localize کردن chunk ناجور در همان محیط استفاده می‌شود.

نکات صریح (v5.8):
- خوانش‌های Prod در H1 فقط پشت گارد Prod (§۲.۳ «گارد Prod») انجام می‌شوند؛ **snapshot سازگار فقط در Protocol A** ممکن است (§۲.۴-ح)؛ در Protocol A همهٔ SELECTها در **یک نشست** اجرا می‌شوند؛ در غیر این صورت snapshot‌ها مستقل‌اند و فقط قاعدهٔ پنجره (Protocol B) معتبر است.
- `pg_current_wal_lsn()` فقط در Prod و فقط به‌عنوان علامت پنجره خوانده می‌شود؛ هیچ نوشتنی در Prod وجود ندارد.
- `hashtextextended` فقط **Sanity Check** است (تصادم نظری ممکن) و هرگز «اثبات صحت داده» تلقی نمی‌شود؛ سطل‌بندی با `hashtext` انجام می‌شود (built-in) و صرفاً توزیع chunkهاست.
- **SHA-256 فایل Backup** (§۲.۲ `sha256sum`) فقط یکپارچگی «فایل dump» را اثبات می‌کند و **ارتباطی با یکپارچگی دادهٔ restore‌شده ندارد** — دو مقولهٔ مستقل؛ هر دو جداگانه ثبت می‌شوند.
- **PII**: این بلاک‌ها فقط نام جدول، bucket، شمارش و هش چاپ می‌کنند؛ هیچ ردیف/ایمیل/تلفن/نامی چاپ یا ذخیره نمی‌شود. فایل‌ها در دایرکتوری کنترل‌شده با `trap … rm -rf` پاک می‌شوند.

**(ب) Extensionها (مرجع Prod = F15)**
```sql
-- [چکش — SELECT فقط خواندنی]
SELECT extname, extversion FROM pg_extension ORDER BY extname;
-- drill محلی باید حداقل: plpgsql، pgcrypto، uuid-ossp داشته باشد.
-- فقدان pg_cron/pg_net/supabase_vault در drill محلی شناخته‌شده است (سرویس‌های میزبان) و فقط ثبت می‌شود.
```
**(ج) RPCهای پابلیک (نام + امضا + شمارش کل)**
```sql
-- [چکش — SELECT فقط خواندنی]
SELECT proname, pg_get_function_identity_arguments(p.oid) AS args,
       count(*) OVER () AS total_public_rpcs
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' ORDER BY proname, args;
```
**(د) Triggerهای غیرداخلی — با تعریف کامل (نه فقط نام)**
```sql
-- [چکش — SELECT]
SELECT t.tgrelid::regclass AS tbl, t.tgname, t.tgenabled, p.proname AS func, pg_get_triggerdef(t.oid) AS def
FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE NOT t.tgisinternal AND n.nspname = 'public' ORDER BY 1,2;
-- diff Prod vs Drill روی tbl, tgname, tgenabled, func, def باید خالی باشد.
```
**(هـ) RLS و Policyها — با تعریف کامل (roles, cmd, qual, with_check)**
```sql
-- [چکش — SELECT]
SELECT relname, relrowsecurity FROM pg_class
WHERE relnamespace='public'::regnamespace AND relkind='r' ORDER BY relname;
SELECT tablename, policyname, roles, cmd, qual, with_check FROM pg_policies
WHERE schemaname='public' ORDER BY tablename, policyname;
-- diff Prod vs Drill روی تمام ستون‌ها باید خالی باشد.
```
**(و) حالت قیدها، FKها و تعریف indexها (نه صرفاً تعداد)**
```sql
-- [چکش — SELECT]
SELECT count(*) FILTER (WHERE convalidated) AS valid_constraints,
       count(*) FILTER (WHERE NOT convalidated) AS not_valid_constraints
FROM pg_constraint WHERE connamespace='public'::regnamespace;
SELECT contype, count(*) FROM pg_constraint WHERE connamespace='public'::regnamespace GROUP BY contype ORDER BY 1;
SELECT c.relname AS table_name, i.indexrelid::regclass AS index_name, pg_get_indexdef(i.indexrelid) AS def
FROM pg_index i JOIN pg_class c ON c.oid=i.indrelid JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='public' ORDER BY 1,2;
-- diff Prod vs Drill روی def باید خالی باشد.
```
**(ز) ACL Snapshot کامل — با کاتالوگ PostgreSQL و `aclexplode` (با پوشش PUBLIC، grantor، grantee، privilege، grant-option)**

**چرا `information_schema` کافی نیست (صریح):**
- `information_schema.role_table_grants` — **PUBLIC را نشان نمی‌دهد** و فقط grantهای سطح جدول را لیست می‌کند (نه column-level per دقیق).
- `information_schema.role_usage_grants` — فقط `USAGE` روی sequences را نشان می‌دهد؛ **SELECT و UPDATE روی sequence دیده نمی‌شوند.**
- `information_schema.column_privileges` — ستون‌ها را پوشش می‌دهد اما آن هم از `pg_attribute.attacl` مشتق می‌شود؛ ما مستقیم از کاتالوگ می‌گیریم.
- هیچ‌کدام `pg_default_acl` را نمی‌دهند.
⇒ snapshot نهایی فقط از کاتالوگ ساخته می‌شود (از Prod و از Drill؛ سپس diff).

```sql
-- [چکش — SELECT فقط خواندنی]  قبل از dump (Prod) و بعد از restore (Drill)؛ هر بلاک جداگانه به فایل نرمال می‌رود
-- (ز1) مالکیت اشیا — جدول، **جدول پارتیشن‌دار**، ترتیبات، نماها، matviewها (relkind: r,p,S,v,m؛ پارتیشن‌ها relkind='r' با relispartition=t هستند)
SELECT n.nspname, c.relname, c.relkind, c.relowner::regrole AS owner
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r','p','S','v','m') ORDER BY 1,2;

-- (ز2) مالکیت توابع/RPCها (نام + امضا + owner)
SELECT n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) AS args, p.proowner::regrole AS owner
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' ORDER BY 2,3;

-- (ز3) مالکیت و ACL اسکیما (nspacl شامل owner و PUBLIC احتمالی)
SELECT n.nspname, n.nspowner::regrole AS schema_owner, n.nspacl
FROM pg_namespace n WHERE n.nspname = 'public';

-- (ز4) ACL همهٔ اشیای رابطه‌ای — aclexplode؛ grantee=0 ⇒ PUBLIC
SELECT n.nspname, c.relname, c.relkind,
       CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END AS grantee,
       a.grantor::regrole::text AS grantor,
       a.privilege_type, a.is_grantable
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace,
     LATERAL aclexplode(c.relacl) a
WHERE n.nspname = 'public' AND c.relkind IN ('r','p','S','v','m') ORDER BY 2,4,5,6,7;
-- تذکر اجرایی: اگر relacl IS NULL باشد aclexplode صفر ردیف می‌دهد ⇒ یعنی «مالک همه‌فن‌حریف، بدون grant اضافه».
-- برای جلوگیری از اشتباه، بلاک جدا زیر حالت NULL را ثبت می‌کند:
SELECT n.nspname, c.relname, c.relkind
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname='public' AND c.relkind IN ('r','p','S','v','m') AND c.relacl IS NULL;

-- (ز5) ACL توابع + ثبت صریح default (proacl NULL ⇒ PUBLIC EXECUTE ضمنی!) — v5.13: prokind اضافه شد (FIX 03)
SELECT n.nspname, p.proname, p.prokind, pg_get_function_identity_arguments(p.oid) AS args,
       (p.proacl IS NULL) AS default_public_execute,
       CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END AS grantee,
       a.grantor::regrole::text AS grantor,
       a.privilege_type, a.is_grantable
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     LEFT JOIN LATERAL aclexplode(p.proacl) a ON true
WHERE n.nspname = 'public' ORDER BY 2,3,5,6,7;

-- (ز5b) ثبت صریح Default EXECUTE برای PUBLIC — proacl IS NULL یعنی PUBLIC به‌صورت پیش‌فرض EXECUTE دارد (Postgres/Supabase default برای توابع):
SELECT n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) AS args
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname='public' AND p.proacl IS NULL ORDER BY 2,3;
-- هر ردیف = یک تابع با PUBLIC→EXECUTE ضمنی؛ باید یا ثبت/تأییدشده باشد یا REVOKE شود (M5b ج). بلاک ز5 خودت را هم شامل می‌کند.

-- (ز5c) ACL انواع (pg_type.typacl) — v5.13 FIX 03 + v5.15 FIX 06: domain/enum/composite/range/multirange/base در public؛ USAGE روی types (دامنه‌ها نیز) برای app roles ضروری است؛
--   arrayهای خودکار با رابطهٔ کاتالوگ `pg_type.typarray` شناسایی و حذف می‌شوند (نوع custom با نام زیرخط‌دار دیگر حذف نمی‌شود):
SELECT n.nspname, t.typname, t.typtype,
       (t.typacl IS NULL) AS default_public_usage,
       CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END AS grantee,
       a.grantor::regrole::text AS grantor,
       a.privilege_type, a.is_grantable
FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
     LEFT JOIN LATERAL aclexplode(t.typacl) a ON true
WHERE n.nspname = 'public'
  AND t.typtype IN ('b','c','d','e','r','m')
  AND NOT EXISTS (SELECT 1 FROM pg_type a WHERE a.typarray = t.oid)   -- v5.15 FIX 06: arrayهای خودکار با رابطهٔ typarray (نه الگوی نام) حذف می‌شوند؛ TYPE سفارشی زیرخط‌دار در snapshot می‌ماند
ORDER BY 2,5,6,7;

-- (ز5d) proacl با prokind — v5.13 FIX 03: NEVER ON FUNCTION for procedures؛ Signature schema-qualified، نه regprocedure خام:
SELECT n.nspname, p.proname, p.prokind,
       quote_ident(n.nspname) || '.' || quote_ident(p.proname) || '(' || pg_get_function_identity_arguments(p.oid) || ')' AS qualified_signature,   -- v5.15 FIX 06: proname نیز quote_ident می‌شود
       (p.proacl IS NULL) AS default_public_execute,
       CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END AS grantee,
       a.grantor::regrole::text AS grantor,
       a.privilege_type, a.is_grantable
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     LEFT JOIN LATERAL aclexplode(p.proacl) a ON true
WHERE n.nspname='public' ORDER BY 2,4,6,7;

-- (ز6) Default privileges (ALTER DEFAULT PRIVILEGES) — تفکیک اجباری سراسری در برابر اسکیمای خاص (v5.4):
-- (ز6-الف) سراسری: defaclnamespace = 0 (روی هر اسکیما اعمال می‌شود)
SELECT d.defaclrole::regrole AS for_role, d.defaclobjtype::text AS objtype, 'GLOBAL' AS scope,
       CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END AS grantee,
       a.grantor::regrole::text AS grantor,
       a.privilege_type, a.is_grantable
FROM pg_default_acl d, LATERAL aclexplode(d.defaclacl) a
WHERE d.defaclnamespace = 0 ORDER BY 1,2,4,5,6,7;
-- (ز6-ب) اسکیمای خاص: defaclnamespace <> 0 (نام اسکیما چاپ می‌شود)
SELECT d.defaclrole::regrole AS for_role, d.defaclobjtype::text AS objtype,
       n2.nspname AS scope,
       CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END AS grantee,
       a.grantor::regrole::text AS grantor,
       a.privilege_type, a.is_grantable
FROM pg_default_acl d JOIN pg_namespace n2 ON n2.oid = d.defaclnamespace,
     LATERAL aclexplode(d.defaclacl) a
WHERE d.defaclnamespace <> 0 ORDER BY 1,2,3,4,5,6,7;
-- (ز6-ج) ثبت صریح defaclacl IS NULL (باید صفر ردیف یا ردیف‌های ثبت‌شده باشد)
SELECT d.defaclrole::regrole, d.defaclobjtype::text, d.defaclnamespace::regnamespace FROM pg_default_acl d WHERE d.defaclacl IS NULL;

-- (ز7) Sequenceها — USAGE + SELECT + UPDATE با aclexplode روی relkind='S' (پوشش در ز4 با relkind='S')
-- هیچ source دیگری (مثل information_schema.role_usage_grants که SELECT/UPDATE را نشان نمی‌دهد) استفاده نمی‌شود.
-- (ز8) Column privileges حفظ می‌شود (attacl)؛ (ز4) relacl همه relkindهای public شامل 'S'.

-- (ز8) Column-level ACL (pg_attribute.attacl)
SELECT n.nspname, c.relname, a.attname,
       CASE WHEN x.grantee = 0 THEN 'PUBLIC' ELSE x.grantee::regrole::text END AS grantee,
       x.grantor::regrole::text AS grantor,
       x.privilege_type, x.is_grantable
FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace,
     LATERAL aclexplode(a.attacl) x
WHERE n.nspname='public' AND a.attnum > 0 AND NOT a.attisdropped AND a.attacl IS NOT NULL
ORDER BY 2,3,4,5,6;

-- (ز9) ماتریس‌های مستقل از ACL (دوبارۀ از دست ندهیم):
SELECT has_schema_privilege('anon','public','USAGE'), has_schema_privilege('authenticated','public','USAGE'),
       has_schema_privilege('anon','public','CREATE'), has_schema_privilege('authenticated','public','CREATE');
SELECT has_function_privilege('anon','public.yehja_rate_limit(text,integer,integer)','execute'),
       has_function_privilege('authenticated','public.yehja_rate_limit(text,integer,integer)','execute'),
       has_function_privilege('service_role','public.yehja_rate_limit(text,integer,integer)','execute');
```
**v5.13 FIX 03 — ACL کامل (typeacl + prokind + grant-option + owner):**
- **typeacl (pg_type.typacl)** به کل مسیر افزوده شد (ز5c، لایهٔ `typeacl` در گام‌های ۱/۳/۵/۱۰، `_tgt_typeacl.tsv`، `_base_typeacl.tsv`، `diff_typeacl.sql`، `_post_typeacl.tsv`). tuple: فرمت ledger v1 `(object_key, grantee, grantor, priv, is_grantable, is_owner_tuple)` با `object_key = quote_ident(nspname)||'.'||quote_ident(typname)`. `typacl IS NULL` ⇒ tuple مصنوعی `(PUBLIC, USAGE, f)` — دقیقاً قاعدهٔ ز5.
- **prokind اجباری در مولد:** `object_key` توابع/رویه‌ها اکنون `quote_ident(nspname)||'.'||p.proname||'('||pg_get_function_identity_arguments(p.oid)||')'` (schema-qualified — مستقل از search_path و همواره یکتا). مولد Grant/Revoke بر اساس `prokind` از `_tgt_proacl.tsv` انتخاب می‌کند: `f`/`a`/`w` ⇒ `ON FUNCTION` (یا یکنواخت `ON ROUTINE` — هر دو معتبر)؛ `p` (PROCEDURE) ⇒ **فقط** `ON PROCEDURE` (یا `ON ROUTINE`)؛ **`ON FUNCTION` هرگز برای PROCEDURE تولید نمی‌شود** (PG17: syntax error). tuple برای prokind با `p.prokind` در فایل ledger ثبت می‌شود تا replay در تولید statement از آن استفاده کند.
- **Grant-Option differential مستقل از join key (v5.13 FIX 03):** کلید FULL OUTER JOIN در تمام diffها = `(object_key, grantee, priv)` — بدون `is_grantable` و بدون `grantor`. نتیجهٔ مقایسه در **محور is_grantable** جدا ارزیابی می‌شود: (key موجود در target، absent در base) ⇒ GRANT (+`WITH GRANT OPTION` اگر `is_grantable=t`)؛ (key موجود در base، absent در target) ⇒ REVOKE؛ (key در هر دو، `is_grantable: f→t`) ⇒ همان GRANT با `WITH GRANT OPTION`؛ (key در هر دو، `is_grantable: t→f`) ⇒ **فقط** `REVOKE GRANT OPTION FOR <priv> ON … FROM <grantee>;` (priv خودش حفظ می‌شود). هیچ join بر اساس grantor انجام نمی‌شود.
- **Owner ACLs دیگر blindly حذف نمی‌شوند (v5.13 FIX 03):** مالک می‌تواند privilege خودش را روی شیء خودش REVOKE کند (رفتار معتبر PG). قاعدهٔ جدید: (الف) تمام owner tupleها در snapshot ثبت می‌شوند؛ (ب) ستون اضافی `is_owner_tuple` (grantee = owner شیء) برای گزارش اضافه می‌شود ولی در کلید مقایسه شرکت نمی‌کند مگر در گزارش؛ (ج) implicit owner capability (بدون tuple در کاتالوگ) چیزی برای ثبت ندارد؛ (د) در post-replay diff نیز owner tupleها بازخوانی می‌شوند — اگر مالک بین snapshot تا replay privilege خودش را کم کرده باشد و replay آن را اعاده نکند، diff آن را نشان می‌دهد.
- **CASCADE/RESTRICT صریح:** تمام REVOKEهای تولیدی بدون `CASCADE` (رفتار پیش‌فرض `RESTRICT`) باقی می‌مانند مگر اینکه اعضای grant-option-chain (`is_grantable=true` که downstream grant کرده) واقعاً وجود داشته باشند؛ در آن صورت statement صریح `REVOKE … CASCADE` تولید می‌شود و **هر استفاده از CASCADE نیازمند waiver کتبی مالک و ثبت در `acl_cascade_uses.txt` است** — هرگز بی‌صدا.
- **Full Fidelity:** «Full ACL Restore» فقط وقتی مجاز است که **هر ۸ شرط گام ۱۰ با ۷ لایه** (relacl, attacl, proacl, nspacl, defacl_global, defacl_schema, **typeacl**) در T سبز باشد؛ وگرنه Partial/Blocked.
- **v5.14 FIX 05 — Schema یکپارچهٔ ۷ لایه (الزام قطعی؛ zero mismatch بین TSV ↔ Query ↔ TEMP TABLE ↔ \copy ↔ Diff ↔ post-diff):**
  **فرمت ledger tuple (v1) — برای همهٔ ۷ لایه یکسان:** `(object_key, grantee, grantor, priv, is_grantable, is_owner_tuple)` — ستون‌ها به همین ترتیب؛ proacl علاوه بر این‌ها `prokind` را **در انتها** دارد → ۷ ستون: `(object_key, grantee, grantor, priv, is_grantable, is_owner_tuple, prokind)`.
  | لایه | ستون‌های TSV/خروجی query (به همین ترتیب) | تعداد | TEMP TABLE | کلید FULL OUTER JOIN (diff/post-diff/gen_post) | محور مستقل |
  |---|---|---|---|---|---|
  | relacl | object_key, grantee, grantor, priv, is_grantable, is_owner_tuple | 6 | `_tgt_relacl(object_key text, grantee text, grantor text, priv text, is_grantable boolean, is_owner_tuple boolean)` | `(object_key, grantee, priv)` | is_grantable (bool_or) |
  | attacl | همان: key=`<rel-key>.<attname>` (rel-key به شکل quote_ident(nsp).'.'.quote_ident(rel)) | 6 | `_tgt_attacl(LIKE _tgt_relacl INCLUDING ALL)` | `(object_key, grantee, priv)` | is_grantable (bool_or) |
  | proacl | همان + `prokind` در انتها (query: quote_ident(nsp).'.'.quote_ident(proname).'('.pg_get_function_identity_arguments(p.oid).')') | 7 | `_tgt_proacl(... + prokind text)` | `(object_key, grantee, priv)` | is_grantable (bool_or) |
  | nspacl | همان | 6 | `_tgt_nspacl(LIKE _tgt_relacl INCLUDING ALL)` | `(object_key, grantee, priv)` | is_grantable (bool_or) |
  | defacl_global | همان (`object_key` = `quote_ident(for_role)\|objtype\|'GLOBAL'` — ستون enum متن) | 6 | `_tgt_defacl_global(LIKE _tgt_relacl INCLUDING ALL)` | `(object_key, grantee, priv)` | is_grantable (bool_or) |
  | defacl_schema | همان (`object_key` = `quote_ident(for_role)\|objtype\|quote_ident(namespace)`) | 6 | `_tgt_defacl_schema(LIKE _tgt_relacl INCLUDING ALL)` | `(object_key, grantee, priv)` | is_grantable (bool_or) |
  | typeacl | همان (`object_key` = `quote_ident(nspname).'.'.quote_ident(typname)`) | 6 | `_tgt_typeacl(LIKE _tgt_relacl INCLUDING ALL)` | `(object_key, grantee, priv)` | is_grantable (bool_or) |
  - `is_owner_tuple` **در هر ۷ لایه حضور دارد** (attacl/proacl/nspacl/defacl_*: همیشه f؛ relacl/typeacl: واقعی) — گزارش‌only؛ هرگز در key/join نمی‌آید؛ post-diff نیز آن را بازخوانی می‌کند و حضورش با snapshot یکسان است.
  - `grantor` **در هر ۷ لایه حضور دارد** و فقط برای گزارش/replay است — در key/join نمی‌آید؛ NULL/implicit بودن آن با مقدار `implicit` ثبت می‌شود (synthetic NULLs).
  - **`priv` همیشه از `aclexplode(...).privilege_type` خوانده و به نام `priv` alias می‌شود** (`a.privilege_type AS priv`) تا نامیدن فایل/TEMP/Diff یکسان بماند؛ هیچ جایی `privilege_type` خام چاپ/مقایسه نمی‌شود.
  - **Query خروجی هر لایه دقیقاً همین ستون‌ها را به همین ترتیب مخابره می‌کند** (psql `-At -F $'\t'`) — بدون ستون اضافه/کم؛ `\o _tgt_<layer>.tsv`؛ **شمارش ستون و عرض TSV:** `awk -F'\t' 'NF!=6' file` باید صفر ردیف بدهد (proacl: `NF!=7`) — **این چک مکانیکی در QC هر سه مسیر (گام ۱/گام ۵/gen_post) اجباری است** و نام فایل توسط آن چاپ می‌شود.
  - **\copy:** `\copy _tgt_<layer> FROM '<path>'` — هیچ لیست ستون صریح لازم نیست چون ترتیب فایل = ترتیب جدول است؛ مرتبهٔ ستون‌ها با `\d <table>` و با `head -1` ثابت و تست‌شده است (Static: تعداد ستون‌ها و ترتیب).
  - **کلید Diff = `(object_key, grantee, priv)` در تمام diffها و gen_post** — این جمله همیشه/همان‌جاست؛ هیچ‌جای سند فرم دیگری استفاده نمی‌شود.
  - **مقایسهٔ `is_grantable`:** مستقل از key: روی هر key، `bool_or(is_grantable)` برای tgt و base مقایسه می‌شود (true/false)؛ تفاوت ⇒ `REVOKE GRANT OPTION FOR` یا `GRANT … WITH GRANT OPTION` (f→t) همان‌طور که در v5.13 تعریف شده است.
  - **Multi-grantor برای یک key واحد (object_key, grantee, priv):** tupleها بین tgt و base تجمیع می‌شوند: `SELECT object_key, grantee, priv, bool_or(is_grantable) AS is_grantable, bool_or(is_owner_tuple) AS is_owner_tuple, array_agg(DISTINCT grantor ORDER BY grantor) AS grantors FROM _{tgt,base}_<layer> GROUP BY 1,2,3` — JOIN فقط روی همین key تجمیعی؛ بنابراین **هرگز دو tuple با همان key در join شرکت نمی‌کنند** (no many-to-many). grantorها برای replay/REVOKE به‌شرح زیر حفظ می‌شوند (خارج از key):
    - هر key یک **کاندیدای replay** دارد: `array_agg(DISTINCT grantor ORDER BY grantor)`.
    - replay statement فقط یک grantor را لازم دارد ⇒ **fail-closed deterministic choice:** اولین grantor آرایه که (i) در pg_roles مقصد موجود باشد، (ii) `SET`-feasibility آن طبق گیت ۴-الف/ب (با `pg_has_role(...,'SET')`) تأیید شود؛ اگر هیچ‌کدام نباشد ⇒ خطوط به `acl_grantor_lost.txt`/`acl_revoke_grantor_lost.txt` ⇒ **H1=Blocked**.
    - grantor=`implicit` (synthetic tuple برای NULL) هرگز برای SET LOCAL ROLE انتخاب نمی‌شود؛ اگر همهٔ کاندیداها `implicit` باشند ⇒ statement بدون `SET LOCAL ROLE` و با اجراکنندهٔ `current_user` تولید می‌شود و در `acl_implicit_grants.txt` ثبت می‌شود (ثبت صریح؛ هرگز بی‌صدا).
    - **همهٔ** grantorهای هر key در `acl_grantor_report.txt` چاپ می‌شوند (key, grantee, priv, grantors_tgt, grantors_base, chosen_grantor) — attribution هرگز از بین نمی‌رود.
  - **نام روی‌ها هیچ‌وقت بدون quote_ident schema-qualified تولید نمی‌شود:** `quote_ident(nspname) . '.' . quote_ident(relname|attname|typname|proname)` (attname روی همان qualified table key)؛ `proname` در v5.13 اصلاح شد که اکنون `quote_ident(proname)` هم هست؛ nspacl=quote_ident(nspname)؛ defacl=quote_ident(for_role)||'|'||objtype||'|'||COALESCE(quote_ident(nspname),'GLOBAL') — `nspname` هم در object_key quoting می‌شود.
  - **gen_post.sql/diff_<layer>.sql:** همان ماشین گام ۱/گام ۳ با پیشوند `_post_` و خروجی دقیقاً همین ۷ فایل با همین ۶/۷ ستون و همین key؛ `_post_*.tsv` نیز با همان awk NF-check سنجیده می‌شود.

**تفکیک اجباری دو نوع اختلاف (v5.4):** اختلاف **مالکیت** (ز1–ز3) و اختلاف **GRANT/REVOKE** (ز4–ز10) دو diff مستقل‌اند؛ اختلافی که با GRANT/REVOKE قابل‌حل نباشد (مثلاً مالکیت متفاوت) هرگز به‌عنوان «مشکل ACL» ثبت نمی‌شود (و برعکس). مالکیت ⇒ فقط مالک/ALTER؛ ACL ⇒ فقط GRANT/REVOKE/ALTER DEFAULT PRIVILEGES. اختلاف seq/column privilege (ز4/ز8) هم همیشه جداگانه گزارش می‌شود.
**مقایسه:** خروجی هر بلاک با `psql -At -F $'\t'` نرمال می‌شود؛ `diff` بین Prod و Drill باید **برای همهٔ بلاک‌ها خالی** باشد، یا فقط اختلاف‌های **ثبت‌شده با دلیل معتبر** داشته باشد (مثلاً نبود نقش placeholder در drill ⇒ سطور حاوی آن صریح حذف و به‌عنوان اختلاف ثبت می‌شوند، نه بی‌صدا).

**بازسازی در صورت `--no-privileges` (گزینهٔ ما) — v5.9 ACL Replay Fidelity (FIX 04): الگوریتم اجرایی کامل**

`pg_dump --no-privileges` یعنی dump **هیچ** GRANT/REVOKE (و هیچ ALTER DEFAULT PRIVILEGES) در خود ندارد؛ بنابراین «بازیابی از dump» به‌تنهایی هرگز ACL اصلی را بازنمی‌سازد. v5.8 این را به یک **الگوریتم اجرایی** تبدیل می‌کند — نه توصیف. **پیش‌نیازها:** گارد Prod (§۲.۳) PASS؛ restore در مقصد احراز‌شده انجام شده؛ placeholders (با تأیید صریح) ساخته شده‌اند یا owner baseline-only پذیرفته است؛ دست‌کاری دستی خروجی‌ها/artifacts (edit کردن TSV/ledger) ممنوع است.

**گام ۱ — Target snapshot (Prod، read-only، لحظهٔ dump):** در **یک نشست** تولید می‌شود؛ خروجی ۷ فایل tuple: `_tgt_relacl.tsv` (جداول/پارتیشن/ترتیبات/ویوها/matviewها؛ relkind r,p,S,v,m) · `_tgt_attacl.tsv` (ستون‌ها) · `_tgt_proacl.tsv` (توابع/procedures/aggregates/window — **با ستون prokind**) · `_tgt_nspacl.tsv` (اسکیمای public) · `_tgt_defacl_global.tsv` (defaclnamespace=0) · `_tgt_defacl_schema.tsv` (defaclnamespace<>0) · **`_tgt_typeacl.tsv` (pg_type.typacl — v5.13 FIX 03)** — فرمت tuple (**v5.14 FIX 05 — ستون‌های یکسان در Query/TSV/TEMP TABLE/\copy/Diff/post-diff**): `(object_key, grantee, grantor, priv, is_grantable, is_owner_tuple)` — proacl علاوه بر این‌ها `prokind` در انتها دارد (۷ ستون)؛ ستون‌و ترتیب دقیقاً مطابق جدول در «v5.14 FIX 05 — Schema یکپارچهٔ ۷ لایه» (پایین همین بخش) است:
- object_key: relacl ⇒ `quote_ident(nspname)||'.'||quote_ident(relname)`؛ attacl ⇒ `key||'.'||quote_ident(attname)`؛ proacl ⇒ **`quote_ident(nspname)||'.'||quote_ident(proname)||'('||pg_get_function_identity_arguments(p.oid)||')'` (schema-qualified + quote_ident روی proname — v5.14 FIX 05؛ دیگر `regprocedure` خام/proname ناکووت‌شده که ambiguity می‌سازد استفاده نمی‌شود)**؛ nspacl ⇒ `quote_ident(nspname)`؛ defacl ⇒ `quote_ident(for_role)||'|'||objtype||'|'||COALESCE(quote_ident(nspname),'GLOBAL')`؛ **typeacl ⇒ `quote_ident(nspname)||'.'||quote_ident(typname)` (v5.13 FIX 03)** — نام اسکیما در object_key ِ defacl نیز quote_ident می‌شود (v5.14 FIX 05).
- grantee=0 ⇒ `PUBLIC`؛ وگرنه `quote_ident(rolname)`. grantor ⇒ `quote_ident(gr.rolname)` (**اما اگر grantor در کاتالوگ یافت نشود/synthetic باشد مقدار `implicit` ثبت می‌شود**) — **فقط گزارش attribution (acl_grantor_report.txt) و کاندیدای replay انتخاب-قطعی (v5.14 FIX 05)؛ هرگز در کلید مقایسه/FULL OUTER JOIN**؛ بازیابی‌اش در گام ۵ قاعده‌گذاری می‌شود (multi-grantor rule در «v5.14 FIX 05»).
- **Owner ACLs (v5.13 FIX 03 — دیگر blindly حذف نمی‌شوند):** tupleهایی که grantee=owner هستند **همه ثبت می‌شوند** (snapshot و post-diff)؛ implicit مالکیت (بدون tuple) چیزی ندارد. برای تحلیل، ستون گزارش `is_owner_tuple=(grantee=owner)` به فایل‌ها اضافه می‌شود ولی در کلید diff شرکت نمی‌کند. استثنا: default ACL مالک ندارد (کلیدش for_role است — حذف نمی‌شود).
- **proacl IS NULL** (تابع restored با ACL پیش‌فرض): یک tuple مصنوعی `(qualified_signature, PUBLIC, 'implicit', 'EXECUTE', f, f, '<prokind>')` ساخته می‌شود — چون معنای واقعی proacl NULL در PG همین است (PUBLIC EXECUTE ضمنی). relacl/attacl/nspacl NULL ⇒ صفر tuple (صحیح: هیچ privilege ضمنی برای اشیا وجود ندارد؛ فقط مالک). **typeacl IS NULL ⇒ tuple مصنوعی `(quote_ident(nsp)||'.'||quote_ident(typname), PUBLIC, 'implicit', 'USAGE', f, f)` — قاعدهٔ همانند (v5.13 FIX 03 / v5.14 FIX 05: ۶ ستون).**
```sql
-- الگو برای relacl (هر لایه همین الگو؛ v5.14 FIX 05: ستون‌ها دقیقاً object_key, grantee, grantor, priv, is_grantable, is_owner_tuple؛ names و نظم یکسان با TEMP TABLE/_tgt_relacl.tsv — zero mismatch):
SELECT quote_ident(n.nspname)||'.'||quote_ident(c.relname) AS object_key,
       CASE WHEN a.grantee=0 THEN 'PUBLIC' ELSE quote_ident(r.rolname) END AS grantee,
       CASE WHEN g.rolname IS NULL THEN 'implicit' ELSE quote_ident(g.rolname) END AS grantor,
       a.privilege_type AS priv, a.is_grantable,
       (a.grantee = c.relowner) AS is_owner_tuple
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
JOIN LATERAL aclexplode(c.relacl) a ON true
LEFT JOIN pg_roles r ON r.oid=a.grantee
LEFT JOIN pg_roles g ON g.oid=a.grantor
WHERE n.nspname='public' AND c.relkind IN ('r','p','S','v','m')
ORDER BY 1,2,3,4,5;
-- normalize: psql -At -F $'\t' > _tgt_relacl.tsv ؛ بدون چاپ داده
```

**گام ۲ — Baseline (کامل؛ از کاتالوگ خودِ Drill ساخته می‌شود — نه از فرض):**
Baseline = **دقیقاً** این شش قاعده که روی کاتالوگ Drill اعمال می‌شوند:
- **B1** `USAGE ON SCHEMA public` → `anon, authenticated` (priv=USAGE, grantable=f)
- **B2** `CREATE+USAGE ON SCHEMA public` → `service_role` (priv=ALL → دو tuple یا یک ALL؛ در ledger به `ALL` مپ می‌شود)
- **B3** `ALL ON ALL TABLES / SEQUENCES / FUNCTIONS IN SCHEMA public TO service_role` (فرمت tuple: همهٔ اشیای موجود در Drill در همان لایه؛ priv=ALL، grantable=f)
- **B4** هیچ tuple ای برای anon/authenticated روی TABLES/SEQUENCES/COLUMNS/FUNCTIONS (معادل `REVOKE ALL` قبلی)
- **B5** proacl IS NULL در Drill ⇒ tuple مصنوعی `(qualified_signature, PUBLIC, 'implicit', 'EXECUTE', f, f, '<prokind>')` — دقیقاً همان قانون Null-Expansion گام ۱
- **B7** (v5.13 FIX 03 / v5.14 FIX 05) `USAGE ON TYPE` برای انواع public توسط PUBLIC (implicit پیش‌فرض PG) — tuple مصنوعی `(qualified_type_key, PUBLIC, 'implicit', 'USAGE', f, f)` (۶ ستون) مطابق قاعدهٔ Null-Expansion؛ domain/enum/composite/range/multirange شامل.
- **B6** **هیچ چیز دیگری** — نبود هیچ tuple دیگر (نه SELECT، نه CREATE برای anon، نه usage روی ترتیبات برای anon)
Baseline با همین الگوی گام ۱ از **کاتالوگ فعلی Drill** تولید می‌شود (فایل‌های `_base_*.tsv`) — بنابراین baseline همیشه دقیقاً هم‌شمارِ اشیا و نقش‌های واقعی در مقصد است.

**گام ۳ — تولید ledger (یک نشست، تراکنش صریح، بدون ON COMMIT DROP) — `[TEMPLATE — الگوریتم؛ در اجرا با متغیرهای واقعی جایگزین می‌شود]`:**
**کلید مقایسهٔ ACL از grantor attribution جداست (v5.13 FIX 03):** کلید = `(object_key, grantee, priv)`؛ **`is_grantable` در join نیست** و در محور مستقل مقایسه می‌شود؛ ستون `grantor` **فقط برای گزارش** نگه داشته می‌شود و در JOIN/تفاضل استفاده **نمی‌شود**:
```sql
-- تمام این بخش در یک فایل _ledger.sql قرار می‌گیرد و با: psql -v ON_ERROR_STOP=1 -f _ledger.sql
BEGIN;  -- TEMP tables تا پایان نشست زنده‌اند (ON COMMIT DROP عمداً استفاده نمی‌شود)
CREATE TEMP TABLE _tgt_relacl(object_key text, grantee text, grantor text, priv text, is_grantable boolean, is_owner_tuple boolean);
CREATE TEMP TABLE _base_relacl(LIKE _tgt_relacl INCLUDING ALL);
-- همین برای attacl/nspacl/defacl_global/defacl_schema/typeacl (LIKE ... INCLUDING ALL — دقیقاً همان ۶ ستون)؛
-- proacl: object_key text, grantee text, grantor text, priv text, is_grantable boolean, is_owner_tuple boolean, prokind text (۷ ستون)
-- v5.14 FIX 05: ستون‌و ترتیب = فرمت ledger tuple v1؛ هیچ ستون اضافه‌ای در query/TSV نیست؛ \copy به همین ترتیب ستون‌ها را می‌خواند
-- v5.14: چک عرض TSV پیش از \copy (اجباری): awk -F'\t' 'NF!=6' <file> (proacl: NF!=7) — هر ردیف خروجی ⇒ FATAL؛ print نام فایل
\copy _tgt_relacl FROM '<DRILL_TMP>/_tgt_relacl.tsv';
\copy _tgt_typeacl FROM '<DRILL_TMP>/_tgt_typeacl.tsv';   -- v5.13 FIX 03
-- diffها با FULL OUTER JOIN روی کلید (object_key, grantee, priv) — is_grantable محور مستقل:
--   (فقط در tgt) ⇒ GRANT <priv> ... (اگر is_grantable(tgt)=t ⇒ WITH GRANT OPTION)
--   (فقط در base) ⇒ REVOKE <priv> ... (بدون GRANT OPTION؛ REVOKE پیش‌فرض RESTRICT)
--   (در هر دو؛ is_grantable f→t) ⇒ GRANT <priv> ... WITH GRANT OPTION  (اعطای فقط grant-option)
--   (در هر دو؛ is_grantable t→f) ⇒ REVOKE GRANT OPTION FOR <priv> ... FROM <grantee>;  (پس‌گیری فقط grant-option — priv حفظ)
--   (در هر دو؛ is_grantable برابر) ⇒ هیچ statement
--   کلید یکسان ولی grantor متفاوت ⇒ فقط در acl_grantor_report.txt (چیزی برای GRANT/REVOKE تولید نمی‌کند)
COMMIT;   -- TEMPها پایان نشست حذف می‌شوند
```
**[TEMPLATE — الگوریتم ساخت ledger]** بلوک SQL بالا یک **Template** الگوریتمی است نه فایل نهایی؛ توکن `<DRILL_TMP>` در اجرای واقعی با مسیر قطعی داخل `${DRILL_TMP}` (که توسط همان نشست تولید شده) جایگزین می‌شود و فایل `_tgt_relacl.tsv` توسط گام ۱ ساخته شده است؛ بلوک هرگز مستقیماً اجرا نمی‌شود و هیچ توکن Angle-bracket دیگری در آن نیست.

خروجی‌ها (هر لایه جدا؛ در `${DRILL_TMP}`):
- **`acl_grant.sql`** — گروه‌بندی‌شده بر مبنای `grantor`؛ هر گروه: `BEGIN; SET LOCAL ROLE "<grantor>"; GRANT <priv> ON TABLE|SEQUENCE|SCHEMA|TYPE <obj> TO <grantee> [WITH GRANT OPTION]; GRANT <priv> ON <prokind-kind> <qualified_signature> TO <grantee> [WITH GRANT OPTION]; … RESET ROLE; COMMIT;` و برای default ACL: `ALTER DEFAULT PRIVILEGES FOR ROLE <for_role> [IN SCHEMA <schema>] GRANT <priv> ON TABLES|SEQUENCES|FUNCTIONS TO <grantee> [WITH GRANT OPTION];` (`defaclobjtype`: r→`TABLES`، S→`SEQUENCES`، f→`FUNCTIONS`؛ T/بقیه ⇒ `acl_unrecoverable.txt`). **kind رویه‌ها از `prokind` فایل ledger انتخاب می‌شود:** `f|a|w` ⇒ `ON FUNCTION`؛ `p` ⇒ `ON PROCEDURE` (یا یکنواخت `ON ROUTINE` برای هر چهار) — **هرگز `ON FUNCTION` برای PROCEDURE تولید نمی‌شود (v5.13 FIX 03، PG17).** **`acl_grant.sql` هرگز مستقیماً اجرا نمی‌شود (v5.11 FIX 25).** **TYPE** برای typeacl: `GRANT USAGE ON TYPE <qualified_type> TO …` (v5.13 FIX 03).
- **`sections/NNNN.sql` + `acl_grant_sections.tsv`** (v5.11 FIX 25) — مولد ledger به‌جای یک فایل مونولیتیک، هر گروه grant را در فایل جدای شمارنده‌دار (`0001.sql`، `0002.sql`، …) می‌نویسد و `acl_grant_sections.tsv` (ستون‌ها: `section_file<TAB>grantor<TAB>statement_count`) نگاشت دقیق فایل‌↔grantor می‌دهد. هر فایل `sections/` دقیقاً یک گروه grantor است؛ هر grantor دقیقاً یک فایل؛ نبود/اضافهٔ هرکدام ⇒ کل replay مردود (fail-closed).
- **`acl_grant_approved.sql`** (v5.11 FIX 25) — **تنها** فایل GRANT که اجرا می‌شود: concat دقیقِ همان `sections/*.sql`هایی که گیت ۴-ب برای grantorشان `SET`-feasibility را تأیید کرد. گروه‌های نامعتبر هرگز در این فایل نیستند.
- **`acl_revoke.sql` (v5.12 FIX 04 — دیگر فایل اجرایی نیست؛ v5.13 FIX 03 بسط یافت)** — (الف) `REVOKE <priv> ON … FROM <grantee>;` برای base∖target؛ (ب) برای تفاوت فقط Grant-Option: `REVOKE GRANT OPTION FOR <priv> ON … FROM <grantee>;` — PUBLIC حفظ می‌شود؛ (ج) kind رویه‌ها طبق `prokind`: `p` ⇒ `ON PROCEDURE`؛ `f|a|w` ⇒ `ON FUNCTION` (یا `ON ROUTINE`) — **هرگز `ON FUNCTION` برای PROCEDURE (v5.13 FIX 03)**؛ (د) typeacl ⇒ `REVOKE USAGE ON TYPE …`؛ (هـ) **همهٔ REVOKEها RESTRICT (پیش‌فرض) باقی می‌مانند**؛ هر `CASCADE` فقط با waiver کتبی مالک و ثبت در `acl_cascade_uses.txt` — هرگز بی‌صدا (v5.13 FIX 03). این فایل فقط **مرجع میانی** است؛ پس از فیلتر هرگز اجرا نمی‌شود.
- **`revoke/NNNN.sql` + `acl_revoke_sections.tsv` + `acl_revoke_approved.sql` (v5.12 FIX 04 — اجباری)** — مولد ledger revokeها را نیز per grantor در `revoke/0001.sql`… می‌نویسد؛ هر فایل revoke دقیقاً یک grantor است و شامل `BEGIN; SET LOCAL ROLE "<grantor>"; REVOKE …; [REVOKE GRANT OPTION FOR …;] RESET ROLE; COMMIT;` است (تفاوت grant-option در همین فایل، به‌عنوان statement جدای صریح). `acl_revoke_sections.tsv` ستون‌ها: `section_file<TAB>grantor<TAB>statement_count`. `acl_revoke_approved.sql` = concat دقیقِ sectionsهای تأییدشده توسط گیت ۴-الف؛ **فقط** همین فایل اجرا می‌شود؛ `acl_revoke.sql` اصلی پس از precheck هرگز اجرا نمی‌شود. گروه‌های ردشده در `acl_revoke_grantor_lost.txt` ثبت می‌شوند (`missing_role`/`no_set_privilege`) و **هر کدام H1=Blocked می‌سازد** (نه Partial).
- **`acl_grantor_report.txt`** — کلید یکسان + grantor متفاوت = انحراف Attribution ثبت‌شده (نه یک پرویلج جدید).
- **`acl_unrecoverable.txt`** — خطوطی که grantee یا `defacl for_role` در `pg_roles` Drill وجود ندارد (placeholder ساخته نشده) — هر خط با دلیل؛ **هیچ‌کدام بی‌صدا حذف نمی‌شوند**.
- **`acl_grantor_lost.txt`** — (v5.11 FIX 25) خطوط گروه‌های GRANT که `SET`-feasibility آن‌ها تأیید نشد (نقش غایب / superuser نیست / exact grantor نیست / عضویت صادق با SET FALSE / بدون membership)؛ هر خط با دلیل دقیق (`missing_role` / `no_set_privilege`). هیچ‌کدام بی‌صدا حذف نمی‌شوند.
- **`acl_revoke_grantor_lost.txt`** — (v5.12 FIX 04) خطوط گروه‌های REVOKE که `SET`-feasibility آن‌ها تأیید نشد؛ هر خط با دلیل دقیق؛ وجود حتی یک خط ⇒ **H1=Blocked** (revoke ناقص غیرقابل‌پذیرش است؛ برخلاف grant که با waiver مالک Partial می‌شود).
- **`gen_post.sql` / `diff_<layer>.sql`** — (v5.12 FIX 05) `gen_post.sql` همان ماشین گام ۱ است با پیشوند `_post_`؛ در یک نشست psql اجرا می‌شود و با `\o` هفت فایل `_post_relacl.tsv`…`_post_typeacl.tsv` می‌سازد؛ `diff_<layer>.sql` همان diff گام ۳ است (FULL OUTER JOIN روی کلید؛ `_post_*` در برابر `_tgt_*`)؛ خروجی هفت diff در `post_replay_diff.txt` با سربرگ هر لایه (`relacl`…`typeacl`) نوشته می‌شود — نه فرض. وجود نداشتن/ساخته‌نشدن هر یک از این فایل‌ها ⇒ FATAL.
- **`acl_revoke_grantors.txt`** — grantors یکتای revoke tuples؛ یک نام ساده در هر خط (بدون نقل‌قول) — **فقط تشخیص/گزارش**؛ گیت ۴-الف روی `acl_revoke_sections.tsv` + `revoke/NNNN.sql` کار می‌کند (v5.12 FIX 04).
- **`acl_grant_grantors.txt`** (v5.10 FIX 12؛ v5.11 FIX 24/25) — grantors یکتای grant tuples؛ یک نام ساده در هر خط — ورودی گیت ۴-ب (grant `SET`-feasibility، جدا از revoke feasibility).
- **کنترل syntax اجباری (PG 17):** همهٔ statementهای تولیدی باید دقیقاً با فرم‌های بالا باشند؛ نام اشیای غیرمعمول از قبل با `quote_ident`/`\i`-ناپذیر escape شده‌اند؛ هر کلمهٔ خارج از whitelist (مثلاً priv ∉ `SELECT/INSERT/UPDATE/DELETE/TRUNCATE/REFERENCES/TRIGGER/MAINTAIN/ALL/USAGE/EXECUTE/CREATE/CONNECT/TEMPORARY`) یا object-kind ∉ `TABLE/SEQUENCE/SCHEMA/FUNCTION/PROCEDURE/ROUTINE/TYPE/COLUMN` ⇒ فایل مردود و H1=Blocked (هرگز «خروجی مشکوک اجرا» نمی‌شود).

**گام ۴ — ترتیب replay + پیش‌شرط feasibility (فقط پس از گارد §۲.۳ + restore + placeholders + baseline) — v5.11 FIX 24/25، v5.12 FIX 04/05: یک اسکریپت واحد مستقل (acl_replay.sh) با `set -euo pipefail`:**

**معنای واقعی PG 17 (مرجع: مستندات `pg_has_role`، `SET ROLE`، و گزینهٔ SET در Role Membership):** `pg_has_role(user, role, 'SET')` می‌سنجد که آیا session می‌تواند `SET ROLE` روی هدف انجام دهد — دقیقاً همان چیزی که replay با `SET LOCAL ROLE` نیاز دارد. `'MEMBER'` صرفاً عضویت را نشان می‌دهد و **کافی نیست**: از PG 16، `GRANT role TO x WITH SET TRUE|FALSE` کنترل می‌کند که آیا عضو می‌تواند آن نقش را `SET ROLE` کند؛ عضویت با `SET FALSE` وجود دارد ولی `SET ROLE` مجاز نیست — آن سناریو در N28 پوشش داده شده است. `'USAGE'` فقط عضویت ضمنی را می‌سنجد و استفاده نمی‌شود. Superuser همه‌چیز را می‌تواند SET کند؛ session روی نقش خودش همیشه می‌تواند SET کند. ترتیب بررسی پس از `to_regrole`: superuser ⇒ مجاز؛ current_user=g ⇒ مجاز؛ `pg_has_role(current_user, to_regrole(:'g'), 'SET')` ⇒ مجاز؛ وگرنه ⇒ رد.

```bash
#!/usr/bin/env bash
# acl_replay.sh — v5.12 (FIX 04/05 + v5.11 FIX 24/25): جریان واحد؛ revoke feasibility (sections) → grant feasibility → approved-only replay → راستی‌آزمایی کاتالوگی واقعی
set -euo pipefail
for cmd in awk cat diff psql; do
  command -v "${cmd}" >/dev/null 2>&1 || { echo "FATAL: وابستگی موجود نیست: ${cmd} — پیش از هر تغییر وضعیت توقف"; exit 1; }
done   # v5.15 FIX 07 — وابستگی‌های همین اسکریپت (مکانیکی از خود آن استخراج شده)
while IFS='=' read -r __name __rest; do
  case "${__name}" in
    PGPASSFILE) : ;;    # allowlist: احراز هویت مالک (PGPASSFILE) — تنها ورودی libpq مجاز
    SSL_ROOTCERT) : ;;  # allowlist: متغیر خودِ پلن (libpq آن را نمی‌خواند؛ conninfo صریحاً می‌خواند)
    PG*|pg*) unset "${__name}" ;;   # v5.15 FIX 05 — همهٔ متغیرهای libpq (شناخته‌شده یا آینده) قطع می‌شوند؛ PGPASSWORD/PGSERVICEFILE/PGSSLCERT/PGSSLCERTMODE/PGSSLCOMPRESSION/PGSSLCRL/PGSSLCRLDIR/PGCLIENTENCODING و هرچه libpq اضافه کند
  esac
done < <(env)
unset __name __rest   # v5.15 FIX 05 — allowlist libpq یکسان در هر ۱۰ بلوک: تنها PGPASSFILE + SSL_ROOTCERT می‌مانند؛ بقیهٔ PG*/pg* قطع‌اند
umask 077
DRILL_TMP_ACL="${1:?مسیر دایرکتوری ledger (revoke/، acl_revoke_sections.tsv، sections/، acl_grant_sections.tsv، gen_post.sql، diff_*.sql) لازم است}"
DB_DRILL_ACL="${2:?رشتهٔ اتصال Drill (از جریان restore یا گارد) لازم است — هرگز دستی/از env}"
[[ "${DRILL_TMP_ACL}" = /* && -d "${DRILL_TMP_ACL}" ]] || { echo "FATAL: مسیر ledger نامعتبر"; exit 1; }
[ -f "${DRILL_TMP_ACL}/acl_revoke_sections.tsv" ] || { echo "FATAL: acl_revoke_sections.tsv موجود نیست (FIX 04)"; exit 1; }
[ -d "${DRILL_TMP_ACL}/revoke" ] || { echo "FATAL: دایرکتوری revoke/ موجود نیست (FIX 04)"; exit 1; }
[ -f "${DRILL_TMP_ACL}/acl_grant_sections.tsv" ] || { echo "FATAL: acl_grant_sections.tsv موجود نیست"; exit 1; }
[ -f "${DRILL_TMP_ACL}/gen_post.sql" ] || { echo "FATAL: gen_post.sql موجود نیست — بازخوانی کاتالوگ پس از replay ممکن نیست (FIX 05)"; exit 1; }
for layer in relacl attacl proacl nspacl defacl_global defacl_schema typeacl; do
  [ -f "${DRILL_TMP_ACL}/diff_${layer}.sql" ] || { echo "FATAL: diff_${layer}.sql موجود نیست (FIX 05)"; exit 1; }
done
: > "${DRILL_TMP_ACL}/acl_grant_approved.sql"
: > "${DRILL_TMP_ACL}/acl_grantor_lost.txt"
: > "${DRILL_TMP_ACL}/acl_revoke_approved.sql"
: > "${DRILL_TMP_ACL}/acl_revoke_grantor_lost.txt"

feasibility_verdict() {   # $1 = grantor؛ خروجی: superuser | exact_grantor | set_member | missing_role | no_set_privilege
  psql "${DB_DRILL_ACL}" -v ON_ERROR_STOP=1 -At -v g="$1" <<'SQL'
SELECT CASE
         WHEN to_regrole(:'g') IS NULL THEN 'missing_role'
         WHEN current_setting('is_superuser')::boolean THEN 'superuser'
         WHEN current_user = :'g' THEN 'exact_grantor'
         WHEN pg_has_role(current_user, to_regrole(:'g'), 'SET') THEN 'set_member'
         ELSE 'no_set_privilege'
       END;
SQL
}

# گام ۴-الف (v5.12 FIX 04): REVOKE — دقیقاً مانند GRANT؛ فقط sections تأییدشده؛ هر رد ⇒ H1=Blocked (نه Partial):
awk -F'\t' 'NF!=3 { exit 2 }' "${DRILL_TMP_ACL}/acl_revoke_sections.tsv" || { echo "FATAL: acl_revoke_sections.tsv فرمت نامعتبر (سه‌ستونی نیست)"; exit 1; }
while IFS=$'\t' read -r section_file g stmt_count; do
  [[ "${section_file}" =~ ^[0-9]{4}\.sql$ ]] || { echo "FATAL: نام section revoke نامعتبر: ${section_file}"; exit 1; }
  [[ "${g}" =~ ^[a-zA-Z_][a-zA-Z0-9_]*$ ]] || { echo "FATAL: grantor نامعمول در revoke section ${section_file}: ${g}"; exit 1; }
  rev_path="${DRILL_TMP_ACL}/revoke/${section_file}"
  [ -f "${rev_path}" ] || { echo "FATAL: revoke section گم شده است: ${rev_path}"; exit 1; }
  ok="$(feasibility_verdict "${g}")"
  case "${ok}" in
    superuser|exact_grantor|set_member)
      { echo "-- ===== revoke grantor: ${g} (section ${section_file}) ====="; cat "${rev_path}"; } >> "${DRILL_TMP_ACL}/acl_revoke_approved.sql"
      ;;
    *)
      { echo "-- rejected revoke grantor: ${g} (section ${section_file}) reason: ${ok}"; cat "${rev_path}"; } >> "${DRILL_TMP_ACL}/acl_revoke_grantor_lost.txt"
      echo "FATAL: revoke grantor ${g} رد شد (${ok}) — H1=Blocked (revoke ناقص غیرقابل‌پذیرش است)"; exit 1
      ;;
  esac
done < "${DRILL_TMP_ACL}/acl_revoke_sections.tsv"

# گام ۴-ب: GRANT set-feasibility — جدا از REVOKE؛ فقط گروه‌های تأییدشده وارد acl_grant_approved.sql می‌شوند:
awk -F'\t' 'NF!=3 { exit 2 }' "${DRILL_TMP_ACL}/acl_grant_sections.tsv" || { echo "FATAL: acl_grant_sections.tsv فرمت نامعتبر (سه‌ستونی نیست)"; exit 1; }
while IFS=$'\t' read -r section_file g stmt_count; do
  [[ "${section_file}" =~ ^[0-9]{4}\.sql$ ]] || { echo "FATAL: نام section نامعتبر: ${section_file}"; exit 1; }
  [[ "${g}" =~ ^[a-zA-Z_][a-zA-Z0-9_]*$ ]] || { echo "FATAL: grantor نامعمول در section ${section_file}: ${g}"; exit 1; }
  sec_path="${DRILL_TMP_ACL}/sections/${section_file}"
  [ -f "${sec_path}" ] || { echo "FATAL: section گم شده است: ${sec_path}"; exit 1; }
  ok="$(feasibility_verdict "${g}")"
  case "${ok}" in
    superuser|exact_grantor|set_member)
      { echo "-- ===== grantor: ${g} (section ${section_file}) ====="; cat "${sec_path}"; } >> "${DRILL_TMP_ACL}/acl_grant_approved.sql"
      ;;
    *)
      { echo "-- rejected grantor: ${g} (section ${section_file}) reason: ${ok}"; cat "${sec_path}"; } >> "${DRILL_TMP_ACL}/acl_grantor_lost.txt"
      echo "note: grantor ${g} رد شد (${ok}) — گروهش در acl_grantor_lost.txt ثبت شد؛ هرگز اجرا نمی‌شود"
      ;;
  esac
done < "${DRILL_TMP_ACL}/acl_grant_sections.tsv"

# replay: اول acl_revoke_approved.sql (خالی=ok)، سپس acl_grant_approved.sql — هرگز فایل‌های اصلی acl_revoke.sql/acl_grant.sql:
psql "${DB_DRILL_ACL}" -v ON_ERROR_STOP=1 -f "${DRILL_TMP_ACL}/acl_revoke_approved.sql"
psql "${DB_DRILL_ACL}" -v ON_ERROR_STOP=1 -f "${DRILL_TMP_ACL}/acl_grant_approved.sql"

# ===== راستی‌آزمایی کاتالوگی پس از replay (v5.12 FIX 05) — diff واقعی تولید می‌شود؛ «خالی فرض» ممنوع =====
# gen_post.sql دقیقاً ماشین گام ۱ را (با پیشوند _post_) بازتولید می‌کند و درون همان نشست psql، هر لایه را با \o در
# _post_<layer>.tsv می‌نویسد (۷ لایه شامل typeacl — v5.13 FIX 03) (gen_post.sql خودش مسیر ${DRILL_TMP_ACL} را دارد؛ خروجی psql روی ترمینال چیزی چاپ نمی‌کند).
# diff_<layer>.sql همان diff گام ۳ (FULL OUTER JOIN روی (object_key, grantee, priv) — v5.14 FIX 05؛ is_grantable محور مستقل؛ grantor خارج از کلید) است که _post_*.tsv را در برابر _tgt_*.tsv مقایسه می‌کند:
if ! psql "${DB_DRILL_ACL}" -v ON_ERROR_STOP=1 -f "${DRILL_TMP_ACL}/gen_post.sql"; then
  echo "FATAL: بازخوانی کاتالوگ پس از replay شکست خورد — H1 مردود (هرگز «replay بدون خطا = کافی»)"; exit 1
fi
for layer in relacl attacl proacl nspacl defacl_global defacl_schema typeacl; do
  [ -s "${DRILL_TMP_ACL}/_post_${layer}.tsv" ] || [ -f "${DRILL_TMP_ACL}/_post_${layer}.tsv" ] || { echo "FATAL: _post_${layer}.tsv ساخته نشد — H1 مردود"; exit 1; }
done
: > "${DRILL_TMP_ACL}/post_replay_diff.txt"
for layer in relacl attacl proacl nspacl defacl_global defacl_schema typeacl; do
  printf '## layer: %s\n' "${layer}" >> "${DRILL_TMP_ACL}/post_replay_diff.txt"
  psql "${DB_DRILL_ACL}" -v ON_ERROR_STOP=1 -At -F $'\t' -f "${DRILL_TMP_ACL}/diff_${layer}.sql" >> "${DRILL_TMP_ACL}/post_replay_diff.txt" \
    || { echo "FATAL: ساخت diff لایهٔ ${layer} پس از replay شکست خورد — H1 مردود"; exit 1; }
done
# FIX 05: فایل باید موجود باشد، regular file باشد (نه symlink) و **هیچ ردیف diff** نداشته باشد (سربرگ‌های «## layer:» مجازند؛ هر چیز دیگر ⇒ رد):
[ -f "${DRILL_TMP_ACL}/post_replay_diff.txt" ] || { echo "FATAL: post_replay_diff.txt تولید نشد — H1 مردود"; exit 1; }
[ ! -L "${DRILL_TMP_ACL}/post_replay_diff.txt" ] || { echo "FATAL: post_replay_diff.txt symlink است — H1 مردود"; exit 1; }
DIFF_TUPLES=$(awk 'NF>0 && $0 !~ /^## layer: / { c++ } END { print c+0 }' "${DRILL_TMP_ACL}/post_replay_diff.txt")
if [ "${DIFF_TUPLES}" != "0" ]; then
  echo "FATAL: diff پس از replay شامل ${DIFF_TUPLES} tuple است — H1 مردود (جزئیات: ${DRILL_TMP_ACL}/post_replay_diff.txt)"; exit 1
fi
echo "guard: post-replay diff تولید و بدون tuple است (فقط سربرگ لایه‌ها)"
echo "acl_replay: PASS (revoke_approved + grant_approved اجرا شدند؛ post-replay diff تولید و خالی است)"
```

**گام ۵ — grantor (قاعدهٔ کامل و صریح):**
- grantor در snapshot ثبت می‌شود (ز4–ز10) ولی **در کلید diff نیست** (گام ۳)؛ attribution در `acl_grantor_report.txt` گزارش می‌شود.
- **گام ۵-الف (grant):** فقط `acl_grant_approved.sql` اجرا می‌شود؛ این فایل concat همان `sections/*.sql`هایی است که گیت ۴-ب برای grantorشان `SET`-feasibility را تأیید کرد (superuser / exact grantor / عضویت صادق با SET TRUE در PG 17). گروه‌های ردشده هرگز اجرا نمی‌شوند؛ خطوطشان با دلیل رد در `acl_grantor_lost.txt` است؛ **H1=Partial** (با waiver صریح شما وگرنه Blocked). `acl_grant.sql` کامل هرگز پس از precheck اجرا نمی‌شود.
- **گام ۵-ب (revoke `SET` feasibility — v5.12 FIX 04، دقیقاً مانند grant):** revoke فقط از `acl_revoke_approved.sql` (concat همان `revoke/NNNN.sql`هایی که گیت ۴-الف برای grantorشان `SET`-feasibility را تأیید کرد: superuser / exact grantor / عضویت صادق SET TRUE / بدون membership) اجرا می‌شود؛ `SET LOCAL ROLE "<grantor>"` در هر section صریح است؛ `REVOKE` و `REVOKE GRANT OPTION FOR` به‌صورت statement جدای صریح مدیریت می‌شوند (grant-option جدا از priv)؛ هر رد (missing_role / no_set_privilege) ⇒ ثبت در `acl_revoke_grantor_lost.txt` + **H1=Blocked** (revoke ناقص غیرقابل‌پذیرش است — نه Partial، حتی با waiver). `acl_revoke.sql` اصلی هرگز پس از precheck اجرا نمی‌شود. **گیت ۴-ب (grant `SET` feasibility)** جداگانه سنجیده می‌شود؛ نقش غایب/عضویت SET FALSE/بدون membership ⇒ گروه grant اجرا نمی‌شود و در `acl_grantor_lost.txt` ثبت می‌شود؛ H1=Partial (waiver مالک لازم است).
- **گام ۵-ج:** بازیابی grantor پیش‌فرض نیست؛ تصمیم مالک در §۲۳ پرسیده می‌شود؛ نبود آن ⇒ Partial/Blocked.

**گام ۵-د — separation کامل لایه‌ها:** ACL اشیای موجود (لایه‌های ۱–۵: relacl/attacl/proacl/nspacl/sequence-via-relacl) از Default ACL (لایه‌های ۶–۷: defacl_global/defacl_schema) **کاملاً مستقل** تولید/replay/گزارش می‌شوند؛ هیچ fallback بین آن‌ها مجاز نیست؛ `ALTER DEFAULT PRIVILEGES` هرگز برای اشیا `CREATE` شده اجرا نمی‌شود.

**گام ۶ — Ownership مستقل می‌ماند:** replay هرگز `ALTER … OWNER TO` تولید نمی‌کند؛ مالکیت فقط با ز1–ز3 سنجیده می‌شود؛ اختلاف مالکیت هرگز «اختلاف ACL» تلقی نمی‌شود.

**گام ۷ — PUBLIC / WITH GRANT OPTION / privilege fidelity:**
- PUBLIC (grantee=0) در تمام statementها حفظ می‌شود (`TO PUBLIC` / `FROM PUBLIC`).
- `is_grantable=true` ⇒ `WITH GRANT OPTION` در GRANT؛ در اختلاف فقط-Option ⇒ `REVOKE GRANT OPTION FOR …` (نه revoke خود priv) — هر دو حالت در ledger پوشش داده می‌شوند.
- اختلاف grantor (همان priv/option ولی grantor متفاوت) ⇒ **اختلاف ACL محسوب نمی‌شود** (attribution)؛ جداگانه در grantor_lost ثبت می‌شود.

**گام ۸ — بیش‌مجوزی (over-privilege) شناسایی و حذف:** هر tuple ای که Baseline دارد ولی Target ندارد ⇒ در `revoke/NNNN.sql` گروه grantor خودش می‌نشیند و در `acl_revoke_approved.sql` اجرا می‌شود؛ پس از replay باید صفر باشد (و diff واقعی — نه فرض — صفر بماند)؛ باقی‌مانده ⇒ Drill مردود.

**گام ۹ — Default ACL (دو لایهٔ اجباری):**
- سراسری: `defaclnamespace = 0` ⇒ `ALTER DEFAULT PRIVILEGES FOR ROLE <for_role> … ON TABLES|SEQUENCES|FUNCTIONS` (بدون IN SCHEMA).
- اسکیمای خاص: `defaclnamespace <> 0` ⇒ همان با `IN SCHEMA <schema_name>`.
- `defaclobjtype` غیر از r/S/f (مثل T برای types) ⇒ `acl_unrecoverable.txt` با دلیل.

**گام ۱۰ — معیار «Full ACL Restore» (فقط با اثبات):**
ادعای «Full ACL Restore» فقط وقتی مجاز است که **هر هشت شرط** برقرار باشد: (۱) replay بدون خطا کامل اجرا شد + پیش‌شرط ۴-الف (revoke `SET`-feasibility per grantor، از طریق `acl_revoke_sections.tsv`) در همهٔ grantors پاس شد و فقط `acl_revoke_approved.sql` و `acl_grant_approved.sql` اجرا شدند (هرگز `acl_revoke.sql`/`acl_grant.sql` اصلی)؛ (۱-ب) `acl_revoke_sections.tsv` empty ⇒ grant/revoke diff فقط؛ (۲) ز1–ز10 روی Drill پس از replay == Prod (برای **هر ۷ لایهٔ بازخوانی‌شده** (v5.13 FIX 03: شامل typeacl) شامل defacl global/schema) — یعنی **راستی‌آزمایی کاتالوگی پس از replay اجباری است و `post_replay_diff.txt` باید موجود باشد، regular file باشد (نه symlink) و هیچ ردیف diff (غیر از سربرگ لایه) نداشته باشد** (v5.12 FIX 05؛ نبود فایل یا هر tuple ⇒ FATAL، نه «PASS فرضی»)؛ (۳) بیش‌مجوزی = ۰ (هر extra tuple از base∖target revoke شد و diff پس از replay صفر است)؛ (۴) unrecoverable = ۰؛ (۵) `acl_grantor_lost.txt` خالی یا waiver صریح owner + `acl_revoke_grantor_lost.txt` خالی (بدون استثنا)؛ (۶) report شامل هر دو ledger + `acl_grantor_report.txt` + `acl_revoke_grantors.txt` + `acl_grant_grantors.txt` + `post_replay_diff.txt` است؛ (۷) test در T برای هر ۷ لایه سبز شده باشد (پیش‌نیاز §۲۲؛ بدون آن Full ادعا نمی‌شود)؛ (۸) برای **هر revoke section**، `SET LOCAL ROLE` داخل همان section صریح ثبت شده باشد (قابل‌بازرسی).
در غیر این صورت H1 = **Partial** (یا **Blocked** بدون تصمیم owner) است — **baseline به‌هیچ‌عنوان معادل «ACL بازیابی‌شده» نیست**. لغو فقط با «تأیید کتبی صریح شما» ممکن است و نتیجه صریحاً «Partial (با تأیید شما)» ثبت می‌شود.

8. **FIX REAL DR:** بازیابی فاجعهٔ واقعی باید در پروژهٔ Supabase جدید با ران‌بوک جدا انجام شود (restore با `postgres`؛ مالکیت متعلق به postgres می‌مانَد)؛ خارج از دامنهٔ این سند و منوط به تأیید مستقل شما.
**(ح) Sequence State Validation (در v5.9 تقویت شد — FIX 02/03؛ read-only؛ اجباری در H1):**
Sequence state (last_value/is_called) در dump با `setval` بازیابی می‌شود ولی سلامت نهایی باید جداگانه راستی‌آزمایی شود — نه از روی basename بلکه از روی **وضعیت واقعی**. پلن هیچ `setval` روی Prod یا Drill اجرا نمی‌کند؛ این بخش فقط **Snapshot فقط-خواندنی** می‌گیرد.

**v5.8 (FIX 02) — Snapshot Consistency واقعی — سه حقیقت اجرایی که طرح قدیم نادیده می‌گرفت:**

**حقیقت ۱ — snapshot بین نشست‌های psql قابل انتقال نیست.** هر `psql -f` نشست مستقل است با snapshot مستقل؛ `pg_dump` نیز snapshot داخلی خودش را دارد (REPEATABLE READ) و با هیچ نشست دیگری مشترک نمی‌شود. بنابراین ادعای «همهٔ خوانش‌ها از یک snapshot» فقط **در یک نشستِ واحد** امکان‌پذیر است (Protocol A)؛ در غیر این صورت فقط قاعدهٔ پنجره معتبر است (Protocol B).

**حقیقت ۲ — dump خودش snapshot جدا دارد.** حتی اگر Protocol A موفق شود، «counts/chunks/sequence» هم‌snap‌اند، ولی dump نیستند؛ مقایسهٔ دادهٔ dump‌شده با snapshot §۲.۴ پنجره را می‌سنجد، نه «بایت‌به‌بایت برابری».

**حقیقت ۳ — sequences از MVCC جدا هستند.** `nextval` غیرتراکنشی است (حتی transactionِ abort شده هم مقدارها را مصرف می‌کند) و cache توالی مقدارها را دسته‌ای می‌خرد ⇒ پرش‌ها طبیعی‌اند؛ `last_value` بین دو LSN **invariant نیست**؛ `is_called` نیز فقط در همان SEQUENCE registry معتبر است. هیچ setval/nextval روی Prod اجرا نمی‌شود؛ sequences فقط read-only snapshot می‌شوند.

**Protocol A — Single-Session Snapshot (مسیر ترجیحی؛ اگر در محیط شما قابل‌پیاده‌سازی باشد) — اسکریپت کامل، بدون هیچ Placeholder:**
```bash
# Protocol A — خودبسندهٔ کامل (v5.13 FIX 01): هیچ تابع/متغیری از بلوک دیگر به ارث نمی‌برد؛ مثال اجرا: bash protocol_a.sh prod
set -euo pipefail
for cmd in awk cat chmod date grep mktemp psql rm sed wc; do
  command -v "${cmd}" >/dev/null 2>&1 || { echo "FATAL: وابستگی موجود نیست: ${cmd} — پیش از هر تغییر وضعیت توقف"; exit 1; }
done   # v5.15 FIX 07 — وابستگی‌های همین اسکریپت (مکانیکی از خود آن استخراج شده)
while IFS='=' read -r __name __rest; do
  case "${__name}" in
    PGPASSFILE) : ;;    # allowlist: احراز هویت مالک (PGPASSFILE) — تنها ورودی libpq مجاز
    SSL_ROOTCERT) : ;;  # allowlist: متغیر خودِ پلن (libpq آن را نمی‌خواند؛ conninfo صریحاً می‌خواند)
    PG*|pg*) unset "${__name}" ;;   # v5.15 FIX 05 — همهٔ متغیرهای libpq (شناخته‌شده یا آینده) قطع می‌شوند؛ PGPASSWORD/PGSERVICEFILE/PGSSLCERT/PGSSLCERTMODE/PGSSLCOMPRESSION/PGSSLCRL/PGSSLCRLDIR/PGCLIENTENCODING و هرچه libpq اضافه کند
  esac
done < <(env)
unset __name __rest   # v5.15 FIX 05 — allowlist libpq یکسان در هر ۱۰ بلوک: تنها PGPASSFILE + SSL_ROOTCERT می‌مانند؛ بقیهٔ PG*/pg* قطع‌اند
umask 077
export PGOPTIONS='-c TimeZone=UTC -c DateStyle=ISO -c extra_float_digits=1 -c bytea_output=hex -c IntervalStyle=postgres -c client_encoding=UTF8'   # فقط همین اسکریپت؛ session هر دو محیط یکسان است
PROD_REF="mxoklchpsqhkzanaxcxt"
[ -n "${SSL_ROOTCERT:-}" ] && [ -f "${SSL_ROOTCERT}" ] || { echo "FATAL: SSL_ROOTCERT مفق — fail-closed"; exit 1; }
TARGET_SIDE="${1:?prod یا local یا supabase}"
if [ "${TARGET_SIDE}" = "prod" ]; then
  DB_SIDE="host=db.${PROD_REF}.supabase.co port=5432 dbname=postgres user=postgres sslmode=verify-full sslrootcert=${SSL_ROOTCERT}"
elif [ "${TARGET_SIDE}" = "local" ]; then
  DB_SIDE="host=127.0.0.1 hostaddr=127.0.0.1 port=${2:?پورت صریح سرور محلی دورریختنی} dbname=${3:?نام دیتابیس دورریختنی} user=postgres"
elif [ "${TARGET_SIDE}" = "supabase" ]; then
  DB_SIDE="host=db.${2:?ref Supabase دورریختنی}.supabase.co port=5432 dbname=postgres user=postgres sslmode=verify-full sslrootcert=${SSL_ROOTCERT}"
else
  echo "FATAL: TARGET_SIDE باید prod/local/supabase باشد"; exit 1
fi
: "${YK_TMPDIR:?YK_TMPDIR/TMPDIR باید تنظیم شده باشد}"
TAG="PROTO_A_$(date -u +%Y%m%d_%H%M%S)"
GEN_DIR=$(mktemp -d "${YK_TMPDIR}/yehja_prota.XXXXXX"); chmod 700 "${GEN_DIR}"; trap 'rm -rf "${GEN_DIR}"' EXIT

# --- گام A0: تولید counts.sql و stats (همان machinary بلوک §۲.۴-ب) ---
cat > "${GEN_DIR}/gen_counts.sql" <<'EOF'
SELECT format('SELECT %L AS tbl, count(*) AS n FROM public.%I;', relname, relname)
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r','p') ORDER BY 1;
EOF
cat > "${GEN_DIR}/gen_stats.sql" <<'EOF'
SELECT format('SELECT %L AS table_name, b AS bucket, count(*) AS n_rows,
     sum(octet_length(convert_to(rt, ''UTF8''))) AS bytes, max(octet_length(convert_to(rt, ''UTF8''))) AS max_row_bytes
   FROM (SELECT ((hashtext(rt) % 256) + 256) % 256 AS b, rt FROM (SELECT row_to_json(t)::text AS rt FROM public.%I t) s) x
   GROUP BY b ORDER BY b;', relname, relname)
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r','p') ORDER BY relname;
EOF
psql "${DB_SIDE}" -v ON_ERROR_STOP=1 -At -f "${GEN_DIR}/gen_counts.sql" > "${GEN_DIR}/counts.sql"
psql "${DB_SIDE}" -v ON_ERROR_STOP=1 -At -f "${GEN_DIR}/gen_stats.sql" > "${GEN_DIR}/stats_gen.sql"
psql "${DB_SIDE}" -v ON_ERROR_STOP=1 -At -F $'\t' -f "${GEN_DIR}/stats_gen.sql" > "${GEN_DIR}/bucket_stats.tsv"

# --- تابع make_side محلی همین اسکریپت (عیناً همان الگوی بلوک chunk-hash؛ هیچ وابستگی بیرونی) ---
make_side() {  # $1 = tag；GEN_DIR مشترک همین اسکریپت است
  local TAG_L="$1"
  awk -F'\t' '{t[$1]+=$3; if($3>mx[$1])mx[$1]=$3; if($4>by[$1])by[$1]=$4; if($5>mr[$1])mr[$1]=$5}
    END{for (k in t) printf "%s\t%d\t%d\t%d\t%d\n", k, t[k], mx[k], by[k], mr[k]}' \
    "${GEN_DIR}/bucket_stats.tsv" > "${GEN_DIR}/bucket_stats_summary_${TAG_L}.tsv"
  psql "${DB_SIDE}" -v ON_ERROR_STOP=1 -Atc "SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p') ORDER BY relname" > "${GEN_DIR}/tables_${TAG_L}.list"
  : > "${GEN_DIR}/cfg_${TAG_L}.txt"
  while IFS= read -r tname; do
    [[ "${tname}" =~ ^[a-z_][a-z0-9_]*$ ]] || { echo "FATAL: relname نامعمول: ${tname}"; exit 1; }
    tmr=$(awk -F'\t' -v t="${tname}" '$1==t{print $5}' "${GEN_DIR}/bucket_stats_summary_${TAG_L}.tsv")
    [ -n "${tmr}" ] || tmr=1
    cap=$(awk -v m="${tmr}" 'BEGIN{c=int((1048576.0+1)/((m>1?m:1)+1)); if(c>500)c=500; if(c<1)c=1; print c}')
    printf '__cfg__ table=%s rows_cap=%s max_row_bytes=%s\n' "${tname}" "${cap}" "${tmr}" >> "${GEN_DIR}/cfg_${TAG_L}.txt"
  done < "${GEN_DIR}/tables_${TAG_L}.list"
  echo "__cfg__ version=5.19" >> "${GEN_DIR}/cfg_${TAG_L}.txt"
  {
    echo "SET TimeZone TO 'UTC'; SET DateStyle TO 'ISO'; SET extra_float_digits TO 1; SET bytea_output TO 'hex'; SET IntervalStyle TO 'postgres'; SET client_encoding TO 'UTF8';"
    sed 's/^/-- /' "${GEN_DIR}/cfg_${TAG_L}.txt"
    while IFS= read -r tname; do
      tmr=$(awk -F'\t' -v t="${tname}" '$1==t{print $5}' "${GEN_DIR}/bucket_stats_summary_${TAG_L}.tsv")
      [ -n "${tmr}" ] || tmr=1
      cap=$(awk -v m="${tmr}" 'BEGIN{c=int((1048576.0+1)/((m>1?m:1)+1)); if(c>500)c=500; if(c<1)c=1; print c}')
      cat <<EOF2
SELECT '${tname}' AS table_name, '__manifest__' AS bucket, count(*) AS n_rows, 0 AS chunk_no, 0 AS chunk_bytes, 0 AS oversize, ''::text AS chunk_sha256 FROM public."${tname}";
SELECT '${tname}' AS table_name, b AS bucket, c AS chunk_no, count(*) AS n_rows,
       (sum(octet_length(convert_to(rt, 'UTF8'))) + GREATEST(count(*) - 1, 0)) AS chunk_bytes,
       max(CASE WHEN octet_length(convert_to(rt, 'UTF8')) > 1048576 THEN 1 ELSE 0 END) AS oversize,
       encode(sha256(convert_to(string_agg(rt, E'\n' ORDER BY rt COLLATE "C"), 'UTF8')), 'hex') AS chunk_sha256
FROM (SELECT rt, b, (row_number() OVER (PARTITION BY b ORDER BY rt COLLATE "C") - 1) / ${cap} AS c
      FROM (SELECT rt, ((hashtext(rt) % 256) + 256) % 256 AS b FROM (SELECT row_to_json(t)::text AS rt FROM public."${tname}" t) s) x) y
GROUP BY b, c ORDER BY b, c;
EOF2
    done < "${GEN_DIR}/tables_${TAG_L}.list"
  } > "${GEN_DIR}/gen_${TAG_L}.sql"
}

TAG="${TAG:-PROTO_A}"
make_side "${TAG}"
# خروجی‌های حاضر: gen_${TAG}.sql (SET+cfg کامنت‌شده+SELECTs)، bucket_stats_summary_${TAG}.tsv، cfg_${TAG}.txt، tables_${TAG}.list

# --- متادیتای sequence (read-only) ---
cat > "${GEN_DIR}/gen_seq_state.sql" <<'EOF'
SELECT format('SELECT %L AS sequence_name, last_value, is_called FROM %I.%I;',
              c.relname, n.nspname, c.relname)
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'S' ORDER BY 1;
EOF
cat > "${GEN_DIR}/gen_seq_meta.sql" <<'EOF'
SELECT format('SELECT relname AS seq, seqtypid::regtype AS seqtype, seqstart, seqincrement, seqmax, seqmin, seqcache, seqcycle FROM pg_sequence s JOIN pg_class c ON c.oid = s.seqrelid WHERE s.seqrelid = %L::regclass;',
              n.nspname || '.' || c.relname)
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'S' ORDER BY 1;
EOF
psql "${DB_SIDE}" -v ON_ERROR_STOP=1 -At -f "${GEN_DIR}/gen_seq_state.sql" > "${GEN_DIR}/seq_state.sql"
psql "${DB_SIDE}" -v ON_ERROR_STOP=1 -At -f "${GEN_DIR}/gen_seq_meta.sql" > "${GEN_DIR}/seq_meta.sql"

# counts.sql را به UNION ALL تا می‌کنیم — یک statement، همان snapshot:
awk 'BEGIN{i=0} /^SELECT /{ line=$0; sub(/;[[:space:]]*$/, "", line); if (i>0) print "UNION ALL"; print line; i++ } END{ if (i==0) print "SELECT NULL WHERE false" }' \
    "${GEN_DIR}/counts.sql" > "${GEN_DIR}/counts_union.sql"

# --- v5.15 FIX 04 — تولید [SECTION:maxrow] با psql+format (هرگز bash interpolation): %L literal، %I identifier؛ صفر placeholder ---
cat > "${GEN_DIR}/gen_maxrow.sql" <<'GENMAX'
SELECT format('SELECT %L AS table_name, max(octet_length(convert_to(rt, ''UTF8''))) AS max_row_bytes, count(*) FILTER (WHERE octet_length(convert_to(rt, ''UTF8'')) > 1048576) AS rows_over_cap FROM (SELECT row_to_json(t)::text AS rt FROM public.%I t) s;', relname, relname)
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r','p') ORDER BY relname;
GENMAX
psql "${DB_SIDE}" -v ON_ERROR_STOP=1 -At -f "${GEN_DIR}/gen_maxrow.sql" > "${GEN_DIR}/maxrow_selects.sql"

# --- ساخت snapshot_all.sql (یک فایل قابل‌اجرا؛ صفر placeholder) ---
{
  echo "SET TimeZone TO 'UTC';"
  echo "SET DateStyle TO 'ISO'; SET extra_float_digits TO 1; SET bytea_output TO 'hex'; SET IntervalStyle TO 'postgres'; SET client_encoding TO 'UTF8';"
  echo "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;"
  echo "SELECT clock_timestamp() AS ts_begin_observed, pg_current_wal_lsn() AS wal_begin, txid_current() AS txid, now() AS tx_started_at, current_setting('server_version_num') AS vnum, current_setting('server_encoding') AS server_encoding;"
  echo "\\echo '[SECTION:counts]'"
  cat "${GEN_DIR}/counts_union.sql"
  printf ';\n'
  echo "\\echo '[SECTION:maxrow]'"
  cat "${GEN_DIR}/maxrow_selects.sql"
  echo "\\echo '[SECTION:chunks]'"
  sed -e "s|^SET TimeZone|-- &|" -e "s|^-- __cfg__|-- &|" "${GEN_DIR}/gen_${TAG}.sql"
  echo "\\echo '[SECTION:seq]'"
  cat "${GEN_DIR}/seq_state.sql"
  cat "${GEN_DIR}/seq_meta.sql"
  echo "SELECT count(*) AS unusual_relkinds FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind NOT IN ('r','p','S','v','m','i');"
  echo "\\echo '[SECTION:wal]'"
  echo "SELECT clock_timestamp() AS ts_end_observed, pg_current_wal_lsn() AS wal_end;"
  echo "COMMIT;"
} > "${GEN_DIR}/snapshot_all.sql"

# --- اجرای یک نشست (تنها snapshot معتبر) ---
# v5.14 FIX 06 — هر شکست A ⇒ snapshot_mode=B صریح در خروجی H1 + ثبت artifact + exit 4؛ هیچ «فایل ناقص» به‌عنوان نتیجه تحویل داده نمی‌شود
H1_SNAP_LOG() { printf 'H1: snapshot_mode=A|B %s\n' "$*"; }
if ! PGOPTIONS='-c TimeZone=UTC -c DateStyle=ISO -c extra_float_digits=1 -c bytea_output=hex -c IntervalStyle=postgres -c client_encoding=UTF8' \
  psql "${DB_SIDE}" -v ON_ERROR_STOP=1 -At -F $'\t' -f "${GEN_DIR}/snapshot_all.sql" > "${GEN_DIR}/snap_${TAG}.txt"; then
  H1_SNAP_LOG "B reason=psql-exit-nonzero (احتمالاً قطع اتصال/timeout/حجم) — snapshot_all باطل است؛ Protocol A مردود؛ Protocol B اجباری"
  printf 'snapshot_mode=B\nreason=psql-exit-nonzero\nts=%s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "${YK_TMPDIR}/yehja_snapshot_mode.${TAG}.txt"
  rm -f -- "${GEN_DIR}/snap_${TAG}.txt" "${GEN_DIR}/snapshot_all.sql"
  exit 4
fi
# ===== v5.14 FIX 06 — parse و اعتبارسنجی snap_${TAG}.txt (الزام قطعی؛ هیچ فایلی بی‌بررسی مصرف نمی‌شود) =====
snap="${GEN_DIR}/snap_${TAG}.txt"
fail_a() {   # $1 = reason — ثبت H1 + binary artifact؛ هیچ artifact حذف نمی‌شود (evidence حفظ می‌گردد) + exit 4
  H1_SNAP_LOG "B reason=$1 — snapshot_all باطل است؛ Protocol A مردود؛ Protocol B اجباری"
  printf 'snapshot_mode=B\nreason=%s\nts=%s\n' "$1" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "${YK_TMPDIR}/yehja_snapshot_mode.${TAG}.txt"
  # v5.15 FIX 04 — Protocol B fallback بدون حذف artifact: snap و snapshot_all.sql برای بررسی مالک/H1 حفظ می‌شوند؛ هیچ حذف رخ نمی‌دهد؛ exit 4 (trap مربوط به همین اسکریپت هرچه را لازم است طبق جریان واحد مدیریت می‌کند)
  exit 4
}
# ترتیب دقیق: counts → maxrow (۳ ستونی: max_row_bytes + rows_over_cap) → chunks → seq → wal؛ هر کدام دقیقاً یک بار؛ COMMIT دقیقاً یک بار:
[ "$(grep -c '^\[SECTION:counts\]$' "${snap}")" = "1" ]   || fail_a "missing-or-duplicate [SECTION:counts]"
[ "$(grep -c '^\[SECTION:maxrow\]$' "${snap}")" = "1" ]   || fail_a "missing-or-duplicate [SECTION:maxrow]"
[ "$(grep -c '^\[SECTION:chunks\]$' "${snap}")" = "1" ]   || fail_a "missing-or-duplicate [SECTION:chunks]"
[ "$(grep -c '^\[SECTION:seq\]$' "${snap}")" = "1" ]      || fail_a "missing-or-duplicate [SECTION:seq]"
[ "$(grep -c '^\[SECTION:wal\]$' "${snap}")" = "1" ]      || fail_a "missing-or-duplicate [SECTION:wal]"
[ "$(grep -c '^COMMIT$' "${snap}")" = "1" ]                || fail_a "missing-or-duplicate COMMIT (snap ناقص/قطع‌شده)"
awk '/^\[SECTION:/{n++} END{exit (n==5)?0:1}' "${snap}"    || fail_a "unexpected section count"
# wal: دقیقاً یک ردیف ۲ ستونی (ts_end_observed \t wal_end) — وگرنه snapshot قطع‌شده:
[ "$(awk -F'\t' '/^\[SECTION:wal\]$/{sec="wal";next} /^\[SECTION:/{sec="";next} sec=="wal" && NF==2{c++} END{print c+0}' "${snap}")" = "1" ] || fail_a "wal-section نامعتبر/ناقص (دقیقاً یک ردیف ts_end_observed+wal_end لازم است)"
# counts: ردیف‌ها دقیقاً `tbl \t int` — هیچ مقدار خالی/متنی:
awk -F'\t' '/^\[SECTION:counts\]$/{sec="counts";next} /^\[SECTION:/{sec="";next} sec=="counts" && NF==2{ if ($2 !~ /^[0-9]+$/) bad=1 } END{exit bad?1:0}' "${snap}" || fail_a "counts-section حاوی n غیرعددی است (snap ناقص/miximized)"
# 1) cfg drift: max_row_bytes محاسبه‌شده **در همان snapshot** باید ≤ مقدار ثبت‌شده در cfg باشد؛ drift مثبت ⇒ cap قدیمی‌تر از واقعیت ⇒ chunk احتمالیِ بزرگ ⇒ A باطل:
awk -F'\t' '$1=="__cfg_internal__"{next} /^\[SECTION:maxrow\]$/{sec="maxrow";next} /^\[SECTION:/{sec="";next} sec=="maxrow" && NF==3 && $1!=""{print $1"\t"$2"\t"$3}' "${snap}" > "${GEN_DIR}/maxrow_actual_${TAG}.tsv"
# rows_over_cap تفسیر شدنی نیست مگر عددی باشد (max=NULL جدول خالی به‌صورت رشتهٔ خالی چاپ می‌شود):
awk -F'\t' '$2 !~ /^[0-9]*$/ { exit 1 } $3 !~ /^[0-9]+$/ { exit 1 }' "${GEN_DIR}/maxrow_actual_${TAG}.tsv" || fail_a "maxrow-section حاوی مقدار غیرعددی/NULL خالی (snap ناقص یا miximized)"
while IFS=$'\t' read -r tname actual_mr actual_oc; do
  recorded_mr=$(awk -F'\t' -v t="${tname}" '$1==t{print $5}' "${GEN_DIR}/bucket_stats_summary_${TAG}.tsv")
  [ -n "${recorded_mr}" ] || recorded_mr=1
  [ -n "${actual_mr}" ] || actual_mr=0     # جدول خالی: max=NULL ⇒ 0 (cap ربطی ندارد)
  [ "${actual_mr}" -le "${recorded_mr}" ] || fail_a "cfg-drift table=${tname}: max_row_bytes در snapshot (${actual_mr}) بیشتر از ثبت‌شده (${recorded_mr}) است — cap قدیمی مشکوک است"
  # v5.15 FIX 04/07 — guard داخل همان snapshot: وجود ردیف > ۱ MiB باید با فلگ oversize در chunks همخوان باشد (boolean-equivalence)؛ وگرنه A باطل:
  chunks_over=$(awk -F'\t' -v t="${tname}" '/^\[SECTION:chunks\]$/{sec="chunks";next} /^\[SECTION:/{sec="";next} sec=="chunks" && NF==7 && $1==t && $1!="__cfg__" { s += ($6>0) } END { print s+0 }' "${snap}")
  HAS_ROW=$([ "${actual_oc}" != "0" ] && echo 1 || echo 0)
  HAS_CHUNK=$([ "${chunks_over}" != "0" ] && echo 1 || echo 0)
  [ "${HAS_ROW}" = "${HAS_CHUNK}" ] || fail_a "oversize-mismatch table=${tname}: وجود ردیف > ۱ MiB (${actual_oc}) با فلگ‌های oversize chunks (${chunks_over}) همخوان نیست — ردیف بزرگ بدون تشخیص وارد A شده است"
done < "${GEN_DIR}/maxrow_actual_${TAG}.tsv"
# 2) سقف سخت ۱ MiB روی هر chunk (به‌جز استثنای تک‌ردیفی oversize):
awk -F'\t' 'BEGIN{bad=0}
  /^\[SECTION:chunks\]$/{sec="chunks";next} /^\[SECTION:/{sec="";next}
  sec=="chunks" && NF==7 && $1!="__cfg__"{
    if ($5+0 > 1048576) {
      if ($4==1 && $6==1) { print "oversize single-row allowed: " $0 > "/dev/stderr" }
      else { print "chunk exceeds 1 MiB without oversize flag: " $0 > "/dev/stderr"; bad=1 }
    }
    if ($6==1 && $4!=1) { print "oversize=1 but n_rows!=1: " $0 > "/dev/stderr"; bad=1 }
  }
  END{exit bad?1:0}' "${snap}" || fail_a "chunk_bytes-cap-violation (chunk > 1048576 با byte-check صریح در snapshot مردود است)"
# 3) شمارش ردیف‌های counts بخش باید برابر تعداد مستندات tables list باشد (همه جداول حاضر):
want_tbls=$(wc -l < "${GEN_DIR}/tables_${TAG}.list")
got_counts=$(awk -F'\t' '/^\[SECTION:counts\]$/{sec="counts";next} /^\[SECTION:/{sec="";next} sec=="counts" && NF==2{c++} END{print c+0}' "${snap}")
[ "${got_counts}" = "${want_tbls}" ] || fail_a "counts-sections rows=${got_counts} با تعداد جداول (${want_tbls}) نمی‌خواند"
H1_SNAP_LOG "A valid — snapshot تماماً در یک نشست REPEATABLE READ READ ONLY اجرا شد؛ cfg drift چک شد؛ هر chunk ≤ ۱ MiB (به‌جز استثنای oversize تک‌ردیفی)؛ snap parse شد؛ ثبت در گزارش H1"
echo "snapshot: Protocol A PASS (snapshot_mode=A) — خروجی: فقط markerها/هش‌ها"
```
**معنای دقیق timestampها (v5.12 FIX 07):** داخل یک `BEGIN…COMMIT`، `now()` **زمان شروع تراکنش** را برمی‌گرداند — هرگز نباید به‌عنوان «زمان پایان مشاهده‌شده» به‌کار رود (در v5.11 همین اشتباه بود و `ts_end` با `ts_begin` برابر چاپ می‌شد). در v5.12: `ts_begin_observed`/`ts_end_observed` با `clock_timestamp()` (زمان واقعی دیوارِ لحظهٔ اجرای همان دستور) ثبت می‌شوند؛ `txid` (شناسهٔ تراکنش) و `tx_started_at=now()` جداگانه ثبت می‌شوند تا «محدودیت snapshot» شفاف باشد. **هیچ‌کدام از این‌ها زمان commit نیست** (پلن هرگز commit-time attribution ادعا نمی‌کند) و **wal_begin/wal_end فقط لبه‌های مشاهده‌ای**‌اند؛ اعتبار فقط با پنجرهٔ [WAL_START, WAL_END] + Attribution Protocol B تکمیل می‌شود.

**وضعیت این ادعا:** «یک تراکنش REPEATABLE READ» فقط در این Protocol صادق است و فقط برای **خواندن‌های داخل A2** معتبر است. pg_dump snapshot مستقل است و هیچ‌گاه با این نشست مشترک نیست؛ **تطبیق dump↔Prod همانگونه است: dump منبع snapshot restore نیست، و snap_*.txt مبنای مقایسهٔ مستقیم با dump نیست** (هرکدام لبه‌های خود را دارند؛ لبه‌ها با پنجره هم‌تراز/نسبت داده می‌شوند — با تأیید شما). اگر نشست به‌دلیل حجم/زمان fail شود ⇒ **Protocol B اجباری** و `snapshot_mode=B` در H1 ثبت می‌شود. هیچ فایل واقعی تاکنون اجرا نشده است.


**v5.13 FIX 05 — Byte Accounting (الزام هر دو Protocol):** (۱) تمام اندازه‌گیری‌های بایت با `octet_length(convert_to(rt,'UTF8'))` انجام می‌شوند (طول واقعی UTF-8؛ نه `pg_column_size` که اندازهٔ داخلی ذخیره‌سازی توپل است)؛ (۲) جداکنندهٔ `E'\n'` بین ردیف‌ها دقیقاً n−1 بایت افزوده می‌شود؛ (۳) `chunk_bytes` برابر همان رشته‌ای است که هش می‌شود؛ (۴) `ROWS_CAP = GREATEST(1, LEAST(500, FLOOR((1048576.0+1)/(GREATEST(max_row_bytes,1)+1))))` با max_row_bytes واقعی UTF-8؛ تضمین `cap×max + (cap−1) ≤ 1048576`؛ ردیف منفرد بزرگ‌تر از سقف هرگز تقسیم نمی‌شود (`oversize=1`، `ROWS_CAP=1`)؛ (۵) **`server_encoding` در هر دو محیط خوانده و در cfg/گزارش ثبت می‌شود**؛ mismatch ⇒ مقایسه باطل؛ **`client_encoding` جایگزینی برای `server_encoding` نیست**؛ (۶) RSS اوجِ psql در T اندازه‌گیری می‌شود (فرمان `/usr/bin/time -v`) — فرمول به‌تنهایی کافی نیست؛ (۷) `# cfg hash-algorithm version` = `5.15` و با `__cfg__ version=5.19` تطابق دارد؛ (۸) byte-cap fixtureها (ردیف‌های ~۲KB / ~۳KB / ~۱۰۰KB / ~۲MB / غیراSCII مانند فارسی ۱–۴ بایت) در T آزموده می‌شوند (F2-F/F2-G).

**Protocol B — پنجرهٔ LSN + per-table window_rows + Row-level Attribution (fallback؛ همیشه معتبر):**
۱. قبل از Backup: `SELECT now(), pg_current_wal_lsn()` ثبت می‌شود (WAL_START)؛ بعد از Backup: همین ثبت می‌شود (WAL_END). پنجره = `[WAL_START, WAL_END]` + wall-clock — در `window_start.txt/window_end.txt` (§۲.۲) و در Manifest بسته (§۲.۲).
۲. **LSN به‌تنهایی هیچ ردیفی را مشروع نمی‌کند.** LSN فقط لبه‌های پنجره را تعیین می‌کند؛ معلوم نمی‌کند کدام ردیف‌ها تغییر کرده‌اند. هیچ ادعای «diff در پنجره بود پس مشروع است» بدون Attribution پذیرفته نمی‌شود.
۳. `n_before` per جدول (پیش از پنجره) و `n_after` per جدول (پس از پنجره) از کاتالوگ+count گرفته می‌شود — اگر هر دو گرفته نشوند ⇒ `window_rows=unknown` و سخت‌گیری Protocol A اعمال می‌شود (هر اختلاف مردود است).
۴. chunks و counts در **نشست‌های جدا** گرفته می‌شوند (صریحاً ثبت می‌شود)؛ snapshot آن‌ها مشترک نیست — فقط قاعدهٔ پنجره + Attribution معتبر است.
۵. **Row-level Attribution — طراحی کامل و قابل‌بررسی (v5.10 FIX 14):** محدودیت معنایی صریح: **LSN و snapshotهای before/after به‌تنهایی اثبات زمان دقیق commit هر ردیف نیستند.** هیچ‌گاه «inside-window قطعی»/«after-window قطعی» بدون شواهد CDC/audit معتبر برچسب زده نمی‌شود؛ کلاس گزارش «unattributable» است و H1 Partial/Blocked می‌ماند (بند ۶). هیچ CDC ایذایی (تغییر `wal_level`، logical decoding plugin، replication slot) در این پلن وجود ندارد و سرویس مدیریت‌شدهٔ شما `wal_level=replica` را آن‌گونه نگاه می‌دارد.
   **۵-الف) کشف PK هر جدول public (Prod و Drill؛ read-only):**
```sql
-- [چکش — SELECT فقط خواندنی]  فهرست PKهای جدول‌های public (تک‌ستونی و مرکب):
SELECT c.relname AS table_name,
       array_agg(a.attname ORDER BY k.ord) AS pk_columns,
       count(*) AS pk_cols
FROM pg_constraint c
JOIN pg_class rel ON rel.oid = c.conrelid
JOIN pg_namespace n ON n.oid = rel.relnamespace AND n.nspname = 'public'
JOIN unnest(c.conkey) WITH ORDINALITY AS k(attnum, ord) ON true
JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum
WHERE c.contype = 'p' AND rel.relkind IN ('r','p')
GROUP BY c.conname, c.conrelid, c.connamespace
ORDER BY 1;
-- جدول‌های بدون PK:
SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='public' AND c.relkind IN ('r','p')
  AND NOT EXISTS (SELECT 1 FROM pg_constraint x WHERE x.conrelid=c.oid AND x.contype='p')
ORDER BY 1;
```
   **۵-ب) جدول‌های بدون PK:** صراحتاً `attribution_method='no_pk'` در گزارش ثبت می‌شوند؛ برای این جدول‌ها فقط اگر `window_rows=0` باشد مقایسهٔ «diff خالی» قائل اعتبار است؛ در غیر این صورت هر اختلاف `unattributable` است (هیچ تلاش برای حدس زدن pk از surrogate keys یا ctid — ctid پایدار نیست).
   **۵-ج) تولید post-window snapshot (بلافاصله پس از WAL_END؛ read-only؛ Prod) — v5.11 FIX 26 (Type-safe) + v5.12 FIX 06 (pk_json واقعی):** هیچ `COLLATE "C"` بی‌قیدوشرط روی ستون‌های non-collatable اعمال نمی‌شود؛ استراتژی per column بر اساس collatable بودن نوع است (مرجع فنی: PostgreSQL 17 — Collation Support؛ Value Expressions):
   - ستون‌های **collatable** (`pg_type.typcollation <> 0` — مثل `text`، `varchar`، `bpchar`، `name`، `citext`): `ORDER BY <col> COLLATE "C"`.
   - ستون‌های **non-collatable** (`pg_type.typcollation = 0` — مثل `int2/int4/int8`، `numeric`، `bool`، `uuid`، `date`/`timestamptz`، `bytea`، `json`/`jsonb`، `inet`): `ORDER BY <col>` — ترتیب پیش‌فرض قطعی همان نوع؛ اعمال COLLATE روی آن‌ها خطای syntax است.
   - **PK مرکب با انواع مختلط:** هر ستون با استراتژی خودش؛ ترتیب ستون‌ها = ترتیب `conkey` (همان کشف بند ۵-الف). PK هرگز ستون NULL ندارد — بدون sentinel.
   - **pk_json کانونیکال (v5.12 FIX 06):** دقیقاً یک ستون `pk_json = jsonb_build_array(<pk col 1>, <pk col 2>, …)::text` — JSON با escape استاندارد (tab/newline/backslash/quote داخل مقدار escape می‌شوند)؛ آرایهٔ JSON ترتیب ستون‌های PK را حفظ می‌کند و مستقل از encoding/collation خام TSV است؛ TSV همیشه قابل parse است و هیچ مقدار PKای آن را نمی‌شکند؛ نوع‌ها: int/numeric/bool/uuid/text/timestamptz/bytea همگی به JSON معتبر تبدیل می‌شوند (اعتبار فقط با نشست دقیقاً یکسان در دو محیط).
   - **row_sha** همان تعریف قبلی: `encode(sha256(convert_to(row_to_json(t)::text, 'UTF8')), 'hex')` — اما فقط با نشستِ دقیقاً تنظیم‌شدهٔ زیر معتبر است.
   **تنظیمات نشست Prod و Drill — باید دقیقاً یکسان باشند (در سربرگ artifact ثبت و در گزارش H1 درج می‌شود):** `PGOPTIONS='-c TimeZone=UTC -c DateStyle=ISO -c extra_float_digits=1 -c bytea_output=hex -c client_encoding=UTF8 -c IntervalStyle=postgres'` و همان `SET`ها در خط اول هر فایل تولیدی (دفاع دوم). این تنظیمات روی خروجی `row_to_json(...)::text` اثر می‌گذارند؛ هر ناهماهنگی ⇒ مقایسه **نامعتبر** (fail-closed؛ با همان منطق cfg محیط‌های chunked-hash).
   **Query Generator واقعی (نه الگوی `<table>`):** فایل `gen_attr.sql` توسط این SELECT تولیدشده؛ خروجی آن per جدولِ دارای PK یک statement کامل است که در فایل `attribution_<table>.sql` ذخیره و با `psql -f` اجرا می‌شود. شناسه‌ها با `%I` quote می‌شوند؛ schema صراحتاً `public` است:
```sql
-- [چکش — SELECT فقط خواندنی] gen_attr.sql — تولید snapshot statement per جدول دارای PK (هیچ placeholder انسانی ندارد):
WITH pk AS (
  SELECT c.conrelid, c.conname, a.attname, t.typcollation, k.ord
  FROM pg_constraint c
  JOIN unnest(c.conkey) WITH ORDINALITY AS k(attnum, ord) ON true
  JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum
  JOIN pg_type t ON t.oid = a.atttypid
  WHERE c.contype = 'p'
),
tbl AS (
  SELECT rel.oid, rel.relname
  FROM pg_class rel JOIN pg_namespace n ON n.oid = rel.relnamespace
  WHERE n.nspname = 'public' AND rel.relkind IN ('r','p')
    AND EXISTS (SELECT 1 FROM pk WHERE pk.conrelid = rel.oid)
)
SELECT t.relname AS table_name,
       format(
         'SELECT jsonb_build_array(%s)::text AS pk_json, encode(sha256(convert_to(row_to_json(r)::text, ''UTF8'')), ''hex'') AS row_sha FROM public.%I r ORDER BY %s',
         (SELECT string_agg(format('%I', pk.attname), ', ' ORDER BY pk.ord) FROM pk WHERE pk.conrelid = t.oid),
         t.relname,
         (SELECT string_agg(CASE WHEN pk.typcollation <> 0
                                 THEN format('%I COLLATE "C"', pk.attname)
                                 ELSE format('%I', pk.attname) END, ', ' ORDER BY pk.ord)
          FROM pk WHERE pk.conrelid = t.oid)
       ) AS snapshot_sql
FROM tbl t ORDER BY t.relname;
```
   **ستون‌های خروجی `attribution_<table>.tsv` (v5.12 FIX 06):** دقیقاً دو ستون معنایی — `pk_json` (JSON کانونیکال؛ `jsonb_build_array`؛ بدون TAB/newline خام؛ قابل‌parse؛ تنها شناسهٔ مقایسهٔ PK در تمام مسیر Attribution) و `row_sha` — با سربرگ `# table=<name> pk_cols=<cols> wal_end=<lsn> rows=<n> sha256=<hex>`. **هیچ مقدار خام PK به TSV نمی‌رود** (PK text با TAB/newline با escapeهای JSON امن می‌شود)؛ ordering فقط بر اساس همان استراتژی per-column (collatable⇒`COLLATE "C"`؛ غیر collatable⇒ترتیبی نوع) است و مستقل از encoding خام TSV.
   **اجرا:** `psql "${DB_TARGET}" -v ON_ERROR_STOP=1 -At -F $'\t' -f gen_attr.sql > attr_index.tsv` (برای Prod قبل/بعد از Backup و برای Drill پس از restore). **تعریف `${DB_TARGET}` در همین بخش:** دقیقاً همان تعریفی است که در «**Snapshot per sequence**» بلافاصله پایین‌تر (بلاک خودبسندهٔ bash این بخش) برای هر محیط ساخته می‌شود — prod: `host=db.${PROD_REF}.supabase.co … sslrootcert=${SSL_ROOTCERT}`؛ local: `host=127.0.0.1 hostaddr=127.0.0.1 port=<port> dbname=<dbname>`؛ supabase: `host=db.<ref>.supabase.co … sslrootcert=${SSL_ROOTCERT}` — هرگز از env خوانده نمی‌شود؛ `${GEN_DIR}` نیز در هر اجرای این مرحله از `mktemp` ساخته و با `trap 'rm -rf "${GEN_DIR}"' EXIT` پاک می‌شود (هیچ GEN_DIR ارثی از بلوک دیگری پذیرفته نمی‌شود). و سپس bash برای هر ردیف `attr_index.tsv` فایل `attribution_<table>.sql` می‌سازد و با همان PGOPTIONS اجرا می‌کند؛ خروجی `attribution_<table>.tsv` با سربرگ `# table=<name> pk_cols=<cols> wal_end=<lsn> rows=<n> sha256=<hex>` ذخیره می‌شود. (تک‌کوتیشن‌های تو در تو در format عمداً مضاعف نوشته شده‌اند؛ `jsonb_build_array` با ترتیب ستون‌های PK ساخته می‌شود؛ generator در T با fixture N47 آزموده می‌شود — N47 روی خروجی واقعی همین generator اجرا می‌شود، نه روی تعریف کاغذی الگوریتم.)
   **اعتبارسنجی artifact:** (۱) تعداد خطوط خروجی == `count(*)` همان جدول در پس از پنجره ثبت می‌شود و در گزارش درج می‌شود (mismatch ⇒ artifact مردود، retry از صفر)؛ (۲) sha256 کل فایل ثبت می‌شود (`sha256sum attribution_<snap>.tsv`)؛ (۳) خط header: `# table=<name> pk_cols=<cols> wal_end=<lsn> rows=<n> sha256=…`؛ (۴) artifact هرگز بیش از همان H1 نگه داشته نمی‌شود (حذف با تصمیم مالک پس از گزارش).
   **۵-د) مقایسهٔ restored(dump) ↔ post-window snapshot:** هر دو مجموعه طبق `pk_json` join می‌شوند (dump در Drill خوانده‌شده، snapshot به‌صورت TSV در دیسک؛ هر ردیف: `(pk_json, row_sha)`):
     - ردیف در Drill هست ولی در post-window نیست ⇒ **حذف‌شده در بازهٔ (dump, post-window]**.
     - ردیف در post-window هست ولی در Drill نیست ⇒ **درج‌شده در بازهٔ (dump, post-window]**.
     - ردیف در هر دو هست ولی `row_sha` متفاوت است ⇒ **به‌روزرسانی‌شده در بازهٔ (dump, post-window]**.
     - hash برابر ⇒ ردیف بی‌تغییر؛ شمارش می‌شود.
   **۵-هـ) مقایسهٔ post-window ↔ Prod فعلی (در زمان H1):** همان query ۵-ج دوباره روی Prod اجرا می‌شود (artifact2) و با join PK/row_sha تفاضل می‌شود ⇒ **تغییرات پس از پنجرهٔ WAL_END = کلاس after-window (مشاهده‌ای، نه اثبات زمانی)**. تفاضل dump ↔ post-window ⇒ **تغییرات درون پنجرهٔ [WAL_START, WAL_END] (مشاهده‌ای)**. هیچ‌کدام از این دو اثبات commit-order با LSN نیست — فقط عضویت در snapshot است؛ برچسب گزارش همیشه `observed-in-dump→post-window` / `observed-in-post-window→current` است، هرگز «سند زمانی».
   **۵-و) گزارش attribution قطعی (deterministic):** خروجی = TSV با ستون‌های ثابت `table`, `pk_json`, `class` ∈ {`inserted`,'updated','deleted','unattributable'}, `dump_sha`, `post_sha`, `current_sha`, `evidence` ∈ {`window`,'post-window','audit:<id>','cdc:<lsn>'} — مرتب‌سازی روی `(table COLLATE "C", pk_json COLLATE "C")` (هر دو ستون text — collation فقط روی collatableها اعمال می‌شود)؛ مقدار `pk_json` چون escapeشدهٔ JSON است هرگز TAB/newline ندارد؛ کل گزارش با `sha256sum` ثبت می‌شود. هر اختلاف که در هیچ کلاس جای نگیرد ⇒ `unattributable`؛ تعداد/جدول/نمونهٔ کلیدها ثبت می‌شود (هرگز محتوای ردیف/PII چاپ نمی‌شود).
   **پذیرش:** بدون شواهد CDC/audit معتبر (این پلن هیچکدام را فعال نمی‌کند؛ `wal_level=replica` ثابت است؛ تابع `audit()` پوشش جزئی دارد)، هر اختلاف در جدول‌های `window_rows>0` الزاماً `unattributable` یا subset از `{inserted,updated,deleted}` «مشاهده‌ای» است؛ **هرگز «inside-window قطعی»** ثبت نمی‌شود. هر اختلاف `unattributable` ⇒ H1=Partial (نمونه/تعداد کم را شما صریحاً بپذیرید) یا **Blocked** (عدم امکان پذیرش). گزارش H1 دقیقاً می‌نویسد: «Row-level attribution: observed-not-proven».
۶. **قاعدهٔ پنجره (اجباری):**
   - `window_rows = 0` ⇒ هر اختلاف محتوایی = **مردود**.
   - `window_rows > 0` ⇒ اختلاف فقط با Attribution بند ۵ پذیرفته می‌شود؛ اختلاف غیرقابل انتساب ⇒ **H1=Partial/Blocked**.
   - `window_rows = unknown` ⇒ مانند مورد ۰ سخت‌گیرانه.
۷. **Sequences جدا از MVCC مدل می‌شوند (قانون اجباری):** برای هر sequence: `seq_before` (آغاز پنجره) و `seq_after` (پایان پنجره) روی Prod ثبت می‌شود؛ پس از restore انتظار: `last_value(drill) ≤ seq_after` (dump مقدار لحظهٔ dump را می‌آورد؛ بیشتر نمی‌شود) و `last_value(drill) < seq_before` **مردود** است. `is_called` فقط گزارش؛ پیش‌فرض رد نمی‌کند مگر تضاد با `last_value` داشته باشد. **پرش cache sequence طبیعی است** (مثلاً cache=32 ⇒ پرش‌های ۳۲ تایی)؛ هرگز «corruption» تلقی نمی‌شود.
۸. **هیچ `setval`/`nextval` روی Prod هرگز اجرا نمی‌شود** — حتی در snapshot؛ `pg_sequence_last_value` فقط خواندنی است.
۹. **مقایسهٔ نهایی فقط روی دادهٔ قابل‌مقایسه انجام می‌شود:** diff داده فقط برای جدول‌های `window_rows=0` به‌صورت «diff خالی» سخت معنا دارد؛ برای بقیه attribution لازم است؛ نتیجهٔ H1 صریحاً «comparable-only comparison» ثبت می‌شود. جدول‌های تغییریافته هرگز «همریخت بایت‌به‌بایت» ادعا نمی‌شوند.
۱۰. **pg_dump snapshot مستقل است** — مقایسه‌ای که اعتبار دارد: dump → restore در Drill → ز1–ز10 (diff ACL هر ۷ لایه، §۲.۴-ز گام ۱۰) + counts/chunks (§۲.۴-ب/ج) + sequence state (§۲.۴-ح). آنچه خارج از dump هم‌زمان تغییر کرده، attribution می‌طلبد — نه silent equality.

**Snapshot per sequence (Prod و Drill، هر دو با `psql -f`؛ خروجی = فقط متادیتا + اعداد):**
```bash
# [اجرایی — فقط روی هر محیط در H1، read-only] — خودبسنده (v5.13 FIX 01): TARGET_SIDE صریح؛ مثال: bash seq_snapshot.sh prod / bash seq_snapshot.sh local 55433 yehja_drill_local / bash seq_snapshot.sh supabase <DRILL_REF>
set -euo pipefail
for cmd in cat chmod mktemp psql rm; do
  command -v "${cmd}" >/dev/null 2>&1 || { echo "FATAL: وابستگی موجود نیست: ${cmd} — پیش از هر تغییر وضعیت توقف"; exit 1; }
done   # v5.15 FIX 07 — وابستگی‌های همین اسکریپت (مکانیکی از خود آن استخراج شده)
while IFS='=' read -r __name __rest; do
  case "${__name}" in
    PGPASSFILE) : ;;    # allowlist: احراز هویت مالک (PGPASSFILE) — تنها ورودی libpq مجاز
    SSL_ROOTCERT) : ;;  # allowlist: متغیر خودِ پلن (libpq آن را نمی‌خواند؛ conninfo صریحاً می‌خواند)
    PG*|pg*) unset "${__name}" ;;   # v5.15 FIX 05 — همهٔ متغیرهای libpq (شناخته‌شده یا آینده) قطع می‌شوند؛ PGPASSWORD/PGSERVICEFILE/PGSSLCERT/PGSSLCERTMODE/PGSSLCOMPRESSION/PGSSLCRL/PGSSLCRLDIR/PGCLIENTENCODING و هرچه libpq اضافه کند
  esac
done < <(env)
unset __name __rest   # v5.15 FIX 05 — allowlist libpq یکسان در هر ۱۰ بلوک: تنها PGPASSFILE + SSL_ROOTCERT می‌مانند؛ بقیهٔ PG*/pg* قطع‌اند
PROD_REF="mxoklchpsqhkzanaxcxt"
[ -n "${SSL_ROOTCERT:-}" ] && [ -f "${SSL_ROOTCERT}" ] || { echo "FATAL: SSL_ROOTCERT مفق — fail-closed"; exit 1; }
TARGET_SIDE="${1:?prod یا local یا supabase}"
if [ "${TARGET_SIDE}" = "prod" ]; then
  DB_TARGET="host=db.${PROD_REF}.supabase.co port=5432 dbname=postgres user=postgres sslmode=verify-full sslrootcert=${SSL_ROOTCERT}"
elif [ "${TARGET_SIDE}" = "local" ]; then
  DB_TARGET="host=127.0.0.1 hostaddr=127.0.0.1 port=${2:?پورت صریح سرور محلی دورریختنی} dbname=${3:?نام دیتابیس دورریختنی} user=postgres"
elif [ "${TARGET_SIDE}" = "supabase" ]; then
  DB_TARGET="host=db.${2:?ref Supabase دورریختنی}.supabase.co port=5432 dbname=postgres user=postgres sslmode=verify-full sslrootcert=${SSL_ROOTCERT}"
else
  echo "FATAL: TARGET_SIDE باید prod/local/supabase باشد"; exit 1
fi
: "${YK_TMPDIR:?YK_TMPDIR/TMPDIR باید تنظیم شده باشد}"
GEN_DIR=$(mktemp -d "${YK_TMPDIR}/yehja_seq.XXXXXX"); chmod 700 "${GEN_DIR}"; trap 'rm -rf "${GEN_DIR}"' EXIT

# مرحلهٔ ۱ — متادیتای کامل همهٔ sequenceها (یک پرس‌وجوی واحد، read-only):
cat > "${GEN_DIR}/seq_meta.sql" <<'EOF'
SELECT seq.relname                                   AS sequence_name,
       COALESCE(tbl.relname, 'INDEPENDENT')          AS owning_table,
       COALESCE(att.attname, '-')                    AS owning_column,
       format_type(s.seqtypid, NULL)                 AS data_type,
       CASE WHEN d.deptype IS NULL THEN 'independent'
            WHEN d.deptype = 'a' THEN 'owned (serial)'
            ELSE 'owned (identity)' END              AS dependency
FROM pg_class seq
JOIN pg_namespace n ON n.oid = seq.relnamespace AND n.nspname = 'public'
JOIN pg_sequence s ON s.seqrelid = seq.oid
LEFT JOIN pg_depend d  ON d.objid = seq.oid
                      AND d.classid = 'pg_class'::regclass
                      AND d.deptype IN ('a','i')
LEFT JOIN pg_class tbl ON tbl.oid = d.refobjid
LEFT JOIN pg_attribute att
       ON att.attrelid = tbl.oid AND att.attnum = d.refobjsubid
ORDER BY seq.relname;
EOF
psql "${DB_TARGET}" -v ON_ERROR_STOP=1 -At -F $'\t' -f "${GEN_DIR}/seq_meta.sql"

# مرحلهٔ ۲ — last_value / is_called per sequence (فایل تولیدی + psql -f؛ هرگز nextval اجرا نمی‌شود):
cat > "${GEN_DIR}/gen_seq_state.sql" <<'EOF'
SELECT format('SELECT %L AS sequence_name, last_value, is_called FROM public.%I;',
              relname, relname)
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'S' ORDER BY 1;
EOF
psql "${DB_TARGET}" -v ON_ERROR_STOP=1 -At -f "${GEN_DIR}/gen_seq_state.sql" > "${GEN_DIR}/seq_state.sql"
psql "${DB_TARGET}" -v ON_ERROR_STOP=1 -At -F $'\t' -f "${GEN_DIR}/seq_state.sql"
# DB_TARGET = Prod (قبل و بعد از Backup) یا مقصد Drill — هرگز هر دو هم‌زمان ادغام نمی‌شوند
```

| ستون | منبع | نکته |
|---|---|---|
| Sequence Name | `pg_class.relname` (relkind='S', nspname='public') | نام دقیق |
| Owning Table | `pg_depend.refobjid → pg_class` (deptype IN ('a','i')) | `NULL` ⇒ independent |
| Owning Column | `pg_depend.refobjsubid → pg_attribute` | `NULL` ⇒ independent |
| Data Type | `pg_sequence.seqtypid → format_type` | smallint/integer/bigint |
| last_value | `SELECT last_value FROM public.<seq>` (فقط مالک/owner) | read-only |
| is_called | `SELECT is_called FROM public.<seq>` | آیا nextval حداقل یک‌بار خوانده شده |
| Dependency | `pg_depend.deptype` / independent | owned ('a' وابسته + identity 'i') جدا از independent |
| Prod State / Drill State | خروجی دو محیط کنار هم | diff برای H1 |

**قواعد:** (۱) **هیچ** `setval` یا `nextval` در این پلن روی هیچ محیطی اجرا نمی‌شود (حتی read-only nextval ممنوع است). (۲) sequences **owned** (از نوع serial/identity؛ deptype='a'/'i') و **independent** (بدون وابستگی به جدول) **جدا از هم** گزارش می‌شوند. (۳) **Sequence drift ≠ تغییر مشروع داده**: منطق drift فقط با **پنجرهٔ LSN** معتبر است؛ `last_value(drill)` باید در بازهٔ `[seq_before, seq_after]` باشد (یا ≤ seq_after و ≥ مقدار setval‌شده در dump؛ بیشتر نمی‌شود)؛ پرش به‌اندازهٔ cache طبیعی است؛ `drill < seq_before` ⇒ مردود؛ پرش/کسری فقط با دلیل ثبت‌شده (write هم‌زمان/cache/abort) پذیرفته می‌شود. (۴) بازسازی state فقط از طریق restore dump است (dump شامل `setval` است)؛ پلن هرگز دستی setval اجرا نمی‌کند. (۵) **drift بین snapshot Prod پیش از Backup و پس از Backup** نیز ثبت می‌شود تا پنجرهٔ نوشتاری Backup مشخص شود؛ sequences در این گزارش MVCC تلقی نمی‌شوند. (۶) جدول توالی‌های مالک/مستقل در گزارش نهایی H1 درج می‌شود.

**معیار پذیرش Restore (۱۵ شرط، همگام با Snapshot):**
1. شمارش **تمام** جدول‌های public در Drill == Prod (بند ۱ همین §۲.۴؛ نه فقط ۶). 2. `sum(total_amount)` سفارش‌ها برابر. 3. هر چهار شمارندهٔ منفی (price, stock, rating, total_amount) صفر و برابر. 4. شمارش یتیم سفارش (LEFT JOIN IS NULL) برابر. 5. Extensionهای الزامی موجود (یا «expected-absent» ثبت‌شده — §۲.۴-ب). 6. Multiset نام+امضای **تمام** توابع public برابر. 7. Multiset **تعریف کامل** Triggerهای غیرداخلی (`pg_get_triggerdef`) برابر. 8. پرچم `relrowsecurity` همهٔ جدول‌های public برابر. 9. Multiset **کامل** policyها (tablename, policyname, roles, cmd, qual, with_check) برابر. 10. Multiset **تعریف** indexها (`pg_get_indexdef`) برابر (نه صرفاً تعدادشان). 11. State قیدها (valid/not_valid) و تعداد FK برابر. 12. **مالکیت** اشیا (ز1–ز3) برابر (یا ثبت‌شده). 13. **ACLها** — ز4–ز10 شامل PUBLIC/grantor/grant-option/default-privileges/column — multiset برابر (یا فقط expected-absent ثبت‌شده؛ baseline ≠ restore — §۲.۴-ز). 14. ماتریس‌های مستقل (schema USAGE/CREATE + has_function_privilege) برابر. 15. **Sequence state** — برای هر sequence: `last_value` و `is_called` بین Prod-snapshot (قبل و بعد از Backup) و Drill مقایسه می‌شوند؛ هر drift پیش‌بینی‌نشده در گزارش ذکر می‌شود (§۲.۴-ح)؛owned/independent جدا گزارش می‌شوند.
هر مغایرت ⇒ Drill مردود، H1 قرمز، توقف. اگر هر بخشی از بازسازی ACL یا Sequence قابل راستی‌آزمایی نباشد ⇒ H1 = **Partial** یا **Blocked** — هرگز «سبز» اعلام نمی‌شود.
### ۲.۵ ثبت ریسک‌های نپذیرفته/پذیرفته (هیچ ریسکی بدون تأیید شما «پذیرفته‌شده» نیست)
در `PHASE_01_SECURITY.md` برای هر لایهٔ غیرپوشش‌داده‌شده یک سطر باز می‌شود: لایه · پیامد · گزینه (پوشش بدهید / صریحاً بپذیرید) · **بله/خیر شما** · تاریخ. بدون پاسخ شما، آن لایه «بدون تصمیم» می‌ماند و فاز بعد اجرا نمی‌شود. یادآوری: اختلاف ACL/Ownership/DefaultPrivileges در Drill نیز هرگز «استوانهٔ پیش‌فرض» پذیرفته نمی‌شود — یا صفر اختلاف ثبت می‌شود یا شما صریحاً آن را می‌پذیرید.
**B0 (dry-run خالی)** بدون تغییر: `CREATE SCHEMA phase1_dryrun;` + `CREATE TABLE phase1_dryrun.<t> (LIKE public.<t> INCLUDING ALL)` برای ۶ جدول؛ صفر ردیف؛ صفر PII؛ ارجاع `public.` در دستور Mها ممنوع (grep)؛ حذف با `DROP SCHEMA phase1_dryrun CASCADE` پس از تأیید شما در پایان.
**Pre-M3 گیت (گیت از v5.1؛ در v5.6 به Pre-M3/Post-M3 تقسیم شد — v5.6 FIX 03):** قبل از هر DDL — اجرای تمام SELECTهای **فقط-خواندنی** §۲.۴ + §۳.۱ + §۵.۱ در T. **Pre-M3 فقط وضعیت «پیش از ساخت» را می‌سنجد و نمی‌تواند ACL/EXECUTE/ownership اشیای M3 (که هنوز وجود ندارند) را تأیید کند** — آن بررسی‌ها در Post-M3 (§۱۷ ردیف 7‌پ) انجام می‌شوند. هر خطا ⇒ توقف.
**تأیید مالک لازم:** بله — گزینهٔ Backup · ساخت/حذف T · A"/پوشش auth · تأیید هر ریسک §۲.۵ · REVOKEها.

---

## ۳) M1 — FKهای `NOT VALID` + ایندکس (فقط پس از تأیید)

### ۳.۱ چکش Unique — تکمیل‌شده (جداگانه برای هر مراجع؛ گیت توقف)
```sql
-- [چکش — SELECT فقط خواندنی]  (A) yehja_categories.id
SELECT c.relname AS table_name, a.attname AS column_name,
       i.indexrelid::regclass AS index_name,
       i.indisunique, i.indisprimary, i.indisvalid, i.indisready, i.indislive,
       (i.indpred IS NULL)          AS no_predicate,
       i.indnkeyatts, i.indnatts,
       (i.indnkeyatts = i.indnatts) AS no_included_columns,
       (a.attnum = ANY (i.indkey))  AS id_in_index,
       pg_get_indexdef(i.indexrelid) AS index_definition
FROM pg_index i
JOIN pg_class c ON c.oid = i.indrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = ANY (i.indkey)
WHERE n.nspname='public' AND c.relname='yehja_categories' AND a.attname='id';
-- (B) yehja_users.id — شکل یکسان؛ فقط c.relname='yehja_users'
```
```sql
-- [چکش — SELECT فقط خواندنی]  (C) Constraintهای PK/Unique برای yehja_categories.id
SELECT conname, contype, convalidated FROM pg_constraint
WHERE conrelid='public.yehja_categories'::regclass AND contype IN ('p','u')
  AND conkey = ARRAY(SELECT attnum FROM pg_attribute
                     WHERE attrelid='public.yehja_categories'::regclass AND attname='id');
-- (D) همان برای yehja_users.id (conrelid='public.yehja_users'::regclass)
```
```sql
-- [چکش — SELECT فقط خواندنی]  (E) تطابق نوع ستون‌ها
SELECT c.relname, format_type(a.atttypid,a.atttypmod) AS type
FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='public' AND ((c.relname='yehja_products' AND a.attname='category_id')
  OR (c.relname='yehja_orders' AND a.attname='user_id')
  OR (c.relname='yehja_categories' AND a.attname='id')
  OR (c.relname='yehja_users' AND a.attname='id')) AND a.attnum>0 AND NOT a.attisdropped;
-- انتظار: هر چهار ردیف type=text
```
**انتظارات واقعی (Prod 2026-12-18):** A/B هرکدام دقیقاً ۱ ردیف با `indisunique=t, indisprimary=t, indisvalid=t, indisready=t, indislive=t, no_predicate=t, no_included_columns=t (=indnkeyatts=indnatts), id_in_index=t`؛ C/D هرکدام pkey؛ E هر چهار `text`. (ثبت‌شده در F13.)
**تشخیص INCLUDE/Covering:** `indnatts > indnkeyatts` ⇒ ستون INCLUDE وجود دارد؛ شرط `no_included_columns=t` عضوی‌بودن `id` در **کلید** را قطعی می‌کند. اگر `no_included_columns=f` باشد ⇒ توقف و ارائهٔ `index_definition` به شما برای قضاوت دستی.
**گیت توقف:** اگر (A/B) بیشتر/کمتر از ۱ ردیف معتبر ندهند، یا هرچکش بولین نَم باشد، یا C/D خالی، یا E ناهمگون ⇒ **هیچ DDL اجرا نمی‌شود.**

### ۳.۲ دستورات M1 `[اجرایی — فقط پس از تأیید شما]`
```sql
ALTER TABLE public.yehja_products
  ADD CONSTRAINT yehja_products_category_id_fkey
  FOREIGN KEY (category_id) REFERENCES public.yehja_categories(id) NOT VALID;
ALTER TABLE public.yehja_orders
  ADD CONSTRAINT yehja_orders_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES public.yehja_users(id) NOT VALID;
```
```sql
-- [اجرایی] ایندکس — خارج از تراکنش؛ جدول کوچک؛ بودن/نبودن قطعی قفل نوشتن صفر
CREATE INDEX CONCURRENTLY IF NOT EXISTS yehja_products_category_id_idx ON public.yehja_products(category_id);
-- Rollback ایندکس (خارج از تراکنش):
DROP INDEX CONCURRENTLY IF EXISTS public.yehja_products_category_id_idx;
```
اگر executor در تراکنش بپیچد ⇒ `CREATE INDEX IF NOT EXISTS` عادی (قفل کوتاه) — قبل از اجرا اعلام می‌شود.
### ۳.۳ Validate
فقط `yehja_products_category_id_fkey` با تأیید شما (یتیم=۰). **`yehja_orders_user_id_fkey` هرگز Validate نمی‌شود مگر شما backfill/حذف سفارش یتیم را صریحاً تأیید کنید.**
چکش یتیم (بدون شناسهٔ ثابت):
```sql
-- [چکش — SELECT فقط خواندنی]
SELECT count(*) FROM yehja_orders o LEFT JOIN yehja_users u ON u.id = o.user_id WHERE u.id IS NULL;
SELECT count(*) FROM yehja_products p LEFT JOIN yehja_categories c ON c.id = p.category_id WHERE c.id IS NULL;
```
### ۳.۴ قفل/مدت/Rollback
ADD CONSTRAINT … NOT VALID ≈ ms (ACCESS EXCLUSIVE کاتالوگی)؛ `CREATE INDEX CONCURRENTLY` بدون قفل نوشتن؛ Validate = SHARE UPDATE EXCLUSIVE (scan).
```sql
-- [اجرایی — Rollback]
ALTER TABLE public.yehja_products DROP CONSTRAINT IF EXISTS yehja_products_category_id_fkey;
ALTER TABLE public.yehja_orders   DROP CONSTRAINT IF EXISTS yehja_orders_user_id_fkey;
DROP INDEX CONCURRENTLY IF EXISTS public.yehja_products_category_id_idx;
```
**تأیید مالک لازم:** بله.

---

## ۴) M2 — CHECK های `NOT VALID` (کامل)

پیش‌چکش (بدون مقدار ثابت؛ همهٔ جدول‌ها):
```sql
-- [چکش — SELECT فقط خواندنی]
SELECT count(*) FILTER (WHERE price < 0) AS neg_products_price FROM public.yehja_products;
SELECT count(*) FILTER (WHERE stock < 0) AS neg_products_stock FROM public.yehja_products;
SELECT count(*) FILTER (WHERE rating < 1 OR rating > 5) AS bad_review_rating FROM public.yehja_reviews;
SELECT count(*) FILTER (WHERE total_amount < 0) AS neg_orders_total FROM public.yehja_orders;
-- انتظار (۲۰۲۶-۱۲-۱۸): 0 · 0 · 0 · 0
```
دستورات (همگی NOT VALID):
```sql
-- [اجرایی — فقط پس از تأیید]
ALTER TABLE public.yehja_products ADD CONSTRAINT yehja_products_price_check CHECK (price >= 0) NOT VALID;
ALTER TABLE public.yehja_products ADD CONSTRAINT yehja_products_stock_check CHECK (stock >= 0) NOT VALID;
ALTER TABLE public.yehja_reviews  ADD CONSTRAINT yehja_reviews_rating_check CHECK (rating BETWEEN 1 AND 5) NOT VALID;
ALTER TABLE public.yehja_orders   ADD CONSTRAINT yehja_orders_total_check   CHECK (total_amount >= 0) NOT VALID;
```
**Validate** فقط با تأیید جداگانهٔ شما برای هر کدام؛ قفل SHARE UPDATE EXCLUSIVE؛ دادهٔ فعلی پاک است.
تست: `pg_constraint` (convalidated=false انتظار می‌رود مگر Validate تأیید شود)؛ INSERT نامعتبر در T باید رد شود.
Rollback:
```sql
-- [اجرایی — Rollback]
ALTER TABLE public.yehja_products DROP CONSTRAINT IF EXISTS yehja_products_price_check;
ALTER TABLE public.yehja_products DROP CONSTRAINT IF EXISTS yehja_products_stock_check;
ALTER TABLE public.yehja_reviews  DROP CONSTRAINT IF EXISTS yehja_reviews_rating_check;
ALTER TABLE public.yehja_orders   DROP CONSTRAINT IF EXISTS yehja_orders_total_check;
```
**تأیید مالک لازم:** بله (DDL + هر Validate).

---

## ۵) M3 — Rate Limiting (کامل؛ اجرایی از اینجا به بعد فقط با تأیید)

### ۵.۱ SQL کامل و اجرایی
```sql
-- [اجرایی — فقط پس از تأیید؛ ابتدا در T]
CREATE TABLE public.yehja_rate_limits (
  key_hash     text PRIMARY KEY,
  window_start timestamptz NOT NULL,
  count        integer NOT NULL CHECK (count >= 0),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX yehja_rate_limits_window_start_idx ON public.yehja_rate_limits(window_start);
ALTER TABLE public.yehja_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.yehja_rate_limits FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.yehja_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
RETURNS TABLE(allowed boolean, remaining integer, retry_after integer, current_count integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_now    timestamptz := now();
  v_cutoff timestamptz := now() - interval '24 hours';
  v_row    public.yehja_rate_limits%ROWTYPE;
BEGIN
  IF p_key IS NULL OR char_length(p_key) < 1 OR char_length(p_key) > 200 OR p_key ~ '[[:cntrl:]]' THEN
    RAISE EXCEPTION 'invalid_rate_limit_param: key';
  END IF;
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 10000 THEN
    RAISE EXCEPTION 'invalid_rate_limit_param: limit';
  END IF;
  IF p_window_seconds IS NULL OR p_window_seconds < 1 OR p_window_seconds > 86400 THEN
    RAISE EXCEPTION 'invalid_rate_limit_param: window_seconds';
  END IF;

  BEGIN  -- پاکسازی فرصت‌طلبانه؛ شکست آن مسیر اصلی را نمی‌شکند
    DELETE FROM public.yehja_rate_limits
    WHERE ctid IN (SELECT ctid FROM public.yehja_rate_limits
                   WHERE window_start < v_cutoff LIMIT 500);
  EXCEPTION WHEN OTHERS THEN NULL; END;

  INSERT INTO public.yehja_rate_limits AS rl (key_hash, window_start, count, updated_at)
  VALUES (p_key, v_now, 1, v_now)
  ON CONFLICT (key_hash) DO UPDATE
    SET window_start = CASE WHEN v_now - rl.window_start >= make_interval(secs => p_window_seconds)
                            THEN v_now ELSE rl.window_start END,
        count        = CASE WHEN v_now - rl.window_start >= make_interval(secs => p_window_seconds)
                            THEN 1 ELSE rl.count + 1 END,
        updated_at   = v_now
  RETURNING rl.* INTO v_row;

  allowed       := v_row.count <= p_limit;
  remaining     := GREATEST(p_limit - v_row.count, 0);
  retry_after   := CASE WHEN v_row.count <= p_limit THEN 0
                        ELSE GREATEST(1, ceil(extract(epoch FROM
                             (v_row.window_start + make_interval(secs => p_window_seconds) - v_now)))::integer) END;
  current_count := v_row.count;
  RETURN NEXT;
END $$;

REVOKE ALL ON FUNCTION public.yehja_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.yehja_rate_limit(text, integer, integer) TO service_role;
```
**یادداشت‌های قطعی:** `pg_catalog` ذاتاً فعال است؛ همهٔ ارجاع‌ها `public.`-qualified؛ بدون شناسهٔ پویا؛ `search_path = ''` یعنی هیچ shadow resolvable نیست.

### ۵.۲ ساخت کلید و هش — HMAC-SHA256 با pepper سروری (پیش‌فرض پیشنهادی)
**بازبینی امنیت حریم خصوصی SHA256 ساده (قطعی):** `sha256(action|profile.id)` در برابر حملهٔ دیکشنری می‌بازد؛ `profile.id` مقادیر قابل‌پیش‌بینی‌اند (`'user-admin'`, `'user-<timestamp>'`). دارندهٔ ‌Backup leak می‌تواند کلید را به user برگرداند؛ تساوی کلیدها بین اکشن‌ها نیز leak می‌شود. SHA256 هش است اما **گمنام‌سازی نیست**.

**طرح پیشنهادی (پیش‌فرض): HMAC-SHA256 با pepper**
```ts
// admin-api (Deno) — pepper فقط از env خوانده می‌شود:
const pepper = Deno.env.get('RATE_LIMIT_PEPPER')   // 32+ بایت تصادفی؛ Supabase Edge Secrets
if (!pepper) throw new Error('RATE_LIMIT_PEPPER missing')  // ⇒ مثل خرابی موتور: fail-closed حساس / fail-open+event کم‌خطر
const principal = profile?.id ? String(profile.id) : (isCron ? 'cron' : '')
const keyHash = await hmacSha256Hex(pepper, `${action}|${principal}`)   // 64 hex حروف کوچک
```

**پیاده‌سازی دقیق `hmacSha256Hex` (همان چیزی که تست می‌کند):**
- ورودی: `key: string` (Pepper) و `message: string`. **هر دو به UTF-8 encode می‌شوند** (`new TextEncoder().encode(...)`) — بدون BOM؛ پیام هرچه هست دقیقاً همین است.
- کلید: `crypto.subtle.importKey('raw', enc(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])`.
- خروجی: `crypto.subtle.sign('HMAC', key, enc(message))` → `Uint8Array(32)` → هگز lowercase ۶۴ کاراکتری.
- هیچ trim/normalize اضافه‌ای روی `message` انجام نمی‌شود (دقیقاً `action + '|' + principal`).
- **Pepper ≥ ۳۲ بایت پیشنهاد می‌شود.**

**تست بردار ثابت (Test Vector — محاسبه‌شده با HMAC-SHA256 استاندارد؛ مستقل از پیاده‌سازی):**
| pepper (فقط تستی) | message | خروجی مورد انتظار |
|---|---|---|
| `pepper-test-0123456789abcdef` | `place_order\|user-TEST` | `c146627644beaf6a16afa56052389df144e6ed3ca7d3d30c4ad9598f59c3b681` |
| `pepper-test-0123456789abcdef` | `coupon_check\|user-42` | `fb301130601ff20574c0346e45f40226ca348100fc55ddefa590b0844cb53227` |
| (مقایسه) SHA256 ساده از `place_order\|user-TEST` | — | `82793ef3d2d63fa5e0115a97385e5d14b3bef59db0dbc5d0e23543c86cb4c925` — **باید با HMAC فرق کند** |

**تست‌های موردنیاز (همه در vitest با pepper ایستای تستی):**
- `tests/deno/rateLimitKey.test.ts` — **بردار ثابت جدول بالا**، **دو pepper متفاوت ⇒ دو کلید متفاوت**، **نبود pepper ⇒ throw**؛ regex `/^[0-9a-f]{64}$/`؛ عدم حاوی raw PII.
- vitest با mock rest layer: `captureRpcParam('place_order', …)` ⇒ دقیقاً خروجی مورد انتظار؛ `JSON.stringify(capturedBody)` نباید شماره/ایمیل داشته باشد؛ لاگ‌ها pepper ندارند.
```sql
-- [چکش — SELECT فقط خواندنی] روی T بعد از تست‌ها:
SELECT count(*) FROM public.yehja_rate_limits WHERE key_hash !~ '^[0-9a-f]{64}$';   -- 0
```
تست‌های concurrency (دقیقاً ۱۰ allowed / ۹۹۰ rejected از ۱۰۰۰ درخواست)، fail-closed زیر خرابی DB، fail-open هنگام شکست INSERT رویداد و تست‌های PR-KS بدون تغییر باقی می‌مانند.

**رفتار درخواست‌های عمومی (Zone بدون احراز، `principal` خالی) — صریحاً تعریف و منوط به تصمیم شما:**
- **گزینهٔ A (پیش‌فرض پیشنهادی): bypass کامل** — Zone عمومی (`health, store_info, reviews_list_public`) محدودیت نمی‌شود (خواندنی؛ هیچ Side-Effect).
- **گزینهٔ B: global bucket** — برای هر action عمومی یک کلید ثابت `HMAC(pepper, 'public|<action>')` با حد پیشنهاد ۶۰/دقیقه (مثلاً `store_info`)؛ عیب: یک مصرف‌کنندهٔ پرتعداد همه را محدود می‌کند (سرزنش‌گریِ global).
- **هرگز** per-IP با `x-forwarded-for` / `x-real-ip` / `Forwarded` — حتی «پشت nginx خودمان»، مگر اینکه IP در همان لایهٔ trusted edge وریفتای شده باشد؛ آن‌هم فقط مکمل best-effort با HMAC همان‌جا و **هرگز برای تصمیم امنیتی**؛ خارج از این فاز.
**تا تصمیم شما: گزینهٔ A اعمال می‌شود (بدون محدودیت در Zone عمومی).**
### ۵.۲-الف چرخش pepper — اثر، ترتیب اجرای امن و Stop Condition (v5.5)

**اثر (قطعی):** کلیدهای HMAC ذخیره‌شده در `yehja_rate_limits` بی‌معنا می‌شوند (هرگز با seed جدید match نمی‌شوند) ⇒ تمام پنجره‌های شمارش **از صفر** شروع می‌شوند؛ ردیف‌های قدیمی با TTL همان window منقضی می‌شوند (حداکثر 86400)؛ بازیابی عمداً ناممکن است (کلیدها یک‌طرفه).
**محدودیت هم‌زمانی (مهم — رای به نفع Safety):** تا وقتی **نسخهٔ قدیمی و جدید edge هم‌زمان در حال پاسخ باشند**، هر کدام با pepper خودش bucket را می‌سنجد/می‌نویسد ⇒ برای درخواست حساس، سقف مؤثر موقتاً **دو برابر** می‌شود و یک principal می‌تواند از هر دو عبور کند. **اگر هماهنگ‌سازی امن (atomic deploy + انتظار drain) از بیرون قابل تأیید نباشد، M3 تا تعیین «پنجرهٔ نگهداری» متوقف می‌ماند.**
**روش dual-pepper در v5.5 حذف شد** (نقض همان محدودیت: دو pepper هم‌زمان برای درخواست‌های حساس فعال‌اند). تنها مسیر پذیرفته‌شده = ترتیب اجباری زیر.
**SHA-256 ساده به‌عنوان Fallback — حذف قطعی:** رد pepper ⇒ **توقف M3** (نه فعال‌سازی SHA256)؛ هر ارجاع قبلی به «پذیرش SHA256 با ثبت ریسک» باطل است.
**ترتیب اجباری (هر گام با تأیید شما؛ اجرا فقط T مگر با تأیید جداگانهٔ Prod):**
1. **پیش‌چکش هماهنگی:** تأیید atomic deploy برای Supabase edge (ایزوله‌سازی نسخهٔ جدید + drain
   شدن نمونه‌های قدیمی؛ از بیرون با health/version marker یا لاگ edge بررسی می‌شود) + تعیین **«پنجرهٔ نگهداری»** (مثلاً ۱۰ دقیقهٔ کم‌ترافیک؛ `abandoned_cart_run` در آن پنجره یا غیرفعال یا صراحتاً پذیرفته‌شده). **هر عدم تأیید ⇒ توقف M3؛ هیچ قدمی جلوتر نمی‌رود.**
2. تغییر Secret `RATE_LIMIT_PEPPER` به مقدار جدید (≥۳۲ بایت؛ `openssl rand -hex 32`).
3. انتشار نسخهٔ کد (همان خط لولهٔ M3؛ ابتدا T). نمونه‌های قدیمی **drain** می‌شوند (درخواست‌های در حال اجرا تمام می‌شوند؛ لاگ edge بدون hit جدید با pepper قدیم است؛ health marker نسخهٔ جدید را نشان می‌دهد).
4. **فقط پس از drain کامل**: Reset کنترل‌شدهٔ bucketها — در T بخشی از گیت M3 (`DELETE FROM public.yehja_rate_limits;`)؛ **هرگز روی Production بدون مجوز مستقل شما**؛ و پیشنهاد این سند: **هرگز** (TTL طبیعی کافی است؛ پاکسازی Prod فقط در صورت الزام و با تأیید جداگانه).
5. راستی‌آزمایی در T: درخواست حساس با principal ثابت ⇒ شمارنده از ۱؛ تست concurrency (۱۰۰۰/۱۰/۹۹۰) با pepper جدید سبز؛ pepper قدیم هیچ کلیدی نمی‌سازد (unit؛ §۵.۶-۱۷).
**هرگز** هیچ‌کدام از pepperها (قدیم/جدید) در لاگ، details رویداد یا خروجی تست قرار نمی‌گیرند؛ تنها `key=hmac-sha256:prefix16hex` مجاز است (grep اجباری در PR + تست §۵.۶-۱۶).
**تست‌های چرخش (§۵.۶-۱۶/۱۷؛ فقط T):** (۱۶) پس از تعویض در T، تمام تست‌های §۵.۶ از صفر سبز می‌شوند؛ لاگ تست فاقد pepper است (assert روی خروجی). (۱۷) کلید ساخته‌شده با pepper قدیم پس از rotation هرگز با DB match نمی‌کند (unit؛ بدون DB). به‌علاوه: **تست drain** — هیچ درخواست حساسی در پنجرهٔ قبل از drain با pepper جدید پاسخ موفق نمی‌گیرد (log assertion).
**اصل عدم تغییر Production حفظ می‌شود:** هیچ `DELETE`/`UPDATE`/`DROP`ی روی Prod بدون مجوز مستقل؛ و این سند مجوز هیچ‌کدام از مراحل بالا نیست.

### ۵.۳ حدود پیش‌فرض و assistant_plan (Owner-only — بدون تغییر مجوز)
Fail-open + event: `place_order` 10/دقیقه · `coupon_check` 30/دقیقه · `cart_sync` 60/دقیقه · `cart_clear` 60/دقیقه · `review_submit` 5/10 دقیقه · `review_photo_upload` 10/10 دقیقه · `profile_update` 20/دقیقه · `profile_sync_phone` 5/10 دقیقه · `my_orders` 120/دقیقه · `cart_my` 120/دقیقه · `profile_get` 120/دقیقه · `settings_patch` 30/ساعت · `misc_set` 30/ساعت · `email_broadcast_count` 30/ساعت · پیش‌فرض عمومی 120/دقیقه.
**Fail-closed (خطای موتور ⇒ 503/429):** `secrets_list|update|clear` 10/ساعت · تمام `team_*` 10/ساعت · `email_send` 30/ساعت · `email_broadcast` **1/ساعت** · `cart_remind` 10/ساعت · `abandoned_cart_run` 5/ساعت.
**`assistant_plan` (Owner-only):** سقف **۱۰/ساعت** + سقف روزانهٔ مستقل **۳۰/روز** (namespace جدا `assistant_plan|daily` با window=86400) — هر دو باید سبز باشند؛ ورودی ≤۱۵۰۰ کاراکتر + history ≤۸ (همون فعلی)؛ ≤۳ دور LLM/درخواست ⇒ حداکثر **۹۰ فراخوانی LLM در روز**. **این سقف هزینه نیست — فقط تعداد درخواست است.** هزینهٔ واقعی با موارد زیر محدود **نیست**: (۱) در کد فعلی `max_tokens` وجود ندارد (یافتهٔ قطعی)، (۲) قیمت چابکان عمومی/معلوم نیست، (۳) اندازهٔ خروجی مدل و قیمت واحد آن را نمی‌دانیم. بنابراین **هیچ «سقف قطعی روزانه»ای برای دلار وجود ندارد** — تنها باند عملی، محدودیت‌های ورودی + سقف تعداد + (در آینده با تأیید شما) `max_tokens` و usage-logging است. پیشنهاد تغییر کد (`max_tokens` + ثبت `prompt_tokens/completion_tokens` با `event_type='ai_token_usage'` بدون متن پرامپت) **هر دو نیازمند تأیید مستقل شما هستند** و در هیچ PR بدون آن انجام نمی‌شوند.
**`rateLimitDisabled` (kill-switch):** Owner-only واقعی با چک hardcoded کلید در `misc_set`: `if (key === 'rateLimitDisabled' && !isOwner) return 403` — خارج از `PERM_ACTIONS`/`can()`؛ تغییرات flag در `yehja_security_events` ثبت می‌شود. **تا ادغام PR-KS، kill-switch فعال تلقی نمی‌شود.**

### ۵.۴ PR-KS — گیت مستقل (ابتدا T؛ Production فقط با تأیید مستقل شما)
استقرار: PR جداگانه → ابتدا روی T → تست‌ها: **Owner ⇒ ۲۰۰ + flip + ثبت `security_events`** · **Admin با perm content ⇒ 403** · **Seller ⇒ 403** · **Customer ⇒ 403** · پس از روشن‌کردن، محدودکننده برای همه bypass + kill-switch در گزارش‌ها دیده می‌شود · برگرداندن flag بدون DDL.
### ۵.۵ ACL واقعی پس از migration (چکش موانع) — `[چکش — SELECT فقط خواندنی]`
```sql
SELECT proowner::regrole AS fn_owner, prosecdef, proconfig, proacl FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname='public' AND p.proname='yehja_rate_limit';
-- انتظار: fn_owner=postgres · prosecdef=t · proconfig شامل search_path='' · proacl={postgres=X/postgres,service_role=X/postgres}
SELECT relname, relrowsecurity, relacl FROM pg_class
WHERE relnamespace='public'::regnamespace AND relname='yehja_rate_limits';   -- انتظار: t · relacl فقط postgres/NULL
SELECT has_function_privilege('anon','public.yehja_rate_limit(text,integer,integer)','execute'),
       has_function_privilege('authenticated','public.yehja_rate_limit(text,integer,integer)','execute'),
       has_function_privilege('service_role','public.yehja_rate_limit(text,integer,integer)','execute');  -- f · f · t
SELECT has_table_privilege('anon','public.yehja_rate_limits','select'),
       has_table_privilege('authenticated','public.yehja_rate_limits','select');                          -- f · f
SELECT n.nspname, n.nspowner::regrole AS schema_owner FROM pg_namespace n WHERE n.nspname='public';        -- postgres
SELECT has_schema_privilege('anon','public','CREATE'), has_schema_privilege('authenticated','public','CREATE'); -- f · f
```
**گیت توقف:** اگر schema owner ≠ postgres یا anon/authenticated مجوز CREATE داشتند ⇒ **M3 متوقف می‌شود**؛ اصلاح فقط با تأیید شما (تغییر مستقل).
**تست مستقیم نقش‌ها در T — دو تست جدا:**
- **RPC:** `POST <t>/rest/v1/rpc/yehja_rate_limit` با anon ⇒ خطای مجوز (401/403/permission denied)؛ با authenticated ⇒ خطای مجوز؛ با service_role ⇒ موفق.
- **REST جدول:** `GET <t>/rest/v1/yehja_rate_limits` با anon ⇒ **خطای مجوز (401/403/permission denied) — نه پاسخ ۲۰۰ با صفر ردیف** (SELECT داده نشده)؛ با authenticated ⇒ خطای مجوز؛ با service_role ⇒ ۲۰۰.

### ۵.۶ تست‌های همزمانی/پاکسازی/fail-*/kill-switch (T؛ هرگز Prod)
1. **Exact-count:** ۱۰۰۰ فراخوانی (۲۰ اتصال × ۵۰) با limit=10/window=60 ⇒ **دقیقاً ۱۰× allowed=true و ۹۹۰× false**؛ `current_count` در پاسخ ۱۰۰۰ام = ۱۰۰۰.
2. **Window rollover:** پس از ۶۱ ثانیه ⇒ count=1.
3. **Rollover همزمان:** دو اتصال همزمان در لحظهٔ پایان پنجره ⇒ بدون استثنای unhandled.
4. **پارامتر نامعتبر** ×۵ ⇒ EXCEPTION: `('',10,60)`, `('k',0,60)`, `('k',10001,60)`, `('k',10,0)`, `('k',10,86401)`.
5. **ACL:** anon/authenticated ⇒ denied؛ service_role ⇒ OK (§۵.۵).
6. **RLS + REVOKE:** هر read جدول از anon/authenticated ⇒ **خطای مجوز** (نه ۲۰۰ خالی).
7. **پاکسازی:** ۶۰۰ ردیف قدیمی + ۱ فراخوانی ⇒ ≤۵۰۰ حذف؛ RPC با ردیف‌های منقضی بدون خطا (بلوک EXCEPTION تو در تو).
8. **fail-open هنگام شکست INSERT رویداد:** Mock که `yehja_security_events` را fail می‌کند ⇒ درخواست اصلی موفق؛ فقط `console.warn`.
9. **kill-switch PR-KS:** آزمون‌های §۵.۴.
10. **fail-closed زیر خرابی DB — لایهٔ vitest:** fetch-mock (RPC ⇒ 500/throw) ⇒ حساس ⇒ `503` + provider mockها **صدا زده نمی‌شوند**.
11. **fail-closed زیر خرابی DB — لایهٔ T:** `DROP FUNCTION public.yehja_rate_limit;` (مجاز چون T دورریختنی است) ⇒ درخواست حساس ⇒ 5xx + صفر Side-Effect ⇒ بازسازی تابع از فایل migration در همان نشست تست.
12. **pepper ست نشده:** `RATE_LIMIT_PEPPER` حذف می‌شود ⇒ درخواست حساس ⇒ رفتار fail-closed (`503`، صفر Side-Effect)؛ درخواست کم‌خطر ⇒ عبور + `rate_limit_fail_open` ثبت شد.
13. **اثبات HMAC:** با pepper ایستای تستی، p_key دقیقاً برابر `HMAC_SHA256(pepper, 'place_order|user-TEST')` است؛ با pepper دیگر (چرخش) ⇒ کلید متفاوت (accept/reject طبق «پنجرهٔ نگهداری» تأییدشده + drain کامل نمونه‌های قدیم (§۵.۲-الف)).
14. **دو pepper متفاوت ⇒ دو کلید متفاوت** + **pepper ست‌نشده ⇒ fail-closed برای حساس‌ها** (تست ۱۲).
15. **Test Vector ثابت:** خروجی پیاده‌سازی با جدول §۵.۲ برابر است (بردار استاندارد؛ مستقل از پیاده‌سازی).
16. **Rotation — از صفر:** پس از تعویض pepper در T، تمام تست‌های این بخش از صفر سبز می‌شوند؛ لاگ فاقد pepper است.
17. **Rotation — pepper قدیم مردود:** کلید ساخته‌شده با pepper قدیم پس از rotation هرگز match نمی‌کند (unit؛ بدون DB).

### ۵.۷ Fail-open monitoring — تشخیص spike
ثبت دوگانه: (۱) درج `yehja_security_events(event_type='rate_limit_fail_open', severity='medium', details='action=… key=hmac-sha256:prefix16hex')` در try/catch — شکست آن مسیر اصلی را **هرگز** مختل نمی‌کند؛ (۲) `console.warn` ساخت‌یافته (لاگ edge)، حتی اگر درج شکست بخورد.
```sql
-- [چکش — SELECT فقط خواندنی]
SELECT date_trunc('hour', created_at) AS h, count(*)
FROM public.yehja_security_events
WHERE event_type='rate_limit_fail_open' AND created_at > now() - interval '24 hours'
GROUP BY 1 ORDER BY 1 DESC;
```
قاعدهٔ هشدار پیشنهادی: ≥۵ رویداد در ساعت اخیر یا ×3 میانگین ۷ روزه ⇒ severity=high (بررسی برنامه‌ریزی‌شدهٔ روزانه با pg_cron یا بازبینی دستی پنل `security_events_list`). کانال دوم (ایمیل/وب‌هوک) فقط با تصمیم شما.
**Rollback M3:** `DROP FUNCTION public.yehja_rate_limit(text,integer,integer); DROP TABLE public.yehja_rate_limits;` (بدون دادهٔ واقعی) یا kill-switch نشده/برگشت flag؛ در T حذف اشیا آزاد است.
**تأیید مالک لازم:** بله — همهٔ حدود، fail-closed، سقف روزانهٔ assistant_plan، PR-KS، grants، اجرا در T و سپس Prod.

---

## ۵ب) M4 — محدودیت bucket `review-photos` (بخش اختصاصی؛ **v5.11 FIX 27: M4-A خارج از دامنهٔ اجرایی این فاز است مگر با تأیید صریح شما به‌عنوان استثنای M4-A-EXC**)

**v5.11 (FIX 27) — حل تناقض سیاست Production با M4-A — تصمیم صریح و قابل‌اجرا:** اصل «صفر DROP/UPDATE/DELETE روی Production» در این سند **بدون هیچ استثنای ضمنی باقی ماند**؛ بنابراین **M4-A (`UPDATE storage.buckets`) در این فاز جزو اقدامات اجرایی نیست** و از ترتیب گیت‌های اجرایی کنار گذاشته شد. تنها مسیر قانونی باقی‌مانده، «استثنای M4-A-EXC» است که همگی باید با هم باشند: (۱) تأیید صریح و کتبی شما که این تغییر پیکربندی Storage یک «استثنای مستقل و محدود» است؛ (۲) گیت مستقل در §۱۷ به‌نام **M4-A-EXC** (مستقل از H1/M4-B/PR-KS)؛ (۳) Snapshot دقیق مقادیر فعلی (`public, file_size_limit, allowed_mime_types`) با امضای شما پیش از هر تغییر؛ (۴) دستور اجرایی فقط با `UPDATE 1` و بررسی پس از اجرا؛ (۵) Rollback دقیقاً به مقادیر Snapshot (نه مقدار ثابت)؛ (۶) ثبت در گزارش نهایی به‌عنوان «استثنای تأییدشده». **بدون این تأیید، M4-A اجرا نمی‌شود، «تأییدشده» تلقی نمی‌شود و هیچ بخشی از این سند به آن مجوز ضمنی نمی‌دهد. M4-B (تغییر کد edge) همچنان گیت کد مستقل خود را دارد و از این استثنا بی‌ارتباط است.**

**تفکیک کامل «وضعیت فعلی» و «هدف» (v5.5) — این دو هرگز با هم اشتباه گرفته نمی‌شوند:**
- **وضعیت فعلی (خوانده‌شده در Prod — ۲۰۲۶-۱۲-۱۸؛ فقط خواندنی):** bucket `review-photos` عمومی (`public=true`) است؛ `file_size_limit = NULL`؛ `allowed_mime_types = NULL`. تنها کنترل موجود: کد `review_photo_upload` در edge که دستی `Content-Type` **اعلام‌شده** و size ≤۲MB را بررسی می‌کند. **هیچ بررسی امضای فایل (magic bytes) در کد فعلی وجود ندارد** و خود bucket MIME را اجبار نمی‌کند.
- **M4-A — تغییر Storage (Bucket) — v5.11 FIX 27: این بخش «استثنای پیشنهادی» است، نه اقدام اجرایی این فاز:** `file_size_limit=2097152` + `allowed_mime_types=['image/jpeg','image/png','image/webp']` روی bucket — لایهٔ دوم (defense-in-depth). **هیچ تغییر کد ندارد؛ هیچ تست وابسته به محتوا/امضای فایل در M4-A قرار نمی‌گیرد** (۰-بایت/PDF-جعلی/فایل خراب همه منوط به M4-B هستند).
- **M4-B — تغییر مستقل کد Edge (فقط با تأیید جداگانهٔ شما):** افزودن **بررسی File Signature (magic bytes)** در `review_photo_upload` پیش از آپلود: JPEG `FF D8 FF` · PNG `89 50 4E 47 0D 0A 1A 0A` · WebP `RIFF…WEBP`. عدم تطابق ⇒ `415 Unsupported Media Type` (یا 400 طبق قرارداد جاری؛ انتخاب نهایی با شما) و هیچ فایلی به storage نمی‌رسد. **M4-B یک گیت کد مستقل است و به‌تنهایی مجوز Deploy نمی‌دهد** (گیت Deploy/PR-KS جدا). تست‌های magic-byte (مثبت/منفی/۰-بایت/فایل خراب) **فقط** در ماتریس M4-B تعریف و اجرا می‌شوند.
- **«بررسی امضا» تضمین کامل امنیت فایل نیست:** فقط جلوی type confusion ساده را می‌گیرد (مثلاً PDF که با نام `x.jpg` و MIME `image/jpeg` آپلود می‌شود از M4-B رد می‌شود). پلی‌گلات‌ها یا تصویر با preamble معتبر را متوقف نمی‌کند. **این لایهٔ کمکی است؛ مرز امنیتی نیست** و هرگز به‌عنوان «امنیت کامل فایل» معرفی نمی‌شود.
- **اگر M4-B تأیید نشود:** مورد «PDF با MIME جعلی» دیگر «پذیرفته‌شده» نیست؛ به‌عنوان **شکاف شناخته‌شدهٔ ثبت‌شده** در `PHASE_01_SECURITY.md` ثبت و با تصمیم شما پذیرفته می‌شود.

**پیش‌چکش (قبل از هر چیز؛ برای هر دو M4-A/M4-B) `[چکش — SELECT]`**
```sql
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets WHERE id = 'review-photos';
-- انتظار (خوانده‌شده در ۲۰۲۶-۱۲-۱۸): public=true · file_size_limit=NULL · allowed_mime_types=NULL
-- خروجی این SELECT به‌عنوان Snapshot مقادیر فعلی ضمیمهٔ گزارش M4 می‌شود.
-- Rollback دقیقاً به همین مقادیر بازمی‌گردد (نه به NULL ثابت).
```
**هدف + دلیل**
- M4-A: `file_size_limit = 2097152` (۲ میبی‌بایت = ۲×۱۰۲۴×۱۰۲۴) و `allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp']`.
- دلیل: (۱) edge هم‌اکنون همین محدودیت‌ها را اعمال می‌کند ⇒ لایهٔ دوم؛ (۲) `image/gif` بی‌فایده برای دیدگاه؛ `image/svg+xml` بردار اسکریپت — حذف؛ (۳) ۲MB هم‌راستا با سقف فعلی آپلود دیدگاه.
- محدودیت صریح: bucket فقط `Content-Type` **اعلام‌شده** و size را اعمال می‌کند؛ تا M4-B تأیید نشود **magic-byte بررسی نمی‌شود** (شکاف صراحتاً ثبت‌شده است).

**تست — فقط در T (هرگز Prod) — v5.6 تفکیک شده به M4-A (bucket) و M4-B (edge signature) (v5.6 FIX 04):**
**(الف) M4-A — فقط Bucket (هیچ کد؛ Content-Type اعلام‌شده و size را می‌سنجد):**
1. bucket موقت `review-photos-test` با محدودیت‌های M4-A ساخته می‌شود (دورریختنی).
2. ماتریس با service key T: jpeg ≤۲MB ⇒ ۲۰۱ · png دقیقاً ۲MB (2097152) ⇒ ۲۰۱ · **+۱ بایت از ۲MB ⇒ رد (4xx/413)** · gif ⇒ رد (Content-Type غیرمجاز) · svg ⇒ رد (Content-Type غیرمجاز) · content-type اعلام‌شدهٔ غیرمجاز (مثلاً `application/pdf`) ⇒ رد.
3. **این موارد دربارهٔ محتوای فایل سکوت می‌کنند:** bucket هیچ بایتی را نمی‌خواند؛ فایلی با بایت‌های PDF و Content-Type `image/jpeg` از M4-A عبور می‌کند — این شکاف صراحتاً ثبت‌شده است.
**(ب) M4-B — فقط Edge (تغییر کد `review_photo_upload`؛ منوط به تأیید جداگانهٔ شما):**
4. مثبت (واقعی): JPEG معتبر (`FF D8 FF`) ⇒ ۲۰۱ · PNG معتبر (`89 50 4E 47 0D 0A 1A 0A`) ⇒ ۲۰۱ · WebP معتبر (`RIFF` + `WEBP` در بایت ۸) ⇒ ۲۰۱.
5. منفی (اجباری): **PDF با MIME `image/jpeg` ⇒ 415/400** (امضا `FF D8 FF` نیست) · **فایل ۰ بایت ⇒ 415/400** (هیچ امضایی ندارد — این تست فقط در M4-B معتبر است و عمداً از ماتریس M4-A حذف شده است) · **فایل خراب/نامکمل** (JPEG/PNG/WebP با سر‌صفحهٔ درست ولی بدنهٔ ناقص/کات‌شده) ⇒ **415/400** طبق منطق پیاده‌سازی (decode شکست می‌خورد؛ اگر پیاده‌سازی فقط امضا را چک کند، تست «ناقص بودن» محدودیتِ همان‌پیاده‌سازی را ثبت می‌کند — نه موفقیتِ امنیت کامل) · WebP با `RIFF` ولی بدون `WEBP` در offset 8 ⇒ رد.
6. **decode واقعی تصویر (مثلاً `createImageBitmap`/dekoder واقعی) از «چک امضا» جداست:** اگر بخواهید M4-B شامل decode کامل هم بشود، آن یک **تأیید کد ثانویه** است؛ «امضای معتبر» ≠ «تصویر قابل‌دیکد و سالم»؛ هیچ‌کدام امنیت کامل فایل را تضمین نمی‌کند (پلی‌گلات‌ها/preamble معتبر/چیزی که decode می‌شود ولی مخرب است خارج از این دو لایه‌اند).
7. مسیر edge تست می‌شود با همان ماتریس مثبت/منفی (4–6). اگر M4-B تأیید/پیاده **نشود**: موارد (4–6) **اجرا نمی‌شوند**؛ **۰-بایت/PDF-جعلی/فایل خراب از M4-A عبور می‌کنند و این شکاف در `PHASE_01_SECURITY.md` ثبت می‌شود** — هرگز به‌عنوان «پوشش کامل» گزارش نمی‌شود.
8. **حذف فایل‌های تست + حذف bucket تست — الزامی.**
9. هیچ تستی روی Prod نوشته/خوانده نمی‌شود.

**دستور اجرا M4-A — `[TEMPLATE — فقط در صورت تأیید صریح مالک به‌عنوان M4-A-EXC (FIX 27)؛ در حالت عادی هرگز اجرا نمی‌شود]`** — پیش‌شرط‌های اجباری و غیرقابل‌صرف‌نظر:
1. پیش‌چکش بالا دوباره اجرا و خروجی آن **با Snapshot ثبت‌شدهٔ تأیید** مقایسه می‌شود؛ هر اختلاف ⇒ توقف.
2. UPDATE اجرا می‌شود و **خروجی باید دقیقاً `UPDATE 1` باشد** (یک ردیف — همان review-photos)؛ `UPDATE 0` یا بیشتر ⇒ توقف و گزارش؛ هیچ اقدام بعدی.
3. پس از اجرا: `SELECT … WHERE id='review-photos'` ⇒ مقادیر دقیقاً 2097152 و آرایهٔ مورد نظر.
```sql
UPDATE storage.buckets
SET file_size_limit = 2097152,
    allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp']
WHERE id = 'review-photos';
```
**Rollback M4-A — `[TEMPLATE — اجرا فقط در صورت تأیید M4-A-EXC؛ مقادیر از پیش‌چکش ثبت‌شده می‌آیند، هرگز از روی حدس]`** (دقیقاً مقادیر واقعی ثبت‌شده در پیش‌چکش — نه مقدار ثابت):
```sql
UPDATE storage.buckets
SET file_size_limit = <PRIOR_file_size_limit>,
    allowed_mime_types = <PRIOR_allowed_mime_types>
WHERE id = 'review-photos';
-- <PRIOR_file_size_limit> و <PRIOR_allowed_mime_types> دقیقاً همان مقادیری‌اند که در پیش‌چکش ثبت شد (امروز: NULL و NULL)؛ اجرا فقط پس از تأیید M4-A-EXC
```
**تأیید مالک لازم:** (۱) **M4-A**: فقط به‌عنوان استثنای صریح **M4-A-EXC** (Snapshot + دستور Prod + Rollback + گیت §۱۷ ردیف 9) — وگرنه ممنوع و خارج از دامنه؛ (۲) **M4-B**: تصمیم مستقل دربارهٔ افزودن signature check در edge (تغییر کد + تست T) یا پذیرش شکاف به‌عنوان ثبت‌شده.

## ۶) ماژولارسازی admin-api (کامل)

ساختار نهایی پوشه‌ها (یکتا و بدون ابهام؛ هیچ فایل دیگری اضافه/جابجا نمی‌شود):
```
supabase/functions/admin-api/
  index.ts             # فقط dispatch + OPTIONS/CORS؛ هیچ منطق دامنه
  lib/http.ts          # corsFor, jsonWith, OPTIONS
  lib/rest.ts          # rest() روی PostgREST (service_role)
  lib/auth.ts          # authenticate(), pub(), blocked, findProfile
  lib/hmac.ts          # hmacSha256Hex (pepper ← Deno.env)
  lib/coupon.ts        # couponQuote
  modules/public.ts    # health, store_info, reviews_list_public, abandoned_cart_run
  modules/customer.ts  # اکشن‌های auth/مشتری طبق پیوست الف ردیف‌های ۵ تا ۱۷
  modules/staff-orders.ts
  modules/staff-team.ts
  modules/staff-secrets.ts
```
قرارداد **دست‌نخورده** (نام اکشن، متد، payload، shape پاسخ، کدها 200/400/401/403/404/409/500/502، هدرهای CORS)؛ dispatch هر ۶۱ اکشن را نگه می‌دارد.
**ترتیب انتقال (هر کدام تغییر مستقل با گیت):**
1. `modules/public.ts`: `health`, `store_info`, `reviews_list_public`, `abandoned_cart_run`
2. `modules/customer.ts`: `email_welcome`, `email_order_received`, `review_photo_upload`, `review_submit`, `cart_sync`, `cart_clear`, `cart_my`, `profile_get`, `profile_update`, `profile_sync_phone`, `my_orders`, `place_order`, `coupon_check`
3. `modules/staff-orders.ts`: `stats`, `orders`, `update_order`, `update_order_data`, `products`, `update_product`, `product_save`, `product_delete`, `carts_abandoned_list`, `cart_remind`, `conversion_funnel`, `categories_list`, `category_save`, `category_toggle`, `coupons_list`, `coupon_save`, `coupon_toggle`, `coupon_delete`, `reviews_list`, `review_set_status`, `review_delete`
4. `modules/staff-team.ts`: `team_list`, `team_create`, `team_update`, `team_set_blocked`, `team_set_role`, `team_reset_password`, `team_update_permissions`, `misc_get`, `misc_set`, `settings_get`, `settings_patch`, `audit_logs_list`, `sms_logs_list`, `security_events_list`, `email_status`, `email_broadcast_count`, `email_logs_list`, `email_send`, `email_broadcast`, `assistant_plan`
5. `modules/staff-secrets.ts`: `secrets_list`, `secrets_update`, `secrets_clear`
**گیت بعد از هر انتقال:** `deno check` برای همهٔ فایلها (بدون `--no-check`) + پوشش dispatch تستی (vitest) — **رفتار هر Zone مستقل تست می‌شود، نه «۶۱ اکشن guest→401»:** ۴ اکشن **public** (`health`/`store_info`/`reviews_list_public`/`abandoned_cart_run`) هرگز 401 فرض نمی‌شوند (abandoned_cart_run فقط با `x-cron-secret` معتبر ⇒ 200 وگرنه 403)؛ ۱۳ اکشن **auth**: guest ⇒ 401 اجباری؛ ۳۲ اکشن **staff**: guest ⇒ 401 / مشتری یا بدون perm ⇒ 403 / با perm ⇒ 200؛ ۱۲ اکشن **staff-owner**: guest ⇒ 401 / غیر-owner ⇒ 403 / owner ⇒ 200؛ هر ۶۱ اکشن: مشتری + staff-بدون-perm + مسیر موفق خودش (ردیف‌های REGR پیوست ب)؛ روش/متد اشتباه ⇒ 404؛ `blocked` ⇒ 403. **هیچ اکشنی حذف/ادغام/rename نمی‌شود؛ قرارداد معنایی بدون تغییر است.** نمونه‌های دقیق `update_product`: guest ⇒ 401 · customer ⇒ 403 · seller (perm products) + mock rest ⇒ 200 · بدون `id` ⇒ 400 · بلاک‌شده ⇒ 403. + `node scripts/contract-check.mjs` (probeهای بی‌خطر: health 200 / store_info 200 / reviews_list_public 400 / سفارش بدون توکن 401) + اگر دیپلوی شد (فقط با تأیید شما) smoke: health + store_info + یک probe 401.
**معیارهای پذیرش انتقال orders/team/secrets:** تست‌های dispatch و موجودی بدون تغییر pass؛ صفر تغییر در: پیام‌های خطا، مکان HTTP، ACLهای owner/perm، Compensation موجودی.
Rollback هر ماژول: revert همان PR؛ تفاوتی در دیتابیس نیست.
**تأیید مالک لازم:** قبل از هر merge و هر دیپلوی. **هیچ تغییر رفتاری در موجودی/سفارش/مجوزها مجاز نیست.**

---

## ۷) CI / Vitest / Node / Deno (جزئیات کامل)

### ۷.۱ انتخاب Node — مقایسهٔ واقعی با پروژه (نیازمند Node ≥ 20 برای Vite 5.4)
| خط | وضعیت | شروع | پایان | نتیجهٔ عملی |
|---|---|---|---|---|
| 20 | EOL (۲۰۲۶-۰۴) | — | پایان یافته | ❌ خارج شد |
| 22 (Jod) | Maintenance LTS | 2024-10-29 | EOL **2027-04-30** | ✔ اما پشتیبانی کوتاه‌تر |
| **24 (Krypton)** | Maintenance LTS | 2025-10-28 | EOL **2028-04-30** | ✔ **انتخاب شد** — ~۱۷ ماه پشتیبانی بیشتر از 22؛ پروژه (Vite 5.4 build ساده + esbuild go-binary + rollup بدون native پیچیده) در این خط ۱۴ ماه است پایدار است |
| 26 (Lithium) | Active LTS | 2026-10-28 | EOL 2029-04-30 | جایگزین مستند اگر ارتقا در 2027 خواستید؛ ریسک: خط نوپا با ابزار چندماههٔ فعال؛ برای این پروژه مزیت عملی ندارد |
سازگاری: Vite 5.4 (`^18||>=20`) ✓ · TS 5.6 ✓ · npm 11 ✓ · هیچ native addon حساس (به جز esbuild) ندارد.
**یکسان‌سازی الزامی:** `.nvmrc`=`24` · `package.json → "engines": {"node": ">=24 <25"}` · workflow `node-version: 24`.

### ۷.۲ Vitest (دقیق، با lockfile) — v5.6 اصلاح‌شده (FIX 08)
**بررسی واقعی (۲۰۲۶-۱۲-۱۸، read-only):** `package.json` پروژه **هیچ** devDependency برای `vitest` ندارد؛ `node_modules/vitest` نصب نیست؛ `grep '"vitest"' package-lock.json` خروجی خالی داد ⇒ نسخهٔ واقعیِ قفل‌شده در پروژه **وجود ندارد**. آخرین نسخهٔ registry در این تاریخ `5.1.2` است (`npm view vitest version`)، اما افزودن آن به `package.json`+lockfile **تغییر وابستگی** است، نه بخشی از این پلن.
**وضعیت اجباری:** `NEEDS OWNER/DEPENDENCY VERIFICATION` — قبل از گیت T0، مالک/تیم وابستگی باید یکی را صریحاً تعیین کند: (۱) نصب `vitest@5.1.2 --save-dev --save-exact` (یا نسخهٔ مورد تأیید پس از بررسی changelog) و commit شدن `package.json`+`package-lock.json`، یا (۲) تأیید نسخهٔ دیگری. **تا آن زمان، دستور CI نمی‌تواند `npm run test` را سبز بداند و هیچ ادعای «vitest سبز» ثبت نمی‌شود.** اسکریپت صریح موردنیاز: `"test": "vitest run"`؛ CI فقط `npm ci` → `npm run test`؛ **هیچ `npx` ضمنی برای نصب هیچ چیزی**؛ `npm ci` فقط lockfile را نصب می‌کند.

### ۷.۳ Deno (منبع رسمی بررسی شد؛ pin ثابت) — v5.6: Pin گیت‌ها با Commit SHA کامل (FIX 08)
منبع رسمی: صفحه Releases مخزن `denoland/deno` — **v2.9.9 منتشرشده در 2026-12-09** (آخرین stable)؛ endoflife.date/deno: خط **2.5 LTS پایان‌یافته در 2026-04-30**؛ 2.9 آخرین خط فعال؛ پشتیبانی رسمی تقریباً تا ~اکتبر ۲۰۲۷ (انتقال به Cloudflare). **انتخاب: `v2.9.9` pin‌شده**؛ جهش آگاهانه و همراه با گزارش، نه خودکار.
**`--no-check` حذف شد.** گام‌ها: `deno check supabase/functions/admin-api/index.ts` (و هر ماژول جدید)، `deno check tests/deno/*.ts`، سپس `deno test tests/deno/` (تست خود Type-check دارد). هر خطای تایپی CI را قرمز می‌کند.
workflow تازه `.github/workflows/ci.yml`:
```yaml
name: ci
on: { push: { branches: [main] }, pull_request: {} }
# v5.6 (FIX 08): همهٔ Actionها با Commit SHA کامل pin شده‌اند؛ نسخه در کامنت می‌آید (Dependabot/Renovate می‌خوانند).
# SHAها در ۲۰۲۶-۱۲-۱۸ مستقیماً از مخزن رسمی هر action با git ls-remote resolve شدند (read-only) — نه از حافظه.
jobs:
  frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0
        with: { node-version: 24, cache: npm }
      - run: npm ci
      - run: npm run typecheck      # tsc --noEmit (script در package.json)
      - run: npm run build          # شامل prebuild(gen-sitemap)/postbuild(prerender)
      - run: npm run test           # vitest run — منوط به vitest pin (§۷.۲؛ NEEDS OWNER/DEPENDENCY VERIFICATION)
  edge-functions:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: denoland/setup-deno@22d081ff2d3a40755e97629de92e3bcbfa7cf2ed # v2.0.5
        with: { deno-version: v2.9.9 }
      - run: deno check supabase/functions/admin-api/index.ts
      - run: deno check tests/deno/*.ts
      - run: deno test tests/deno/
```
**قواعد CI (v5.6 FIX 08 — صریح):** (۱) CI **هرگز** deploy نمی‌کند، migrate نمی‌کند، Backup/Restore نمی‌گیرد، به Production وصل نمی‌شود، و هیچ Secret پروداکشن ندارد؛ (۲) `npm ci` فقط lockfile — هیچ نصب پویا؛ (۳) cache فقط npm؛ (۴) vitest تا تعیین نهایی §۷.۲ در حالت `NEEDS OWNER/DEPENDENCY VERIFICATION` است و workflow آن مرحله قرمز/معلق می‌ماند (fail-closed)؛ (۵) هر SHA که در آینده ارتقا می‌یابد باید با `git ls-remote` مخزن رسمی دوباره resolve شود، هرگز از حافظه؛ (۶) هیچ Secret واقعی در CI تنظیم نمی‌شود (نیاز صفر است)؛ (۷) اگر gen-sitemap/prerender شبکه خواستند: env دامی (`SITE_URL=https://example.com`) یا حذفش از CI با تأیید شما؛ اولین گام T0 خواندن این دو اسکریپت است؛ (۸) ایجاد/merge workflow همچنان منوط به تأیید شما (T0) است و اجرای آن روی main تا آن زمان انجام نمی‌شود.
**بدون Secret و بدون Deploy.** اگر `gen-sitemap`/`prerender` شبکه/env خواستند: env دامی (`SITE_URL=https://example.com`) یا حذفش از CI با تأیید شما؛ اولین گام T0 خواندن این دو اسکریپت است.
تست‌های Deno (خالص، بدون شبکه): `tests/deno/rateLimitKey.test.ts` (HMAC واقعی + بردار ثابت §۵.۲ + دو pepper + نبود pepper)، `tests/deno/normalizePhone.test.ts` (ارقام FA/AR/ASCII + +98)، `tests/deno/couponQuote.test.ts` (percent/fixed/cap/expiry/minOrder/audience/maxUsesPerPhone)، `tests/deno/cleanPostal.test.ts`.
تست‌های Vitest: `tests/pricing.test.ts`, `tests/placeOrder.test.ts` (mock rest: dedupe با idempotencyKey؛ total=subtotal−discount+shipping؛ جبران موجودی هنگام شکست RPC؛ صفر ارسال واقعی)، `tests/dispatch.auth.test.ts` (401/403 برای مسیرهای protected)، `tests/mockFetch` (fetch هرجا به شبکه برسد throw می‌کند).
**هیچ تستی Prod را نمی‌خواند/نمی‌نویسد؛ صفر SMS/ایمیل واقعی.**
**تأیید مالک لازم:** merge و اولین اجرا روی main.

---

## ۸) تصاویر محصولات (کامل) — فقط Dry-run تا زمان دریافت فایل‌ها
**قانون:** هیچ UPDATE ای در `data.images[]` یا هیچ ستونی انجام نمی‌شود تا فایل‌های ۵۹۰ تصویر اصلی به شما تحویل نشده.
تنها خروجی‌های مجاز الان: `scripts/images-match.mjs --dry-run` + `IMAGE_MATCH_REPORT.md` (matched/missing/ambiguous، فقط نام فایل/اسلاگ + شمارنده؛ بدون دادهٔ شخصی).
پس از دریافت فایل‌ها: **A:** bucket عمومی `product-images` + بازنویسی URL با `--apply` (پشتیبانی با backup H1 + اسکریپت معکوس `--revert` از گزارش `--apply`؛ rollback قطعی). **B:** پوشه خارج از `dist/` + `location ^~ /images/ { root /var/www/yehja-images; expires 365d; add_header Cache-Control "public, max-age=31536000, immutable"; }` در nginx.** تصمیم A/B از شما.
**تأیید مالک لازم:** برای هر اقدام روی Prod.

## ۹) RPCهای موجودی — صفر تغییر رفتاری (کامل)
| تابع/تریگر | امضا | نوع | Owner/ACL | محل فراخوانی | اثر فعلی |
|---|---|---|---|---|---|
| `yehja_decrement_stock()` | no-arg, `RETURNS trigger`, `SECURITY DEFINER`, `SET search_path=public` | Trigger AFTER INSERT روی `yehja_orders` | postgres؛ proacl=NULL ⇒ EXECUTE عمومی | خودکار پس از INSERT | **No-op** (`items[].id` ≠ `productId`) |
| `yehja_decrement_stock(p_id text, p_qty integer)` | `RETURNS boolean` | RPC | postgres + service_role | admin-api خط ~۱۱۲۲ | **مسیر واقعی کسر**؛ true ⇒ OK؛ false ⇒ 409 + جبران با increment_stock |
| `yehja_increment_stock(p_id text, p_qty integer)` | `RETURNS boolean` | RPC | postgres + service_role | admin-api (Compensation) | بازگردانی موجودی |
| `yehja_bump_coupon(p_code text)` | `RETURNS void` | RPC | postgres + service_role | admin-api (پس از insert موفق؛ best-effort) | `data.usedCount` +1 |
**M5:** مستندسازی در گزارش؛ **هیچ DROP.** **M5b (اختیاری، تأیید کتبی شما):** `REVOKE EXECUTE ON FUNCTION public.yehja_decrement_stock() FROM PUBLIC;` — ایمن (Trigger نیازی به EXECUTE عمومی ندارد).

## ۱۰) misc_get / موارد دیگر (کامل)
`misc_get`: Staff + perm `content`؛ مصرف‌کنندهٔ عمومی ندارد؛ **بدون تغییر**. `dangerouslySetInnerHTML`: **۰ مورد** (grep 2026-12-18) ⇒ هیچ اقدام XSS لازم نیست.

## ۱۱) R0 — قرارداد کامل ۶۱ اکشن API + پوشش تست
**ماتریس کامل:** «پیوست ب) Action Matrix کامل — ۶۱ اکشن» (v5.6 — FIX 05) منبع الزام‌آور تست‌های رگرسیون است (`REGR-01…REGR-61`؛ هیچ اکشن حذف/ادغام نمی‌شود؛ قرارداد معنایی بدون تغییر). 
**روش:** برای هر اکشن پیوست الف: نام · متد · Zone · Gate · فیلدهای ورودی (نام/نوع/سقف از کد: `s(v,max)`/regexها) · shape پاسخ موفق · کدهای خطای مشاهده‌شده · Side-Effectها · Idempotency (فقط `place_order` = idempotencyKey؛ بقیه خیر) · Permission (staff: perm/owner-only) — ثبت در `PHASE_01_CONTRACT.md`؛ سپس `scripts/contract-check.mjs` (هرگز روی Prod؛ فقط T/local؛ probeهای بی‌خطر: health/store_info/reviews_list_public/401).
**جدول پوشش تست برای Side-Effectها (همه با Mock/fixture؛ صفر تماس Prod؛ صفر ارسال واقعی):**
| اکشن | Side-Effect | مرز Mock | پوشش تست |
|---|---|---|---|
| `place_order` | INSERT سفارش + کسر موجودی + bump کوپن + ایمیل/SMS | `rest()` + providerها | پوشش: dedupe با idempotencyKey؛ total=subtotal−discount+shipping؛ جبران increment_stock هنگام شکست کسر |
| `email_welcome` / `email_order_received` | ایمیل (Resend) | client ایمیل | Mock؛ شمارش فراخوانی؛ حد واقعی نفرستد |
| `review_photo_upload` | Storage upload | Storage client | فقط type(jpeg/png/webp)+حجم ≤۲MB عبور می‌کند؛ path عمومی |
| `review_submit` | INSERT review | `rest()` | Mock؛ تأیید فیلدهای rating/title |
| `cart_sync` / `cart_clear` / `cart_my` | نوشتن/خواندن cart | `rest()` | پوشش: اثر روی Mock شمرده می‌شود |
| `profile_update` / `profile_get` / `profile_sync_phone` | نوشتن پروفایل/Auth | `rest()` + Auth client | پوشش: `400` phone خالی؛ `403` بلاک |
| `my_orders` | خواندن سفارش‌های خودش | `rest()` | پوشش: فقط scope خود |
| `coupon_check` | خواندن کوپن + quote | `rest()` | پوشش: clamppercent/fixed/cap/expiry/audience/maxUsesPerPhone؛ صفر bump |
| `update_order` | تغییر status | `rest()` | پوشش: seller فقط processing/shipped/delivered؛ owner هر کدام |
| `update_order_data` | یادداشت/دادهٔ داخلی | `rest()` | پوشش: `400` بدون id |
| `product_save` / `product_delete` / `update_product` | نوشتن/حذف محصول | `rest()` | پوشش: slug regex؛ price≥1000؛ delete=POST(convention موجود) |
| `stats` / `orders` / `products` / `…_list` | خواندن مدیریتی | `rest()` | پوشش: `403` بدون perm |
| `coupon_save`/`coupon_toggle`/`coupon_delete` | نوشتن کوپن | `rest()` | پوشش: regex کد (A-Z0-9_-, 3-32)؛ type ∈ percent/fixed؛ expiry عددی؛ audience=phone ⇒ phones لازم |
| `category_save` / `category_toggle` | نوشتن دسته | `rest()` | پوشش: slug `[a-z0-9-]+` |
| `review_set_status` / `review_delete` | نوشتن review | `rest()` | پوشش: `404` review نامعتبر |
| `misc_set` / `settings_patch` / `misc_get` / `settings_get` | نوشتن content/settings | `rest()` | پوشش: kill-switch owner-only (PR-KS)؛ `403` برای content بدون perm |
| `team_*` (همه) | Auth admin + permissions | Auth client | پوشش: owner-only؛ fixture admin ⇒ 403؛ `team_reset_password` fixture ⇒ فقط Mock Auth |
| `email_send` / `email_broadcast` / `email_broadcast_count` / `email_logs_list` / `email_status` | ارسال/آمار ایمیل | client ایمیل + `rest()` | پوشش: broadcast gated (fail-closed)؛ count فقط خواندنی |
| `cart_remind` | SMS/ایمیل یادآوری | provider پیامک | پوشش: fail-closed حد؛ Mock فراخوانی شمرده شد |
| `abandoned_cart_run` | پردازش سبدهای رهاشده + پیام | `processAbandonedCarts` | پوشش: بدون هدر ⇒ 403؛ secret اشتباه ⇒ 403؛ درست ⇒ Mock 200؛ صفر SMS واقعی |
| `assistant_plan` | LLM + proposed action | `chatJson` | پوشش: owner-only؛ 400 پیام خالی؛ 502 موتور؛ 429 ساعت/روز؛ هیچ پرامپتی در security_events |
| `secrets_*` | خواندن/نوشتن/حذف secret | `rest()` | پوشش: owner-only؛ secretCache invalidation؛ مقدار در log تست چاپ نشود |
| `audit_logs_list` / `sms_logs_list` / `security_events_list` | خواندن لاگ | `rest()` | پوشش: perm logs؛ فقط لیست |
**تأیید مالک لازم:** نوشتن R0 خیر؛ مرجع‌کردن در فازهای بعد بله شما.

---

## ۱۲) جدول کامل قفل/مدت/Rollback (همهٔ بخش‌ها) + مرحله‌های بدون DDL
| بخش | نوع | قفل | مدت | Rollback دقیق | تأیید |
|---|---|---|---|---|---|
| H1 dump/restore | فایل + T | — (خارج از DB Prod) | دقیقه | حذف فایل‌های age + DROP موقت T | مالک |
| §۲.۴/§۳.۱/§۵.۵ | SELECT | ACCESS SHARE | ثانیه | ندارد (خواندنی) | خیر |
| B0 dry-run | DDL موقت | قفل فقط اشیای dryrun | دقیقه | `DROP SCHEMA phase1_dryrun CASCADE` | مالک |
| M1 FK + index | ALTER/CREATE INDEX CONCURRENTLY (خارج از txn) | ms + بدون قفل نوشتن | <۱ دقیقه | §۳.۴ | مالک |
| M2 CHECK | ALTER | ms (NOT VALID)؛ scan برای VALIDATE | <۱ دقیقه | §۴ | مالک |
| M3 rate-limit | CREATE TABLE/FUNCTION + REVOKE/GRANT | ms | <۱ دقیقه | §۵.۷ | مالک |
| PR-KS | کد (misc_set gate) | — | — | revert PR | مالک (مستقل) |
| M4 bucket (§۵ب) | UPDATE storage.buckets | row ms | <۱ ثانیه | بازگشت به **مقادیر ثبت‌شده در پیش‌چکش** (نه NULL ثابت) | مالک (مستقل) |
| M5/M5b | (b: REVOKE) | ms | ثانیه | re-GRANT EXECUTE | مالک (فقط b) |
| CI | فایل‌ها | — | — | revert PR | مالک برای merge |
| D1 images | اسکریپت dry-run | — | دقیقه | ندارد (بدون تغییر Prod) | مالک برای هر apply |
**M6 وجود ندارد (حذف شد).** هیچ rollback داخل DB «بازیابی دادهٔ واقعی» ندارد مگر تصمیم شما روی H1.

**تفاوت T و Production در اجرای هر Migration (صریح):**
| محور | T (دورریختنی) | Production |
|---|---|---|
| حجم داده | نسخهٔ dump (snapshot لحظهٔ backup) | زنده و در حال نوشتن با ترافیک واقعی |
| قفل‌ها | بدون رقابت؛ زمان‌ها فقط تخمین | رقابت واقعی با اپ/workerها؛ صف قفل؛ فشار WAL |
| بار | صفر کاربر | اپلیکیشن + pg_cron + هر job فعال |
| شکست جزئی | پایپ‌لاین متوقف می‌شود | می‌تواند سفارش/کوپن/نوشتن زنده را معطل کند |
| اعتبار تست‌ها | **نتیجهٔ T تضمین قطعی Production نیست** — T اثبات می‌کند *syntax، وجود اشیاء، نوع قفل، معنا* درست است؛ **نه** timing/lock-wait/p99 در Prod | همان |
**قاعده:** هیچ نتیجه‌ای از T به‌عنوان «اثبات قطعی Prod» ثبت نمی‌شود؛ در Prod فقط با: `lock_timeout` پایین (مثلاً `SET lock_timeout='5s'` برای ALTERها)، اجرای در ساعت کم‌ترافیک، نظارت روی `lock wait` و replication lag، و rollback آماده. اگر هر گیت Prod قرمز شد ⇒ توقف + rollback همان بخش + گزارش.
**Caveat تراکنشی:** `CREATE INDEX CONCURRENTLY` تراکنشی نیست؛ پس از شکست می‌تواند `indisvalid=f` بسازد ⇒ چکش و ترمیم:
```sql
-- [چکش — SELECT فقط خواندنی]
SELECT c.relname AS table_name, i.indexrelid::regclass AS idx, i.indisvalid, i.indisready
FROM pg_index i JOIN pg_class c ON c.oid=i.indrelid JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='public' AND c.relname='yehja_products';
-- اگر index جدید indisvalid=f شد ⇒ DROP INDEX CONCURRENTLY "نام همان ایندکس" (با تأیید شما) و ساخت مجدد.
```
**معیار توقف هر Migration (همه حفظ شدند):** B0 fail · Pre-M3 fail · Post-M3 fail · SEC-ROT incomplete · هر خطای DDL · VALIDATE checksum/scan mismatch · قفل‌انتظار > حد توافقی · خطای داده غیرصفر (یتیم/منفی) · تأیید شما در هر گام.

## ۱۳) `src/pages/Admin.tsx` — مرده، بدون import/route؛ حذف = `git rm` در همان PR؛ **بند واحد تصمیم شما.**
## ۱۴) گیت امنیتی SEC-ROT — چرخش Credentialهای افشاشده (Runbook + چک‌لیست؛ **هیچ چرخشی بدون مجوز صریح شما انجام نمی‌شود**)

### ۱۴.۱ وابستگی‌ها و مصرف‌کنندگان هر Credential (مستند — بدون نمایش مقدار)
| Credential | مصرف‌کنندگان شناخته‌شده | بروزِ چرخش (blast radius) |
|---|---|---|
| **service_role JWT** (full-access) | Edge Functionها در سمت سرور (از جمله admin-api از طریق `rest()` — بر پایهٔ فاز ۰، نه تأیید مستقیم env)؛ هر server-to-server call با این کلیدی؛ **هرگز کلاینت/مرورگر** (در صورت لیک، invalidate کامل). مقادیر در هیچ‌جا گیت نمی‌شود. | کل دیتابیس + Auth admin + Storage admin |
| **anon key** (publishable سمت کلاینت) | مرورگر؛ عمومی است؛ ریت‌لیمیت/RLS لایهٔ دفاع آن است. | کم؛ RLS باید محافظ می‌بود |
| **GitHub PAT** | دسترسی به ریپازیتوری/push از بیرون؛ CI ما امروز Secret ندارد؛ حذف دسترسی شخصی/بات | ریپازیتوری + Secretهای احتمالی آن |
| **Kavengar (کاوه‌نگار) SMS secret** | ارسال OTP و پیامک‌ها از edge؛ داخل `yehja_secrets` یا env تابع؛ مصرف: `sendKaveNegar` | هزینه/سوءاستفاده پیامکی + توان جعل OTP |
| **`ABANDONED_CART_CRON_SECRET` / SMS-hook secret** | `pg_cron` → `admin-api action=abandoned_cart_run` با هدر `x-cron-secret`؛ و hook لاگین SMS در Auth | اجرای پردازش سبدهای رهاشده بدون مجوز (هزینه/اسپم) |
| **Supabase CLI token** (شخصی شما) | اتصال CLI شما به پروژه؛ revoke از داشبورد | مدیریت پروژه توسط آن توکن |
| **Resend (ایمیل)** | ارسال ایمیل از edge (order/welcome/broadcast) | هزینه/سوءاستفاده ایمیل |
| **`RATE_LIMIT_PEPPER` (پیشنهادی)** | Edge Function env (§۵.۲) | جعل شمارندهٔ rate-limit؟ (نه — فقط گمنام‌ماندن کلیدها را از بین می‌برد) |
| هر secret در `yehja_secrets` (پرداخت، CDN، …) | edge functions | بسته به سرویس |
**نامعلوم = باید توسط شما مشخص شود؛ هرگز حدس زده نمی‌شود.** متن secretها در هیچ گزارش/کامیت/لاگی نمی‌آید.

### ۱۴.۲ ترتیب پیشنهادی چرخش (leaf-first؛ تأیید در هر گام؛ مالک اجرا می‌کند)
قاعده: از کم‌خطرترین به پرخطرترین و همیشه **اول ساخت جدید → تأیید کارکرد → قطع/revoke قدیم**؛ هرگز revoke قدیم قبل از تأیید کارکرد جدید.
1. **GitHub PAT:** در GitHub → Settings → Developer settings → Fine-grained PAT: توکن جدید با حداقل دسترسی (Actions read-only / contents read-only) بسازید؛ در هیچ workflow فعلی ما مصرف نمی‌شود (CI Secret ندارد) ⇒ revoke قدیم امن است. اعتبارسنجی: `git ls-remote` با توکن جدید موفق ولی برای توکن قدیم **permission denied**.
2. **Kavengar:** پنل کاوه‌نگار → کلید جدید؛ به‌روزرسانی در `yehja_secrets` (فقط شما یا سرویس شما با `secrets_update` با Owner login) یا env تابع اگر اونجا بود؛ اعتبارسنجی: یک SMS تستی به شماره‌ای که خودتان انتخاب می‌کنید (تأیید صریح شما) یا disable موقت و دیدن لاگ ۴۰x.
3. **`ABANDONED_CART_CRON_SECRET`:** مقدار جدید بسازید؛ در env تابع + تنظیم pg_cron/job آپدیت کنید؛ اعتبارسنجی: با هدر قدیم ⇒ **403**؛ با هدر جدید ⇒ 200 (این فراخوانی، processAbandonedCarts را واقعاً اجرا می‌کند ⇒ **فقط با تأیید صریح شما و در ساعت کم‌ترافیک**؛ یا عقب انداختن تأیید به پس از پنجرهٔ مشاهده).
4. **service_role JWT:** در داشبورد Supabase → Settings → API → ایجاد/چرخش کلید جدید؛ سپس env همهٔ Edge Functionها و هر اسکریپت/CLI را با مقدار جدید آپدیت کنید؛ **قبل از revoke قدیم** اعتبارسنجی: `get_project_health` برای db/rest/auth/storage + probeهای read-only (مثلاً `health` و `store_info` از admin-api) + یک دور Auth-verify واقعی (ورود آزمایشی خودتان). ۲۴ ساعت پنجرهٔ مشاهده (بدون خطای ۵xx روی edge)، سپس revoke کنید و دوباره health را بگیرید.
5. **Supabase CLI token:** در داشبورد → Access Tokens؛ اگر استفاده نمی‌شود revoke کنید (نظارت بر CLI).
6. **Resend / سایرین:** همین رویه (جدید → جایگزینی → مشاهده → revoke).
**پس از هر گام:** فقط «موفق/ناموفق + HTTP/health boolean» گزارش می‌شود؛ **صفر مقدار**.
**Rollback:** اگر پس از revoke خطا دیدید، با مجوز شما تازه‌ترین کلید سالم دوباره صادر و همان گام را repeat می‌کنیم؛ ثبت در `PHASE_01_SECURITY.md`.

### ۱۴.۳ چک‌لیست وضعیت (پاسخ شما فقط بله/خیر/نامعلوم)
| # | آیتم | وضعیت | اگر خیر/نامعلوم |
|---|---|---|---|
| 1 | توکن CLI فاز ۰ باطل شد؟ | ⬜ | دسترسی مدیریتی باقی‌مانده؛ فاز بلوکه است |
| 2 | service_role JWT چرخش شد؟ | ⬜ | ریسک کامل دیتابیس؛ **فاز بلوکه** (مگر پذیرش آگاهانهٔ کتبی شما) |
| 3 | GitHub PAT چرخش شد؟ | ⬜ | دسترسی ریپازیتوری؛ **فاز بلوکه** (مگر پذیرش کتبی) |
| 4 | Kavengar چرخش شد؟ | ⬜ | سوءاستفادهٔ SMS/هزینه |
| 5 | cron/SMS-hook secret چرخش شد؟ | ⬜ | اجرای بدون مجوز abandoned_cart_run |
| 6 | Resend چرخش شد؟ (اگر لو رفته) | ⬜ | سوءاستفادهٔ ایمیل |
| 7 | هر secret دیگر در لاگ‌های CI/سرور پاکسازی شد؟ | ⬜ | بسته به برد |
**قانون گیت:** اگر موارد ۲ یا ۳ = خیر/نامعلوم ⇒ **هیچ گیت فاز ۱ اجرا نمی‌شود** مگر «پذیرش آگاهانهٔ ریسک — نام شما — تاریخ» به‌صراحت در متن شما ثبت شود. **ما هیچ چرخشی را اجرا نمی‌کنیم؛ فقط راستی‌آزماییِ تغییرات شما را انجام می‌دهیم.** خروجی فقط در `PHASE_01_SECURITY.md` با بله/خیر ثبت می‌شود.
## ۱۵) ترتیب گیت‌ها (یکسان با §۱ و §۱۷): **SEC-ROT ⇒ H1 ⇒ Pre-M3 ⇒ B0 ⇒ M1 ⇒ M2 ⇒ M3 ⇒ Post-M3 ⇒ PR-KS ⇒ M4 ⇒ M5/M5b ⇒ R0 ⇒ T0 (CI) ⇒ D1 ⇒ گزارش نهایی.** هیچ گیتی حذف یا ادغام نشده است؛ **T-green به دو فاز تقسیم شد (v5.6 FIX 03): Pre-M3 (پیش از هر DDL؛ فقط SELECTهای خواندنی) و Post-M3 (پس از ساخت اشیای M3 در T؛ راستی‌آزمایی واقعی ACL/EXECUTE/ownership/PUBLIC/service_role/rate-limit behavior/security tests)**؛ وضعیت SEC-ROT و شروط توقف آن حفظ شده است. **v5.7 (Final Integrity & Recovery Hardening؛ شمارهٔ FIXهای همان نسخه):** گارد اتصال (v5.7 FIX 03) + تست‌های منفی (v5.7 FIX 04) + Ledgerهای ACL (v5.7 FIX 01) + Bounded Chunked Hash (v5.7 FIX 02) + Snapshot Consistency (v5.7 FIX 05) افزوده شد؛ هیچ گیت/ترتیبی تغییر نکرد. **v5.8 (Verifiable Restore & Fidelity Hardening):** احراز هویت مقصد با IP/substring حذف شد؛ Snapshot به Protocol A/B واقعی تبدیل شد؛ `bucket_stats` اصلاح و دو محدودیت مستقل اعمال شد؛ ACL Replay به الگوریتم اجرایی تبدیل شد؛ N1/N4 تفکیک واقعی + collision/partial-move؛ شرط غلط Action Matrix اصلاح شد؛ هیچ گیت/ترتیبی تغییر نکرد. **v5.9 (Final Execution Readiness & Static Verification):** گارد Local/Supabase مستقل و SSL_ROOTCERT فقط Supabase؛ کاتالوگ-اول Local + ساخت فقط با تأیید مالک؛ Protocol A با اسکریپت کامل Counts/Chunk Hash در یک نشست؛ Protocol B با Row-level Attribution صریح؛ کلید ACL از grantor attribution جدا؛ feasibility اجباری REVOKE per grantor (وگرنه Blocked)؛ Backup به بستهٔ ۶‌عضوی قابل اعتبارسنجی با Manifest تبدیل شد؛ Syntax/Memory Chunked Hash با تجدیدنظر؛ همهٔ ۶۱ اکشن با کد تطبیق داده شد (Zone واقعی ۴/۱۳/۳۲/۱۲)؛ هیچ گیت/ترتیبی تغییر نکرد.
**v5.10 (Critical Safety Corrections & Independent Static Audit):** پاک‌سازی بسته فقط روی mktemp-derivedهای این اجرا (staging در مقصد + rename اتمیک؛ انتشار غیرعضو‌به‌عضو)؛ Manifest v2 با اعتبارسنج ساختاری کامل (۵ رکورد داده؛ fail-closed) و `BACKUP PACKAGE COMPLETE` فقط پس از PASS نهایی؛ Restore بستهٔ کامل اعتبارسنجی‌شده را consume می‌کند + `pg_restore --list` پیش از هر restore؛ Local: ساخت دیتابیس دقیقاً یک‌بار (createdb دوم حذف شد)؛ ACL revoke/grant feasibility با `pg_has_role(current_user, to_regrole(g), 'MEMBER')` و بدون interpolation؛ strict mode در همهٔ اسکریپت‌ها؛ Protocol B به طراحی کامل Attribution (PK کشف/مرکب/بدون-PK + report قطعی + proven/observed تفکیک) تبدیل شد؛ جدول منابع libpq جایگزین claim «env نادیده گرفته می‌شوند» شد؛ «PASS»های §۲۸ به STATIC REVIEW تنزل یافتند؛ هیچ گیت/ترتیبی تغییر نکرد.
**v5.11 (Execution Integrity & Type-safe Attribution Hardening):** مقصد Backup به دایرکتوری اختصاصی/canonical محدود شد و «خارج از Repository» به‌صورت مکانیکی اثبات می‌شود؛ هیچ chmod روی مسیر موجود؛ انتشار بسته با `renameat2(RENAME_NOREPLACE)` + قفل مقصد + اثبات inode پس از انتشار؛ plaintext با سیاست صریح فضای موقت و سند Incident پوشش داده شد؛ Restore به **یک جریان اجرایی واحد** (`restore_drill.sh`) تبدیل شد و مسیر الف/ب مستقل حذف شدند؛ **Fresh Destination Attestation (گیت C2)** هیچ شیء غیرسیستمی public را تحمل نمی‌کند؛ `pg_restore` با `--exit-on-error --single-transaction` اجرا می‌شود و مقصد FAILED/TAINTED هرگز reuse نمی‌شود؛ extensionها با required/expected-absent و راستی‌آزمایی SELECT پس از اقدام مدیریت می‌شوند؛ ACL feasibility به **`pg_has_role(..., 'SET')`** (معنای واقعی PG 17) منتقل شد و GRANT فقط از `acl_grant_approved.sql` (concat sections تأییدشده) replay می‌شود + راستی‌آزمایی کاتالوگی پس از replay اجباری است؛ Protocol B به Query Generator واقعی با quote_ident و استراتژی collatable/non-collatable و `pk_json` escapeشده ارتقا یافت؛ تناقض M4-A با سیاست «صفر UPDATE روی Production» با تصمیم صریح «M4-A فقط به‌عنوان استثنای M4-A-EXC» حل شد؛ «SHA-۲۵۶بیتی» اصلاح شد؛ §۲۸ از نو بر اساس متن نهایی ممیزی شد؛ هیچ گیت/ترتیبی تغییر نکرد.
---

## ۱۶) آنچه در v5.11 نسبت به v5.10 تغییر کرد (خلاصه؛ سند تاریخی — §۳۰-پیوست جدول مقایسهٔ v5.11→v5.12 این نسخه را جایگزین نمی‌کند) — §۲۰ جدول کامل مقایسه است
۱. **FIX 17 — Backup Destination & Permission Safety (CRITICAL):** مقصد Backup اکنون دایرکتوری اختصاصی است؛ مسیرهای خطرناک (`/`، home، Repository، مسیرهای سیستمی) روی مسیر canonical رد می‌شوند؛ symlink/traversal با canonicalization واقعی fail-closed است؛ مجوز ۷۰۰ فقط روی دایرکتوری تازه‌ساخت اثبات‌شده؛ مقصد از قبل موجود فقط بررسی می‌شود و هرگز chmod/chown پنهانی نمی‌شود؛ «خارج از Repository» با `git rev-parse --show-toplevel` مکانیکی اثبات می‌شود؛ dependency preflight شامل تمام ابزارهای واقعی اسکریپت شد (در v5.12 به libc `renameat2` از طریق ctypes + probe واقعی تکامل یافت). N34–N38 اضافه شد.
۲. **FIX 18 — Plaintext Protection:** سیاست روشن فضای موقت (TMPDIR ترجیحاً tmpfs/رمزشده)؛ plaintext فقط در WORK_DIR (۷۰۰) زنده است؛ `trap EXIT` صراحتاً «تضمین در برابر SIGKILL نیست» اعلام شد؛ هیچ ادعای «حذف امن» SSD/CoW/Journaling/Snapshot مطرح نمی‌شود؛ plaintext هرگز وارد Repository/Log/Artifact نمی‌شود؛ §۲.۲-Incident (Recovery Procedure مالک‌محور) اضافه شد.
۳. **FIX 19 — Atomic No-Replace Publish (CRITICAL):** بررسی وجود مقصد + `mv` حذف شد؛ انتشار (در v5.11) با `renameat2(RENAME_NOREPLACE)` زیر قفل انحصاری — پیاده‌سازی واقعی آن در v5.12 libc/ctypes است `.yehja-backup.lock` (mkdir اتمیک) و pre-publish re-check انجام می‌شود؛ مقصد موجود/symlink عادی/symlink شکسته هرگز جایگزین نمی‌شود؛ inode بستهٔ نهایی با STAGE_INODE این اجرا مقایسه می‌شود و حذف پس از انتشار فقط با اثبات مالکیت مجاز است؛ نبود RENAME_NOREPLACE یا EXDEV ⇒ fail-closed؛ هیچ fallback ناامن. N39–N43 اضافه شد.
۴. **FIX 20 — Restore Single Executable Flow (CRITICAL):** Guard/Validation/Decrypt/Plaintext Hash/TOC/Extensions/Restore/Post-Restore/Cleanup در **یک اسکریپت `restore_drill.sh`** ادغام شدند؛ بلوک‌های مستقل «مسیر الف/ب» حذف شدند؛ هیچ متغیر میان بلوک‌های مستقل فرض نمی‌شود؛ trap فقط پشتوانه است؛ `set -euo pipefail` در اسکریپت واحد و همهٔ اسکریپت‌های مستقل.
۵. **FIX 21 — Fresh Destination Attestation (CRITICAL):** گیت C2: هیچ شیء غیرسیستمی در schema `public` تحمل نمی‌شود (relation/routine/type/extension؛ allowlist خالی برای هر دو مسیر Local و Supabase)؛ هر شیء/دادهٔ غیرمنتظره ⇒ Block با چاپ دقیق فهرست؛ تست مقصدی که ۳ جدول Canary ندارد ولی اشیای دیگر دارد اضافه شد (N44).
۶. **FIX 22 — Restore Error Handling & FAILED/TAINTED Policy:** `pg_restore --exit-on-error --single-transaction` با تحلیل سازگاری صریح (custom archive تراکنشی؛ بدون CREATE DATABASE/\connect؛ pg_dump هرگز CONCURRENTLY تولید نمی‌کند)؛ پیش‌فرض ادامهٔ pg_restore کنار گذاشته شد؛ N4b/N6/N7/N8 همگام شدند؛ مقصد ناقص ⇒ `FAILED/TAINTED`؛ هرگز Retry عادی؛ پاک‌سازی مقصد فقط با تصمیم/تأیید مستقل مالک. N45 اضافه شد.
۷. **FIX 23 — Extension Handling:** الگوی `psql … || echo WARN` حذف شد؛ `ON_ERROR_STOP=1` صریح؛ جدول وضعیت required/optional/expected-absent per مسیر؛ راستی‌آزمایی `SELECT extname FROM pg_extension` پس از اقدام با تطبیق دقیق؛ هر وضعیت غیرمنتظره ⇒ FATAL با نام دقیق.
۸. **FIX 24 — ACL SET Feasibility (PG 17 semantics):** `pg_has_role(current_user, to_regrole(:'g'), 'SET')` جایگزین `'MEMBER'` شد (MEMBER صرفاً عضویت را می‌سنجد و توانایی `SET ROLE` را اثبات نمی‌کند)؛ superuser ∨ exact_grantor ∨ SET-member؛ زنجیرهٔ عضویت SET TRUE/SET FALSE پوشش داده شد؛ N28/N29 همگام؛ هیچ interpolation؛ revoke و grant مستقل ماندند.
۹. **FIX 25 — ACL Grant Filtering واقعی:** مولد اکنون `sections/NNNN.sql` + `sections.tsv` تولید می‌کند؛ گیت ۴-ب فقط sections دارای SET-feasibility را در **`acl_grant_approved.sql`** جمع می‌کند؛ بقیه با دلیل رد در `acl_grantor_lost.txt`؛ **اجرای فایل `acl_grant.sql` کامل پس از precheck ممنوع**؛ راستی‌آزمایی کاتالوگی پس از replay (ز1–ز10، خروجی `post_replay_diff.txt` باید خالی باشد) اجباری شد؛ strict mode در همان اسکریپت؛ N46 اضافه شد.
۱۰. **FIX 26 — Protocol B Type-safe Attribution:** `COLLATE "C"` بی‌قیدوشرط حذف شد؛ استراتژی per-column (collatable⇒`COLLATE "C"`؛ non-collatable⇒ترتیب نوع) برای PKهای مختلط؛ `pk_json` escapeشده (JSON) جایگزین TSV خام شد؛ نشست Prod/Drill با تنظیمات صریح یکسان (`TimeZone=UTC, DateStyle=ISO, extra_float_digits=1, bytea_output=hex, client_encoding=UTF8, IntervalStyle=postgres`)؛ **Query Generator واقعی** (`gen_attr.sql`) با `%I` و quote؛ جدول‌های بدون PK همچنان `no_pk`⇒`unattributable`. N47 اضافه شد.
۱۱. **FIX 27 — M4-A vs سیاست Production (تصمیم صریح):** ممنوعیت مطلق DROP/UPDATE/DELETE روی Production باقی ماند؛ M4-A از اقدامات اجرایی این فاز خارج و فقط به‌عنوان استثنای مستقل **M4-A-EXC** (گیت ردیف 9 §۱۷ + Snapshot + Rollback + تأیید صریح مالک) تعریف شد؛ هیچ استثنای ضمنی؛ M4-B بی‌ارتباط باقی ماند؛ «SHA-۲۵۶بیتی» اصلاح؛ §۲۶/§۵ب/§۲۳/§۲۴/§۲۵/§۱۲ همگام.
۱۲. **FIX 28 — QC واقعی:** §۲۸ از نو بر اساس متن نهایی بازسازی شد؛ استخراج همهٔ بلوک‌های bash و `bash -n`؛ اسکن placeholderهای اجرایی (از جمله `<table>`/`<PRIOR_...>`/`TODO`/`TBD`/`XXX`/مسیرهای نمونه)؛ برچسب‌های Template صریح؛ هیچ PASS استاتیک «تست» معرفی نمی‌شود؛ V-ها بازبینی شدند.
۱۳. **FIX 29 — Text & Consistency:** تاریخ سند ۲۰۲۶-۱۲-۰۸ (آسیا/تهران-مبنا) و timestampهای artifact همگی UTC اعلام شد؛ همهٔ وضعیت‌ها از مجموعه‌ی مجاز؛ N/G/V با جریان واحد همگام (N1–N50)؛ همگامی §۲.۲/§۲.۳/§۲.۳-الف/§۲.۴/§۱۵/§۱۷/§۲۲/§۲۳/§۲۴/§۲۵/§۲۶/§۲۷/§۲۸؛ `SHA-۲۵۶بیتی` اصلاح شد؛ ارجاع‌های داخلی بازبینی شدند.
۱۴. **ثبات سراسری:** ترتیب گیت‌ها §۱/§۱۵/§۱۷ بدون تغییر؛ Trigger موجودی دست‌نخورده؛ Retail-only؛ ۶۱ اکشن بدون تغییر؛ v5.10 و قبل‌تر دست‌نخوردنی باقی ماندند؛ این سند PLAN ONLY است.


## ۱۷) جدول گیت‌ها و تأییدهای موردنیاز مالک (ترتیب دقیقاً مطابق §۱/§۱۵؛ هیچ گیتی حذف/ادغام نشده؛ v5.6: Pre-M3/Post-M3؛ v5.7: گارد/نگاتیو/Ledger؛ v5.8: احراز مقصد/Protocol A-B/الگوریتم ACL؛ v5.9: گارد مستقل Local/Supabase + G1–G12 + بستهٔ ۶‌عضوی + Row-level Attribution； v5.10: Cleanup Isolation + Manifest v2 کامل + Restore-from-package + TOC + libpq صریح + Attribution observed/proven؛ v5.11: مقصد Backup/No-Replace/Restore واحد/Fresh-Attestation/SET-feasibility/approved-grants/M4-A-EXC — §۱۷-الف)
| # | گیت | چه چیزی | تأیید شما |
|---|---|---|---|
| 1 | SEC-ROT | چرخش credentialها (Runbook §۱۴؛ اجرا با شما) | بله/خیر؛ در صورت عدم چرخش موارد ۲/۳ فاز بلوکه است |
| 2 | H1 | Backup + Drill روی T (+A″) + **گارد مستقل Local/Supabase §۲.۳ (v5.9 FIX 01؛ v5.11 جریان واحد `restore_drill.sh`)** + **تست‌های منفی §۲.۳-الف (N1–N50؛ N4a/N4b)** + **§۲.۳-ب G1–G12** + **Fresh Destination Attestation (گیت C2؛ v5.11 FIX 21)** + **بستهٔ ۶‌عضوی منتشر‌شده با `renameat2(RENAME_NOREPLACE)` + قفل مقصد + inode-proof + Manifest v2 + validator (v5.10 FIX 08/09/10؛ v5.11 FIX 17/19) + `pg_restore --list` TOC gate** + **`pg_restore --exit-on-error --single-transaction` (v5.11 FIX 22)** + **Protocol A/B + Row-level Attribution §۲.۴-ح (FIX 02/03؛ v5.10 FIX 14 observed/proven؛ v5.11 FIX 26 type-safe)** + **۱۵ شرط §۲.۴** + **ACL replay فقط `acl_grant_approved.sql` + `SET`-feasibility (v5.9 FIX 04؛ v5.10 FIX 12؛ v5.11 FIX 24/25) + راستی‌آزمایی کاتالوگی پس از replay** | بله — ساخت/حذف T؛ رمزنگاری؛ پوشش auth؛ انتخاب دایرکتوری بستهٔ Drill + مقصد (Local: پورت + `DRILL_CREATE_DB=1` با تأیید شما؛ Supabase: ref + `SSL_ROOTCERT`)؛ تأیید exception M4-A-EXC جداگانه است |
| 3 | Pre-M3 | §۵ (SELECTها)، §۳.۱، §۵.۱ در T | خیر (T) |
| 4 | B0 | dry-run محلی/T (فاز ۱ — §۶ ترتیب انتقال ماجول‌ها + §۱۲ Rollback) | بله |
| 5 | M1 | FKها + indexهای `NOT VALID`/`CONCURRENTLY` | بله |
| 6 | M2 | CHECKهای `NOT VALID` + `VALIDATE CONSTRAINT` | بله |
| 7 | M3 | Rate-limiting (pepper؛ جدول + تابع + سیاست‌ها) | بله + تعیین `RATE_LIMIT_PEPPER` |
| 7‌ب | Post-M3 | راستی‌آزمایی اشیای M3 در T | خیر (T)؛ وابستهٔ M3 |
| 8 | PR-KS | Kill-switch `misc_set` (fail-closed) | بله (مستقل) |
| 9 | M4 | M4-A **فقط به‌عنوان استثنای M4-A-EXC (v5.11 FIX 27)**: `UPDATE storage.buckets` (2097152 بایت؛ jpeg/png/webp) — بدون تأیید صریح شما هرگز اجرا نمی‌شود | بله (مستقل؛ تأیید استثنا) |
| 9‌ب | M4-B | M4-A **یا** افزودن File-Signature check در edge (تغییر کد؛ تست T) | بلهٔ مستقل |
| 10 | M5/M5b | M5b اختیاری (REVOKE EXECUTE روی RPCهای موجودی/coupon) | بله (فقط M5b) |
| 11 | R0 | مرجع‌کردن قرارداد ۶۱ اکشن در فازهای بعد | بلهٔ شما |
| 12 | T0 (CI) | ایجاد/merge workflow | بله + تعیین vitest |
| 13 | D1 | تصاویر محصولات (dry-run) | بله |
| 14 | Admin.tsx | حذف `src/pages/Admin.tsx` (مرده) | بله |
| 15 | گزارش نهایی | §۱۲/§۱۵/§۱۶–§۲۸ + گزارش H1 | بله (بازبینی) |

### ۱۷-الف) اعتبارسنجی هر گیت (مقصد/وابستگی/ترتیب/پیش‌نیاز T/تأیید/success/stop) — v5.11
| # | گیت | ورودی/وابستگی | مقصد | پیش‌نیاز T | تأیید | موفقیت | توقف |
|---|---|---|---|---|---|---|---|
| 1 | SEC-ROT | §۱۴ | Prod (سرویس‌های شما) | خیر | بله | Runbook کامل + تأیید کتبی | هر credential نقش‌نشده |
| 2 | H1 | §۲، §۲.۳-الف (N1–N50؛ N4a/N4b)، §۲.۳-ب (G1–G12)، §۲.۳ جریان واحد (`restore_drill.sh`)، §۲.۳-د (گیت C2 Fresh Attestation)، §۲.۳-و (FAILED/TAINTED)، §۲.۴ (۱۵ شرط)، §۲.۴-ز، §۲.۴-ح | dump فقط schema public + auth/storage؛ **بدون** هیچ DDL/DML روی Prod؛ فقط SELECT پشت گارد PROD (verify-full) | بعد از SEC-ROT؛ پروژهٔ دورریختنی T ساخته‌شده (پروژهٔ Supabase یا PG محلی)؛ رمز age در اختیار مالک؛ **Local: پورت + DRILL_CREATE_DB=1 پس از تأیید شما (ساخت دقیقاً یک‌بار) / Supabase: ref + SSL_ROOTCERT برای verify-full**؛ مقصد Drill احرازشده با FIX 01 + **گیت C2 (v5.11 FIX 21)** (local: کاتالوگ-اول؛ supabase: verify-full + canary + C2) | بله — ساخت/حذف T + رمزنگاری + پوشش auth + انتخاب دایرکتوری بستهٔ Drill + مقصد | ۱۵ شرط §۲.۴ سبز + diff ز1–ز10 خالی یا expected-absent ثبت‌شده + **Protocol A یا B با پنجرهٔ ثبت‌شده** + Sequence drift **در بازهٔ seq_before ≤ drill ≤ seq_after** + Replay فقط `acl_grant_approved.sql` موفق (over-privilege=۰؛ `SET`-feasibility؛ `post_replay_diff.txt` خالی) + تست‌های منفی N1–N50 در T سبز + **G1–G12 pass** + **بستهٔ کامل (v2) تأییدشده pre/post-publish + `renameat2(RENAME_NOREPLACE)` + TOC gate** + **attribution observed-not-proven برای جدول‌های window_rows>0 (unattributable ⇒ Partial/Blocked)** | هر اختلاف ثبت‌نشده؛ verify-full ناموفق؛ cfg دو محیط یکسان نباشد؛ replay/unrecoverable/grantor بدون تأیید شما؛ unattributable بدون waiver؛ مقصد TAINTED |
| 3 | Pre-M3 | §۳.۱/§۵.۱/§۵ (SELECTها) | T | T ساخته‌شده | خیر | هر SELECT سبز | هر خطا |
| 4 | B0 | §۶ (ترتیب انتقال) + §۱۲ | لوکال/T | T | بله | setup + teardown سبز | هر شکست/teardown ناقص |
| 5 | M1 | §۳ | T-اول، Prod با تأیید | T + Pre-M3 | بله | §۳.۴ سبز | هر lock_timeout/خطا |
| 6 | M2 | §۴ | T-اول، Prod با تأیید | T + M1 | بله | §۴ (NOT VALID + Validate + Rollback) سبز | هر نامعتبر |
| 7 | M3 | §۵ | T-اول، Prod با تأیید | T + §۵.۱ + **pepper** | بله + pepper | §۵.۵/§۵.۶ سبز در T (ACL پس از migration + تست‌های همزمانی/fail-*) | fallback حذف‌شده؛ rate-limit ناموفق |
| 7‌ب | Post-M3 | §۵ (ساخت‌شده) | T | M3 در T | خیر | every has_function_privilege OK | هر نبود/403/EXECUTE |
| 8 | PR-KS | §۵.۴ | کد | خیر | بله | dispatch fail-closed | هر رفتار fail-open |
| 9 | M4-A (M4-A-EXC) | §۵ب | Prod (storage bucket) | خیر (مجوز مستقل) | **بلهٔ مستقل — استثنای صریح مالک (FIX 27)؛ بدون آن این گیت باز نمی‌شود** | bucket settings کامل؛ UPDATE 1؛ rollback ثبت‌شده | هر مقدار غلط؛ هر اجرا بدون استثنای صریح |
| 9‌ب | M4-B | §۵ب | edge | تغییر کد | بلهٔ مستقل | signature check سبز/یا «شکاف ثبت‌شده» پذیرفته | هر تست قرمز |
| 10 | M5b | §۹ | Prod | — | بله (فقط b) | re-GRANT آماده Rollback | هر قطع RPC |
| 11 | R0 | §۱۱ | repo | — | بله | ۶۱ اکشن بدون تغییر معنایی | هر diff قرارداد |
| 12 | T0 (CI) | §۷ | repo CI | vitest تعیین‌شده | بله + vitest | build+check+test سبز | هر قرمز/Secret در CI |
| 13 | D1 | §۸ | repo/script | — | بله | dry-run گزارش‌دار | هر prod action |
| 14 | Admin.tsx | §۱۳ | repo | خیر | بله | PR کوچک | هر import کشف‌نشده |
| 15 | گزارش نهایی | §۱۲/§۱۵/§۱۶–§۲۸ + گزارش H1 | — | همهٔ گیت‌های قبل سبز | بله (بازبینی) | گزارش کامل بدون ادعای تست‌نشده | هر ادعای «تست موفق» بدون run واقعی |

## ۱۸) موارد حل‌نشده (نیازمند تصمیم شما) — v5.11
- **گارد Local (v5.9 — FIX 01):** انتخاب مسیر (Local دورریختنی با **پورت صریح** یا پروژهٔ Supabase دورریختنی)؛ اگر Local: تأیید صریح ساخت دیتابیس (`DRILL_CREATE_DB=1`) — بدون آن هر تلاش Backup/Restore در گیت L2 می‌ایستد؛ تأیید اینکه `createdb` در صورت وجود دیتابیس خطا دهد و توقف کند (کنترل شما)؛ روش احراز کارگزار محلی (trust/peer/password) — خارج از سند.
- **artifact Attribution (v5.9 — FIX 03):** فایل `attribution_<...>.tsv` (PK+hash؛ بدون PII) که جزو بسته نیست ولی برای H1 لازم است؛ نگه‌داری موقت تا پایان H1، سپس حذف با تأیید شما — یا اگر Attribution را نمی‌پذیرید (عدم تأیید)، **جدول‌های window_rows>0 قابل‌مقایسه نیستند و پنجرهٔ Protocol B بی‌ثمر می‌شود**.
- **ثبت `manifest_sha256` در گزارش H1 (v5.9 — FIX 05):** آیا هش Manifest (خارج از بسته) در `PHASE_01_SECURITY.md`/گزارش H1 ثبت شود تا اصالت بسته بیرونی قابل‌راستی‌آزمایی باشد؟ — به‌ترجیح شما.
- گزینهٔ Backup (A/B/C + A″)؛ ساخت/حذف T؛ تخصیص مقصد Drill (Supabase دورریختنی — انتخاب پیشنهادی — یا pg محلی با محدودیت مستند).
- **فایل ورودی Restore Drill (v5.7):** دقیقاً **یک** مسیر `.age` را شما تعیین می‌کنید؛ `.sha256` همزمان تحویل می‌شود؛ هیچ wildcard پذیرفته نیست.
- **SSL_ROOTCERT / verify-full (v5.8 — FIX 01):** آیا root.crt صادرشده برای `*.supabase.co` (از CAهای شناخته‌شده، مثلاً CA ریشهٔ مورداعتماد OS/Supabase) در اختیار محیط اجرا هست؟ **نبود آن ⇒ گارد fail-closed می‌ماند و هیچ Backup/Snapshot/Restore انجام نمی‌شود** — مگر اینکه صریحاً پذیرش کنید «`sslmode=require` بدون verify-full» و این محدودیت در H1 ثبت شود.
- **تصمیم Protocol A/B (v5.8 — FIX 02):** (الف) تأیید تلاش «single-session snapshot» و پذیرش ریسک تراکنش طولانی Prod؛ یا (ب) رد آن و پذیرش «Protocol B + پنجرهٔ LSN + attribution» به‌عنوان مسیر پیش‌فرض. بدون این تصمیم، Protocol A در اجرا مسدود است (Protocol B همیشه fallback است).
- **رفتار cfg ناهمسان (v5.8 — FIX 03):** اگر cfg دو محیط به‌دلیل drift فرق کنند، مقایسه لغو می‌شود (fail-closed). آیا این رفتار پذیرفته است، یا «اجبار جهانی ROWS_CAP=500 در دو محیط و پذیرش oversize=گزارش» را ترجیح می‌دهید؟ (هر دو در این سند ممکن است؛ انتخاب شما.)
- **ACL Unrecoverable Roles (v5.8 — FIX 04 گام ۹/acl_unrecoverable.txt):** برای هر نقش غیرقابل‌بازیابی در `acl_unrecoverable.txt` (مثلاً نقش‌های داخلی Supabase که در T نیستند) — (الف) ساخت placeholder NOINHERIT NOLOGIN با تأیید شما، یا (ب) پذیرش ثبت‌شدهٔ `unrecoverable (ack)` و اعلام **H1=Partial**. بدون پاسخ شما ⇒ **H1=Blocked**.
- **Baseline acceptance (v5.8 — FIX 04 گام ۲):** تأیید کنید Baseline کامل (B1–B6) به‌عنوان خط مبنا پذیرفته است؛ baseline ≠ restore.
- **Grantor recovery (v5.8 — FIX 04 گام ۵):** آیا بازگردانی دقیق grantor (SET ROLE به هر grantor؛ نیازمند عضویت session در آن نقش‌ها) شرط شماست؟ اگر بله و دست‌یافتنی نباشد ⇒ H1=Partial. اگر خیر، attribution پیش‌فرض «grantor=postgres» با ثبت `grantor_lost.txt` پذیرفته می‌شود — تصمیم شما.
- **پنجرهٔ Backup (v5.8 — FIX 02؛ §۲.۲/§۲.۴-ح):** تأیید کنید ثبت `pg_current_wal_lsn()` قبل/بعد از dump در Prod مجاز است (read-only) — یا حذف LSN و پذیرش «پنجرهٔ wall-clock» ثبت‌شده.
- **fixture سنتزی توزیع نامتوازن و large-row (v5.8 — FIX 03؛ F2-A/F2-F/F2-G):** فقط در Drill/T؛ ساخت/حذف جزو همان تأیید H1؛ Prod هرگز fixture نمی‌گیرد.
- **Retry policy (v5.8 — FIX 05):** پس از هر شکست، Retry فقط از صفر (مقصد تازه + گیت‌های گیت‌چین Drill)؛ حداکثر ۱ Retry بدون تصمیم شما.
- **Backup/Restore negative tests (v5.8 — FIX 05؛ N4a/N4b):** تأیید کنید N1–N10 در T اجرا شوند؛ N4b عمداً checksum فایل truncated/ناقص را به‌روز می‌کند (تا از گیت‌ها عبور کند و age/pg_restore را بیازماید)؛ Prod هرگز.
- **pepper**: ایجاد `RATE_LIMIT_PEPPER` (≥۳۲ بایت) — یا **رد آن که یعنی توقف M3**.
- **رفتار Zone عمومی با principal خالی**: A یا B. `assistant_plan`: `max_tokens`/usage-logging؛ کانال دوم هشدار؛ ۵۹۰ تصویر + A/B؛ Deploy PR-KS؛ حذف Admin.tsx؛ SEC-ROT؛ backfill (هرگز بدون تأیید کتبی).
- **vitest (v5.6 — FIX 08):** پروژه هیچ نسخهٔ قفل‌شده‌ای ندارد؛ تعیین نسخه (پیشنهاد: `5.1.2` registry یا نسخهٔ تأییدشدهٔ شما) + نصب منوط به تأیید شماست؛ تا آن زمان T0 سبز اعلام نمی‌شود.
- **Attribution observed-not-proven (v5.10 — FIX 14):** تأیید کنید گزارش H1 با برچسب «observed, not proven» برای attribution صادر شود؛ اگر شواهد CDC/audit کافی نبود (حالت پیش‌فرض این سند)، هر اختلاف در جدول‌های window_rows>0 همان‌گونه ثبت و H1=Partial/Blocked می‌ماند — یا شما صریحاً waiver بدهید (واژهٔ صریح شما لازم است).
- **حذف fail-closed بستهٔ خراب (v5.10 — FIX 08/09):** پس از انتشار اتمیک، اگر post-publish validation شکست بخورد، بستهٔ ساختهٔ همین اجرا (mktemp-derived؛ مالکیت اثبات‌شده) حذف می‌شود — نه هیچ بستهٔ دیگری؛ تأیید می‌کنید این رفتار fail-closed با آن هماهنگ است؟
- **منبع password (v5.10 — FIX 15):** آیا شما `PGPASSFILE` (`~/.pgpass`، مجوز 600) می‌سازید؟ یا `PGPASSWORD` را خودتان export می‌کنید (هرگز چاپ نمی‌شود)؟ بدون هیچ‌کدام، در محیط غیربشری اتصال شکست می‌خورد (fail-closed).
- **Backup/Restore negative tests (v5.10):** تأیید کنید N11–N33 (علاوه بر N1–N10) در T اجرا شوند؛ N26 عمداً manifest خراب‌شده را پس از publish شبیه‌سازی می‌کند؛ N27 لاگ سرور را برای اثبات «createdb دقیقاً یک‌بار» می‌سنجد؛ N33 اثبات می‌کند failed decrypt به pg_restore نمی‌رسد.
- **Backup/Restore negative tests (v5.11):** تأیید کنید N34–N50 در T اجرا شوند؛ N39/N40/N41/N42 fixtures برای no-replace/قفل/race؛ N44 مقصد با شیء اضافه در public؛ N45 rollback کامل روی archive خراب؛ N46 گروه grant غیرمجاز هرگز اجرا نمی‌شود؛ N47 PK از نوع text/integer/uuid/مرکب.
- **اختلاف‌های appendix↔کد در Action Matrix:** ① `conversion_funnel` — **در v5.9 FIX 07 با کد تطبیق داده شد** (Zone=staff-owner؛ appendix v5.8 در reports می‌گفت؛ کد `isOwner` اجباری است؛ اختلافی باقی نماند). ② `carts_abandoned_list` ③ `cart_remind` (perm orders ↔ isOwner||isAdmin) ④ `update_order` (seller فقط ۳ وضعیت) ⑤ `email_order_received` (غیر staff فقط سفارش خود) — **رفتار فعلی حفظ شد؛ هیچ تغییری بدون تصمیم کتبی شما.**

## ۱۹) ریسک‌های باقی‌مانده — v5.11
> **namespace: PLAN-R1..PLAN-R57** — این ریسک‌ها متعلق به پروژهٔ اصلی Phase 01 هستند؛ ارجاع به هر یک از آن‌ها در سراسر بسته باید با پیشوند `PLAN-` باشد. محتوای توصیفی و تصمیم‌های تاریخی حفظ شده‌اند. Suite IDها (مثل Suite R17) و ریسک‌های Errata (namespace ERRATA-) در namespaceهای جدا هستند و تداخل ندارند.
PLAN-R1 یتیم سفارش ابدی‌NOT VALID · PLAN-R2 Trigger موجودی شکننده (فاز ۹؛ تأیید کتبی) · PLAN-R3 رشد/رقابت rate-limits · PLAN-R4 هزینهٔ LLM — **بدون `max_tokens` قابل‌اندازه‌گیری نیست** · PLAN-R5 بازیابی Auth · PLAN-R6 نشت dump · PLAN-R7 kill-switch تا PR-KS · PLAN-R8 مقایسه غیرثابت‌زمان abandoned_cart_run · PLAN-R9 هیچ SQL هنوز اجرا نشده · PLAN-R10 placeholder roles · PLAN-R11 Storage bytes · PLAN-R12 fallback SHA-256 حذف شد — رد pepper = توقف M3 · PLAN-R13 ACL drill به fidelity snapshot وابسته است · PLAN-R14 لغو زودهنگام credential قدیم · PLAN-R15 pepper قابل‌رؤیت برای adminهای Edge. · PLAN-R16 dual-pepper حذف شد — باقی نمی‌ماند. · PLAN-R17 بدون signature check، PDF-جعلی با MIME image/jpeg از شکاف M4 عبور می‌کند (ثبت‌شده). · PLAN-R18 هش کانونیکال تضاد float/jsonb cross-version را تضمین نمی‌کند — فقط همان PG ۱۷.۱۲ معتبر است (v5.6: chunked bucket-hashtext). · PLAN-R19 در پنجرهٔ rotation، نسخه‌های edge قدیم/جدید هم‌زمان‌اند ⇒ سقف مؤثر برای حساس‌ها دو برابر (gate: فقط با تأیید atomic deploy + drain؛ وگرنه M3 متوقف). · PLAN-R20 M4-B تأییدنشده ⇒ ۰-بایت/PDF-جعلی/فایل خراب از شکاف M4-A عبور می‌کنند (ثبت‌شده). · PLAN-R21 dump `--no-privileges` بدون replay هرگز «ACL restored» نیست؛ H1 می‌تواند Partial/Blocked شود (v5.6 FIX 06). · PLAN-R22 Sequence drift بین Prod-قبل/بعد از Backup و Drill ممکن است؛ sequences از MVCC جدا هستند (nextval غیرتراکنشی؛ cache) — فقط ثبت و تأیید علت — هرگز setval دستی (v5.6 FIX 07؛ v5.8 FIX 02). · PLAN-R23 `shred`/`rm` روی SSD/managed storage/CoW «حذف امن» تضمین نمی‌کنند؛ حذف امن فقط با لایهٔ رمزنگاری (v5.6 FIX 09). · PLAN-R24 vitest pin‌نشده ⇒ T0 تا تعیین شما سبز اعلام نمی‌شود (v5.6 FIX 08). · PLAN-R25 chunked-SHA256 «اثبات ریاضی» نیست؛ فقط مقایسهٔ همان-نسخهٔ PG ۱۷.۱۲؛ cross-version فاقد اعتبار (v5.6 FIX 01). · PLAN-R26 هیچ‌یک از QCهای v5.9 روی Production اجرا نشده‌اند؛ اعتبار فقط از Run واقعی در گیت‌های §۱۷-الف می‌آید — نه از این سند. · PLAN-R27 pg_dump snapshot مستقل است؛ حتی Protocol A هم دادهٔ dump را هم‌snap نمی‌کند — تطابق dump↔snapshot هرگز تضمین نمی‌شود (v5.8 FIX 02). · PLAN-R28 توزیع hashtext می‌تواند bucket دِل‌بسته بسازد (skew)؛ پاسخ: ROWS_CAP فرمولی per جدول + گزارش max_bucket (v5.8 FIX 03). · PLAN-R29 نقش‌های داخلی Supabase در Drill ممکن است نباشند ⇒ acl_unrecoverable؛ بدون تصمیم شما H1=Blocked (v5.8 FIX 04). · PLAN-R30 age/replay در محیط T اگر پایان نیابد/قطع شود ⇒ Drill Partial؛ هرگز resume؛ فقط از صفر (v5.8 FIX 05). · PLAN-R31 **IP/host/substring هرگز هویت پروژه را اثبات نمی‌کند**؛ احراز Supabase فقط با TLS verify-full + fingerprint + canary و بدون root.crt fail-closed می‌ماند؛ مسیر Local احراز را با کاتالوگ سرور + loopback انجام می‌دهد (v5.8 FIX 01؛ v5.9 FIX 01). · PLAN-R32 **cfg دو محیط اگر یکسان نباشد، diff داده معتبر نیست** — مقایسه لغو می‌شود (fail-closed)؛ drift غیرمنتظره ⇒ نیازمند تصمیم شما (v5.8 FIX 03). · PLAN-R33 **Sequence cache و nextvalهای abort شده** باعث پرش‌های طبیعی می‌شوند؛ `last_value` بین دو LSN invariant نیست — هرگز به‌تنهایی معیار رد/پذیرش نیست (v5.8 FIX 02). · PLAN-R34 **grantor attribution پس از replay از دست می‌رود** مگر نقش موجود + session عضو آن؛ `grantor_lost.txt` صراحتاً در H1 ثبت می‌شود (v5.8 FIX 04). · PLAN-R35 **mv بین فایل‌سیستم‌ها غیرآتیم است**؛ sha256 پس از انتقال اجباری است و فایل partial حذف می‌شود؛ overwrite در هیچ حالتی مجاز نیست (v5.8 FIX 05). · PLAN-R36 **N4b عمداً checksum را به‌روز می‌کند** تا decrypt/restore واقعاً آزموده شود؛ N4 (بدون به‌روزرسانی) دقیقاً همان مسیر N1 است و چیزی اضافه نمی‌سنجد (v5.8 FIX 05). · PLAN-R37 **نبود CDC/logical decoding** (wal_level=replica در سرویس مدیریت‌شده) و پوشش محدود audit() ⇒ Attribution برای جدول‌های window_rows>0 همیشه قابل‌اثبات نیست؛ اختلاف غیرقابل‌انتساب ⇒ **H1=Partial/Blocked**؛ «diff سبز» بدون attribution به‌تنهایی ناکافی است (v5.9 FIX 03). · PLAN-R38 **replay grant attribution به SET LOCAL ROLE + superuser نیاز دارد**؛ نبود grantor در Drill ⇒ گروه مربوطه اجرا نمی‌شود و در `acl_grantor_lost.txt` ثبت می‌شود؛ اگر revoke برای هیچ grantor ممکن نباشد ⇒ **Blocked** (v5.9 FIX 04). · PLAN-R39 **بستهٔ Backup اگر حتی یک عضو ناقص/جابجا باشد قابل‌استفاده نیست**؛ Complete فقط پس از verify همهٔ اعضا اعلام می‌شود؛ partial move ⇒ همهٔ اعضای همان اجرا حذف می‌شوند (v5.9 FIX 05). · PLAN-R40 **محدودیت حافظه دیگر «با فرمول اوکی» نیست**؛ بدون اندازه‌گیری واقعی RSS در T، هیچ Full اعلام نمی‌شود (v5.9 FIX 06). · PLAN-R41 **gen_*.sql در v5.8 خطوط خام `__cfg__` داشت که psql با ON_ERROR_STOP آن را fatal می‌گرفت**؛ v5.9 آن‌ها را کامنت SQL می‌کند — اعتبار فقط با T (v5.9 FIX 06). · PLAN-R42 **wildcard پاک‌سازی در v5.9 می‌توانست بسته‌های قدیمی را حذف کند**؛ v5.10 انتشار اتمیک (rename) + پاک‌سازی فقط mktemp-derived این اجرا ⇒ بقای بسته‌های قدیمی/فایل بی‌ربط اثبات‌شدنی است (v5.10 FIX 08؛ N11–N14). · PLAN-R43 **manifest در v5.9 فقط «غیرخالی» چک می‌شد**؛ v5.10 اعتبارسنج ساختاری کامل (۵ رکورد؛ نام‌ها؛ no traversal/dup/extra؛ sha256+size+symlink) دارد و Complete پیش از PASS نهایی ممنوع است (v5.10 FIX 09؛ N15–N26). · PLAN-R44 **مدخل restore در v5.9 فقط فایل `.age` بود**؛ v5.10 بستهٔ کامل + `pg_restore --list` TOC پیش از restore ⇒ archive خراب هرگز به pg_restore نمی‌رسد (v5.10 FIX 10؛ N2–N5). · PLAN-R45 **`pg_has_role(g,'MEMBER')` در v5.9 امضای اشتباه داشت و g interpolation می‌شد**؛ v5.10 امضای صحیح + `to_regrole` + `:'g'` literal-quoting دارد؛ نقش غایب ⇒ Blocked (v5.10 FIX 12؛ N28–N32). · PLAN-R46 **اسکریپت‌های v5.9 strict mode یکنواخت نداشتند**؛ v5.10 همهٔ اسکریپت‌ها `set -euo pipefail` دارند و failed decrypt به pg_restore نمی‌رسد (v5.10 FIX 13؛ N2/N33). · PLAN-R47 **Attribution در v5.9 «window_rows>0 ⇒ احتمالاً قابل-نسبت‌دهی» بود**؛ v5.10 تفکیک observed/proven شد: بدون CDC/audit معتبر هرگز «inside-window قطعی» ثبت نمی‌شود؛ unattributable ⇒ Partial/Blocked (v5.10 FIX 14). · PLAN-R48 **libpq credential در v5.9 با claim کلی «env نادیده گرفته می‌شود» توصیف شده بود که نادرست بود**؛ v5.10 جدول صریح منابع دارد: conninfo four keys override env؛ password از PGPASSFILE/PGPASSWORD/prompt؛ PGSERVICE استفاده نمی‌شود (v5.10 FIX 15). · PLAN-R49 **claim «PASS» در §۲۸ v5.9 بیش از واقعیتِ استاتیک بود**؛ v5.10 آن‌ها را به STATIC REVIEW/NOT RUN تنزل داد (v5.10 FIX 16). · PLAN-R50 **تناقض v5.10 بین «صفر UPDATE روی Production» و M4-A’s `UPDATE storage.buckets`**؛ v5.11 آن را با تصمیم صریح حل کرد: ممنوعیت مطلق باقی ماند؛ M4-A فقط به‌عنوان استثنای مستقل M4-A-EXC با Snapshot/Rollback/گیت/تأیید صریح مالک ممکن است (FIX 27)؛ هر اجرای بدون آن استثنا = نقض این سند. · PLAN-R51 **`MEMBER` در pg_has_role توانایی SET ROLE را اثبات نمی‌کند**؛ از PG 16 گزینهٔ SET در membership کنترل می‌شود؛ v5.11 feasibility را به `'SET'` منتقل کرد و chainهای SET TRUE/FALSE را تست می‌کند (FIX 24؛ N28/N29/N46). · PLAN-R52 **فیلتر دستی «گروه grant را اجرا نکن» قابل اتکا نبود**؛ v5.11 `acl_grant_approved.sql` را از sections تأییدشده می‌سازد و `acl_grant.sql` کامل هرگز پس از precheck اجرا نمی‌شود + راستی‌آزمایی کاتالوگی پس از replay اجباری شد (FIX 25؛ N46). · PLAN-R53 **مقصد Drill «خالی‌بودن سه جدول Canary» برای احراز تازگی کافی نبود**؛ v5.11 گیت C2 هیچ شیء غیرسیستمی public را تحمل نمی‌کند (N44). · PLAN-R54 **توقف ناگهانی (SIGKILL) trap را دور می‌زند**؛ v5.11 plaintext/residue/lock را با سند Incident + recovery مالک‌محور پوشش می‌دهد (FIX 18؛ §۲.۲-Incident). · PLAN-R55 **restore پیش‌فرض pg_restore ادامه پس از خطا می‌داد**؛ v5.11 `--exit-on-error --single-transaction` انتخاب و مقصد FAILED/TAINTED هرگز reuse نمی‌شود (FIX 22؛ N4b/N6/N45). · PLAN-R56 **چند بلوک restore متغیرهای مشترک فرض می‌کردند**؛ v5.11 کل جریان را یک اسکریپت واحد کرد (FIX 20)؛ هیچ وابستگی بین بلوک‌ها نیست. · PLAN-R57 **mv معمولی check-then-rename race داشت**؛ v5.11 `renameat2(RENAME_NOREPLACE)` + قفل مقصد + inode-proof برای حذف پس از publish را انتخاب کرد (FIX 19؛ N40–N43).

## پیوست الف) موجودی کامل ۶۱ اکشن (Source: supabase/functions/admin-api/index.ts @ 2026-12-18؛ **تطبیق مجدد v5.9 FIX 07 — ۶۱/۶۱ نام و متد یکسان؛ شمارش Zone = ۴ public + ۱۳ auth + ۳۲ staff + ۱۲ staff-owner**)
Zone: `public` → بدون احراز؛ `auth` → احراز مشتری لازم؛ `staff` → gate کارکنان؛ `staff-owner` → فقط Owner.
| # | اکشن | متد | Zone/Gate | Side-Effect | Idempotent |
|---|---|---|---|---|---|
| 1 | health | any | public | ندارد | بله |
| 2 | store_info | GET | public | ندارد (خواندنی) | بله |
| 3 | reviews_list_public | GET | public | ندارد (خواندنی تأییدشده‌ها) | بله |
| 4 | abandoned_cart_run | POST | public — cron secret (`x-cron-secret`) | پردازش سبدهای رهاشده + پیامک/ایمیل (Mock در تست) | خیر |
| 5 | email_welcome | POST | auth | ارسال ایمیل خوش‌آمد | خیر |
| 6 | email_order_received | POST | auth | ارسال ایمیل تأیید سفارش | خیر |
| 7 | review_photo_upload | POST | auth | آپلود Storage (jpeg/png/webp ≤۲MB) | خیر |
| 8 | review_submit | POST | auth | INSERT دیدگاه | خیر |
| 9 | cart_sync | POST | auth | نوشتن سبد رهاشده | خیر |
| 10 | cart_clear | POST | auth | حذف سبد سرور | بله |
| 11 | cart_my | GET | auth | خواندن سبد | بله |
| 12 | profile_get | GET | auth | خواندن پروفایل | بله |
| 13 | profile_update | POST | auth | UPDATE پروفایل | خیر |
| 14 | profile_sync_phone | POST | auth | Auth admin update phone + sync پروفایل | خیر |
| 15 | my_orders | GET | auth | خواندن سفارش‌های خود | بله |
| 16 | place_order | POST | auth | INSERT سفارش + کسر موجودی + bump کوپن + ایمیل/SMS | **بله — idempotencyKey** |
| 17 | coupon_check | POST | auth | خواندن/quote کوپن (بدون مصرف) | بله |
| 18 | stats | GET | staff — perm reports | خواندن تجمیعی | بله |
| 19 | orders | GET | staff — perm orders | خواندن سفارش‌ها | بله |
| 20 | update_order | POST | staff — perm orders (seller فقط processing/shipped/delivered؛ owner همه) | UPDATE status + audit | خیر |
| 21 | update_order_data | POST | staff — perm orders | UPDATE یادداشت/دادهٔ داخلی | خیر |
| 22 | products | GET | staff — perm products | خواندن محصولات | بله |
| 23 | update_product | POST | staff — perm products | UPDATE محصول | خیر |
| 24 | product_save | POST | staff — perm products_manage | INSERT/UPDATE محصول | خیر |
| 25 | product_delete | POST | staff — perm products_manage | DELETE محصول | خیر |
| 26 | team_list | GET | staff-owner | خواندن تیم + permها | بله |
| 27 | team_create | POST | staff-owner | Auth admin create + INSERT پروفایل + permهای پیش‌فرض | خیر |
| 28 | team_update | POST | staff-owner | UPDATE پروفایل | خیر |
| 29 | team_set_blocked | POST | staff-owner | UPDATE is_blocked (owner بلاک‌ناپذیر) | خیر |
| 30 | team_set_role | POST | staff-owner | UPDATE role (owner تغییرناپذیر) | خیر |
| 31 | team_reset_password | POST | staff-owner | Auth admin set password (owner استثنا) | خیر |
| 32 | team_update_permissions | POST | staff-owner | UPSERT perm map | خیر |
| 33 | categories_list | GET | staff — perm categories | خواندن دسته‌ها | بله |
| 34 | category_save | POST | staff — perm categories | INSERT/UPDATE دسته | خیر |
| 35 | category_toggle | POST | staff — perm categories | UPDATE is_active | خیر |
| 36 | coupons_list | GET | staff — perm coupons | خواندن کوپن‌ها | بله |
| 37 | coupon_save | POST | staff — perm coupons | INSERT/UPDATE کوپن | خیر |
| 38 | coupon_toggle | POST | staff — perm coupons | UPDATE is_active | خیر |
| 39 | coupon_delete | POST | staff — perm coupons | DELETE کوپن | خیر |
| 40 | reviews_list | GET | staff — perm reviews | خواندن دیدگاه‌ها | بله |
| 41 | review_set_status | POST | staff — perm reviews | UPDATE status | خیر |
| 42 | review_delete | POST | staff — perm reviews | DELETE دیدگاه | خیر |
| 43 | misc_get | GET | staff — perm content | خواندن misc keys | بله |
| 44 | misc_set | POST | staff — perm content (**+ PR-KS: kill-switch فقط owner**) | UPSERT misc | خیر |
| 45 | settings_get | GET | staff — perm settings | خواندن تنظیمات | بله |
| 46 | settings_patch | POST | staff — perm settings | MERGE بخش‌های امن تنظیمات | خیر |
| 47 | audit_logs_list | GET | staff — perm logs | خواندن لاگ ممیزی | بله |
| 48 | carts_abandoned_list | GET | staff — perm orders | خواندن سبدهای رهاشده | بله |
| 49 | cart_remind | POST | staff — perm orders | ارسال SMS/ایمیل یادآوری | خیر |
| 50 | conversion_funnel | GET | **staff-owner (کد: `isOwner` اجباری — v5.9 FIX 07)** | خواندن تجمیعی قیف فروش | بله |
| 51 | sms_logs_list | GET | staff — perm logs | خواندن لاگ پیامک | بله |
| 52 | security_events_list | GET | staff — perm logs | خواندن رویدادهای امنیتی | بله |
| 53 | email_status | GET | staff — perm email | خواندن وضعیت ایمیل | بله |
| 54 | email_broadcast_count | GET | staff — perm email | شمارش مخاطبان ایمیل‌دار | بله |
| 55 | email_logs_list | GET | staff — perm email | خواندن لاگ ایمیل | بله |
| 56 | email_send | POST | staff — perm email | ارسال ایمیل تکی | خیر |
| 57 | email_broadcast | POST | staff — perm email | ارسال ایمیل همگانی | خیر |
| 58 | assistant_plan | POST | **staff-owner** | LLM (تا ۳ دور) + proposed action (بدون اعمال خودکار) | خیر |
| 59 | secrets_list | GET | **staff-owner** | خواندن وضعیت/متادیتای secretها (مقدار حساس هرگز) | بله |
| 60 | secrets_update | POST | **staff-owner** | upsert secret + audit + `secret_update` event | خیر |
| 61 | secrets_clear | POST | **staff-owner** | DELETE secret + audit | خیر |

## پیوست ب) Action Matrix کامل — ۶۱ اکشن (REGR-01…REGR-61؛ **v5.9 FIX 07: کل Matrix با کد واقعی تطبیق داده شد**؛ `conversion_funnel` = staff-owner؛ `carts_abandoned_list`/`cart_remind`: isOwner||isAdmin؛ بقیه بدون تغییر؛ صفر rename/حذف/ادغام)

**Source:** `supabase/functions/admin-api/index.ts` @ 2026-12-18 (کد در v5.9 FIX 07 **دوباره** مکانیکی خوانده شد: ۶۱/۶۱ نام اکشن و متد یکسان با پیوست الف؛ Zone واقعی = ۴ public + ۱۳ auth + ۳۲ staff + ۱۲ staff-owner). **قرارداد معنایی بدون تغییر است:** هیچ نام، Zone، Gate یا Permissionی در این پلن تغییر نمی‌کند؛ این Matrix فقط **ثبتِ رفتارِ واقعیِ کد** + تعریف تست‌های رگرسیون است.

**قرارداد (v5.6 FIX 05):**
- نگاشت ۱:۱ با پیوست الف: هر اکشن `#` دقیقاً همان اکشن پیوست الف/§۱۱ است؛ **هیچ اکشنی حذف/ادغام/تغییر نام نمی‌شود**؛ `REGR-01…REGR-61` = همین ۶۱ ردیف.
- تست‌های رگرسیون در `tests/dispatch.*.test.ts` (T؛ هرگز Prod) برای **هر ردیف**: guest (بدون JWT) · مشتری احرازشده (role=customer) · staff بدون perm · staff/owner با perm · روش نامعادل (⇒ سقوط به `404 unknown action`) · متد اشتباه · `blocked` (⇒ 403).
- **اکشن‌های public هرگز «401» فرض نمی‌شوند**؛ 4 (abandoned_cart_run) فقط با `x-cron-secret` معتبر ⇒ 200 وگرنه 403.
- اکشن‌های **auth** با guest ⇒ **401** اجباری‌اند؛ **staff** ⇒ 401 (guest) / 403 (مشتری یا بدون perm)؛ **staff-owner** ⇒ 401/403؛ فقط owner ⇒ 200.
- خروجی‌های هر ردیف قفل‌شده‌اند (shape + HTTP + نوع خطا)؛ تغییر هر کدام = شکستن قرارداد = نیازمند تأیید صریح شما.
- **اختلاف‌های ثبت‌شدهٔ appendix↔کد** (رفتار فعلی حفظ؛ هیچ تغییری بدون تصمیم شما): ② `carts_abandoned_list` و ③ `cart_remind` — appendix: perm orders؛ کد: isOwner||isAdmin (seller ⇒ 403). ④ `update_order` — seller فقط سه وضعیت. ⑤ `email_order_received` — غیر staff فقط سفارش خودش. ① `conversion_funnel` **در v5.9 به Zone واقعی‌اش (staff-owner) اصلاح شد** — رفتار کد تغییر نکرد؛ فقط سند تطبیق داده شد. همه در §۲۳ آمده‌اند.
- کدهای موفق همگی **200** هستند (API جدید 201 برنمی‌گرداند)؛ خطا: 400 (اعتبارسنجی) · 401 (احراز) · 403 (دسترسی) · 404 (ناشناخته/یافت نشد) · 502 (موتور خارجی) · 500 (خطای داخلی).

| REGR # | اکشن | Zone | JWT | Gate / Permission (کُد واقعی) | Guest | مشتری احرازشده | Staff/بدون دسترسی | HTTP موفق | Shape موفق | یادداشت |
|---|---|---|---|---|---|---|---|---|---|---|
| REGR-01 | `health` | public | خیر | بدون gate (هر متدی) | 200 `{ok:true,service:"yehja-admin-api"}` | 200 | n/a | 200 | `{ok:true,service}` | pre-auth؛ هر متدی |
| REGR-02 | `store_info` | public | خیر | public GET | 200 `{store:{…}}` | 200 | n/a | 200 | `{store:{…}}` | فقط GET؛ whitelist کلیدها |
| REGR-03 | `reviews_list_public` | public | خیر | public GET | 200/400 | 200/400 | n/a | 200 | `{reviews:[…]}` | productId الزامی ⇒ 400 |
| REGR-04 | `abandoned_cart_run` | public | خیر (cron secret) | هدر `x-cron-secret` = `ABANDONED_CART_CRON_SECRET` | 403 بدون secret / با secret ⇒ 200 | همان | n/a | 200 | `{ok:true,…}` | POST؛ mock در تست؛ بدون secret هرگز 200 نیست |
| REGR-05 | `email_welcome` | auth | بله | auth (خود کاربر) | 401 | 200/200 (sent:false اگر disabled/no_email/already) | n/a | 200 | `{sent:bool,reason?}` |  |
| REGR-06 | `email_order_received` | auth | بله | auth — سفارش خودش؛ staff هر سفارشی | 401 | 200/200/403/400 | staff مسلط | 200 | `{sent:bool,reason?}` | سفارش دیگران (غیر staff) ⇒ 403 |
| REGR-07 | `review_photo_upload` | auth | بله | auth + is_blocked=false | 401 | 200/400/403/502 | n/a | 200 | `{url}` | فقط jpeg/png/webp ≤۲MB — §۵ب/M4 |
| REGR-08 | `review_submit` | auth | بله | auth + is_blocked=false | 401 | 200/400/403/404 | n/a | 200 | `{ok:true}` | rating ۱–۵ |
| REGR-09 | `cart_sync` | auth | بله | auth + is_blocked=false | 401 | 200 | n/a | 200 | `{ok:true[,cleared:true]}` |  |
| REGR-10 | `cart_clear` | auth | بله | auth | 401 | 200 | n/a | 200 | `{ok:true}` | idempotent |
| REGR-11 | `cart_my` | auth | بله | auth | 401 | 200 | n/a | 200 | `{items:[…]}` | GET |
| REGR-12 | `profile_get` | auth | بله | auth + is_blocked=false | 401 | 200/403 | n/a | 200 | `{profile:{…}}` |  |
| REGR-13 | `profile_update` | auth | بله | auth + is_blocked=false | 401 | 200/400/403 | n/a | 200 | `{profile:{…}}` | کدپستی ۱۰ رقم |
| REGR-14 | `profile_sync_phone` | auth | بله | auth + is_blocked=false | 401 | 200/400/403/500 | n/a | 200 | `{ok:true,phone,profile}` | re-read از Auth |
| REGR-15 | `my_orders` | auth | بله | auth | 401 | 200/403 | n/a | 200 | `{orders:[…]}` | فقط سفارش خود |
| REGR-16 | `place_order` | auth | بله | auth + is_blocked=false + idempotencyKey | 401 | 200/400/403 | n/a | 200 | `{ok:true,order}` یا `{ok:true,deduplicated:true,order}` | تنها اکشن idempotent اجباری (idempotencyKey) |
| REGR-17 | `coupon_check` | auth | بله | auth | 401 | 200/400/403 | n/a | 200 | `{ok:true,code,discount}` | بدون مصرف کوپن |
| REGR-18 | `stats` | staff | بله | staff + perm `reports` | 401 | 403 | 403 | 200 | `{orders,revenue,products,pending}` | GET |
| REGR-19 | `orders` | staff | بله | staff + perm `orders` | 401 | 403 | 403 | 200 | `{orders:[…]}` | GET |
| REGR-20 | `update_order` | staff | بله | staff + perm `orders`؛ seller فقط `processing`/`shipped`/`delivered` | 401 | 403 | 403؛ seller خارج از سه وضعیت ⇒ 403 | 200 | `{ok:true}` | owner همهٔ وضعیت‌ها |
| REGR-21 | `update_order_data` | staff | بله | staff + perm `orders` | 401 | 403 | 403 | 200 | `{ok:true}` | id الزامی ⇒ 400 |
| REGR-22 | `products` | staff | بله | staff + perm `products` | 401 | 403 | 403 | 200 | `{products:[…]}` | GET |
| REGR-23 | `update_product` | staff | بله | staff + perm `products` | 401 | 403 | 403 | 200 | `{ok:true}` | id الزامی |
| REGR-24 | `product_save` | staff | بله | staff + perm `products_manage` | 401 | 403 | 403 | 200 | `{product:{…}}` | slug regex؛ price≥1000 |
| REGR-25 | `product_delete` | staff | بله | staff + perm `products_manage` | 401 | 403 | 403 | 200 | `{ok:true}` | DELETE روی rest؛ POST در API |
| REGR-26 | `team_list` | staff-owner | بله | owner فقط | 401 | 403 | 403 | 200 | `{users:[…]}` | GET؛ staff غیر owner ⇒ 403 |
| REGR-27 | `team_create` | staff-owner | بله | owner فقط | 401 | 403 | 403 | 200 | `{user:{…,permissions,login_path}}` | role ∈ admin/seller/customer |
| REGR-28 | `team_update` | staff-owner | بله | owner فقط | 401 | 403 | 403 | 200 | `{user:{…}}` | id الزامی |
| REGR-29 | `team_set_blocked` | staff-owner | بله | owner فقط؛ حساب owner بلاک‌ناپذیر | 401 | 403 | 403 | 200/400 | `{user:{…}}` | owner ⇒ 400 |
| REGR-30 | `team_set_role` | staff-owner | بله | owner فقط؛ role owner تغییرناپذیر | 401 | 403 | 403 | 200/400 | `{user:{…}}` | owner ⇒ 400 |
| REGR-31 | `team_reset_password` | staff-owner | بله | owner فقط؛ owner استثنا | 401 | 403 | 403 | 200/400 | `{ok:true}` | رمز ≥۶ و ≤۱۲۸ |
| REGR-32 | `team_update_permissions` | staff-owner | بله | owner فقط | 401 | 403 | 403 | 200/400 | `{permissions:{…}}` | UPSERT perm map |
| REGR-33 | `categories_list` | staff | بله | staff + perm `categories` | 401 | 403 | 403 | 200 | `{categories:[…]}` | GET |
| REGR-34 | `category_save` | staff | بله | staff + perm `categories` | 401 | 403 | 403 | 200/400 | `{category:{…}}` | slug `[a-z0-9-]+` |
| REGR-35 | `category_toggle` | staff | بله | staff + perm `categories` | 401 | 403 | 403 | 200/400 | `{category:{…}}` | is_active boolean |
| REGR-36 | `coupons_list` | staff | بله | staff + perm `coupons` | 401 | 403 | 403 | 200 | `{coupons:[…]}` | GET |
| REGR-37 | `coupon_save` | staff | بله | staff + perm `coupons` | 401 | 403 | 403 | 200/400 | `{coupon:{…}}` | code 3–32 [A-Z0-9-]؛ percent 1–100 |
| REGR-38 | `coupon_toggle` | staff | بله | staff + perm `coupons` | 401 | 403 | 403 | 200/404 | `{coupon:{…}}` |  |
| REGR-39 | `coupon_delete` | staff | بله | staff + perm `coupons` | 401 | 403 | 403 | 200 | `{ok:true}` | id الزامی |
| REGR-40 | `reviews_list` | staff | بله | staff + perm `reviews` | 401 | 403 | 403 | 200 | `{reviews:[…]}` | GET |
| REGR-41 | `review_set_status` | staff | بله | staff + perm `reviews` | 401 | 403 | 403 | 200/400/404 | `{review:{…}}` | status ∈ pending/approved/rejected |
| REGR-42 | `review_delete` | staff | بله | staff + perm `reviews` | 401 | 403 | 403 | 200 | `{ok:true}` | id الزامی |
| REGR-43 | `misc_get` | staff | بله | staff + perm `content` | 401 | 403 | 403 | 200 | `{misc:[…]}` | GET |
| REGR-44 | `misc_set` | staff | بله | staff + perm `content`؛ **+PR-KS: کلید kill-switch فقط owner** | 401 | 403 | 403 | 200/400 | `{ok:true,key}` | banners/faqs/pages/shippingMethods |
| REGR-45 | `settings_get` | staff | بله | staff + perm `settings` | 401 | 403 | 403 | 200 | `{settings …}` یا `null` | GET |
| REGR-46 | `settings_patch` | staff | بله | staff + perm `settings` | 401 | 403 | 403 | 200/400 | `{settings:{…}}` | merge فقط فیلدهای امن |
| REGR-47 | `audit_logs_list` | staff | بله | staff + perm `logs` | 401 | 403 | 403 | 200 | `{logs:[…]}` | GET |
| REGR-48 | `carts_abandoned_list` | staff | بله | perm `orders`؛ **کد: `isOwner` یا `isAdmin` (seller ⇒ 403)** | 401 | 403 | 403 (seller) | 200 | `{carts:[…]}` | GET؛ اختلاف appendix↔کد ثبت شد — §۲۳ |
| REGR-49 | `cart_remind` | staff | بله | perm `orders`؛ **کد: `isOwner` یا `isAdmin`** | 401 | 403 | 403 (seller) | 200 | `{ok:true,…}` | SMS/ایمیل mock در تست |
| REGR-50 | `conversion_funnel` | **staff-owner** | بله | **کد: `isOwner` اجباری (v5.9 FIX 07 تطبیق داده شد)** | 401 | 403 | 403 | 200 | `{funnel:{d30:{…},d7:{…}}}` | owner⇒200؛ seller/staff⇒403 — §۲۳ (رفتار تغییر نکرد؛ فقط سند) |
| REGR-51 | `sms_logs_list` | staff | بله | staff + perm `logs` | 401 | 403 | 403 | 200 | `{logs:[…]}` | GET |
| REGR-52 | `security_events_list` | staff | بله | staff + perm `logs` | 401 | 403 | 403 | 200 | `{events:[…]}` | GET |
| REGR-53 | `email_status` | staff | بله | staff + perm `email` | 401 | 403 | 403 | 200 | `{configured:bool,from}` | GET |
| REGR-54 | `email_broadcast_count` | staff | بله | staff + perm `email` | 401 | 403 | 403 | 200 | `{count:number}` | GET |
| REGR-55 | `email_logs_list` | staff | بله | staff + perm `email` | 401 | 403 | 403 | 200 | `{logs:[…]}` | GET |
| REGR-56 | `email_send` | staff | بله | staff + perm `email` | 401 | 403 | 403 | 200/400/502 | `{ok:true,id}` | fail-closed |
| REGR-57 | `email_broadcast` | staff | بله | staff + perm `email` | 401 | 403 | 403 | 200/400/502 | `{sent,failed,skipped}` | fail-closed؛ صفر ارسال واقعی در تست |
| REGR-58 | `assistant_plan` | staff-owner | بله | owner فقط | 401 | 403 | 403 | 200/400/502 | `{reply, quick, action}` (`action=null` در حالت read) | LLM؛ proposed action بدون اعمال خودکار |
| REGR-59 | `secrets_list` | staff-owner | بله | owner فقط | 401 | 403 | 403 | 200 | `{secrets:[…]}` | GET؛ مقدار حساس هرگز |
| REGR-60 | `secrets_update` | staff-owner | بله | owner فقط | 401 | 403 | 403 | 200/400 | `{secret,secrets}` | audit + event `secret_update` |
| REGR-61 | `secrets_clear` | staff-owner | بله | owner فقط | 401 | 403 | 403 | 200/400 | `{secret,secrets}` | DELETE secret + audit |

**پوشش تست:** هر ردیف بالا = حداقل یک assertion رگرسیون در T (نام تست پیشنهادی `tests/dispatch.<action>.test.ts`). هیچ‌کدام تاکنون اجرا نشده‌اند (§۲۲).

## ۲۰) جدول مقایسهٔ v5.9 و v5.10 (Critical Safety Corrections & Independent Static Audit) — جدول v5.10 → v5.11 در §۳۰ انتهای سند است
**فایل‌های v5.9 و قبل‌تر دست‌نخورده باقی ماندند** (`PHASE_01_PLAN_v5.9.md`). جدول v5.8→v5.9 در سند v5.9 محفوظ است. وضعیت‌ها فقط از مجموعه: FIXED IN DOCUMENT / NEEDS STATIC VALIDATION / NEEDS TEST IN T / NEEDS OWNER APPROVAL / BLOCKED / NOT APPLICABLE.
**فایل‌های v5.8 و قبل‌تر دست‌نخورده باقی ماندند** (`PHASE_01_PLAN_v5.8.md`). جدول مقایسهٔ v5.7→v5.8 در سند v5.8 محفوظ است. **جدول زیر ماتریس v5.8→v5.9 را که در سند v5.9 ثبت شده نگه می‌دارد (برای رجوع)؛ جدول v5.9→v5.10 در انتهای همین بخش آمده است.**

| # | حوزه | v5.8 | اصلاح در v5.9 | محل | وضعیت |
|---|---|---|---|---|---|
| 1 | Local Guard | گارد local بلافاصله به DB وصل می‌شد؛ createdb ضمنی؛ SSL_ROOTCERT برای local هم خواسته می‌شد | **FIX 01**: مسیر local بدون TLS؛ `SSL_ROOTCERT` فقط Supabase؛ ابتدا **کاتالوگ سرور** (`pg_database`)؛ وجود ⇒ FATAL (هرگز auto-drop/rebuild)؛ ساخت فقط با `DRILL_CREATE_DB=1` (تأیید مالک)؛ `createdb` خودش خطا می‌دهد اگر موجود باشد؛ **fingerprint+canary پس از ساخت**؛ گارد Prod/Drill کاملاً مستقل؛ G1–G12 | §۲.۳/§۲.۳-ب | FIXED IN DOCUMENT / NEEDS TEST IN T / NEEDS OWNER APPROVAL |
| 2 | Protocol A | placeholder `SELECT ... ؛` در `snapshot_all.sql`؛ هرگز «اسکریپت کامل» نبود | **FIX 02**: اسکریپت کامل: counts تا‌شده به `UNION ALL` + chunk-hash از `make_side` (cfg کامنت SQL) + seq metadata + WAL edges، **همه در یک نشست و یک REPEATABLE READ READ ONLY**؛ صفر placeholder؛ صفر PII؛ `pg_dump` snapshot مستقل اعلام شد | §۲.۴-ح | FIXED IN DOCUMENT / NEEDS STATIC VALIDATION / NEEDS TEST IN T / NEEDS OWNER APPROVAL |
| 3 | Protocol B | پنجرهٔ LSN + window_rows ولی هیچ روش Row-level attribution مشخص نبود؛ LSN تلویحاً کافی به‌نظر می‌رسید | **FIX 03**: dump = snapshot «قبل»؛ post-window PK-snapshot با هش ردیف (بدون PII)؛ نسبت داخل-پنجره/پس از-پنجره/**غیرقابل‌انتساب ⇒ H1=Partial/Blocked**؛ فقدان CDC/logical decoding و پوشش audit = محدودیت صریح؛ artifact attribution جزو بسته نیست | §۲.۴-ح/§۲.۲ | FIXED IN DOCUMENT / NEEDS OWNER APPROVAL / NEEDS TEST IN T |
| 4 | ACL compare | کلید diff شامل `grantor` بود (attribution با پرویلج مخلوط می‌شد)؛ اجرای REVOKE بدون feasibility؛ Attribution از دست می‌رفت بی‌صدا | **FIX 04**: کلید = `(object_key, grantee, priv)`؛ `acl_grantor_report.txt` جدا؛ GRANTها با `SET LOCAL ROLE <grantor>`؛ **پیش‌شرط اجباری REVOKE** (superuser ∨ self ∨ member) وگرنه **H1=Blocked**؛ `REVOKE GRANT OPTION FOR` مستقل؛ Syntax whitelist (PG 17)؛ Full فقط با ۷ شرط گام ۱۰؛ تست ۷ لایه در T | §۲.۴-ز | FIXED IN DOCUMENT / NEEDS STATIC VALIDATION / NEEDS TEST IN T / NEEDS OWNER APPROVAL |
| 5 | Backup | پنج عضو بدون Manifest؛ تأیید پس از move ناقص | **FIX 05**: **بستهٔ ۶‌عضوی** (`.age` + دو sha256 + window_start + window_end + **manifest.txt**)؛ نام یکتا (mktemp)؛ هیچ overwrite؛ انتقال بسته؛ **verify همهٔ اعضا post-move (size+sha256)**؛ partial move ⇒ حذف اعضای همان اجرا + FATAL؛ **Complete فقط پس از تأیید هر ۶ عضو**؛ artifact attribution جدا است | §۲.۲ | FIXED IN DOCUMENT / NEEDS TEST IN T / NEEDS OWNER APPROVAL |
| 6 | Chunked Hash | `gen_*.sql` خام `__cfg__` داشت (psql آن را fatal می‌گرفت)؛ محدودیت حافظه با فرمول ادعا می‌شد؛ SQL هرگز مکانیکی syntax-چک نشد | **FIX 06**: `__cfg__` ⇒ کامنت SQL؛ بلوک‌های SQL با بررسی مکانیکیِ ساختاری راستی‌آزمایی شدند (QC §۲۸؛ نه پارسر کامل — اعتبار فقط با T)؛ `ROWS_CAP` یکسان (`cmp`)؛ oversize/NULL/duplicates تعریف شد؛ skew fixtures حفظ؛ **محدودیت حافظه فقط با اندازه‌گیری RSS در T** (≥۲۵۶MB بودجهٔ پیشنهادی) | §۲.۴-ج/§۲.۴-ب | FIXED IN DOCUMENT / NEEDS STATIC VALIDATION / NEEDS TEST IN T |
| 7 | API Contract | ۶۱ اکشن «تطبیق داده شد» ادعا شده بود ولی `conversion_funnel` در reports Zone بود در حالی که کد `isOwner` اجباری دارد | **FIX 07**: تطبیق مکانیکی ۶۱/۶۱ نام و متد با `index.ts`؛ Zone واقعی = **۴ public + ۱۳ auth + ۳۲ staff + ۱۲ staff-owner**؛ REGR-50 و متن‌های Zone اصلاح شد؛ **صفر تغییر رفتار**؛ `carts_abandoned_list`/`cart_remind` همچنان «isOwner یا isAdmin» ثبت‌شده؛ appendix↔کد به‌روز شد | §۶/§۱۱/پیوست الف/ب/§۲۰ | FIXED IN DOCUMENT / NEEDS STATIC VALIDATION |
| 8 | Coverage QC | هیچ گزارش مکانیکی QC در خود سند نبود | v5.9 §۲۸: همهٔ بلوک‌های bash با `bash -n` سبز؛ SQL placeholderها صفر؛ fence/table/backtick متوازن؛ ارجاعات § بررسی شد؛ ایست فایل‌های قبلی با md5 | §۲۸ | FIXED IN DOCUMENT |
| 9 | Gate order | §۱/§۱۵/§۱۷ | **بدون تغییر**؛ H1 فقط به G1–G12/بسته/Attribution/feasibility مجهز شد | §۱/§۱۵/§۱۷/§۱۷-الف | FIXED IN DOCUMENT / NOT APPLICABLE |
| 10 | Scope/قرارداد | Retail-only / Vite / ۶۱ اکشن / Trigger / PLAN ONLY | **بدون تغییر**؛ حتی در حالی که Zone اصلاح شد، هیچ رفتار اجرایی تغییر نکرد | سراسر | NOT APPLICABLE (حفظ) |
| 11 | سند | v5.8 مستقل | **v5.8 دست‌نخورده**؛ v5.9 سند مستقل جداگانه | فایل | FIXED IN DOCUMENT |
| 12 | v5.8-artifact | snapshot Protocols rich but consistent | ACL گام ۱ grantor note اصلاح شد؛ گام ۳/۴/۵ بازنویسی؛ گام ۱۰: ۷ شرط؛ attribution artifact مستند شد | §۲.۴-ح/ز | FIXED IN DOCUMENT |
| 13 | Memory bound | فرمول سقف MB را اثبات می‌دانست | فرمول فقط **مدل** است؛ T measurement اجباری (`/usr/bin/time -v` یا مشابه) | §۲.۴/§۲۲/§۲۶ | FIXED IN DOCUMENT / NEEDS TEST IN T |

**جدول v5.9 → v5.10 (Fixes 08–16):**
| # | حوزه | v5.9 | اصلاح در v5.10 | محل | وضعیت |
|---|---|---|---|---|---|
| 1 | Backup Cleanup | پس از انتشار عضو‌به‌عضو، `rm -f "${DEST_DIR}/${PKG_ID}"* "${DEST_DIR}/yehja-public-"*` — wildcard می‌توانست بسته‌های دیگر را حذف کند | **FIX 08**: حذف wildcard؛ staging در مقصد؛ انتشار فقط با `rename(2)` اتمیک دایرکتوری؛ پاک‌سازی فقط mktemp-derived این اجرا؛ هیچ بستهٔ قدیمی/فایل بی‌ربط لمس نمی‌شود | §۲.۲ | FIXED IN DOCUMENT / NEEDS TEST IN T |
| 2 | Manifest Integrity | اعتبارسنجی فقط «manifest غیرخالی» | **FIX 09**: validate_package کامل (۵ رکورد داده؛ exact names؛ no dup/traversal/absolute/extra؛ symlink-safe؛ sha256+size؛ ۶ عضو exact؛ manifest hash قبل/بعد)؛ Complete فقط پس از PASS | §۲.۲ | FIXED IN DOCUMENT / NEEDS TEST IN T |
| 3 | Restore Input | ورودی = مسیر فایل `.age` + checksum جدا | **FIX 10**: ورودی = دایرکتوری بستهٔ کامل؛ validation پیش از decrypt؛ `pg_restore --list` TOC gate؛ fail-closed در هر مرحله؛ N1–N10 همگام | §۲.۳ | FIXED IN DOCUMENT / NEEDS TEST IN T |
| 4 | Local createdb | ساخت DB در گارد انجام می‌شد اما «مسیر الف» `createdb` دوم می‌زد | **FIX 11**: createdb دوم حذف شد؛ فقط اتصال ساخت‌شده/وری‌فای‌شده؛ conninfo به‌عنوان conninfo (نه dbname موقعیتی)؛ تست N27 | §۲.۳ | FIXED IN DOCUMENT / NEEDS TEST IN T |
| 5 | ACL feasibility | `pg_has_role(g, 'MEMBER')` — امضای اشتباه + interpolation | **FIX 12**: `pg_has_role(current_user, to_regrole(:'g'), 'MEMBER')`؛ superuser/exact/member؛ grant ≠ revoke feasibility (گام ۴-ب)؛ fail-closed؛ N28–N32 | §۲.۴-ز | FIXED IN DOCUMENT / NEEDS STATIC VALIDATION / NEEDS TEST IN T |
| 6 | Strict mode | گارد Drill/Prod و fragmentها `set -euo pipefail` نداشتند | **FIX 13**: همهٔ اسکریپت‌های مستقل strict شدند؛ failed decrypt به pg_restore نمی‌رسد؛ N2/N33 | همهٔ بلوک‌های bash | FIXED IN DOCUMENT / NEEDS STATIC VALIDATION |
| 7 | Attribution | قبل/بعد concept بدون پیاده‌سازی کامل؛ برچسب‌های inside/after-window قطعی‌نما | **FIX 14**: طراحی کامل observed-not-proven؛ PK discovery (incl. composite + no_pk)؛ per-table post-window snapshot + validation؛ سه مقایسه؛ کلاس‌های insert/update/delete/unattributable؛ گزارش قطعی؛ هرگز «قطعی inside-window» بدون CDC/audit | §۲.۴-ح | FIXED IN DOCUMENT / NEEDS TEST IN T / NEEDS OWNER APPROVAL |
| 8 | Credentials | claim کلی «متغیرهای محیطی نادیده گرفته می‌شوند» نادرست | **FIX 15**: جدول صریح منابع libpq (§۲.۳-ج): conninfo vs env vs PGPASSFILE/PGPASSWORD/prompt؛ PGSERVICE استفاده نمی‌شود؛ نبود credential ⇒ fail-closed | §۲.۳-ج | FIXED IN DOCUMENT |
| 9 | QC honesty | چند «PASS» بیش از واقعیتِ استاتیک بود | **FIX 16**: §۲۸ با برچسب‌های دقیق؛ V3/V4/V5/V6/V8/V12 ⇒ STATIC REVIEW؛ NOT RUN برای اجرا؛ هیچ «تست سبز» | §۲۸ | FIXED IN DOCUMENT |
| 10 | Scope/Contract | Retail-only/Vite/TS/Supabase؛ ۶۱ اکشن؛ trigger | **بدون تغییر** — هیچ رفتار اجرایی/قرارداد/Zone تغییر نکرد | سراسر | NOT APPLICABLE (حفظ) |
| 11 | Prior files | v5.8 منبع | **v5.9 دست‌نخورده** — md5 در §۲۸ ثبت؛ v5.10 فقط فایل جدید | فایل | FIXED IN DOCUMENT |

**جدول v5.10 → v5.11** در **§۳۰** انتهای سند آمده است (به همراه فهرست کامل FIX 17–29 با محل/وضعیت/تست).

## ۲۱) فهرست ایرادهای اصلاح‌شده (v5.8 → v5.12) — Fixes List
**اصلاحات v5.12 (FIX 01–13؛ خلاصه؛ جزئیات در §۳۰-پیوست):**
۱. **renameat2 واقعی (FIX 01):** libc `renameat2(RENAME_NOREPLACE)` از طریق ctypes wrapper با AT_FDCWD؛ errnoهای EEXIST/ENOSYS/EINVAL/EXDEV نگاشت صریح؛ probe واقعی پیش از هر dump روی همان filesystem مقصد؛ بدون هیچ fallback (نه mv/shutil/os.replace).
۲. **Permission arithmetic (FIX 02):** `0o022` حذف شد؛ `8#022` (ده‌دهی ۱۸) + runtime در bash تأیید شد (760/770/775/777 رد؛ 755/700 قبول).
۳. **Dependency preflight کامل (FIX 03):** استخراج مکانیکی وابستگی‌های Backup/Restore؛ `git` fail-closed (نه pwd fallback)؛ پیش از هر تغییر وضعیت.
۴. **ACL Revoke واقعی (FIX 04):** sections per grantor + `acl_revoke_approved.sql` فقط اجرای فایل تأییدشده؛ revoke ردشده ⇒ H1=Blocked.
۵. **Post-replay diff واقعی (FIX 05):** `_post_*` بازخوانی + `diff_<layer>.sql`؛ `post_replay_diff.txt` باید موجود/regular/بدون tuple باشد؛ `test ! -s` حذف شد.
۶. **pk_json واقعی (FIX 06):** `jsonb_build_array(...)::text` از generator واقعی؛ TSV بدون مقدار خام PK؛ N47 روی خروجی واقعی.
۷. **Protocol A timestamps (FIX 07):** `clock_timestamp()` برای زمان‌های مشاهده‌ای؛ `txid`/`now()` جداگانه به‌عنوان «زمان تراکنش»؛ هیچ ادعای commit-time.
۸. **Chunk bytes + settings (FIX 08):** جداکننده‌های `E'\n'` در cap/byte_count لحاظ؛ `ROWS_CAP=FLOOR((1048576+1)/(max_row_bytes+1))`؛ `__cfg__ version=5.13`؛ تنظیمات نشست Prod/Drill یکسان.
۹. **Orchestration صریح (FIX 09):** انتقال اتصال بین restore↔§۲.۴ با پارامتر صریح؛ هیچ رشتهٔ اتصال در لاگ؛ PGPASSFILE/SSL_ROOTCERT.
۱۰. **Temp-space صریح (FIX 10):** `mktemp` فقط زیر `YK_TMPDIR`/`TMPDIR`؛ fstype از `findmnt`؛ tmpfs/ramfs یا `YK_TMP_ALLOW_DISK=1`؛ وگرنه توقف.
۱۱. **هویت Instance محلی (FIX 11):** `YK_INSTANCE_ID` + marker `yehja.drill_instance` + port check؛ port-forward لو می‌رود؛ گیت C2 پوشش relation/routine/type/operator/policy/rule/conversion برای public.
۱۲. **Manifest authenticity (FIX 12):** integrity ≠ authenticity؛ `EXPECTED_MANIFEST_SHA256` الزامی؛ پیش از decrypt recompute/تطبیق؛ خارج از بسته در گزارش H1.
۱۳. **QC صادقانه (FIX 13):** `bash -n` از runtime arithmetic جدا؛ os.renameat2 claim مردود؛ V17–V20 NOT RUN؛ نسخهٔ فعلی = v5.12.

**اصلاحات v5.11 (FIX 17–29):**
۱. **Backup Destination & Permission Safety (FIX 17):** مقصد = دایرکتوری اختصاصی canonical؛ رد `/`/home/repo/سیستم؛ symlink/traversal fail-closed؛ مجوز ۷۰۰ فقط روی ساختهٔ این اجرا؛ مقصد موجود فقط بررسی (هرگز chmod)؛ «خارج از Repository» مکانیکی؛ dependency preflight کامل (در v5.12 به libc renameat2 از طریق ctypes + probe واقعی تکامل یافت)؛ N34–N38.
۲. **Plaintext Protection (FIX 18):** سیاست فضای موقت (TMPDIR tmpfs/رمزشده ترجیح داده می‌شود)؛ trap ≠ SIGKILL؛ هیچ ادعای حذف امن SSD/CoW/Journaling/Snapshot؛ §۲.۲-Incident.
۳. **Atomic No-Replace Publish (FIX 19؛ v5.12 FIX 01):** libc `renameat2(RENAME_NOREPLACE)` + قفل مقصد + pre-publish re-check + inode-proof حذف پس از publish؛ fail-closed بدون RENAME_NOREPLACE؛ N39–N43.
۴. **Restore Single Executable Flow (FIX 20):** `restore_drill.sh` جریان واحد (Guard→Validation→Decrypt→Hash→TOC→Extensions→Restore→Post→Cleanup)؛ «مسیر الف/ب» مستقل حذف شد؛ گیت C2 افزوده شد.
۵. **Fresh Destination Attestation (FIX 21):** گیت C2؛ صفر شیء غیرسیستمی public در هر دو مسیر؛ N44.
۶. **Restore Error Handling & FAILED/TAINTED (FIX 22):** `pg_restore --exit-on-error --single-transaction`؛ تحلیل سازگاری صریح؛ مقصد ناقص ⇒ TAINTED؛ retry فقط مقصد جدید؛ N4b/N6/N7/N8 همگام؛ N45.
۷. **Extension Handling (FIX 23):** حذف `|| echo WARN`؛ ON_ERROR_STOP صریح؛ required/optional/expected-absent + راستی‌آزمایی SELECT؛ عدم تطابق ⇒ FATAL با نام دقیق.
۸. **ACL SET Feasibility (FIX 24):** `pg_has_role(..., 'SET')`؛ superuser/exact/SET-member؛ chainهای SET TRUE/FALSE؛ N28/N29 همگام؛ تست‌های مثبت/منفی.
۹. **ACL Grant Filtering واقعی (FIX 25):** `sections/NNNN.sql` + `acl_grant_sections.tsv`؛ `acl_grant_approved.sql` فقط sections تأییدشده؛ `acl_grant.sql` کامل هرگز اجرا نمی‌شود؛ راستی‌آزمایی کاتالوگی پس از replay؛ N46.
۱۰. **Protocol B Type-safe (FIX 26):** استراتژی collatable/non-collatable؛ `pk_json` escapeشده؛ تنظیمات نشست یکسان Prod/Drill؛ Query Generator واقعی (`gen_attr.sql`) با `%I`؛ N47.
۱۱. **M4-A vs Production policy (FIX 27):** ممنوعیت مطلق باقی ماند؛ M4-A فقط به‌عنوان استثنای **M4-A-EXC** (گیت مستقل + Snapshot + Rollback + تأیید صریح مالک).
۱۲. **QC واقعی (FIX 28):** §۲۸ از نو؛ استخراج بلوک‌های مستقل + `bash -n`؛ اسکن placeholderها؛ Template labels؛ هیچ PASS استاتیک «تست» نیست.
۱۳. **Text & Consistency (FIX 29):** «SHA-۲۵۶بیتی»؛ تاریخ سند ۲۰۲۶-۱۲-۰۸ (آسیا/تهران-مبنا؛ UTC برای artifactها)؛ همهٔ وضعیت‌ها از مجموعه‌ی مجاز؛ N1–N50 همگام؛ همگامی §۲.۲/§۲.۳/§۲.۴/§۱۵/§۱۷/§۲۲/§۲۵/§۲۶/§۲۸.
**اصلاحات v5.10 (FIX 08–16):**
۱. **Backup Cleanup Isolation (FIX 08):** staging داخل مقصد + انتشار `rename(2)` اتمیک؛ پاک‌سازی فقط این اجرا؛ N11–N14.
۲. **Manifest Integrity (FIX 09):** `yehja-backup-package-v2`؛ validate_package کامل؛ N15–N26.
۳. **Restore Package Validation (FIX 10):** ورودی = بستهٔ کامل؛ TOC gate (`pg_restore --list`)؛ N1–N10 همگام.
۴. **Local Create-Once (FIX 11):** حذف `createdb` دوم؛ تست N27.
۵. **ACL Feasibility (FIX 12):** امضای صحیح pg_has_role + to_regrole + literal-quoting؛ grant/revoke جدا؛ N28–N32.
۶. **Strict Execution Safety (FIX 13):** `set -euo pipefail` همه‌جا؛ N2 اصلاح + N33.
۷. **Attribution Completeness (FIX 14):** طراحی observed-not-proven کامل؛ PK discovery؛ no_pk؛ گزارش قطعی؛ unattributable ⇒ Partial/Blocked.
۸. **Credential Source Clarity (FIX 15):** جدول libpq (§۲.۳-ج)؛ claim غلط حذف شد.
۹. **QC Re-audit (FIX 16):** §۲۸ با برچسب صادقانه؛ تنزل PASSهای استاتیک.
۱۰. **Stale references (این چرخه):** `§۶.۴`/`§۴.۳` در v5.9 رفع شد (موروثی v5.8/قبل)؛ در v5.10 نگه‌داشت شد؛ جداول/fences/بک‌تیک‌ها/headingها بازبینی شد.

**اصلاحات v5.9 (FIX 01–07؛ برای رجوع):**
1. **Local/Supabase Connection Guard:** SSL_ROOTCERT فقط Supabase؛ local بدون TLS؛ کاتالوگ-اول + `createdb` مشروط به تأیید مالک؛ دیتابیس موجود هرگز خودکار حذف/بازساز نمی‌شود؛ گارد Prod/Drill مستقل؛ ردیف L1/L2/L3/F؛ G11/G12 افزوده شد.
2. **Protocol A:** Placeholderها حذف؛ اسکریپت کامل Counts/Chunks/Sequence/WAL در یک نشست REPEATABLE READ READ ONLY؛ `snapshot_mode` ثبت می‌شود.
3. **Protocol B:** Attribution واقعی تعریف شد (PK+hash snapshot قبل/بعد)؛ نبود Audit/CDC = limitation ⇒ Partial/Blocked؛ WAL edges حفظ؛ LSN مشروعیت‌زا نیست.
4. **ACL Replay:** کلید از attribution جدا؛ REPORT grantor مستقل؛ feasibility اجباری revoke per grantor (وگرنه Blocked)؛ SET LOCAL ROLE گروه‌بندی؛ Syntax whitelist؛ Full فقط با ۷ شرط؛ تست هر ۷ لایه در T.
5. **Backup Package Integrity:** بستهٔ ۶‌عضوی با Manifest؛ verify بعد از انتقال؛ partial-move ⇒ کل اعضای همان اجرا حذف + FATAL؛ Complete فقط پس از تأیید هر ۶ عضو.
6. **Chunked Hash:** Syntax SQL تولیدی بررسی مکانیکی شد (QC §۲۸)؛ `gen` قابل‌اجرا؛ ROWS_CAP cmp؛ oversize/NULL/duplicates صریح؛ Memory فقط با T.
7. **API Contract:** 61/61 تطبیق با کد واقعی؛ Zone واقعی (۴/۱۳/۳۲/۱۲)؛ conversion_funnel اصلاح؛ carts_abandoned_list/cart_remind ثبت؛ REGR-50؛ **صفر تغییر رفتار**.
8. **Cross-document consistency:** §۲.۲/§۲.۳/§۲.۳-الف/§۲.۳-ب/§۲.۴/§۱۵/§۱۶/§۱۷/§۱۷-الف/§۱۸/§۱۹/§۲۰/§۲۱/§۲۲/§۲۳/§۲۴/§۲۵/§۲۶/§۲۷/§۲۸/پیوست الف/ب هماهنگ؛ هیچ «تست موفق»؛ PLAN ONLY.
9. **References stale (موروثیِ v5.x):** `§۶.۴` (B0) → «§۶ ترتیب انتقال + §۱۲»؛ `§۴.۳` (M2) → «§۴ NOT VALID/Validate/Rollback»؛ `manifest version=5.8` → `version=5.9`؛ markdown QC ثبت شد (86 fence زوج، جداول 22/22 سالم، بک‌تیک فرد صفر، heading تکراری صفر، 56 خط >۴۰۰ کاراکتر)؛ Action Matrix zones در کد دوباره محاسبه و تأیید شد (4/13/32/12).
## ۲۲) نیازمند تست واقعی در T (هرگز Prod) — هیچ‌کدام اجرا نشده‌اند (به‌روزرسانی v5.13: §۳۲-۸؛ v5.14: §۳۳-۸؛ v5.15: §۳۴-۶؛ v5.16: §۳۵-۶؛ برای v5.17: §۳۶-۶؛ برای v5.18: §۳۷-۶؛ برای v5.19: §۳۷-۶؛ برای v5.20: §۳۷-۶؛ برای v5.21: §۳۷-۶)
هر آیتم: `NEEDS TEST IN T`. ترتیب = ترتیب گیت‌ها. فهرست v5.9/v5.10 **حفظ**؛ موارد **v5.11** و **v5.12** افزوده شدند:
- شمارش خودکار تمام جدول‌های public (`psql -f`) در H1/Pre-M3. `NEEDS TEST IN T`
- تولید chunk-hash روی Prod (read-only، پشت گارد) و Drill؛ `diff` خالی؛ **cfg بایت‌به‌بایت یکسان**؛ **`gen_*.sql` واقعاً اجرا شود و `__cfg__` کامنت‌بودن مسئله‌ساز نباشد** (v5.9 FIX 06). `NEEDS TEST IN T`
- جدول‌های خالی (manifest ۰)؛ تک‌ردیفی (۱ chunk)؛ یک ردیف دستکاری‌شده ⇒ diff فقط در (bucket, chunk_no). `NEEDS TEST IN T`
- **F2-A…F2-G**: skew ۹۰٪؛ duplicate/NULL-heavy؛ large-rows (≥۲MB)؛ medium (~۱۰۰KB). `NEEDS TEST IN T`
- **RSS اوج psql روی جدول بزرگ T اندازه‌گیری شود** (مثلاً با `/usr/bin/time -v psql ...`)؛ اگر از ۲۵۶MB بیشتر شد، H1 مردود/Partial — نه «فرمول گفت اوکی». `NEEDS TEST IN T`
- **bucket_stats تولیدی برای همهٔ جدول‌های public**: skew/همه صفر؛ bytes صحیح؛ بدون PII. `NEEDS TEST IN T`
- **Protocol A**: snapshot_all.sql واقعاً اجرا شود (A1/A2)؛ همهٔ queryها در یک REPEATABLE READ؛ markerها parse شوند؛ snapshot_mode در گزارش ثبت شود؛ سپس pg_dump جدا مقایسه شود. `NEEDS TEST IN T` + `NEEDS OWNER APPROVAL`
- **Protocol B (v5.10 FIX 14)**: WAL_START/WAL_END؛ window_rows per جدول؛ seq_before/seq_after؛ **کشف PK (incl. مرکب + فهرست no_pk)**؛ تولید post-window PK+hash snapshot با اعتبارسنجی (تعداد خطوط = count(*)؛ sha256)؛ مقایسهٔ dump↔post-window و post-window↔Prod فعلی؛ کلاس‌های inserted/updated/deleted/**unattributable**؛ گزارش قطعی TSV (sort by table, pk)؛ **هرگز «inside-window قطعی» بدون CDC/audit — observed-not-proven**؛ unattributable ⇒ Partial/Blocked. `NEEDS TEST IN T` + `NEEDS OWNER APPROVAL`
- **G1–G12 (§۲.۳-ب)**: مقصد درست؛ ref Prod؛ endpoint غلط؛ نسخه/DB غلط؛ canary≠0؛ root.crt مفق؛ **G11 (محلی db موجود ⇒ FATAL)**؛ **G12 (محلی ساخت بدون تأیید ⇒ FATAL)**؛ Supabase و Local مستقل. `NEEDS TEST IN T`
- **بستهٔ Backup ۶‌عضوی — مسیر v5.10 (FIX 08/09)**: ساخت بسته در T؛ **member-wise corruption** برای هر ۶ عضو؛ **manifest خالی/header-only/۴-رکوردی/duplicate/traversal/filename-غلط/extra-member/size-غلط/sha256-غلط**؛ چند بار اجرای پیاپی با نام یکتا؛ **بیش‌ازحد: انتقال با rename اتمیک (نه mv عضو‌به‌عضو)**؛ **fail-closed پس از publish** ⇒ بستهٔ این اجرا حذف شود (N26)؛ `manifest_sha256` قبل/بعد چاپ شود؛ **N11–N14** (بستهٔ قدیمی/فایل بی‌ربط/بستهٔ نیمهٔ اجرا/collision)؛ انتشار Complete فقط پس از PASS نهایی. `NEEDS TEST IN T`
- **ACL ۷ لایه (FIX 04؛ v5.10 FIX 12؛ v5.11 FIX 24/25)**: هر ۷ لایه (relacl/attacl/proacl/nspacl/sequence/defacl-global/defacl-schema) در T؛ PUBLIC حفظ؛ WITH GRANT OPTION round-trip؛ **SET LOCAL ROLE** برای grantor موجود/ناموجود؛ **feasibility با `pg_has_role(current_user, to_regrole(:'g'), 'SET')` (PG 17 — نه MEMBER)**؛ تست‌های مستقیم: **superuser / exact grantor / inherited SET-TRUE member / SET FALSE membership / missing role**؛ **تولید `acl_grant_approved.sql` و راستی‌آزمایی اینکه گروه غیرمجاز هرگز اجرا نمی‌شود**؛ **راستی‌آزمایی کاتالوگی پس از replay (post_replay_diff.txt خالی)**؛ revoke ناموفق ⇒ Blocked؛ grantor_lost ⇒ Partial؛ grantor_report فقط report؛ syntax whitelist اجباری؛ grant feasibility (گیت ۴-ب) جدا سنجیده می‌شود. `NEEDS TEST IN T` + `NEEDS OWNER APPROVAL`
- **ACL Syntax**: همهٔ statementهای تولیدی parse شوند؛ هر خروجی خارج از whitelist ⇒ مردود. `NEEDS TEST IN T`
- **N1–N50 (§۲.۳-الف)**: به‌خصوص **N4a/N4b**؛ **N7** (محلی db موجود ⇒ L1 FATAL)؛ **N27** (createdb دقیقاً یک‌بار؛ لاگ سرور)؛ **N33** (failed decrypt ⇒ pg_restore هرگز)؛ **N26** (manifest hash mismatch پس از move ⇒ حذف فقط همین بسته). `NEEDS TEST IN T`
- **API Contract (FIX 07)**: REGR-01…61 مطابق پیوست ب؛ Zone واقعی (۱۲ staff-owner)؛ REGR-50: guest 401 / staff/seller 403 / owner 200؛ صفر rename؛ `deno check` + vitest منوط به تأیید (§۲۳). `NEEDS TEST IN T`
- **۱۵ شرط §۲.۴** در H1. `NEEDS TEST IN T`
- Pre-M3 SELECTs در T؛ Post-M3 dispatch/ACL/rate-limit tests؛ rotation pepper (۵ مرحله)؛ dispatch رگرسیون. `NEEDS TEST IN T`
- **FIX 17 fixtureها**: DEST_DIRهای `/`، داخل Repository، `$HOME`، symlink به مسیر خطرناک، symlink شکسته، مقصد ۷۷۷ موجود؛ انتظار: همگی preflight FATAL بدون chmod. `NEEDS TEST IN T`
- **FIX 19 fixtures**: قفل موجود (`.yehja-backup.lock`) ⇒ FATAL؛ RENAME_NOREPLACE ناموجود ⇒ preflight FATAL؛ race بین pre-check و rename (harness) ⇒ هیچ overwrite؛ دو اجرای هم‌زمان ⇒ یکی FATAL. `NEEDS TEST IN T`
- **FIX 20**: اجرای `restore_drill.sh` end-to-end روی مقصد دورریختنی: گیت‌های ۰→۱→L/S→F→C→C2→۴→E→R→P؛ trap در هر نقطه؛ هیچ متغیری بیرون از اسکریپت؛ exit code. `NEEDS TEST IN T`
- **FIX 21 (گیت C2)**: مقصد با یک view اضافه در public (بدون ۳ جدول Canary) ⇒ FATAL با فهرست؛ مقصد کاملاً خالی ⇒ PASS؛ محلی و Supabase جداگانه. `NEEDS TEST IN T`
- **FIX 22**: fixture با statement خراب در archive ⇒ `pg_restore` شکست؛ rollback کامل؛ **صفر شیء باقی‌مانده**؛ مقصد FAILED/TAINTED؛ retry فقط مقصد جدید + تأیید مجدد. `NEEDS TEST IN T`
- **FIX 23**: required extension ساخت‌ناپذیر (fixture permission) ⇒ FATAL با نام دقیق؛ expected-absent حضور غیرمنتظره ⇒ note؛ راستی‌آزمایی SELECT پس از اقدام. `NEEDS TEST IN T`
- **FIX 24 fixtures**: chain عضویت SET TRUE (PASS) و SET FALSE (Blocked) در دو و سه حلقه؛ `to_regrole` روی نقش غایب ⇒ missing_role؛ ترکیب با superuser. `NEEDS TEST IN T`
- **FIX 25**: replay فقط approved را اجرا می‌کند (کاتالوگ پس از replay هیچ tuple آن grantor را ندارد)؛ `post_replay_diff.txt` خالی الزامی است؛ `sections/` نگاشت tsv کامل. `NEEDS TEST IN T`
- **FIX 26 fixtures**: PK از نوع text (با tab/newline در مقدار)، integer، uuid، composite (text+int)؛ `pk_json` escapeشده؛ diff صفر بین دو محیط؛ generator (`gen_attr.sql`) بدون placeholder. `NEEDS TEST IN T`
- **FIX 22/23/24/25 روی Supabase دورریختنی**: همان fixtures با SSL_ROOTCERT؛ pg_cron/pg_net موجود؛ و local: expected-absent ثبت‌پذیر. `NEEDS TEST IN T`
- M4-A/M4-B؛ B0 dry-run + teardown؛ CI (منوط به تعیین vitest). `NEEDS TEST IN T` + `NEEDS OWNER APPROVAL`
- **M4-A-EXC (در صورت تأیید مالک)**: پیش‌چکش → UPDATE 1 → بررسی پس از اجرا → rollback به مقادیر Snapshot در T (هرگز Prod پیش از تأیید). `NEEDS TEST IN T` + `NEEDS OWNER APPROVAL`
- **v5.12 FIX 01**: probe `renameat2(RENAME_NOREPLACE)` در T روی مقصد دورریختنی واقعاً PASS شود (mode موفقیت + EEXIST)؛ FP/FN probe گزارش شود. `NEEDS TEST IN T`
- **v5.12 FIX 02 (runtime arithmetic)**: modeهای 755/777 (باید رد شوند) و 700 (باید رد نشود) — اجرای واقعی arithmetic در bash؛ `bash -n` معیار کافی نیست. `NEEDS TEST IN T`
- **v5.12 FIX 03**: preflight هر اسکریپت مستقل در T اجرا شود و همهٔ وابستگی‌ها را مکانیکی تشخیص دهد (حذف عمدی یک ابزار ⇒ FATAL). `NEEDS TEST IN T`
- **v5.12 FIX 04**: revoke flow end-to-end در T: `revoke/NNNN.sql` per grantor؛ گیت ۴-الف؛ `acl_revoke_approved.sql`؛ اجرای approved-only؛ هر رد ⇒ H1=Blocked؛ `REVOKE GRANT OPTION FOR` جداگانه verified (grant-option rollback fixture). `NEEDS TEST IN T` + `NEEDS OWNER APPROVAL`
- **v5.12 FIX 05**: `post_replay_diff.txt` واقعاً تولید شود (موجودیت + regular + صفر tuple غیر-سربرگ)؛ حذف عمدی فایل ⇒ FATAL؛ تزریق diff عمدی ⇒ FATAL + H1=Blocked. `NEEDS TEST IN T`
- **v5.12 FIX 06**: N47 روی generator واقعی اجرا شود (fixture text با TAB/newline/integer/uuid/composite)؛ diff روی `(pk_json, row_sha)` صفر؛ parsing گزارش بی‌ابهام. `NEEDS TEST IN T`
- **v5.12 FIX 07**: Protocol A در T اجرا شود و `ts_begin_observed`/`ts_end_observed` متفاوت باشند (`clock_timestamp()`)؛ `txid` ثبت شود. `NEEDS TEST IN T`
- **v5.13 FIX 05**: fixture chunk با n ردیف با حد نزدیک ۱MiB ⇒ cap صحیح؛ `chunk_bytes == Σ octet_length(convert_to(rt,'UTF8'))+(n−1)`؛ fixture متن غیراSCII (مثلاً فارسی ۲بایتی/۴بایتی) تا ثابت شود bytes با `octet_length(...)` نه `pg_column_size` تطبیق دارد؛ cfg دو محیط برابر؛ `__cfg__ version=5.13`. `NEEDS TEST IN T`
- **v5.12 FIX 09**: اتصال هر مرحله با پارامتر صریح ساخته شود؛ هیچ `PGPASSWORD` در argv؛ PGPASSFILE معتبر؛ هیچ connection string در لاگ؛ هر مرحله در shell تازه. `NEEDS TEST IN T`
- **v5.12 FIX 10**: `YK_TMPDIR` روی tmpfs تنظیم شود و mktemp مسیر موقت زیر همان root بسازد؛ TMP روی دیسک بدون `YK_TMP_ALLOW_DISK=1` ⇒ FATAL؛ fstype detection با `findmnt`. `NEEDS TEST IN T`
- **v5.12 FIX 11**: مسیر local با port-forward مصنوعی (fixture socat/ssh) ⇒ marker/port mismatch ⇒ FATAL؛ مقصد بدون marker ⇒ FATAL. `NEEDS TEST IN T`
- **v5.12 FIX 12**: دستکاری `EXPECTED_MANIFEST_SHA256` (یک hex متفاوت) ⇒ FATAL پیش از decrypt؛ مانیفست معتبر + مقدار ثبت‌شدهٔ گزارش H1 ⇒ PASS؛ metadata پنجره هرگز بدون تطبیق استفاده نشود. `NEEDS TEST IN T`
- **v5.12 FIX 13**: بازبینی نهایی §۲۸ این سند (re-run extraction/`bash -n`/placeholder scan/runtime-notes) — هیچ PASS اجرا‌نشده ثبت نشود. `NEEDS STATIC VALIDATION`
- **v5.14 FIX 01 fixtures (N52)**: swap روشن روی partition عادی ⇒ Gate متوقف؛ swap روی LUKS ⇒ PASS با ثبت H1؛ `YK_TMP_ALLOW_SWAP=1` ⇒ PASS فقط با پذیرش صریح مالک؛ Header جعلی / `/proc/swaps` ناخواندنی ⇒ `return 91`؛ **Backup و Restore policy حرف‌به‌حرف یکسان اجرا می‌کنند** (SHA-256 audit: دو بلاک با sha256 یکسان هستند — این سند همین را استاتیک اثبات می‌کند). `NEEDS TEST IN T`
- **v5.14 FIX 03 fixtures (N51)**: ssh/socat tunnel به «سرور دیگر» با پورت مشابه ⇒ `system_identifier` (PG 17 `pg_control_system()`) با `YK_LOCAL_SYSTEM_ID` مالک نمی‌خواند ⇒ گیت L0-ب FATAL پیش از `createdb`؛ هیچ Mutation رخ نمی‌دهد؛ port confuse جزو این fixture نیست مگر system_identifier مطابقت کند. `NEEDS TEST IN T` + `NEEDS OWNER APPROVAL`
- **v5.14 FIX 04 fixtures (N57–N59)**: fsync روی filesystem شبکه‌ای/overlay ⇒ قرنطینه؛ `pg_restore --list` شکست پس از ساخت مقصد ⇒ TAINTED + EXIT-trap؛ marker symlink ⇒ FATAL هرگز «recorded» چاپ نمی‌شود. `NEEDS TEST IN T` + `NEEDS OWNER APPROVAL` (تصمیم Tainted)
- **v5.14 FIX 06 fixtures (N53–N56)**: (۱) **دادهٔ جدید بین stats و snapshot** ⇒ `maxrow` drift ⇒ A مردود + `snapshot_mode=B`؛ (۲) **ردیف بزرگ single-row ≥۲MB** ⇒ oversize path؛ (۳) **chunk > 1 MiB** ⇒ `fail_a chunk_bytes-cap-violation`؛ (۴) **section truncated** (حذف wal/commit) ⇒ parse FATAL؛ (۵) **psql interruption (SIGKILL)** ⇒ exit 4 + artifact + B اجباری؛ (۶) **Protocol A → B fallback path**: اجرای کامل A-fail → مشاهدهٔ artifact `yehja_snapshot_mode.<TAG>.txt` در `YK_TMPDIR` و خروج ۴؛ سپس Protocol B مطابق §۲.۴-ح. `NEEDS TEST IN T` + `NEEDS OWNER APPROVAL`
- **v5.14 FIX 05 fixtures (N60)**: عرض TSV ۵/۷ در `_tgt_relacl.tsv` ⇒ FATAL پیش از \copy؛ `prokind` غایب ⇒ FATAL؛ `is_owner_tuple` غایب در هر لایه ⇒ FATAL؛ diff key با `is_grantable` (حاوی تطبیق کاذب) ⇒ خطای Static QC (هرگز PASS نمی‌شود). `NEEDS TEST IN T`
- **v5.15 FIX 01/02 fixtures (N61)**: (الف) `/proc/swaps` بدن با **۱ سطر ناقص** (NF=۴) + header معتبر ⇒ Gate متوقف (`return 91`) — v5.14 قبلی silent صفر می‌داد؛ (ب) سطر با NF=۶ ⇒ Gate متوقف؛ (ج) `Type` ناشناخته ⇒ Gate متوقف؛ (د) `Size` غیرعددی یا منفی ⇒ متوقف؛ (هـ) `Priority` اعشاری/غیراعدادی ⇒ متوقف؛ (و) خط خالی در بدن ⇒ متوقف؛ (ز) swap روی partition با chain بدون crypt ⇒ `return 90`؛ (ح) swapfile روی tmpfs/overlay/network ⇒ `return 90` (fscrypt/substring صرف پذیرفته نمی‌شود؛ فقط backing block device با crypt در زنجیره PASS است)؛ (ط) swapfile روی ext4 plain ⇒ `return 90`؛ (ی) Backup≡Restore: همان fixture در هر دو مسیر — خروجی/متن حرف‌به‌حرف یکسان. `NEEDS TEST IN T`
- **v5.16 FIX 01 fixtures (N61 تکمیل‌شده؛ اجرای واقعی parser در Static QC — §۲۸-هـ)**: (الف) **header معتبر + بدون رکورد ⇒ `n=0` و `return 0`** (مثبت الزامی؛ v5.15: ۹۱ — باگ مستندشده)؛ (ب) header معتبر + partition معتبر ⇒ parse OK، به چک device می‌رسد؛ (ج) NF=۴ ⇒ ۹۱؛ (د) NF=۶ ⇒ ۹۱؛ (هـ) Type ناشناخته ⇒ ۹۱؛ (و) Size منفی/غیرعددی ⇒ ۹۱؛ (ز) Used منفی/غیرعددی ⇒ ۹۱؛ (ح) Priority اعشاری/غیرعددی ⇒ ۹۱؛ (ط) خط خالی بدن ⇒ ۹۱؛ (ی) `Priority=-10` (signed) ⇒ معتبر؛ (ک) `multifile` ⇒ معتبر؛ (ل) Backup≡Restore: **همان** fixtureها به هر دو مسیر می‌روند؛ parity sha256 در §۲۸-هـ. `NEEDS TEST IN T` (پارسر ثابت است؛ دستگاه swap فقط در T)
- **v5.16 FIX 02 fixtures (N67)**: (الف) crypt در ancestry همان دستگاه + `FSTYPE=crypto_LUKS` ⇒ PASS + ثبت maj:min در H1؛ (ب) `dm-0` بدون crypt در ancestry ⇒ FAIL؛ (ج) crypt بدون LUKS با target `crypt|integrity` (dmsetup) ⇒ PASS؛ (د) crypt بدون target اثبات‌شده ⇒ FAIL؛ (هـ) SOURCE دارای «crypt» بدون ancestry crypt ⇒ FAIL؛ (و) LUKS نامرتبط در دستگاه دیگر ⇒ FAIL؛ (ز) tmpfs+Swap روشن رمزنگاری‌نشده ⇒ طبق FIX 01 رد (۹۰)؛ (ح) tmpfs+Swap خاموش ⇒ PASS (مسیر swap)؛ (ط) nfs/cifs/overlay/none ⇒ FAIL؛ (ی) fscrypt: ext4 + `YK_TMP_ALLOW_FSCRYPT=1` + `fscrypt status` موفق با policy اثبات‌شده ⇒ PASS + ثبت؛ fscrypt بدون ابزار/policy ⇒ UNKNOWN/FAIL؛ (ک) `YK_TMP_ALLOW_DISK=1` فقط پذیرش صریح مالک — ثبت H1 الزامی؛ هیچ‌کدام از این fixtureها اجرا نشده‌اند. `NEEDS TEST IN T`
- **v5.16 FIX 03 fixtures (N66)**: استخراج policy region از هر دو اسکریپت + مقایسهٔ sha256 + `diff` خالی ⇒ PASS؛ هر اختلاف یک بایتی ⇒ QC FAIL؛ ابزارهای جدید (`dmsetup` فقط fail-closed؛ `fscrypt` فقط با پرچم مالک) در Dependency Preflight ثبت‌اند؛ هیچ shell متغیر ارثی بین اسکریپت‌ها. `NEEDS TEST IN T`
- **v5.17 FIX 01 fixtures (N68) — ابرsedented by v5.18 bullet بالا**: Mount ID واقعی + snapshot یک‌رکوردی + مقایسهٔ پنج‌فیلده‌ای جایگزین شد؛ مفاهیم unset/symlink/realpath حفظ شدند. `NEEDS TEST IN T`
- **v5.18 FIX 01 fixtures (N69)**: (الف) dmsetup فقط `integrity` ⇒ FAIL؛ (ب) `integrity`+`crypt` در Segmentهای جداگانه ⇒ **FAIL** (تضعیف تسهیل v5.17 عمدی — هیچ segment غیرcrypt قابل‌پذیرش نیست)؛ (ج) `crypt`+segment غیرcrypt ⇒ FAIL؛ (د) تمام segmentها `crypt` + پوشش پیوسته `[0,end)` ⇒ PASS؛ (هـ) gap/overlap/شروع≠۰ ⇒ FAIL؛ (و) جدول malformed (NF<4/غیرعددی) یا خالی ⇒ 91؛ (ز) `dmsetup table` شکست ⇒ 91؛ (ح) dmsetup غایب و بدون LUKS ancestry ⇒ FAIL (نه PASS)؛ (ط) crypt-over-integrity با جدول همگی-crypt ⇒ PASS (integrity زیرین مجاز است). `NEEDS TEST IN T`
- **v5.18 FIX 02 fixtures (N71)**: (الف) `mysteryfs` + `YK_TMP_ALLOW_DISK=1` ⇒ **FATAL (RC=91 مسیر)**؛ (ب) FSTYPE malformed ⇒ 91؛ (ج) overlay/NFS/CIFS/شبکه + flag ⇒ FATAL؛ (د) ext4/xfs محلی شناخته‌شده + flag ⇒ warn+ثبت H1 (SOURCE/FSTYPE/MAJ:MIN/MountID)؛ (هـ) همان بدون flag ⇒ FATAL؛ (و) RC=91 تحت هیچ پرچمی ⇒ FATAL؛ (ز) TYPE دستگاه خارج از disk|part|crypt|lvm|loop|md ⇒ 91؛ (ح) SOURCE خارج از `^/dev/[A-Za-z0-9._/-]+$` ⇒ 91؛ (ط) fscrypt status شکست/مبهم ⇒ 91؛ (ی) هیچ wildcard FSTYPE در سند وجود ندارد. `NEEDS TEST IN T`
- **v5.18 FIX 03 fixtures (N68)**: (الف) unset/نسبی/symlink/غیرقابل‌دسترسی/دایرکتوری نیست ⇒ 91؛ (ب) findmnt شکست/≠۱ رکورد ⇒ 91؛ (ج) فیلد ناقص/`-` ⇒ 91؛ (د) Mount ID غیرعددی ⇒ 91؛ (هـ) MAJ:MIN نامعتبر ⇒ 91؛ (و) FSTYPE malformed/TARGET نسبی ⇒ 91؛ (ز) **Mount ID فقط تغییر کند ⇒ FATAL 91**؛ (ح) **TARGET فقط تغییر کند ⇒ FATAL 91**؛ (ط) SOURCE/FSTYPE/MAJ:MIN فقط تغییر کند ⇒ FATAL 91؛ (ی) identity کامل بدون تغییر ⇒ PASS. `NEEDS TEST IN T`
- **v5.17 FIX 03 fixtures (N70)**: (الف) crypto_LUKS روی partition زیرین (mapper row=ext4) ⇒ PASS بدون dmsetup؛ (ب) crypto_LUKS روی ردیف mapper ⇒ PASS؛ (ج) LUKS نامرتبط ⇒ FAIL؛ (د) MAJ:MIN نامعتبر/نامطابق ⇒ 91. **با stub lsblk اجرا شدند (§۲۸-و).** `NEEDS TEST IN T` *(معتبر — بدون تغییر در v5.18)*
- **v5.17 FIX 04 fixtures (N71) — ابرsedented by v5.18 (bulletهای بالا)**: بندهای (الف/ب/د/هـ/و) معتبر و حفظ شدند؛ بند (ج) اکنون FSTYPE محلی شناخته‌شده + ثبت MountID مشروط است؛ mysteryfs دیگر وارد مسیر RC=1 نمی‌شود (RC=91). `NEEDS TEST IN T`
- **v5.18 FIX 04 fixtures (N72)**: parity sha256 توابع policy + derivation در Backup≡Restore با دو خط marker صریح REGION-BEGIN/END (v5.18)؛ region = بایت‌های پس از خط BEGIN تا پیش از خط END؛ هر اختلاف یک بایتی ⇒ QC FAIL؛ تمام fixtureهای A/B/C/D روی هر دو مسیر اجرا می‌شوند. `NEEDS TEST IN T`
- **v5.19 FIX 01/02/03/05 fixtures (N73–N92)**: (الف) LUKS (partition زیرین یا ردیف mapper) + all-crypt ⇒ **۰** (N73/N78)؛ (ب) LUKS + crypt/linear ⇒ **۱** (N74/N79)؛ (ج) LUKS + crypt/integrity-separate ⇒ **۱** (N75)؛ (د) LUKS + gap/overlap ⇒ **۱** (N76/N77)؛ (هـ) crypt-only ancestry + all-crypt ⇒ **۰**؛ + crypt/linear ⇒ **۱**؛ + integrity-only ⇒ **۱** (N80–N82)؛ (و) swap partition + all-crypt ⇒ **۰**؛ + crypt/linear ⇒ **۹۰** (Gate متوقف؛ هرگز PASS)؛ + crypt+integrity-separate ⇒ **۹۰**؛ + gap/overlap ⇒ **۹۰** (N83–N87)؛ (ز) swap partition + dmsetup شکست/malformed ⇒ **۹۱** (N88/N89)؛ (ح) swapfile: backing all-crypt ⇒ **۰**؛ + crypt/linear ⇒ **۹۰**؛ بدون crypt ⇒ **۹۰**؛ dmsetup شکست/غایب ⇒ **۹۱** (N90–N92)؛ (ط) **dmsetup غایب ⇒ ۹۱ هرگز PASS** (TMP و SWAP)؛ طول صفر/منفی ⇒ ۱؛ شروع≠۰ ⇒ ۱؛ جدول خالی ⇒ ۹۱؛ **crypto_LUKS به‌تنهایی هرگز PASS نیست**. تمام فیچرهای بالا در QC استاتیک v5.19 با stub اجرا شدند (§۲۸-ز V7-19/V8-19)؛ **روی دستگاه واقعی فقط در T معنا دارد.** `NEEDS TEST IN T`
- **v5.19 FIX 04 fixtures (N93–N95, D6–D10)**: (الف) fscrypt دو خط `Encrypted: yes` ⇒ **۹۱** (N93/D6)؛ (ب) yes+no ترکیبی ⇒ **۹۱** (N94/D7)؛ (ج) no-only ⇒ **۱** (N95/D8)؛ (د) صفر خط قطعی/خروجی ناقص ⇒ **۹۱** (D9)؛ (هـ) rc≠۰ (ابزار شکسته) ⇒ **۹۱** (D10)؛ (و) exactly-one yes ⇒ **۰**؛ exactly-one no ⇒ **۱**. تمام این فیچرهای در QC استاتیک v5.19 اجرا شدند (§۲۸-ز V9-19). `NEEDS TEST IN T`
- **v5.19 supersede صریح:** توقع N70 «LUKS ⇒ PASS بدون dmsetup» و N67(الف/ب) در **v5.19 معتبر نیست** — مسیر PASS اکنون فقط با جدول dmsetup **کامل-crypt + پیوسته از صفر + شروع=۰ + length>۰** (یا fscrypt قطعی با پرچم مالک) ممکن است؛ در هر حالت دیگر Gate متوقف است. متن N70/N67 بالا برای تاریخچه حفظ شد. `NEEDS TEST IN T`
- **v5.20 FIX 01 fixtures (N96–N108)**: (الف) swap partition رمزنگاری‌نشده + `YK_TMP_ALLOW_SWAP=1` ⇒ **WAIVED_UNENCRYPTED_SWAP** (RC=0؛ ثبت H1 الزامی؛ هرگز PASS)؛ (ب) همان بدون پرچم ⇒ **۹۰**؛ (ج) swapfile رمزنگاری‌نشده + پرچم ⇒ **WAIVED**؛ بدون پرچم ⇒ **۹۰**؛ (د) swap partition crypt/linear + پرچم ⇒ **WAIVED**؛ (هـ) swapfile crypt/linear + پرچم ⇒ **WAIVED**؛ (و) NFS/CIFS/Overlay/SOURCE ناشناخته («none»/«tmpfs»)/malformed findmnt (دو رکورد یا garbage)/dmsetup شکست + پرچم ⇒ **۹۱**؛ (ز) dmsetup **غایب** + پرچم ⇒ **۹۱**. این فیچرهای در QC v5.20 با stub اجرا و ثبت شدند (§۲۸-ح V10/V12/V13)؛ **روی دستگاه واقعی فقط در T معنا دارند.** `NEEDS TEST IN T`
- **v5.20 FIX 02 fixtures (N109–N121)**: fscrypt `Encrypted: yes`⇒**۰**؛ `Encrypted: no`⇒**۱**؛ ۲×`Encrypted: yes`⇒**۹۱**؛ yes+no⇒**۹۱**؛ yes+maybe⇒**۹۱**؛ no+maybe⇒**۹۱**؛ yes+garbage-suffix (`Encrypted: yes unexpected`)⇒**۹۱**؛ no+garbage-suffix⇒**۹۱**؛ bare `Encrypted:`⇒**۹۱**؛ maybe-only (`Encrypted: maybe`)⇒**۹۱**؛ خروجی خالی⇒**۹۱**؛ خط `Encrypted:` غایب (ambiguous)⇒**۹۱**؛ rc≠۰ (ابزار شکسته)⇒**۹۱**. اجرا شده در QC v5.20 (§۲۸-ح V9/V11)؛ **روی ext4/f2fs/btrfs واقعی فقط در T معنا دارند.** `NEEDS TEST IN T`
- **v5.20 FIX 03 (counting + negative gate)**: (N122) هیچ خروجی `WAIVED_UNENCRYPTED_SWAP` توکن `PASS` ندارد — ۸/۸ مورد روی هر دو region؛ (N123–N125) شمارش تمام Suiteها از خروجی واقعی runner (§۲۸-ح)؛ §۲۸-ز اصلاح شد؛ §۳۷-۳ بازنویسی شد. `NEEDS STATIC VALIDATION` (اجراشده) + `NEEDS TEST IN T`
- **v5.20 supersede صریح:** توقع «swap روی NFS/CIFS/Overlay/ناشناخته/malformed با `YK_TMP_ALLOW_SWAP=1` ⇒ PASS» در **v5.20 معتبر نیست** (اکنون ۹۱)؛ توقع «fscrypt yes+maybe ⇒ PASS» و «yes+garbage ⇒ PASS» و «no+garbage ⇒ PASS» معتبر نیستند (اکنون ۹۱)؛ توقع «۷۶/۷۶ = کل پوشش QC v5.19» **اصلاح شد** (ردیف‌های ثبت‌شدهٔ خودِ §۲۸-ز جمعاً ۸۸ بود و جمع نهایی v5.20 = ۱۵۴ اجرای واقعی است؛ §۳۷-۳). `NEEDS TEST IN T`
- **v5.21 FIX 01 fixtures (N126–N137)**: (الف) swap partition با FSTYPE ناموفق/خالی/نامعتبر + flag ⇒ **۹۱**؛ (ب) crypt/linear partition با MAJ:MIN نامعتبر + flag ⇒ **۹۱**؛ (ج) crypt/linear با TYPE نامعتبر + flag ⇒ **۹۱**؛ (د) crypt/linear با FSTYPE خالی + flag ⇒ **۹۱**؛ (هـ) all-crypt با MAJ:MIN/TYPE نامعتبر + flag ⇒ **۹۱**؛ (و) findmnt extra-column (`/dev/sda1 ext4 extra-column`) + flag ⇒ **۹۱**؛ (ز) findmnt یک‌ستونی + flag ⇒ **۹۱**؛ (ح) findmnt خروجی خالی + flag ⇒ **۹۱**؛ (ط) findmnt دقیقاً ۲ فیلد + flag ⇒ **۰ (WAIVED)**؛ (ی) crypt/linear swapfile backing با MAJ:MIN نامعتبر + flag ⇒ **۹۱**. همه در هر دو region با stub اجرا شدند (§۲۸-ط V10–V12)؛ **روی دستگاه واقعی فقط در T.** `NEEDS TEST IN T`
- **v5.21 FIX 02 fixtures (N138–N141)**: `Encrypted: yes` + `ENCRYPTED: maybe` ⇒ **۹۱**؛ `Encrypted: yes` + `EnCrYpTeD: no` ⇒ **۹۱**؛ `ENCRYPTED: yes` ⇒ **۹۱**؛ `encrypted: no` ⇒ **۹۱**؛ exactly-one canonical yes ⇒ **۰**؛ exactly-one canonical no ⇒ **۱**؛ همهٔ فیچرهای v5.20 (yes+garbage/maybe/duplicate/empty/rc≠۰) بدون تغییر ⇒ **۹۱**. اجرا شده در QC v5.21 (§۲۸-ط V11)؛ parser با `tolower` است؛ فقط کل‌خط canonical پذیرفته می‌شود. `NEEDS TEST IN T`
- **v5.21 FIX 03 (counting + negative gate)**: (N142) آزمون مسیر واقعی فراخوانی در زمینه `set -euo pipefail` (۶ سناریو × ۲ region = **۱۲** + direct-call کنترل EXIT=۹۰ ⇒ **۱۴/۱۴**); (N143) گیت منفی WAIVED⇒PASS مجدداً روی regions نهایی ⇒ **۸/۸**؛ (N144) dmsetup غایب ⇒ **۹۱** (۶/۶)؛ (N145) parity regions از فایل نهایی بازاستخراج شد (SHA زیر §۳۷-۳). شمارش کامل QC از runner بازاستخراج شد; §۲۸-ط منبع شمارش است; بستهٔ runner+خروجی خام همراه سند است. `NEEDS STATIC VALIDATION` (اجراشده) + `NEEDS TEST IN T`
- **v5.21 supersede صریح:** توقع «Partition با FSTYPE خالی/نامعتبر + flag ⇒ WAIVED» در **v5.21 معتبر نیست** (اکنون ۹۱)؛ «crypt+linear با MAJ:MIN/TYPE/FSTYPE نامعتبر + flag ⇒ WAIVED» معتبر نیست (اکنون ۹۱)؛ «findmnt extra-column ⇒ WAIVED» معتبر نیست (اکنون ۹۱)؛ «fscrypt case-variant (ENCRYPTED/EnCrYpTeD/…) نادیده گرفته می‌شود» معتبر نیست (اکنون آن خطوط شمرده می‌شوند و هر خط غیر canonical ⇒ ۹۱). `NEEDS TEST IN T`
- **v5.15 FIX 03 fixtures (N62)**: registry بادوام `YK_TAINT_REGISTRY` — (الف) registry تنظیم‌نشده ⇒ preflight FATAL پیش از هر Mutation؛ (ب) registry روی tmpfs//tmp/زیر TMPDIR ⇒ FATAL؛ (ج) registry symlink/مجوز غیر۷۰۰/۷۵۰/مالک غیرخودی ⇒ FATAL؛ (د) ثبت TAINTED ⇒ دو فایل باقی می‌ماند (run-local + registry) و registry پس از شبیه‌سازی Restart (حذف TMPDIR) نیز خواندنی است؛ مقصد آلوده هرگز reuse نمی‌شود. `NEEDS TEST IN T` + `NEEDS OWNER APPROVAL`
- **v5.15 FIX 04 fixtures (N63)**: (الف) SQL تولیدشدهٔ [SECTION:maxrow] با `psql -f gen_maxrow.sql` اجرا می‌شود — هرگز bash `printf` با کوتیشن دوبل تولید نمی‌کند؛ (ب) ردیف > ۱MiB در fixture ⇒ `rows_over_cap ≥ ۱` و در chunks فلگ oversize می‌گیرد ⇒ cross-check همخوان ⇒ A مجاز؛ (ج) ردیف > ۱MiB بدون فلگ oversize در chunks ⇒ fail_a ⇒ B؛ (د) جدول خالی ⇒ `max=NULL`/`rows_over_cap=0` و هیچ fail کاذبی رخ نمی‌دهد؛ (هـ) `''UTF8''` در خروجی SQL هرگز ظاهر نمی‌شود (grep-literal ممنوع). `NEEDS TEST IN T`
- **v5.15 FIX 05 fixtures (N64)**: محیط آلوده شامل `PGPASSWORD=x PGSERVICEFILE=/x PGSSLCERT=/x PGSSLCERTMODE=disable PGSSLCOMPRESSION=0 PGSSLCRL=/x PGSSLCRLDIR=/x PGCLIENTENCODING=LATIN1 PGCONNECT_TIMEOUT=0 PGOPTIONS='-c role=postgres'` در هر ۱۰ اسکریپت — اتصالات باید بدون پسورد نامعتبر/منحرف fail-closed شوند؛ `PGPASSFILE` مالک تنها ورودی مجاز است. `NEEDS TEST IN T`
- **v5.15 FIX 06 fixtures (N65)**: (الف) `CREATE TYPE _custom_test AS (x int)` — تایپ سفارشی زیرخط‌دار باید در `_tgt_typeacl.tsv` presence داشته باشد؛ (ب) array خودکار همان تایپ در snapshot حاضر نیست (typarray relationship)؛ (ج) `quote_ident` روی `proname` با نام تابع دارای فاصله/علامت ⇒ object_key معتبر و replay-safe. `NEEDS TEST IN T`

## ۲۳) تصمیم‌های باقی‌ماندهٔ مالک (هر آیتم: `NEEDS OWNER APPROVAL` — فهرست v5.13: §۳۲-۷؛ v5.14: §۳۳-۷؛ برای v5.15: §۳۴-۷؛ v5.16: §۳۵-۷؛ برای v5.17: §۳۶-۷؛ برای v5.18: §۳۷-۷؛ برای v5.19: §۳۷-۷؛ برای v5.20: §۳۷-۷؛ برای v5.21: §۳۷-۷)
- **v5.14 — تأیید v5.14 (document-only):** تأیید می‌کنید این نسخه فقط «سند تحویل‌شده برای بازبینی» است و به‌هیچ‌عنوان مجوز Backup/Restore/M4/Prod نیست؟ **`NEEDS OWNER APPROVAL`**
- **v5.14 — ثبت `YK_LOCAL_SYSTEM_ID` (مرجع هویت Local):** شما باید **پیش از هر اجرا**، `system_identifier` خوشهٔ محلی دورریختنی را مستقیماً از همان ماشین با `sudo -u postgres /usr/lib/postgresql/17/bin/pg_controldata "$PGDATA" | grep 'system identifier'` (یا `psql -Atc "SELECT system_identifier FROM pg_control_system()"` روی همان سرور) استخراج و به‌عنوان ورودی `YK_LOCAL_SYSTEM_ID` ثبت کنید — هرگز از اتصال جاری تولید نمی‌شود. بدون این مقدار، مسیر Local در گیت L0-ب پیش از اولین Mutation می‌ایستد. **`NEEDS OWNER APPROVAL`**
- **v5.14 — سیاست swap در صورت swap روشن (FIX 01):** (الف) tmpfs/ramfs مقصد + swap خاموش (ترجیح)؛ (ب) swap روشن روی LUKS (اثبات‌شده در همان دستگاه)؛ (ج) swap روشن بدون اثبات LUKS + `YK_TMP_ALLOW_SWAP=1` (پذیرش صریح «RAM-backed ≠ absolute»). بدون تصمیم شما، TMP روی tmpfs/ramfs با swap روشن Gate را متوقف می‌کند. **`NEEDS OWNER APPROVAL`**
- **v5.14 — سطح durability واقعی filesystem T (FIX 08):** مقصد T روی چه filesystem است (ext4+journalling+UPS / btrfs / xfs / overlayfs / NFS/CIFS/cloud block)؟ سطح را در H1 صریح ثبت کنید («fsync syscall success» ثبت می‌شود ولی «provider-level durability guarantee» فقط با barrier semantics اثبات‌شده ثبت می‌شود؛ روی overlay/شبکه بدون barrier ⇒ Full ممنوع). **`NEEDS OWNER APPROVAL`**
- **v5.14 — تصمیم Tainted/قرنطینه (FIX 04/08):** در صورت fsync شکست (`exit 91`) یا هر TAINTED، بسته/مقصد فقط با تصمیم شما قرنطینه/حذف می‌شود (نشانگر `.yehja-quarantine-fsync` داخل بستهٔ همان اجرا نوشته می‌شود)؛ هرگز «Complete» اعلام نمی‌شود. **`NEEDS OWNER APPROVAL`**
- **v5.14 — Protocol A vs B (FIX 06):** اگر Protocol A در T مردود شد (`snapshot_mode=B`، خروج ۴)، اجرای Protocol B را به‌عنوان مسیر معتبر می‌پذیرید؟ (طبق §۲.۴-ح؛ هر دوی صورت‌حساب‌های bytes و snappingها مشاهده‌ای هستند.) **`NEEDS OWNER APPROVAL`**
- **v5.14 — ممنوعیت PROD هنوز پابرجاست:** هیچ‌کدام از موارد بالا مجوز اتصال/اجرا روی Production نیست. **`NEEDS OWNER APPROVAL`**
- **M4-A — استثنای M4-A-EXC (v5.11 FIX 27):** آیا شما به‌عنوان تنها صاحب این تصمیم، تغییر پیکربندی Storage bucket `review-photos` (file_size_limit=2097152؛ allowed_mime_types jpeg/png/webp) را به‌عنوان یک «استثنای مستقل و محدود» با Snapshot/Rollback/گیت M4-A-EXC تأیید می‌کنید؟ پیش‌فرض این سند: **خیر — ممنوعیت مطلق باقی می‌ماند و M4-A خارج از دامنهٔ اجرایی است.**
- **پشتیبانی پلتفرم از `renameat2(RENAME_NOREPLACE)` (v5.12 FIX 01):** libc مقصد شما (glibc ≥ 2.28 / kernel ≥ 3.15) `renameat2` را دارد و filesystem مقصدی که انتخاب کرده‌اید RENAME_NOREPLACE را پشتیبانی می‌کند؟ اگر پشتیبانی نکند، probe گیت FIX 01 می‌گوید (پیش از هر dump) و انتشار بسته fail-closed می‌شود و هیچ Backup منتشر نمی‌شود — تأیید می‌کنید؟ (پیشنهاد: tmpfs/ext4/btrfs/xfs)
- **مقصد FAILED/TAINTED (v5.11 FIX 22):** در صورت شکست restore، مقصد را چگونه دور بریزید؟ (الف) `DROP DATABASE` از روی maintenance DB با مالکیت شما؛ (ب) حذف کل پروژهٔ دورریختنی Supabase؛ (ج) رها‌سازی برای بررسی forensic و سپس (الف)/(ب). انتخاب شما؛ این سند هیچ‌کدام را خودکار انجام نمی‌دهد.
- **سیاست plaintext روی دیسک عادی (v5.11 FIX 18):** آیا TMPDIR را برای اجرای Backup به tmpfs/مسیر رمزشده اشاره می‌دهید؟ (اختیاری ولی پیشنهاد این پلن است)؛ نبود آن به‌منزلهٔ نقض سند نیست ولی ریسک باقیمانده در گزارش H1 ثبت می‌شود.
- **Attribution observed-not-proven (v5.10 — FIX 14):** آیا گزارش «observed, not proven» برای H1 پذیرفته است؟ اگر CDC/audit معتبر ارائه دهید (سرویس مدیریت‌شدهٔ شما wal_level=replica است)، برچسب قطعی ممکن است؛ وگرنه هر اختلاف window_rows>0 همان‌گونه ثبت می‌شود و H1=Partial/Blocked می‌ماند مگر waiver صریح شما.
- **منبع password Drill (v5.10 — FIX 15):** `PGPASSFILE` (توصیه؛ 600) می‌سازید؟ یا `PGPASSWORD` را خودتان export می‌کنید؟ هیچ‌کدام چاپ نمی‌شود؛ نبود ⇒ fail-closed.
- **حذف fail-closed بستهٔ post-publish (v5.10 — FIX 09):** اگر post-publish validation شکست خورد، بستهٔ همین اجرا حذف می‌شود — پذیرفته است؟ (برای بسته‌های قدیمی هرگز اتفاق نمی‌افتد.)
- **mv/rename constraint (v5.10 — FIX 08؛ v5.12 FIX 01):** مسیر مقصد روی همان filesystem source است؟ (staging داخلی مقصد این را تضمین می‌کند؛ `renameat2` با `RENAME_NOREPLACE` cross-filesystem خطای `EXDEV` می‌دهد — staging داخلی لازم است، نه ترجیحی) — یا مقصد شما روی filesystem دیگری است (آن‌گاه rename اتمیک غیرممکن است و بسته هرگز منتشر نمی‌شود)؟ اکنون **هیچ `mv`/fallback‌ای وجود ندارد**.
- گزینهٔ **Backup** (A/B/C + A″ coverage auth) و **ساخت/حذف T**.
- **دایرکتوری بستهٔ ورودی Drill (v5.10 FIX 10)**: مسیر دقیق **یک** دایرکتوری بستهٔ v2 (`yehja-public-<ts>-<hex>`)؛ هیچ wildcard؛ بسته باید validator را pass کند؛ `.age` جدا دیگر ورودی نیست.
- **مسیر Drill + Identity Guard (v5.9 FIX 01)**: (الف) پروژهٔ دورریختنی Supabase (انتخاب پیشنهادی؛ `SSL_ROOTCERT` لازم است)، یا (ب) pg محلی با پورت صریح — **در این صورت تأیید صریح ساخت دیتابیس (`DRILL_CREATE_DB=1`) و تأیید اینکه دیتابیس موجود هرگز خودکار حذف نمی‌شود**؛ نبود root.crt ⇒ fail-closed یا پذیرش صریح «require بدون verify-full» با ثبت محدودیت.
- **artifact attribution (FIX 03)**: نگه‌داری موقت `attribution_*.tsv` تا پایان H1، سپس حذف با تأیید شما — یا رد Attribution (درون‌پنجره قابل‌مقایسه نخواهیم بود ⇒ H1=Partial/Blocked).
- **Protocol A یا B (v5.9 FIX 02/03)**: تلاش Protocol A (تراکنش طولانیProd) یا تأیید Protocol B به‌عنوان مسیر اصلی.
- **cfg ناهمسان (FIX 03 قدیمی/06 جدید)**: رفتار fail-closed فعلی (لغو مقایسه) یا «اجبار جهانی ROWS_CAP=500 + گزارش oversize».
- **Grantor recovery (FIX 04 گام ۵)**: شرط شما بودن exact-grantor؛ و اگر دست‌یافتنی نباشد ⇒ Partial؛ یا پذیرش attribution «grantor=postgres» با ثبت grantor_lost.
- **نگهداری `.age`**: پیشنهاد ۳۰ روز خارج از repo — یا سیاست شما.
- **`MANIFEST_SHA256` در گزارش H1 ثبت شود؟** (v5.12 FIX 12 — الزامیِ گیت restore) — یعنی restore بعدی `EXPECTED_MANIFEST_SHA256` را از همان گزارش می‌گیرد؛ خارج از بسته ثبت می‌شود؛ هیچ کلید/Secret در مانیفست نیست.
- **RSS budget Chunked Hash**: آیا بودجهٔ ۲۵۶MB برای هر اتصال پذیرفته است؟ (یا بودجهٔ دیگر؛ در T اعتبار می‌گیرد.)
- **RATE_LIMIT_PEPPER** (≥۳۲ بایت) — ایجاد یا **رد ⇒ توقف M3**.
- **پنجرهٔ نگهداری rotation + تأیید atomic deploy/drain** — یا توقف M3.
- **پاکسازی bucket Prod**: پیش‌فرض **هرگز** — یا مجوز مستقل صریح.
- **M4-A (استثنای M4-A-EXC)** — v5.11 FIX 27: فقط به‌عنوان استثنای صریح، محدود و با Snapshot/Rollback/گیت مستقل؛ رد آن ⇒ M4-A برای همیشه خارج از این فاز باقی می‌ماند و سیاست ممنوعیت مطلق پابرجا است؛ **M4-B** — تأیید جداگانه؛ رد M4-B ⇒ «شکاف ثبت‌شده».
- **vitest**: تعیین نسخه + نصب (پیشنهاد registry: `5.1.2`) — یا رد؛ T0 تا آن زمان سبز نیست.
- **ACL Fidelity (FIX 04)**: پذیرش قاعدهٔ «H1=Partial/Blocked در replay/diff ناموفق»؛ تصمیم برای هر role unrecoverable؛ تأیید Baseline (B1–B6)؛ آیا Full ACL Restore با caveat grantor_lost (waiver) پذیرفته است؟
- **N4b (FIX 05)**: تأیید روال «به‌روزکردن عمدی checksum» برای تست truncated archive در T.
- **Zone عمومی با principal خالی**: A یا B؛ **assistant_plan**: `max_tokens`/usage-logging؛ کانال دوم هشدار؛ ۵۹۰ تصویر + A/B؛ Deploy PR-KS؛ حذف `src/pages/Admin.tsx`؛ SEC-ROT؛ backfill (هرگز بدون تأیید کتبی)؛ **۵ اختلاف appendix↔کد** — حفظ رفتار فعلی پیش‌فرض شماست.
## ۲۴) موارد Blocked (روشن؛ بدون تأیید شما هیچ‌کدام باز نمی‌شوند — برای وضعیت v5.13: §۳۲-۶؛ v5.14: §۳۳-۶؛ برای v5.15: §۳۴-۴؛ v5.16: §۳۵-۴؛ برای v5.17: §۳۶-۴؛ برای v5.18: §۳۷-۴؛ برای v5.19: §۳۷-۴؛ برای v5.20: §۳۷-۴؛ برای v5.21: §۳۷-۴)
| # | مورد | علت | چه چیزی بازش می‌کند |
|---|---|---|---|
| 1 | هر اجرایی (Migration/SQL اجرایی/Backup/CI/Storage/T/Git push/Restore) | PLAN ONLY | تأیید هر گیت در §۱۷ جداگانه |
| 2 | T0 (CI) | vitest در پروژه وجود ندارد | نصب/تعیین vitest + تأیید شما |
| 3 | M3 و Post-M3 | RATE_LIMIT_PEPPER تأیید نشده | ایجاد pepper + پنجره + atomic deploy/drain |
| 4 | H1 | Backup/مقصد Drill/فایل ورودی/T/root.crt ساخته‌نشده | تصمیم شما + Run در T + گارد FIX 01/05 |
| 5 | H1 (زیرمجموعه) | اگر `acl_unrecoverable.txt`/`acl_grantor_lost.txt` غیرخالی باشد و شما ack نکنید؛ یا **revoke برای هیچ grantor ممکن نباشد** | تصمیم شما (FIX 04)؛ Blocked اگر revoke ناممکن باشد |
| 6 | M4-B | تأیید شما (تغییر کد edge) نرسیده | تأیید مستقل یا «شکاف ثبت‌شده» |
| 6‌الف | M4-A (استثنای M4-A-EXC) | تأیید صریح و کتبی شما برای استثنای محدود Storage نرسیده — سیاست ممنوعیت مطلق پابرجاست (FIX 27) | تأیید استثنای M4-A-EXC (Snapshot/Rollback/گیت ردیف 9) — وگرنه هرگز اجرا نمی‌شود |
| 7 | Post-M3 | به M3-در-T وابسته | M3 سبز در T |
| 8 | DR فاجعه واقعی | خارج از دامنه؛ ران‌بوک جدا | تأیید مستقل شما |
| 9 | Prod DELETE bucket | پیش‌فرض هرگز | مجوز مستقل صریح |
| 10 | backfill سفارش یتیم | خطرناک | تصمیم کتبی شما |
| 11 | گزارش نهایی | وابسته به همهٔ بالا | سبز شدن همهٔ گیت‌ها |
| 12 | Secret واقعی | درخواست/مشاهده/چاپ ممنوع | مجوز مستقل شما |
| 13 | Retry خودکار | سیاست FIX 05 v5.9 | هر retry > 1 فقط با تصمیم شما |
| 14 | Protocol A اجرا | بدون تأیید صریح شما (ممکن است تراکنش Prod را طولانی کند) | تأیید شما + پنجرهٔ زمانی کم‌ترافیک |
| 15 | Compare با cfg ناهمسان | drift داده ⇒ تصمیم chunking فرق می‌کند | تصمیم شما (fail-closed یا اجبار جهانی ۵۰۰) |
| 16 | ساخت دیتابیس Local Drill | `DRILL_CREATE_DB=1` بدون تأیید شما پاس نمی‌شود (گیت L2) | تأیید کتبی شما |
| 17 | Attribution با شواهد کافی نیست | wal_level=replica؛ audit جزئی؛ هیچ CDC در این پلن فعال نمی‌شود | H1=Partial/Blocked مگر waiver صریح شما |
| 18 | انتشار بستهٔ Backup | rename اتمیک روی همان filesystem مقصد؛ اگر ممکن نباشد هیچ انتشار/Complete وجود ندارد | مقصد با filesystem سازگار یا staging داخلی مقصد (همان تنظیم پیش‌فرض این پلن) |
| 19 | تأیید v5.12 خودش | فقط تأیید سند | تأیید هیچ گیتی نیست — هر گیت §۱۷ جداگانه |
| 20 | انتشار بسته (FIX 01/19) | نبود `renameat2(RENAME_NOREPLACE)` در libc/kernel یا filesystem ناسازگار — probe گیت FIX 01 FATAL می‌دهد، هیچ Complete/انتشار | مقصد روی filesystem سازگار (یا اجرای Backup منتفی تا فراهم شود) |
| 21 | مقصد FAILED/TAINTED (FIX 22) | تأیید مستقل شما برای دورریزی لازم است؛ هیچ drop/recreate خودکار | گام (الف)/(ب)/(ج) بالا — تصمیم شما |
| 22 | اجرای M4-A (FIX 27) | سیاست ممنوعیت مطلق DROP/UPDATE/DELETE روی Production پابرجاست؛ استثنا فقط با تأیید صریح M4-A-EXC | تأیید استثنای M4-A-EXC — وگرنه هرگز |
| — | هیچ «تأیید سند» | تأیید سند ≠ تأیید گیت | هر گیت §۱۷ جداگانه |
| 23 | **اجرای v5.12** | این سند فقط اصلاح محدود است و v5.11 را جایگزین نمی‌کند؛ H1 همچنان Blocked است تا T آماده شود | تصمیم شما پس از بازبینی v5.12 + آماده‌سازی گیت‌ها |
| 24 | **اجرای تست در T** | هیچ تستی اجرا نشده (V17–V20 و N1–N50 همگی NOT RUN) | آماده‌سازی T + گیت‌های §۱۷؛ همهٔ تست‌ها فقط در T |
| 25 | **M4-A-EXC** | تصمیم A/B شما نامشخص؛ ممنوعیت مطلق DROP/UPDATE/DELETE Prod پابرجاست | تأیید صریح M4-A-EXC یا رد/ثبت شکاف |
| 26 | **MANIFEST_SHA256 ثبت H1** | بدون ثبت گزارش H1، `EXPECTED_MANIFEST_SHA256` چرخه‌ای بسته می‌ماند و Backup منتفی است | تعیین روش ثبت (فیلد سادهٔ گزارش H1) + تصمیم A/B بالا |
| 27 | **`YK_TAINT_REGISTRY` (v5.15 اجباری)** | بدون مسیر بادوام برای registry مقاصد FAILED/TAINTED، اسکریپت هرگز شروع نمی‌شود (fail-closed)؛ حذف آن «ثبت شد» کاذب می‌سازد | مسیر مطلق persistent FS با مجوز ۷۰۰/۷۵۰ + مالک شما — پیشنهاد شما چیست؟ |
| 28 | **پذیرش ریسک swap/encryption (v5.15)** | هر swap روشن بدون اثبات block-layer ⇒ Gate متوقف؛ راه‌حل: tmpfs+swap-off / LUKS-swap صریح / `YK_TMP_ALLOW_SWAP=1` | تصمیم صریح شما برای محیط T (بدون آن هیچ fixture swap سبز نمی‌شود) |
| 29 | **سطح durability filesystem T** | ext4/xfs/btrfs/UPS در برابر overlay/شبکه — هیچ Full بدون barrier ثبت نمی‌شود | سطح durability مدنظر T + ثبت در گزارش H1 |
| 30 | **Protocol A vs B پس از FIX 04** | Protocol A هنوز «آماده» نیست تا SQL تولیدی در T با Parser واقعی PG17 Parse شود | تأیید اجرای T برای Protocol A (و fallback B طبق §۲.۴-ح) |
| 31 | **`dmsetup` برای مسیرهای TMP** | اثبات dm-crypt بدون LUKS فقط با `dmsetup` ممکن است؛ نبودن آن ⇒ آن مسیر fail-closed (LUKS از طریق `FSTYPE=crypto_LUKS` همچنان اثبات‌شدنی است) | نصب `dmsetup` در T؟ یا فقط LUKS پذیرفته می‌شود؟ |
| 32 | **`YK_TMP_ALLOW_FSCRYPT=1` (v5.16)** | fscrypt فقط با پرچم صریح مالک + ابزار `fscrypt` + `fscrypt status` موفق برای خودِ همان دایرکتوری؛ اولین استفاده نیازمند تصمیم شماست | تصمیم شما برای محیط T |
| 33 | **TMP روی دیسک در محیط T (v5.17)** | اگر T روی دیسک بدون block-layer crypt باشد، Backup هرگز شروع نمی‌شود (fail-closed)؛ راه‌ها: TMP روی tmpfs (swap خاموش/اثبات‌شده) یا `YK_TMP_ALLOW_DISK=1` با ثبت H1 | تصمیم شما برای محیط T |

## ۲۵) وضعیت نهایی هر گیت — هیچ‌کدام اجرا نشده‌اند (برای وضعیت v5.13: §۳۲-۶؛ v5.14: §۳۳-۶؛ برای v5.15: §۳۴-۴؛ v5.16: §۳۵-۴؛ برای v5.17: §۳۶-۴؛ برای v5.18: §۳۷-۴؛ برای v5.19: §۳۷-۴؛ برای v5.20: §۳۷-۴؛ برای v5.21: §۳۷-۴)
وضعیت‌ها فقط از مجموعه: FIXED IN DOCUMENT / NEEDS STATIC VALIDATION / NEEDS TEST IN T / NEEDS OWNER APPROVAL / BLOCKED / NOT RUN / NOT APPLICABLE. **«سبز» برای هیچ گیتی ادعا نمی‌شود.**

| # | گیت | وضعیت نهایی v5.12 |
|---|---|---|
| 1 | SEC-ROT | NEEDS OWNER APPROVAL |
| 2 | H1 | NEEDS OWNER APPROVAL + NEEDS TEST IN T (backup/destination/guard/ACL-replay/Protocol A-B/negative tests/package verification/attribution همگی تصمیم شما) |
| 3 | Pre-M3 | NEEDS TEST IN T |
| 4 | B0 | NEEDS OWNER APPROVAL + NEEDS TEST IN T |
| 5 | M1 | NEEDS OWNER APPROVAL + NEEDS TEST IN T |
| 6 | M2 | NEEDS OWNER APPROVAL + NEEDS TEST IN T |
| 7 | M3 | BLOCKED — بر pepper و atomic deploy/drain |
| 7ب | RATE_LIMIT_PEPPER | NEEDS OWNER APPROVAL (رد ⇒ توقف M3) |
| 7‌پ | Post-M3 | BLOCKED — وابسته به M3 در T |
| 8 | PR-KS | NEEDS OWNER APPROVAL |
| 9 | M4 (A/B) | NEEDS OWNER APPROVAL + NEEDS TEST IN T — M4-A فقط با استثنای M4-A-EXC (FIX 27) |
| 10 | M5/M5b | NEEDS OWNER APPROVAL (فقط M5b) |
| 11 | R0 | NEEDS OWNER APPROVAL |
| 12 | T0 (CI) | BLOCKED — vitest تعیین‌نشده؛ SHAها resolve شده ولی CI اجرا نشده |
| 13 | D1 | NEEDS OWNER APPROVAL |
| 14 | Admin.tsx | NEEDS OWNER APPROVAL |
| 15 | گزارش نهایی | BLOCKED — وابسته به همهٔ بالا |
| — | سند v5.12 خود | FIXED IN DOCUMENT / NEEDS STATIC VALIDATION — تأیید این سند = تأیید هیچ گیتی نیست |
## ۲۶) محدودیت‌های باقی‌مانده (صریح — برای v5.13: §۳۲-۵/§۳۲-۹/§۳۲-۱۰؛ v5.14: §۳۳-۹/§۳۳-۱۰؛ برای v5.15: §۳۴-۹/§۳۴-۱۰؛ v5.16: §۳۵-۹/§۳۵-۱۰؛ برای v5.17: §۳۶-۹/§۳۶-۱۰؛ برای v5.18: §۳۷-۹/§۳۷-۱۰؛ برای v5.19: §۳۷-۹/§۳۷-۱۰؛ برای v5.20: §۳۷-۹/§۳۷-۱۰؛ برای v5.21: §۳۷-۹/§۳۷-۱۰)
1. **هیچ اجرایی انجام نشده است** — نه Prod، نه T، نه CI، نه Storage، نه Backup؛ اعتبار فقط از Run واقعی می‌آید.
2. **Chunked SHA-256** فقط برای **همان نسخهٔ PostgreSQL (۱۷.x)** و همان collation/client_encoding معتبر است؛ cross-version فاقد اعتبار؛ «اثبات ریاضی مطلق» نیست.
3. **حذف امن فایل وجود ندارد**؛ حذف امن فقط لایهٔ رمزنگاری است؛ retention باید از سمت شما تعیین شود.
4. **ACL Drill محدود به نقش‌های placeholder + baseline** است؛ نقش‌های داخلی Supabase ممکن است unrecoverable باشند ⇒ Partial/Blocked تا تأیید شما؛ grantor attribution پیش‌فرض از دست می‌رود مگر شرط شما و عضویت session/superuser.
5. **Sequence drift** ممکن است از writeهای هم‌زمان بیاید؛ اعتبار فقط با بازهٔ before ≤ drill ≤ after + علت ثبت‌شده؛ پلن هرگز setval/nextval اجرا نمی‌کند؛ `last_value` بین دو LSN invariant نیست.
6. **pg_dump snapshot مستقل است** و با هیچ نشست دیگری مشترک نیست؛ Protocol A فقط داخل یک نشست معنا دارد و ممکن است به‌دلیل حجم fail شود (آن‌گاه Protocol B)؛ Protocol B فقط «پنجره + Attribution» را اثبات می‌کند — نه «همریختی کامل بایت‌به‌بایت» برای جدول‌های تغییریافته. **Attribution بدون CDC/audit کامل تضمین نمی‌شود؛ چنین اختلافاتی ⇒ H1=Partial/Blocked.**
7. **TLS verify-full بدون root.crt قابل انجام نیست** (فقط مسیر Supabase)؛ نبود آن ⇒ گارد supabase fail-closed می‌ماند یا فقط با پذیرش کتبی شما و ثبت محدودیت؛ مسیر local به TLS وابسته نیست ولی نیازمند تأیید صریح ساخت/موجودیت دیتابیس است.
8. **M4-A به‌تنهایی** اجازهٔ عبور نوع‌جعلی می‌دهد؛ فقط M4-B می‌گیرد؛ **M4-B «امنیت کامل فایل» نیست**. **v5.11 FIX 27:** M4-A در این فاز خارج از دامنهٔ اجرایی است؛ اجرای آن فقط به‌عنوان استثنای صریح **M4-A-EXC** با Snapshot/Rollback/گیت مستقل/تأیید صریح مالک ممکن است — بدون آن، «تأیید M4-A» وجود ندارد و سیاست صفر DROP/UPDATE/DELETE روی Production هیچ استثنای ضمنی ندارد.
9. **Action Matrix** از کد @ 2026-12-18؛ هر تغییر کد آینده باید REGR را به‌روز کند؛ ۵ اختلاف appendix↔کد تا تصمیم شما حفظ می‌شوند؛ **Zone واقعی (۱۲ staff-owner) از کد استخراج شد؛ هیچ رفتار اجرایی تغییر نکرده است.**
10. **vitest pin اجرا/تست نشده**؛ action SHAها با `git ls-remote` resolve شده‌اند ولی workflow اجرا نشده.
11. **dynamic SQL / EXECUTE پویا** قابل‌تشخیص نیست (ثبت‌شده).
12. **DR واقعی** بیرون از دامنه (ران‌بوک جدا).
13. **PII**: فقط metadata (نام جدول/ستون، count، hash؛ dump حاوی داده است ولی چاپ/ثبت نمی‌شود)؛ Attribution = PK + hash ردیف (بدون محتوای ردیف).
14. **N4b** عمداً از checksum gate عبور می‌کند تا decrypt/restore واقعاً آزموده شود؛ بدون آن truncated archive هرگز از N1 متمایز نیست.
15. **cfg ناهمسان** ⇒ مقایسه لغو می‌شود؛ drift هرگز خاموش نیست.
16. **این سند هیچ گامی را برای Production مجاز نمی‌کند**؛ تأیید آن = تأیید هیچ‌کدام از §۱۷ نیست؛ هیچ «تست موفق» ادعا نمی‌شود.
17. **محدودیت حافظه با فرمول ادعا نمی‌شود**؛ فقط اندازه‌گیری RSS در T اعتبار می‌دهد.
18. **بستهٔ Backup هیچ «restore-پذیر موقت ناقص» ندارد**: اگر Complete اعلام نشود، بسته ۰-ارزشی تلقی می‌شود و باید از صفر ساخته شود. **انتشار بسته فقط با libc `renameat2(RENAME_NOREPLACE)` (از طریق ctypes در python3؛ preflight probe واقعی + race-safe) روی همان filesystem** امکان‌پذیر است (staging داخلی مقصد + قفل مقصد + پیش‌چک زیر قفل + inode-proof پس از rename)؛ بستهٔ موجود/symlink هرگز جایگزین نمی‌شود؛ filesystem/libc ناسازگار یا نبود RENAME_NOREPLACE ⇒ fail-closed؛ هیچ `mv` معمولی و هیچ کپی member-wise؛ حذف بستهٔ نهایی فقط با اثبات inode همان اجرا.
19. **Manifest v2** دقیقاً ۵ رکورد داده دارد؛ بسته‌های v5.x قدیم (۵‌عضوی عضو‌به‌عضو) با این فرمت سازگار نیستند و restore فقط بستهٔ v2 را قبول می‌کند (ایمنی عمداً سخت‌گیرانه).
20. **Restore از package dir** انجام می‌شود؛ مصرف `.age` تنها هرگز در این سند پشتیبانی نمی‌شود.
21. **TOC gate (`pg_restore --list`)** پیش از restore اجباری است؛ archive خراب هرگز pg_restore را صدا نمی‌زند.
22. **Attribution «observed, not proven»** بدون CDC/audit معتبر اثبات commit-order نمی‌کند؛ هیچ «inside-window قطعی» ادعا نمی‌شود؛ نبود `no_pk`-جدول‌ها از attribution حذف نمی‌شود بلکه صراحتاً unattributable ثبت می‌شود.
23. **libpq:** host/port/dbname/user از conninfo (env بی‌اثر)؛ password از PGPASSFILE/PGPASSWORD/prompt؛ PGSERVICE استفاده‌نمی‌شود؛ نبود credential ⇒ شکست اتصال ⇒ `set -euo pipefail` توقف.
24. **Strict mode** فقط وقتی کامل است که همهٔ بلاک‌ها `set -euo pipefail` داشته باشند؛ هر بلاک جدیدی که بعداً اضافه شود باید همین را داشته باشد (بازبینی §۲۸ پس از هر تغییر سند).
25. **Restore فقط از طریق `restore_drill.sh`** انجام می‌شود؛ هیچ بلوک/دستور مستقلی بیرون از این جریان، `DRILL_TMP`/`DB_DRILL` را مصرف نمی‌کند؛ `pg_restore` همیشه `--exit-on-error --single-transaction` است؛ مقصد FAILED/TAINTED هرگز reuse نمی‌شود.
26. **Fresh Destination Attestation (گیت C2)** برای هر دو مسیر Local/Supabase تعریف شده است؛ مقصدی با هر شیء غیرسیستمی public Block می‌شود؛ این گیت جایگزین canary نیست و هر دو لازم‌اند.
27. **Extensionها** با جدول وضعیت required/expected-absent مدیریت می‌شوند؛ هر خطای صادقانهٔ سرور همان‌جا چاپ و با FATAL متوقف می‌شود؛ هیچ «WARN» عبورگیر جمعی وجود ندارد.
28. **ACL replay** فقط `acl_grant_approved.sql` و `acl_revoke_approved.sql` را اجرا می‌کند؛ اجرای فایل‌های اصلی پس از precheck ممنوع است؛ feasibility با `pg_has_role(..., 'SET')` هم برای grant هم برای revoke؛ revoke ردشده ⇒ **H1=Blocked** (بدون استثنا)؛ نتیجهٔ پس از replay از کاتالوگ راستی‌آزمایی می‌شود — `post_replay_diff.txt` باید موجود باشد، regular file باشد و **صفر ردیف diff** داشته باشد (v5.12 FIX 05؛ نبود فایل یا هر tuple ⇒ FATAL).
29. **Protocol B** برای PKهای collatable/non-collatable استراتژی جدا دارد؛ `pk_json` از **خروجی واقعی Query Generator** (`jsonb_build_array(...)::text`) می‌آید و escapeشده است؛ مقایسه فقط با نشست‌های تنظیم‌شدهٔ یکسان Prod/Drill معتبر است؛ جدول‌های بدون PK همیشه `unattributable`/`no_pk` می‌مانند. **Protocol A** timestampهای مشاهده‌ای را با `clock_timestamp()` ثبت می‌کند؛ هرگز commit-time attribution ادعا نمی‌شود.
30. **M4-A در این فاز اجرایی نیست**؛ تنها استثنای `M4-A-EXC` (FIX 27) آن را فعال می‌کند؛ سیاست صفر UPDATE روی Production بدون آن استثنا هیچ‌گاه نقض نمی‌شود.
31. **Manifest v2 فقط integrity داخلی را اثبات می‌کند** (درستی فایل‌ها در برابر manifest)؛ **authenticity** = تطبیق sha256 مانیفست با مرجع خارج از بسته (گزارش H1 publish) — بدون آن، metadata پنجرهٔ Backup (window_start/end) غیرقابل‌اعتماد است و restore fail-closed می‌شود؛ هیچ کلید/Secret در مانیفست نیست و نخواهد بود.
32. **Loopback/Port به‌تنهایی هویت سرور محلی نیست** (port-forward/tunnel)؛ هویت Local فقط با `YK_INSTANCE_ID` + marker سطح دیتابیس `yehja.drill_instance` + تطابق `current_setting('port')` اثبات می‌شود؛ مقصد بدون marker ⇒ Block.
33. **فضای موقت صریح است**: `mktemp` فقط زیر `YK_TMPDIR`/`TMPDIR` تنظیم‌شده؛ fstype از `findmnt`؛ غیر-tmpfs فقط با پذیرش صریح ریسک دیسک (`YK_TMP_ALLOW_DISK=1`) و ثبت در گزارش؛ در غیر این صورت Gate متوقف؛ هیچ تضمین SIGKILL/Secure-delete داده نمی‌شود.
34. **`bash -n` معیار runtime نیست** — درس `0o022`؛ arithmetic Bash اکنون `8#…`/ده‌دهی است و runtime fixtureها تأیید شد و در T نیز تعریف شد؛ هیچ اعتبارسنجی production تا Run واقعی در T/Prod اثبات نمی‌شود.

## ۲۷) تأیید صریح PLAN ONLY
این فایل صرفاً اصلاح مستندات است. **هیچ Migration، SQL اجرایی، کد، CI، Storage، Backup، T، Git یا Production اجرا یا تغییر نشده است؛ هیچ Secret درخواست/مشاهده/چاپ نشد؛ هیچ تستی روی Production اجرا نشد؛ هیچ فایلی ساخته/حذف/بازیابی نشد. v5.11 و قبل‌تر دست‌نخورده باقی ماندند (byte-identical)؛ v5.12 فایل جداگانه است. معماری Vite+React+TypeScript+Supabase و Retail-only حفظ شد؛ قرارداد ۶۱ اکشن بدون تغییر معنایی حفظ شد؛ ترتیب گیت‌ها (§۱/§۱۵/§۱۷ با Pre-M3/Post-M3) یکسان ماند؛ Trigger موجودی دست‌نخورده است. تأیید این سند = تأیید هیچ مرحله‌ای نیست؛ هر گیت در §۱۷ مستقل تأیید می‌شود.**

**Approval of v5.12 is approval of documentation only. It does not authorize H1, Backup, Restore, Migration, CI, Storage, Git, or Production execution. It is not approval of v5.11 either — v5.11 remains rejected for execution.**

**همچنین:** تأیید این سند، تأیید هیچ استثنا نیست؛ **M4-A (`UPDATE storage.buckets`) تنها با تأیید صریح شما به‌عنوان «استثنای M4-A-EXC» ممکن است** وگرنه ممنوعیت صفر DROP/UPDATE/DELETE روی Production مطلق و بی‌استثناست (FIX 27). تأیید این سند، پذیرش هیچ مقصد FAILED/TAINTED برای reuse نیست؛ حذف/دورریزی مقصد ناموفق فقط با تصمیم همان لحظهٔ شماست (FIX 22).

**گیت کلی:** تا اعلام «تأیید» هر بخش در §۱۷ توسط شما، هیچ فایل کد/Migration/DB/Storage/CI/Production تغییر نمی‌کند. **این سند مجوز اجرا نیست. v5.11 رد اجرایی است و H1 همچنان Blocked باقی می‌ماند؛ پس از بازبینی v5.12، فقط دربارهٔ تست‌های محیط T می‌توان تصمیم گرفت — هرگز اجرای مستقیم Production.**

## ۲۸) گزارش راستی‌آزمایی مکانیکی v5.12 (صادقانه؛ فقط آنچه واقعاً اجرا شد — تاریخچه؛ v5.13 در §۳۲ است)
این بخش نتیجهٔ QC است — **نه تست**: هیچ‌یک از این بررسی‌ها دستور SQL/Backup را روی هیچ دیتابیسی اجرا نکرده‌اند؛ فقط فایل/بلوک‌ها را تحلیل کرده‌اند. **V1–V16 بررسی استاتیک‌اند و V17–V20 عمداً NOT RUN مانده‌اند.** وضعیت‌ها فقط از مجموعه: PASS / FAIL / NOT RUN / FIXED IN DOCUMENT / NEEDS STATIC VALIDATION / NEEDS TEST IN T / NEEDS OWNER APPROVAL / BLOCKED / NOT APPLICABLE. **هیچ PASS به‌معنای «تست سبز» نیست؛ هر «PASS» صرفاً یعنی بررسی استاتیک سند بدون یافتن نقص در همان بُعد است.** تمام شمارش‌های زیر از خودِ همین فایل در زمان freeze اندازه‌گیری شده‌اند (نمایش نهایی شمارش خطوط/بایت در §۳۱-۵ آمده است؛ بلوک‌ها: ۴۳؛ fenceها: ۸۶ (زوج ✓)؛ `bash -n`: ۹/۹ PASS؛ fixture runtime permission واقعاً اجرا شد).

| # | بررسی | متد (دقیق، قابل‌تکرار) | نتیجه |
|---|---|---|---|
| V1 | **SQL syntax (ساختاری)** | استخراج همهٔ بلوک‌های `sql` (۳۱ بلاک)؛ حذف کامنت‌های خطی `--`؛ شمارش توازن `()[]`؛ اسکن placeholder (`TODO`/`TBD`/`XXX`/`FILL`/`EXAMPLE`/`<your`/`<table`/`<PRIOR_…`) | **PASS (STATIC REVIEW — نه پارسر کامل PostgreSQL)** — صفر عدم‌توازن پرانتز/براکت؛ placeholder فقط در Template برچسب‌دار M4-A (`<PRIOR_file_size_limit>`)؛ اعتبار نهایی دستورها فقط با `psql -f` در T |
| V2 | **Bash syntax** | استخراج همهٔ بلوک‌های `bash` (۹ بلاک؛ `restore_drill.sh`، backup flow، replay، gen_*…) و اجرای واقعی `bash -n` روی هرکدام (این نسخه واقعاً اجرا شد)؛ بررسی وجود `set -euo pipefail` در هر ۹ بلاک | **PASS (STATIC REVIEW؛ اجرای واقعی bash -n)** — ۹/۹ بدون خطای syntax؛ ۹/۹ شامل `set -euo pipefail` (grep تأیید شد) |
| V2-ب | **Bash arithmetic runtime (درس FIX 02)** | اجرای واقعی arithmetic در bash برای modes 640/700/750/755/760/770/775/777: `(( (8#${mode} & 8#022) != 0 ))` | **PASS (runtime واقعی)** — انتظار درست: بدون bit write گروه/دیگران ⇒ قبول (640/700/750/755)؛ با bit ⇒ رد (760/770/775/777)؛ `bash -n` این کلاس خطا را نمی‌گرفت و این نسخه آن را با runtime پوشش داد (fixture در T تعریف شد) |
| V3 | **Connection guards** | STATIC REVIEW: SSL_ROOTCERT فقط مسیر Supabase؛ مسیر Local بدون آن؛ کاتالوگ-اول local؛ `DRILL_CREATE_DB=1` gate؛ هیچ auto-drop؛ Createdb دقیقاً یک‌بار؛ **v5.12 FIX 11: `YK_INSTANCE_ID` + marker `yehja.drill_instance` + تطابق port در گیت F؛ C2 گسترش‌یافته به relation/routine/type/operator/operator-class/collation/conversion/policy/rule/extension** | **FIXED IN DOCUMENT — NEEDS STATIC VALIDATION — NOT EXECUTED** (تست G1–G12 فقط در T) |
| V4 | **Backup/Restore flow** | STATIC REVIEW: مقصد اختصاصی/canonical؛ plaintext policy + Incident؛ قفل مقصد + **libc `renameat2(RENAME_NOREPLACE)` از طریق ctypes + probe پیش از هر dump روی همان filesystem** + inode-proof؛ Restore تک‌اسکریپتی؛ **EXPECTED_MANIFEST_SHA256 الزامی پیش از decrypt (FIX 12)**؛ `pg_restore --exit-on-error --single-transaction` + FAILED/TAINTED؛ N1–N50 | **FIXED IN DOCUMENT — NEEDS STATIC VALIDATION — NOT EXECUTED** (تست واقعی بسته/Restore فقط در T) |
| V5 | **ACL SQL generation** | STATIC REVIEW: فرم GRANT/REVOKE؛ whitelist priv (PG 17)؛ `quote_ident`؛ **`pg_has_role(current_user, to_regrole(:'g'), 'SET')` هم برای grant هم برای revoke (FIX 04)**؛ feasibility جدا؛ `sections/`+`revoke/` به‌دقت یک فایل per grantor؛ **`acl_revoke_approved.sql` و `acl_grant_approved.sql` تنها فایل‌های اجرایی؛ اجرای فایل‌های اصلی ممنوع؛ revoke ردشده ⇒ FATAL + H1=Blocked**؛ **راستی‌آزمایی کاتالوگی با gen_post.sql/_post_*.tsv + diff_<layer>.sql؛ `post_replay_diff.txt` باید موجود/regular/بدون tuple باشد (FIX 05)**؛ grantor_lost ⇒ Partial (grant) / Blocked (revoke)؛ `SET LOCAL ROLE` داخل هر section صریح | **FIXED IN DOCUMENT — NEEDS STATIC VALIDATION — NOT EXECUTED** (replay فقط در T) |
| V6 | **Snapshot logic (A/B & Attribution)** | STATIC REVIEW: snapshot_all.sql placeholder صفر؛ یک BEGIN…COMMIT؛ **`clock_timestamp()` مشاهده‌ای برای ts_begin/ts_end (FIX 07)؛ `txid`/`now()` جداگانه**؛ cfg یکسان اجباری با Protocol B (TimeZone/DateStyle/extra_float_digits/bytea_output/IntervalStyle/client_encoding)؛ **`pk_json` از `jsonb_build_array(...)::text` در خروجی واقعی generator (FIX 06)؛ ordering مستقل از encoding خام؛ no_pk ⇒ unattributable؛ هرگز `COLLATE "C"` بی‌قیدوشرط** | **FIXED IN DOCUMENT — NEEDS STATIC VALIDATION — NOT EXECUTED** |
| V7 | **Sequence validation** | STATIC REVIEW: last_value/is_called مقایسه ≤/<؛ seq_before/seq_after؛ صفر setval/nextval؛ فقط read-only | **FIXED IN DOCUMENT — NEEDS STATIC VALIDATION** |
| V8 | **Chunk hashing** | STATIC REVIEW: cfg cmp fail-closed؛ **فرمول `FLOOR((1048576+1)/(max_row_bytes+1))` با احتساب جداکنندهٔ `E'\n'` (FIX 08)؛ `chunk_bytes = Σ octet_length(convert_to(rt,'UTF8')) + (n−1)`؛ `__cfg__ version=5.13`**؛ oversize؛ NULL/duplicates؛ skew fixtures؛ RSS در T | **FIXED IN DOCUMENT — NEEDS STATIC VALIDATION — NEEDS TEST IN T** |
| V9 | **API matrix** | مکانیکی بازبینی شد: ۶۱ اکشن یکتا در کد؛ پیوست الف = ۶۱ ردیف؛ پیوست ب = REGR-01…61؛ Zone: ۴ public / ۱۳ auth / ۳۲ staff / ۱۲ staff-owner؛ قرارداد بدون تغییر | **PASS (STATIC — رگرسیون فقط در T؛ صفر رفتار اجرایی تغییر کرده است)** |
| V10 | **Migration dependencies** | STATIC REVIEW: دپ1–دپ10 حفظ؛ خارج از محدودهٔ اجرا | **NEEDS STATIC VALIDATION — NOT EXECUTED** |
| V11 | **Gate ordering** | مقایسهٔ §۱/§۱۵/§۱۷/§۱۷-الف | **PASS (order unchanged — verified statically)** |
| V12 | **Rollback consistency** | STATIC REVIEW: §۱۲ حفظ شد؛ ACL بدون rollback کامل ⇒ H1 رد؛ بستهٔ خراب ⇒ فقط با تأیید ساخت از صفر؛ مقصد TAINTED هرگز reuse | **FIXED IN DOCUMENT — NEEDS STATIC VALIDATION** |
| V13 | **Internal references** | regex `§…` روی کل سند + تطبیق با anchorها (headingها + نشانگرهای boldِ «**۲.۳-هـ) …**»-شکل)؛ رفرهای تمامی‌رقمی زیر یک anchor به‌عنوان بندهای فرزند حل می‌شوند؛ «**§۲.۲-Incident**» نشانگر boldِ تعریف‌شده؛ باقی‌مانده: «**§۶.۴**»/«**§۴.۳**» فقط در جملات تاریخی/بازنگری (نقل‌قول)، نه ارجاع زنده | **PASS (با نگاشت alias صریح؛ دو ذکر تاریخی پذیرفته‌شده مستند شدند)** |
| V14 | **Placeholder detection (کد)** | جستجو در بلوک‌های کد: `<PRIOR_…>`، `<DRILL_TMP>`، `TODO`/`TBD`/`XXX`/`FILL`/`EXAMPLE`/`<your`/`<table>`؛ نتیجهٔ دقیق اندازه‌گیری‌شده: **`XXX` فقط در mktemp templates (`XXXXXX` — false positive)؛ `<PRIOR_…>` فقط در Template برچسب‌دار M4-A؛ صفر `<table>`؛ صفر `TODO/TBD/XXX` واقعی** | **PASS (با یک استثنای Template مستند)** |
| V15 | **Cross-document consistency** | zone (۴/۱۳/۳۲/۱۲) یکنواخت؛ بستهٔ v2/۶‌عضوی یکنواخت؛ N1–N50 یکنواخت؛ `acl_revoke_approved.sql`/`acl_grant_approved.sql` یکنواخت؛ `EXPECTED_MANIFEST_SHA256` در backup/restore/§۲۲/§۲۳/§۲۴ یکنواخت؛ `YK_INSTANCE_ID`/`yehja.drill_instance` در restore/§۲.۳-د/§۲۲/§۲۳ یکنواخت؛ md5 (۲۰۲۶-۱۲-۰۸ freeze-time): v5.6 `c564646d4f00fd5db450b3112c76b4d0`، v5.7 `18cd99ba04bec151ded19f78c89cce8a`، v5.8 `8d7596c696e1d1ffde5d7cb13ff39b4c`، v5.9 `d17b4757c5e4f4404695867ab7d67d42`، v5.10 `a68c6e9f398a694ae25bcfd358e6a7e3`، v5.11 `1822f34e648b6a18d4d67e0414aacb6d`، v5.12 `e9a6436ea314a4795f3278aabc16030c`، v5.13 `335291d72811dcc04a1bf930d6f1e34b`، v5.14 `45f6e71548d9768fe5f7997af2b47494`، v5.15 `7815c323fa713177bf46c3269e36037f`، v5.16 `c31e5d0313cc073ce1e40357c4332e9b`، v5.17 `4454af7b914783c6c52b5d28f85d1fc0` — همه دست‌نخورده؛ md5 v5.18 در پاسخ تحویل گزارش می‌شود | **PASS** |
| V16 | **Markdown integrity** | اندازه‌گیری‌شده: fences **۸۶** (زوج ✓)؛ بک‌تیک تک‌خط فرد **خارج از کد: صفر**؛ headingهای تکراری: **صفر**؛ بلوک‌های جدول escape-aware ستون-سازگار؛ **۴۳ بلوک کد** (۹ bash + ۳۱ sql + ۱ ts + ۱ yaml + ۱ plain)؛ طول خطوط: همهٔ >۴۰۰ کاراکتر یادداشت/ردیف بلند عمداً (مجاز)؛ restart numbering درست | **PASS** |
| V17 | **SQL اجرا شده؟** | — | **NOT RUN** — هیچ DB وصل/ساخته نشد؛ `createdb`/`psql -f`/`pg_dump`/`age` هرگز اجرا نشدند؛ هیچ‌یک از queryهای attribution/ACL/C2 علیه هیچ سروری اجرا نشد |
| V18 | **Backup/restore واقعی؟** | — | **NOT RUN** — هیچ بسته‌ای ساخته/منتقل/بازیابی نشد؛ probe renameat2 فقط در T واقعاً آزموده می‌شود؛ هیچ Drillی موجود نیست |
| V19 | **Prod/T connect?** | — | **NOT RUN** — هیچ اتصال Prod/T؛ Secret درخواست/مشاهده/چاپ نشد؛ هیچ فایل/محیط تغییر نکرد |
| V20 | **تست API اجرا شد؟** | — | **NOT RUN** — نه vitest، نه رگرسیون، نه CI |
| V21 | **Templates برچسب‌دارند؟** | اسکن برچسب `[TEMPLATE]` روی کل سند: (۱) M4-A — برچسب‌دار + قید M4-A-EXC؛ (۲) §۲.۴-ز «گام ۳ (تولید ledger)» — برچسب‌دار «الگوریتم»؛ توکن‌های angle-bracket فقط داخل همین دو Template | **PASS** |
| V22 | **Re-audit V1–V16 پس از freeze** | همهٔ ردیف‌های V1–V16 این جدول از روی متن نهاییِ همین فایل اندازه‌گیری شدند (نه از نسخهٔ قبلی) | **PASS (STATIC)** — هیچ PASS استاتیک جایگزین تست T/Prod نیست |

**جمع‌بندی §۲۸ (FIX 13):** سه مرحلهٔ extraction → `bash -n` (اجرای واقعی) → fixture runtime permission (اجرای واقعی) → placeholder scan → re-audit V3–V16 اعمال شد؛ **هیچ PASS به‌معنای تست نیست**؛ V17–V22 صادقانه ثبت شدند؛ §۳۱ فهرست کامل FIX 01–13 و شمارش نهایی فایل را دارد.


## ۲۸-ب) گزارش راستی‌آزمایی مکانیکی v5.13 (صادقانه؛ فقط آنچه واقعاً اجرا شد)
این بخش نتیجهٔ QC است — **نه تست**: هیچ‌یک از این بررسی‌ها دستور SQL/Backup را روی هیچ دیتابیسی اجرا نکرده‌اند؛ فقط فایل/بلوک‌ها را تحلیل کرده‌اند. **V1–V18 بررسی استاتیک‌اند و V17–V20 عمداً NOT RUN مانده‌اند.** هیچ PASS به‌معنای «تست سبز» نیست. تمام شمارش‌های این بخش در زمان freeze دوباره اندازه‌گیری شد‌ه‌اند.

| # | بررسی | متد (دقیق، قابل‌تکرار) | نتیجه |
|---|---|---|---|
| V1-13 | **SQL syntax (ساختاری)** | استخراج همهٔ بلوک‌های `sql`؛ توازن `()[]`؛ اسکن placeholder غیرمجاز | **PASS (STATIC REVIEW — نه پارسر کامل PostgreSQL)** — صفر عدم‌توازن؛ placeholder فقط در Templateهای برچسب‌دار؛ اعتبار فقط با `psql -f` در T |
| V2-13 | **Bash syntax** | استخراج همهٔ بلوک‌های `bash` (۱۰ بلاک)؛ اجرای واقعی `bash -n` روی هرکدام | **PASS (STATIC REVIEW؛ اجرای واقعی bash -n)** — ۱۰/۱۰ بدون خطای syntax؛ ۱۰/۱۰ شامل `set -euo pipefail` (grep تأیید شد) |
| V2-ب-13 | **Python syntax** | `compile()` همهٔ بلوک‌های `python` embedded در bash (renameat2 wrapper, fsync durability block, decrypt-hash) | **PASS (compile)** |
| V3-13 | **Anti-self-reference** | اسکن `${DB_TARGET}`/`${DB_PROD:?`/`${DB_DRILL:?`/`make_side` بدون تعریفِ همان بلوک (اسکریپت خودبسنده FIX 01) | **PASS** — صفر مورد تعریف‌نشدهٔ غیرارادی؛ تمام ورودی‌های خارجی (SSL_ROOTCERT/YK_TMPDIR/YK_INSTANCE_ID/DRILL_CREATE_DB/DRILL_REF/LOCAL port) صریحاً با `:?` fail-closed گارد شده‌اند |
| V4-13 | **Fences / backtick / heading** | شمارش backtick-های fence (زوج‌بودن)، backtick فرد خارج از کد، heading تکراری، placeholder `v5.12` باقی در متن ادعایی v5.13 | **PASS** — fenceها زوج؛ backtick فرد خارج از کد صفر؛ heading تکراری صفر؛ `v5.12` فقط در تاریخچه/Source-of-Truth/recovery-noteها ظاهر می‌شود (عمدی) |
| V5-13 | **Layer count consistency** | `grep` typeacl در هر هفت لایهٔ acl_replay.sh و gen_post | **PASS** — هفت لایه یکنواخت (۳ حلقهٔ `for layer` در اسکریپت + گام‌ها + Full Fidelity)؛ ز-series به ز10 ارجاع می‌دهد |
| V6-13 | **byte-accounting consistency** | اسکن `pg_column_size` — باید فقط در تاریخچه/ردیف FIX 08 ظاهر شود، نه در مسیر اجرایی ادعایی v5.13 (octet_length(convert_to(...,'UTF8'))) | **PASS** — صفر استفادهٔ اجرایی؛ فقط تاریخچه |
| V7-13 | **`__cfg__ version`** | باید `5.13` باشد در gen-loop و awk; | **PASS** |
| V8-13 | **fsync durability block** | وجود بلوک `os.fsync` پس از rename و پیش از `FINAL_INODE` + exit 91 + FATAL مسیر | **PASS** |
| V9-13 | **Exit map binding** | `exit_map` در wrapper با کامنت errno ↔ signal قابل‌بازرسی | **PASS** |
| V10-13 | **Gate status table** | §۳۲-۶ جدول گیت‌ها با تمام وضعیت‌ها NOT AUTHORIZED/BLOCKED | **PASS** |
| V17–V20-13 | **NOT RUN (عمدی)** | هیچ تست اجرایی/سرور/CI/Prod انجام نشد | **NOT RUN** |

**محدودیت اساسی این QC (صریح):** هیچ‌کدام از این بررسی‌ها PostgreSQL را اجرا نمی‌کنند؛ `bash -n` runtime crash را تضمین نمی‌کند؛ صحت queryهای SQL/ACL/C2 فقط با T اثبات می‌شود؛ bytes/encoding/fsync/taint/renameat2 فقط در T روی filesystem دورریختنی اعتبار دارند؛ md5 این فایل پس از هر ویرایش تغییر می‌کند و در پاسخ تحویل ثبت می‌شود.

> **نکتهٔ ارجاع (v5.15):** این بخش QC نسخهٔ **v5.14** را ثبت می‌کند و برای تاریخچه حفظ شده است؛ QC نسخهٔ v5.15 در **§۲۸-د** ثبت شده است.

## ۲۸-ج) گزارش راستی‌آزمایی مکانیکی v5.14 (صادقانه؛ فقط آنچه واقعاً اجرا شد؛ برای تاریخچه حفظ شده — برای وضعیت v5.15 اعتبار ندارد)
> **بازسنجی صریح v5.15 (صادقانه):** ردیف‌های زیر **دیگر برای کد v5.15 معتبر نیستند** و به همین دلیل در §۲۸-د و §۳۴-۱ دوباره با کد جدید سنجیده شدند: **V7-14** (policy بازنویسی strict شد؛ sha256 جدید `0c3e2f96c784ff18d49b6aa57950415e1ec3d108689a48205dbc0d87cf841b25` — و حتی آن PASS استاتیک است، نه تست runtime swap؛ تأیید نهایی فقط در T)، **V8-14** (قانون sanitize از unset نام‌محور به حلقهٔ env-scan آینده‌ساز تغییر کرد؛ ۱۱ نقطه → ۱۰ نقطه)، **V9-14** (statی بازبینی شد — گیت L0-ب باقی ماند؛ برچسب‌ها با v5.15 هماهنگ شدند)، **V10-14** (state machine اکنون **پیش از اولین Mutation** نصب می‌شود + registry بادوام `YK_TAINT_REGISTRY` — شرح قبلی این ردیف دیگر توصیف v5.15 نیست)، **V11-14** (typeacl با typarray؛ proacl quote_ident(proname) — شرح قبلی نامکمل بود)، **V12-14** (maxrow ۳ ستونی + cross-check oversize؛ «حذف فقط دو مسیر صریح» در v5.15 حذف شد)، **V13-14** (همان‌طور باقی؛ ✓ معتبر)، **V16-14** (Source of Truth اکنون v5.14 با md5 `45f6e715…`؛ v5.15 مشتق از آن است)، **V18-14** (changelog v5.15 در §۳۴-۲ است). هیچ «PASS» این بخش برای v5.15 ادعا نمی‌شود؛ تمام تست‌های اجرایی `NEEDS TEST IN T` هستند.
**روش:** هر عدد این بخش از اجرای واقعی ابزار روی همین فایل به‌دست آمده است (python3 regex extraction + `bash -n` + compile heredocs) — هیچ چیزی حدس زده/فرض نشده است. `bash -n` فقط syntax را می‌سنجد؛ هرگز runtime را اثبات نمی‌کند. هیچ DB/prod/T/CI/Storage/Git اجرا نشده است.
| V-ID | بررسی | روش اجرا / نتیجه | وضعیت |
|---|---|---|---|
| V1-14 | استخراج بلوک‌های code | python3 regex روی fenceها | **PASS** — bash=۱۰، sql=۳۱، python-fence=۰؛ جمع=۴۱ بلاک (fence کل=۸۸) |
| V2-14 | `bash -n` روی هر ۱۰ بلوک bash | subprocess واقعی `bash -n` + grep `set -euo pipefail` | **PASS (STATIC؛ اجرای واقعی bash -n)** — ۱۰/۱۰ بدون خطای syntax؛ ۱۰/۱۰ شامل `set -euo pipefail` |
| V3-14 | مجوز `python` heredocهای embed‌شده | `compile()` هر heredoc | **PASS** — دقیقاً **۲** heredoc واقعی در bash blocks: (۱) renameat2/ctypes wrapper (خط ~۷۷؛ `PYEOF`)؛ (۲) fsync durability block (خط ~۳۹۶؛ `PYF`)؛ **هر دو کامپایل شدند**. (v5.13 QC به‌اشتباه «۳ heredoc» گزارش کرده بود — اصلاح شد) |
| V4-14 | Fence balance | شمارش واقعی fenceها (python3) | **PASS** — **۸۸** fence، زوج (even) |
| V5-14 | Odd backticks خارج از fenceها | regex per-line count | **PASS** — صفر خط با تعداد فرد backtick خارج از fence |
| V6-14 | Heading duplication (fence-aware) | شمارش واقعی headingهای markdown خارج از code fenceها | **PASS** — **۹۶** heading واقعی؛ **صفر تکراری**؛ (شمارندهٔ ساده ۲۳۹ را هم اجرا کردیم: ۴ «تکراری» همگی commentهای داخل bash fence بودند — نه heading؛ توسط design Backup≡Restore بایت-یکسان) |
| V7-14 | Swap policy Backup≡Restore byte-identical (FIX 01) | استخراج واقعی هر دو policy-block از bash blocks + sha256 | **PASS** — `5cdd482438b8101ab4c357d0689e9b0b48a606df305ebc7661a0700689699332` هر دو یکسان؛ `swap_policy_check()` ۲ تعریف؛ `/proc/swaps` واقعی (Type=`$2`)؛ `/proc/swaps` absent/unreadable ⇒ `return 91`؛ tmpfs+swap روشن بدون LUKS ⇒ Gate stop؛ `YK_TMP_ALLOW_SWAP=1` فقط پذیرش صریح مالک |
| V8-14 | libpq sanitization (FIX 02) | grep شمارش | **PASS** — `unset PGOPTIONS…PGHOST…PGHOSTADDR…PGSSLKEY` در **۱۱** نقطه (۱۰ bash block + ۱ prose table)؛ **صفر** اتصال conninfo بدون `hostaddr=127.0.0.1` در مسیر لوکال (۱۳ conninfo لوکال؛ همه صریح)؛ Supabase path دست‌نخورده |
| V9-14 | Local identity pre-mutation (FIX 03) | code review + grep | **PASS (STATIC REVIEW)** — گیت L0-ب: `pg_control_system().system_identifier` (PG 17) با پیش‌ثبت مالک `YK_LOCAL_SYSTEM_ID`، port و vnum، **پیش از `createdb`**؛ عدم تطابق ⇒ صفر Mutation؛ `YK_INSTANCE_ID` اکنون فقط برچسب گزارش است (مرجع اعتمادشده span/Adoring identity نیست) |
| V10-14 | Global TAINTED state machine (FIX 04) | grep + review | **PASS (STATIC REVIEW)** — `MUTATION_LATCH/RESTORE_COMPLETE/TAINTED_RECORDED` تعریف شد؛ `mark_destination_tainted()`: `noclobber` + `umask 077` + فایل PID-یکتا + بررسی `-L`(symlink) + هیچ `\|\| true`؛ `mutation_begin()` idempotent؛ `cleanup_and_taint_on_exit()` EXIT-trap: کد≠۰ ∧ latch=1 ∧ RESTORE_COMPLETE≠1 ⇒ mark (پوشش سراسری حتی خطای غیرمنتظره)؛ call-sites: createdb، post-createdb catalog، گیت F port/marker/STORE_MARK، plaintext hash mismatch، pg_restore --list، CREATE EXTENSION، pg_restore، post-restore empty، EXIT-trap |
| V11-14 | ACL ۷-layer unified schema (FIX 05) | grep checks | **PASS (STATIC REVIEW)** — جدول «v5.14 FIX 05» موجود (۷ لایه؛ ستون‌ها و ترتیب ثبت شده)؛ `(object_key, grantee, priv)` به‌عنوان key در **تمام** diff/gen_post؛ zero stale `is_grantable`-in-JOIN (۰ occurrence)؛ `bool_or(is_grantable)` محور مستقل؛ `array_agg(DISTINCT grantor ORDER BY grantor)` + selection rule؛ `quote_ident(proname)`/`quote_ident(nspname)`؛ TEMP TABLE تعریف per layer (proacl ۷ ستون)؛ جدید: TSV width check `awk NF!=6` (proacl NF!=7) |
| V12-14 | Protocol A parse/validate + cap (FIX 06) | grep + review | **PASS (STATIC REVIEW)** — `[SECTION:maxrow]` داخل همان snapshot؛ اجرای psql با `-At -F $'\\t'`؛ validation: دقیقاً ۵ section (هر کدام ۱) + `COMMIT` ۱ + wal NF==2 ردیف ۱ + counts عددی (`^[0-9]+$`) + `maxrow ≤ recorded` (drift ⇒ fail_a) + `chunk_bytes ≤ 1048576` به‌جز استثنای `oversize=1 && n_rows==1`؛ `fail_a()`: artifact `${YK_TMPDIR}/yehja_snapshot_mode.<TAG>.txt` + `exit 4`؛ psql failure ⇒ همان مسیر؛ snap حذف فقط با مسیرهای صریح same-run (`snap`, `snapshot_all.sql`)؛ هیچ wildcard |
| V13-14 | Manifest raw-line parser هر دو مسیر (FIX 07) | grep | **PASS** — Backup≡Restore: `IFS= read -r RAW_LINE` + `\#`skip + leading/trailing/double TAB FATAL + `fhash` contains TAB ⇒ >2-TAB FATAL + فیلد خالی FATAL + خودِ خط خام نه بازسازی (`printf`+awk NF حذف شد از Restore)؛ **۲۷** occurrence از RAW_LINE؛ `EXPECTED_MANIFEST_SHA256` (۲۱ occurrence) بدون تغییر؛ authenticity bound external |
| V14-14 | C2 cast هر دو انتها (FIX 08) | grep | **PASS** — `cast_source` و `cast_target` هر دو query موجود؛ `cast source` از pg_catalog→public اکنون Block می‌کند |
| V15-14 | fsync شکست ⇒ قرنطینه (FIX 08) | code review | **PASS (STATIC REVIEW)** — `.yehja-quarantine-fsync` داخل بستهٔ same-run نوشته می‌شود؛ بسته پس از آن «۶ عضو دقیقاً» را نقض می‌کند ⇒ هر اعتبارسنجی بعدی شکست؛ H1: `durability_status=quarantine`؛ «fsync syscall success ≠ provider-level durability guarantee» با عنوان صریح در H1 ثبت می‌شود |
| V16-14 | Cross-doc md5/version consistency | grep + md5 lines | **PASS** — Source of Truth = v5.13 (md5 `335291d72811dcc04a1bf930d6f1e34b`)؛ تاریخچهٔ §۲۹ با row v5.14؛ V15 md5 list به‌روز شد؛ placeholder `(در زمان تحویل)` برای v5.13/v5.12 ثبت واقعی شد |
| V17-14 | صفر claim اجرا‌نشده (همهٔ claimها برچسب صحیح) | grep | **PASS** — صفر «PASS اجرا‌نشده»؛ همهٔ تست‌های اجرایی `NEEDS TEST IN T`؛ هیچ اتصال Prod/T/CI/Storage/Git انجام نشده؛ هیچ secret/پسورد چاپ/خوانده نشده |
| V18-14 | v5.13 → v5.14 diff summary | §۳۳ | **PASS** — changelog دقیق §۳۳-۲؛ صفر تغییر در: gate order (§۱/§۱۵/§۱۷)، ۶۱ API Actions، Retail-only، Vite+React+TS+Supabase، stock Trigger behavior، secrets |
**محدودیت اساسی این QC (صریح):** هیچ‌کدام از این بررسی‌ها PostgreSQL را اجرا نمی‌کنند؛ `bash -n` تضمین runtime نمی‌کند؛ صحت queryهای SQL/ACL/C2 فقط با T اثبات می‌شود؛ bytes/encoding/fsync/taint/renameat2 فقط در T روی filesystem دورریختنی اعتبار دارند؛ md5 این فایل پس از هر ویرایش تغییر می‌کند و در پاسخ تحویل ثبت می‌شود.


## ۲۸-د) گزارش راستی‌آزمایی مکانیکی v5.15 (صادقانه؛ فقط آنچه واقعاً اجرا شد)
**روش:** هر عدد این بخش از اجرای واقعی ابزار روی همین فایل به‌دست آمده است (python3 regex extraction + `bash -n` + compile heredocs) — هیچ چیزی حدس زده/فرض نشده است. `bash -n` فقط syntax را می‌سنجد؛ هرگز runtime را اثبات نمی‌کند. هیچ DB/prod/T/CI/Storage/Git اجرا نشده است. هیچ Static Reviewی به‌عنوان تست PostgreSQL معرفی نمی‌شود.
> **نکتهٔ ارجاع (v5.16):** این بخش QC نسخهٔ **v5.15** را ثبت می‌کند و برای تاریخچه حفظ شده است؛ QC معتبر نسخهٔ v5.16 در **§۲۸-هـ** است.
| V-ID | بررسی | روش اجرا / نتیجه | وضعیت |
|---|---|---|---|
| V1-15 | استخراج بلوک‌های code | python3 regex روی fenceها | **PASS** — bash=۱۰، sql=۳۱، python-fence=۰؛ جمع=۴۱ بلاک (fence کل=۸۸) |
| V2-15 | `bash -n` روی هر ۱۰ بلوک bash | subprocess واقعی `bash -n` | **PASS (STATIC؛ اجرای واقعی bash -n)** — ۱۰/۱۰ بدون خطای syntax؛ ۱۰/۱۰ شامل `set -euo pipefail` |
| V3-15 | compile heredocهای python embed | `compile()` روی **۲** heredoc (PYEOF renameat2/ctypes؛ PYF fsync) | **PASS (۲/۲)** — `GENMAX` heredoc متنی است (SQL خالص؛ عمداً compile نمی‌شود)؛ هیچ ادعای «۳ heredoc»تکرار نمی‌شود |
| V4-15 | Fence balance | شمارش واقعی fenceها | **PASS** — **۸۸** fence، زوج (even) |
| V5-15 | Odd backticks خارج از fenceها | regex per-line | **PASS** — صفر خط فرد |
| V6-15 | Heading duplication (fence-aware) | شمارش markdown headings خارج از code fenceها | **PASS** — **۱۰۸** heading؛ **صفر تکراری** |
| V7-15 | Swap policy Backup≡Restore byte-identical (FIX 01/02) | استخراج بلاک policy از هر دو bash block + sha256 | **PASS** — هر دو منطقه حرف‌به‌حرف یکسان؛ sha256 منطقهٔ policy = `0c3e2f96c784ff18d49b6aa57950415e1ec3d108689a48205dbc0d87cf841b25`؛ `swap_policy_check()` فقط ۲ تعریف |
| V8-15 | libpq single-rule sanitize (FIX 05) | grep: حلقهٔ `while IFS='=' read -r __name` + `PG*\|pg*` در **۱۰** بلوک | **PASS** — هر ۱۰ بلوک همان قانون واحد را دارند؛ allowlist = `PGPASSFILE` + `SSL_ROOTCERT`؛ `PGPASSWORD` و هر `PG*`/`pg*` دیگر به‌طور خودکار قطع می‌شود؛ هیچ `PGHOSTADDR` در هیچ conninfo واقعی؛ همهٔ conninfoهای لوکال `hostaddr=127.0.0.1` صریح |
| V9-15 | Protocol A SQL generation (FIX 04) | grep + مرور gen_maxrow | **PASS (STATIC REVIEW)** — صفر `printf` با شناسهٔ SQL در snapshot path؛ `gen_maxrow.sql` با `psql -At` اجرا و با `format('%L','%I')` تولید می‌شود؛ `[SECTION:maxrow]` ۳ ستونی است؛ cross-check `rows_over_cap ⇔ oversize flags chunks` در parser موجود است؛ Protocol A **آمادهٔ اجرا نیست** — ادعا نمی‌شود؛ فقط parse-path تعریف شده است |
| V10-15 | State Machine + registry (FIX 03) | grep + مرور restore | **PASS (STATIC REVIEW)** — state vars + `mark_destination_tainted` + `cleanup_and_taint_on_exit` + `trap EXIT` **پیش از** مسیر local/supabase (یعنی پیش از اولین Mutation/createdb) نصب می‌گردند؛ `DRILL_TMP=""` پیش‌مقدار دارد؛ registry `YK_TAINT_REGISTRY` در preflight الزامی و validate می‌شود (مسیر مطلق؛ دایرکتوری؛ مالک=شما؛ ۷۰۰/۷۵۰؛ symlink رد؛ زیر TMPDIR ممنوع؛ tmpfs/tmp رد)؛ mark دو-نیمه‌ای (run-local + registry) با noclobber/PID-یکتا/`sync -f`/read-back؛ شکست ثبت ⇒ `exit 91` هرگز «recorded» |
| V11-15 | ACL typeacl/proacl (FIX 06) | grep | **PASS (STATIC REVIEW)** — فیلتر `typname NOT LIKE '\_%'` حذف شد؛ arrayهای خودکار با `NOT EXISTS (SELECT 1 FROM pg_type a WHERE a.typarray = t.oid)` شناسایی می‌شوند؛ `quote_ident(p.proname)` در qualified_signature؛ زیرخط‌دارهای سفارشی دیگر حذف نمی‌شوند |
| V12-15 | Manifest raw parser (FIX 07 ارثی) | grep RAW_LINE در هر دو مسیر | **PASS** — Backup≡Restore هر دو raw-line |
| V13-15 | md5/version consistency | md5sum روی v5.12/v5.13/v5.14 | **PASS** — v5.12 `e9a6436ea314a4795f3278aabc16030c`؛ v5.13 `335291d72811dcc04a1bf930d6f1e34b`؛ v5.14 `45f6e71548d9768fe5f7997af2b47494` — همه دست‌نخورده؛ Source of Truth این نسخه = v5.14 |
| V14-15 | صفر claim اجرا‌نشده | grep | **PASS** — همهٔ تست‌های اجرایی `NEEDS TEST IN T`؛ هیچ اتصال Prod/T/CI/Storage/Git انجام نشده؛ هیچ secret/پسورد چاپ/خوانده نشده |
| V15-15 | Dependency preflight هر ۱۰ بلوک (FIX 07) | grep `for cmd in` | **PASS** — هر ۱۰ بلوک حلقهٔ وابستگی خود را پیش از اولین Mutation دارند؛ Backup +`lsblk`/`sync`؛ Restore +`head`/`lsblk`/`date`/`sync`؛ بلوک‌های embed‌شده ابزار واقعی خودشان را چک می‌کنند |
| V16-15 | Swap parser strict (FIX 01/02) | استخراج بلاک policy + sha256 | **PASS (STATIC PARSE؛ بدون اجرای /proc/swaps واقعی)** — header دقیقاً ۵ توکن + ۵ ستون؛ body هر record: NF==5 اجباری (NF<5/NF>5 ⇒ ۹۱)؛ Size/Used `^[0-9]+$`؛ Priority `^-?[0-9]+$`؛ Type ∈ (partition|file|multifile)؛ خط خالی body ⇒ ۹۱؛ partition: `lsblk -s` ancestry باید `crypt` داشته باشد؛ swapfile: `findmnt SOURCE,FSTYPE` و backing `/dev/*` با `crypt` در ancestry؛ tmpfs/overlay/network/none ⇒ ۹۰؛ fscrypt/substring کافی نیست؛ `YK_TMP_ALLOW_SWAP=1` فقط پذیرش صریح مالک |
| V17-15 | Tests updated | grep | **PASS** — N52 بسط یافت؛ **N61–N65** افزوده شد (swap strict/registry/guard/polluted-env/underscore-type)؛ §۲۲ fixtures v5.15؛ §۲۳ تصمیمات ۲۷–۳۰ |
**محدودیت اساسی این QC (صریح):** هیچ‌کدام از این بررسی‌ها PostgreSQL را اجرا نمی‌کنند؛ `bash -n` تضمین runtime نمی‌کند؛ صحت SQL/ACL فقط با T اثبات می‌شود؛ fsync/registry/swap/renameat2 فقط در T معتبرند؛ md5/sha256 این فایل در پاسخ تحویل ارائه می‌شود (فایل پس از هر ویرایش تغییر می‌کند).


> **نکتهٔ ارجاع (v5.20):** این بخش QC نسخهٔ **v5.16** را ثبت می‌کند و برای تاریخچه حفظ شده است؛ QC معتبر نسخهٔ v5.20 در **§۲۸-ح** است.

## ۲۸-هـ) گزارش راستی‌آزمایی مکانیکی v5.16 (صادقانه؛ فقط آنچه واقعاً اجرا شد — شامل تست واقعی fixture روی خودِ parser)
**روش:** هر عدد این بخش از اجرای واقعی ابزار روی همین فایل به‌دست آمده است (python3 regex extraction + `bash -n` + `compile()` + **اجرای واقعی awk روی fixtureهای `/proc/swaps` مصنوعی** + sha256 روی منطقهٔ policy). هیچ چیزی حدس زده/فرض نشده است. `bash -n` فقط syntax را می‌سنجد؛ هرگز runtime را اثبات نمی‌کند. تست‌های awk در این‌جا تست ابزار و منطق پارسر هستند — **نه** تست PostgreSQL و **نه** تست T و **نه** Backup/Restore واقعی. هیچ DB/prod/T/CI/Storage/Git اجرا نشده است. هیچ Static Reviewی به‌عنوان تست PostgreSQL معرفی نمی‌شود.
| V-ID | بررسی | روش اجرا / نتیجه | وضعیت |
|---|---|---|---|
| V1-16 | استخراج بلوک‌های code | python3 regex روی fenceها | **PASS** — bash=۱۰، sql=۳۱، python-fence=۰؛ جمع=۴۱ بلاک (fence کل=**۸۸** زوج) |
| V2-16 | `bash -n` روی هر ۱۰ بلوک bash | subprocess واقعی `bash -n` | **PASS (STATIC؛ اجرای واقعی bash -n)** — ۱۰/۱۰ بدون خطای syntax |
| V3-16 | compile heredocهای python embed | `compile()` | **PASS (۲/۲)** — renameat2/ctypes و fsync؛ `GENMAX` heredoc متنی SQL است (عمداً compile نمی‌شود) |
| V4-16 | Fence balance / odd backtick / heading dup | شمارش واقعی | **PASS** — ۸۸ fence زوج؛ odd backtick خارج از fence=صفر؛ headings=۱۲۰؛ تکراری=صفر |
| V5-16 | Swap parser — اجرای واقعی fixtureها روی awk بدنهٔ همان سند | fixture فایل‌های مصنوعی `/proc/swaps`؛ اجرای awk extract‌شده | **PASS (STATIC TOOL TEST — نه اجرا روی /proc/swaps واقعی)** — جدول زیر؛ v5.15 قبل از fix در هر رکورد معتبر `rc=3` می‌داد (باگ تأییدشدهٔ ممیزی) |
| V6-16 | Backup≡Restore policy parity (FIX 03) | استخراج بلاک policy از هر دو bash block + sha256 | **PASS** — دو بلاک حرف‌به‌حرف یکسان؛ policy sha256 = `ae2f6eaa937d7ce75f1d8cc2ceac318f6496c380eba38ad2331fee63fbfeb854`؛ هر اختلاف ⇒ QC FAIL |
| V7-16 | libpq single-rule sanitize (ارثی از v5.15) | grep حلقهٔ env-scan | **PASS** — قانون واحد در هر ۱۰ بلوک؛ allowlist = PGPASSFILE + SSL_ROOTCERT |
| V8-16 | Protocol A / State Machine / ACL / Manifest (ارثی از v5.15) | grep | **PASS (STATIC REVIEW)** — بدون تغییر در این نسخه؛ برای وضعیت دقیق: §۳۴-۱؛ ادعاهای «PASS» قدیمی v5.14/v5.15 برای v5.16 ادعا نمی‌شوند |
| V9-16 | Dependency preflight Backup/Restore | grep `for cmd in` + note dmsetup | **PASS** — Backup +`lsblk`/`sync`؛ Restore +`head`/`sync`؛ خط informational «dmsetup موجود نیست ⇒ آن مسیر fail-closed» در هر دو (غیرخطرناک؛ اثبات سطح ۲ اختیاری است)؛ بلوک‌های embed‌شده حلقهٔ وابستگی خود را دارند |
| V10-16 | md5/version consistency | md5sum روی اسناد قبلی | **PASS** — v5.12..v5.15 همگی دست‌نخورده؛ Source of Truth = v5.15 (md5 `7815c323fa713177bf46c3269e36037f`) |
| V11-16 | صفر claim اجرا‌نشده | grep | **PASS** — همهٔ تست‌های اجرایی `NEEDS TEST IN T`؛ fixtureهای N67 اجرا نشده‌اند؛ هیچ اتصال Prod/T/CI/Storage/Git انجام نشده؛ هیچ secret خوانده/چاپ نشده |

**ماتریس fixture (اجرای واقعی روی awk بدنهٔ v5.15 در برابر v5.16؛ خروجی واقعی ابزار):**

| Fixture | v5.15 (قبل) | v5.16 (بعد) |
|---|---|---|
| header فقط (بدون رکورد) | rc=3 `unknown Type: Type` ❌ (باگ) | **rc=0 `0` (swap خاموش)** ✓ |
| header + partition معتبر (`8388604`, prio `-2`) | rc=3 ❌ | **rc=0 `1`** (به چک device می‌رود) ✓ |
| header + file معتبر | rc=3 ❌ | **rc=0 `1`** ✓ |
| header + multifile معتبر | rc=3 ❌ | **rc=0 `1`** ✓ |
| header + Size=0 | rc=3 ❌ | **rc=0 `1`** ✓ |
| header + Priority=-10 (signed) | rc=3 ❌ | **rc=0 `1`** ✓ |
| NF=4 / NF=6 | rc=3 ✓ (قبلاً هم درست) | rc=3 ✓ |
| Type ناشناخته (`swap`) | rc=3 ✓ | rc=3 ✓ |
| Size منفی / غیرعددی | rc=3 ✓ | rc=3 ✓ |
| Used منفی / غیرعددی | rc=3 ✓ | rc=3 ✓ |
| Priority اعشاری/غیرعددی | rc=3 ✓ | rc=3 ✓ |
| خط خالی در بدن | rc=3 ✓ | rc=3 ✓ |

**محدودیت اساسی این QC (صریح):** هیچ‌کدام PostgreSQL/T/Prod/Backup/Restore را اجرا نمی‌کنند؛ `bash -n` تضمین runtime نمی‌کند؛ اثبات device encryption (`lsblk`/`dmsetup`/`fscrypt`) فقط روی filesystem دورریختنی در T معتبر است؛ `YK_TMP_ALLOW_DISK=1`/`YK_TMP_ALLOW_FSCRYPT=1` هر دو پذیرش ریسک صریح مالک‌اند؛ md5/sha256 این فایل در پاسخ تحویل ارائه می‌شود (فایل پس از هر ویرایش تغییر می‌کند).


> **نکتهٔ ارجاع (v5.20):** این بخش QC نسخهٔ **v5.17** را ثبت می‌کند و برای تاریخچه حفظ شده است؛ QC معتبر نسخهٔ v5.20 در **§۲۸-ح** است.

## ۲۸-و) گزارش راستی‌آزمایی مکانیکی v5.17 (صادقانه؛ فقط آنچه واقعاً اجرا شد — شامل اجرای واقعی fixtureهای TMP روی کد استخراجی خودِ سند)
**روش:** هر عدد این بخش از اجرای واقعی ابزار روی همین فایل به‌دست آمده است (python3 regex extraction + `bash -n` + `compile()` + **اجرای واقعی awk پارسر و اجرای واقعی derivation/tmp_disk_encryption_check/arm استثنا با stubهای کنترل‌شدهٔ findmnt/lsblk/dmsetup/fscrypt**). هیچ Static Reviewی به‌عنوان تست PostgreSQL معرفی نمی‌شود. stubها خروجی «قرارداد» را شبیه‌سازی می‌کنند؛ تست ابزار/منطق هستند — **نه** PostgreSQL/T/Backup/Restore. هیچ DB/prod/T/CI/Storage/Git اجرا نشده است.
| V-ID | بررسی | روش اجرا / نتیجه | وضعیت |
|---|---|---|---|
| V1-17 | استخراج بلوک‌های code | python3 regex | **PASS** — bash=۱۰، sql=۳۱، ts=۱، yaml=۱، بدون‌زبان=۱؛ جمع=**۴۴** بلاک (delimiter=۸۸ = ۴۴ زوج) |
| V2-17 | `bash -n` روی هر ۱۰ بلوک bash | subprocess واقعی | **PASS (STATIC)** — ۱۰/۱۰ |
| V3-17 | compile heredocهای python embed | `compile()` | **PASS (۲/۲)** — renameat2/ctypes + fsync |
| V4-17 | Fence/odd-backtick/heading-dup | شمارش واقعی | **PASS** — delimiter=۸۸ (۴۴ زوج)؛ odd backtick خارج از fence=صفر؛ headings=۱۳۲ (خارج از fence؛ تکراری=۰) |
| V5-17 | Swap parser (ارثی از v5.16) — اجرای مجدد fixtureها روی awk همان سند | subprocess awk | **PASS** — header_only⇒rc=0/out=0؛ record معتبر⇒rc=0/out=1؛ NF4/NF6/Type-unknown/Size-neg/Priority-float/empty-body⇒rc=3؛ بدون رگرسیون نسبت به v5.16 |
| V6-17 | Backup≡Restore policy+derivation parity (FIX 05) | استخراج دو بلاک + sha256 | **PASS** — دو بلاک حرف‌به‌حرف یکسان؛ policy sha256 = `6ed61caff13ae1af4867a907b4774f8fc39c04798c546cd5560b8a5f7052d20e`؛ هر اختلاف ⇒ QC FAIL |
| V7-17 | FIX 01 — derivation با stubها | اجرای واقعی روی کد سند | **PASS** — A1 unset⇒91؛ A2 نسبی⇒91؛ A3 symlink⇒91؛ A4 findmnt fail⇒91؛ A5 snapshot ناقص⇒91؛ A6 env `TMP_FSTYPE=tmpfs` جعلی با mount=ext4 ⇒ **derive=ext4** و rc=1 (بلوک شد)؛ A7 env `TMP_FSTYPE=ext4` جعلی با mount=tmpfs ⇒ **derive=tmpfs**؛ A8 TOCTOU recheck⇒FATAL 91 |
| V8-17 | FIX 02/03 — tmp_disk_encryption_check با stubها | اجرای واقعی | **PASS** — B1 crypto_LUKS روی partition زیرین + dmsetup غایب⇒rc=0؛ B2 crypto_LUKS روی ردیف mapper⇒rc=0؛ B3 **integrity-only⇒rc=1**؛ B4 crypt+integrity⇒rc=0؛ B5 segment غیر crypt/integrity⇒rc=1؛ B6 crypt-only⇒rc=0؛ B7 dmsetup غایب بدون LUKS⇒rc=91 (fail-closed)؛ B8 بدون crypt در chain⇒rc=1؛ B9 MAJ:MIN نامطابق⇒91؛ B10 lsblk fail⇒91; B11 overlay⇒rc=1 KIND=network_or_overlay؛ B12 NFS⇒rc=1 network_or_overlay |
| V9-17 | FIX 04 — arm استثنا با ورودی‌های ۷گانه (verbatim سند) | اجرای واقعی | **PASS** — C1 RC0⇒continue؛ C2 RC1+block+flag⇒warn/continue (ثبت H1)؛ C3 RC1+block+¬flag⇒exit 1؛ C4 overlay+flag⇒exit 1؛ C5 unknown+flag⇒exit 1؛ C6 **RC91+flag⇒exit 1**؛ C7 RC91⇒exit 1 — هیچ شرط عمومی RC≠0 برای bypass وجود ندارد |
| V10-17 | fscrypt path | اجرای واقعی | **PASS** — D1 ext4+flag+`fscrypt status` موفق (Encrypted: yes)⇒rc=0؛ D2 بدون flag⇒rc=1؛ D3 status شکست⇒rc=1 |
| V11-17 | Dependency preflight (ارثی) | grep | **PASS** — ابزارهای جدید (`realpath`, `findmnt`, `lsblk`, `dmsetup` optional-fail-closed، `fscrypt` owner-gated) ثبت‌اند؛ dmsetup غایب ⇒ fail-closed (نه warning-ignore) |
| V12-17 | md5/version consistency | md5sum | **PASS** — v5.6..v5.16 دست‌نخورده؛ Source of Truth = v5.16 (md5 `c31e5d0313cc073ce1e40357c4332e9b`) |
| V13-17 | صفر claim اجرا‌نشده | grep | **PASS** — fixtureهای N68–N72 اجرا نشده‌اند در T؛ هیچ اتصال Prod/T/CI/Storage/Git انجام نشده؛ هیچ secret |
**محدودیت اساسی این QC (صریح):** stubها «قرارداد» خروجی‌های findmnt/lsblk/dmsetup/fscrypt را شبیه‌سازی می‌کنند — اثبات نهایی فقط روی filesystem دورریختنی در T معنا دارد؛ `bash -n` تضمین runtime نمی‌کند؛ md5/sha256 این فایل در پاسخ تحویل ارائه می‌شود (فایل پس از هر ویرایش تغییر می‌کند).


## ۲۸-ز) گزارش راستی‌آزمایی مکانیکی v5.19 (صادقانه؛ اجراهای واقعی ابزارهای خط‌فرمان روی کد استخراج‌شدهٔ خودِ سند)
**روش دقیق و قابل‌تکرار:** (۱) استخراج بلوک‌های fence با regex `(?ms)^```bash\n(.*?)^``` ` (دقیقاً همان الگوی خطوط آغازین fence)؛ (۲) `bash -n` روی هر بلوک؛ (۳) `compile()` روی دو heredoc پایتون داخلی؛ (۴) استخراج منطقهٔ policy از **دو اسکریپت** با خط‌لنگر (prefix-anchored line regex): `(?m)^# ===== YK-POLICY-REGION-BEGIN \(v5\.19\)` و `(?m)^# ===== YK-POLICY-REGION-END \(v5\.19\)`؛ region = بایت‌های پس از کاراکتر newline خط BEGIN تا ابتدای خط END؛ SHA-256 روی بایت‌های UTF-8 این region با `hashlib.sha256`؛ (۵) اجرای واقعی توابع `dm_crypt_coverage_proof`/`swap_policy_check`/`tmp_disk_encryption_check`/`fscrypt_proof` (همگی از همین سند استخراج شدند — Backup = region شمارهٔ ۱ و Restore = region شمارهٔ ۲) با stubهای کنترل‌شدهٔ `findmnt`/`lsblk`/`dmsetup`/`fscrypt` (env-fixture؛ هر fixture در فرایند تازه)؛ (۶) اعمال کل ماتریس cross-product روی **هر دو نسخهٔ region** به‌صورت مستقل؛ (۷) اجرای derivation کامل به‌شیوهٔ end-to-end (سورس‌کردن کل region با `YK_TMPDIR` واقعی و stubهای findmnt/lsblk/dmsetup). تمام stubها فقط «قرارداد» خروجی‌ها را شبیه‌سازی می‌کنند؛ این تست ابزار/منطق است — **نه** PostgreSQL/T/Backup/Restore. هیچ DB/Prod/T/CI/Storage/Git اجرا نشده است.
**توجه مهم v5.19 (صراحت):** مسیرهای درست قبل از v5.19 (مثلاً «LUKS در ancestry ⇒ PASS») **عمداً شکست داده شدند** تا ریشهٔ باگ مالک بازتولید شود و سپس با `dm_crypt_coverage_proof` بسته شوند؛ نتیجهٔ زیر بر اساس کد نهایی همین سند است.
| V-ID | بررسی | روش اجرا / نتیجه | وضعیت |
|---|---|---|---|
| V1-19 | استخراج بلوک‌ها و شمارش | python3 regex | **PASS** — bash=۱۰، sql=۳۱، ts=۱، yaml=۱، بدون‌زبان=۱؛ جمع=**۴۴** بلاک (delimiter=۸۸ ⇒ ۴۴ زوج)؛ headings خارج از fence=**۱۴۴**؛ تکراری=۰؛ odd-backtick خارج از fence=۰ |
| V2-19 | `bash -n` روی هر ۱۰ بلوک | subprocess واقعی | **PASS** — ۱۰/۱۰ (کد policy بازنویسی‌شدهٔ v5.19 هم `bash -n` می‌دهد — §۲۸-ز اجرای کد واقعی است، نه صرف syntax) |
| V3-19 | compile heredocهای python | `compile()` | **PASS (۲/۲)** — block ۱: `PYEOF` (renameat2/ctypes) و `PYF` |
| V4-19 | Fence balance / heading dup / odd backtick | شمارش واقعی | **PASS** — ۸۸ delimiter (زوج)؛ odd backtick خارج از fence=۰؛ headings=۱۴۴؛ تکراری=۰ |
| V5-19 | **Swap parser — اجرای واقعی awk همان سند (بدون تغییر بایت‌به‌بایت نسبت به v5.18)** | subprocess با fixtureهای مصنوعی | **PASS** — header_only (فقط header + صفر body)⇒rc=0/out=0؛ record معتبر partition⇒rc=0؛ خط مالformed body (NF≠۵)⇒**rc=91**؛ Priority اعشاری⇒**rc=91**؛ مسیر نسبی swap-file⇒رد با **RC=90**؛ هیچ رگرسیونی نسبت به v5.18 مشاهده نشد (parser عیناً حفظ شده) |
| V6-19 | **Parity Backup≡Restore (FIX 04 حفظ‌شده + ارتقای marker به v5.19)** | prefix-anchored extraction + sha256 | **PASS** — region هر دو اسکریپت: **۳۲۹ خط / ۳۰,۷۹۹ بایت / SHA-256 = `76141a1a84a0a7b9965b049a026e0af0aca69b565f955b6e491e220d42db9353`** (هر دو یکسان؛ byte-identical)؛ تعریف region در ابتدای این بخش خط‌به‌خط آمده؛ هر اختلاف ۱ بایتی ⇒ QC FAIL |
| V7-19 | **FIX 01/02/03/05 — ماتریس TMP×LUKS با stubهای واقعی (هر دو region)** | اجرای `tmp_disk_encryption_check` روی کد استخراج‌شده | **PASS — ۵۲/۵۲ (۲۶×۲ region)** — N73 LUKS زیرین + all-crypt⇒**۰**؛ N74 LUKS زیرین + crypt/linear⇒**۱**؛ N75 LUKS زیرین + crypt/integrity-separate⇒**۱**؛ N76 LUKS زیرین + gap⇒**۱**؛ N77 LUKS زیرین + overlap⇒**۱**؛ N78 LUKS mapper-FSTYPE + all-crypt⇒**۰**؛ N79 LUKS mapper-FSTYPE + crypt/linear⇒**۱**؛ N80 crypt-only ancestry + all-crypt⇒**۰**؛ N81 crypt-only + crypt/linear⇒**۱**؛ N82 crypt-only + integrity-only⇒**۱**؛ plus: length-zero segment⇒**۱**؛ start≠۰ (جدول `100 100 crypt`)⇒**۱**؛ crypt+integrity روی همان device⇒**۱**؛ empty table⇒**۹۱**؛ malformed table⇒**۹۱**؛ dmsetup شکست⇒**۹۱**؛ dmsetup **غایب** (PATH بدون dmsetup)⇒**۹۱**؛ MAJ:MIN نامطابق⇒**۹۱**؛ TYPE=rom⇒**۹۱** |
| V8-19 | **FIX 02 — ماتریس SWAP partition/swapfile با stubهای واقعی (هر دو region)** | اجرای `swap_policy_check <fixture-swaps>` | **PASS — ۲۴/۲۴ (۱۲×۲ region)** — N83 swap partition + all-crypt⇒**۰**؛ N84 swap partition + crypt/linear⇒**۹۰** (توقف Gate؛ هرگز PASS)؛ N85 swap partition + crypt+integrity-separate⇒**۹۰**؛ gap⇒**۹۰**؛ overlap⇒**۹۰**؛ N88 swap partition + dmsetup-table-fails⇒**۹۱**؛ swap partition + malformed⇒**۹۱**؛ N90 swapfile + all-crypt backing⇒**۰**؛ N91 swapfile + crypt/linear backing⇒**۹۰**; swapfile + no-crypt backing⇒**۹۰**; swapfile + dmsetup-table-fails⇒**۹۱**; dmsetup **غایب**⇒**۹۱**; header_only (swap خاموش)⇒**۰** |
| V9-19 | **FIX 04 — fscrypt با خروجی قطعی الزام شد (+D6–D10)** | اجرای `fscrypt_proof` با stub (flag ست) | **PASS — ۱۲/۱۲ (۶×۲ region)** — D1 Encrypted: yes⇒**۰**؛ D2 بدون پرچم⇒**۱**؛ D3 rc≠۰⇒**۹۱**؛ D4 خروجی مبهم (بدون Encrypted)⇒**۹۱**؛ D5 Encrypted: no⇒**۱**؛ **D6 دو خط `Encrypted: yes` ⇒ ۹۱** (باگ مالک — بسته شد)؛ **D7 yes+no ترکیبی ⇒ ۹۱**؛ **D8 no-only ⇒ ۱**؛ **D9 خروجی ناقص (صفر خط قطعی) ⇒ ۹۱**؛ **D10 ابزار شکسته (rc≠۰) ⇒ ۹۱**؛ mysteryfs FSTYPE⇒**۹۱**؛ fscrypt بدون flag⇒**۱** |
| V10-19 | **End-to-end — کل region در فرایند تازه (هر دو region)** | سورس مستقیم region + `YK_TMPDIR` واقعی mktemp | **PASS** — E2E-1 (TMP=all-crypt؛ swaps=header-only)⇒**exit ۰**؛ E2E-2 (TMP=crypt+linear)⇒پیام FATAL + **exit ۱**؛ E2E-3 (snapshot دو رکوردی)⇒**exit ۹۱** |
| V11-19 | markers | grep anchored | **PASS** — دقیقاً ۲ خط `YK-POLICY-REGION-BEGIN (v5.19)` + ۲ خط `...-END (v5.19)` در کل سند؛ هیچ marker v5.18 باقی نیست؛ markerها در بدنهٔ سند (prose) ظاهر نمی‌شوند |
| V12-19 | md5/version consistency | md5sum | **PASS** — v5.6..v5.18 دست‌نخورده (v5.18 md5 `cb47df4b761971722ff420b024967650`؛ sha256 `4da111d7176d643b03e6187e55d8c4b408132572b48b4854a5712385956759e1`)؛ Source of Truth = `PHASE_01_PLAN_v5.18.md` |
| V13-19 | صفر claim اجرا‌نشده | بازخوانی | **PASS** — هیچ تست این بخش PostgreSQL/T/Prod/CI/Storage/Git را اجرا نکرده است؛ هیچ secret؛ هیچ اتصال؛ تمام نتایج بالا واقعاً در این جلسه اجرا شدند؛ arm استثنای FSTYPE (v5.18 C-arm) بدون تغییر بایت‌به‌بایت در region باقی‌مانده و در v5.18 اجرا و ثبت شده بود — برای v5.19 بازاجرا نشد و هیچ claim جدیدی دربارهٔ آن صادر نمی‌شود |
| V14-19 | bash -n + پارity پس از **تمام** ویرایش‌ها | بازاندازی نهایی | **PASS** — bash -n ۱۰/۱۰؛ دو region بایت‌به‌بایت یکسان (SHA بالا)؛ headings=۱۴۴ بدون تکرار؛ fence زوج=۸۸ |
**نتیجهٔ کلی v5.19:** تمام فیچرهای جدید این نسخه (FIX 01/02/03/04) با اجرای واقعی روی کد خودِ سند در هر دو region اثبات شدند؛ هیچ PASS‌ی بدون اجرا اعلام نشد؛ هیچ نقص اجرایی pre-existing دیگری یافت نشد که در دامنهٔ FIX 01–06 نباشد.
> **اصلاح شمارش (در v5.20 اعمال شد — HIGH-01 مالک):** شمارش «۷۶/۷۶» در v5.19 جمع ردیف‌های V7+V8 (۵۲+۲۴) بود و ردیف **V9 = ۱۲ (۶×۲)** در جمع نهایی نیفتاد؛ یعنی مجموع واقعی ردیف‌های همین بخش = ۵۲+۲۴+۱۲ = **۸۸** بود. v5.20 هیچ عددی را از متن حدس نمی‌زند: تمام شمارش‌ها از خروجی واقعی runner بازاستخراج شدند (§۲۸-ح)؛ ردیف‌های V7-19/V8-19/V9-19 بالا برای تاریخچه دست‌نخورده باقی می‌مانند ولی «۷۶/۷۶» به‌عنوان جمع کل پوشش QC **دیگر ادعا نمی‌شود**. §۳۷-۳ و §۲۸-ح منبع مرجع شمارش‌اند.
**محدودیت اساسی این QC (صریح):** stubها قرارداد خروجی‌های findmnt/lsblk/dmsetup/fscrypt را شبیه‌سازی می‌کنند — اثبات نهایی فقط روی filesystem دورریختنی در T معنا دارد؛ dmsetup واقعی/luksOpen واقعی/fscrypt واقعی/TOCTOU واقعی فقط در T تأیید می‌شود؛ `bash -n` هرگز runtime را اثبات نمی‌کند؛ md5/sha256 این فایل در پاسخ تحویل ارائه می‌شود.

## ۲۸-ح) گزارش راستی‌آزمایی مکانیکی v5.20 (صادقانه؛ اجراهای واقعی ابزارهای خط‌فرمان روی کد استخراج‌شدهٔ خودِ سند)
**روش دقیق و قابل‌تکرار:** همان روش §۲۸-ز با markers نسخهٔ v5.20: (۱) استخراج بلوک‌های fence با regex `(?ms)^```bash\n(.*?)^``` `؛ (۲) `bash -n` روی هر بلوک؛ (۳) `compile()` روی دو heredoc پایتون داخلی؛ (۴) استخراج region از **دو اسکریپت** با خط‌لنگر anchored: `(?m)^# ===== YK-POLICY-REGION-BEGIN \(v5\.20\)` تا ابتدای خط `END \(v5\.20\)`؛ SHA-256 روی بایت‌های UTF-8 region با `hashlib.sha256`؛ (۵) اجرای واقعی توابع `dm_crypt_coverage_proof`/`swap_policy_check`/`tmp_disk_encryption_check`/`fscrypt_proof` (همه از **همین سند نهایی** استخراج شدند؛ Backup=region-۱، Restore=region-۲) با stubهای کنترل‌شدهٔ `findmnt`/`lsblk`/`dmsetup`/`fscrypt` (env-fixture؛ هر case در فرایند تازه)؛ (۶) ماتریس cross-product روی هر دو region به‌صورت مستقل؛ (۷) E2E با سورس کل region و `YK_TMPDIR` واقعی (mktemp). Suiteها: **A** = ماتریس v5.19 بازاجرا روی region v5.20 (`matrix.sh`، خروجی `matrix20_A_out.txt`)؛ **B** = فیچرهای جدید FIX 01/02 (`matrix20.sh`، `matrix20_B_out.txt`)؛ **C1** = گیت منفی WAIVED⇒PASS (`negative_waived.sh`)؛ **C2** = dmsetup-غایب (PATH=`bin_nodm` — بدون dmsetup)؛ **E2E** = `e2e20.sh`. تمام stubها فقط قرارداد خروجی‌ها را شبیه‌سازی می‌کنند؛ این تست ابزار/منطق است — **نه** PostgreSQL/T/Backup/Restore. هیچ DB/Prod/T/CI/Storage/Git اجرا نشده است.
**شمارش‌های کل (همگی از خروجی واقعی بازشمرده شدند؛ هیچ عددی از متن/حدس نیامد):** Suite A = **۷۶/۷۶** (Backup ۳۸ + Restore ۳۸؛ TMP+fscrypt=۵۲=۲۶×۲؛ SWAP=۲۴=۱۲×۲؛ توزیع rc (هر دو region باهم): 0×۱۴، ۱×۲۴، ۹۰×۱۲، ۹۱×۲۶)؛ Suite B = **۵۸/۵۸** (Backup ۲۹ + Restore ۲۹؛ SWAP-fix=۳۲=۱۶×۲ با rc 0×۱۲، ۹۰×۶، ۹۱×۱۴؛ fscrypt-strict=۲۶=۱۳×۲ با rc 0×۲، ۱×۲، ۹۱×۲۲؛ از ۱۲ مورد rc=0 در B/SWAP: **۸ WAIVED** + ۲ all-crypt-اثبات‌شده + ۲ swap-خاموش؛ از ۲ مورد rc=0 در B/fscrypt: هر دو PASS واقعی yes)؛ Suite C1 = **۸/۸ NEG-OK**؛ Suite C2 = **۶/۶** (همگی ۹۱)؛ Suite E2E = **۶/۶**. **مجموع اجراها = ۷۶+۵۸+۸+۶+۶ = ۱۵۴؛ ۱۵۴ انتظار/گیت برآورده‌شده؛ ۰ غیرمنتظره.** تفکیک وضعیت‌ها: `WAIVED_UNENCRYPTED_SWAP` = **۸** (هیچ‌کدام PASS ثبت نشد)؛ PASS اثبات رمزنگاری (A+B+E2E) = **۱۸** (A:۱۲ = ۶ TMP-proof + ۲ fscrypt-yes + ۴ swap-crypt؛ B:۴ = ۲ swap all-crypt + ۲ fscrypt-yes؛ E2E:۲)؛ «swap خاموش» (RC=0 غیر اثباتی) = **۴** (A:۲ + B:۲)؛ fixtureهای منفی (RC=۱/۹۰/۹۱) = باقی‌ماندهٔ ۱۵۴.
| V-ID | بررسی | روش اجرا / نتیجه | وضعیت |
|---|---|---|---|
| V1-20 | استخراج بلوک‌ها و شمارش | python3 regex روی **فایل نهایی v5.20** | **PASS** — bash=۱۰، sql=۳۱، ts=۱، yaml=۱، بدون‌زبان=۱؛ جمع=**۴۴** بلاک (delimiter=۸۸ ⇒ ۴۴ زوج)؛ headings خارج از fence=**۱۴۵** (۱۴۴ + ۱ heading جدید این بخش) بدون تکرار؛ odd-backtick خارج از fence=۰ |
| V2-20 | `bash -n` روی هر ۱۰ بلوک | subprocess واقعی | **PASS** — ۱۰/۱۰ |
| V3-20 | compile heredocهای python | `compile()` | **PASS (۲/۲)** — block ۱: `PYEOF` (renameat2/ctypes) و `PYF` |
| V4-20 | **Parity Backup≡Restore** | prefix-anchored extraction + sha256 | **PASS** — region هر دو اسکریپت: **۳۵۲ خط / ۳۴,۱۹۳ بایت / SHA-256 = `b260f1c8b70ee4eb2eb8edba873fa216e160200f1f6dbe130f3d3e32c3b8719c`** (هر دو یکسان؛ byte-identical با فایل‌های runner) |
| V5-20 | parser swap (awk بدنه) | بدون تغییر بایت‌به‌بایت نسبت به v5.19 (`NR==1 {next}` حفظ شد)؛ شعبه‌های device/backing و waiver بازنویسی شدند | **PASS** — صفر رگرسیون پارسر |
| V6-20 | **Suite A — ماتریس v5.19 بازاجرا روی v5.20** | matrix.sh؛ Backup=region-۱، Restore=region-۲ | **PASS — ۷۶/۷۶** (Backup ۳۸/۳۸؛ Restore ۳۸/۳۸) |
| V7-20 | Suite A — TMP/LUKS cross-product | `tmp_disk_encryption_check` روی کد استخراج‌شده | **PASS — ۳۶/۳۶** (۱۸×۲) — N73 LUKS زیرین all-crypt⇒**۰**؛ N74 crypt/linear⇒**۱**؛ N75 integrity-separate⇒**۱**؛ N76 gap⇒**۱**؛ N77 overlap⇒**۱**؛ N78 mapper-all-crypt⇒**۰**؛ N79 mapper-linear⇒**۱**؛ N80 crypt-only-all-crypt⇒**۰**؛ N81 crypt-only-linear⇒**۱**؛ N82 crypt-only-integrity-only⇒**۱**؛ length-zero⇒**۱**؛ start≠۰⇒**۱**؛ crypt+integrity same-device⇒**۱**؛ empty table⇒**۹۱**؛ malformed table⇒**۹۱**؛ dmsetup شکست⇒**۹۱**؛ dmsetup **غایب**⇒**۹۱**؛ MAJ:MIN نامطابق⇒**۹۱**؛ TYPE=rom⇒**۹۱** |
| V8-20 | Suite A — fscrypt (ارثی v5.19) | `fscrypt_proof` با stub (flag ست) | **PASS — ۱۶/۱۶** (۸×۲) — yes⇒**۰**؛ 2×yes⇒**۹۱**؛ yes+no⇒**۹۱**؛ no⇒**۱**؛ ambiguous⇒**۹۱**؛ rc≠۰⇒**۹۱**؛ no-flag⇒**۱**؛ mysteryfs FSTYPE⇒**۹۱** |
| V9-20 | Suite A — SWAP | `swap_policy_check <fixture-swaps>` | **PASS — ۲۴/۲۴** (۱۲×۲) — N83 all-crypt⇒**۰**؛ N84 crypt/linear⇒**۹۰**؛ N85 integrity-separate⇒**۹۰**؛ gap⇒**۹۰**؛ overlap⇒**۹۰**؛ N88 dmsetup-fail⇒**۹۱**؛ malformed⇒**۹۱**؛ N90 swapfile all-crypt backing⇒**۰**؛ N91 linear backing⇒**۹۰**؛ swapfile no-crypt backing⇒**۹۰**; dmsetup-fail backing⇒**۹۱**; header-only (swap خاموش)⇒**۰** |
| V10-20 | **NEW Suite B — FIX 01: محدودهٔ waiver swap** | matrix20.sh | **PASS — ۳۲/۳۲** (۱۶×۲) — (هر دو region): swap partition رمزنگاری‌نشده+flag⇒**WAIVED_UNENCRYPTED_SWAP** (۰)؛ swapfile رمزنگاری‌نشده+flag⇒**WAIVED** (۰)؛ swap partition crypt/linear+flag⇒**WAIVED** (۰)؛ swapfile crypt/linear+flag⇒**WAIVED** (۰)؛ part all-crypt بدون flag⇒**۰**؛ header-only⇒**۰**؛ part/swapfile بدون flag⇒**۹۰**؛ **NFS+flag⇒۹۱؛ CIFS+flag⇒۹۱؛ Overlay+flag⇒۹۱؛ SOURCE ناشناخته (none/tmpfs)+flag⇒۹۱؛ malformed findmnt (۲ رکورد)+flag⇒۹۱؛ garbage findmnt+flag⇒۹۱؛ dmsetup شکست+flag⇒۹۱** |
| V11-20 | **NEW Suite B — FIX 02: fscrypt سخت‌گیرانه** | matrix20.sh | **PASS — ۲۶/۲۶** (۱۳×۲) — yes⇒**۰**؛ no⇒**۱**؛ 2×yes⇒**۹۱**؛ yes+no⇒**۹۱**؛ yes+maybe⇒**۹۱**؛ no+maybe⇒**۹۱**؛ yes+garbage-suffix⇒**۹۱**؛ no+garbage-suffix⇒**۹۱**؛ bare `Encrypted:`⇒**۹۱**؛ maybe-only⇒**۹۱**؛ empty⇒**۹۱**؛ خط `Encrypted:` غایب⇒**۹۱**؛ rc≠۰⇒**۹۱** |
| V12-20 | **NEW Suite C1 — گیت منفی (WAIVED⇒PASS ممنوع)** | negative_waived.sh | **PASS — ۸/۸** — خروجی هر WAIVED مورد فاقد توکن `PASS` است (۴ سناریوی waiver × ۲ region)؛ هیچ WAIVED به‌عنوان PASS شمارش/ثبت نشد |
| V13-20 | **NEW Suite C2 — dmsetup غایب ⇒ ۹۱** | PATH=bin_nodm (بدون dmsetup) | **PASS — ۶/۶** — TMP crypt-ancestry (بدون پرچم)⇒۹۱ (×۲ region)؛ TMP crypt-ancestry + `YK_TMP_ALLOW_FSCRYPT=1`⇒۹۱ (×۲ region)؛ SWAP crypt partition + `YK_TMP_ALLOW_SWAP=1`⇒۹۱ (×۲ region) |
| V14-20 | NEW Suite E2E — کل region در فرایند تازه | سورس region + `YK_TMPDIR` mktemp | **PASS — ۶/۶** — E2E-۱ (TMP=all-crypt؛ swaps=header-only)⇒**exit ۰**؛ E2E-۲ (TMP=crypt+linear)⇒پیام FATAL + **exit ۱**؛ E2E-۳ (snapshot دو رکوردی)⇒**exit ۹۱**؛ هر دو region |
| V15-20 | markers | grep anchored | **PASS** — دقیقاً ۲ خط `YK-POLICY-REGION-BEGIN (v5.20)` + ۲ خط `...-END (v5.20)`؛ هیچ marker v5.19 باقی نماند؛ هیچ marker در متن بدنهٔ سند نیست |
| V16-20 | دست‌نخورده‌گی v5.14–v5.19 | md5sum | **PASS** — v5.19 md5=`c4712b02549d81eb7abc8e7f9bc4d6d9` (sha256 `76da7f47…0491ac`)؛ v5.18 md5=`cb47df4b761971722ff420b024967650` (بازسنجی شد) |
| V17-20 | bash -n + parity پس از **تمام** ویرایش‌ها | بازاندازی نهایی | **PASS** — bash -n ۱۰/۱۰؛ region هر دو اسکریپت بایت‌به‌بایت یکسان (SHA بالا)؛ headings=**۱۴۵** بدون تکرار؛ fence زوج=۸۸؛ odd backtick=۰ |
**نتیجهٔ کلی v5.20:** هر سه FIX با اجرای واقعی روی کد خودِ سند در هر دو region اثبات شدند؛ هیچ PASSی بدون اجرا اعلام نشد؛ هیچ نقص pre-existing خارج از دامنهٔ FIXها یافت نشد؛ **`WAIVED_UNENCRYPTED_SWAP` در هیچ خروجی به‌عنوان PASS ثبت نشد (گیت منفی V12).**
**محدودیت اساسی این QC (صریح):** stubها قرارداد خروجی‌های findmnt/lsblk/dmsetup/fscrypt را شبیه‌سازی می‌کنند — اثبات نهایی فقط روی filesystem دورریختنی در T معنا دارد؛ dmsetup واقعی/luksOpen واقعی/fscrypt واقعی/swap واقعی/TOCTOU واقعی فقط در T تأیید می‌شود؛ `bash -n` هرگز runtime را اثبات نمی‌کند؛ md5/sha256 این فایل در پاسخ تحویل ارائه می‌شود.
> **اصلاح پس از تأیید (v5.21):** v5.20 توسط مالک **REJECTED** شد (CRITICAL-01/CRITICAL-02/HIGH-01 — جزئیات: §۲۸-ط). نتایج بالا به‌عنوان گزارش v5.20 برای تاریخچه حفظ می‌شوند؛ QC معتبر نسخهٔ v5.21 در **§۲۸-ط** است؛ v5.20 هرگز به مجوز T تبدیل نشد.
**نگاشت N73–N95 به fixture (هر fixture در هر دو region اجرا شد؛ فایل‌های fixture در جلسهٔ QC ساخته و با نام‌های زیر ثبت شدند):**
| N | سناریو | fixture (نام در جلسهٔ QC) | انتظار | Suite |
|---|---|---|---|---|
| N73 | LUKS زیرین + all-crypt | anc_luks_under.txt + tbl_crypt_only.txt | ۰ | A/V7 |
| N74 | LUKS زیرین + crypt/linear | anc_luks_under.txt + tbl_crypt_plus_linear.txt | ۱ | A/V7 |
| N75 | LUKS زیرین + crypt+integrity-separate | anc_luks_under.txt + tbl_integrity_crypt_separate.txt | ۱ | A/V7 |
| N76 | LUKS زیرین + gap | anc_luks_under.txt + tbl_crypt_gap.txt | ۱ | A/V7 |
| N77 | LUKS زیرین + overlap | anc_luks_under.txt + tbl_crypt_overlap.txt | ۱ | A/V7 |
| N78 | LUKS mapper-FSTYPE + all-crypt | anc_luks_mapper.txt + tbl_crypt_only.txt | ۰ | A/V7 |
| N79 | LUKS mapper-FSTYPE + crypt/linear | anc_luks_mapper.txt + tbl_crypt_plus_linear.txt | ۱ | A/V7 |
| N80 | crypt-only ancestry + all-crypt | anc_plaincrypt.txt + tbl_crypt_only.txt | ۰ | A/V7 |
| N81 | crypt-only + crypt/linear | anc_plaincrypt.txt + tbl_crypt_plus_linear.txt | ۱ | A/V7 |
| N82 | crypt-only + integrity-only | anc_plaincrypt.txt + tbl_integrity_only.txt | ۱ | A/V7 |
| N83 | swap partition + all-crypt | swaps_crypt_partition + tbl_crypt_only.txt | ۰ | A/V9 |
| N84 | swap partition + crypt/linear | swaps_crypt_partition + tbl_crypt_plus_linear.txt | ۹۰ | A/V9 |
| N85 | swap partition + integrity-separate | swaps_crypt_partition + tbl_integrity_crypt_separate.txt | ۹۰ | A/V9 |
| N86 | swap partition + gap | swaps_crypt_partition + tbl_crypt_gap.txt | ۹۰ | A/V9 |
| N87 | swap partition + overlap | swaps_crypt_partition + tbl_crypt_overlap.txt | ۹۰ | A/V9 |
| N88 | swap partition + dmsetup شکست | swaps_crypt_partition + STUB_NO_DMSETUP=1 | ۹۱ | A/V9 |
| N89 | swap partition + malformed | swaps_crypt_partition + tbl_malformed.txt | ۹۱ | A/V9 |
| N90 | swapfile + all-crypt backing | swaps_crypt_file + findmnt_backing.txt + tbl_crypt_only.txt | ۰ | A/V9 |
| N91 | swapfile + crypt/linear backing | swaps_crypt_file + findmnt_backing.txt + tbl_crypt_plus_linear.txt | ۹۰ | A/V9 |
| N92 | swapfile + بدون crypt backing | swaps_crypt_file + anc_plain.txt + tbl_crypt_only.txt | ۹۰ | A/V9 |
| N93 | fscrypt 2× «Encrypted: yes» | STUB_FSCRYPT_YES2=1 + YK_TMP_ALLOW_FSCRYPT=1 | ۹۱ | A/V8 + B/V11 |
| N94 | fscrypt yes+no ترکیبی | STUB_FSCRYPT_MIXED=1 + YK_TMP_ALLOW_FSCRYPT=1 | ۹۱ | A/V8 + B/V11 |
| N95 | fscrypt no-only | STUB_FSCRYPT_NO=1 + YK_TMP_ALLOW_FSCRYPT=1 | ۱ | A/V8 + B/V11 |
**یادداشت نگاشت:** N73–N82 = TMP/LUKS (Suite A/V7)؛ N83–N92 = SWAP (Suite A/V9)؛ N93–N95 = fscrypt (Suite A/V8 و B/V11)؛ N96–N125 = فیچرهای جدید v5.20 (تعریف در §۲۲؛ اجراها در Suite‌های B/C/E2E — V10–V14). هیچ N‌ای بدون اجرای واقعی علامت PASS نمی‌خورد.

## ۲۸-ط) گزارش راستی‌آزمایی مکانیکی v5.21 (صادقانه؛ اجراهای واقعی ابزارهای خط‌فرمان روی کد استخراج‌شدهٔ خودِ سند)
**روش دقیق و قابل‌تکرار:** همان روش §۲۸-ح با markers نسخهٔ v5.21: (۱) استخراج بلوک‌های fence با regex `(?ms)^```bash\n(.*?)^``` `؛ (۲) `bash -n` روی هر بلوک؛ (۳) `compile()` روی دو heredoc پایتون داخلی؛ (۴) استخراج region از **دو اسکریپت** با خط‌لنگر anchored: `(?m)^# ===== YK-POLICY-REGION-BEGIN \(v5\.21\)` تا ابتدای خط `END \(v5\.21\)`؛ SHA-256 روی بایت‌های UTF-8 region با `hashlib.sha256`؛ (۵) اجرای واقعی توابع `swap_policy_check`/`tmp_disk_encryption_check`/`fscrypt_proof`/`dm_crypt_coverage_proof` (همه از **همین سند نهایی** استخراج شدند؛ Backup=region-۱، Restore=region-۲) با stubهای کنترل‌شدهٔ `findmnt`/`lsblk`/`dmsetup`/`fscrypt` (env-fixture؛ هر case در فرایند تازه)؛ (۶) ماتریس روی هر دو region به‌صورت مستقل؛ (۷) E2E با سورس کل region و `set -euo pipefail` واقعی + `YK_TMPDIR` واقعی (mktemp). Suiteها: **A** = ماتریس v5.19 بازاجرا روی region v5.21 (`matrix.sh`، خروجی `matrix21_A_out.txt`)؛ **B** = ماتریس جدید v5.21 FIX 01/02 (`matrix21.sh`، خروجی `matrix21_out.txt`)؛ **C1** = گیت منفی WAIVED⇒PASS (`negative_waived.sh`)؛ **C2** = dmsetup-غایب (PATH=`bin_nodm` — بدون dmsetup)؛ **E2E** = `e2e21.sh`. **تمام runnerها، stubها، fixtureها و خروجی خام این جلسه همراه سند در بستهٔ `PHASE_01_PLAN_v5.21-QC/` تحویل می‌شوند**؛ `PHASE_01_PLAN_v5.21-QC/reproduce.sh` کل ماتریس را از فایل نهایی این سند از نو استخراج و اجرا می‌کند (استخراج region → sha256 → parity → slicing → اجرای Suiteها). هیچ DB/Prod/T/CI/Storage/Git اجرا نشده است؛ تست ابزار/منطق است — نه PostgreSQL.
**شمارش‌های کل (همگی از خروجی واقعی بازشمرده شدند؛ هیچ عددی از متن/حدس نیامد):** Suite A = **۷۶/۷۶** (Backup ۳۸ + Restore ۳۸؛ TMP+fscrypt=۵۲=۲۶×۲؛ SWAP=۲۴=۱۲×۲)؛ Suite B = **۹۰/۹۰** (Backup ۴۵ + Restore ۴۵؛ FSC=۱۷×۲ با توزیع (هر region) rc=۰×۱، rc=۱×۱، rc=۹۱×۱۵؛ SWAP=۲۸×۲ با توزیع (هر region) rc=۰×۷، RC=۹۰×۳، rc=۹۱×۱۸؛ ترکیبی (هر دو region): rc=۰×۱۶ (FSC ۲ + SWAP ۱۴)، rc=۱×۲، RC=۹۰×۶، rc=۹۱×۶۶؛ از rc=۰های SWAP: **WAIVED_UNENCRYPTED_SWAP = ۱۰** (۵ در هر region — دو unencrypted + دو crypt/linear با هویت معتبر + یک findmnt خام دو‌فیلدی)؛ remaining rc=۰های SWAP = ۴ اثبات واقعی (all-crypt=۲، header-only=۲))؛ **fixtureهای جدید v5.21 = ۳۲/۳۲ PASS** (SWAP: ۱۲×۲؛ FSC: ۴×۲)؛ Suite C1 = **۸/۸ NEG-OK** (هیچ خروجی WAIVED توکن PASS ندارد)؛ Suite C2 = **۶/۶** (همگی ۹۱)؛ Suite **E2E = ۱۴/۱۴** (هر دو region: ۶ سناریوی `set -euo pipefail` + ۱ direct-call کنترل با EXIT=۹۰؛ driver در Gate-stop با کد ۱ خارج می‌شود — نه ۹۱؛ توابع خودشان ۹۰/۹۱ برمی‌گردانند). **مجموع اجراها = ۷۶+۹۰+۸+۶+۱۴ = ۱۹۴؛ ۱۹۴ انتظار/گیت برآورده‌شده؛ ۰ غیرمنتظره.**
| V-ID | بررسی | روش اجرا / نتیجه | وضعیت |
|---|---|---|---|
| V1-21 | استخراج بلوک‌ها و شمارش | python3 regex روی **فایل نهایی v5.21** | **PASS** — bash=۱۰، sql=۳۱، ts=۱، yaml=۱، بدون‌زبان=۱؛ جمع=**۴۴** بلاک (delimiter=۸۸ ⇒ ۴۴ زوج)؛ headings خارج از fence بدون تکرار؛ odd-backtick خارج از fence=۰ |
| V2-21 | `bash -n` روی هر ۱۰ بلوک | subprocess واقعی | **PASS** — ۱۰/۱۰ |
| V3-21 | compile heredocهای python | `compile()` | **PASS (۲/۲)** — block ۱: `PYEOF` (renameat2/ctypes) و `PYF` |
| V4-21 | **Parity Backup≡Restore** | prefix-anchored extraction + sha256 | **PASS** — region هر دو اسکریپت: **۳۶۳ خط / ۳۶,۲۵۲ بایت / SHA-256 = `c744f6b4c322c0bbc47f296e24e6fe30dfcc1a7f4f859a5696385f585cfb2234`** (هر دو یکسان؛ byte-identical با `x_full_*.sh` در بستهٔ QC) |
| V5-21 | ساختار parser swap/fscrypt | بازنویسی FIX 01/02 اعمال شد؛ هیچ wildcard/substring باقی نماند | **PASS** — هویت در همهٔ مسیرها اعتبارسنجی می‌شود؛ prefix با `tolower` کل‌خط canonical-only |
| V6-21 | **Suite A — ماتریس v5.19 بازاجرا روی v5.21** | matrix.sh؛ Backup=region-۱، Restore=region-۲ | **PASS — ۷۶/۷۶** (Backup ۳۸/۳۸؛ Restore ۳۸/۳۸؛ `matrix21_A_out.txt`) |
| V7-21 | Suite A — TMP/LUKS cross-product | `tmp_disk_encryption_check` روی کد استخراج‌شده | **PASS — ۳۶/۳۶** (۱۸×۲) — همان انتظارات V7-20 بدون تغییر (N73–N82 + malformed/empty/dmsetup/MAJ:MIN/TYPE) |
| V8-21 | Suite A — fscrypt (ارثی v5.19/v5.20) | `fscrypt_proof` با stub (flag ست) | **PASS — ۱۶/۱۶** (۸×۲) — yes⇒**۰**؛ 2×yes⇒**۹۱**؛ yes+no⇒**۹۱**؛ no⇒**۱**؛ ambiguous⇒**۹۱**؛ rc≠۰⇒**۹۱**؛ no-flag⇒**۱**؛ mysteryfs FSTYPE⇒**۹۱** (بدون رگرسیون) |
| V9-21 | Suite A — SWAP | `swap_policy_check <fixture-swaps>` | **PASS — ۲۴/۲۴** (۱۲×۲) — N83⇒**۰**؛ N84⇒**۹۰**؛ N85⇒**۹۰**; gap⇒**۹۰**; overlap⇒**۹۰**; dmsetup-fail⇒**۹۱**; malformed⇒**۹۱**; N90⇒**۰**; N91⇒**۹۰**; N92⇒**۹۰**; dmsetup-fail backing⇒**۹۱**; header-only⇒**۰** (بدون رگرسیون) |
| V10-21 | **NEW Suite B — FIX 01: هویت swap در همهٔ مسیرها + NF==2 findmnt** | matrix21.sh (۱۲ case جدید × ۲ region) | **PASS — ۲۴/۲۴** — part FSTYPE stub-fail+flag⇒**۹۱**؛ part FSTYPE=`!!bad!!`+flag⇒**۹۱**؛ crypt/linear MAJ:MIN=bogus+flag⇒**۹۱**؛ crypt/linear TYPE=bogus+flag⇒**۹۱**؛ crypt/linear FSTYPE خالی+flag⇒**۹۱**; all-crypt MAJ:MIN=bogus+flag⇒**۹۱**؛ all-crypt TYPE=bogus+flag⇒**۹۱**; file findmnt extra-column+flag⇒**۹۱**; file findmnt one-column+flag⇒**۹۱**; file findmnt خروجی خالی+flag⇒**۹۱**; file findmnt دقیقاً دو‌فیلدی+flag⇒**۰ (WAIVED؛ هویت معتبر)**؛ crypt/linear swapfile با MAJ:MIN backing نامعتبر+flag⇒**۹۱**. هیچ حالت malformed/هویت‌ناقص به ۰ نرسید |
| V11-21 | **NEW Suite B — FIX 02: fscrypt case-insensitive** | matrix21.sh (۴ case جدید × ۲ region) | **PASS — ۸/۸** — `Encrypted: yes`+`ENCRYPTED: maybe`⇒**۹۱**؛ `Encrypted: yes`+`EnCrYpTeD: no`⇒**۹۱**؛ `ENCRYPTED: yes`⇒**۹۱** (canonical-only)؛ `encrypted: no`⇒**۹۱** (canonical-only). به‌علاوهٔ تمام caseهای v5.20 (16/۱۶ — V8-21) بدون رگرسیون |
| V12-21 | **Suite C1 — گیت منفی (WAIVED⇒PASS ممنوع)** | negative_waived.sh | **PASS — ۸/۸** — ۴ سناریوی waiver × ۲ region؛ خروجی هر WAIVED مورد فاقد توکن `PASS` است؛ هیچ WAIVED به‌عنوان PASS شمارش/ثبت نشد |
| V13-21 | **Suite C2 — dmsetup غایب ⇒ ۹۱** | PATH=bin_nodm (بدون dmsetup) | **PASS — ۶/۶** — TMP crypt-ancestry⇒۹۱ (×۲)؛ TMP crypt-ancestry + flag fscrypt⇒۹۱ (×۲)؛ SWAP crypt partition + `YK_TMP_ALLOW_SWAP=1`⇒۹۱ (×۲) |
| V14-21 | **Suite E2E — مسیر واقعی فراخوانی با `set -euo pipefail`** | سورس region + `YK_TMPDIR` mktemp | **PASS — ۱۴/۱۴** (۷ × ۲ region) — TMP all-crypt⇒driver exit **۰**؛ TMP crypt+linear⇒**۱**؛ fscrypt rc≠۰⇒**۱**؛ fscrypt ENCCAP+maybe⇒**۱**؛ TMP crypt/linear (driver)⇒**۱**؛ snapshot دو‌رکوردی findmnt⇒**۹۱**؛ direct-call کنترل (swap linear بدون flag)⇒**۹۰** — driver در Gate-stop کد **۱** برمی‌گرداند (نه ۹۱)؛ توابع خودشان ۹۰/۹۱ برمی‌گردانند |
| V15-21 | markers | grep anchored | **PASS** — دقیقاً ۲ خط `YK-POLICY-REGION-BEGIN (v5.21)` + ۲ خط `...-END (v5.21)`؛ هیچ marker v5.20 باقی نماند؛ هیچ marker در متن بدنهٔ سند نیست |
| V16-21 | دست‌نخورده‌گی v5.18–v5.20 | md5sum | **PASS** — v5.20 md5=`8aad410b9e8151ae0ac189e93a50893c` (sha256 `62079ed2a4024cbaf43834c2df90644a1bb3ad5012b3ea8a071e345634d0830c`؛ ۴,۹۳۴ خط؛ ۸۷۳,۰۹۹ بایت)؛ v5.19 md5=`c4712b02549d81eb7abc8e7f9bc4d6d9`؛ v5.18 md5=`cb47df4b761971722ff420b024967650` (بازسنجی شد) |
| V17-21 | bash -n + parity پس از **تمام** ویرایش‌ها | بازاندازی نهایی | **PASS** — bash -n ۱۰/۱۰؛ region هر دو اسکریپت byte-identical (SHA بالا)؛ fence=**۸۸**؛ odd backtick=**۰** |
**نتیجهٔ کلی v5.21:** هر سه FIX با اجرای واقعی روی کد خودِ سند در هر دو region اثبات شدند؛ هیچ PASSی بدون اجرا اعلام نشد؛ **هیچ خروجی WAIVED توکن PASS ندارد (گیت منفی V12-21)؛ هیچ حالت malformed/هویت‌ناقص/case-variant غیر canonical به RC=۰ نرسید (V10-21/V11-21).** شمارش v5.20 (۱۵۴) تاریخچه است — شمارش معتبر این نسخه **۱۹۴** است؛ هیچ عددی از اسناد قبلی به ارث نرسیده است.
**محدودیت اساسی این QC (صریح):** stubها قرارداد خروجی‌های findmnt/lsblk/dmsetup/fscrypt را شبیه‌سازی می‌کنند — اثبات نهایی فقط روی filesystem دورریختنی در T معنا دارد؛ dmsetup واقعی/luksOpen واقعی/fscrypt واقعی/swap واقعی/TOCTOU واقعی فقط در T تأیید می‌شود؛ `bash -n` هرگز runtime را اثبات نمی‌کند؛ md5/sha256 این فایل در پاسخ تحویل ارائه می‌شود.
**نگاشت N96–N145 به fixture (هر fixture در هر دو region اجرا شد):** N96–N125 = فیچرهای v5.20 (همان نگاشت §۲۸-ح؛ بدون تغییر انتظار — Suiteهای B/C/E2E بالا)؛ **جدید v5.21:**
| N | سناریو | fixture / فرمان | انتظار | Suite |
|---|---|---|---|---|
| N126 | part FSTYPE stub-fail + flag | env `STUB_FSTYPE=` + `STUB_DEVTYPE=part STUB_MAJMIN=8:1` + `swaps_plain_partition` | ۹۱ | B/V10 |
| N127 | part FSTYPE نامعتبر + flag | env `STUB_FSTYPE='!!bad!!'` | ۹۱ | B/V10 |
| N128 | crypt/linear part MAJ:MIN bogus + flag | env `STUB_MAJMIN=bogus` | ۹۱ | B/V10 |
| N129 | crypt/linear part TYPE bogus + flag | env `STUB_DEVTYPE=bogus` | ۹۱ | B/V10 |
| N130 | crypt/linear part FSTYPE خالی + flag | env `STUB_FSTYPE=` | ۹۱ | B/V10 |
| N131 | all-crypt part MAJ:MIN bogus + flag | env `STUB_MAJMIN=bogus` + `tbl_crypt_only.txt` | ۹۱ | B/V10 |
| N132 | all-crypt part TYPE bogus + flag | env `STUB_DEVTYPE=bogus` | ۹۱ | B/V10 |
| N133 | swapfile findmnt extra-column + flag | `fixtures/findmnt_raw_extra.txt` + `STUB_FINDMNT_RAW=1` | ۹۱ | B/V10 |
| N134 | swapfile findmnt one-column + flag | `fixtures/findmnt_raw_onecol.txt` + `STUB_FINDMNT_RAW=1` | ۹۱ | B/V10 |
| N135 | swapfile findmnt خروجی خالی + flag | `fixtures/findmnt_raw_empty.txt` + `STUB_FINDMNT_RAW=1` | ۹۱ | B/V10 |
| N136 | swapfile findmnt دقیقاً دو فیلد + flag | `fixtures/findmnt_raw_ok.txt` + `STUB_FINDMNT_RAW=1` | ۰ (WAIVED؛ هویت معتبر — هرگز PASS ثبت نمی‌شود) | B/V10 |
| N137 | crypt/linear swapfile backing MAJ:MIN bogus + flag | `findmnt_backing.txt` + env `STUB_MAJMIN=bogus` | ۹۱ | B/V10 |
| N138 | fscrypt: yes + `ENCRYPTED: maybe` | stub `STUB_FSCRYPT_ENCCAPMAYBE=1` | ۹۱ | B/V11 |
| N139 | fscrypt: yes + `EnCrYpTeD: no` | stub `STUB_FSCRYPT_MIXEDCASE_NO=1` | ۹۱ | B/V11 |
| N140 | fscrypt: `ENCRYPTED: yes` (all caps) | stub `STUB_FSCRYPT_YESALLCAPS=1` | ۹۱ | B/V11 |
| N141 | fscrypt: `encrypted: no` (all lower) | stub `STUB_FSCRYPT_NOALLCAPS=1` | ۹۱ | B/V11 |
| N142 | E2E `set -euo pipefail` (۷ سناریو × ۲ region) | `e2e21.sh` (سورس x_full_*.sh؛ YK_TMPDIR واقعی) | ۰/۱/۹۱/۹۰ طبق جدول V14-21 | E2E/V14 |
| N143 | گیت منفی WAIVED⇒PASS (۴ × ۲) | `negative_waived.sh` | هیچ خروجی WAIVED توکن PASS ندارد | C1/V12 |
| N144 | dmsetup غایب (با/بدون flag) | `bin_nodm/` (PATH جایگزین) | ۹۱ (۶/۶) | C2/V13 |
| N145 | parity region از فایل نهایی | استخراج anchored + sha256 | byte-identical؛ SHA در V4-21 | V4/V17 |

## ۲۹) تاریخچهٔ نسخه‌ها (summary؛ هیچ نسخه‌ای حذف/بازنویسی نشده است)
| نسخه | تاریخ | خلاصه | منبع | md5 |
|---|---|---|---|---|
| v5 / v5.1–v5.5 | ۲۰۲۶-۱۲-۱۷..۱۸ | پایه‌های اولیه: Retail-only؛ بستر Vite+React+TS+Supabase؛ ۶۱ اکشن؛ FK/CHECK/RLS/M3/M4؛ Trigger موجودی دست‌نخورده | PHASE_01_PLAN*.md | نسخه‌های قدیمی دست‌نخورده |
| v5.6 | ۲۰۲۶-۱۲-۱۸ | CI pin (checkout/setup-node/setup-deno SHA)؛ Chunked bucket-hash؛ Password و Fallback حذف؛ Pre/Post-M3؛ vitest تعیین‌نشده | `PHASE_01_PLAN_v5.6.md` | `c564646d4f00fd5db450b3112c76b4d0` |
| v5.7 | ۲۰۲۶-۱۲-۱۸ | ACL Ledgerها؛ Snapshot Consistency؛ گارد اتصال v5.7 FIX 03؛ تست‌های منفی N1–N10 اولیه | `PHASE_01_PLAN_v5.7.md` | `18cd99ba04bec151ded19f78c89cce8a` |
| v5.8 | ۲۰۲۶-۱۲-۱۸ | احراز مقصد بدون IP/substring؛ Protocol A/B واقعی؛ `bucket_stats` دوسقف مستقل؛ ACL Replay الگوریتمی؛ N1/N4 تفکیک؛ PLAN-R26..PLAN-R36؛ Zone capture | `PHASE_01_PLAN_v5.8.md` | `8d7596c696e1d1ffde5d7cb13ff39b4c` |
| v5.9 | ۲۰۲۶-۱۲-۱۸ | گارد Local/Supabase مستقل؛ Protocol A بدون placeholder؛ Attribution (observed-not-proven) تعریف شد؛ کلید ACL از grantor جدا شد؛ بستهٔ ۶‌عضوی + Manifest؛ Syntax/Memory Chunked Hash؛ API ۶۱ اکشن با Zone واقعی (4/13/32/12)؛ QC صادقانه‌تر | `PHASE_01_PLAN_v5.9.md` | `d17b4757c5e4f4404695867ab7d67d42` |
| **v5.10** | **۲۰۲۶-۱۲-۱۹** | **FIX 08–16**: Cleanup Isolation (staging+rename اتمیک؛ صفر wildcard)؛ Manifest v2 + validate_package کامل؛ Restore فقط از package dir + TOC gate؛ Local create-once؛ ACL feasibility صحیح (`pg_has_role(current_user, to_regrole(g), 'MEMBER')`)؛ strict mode همه‌جا؛ Attribution observed-not-proven کامل (no_pk صریح)؛ جدول libpq؛ §۲۸ تنزل PASSها به برچسب صحیح | **`PHASE_01_PLAN_v5.10.md`** | `a68c6e9f398a694ae25bcfd358e6a7e3` |
| **v5.11** | **۲۰۲۶-۱۲-۰۸** | **FIX 17–29**: مقصد Backup اختصاصی/canonical + تست‌های خطرناک؛ plaintext policy + Incident؛ `renameat2(RENAME_NOREPLACE)` + قفل + inode-proof؛ `restore_drill.sh` جریان واحد؛ گیت C2 Fresh Attestation؛ `pg_restore --exit-on-error --single-transaction` + FAILED/TAINTED؛ extensionها با required/expected-absent؛ ACL `pg_has_role(..., 'SET')`؛ `acl_grant_approved.sql` + راستی‌آزمایی کاتالوگی پس از replay؛ Protocol B type-safe (pk_json, generator, تنظیمات نشست)؛ M4-A فقط به‌عنوان استثنای M4-A-EXC (FIX 27)؛ «SHA-۲۵۶بیتی»؛ تاریخ/timezone یکدست؛ §۲۸ بازسازی کامل | **`PHASE_01_PLAN_v5.11.md`** (فایل جدا؛ **رد اجرایی — H1 Blocked**) | `1822f34e648b6a18d4d67e0414aacb6d` (410450 بایت) — بدون تغییر دست‌نخورده |
| **v5.12** | **۲۰۲۶-۱۲-۰۸** | **FIX 01–13**: libc `renameat2(RENAME_NOREPLACE)` واقعی (ctypes؛ probe پیش از dump)؛ `8#022` runtime-verified؛ preflight مکانیکی دو اسکریپت (git fail-closed)؛ ACL revoke per-grantor sections + `acl_revoke_approved.sql` (revoke ردشده ⇒ Blocked)؛ `post_replay_diff.txt` واقعی با صفر tuple؛ `pk_json` واقعی (`jsonb_build_array`) از generator؛ Protocol A با `clock_timestamp()` مشاهده‌ای؛ separators در string_agg cap/bytes؛ اتصال صریح Restore→§۲.۴ (PGPASSFILE/SSL_ROOTCERT؛ صفر leak)؛ TMPDIR صریح + `findmnt` fstype؛ هویت Local با `YK_INSTANCE_ID` + marker `yehja.drill_instance` + port؛ Manifest authenticity (`EXPECTED_MANIFEST_SHA256`)؛ QC صادقانه (bash -n ≠ runtime)؛ V17–V20 NOT RUN | **`PHASE_01_PLAN_v5.12.md`** | `e9a6436ea314a4795f3278aabc16030c` (ثبت‌شده؛ ۴۷۲,۷۳۱ بایت) |
| **v5.13** | **۲۰۲۶-۱۲-۰۸** | **FIX 01–10**: خودبسندگی اسکریپت‌ها (make_side/GEN_DIR/TAG/DB_PROD)؛ sanitization محیط libpq + `pg_db_role_setting`؛ ACL کامل (typeacl، prokind، grant-option محور مستقل، owner ACL، cascade/restrict)؛ C2 کاتالوگ کامل PG17 (opfamily/statistic_ext/ts_*/transform/cast/language/domain/multirange)؛ Byte accounting با `octet_length(convert_to(...,"UTF8"))` + server_encoding دو محیط؛ گیت Repo fail-closed؛ Manifest parser خط خام (N49)؛ Durability fsync پس از rename + probe EEXIST + exit_map؛ FAILED/TAINTED از اولین تغییر وضعیت؛ tmpfs/swap/encryption سخت‌گیرانه | `PHASE_01_PLAN_v5.13.md` | `335291d72811dcc04a1bf930d6f1e34b` (ثبت‌شده در پاسخ تحویل v5.13؛ ۵۴۶,۲۲۸ بایت — سند v5.13 تغییر نکرده) |
| **v5.14** | **۲۰۲۶-۱۲-۰۸** | **FIX 01–09**: swap fail-closed یکسان Backup≡Restore (هدر/parse/رمزنگاری همان دستگاه swap + `YK_TMP_ALLOW_SWAP`)؛ allowlist کامل libpq (kill PGHOSTADDR/steering + `hostaddr=127.0.0.1` صریح + N50 دوگانهٔ PGOPTIONS+PGHOSTADDR / N51 tunnel-port-forward)؛ هویت Local پیش از اولین Mutation با `pg_control_system().system_identifier` مرجع مالک + port + vnum؛ State Machine سراسری FAILED/TAINTED با EXIT-trap و marker verified (`noclobber`/PID/`-L` forbidden)؛ ACL ledger-tuple-v1 یکپارچهٔ ۷‌لایه (`(object_key, grantee, priv)` همه‌جا؛ is_grantable محور `bool_or`؛ multi-grantor deterministic)؛ Protocol A parse قطعی + سقف سخت ۱ MiB + fallback Protocol B مستندشده (exit 4؛ بدون fallback خودکار درون‌اسکریپتی؛ پس از خروج ۴ طبق §۲.۴-ح اجرا می‌شود)؛ manifest parser خط خام Restore≡Backup؛ C2 cast هر دو انتها؛ fsync⇒`.yehja-quarantine-fsync`؛ honest QC (heredoc=2) | `PHASE_01_PLAN_v5.14.md` | `45f6e71548d9768fe5f7997af2b47494` (۶۳۲,۲۰۸ بایت — ثبت‌شده در پاسخ تحویل v5.14؛ سند v5.14 تغییر نکرده) |
| **v5.15** | **۲۰۲۶-۱۲-۰۸** | **FIX 01–07**: swap parser strict fail-closed (header ۵ توکن + بدن دقیقاً ۵ ستون؛ Size/Used غیرمنفی عددی؛ Priority signed-integer؛ Type از مجموعهٔ شناختهٔ هسته؛ هر رکورد خراب ⇒ Gate متوقف؛ Backup≡Restore **حرف‌به‌حرف یکسان**)؛ رمزنگاری swap فقط با مدرک block-layer برای همان دستگاه/فایل (`lsblk -s` ancestry / backing block device؛ tmpfs/overlay/network رد؛ fscrypt/substring کافی نیست)؛ State Machine پیش از اولین Mutation نصب (EXIT-trap + state vars + registry بادوام `YK_TAINT_REGISTRY` با noclobber/PID/fsync/read-back؛ شکست ثبت ⇒ ۹۱)؛ Protocol A: تولید `[SECTION:maxrow]` با `psql + format('%I','%L')` (حذف کوتیشن‌دوبل `''UTF8''` غیرمعتبر) + سقف سخت guard (`rows_over_cap` همخوان با فلگ‌های oversize در chunks)؛ libpq: قانون واحد (همهٔ `PG*`/`pg*` قطع مگر `PGPASSFILE`/`SSL_ROOTCERT`؛ `PGPASSWORD` صریحاً قطع)؛ ACL typeacl: arrayهای خودکار با رابطهٔ `typarray` (نه الگوی نام) + proacl `quote_ident(proname)`؛ dependency preflight هر ۱۰ بلوک کامل (Backup +`lsblk`/`sync`؛ Restore +`head`/`lsblk`/`date`/`sync`؛ هر بلوک embed‌شده حلقهٔ وابستگی خود را دارد)؛ QC با fixture بدن ناقص `/proc/swaps`؛ honest counts | `PHASE_01_PLAN_v5.15.md` | (در پاسخ تحویل v5.15) |
| **v5.16** | **۲۰۲۶-۱۲-۰۸** | **FIX 01–03 (فقط)**: اصلاح باگ تأییدشدهٔ ممیزی v5.15 — body awk در `swap_policy_check` اکنون `NR==1 {next}` دارد (header جدا اعتبارسنجی می‌شود و هرگز به‌عنوان record بدن دیده نمی‌شود؛ v5.15 برای header-only و هر record معتبر `return 91` می‌داد — با اجرای واقعی بازتولید و در §۲۸-هـ با fixture ماتریس ۱۷ حالتی اثبات شد)؛ fixtureهای مثبت الزامی افزوده شد (header-only ⇒ PASS؛ record معتبر ⇒ به چک device)؛ N61 تکمیل شد؛ **FIX 02**: TMP Disk Encryption دیگر substring/نام/mount را اثبات نمی‌گیرد — `findmnt -o SOURCE,FSTYPE -T` همان mount + `lsblk MAJ:MIN` + ancestry همان دستگاه (`lsblk -s TYPE,FSTYPE,NAME`)؛ crypt باید در ancestry خودِ همان دستگاه باشد؛ FSTYPE=crypto_LUKS ⇒ اثبات سطح ۱؛ dm-crypt بدون LUKS با target `crypt|integrity` در `dmsetup table` همان device ⇒ سطح ۲؛ fscrypt فقط برای ext4/f2fs/btrfs + `YK_TMP_ALLOW_FSCRYPT=1` + `fscrypt status` همان دایرکتوری؛ overlay/network/none/tmpfs/ramfs/UNKNOWN ⇒ fail-closed؛ **FIX 03**: توابع سیاست در Backup≡Restore حرف‌به‌حرف یکسان (sha256 parity در QC؛ عدم یکسانی ⇒ FAIL)؛ N66/N67 افزوده شد | `PHASE_01_PLAN_v5.16.md` | (در پاسخ تحویل v5.16) |
| **v5.17** | **۲۰۲۶-۱۲-۰۸** | **FIX 01–06 (فقط)**: derivation مستقل TMP_REAL/TMP_FSTYPE از `YK_TMPDIR`/`TMPDIR` + `realpath` + snapshot منسجم `findmnt` (scrub env؛ MAJ:MIN cross-check با دستگاه؛ **TOCTOU re-check** پیش از WORK_DIR و پیش از plaintext)؛ **dm-integrity هرگز مدرک رمزنگاری نیست** — فقط target `crypt` در **تمام** segmentهای `dmsetup table` (integrity = لایهٔ صحت)؛ **crypto_LUKS در کل ancestry همان دستگاه** (mapper row یا partition زیرین)؛ MAJ:MIN نامعتبر ⇒ هیچ ادعای proof؛ **YK_TMP_ALLOW_DISK=1 فقط RC=1 + block-backed شناسایی‌شده** (RC=91/شبکه/overlay/INTEGRITY-only هرگز عبور نمی‌کند؛ ثبت H1 با SOURCE/FSTYPE/MAJ:MIN)؛ پارity مکانیکی Backup≡Restore (sha256؛ اختلاف ⇒ QC FAIL)؛ پارامتر fixtureهای **اجراشده** N68–N72 (§۲۸-و) | `PHASE_01_PLAN_v5.17.md` | (در پاسخ تحویل v5.17) |
| **v5.18** | **۲۰۲۶-۱۲-۰۸** | **FIX 01–04 (فقط)**: (۱) **هر** segment جدول dmsetup باید target=crypt باشد (integrity+crypt در Segmentهای جدا ⇒ FAIL؛ پوشش پیوسته بدون gap/overlap؛ malformed/خالی⇒۹۱؛ crypt-over-integrity زیرین مجاز)؛ (۲) wildcard FSTYPE حذف — allowlist `ext2|ext3|ext4|xfs|btrfs|zfs|f2fs`؛ FSTYPE/TYPE/SOURCE/FSTYPE/MAJ:MIN/TARGET/MountID مستقل اعتبارسنجی؛ UNKNOWN/UNSUPPORTED/MALFORMED⇒۹۱ هرگز bypass؛ fscrypt با خروجی قطعی (شکست/ابهام⇒۹۱)؛ (۳) **Mount ID واقعی** در snapshot + recheck پنج‌فیلده‌ای (ID+TARGET+SOURCE+FSTYPE+MAJ:MIN)؛ یک‌رکوردی findmnt اجباری؛ تغییر TARGET یا Mount ID به‌تنهایی تشخیص داده می‌شود؛ (۴) مرز parity با دو marker صریح BEGIN/END؛ SHA-256 هر دو region = `d9593da0c33c32825b252ff88dfc97d05253dc02e09f3f5eae8b42a1b58d73f1`؛ N69–N72؛ fixtureهای **اجراشده** §۲۸-ز | `PHASE_01_PLAN_v5.18.md` | (در پاسخ تحویل v5.18) |
| **v5.19** | **۲۰۲۶-۱۲-۰۸** | **FIX 01–06 (فقط)**: تابع مشترک `dm_crypt_coverage_proof` (همگی crypt + پوشش پیوسته از صفر + start=۰ + length>۰ + gap/overlap ممنوع + مالformed/خالی⇒۹۱) برای TMP/LUKS/SWAP (partition و swapfile backing) در هر دو اسکریپت (هم Backup و هم Restore)؛ crypto_LUKS دیگر به‌تنهایی PASS نمی‌دهد؛ swap هرگز با جدول crypt+linear تأیید نمی‌شود (Gate متوقف RC=۹۰/۹۱)؛ fscrypt دقیقاً یک خط قطعی `Encrypted: yes/no` لازم دارد (دو خط yes⇒۹۱)؛ ماتریس cross-product (LUKS×all-crypt/linear/integrity/gap/overlap؛ D6–D10؛ dmsetup-absent) با اجرای واقعی روی کد استخراج‌شدهٔ همین سند در §۲۸-ز ثبت شد؛ markers به v5.19 ارتقا یافتند؛ parity SHA-256 هر دو region = `76141a1a84a0a7b9965b049a026e0af0aca69b565f955b6e491e220d42db9353` (۳۲۹ خط / ۳۰,۷۹۹ بایت)؛ N73–N95 | `PHASE_01_PLAN_v5.19.md` | (در پاسخ تحویل v5.19) |
| **v5.20** | **۲۰۲۶-۱۲-۱۹** | **FIX 01–03 (فقط)**: waiver swap محدود شد — `YK_TMP_ALLOW_SWAP` فقط swap محلی block-backed کاملاً شناسایی‌شده را waiver می‌دهد؛ شبکه/NFS/CIFS/overlay/ناشناخته/malformed/dmsetup-شکست تحت هیچ پرچمی عبور نمی‌کنند (RC=۹۱)؛ نتیجهٔ waiver = `WAIVED_UNENCRYPTED_SWAP` (هرگز PASS_ENCRYPTED؛ ثبت H1 الزامی)؛ fscrypt فقط دقیقاً یک خط کامل `Encrypted: yes|no` (هر prefix/suffix/duplicate/malformed/صفر خط/شکست ابزار ⇒ ۹۱)؛ شمارش QC از خروجی واقعی runner بازاستخراج شد: A=۷۶ (Backup ۳۸+Restore ۳۸)، B=۵۸ (۲۹+۲۹)، C1=۸/۸، C2=۶/۶، E2E=۶/۶ — مجموع ۱۵۴؛ Backup/Restore جدا؛ WAIVED از PASS تفکیک؛ N73–N95 به fixture مقید؛ §۲۸-ز اصلاح شد | `PHASE_01_PLAN_v5.20.md` | (در پاسخ تحویل v5.20؛ md5/sha256 در پاسخ تحویل) |
| **v5.21** | **۲۰۲۶-۱۲-۱۹** | **FIX 01–03 (فقط)**: (۱) هویت swap partition در **هر مسیر** (ancestry بدون crypt، crypt با اثبات موفق، اثبات ناموفق+waiver) پیش از هر نتیجه‌ای مستقل اعتبارسنجی می‌شود — SOURCE `^/dev/[A-Za-z0-9._/-]+$`، MAJ:MIN `^[0-9]+:[0-9]+$`، TYPE ∈ `disk|part|crypt|lvm|loop|md`، FSTYPE غیرخالی `^[A-Za-z0-9._-]+$`؛ هیچ فیلد خالی/نامعتبر به none/unknown تبدیل و waiver نمی‌شود (crypt+linear/partial coverage ⇒ waiver فقط پس از هویت کامل؛ SOURCE/FSTYPE/TYPE/MAJ:MIN کامل در WAIVED ثبت می‌شود)؛ در swap file خروجی `findmnt` باید **دقیقاً یک رکورد و دقیقاً دو فیلد** بدهد — `NF≠2`/رکورد اضافی/خروجی خالی ⇒ **۹۱ حتی با flag**؛ (۲) پیشوند `Encrypted:` با `tolower` نسبت به همهٔ حالت‌ها تشخیص داده می‌شود؛ فقط کل‌خط canonical `Encrypted: yes|no` پذیرفته می‌شود؛ هر خط غیر canonical ⇒ ۹۱؛ (۳) QC کاملاً بازشمارش شد: A=**۷۶/۷۶**، B=**۹۰/۹۰** (۳۲ fixture جدید ✅)، C1=**۸/۸**، C2=**۶/۶**، E2E=**۱۴/۱۴**؛ مجموع=**۱۹۴**؛ بستهٔ runner+خروجی خام+fixtures در `PHASE_01_PLAN_v5.21-QC/` همراه سند | `PHASE_01_PLAN_v5.21.md` | (در پاسخ تحویل v5.21؛ md5/sha256 در پاسخ تحویل) |
| **v5.21-errata** | **۲۰۲۶-۱۲-۲۱** | **MASTER ENGINEERING DIRECTIVE — one-pass (نه نسخهٔ جدید؛ چرخهٔ مستندات باز نمی‌شود)**: معماری Snapshot-Based Parser برای swap proof (process substitution حذف)؛ `$()`-decode newline-masking در dm-crypt proof رفع شد (trailing blank line ⇒ ۹۱)؛ `cov=ERROR` ⇒ UNKNOWN/۹۱ (شکست ابزار هرگز FAIL/PASS تلقی نمی‌شود)؛ همهٔ pipelineها در subshellِ pipefail+LC_ALL=C؛ همهٔ `read -r`/decode/head rcها صریح؛ هیچ process substitution/`|| true`/env-proof باقی نماند؛ Suite D1–D14 افزوده شد (**D=۵۶/۵۶**)؛ شمارش=**۶۰۲** (A=۷۶ B=۹۰ E=۴۶ RAW=۲۲۰ D=۵۶ C1=۸ C2=۶ E2E=۱۴ CRITICAL=۶ F=۲۴ F15=۲۸) | این سند (§۳۸) + `region_v5.21-errata_*.sh` (sha256 `0d13d1d3…`) | regions: `0d13d1d348af3a1aa5ed01d4d233038bd1f8fe8be1b874e2bdb6c9100c2d30a9` (Candidate (12)؛ §۳۸-۸) |
| **v5.21-errata (Candidate (12) — REMEDIATED)** | **۲۰۲۶-۱۲-۲۱** | **MASTER REMEDIATION DIRECTIVE — رسیدگی به رد رسمی Candidate (12) (نه نسخهٔ جدید؛ چرخهٔ مستندات باز نمی‌شود)**: **CRITICAL-01** (boundary استاتیک `gate/yk_gate_launcher` — static، بدون env loader، allowlist صریح env: `YK_TMPDIR TMPDIR YK_TMP_ALLOW_SWAP YK_TMP_ALLOW_DISK YK_TMP_ALLOW_FSCRYPT`؛ Gate هرگز loader vars نمی‌بیند) · **HIGH-01** (ریشهٔ اعتماد `gate/yk_bootstrap` — استاتیک؛ stat/realpath/find فقط مسیرهای ثابت UID ۰/nlink=۱/regular/بدون SUID/SGID/group-other-write؛ بدون PATH؛ اجرا با env خالی) · **HIGH-02** (`validate_tree.sh` بدون process substitution؛ find rc صریح؛ رد FIFO/socket/block/char/symlink/hardlink؛ validate-then-copy + بازبررسی پس از کپی) · **dm-crypt POLICY (b)** (allowlist cipher/mode: `aes-xts-plain64 | aes-xts-plain`؛ هر چیز دیگر ⇒ **۹۱ UNKNOWN**؛ صراحت claim) · **F23–F45 + Suite CP افزوده شد**؛ شمارش نهایی **=۶۴۵** (A=۷۶ B=۹۰ E=۴۶ RAW=۲۲۰ D=۵۶ R=۲۸ C1=۸ C2=۶ E2E=۱۴ CRITICAL=۶ F=۲۴ F15=۵۱ CP=۲۰) | این سند (§۳۹) + `region_v5.21-errata_*.sh` (sha256 `77f2919e…`) + `gate/` | regions: `77f2919e369376c6eea3938d077716ef0fa96c3a6ff17299c4f09baa1a9cb3b7` (Candidate (12) REMEDIATED؛ §۳۹) |
| **v5.21-errata (Pass 2 — FOLLOW-UP REMEDIATION)** | **۲۰۲۶-۱۲-۲۲** | **OWNER-DELEGATED MASTER REMEDIATION — رسیدگی به رد Pass 1 (نه نسخهٔ جدید؛ چرخهٔ مستندات باز نمی‌شود)**: **(۱)** selector کامپایل‌تایم برای launcher (`argv[1] ∈ backup|restore`؛ مسیر entrypoint ثابت زمان کامپایل از `-DYK_GATE_BUILD_PREFIX`؛ فراخواننده هرگز اسکریپت را انتخاب نمی‌کند) + اعتبارسنجی مؤلفه‌به‌مؤلفهٔ مسیر با `openat(2)`/`O_NOFOLLOW` + descriptor-pinning + exec از `proc/self/fd/N` (هیچ re-resolve) · باینری production هیچ fixture ندارد؛ باینری test-only `gate/yk_gate_launcher_test` (`-DYK_GATE_BUILD_TEST=1`) جدا و فقط برای F23–F31/L · **(۲)** harness هیچ ابزار ambient از PATH نمی‌گیرد (`yk_privtmp` private-0700، `yk_stage_tools`، `yk_ns_exec`، `yk_stage_copy` — همگی static/zero-dep؛ tools از stage خصوصی fixed) · **(۳)** `validate_tree.sh` بازنویسی کامل: صفر PATH/ambient، scan descriptor-based، snapshot خصوصی 0444 + بازبینی کامل (TOCTOU بسته)، `--keep-snap`/`--snap-info` · **(۴)** سیاست mount/namespace `yk_ns_mount`: tmpfs فقط روی targetهای allowlist (`/usr/bin|/usr/sbin`) با `nosuid,nodev`؛ بیرون از ns ⇒ ۹۱ · **(۵)** dm-crypt policy سخت‌تر شد: فقط **`aes-xts-plain64`** مجوز دارد؛ `aes-xts-plain` ⇒ **۹۱** (محدودیت ۳۲-بیتی IV plain)؛ هیچ exception میراثی · **(۶)** Suiteهای جدیدِ جدا: **L=۱۳** (launcher boundary end-to-end) · **VT=۱۲** (validator/harness PATH-independence) · **M=۱۱** (mount/namespace policy) · CP به **۲۴** گسترش یافت (fixture جدید `tbl_crypt_xts_plain64_two_seg.txt`؛ هر دو side) · unit `test_yk_launcher` ۲۴→**۵۱** · **(۷)** `build.sh` + `build-manifest.txt` — سخت‌گیری static-only روی هر ۱۰ artifact + provenance کامل (uname/cc/ld/BuildID/sha256/size)؛ `summary: artifacts-failed=0` · شمارش نهایی **=۶۸۵** (baseline=۶۴۹: A=۷۶ B=۹۰ E=۴۶ RAW=۲۲۰ D=۵۶ R=۲۸ C1=۸ C2=۶ E2E=۱۴ CRITICAL=۶ F=۲۴ F15=۵۱ CP=**۲۴**؛ pass-2 جدید: L=۱۳ VT=۱۲ M=۱۱) | این سند (§۳۹) + `build.sh` + `build-manifest.txt` + `testenv/suites/` (l_launcher / vt_validate_tree / m_mount_ns) + `gate/` | regions: `77f2919e369376c6eea3938d077716ef0fa96c3a6ff17299c4f09baa1a9cb3b7` (دست‌نخورده در pass 2؛ §۳۹) |

## ۳۰) پیوست — جدول کامل مقایسهٔ v5.10 → v5.11 و فهرست FIX 17–29 (FIX 28 تحویل نهایی) — سند تاریخی؛ جدول و فهرست این نسخه (v5.11→v5.12) در §۳۱ است
**هدف این بخش:** «جدول v5.10 → v5.11» که §۲۰ و §۲۱ به آن ارجاع می‌دهند و فهرست کامل ایرادهای این چرخه (FIX 17–FIX 29) با محل دقیق، ماهیت تغییر، وضعیت و تست نگاتیو/مثبت مرتبط — همه در یک‌جا. **هیچ ردیف این بخش تأیید/اجرای هیچ گیتی نیست.** وضعیت‌ها فقط از مجموعه: `FIXED IN DOCUMENT` / `NEEDS STATIC VALIDATION` / `NEEDS TEST IN T` / `NEEDS OWNER APPROVAL` / `BLOCKED` / `NOT APPLICABLE`. سند v5.10 (md5 `a68c6e9f398a694ae25bcfd358e6a7e3`) دست‌نخورده باقی ماند؛ v5.11 مشتق مستقیم از آن است؛ هیچ‌یک از اصلاحات v5.6–v5.10 حذف/خاموش/بازنویسی نشدند؛ ترتیب گیت‌ها (§۱/§۱۵/§۱۷) تغییر نکرد؛ قرارداد ۶۱ اکشن و Triggerهای موجودی دست‌نخورده‌اند.

### ۳۰-۱) جدول مقایسهٔ v5.10 → v5.11 (هر ردیف = یک FIX)
| FIX | موضوع | محل در سند | ماهیت تغییر (v5.10 → v5.11) | وضعیت | تست نگاتیو/مثبت مرتبط (فقط در T) |
|---|---|---|---|---|---|
| FIX 17 | مقصد Backup اختصاصی و ایمن | §۲.۲ (گام جدید مقصد، canonical، dependency preflight)، §۲.۲-Incident، §۲۲، §۲۶ مورد ۱۸، §۲۵ | v5.10 مقصد را فقط «مسیر انتخابی مالک» می‌دانست و `chmod 700` روی آن اعمال می‌کرد؛ v5.11 مقصد = **دایرکتوری اختصاصی Backup**؛ ردّ `/`/home/ریپو/مسیر سیستم روی مسیر canonical؛ symlink resolve با fail-closed؛ `chmod 700` فقط روی دایرکتوری‌ای که **همان اجرا ساخته**؛ مقصد موجود: فقط بررسی مالکیت/نوع/مجوز، **هرگز chmod/chown پنهانی**؛ «خارج از Repository» به‌صورت مکانیکی (`git rev-parse`) نه کامنت؛ preflight واقعی همهٔ وابستگی‌های همین اسکریپت (در v5.12 به libc renameat2 از طریق ctypes تکامل یافت) | FIXED IN DOCUMENT + NEEDS TEST IN T | N34 («/»)، N35 (داخل ریپو)، N36 (home)، N37 (symlink/broken symlink)، N38 (مقصد موجود ۷۷۷)، N39 (نبود RENAME_NOREPLACE) |
| FIX 18 | plaintext Temp-space و توقف ناگهانی | §۲.۲ (سیاست فضای موقت؛ trap صریح)، §۲.۲-Incident (بازیابی پس از SIGKILL)، §۲۶ مورد ۱۸، §۲۹/V15 | v5.10 صرفاً «TMPDIR رمزشده ترجیح داده می‌شود»؛ v5.11 سیاست چهارمحوره (رمزنگاری/مجوز/ماندگاری/توقف ناگهانی/پاک‌سازی) + Incident Procedure مالک‌محور؛ `trap EXIT` ابزار SIGKILL نیست اعلام شد؛ هیچ ادعای «حذف امن» روی SSD/CoW/Journaling/Snapshot؛ plaintext هرگز وارد Repository/Log/Artifact | FIXED IN DOCUMENT + NEEDS OWNER APPROVAL (تجویز TMPDIR tmpfs) | N39 + Incident Procedure (§۲.۲) — رفتار واقعی Kill در T |
| FIX 19 | انتشار اتمیک **No-Replace** | §۲.۲ (قفل مقصد؛ `renameat2(RENAME_NOREPLACE)`؛ در v5.12 پیاده‌سازی واقعی libc/ctypes + probe؛ inode-proof؛ EXDEV fail-closed)، §۱۷ ردیف H1، §۲۲، §۲۵ | v5.10 «rename اتمیک» بدون no-replace معنا داشت و مسیر حذف با wildcard/مسیر اثبات‌نشده ممکن بود؛ v5.11 قفل انحصاری مقصد + rename no-replace حقیقی (next-gen؛ هیچ fallback به copy/mv)؛ رفتار صریح مقصد موجود/symlink/شکسته؛ حذف فقط با اثبات inode همین اجرا؛ `rm -rf` روی مسیر اثبات‌نشده ممنوع | FIXED IN DOCUMENT + NEEDS TEST IN T | N14 (collision)، N39/N40/N41/N42/N43؛ انتشار واقعی در T |
| FIX 20 | Restore = **یک اسکریپت اجرایی واحد** | §۲.۳ (بازنویسی کامل: `restore_drill.sh`؛ گیت ۰→۱→Local/Supabase→F→C→C2→گیت۴→R→P→Cleanup)، §۱۷، §۲۱ | v5.10 Restore در چند بلوک مستقل با متغیرهای فرضی میان آن‌ها بود؛ v5.11 کل جریان در یک اسکریپت `set -euo pipefail`؛ هیچ متغیر فرضی میان بلوک‌ها؛ `trap EXIT` فقط پشتوانه؛ هر بلوک مستقل باقی‌مانده (گارد Prod) خودبسنده و strict | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION (استاتیک) / NEEDS TEST IN T (اجرا) | N1–N8 (جریان واحد)، N33؛ G1–G12 |
| FIX 21 | Fresh Destination Attestation (گیت C2) | §۲.۳ (گیت C2 + allowlist صریح)، §۲.۳-د (تعریف دقیق؛ هم Local و هم Supabase)، §۲.۴ (شرط ۱۶)، §۲۲، §۱۷ | v5.10 احراز مقصد فقط ۳ جدول Canary بود؛ v5.11 هیچ شیء غیرسیستمی در `public` پذیرفته نیست؛ allowlist مستند (Extensionهای expected-absent مجاز)؛ هر شیء/دادهٔ غیرمنتظره ⇒ `FATAL` و Block؛ هم مسیر Local و هم Supabase؛ Local: کاتالوگ-اول + گیت C2؛ Supabase: verify-full + canary + C2 | FIXED IN DOCUMENT + NEEDS TEST IN T | N44 (مقصد با view اضافه ⇒ BLOCK)، N7، N10، N44 |
| FIX 22 | Restore Error Handling و مقصد FAILED/TAINTED | §۲.۳ (گیت R: `pg_restore --exit-on-error --single-transaction` پس از تحلیل سازگاری؛ N4b/N6/N7/N8 همگام)، §۲.۳-و (سیاست مقصد FAILED/TAINTED؛ retry فقط مقصد جدید)، §۲۲، §۲۶ مورد ۱۸ | v5.10 pg_restore ممکن بود پیش‌فرض continue-on-error داشته باشد و «failed destination» سیاست نداشت؛ v5.11 stop-on-error + single-transaction (با توضیح صریح که crash≠خطای کنترل‌شده و `--single-transaction` crash را پوشش نمی‌دهد)؛ مقصد نیمه‌کاره هرگز reuse؛ retry = مقصد کاملاً جدید؛ حذف مقصد فقط با تصمیم مستقل مالک؛ `--clean`/drop خودکار ممنوع | FIXED IN DOCUMENT + NEEDS TEST IN T + NEEDS OWNER APPROVAL (تصمیم Tainted) | N4b، N5، N6، N7، N8؛ N45 |
| FIX 23 | Extension Handling (required/optional/expected-absent) | §۲.۳ (گیت E؛ جدول وضعیت مورد انتظار per-extension؛ `ON_ERROR_STOP=1`؛ SELECT راستی‌آزمایی پس از اقدام؛ هر وضعیت غیرمنتظره ⇒ توقف با نام دقیق)، §۲.۳-هـ (جدول) | v5.10 الگوی `psql … \|\| echo WARN` داشت؛ v5.11 حذف کامل آن؛ `ON_ERROR_STOP` صریح؛ هر extension برچسب required/expected-absent؛ راستی‌آزمایی `pg_extension` پس از نصب؛ عدم‌مطابقت ⇒ توقف با گزارش دقیق | FIXED IN DOCUMENT + NEEDS TEST IN T | N9 (extension غایب) + گیت E |
| FIX 24 | ACL Feasibility با معنای واقعی PG 17 | §۲.۴-ز (گام ۴-الف/۴-ب؛ `pg_has_role(current_user, to_regrole(:'g'), 'SET')`؛ زنجیرهٔ membership با SET TRUE/FALSE؛ superuser/direct/missing؛ grant و revoke مستقل؛ نقل‌قول امن `:'g'`)، §۲.۳-الف N28–N32، §۲۲ | v5.10 از `pg_has_role(...,'MEMBER')` استفاده می‌کرد که SET ROLE را اثبات نمی‌کند؛ v5.11 feasibility به `'SET'` منتقل شد؛ MEMBER فقط برای گزارش؛ حلقهٔ N28–N32 با SET semantics | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T | N28 (SET FALSE ⇒ Blocked)، N29 (زنجیرهٔ SET TRUE/FALSE)، N28–N32؛ positive+negative |
| FIX 25 | ACL Grant Filtering واقعی (`acl_grant_approved.sql`) | §۲.۴-ز (گام‌های sections/ + `acl_grant_sections.tsv`؛ فقط گروه‌های SET-capable؛ بقیه → `acl_grantor_lost.txt`؛ اجرای فایل اصلی پس از precheck ممنوع؛ راستی‌آزمایی کاتالوگی پس از replay؛ `post_replay_diff.txt` خالی الزامی)، §۲۲ گام ۵-ب | v5.10 «فیلتر دستی» قابل‌اتکا نبود و فایل اصلی acl_grant.sql اجرا می‌شد؛ v5.11 تأیید قبل از اجرا با sections جدا + نگاشت صریح؛ تست اثباتی اجرای‌نشدن گروه غیرمجاز | FIXED IN DOCUMENT + NEEDS TEST IN T | N46 (گروه غیرمجاز هرگز اجرا نمی‌شود)؛ post-replay diff خالی |
| FIX 26 | Protocol B Type-safe Attribution | §۲.۴ بندهای «۵-ج/۵-و» (query Generator واقعی با `%I`؛ استراتژی collatable/non-collatable از `pg_attribute.atttypid`/`typcollation`؛ تک‌ستونی/مرکب/مختلط؛ `pk_json` با escape کانونیکال جای TSV خام؛ cfg نشست یکسان Prod/Drill: TimeZone/DateStyle/extra_float_digits/bytea_output/encoding؛ بدون `COLLATE "C"` بی‌قیدوشرط؛ no_pk ⇒ unattributable) | v5.10 TSV خام و COLLATE "C" بی‌قیدوشرط داشت که روی non-collatable خطا می‌داد و مقادیر tab/newline را می‌شکست؛ v5.11 generator واقعی قابل‌بررسی + pk_json | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T | N47 (text با tab/newline؛ integer؛ uuid؛ composite؛ صفر COLLATE غلط) |
| FIX 27 | حل تناقض Production policy با M4-A | §۵ب، §۵.۴، §۱۷ ردیف 9/9-ب، §۲۰، §۲۱، §۲۳، §۲۴، §۲۵، §۲۶، §۱۶، §۲۷، اصول غیرقابل تغییر (سرسند) | v5.10 «صفر UPDATE روی Production» و اجرای `UPDATE storage.buckets` را هم‌زمان پیشنهاد می‌کرد؛ v5.11 ممنوعیت مطلق باقی ماند؛ M4-A فقط به‌عنوان **استثنای صریح M4-A-EXC** (گیت مستقل §۱۷ ردیف 9 + Snapshot + Rollback + تأیید کتبی مالک) یا کاملاً خارج از این فاز؛ هیچ استثنای ضمنی؛ M4-B مستقل باقی ماند | NEEDS OWNER APPROVAL (تصمیم A یا B) + NEEDS TEST IN T | هر اجرای بدون M4-A-EXC = نقض سند؛ تست در T پس از تأیید استثنا |
| FIX 28 | QC واقعی و بازبینی V3–V16 | §۲۸ (از نو ساخته شد؛ فقط واقعیت اندازه‌گیری‌شدهٔ همین نسخه)، §۲۲ | v5.10 PASSهای استاتیک نزدیک به «تست» به‌نظر می‌رسیدند؛ v5.11 §۲۸ فقط نتایج واقعی: `bash -n` روی همهٔ بلوک‌های مستقل، اسکن placeholder شامل Templateها، Templateها با برچسب صریح، count واقعی fence/table/heading، V17–V20 همچنان NOT RUN | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION (تا بازخوانی مالک) | V17–V20 NOT RUN؛ N/A |
| FIX 29 | متن، یکنواختی تاریخ/timezone، سازگاری N/G/V و ارجاع‌ها | کل سند؛ «SHA-۲۵۶بیتی» سرسند §۲۸→V15؛ تاریخ سند ۲۰۲۶-۱۲-۰۸ (آسیا/تهران-مبنا) و artifactها UTC؛ §۲۹ (ردیف نسخه‌ها)، §۲۱/§۲۲/§۲۵/§۲۶ همگام | v5.10 ناهماهنگی‌های متنی داشت («SHA-256بیتی» و تاریخ‌های مخلوط)؛ v5.11 یکنواخت + اعلام صریح مبنای زمانی + همهٔ N/G/V با جریان واحد همگام | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION | N/A (متنی) |

### ۳۰-۲) فهرست کامل FIX 17–29 (شماره — عنوان — محل — وضعیت — تست)
1. **FIX 17 — مقصد Backup اختصاصی/canonical** — §۲.۲، §۲.۲-Incident — FIXED IN DOCUMENT + NEEDS TEST IN T — N34–N38, N39.
2. **FIX 18 — plaintext Temp-space + Incident Procedure** — §۲.۲، §۲.۲-Incident — FIXED IN DOCUMENT + NEEDS OWNER APPROVAL — N39؛ Incident steps مالک‌محور.
3. **FIX 19 — انتشار No-Replace (`renameat2`) + قفل مقصد + inode-proof** — §۲.۲، §۱۷-الف — FIXED IN DOCUMENT + NEEDS TEST IN T — N14, N39–N43.
4. **FIX 20 — Restore تک‌اسکریپتی `restore_drill.sh`** — §۲.۳ — FIXED IN DOCUMENT + NEEDS TEST IN T — N1–N8, N33.
5. **FIX 21 — Fresh Destination Attestation (گیت C2)** — §۲.۳، §۲.۳-د، §۲.۴ — FIXED IN DOCUMENT + NEEDS TEST IN T — N44 (+N7, N10).
6. **FIX 22 — Restore stop-on-error + مقصد FAILED/TAINTED** — §۲.۳، §۲.۳-و — FIXED IN DOCUMENT + NEEDS TEST IN T + NEEDS OWNER APPROVAL — N4b, N5, N6–N8, N45.
7. **FIX 23 — Extension required/expected-absent + `ON_ERROR_STOP`** — §۲.۳، §۲.۳-هـ — FIXED IN DOCUMENT + NEEDS TEST IN T — N9؛ راستی‌آزمایی SELECT.
8. **FIX 24 — `pg_has_role(..., 'SET')` feasibility** — §۲.۴-ز، §۲.۳-الف — FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T — N28–N32.
9. **FIX 25 — `acl_grant_approved.sql` approved-only replay + راستی‌آزمایی کاتالوگی** — §۲.۴-ز — FIXED IN DOCUMENT + NEEDS TEST IN T — N46؛ `post_replay_diff.txt` خالی.
10. **FIX 26 — Protocol B type-safe attribution + Query Generator** — §۲.۴ بندهای «۵-ج/۵-و» — FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T — N47.
11. **FIX 27 — M4-A فقط به‌عنوان استثنای M4-A-EXC** — §۵ب, §۵.۴, §۱۷، §۲۳، §۲۴، §۲۵، §۲۶، §۱۲، §۲۷ — NEEDS OWNER APPROVAL (تصمیم A/B) — هر اجرا بدون استثنا = نقض این سند.
12. **FIX 28 — QC واقعی؛ §۲۸ بازسازی** — §۲۸ — FIXED IN DOCUMENT + NEEDS STATIC VALIDATION — V17–V20 NOT RUN.
13. **FIX 29 — متن/تاریخ/timezone یکدست؛ N/G/V همگام؛ «SHA-۲۵۶بیتی»** — سراسر سند — FIXED IN DOCUMENT + NEEDS STATIC VALIDATION — N/A.

### ۳۰-۳) آنچه عمداً تغییر نکرد (قاعدهٔ hard constraint)
- قرارداد API شصت‌ویک‌اکشنی: صفر rename/حذف/ادغام/تغییر رفتار؛ پیوست الف/ب بدون تغییر معنایی.
- Triggerهای موجودی: بدون تأیید کتبی مالک تغییر نمی‌کنند؛ این سند مجوز هیچ‌کدام نیست.
- صفر DROP/UPDATE/DELETE روی Production — مگر استثنای صریح M4-A-EXC (FIX 27)؛ این سند هیچ استثنای ضمنی ندارد.
- ترتیب گیت‌ها §۱/§۱۵/§۱۷ — دقیقاً حفظ شد؛ هیچ گیتی حذف/ادغام/تکرار نشد.
- هیچ‌یک از FIXهای این چرخه روی Prod/T/CI/Storage/Backup اجرا نشده‌اند؛ اعتبار فقط از Run واقعی در گیت‌ها می‌آید.
- سند v5.10 و قبل‌تر دست‌نخورده‌اند (byte-identical).

### ۳۰-۴) یادآوری وضعیت‌های نهایی
هیچ گیتی سبز اعلام نمی‌شود؛ H1 همچنان `NEEDS OWNER APPROVAL + NEEDS TEST IN T` است؛ M4-A تا تصمیم صریح شما (گزینهٔ A: خروج M4-A از دامنهٔ این فاز، یا گزینهٔ B: گیت استثنای مستقل M4-A-EXC با Snapshot/Rollback/تأیید کتبی) خارج از دامنهٔ اجرایی باقی می‌ماند؛ M4-B مستقل باقی است؛ سند v5.11 خود «مجوز اجرا» نیست.


## ۳۱) پیوست نهایی — جدول کامل مقایسهٔ v5.11 → v5.12 (FIX 01–13) و یادآوری وضعیت‌های نهایی
**هدف:** جدول «v5.11 → v5.12» که §۱۶/§۲۱/§۲۲/§۲۳ به آن ارجاع می‌دهند. v5.12 **هیچ معماری یا roadmap جدیدی ندارد**؛ هر ردیف فقط تناقض Runtime/Recovery را می‌بندد. هیچ ردیف این بخش تأیید/اجرای هیچ گیتی نیست. وضعیت‌ها فقط از مجموعه: `FIXED IN DOCUMENT` / `NEEDS STATIC VALIDATION` / `NEEDS TEST IN T` / `NEEDS OWNER APPROVAL` / `BLOCKED` / `NOT RUN` / `NOT APPLICABLE`. سند v5.11 (md5 `1822f34e648b6a18d4d67e0414aacb6d`؛ 410450 بایت) دست‌نخورده باقی ماند؛ v5.6–v5.10 هم دست‌نخورده‌اند؛ v5.12 مشتق مستقیم از v5.11 است؛ ترتیب گیت‌ها (§۱/§۱۵/§۱۷) تغییر نکرد؛ قرارداد ۶۱ اکشن و Triggerهای موجودی دست‌نخورده‌اند؛ **v5.11 رد اجرایی است و H1 Blocked باقی می‌ماند؛ این سند تأیید v5.11 نیست.**

### ۳۱-۱) جدول مقایسهٔ v5.11 → v5.12 (هر ردیف = یک FIX)
| FIX | موضوع | محل در سند | ماهیت تغییر (v5.11 → v5.12) | وضعیت | تست نگاتیو/مثبت مرتبط (فقط در T) |
|---|---|---|---|---|---|
| FIX 01 | انتشار No-Replace **واقعی** | §۲.۲ (تعریف wrapper ctypes `renameat2(RENAME_NOREPLACE)`؛ probe پیش از هر dump روی همان filesystem مقصد)، §۲.۲ (rules بندی انتشار اتمیک)، N39، V4 | v5.11 `os.renameat2` را به‌عنوان «next-gen API» می‌نامید — اما این API در stdlib Python وجود ندارد و هر اجرایی FATAL می‌شد؛ v5.12 انتشار از طریق **libc `renameat2` واقعی با `AT_FDCWD` در هر دو سمت** انجام می‌شود؛ errnoهای EEXIST/ENOSYS/EINVAL/EXDEV (+ ENOENT/EACCES/ENOTDIR) صریح نگاشت می‌شوند؛ probe wrapper (mode موفقیت + EEXIST) پیش از dump اجباری است؛ هیچ fallback به `os.replace`/`shutil.move`/`mv`/کپی member-wise؛ نبود قابلیت ⇒ fail-closed | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T | N39 (libc/fs بدون renameat2 ⇒ probe FATAL پیش از dump)، N40–N43، انتشار واقعی در T |
| FIX 02 | Permission arithmetic Bash | §۲.۲ (`DST_PERM_OCT`)، V2-ب، N38 | v5.11 `8#022` را با `0o022` نوشته بود؛ `0o022` در Bash arithmetic خطای runtime می‌دهد ولی `bash -n` نمی‌گیرد (درس ممیزی)؛ v5.12 فقط `8#…`/ده‌دهی؛ **runtime واقعی اجرا شد** (640/700/750/755 قبول؛ 760/770/775/777 رد)؛ chmod روی مقصد موجود همچنان ممنوع است | FIXED IN DOCUMENT + **runtime-verified** + NEEDS TEST IN T | N38 (سه fixture موجود خروجی‌دار)، fixtureهای 700/755/777/760 |
| FIX 03 | Dependency preflight کامل و مکانیکی | §۲.۲ (Backup preflight)، restore_drill.sh (گیت ۰)، §۲۱، §۲۲ | v5.11 فهرست وابستگی‌ها ناقص بود و `git rev-parse … || pwd` fallback داشت (git غایب ⇒ مسیر غلط silently)؛ v5.12 فهرست Backup (psql pg_dump age sha256sum mktemp stat awk find sort uniq cut date od head tr basename realpath install id wc mkdir chmod rm rmdir grep findmnt git python3) و Restore (psql pg_restore age sha256sum mktemp stat awk cat chmod rm find sort wc cut uniq grep basename realpath tr createdb findmnt) مستقیماً از خود اسکریپت‌ها استخراج و کامل شد؛ **git غایب/خطا ⇒ FATAL** (fail-closed؛ فقط `YK_ASSUME_NO_REPO=1` با ثبت در گزارش H1)؛ deps پیش از هر تغییر وضعیت بررسی می‌شوند | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T | T: حذف عمدی هر ابزار ⇒ FATAL پیش از dump/decrypt |
| FIX 04 | ACL Revoke — جریان واقعی مانند GRANT | §۲.۴-ز (گیت ۴-الف؛ `revoke/NNNN.sql` per grantor؛ `acl_revoke_sections.tsv`؛ `SET LOCAL ROLE` per grantor؛ `REVOKE` و `REVOKE GRANT OPTION FOR` جدا)، `acl_replay.sh`، N48 | v5.11 feasibility فقط برای GRANT پیاده‌سازی شده بود و `acl_revoke.sql` بدون هیچ feasibility اجرا می‌شد (revoke توسط grantor غایب/غیر SET-able ⇒ شکست یا سکوت)؛ v5.12 revoke دقیقاً مانند grant: sections per grantor + فقط `acl_revoke_approved.sql` اجرا می‌شود؛ هر رد (missing_role / no_set_privilege) ⇒ `FATAL` + ثبت در `acl_revoke_grantor_lost.txt` + **H1=Blocked** بدون استثنا؛ `acl_revoke.sql` اصلی هرگز اجرا نمی‌شود؛ پس از replay کاتالوگ واقعاً بازخوانی می‌شود | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T + NEEDS OWNER APPROVAL | N48 (SET FALSE ⇒ اجرای‌نشدن گروه ردشده)، N28–N32، revoke grantor غایب ⇒ Blocked |
| FIX 05 | Post-Replay Diff واقعی | §۲.۴-ز (gen_post.sql با `\o` همان نشست؛ `_post_<layer>.tsv`؛ `diff_<layer>.sql` روی FULL OUTER JOIN)، گام ۱۰ شرط (۲)، `acl_replay.sh`، §۲۲، V5 | v5.11 «post_replay_diff.txt» را فقط فرض می‌کرد و `test ! -s` را چک می‌کرد (نبود فایل هم PASS می‌داد و سربرگ‌های احتمالی هم غیرمجاز می‌بودند)؛ v5.12 فایل باید تولید شود، **regular file** باشد (نه symlink) و **هیچ ردیف diff** (غیر از سربرگ `## layer:`) نداشته باشد؛ هر tuple ⇒ FATAL؛ نبود فایل ⇒ FATAL؛ هیچ PASS ACL بدون اجرای واقعی diff | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T | T: حذف عمدی فایل ⇒ FATAL؛ تزریق diff ⇒ FATAL + Blocked |
| FIX 06 | pk_json واقعی از generator | §۲.۴-ح (بند ۵-ج؛ generator `gen_attr.sql`؛ ستون‌های خروجی؛ artifact header `pk_cols`)، §۳۰-V6، N47 | v5.11 generator aliasهای خام `pk_1 AS pk_1, …` تولید می‌کرد — نه JSON؛ v5.12 generator واقعاً `jsonb_build_array(…)::text AS pk_json` emit می‌کند؛ PK تک‌ستونی/مرکب/مختلط/text با TAB/newline؛ escape استاندارد JSON؛ TSV هرگز مقدار خام PK ندارد؛ ordering مستقل از encoding خام؛ N47 روی خروجی واقعی generator (fixture در T) | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T | N47 (text با TAB/newline؛ integer؛ uuid؛ composite؛ صفر COLLATE غلط؛ صفر parse-error) |
| FIX 07 | Protocol A — timestamp مشاهده‌ای | §۲.۴-ح (گام A1/A2)، V6 | v5.11 `now() AS ts_begin` و `now() AS ts_end` را در یک تراکنش نوشته بود — `now()` زمان شروع تراکنش است و هر دو یکسان چاپ می‌شدند (و ابهام نسبت به «زمان واقعی»)؛ v5.12 `ts_begin_observed`/`ts_end_observed` با `clock_timestamp()` ثبت می‌شوند؛ `txid` و `tx_started_at=now()` جداگانه ثبت می‌شوند؛ هیچ ادعای commit-time attribution اضافه نشد؛ wal_begin/wal_end همچنان فقط لبه‌های مشاهده‌ای‌اند | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T | T: اجرای Protocol A روی fixture و بررسی متفاوت‌بودن ts_observed |
| FIX 08 | Chunk Byte Cap + canonical settings یکسان | §۲.۴-ب (algorithm؛ نکتهٔ استقرار؛ ROWS_CAP)، گام-۴ awk (دو箇جا)، گام-gen_*.sql awk (دو箇جا)، V8 | v5.11 به جداکننده‌های `string_agg(…, E'\n')` هیچ‌جا byte-count نداده بود (`chunk_bytes` فقط Σ sizes) و `ROWS_CAP` فرمولش separator را نمی‌دید؛ `__cfg__ version=5.9` باقی مانده بود؛ v5.12: `chunk_bytes = Σ octet_length(convert_to(rt,'UTF8')) + (n−1)`؛ `ROWS_CAP = GREATEST(1, LEAST(500, FLOOR((1048576.0+1)/(GREATEST(max_row_bytes,1)+1))))`؛ تضمین `cap×max + (cap−1) ≤ 1048576`؛ `__cfg__ version=5.12`؛ تنظیمات نشست chunk-hash با Protocol B یکسان شد (TimeZone/DateStyle/extra_float_digits/bytea_output/IntervalStyle/client_encoding)؛ RSS measurement در T حفظ شد | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T | T: fixture با ردیف‌های نزدیک سقف؛ RSS؛ cfg دو محیط برابر |
| FIX 09 | Orchestration صریح Restore↔Acceptance | §۲.۳-ح (قرارداد انتقال اتصال بین مراحل H1) | v5.11 هیچ قرارداد انتقال اتصال بین مراحل نداشت (متغیرهای فرضی میان اسکریپت‌ها؛ «همان اتصال» ادعا می‌شد ولی shellها متغیرها را share نمی‌کنند)؛ v5.12: هر مرحله در shell تازه اجرا می‌شود؛ local: پورت+نام DB صریح (+ `PGPASSFILE`)؛ supabase: ref صریح (+ `SSL_ROOTCERT`)؛ **هیچ connection string چاپ/لاگ نمی‌شود**؛ libpq فقط از conninfo؛ `PGSERVICE` ممنوع؛ password در argv نیست؛ هیچ `export` مشترک بین مراحل؛ کپی/پیست دستی connection string بین ترمینال‌ها ممنوع؛ orchestrator (اگر مالک خواست) فقط مجری همین قرارداد است | FIXED IN DOCUMENT + NEEDS TEST IN T | T: دو مرحله در shell تازه؛ لاگ صفر-leak؛ PGPASSFILE با 600 |
| FIX 10 | Temp-space صریح (همیشه) | §۲.۲ (backup TMPDIR block)، §۲.۳ (restore DRILL_TMP block)، §۲.۴ (سه `GEN_DIR`) | v5.11 `mktemp -d /tmp/yehja_drill.XXXXXX` (گیت ۴) و `GEN_DIR`های §۲.۴ از `/tmp` استفاده می‌کردند و TMPDIR را نادیده می‌گرفتند؛ v5.12: **هیچ مسیر `/tmp` literal در کل سند باقی نیست**؛ `mktemp` فقط زیر `YK_TMPDIR`/`TMPDIR` صریح؛ `realpath` + `findmnt -T -no FSTYPE`؛ tmpfs/ramfs قابل‌قبول؛ غیر از آن فقط با `YK_TMP_ALLOW_DISK=1` و ثبت در گزارش H1 وگرنه Gate متوقف؛ هیچ تضمین SIGKILL/«secure delete» ادعا نمی‌شود | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T | T: TMP روی tmpfs؛ دیسک بدون مجوز ⇒ FATAL؛ fstype detection |
| FIX 11 | هویت Instance محلی + C2 جامع | restore_drill.sh (گیت L0/L2/F)، §۲.۳-د، N38-adjacent، §۲۲، §۲۳ | v5.11 مقصد Local را فقط با loopback/port تشخیص می‌داد (port-forward/tunnel لو نمی‌رفت) و گیت C2 فقط relation/routine/type/extension را می‌شمرد؛ v5.12: **`YK_INSTANCE_ID` اجباری (۸–۶۴ حرف/رقم)** + marker سطح دیتابیس `yehja.drill_instance` (گیت L2 پس از createdb تنظیم؛ گیت F تطبیق می‌دهد) + تطابق `current_setting('port')`؛ مقصد بدون marker ⇒ FATAL؛ galaxy جدید public (operator/operator-class/collation/conversion/policy/rule) در C2 پوشش داده شد — هر شیء خارج از allowlist ⇒ Block | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T | T: fixture port-forward ⇒ FATAL؛ marker مفق ⇒ FATAL |
| FIX 12 | Manifest authenticity (تفکیک integrity/authenticity) | §۲.۲ (manifest rules + bullet authenticity)، گیت ۰ restore، N26-adjacent، §۲۲، §۲۳، V4 | v5.11 فقط validator (integrity داخلی بسته) داشت؛ هیچ مرجع خارجی برای مانیفست (authenticity) تعریف نشده بود — یعنی مالک مطمئن نبود بسته‌ای که از دیروز در ریپو مانده، همان بستهٔ امروزِ Publish شده است؛ v5.12: `restore_drill.sh` مقدار صریح `EXPECTED_MANIFEST_SHA256` (۶۴ hex؛ از گزارش H1 publish — خارج از بسته) را الزامی می‌گیرد؛ **پیش از هر decrypt** recompute/تطبیق می‌کند؛ عدم‌تطبیق ⇒ metadata پنجرهٔ Backup (window_start/end) غیرقابل‌اعتماد است ⇒ fail-closed؛ مانیفست هیچ کلید/Secret ندارد؛ چرخهٔ H1 ثبت می‌شود | FIXED IN DOCUMENT + NEEDS OWNER APPROVAL (ثبت گزارش H1) + NEEDS TEST IN T | T: دستکاری یک hex ⇒ FATAL پیش از decrypt؛ مقدار درست ⇒ PASS |
| FIX 13 | QC صادقانه و بازبینی PASSهای v5.11 | §۲۸ (این نسخه)، V2-ب، V4–V8 | v5.11 PASSهای استاتیک نزدیک به «تست» به‌نظر می‌رسیدند (`bash -n` به‌عنوان معافیت از runtime crash؛ claim «os.renameat2 در stdlib»؛ `test ! -s` به‌عنوان «خالی بودن diff»؛ `now()` به‌عنوان ts_end)؛ v5.12: `bash -n` از runtime arithmetic جدا شد (fixture permission صادقانه گزارش شد)؛ claimهای مردود شدۀ v5.11 در §۲۲/§۲۸/§۳۱ مستند شدند؛ V17–V20 همچنان NOT RUN؛ هیچ تست اجرا‌نشده‌ای PASS نشد | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION | N/A (این ردیف خود QC است) |

### ۳۱-۲) خطاهای runtime v5.11 که این نسخه می‌بندد (فهرست دقیق)
۱. `os.renameat2` در stdlib Python وجود ندارد ⇒ هر اجرای backup در مرحلهٔ انتشار FATAL (v5.11 هرگز اجرا نشده است پس کسی نفهمید) — **بستن**: FIX 01 (libc ctypes + probe).
۲. `0o022` در arithmetic Bash ⇒ `value too great for base` در زمان runtime (نه در `bash -n`) — **بستن**: FIX 02 (`8#022` + runtime verified).
۳. `test ! -s post_replay_diff.txt` روی فایل ناموجود PASS می‌داد — **بستن**: FIX 05 (موجودیت + regular + صفر tuple).
۴. `mktemp -d /tmp/…` TMPDIR صریح را نادیده می‌گرفت (backup درست ولی restore/GEN_DIR نه) — **بستن**: FIX 10 (هر mktemp زیر `$YK_TMPDIR`/`$TMPDIR` + `findmnt` + `YK_TMP_ALLOW_DISK=1`).
۵. `now()` در یک تراکنش ⇒ ts_begin = ts_end («زمان شروع» دوبار) — **بستن**: FIX 07 (`clock_timestamp()` observed؛ `txid` ثبت).
۶. `string_agg(…, E'\n')` بدون احتساب جداکننده‌ها ⇒ `chunk_bytes` و `ROWS_CAP` کوچک‌تر از واقعیت (سقف ۱MiB قابل عبور) — **بستن**: FIX 08 (فرمول cap + byte_count + version=5.12).
۷. `__cfg__ version=5.9` باعث می‌شد هر diff cfg بی‌جهت fail-closed شود (خطای false-mismatch) — **بستن**: FIX 08.
۸. گیت C2 فقط ۴ دسته (relation/routine/type/extension) را می‌شمرد ⇒ view/operator/policy/rule ناشناخته از مقصد رد می‌شد (یا بدتر: عبور می‌کرد) — **بستن**: FIX 11 (گیت C2 جامع).
۹. `acl_revoke.sql` بدون feasibility اجرا می‌شد (مثلاً توسط session بدون SET روی grantor) — **بستن**: FIX 04 (sections + approved-only + Blocked روی رد).
۱۰. manifest هیچ مرجع authenticity نداشت (integrity-only) — **بستن**: FIX 12 (`EXPECTED_MANIFEST_SHA256` الزامی).
۱۱. هیچ قرارداد انتقال اتصال بین restore_drill.sh و گیت‌های §۲.۴ وجود نداشت (متغیرهای فرضی) — **بستن**: FIX 09 (shell تازه + پارامتر صریح + PGPASSFILE/SSL_ROOTCERT).
۱۲. هویت Local فقط loopback بود (port-forward لو نمی‌رفت) — **بستن**: FIX 11 (`YK_INSTANCE_ID` + marker + port).
۱۳. PASSهای استاتیک v5.11 نزدیک به «تست» به‌نظر می‌رسیدند — **بستن**: FIX 13 (§۲۸ بازسازی؛ V2-ب runtime).

### ۳۱-۳) آنچه عمداً تغییر نکرد (قاعدهٔ hard constraint)
- قرارداد API شصت‌ویک‌اکشنی: صفر rename/حذف/ادغام/تغییر رفتار؛ پیوست الف/ب بدون تغییر معنایی.
- Triggerهای موجودی: بدون تأیید کتبی مالک تغییر نمی‌کنند؛ این سند مجوز هیچ‌کدام نیست.
- صفر DROP/UPDATE/DELETE روی Production — مگر استثنای صریح M4-A-EXC (FIX 27 نسخهٔ قبلی)؛ این سند هیچ استثنای ضمنی ندارد.
- ترتیب گیت‌ها §۱/§۱۵/§۱۷ — دقیقاً حفظ شد؛ هیچ گیتی حذف/ادغام/تکرار نشد.
- هیچ‌یک از FIXهای این چرخه روی Prod/T/CI/Storage/Backup اجرا نشده‌اند؛ اعتبار فقط از Run واقعی در گیت‌ها می‌آید.
- سند v5.6–v5.11 و قبل‌تر دست‌نخورده‌اند (byte-identical؛ md5ها در §۲۹ ثبت شده‌اند).
- architecture: Vite + React + TypeScript + Supabase؛ Retail-only؛ هیچ وابستگی جدید runtime معرفی نشد.

### ۳۱-۴) یادآوری وضعیت‌های نهایی
هیچ گیتی سبز اعلام نمی‌شود؛ H1 همچنان `NEEDS OWNER APPROVAL + NEEDS TEST IN T` و de facto **Blocked** است؛ M4-A تا تصمیم صریح شما (گزینهٔ A: خروج M4-A از دامنهٔ این فاز، یا گزینهٔ B: گیت استثنای مستقل M4-A-EXC با Snapshot/Rollback/تأیید کتبی) خارج از دامنهٔ اجرایی باقی می‌ماند؛ M4-B مستقل باقی است؛ سند v5.12 خود «مجوز اجرا» نیست؛ **v5.11 رد اجرایی است و نباید اجرا شود.**

### ۳۱-۵) آنچه این نسخه اثبات نکرده است (صادقانه)
- هیچ‌کدام از اسکریپت‌ها/queryها/gateها روی هیچ سروری اجرا نشده‌اند؛ اعتبار فقط از Run واقعی در T می‌آید.
- `bash -n` روی ۹ بلاک PASS است (اجرای واقعی) ولی این syntax-only است؛ runtime bash فقط برای permission arithmetic واقعاً اجرا شد (V2-ب)؛ هیچ integration test اجرا نشد.
- probe `renameat2` فقط در T روی مقصد دورریختنی معتبر است؛ هیچ فایل‌سیستمی در این محیط برای backup واقعاً منتشر نشد.
- هیچ DB سرور/fixtures/roles ساخته/وصل/آزمایش نشد؛ schema گام‌های ACL/Attribution/ACL-diff از سند استخراج و ایستایی مرور شد، نه از سرور.
- هیچ Secret خوانده/چاپ/درخواست نشد؛ PGPASSFILE/SSL_ROOTCERT فقط به‌عنوان ورودی مستند شدند.
- md5 این فایل در پاسخ تحویل گزارش می‌شود (فایل پس از هر ویرایش تغییر می‌کند).
- شمارش بلوک‌های نهایی این فایل (در freeze): ۴۳ بلاک (۹ bash + ۳۱ sql + ۱ ts + ۱ yaml + ۱ plain)؛ fences ۸۶ (زوج)؛ بک‌تیک فرد خارج از کد: صفر؛ heading تکراری: صفر؛ `bash -n` ۹/۹ PASS (اجرای واقعی این QC)؛ runtime permission bash: ۱۰/۱۰ fixture درست؛ خطوط/بایت نهایی: ثبت در پاسخ تحویل.

## ۳۲) پیوست نهایی v5.13 — جدول کامل مقایسهٔ v5.12 → v5.13 (FIX 01–10) و یادآوری وضعیت‌های نهایی
**هدف:** جدول «v5.12 → v5.13». v5.13 **هیچ معماری یا roadmap جدیدی ندارد**؛ هر ردیف فقط دفکت Runtime/Fidelity گزارش‌شده در ممیزی مستقل v5.12 را می‌بندد. هیچ ردیف این بخش تأیید/اجرای هیچ گیتی نیست. وضعیت‌ها فقط از مجموعه: `FIXED IN DOCUMENT` / `NEEDS STATIC VALIDATION` / `NEEDS TEST IN T` / `NEEDS OWNER APPROVAL` / `BLOCKED` / `NOT RUN` / `NOT APPLICABLE`. سند v5.12 (md5 `e9a6436ea314a4795f3278aabc16030c`؛ 472731 بایت؛ 2840 خط) دست‌نخورده باقی ماند؛ v5.6–v5.11 هم دست‌نخورده‌اند؛ v5.13 مشتق مستقیم از v5.12 است؛ ترتیب گیت‌ها (§۱/§۱۵/§۱۷) تغییر نکرد؛ قرارداد ۶۱ اکشن و Triggerهای موجودی دست‌نخورده‌اند؛ **v5.12 رد اجرایی است و H1 Blocked باقی می‌ماند؛ این سند تأیید v5.12 نیست.**

### ۳۲-۱) جدول مقایسهٔ v5.12 → v5.13 (هر ردیف = یک FIX)
| FIX | موضوع | محل در سند | ماهیت تغییر (v5.12 → v5.13) | وضعیت | تست نگاتیو/مثبت مرتبط (فقط در T) |
|---|---|---|---|---|---|
| FIX 01 | خودبسندگی اسکریپت‌ها + قرارداد اتصال صریح | §۲.۴ (**۲.۴-۰** الگوی صریح)، شمارنده‌ها (`yehja_counts.*`)، stats (`yehja_stats.*`)، chunk-hash (`make_side`)، Protocol A (rewritten کامل)، §۲.۳-ج/ح، §۲۲ | v5.12 Protocol A «تابع make_side برای همین محیط» می‌نامید ولی هیچ تعریف/مسیری برای آن در همان فایل نداد؛ `${DB_TARGET}`/`${TAG}`/`${GEN_DIR}` هرگز تعریف نمی‌شدند؛ chunk-hash `DB_PROD` را از env با `${DB_PROD:?…}` می‌خواند (برخلاف v5.9/v5.10 که از گارد مشتق می‌شد)؛ v5.13: **هر اسکریپت کاملاً مستقل** است — `PROD_REF` ثابت در سند، `SSL_ROOTCERT` + `PROD_REF` برای Prod؛ DB_DRILL فقط از ورودی صریح (`local <port> <dbname>` یا `supabase <ref>`)؛ `GEN_DIR`/`TAG` داخل خود اسکریپت ساخته می‌شوند؛ صفر متغیر ارثی از بلوک دیگر؛ صفر connection string در argv/log/echo؛ هر بلوک در فایل مستقل با همان ورودی صدا زده می‌شود | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T | T: هر اسکریپت در shell تازه بدون هیچ env؛ `bash -n` هر کدام؛ اجرای واقعی با fixture؛ N48/N50 هم‌پوشش |
| FIX 02 | sanitization محیط libpq + marker پایدار | تمام ۱۰ بلوک bash این سند (unset خط اول)، جدول «منابع اعتبارسنجی libpq» (§۲.۳-ج)، گیت F، §۲.۳-ح، N50 | v5.12 فرض می‌کرد فقط PGOPTIONS export شده اعمال می‌شود؛ نادرست — libpq هر `PGOPTIONS` محیطی را به نشست می‌فرستد (env leak: حتی `options=-c yehja.drill_instance=attacker`)؛ v5.13: (الف) **هر** اسکریپت بلافاصله پس از `set -euo pipefail` خط `unset PGOPTIONS PGSERVICE PGOPTION PGSYSCONFDIR` دارد (bash -n verified)؛ (ب) فقط تنظیمات موردنیاز همان مرحله به‌صورت export صریح اعمال می‌شوند؛ (ج) marker محلی دیگر فقط `current_setting` نیست: مرجع اصلی **`pg_db_role_setting`** (پایدار در کاتالوگ دیتابیس) خوانده و با `LOCAL_INSTANCE_ID` تطبیق داده می‌شود؛ `current_setting` همچنان به‌عنوان مکمل بررسی می‌شود؛ (د) PGOPTIONS جعلی شامل `yehja.drill_instance` ⇒ گیت F FATAL پیش از C2 — **N50** | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T | N50 (env جعلی ⇒ FATAL)، N48 (revoke-feasibility)، گیت F هر دو مسیر |
| FIX 03 | ACL Fidelity کامل (type/procedure/grant-option/owner) | §۲.۴-ز (ز5/ز5b/**ز5c**/**ز5d**)، گام‌های ۱/۲/۳/۸/۹/۱۰، گیت ۴-الف/ب، گام ۵، گام ۱۰ (۷ لایه)، `acl_replay.sh` (۷ لایه)، `post_replay_diff` | v5.12 سه نقص داشت: (الف) **typacl اصلاً در snapshot/replay/diff نبود** (USAGE روی انواع/domainهای public هرگز بازبینی نمی‌شد)؛ (ب) **proacl blob** با `regprocedure` تولید می‌شد (search_path-dependent) و `kind` برای تولید GRANT/REVOKE لحاظ نمی‌شد — `ON FUNCTION` برای procedures (PG17 syntax error)؛ (ج) **owner tupleها blindly حذف می‌شدند** (مالک می‌تواند privilege خودش را revoke کند — رفتاری معتبر در PG و باید در diff دیده شود)؛ (د) grant-option در join key بود، پس differential «f→t» و «t→f» به‌صورت یکی در نظر گرفته می‌شد. v5.13: (الف) لایهٔ **`typeacl`** (ز5c؛ `_tgt_typeacl.tsv`/`_base_typeacl.tsv`/`_post_typeacl.tsv`/`diff_typeacl.sql`) با قاعدهٔ `typacl IS NULL ⇒ (PUBLIC, USAGE, f)`؛ (ب) **prokind** در snapshot ثبت می‌شود؛ `object_key` = `quote_ident(nsp) || '.' || proname || (...)` schema-qualified؛ مولد هرگز `ON FUNCTION` برای `p` تولید نمی‌کند (`ON PROCEDURE`/`ON ROUTINE`)؛ (ج) **owner tupleها ثبت می‌شوند** (ستون `is_owner_tuple` فقط برای گزارش، در key نمی‌آید)؛ (د) **key = (object_key, grantee, priv)**؛ `is_grantable` محور مستقل: `f→t` ⇒ `GRANT … WITH GRANT OPTION`؛ `t→f` ⇒ `REVOKE GRANT OPTION FOR …`؛ (هـ) تمام REVOKEها `RESTRICT` (پیش‌فرض)؛ هر `CASCADE` فقط با waiver مالک و ثبت در `acl_cascade_uses.txt`؛ (و) «Full ACL Restore» فقط با **۸ شرط + ۷ لایه** در T — وگرنه Partial/Blocked | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T + NEEDS OWNER APPROVAL | T: grants با domain/enum composite؛ proc با GRANT؛ grant-option f→t و t→f؛ owner revoke؛ CASCADE waiver |
| FIX 04 | C2 — موجودی کامل کاتالوگ PG17 | restore_drill.sh (گیت C2)، §۲.۳-د | v5.12 C2 فقط relation/routine/type/opclass/collation/conversion/policy/rule/extension را می‌شمرد؛ **pg_opfamily، pg_statistic_ext، pg_ts_config/dict/parser/template، transform، cast غیر pg_catalog، language غیر پیش‌فرض، domain-base types، multirange types** غایب بودند؛ typtype فقط `e,d,r` بود (b,m جا می‌ماندند). v5.13: C2 همهٔ این دسته‌ها را با query صریح پوشش می‌دهد؛ typtype ∈ `b,c,d,e,r,m`؛ ادعای «خالی‌بودن public» فقط وقتی مجاز است که این موجودیِ کامل تطبیق نخورده باشد؛ اگر در T کاتالوگ مخفی دیگری شیء بسازد، claim صریحاً به همین فهرست محدود می‌شود؛ هر دسته fixture T دارد (مثلاً CREATE EXTENSION pg_trgm در public ⇒ C2 باید آن را ببیند) | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T | T: fixture هر دسته؛ C2 باید آن را Block کند |
| FIX 05 | Byte Accounting دقیق UTF-8 | §۲.۴-ب (stats/gen/awk)، chunk-hash (make_side + awk + cfg)، Protocol A (gen stats)، پیکربندی `# cfg hash-algorithm`، V8، §۲۲ | v5.12 `pg_column_size` را به‌عنوان byte-count استفاده می‌کرد (اندازهٔ داخلی ذخیره‌سازی؛ برای متن فارسی/UTF-8 اشتباه است)؛ `server_encoding` فقط در Protocol A و فقط در fixture خوانده می‌شد؛ `chunk_bytes` باید برابرِ payload هش‌شده باشد ولی با `pg_column_size` سازگار نبود. v5.13: (الف) تمام اندازه‌گیری‌ها با **`octet_length(convert_to(rt,'UTF8'))`**؛ (ب) جداکننده `E'\n'` دقیقاً n−1 بایت؛ (ج) **`server_encoding` در هر دو محیط خوانده و در cfg/گزارش ثبت می‌شود** (chunk-hash: ENC_PROD/ENC_DRILL؛ mismatch ⇒ مقایسه باطل)؛ (د) `client_encoding` جایگزین server_encoding نیست؛ (هـ) `__cfg__ version=5.13`؛ (و) fixture غیراSCII (فارسی ۲/۳/۴بایتی) در T اجباری است (F2-F/F2-G) | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T | T: fixture غیراSCII؛ RSS با /usr/bin/time -v؛ cfg دو محیط برابر |
| FIX 06 | گیت Repo fail-closed (in-repo vs out-of-repo) | §۲.۲ (Repository/Guard REPO_ROOT)، N45-adjacent، V10 | v5.12 اگر `REPO_ROOT` تهی می‌شد، containment چک `case "$DEST_DIR" in "/"*)` داشت که **هر مسیر مطلقی** را رد می‌کرد — fail-open در لباس fail-closed (توهم امنیت، یا بلوک کردنِ بی‌دلیل مسیر out-of-repo)؛ و `YK_ASSUME_NO_REPO=1` بدون هیچ اعلانی silently عبور می‌کرد. v5.13: **containment فقط وقتی `REPO_ROOT` غیرتهی باشد** انجام می‌شود؛ `YK_ASSUME_NO_REPO=1` با warning صریح رد می‌شود (بدون containment)؛ در غیر این صورت FATAL (نه pwd silent fallback)؛ تست: repo root/parent/subdirectory/symlink | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T | T: dest داخل repo با fix ⇒ FATAL؛ dest بیرون repo با YK_ASSUME_NO_REPO=1 ⇒ warn + PASS؛ dest بیرون repo بدون آن ⇒ FATAL |
| FIX 07 | Manifest parser سخت‌گیر روی خط خام | restore_drill.sh (گیت ۰ validation)، N49 | v5.12 فیلدها را با awk NF می‌شمرد ولی raw line را با IFS پیش‌پردازش می‌کرد (tabهای متعدد در فیلد را نمی‌دید)؛ v5.13: (الف) `IFS= read -r RAW_LINE` بدون هرگونه پردازش IFS؛ (ب) leading/trailing TAB ⇒ FATAL؛ double TAB ⇒ FATAL؛ دقیقاً ۳ فیلد؛ empty field ⇒ FATAL؛ hash `^[0-9a-f]{64}$` اجباری؛ (ج) header/data جدا؛ (د) duplicate سطری (sort|uniq -d) ⇒ FATAL؛ NF!=3 ⇒ FATAL؛ (هـ) N49 سه سناریو (Trailing TAB/extra TAB/empty field) با Expected=FATAL | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T | N49 (سه fixture)، manifest ادیت‌شدهٔ دستی |
| FIX 08 | Durability واقعی پیش از Complete | §۲.۲ (renameat2 wrapper؛ exit_map binding: 2→2, 13→24, 17→20, 18→23, 20→25, 22→22, 38→21)، probe rule (second rename must be exactly EEXIST==20)، **بلوک fsync پس از rename و پیش از FINAL_INODE**، manifest-rules، N14/N39–N43 | v5.12 انتشار اتمیک داشت ولی **هیچ fsync روی اعضا/دایرکتوری مقصد** نداشت (renameat2 فقط all-or-nothing *نام* را تضمین می‌کند)؛ و probe second-failure فقط «کد صفر نباشد» بود — بدون اینکه بفهمیم EEXIST است. v5.13: (الف) probe second rename باید دقیقاً exit 20 (EEXIST) برگرداند؛ هر errno دیگر ⇒ FATAL؛ (ب) exit_map binding-commented در wrapper؛ (ج) **پس از rename موفق و پیش از FINAL_INODE، بلوک fsync**: fsync همهٔ ۶ عضو (O_RDONLY|O_NOFOLLOW) + fsync دایرکتوری مقصدِ نهایی + fsync parent دایرکتوری (O_DIRECTORY)؛ شکست ⇒ exit 91 ⇒ FATAL؛ (د) re-hash manifest پس از publish اجباری است؛ (هـ) **بسته Complete فقط پس از durability checks** اعلام می‌شود؛ (و) هیچ ادعایی دربارهٔ «endure on all filesystems» بدون اینکه T روشن کند که fsync روی آن FS واقعاً persist را تضمین می‌کند مطرح نمی‌شود | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T | N14/N39–N43 + T: قطع برق/کرش دورریختنی؛ fsync روی filesystem شبکه‌ای/overlay ⇒ FATAL |
| FIX 09 | FAILED/TAINTED از اولین تغییر وضعیت موفق | restore_drill.sh (mark_destination_tainted helper)، گیت L2 (marker set)، گیت R (pg_restore)، install_ext، گیت P (post-restore)، §۲.۳-و | v5.12 فقط pg_restore شکست را FAILED/TAINTED می‌کرد؛ شکست در `CREATE EXTENSION`/`ALTER DATABASE SET marker`/`pg_restore --list` شکست هم destination را آلوده می‌کردند ولی هیچ mark-file نوشته نمی‌شد. v5.13: **هر شکست پس از اولین تغییر وضعیت موفق** (createdb، marker، CREATE EXTENSION، pg_restore، validation post-restore) ⇒ مقصد FAILED/TAINTED + `mark_destination_tainted` فایل mark با timestamp می‌نویسد؛ هرگز Retry روی همان مقصد؛ هرگز auto-drop؛ پاک‌سازی فقط با تصمیم مستقل مالک؛ incomplete state هرگز PASS تلقی نمی‌شود | FIXED IN DOCUMENT + NEEDS TEST IN T | N4b/N6/N46 + T: fixture شکست marker ⇒ فایل tainted ساخته می‌شود |
| FIX 10 | tmpfs/swap/encryption سخت‌گیرانه | §۲.۲ (backup TMPDIR)، §۲.۳ (restore DRILL_TMP)، §۲.۴ (implicit GEN_DIR)، §۲.۲-Incident | v5.12 فقط fstype را چک می‌کرد (tmpfs/ramfs قابل‌قبول؛ غیر از آن فقط با YK_TMP_ALLOW_DISK=1)؛ ولی **swap روی tmpfs** یعنی صفحات plaintext ممکن است روی دیسک بریزند؛ و دیسک رمزنگاری‌شده (LUKS/fscrypt/dm-) اثبات‌نشدنی با findmnt نادیده می‌گرفت. v5.13: (الف) **swap detection**: اگر `/proc/swaps` خوانده نشود ⇒ warn و ثبت؛ اگر swap روشن و رمزنگاری‌اش اثبات نشود (`lsblk` بدون crypt) ⇒ warn اجباری + ثبت + **تأیید صریح شما**؛ اگر swap خاموش ⇒ بهترین حالت ولی هرگز «absolute non-persistence» ادعا نمی‌شود؛ (ب) **دیسک فقط اگر `findmnt SOURCE` شامل `crypt|luks|fscrypt|dm-` باشد** (یا YK_TMP_ALLOW_DISK=1 با تأیید)؛ (ج) «no secure-delete guarantees روی SSD/CoW/journaling/snapshots» — هرگز ادعا نمی‌شود؛ (د) اگر fstype/swap/encryption هیچ‌کدام اثبات نشد ⇒ Gate متوقف | FIXED IN DOCUMENT + NEEDS OWNER APPROVAL (تأیید ریسک tmpfs/swap/encryption) + NEEDS TEST IN T | T: TMP روی tmpfs+swap-on ⇒ warn؛ TMP روی ext4 بدون crypt ⇒ FATAL بدون YK_TMP_ALLOW_DISK=1 |

### ۳۲-۲) خطاهای runtime v5.12 که این نسخه می‌بندد (فهرست دقیق)
۱. Protocol A `make_side`/`GEN_DIR`/`TAG`/`DB_TARGET` هرگز تعریف نمی‌شدند ⇒ هر اجرای Protocol A FATAL — **بستن**: FIX 01 (اسکریپت کامل و خودبسنده بازنویسی شد).
۲. `chunk-hash DB_PROD` از `${DB_PROD:?…}` env خوانده می‌شد (در حالی که هیچ env قراردادش نبود) — **بستن**: FIX 01 (Prod ساخته می‌شود از PROD_REF ثابت).
۳. `PGOPTIONS` محیطی (از جمله جعل marker) به هر نشست psql می‌رسید — **بستن**: FIX 02 (unset + pg_db_role_setting مرجع اصلی + N50).
۴. `typacl` در ACL snapshot/replay/diff غایب بود — **بستن**: FIX 03 (لایهٔ typeacl + ز5c + Null-expansion).
۵. `ON FUNCTION` برای PROCEDURE (PG17 syntax error) و `regprocedure` search_path-dependent — **بستن**: FIX 03 (prokind + schema-qualified qualified signature).
۶. owner tupleها blindly حذف می‌شدند (مالک حق revoke دارد) — **بستن**: FIX 03 (is_owner_tuple ستون گزارشی؛ در snapshot/diff ثبت).
۷. grant-option differential در join key بود — **بستن**: FIX 03 (key بدون is_grantable؛ محور مستقل f→t/t→f).
۸. C2 کاتالوگ `pg_opfamily`/`pg_statistic_ext`/`pg_ts_*`/`pg_transform`/cast/language/domain-base/multirange را نمی‌دید — **بستن**: FIX 04 (موجودی کامل + fixtureها).
۹. `octet_length(convert_to(rt,'UTF8'))` در هیچ‌جا نبود؛ طول text فارسی با `octet_length` ساده هم کمتر از واقعیت می‌شد — **بستن**: FIX 05 (همه‌جا octet_length(convert_to(...))).
۱۰. گیت Repo با `REPO_ROOT` تهی هر مسیر مطلقی را Containment-Fail می‌کرد — **بستن**: FIX 06 (containment فقط با REPO_ROOT غیرتهی).
۱۱. Manifest parser روی raw line نبود (awk NF روی IFS-split) — **بستن**: FIX 07 (read -r RAW_LINE + N49).
۱۲. انتشار بدون fsync؛ probe second-failure نامشخص — **بستن**: FIX 08 (fsync block + probe EEXIST exactly + exit_map).
۱۳. فقط pg_restore شکست = TAINTED؛ شکست extension/marker = silent — **بستن**: FIX 09 (mark_destination_tainted فراگیر).
۱۴. tmpfs+swap روشن و دیسک رمزنگاری اثبات نشده — **بستن**: FIX 10 (swap detection + LUKS/fscrypt/dm- findmnt + Owner Approval).

### ۳۲-۳) آنچه عمداً تغییر نکرد (قاعدهٔ hard constraint)
- قرارداد API شصت‌ویک‌اکشنی: صفر rename/حذف/ادغام/تغییر رفتار؛ پیوست الف/ب بدون تغییر معنایی.
- Triggerهای موجودی: بدون تأیید کتبی مالک تغییر نمی‌کنند؛ این سند مجوز هیچ‌کدام نیست.
- صفر DROP/UPDATE/DELETE روی Production — مگر استثنای صریح M4-A-EXC (FIX 27 نسخهٔ قبلی)؛ این سند هیچ استثنای ضمنی ندارد.
- ترتیب گیت‌ها §۱/§۱۵/§۱۷ — دقیقاً حفظ شد؛ هیچ گیتی حذف/ادغام/تکرار نشد.
- هیچ‌یک از FIXهای این چرخه روی Prod/T/CI/Storage/Backup اجرا نشده‌اند؛ اعتبار فقط از Run واقعی در گیت‌ها می‌آید.
- سند v5.6–v5.12 و قبل‌تر دست‌نخورده‌اند (byte-identical؛ md5ها در §۲۹/§۳۲ ثبت شده‌اند).
- architecture: Vite + React + TypeScript + Supabase؛ Retail-only؛ هیچ وابستگی جدید runtime معرفی نشد.

### ۳۲-۴) یادآوری وضعیت‌های نهایی
هیچ گیتی سبز اعلام نمی‌شود؛ H1 همچنان `NEEDS OWNER APPROVAL + NEEDS TEST IN T` و de facto **Blocked** است؛ M4-A تا تصمیم صریح شما (گزینهٔ A: خروج M4-A از دامنهٔ این فاز، یا گزینهٔ B: گیت استثنای مستقل M4-A-EXC با Snapshot/Rollback/تأیید کتبی) خارج از دامنهٔ اجرایی باقی می‌ماند؛ M4-B مستقل باقی است؛ سند v5.13 خود «مجوز اجرا» نیست؛ **v5.12 رد اجرایی است و نباید اجرا شود. v5.13 تأیید v5.12 نیست.**

### ۳۲-۵) آنچه این نسخه اثبات نکرده است (صادقانه)
- هیچ‌کدام از اسکریپت‌ها/queryها/gateها روی هیچ سروری اجرا نشده‌اند؛ اعتبار فقط از Run واقعی در T می‌آید.
- `bash -n` روی بلاک‌های bash PASS است (اجرای واقعی) ولی این syntax-only است؛ runtime فقط برای permission arithmetic و arithmetic fixtureها واقعاً اجرا شد؛ هیچ integration test اجرا نشد.
- probe `renameat2` فقط در T روی مقصد دورریختنی معتبر است؛ هیچ فایل‌سیستمی در این محیط برای backup واقعاً منتشر نشد.
- هیچ DB سرور/fixtures/roles ساخته/وصل/آزمایش نشد؛ schema گام‌های ACL/Attribution/ACL-diff از سند استخراج و ایستایی مرور شد، نه از سرور.
- هیچ Secret خوانده/چاپ/درخواست نشد؛ PGPASSFILE/SSL_ROOTCERT فقط به‌عنوان ورودی مستند شدند.
- md5 این فایل در پاسخ تحویل گزارش می‌شود (فایل پس از هر ویرایش تغییر می‌کند).
- شمارش بلاک‌های نهایی این فایل (در freeze): در پاسخ تحویل ثبت می‌شود.

### ۳۲-۶) وضعیت نهایی هر گیت (v5.13؛ بدون تغییر نسبت به v5.12 — هیچ اجرایی انجام نشده)
| گیت | وضعیت v5.13 | نکته |
|---|---|---|
| SEC-ROT | **BLOCKED — NEEDS OWNER APPROVAL** | چرخش Credentialها هرگز بدون مجوز صریح شما انجام نمی‌شود |
| H1 Backup/Restore | **BLOCKED** | v5.13 فقط اصلاح مستندات است؛ هیچ Backup/Restore اجرا نشده؛ N1–N50 در T باید سبز شوند |
| Pre-M3 / Post-M3 | **BLOCKED** | وابسته به H1 |
| M1/M2/M3 | **BLOCKED** | وابسته به H1/Pre-M3 |
| M4 (A/B) | **BLOCKED** | M4-A فقط با M4-A-EXC صریح؛ M4-B مستقل |
| R0 / T0 / D1 | **BLOCKED** | وابسته به GATEs فوق |
| Production | **NOT AUTHORIZED** | هرگز |
| Storage / CI / Git / GitHub | **NOT AUTHORIZED** | هرگز این فاز |

### ۳۲-۷) NEEDS OWNER APPROVAL — آیتم‌های صریح (برای تصمیم مستقل شما)
۱. **v5.13 approval (document-only):** تأیید می‌کنید این نسخه (با md5 ثبت‌شده در پاسخ تحویل) فقط «سند تحویل‌شده برای بازبینی» است و به‌هیچ‌عنوان مجوز Backup/Restore/M4/Prod نیست؟
۲. **M4-A strategy:** گزینهٔ A (خروج M4-A از این فاز) یا گزینهٔ B (گیت M4-A-EXC با Snapshot+Rollback+تأیید کتبی)؟
۳. **ACL Full Fidelity claim:** با ۷ لایه (relacl/attacl/proacl/nspacl/defacl_global/defacl_schema/**typeacl**) و ۸ شرط گام ۱۰ موافق‌اید؟ اگر در T روشن شود کاتالوگ مخفی نوع دیگری موجود است، Full Fidelity به آن گسترش داده می‌شود یا به‌صورت صریح «partial» ثبت می‌گردد؟
۴. **tmpfs/swap/encryption:** اگر T نشان دهد swap روی مقصد T روشن است و رمزنگاری آن اثبات نمی‌شود، دائمی از tmpfs استفاده می‌کنید یا YK_TMP_ALLOW_DISK=1 + دیسک رمزشده؟ (تا پیش از این تصمیم اجرای H1 متوقف می‌ماند.)
۵. **Restore مقصد FAILED/TAINTED:** اگر در T یک destination آلوده شود، تصمیم مستقل مالک برای پاک‌سازی (مثلاً `DROP DATABASE` از maintenance DB) لازم است — تأیید می‌کنید هیچ drop خودکار انجام نمی‌شود؟
۶. **Protocol A vs Protocol B:** پس از T می‌توانید تصمیم بگیرید کدام Protocol در محیط شما پایدارتر است (Protocol A فقط در T قابل‌اتکاست؛ در Prod فقط Protocol B با attribution مشاهده‌ای مجاز است).

### ۳۲-۸) NEEDS TEST IN T — فهرست صریح (هیچ‌کدام اجرا نشده‌اند)
- **Protocol A self-contained run** (bash protocol_a.sh روی fixture دورریختنی؛ environment با PGOPTIONS جعلی ⇒ گیت باید FATAL شود).
- **ACL ۷ لایه روی fixture** (relacl/attacl/proacl/nspacl/defacl_global/defacl_schema/typeacl؛ از جمله `CREATE DOMAIN` و `CREATE TYPE enum` و GRANT USAGE).
- **ACL GRANT OPTION differential** (grant-option از f→t و t→f؛ REVOKE GRANT OPTION FOR).
- **ACL owner revoke** (owner روی شیء خودش privilege را revoke کند؛ diff باید آن را ببیند).
- **C2 fresh-destination full catalog** (pg_trgm در public ⇒ Block؛ CREATE TYPE enum/CREATE DOMAIN در public ⇒ Block).
- **Manifest fixture سه‌گانهٔ N49** (Trailing TAB / Double TAB / Empty field).
- **Byte-accounting fixture غیراSCII** (جدول با متن فارسی؛ octet_length(convert_to()) باید عدد صحیح بدهد؛ RSS با /usr/bin/time -v).
- **Durability fsync** روی مقصد T (از جمله filesystem شبکه‌ای/overlay ⇒ FATAL اگر fsync نپذیرد).
- **FAILED/TAINTED هر ۶ نقطه** (createdb, marker, CREATE EXTENSION, pg_restore --list, pg_restore, post-restore validation).
- **tmpfs+swap/encryption decision fixture** (xattr/findmnt/lsblk روی T).
- **N48/N50 همگام‌سازی** با ACL revoke/PGOPTIONS fake marker.

### ۳۲-۹) NEEDS STATIC VALIDATION (این خودِ QC است؛ صادقانه)
- `bash -n` روی همهٔ بلوک‌های bash (اجرای واقعی؛ syntax-only) — نتیجه در §۲۸/پاسخ تحویل.
- `python3 -c "compileall"`-esque check روی embedded python3 blocks (renameat2 wrapper, fsync block, decrypt hash block).
- md5 تمام اسناد قبلی (v5.6–v5.12) باید با مقادیر ثبت‌شده در §۲۹ یکی باشند.
- `grep`/structural: صفر `${DB_TARGET}`/`${GEN_DIR}` بدون تعریف در همان بلوک؛ صفر `${DB_PROD:?`/`${DB_DRILL:?` بدون تعریف؛ صفر `ON FUNCTION` بلافاصله پس از `prokind ... 'p'` (codegen-rule inspection)؛ صفر `pg_column_size` در باقی‌مانده‌های ادعا‌شدهٔ FIX 05؛ صفر خطی با literal `/tmp` خارج از استثناهای مستند؛ صفر mix مرجع به v5.9+ در محتوای v5.13.
- markdown-lint-esque: heading تکراری صفر؛ fence تطابق زوج؛ backtick خارج از کد صفر.

### ۳۲-۱۰) Remaining Blockers (بدون تصمیم/تست شما هیچ‌کدام باز نمی‌شوند)
۱. **H1** — Backup/Restore واقعی T (N1–N50 + C2-full-catalog + Protocol A/B) — de facto Blocked.
۲. **SEC-ROT** — چرخش Credentialها — Blocked تا مجوز صریح شما.
۳. **M4-A** — مسیر مجوز ندارد (M4-A-EXC pending).
۴. **ACL Full Fidelity** — نیاز به ۷ لایهٔ سبز در T دارد؛ تا آن زمان فقط «Partial (expected ACL)» ممکن است.
۵. **Protocol A روی Prod** — هرگز بدون تأیید شما؛ و حتی در T فقط eligible است.
۶. **Prod execution** — هرگز در این فاز.

## ۳۳) پیوست نهایی v5.14 — جدول کامل مقایسهٔ v5.13 → v5.14 (FIX 01–09) و یادآوری وضعیت‌های نهایی
> **بازسنجی صریح v5.15:** این بخش تاریخچهٔ v5.14 را ثبت می‌کند و دست‌نخورده حفظ شد؛ برای کد v5.15 معتبر نیست. وضعیت v5.15 در §۳۴ (۳۴-۱ جدول FIX 01–07، ۳۴-۲ changelog، ۳۴-۳ static validation، ۳۴-۴ تا ۳۴-۸ blocked/owner/T) تکرار شده است. هیچ claim این بخش برای v5.15 ادعا نمی‌شود؛ H1 همچنان BLOCKED است.

**هدف:** جدول «v5.13 → v5.14». v5.14 **هیچ معماری یا roadmap جدیدی ندارد**؛ هر ردیف فقط دفکت باقی‌ماندهٔ گزارش‌شده در ممیزی مستقل v5.13 (Verdict: پیشرفت واقعی؛ **اجرا-ready نیست؛ H1 همچنان Blocked**) را می‌بندد. هیچ ردیف این بخش تأیید/اجرای هیچ گیتی نیست. وضعیت‌ها فقط از مجموعه: `FIXED IN DOCUMENT` / `NEEDS STATIC VALIDATION` / `NEEDS TEST IN T` / `NEEDS OWNER APPROVAL` / `BLOCKED` / `NOT RUN`. سند v5.13 (md5 `335291d72811dcc04a1bf930d6f1e34b`؛ ۵۴۶,۲۲۸ بایت) دست‌نخورده باقی ماند؛ v5.6–v5.12 هم دست‌نخورده‌اند؛ v5.14 مشتق مستقیم از v5.13 است؛ ترتیب گیت‌ها (§۱/§۱۵/§۱۷) تغییر نکرد؛ قرارداد ۶۱ اکشن و Triggerهای موجودی دست‌نخورده‌اند؛ Retail-only باقی ماند؛ Vite+React+TS+Supabase بدون تغییر؛ **v5.13 رد اجرایی است و H1 Blocked باقی می‌ماند؛ این سند تأیید v5.13 نیست و خودش هم تأیید v5.14 نیست؛ H1 همچنان BLOCKED است.**

### ۳۳-۱) جدول FIX 01–09 (ممیزی‌پذیر؛ هر ردیف = یک اصلاح)

| FIX | موضوع | یافتهٔ ممیزی (ریشه) | تغییر در v5.14 | وضعیت | تست |
|---|---|---|---|---|---|
| FIX 01 | **Swap/TMP fail-closed یکسان Backup≡Restore** | awk ستون سوم `/proc/swaps` را می‌شمرد (ستون واقعی `Type` ستون **دوم** است) ⇒ همیشه «swap نمی‌شود»؛ Backup با warn-only ادامه می‌داد؛ `lsblk` صرفاً وجود *هر* crypt را «اثبات رمزنگاری swap» فرض می‌کرد؛ Restore اصلاً چک نداشت | تابع واحد `swap_policy_check()` (fail-closed، return 90/91) در هر دو مسیر قرار داده شد؛ Header واقعی (`Filename Type Size Used Priority`) اجباری؛ parse fail ⇒ متوقف؛ رمزنگاری **دقیقاً همان دستگاه/فایل swap** بررسی می‌شود (نه هر crypt سیستم)؛ فایل swap با `findmnt SOURCE` سنجیده می‌شود؛ روشنِ swap بدون اثبات ⇒ Gate متوقف مگر `YK_TMP_ALLOW_SWAP=1` صریح مالک؛ متن policy در Backup و Restore **حرف‌به‌حرف یکسان** (sha256 هر دو بلاک یکسان — §۲۸-ج V7-14) | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T + NEEDS OWNER APPROVAL | N52 (۴ fixture)؛ §۲۲؛ Backup≡Restore grep parity |
| FIX 02 | **libpq allowlist کامل** | فقط ۴ متغیر unset می‌شدند؛ `PGHOSTADDR`/`PGHOST`/`PGPORT`/… می‌توانستند مقصد اتصال لوکال را منحرف کنند؛ conninfo بدون `hostaddr` صریح | فهرست کامل variables libpq kill می‌شود (allowlist: فقط `PGPASSFILE` احراز هویت + `SSL_ROOTCERT` خود_پلن)؛ **همهٔ ۱۳ conninfo لوکال اکنون `hostaddr=127.0.0.1` صریح دارند**؛ N50 اکنون PGOPTIONS **و** PGHOSTADDR را جعل می‌کند؛ N51 (tunnel/port-forward) افزوده شد؛ جدول «منابع اعتبارسنجی libpq» (§۲.۳-ج) به‌روز؛ §۲.۳-ح prose به‌روز | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T | N50 (PGOPTIONS+PGHOSTADDR جعلی)، N51 |
| FIX 03 | **هویت Local پیش از اولین Mutation** | marker پسا-`createdb` توسط همان اسکریپت نوشته و همان‌جا «تأیید» می‌شد (self-referential)؛ portcheck بعد از Mutation بود؛ loopback به‌تنهایی هویت نیست | **گیت L0-ب پیش از L1/createdb**: `pg_control_system().system_identifier` (PG 17) با مرجع **ثبت‌شدهٔ مالک از روی همان ماشین** (`YK_LOCAL_SYSTEM_ID`؛ ۱۸–۲۱ رقم) خواندنی شد؛ تطابق `port` و `server_version_num`; mismatch ⇒ توقف با **صفر Mutation**؛ `LOCAL_INSTANCE_ID` اکنون صرفاً برچسب گزارش است (مرجع اعتماد نیست)؛ Local Mode اگر هویت مستقل اثبات نشود ⇒ اصلاً Mutation شروع نمی‌شود | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T + NEEDS OWNER APPROVAL | N51؛ fixture T (tunnel) |
| FIX 04 | **Global state machine FAILED/TAINTED** | latch فقط در call-siteهای دستی بود؛ فایل marker با timestamp دوم و TMPDIR انتخابی + `|| true`؛ هرگز «recorded» نمی‌توانست با write fail اعلام شود؛ `pg_restore --list` شکست بعد از ساخت مقصد بدون TAINTED رها می‌شد | `MUTATION_LATCH/RESTORE_COMPLETE/TAINTED_RECORDED` تعریف شد؛ `mutation_begin()` idempotent؛ `mark_destination_tainted()`: `noclobber`+`umask 077`+نام PID-یکتا+بررسی `-L`+هیچ `|| true`+فایل فقط زیر `TMP_REAL/YK_TMPDIR` (هرگز `/tmp` خاموش)؛ **EXIT-trap سراسری `cleanup_and_taint_on_exit`**: هر exit≠۰ با latch=1 و RESTORE_COMPLETE≠1 ⇒ mark (پوشش کامل شامل خطاهای غیرمنتظره)؛ call-siteهای صریح: createdb، post-createdb catalog read، gate-F port/marker/STORE_MARK/in_recovery/vnum/suser/dbname، gate-C canary، gate-C2 fresh-attestation، plaintext hash mismatch، pg_restore --list، CREATE EXTENSION، pg_restore، post-restore خالی؛ هیچ DROP/cleanup/retry خودکار؛ marker هرگز «ثبت‌شده» چاپ نمی‌کند مگر write واقعاً موفق باشد | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T + NEEDS OWNER APPROVAL | N4b/N6/N57/N58/N59؛ EXIT-trap coverage |
| FIX 05 | **ACL — Schema یکپارچهٔ ۷ لایه** | relacl snapshot ۶ ستون (با `is_owner_tuple`) ولی TEMP TABLE پنج ستون ⇒ `\copy` در runtime می‌شکست؛ `is_grantable` در join key بود (تناقض با v5.13)؛ prokind پراکنده؛ object_key تابع بدون `quote_ident(proname)`؛ defacl بدون quote روی namespace | جدول قطعی «v5.14 FIX 05» (همین سند): فرمت ledger tuple v1 یکسان در Query/TSV/TEMP TABLE/\copy/Diff/post-diff؛ ستون‌ها `(object_key, grantee, grantor, priv, is_grantable, is_owner_tuple)` (+ `prokind` انتهای proacl=۷ ستون)؛ **کلید Diff = `(object_key, grantee, priv)` در تمام diffها**؛ `is_grantable` محور مستقل با `bool_or`؛ `grantor` خارج از کلید؛ multi-grantor: `array_agg(DISTINCT grantor ORDER BY grantor)` + انتخاب قطعی failing-closed؛ همهٔ نام‌ها `quote_ident` schema-qualified (`proname` هم اکنون quote می‌شود؛ defacl `quote_ident(nspname)`)؛ `is_owner_tuple` در هر ۷ لایه حضور دارد (report-only)؛ چک width مکانیکی `awk NF!=6`/`NF!=7` پیش از \copy | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T + NEEDS OWNER APPROVAL | N60 + گام‌های ۱/۳/۵؛ width check در T |
| FIX 06 | **Protocol A — parse قطعی + سقف سخت ۱ MiB + fallback واقعی B** | `snap_*.txt` هرگز parse نمی‌شد (fallback فقط کامنت)؛ stats و snapshot در دو نشست جدا ⇒ drift cap را بی‌اعتبار می‌کرد؛ chunk_bytes>1 MiB هیچ کجا FATAL نمی‌داد؛ پاک‌سازی ممکن wildcard بود | `[SECTION:maxrow]` داخل همان تراکنش snapshot؛ اجرای psql با `-At -F $'\t'`؛ validation کامل: دقیقاً ۵ section × ۱ + COMMIT × ۱ + wal NF==2 + counts عددی + `maxrow ≤ recorded` drift check + **`chunk_bytes ≤ 1048576`** به‌جز استثنای `oversize=1 && n_rows==1`؛ `fail_a()` ⇒ artifact `yehja_snapshot_mode.<TAG>.txt` (در `YK_TMPDIR`) + حذف فقط دو مسیر صریح همان اجرا + `exit 4`؛ شکست psql ⇒ همان مسیر؛ خروجی H1 با `snapshot_mode=A|B` صریح + timestamp؛ fallback به Protocol B تعریفِ مستند است (خروج ۴ + artifact + «snapshot_mode=B» در H1؛ هیچ fallback خودکار درون‌اسکریپتی ادعا نمی‌شود — پس از خروج ۴، Protocol B مطابق §۲.۴-ح اجرا می‌گردد؛ تصمیم مالک در §۳۳-۵/§۲۳) | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T + NEEDS OWNER APPROVAL | N53/N54/N55/N56 |
| FIX 07 | **Restore-path manifest parser خط خام** | Restore از `IFS=$'\t' read` + اثبات «ستون‌ها==۳» با بازسازی `printf '%s' name\tfsize\tfhash` استفاده می‌کرد (همهٔ contradictionها پنهان می‌شدند) | Restore `validate_package()` با **همان Parser خام Backup (RAW_LINE)** جایگزین شد — Backup≡Restore؛ leading/trailing/double TAB, >2 TAB, فیلد خالی, `#` skip, regex checks؛ هیچ reconstruction-based اثبات باقی نماند؛ `authenticity` همچنان به `EXPECTED_MANIFEST_SHA256` بیرون از بسته bound است | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T | N49 هر دو مسیر |
| FIX 08 | **C2 cast هر دو انتها + fsync شکست ⇒ قرنطینه** | cast query فقط `castsource` را چک می‌کرد ⇒ cast از pg_catalog→public رد می‌شد؛ شکست fsync بسته را بی‌علامت رها می‌کرد؛ بدون تفکیک «fsync syscall success» با «provider-level durability guarantee» | C2: هر دو `cast_source` و `cast_target` queries اضافه شد؛ «complete» فقط در همین فهرست صریح معتبر است (claim صریح)؛ شکست fsync ⇒ نشانگر `.yehja-quarantine-fsync` داخل **همان بستهٔ این اجرا** نوشته می‌شود ⇒ بسته اکنون ۷ عضو دارد ⇒ هر اعتبارسنجی بعدی شکست می‌خورد ⇒ هیچ‌گاه Complete اعلام نمی‌شود؛ H1: `durability_status=quarantine`؛ «fsync syscall success ≠ provider-level durability guarantee» به‌عنوان محدودیت واقعی filesystem (NFS/CIFS/overlay/شبکه) ثبت می‌شود؛ Provider barrier semantics تصمیم مالک | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T + NEEDS OWNER APPROVAL | N57 |
| FIX 09 | **QC/regression matrix واقعی + honest counts** | QC v5.13 «۳ heredoc» گزارش کرد ولی فایل ۲ heredoc داشت؛ هیچ swap-parity/TAINTED-path/ACL-column/Protocol-A-parse/manifest-parity mechanical check نبود | §۲۸-ج (همین سند): استخراج واقعی بلوک‌ها (bash=10، sql=31، جمع=۴۱)، `bash -n` روی **همهٔ** ۱۰ بلوک (اجرای واقعی — ۱۰/۱۰ PASS)، `compile()` روی **همهٔ** heredocهای python (۲/۲؛ renameat2 + fsync)، fence شمارش (زوج)، backtick خارج از fence صفر، heading duplication (۴ جفت = تعمدی Backup≡Restore)، sha256 policy blocks برابر، grepها برای تمام FIXهای ۰۱–۰۸ (شمارنده‌های V7-14…V16-14)؛ هیچ Un-run test PASS نشد | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION | §۲۸-ج؛ این سند |

### ۳۳-۲) Changelog دقیق v5.13 → v5.14 (فقط آنچه تغییر کرد)
۱. **Header/عنوان/نسخه**: v5.13 → v5.14؛ **Source of Truth** به `PHASE_01_PLAN_v5.13.md` (md5 `335291d72811dcc04a1bf930d6f1e34b`؛ ۵۴۶,۲۲۸ بایت) تغییر کرد؛ یادداشت بازیابی سند v5.14 در صدر افزوده شد.
۲. **§۲.۲/§۲.۳ (restore) — سیاست TMP/Swap**: تابع یکپارچه `swap_policy_check()` (fail-closed با `/proc/swaps` header+parse+per-device encryption + `YK_TMP_ALLOW_SWAP=1`) جایگزین شد؛ متون Backup و Restore حرف‌به‌حرف یکسان (sha256 برابر)؛ یافتهٔ ممیزی (awk ستون سوم) حذف شد؛ `lsblk` دیگر «وجود هر crypt» را به‌عنوان اثبات swap قبول نمی‌کند.
۳. **libpq sanitization (FIX 02)**: هر `unset` اکنون کل متغیرهای libpq را می‌کُشد؛ **PGHOSTADDR** در allowlist نیست؛ همهٔ conninfoهای لوکال `hostaddr=127.0.0.1` صریح گرفتند؛ جدول libpq (§۲.۳-ج) و prose (§۲.۳-ح) هماهنگ شدند؛ N50 بسط یافت؛ N51 افزوده شد.
۴. **مسیر Local (FIX 03)**: گیت L0 به دو بخش بازنویسی شد — L0 (برچسب) **و** L0-ب (پیش از هر Mutation؛ `system_identifier` + `port` + `vnum`)؛ `createdb` اکنون با `if ! createdb; then MUTATION_LATCH=1 …` محافظت می‌شود (set -e دیگر شکست را قبل از TAINTED نمی‌بلعد)؛ گیت L1 اکنون «read-only؛ پیش از Mutation» نام‌گذاری شد.
۵. **state machine سراسری (FIX 04)**: `MUTATION_LATCH/RESTORE_COMPLETE/TAINTED_RECORDED` + `mutation_begin()` idempotent + `cleanup_and_taint_on_exit()` EXIT-trap + marker hardened (`noclobber`/`umask 077`/PID-نام/`-L` رد/فقط زیر `TMP_REAL`/`YK_TMPDIR`)؛ تمام call-siteهای شکست پس از latch اکنون mark می‌زنند (createdb/catalog/gate-F (port/marker/STORE_MARK/in_recovery/vnum/suser/dbname)/gate-C canary/gate-C2/plaintext/TOC/extension/pg_restore/post-restore/EXIT-trap)؛ هیچ `|| true` روی مسیر marker نیست.
۶. **ACL (FIX 05)**: بلاک «v5.14 FIX 05 — Schema یک‌پارچهٔ ۷ لایه» افزوده شد (جدول کامل ۷ لایه با ستون‌ها/تعداد/TEMP TABLE/key/abs مستقل)؛ الگوی relacl بازنویسی شد (`quote_ident(nspname)`، `AS grantee/grantor/priv`، `implicit` برای grantor مصنوعی); object_key proacl با `quote_ident(proname)`؛ defacl با `quote_ident(nspname)` در object_key؛ synthetic tuples به فرمت ۶/۷ ستونی ارتقا یافتند؛ `_tgt_proacl` ۷ ستون؛ عبارت‌های stale key=(object_key, grantee, priv, is_grantable) حذف؛ «per-column width check» الزامی شد؛ `gen_post/diff` stale comment ثابت شد؛ bulletهای گزارش/null-expansion همگام شدند.
۷. **Protocol A (FIX 06)**: `[SECTION:maxrow]` داخل همان تراکنش افزوده شد؛ psql با `-At -F $'\t'`؛ validation کامل بعد از اجرا (snapshot + cap + drift + sections + wal + counts عددی)؛ `fail_a()` + `H1_SNAP_LOG()` + artifact `yehja_snapshot_mode.<TAG>.txt`؛ `psql` failure ⇒ همان path؛ fallback به Protocol B تعریف و مستند شد (خروج ۴ + artifact + snapshot_mode=B؛ بدون fallback خودکار درون‌اسکریپتی)؛ پاک‌سازی فقط مسیرهای صریح (`snap`, `snapshot_all.sql`) — هیچ wildcard؛ بند «snapshot سازگار فقط در Protocol A ممکن است» دست‌نخورده ماند.
۸. **Manifest (FIX 07)**: Restore `validate_package()` با Parser خام Backup بازنویسی شد (backup≡restore)؛ بخش ۶ (size/hash) هم در Backup و هم در Restore اکنون Parser خام است؛ هیچ «reconstruction-based» proof باقی نماند؛ `authenticity` بیرون-بسبه روی `EXPECTED_MANIFEST_SHA256` bound ماند.
۹. **C2 (FIX 08)**: query cast به دو بخش `cast_source`/`cast_target` تقسیم شد؛ prose «موجودی کامل کاتالوگ» بازنویسی شد («کامل» فقط در همین فهرست صریح PG17 معتبر است).
۱۰. **Durability (FIX 08)**: بلوک fsync اکنون در شکست نشانگر `.yehja-quarantine-fsync` می‌نویسد و H1 را `durability_status=quarantine` ثبت می‌کند؛ عنوان صریح «fsync syscall success ≠ provider-level durability guarantee»؛ comment (۷) افزوده شد؛ (۵) post-publish hash re-verify همچنان اجباری است.
۱۱. **v5.13 debt paydown**: (الف) `§۲.۴-ح` attribution prose: تعریف `${DB_TARGET}`/`${GEN_DIR}` صریح شد (هر دو از بلاک خودبسنده می‌آیند؛ هرگز env)؛ (ب) `PGPASSWORD2` در سند وجود ندارد — هرگز وجود نداشته (grep-verified)؛ (ج) md5 placeholder «(در زمان تحویل — پاسخ تحویل)» برای v5.12/v5.13 در §۲۹ با مقادیر واقعی جایگزین شد (`e9a6436e…`؛ `335291d7…`)؛ v5.14 row افزوده شد.
۱۲. **Tests (N)**: N50 بسط یافت (PGOPTIONS+PGHOSTADDR)؛ **N51–N60** افزوده شد (tunnel؛ swap LUKS/allow/header؛ Protocol A drift/cap/truncated/interrupt؛ fsync quarantine؛ TAINTED marker symlink؛ pg_restore --list شکست⇒TAINTED؛ ACL TSV width)؛ §۲۲ بسط یافت (fixtures v5.14)؛ §۲۳ بسط یافت (۷ تصمیم جدید مالک — از جمله `YK_LOCAL_SYSTEM_ID` و `YK_TMP_ALLOW_SWAP` و durability filesystem T)؛ §۲۲/§۲۳/§۲۴/§۲۵/§۲۶ headerهای «برای v5.14: §۳۳-x» گرفتند.
۱۳. **§۲۸-ج** (QC v5.14 — گزارش مکانیکی صادقانه) افزوده شد؛ **§۳۳** (همین بخش) افزوده شد؛ §۲۹ (تاریخچه) به‌روزرسانی شد؛ V15 md5 list تکمیل شد.
۱۴. **حذف نشد**: هیچ اصلاح/سندی از v5.13 و قبل‌تر حذف/خاموش/بازنویسی نشد؛ هیچ گیت/ترتیب/roadmap/۶۱-اکشن/Retail/Vite/Trigger تغییری نکرد؛ هیچ اتصال Prod/T/CI/Storage/Git انجام نشد؛ هیچ secret خوانده/چاپ/درخواست نشد.

### ۳۳-۳) NEEDS TEST IN T — جدول تست‌های فقط-T (FIX id → تست‌ها)
| FIX | تست‌های T (هرگز Prod؛ هیچ‌کدام اجرا نشده‌اند) |
|---|---|
| FIX 01 | N52 (swap روی partition عادی⇒Gate stop؛ swap روی LUKS⇒PASS+H1؛ `YK_TMP_ALLOW_SWAP=1`⇒PASS فقط با تأیید؛ Header جعلی⇒۹۱؛ unreadable⇒۹۱؛ **Backup≡Restore policy grep/sha256 parity**) |
| FIX 02 | N50 (PGOPTIONS+PGHOSTADDR جعلی⇒FATAL)؛ N51 (socat/ssh tunnel⇒L0-ب FATAL) |
| FIX 03 | fixture tunnel/port-forward؛ identity mismatch ⇒ صفر Mutation؛ گیت L1 count=0 (pre-mutation) |
| FIX 04 | N57 (fsync⇒quarantine؛ ۷ عضو⇒اعتبارسنجی شکست)؛ N58 (marker symlink⇒FATAL هرگز «recorded»)؛ N59 (pg_restore --list شکست بعد از createdb⇒TAINTED هر دو مسیر)؛ fixture شکست CREATE EXTENSION |
| FIX 05 | N60 (NF≠۶/۷⇒FATAL پیش از \copy؛ prokind غایب؛ is_owner_tuple غایب در هر لایه)؛ ۳ fixture ACL عمومی توزیع‌های v5.13 (unchanged) |
| FIX 06 | N53 (stats→snapshot drift)، N54 (chunk>1 MiB)، N55 (truncated wal/COMMIT)، N56 (psql SIGKILL)؛ Protocol A→B fallback در run کامل T؛ RSS اوج psql با `/usr/bin/time -v` |
| FIX 07 | N49 هر دو مسیر Z.Backup و Z.Restore (trailing TAB/double TAB/empty field/fake header/extra record) |
| FIX 08 | N57؛ cast fixture (CREATE CAST FROM pg_catalog TYPE TO public TYPE ⇒ C2 باید ببیند)؛ شبکه‌ای/overlay fsync |
| FIX 09 | بازاجرای §۲۸-ج پس از هر ویرایش؛ md5/sha256 نهایی در پاسخ تحویل |

### ۳۳-۴) NEEDS STATIC VALIDATION (این QC خودش است؛ صادقانه)
- `bash -n` روی ۱۰/۱۰ بلوک bash (اجرای واقعی در §۲۸-ج؛ syntax-only).
- `compile()` روی ۲/۲ heredoc python (renameat2 wrapper؛ fsync block).
- grep/structural: swap parity (sha256 یکسان)؛ allowlist libpq همه‌جا؛ **PGHOSTADDR در هیچ conninfo واقعی** (تنها 1 mention غیر unset — در prose «libpq به‌طور خودکار PGOPTIONS/PGHOSTADDR ... را می‌فرستد» که توثیق خطر است نه اتصال)؛ zero `(object_key, grantee, priv, is_grantable)` در کد زنده (۲ occurrence فقط در همین §۳۳ به‌عنوان الگوی «حذف‌شده» توثیق شده‌اند)؛ zero placeholders «(در زمان تحویل)» باقی‌مانده برای v5.12/v5.13؛ heading تکراری صفر (fence-aware)؛ fence زوج (۸۸)؛ odd backtick صفرِ واقعی؛ `__cfg__ version=5.19` در دو site؛ `os.renameat2` صفر در کد زنده (فقط تاریخچه/توثیق ممنوعیت)؛ `0o022` صفر در کد زنده (فقط تاریخچه)؛ «test ! -s» صفر در کد زنده (فقط تاریخچه).
- md5 اسناد v5.6–v5.13 با §۲۹ (v5.12 `e9a6436ea314a4795f3278aabc16030c`؛ v5.13 `335291d72811dcc04a1bf930d6f1e34b`).

### ۳۳-۵) NEEDS OWNER APPROVAL (بدون تأیید صریح شما هیچ‌کدام باز نمی‌شوند)
۱. **تأیید v5.14 (document-only)** — این سند مجوز هیچ اجرایی نیست.
۲. **ثبت `YK_LOCAL_SYSTEM_ID`** — پیش‌ثبت `system_identifier` از روی ماشین مقصد دورریختنی.
۳. **تصمیم سیاست swap** (tmpfs+swap-off / LUKS-swap / `YK_TMP_ALLOW_SWAP=1`).
۴. **سطح durability filesystem T** (ext4/xfs/btrfs/UPS مقابل overlay/شبکه؛ Full فقط با barrier اثبات‌شده).
۵. **تصمیم Tainted/قرنطینه** (fsync fail یا هر TAINTED — حذف/رها با تأیید شما).
۶. **Protocol A vs B** در صورت شکست A (Protocol B observed-not-proven).
۷. **۶۱ API Actions semantics** بدون تغییر؛ **M4-A/M4-A-EXC**؛ **ACL Full**؛ **SEC-ROT**؛ **v5.14 approval**.
**هیچ‌کدام از این‌ها این سند را به مجوز اجرا تبدیل نمی‌کند.**

### ۳۳-۶) موارد Blocked (روشن؛ بدون تأیید شما هیچ‌کدام باز نمی‌شوند)
۱. **H1** — Backup/Restore واقعی T (N1–N60 + C2 catalog + Protocol A/B) — Blocked.
۲. **SEC-ROT** — چرخش Credentialها — Blocked تا مجوز صریح.
۳. **M4-A** — بدون مسیر مجوز (M4-A-EXC pending).
۴. **ACL Full Fidelity** — نیاز به ۷ layer سبز در T؛ تا آن زمان فقط Partial.
۵. **Protocol A روی Prod** — هرگز بدون تأیید شما (حتی در T فقط eligible).
۶. **Prod execution** — هرگز در این فاز.
۷. **حذف مقصد Tainted/فساد بسته** — هرگز بدون تصمیم شما.
۸. **تصمیم filesystem شبکه‌ای/overlay** — بدون Provider barrier semantics، هیچ Full ادعا نمی‌شود.

### ۳۳-۷) NEEDS OWNER APPROVAL — زیرمجموعه‌های صریح برای این نسخه
(همان موارد §۲۳؛ فهرست کامل شامل ۷ آیتم جدید: تأیید v5.14؛ `YK_LOCAL_SYSTEM_ID`؛ swap policy؛ durability FS T؛ Tainted/قرنطینه؛ Protocol A/B؛ ممنوعیت Prod پابرجا).

### ۳۳-۸) NEEDS TEST IN T (فهرست صریح ممیزی‌محور؛ هیچ‌کدام اجرا نشده‌اند)
- **Protocol A کامل**: A-fail path (exit 4 + artifact؛ هر پنج fixture N53–N56)؛ RSS اوج psql؛ markerها parse؛ `snapshot_mode` در گزارش H1.
- **ACL ۷ لایه** (همان §۳۳-۳ و N60).
- ** Manifest fixture سه‌گانهٔ N49 در هر دو مسیر**.
- **Byte-accounting fixture غیراSCII** (فارسی؛ octet_length).
- **fsync شکست** (N57؛ شبکه‌ای/overlay).
- **FAILED/TAINTED** (هر نقطه incl. `pg_restore --list`؛ N58/N59).
- **tmpfs+swap/encryption fixtures** (N52).
- **Local tunnel fixture** (N51) + marker مفقود (N59).
- **C2 cast fixture** (هر دو انتها).
- **delta integral**: اجرای مجدد این سند با md5/sha256 نهایی (پاسخ تحویل).

### ۳۳-۹) Remaining Blockers / محدودیت‌های باقی‌مانده
۱. هیچ‌چیزی از v5.13 و قبل‌تر حذف/خاموش/بازنویسی نشد (همه دست‌نخورده؛ md5ها در §۲۹ ثبت‌اند).
۲. H1 همچنان Blocked است؛ این سند «تأیید اجرا» نیست و هرگز نخواهد بود تا: (الف) T با fixtureهای سبز کامل شود؛ (ب) شفافیت durability/swap/Tainted/system_identifier ثبت شود؛ (ج) تصمیم صریح مالک در §۳۳-۷/§۲۳ گرفته شود؛ (د) بازممیزی مستقل پس از T.
۳. محدودیت metadata پنجرهٔ Backup (authenticity تنها از `EXPECTED_MANIFEST_SHA256` بیرون-بسبه) مانند v5.13 باقی است — هیچ‌گاه «integrity داخلی = authenticity» ادعا نمی‌شود.
۴. Coverage کاتالوگ C2 «کامل» فقط در همان فهرست صریح PG17 معتبر است؛ اگر در T کاتالوگ مخفی دیگری شیء بسازد، claim صریحاً محدود می‌ماند.
۵. «fsync syscall success» هرگز «provider-level durability guarantee» نیست؛ ثبت دو مقدار جدا در H1 اجباری است.

### ۳۳-۱۰) محدودیت‌های باقی‌مانده (صریح؛ برای کامل‌بودن)
۱. Coverage کاتالوگ C2 «کامل» فقط در همان فهرست صریح PG17 معتبر است (هرگز پوشش نامحدود).
۲. «fsync syscall success» برابر «provider-level durability guarantee» نیست؛ H1 هر دو مقدار را جدا ثبت می‌کند.
۳. Authenticity همچنان فقط از `EXPECTED_MANIFEST_SHA256` بیرون-بسبه می‌آید؛ integrity داخلی هرگز authenticity نیست.
۴. Swap policy از v5.12 ارثی صادقانه باقی ماند (فقط اثبات رمزنگاری دقیق همان دستگاه/فایل swap).
۵. هیچ «ACL Full» هرگز بدون ۷ layer سبز در T ادعا نمی‌شود؛ تا آن زمان Partial است.

### ۳۳-۱۱) جمع‌بندی تحویل
این فایل (`PHASE_01_PLAN_v5.14.md`) یک منبع واحد مستقل است؛ هیچ ارجاع خارجی الزام‌آور برای درک آن وجود ندارد؛ تمام v5.6–v5.13 حفظ‌اند؛ فقط FIXهای باقی‌ماندهٔ ممیزی v5.13 بسته شدند؛ **H1 همچنان BLOCKED است؛ هیچ گیت/ترتیبی تغییر نکرده؛ قرارداد ۶۱ اکشن دست‌نخورده است.** md5/sha256 این فایل در پاسخ تحویل v5.14 گزارش می‌شوند (فایل پس از هر ویرایش تغییر می‌کند).

## ۳۴) پیوست نهایی v5.15 — جدول کامل مقایسهٔ v5.14 → v5.15 (FIX 01–07) و وضعیت‌های نهایی
> **بازسنجی صریح v5.16:** این بخش تاریخچهٔ v5.15 را ثبت می‌کند و برای تاریخچه حفظ شد؛ FIX 01/02/03 نسخهٔ v5.16 (header parsing، TMP disk proof، parity Backup≡Restore) در **§۳۵** اعمال شده‌اند. هیچ claim این بخش برای v5.16 ادعا نمی‌شود.


**هدف:** جدول «v5.14 → v5.15». v5.15 **هیچ معماری یا roadmap جدیدی ندارد**؛ هر ردیف فقط ایرادهای تأییدنشدهٔ ممیزی مستقل v5.14 را می‌بندد. هیچ ردیف این بخش تأیید/اجرای هیچ گیتی نیست. وضعیت‌ها فقط از مجموعه: `FIXED IN DOCUMENT` / `NEEDS STATIC VALIDATION` / `NEEDS TEST IN T` / `NEEDS OWNER APPROVAL` / `BLOCKED` / `NOT RUN`. سند v5.14 (md5 `45f6e71548d9768fe5f7997af2b47494`؛ ۶۳۲,۲۰۸ بایت؛ ۳,۷۲۰ خط) دست‌نخورده باقی ماند؛ v5.6–v5.13 هم دست‌نخورده‌اند؛ v5.15 مشتق مستقیم از v5.14 است؛ ترتیب گیت‌ها (§۱/§۱۵/§۱۷) تغییر نکرد؛ قرارداد ۶۱ اکشن و Triggerهای موجودی دست‌نخورده‌اند؛ Retail-only باقی ماند؛ Vite+React+TS+Supabase بدون تغییر؛ **v5.14 رد اجرایی است و H1 Blocked باقی می‌ماند؛ این سند تأیید v5.14 یا v5.15 نیست؛ H1 همچنان BLOCKED است.**

### ۳۴-۱) جدول FIX 01–07 (ممیزی‌پذیر؛ هر ردیف = یک ایراد تأییدنشدهٔ ممیزی v5.14)

| FIX | ممیزی (شدت) | یافتهٔ ممیزی (ریشه) | تغییر در v5.15 | وضعیت | تست |
|---|---|---|---|---|---|
| FIX 01 | **CRITICAL-01 + HIGH-05** | parser `awk 'NR>1 && NF>=5'` رکوردهای خراب را نادیده می‌گرفت ⇒ بدن `/proc/swaps` با ۱ سطر ناقص = صفرِ silent؛ Header فقط substring match می‌شد؛ بدن عددی‌بودن ارزیابی نمی‌شد؛ Backup≡Restore متن policy یکسان بود ولی منطق غلط | Header دقیقاً ۵ توکن/۵ ستون؛ بدن: هر record `NF==5` اجباری (کمتر/بیشتر ⇒ ۹۱)؛ Size/Used `^[0-9]+$`؛ Priority `^-?[0-9]+$`؛ Type ∈ (partition\|file\|multifile)؛ خط خالی body ⇒ ۹۱؛ متن policy در Backup≡Restore **حرف‌به‌حرف یکسان** (sha256 پارity — §۲۸-د V7-15/V16-15) | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T + NEEDS OWNER APPROVAL | N52 (هـ–و)، N61؛ sha256 parity |
| FIX 02 | **CRITICAL-01 (ادامه) + CRITICAL-02** | تشخیص رمزنگاری بر اساس `crypt|luks` substring روی نام دستگاه/mount بود؛ fscrypt صرف با نام mount قبول می‌شد؛ swapfile با backing اثبات‌نشده عبور می‌کرد؛ overlay/tmpfs/network باز هم path داشتند | partition ⇒ `lsblk -s -no TYPE` ancestry باید `crypt` داشته باشد (FSTYPE crypto_LUKS بررسی تکمیلی و گزارش می‌شود)؛ swapfile ⇒ `findmnt -no SOURCE,FSTYPE -T` شناسایی backing؛ **backing باید `/dev/*` با `crypt` در `lsblk -s` ancestry باشد**؛ tmpfs/overlay/network/none ⇒ ۹۰؛ fscrypt/نام/substring کافی نیست؛ `YK_TMP_ALLOW_SWAP=1` فقط پذیرش صریح مالک | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T + NEEDS OWNER APPROVAL | N52 (ز–ط)، N61 |
| FIX 03 | **CRITICAL-02 + HIGH-03** | state vars و EXIT-trap **پس از** createdb/gateها نصب می‌شدند؛ set -e قبل از نصب trap ⇒ خروج ساکت بدون ثبت TAINTED؛ marker فقط Run-Local در TMPDIR (پس از Restart پاک می‌شد)؛ «ثبت شد» ممکن بود بدون وجود واقعی registry باشد | همهٔ state variables + `mark_destination_tainted` + `cleanup_and_taint_on_exit` + `trap EXIT` **پیش از مسیر local/supabase** نصب می‌شوند (یعنی پیش از اولین Mutation)؛ `DRILL_TMP=""` پیش‌مقدار؛ **registry بادوام `YK_TAINT_REGISTRY`** الزامی در preflight (مطلق؛ دایرکتوری؛ مالک شما؛ ۷۰۰/۷۵۰؛ symlink رد؛ زیر TMPDIR/tmp/tmpfs ممنوع)؛ mark دو-نیمه‌ای (run-local + registry) با noclobber/PID/`sync -f`/read-back؛ هر شکست ⇒ ۹۱؛ پس از Restart مقصد آلوده قابل تشخیص است | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T + NEEDS OWNER APPROVAL | N4b/N6/N57/N58/N59/N62 |
| FIX 04 | **CRITICAL-03 + HIGH-02** | Protocol A: `printf` bash کوتیشن‌دوبل `''UTF8''` تولید می‌کرد (SQL غیرمعتبر)؛ identifier با `\"${tname}\"` بدون escape بود؛ هیچ guard داخل snapshot ردیف > ۱ MiB را با oversize همخوان نمی‌سنجید؛ «آماده برای اجرا» ادعا می‌شد بدون Static Proof | `[SECTION:maxrow]` اکنون با `psql + format('%L','%I')` تولید می‌شود (`gen_maxrow.sql`)؛ section ۳ ستونی (`max_row_bytes` + `rows_over_cap`)؛ parser جدید: NF==3 اجباری؛ drift `actual ≤ recorded`؛ **cross-check boolean: `rows_over_cap>0 ⇔ oversize bucket موجود`** وگرنه `fail_a oversize-mismatch` ⇒ B + exit 4؛ صفر bash-printf شناسه؛ Protocol A **هرگز** پیش از Static Validation «ready» معرفی نمی‌شود؛ fallback Protocol B بدون حذف artifact تعریف می‌ماند | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T + NEEDS OWNER APPROVAL | N53/N54/N55/N56/N63 |
| FIX 05 | **CRITICAL-04 (امنیتی)** | env sanitization فقط نام‌های شناخته را unset می‌کرد؛ `PGPASSWORD`/`PGSERVICEFILE`/`PGSSLCERT`/`PGSSLCERTMODE`/`PGSSLCOMPRESSION`/`PGSSLCRL`/`PGSSLCRLDIR`/`PGCLIENTENCODING` پوشش نداشتند؛ ادعای allowlist با واقعیت متناقض بود | قانون واحد در **هر ۱۰ بلوک bash**: حلقهٔ `while IFS='=' read -r name rest; env` **همهٔ** `PG*`/`pg*` را قطع می‌کند مگر `PGPASSFILE` و `SSL_ROOTCERT` — آینده‌ساز؛ جدول §۲.۳-ج و prose §۲.۳-ح با همین قانون بازنویسی شدند؛ صفر flush بین اسکریپت و جدول | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T | N64 (محیط آلوده در همهٔ مسیرها)، N50/N51 |
| FIX 06 | **CRITICAL-05** | فیلتر `t.typname NOT LIKE '\_%' ESCAPE '\'` تایپ‌های زیرخط‌دار سفارشی را نیز حذف می‌کرد (wrong-by-name)؛ proacl object_key بدون `quote_ident(proname)` | فیلتر با **رابطهٔ کاتالوگ** `NOT EXISTS (SELECT 1 FROM pg_type a WHERE a.typarray = t.oid)` جایگزین شد (فقط arrayهای خودکار حذف می‌شوند)؛ تایپ سفارشی زیرخط‌دار دیگر حذف نمی‌شود؛ `quote_ident(p.proname)` در qualified_signature؛ C2 prose هماهنگ شد | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T + NEEDS OWNER APPROVAL | N65 |
| FIX 07 | **HIGH-01 + HIGH-04 + HIGH-05** | preflightها ناقص بودند (Backup بدون `lsblk`؛ Restore بدون `head`/`lsblk`/`date`؛ بلوک‌های embed‌شده هیچ حلقهٔ وابستگی نداشتند)؛ QC fixture body-نقص `/proc/swaps` نداشت | Backup +`lsblk`/`sync`؛ Restore +`head`/`lsblk`/`date`/`sync`؛ هر ۱۰ بلوک اکنون حلقهٔ وابستگی خود را پیش از اولین Mutation دارند (§۲۸-د V15-15)؛ QC: sha256 parity policy، fixture بدن ناقص، `bash -n` ۱۰/۱۰، compile ۲/۲ — هیچ تستی «اجرا شده» ادعا نمی‌شود | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T | N61؛ §۲۲؛ §۲۸-د |

### ۳۴-۲) Changelog دقیق v5.14 → v5.15 (فقط آنچه تغییر کرد)
۱. **Header/نسخه**: v5.14 → v5.15؛ Source of Truth = `PHASE_01_PLAN_v5.14.md` (md5 `45f6e71548d9768fe5f7997af2b47494`؛ ۶۳۲,۲۰۸ بایت؛ ۳,۷۲۰ خط)؛ یادداشت بازیابی v5.15 افزوده شد؛ v5.14 دست‌نخورده ماند.
۲. **Swap core (FIX 01/02)**: تابع `swap_policy_check()` بازنویسی strict شد (هر دو بلاک Backup/Restore؛ **حرف‌به‌حرف یکسان** — sha256 منطقهٔ policy `0c3e2f96c784ff18d49b6aa57950415e1ec3d108689a48205dbc0d87cf841b25`)؛ رمزنگاری swap فقط با مدرک block-layer (`lsblk -s` ancestry / backing device) اثبات می‌شود؛ fscrypt/نام/substring رد شد؛ fixture بدن ناقص بدن افزوده شد (N61).
۳. **State Machine (FIX 03)**: نصب EXIT-trap و state vars از post-Swap به **پیش از مسیر local/supabase** منتقل شد؛ marker دو-نیمه‌ای شد (run-local + registry بادوام `YK_TAINT_REGISTRY` با noclobber/PID/`sync -f`/read-back؛ preflight validate: مطلق؛ دایرکتوری؛ مالک شما؛ ۷۰۰/۷۵۰؛ symlink رد؛ زیر TMPDIR/tmp/tmpfs ممنوع)؛ failure ثبت ⇒ ۹۱؛ N62 افزوده شد.
۴. **Protocol A (FIX 04)**: `gen_maxrow.sql` + `psql -At` تولید `[SECTION:maxrow]` با `format('%L','%I')` (اصلاح `''UTF8''` باگ)؛ section ۳ ستونی (`max_row_bytes`, `rows_over_cap`)؛ parser NF==3 اجباری + numeric check + **cross-check oversize**؛ `snapshot_all.sql` دیگر هیچ `printf` شناسه‌ای ندارد؛ `gen_maxrow.sql` در `${GEN_DIR}` ساخته و اجرا می‌شود؛ **`fail_a()` دیگر `snap`/`snapshot_all.sql` را حذف نمی‌کند** — artifact حفظ می‌شود (evidence)؛ فقط گزارش `yehja_snapshot_mode.<TAG>.txt` در `YK_TMPDIR` نوشته می‌شود؛ سپس exit 4.
۵. **libpq (FIX 05)**: قانون واحد env-scan حلقه‌ای در هر ۱۰ بلوک (`PG*`/`pg*` قطع مگر `PGPASSFILE`/`SSL_ROOTCERT`)؛ جدول §۲.۳-ج بازنویسی شد (allowlist + قطع_list کامل؛ `PGPASSWORD` صریحاً قطع)؛ prose §۲.۳-ح هماهنگ شد؛ N64 افزوده شد.
۶. **ACL (FIX 06)**: `typname NOT LIKE '\_%'` حذف → `typarray` relationship؛ C2 prose (line ~998) هماهنگ شد؛ `quote_ident(p.proname)`؛ N65 افزوده شد.
۷. **Dependency preflights (FIX 07)**: Backup +`lsblk`/`sync`؛ Restore +`head`/`lsblk`/`date`/`sync`؛ بلوک‌های embed‌شده (۲–۹) حلقهٔ وابستگی همان ابزار واقعی خود را گرفتند؛ `cmp`/`diff`/`sed` ثبت شد.
۸. **QC (HIGH-05)**: §۲۸-د افزوده شد؛ QC شامل sha256 parity جدید و fixture بدن ناقص است.
۹. **Tests**: N52 بسط یافت؛ **N61–N65** افزوده شد؛ §۲۲ fixtures v5.15 افزوده شد؛ §۲۳ تصمیمات ۲۷–۳۰ افزوده شد؛ §۲۲/§۲۳/§۲۴/§۲۵/§۲۶ headerها به v5.15 اشاره می‌کنند.
۱۰. **History/md5**: ردیف v5.15 به §۲۹ افزوده شد؛ V15 md5 list تکمیل شد (v5.14 ثبت شد)؛ md5 v5.15 در پاسخ تحویل گزارش می‌شود.
۱۱. **§۲۸-ج** با یادداشت ارجاع به §۲۸-د به‌عنوان QC تاریخی حفظ شد (بدون بازنویسی).
۱۲. **v5.14 duplicate heading** در §۲ («گام ۵ — grantor») حذف شد (duplicate typo از v5.14 به ارث رسیده بود؛ v5.14 دست‌نخورده باقی ماند).
۱۳. **`__cfg__ version=5.14` → `5.15`** (دو site echo + prose §۲.۴-ب + `# cfg hash-algorithm version` + دو ارجاع §۲۸-ج/§۳۳ text این سند).
۱۴. **حذف نشد**: هیچ اصلاح/سندی از v5.14 و قبل‌تر حذف/خاموش/بازنویسی نشد؛ هیچ گیت/ترتیب/roadmap/۶۱-اکشن/Retail/Vite/Trigger تغییری نکرد؛ هیچ اتصال Prod/T/CI/Storage/Git انجام نشد؛ هیچ secret خوانده/چاپ/درخواست نشد.

### ۳۴-۳) NEEDS STATIC VALIDATION (این خودِ QC است؛ صادقانه)
- `bash -n` روی ۱۰/۱۰ بلوک (اجرای واقعی در §۲۸-د؛ syntax-only).
- `compile()` روی ۲/۲ heredoc python (renameat2 wrapper؛ fsync block).
- swap parity sha256 `0c3e2f96c784ff18d49b6aa57950415e1ec3d108689a48205dbc0d87cf841b25` (دو منطقه یکسان).
- grep/structural: zero `typname NOT LIKE '\_%'`؛ zero bash `printf` با شناسهٔ SQL در snapshot path؛ zero `PGHOSTADDR` در conninfo واقعی؛ `__cfg__ version=5.19` در هر دو site؛ صفر `‖‖ true` در مسیر marker؛ heading dup=۰؛ fence زوج؛ odd backtick صفر.
- md5 اسناد v5.12/v5.13/v5.14 با §۲۹ (v5.12 `e9a6436ea314a4795f3278aabc16030c`؛ v5.13 `335291d72811dcc04a1bf930d6f1e34b`؛ v5.14 `45f6e71548d9768fe5f7997af2b47494`).

### ۳۴-۴) موارد Blocked + وضعیت تمام گیت‌ها (بدون تأیید صریح هیچ‌کدام باز نمی‌شوند؛ هیچ‌کدام اجرا نشده‌اند)
۱. **SEC-ROT** — Blocked تا مجوز صریح شما. ۲. **H1** — Backup/Restore واقعی T — **BLOCKED**. ۳. **Pre-M3/M1/M2/M3/Post-M3/M4/M5** — NOT AUTHORIZED. ۴. **M4-A** — فقط استثنای M4-A-EXC. ۵. **D1/گزارش نهایی** — به گیت‌های قبلی وابسته. ۶. **PR-KS/T0 (CI)** — NOT AUTHORIZED. ۷. **ACL Full Fidelity** — هنگام ۷ لایهٔ سبز در T؛ تا آن زمان Partial. ۸. **Protocol A روی Prod** — هرگز بدون تأیید شما (حتی در T فقط eligible). ۹. **Prod execution** — هرگز در این فاز. ۱۰. **حذف مقصد Tainted/قرنطینه** — هرگز بدون تصمیم شما. ۱۱. **filesystem شبکه‌ای/overlay بدون barrier** — هیچ Full ادعا نمی‌شود. ۱۲. **تأیید v5.15** — این سند تأیید اجرا نیست؛ صرفاً مستندات اصلاح‌شده.

### ۳۴-۵) Remaining Blockers (صریح؛ بدون تصمیم/تست شما هیچ‌کدام باز نمی‌شوند)
۱. H1 — Blocked (N1–N65 + C2 catalog + Protocol A/B + swap/registry fixtures). ۲. SEC-ROT — Blocked. ۳. M4-A — بدون مسیر. ۴. ACL Full — نیازمند ۷ لایهٔ سبز. ۵. Protocol A روی Prod — هرگز. ۶. Prod execution — هرگز. ۷. حذف مقصد Tainted — فقط با مالک. ۸. filesystem شبکه‌ای/overlay — Provider barrier semantics مالک. ۹. **Registry بادوام** — بدون `YK_TAINT_REGISTRY` اسکریپت هرگز اجرا نمی‌شود (fail-closed) — خودِ این الزام یک blocker عمدی است.

### ۳۴-۶) NEEDS TEST IN T (هرگز Prod؛ هیچ‌کدام اجرا نشده‌اند)
| FIX | تست‌های T (FIX 01–07) |
|---|---|
| FIX 01 | N52 (هـ–و: بدن ناقص/Type ناشناخته/عددی نامعتبر/Priority اعشاری)، N61 |
| FIX 02 | N52 (ز–ط: partition بدون crypt؛ swapfile tmpfs/overlay/network/ext4-plain/backing-crypt) |
| FIX 03 | N59، N62 (registry بادوام؛ حذیف TMPDIR؛ read-back) |
| FIX 04 | N53–N56، N63 (rows_over_cap ↔ oversize cross-check) |
| FIX 05 | N50، N51، N64 (محیط آلوده) |
| FIX 06 | N65 (تحتخط‌دار سفارشی) |
| FIX 07 | N49 (manifest هر دو مسیر)، N61؛ بازاجرای §۲۸-د |
تمام N1–N48 قبلی همچنان NEEDS TEST IN T باقی‌اند؛ هیچ‌کدام اجرا نشده‌اند. N49–N65.

### ۳۴-۷) NEEDS OWNER APPROVAL (هر آیتم: بدون تأیید صریح شما باز نمی‌شود)
۱. **تأیید v5.15 (document-only)** — این سند مجوز هیچ اجرایی نیست. ۲. **`YK_TAINT_REGISTRY`** — مسیر مطلق persistent FS (پیشنهاد شما؛ ۷۰۰/۷۵۰؛ مالک شما). ۳. **سیاست swap T** — tmpfs+swap-off / LUKS-swap صریح / `YK_TMP_ALLOW_SWAP=1`. ۴. **سطح durability filesystem T** (ext4/xfs/btrfs/UPS در برابر overlay/شبکه). ۵. **تصمیم Tainted/قرنطینه** (fsync fail یا هر TAINTED). ۶. **Protocol A vs B** پس از FIX 04 (A هنوز ready نیست). ۷. **تأیید اجرا در T** (N1–N65). ۸. **ممنوعیت Prod پابرجا** است.
**هیچ‌کدام از این‌ها این سند را به مجوز اجرا تبدیل نمی‌کند.**

### ۳۴-۸) NEEDS TEST IN T (فهرست صریح ممیزی‌محور؛ هیچ‌کدام اجرا نشده‌اند)
- **Protocol A کامل**: A-fail path (exit 4 + artifact)؛ fixture ردیف > ۱ MiB (oversize mismatch ⇒ fail_a)؛ RSS اوج psql؛ markerها parse؛ `snapshot_mode` در گزارش H1.
- **ACL ۷ لایه** (typeacl با تایپ زیرخط‌دار fixture؛ prokind؛ is_owner_tuple؛ width ۶/۷).
- **Manifest N49** در هر دو مسیر.
- **Byte-accounting غیراSCII** (فارسی).
- **fsync شکست** (N57؛ شبکه‌ای/overlay).
- **FAILED/TAINTED** (هر نقطه incl. `pg_restore --list`؛ N58/N59؛ **N62 registry**).
- **swap/encryption fixtures** (N52؛ Backup≡Restore byte-parity).
- **Polluted libpq env** (N64).
- **C2 cast fixture** (هر دو انتها).
- **زیرخط‌دارهای سفارشی** (N65).

### ۳۴-۹) محدودیت‌های باقی‌مانده (صریح)
۱. هیچ‌چیزی از v5.14 و قبل‌تر حذف/خاموش/بازنویسی نشد (همه دست‌نخورده؛ md5ها در §۲۹ ثبت‌اند). ۲. H1 همچنان Blocked است؛ این سند «تأیید اجرا» نیست و هرگز نخواهد بود تا: (الف) T با fixtureهای سبز کامل شود؛ (ب) `YK_TAINT_REGISTRY`/swap/durability ثبت شود؛ (ج) تأیید صریح مالک در §۳۴-۷؛ (د) بازممیزی مستقل پس از T. ۳. Authenticity همچنان فقط از `EXPECTED_MANIFEST_SHA256` بیرون-بسبه می‌آید. ۴. Coverage کاتالوگ C2 «کامل» فقط در همان فهرست صریح PG17 معتبر است. ۵. «fsync syscall success ≠ provider-level durability guarantee» — H1 هر دو مقدار را جدا ثبت می‌کند. ۶. Protocol A هرگز «ready» ادعا نمی‌کند تا SQL تولیدی در T با Parser واقعی PG17 Parse شود. ۷. swap policy بدون اثبات بلاک‌لایه هرگز PASS نمی‌شود (YK_TMP_ALLOW_SWAP=1 صرف پذیرفته ریسک است، نه اثبات).

### ۳۴-۱۰) جمع‌بندی تحویل
این فایل (`PHASE_01_PLAN_v5.15.md`) یک منبع واحد مستقل است؛ هیچ ارجاع خارجی الزام‌آور برای درک آن وجود ندارد؛ تمام v5.6–v5.14 حفظ‌اند؛ فقط FIXهای باقی‌ماندهٔ ممیزی v5.14 بسته شدند؛ **H1 همچنان BLOCKED است؛ هیچ گیت/ترتیب/۶۱-اکشن/Trigger تغییری نکرده است.** شمارش خطوط/بلوک‌ها و md5/sha256 این فایل در پاسخ تحویل v5.15 گزارش می‌شوند (فایل پس از هر ویرایش تغییر می‌کند). تأیید v5.15 صرفاً تأیید مستندات است و هیچ مجوز اجرایی ایجاد نمی‌کند.

## ۳۵) پیوست نهایی v5.16 — جدول کامل مقایسهٔ v5.15 → v5.16 (FIX 01–03 فقط) و وضعیت‌های نهایی
> **بازسنجی صریح v5.20:** این بخش تاریخچهٔ v5.16 را ثبت می‌کند و برای تاریخچه حفظ شد؛ FIXهای نسخهٔ v5.17 در **§۳۶**، FIX 01–04 نسخهٔ v5.18 و FIX 01–06 نسخهٔ v5.19 و FIX 01–03 نسخهٔ v5.20 در **§۳۷** اعمال شده‌اند. هیچ claim این بخش برای v5.18/v5.19/v5.20 ادعا نمی‌شود.


**هدف:** جدول «v5.15 → v5.16». v5.16 **هیچ معماری یا roadmap جدیدی ندارد**؛ هر ردیف فقط نقص‌های تأییدشدهٔ ممیزی v5.15 را می‌بندد. هیچ ردیف این بخش تأیید/اجرای هیچ گیتی نیست. وضعیت‌ها فقط از مجموعه: `FIXED IN DOCUMENT` / `NEEDS STATIC VALIDATION` / `NEEDS TEST IN T` / `NEEDS OWNER APPROVAL` / `BLOCKED` / `NOT RUN`. سند v5.15 (md5 `7815c323fa713177bf46c3269e36037f`؛ ۶۹۴,۶۵۴ بایت؛ ۴,۰۴۰ خط) دست‌نخورده باقی ماند؛ تمام نسخه‌های قبل‌تر هم دست‌نخورده‌اند؛ v5.16 مشتق مستقیم از v5.15 است؛ ترتیب گیت‌ها (§۱/§۱۵/§۱۷) تغییر نکرد؛ قرارداد ۶۱ اکشن و Triggerهای موجودی دست‌نخورده‌اند؛ Retail-only باقی ماند؛ Vite+React+TS+Supabase بدون تغییر؛ **v5.15 رد اجرایی است و H1 Blocked باقی می‌ماند؛ این سند تأیید v5.15 یا v5.16 نیست؛ H1 همچنان BLOCKED است.**

### ۳۵-۱) جدول FIX 01–03 (ممیزی‌پذیر؛ هر ردیف = یک نقص تأییدشدهٔ ممیزی v5.15)

| FIX | ممیزی (شدت) | یافتهٔ ممیزی (ریشه) | تغییر در v5.16 | وضعیت | تست |
|---|---|---|---|---|---|
| FIX 01 | **CRITICAL-01** (باگ تأیید‌شده با اجرای واقعی) | body awk در `swap_policy_check` کل فایل را می‌دید؛ Header (`Filename Type Size Used Priority`) به‌عنوان record با Type ناشناخته رد می‌شد ⇒ حتی swap خاموش با `return 91` متوقف می‌شد؛ تمام PASSهای fixture منفی «بدون دلیل درست» می‌شدند | awk بدنه اکنون `NR == 1 { next }` دارد؛ header پیش از body و مستقل از آن اعتبارسنجی می‌شود (FIELD COUNT و توکن‌ها)؛ fixtureهای **مثبت** افزوده شد: header-only ⇒ `rc=0 out=0`؛ record معتبر ⇒ `rc=0 out=1`؛ full matrix ۱۷ حالتی در §۲۸-هـ با خروجی واقعی ابزار ثبت شد (v5.15 قبل: header-only=rc3؛ بعد: rc=0)؛ Backup≡Restore همان fixtureها | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION (اجرای واقعی awk — §۲۸-هـ) + NEEDS TEST IN T | N61 (الف–ک)؛ §۲۸-هـ V5-16 |
| FIX 02 | **CRITICAL-02** | اثبات رمزنگاری TMP با `findmnt SOURCE | grep -iE 'crypt|luks|dm-|fscrypt'` بود — نام/مسیر/mount به‌عنوان مدرک پذیرفته می‌شد؛ fscryptِ نام نشانهٔ policy نبود؛ `dm-*` بدون اثبات target کافی بود؛ overlay/network صریحاً پوشش نداشت | `tmp_disk_encryption_check()` جدید (هر دو اسکریپت، حرف‌به‌حرف یکسان): `findmnt -o SOURCE,FSTYPE -T` همان mount؛ `lsblk -n -o MAJ:MIN`؛ زنجیرهٔ `lsblk -s -n -o TYPE,FSTYPE,NAME` خودِ همان دستگاه؛ crypt باید در ancestry همان دستگاه باشد؛ **اثبات سطح ۱:** `FSTYPE=crypto_LUKS` روی همان لایهٔ crypt؛ **سطح ۲:** target `crypt|integrity` در `dmsetup table` همان device برای dm-crypt بدون LUKS (نبودن dmsetup ⇒ آن مسیر fail-closed)؛ **fscrypt:** فقط ext4/f2fs/btrfs + `YK_TMP_ALLOW_FSCRYPT=1` + `fscrypt status` موفق همان دایرکتوری با خروجی policy؛ **overlay/aufs/nfs/cifs/smb/fuse/9p/s3fs/davfs/none ⇒ FAIL**؛ **tmpfs/ramfs** به مسیر swap_policy_check برگردانده می‌شود (FIX 01)؛ **UNKNOWN/MALFORMED/unreadable/unsupported ⇒ ۹۱**؛ `YK_TMP_ALLOW_DISK=1` فقط پذیرش صریح مالک (ثبت H1 الزامی)؛ وضعیت Swap و TMP جداگانه ثبت می‌شوند | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION (grep/structure) + NEEDS TEST IN T + NEEDS OWNER APPROVAL | N67 (الف–ک)؛ §۲۸-هـ V6-16؛ §۲۳ item 31/32 |
| FIX 03 | **CRITICAL-03-related / HIGH parity** | عدم اثبات برابری Backup≡Restore برای توابع سیاست جدید (و خطر drift در آینده)؛ ابزارهای جدید در Dependency Preflight ثبت نشده بودند | توابع `swap_policy_check` + `tmp_disk_encryption_check` در دو اسکریپت حرف‌به‌حرف یکسان‌اند؛ **sha256 parity** در §۲۸-هـ V6-16 ثبت می‌شود و **عدم یکسانی ⇒ QC FAIL**؛ preflight Backup/Restore + خط informational «dmsetup موجود نیست ⇒ آن مسیر fail-closed» (غیرخطرناک؛ crypto_LUKS مستقل اثبات‌شدنی است)؛ بلوک‌های embed‌شده بدون تغییر؛ هیچ shell متغیر ارثی بین اسکریپت‌ها؛ N66 افزوده شد | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T | N66؛ §۲۸-هـ V6-16 |

### ۳۵-۲) Changelog دقیق v5.15 → v5.16 (فقط آنچه تغییر کرد)
۱. **Header/نسخه**: v5.15 → v5.16؛ Source of Truth = `PHASE_01_PLAN_v5.15.md` (md5 `7815c323fa713177bf46c3269e36037f`؛ ۶۹۴,۶۵۴ بایت؛ ۴,۰۴۰ خط)؛ یادداشت بازیابی v5.16 افزوده شد؛ v5.15 و قبل‌تر دست‌نخورده ماندند.
۲. **FIX 01**: `NR == 1 { next }` به awk بدنهٔ `swap_policy_check` افزوده شد (هر دو بلاک Backup و Restore، حرف‌به‌حرف یکسان)؛ کامنت‌های policy به «v5.16 FIX 01» به‌روز شدند.
۳. **FIX 02**: تابع `tmp_disk_encryption_check()` (≈۶۰ خط) پس از `swap_policy_check()` افزوده شد؛ بلاک `findmnt | grep -iE 'crypt|luks|dm-|fscrypt'` در هر دو بلاک با فراخوانی تابع جایگزین شد؛ پذیرش `YK_TMP_ALLOW_DISK=1` حفظ شد (صریح مالک + H1)؛ `YK_TMP_ALLOW_FSCRYPT=1` جدید (fscrypt فقط با ابزار و policy همان دایرکتوری).
۴. **FIX 03**: parity sha256 در QC اجباری شد؛ خط informational dmsetup در preflight هر دو اسکریپت؛ N66/N67 افزوده شد؛ N61 و §۲۲ fixtures v5.16 تکمیل شد (fixture مثبت header-only و record معتبر).
۵. **§۲۸-هـ** (QC v5.16، شامل ماتریس fixture واقعی ۱۷ حالتی اجراشده با awk همان سند) افزوده شد؛ §۲۸-د با یادداشت ارجاع حفظ شد.
۶. **§۲۹**: ردیف v5.16 افزوده شد؛ V15 md5 list تکمیل شد (v5.15 ثبت شد)؛ md5 v5.16 در پاسخ تحویل گزارش می‌شود.
۷. **§۲۲/§۲۳/§۲۴/§۲۵/§۲۶**: headerها به v5.16 اشاره می‌کنند؛ تصمیمات مالک ۳۱ (dmsetup) و ۳۲ (fscrypt) افزوده شد.
۸. **حذف نشد**: هیچ اصلاح/سندی از v5.15 و قبل‌تر حذف/خاموش/بازنویسی نشد؛ هیچ گیت/ترتیب/roadmap/۶۱-اکشن/Retail/Vite/Trigger تغییری نکرد؛ هیچ اتصال Prod/T/CI/Storage/Git انجام نشد؛ هیچ secret خوانده/چاپ/درخواست نشد.

### ۳۵-۳) NEEDS STATIC VALIDATION (این خودِ QC است؛ صادقانه)
- `bash -n` ۱۰/۱۰ (syntax-only).
- `compile()` روی ۲/۲ heredoc python (بدون تغییر نسبت به v5.15).
- **اجرای واقعی awk** روی ۱۷ fixture (header-only؛ ۶ record معتبر/مرزی؛ ۱۰ رکورد خراب/منفی) — خروجی‌ها و rcها در §۲۸-هـ ثبت‌اند؛ v5.15 برای header-only rc=3 (باگ)، v5.16 rc=0.
- policy sha256 parity = `ae2f6eaa937d7ce75f1d8cc2ceac318f6496c380eba38ad2331fee63fbfeb854` (اندازه‌گیری پس از surgery؛ در freze نهایی دوباره تأیید می‌شود).
- صفر `findmnt | grep -iE 'crypt'` باقی‌مانده؛ صفر `grep -qiE 'crypt|luks|dm-|fscrypt'` در بلاک‌های کد.
- grep/structural: صفر `findmnt | grep -iE` باقی‌مانده؛ صفر `grep -qiE 'crypt|luks|dm-|fscrypt'` در بلاک‌های کد؛ headings بدون duplicate؛ fence زوج؛ odd backtick صفر.

### ۳۵-۴) موارد Blocked + وضعیت تمام گیت‌ها (بدون تأیید صریح هیچ‌کدام باز نمی‌شوند؛ هیچ‌کدام اجرا نشده‌اند)
۱. **SEC-ROT** — Blocked تا مجوز صریح شما. ۲. **H1** — Backup/Restore واقعی T — **BLOCKED**. ۳. **Pre-M3/M1/M2/M3/Post-M3/M4/M5** — NOT AUTHORIZED. ۴. **M4-A** — فقط استثنای M4-A-EXC. ۵. **D1/گزارش نهایی** — به گیت‌های قبلی وابسته. ۶. **PR-KS/T0 (CI)** — NOT AUTHORIZED. ۷. **ACL Full Fidelity** — هنگام ۷ لایهٔ سبز در T؛ تا آن زمان Partial. ۸. **Protocol A روی Prod** — هرگز بدون تأیید شما. ۹. **Prod execution** — هرگز در این فاز. ۱۰. **حذف مقصد Tainted/قرنطینه** — هرگز بدون تصمیم شما. ۱۱. **تأیید v5.16** — این سند فقط مستندات اصلاح‌شده است.

### ۳۵-۵) Remaining Blockers (صریح)
۱. H1 — Blocked (N1–N65 + N66/N67). ۲. SEC-ROT — Blocked. ۳. M4-A — بدون مسیر. ۴. ACL Full — ۷ لایهٔ سبز T لازم است. ۵. Protocol A روی Prod — هرگز. ۶. Prod execution — هرگز. ۷. حذف مقصد Tainted — فقط با مالک. ۸. filesystem شبکه‌ای/overlay — بدون اثبات رمزنگاری، دائم FAIL (یا Owner-approved exception). ۹. **اثبات دیسک رمزنگاری‌شده روی محیط T** — اگر T روی دیسک بدون block-layer crypt است، Backup هرگز شروع نمی‌شود (fail-closed)؛ راه‌ها: TMP روی tmpfs (با swap خاموش/اثبات‌شده) یا `YK_TMP_ALLOW_DISK=1` با پذیرش ریسک ثبت‌شده. ۱۰. **Registry بادوام** — بدون `YK_TAINT_REGISTRY` اسکریپت هرگز اجرا نمی‌شود (fail-closed عمدی).

### ۳۵-۶) NEEDS TEST IN T (هرگز Prod؛ هیچ‌کدام اجرا نشده‌اند)
| FIX | تست‌های T (FIX 01–03) |
|---|---|
| FIX 01 | N61 تکمیل‌شده (header-only ⇒ PASS؛ record معتبر ⇒ چک device؛ تمام نگاتیوها ⇒ 91) |
| FIX 02 | N67 (crypt LUKS؛ dm-crypt target؛ dm بدون اثبات؛ LUKS نامرتبط؛ tmpfs+swap؛ overlay/nfs؛ fscrypt با/بدون policy؛ `YK_TMP_ALLOW_DISK=1`) |
| FIX 03 | N66 (parity sha256؛ drift ⇒ FAIL) |
تمام N1–N65 قبلی همچنان NEEDS TEST IN T باقی‌اند؛ هیچ‌کدام اجرا نشده‌اند (N49–N67).

### ۳۵-۷) NEEDS OWNER APPROVAL
۱. **تأیید v5.16 (document-only)** — این سند مجوز هیچ اجرایی نیست. ۲. **`YK_TAINT_REGISTRY`** (§۲۳ item 27؛ از v5.15 باقی). ۳. **سیاست swap T** (§۲۳ item 28). ۴. **سطح durability filesystem T** (§۲۳ item 29). ۵. **Protocol A vs B** (§۲۳ item 30). ۶. **`dmsetup` نصب در T؟** (§۲۳ item 31). ۷. **`YK_TMP_ALLOW_FSCRYPT=1`** (§۲۳ item 32). ۸. **`YK_TMP_ALLOW_DISK=1`** — پذیرش ریسک plaintext با ثبت H1. ۹. **تأیید اجرا در T** (N1–N67). ۱۰. **ممنوعیت Prod پابرجا** است.
**هیچ‌کدام از این‌ها این سند را به مجوز اجرا تبدیل نمی‌کند.**

### ۳۵-۸) NEEDS TEST IN T (فهرست ممیزی‌محور؛ هیچ‌کدام اجرا نشده‌اند)
- **Swap واقعی**: partition روی LUKS؛ swapfile روی backing crypt؛ per-device؛ Backup≡Restore byte-parity خروجی؛ H1 ثبت per-device.
- **TMP disk واقعی**: `cryptroot` (LUKS)؛ dm-crypt بدون LUKS + `dmsetup`؛ ext4 plain ⇒ FAIL؛ overlay/nfs ⇒ FAIL؛ fscrypt فعال/غیرفعال.
- **Protocol A/B کامل** (ارثی از v5.15): A-fail path؛ oversize mismatch ⇒ fail_a؛ markerهای snapshot؛ RSS اوج psql.
- **ACL ۷ لایه**؛ **Manifest N49**؛ **Byte-accounting غیراSCII**؛ **fsync شکست (N57)**؛ **FAILED/TAINTED + registry (N62)**؛ **Polluted libpq env (N64)**؛ **C2 cast**؛ **تایپ زیرخط‌دار (N65)**.

### ۳۵-۹) محدودیت‌های باقی‌مانده (صریح)
۱. هیچ‌چیزی از v5.15 و قبل‌تر حذف/خاموش/بازنویسی نشد (md5ها در §۲۹ ثبت‌اند). ۲. H1 همچنان Blocked است؛ این سند «تأیید اجرا» نیست؛ تا T سبز کامل نشود و تأیید صریح مالک (§۳۵-۷) صادر نشود، هیچ اجرایی مجاز نیست. ۳. Authenticity همچنان فقط از `EXPECTED_MANIFEST_SHA256` بیرون-بسبه می‌آید. ۴. Coverage کاتالوگ C2 «کامل» فقط در همان فهرست صریح PG17 معتبر است. ۵. fsync syscall success ≠ provider-level durability guarantee. ۶. Protocol A هرگز «ready» ادعا نمی‌کند تا SQL تولیدی در T parse شود. ۷. swap policy بدون اثبات بلاک‌لایه هرگز PASS نمی‌شود. ۸. **body awk بدون `NR==1` در v5.15 به‌طور قطعی باگ داشت؛ اکنون fixture ماتریس ۱۷ حالتی این را اثبات می‌کند؛ اما اعتبارسنجی نهایی همیشه فقط در T است.** ۹. Temp disk بدون اثبات block-layer/fscrypt هرگز PASS نمی‌شود؛ پذیرش ریسک فقط `YK_TMP_ALLOW_DISK=1` صریح مالک است.

### ۳۵-۱۰) جمع‌بندی تحویل
این فایل (`PHASE_01_PLAN_v5.16.md`) یک منبع واحد مستقل است؛ هیچ ارجاع خارجی الزام‌آور برای درک آن وجود ندارد؛ تمام v5.6–v5.15 حفظ‌اند؛ فقط سه FIX باقی‌ماندهٔ ممیزی v5.15 بسته شدند؛ **H1 همچنان BLOCKED است؛ هیچ گیت/ترتیب/۶۱-اکشن/Trigger تغییری نکرده است.** شمارش خطوط/بلوک‌ها و md5/sha256 این فایل در پاسخ تحویل v5.16 گزارش می‌شوند. تأیید v5.16 صرفاً تأیید مستندات است و هیچ مجوز اجرایی ایجاد نمی‌کند.

## ۳۶) پیوست نهایی v5.17 — جدول کامل مقایسهٔ v5.16 → v5.17 (FIX 01–06 فقط) و وضعیت‌های نهایی
> **نکتهٔ ارجاع (v5.20):** این بخش تاریخچهٔ v5.17 را ثبت می‌کند؛ پیوست معتبر نسخهٔ v5.20 در **§۳۷** است.

**هدف:** جدول «v5.16 → v5.17». v5.17 **هیچ معماری یا roadmap جدیدی ندارد**؛ هر ردیف فقط نقص‌های تأییدشدهٔ ممیزی v5.16 را می‌بندد. هیچ ردیف این بخش تأیید/اجرای هیچ گیتی نیست. وضعیت‌ها فقط از مجموعه: `FIXED IN DOCUMENT` / `NEEDS STATIC VALIDATION` / `NEEDS TEST IN T` / `NEEDS OWNER APPROVAL` / `BLOCKED` / `NOT RUN`. سند v5.16 (md5 `c31e5d0313cc073ce1e40357c4332e9b`؛ ۷۳۷,۳۰۷ بایت؛ ۴,۲۷۸ خط) دست‌نخورده باقی ماند؛ تمام نسخه‌های قبل‌تر هم دست‌نخورده‌اند؛ v5.17 مشتق مستقیم از v5.16 است؛ ترتیب گیت‌ها (§۱/§۱۵/§۱۷) تغییر نکرد؛ قرارداد ۶۱ اکشن و Triggerهای موجودی دست‌نخورده‌اند؛ Retail-only باقی ماند؛ Vite+React+TS+Supabase بدون تغییر؛ **v5.16 رد اجرایی است و H1 Blocked باقی می‌ماند؛ این سند تأیید v5.16 یا v5.17 نیست؛ H1 همچنان BLOCKED است.**

### ۳۶-۱) جدول FIX 01–06 (ممیزی‌پذیر؛ هر ردیف = یک نقص تأییدشدهٔ ممیزی v5.16)

| FIX | ممیزی (شدت) | یافتهٔ ممیزی (ریشه) | تغییر در v5.17 | وضعیت | تست |
|---|---|---|---|---|---|
| FIX 01 | **CRITICAL** (گیت TMP قابل‌دورزدن) | `TMP_REAL`/`TMP_FSTYPE` در کل سند مقداردهی نمی‌شدند؛ اسکریپت تحت `set -u` یا می‌مرد یا (بدتر) مقدار محیطی آماده را برای انتخاب شاخهٔ امنیتی مصرف می‌کرد (TMP_FSTYPE=tmpfs جعلی ⇒ شاخهٔ tmpfs و دورزدن اثبات دیسک) | هر اسکریپت مستقل مسیر را از `YK_TMPDIR`/`TMPDIR` می‌گیرد؛ اعتبارسنجی: تنظیم‌شده/دایرکتوری/نوشتنی/نه symlink/نه نسبی؛ `realpath` canonical؛ snapshot منسجم `findmnt -n -o SOURCE,FSTYPE,TARGET,MAJ:MIN -T`؛ **هر جزء ناقص/نامعتبر/نامطابق ⇒ FATAL ۹۱**؛ env `TMP_REAL`/`TMP_FSTYPE` اسکراب/بازنویسی؛ MAJ:MIN باید `^[0-9]+:[0-9]+$`؛ **TOCTOU:** `check_tmp_mount_identity` پیش از ساخت WORK_DIR/DRILL_TMP و مجدداً پیش از نوشتن plaintext (پیش از `pg_dump` / پیش از `age -d`) — تغییر mount/device ⇒ FATAL ۹۱؛ همین منطق حرف‌به‌حرف در هر دو اسکریپت | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION (اجرای واقعی — §۲۸-و V7-17) + NEEDS TEST IN T | N68؛ §۲۲؛ §۲۸-و |
| FIX 02 | **CRITICAL** (false positive امنیتی) | target `integrity` هم‌ارز `crypt` پذیرفته شده بود — dm-integrity به‌تنهایی رمزنگاری نمی‌کند | فقط target **`crypt`** پذیرفته می‌شود؛ **تمام segmentهای `dmsetup table`** بررسی می‌شوند (نه اولین ردیف)؛ n_crypt≥1، n_total≥1، هر segment ای غیر crypt/integrity ⇒ FAIL؛ crypt=0 ⇒ FAIL؛ dmsetup شکست ⇒ ۹۱ (نه PASS خاموش)؛ crypt+integrity فقط وقتی crypt اثبات می‌شود؛ «integrity صرفاً لایهٔ صحت است» در پیام‌ها ثبت شد | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION (اجرای واقعی — §۲۸-و V8-17) + NEEDS TEST IN T | N69؛ §۲۸-و |
| FIX 03 | **منطق LUKS** (رد کاذب مسیر LUKS؛ نه false positive) | `FSTYPE=crypto_LUKS` فقط روی ردیف TYPE=crypt جستجو می‌شد؛ chain رایج LUKS آن را روی partition زیرین دارد (mapper ردیف=ext4) | **کل ancestry همان دستگاه** اسکن می‌شود (`lsblk -s -n -o TYPE,FSTYPE,NAME`)؛ crypto_LUKS در هر ردیفی از همان chain ⇒ PASS؛ LUKS نامرتبط رد می‌شود؛ MAJ:MIN دستگاه با MAJ:MIN mount باید دقیقاً مطابق باشد؛ نامعتبر/خالی ⇒ ۹۱؛ مسیر LUKS بدون dmsetup اثبات‌پذیر است | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION (اجرای واقعی — §۲۸-و V8-17) + NEEDS TEST IN T | N70؛ §۲۸-و |
| FIX 04 | **CRITICAL** (استثنا امنیت را می‌شکست) | `YK_TMP_ALLOW_DISK=1` هر RC غیرصفر (findmnt fail، شبکه، overlay، UNKNOWN) را عبور می‌داد — نقض صریح سیاست UNKNOWN⇒fail-closed | استثنا فقط برای **RC=1** + `TMP_SRC_KIND=block` (دیسک محلی block-backed کاملاً شناسایی‌شده با رمزنگاری غایب/اثبات‌نشده + پذیرش صریح مالک + ثبت H1 با SOURCE/FSTYPE/MAJ:MIN)؛ **RC=91 همیشه FATAL است** (حتی با flag)؛ overlay/NFS/CIFS/fuse/s3fs/9p/davfs/none/unknown همیشه FATAL؛ هیچ شرط عمومی `RC != 0` برای bypass وجود ندارد؛ نوع منبع از snapshot واقعی تعیین می‌شود | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION (اجرای واقعی — §۲۸-و V9-17) + NEEDS TEST IN T + NEEDS OWNER APPROVAL | N71؛ §۲۸-و |
| FIX 05 | parity مکانیکی | parity فقط «حرف‌به‌حرف» ادعا می‌شد؛ مرز استخراج سیاست دقیق نبود؛ اختلاف احتمالی بدون FAIL از دست می‌رفت | مرز استخراج دقیق (marker «v5.17 FIX 01/04») تعریف شد؛ sha256 مستقل Backup≡Restore در هر freeze؛ **هر اختلاف حتی ۱ بایتی ⇒ QC FAIL**؛ توابع policy + بخش derivation هر دو در منطقهٔ parity قرار گرفتند (توابع `swap_policy_check`/`tmp_disk_encryption_check`/`fscrypt_proof`/derivation/`check_tmp_mount_identity`)؛ N66 به N72 به‌روز شد | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION + NEEDS TEST IN T | N72؛ §۲۸-و V6-17 |
| FIX 06 | TESTS | ماتریس تست TMP پوشش نداشت؛ fixtureهای مثبت/منفی کافی نبود | **N68–N72** افزوده شد (derivation/scrub/TOCTOU/integrity-only/multi-segment/luks-under-row/scoping/parity)؛ §۲۲ فیxtures v5.17 افزوده شد؛ گیت‌های §۲۴/§25/§26/§۲۷ به v5.17 اشاره می‌کنند؛ هر fixture با اجرای واقعی harness + تنبل‌های findmnt/lsblk/dmsetup/fscrypt روی کد استخراجی خودِ سند اجرا و خروجی‌ها در §۲۸-و ثبت شد — **این تست ابزار/منطق است، نه PostgreSQL/T** | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION (اجراشده؛ §۲۸-و) + NEEDS TEST IN T | N68–N72؛ §۲۲؛ §۲۸-و |

### ۳۶-۲) Changelog دقیق v5.16 → v5.17 (فقط آنچه تغییر کرد)
۱. **Header/نسخه**: v5.16 → v5.17؛ Source of Truth = `PHASE_01_PLAN_v5.16.md` (md5 `c31e5d0313cc073ce1e40357c4332e9b`؛ ۷۳۷,۳۰۷ بایت؛ ۴,۲۷۸ خط)؛ یادداشت بازیابی v5.17؛ v5.16 و قبل‌تر دست‌نخورده ماندند.
۲. **FIX 01**: بلوک derivation مستقل + `check_tmp_mount_identity()` (TOCTOU) پس از `swap_policy_check`/`tmp_disk_encryption_check` افزوده شد؛ scrub env آماده؛ realpath؛ snapshot findmnt؛ دعوت‌ساز در pre-WORK_DIR/DRILL_TMP و pre-pg_dump/age -d؛ hash policy region تغییر کرد.
۳. **FIX 02**: `tmp_disk_encryption_check` بازنویسی شد: فقط `crypt`؛ تمام segmentها؛ integrity پیام روشن «لایهٔ صحت، نه رمزنگاری».
۴. **FIX 03**: crypto_LUKS در کل ancestry اسکن می‌شود؛ MAJ:MIN cross-check با mount.
۵. **FIX 04**: arm استثنا به `case` روی (RC=0/1/91) + `TMP_SRC_KIND` تغییر کرد؛ YK_TMP_ALLOW_DISK فقط RC=1 + block؛ RC=91 هرگز bypass.
۶. **FIX 05**: parity markerها به «v5.17 FIX 01–06»/«v5.17 FIX 01/04» تغییر کرد؛ sha256 جدید؛ هر اختلاف ⇒ FAIL.
۷. **FIX 06**: N68–N72؛ §۲۲ fixtures v5.17؛ تصمیمات مالک ۳۳؛ headers به‌روز.
۸. **حذف نشد**: هیچ اصلاح/سندی از v5.16 و قبل‌تر حذف/خاموش/بازنویسی نشد (parser swap v5.16 عیناً باقی ماند؛ fail_a؛ registry بادوام؛ Protocol A/B؛ env-scan؛ ACL typarray؛ preflightها)؛ هیچ گیت/ترتیب/۶۱-اکشن/Retail/Vite/Trigger تغییر نکرد؛ هیچ اتصال Prod/T/CI/Storage/Git انجام نشد.

### ۳۶-۳) NEEDS STATIC VALIDATION (این خودِ QC است؛ صادقانه)
- `bash -n` ۱۰/۱۰ (syntax-only).
- `compile()` روی ۲/۲ heredoc python (بدون تغییر نسبت به v5.16).
- **اجرای واقعی fixtureهای TMP (stubهای findmnt/lsblk/dmsetup/fscrypt)**: جدول کامل §۲۸-و V7–V10 (A1–A8؛ B1–B12؛ C1–C7؛ D1–D3)؛ پارسر swap بدون رگرسیون (§۲۸-و V5).
- policy sha256 parity = `6ed61caff13ae1af4867a907b4774f8fc39c04798c546cd5560b8a5f7052d20e` (دو بلاک حرف‌به‌حرف یکسان).
- صفر `grep -qiE 'crypt|luks|dm-|fscrypt'` در بلاک‌های کد؛ صفر `TMP_FSTYPE` مستقیم از env؛ صفر شرط عمومی `TMP_DISK_RC != 0`.
- headings بدون duplicate؛ fence زوج؛ odd backtick صفر.

### ۳۶-۴) موارد Blocked + وضعیت تمام گیت‌ها (بدون تأیید صریح هیچ‌کدام باز نمی‌شوند؛ هیچ‌کدام اجرا نشده‌اند)
۱. **SEC-ROT** — Blocked. ۲. **H1** — Backup/Restore واقعی T — **BLOCKED**. ۳. **Pre-M3/M1/M2/M3/Post-M3/M4/M5** — NOT AUTHORIZED. ۴. **M4-A** — فقط استثنای M4-A-EXC. ۵. **D1/گزارش نهایی** — به گیت‌های قبلی وابسته. ۶. **PR-KS/T0 (CI)** — NOT AUTHORIZED. ۷. **ACL Full Fidelity** — هنگام ۷ لایهٔ سبز در T. ۸. **Protocol A روی Prod** — هرگز بدون تأیید شما. ۹. **Prod execution** — هرگز در این فاز. ۱۰. **حذف مقصد Tainted/قرنطینه** — فقط تصمیم شما. ۱۱. **T0 روی محیط بدون T تأییدشده** — هیچ تستی اجرا نمی‌شود.

### ۳۶-۵) Remaining Blockers (صریح)
۱. H1 — Blocked (N1–N67 + N68–N72). ۲. SEC-ROT — Blocked. ۳. M4-A — بدون مسیر. ۴. ACL Full — ۷ لایهٔ سبز T لازم است. ۵. Protocol A روی Prod — هرگز. ۶. Prod execution — هرگز. ۷. حذف مقصد Tainted — فقط با مالک. ۸. **محیط T روی دیسک بدون block-layer crypt ⇒ Backup هرگز شروع نمی‌شود** (fail-closed عمدی؛ راه‌ها: TMP روی tmpfs یا `YK_TMP_ALLOW_DISK=1` با ثبت H1). ۹. **Registry بادوام** — بدون `YK_TAINT_REGISTRY` اسکریپت هرگز اجرا نمی‌شود.

### ۳۶-۶) NEEDS TEST IN T (هرگز Prod؛ هیچ‌کدام اجرا نشده‌اند)
| FIX | تست‌های T (FIX 01–06) |
|---|---|
| FIX 01 | N68 (unset/scrub/TOCTOU) |
| FIX 02 | N69 (integrity-only/crypt+integrity/multi-segment/dmsetup-absent) |
| FIX 03 | N70 (LUKS-under-row/mapper-row/unrelated/MAJ:MIN) |
| FIX 04 | N71 (RC91+flag/overlay/nfs/block-backed-flag) |
| FIX 05 | N72 (parity sha256؛ drift⇒FAIL) |
| FIX 06 | N68–N72 کامل |
تمام N1–N67 قبلی همچنان NEEDS TEST IN T باقی‌اند؛ هیچ‌کدام اجرا نشده‌اند (N49–N72).

### ۳۶-۷) NEEDS OWNER APPROVAL
۱. **تأیید v5.17 (document-only)** — این سند مجوز هیچ اجرایی نیست. ۲. **`YK_TAINT_REGISTRY`** (item 27). ۳. **سیاست swap T** (item 28). ۴. **سطح durability filesystem T** (item 29). ۵. **Protocol A vs B** (item 30). ۶. **`dmsetup` نصب در T؟** (item 31). ۷. **`YK_TMP_ALLOW_FSCRYPT=1`** (item 32). ۸. **`YK_TMP_ALLOW_DISK=1`** — فقط دیسک محلی block-backed شناسایی‌شده + ثبت H1. ۹. **TMP روی دیسک در T** (item 33). ۱۰. **تأیید اجرا در T** (N1–N72). ۱۱. **ممنوعیت Prod پابرجا** است.
**هیچ‌کدام از این‌ها این سند را به مجوز اجرا تبدیل نمی‌کند.**

### ۳۶-۸) NEEDS TEST IN T (فهرست ممیزی‌محور؛ هیچ‌کدام اجرا نشده‌اند)
- **TMP واقعی**: ext4 روی LUKS؛ dm-crypt بدون LUKS + dmsetup؛ ext4 plain ⇒ FAIL؛ overlay/nfs ⇒ FAIL؛ fscrypt فعال/غیرفعال؛ TOCTOU روی mount واقعی.
- **Swap واقعی**: partition LUKS؛ swapfile روی backing crypt؛ Backup≡Restore byte-parity.
- **Protocol A/B کامل** (ارثی)؛ **ACL ۷ لایه**؛ **Manifest N49**؛ **Byte-accounting غیراSCII**؛ **fsync شکست (N57)**؛ **FAILED/TAINTED + registry (N62)**؛ **Polluted libpq env (N64)**؛ **C2 cast**؛ **تایپ زیرخط‌دار (N65)**.

### ۳۶-۹) محدودیت‌های باقی‌مانده (صریح)
۱. هیچ‌چیزی از v5.16 و قبل‌تر حذف/خاموش/بازنویسی نشد (md5ها در §۲۹ ثبت‌اند). ۲. H1 همچنان Blocked است؛ تا T سبز کامل نشود و تأیید صریح مالک (§۳۶-۷) صادر نشود، هیچ اجرایی مجاز نیست. ۳. Authenticity همچنان فقط از `EXPECTED_MANIFEST_SHA256` بیرون-بسبه می‌آید. ۴. Coverage کاتالوگ C2 «کامل» فقط در همان فهرست صریح PG17 معتبر است. ۵. fsync syscall success ≠ provider-level durability guarantee. ۶. Protocol A هرگز «ready» ادعا نمی‌کند تا SQL تولیدی در T parse شود. ۷. swap policy بدون اثبات بلاک‌لایه هرگز PASS نمی‌شود. ۸. **TMP بدون اثبات block-layer/fscrypt هرگز PASS نمی‌شود؛ integrity به‌تنهایی هرگز مدرک نیست؛ RC=91 هرگز با هیچ پرچمی bypass نمی‌شود.** ۹. stubهای findmnt/lsblk/dmsetup/fscrypt در QC «قرارداد» خروجی را شبیه‌سازی می‌کنند؛ اثبات نهایی فقط در T روی filesystem دورریختنی است.

### ۳۶-۱۰) جمع‌بندی تحویل
این فایل (`PHASE_01_PLAN_v5.17.md`) یک منبع واحد مستقل است؛ هیچ ارجاع خارجی الزام‌آور برای درک آن وجود ندارد؛ تمام v5.6–v5.16 حفظ‌اند؛ فقط شش FIX باقی‌ماندهٔ ممیزی v5.16 بسته شدند؛ **H1 همچنان BLOCKED است؛ هیچ گیت/ترتیب/۶۱-اکشن/Trigger تغییری نکرده است.** شمارش خطوط/بلوک‌ها و md5/sha256 این فایل در پاسخ تحویل v5.17 گزارش می‌شوند. تأیید v5.17 صرفاً تأیید مستندات است و هیچ مجوز اجرایی ایجاد نمی‌کند.

## ۳۷) پیوست نهایی v5.21 — جدول کامل مقایسهٔ v5.20 → v5.21 (FIX 01–03 فقط) و وضعیت‌های نهایی
### ۳۷-۱) جدول FIX 01–03 (v5.21)
| FIX | شدت (گزارش مالک) | تغییر دقیق | وضعیت | منابع اثبات |
|---|---|---|---|---|
| FIX 01 (v5.21) | **CRITICAL** (swap identity / findmnt) | `swap_policy_check`: (الف) partition — SOURCE `^/dev/[A-Za-z0-9._/-]+$`؛ `MAJ:MIN` `^[0-9]+:[0-9]+$`؛ `TYPE ∈ disk\|part\|crypt\|lvm\|loop\|md`؛ `FSTYPE` غیرخالی `^[A-Za-z0-9._-]+$` — در **هر سه مسیر** پیش از هر نتیجه‌ای (PASS/WAIVED) اعتبارسنجی؛ هیچ فیلد خالی/نامعتبر به none/unknown تبدیل و waiver نمی‌شود؛ (ب) waiver فقط برای swap محلی block-backed با هویت کاملاً معتبر؛ گزارش WAIVED شامل SOURCE/FSTYPE/TYPE/MAJ:MIN کامل است؛ crypt+linear (partial coverage) ⇒ waiver فقط پس از هویت کامل؛ (ج) swap file — `findmnt -n -o SOURCE,FSTYPE` دقیقاً **یک رکورد** و `NF == 2`؛ غیر این ⇒ **۹۱ حتی با `YK_TMP_ALLOW_SWAP=1`**؛ SOURCE و FSTYPE هم به‌صورت مستقل اعتبارسنجی می‌شوند؛ (د) دریافت rc با `set -e`-ایمن شد (`prc=0; dm_crypt_coverage_proof … \|\| prc=$?`) | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION (اجراشده — §۲۸-ط) | V10-21 (۲۴/۲۴)؛ N126–N137؛ §۲۸-ط |
| FIX 02 (v5.21) | **CRITICAL** (fscrypt case-sensitivity) | `fscrypt_proof`: تشخیص پیشوند `Encrypted:` با `awk` و `tolower()` روی هر خط — **همهٔ** حالت‌های حروف بزرگ/کوچک شمرده می‌شوند (شامل `ENCRYPTED:`/`EnCrYpTeD:`/…)؛ هیچ شکل variant از قلم نمی‌افتد؛ فقط کل‌خط canonical `Encrypted: yes` یا `Encrypted: no` پذیرفته می‌شود؛ exactly-one yes⇒**۰**؛ exactly-one no⇒**۱**؛ duplicate/yes+no/yes+maybe/no+maybe/yes+garbage/no+garbage/ENCRYPTED-variant/bare/maybe-only/صفر خط/rc≠۰ ⇒ **۹۱** | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION (اجراشده — §۲۸-ط) | V11-21 (۸/۸) + V8-21 (۱۶/۱۶ بدون رگرسیون)؛ N138–N141؛ §۲۸-ط |
| FIX 03 (v5.21) | **HIGH** (QC شمارش/بازتولید) | تمام شمارش‌ها از خروجی واقعی این جلسه بازاستخراج شدند: A=**۷۶/۷۶**، B=**۹۰/۹۰** (۳۲ فیچر جدید)، C1=**۸/۸**، C2=**۶/۶**، E2E (`set -euo pipefail` واقعی)=**۱۴/۱۴**؛ مجموع=**۱۹۴**؛ Backup/Restore جدا؛ WAIVED≠PASS + گیت منفی؛ نگاشت N126–N145 به fixture؛ **بستهٔ `PHASE_01_PLAN_v5.21-QC/`**: runnerها + stubها + fixtureها + خروجی خام delivery-run + `reproduce.sh` (استخراج region از فایل نهایی → sha256 → parity → slicing → اجرای همهٔ Suiteها) | FIXED IN DOCUMENT + NEEDS STATIC VALIDATION (اجراشده — §۲۸-ط) | V1-21–V17-21؛ §۲۸-ط |

### ۳۷-۲) Changelog دقیق v5.20 → v5.21 (فقط آنچه تغییر کرد)
۱. **Header/نسخه**: v5.20 → v5.21؛ تاریخ سند = ۲۰۲۶-۱۲-۱۹ (آسیا/تهران-مبنا)؛ Source of Truth = `PHASE_01_PLAN_v5.20.md` (md5 `8aad410b9e8151ae0ac189e93a50893c`؛ sha256 `62079ed2a4024cbaf43834c2df90644a1bb3ad5012b3ea8a071e345634d0830c`؛ ۴,۹۳۴ خط؛ ۸۷۳,۰۹۹ بایت؛ توسط مالک **REJECTED** — سه نقص تأییدشده)؛ v5.20 و قبل‌تر دست‌نخورده ماندند (md5ها در §۲۹ ثبت‌اند).
۲. **FIX 01 (v5.21)**: همان §۲۸-ط V10-21؛ هویت swap partition در همهٔ مسیرها اجباری شد؛ findmnt swap file با `NF == 2`؛ هیچ waiver بدون هویت کامل؛ گزارش WAIVED با هویت کامل.
۳. **FIX 02 (v5.21)**: همان §۲۸-ط V11-21؛ prefix با `tolower`؛ canonical-only؛ هیچ duplicate/malformed tolerated نمی‌شود.
۴. **FIX 03 (v5.21)**: §۲۸-ط افزوده شد (اجراهای واقعی این جلسه)؛ §۲۹ ردیف v5.21 افزوده شد؛ این پیوست (§۳۷) به v5.21 به‌روزرسانی شد؛ شمارش ۱۵۴ متعلق به v5.20 است و **قابل‌ارث‌بری نیست**؛ شمارش v5.21 = **۱۹۴**.
۵. **تعارض عمدی با v5.20**: توقع «swap partition با FSTYPE خالی/نامعتبر + flag ⇒ WAIVED» اکنون **۹۱** است؛ «crypt/linear با MAJ:MIN/TYPE/FSTYPE نامعتبر + flag ⇒ WAIVED» اکنون **۹۱** است؛ «findmnt با NF≠2 (ستون اضافی/یک‌ستونی/خالی) ⇒ WAIVED» اکنون **۹۱** است؛ «fscrypt با پیشوند case-variant (`ENCRYPTED:`/`EnCrYpTeD:`) نادیده گرفته می‌شود» اکنون **۹۱** است.
۶. **حذف نشد**: هیچ اصلاح/سندی از v5.20 و قبل‌تر حذف/خاموش/بازنویسی نشد؛ markers به `(v5.21)` ارتقا یافتند (۲+۲)؛ هیچ گیت/ترتیب/۶۱-اکشن/Retail/Vite+React+TS+Supabase/Trigger تغییر نکرد؛ هیچ اتصال Prod/T/CI/Storage/Git انجام نشد؛ **H1 همچنان BLOCKED**.
۷. **parity**: region هر دو اسکریپت SHA-256 = `c744f6b4c322c0bbc47f296e24e6fe30dfcc1a7f4f859a5696385f585cfb2234` (۳۶۳ خط / ۳۶,۲۵۲ بایت؛ پس از تمام ویرایش‌ها از فایل نهایی بازاستخراج شد — هر اختلاف ۱ بایتی ⇒ QC FAIL)؛ بستهٔ QC همراه سند است و `reproduce.sh` همین parity را دوباره تولید می‌کند.
۸. **تأیید v5.21** = فقط مستندات؛ هیچ مجوز اجرایی یا تأیید H1 ایجاد نمی‌کند؛ حسب ابلاغ مالک پس از این نسخه چرخهٔ نسخه‌سازی مستندات پایان می‌یابد — قدم بعدی فقط **آزمون کنترل‌شدهٔ T با گیت‌های مستقل** است.

### ۳۷-۳) NEEDS STATIC VALIDATION (صادقانه؛ همه اجرا شدند)
- `bash -n` ۱۰/۱۰ (syntax-only؛ علاوه بر آن کد policy مستقیماً اجرا شد — §۲۸-ط).
- `compile()` روی ۲/۲ heredoc python (بدون تغییر نسبت به v5.20).
- **اجراهای واقعی fixtureها**: Suite A **۷۶/۷۶**؛ Suite B **۹۰/۹۰** (fixtureهای جدید ۳۲/۳۲)؛ Suite C1 **۸/۸**؛ Suite C2 **۶/۶**؛ Suite E2E (`set -euo pipefail` واقعی) **۱۴/۱۴**؛ **مجموع = ۷۶+۹۰+۸+۶+۱۴ = ۱۹۴؛ ۱۹۴ انتظار/گیت برآورده‌شده؛ ۰ غیرمنتظره** (جزئیات §۲۸-ط V6–V14).
- **تفکیک Backup/Restore:** A: region-۱=۳۸، region-۲=۳۸ | B: region-۱=۴۵، region-۲=۴۵ | C1: region-۱=۴، region-۲=۴ | C2: region-۱=۳، region-۲=۳ | E2E: region-۱=۷، region-۲=۷.
- **تفکیک WAIVED از PASS (کامل):** WAIVED_UNENCRYPTED_SWAP = **۱۰** (Suite B؛ هیچ‌کدام PASS ثبت نشد؛ جزئیات و گیت منفی V12-21)؛ PASS اثبات رمزنگاری = (A:۱۲ = ۶ TMP-proof + ۲ fscrypt-yes + ۴ swap-crypt-all؛ B:۲ swap all-crypt + ۲ fscrypt-yes؛ E2E:۲)؛ «swap خاموش» با RC=۰ (غیر اثباتی): ۴ (A:۲ + B:۲)؛ fixtureهای منفی (RC=۱/۹۰/۹۱) = باقی‌ماندهٔ ۱۹۴.
- parity sha256 (تعریف prefix-anchored روی **فایل نهایی**) = `c744f6b4c322c0bbc47f296e24e6fe30dfcc1a7f4f859a5696385f585cfb2234`؛ ۳۶۳ خط / ۳۶,۲۵۲ بایت؛ byte-identical در هر دو region.
- markers: دقیقاً ۲ خط `YK-POLICY-REGION-BEGIN (v5.21)` + ۲ خط `...-END (v5.21)` در کل سند؛ هیچ marker v5.20 باقی نیست؛ marker در بدنهٔ سند نیست.
- fence زوج = **۸۸** (۴۴ جفت؛ بلاک‌ها: bash=۱۰، sql=۳۱، ts=۱، yaml=۱، بدون‌زبان=۱ ⇒ جمع=**۴۴**)؛ odd backtick = **۰**؛ headings خارج از fence بدون تکرار.
- صفر wildcard FSTYPE؛ صفر `TMP_FSTYPE` از env؛ صفر شرط عمومی `TMP_DISK_RC != 0`؛ صفر پذیرش شبکه/overlay با flag؛ صفر `MAJ:MIN`/TYPE/FSTYPE بدون اعتبارسنجی در مسیر waiver.
- **یادآوری:** شمارش v5.20 (۱۵۴) مربوط به v5.20 است و این سند آن را به ارث نمی‌برد؛ شمارش معتبر این نسخه **۱۹۴** است — این بخش مرجع شمارش است.

### ۳۷-۴) موارد Blocked + وضعیت تمام گیت‌ها (هیچ‌کدام اجرا نشده‌اند)
۱. **SEC-ROT** — Blocked. ۲. **H1** — Backup/Restore واقعی T — **BLOCKED**. ۳. **Pre-M3/M1/M2/M3/Post-M3/M4/M5** — NOT AUTHORIZED. ۴. **M4-A** — فقط استثنای M4-A-EXC. ۵. **D1/گزارش نهایی** — وابسته. ۶. **PR-KS/T0 (CI)** — NOT AUTHORIZED. ۷. **ACL Full Fidelity** — ۷ لایهٔ سبز در T لازم است. ۸. **Protocol A روی Prod** — هرگز بدون تأیید شما. ۹. **Prod execution** — هرگز در این فاز. ۱۰. **حذف مقصد Tainted/قرنطینه** — فقط تصمیم شما. ۱۱. **تأیید v5.21** — این سند فقط مستندات اصلاح‌شده است. ۱۲. **v5.20** — **REJECTED توسط مالک** (سه نقص؛ این سند آن‌ها را می‌بندد).

### ۳۷-۵) Remaining Blockers (صریح)
- H1 = **BLOCKED** (Backup/Restore واقعی T هرگز اجرا نشده؛ هیچ‌کدام از N1–N145 اجرا نشده‌اند).
- SEC-ROT — Blocked. M4-A — فقط به‌عنوان استثنای M4-A-EXC. Test/Backup/Restore/Migration/SQL/CI/Prod — هیچ‌کدام مجوز ندارند. v5.21 به‌تنهایی هیچ‌کدام را باز نمی‌کند.
- طبق ابلاغ مالک پس از v5.21: «no document version cycle; only controlled T validation with independent gates» — دیگر چرخهٔ اصلاح مستندات وجود ندارد؛ قدم بعدی فقط T با گیت‌های مستقل است و هر یافتهٔ T جداگانه ثبت/ممیزی می‌شود.

### ۳۷-۶) NEEDS TEST IN T (هرگز Prod؛ هیچ‌کدام اجرا نشده‌اند)
| FIX | fixtureها (§۲۸-ط) |
|---|---|
| FIX 01 (v5.21) | N126–N137 |
| FIX 02 (v5.21) | N138–N141 |
| FIX 03 (v5.21) | N142 (E2E)؛ N143 (گیت منفی)؛ N144 (dmsetup غایب)؛ N145 (parity) |
| FIX 01–03 (v5.20) | N96–N125 (بدون تغییر انتظار؛ stub) — **روی دستگاه واقعی فقط در T** |
| FIX 01–06 (v5.19) | N73–N95 (LUKS/SWAP/fscrypt) |
| قبل‌تر | N1–N72 |
تمام N1–N145 همچنان NEEDS TEST IN T باقی‌اند؛ هیچ‌کدام اجرا نشده‌اند.

### ۳۷-۷) NEEDS OWNER APPROVAL
۱. **تأیید v5.21 (document-only)** — مجوز هیچ اجرایی نیست. ۲. **`YK_TAINT_REGISTRY`** (item 27). ۳. **سیاست swap T** (item 28). ۴. **سطح durability filesystem T** (item 29). ۵. **Protocol A vs B** (item 30). ۶. **`dmsetup` نصب در T؟** (item 31). ۷. **`YK_TMP_ALLOW_FSCRYPT=1`** (item 32). ۸. **`YK_TMP_ALLOW_DISK=1`** — فقط FSTYPE محلی شناخته‌شدهٔ allowlist + block + ثبت H1. ۹. **TMP روی دیسک در T** (item 33). ۱۰. **تأیید اجرای T** (N1–N145). ۱۱. **ممنوعیت Prod پابرجا** است. ۱۲. **پذیرش ریسک crypt+integrity در دو Segment؟** — عمدی FAIL/۹۱ است؛ فقط با تصمیم صریح و مستند شما بازنگری می‌شود. ۱۳. **`YK_TMP_ALLOW_SWAP=1`** — فقط swap محلی block-backed کاملاً شناسایی‌شده (پس از v5.21: بدون هیچ فیلد ناقص)؛ ثبت H1 با `WAIVED_UNENCRYPTED_SWAP` (نه PASS) الزامی است؛ شبکه/overlay/ناشناخته/malformed هرگز مجاز نیست.
**هیچ‌کدام از این‌ها این سند را به مجوز اجرا تبدیل نمی‌کند.**

### ۳۷-۸) NEEDS TEST IN T (فهرست ممیزی‌محور؛ هیچ‌کدام اجرا نشده‌اند)
- **TMP واقعی**: ext4 روی LUKS؛ dm-crypt همه-crypt + dmsetup؛ dm-crypt با integrity+crypt در Segmentهای جدا ⇒ FAIL؛ gap/overlap؛ fscrypt فعال/شکست/ابهام (خروجی `fscrypt status` واقعی)؛ TOCTOU با دگرگونی واقعی Mount ID و TARGET.
- **Swap واقعی**: swap partition/swapfile رمزنگاری‌شده (LUKS واقعی)؛ waiver روی swap محلی واقعی با هویت کامل (SOURCE/FSTYPE/TYPE/MAJ:MIN) با ثبت `WAIVED_UNENCRYPTED_SWAP`؛ همان روی NFS/Overlay ⇒ باید ۹۱ بماند؛ findmnt واقعی با ستون اضافی/ناقص ⇒ ۹۱؛ dmsetup واقعی روی Mapper واقعی.
- **fscrypt واقعی**: خروجی واقعی `fscrypt status` با هر ترکیب حروف (`ENCRYPTED:` و …)؛ ابهام/duplicate ⇒ ۹۱.
- **Protocol A/B کامل**؛ **ACL ۷ لایه**؛ **Manifest N49**؛ **fsync شکست (N57)**؛ **FAILED/TAINTED + registry (N62)**؛ **Polluted libpq env (N64)**؛ **C2 cast**؛ **تایپ زیرخط‌دار (N65)**.

### ۳۷-۹) محدودیت‌های باقی‌مانده (صریح)
۱. هیچ‌چیزی از v5.20 و قبل‌تر حذف/خاموش/بازنویسی نشد (md5ها در §۲۹ ثبت‌اند). ۲. H1 همچنان Blocked است؛ تا T سبز کامل نشود و تأیید صریح مالک صادر نشود، هیچ اجرایی مجاز نیست. ۳. Authenticity همچنان فقط از `EXPECTED_MANIFEST_SHA256` بیرون-بسبه می‌آید. ۴. Coverage کاتالوگ C2 «کامل» فقط در همان فهرست صریح PG17 معتبر است. ۵. fsync syscall success ≠ provider-level durability guarantee. ۶. Protocol A هرگز «ready» ادعا نمی‌کند تا SQL تولیدی در T parse شود. ۷. swap policy بدون اثبات بلاک‌لایه هرگز PASS نمی‌شود؛ waiver فقط محلی block-backed کاملاً شناسایی‌شده با ثبت `WAIVED_UNENCRYPTED_SWAP` است. ۸. **TMP بدون اثبات block-layer/fscrypt هرگز PASS نمی‌شود؛ integrity به‌تنهایی یا در Segment جدا هرگز مدرک نیست؛ RC=91 هرگز با هیچ پرچمی bypass نمی‌شود؛ FSTYPE/TARGET/MountID/MAJ:MIN نامعتبر هرگز پذیرفته نمی‌شوند.** ۹. stubها در QC «قرارداد» خروجی را شبیه‌سازی می‌کنند؛ اثبات نهایی فقط در T روی filesystem دورریختنی است. ۱۰. **شمارش ۱۹۴ فقط بازتاب این جلسه است**؛ T ارقام واقعی خودش را خواهد داشت؛ هیچ عددی در این سند جایگزین آزمون T نیست. ۱۱. بستهٔ `PHASE_01_PLAN_v5.21-QC/` حاوی runnerها و خروجی خام delivery-run است؛ `reproduce.sh` آن را از فایل نهایی از نو می‌سازد — هر انحرافی نسبت به مقادیر V4-21/V17-21 یعنی سند تغییر کرده و QC باطل است.

### ۳۷-۱۰) جمع‌بندی تحویل
این فایل (`PHASE_01_PLAN_v5.21.md`) یک منبع واحد مستقل است؛ هیچ ارجاع خارجی الزام‌آور برای درک آن وجود ندارد؛ تمام اصلاحات v5.6–v5.20 حفظ‌اند؛ **سه نقص تأییدشدهٔ مالک در v5.20 (CRITICAL-01 fscrypt case-sensitivity / CRITICAL-02 swap identity validation / HIGH-01 findmnt NF≠2) با این نسخه بسته شدند**؛ **H1 همچنان BLOCKED است؛ هیچ گیت/ترتیب/۶۱-اکشن/Trigger تغییری نکرده است.** md5/sha256 این فایل در پاسخ تحویل گزارش می‌شوند.
**① changelog v5.20 → v5.21** (§۳۷-۲) · **② FIX reports با خروجی واقعی** (§۲۸-ط) · **③ fixtures مثبت/منفی** (§۲۲؛ N126–N145) · **④ parity SHA-256 هر دو region** = `c744f6b4c322c0bbc47f296e24e6fe30dfcc1a7f4f859a5696385f585cfb2234` (۳۶۳ خط/۳۶,۲۵۲ بایت؛ byte-identical) · **⑤ شمارش‌های دقیق** (bash=۱۰/۱۰؛ compile=۲/۲؛ fence=**۸۸**؛ odd-backtick=**۰**؛ blocks=**۴۴**؛ Suiteها: A=۷۶ [Backup ۳۸+Restore ۳۸]، B=۹۰ [۴۵+۴۵؛ NEW=۳۲/۳۲]، C1=۸/۸، C2=۶/۶، **E2E=۱۴/۱۴**؛ **مجموع=۱۹۴**) · **⑥ NEEDS TEST IN T:** تمام N1–N145 (§۳۷-۶)؛ هیچ‌کدام اجرا نشده‌اند · **⑦ NEEDS OWNER APPROVAL:** §۳۷-۷ (تأیید v5.21؛ سیاست swap با WAIVED ثبت H1؛ dmsetup در T؛ ...) · **⑧ Blockers:** H1=**BLOCKED** + SEC-ROT + M4-A + سایر (§۳۷-۴/۳۷-۵) · **⑨ md5 + sha256 این فایل** در پاسخ تحویل ثبت شد · **⑩ بستهٔ QC:** `PHASE_01_PLAN_v5.21-QC/` (runnerها + stubها + fixtureها + خروجی خام + `reproduce.sh`) همراه سند تحویل می‌شود.
طبق ابلاغ مالک، **v5.21 آخرین نسخهٔ مستنداتی این چرخه است**؛ پس از بازبینی و تصمیم مستقل مالک، حرکت بعدی فقط **آزمون کنترل‌شدهٔ T با گیت‌های مستقل جداگانه و نتایج ثبت‌شده** است — نه نسخهٔ مستنداتی جدید. تأیید v5.21 صرفاً تأیید مستندات است و هیچ مجوز اجرایی ایجاد نمی‌کند. **H1 تا T سبز کامل + تأیید صریح مالک BLOCKED می‌ماند؛ هیچ Prod/T/CI/Storage/Git بدون مجوز اجرا نمی‌شود.**

## ۳۸) پیوست MASTER ENGINEERING DIRECTIVE — یک‌گذر اصلاح جامع (one-pass) روی دو Policy Region — ۲۰۲۶-۱۲-۲۱ (از دستور صریح مالک)

> این پیوست نتیجهٔ **MASTER ENGINEERING DIRECTIVE — PHASE 01** (مالک، ۲۰۲۶-۱۲-۲۱) است: رفع **همهٔ** نقص‌های امنیتی/منطقی/اجرایی/تستیِ قابل‌پیش‌بینی در دو Policy Region **در یک مرحله**؛ patch تکه‌تکه ممنوع؛ اعتماد به PASSهای قبلی ممنوع (هیچ چیزی از PASSهای پیشین به‌عنوان مدرک پذیرفته نشد؛ همه‌چیز از نو اجرا و شمارش شد)؛ نسخهٔ سند همان **v5.21-errata** است؛ `PHASE_01_PLAN_v5.21.md` دست‌نخورده (md5 `5cd617476ec7aa0f4250a117faa7ae0d`)؛ markers همان `(v5.21)`؛ چرخهٔ نسخهٔ جدید (v5.22) **ایجاد نشد**؛ Retail-only، قرارداد ۶۱ اکشن، معماری Vite+React+TypeScript+Supabase، Triggerهای موجودی، ترتیب گیت‌ها — هیچ‌کدام تغییر نکردند؛ no Supabase/SQL/Migration/Prod/T؛ no network calls؛ هیچ ادعای تأیید H1/مجوز اجرا وجود ندارد.

### ۳۸-۱) فازهای ابلاغی و نحوهٔ انجام
- **Phase 2 (تأیید باگ):** `_yk_swap_proof` از process substitution (`done < <(awk 'NR>1 && NF==5 { print $1 }' "${swaps}")`) برای انتقال خروجی parser به حلقهٔ اثبات استفاده می‌کرد؛ rcِ awk بلعیده می‌شد (awk rc=7 با خروجی ظاهراً معتبر ⇒ نتیجهٔ نهایی rc=0 با STATE=encrypted — fail-open تأییدشده با اجرای واقعی).
- **Phase 3 (معماری Snapshot-Based Parser — اجباری و پیاده‌شده):** (۱) خواندن یک‌بار ورودی با `_yk_stream_hex cat -- file` (هیچ خروجی ابزار مستقیماً به متغیر/پایپ بدون rc-check نمی‌رسد)؛ (۲) `_yk_hex_precheck` روی همان snapshot (multiline + TAB پروانه در مسیر swaps)؛ (۳) **یک** `LC_ALL=C awk` واحد روی همان snapshot: header دقیقاً `Filename/Type/Size/Used/Priority`؛ هر رکورد دقیقاً ۵ فیلد؛ `Size/Used ^[0-9]+$`؛ `Priority ^-?[0-9]+$`؛ Type فقط `partition|file|multifile`؛ خروجی ساختاریافته `COUNT=<n>` سپس `SRC=<path>` به ازای هر رکورد؛ (۴) `mapfile -t` در bash (بدون process substitution، بدون pipe، بدون word-splitting/glob): خط اول باید `COUNT=^[0-9]+$` باشد؛ تعداد خطوط دقیقاً `COUNT+1`؛ همهٔ خطوط بعدی `SRC=` با مسیر مطلق+allowlist `^/[A-Za-z0-9._/-]+$`؛ تعداد پردازش‌شده==COUNT؛ (۵) **بازخوانی entry و مقایسهٔ بایت‌محور با snapshot** پیش از صدور `off` و پس از اثبات همهٔ رکوردها؛ هر تغییر قابل‌تشخیص ⇒ **۹۱**؛ مستند: snapshot اتمیک نیست و هیچ ادعای atomicity در برابر تغییرات هم‌زمان کرنل مطرح نمی‌شود.
- **Phase 4 (ممیزی pipelineها — exhaustive):** اسکن مکانیکی همهٔ `|` (غیر از `||`)، همهٔ `$()`، همهٔ `<(`/`>(` در هر دو region (ببینید جدول ۳۸-۲). نتیجهٔ نهایی: `<(` = ۰؛ `>(` = ۰؛ هیچ `|| true` / پیش‌فرض موفقیت / rc بلعیده‌شده در مسیر اثبات باقی نماند؛ هر pipeline بازمانده در subshellِ `set -o pipefail` و با `LC_ALL=C` اجرا و rc آن صریح map می‌شود (ابزار شکست‌خورده/خروجی ناقص ⇒ **۹۱**، هرگز PASS)؛ grep فقط rc=۱ با معنی شناخته‌شده پذیرفته می‌شود؛ هر rx=غیر۱ ⇒ UNKNOWN.
- **Phase 5 (استاندارد پیاده‌سازی):** allowlist به‌جای denylist؛ اعتبارسنجی کامل ساختار خروجی ابزار؛ رد CR/NUL/بایت کنترلی/چندخطی/دادهٔ ناقص؛ LC_ALL=C در parserها؛ اعتبارسنجی per-device؛ کوتیشن کامل؛ `--` برای pathها؛ no eval؛ هیچ word-splitting؛ هیچ env-proof state؛ پاک‌سازی کامل internal proof state پیش از اثبات و set فقط پس از اثبات؛ rc سه‌حالته PASS(0)/FAIL(1)/UNKNOWN(91)؛ UNKNOWN هرگز waiver-eligible نیست؛ waiver≠encryption؛ هیچ success cache پیش از پایان اثبات کل؛ no temp file در مسیر swap؛ no tempfile پیش از backing proofِ /tmp؛ ownership/600/cleanup برای فایل موقت‌ها؛ هیچ ادعای SSD/CoW secure-delete.
- **Phase 6 (قرارداد SWAP حفظ شد):** off+valid⇒۰؛ all-swaps-encrypted⇒۰؛ plain local block-backed بدون waiver⇒۹۰؛ همان + waiver صریح⇒۰+`STATE=waived`؛ tool/parser fail/partial/loop/NFS/CIFS/overlay/unknown/dmsetup fail/malformed⇒۹۱؛ هر UNKNOWN⇒نتیجهٔ کل UNKNOWN؛ ترتیب تصمیم: اعتبارسنجی کامل input → هویت per-device → ancestry proof → dm-crypt coverage proof → جمع همهٔ recordها → snapshot re-read consistency → final state → WAIVED فقط اگر مجاز.
- **Phase 7 (توابع مشترک ممیزی شدند):** `_yk_stream_hex`, `_yk_hex_precheck`, `_yk_hex_decode`, `_yk_exact_value_ok`, `_yk_raw_scalar`, `_yk_ancestry_ok`, `_yk_swap_proof`, `swap_policy_check`, `dm_crypt_coverage_proof`, `_yk_scratch_prove`, `_yk_tmpfile`, `_yk_tmpfile_raw`, `_yk_raw_has_nul`, `_yk_last_byte_hex`, `_yk_realpath_exact`, `fscrypt_proof`, `tmp_disk_encryption_check`, TMP/SWAP cache/bootstrap — برای هرکدام: tool failure detectable شد؛ partial output هرگز ظاهراً معتبر پذیرفته نمی‌شود؛ هیچ status در pipeline گم نمی‌شود؛ هیچ بخشی از منطق از طریق `set -e` تنها کنترل نمی‌شود؛ هیچ env bypass؛ هیچ call-order circularity/premature cache. یافته‌های این فاز در جدول ۳۸-۲ ثبت‌اند و همگی بسته شدند؛ Backup≡Restore حرف‌به‌بایت (extract از فایل نهایی ⇒ sha256 `0d13d1d3…`).
- **Phase 8 (تست‌های D1–D14 — اجباری؛ هر دو Region مستقل):** فایل `d_master_directive.sh` افزوده شد؛ **۵۶/۵۶ PASS** (Backup ۲۸/۲۸ + Restore ۲۸/۲۸)؛ جزئیات §۳۸-۴.
- **Phase 9 (رگرسیون + static):** همهٔ Suiteها بدون هیچ حذف/تضعیف تست دوباره اجرا شدند: A=۷۶/۷۶ · B=۹۰/۹۰ · E=۴۶/۴۶ · RAW=۲۲۰/۲۲۰ · D=۵۶/۵۶ · C1=۸/۸ · C2=۶/۶ · E2E=۱۴/۱۴ + CRITICAL=۶/۶ · F=۲۴/۲۴ · F15=۲۸/۲۸ ⇒ **۶۰۲/۶۰۲**؛ `bash -n` هر دو region + همهٔ sliceها؛ اسکن process substitution؛ sha256 parity = `0d13d1d348af3a1aa5ed01d4d233038bd1f8fe8be1b874e2bdb6c9100c2d30a9` (۷۸۲ خط/۸۰,۶۲۲ بایت هر دو)؛ slicing byte-identical؛ `reproduce.sh` ⇒ OVERALL: PASS (جزئیات Candidate (12): §۳۸-۸).
- **Phase 10–12:** هیچ تغییر out-of-scope؛ بدون v5.22؛ base دست‌نخورده؛ هیچ gate باز نشد؛ تحویل فقط به‌عنوان candidate برای ممیزی مالک (§۳۸-۶).

### ۳۸-۲) یافته‌ها و رفع‌ها (ریشهٔ نقص → رفع → تأیید)
| ID | فاز | ریشهٔ نقص (اثر امنیتی) | رفع (هر دو Region، byte-identical) | تأیید |
|---|---|---|---|---|
| F-01 | P2/P3 | `_yk_swap_proof`: parser-خروجی از طریق process substitution به حلقه می‌رفت؛ rcِ awk بلعیده می‌شد؛ awk rc=7 + خروجی «ظاهراً معتبر» ⇒ **fail-open به encrypted** | معماری Snapshot-Based Parser کامل (§۳۸-۱/Phase 3)؛ process substitution حذف؛ هیچ temp file؛ هیچ word-splitting روی SRC | Suite D: D1,D2,D3,D4a/b,D6a–d,D12,D13a/b ×۲؛ RAW P9-D1…D6 ×۲؛ E2E ×۲ |
| F-02 | P2/P3 | `_dt=$(_yk_hex_decode "$_h")` newlineهای پایانی را می‌بلعید ⇒ خط خالیِ انتهای جدول dmsetup نامرئی ⇒ `n_badline=0` (باید ۹۱) | حذف capture؛ decode مستقیماً به awk/sort لوله می‌شود؛ `set -o pipefail` + `LC_ALL=C` + صریح rc→۹۱ | RAW `E2-H dmsetup table +trailing blank line+flag` ×۲ (پیش‌رفع rc=۰؛ پس‌رفع rc=۹۱) |
| F-03 | P4 | `cov=$(…) \|\| cov=BAD` — شکستِ ابزارِ coverage با FAIL(۱) یکسان می‌شد؛ باید UNKNOWN(۹۱) باشد | نشانگر `cov=ERROR` ⇒ **۹۱**؛ فقط BADِ چاپ‌شده توسط awk (gap/overlap/start≠۰/duplicate) ⇒ FAIL(۱) | §۳۸-۳؛ RAW converged cases |
| F-04 | P4 | چند pipeline بدون `pipefail`: آمار ancestry (partition/file/tmp-disk)، `_yk_ancestry_ok`، TMP snapshot awkes، `_yk_raw_scalar`، `fscrypt_proof` awk، `findmnt/lsblk/dmsetup` type/majmin grep-pipes، `tr|cmp`، `tr|wc`، `printf|tr`، `printf|grep` | همه در subshellِ `(set -o pipefail; …)` با `LC_ALL=C`؛ هر rc غیرصفر ⇒ ۹۱/۱ صریح؛ `_yk_ancestry_ok` از `set -o pipefail` سراسری تابع به subshell ایزوله شد (no caller-scope leak) | اسکن مکانیکی؛ Suite D/RAW/E2E (هر دو region) |
| F-05 | P4/P7 | `read -r` بدون rc-check روی دادهٔ parse شده: `crypt_hit`/`luks_hit`/`cname`، `crypt_hit2`/`cn2`، `ssrc sfst`، `_an3_crypt`/`_an3_luks`/`_an3_name`، `n_status n_yes n_no n_bad n_blank` | همهٔ `read -r`ها `|| {… return 91}` | bash -n؛ RAW/D (مسیرهای block/ancestry/fscrypt) |
| F-06 | P7 | `_btype`/`_bmaj` (شاخهٔ TMP block-backed) بدون rc-check پس از decode استفاده می‌شد | `|| return 91` | RAW E2H-tmp؛ Suite D |
| F-07 | P4 | `head -c1` در `_yk_realpath_exact` بدون rc-check (تصادفاً fail-closed بود) | صریح: rc≠۰ ⇒ `realpath-head` ⇒ ۹۱ | RAW/E (مسیر realpath) |
| F-08 | P7 | `_yk_last_byte_hex`/`_yk_raw_has_nul`: `printf|tr` بدون pipefail | pipefail subshell + explicit rc | RAW tail/last-byte cases |
| F-09 | P3 | خروجی parser به‌عنوان لیست SRC بدون allowlist/تعداد دقیق مصرف می‌شد (بالقوه word-splitting/glob روی مسیرها) | `mapfile` + `SRC=` prefix اجباری + allowlist `^/[A-Za-z0-9._/-]+$` + تعداد خطوط دقیقاً COUNT+1 + پردازش‌شده==COUNT | Suite D: D6c,D12,D13a/b؛ RAW P9-D2 |
| F-10 | P3 | TOCTOU: snapshot بین خوانش/اعتبارسنجی و تصمیم می‌توانست تغییر کند ⇒ ادعای off/encrypted با دادهٔ ناسازگار | بازخوانی و مقایسهٔ هگز پیش از `off` و پس از پایان اثبات همهٔ رکوردها؛ هر تفاوت ⇒ **۹۱**؛ limitation مستند (snapshot اتمیک نیست) | Suite D: D4a,D4b؛ RAW P9-D4c |
| F-11 | P5/P6 | «خروجی ظاهراً معتبر + rc غیرصفر» در برخی مسیرها فقط با grep کنترل می‌شد؛ `set -e` به‌عنوان کنترل تنها کافی نبود؛ success cache زودهنگام ممکن بود | rc ابزار + rc decode + rc awk/grep — هر سه مستقل؛ هیچ `\|\| true`؛ no success cache پیش از پایان اثبات کل (`YK_SCRATCH_PROVEN=1` فقط پس از BOTH backing+swap)؛ env هرگز مدرک نیست؛ internal proof state ابتدا پاک، فقط پس از اثبات set | Suite D: D1,D3,D5d,D8,D9,D10,D11,ENV؛ RAW E-P7/E-P9؛ C1 |
| F-12 | P8/P9 | runnerهای قبلی معماری «خواندن واحد» را آزمایش نمی‌کردند؛ D1–D14 روی کد جدید لازم بود | `d_master_directive.sh` (۲۸ مورد × ۲ Region = ۵۶)؛ `raw_matrix.sh` به قرارداد snapshot جدید به‌روز شد (P9-D4a: خواندن snapshot دقیقاً ۲×؛ P9-D4c: تغییر snapshot ⇒ ۹۱)؛ stub `bin/awk` با knobهای `STUB_AWK_SWAP_*` + alias برای `STUB_AWK_EXTRACT_*`؛ stub جدید `bin/tr` (`STUB_TR_FAIL=1`)؛ fixtures جدید `swaps_bad_header`, `swaps_blank_record`؛ reproduce.sh: Suite D با گیت ۵۶/۰ افزوده شد | §۳۸-۳؛ raw-delivery-run/suite_D_out.txt |
| F-13 | P5 | آمار ancestry با دو پایپ مستقل (رسیدگی fonts) و `case "${crypt_hit} ${luks_hit}"` ترکیبی اعتبارسنجی می‌شد | یک awk واحد pipefail + `read -r` با rc + اعتبارسنجی عددی **مستقل** برای هر دو فیلد | Suite D: D10؛ RAW |
| F-14 | P4 | `printf '%s' "$_anc_text"` truncation جدید روی خطوط؟ — بررسی شد: ancestry validation پیش از stats، هر خط خالی/خراب را رد می‌کند؛ stats فقط شمارش روی خطوط سالم می‌کند؛ متن برای stat مصرف می‌شود نه برای تصمیم PASS/FAIL؛ **ریسک باقیمانده = none** (ثبت صریح) | — | §۳۸-۳ |

### ۳۸-۳) ممیزی مکانیکی pipelineها — روش و نتیجهٔ نهایی
- شمارش همهٔ `|` تکی (به‌جز `||`)، همهٔ `$()`، همهٔ `<(`/`>(` در بدن هر دو region انجام شد؛ هر مورد بازمانده یا (الف) در subshellِ `set -o pipefail` + `LC_ALL=C` با rc صریح است، یا (ب) case-pattern/comment/allowlist است؛ هیچ مقامی بدون کنترل rc باقی نماند؛ `<(` = ۰، `>(` = ۰، `cov=BAD` حذف شد، `set -e` به‌عنوان کنترل تنها در هیچ مسیر اثباتی نیست.
- تمام مصرف‌کننده‌های خروجی ابزار (decode→awk/grep) یا مستقیماً pipe می‌شوند (ساختار newline حفظ می‌شود) یا روی مقادیر ازپیش‌اعتبارسنجی‌شده (بدون بایت کنترل) capture می‌شوند؛ هیچ ساختاربایت‌ای از capture عبور نمی‌کند مگر پس از precheck سخت (مسیر skalar).
- parity: extract از **همین فایل** (regex `(?ms)^# ===== YK-POLICY-REGION-BEGIN \(v5\.21\).*?\n(.*?)^# ===== YK-POLICY-REGION-END \(v5\.21\)`) ⇒ region-۱ و region-۲ هر دو sha256 = `0d13d1d348af3a1aa5ed01d4d233038bd1f8fe8be1b874e2bdb6c9100c2d30a9` — **۷۸۲ خط / ۸۰,۶۲۲ بایت؛ بایت‌به‌بایت یکسان**.

### ۳۸-۴) تست‌های D1–D14 (هر دو Region؛ `d_master_directive.sh`؛ خام: `raw-delivery-run/suite_D_out.txt`)
| # | سناریو (×۲ Region) | انتظار | نتیجه |
|---|---|---|---|
| D1 | swap-parser awk partial output + RC=7 (با و بدون print جزئی) | ۹۱ | PASS×۲ |
| D2 | swap-parser awk empty extraction (rc=۰) ⇒ هیچ رکورد ساختگی | ۹۱ | PASS×۲ |
| D3 | swap-parser fail + `YK_TMP_ALLOW_SWAP=1` | ۹۱ | PASS×۲ |
| D4 | snapshot تغییر بین خواندن و تصمیم/پایان اثبات (header-only و crypt partition) | ۹۱ | PASS×۲ |
| D5 | mixed multi-swap: two-crypt⇒۰(encrypted)؛ crypt+plain⇒۹۰؛ +flag⇒۰(waived)؛ loop در ancestry +flag⇒۹۱ | طبق قرارداد | PASS×۸ (۴×۲) |
| D6 | رکورد malformed میان رکوردهای سالم (Priority / SOURCE غیرمطلق / GARBAGE line / body) | ۹۱ | PASS×۸ |
| D7 | cat خروجی معتبر سپس RC≠۰ | ۹۱ | PASS×۲ |
| D8 | od غیرصفر | ۹۱ | PASS×۲ |
| D9 | tr غیرصفر (`STUB_TR_FAIL=1`) | ۹۱ | PASS×۲ |
| D10 | awk ancestry-stats partial + fail | ۹۱ | PASS×۲ |
| D11 | awk dmsetup partial + fail (RC=7) | ۹۱ | PASS×۲ |
| D12 | header-only معتبر | ۰ / `STATE=off` | PASS×۲ |
| D13 | header ستون‌اشتباه / رکورد خالی میان body | ۹۱ | PASS×۲ |
| D14 | همهٔ سناریوها تحت `set -euo pipefail` (header-only⇒۰؛ encrypted⇒۰؛ plain⇒۹۰؛ bad header⇒۹۱؛ awk-fail⇒۹۱؛ plain⇒۹۰) | همان قرارداد RC | PASS×۱۲ |
| ENV | env `YK_SWAP_STATE=encrypted YK_SCRATCH_PROVEN=1` هرگز اثبات را دور نمی‌زند | ۹۰، state=none | PASS×۲ |
| جمع | ۲۸ مورد × ۲ Region | — | **۵۶/۵۶ PASS؛ mktemp_calls=0 و files_remaining=0 در هر مورد؛ هیچ `WAIVED`/`encrypted` با rc≠۰ ثبت نشد** |

### ۳۸-۵) محدودیت‌ها و ریسک‌های باقی‌مانده (صریح)
1. **Snapshot اتمیک نیست**: اصل محدودیت userspace؛ دو خوانش متوالی هر تغییر قابل‌تشخیص را می‌گیرند؛ تغییرات هم‌زمان کرنل میان دو خوانش خارج از توان هر بررسی userspace است و این سند/gate هرگز ادعای atomicity نمی‌کند.
2. stubها قرارداد خروجی را شبیه‌سازی می‌کنند؛ اثبات نهایی فقط روی filesystem دورریختنی در T ممکن است؛ هیچ test/T/prod اجرا نشده.
3. SSD/journaling/CoW/snapshot هیچ absolute برای secure-delete نمی‌دهد؛ swap خاموش فقط «بهترین حالت» است.
4. fscrypt مدرک block-layer encryption نیست و هرگز در مسیر swap پذیرفته نمی‌شود (فقط با `YK_TMP_ALLOW_FSCRYPT=1` برای همان دایرکتوری).
5. `integrity` در Segment جدا هرگز مدرک رمزنگاری نیست؛ crypt+linear هرگز PASS نمی‌دهد (Fail/۹۱؛ فقط waiver با ثبت صریح `WAIVED_UNENCRYPTED_SWAP`).
6. RC=۹۱ هرگز با هیچ پرچمی bypass نمی‌شود؛ RC=۹۰ یعنی «swap روشن بدون اثبات» — نه waiver و نه PASS.
7. **شمارش ۶۰۲** (A=۷۶ B=۹۰ E=۴۶ RAW=۲۲۰ D=۵۶ C1=۸ C2=۶ E2E=۱۴ CRITICAL=۶ F=۲۴ F15=۲۸) فقط بازتاب همین اجرا است؛ T ارقام واقعی خودش را خواهد داشت؛ هیچ عددی جایگزین آزمون T نیست.
8. هیچ gateای (H1/T/SEC-ROT/Prod) باز نشده؛ هیچ عملیات Supabase/SQL/Migration/Backup/Restore واقعی انجام نشده؛ no secrets shown/logged؛ هیچ call خارجی؛ فایل‌های `.arena`/credentials لمس نشدند.

### ۳۸-۶) وضعیت نهایی این پیوست
- همهٔ in-scope defectهای شناخته‌شدهٔ دو Policy Region بسته شدند؛ هیچ مسیر parser/tool error به PASS تبدیل نمی‌شود؛ partial/full error-injection تست شد (D1–D14 + raw E-P7/E-P9 + ENV + C1)؛ Backup≡Restore بایت‌محور؛ هیچ regression (همهٔ Suiteهای قبلی بدون حذف/تضعیف تست دوباره اجرا و سبز شدند)؛ اسناد و خروجی خام بازتولیدپذیرند (`reproduce.sh` ⇒ OVERALL: PASS).
- اگر مالک نقصی بیابد: تابع/خط/علت/اثر امنیتی آن در گزارش تحویل ثبت شود؛ تصمیم نهایی با مالک است؛ این پیوست هیچ مجوز اجرایی یا تأییدیه ایجاد نمی‌کند.
- **H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN.** این candidate فقط ورودی ممیزی مستقل مالک است.

### ۳۸-۷) بستن رأی REJECTED مالک روی Candidate (8) — ۲۰۲۶-۱۲-۲۱ (دور دوم تحویل)
**یافتهٔ مالک (بازتولید مستقل، تأییدشده):** فایل تحویلی `…-CANDIDATE.md` در مسیر تحویل خارج از بسته (`~/yehja/PHASE_01_PLAN_v5.21-errata-CANDIDATE.md`، sha256 `7ad5d46a…`) بایت‌به‌بایت با Candidate (7) و نسخهٔ موجود در آرشیو v9 یکسان بود؛ README همان بسته ادعاهای MASTER (§۳۸، Snapshot Parser، ۶۸۶ خط، `227be1d3…`) را از کد واقعی آن فایل نداشت؛ ریشهٔ اختلاف: اصلاح MASTER در بستهٔ داخلی انجام شده بود ولی **فایل نقطهٔ تحویل مالک به‌روزرسانی نشده بود**. بازبینی مستقل این فایل (extract regions) نشان داد: sha256 هر دو region = `ca48b0dc…` (۶۰۳ خط)، `<(awk 'NR>1 && NF==5 …')` در region (خطوط ۲۲۴/۸۲۶ سند)، `cov=$(…) || cov=BAD` (خط ۲۶۷) — دقیقاً همان دو نقص.
**اقدامات دور دوم (این تحویل):**
1. فایل `7ad5d46a…` به‌عنوان شواهد مردود در `archive/PHASE_01_PLAN_v5.21-errata-CANDIDATE-7ad5d46a-REJECTED.md` بایگانی شد (هش بایت‌محور ثبت).
2. فایل نقطهٔ تحویل مالک با همین سند نهایی (regions `227be1d3…`) **جایگزین** شد؛ علاوه بر آن کپی یکسانِ همین سند در `archive/PHASE_01_PLAN_v5.21-errata-CANDIDATE-MASTER-FINAL.md` قرار گرفت و `reproduce.sh` parity دو فایل را بایت‌محور بررسی می‌کند (هر اختلاف ⇒ FAIL).
3. **CRITICAL-01 (fail-open swap parser):** معماری snapshot این سند (§۳۸-۱/Phase 3) همین مسیر را حذف کرده است؛ بازتولید اجباری در `critical_scenarios.sh` اجرا و باید ۹۱ بدهد (هر دو region).
4. **CRITICAL-02 (sort/awk tool failure ⇒ waiver):** `cov=ERROR` ⇒ ۹۱ (TOOL FAILURE ≠ CRYPTOGRAPHIC FAILURE)؛ بازتولید اجباری با `STUB_SORT_FAIL=7` و `STUB_SORT_LATEFAIL=7` + `YK_TMP_ALLOW_SWAP=1` باید ۹۱ بدهد؛ هیچ UNKNOWN مسیر waiver ندارد.
5. **تست‌های مستقل R1–R12** به بسته افزوده شد (`r_master_directive.sh`؛ هر دو Region؛ نتایج یکسان Backup/Restore باید §R11 باشد؛ mktemp_calls=0؛ files_remaining=0). Suite D (D1–D14) بدون حذف/تضعیف حفظ شد.
6. **reproduce.sh** اکنون: Candidate را از نو می‌خواند → extract ۲ region → sha256/lines/parity → slicing → مرحلهٔ CRITICAL-01 → مرحلهٔ CRITICAL-02 → Suiteهای A/B/E/RAW/D/R/C1/C2/E2E → کنترل مکانیکی وجود فایل‌های ادعاشده در README + تطبیق sha256های کامل ذکرشده در README با فایل‌های واقعی + وجود §۳۸ → `sha256sum -c SHA256SUMS` → هر ناسازگاری ⇒ exit غیرصفر.
7. README بازنویس شد و تمام مقادیر آن (sha256ها، تعداد خطوط، شمارش Suiteها) از artifact واقعی این تحویل استخراج شده‌اند؛ کنترل مکانیکی بالا جلوی هر drift را می‌گیرد.
**وضعیت نهایی این پیوست تغییر نمی‌کند:** این سند Candidate ممیزی است؛ **H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN.**

### ۳۸-۸) Candidate (12) — منطقهٔ کاملاً بدون Environment + harness ایزوله + پذیرش F15–F22 مالک — ۲۰۲۶-۱۲-۲۱ (دور سوم تحویل)

**صادقانه دربارهٔ Candidate (9) تحویلی (بازبینی مستقل همین بسته):** region embed شده در سند تحویلی `b68161ec…` (۷۹۷ خط) حاوی «حالت تست محیط» بود: اگر متغیر `YK_TEST_STUB_DIR` ست می‌شد، ابزارهای Gate از یک دایرکتوریِ تحت کنترل فراخواننده resolve می‌شدند (پس از چک‌های محیطی: absolute، زیر /tmp، canonical، مالک euid، بدون group/other-write، allowlist نام ابزارها) — یعنی Gap بین «env ظاهراً کنترل‌شده» و «ادعای عدم پذیرش env» وجود داشت. علاوه بر آن، prose بسته (README/§۳۸/REPRODUCE/SHA256SUMS) region را با sha `227be1d3…` (۶۸۶ خط) معرفی می‌کرد — **artifact تحویلی با ادعاهای خودش ناسازگار بود** (همان کلاس نقص دورهای REJECTED؛ این‌بار بدون ادعای جعلی رفع — به‌صورت مکانیکی بسته می‌شود).

**اصلاح Candidate (12) (این سند):**
1. **حذف کامل حالت تست محیط از منطقه** (نه صرفاً سخت‌گیری): هیچ متغیری با هیچ نامی ابزارهای Gate را عوض نمی‌کند؛ `PATH` به‌صراحت `unset` می‌شود؛ هر ابزار فقط از کاندیدهای absolute ثابت سامانه انتخاب و پیش از اولین استفاده اعتبارسنجی می‌شود: `realpath -e`، resolved path زیر `/usr|/bin|/sbin`، نوع `regular file`، اجرایی، **مالک UID ۰**، بدون SUID/SGID، بدون write برای group/others، **nlink=۱**. شکست اعتبارسنجی ⇒ ۹۱. `dmsetup`/`fscrypt` اختیاری: نبودشان ⇒ UNKNOWN/۹۱ (هرگز FAIL/PASS). همهٔ فراخوانی‌ها با مسیر absolute اعتبارسنجی‌شده انجام می‌شود؛ هیچ رجوع به `PATH`/ENV وجود ندارد (نشانگرهای «Candidate (12) FIX» در هر دو region؛ خطوط ۴ و ۶۱ خود region (خطوط ۲۰۶ و ۲۶۳ سند برای Backup؛ محل برابر برای Restore)).
2. **harness تست به namespace ایزوله منتقل شد** (`testenv/`): `ns_exec.sh` (user+mount namespace؛ euid داخلی ۰؛ tmpfs روی `/usr/bin` و `/usr/sbin`؛ کپی UID-۰-مالک ابزارهای واقعی میزبان؛ استاب‌های مهارت به `<tool>.real` delegate می‌کنند؛ `.yk-withhold` ⇒ غیبت قطعی؛ cfg در فایل مینشیند نه env؛ `validate_tree.sh` اجباری روی درخت استاب — هر نقض ⇒ **۹۱ و Gate هرگز اجرا نمی‌شود**)، `legacy_ns_shim.sh` (فقط پورت suiteهای prior)، `f_suite.sh` (پذیرش F15–F22)، `testenv/suites/*` (پورت‌های suiteهای قبلی به ns ایزوله). هیچ Environment تستی به منطقه نمی‌رسد؛ منطقه به هیچ نام تستی اشاره‌ای ندارد.
3. **Suite F بازتنقیح:** F1–F12 پابرجا (F13/F14 حذف — bind دیگر وجود ندارد) ⇒ **۲۴/۲۴** (هر دو region) + **F-PARITY ۱۲/۱۲** یکسان؛ **Suite جدید F15–F22 (پذیرش مالک) ⇒ ۲۸/۲۸** هر دو region: F15 `cat` با ۷۷۷ ⇒ رد درخت (۹۱، Gate اجرا نشد) · F16 `awk` با group-write ⇒ رد · F17 `awk` با SUID/SGID ⇒ رد · F18 extra `rm` ⇒ رد (allowlist) · F19 extra `bash` ⇒ رد (allowlist) · F20 `.yk-withhold` با mode ۰۶۶۶ ⇒ رد · **F21** `YK_TEST_STUB_DIR=<evil-tree>` ⇒ منطقه **بایت‌به‌بایت همان خروجی** را می‌دهد (sha256 لاگ‌ها با/بدون متغیر یکسان؛ هیچ marker جعلی در خروجی نیست؛ اسکن لغوی: هیچ توکن `YK_TEST_STUB_DIR|YK_TEST_MODE` در هیچ‌یک از regionها حضور ندارد) · **F22** استاب UID ۰ (داخل ns) که ادعای SWAP off/encrypted می‌کند ⇒ هرگز PASS: lite (`RC0` روی swap زندهٔ crypt) / فقط ۱ از ۲ رکورد / SOURCE اشتباه معتبرنما / COUNT جلوتر از واقعیت / plain روی crypt ⇒ همگی **۹۱**؛ control صادقانه (`header-only` ⇒ ۰/off) ⇒ **۰**؛ هر دو region مستقل و نتایج یکسان.
4. **شمارش این تحویل: A=۷۶ B=۹۰ E=۴۶ RAW=۲۲۰ D=۵۶ R=۲۸ C1=۸ C2=۶ E2E=۱۴ CRITICAL=۶ F=۲۴ F15=۲۸ ⇒ ۶۰۲/۶۰۲** (+ R-PARITY ۱۴/۱۴ و F-PARITY ۱۲/۱۲). عدد «۵۷۸» دیگر معتبر نیست. `reproduce.sh` ⇒ **OVERALL: PASS**؛ لاگ تازه در `REPRODUCE.log`؛ خروجی خام در `raw-delivery-run/` (شامل `suite_F_out.txt` و `suite_F15_out.txt`).
5. **بازساخت artifactها (این دور):** region در همین سند re-embed شد (sha256 هر دو `0d13d1d348af…` — **۷۸۲ خط / ۸۰,۶۲۲ بایت**؛ parity بایت‌به‌بایت)؛ sliceها از نو ساخته شدند (`make_slices.py` همگام با `check_slices.py`: `x_full_*`=کل region، `x_swap_*`=تا پایان `swap_policy_check`، `x_tmp_*`=preamble + body بدون `swap_policy_check`؛ verbatim و single-definition)؛ runnerهای stale سطح ریشه (وابستهٔ «محیط تست محیط»: matrix/matrix21/errata_matrix/e2e21/negative_waived/bin_nodm_guards/critical_scenarios/final_remediation/d_master/r_master/raw_matrix) و `bin/`+`bin_nodm/` **byte-identical به `archive/candidate9-era/` منتقل شدند (هرگز حذف نشدند)**؛ `reproduce.sh` بازنویسی شد (۱۲→۱۴ مرحله؛ خروجی خام Suiteها با `YK_RAW_OUT_DIR`؛ کنترل مکانیکی README؛ مرحلهٔ «هیچ توکن تستیِ محیط در region نیست»)؛ `README.md` بازنویسی شد؛ `SHA256SUMS` از نو برای همهٔ فایل‌ها (شامل `testenv/`، `stubs/`، `fixtures/`، `raw-delivery-run/`، `archive/`) ساخته شد؛ `DIFF_candidate9_to_candidate12.diff` افزوده شد؛ فایل نقطهٔ تحویل مالک `~/yehja/PHASE_01_PLAN_v5.21-errata-CANDIDATE.md` و کپی `archive/PHASE_01_PLAN_v5.21-errata-CANDIDATE-MASTER-FINAL.md` با همین سند نهایی **byte-identical** شدند (مرحلهٔ ۱-ب).
6. **پیش‌نیاز محیط اجرا:** Linux با user namespace (`unshare -Urm`؛ کاربر معمولی کافی است؛ هیچ تغییری روی سیستم اعمال نمی‌شود؛ همه‌چیز در tmpfs/ns موقت و پاک می‌شود). بسته از هر مسیر استخراج شود self-locating است (`reproduce.sh` و `testenv/*` مسیر بسته را از `BASH_SOURCE` محاسبه می‌کنند).

**صادقانه دربارهٔ مرزها (بی‌تغییر):** استاب‌ها فقط قرارداد خروجی‌ها را شبیه‌سازی می‌کنند؛ اثبات واقعی فقط با Gate مستقل مالک روی سیستم واقعی است. F15–F20 «صحت harness» را می‌سنجند (درخت خصمانه رد می‌شود؛ Gate اجرا نمی‌شود)؛ F21/F22 + suiteهای قدیمی + fail-closedهای ۹۱ ترکیباً پوشش را می‌سازند — هیچ‌یک جایگزین ممیزی مالک نیست. `findmnt` واقعی میزبان عمداً fail-closed است (خروج ۹۱)؛ تست‌ها از fixture استاندارد استفاده می‌کنند. `REPRODUCE.log` مخصوص ماشین تحویل‌دهنده است (مسیر مطلق در خط «سند کاندید»)؛ بستهٔ استخراج‌شده از هر مسیر بازتولید می‌شود.

**وضعیت نهایی این پیوست همچنان:** این سند Candidate ممیزی است؛ **H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN.** هیچ SQL/Supabase/Migration/T اجرا نشده؛ این صرفاً ورودی ممیزی مستقل مالک است.

## ۳۹) Candidate (12) — REMEDIATION (MASTER REMEDIATION DIRECTIVE مالک، ۲۰۲۶-۱۲-۲۱) — رسیدگی به رد رسمی؛ نه نسخهٔ جدید؛ هیچ ادعای تأیید H1/T/PRODUCTION ندارد

**وضعیت ورودی:** Decision: **REJECTED — REMEDIATION REQUIRED** (مالک؛ ۲۰۲۶-۱۲-۲۱؛ Candidate (12) با توابع PASS اما چهار نقص قطعی). این بخش، رسیدگی به همان نقض‌ها در **همین بستهٔ Errata** است؛ هیچ چرخهٔ مستندات جدید (v5.22) باز نشده و هیچ فایل بیرون از بسته لمس نشده است. داده‌های زیر همه با اجرا/استخراج واقعی همین ماشین تولید شده‌اند؛ `REPRODUCE.log` تازه مرحلهٔ box-by-box این رسیدگی است و `raw-delivery-run/` حاوی خروجی خام تازهٔ Suiteهاست. **این سند ورودی ممیزی مستقل مالک است؛ PASS نهایی فقط با ممیزی مالک/بازبین مستقل صادر می‌شود.**

### ۳۹-۱) محدوده و خارج از محدوده (صریح)
- **در محدوده:** همین بسته (`PHASE_01_PLAN_v5.21-errata/`)؛ اصلاح CRITICAL-01، HIGH-01، HIGH-02؛ dm-crypt policy (§۳۹-۶)؛ parity/regression؛ بازساخت artifactها؛ آرشیو Candidate (12)؛ **pass 2 — Follow-up Remediation**: selector کامپایل‌تایم + descriptor-pinning launcher؛ harness بدون PATH؛ سیاست mount/namespace؛ allowlist فقط-plain64؛ Suiteهای L/VT/M؛ `build.sh`/`build-manifest.txt` (provenance).
- **خارج از محدوده (دست‌نخورده، مطابق دستور):** `PHASE_01_PLAN_v5.21.md` · Supabase/SQL/Migration/Schema/Trigger · هرگونه دسترسی به پروژهٔ Supabase · اجرا/شبیه‌سازی Backup/Restore واقعی · **H1 (BLOCKED) · T (BLOCKED) · PRODUCTION (FORBIDDEN)** · هیچ waiver جدید (`ALLOW_DISK` و سایرین بدون تغییر و بدون دور زدن).

### ۳۹-۲) CRITICAL-01 — Environment isolation: bash نمی‌تواند env پیش از شروع خودش را پاک کند ⇒ مرز استاتیک با selector کامپایل‌تایم: `gate/yk_gate_launcher`
**ریشهٔ نقص:** `unset PATH` داخل region هیچ‌یک از `LD_PRELOAD / LD_LIBRARY_PATH / BASH_ENV / ENV` را از بین نمی‌برد؛ interpreter و loader پیش از اولین بایت اسکریپت آن‌ها را خوانده‌اند. **هیچ اسکریپت bash نمی‌تواند مشکل را از داخل حل کند.**
**اصلاح (pass 2 — دستور رسیدگی Follow-up؛ راستی‌آزمایی بند (۱) و (۲)):** مرز اجراییِ **استاتیک** (`cc -O2 -static`؛ بدون dynamic loader؛ فقط libc) — `gate/yk_gate_launcher.c` (+ binary):
- **Selector کامپایل‌تایم است، نه مسیر:** argv[1] باید دقیقاً `backup` یا `restore` باشد؛ مسیر entrypoint یک **ثابت زمان کامپایل** است (`-DYK_GATE_BUILD_PREFIX="<pkg>"` در `build.sh`؛ `ENTRY_BACKUP`/`ENTRY_RESTORE`); فراخواننده هرگز نام اسکریپت را تعیین نمی‌کند و هیچ متغیر محیطی هیچ چیزی انتخاب نمی‌کند — «حالت تست» اصلاً در باینری production وجود ندارد.
- **اعتبارسنجی entrypoint (همه قبل از exec؛ هر شکست ⇒ توقف با ۹۱ و bash هرگز اجرا نمی‌شود):** پیمایش مؤلفه‌به‌مؤلفهٔ مسیر مطلق با `openat(2)`+`O_NOFOLLOW` (هر ancestor: دایرکتوری واقعی؛ مالک euid یا uid ۰؛ غیر-group/other-writable مگر با sticky bit (مثل `/tmp` 1777، تحلیل‌شده و مستند) یا euid-owned (fd سنجاق‌شده + final policy anchor می‌بندد)؛ بدون SUID/SGID؛ final object: regular file؛ **nlink=۱**؛ مالک euid یا uid ۰؛ بدون SUID/SGID؛ بدون group/other write؛ خواندنی). شیء اعتبارسنجی‌شده با **descriptor سنجاق** می‌شود و bash با `/proc/self/fd/<n>` همان inode را می‌خواند — مسیر هیچ‌گاه دوباره resolve نمی‌شود؛ هیچ تعویضی بین «چک» و «اجرا» ممکن نیست.
- **اعتبارسنجی `/bin/bash` (+ لنگرهای stat/realpath که region ابتدا به آن‌ها متکی است):** `realpath(3)` زیر `/usr|/bin|/sbin`؛ regular file؛ owner-executable؛ UID ۰؛ nlink=۱؛ بدون SUID/SGID؛ بدون group/other-write (policy سخت `tool_policy_ok`).
- **محیط ساخته‌شده از صفر:** فقط `PATH` **وجود ندارد** ... allowlist کامل: `YK_TMPDIR · TMPDIR · YK_TMP_ALLOW_SWAP · YK_TMP_ALLOW_DISK · YK_TMP_ALLOW_FSCRYPT` (کپی verbatim؛ مقدار >8192 بایت drop؛ چیز دیگری وجود ندارد؛ `LD_*`/`BASH_ENV`/`ENV`/`HOME`/`IFS`/`YK_TOTALLY_ARBITRARY*` حذف قطعی).
- **Build/Verify:** `build.sh` (مرحلهٔ تولید این بسته) با `-O2 -static -std=c11 -Wall -Wextra -Werror` می‌سازد و سه چک hard را PASS می‌کند: `file ⇒ statically linked`؛ `readelf -l` بدون `INTERP`؛ `readelf -d` بدون `DT_NEEDED`؛ ثبت complete provenance در `build-manifest.txt` (کامپایلر/لینکر/uname/همهٔ flagها/BuildID/sha256/اندازه) — فایل ماشین‌محور است و عمداً claim بازتولید cross-toolchain نمی‌کند (محدودیت ثبت‌شده: ERRATA-R5).
- **باینری TEST جداست:** `gate/yk_gate_launcher_test` (همان منبع؛ `-DYK_GATE_BUILD_TEST=1`) fixture صریح می‌پذیرد و هرگز برای operational تولید نمی‌شود و با هیچ envی انتخاب نمی‌شود؛ F23–F31 فقط از آن استفاده می‌کنند؛ **production هرگز fixture نمی‌پذیرد** (L03/L07 این را قفل می‌کنند).
- **استفادهٔ رسمی (operational):** `yk_gate_launcher backup` یا `yk_gate_launcher restore` — نه هیج آرگومان مسیر. (پیش‌نیاز: prefix بستهٔ نصب باید هنگام build مشخص باشد؛ فایل deploy باید تخت euid یا root-owned باشد.)
**تست‌ها (همه با اجرا):** unit `test_yk_launcher` — **۵۱/۵۱** (policyهای `tool_policy_ok`/`entry_policy_ok`/`ancestor_policy_ok` + `secure_open_absolute` روی fixture واقعی (open+read بایت؛ رد group-write/symlink/hardlink/nlink>۱/relative/empty/صریح 0777-euid tolerance) + `select_entrypoint` + build_envp) · Suite L **۱۳/۱۳** (L01 no-arg⇒۹۱ · L02 selector ناشناس⇒۹۱ · L03 مسیر فراخواننده⇒۹۱ و fixture اجرا نمی‌شود · L04/L05 production binary روی prefix شبیه‌سازی‌شدهٔ نصب: `backup`/`restore`⇒ rc=۹۱ و خروجی **byte-identical** با اجرای مستقیم `env -i bash --noprofile --norc <entrypoint>` — اثبات «entrypoint تأیید‌شده اجرا شد» · L06 env خصمانه (LD_PRELOAD/BASH_ENV/PATH=/evil) ⇒ بایت‌به‌بایت همان clean run · L07 باینری production دقیقاً دو constant entrypoint را دارد و هیچ رشتهٔ fixture ندارد · L08 قانون بودجهٔ euid-ancestor (0777 euid-owned tolerated) · L09 symlink final⇒۹۱ · L10a hardlink⇒۹۱ · L10b دایرکتوری⇒۹۱) · F23–F31 (از باینری test-only) — خصمانه ⇒ Gate سالم؛ تمیز ⇒ allowlist verbatim · F31 دترمینیسم ns بایت‌به‌بایت.

### ۳۹-۳) HIGH-01 (رد Pass 1) — Harness tool trust: `gate/yk_bootstrap` (فقط harness؛ مرز عملیاتی = `yk_gate_launcher` — تصحیح pass 3)
> **تصحیح pass 3 (item (2) دستور مالک — binding):** عنوان و فرازهای نسخهٔ قبلی این بخش («ریشهٔ اعتماد stat/realpath از همان استاتیک می‌آید») نادقیق بود: **yk_bootstrap هرگز «ریشهٔ اعتماد عملیاتی» Gate نیست و Gate تشغیلی هرگز آن را اجرا نمی‌کند** — ریشهٔ اعتماد عملیاتی `gate/yk_gate_launcher` است (selector کامپایل‌تایم + bash/stat/realpath/entrypoint همگی descriptor-pinned؛ §۳۹-۱۲). yk_bootstrap **فقط** برای harness تستی (`testenv/validate_tree.sh`/`testenv/ns_exec.sh`) ابزارهای ثابت را انتخاب می‌کند. همچنین شرح «realpath(3) + lstat» در pass 2 یک الگوی **pathname-validate → pathname-exec توأم با TOCTOU** بود؛ pass 3 آن را با component-walk `openat(2)+O_NOFOLLOW` + اعتبارسنجی والدها (مالک UID 0 یا EUID؛ UID ۰ غیر-sticky گروه/دیگری-نوشتنی رد؛ sticky مجاز) + leaf fstat روی **همان descriptor** (regular + UID ۰ + executable + nlink==۱ + بدون SUID/SGID + بدون group/other write) و اجرای **fexecve** روی همان descriptor بازنویسی کرد — هیچ pathname پس از اعتبارسنجی re-resolve نمی‌شود (§۳۹-۱۲ — item (2)). متن تاریخی زیر به‌عنوان گزارش pass 2 حفظ می‌شود؛ تناقض‌های آن با pass 3 به همین ترتیب حل‌شده تلقی می‌شوند.
**ریشهٔ نقص:** `ABS_OK()` انتخاب `stat`/`realpath` را از ambient PATH می‌گرفت و «با خودشان» اعتبارسنجی می‌شد — circular validation؛ اعتماد bootstrap به ابزارهای حل‌شده از محیط ناامن.
**اصلاح:** ریشهٔ اعتماد واحد: **yk_bootstrap** (استاتیک؛ بدون env؛ بدون PATH؛ فقط syscall/libc). قانون: TOOL ∈ { stat, realpath, find } (جدول ثابت کامپایل‌شده؛ هیچ پرچم/متغیر/فایلی آن را عوض نمی‌کند)؛ کاندیدهای absolute ثابت (`/usr/bin`، `/bin`)؛ هر کاندید ابتدا `realpath(3)` می‌شود (کانونی؛ symlink-free) و سپس `lstat` بررسی می‌شود: regular file · UID ۰ · **nlink=۱** · بدون SUID/SGID · بدون group/other write؛ شکست ⇒ **exit ۹۱ بدون اجرا**. اجرا با **env خالی** انجام می‌شود (stat/realpath/find هیچ متغیری نمی‌بینند). `ns_exec.sh` (فاز هاست) و `validate_tree.sh` دیگر هیچ‌گاه stat/realpath/find را از ambient PATH حل نمی‌کنند؛ ABS_OK روی همین ریشه بازنویسی شد. فاز داخلی ns: tmpfs تازهٔ `/usr/bin` از کپی‌های **cmp-تأییدشده** پر می‌شود؛ پیش از Gate هر کپی دوباره `_recheck` می‌شود (lstat regular + nlink=۱ + `cmp` با مرحلهٔ ۱) — شکست هر یک ⇒ ۹۱.
**چرا این circular نیست:** هیچ‌یک از تصمیم‌های اعتماد توسط ابزاری که خودش در همان تصمیم دخیل است گرفته نمی‌شود؛ lstat/realpath(3) خودِ libc درون فایل استاتیک هستند (کد، نه دیسک میزبان)؛ اعتبارسنجی Gate نسبت به آن‌ها defence-in-depth است نه self-certification؛ region «به خودش اعتماد نمی‌کند».
**تست‌ها:** unit test `gate/test_yk_bootstrap[.c]` — ۲۰/۲۰ PASS (policy tuples؛ validate_candidate روی میزبان واقعی؛ رد prefix `/etc/passwd`؛ رد missing؛ رد directory؛ symlink→target داخل prefix ⇒ resolve کانونی پذیرفته می‌شود (خود symlink هرگز exec نمی‌شود)؛ `find_tool`: allowlist stat/realpath/find تأیید، bash/rm/خالی رد). مسیر یکپارچه: F32–F45 + همهٔ Suiteهای ns (A/B/E/RAW/D/R/E2E/F/CP = ۶۴۹/۶۴۹ سبز؛ + Suiteهای pass-2 (L=۱۳، VT=۱۲، M=۱۱) = ۶۸۵ شواهد) از همین bootstrap عبور می‌کنند؛ F31 دترمینیسم env را ثابت می‌کند.
**ریسیدوال:** بازتولید reject «از روی دیسک» برای UID-۰-file با SUID/nlink≠۱ به سطح دسترسی میزبان نیاز دارد که این محیط ندارد؛ همان منطق به‌صورت خالص و بلای‌harness در `yk_policy_ok` unit-test شده (همگی PASS) — §۳۹-۱۱ (ERRATA-R3).

### ۳۹-۴) HIGH-02 — Harness Validator fail-open: بازنویسی کامل `testenv/validate_tree.sh` (pass 2)
**ریشهٔ نقص:** `done < <(find …)` — race بین تولید و مصرف اسکن؛ rc و حتی وجود `find` بررسی نمی‌شد؛ اسکن ناقص/خالی هرگز به ۹۱ نمی‌رسید؛ هیچ بررسی نوع شیء (`%y`) قبل از کپی انجام نمی‌شد.
**اصلاح (fail-closed کامل — pass 2 از نو بازنویسی شد):**
1. **صفر ambient PATH:** هیچ ابزار خارجی از PATH ریزولو/اجرا نمی‌شود؛ تنها فراخوانی بیرونی `yk_privtmp` (static، zero-dep) برای دایرکتوری خصوصی 0700 است؛ اسکن/آمار باز هم فقط از همان `yk_bootstrap` استاتیک (find/stat مسیر ثابت UID ۰) · `mktemp/rm/cp/chmod/cmp/mkdir/wc/tail/tr` هرگز پیدا نمی‌شوند (حضور جعلی‌شان در PATH هیچ اثری ندارد — Suite VT قفل می‌کند).
2. **اسکن capture + rc صریح:** اسکن ابتدا در فایل خصوصی capture؛ `find_rc≠۰ ⇒ ۹۱`؛ اسکن **خالی ⇒ ۹۱**؛ هر خط `%y` ناشناخته ⇒ ۹۱.
3. **رد هر نوع غیر-regular:** FIFO · socket · block · char · symlink · پوشه — هرکدام با پیام صریح ⇒ ۹۱؛ سپس **fstatat/openat descriptor-based** هر عضو (`AT_SYMLINK_NOFOLLOW` + `O_NOFOLLOW` + تطبیق dev/ino/size): regular file · مالک euid · **nlink=۱** · بدون group/other write · بدون SUID/SGID · executable (به‌جز `.yk-withhold`).
4. **Snapshot خصوصی (TOCTOU بسته شد):** پس از فاز اسکن، کل درخت به یک snapshot خصوصی 0700 (فایل‌های 0444؛ بدون اجرا) به‌صورت descriptor-based کپی می‌شود؛ هر جایگزینی بین چک و کپی ⇒ ۹۱ و snapshot ناقص حذف؛ سپس snapshot بازبینی می‌شود و **فقط** در تطابق کامل VALIDATE-OK صادر می‌شود؛ منبع قابل‌تغییر هرگز مصرف نمی‌شود · (`--keep-snap` و `--snap-info` برای ادیت/دیباگ).
5. **Harness پردیسه‌ٔ PATH ندارد:** `ns_exec.sh`/`legacy_ns_shim.sh`/`f_suite.sh`/`suites/*` همه ابزارها را از stage خصوصی fixed می‌گیرند (`yk_stage_tools`)؛ `YK_GATE_BUILD_TEST` در pass 2 فقط برای unit/F/L به‌کار می‌رود؛ باینری production هرگز fixture نمی‌پذیرد.
**تست‌ها:** F32–F45 پابرجا (با F15–F31 مجموع F15–F45 = ۵۱/۵۱) · Suite VT **۱۲/۱۲** (V01–V04 مسیرهای hostile-PATH (validate/reject/ns-exec/no-tree) · V05 PATH خالی · V06/V07 صفر temp-leftover · V08 قرارداد yk_privtmp (0700/euid/تصادفی) · V09/V11 withhold-injection/glob ⇒ ۹۱ · V10 وجود validator جعلی در PATH ⇒ **هرگز استفاده نمی‌شود** · V12 ابزار واقعی staging‌شدهٔ stage (stat همان mount staged را می‌خواند)) · unit launcher **۵۱/۵۱**.
### ۳۹-۵) parity و regression
- Backup≡Restore **بایت‌به‌بایت یکسان**: هر دو sha256 بدن region = **`77f2919e369376c6eea3938d077716ef0fa96c3a6ff17299c4f09baa1a9cb3b7`** (۷۹۱ خط / ۸۲,۲۵۱ بایت؛ `cmp` و `extract_regions.py` هر دو تأیید).
- Sliceها از نو ساخته شدند (`make_slices.py`/`check_slices.py`: `x_full_*`=کل region · `x_swap_*`=تا پایان `swap_policy_check` · `x_tmp_*`=preamble+body بدون `swap_policy_check`) — verbatim، تک‌تعریف، byte-identical بین دو طرف.
- R1–R12 حفظ شد (Suite R = ۲۸/۲۸) و F1–F12 حفظ شد (Suite F = ۲۴/۲۴؛ F-PARITY ۱۲/۱۲)؛ F15–F22 گسترش یافت و سالم ماند (۵۱/۵۱ با F23–F45).
- **شمارش pass 1 (Candidate (12) REMEDIATED):** CP=۲۰ ⇒ **۶۴۵/۶۴۵** (+ R-PARITY ۱۴/۱۴، F-PARITY ۱۲/۱۲، unit tests ۲×PASS).
- **شمارش pass 2 (این تحویل — Follow-up):** Suite CP به **۲۴** گسترش یافت (۱۲ case × ۲ side؛ fixture مثبت جدید `tbl_crypt_xts_plain64_two_seg.txt`؛ `aes-xts-plain`/دو-seg اکنون ۹۱) ⇒ baseline **=۶۴۹**؛ سپس Suiteهای جدید جدا افزوده شد: **L=۱۳ · VT=۱۲ · M=۱۱** ⇒ **TOTAL=۶۸۵/۶۸۵** (+ R-PARITY ۱۴/۱۴، F-PARITY ۱۲/۱۲، unit launcher **۵۱/۵۱** + bootstrap ۲۰/۲۰).
- هر Suite تحت namespace ایزولهٔ user+mount با `ns_exec.sh` اجرا شده؛ هیچ Environment تستی به منطقه نمی‌رسد؛ region به هیچ نام تستی ارجاع نمی‌دهد (F21/F21-LEX سبز).

### ۳۹-۶) dm-crypt policy — تصمیم صریح: **POLICY (b)؛ pass 2 allowlist را به فقط `aes-xts-plain64` محدود کرد** (fail-closed)
**تصمیم (pass 1):** پیاده‌سازی POLICY (b) — allowlist cipher/mode؛ صراحت به‌جای بزرگ‌کردن بی‌صدای claim.
**اصلاح (pass 2 — دستور مالک §۶، ۲۰۲۶-۱۲-۲۲):** allowlist از `{aes-xts-plain64, aes-xts-plain}` به **فقط `aes-xts-plain64`** محدود شد:
- **allowlist کامل این بسته:** فقط `aes-xts-plain64`. هر Segment crypt با هر allowlist خارج از این مقدار — از جمله **`aes-xts-plain`**، `aes` عریان، `aes-ecb`، `aes-cbc-essiv:sha256`، `serpent-xts-plain64` و هر چیز دیگر — ⇒ **UNKNOWN / RC=91** (نه PASS، نه FAIL).
- **چرا `aes-xts-plain` حذف شد:** IV-generator از نوع `plain` محدودیت ۳۲-بیتی روی sector-number دارد؛ بدون اثبات صریح کران حجم، IV-reuse روی حجم‌های بزرگ غیرقابل‌قبول است. این یک حذف صریح و مستند است؛ **هیچ exception میراثی وجود ندارد**؛ fixtureهای پیشین `tbl_crypt_xts_plain.txt` / `tbl_crypt_xts_plain_two_seg.txt` اکنون با انتظار **۹۱** اجرا می‌شوند (Suite CP).
- جدایی مفاهیم حفظ شد: integrity در Segment جدا ⇒ همچنان **۱ (FAIL)**؛ جدول/segment ساختارشکن ⇒ ۹۱؛ cipher نامجاز ⇒ ۹۱؛ هیچ ادعایی بدون صراحت cipher/mode صادر نمی‌شود.
- **چرا این «weakening» نیست:** هیچ حالتی که قبلاً FAIL/۹۱ بود PASS نشد؛ دو حالت که در pass 1 بی‌صدا PASS می‌شدند (`aes-xts-plain` تکی و دو-Segment) صریحاً به **۹۱** تبدیل شدند — fail-closed در جهت سخت‌گیرتر؛ `aes-xts-plain64` تک‌Segment و دو-Segment همچنان PASS.
- **Suite CP=۲۴/۲۴** (۱۲ case × ۲ side): کنترل مثبت `tbl_crypt_only.txt` ⇒ ۰ · `tbl_crypt_xts_plain64_two_seg.txt` ⇒ ۰ · رد: `tbl_crypt_xts_plain.txt` ⇒ ۹۱ · `tbl_crypt_xts_plain_two_seg.txt` ⇒ ۹۱ · `tbl_crypt_bare_aes.txt` ⇒ ۹۱ · `tbl_crypt_ecb.txt` ⇒ ۹۱ · `tbl_crypt_cbc_essiv.txt` ⇒ ۹۱ · `tbl_crypt_serpent.txt` ⇒ ۹۱ · رگرسیون fail-path: gap=۱ · integrity=۱ · plus-linear=۱ · overflow=۹۱ — همه هر دو طرف (Backup/Restore).
- **توصیهٔ ادامه (خارج از این رسیدگی):** سیاست‌گذاری عمیق‌تر (مثلاً اعتبارسنجی طول کلید — جدول dmsetup کلید را ندارد، الزامات kernel per-mode، backfill با `cryptsetup luksDump`) نیازمند تصمیم و تأیید جداگانهٔ مالک و بازتولید fixtureهاست؛ در این بسته انجام **نشده**. اگر مالک POLICY (a) یا بازگرداندن `aes-xts-plain` را بخواهد، همان بلوک‌ها + Suite CP باید همزمان عوض شوند — تا آن تصمیم، این بسته با plain64-only ارائه می‌شود.
### ۳۹-۷) نگاشت deliverableهای دستور مالک به artifactها (۱۰ ردیف)
| # | deliverable دستور | artifact |
|---|---|---|
| 1 | Candidate اصلاح‌شده | همین فایل (بالا تا §۳۹) + regions تعبیه‌شدهٔ byte-exact |
| 2 | tarball به‌روز | `PHASE_01_PLAN_v5.21-errata.tar.gz` (بازساخت + fresh-extract verify؛ sha در REPRODUCE.log/README) |
| 3 | SHA256SUMS دقیق | regenerated؛ تک‌تکِ فایل‌های بسته شامل `gate/` (binary+source+unit+test binaries)، `build-manifest.txt` (provenance کامل استاتیک)، `build.sh`، Suiteهای CP/L/VT/M و fixtureهای جدید |
| 4 | REPRODUCE.log به‌روز | اجرای تازهٔ `reproduce.sh` (شامل مرحلهٔ ۱۱-هـ build.sh + ۱۱-هـ۲ unit tests (gate/test_yk_launcher و gate/test_yk_bootstrap) + ۱۱-و/۱۱-ز/۱۱-ح Suiteهای L/VT/M) |
| 5 | خروجی raw | `raw-delivery-run/` تازه (همهٔ Suiteها + unit outputs + regions_extract) |
| 6 | diff تفصیلی | `DIFF_candidate12_to_remediation.diff` (tarball Candidate (12) در `archive/candidate12-era/` مبناست) |
| 7 | توضیح زنجیرهٔ اعتماد | §۳۹-۲، §۳۹-۳ و «Chain of trust» در README |
| 8 | ماتریس تست (expected vs actual) | جدول §۳۹-۸ |
| 9 | فهرست ریسک‌های حل‌نشده | §۳۹-۱۱ |
| 10 | تأیید دست‌نخوردگی سیستم‌های ممنوع | §۳۹-۱۰ |

### ۳۹-۸) ماتریس تست‌ها (expected vs actual — این اجرا)
| تست/Suite | sides | expected | actual |
|---|---|---|---|
| CRITICAL | ۲ | pass، never encrypted/waived | **۶/۶** |
| A | ۱ | ۷۶ | **۷۶/۷۶** |
| B | ۱ | ۹۰ | **۹۰/۹۰** |
| E | ۱ | ۴۶ | **۴۶/۴۶** |
| RAW | ۱ | ۲۲۰ | **۲۲۰/۲۲۰** |
| D | ۲ | ۵۶ | **۵۶/۵۶** |
| R | ۲ | ۲۸ + R-PARITY ۱۴ | **۲۸/۲۸ + ۱۴/۱۴** |
| E2E | ۲ | ۱۴ | **۱۴/۱۴** |
| F | ۲ | ۲۴ + F-PARITY ۱۲ | **۲۴/۲۴ + ۱۲/۱۲** |
| F15–F20 | ۲ | رد درخت + عدم اجرا Gate | **۱۰/۱۰** |
| F21/F21-LEX | ۲ | env بی‌اثر + بی‌توکن | **۴/۴** |
| F22 | ۲ | ادعای جعلی هرگز PASS | **۱۲/۱۲** |
| F23–F31 (CRITICAL-01) | ۱ | خصمانه ⇒ Gate سالم؛ تمیز ⇒ allowlist verbatim | **۹/۹** |
| F32–F35 (find/scan) | ۱ | ۹۱ | **۴/۴** |
| F36–F45 (object/control) | ۱ | ۹۱ (خصمانه) + ۰ (control) | **۱۰/۱۰** |
| CP (dm-crypt policy b — pass 2: فقط plain64) | ۲ | ۲۴ | **۲۴/۲۴** |
| L (launcher boundary — pass 2) | ۱ | ۱۳ | **۱۳/۱۳** |
| VT (validator/harness PATH-independence — pass 2) | ۱ | ۱۲ | **۱۲/۱۲** |
| M (mount/namespace policy — pass 2) | ۱ | ۱۱ | **۱۱/۱۱** |
| unit: yk_gate_launcher | ۱ | ۵۱ (pass 2؛ **pass 3: ۵۶/۵۶**) | **۵۱/۵۱ (pass 2)** |
| unit: yk_bootstrap | ۱ | ۲۰ (pass 2؛ **pass 3: ۲۵/۲۵**) | **۲۰/۲۰ (pass 2)** |
| **جمع** | | | **۶۸۵ (base ۶۴۹ + L/VT/M = ۶۸۵ شواهد) + unit ۷۱** |

### ۳۹-۹) بازتولید و راستی‌آزمایی fresh
اجرای تازهٔ کامل `YK_RAW_OUT_DIR=raw-delivery-run ./reproduce.sh` پس از pass 2 انجام شده و خروجی آن دقیقاً در `REPRODUCE.log` این بسته است (مراحل ۱ تا ۱۳: شامل ۱۱-هـ (build.sh — static verification هر ۱۰ artifact + ثبت provenance در build-manifest.txt)، ۱۱-هـ۲ (unit tests باینری‌های کنترل‌شدهٔ `gate/test_yk_launcher` و `gate/test_yk_bootstrap` — بدون بازbuild در /tmp)، ۱۱-و/۱۱-ز/۱۱-ح (Suiteهای L/VT/M) و ‎۱۲ (README/SHA256SUMS checks) و ۱۳)؛ سپس `SHA256SUMS` بازساخت، و tarball تازه‌سازی و روی استخراج تازه تأیید شده است (fresh-extract). سازگاری سند با region با regex استاندارد (`YK-POLICY-REGION-BEGIN/END (v5.21)`) مکانیکی چک شد؛ parity بایت‌به‌بایت تأیید شد.

### ۳۹-۱۰) تأیید دست‌نخوردگی سیستم‌های ممنوع
- `PHASE_01_PLAN_v5.21.md` — **byte-identical باقی‌ماند** (sha256 گزارش‌شده در REPRODUCE.log؛ هیچ ویرایشی انجام نشد).
- هیچ SQL/Supabase/Migration/Schema/Trigger/inventory change انجام نشد؛ هیچ دسترسی به هیچ پروژهٔ Supabase برقرار نشد.
- هیچ Backup/Restore واقعی اجرا نشد؛ هیچ `T` اجرا/لمس/توصیه نشد؛ **H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN** بدون تغییر؛ هیچ waiver اضافه/تقویت نشد.
- آرشیوها حفظ شدند: `archive/candidate9-era/` (Candidate (9)) و **`archive/candidate12-era/`** (Candidate (12) رد‌شده: سند `1e8e4b0f…`، tarball `a0383ad0…`، REPRODUCE.log/SHA256SUMS/raw همان دور) — هیچ فایل historical حذف/بازنویسی نشد.
- تمام تغییرات در محدودهٔ `~/yehja/PHASE_01_PLAN_v5.21-errata/` انجام شد؛ هیچ commit/push/vcs انجام نشد.

### ۳۹-۱۱) فهرست ریسک‌های حل‌نشده (صریح؛ هیچ‌کدام ادعای false-PASS تولید نمی‌کنند)
> **namespace تعیین‌شدهٔ این فهرست: ERRATA-R1..ERRATA-R21** (رکورد ریسک‌های Errata). ریسک‌های پروژهٔ اصلی Phase 01 با پیشوند `PLAN-` فهرست شده‌اند (§۱۹؛ PLAN-R1..PLAN-R57). residualهای historical پاس 4 با پیشوند `PASS4-` ثبت شده‌اند (§۳۹-۱۳ Item (10)؛ PASS4-R12..PASS4-R16). ارجاع بدون پیشوند به هیچ ریسکی معتبر نیست. **Suite ID ≠ Risk ID** — «Suite R17» نام Suite اجرای pass 4 است (`testenv/suites/r17_tool_pinning.sh`؛ `R17-TOTAL`؛ `R17=10`) و با ریسک **ERRATA-R17** (pinning عملیاتی pass 4) یکی نیست. داوری مستقل بازبین (ChatGPT) برای این بسته انجام شده است؛ این ثبت به‌معنای بازگشایی H1/T/Production نیست — آن گیت‌ها همچنان BLOCKED هستند.
- **ERRATA-R1:** policy dm-crypt فقط cipher/mode را اعتبارسنجی می‌کند؛ طول/قدرت کلید واقعی از روی جدول قابل‌دیدن نیست؛ تضمین رمزنگاری محتوای swap همچنان منوط به صحت `cryptsetup` و کلیدسازی مالک در محیط واقعی است.
- **ERRATA-R2:** bootstrap/launcher روی چیدمان استاندارد `/usr|/bin|/sbin` کار می‌کنند؛ چیدمان‌های غیرمعمول ⇒ fail-closed (در دسترس‌بودن آسیب می‌بیند، امنیت نه). کانتینرهای بدون این مسیرها باید static binary و چیدمان را هماهنگ کنند (مستند).
- **ERRATA-R3:** منفی‌های «روی دیسک» برای reject UID-۰/SUID/nlink داخل `/usr` در این محیط unprivileged قابل‌fab نیست؛ همان تصمیم‌ها از طریق `yk_policy_ok`/`tool_policy_ok` (خالص) unit-test شده‌اند؛ محیط ممیزی مالک می‌تواند منفی زنده را روی میزبان خودش اضافه کند.
- **ERRATA-R4:** F38/F39 (block/char device) ورودی اسکن را شبیه‌سازی می‌کنند (CAP_MKNOD در این محیط نیست)؛ F36/F37/F40/F41/F43 با اشیای واقعی (FIFO/socket/symlink/hardlink/subdir) تست شده‌اند.
- **ERRATA-R5:** باینری‌های استاتیک `yk_gate_launcher`/`yk_bootstrap`/`test_*` و helperها از همین منابع با `build.sh` ساخته شده‌اند (provenance در `build-manifest.txt`: uname/cc/ld/BuildID/sha256/size/flags)؛ بازتولید byte-identical بین نسخه‌های مختلف کامپایلر تضمین نمی‌شود؛ احراز صحت از روی sha256 ثبت‌شده در SHA256SUMS و بازساخت از `build.sh` انجام می‌شود. `build-manifest.txt` عمداً machine/toolchain provenance است نه claim بازتولید سراسری.
- **ERRATA-R6:** قانون ancestor برای prefixهای نصب euid-owned با mode 0777 مدارا دارد (لازم برای جریان‌های staging/temp میزبان؛ مستند در L08 و policy `ancestor_policy_ok`)؛ اگر مالک نصب را root-owned + 0755 انجام دهد این مدارا بی‌مصرف است. این یک تصمیم deployment است، نه کد؛ نهایی‌سازی آن به تصمیم مالک موکول است (RESOLVED-by-deployment یا REJECTED — این سند prejudge نمی‌کند).
- **ERRATA-R7:** `raw-delivery-run/` مسیر مطلق این ماشین را در خود دارد؛ استخراج روی ماشین دیگر بازتولید تازه می‌خواهد؛ REPRODUCE.log ماشین‌محور است (هشدار صریح از قبل موجود بود).
- **ERRATA-R8:** POLICY (b) یک **رفتار جدید fail-closed** است: کاربران/سیستم‌هایی که swap آن‌ها cipher تاییدشده ندارد از این پس ۹۱ خواهند گرفت؛ این عمدی و fail-closed است؛ مهاجرت configها تصمیم اپراتوری مالک است.
- **ERRATA-R9:** هیچ اجرای عملیاتی Gate روی دادهٔ واقعی (tmpfs/دیسک واقعی) در این دور انجام نشد؛ اثبات نهایی روی سیستم واقعی منحصر به Gate مستقل مالک است؛ این سند PASS صادر نمی‌کند.
- **ERRATA-R10:** `reproduce.sh` مرحلهٔ «Trusted-Absolute-Path marker count == ۲» را حفظ می‌کند (region از آن دست‌نخورده است)؛ افزودن marker جدید در regionها شمارش را می‌شکست — این وابستگی مستند است.
- **ERRATA-R11:** `.yk-withhold` همچنان فقط خواندن allowlist است؛ هیچ فایل سیستمی میزبان را پنهان نمی‌کند؛ نبود tool در ns یعنی غیبت قطعی (با `cmp` و recheck تضمین‌شده).

- **ERRATA-R12 (CLOSED — PASS 5):** نقص جدی یکپارچگی حسابداری در PASS 4 — پارسالر خلاصه‌ها substring-based بود و آخرین‌خط‌بودن را تحمیل نمی‌کرد (خطوط trailing دلبخواه یا خلاصه‌های تکراری تأیید می‌شدند)؛ اکنون `reproduce.sh`-روند حسابداری روی پارسالر سخت‌گیر (fullmatch؛ دقیقاً یک رکورد معتبر؛ الزاماً LAST non-empty؛ trailing garbage/duplicate ⇒ FAIL؛ گیم RD اختیاری حفظ شد) اجرا می‌شود و ۱۴ سناریوی خصمانه (AC01–AC14) از همان کد تولید از طریق خود production parser پاس می‌شوند؛ تمام ۲۹ self-test قبلی حفظ شده‌اند (۱۸۷/۱۸۷). **(PASS 6 update: شواهد حسابداری از ۱۸۷/۱۸۷ در PASS 5 به ۱۹۹/۱۹۹ در PASS 6 ارتقا یافت — AC15–AC26 افزوده شد؛ مرزهای manifest اکنون الزامی هستند)**
- **ERRATA-R13 (CLOSED — رفع‌نقص PASS 6 + داوری مستقل):** در PASS 5 به‌اشتباه CLOSED اعلام شد؛ آزمایش مستقل دو false accept را اثبات کرد (انتقال declaration هدر به EOF/خط ۳ و تغییر Candidate (13) به (12) — هر دو هنوز `HEADER|PASS` می‌دادند). در PASS 6 رفع‌نقص در کد اعمال شد (physical line 2 + `--require-candidate 13` + `--require-pass 4`؛ M10–M15؛ AC15–AC26)؛ داوری مستقل بازبین (ChatGPT) بستهٔ PASS 6 را راستی‌آزمایی و تطبیق را تأیید کرد؛ **ERRATA-R13 بسته شد.** این ثبت به‌معنای بازگشایی H1/T/Production نیست؛ آن گیت‌ها همچنان BLOCKED هستند.
- **ERRATA-R14 (OPEN — مربوط به تاریخ/کهنه‌گی مستند):** شمارش‌های متنی «۲۹» در بخش تاریخی §۳۹-۱۳ و ردیف PASS 4 به‌عنوان سابقهٔ تاریخی حفظ شده‌اند؛ شمارش‌های جاری (README/manifest/log) به ۱۹۹/۷۱۴ به‌روزرسانی شده‌اند؛ مقدار ۱۸۷/۱۸۷ فقط سابقهٔ Pass 5 است و صرفاً در جایگاه تاریخی باقی می‌ماند؛ هرجا تعارضی باقی بماند، اعداد جاری (۱۹۹/۷۱۴) مرجح‌اند؛ verdict با بازبین مستقل است.
- **ERRATA-R15 (OPEN — pin قرارداد تسلیم):** reproduce.sh هویت PASS هدر را با `--require-pass 4` به قرارداد تسلیم فعلی pin می‌کند؛ اگر در پاس آتی شناسهٔ PASS هدر تغییر کند، این pin و M7 (stale-pass-identifier) باید هم‌زمان با ثبت صریح در بازبینی به‌روز شوند؛ عدم‌به‌روزرسانی ⇒ reproduce.sh درست fail-closed می‌کند.
- **ERRATA-R16 (OPEN — ادعای مطلق §۳۹-۱۳):** عبارت «هر شکست اجباری ⇒ ۹۱» در §۳۹-۱۳ یک ادعای مطلقِ تصریح‌نشده باقی می‌ماند؛ این بسته هیچ false-PASS صادر نمی‌کند و بازنگری آن به verdict بازبین مستقل موکول است؛ همین‌طور manifest جاسازشدهٔ کهنهٔ README تاریخی (f1c673…/SYSTEM TOTAL=703) که فقط در سوابق آمده و در manifest جاری به‌روز است.
- **ERRATA-R17 (CLOSED — PASS 4):** پنجرهٔ pathname→exec «ابزارهای دیگرِ Gate» (۱۶ اجباری + ۲ اختیاری + لنگرهای stat/realpath) — در PASS 4 همه با کامپوننت‌واک `openat(2)+O_NOFOLLOW` + `tool_ancestor_ok` + leaf fstat سنجاق شدند؛ exec فقط از `/proc/self/fd/<n>` (رکورد و تصمیم: §۳۹-۱۳ Item (1)/(E)/(۱۰)؛ **Suite R17 ≠ ERRATA-R17**؛ نام Suite/فایل/خروجی `R17=10` بدون تغییر).

- **ERRATA-R18 (CLOSED — PASS 6 — کنترل پیاده‌سازیِ زیرمجموعهٔ ERRATA-R13):** هدر Candidate موقعیت/شناسه‌ها را enforce نمی‌کرد؛ در PASS 6 رفع شد: دقیقاً یک declaration؛ الزاماً physical line 2؛ `--require-candidate 13` + `--require-pass 4` صریح و اجباری؛ misplaced/stale/dup/malformed/second-declaration ⇒ FAIL؛ M10–M15 از production verify سبز؛ شواهد: `raw-delivery-run/header_selftest_out.txt`.
- **ERRATA-R19 (CLOSED — PASS 6):** `readme_check` بدون اثبات boundaries manifest (مارکرها حذف‌شده هنوز RC=0)؛ در PASS 6 رفع شد: `parse_manifest` بلوک bounded را می‌سنجد (دقیقاً یک BEGIN/END؛ BEGIN قبل از END؛ ۷ key الزامی هر کدام دقیقاً یک‌بار؛ dup حتی identicd رد؛ unexpected/missing/malformed رد؛ `suites=` دقیقاً یک‌بار داخل و صفربار خارج؛ TOTAL == computed)؛ AC15–AC26 از production parser سبز؛ شواهد: `raw-delivery-run/suite_ACCOUNTING_out.txt` و `raw-delivery-run/manifest_check_out.txt`.
- **ERRATA-R20 (CLOSED — PASS 6):** مرحلهٔ ۱۲ reproduce.sh با `get_key … tail -1` (last-wins) کار می‌کرد؛ در PASS 6 tail-1 حذف و از parser تولیدی `compute_suite_total.py manifest`/`manifest-value` استفاده می‌شود؛ مرحلهٔ ۱-آ با `--require-candidate 13` + `--require-pass 4` اجباری شد؛ هیچ نسخهٔ دو hard-coded ایجاد نشد.
- **ERRATA-R21 (DECIDED — RETAINED):** Decision recorded by the independent delegated reviewer: the fixed Frozen Region Integrity Pins in stage 1 (region sha256/lines/bytes) are the ONLY retained static anchors and stay separate from the dynamic header checker; no new module may hard-code these values (verified mechanically); removing, weakening or unifying them is not permitted. Region این پاس بازنویسی نشد (sha `46326e8e…`؛ ۷۹۶ خط / ۸۲٬۰۰۱ بایت؛ parity Backup≡Restore).

**وضعیت نهایی این پیوست:** H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN. این سند Candidateِ ممیزیِ REMEDIATED است؛ فقط بازبین مستقل مالک می‌تواند verdict جدید صادر کند. هیچ تأییدی از این سند برداشت نمی‌شود.

### ۳۹-۱۲) PASS 3 — «Candidate (12) Follow-up» (تصمیم مالک: REJECTED — HIGH-01 OPEN) — رسیدگی کامل به ۱۰ بند دستور (۲۰۲۶-۱۲-۲۲)

> **چارچوب (binding):** ریست‌های pass‌های قبلی همچنان معتبرند. این بخش فقط رسیدگی به رد Pass 2 را گزارش می‌کند؛ **verdict همچنان با بازبین مستقل است**؛ H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN. هیچ T/Production/SQL/migration/Supabase/Backup/Restore-واقعی اجرا نشده؛ هیچ نسخهٔ جدیدی از سند ساخته نشده (§۳۹ ادامه دارد)؛ سند `PHASE_01_PLAN_v5.21.md` دست‌نخورده؛ همهٔ آرشیوها دست‌نخورده؛ parity Backup≡Restore حفظ شده (region هر دو `081217ec74085b89c1ea1ce02cab53bfcb8bcb7d7708ec02d368d9827e8d1984`؛ ۸۰۰ خط / ۸۳,۸۱۱ بایت).

**Item (0) — محدودیت‌های تغییرناپذیر:** هر ۱۱ قید اعمال شد (۱) سند v5.21.md بایت‌به‌بایت دست‌نخورده · (۲) هیچ نسخهٔ جدید/چرخهٔ مستندات · (۳) کار فقط داخل همین بستهٔ errata · (۴) هیچ Supabase · (۵) هیچ SQL/migration · (۶) هیچ Backup/Restore واقعی (همهٔ اجراها در ns ایزوله یا «fail-closed پیش از هر mutation»؛ IT روی prefix اعلام‌شده با YK_TMPDIR غیرموجود ⇒ Gate پیش از هر تغییری ۹۱ می‌دهد) · (۷) Production ممنوع · (۸) آرشیوها دست‌نخورده (`archive/` از pass 2 بدون تغییر) · (۹) parity حفظ (x_full_* ≡ region ≡ backup≡restore؛ §۳۹-۵/reproduce مرحله ۱) · (۱۰) پوشش تست قبلی حفظ شده (۶۸۵ → **۷۰۳** با افزودنِ فقط-افزایشی؛ هیچ تستی حذف/جایگزین/تضعیف نشد؛ F15–F45 از ۵۱ به **۵۲** با F30b جدید) · (۱۱) H1 و T همچنان BLOCKED.

**Item (1) — HIGH-01: بستن TOCTOU بین اعتبارسنجی و اجرا (stat/realpath/bash + entrypoint):**
(A) **stat/realpath**: `gate/yk_gate_launcher.c` — هر candidate با component-walk `openat(2)+O_NOFOLLOW` باز می‌شود؛ هر والد: directory + مالک ∈ {UID ۰, EUID} + بدون group/other write برای UID-۰ غیر-sticky (sticky مانند `/tmp` و `/var/tmp`، ۱۷۷۷، مجاز است — rename/unlink دیگران ممنوع) + بدون SUID/SGID؛ leaf: `fstat` روی **همان** descriptor: regular + `S_IXUSR` + UID ۰ + nlink==۱ + بدون SUID/SGID + بدون group/other write؛ زیر `/usr|/bin|/sbin`؛ descriptorها **پس از exec باز می‌مانند** (بدون CLOEXEC) و به‌عنوان `YK_GATE_FD_STAT` / `YK_GATE_FD_REALPATH` (اعداد fd **ساختهٔ خود launcher** از descriptorهای خودش — هرگز از caller) در env فرزند ساخته می‌شوند. فراخوانِ caller با همین نام‌ها **هرگز** پذیرفته نمی‌شود (allowlist بسته + ساخت از اعداد صحیح؛ unit: «caller-supplied YK_GATE_FD_* dropped»).
(B) **Bash**: `gate/yk_gate_launcher.c` — bash دقیقاً همین شیءِ بازشده اجرا می‌شود: همان component-walk + leaf policy (UID ۰ + executable + nlink ۱ + بدون SUID/SGID + بدون g/o write + prefix ثابت)؛ اجرا با **`fexecve(2)`** روی همان descriptor (هیچ pathname-validate → pathname-exec باقی نماند).
(C) **Region**: `region_v5.21-errata_{backup,restore}.sh` (هر دو بایت‌به‌بایت یکسان؛ embed در این سند بین markerها نیز همین متن است) — `_YK_SYS_STAT=/proc/self/fd/<YK_GATE_FD_STAT>` و `_YK_SYS_REALPATH=/proc/self/fd/<YK_GATE_FD_REALPATH>`؛ **اجباری**: کلیدها لازم‌اند، باید digits باشند، هر دو descriptor باید probe-اجرا شوند (`-c '%s' /dev/null` و `--version`) وگرنه ⇒ **۹۱**؛ هیچ fallbackی به `/usr/bin/stat|realpath` وجود ندارد؛ کلیدها پس از خوانده‌شدن unreset می‌شوند؛ **اجرای مستقیم region بدون launcher ⇒ ۹۱** (این خودِ guard فنیِ «فراخوانی مستقیم تصادفی» است). env فرزند هرگز `LD_*`/`BASH_ENV`/`PATH`/`HOME` از caller نمی‌گیرد. رفتار descriptor روی خودِ OS اثبات شد (inspect مجاز نبود): Suite **RD** — ۱۰/۱۰ (§۳۹-۸ الحاقی).

**Item (2) — راستی‌آزمایی مستقل `gate/yk_bootstrap.c` (فقط harness):** والد معادل (همان `ancestor_policy_ok` و component-walk)؛ `realpath/lstat→execve` حذف شد؛ حالا: component-walk + leaf fstat روی همان descriptor + **fexecve** + **env خالی**؛ static حفظ شد؛ ثابت ماند harness-only (سند/build.sh/Doc هر سه اصلاح شدند؛ §۳۹-۳ تصحیح‌شده)؛ unit **۲۵/۲۵** (۸ tuple policy + ۶ tuple ancestor + ۴ pin روی میزبان واقعی + ۱ reject symlink-leaf + ۶ `find_tool`؛ symlink resolve-به-prefix دیگر پذیرفته نمی‌شود — O_NOFOLLOW).

**Item (3) — تست‌های race Bash/stat/realpath در ns ایزوله (`testenv/suites/race_descriptor.sh`؛ Suite RD):** ۱۰ مورد — RD01/RD03: unlink شیءِ سنجاق‌شده بین open و exec ⇒ اجرای همان inode (خروجی byte-identical) · RD02/RD04: **جایگزینی با marker خصمانه پس از باز شدن fd ⇒ marker هرگز اجرا نمی‌شود** (خروجی byte-identical) · RD05/RD06: fd اشاره‌گر به شیءِ غیرقابل‌اجرا ⇒ ۹۱ · RD07: غیاب کامل کلیدها ⇒ ۹۱ · RD08: مقدار غیررقمی ⇒ ۹۱ · RD09: positive control (مسیر سالم) · RD10: سمت restore (parity). «rejected object never executes» و «همهٔ خطاها ⇒ ۹۱» در همه موارد برقرار است؛ کنترل مثبت ابزارهای مشروع میزبان pass می‌دهد. (والد root-owned غیر-sticky group/other-writable در این محیط unprivileged قابل_fab نیست — پوشش فقط-unit؛ PASS4-R14.)

**Item (4) — قرارداد entrypoint عملیاتی:** فرامین رسمی **فقط** `yk_gate_launcher backup|restore`؛ هیچ سند/runbook/workbook عملیاتی این بسته `bash region_v5.21-errata_*.sh` را به‌عنوان مسیر عملیاتی ذکر نمی‌کند (بازبینی grep انجام شد؛ تنها کاربردهای مستقیم در تست‌ها (L04/L05/IT05/IT06) با pinned-descriptor reference و صرفاً برای byte-compare هستند؛ رفرنس‌های `archive/` تاریخی‌اند). guard فنی: region بدون کلیدهای fd ⇒ ۹۱ (اتصال به (1-C)). **مرز تهدید (صریح و صادقانه):** مالکِ هم‌امتیاز می‌تواند خودش fdها را باز کند و `bash region_*.sh` را صدا بزند — این بی‌اثرشدنِ «launcher به‌عنوان مرز برای مالک خودش» قابل‌جلوگیری نیست و ادعا نشده؛ guard فقط فراخوانی **تصادفی/ناخواسته** و استفادهٔ نادرست از env را می‌بندد؛ مرز واقعی = همان تهدید model Candidate 12 (مهاجمِ غیرهم‌امتیاز + زنجیرهٔ launcher→bash→entrypoint→region).

**Item (5) — Source→Binary provenance:** (1) رکورد machine-readable SHA-256 هر ۱۰ artifact در `build-manifest.txt` (`artifact=/source/cflags/static-file-line/interp-entries/dt-needed-entries/buildid/size-bytes/sha256` + `summary: artifacts-failed=0`) · (2) بازساخت هر ۱۰ از همین منبع بسته + (3) **همان prefix کامپایل‌تایم** (`YK_BUILD_PREFIX`؛ reproduce.sh صراحتاً `YK_BUILD_PREFIX=$PKG` (prefix اعلام‌شده) برای بازساخت scratch می‌دهد — تغییر خاموش prefix ممکن نیست) · (4) **مقایسهٔ rebuilt با shipped برای هر ۱۰** (sha256 + BuildID + size — در این اجرا همگی `PROVENANCE-OK`؛ بازتولید این میزبان byte-identical است) · (5) BuildID/size/static/صفر PT_INTERP/صفر DT_NEEDED با `file`/`readelf` روی هر دو نسخه راستی‌آزمایی می‌شود · (6) هر ناسازگاری = **FAIL بازتولید** (هرگز «provenance موفق») · (7) toolchain ثبت‌شده: uname `Linux 6.1.190+ x86_64` · cc `Debian 14.2.0-19` (14.2.0) · ld `GNU Binutils 2.44` · **libc استاتیک** sha256 `c2cf5fc8524706421ab6d6af3d997e9f898dcb7c0a43e676bcaea3d8cf4e0a14` · libgcc sha256 `c53c33f587ceaf0fc9a4b6bb5c5437082068f64ac70eb3b7a0d899e7ac5ffd3d` · crt1.o sha256 `8cd1a50edd44a4ded5856bf2254dc106401b37c285dcc55a594475438cd6ec1a` · (8) **مدل انتظاری دقیق:** artifactهای غیر-prefix (۸ عدد) با همین toolchain بایت‌به‌بایت بازتولید می‌شوند (در این اجرا برای artifactهای تغییریافته‌نشده مشاهده شد)؛ دو artifact وابسته به prefix (`yk_gate_launcher`, `test_yk_launcher`) فقط با **همین مسیر prefix اعلام‌شده** بازتولید-بایت‌پذیرند؛ rebuild با prefix دیگر sha متفاوتی می‌دهد — این رفتارِ مورد انتظار است و reproduce.sh با `YK_BUILD_PREFIX=$PKG` صریحاً جلوی تغییر خاموش را می‌گیرد؛ هر سایهٔ دیگر از سوی toolchain دیگر "توضیحِ محدودیت‌ها" لازم دارد و در غیر این صورت FAIL است · (9) **unit tests از روی باینری‌های تازه-بازساختهٔ scratch** اجرا می‌شوند (نه فقط shipped) و خروجی آن‌ها با خروجی باینری‌های بسته **byte-compare** می‌شود (هر دو `scratch == shipped`). **افزونِ item (5) — integration test باینری production در prefix اعلام‌شده (`testenv/suites/it_prod_launcher.sh`؛ Suite IT؛ ۸/۸):** IT01/IT02/IT03/IT04 رد selector/no-arg/path-arg/case-mismatch ⇒ ۹۱ (+marker absent) · IT05/IT06 بکارگیری entrypoint تأییدشدهٔ **همان prefix** با خروجی **byte-identical** به اجرای pinned-direct همان اسکریپت (RC=۹۱؛ بدون هیچ Backup/Restore واقعی؛ YK_TMPDIR=/nonexistent-yk-it) · IT07 محیط خصمانه (LD_PRELOAD/BASH_ENV/PATH=/evil) ⇒ خروجی byte-identical · IT08 اشیاء prefix اعلام‌شده regular/nlink=۱/uid∈{0,euid}/بدون g/o-write.

**Item (6) — شمارش Unit-testها (دقیق؛ با نمونه‌های واقعی):** رانرها اکنون **total/pass/failures** صریح چاپ می‌کنند (`UNIT-SUMMARY|<suite>|total=N|pass=N|failures=N`)؛ ثبت raw: `unit=۵۶/۵۶ (launcher)` و `unit=۲۵/۲۵ (bootstrap)`؛ **۵۱→۵۶** launcher (بازنویسی ۴ چکاپ به API توصیفگر-مبنا + ۳ چکاپ جدید قرارداد fd-env (spoof/append/inject)) و **۲۰→۲۵** bootstrap (افزودن ۶ tuple ancestor + مهاجرت API؛ پیاده‌سازی تغییر کرده بود — شمارش صرفاً برای هماهنگی با سند دست‌کاری نشد؛ **اعداد واقعی حاکم‌اند**)؛ F15–F45 به **۵۲** رسید (F30b جدید: «caller-supplied YK_GATE_FD_* هرگز پذیرفته نمی‌شود»)؛ README/سند/manifest/raw-logs همگی با همین اعداد به‌روز شدند.

**Item (7) — محدودهٔ SHA256SUMS:** تعریف دقیق و ثابت: استثناها دقیقاً **خودِ SHA256SUMS** (فایل نمی‌تواند هش خودش را داشته باشد) + **۵ manifest تاریخی** (`archive/candidate12-era/REPRODUCE.log`، `archive/candidate12-era/SHA256SUMS`، `archive/v3-PATCH3-REJECTED/SHA256SUMS`، `archive/v4-PATCH4-REJECTED/SHA256SUMS`، `archive/v5-PATCH5-REJECTED/SHA256SUMS`) = ۶ استثنا؛ **هر فایل فعال دیگر (doc/Gate/sources/suites/regions/fixtures/REPRODUCE.log/…) پوشش داده می‌شود**؛ شمارش ورودی‌های جدول و شمارش فایل‌های ordinary در README همین بسته با اعداد واقعی و راستی‌آزمایی `sha256sum -c` (rc=۰) ثبت می‌شود؛ هیچ استثنای جدیدی اضافه نشده و هیچ توجیهی لازم نشده است.

**Item (8) — Regression کامل (این اجرا):** A=۷۶ B=۹۰ E=۴۶ RAW=۲۲۰ C1=۸ C2=۶ D=۵۶ R=۲۸ E2E=۱۴ CRITICAL=۶ F=۲۴ **F15–F45=۵۲** CP=۲۴ L=۱۳ VT=۱۲ M=۱۱ **IT=۸** **RD=۱۰** ⇒ **TOTAL=۷۰۳/۷۰۳** + **R-PARITY ۱۴/۱۴** + **F-PARITY ۱۲/۱۲** + unit **۵۶/۵۶ + ۲۵/۲۵** + provenance rebuilt==shipped هر ۱۰ artifact + REPRODUCE.log این بسته. هیچ تست قبلی حذف/تضعیف/جایگزین نشد؛ اجراهای ناقص به‌عنوان PASS کامل گزارش نمی‌شوند.

**Item (9) — Deliverableها (همین بسته):** (۱) سند Candidate به‌روز (این فایل) · (۲) tarball `PHASE_01_PLAN_v5.21-errata.tar.gz` (sha در README/REPRODUCE) · (۳) **diff کامل نسبت به candidate12** (`DIFF_candidate12_to_remediation.diff` — pass-3 scope) · (۴) باینری‌های static به‌روز (۱۰/۱۰ static-verified) · (۵) `build-manifest.txt` جدید (prefix + libc/crt provenance + artifacts-failed=0) · (۶) `SHA256SUMS` تازه (بازساخت در پایان) · (۷) خروجی‌های خام تازه (`raw-delivery-run/` — همهٔ suiteها + unit outputs (فرمت total/pass/failures) + regions_extract) · (۸) `REPRODUCE.log` تازه (rc=۰؛ OVERALL PASS — ۷۰۳) · (۹) ماتریس expected-vs-actual بالا همین §۳۹-۱۲ و §۳۹-۸-extension · (۱۰) **risk register به‌روز (namespace این بخش: `PASS4-R12..PASS4-R16` برای residualهای pass 4؛ ریسک Errata: `ERRATA-R17`؛ Suite R17 جدا):** PASS4-R12 (قرارداد fd-injection؛ هم‌امتیاز می‌تواند خودش env بسازد — عمداً پذیرفته‌شده، حّد ادعا نشود) · PASS4-R13 (markerهای تست RD غیرقابل‌اجرا هستند؛ با این وجود با byte-compare گیرایی دارند) · PASS4-R14 (والد root-owned غیر-sticky g/o+w فقط unit-test می‌شود — روی این میزبان قابل‌fab نیست) · PASS4-R15 (byte-reproducibility فقط با toolchain یکسان؛ drift نیازمند توضیح است وگرنه FAIL) · PASS4-R16 (`yk_gate_launcher_test` از همان منبع ساخته می‌شود و هرگز برای operational تولید نمی‌شود — L07/IT07 قفل می‌کنند) · **ERRATA-R17 (CLOSED in pass 4 — §۳۹-۱۳):** «ابزارهای دیگرِ Gate» (`tail`، `mktemp`، `wc`، `od`، `tr`، `head`، `cat`، `cmp`، `truncate`، `readlink`، `grep`، `awk`، `sort`، `findmnt`، `lsblk`، `rm`، و اختیاری `dmsetup`/`fscrypt`) در pass 4 همانند stat/realpath **descriptor-pinned** شدند (component-walk + `tool_ancestor_ok` سخت‌گیرانه + leaf fstat روی همان descriptor + exec از `/proc/self/fd/<n>`)؛ هیچ اجرای pathname برای ابزارهای عملیاتی باقی نمانده است. **ریسک باقیماندهٔ واقعی (pass 4):** (الف) canonicalization با readlink(2) برای candidateهای symlink (مثل `awk⇒/etc/alternatives/awk⇒mawk`) پیش از walk انجام می‌شود — پنجرهٔ بین canonicalize و walk فقط با جایگزینی ریشه/والد با شیءِ ناسازگار می‌تواند منحرف شود که نیازمند CAP_SYS_ADMIN/root است (خارج از threat model) — و در هر حال walk روی مسیر نهایی اجرا و policy اعمال می‌شود؛ (ب) root همیشه خارج از threat model است (root مالک هرچه هست)؛ (ج) ابزار اختیاری `dmsetup` روی این میزبان حاضر است (`/usr/sbin/dmsetup` — ریشه‌مالک ۰۷۵۵؛ سنجاق شد)؛ ابزار اختیاری `fscrypt` غایب است ⇒ descriptor تزریق نشد ⇒ شاخهٔ UNKNOWN/۹۱ داخلی region بدون هیچ تضعیف؛ (د) exit-silent روی میزبان با TMP اثبات‌نشده و بدون dm-crypt (Gate پیش از هر خروجی ۹۱ می‌دهد؛ عمدی؛ UX آگاهانه پذیرفته‌شده) · ERRATA-R5/ERRATA-R6/ERRATA-R10/ERRATA-R11 از §۳۹-۱۱ پابرجاست (ERRATA-R6: مدارای ancestor euid-0777 — تصمیم مالک باز است) · (۱۱) **تأیید دست‌نخوردگی منابع ممنوع:** `PHASE_01_PLAN_v5.21.md` بایت‌به‌بایت دست‌نخورده · هیچ v5.22 · هیچ Supabase/SQL/migration/Production/Backup/Restore واقعی · هیچ آرشیوی تغییر نکرده (`archive/` byte-frozen) · فقط محتوای همین بستهٔ errata تغییر کرد.

**Item (10) — توقف (binding):** فقط «Candidate تصحیح‌شده + شواهد» تهیه شد. هیچ T انجام نشد · هیچ verdict صادر نشد/نمی‌شود · H1=BLOCKED · T=BLOCKED · PRODUCTION=FORBIDDEN · **این بسته برای ممیزی مستقل تازه ارسال می‌شود و هیچ «قبولی» از این سند برداشت نمی‌شود.**

**وضعیت نهایی این پیوست:** H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN. فقط بازبین مستقل مالک می‌تواند verdict جدید صادر کند. هیچ تأییدی از این سند برداشت نمی‌شود.

### ۳۹-۱۳) PASS 4 — «Candidate (13)» (تصمیم بازبین مستقل: REJECTED — HIGH×۳؛ رسیدگی ۲۰۲۶-۱۲-۲۲)

> **چارچوب (binding):** ریست‌های pass‌های قبلی همچنان معتبرند. این بخش فقط رسیدگی به رد Pass 3 را گزارش می‌کند؛ **verdict همچنان با بازبین مستقل است**؛ H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN. هیچ T/Production/SQL/migration/Supabase/Backup/Restore-واقعی اجرا نشده؛ هیچ نسخهٔ جدیدی از سند ساخته نشده (§۳۹ ادامه دارد)؛ سند `PHASE_01_PLAN_v5.21.md` دست‌نخورده؛ همهٔ آرشیوها دست‌نخورده؛ parity Backup≡Restore حفظ شده (region هر دو `46326e8ece1611c773a8a13dee1fa0c8c66f76ba4e8c25978a0847fc4d51b106`؛ **۷۹۶ خط / ۸۲٬۰۰۱ بایت**؛ `cmp` و `extract_regions.py` هر دو تأیید؛ sliceها با `check_slices.py` سبز).

**Item (0) — محدودیت‌های تغییرناپذیر:** هر ۱۱ قید اعمال شد — (۱) `PHASE_01_PLAN_v5.21.md` بایت‌به‌بایت دست‌نخورده · (۲) هیچ نسخهٔ جدید/چرخهٔ مستندات (§۳۹-۱۳ اضافه شد؛ نه v5.22) · (۳) کار فقط داخل همین بستهٔ errata · (۴) هیچ Supabase · (۵) هیچ SQL/migration · (۶) هیچ Backup/Restore واقعی — هیچ‌کدام از Gateهای عملیاتی روی دادهٔ واقعی اجرا نشد؛ اجراها در ns ایزوله یا fail-closed پیش از هر mutation هستند · (۷) Production ممنوع · (۸) آرشیوها دست‌نخورده (`archive/` بدون تغییر؛ `DIFF_candidate12_to_remediation.diff` فقط افزودنِ توصیفی pass 4 داشت) · (۹) parity حفظ شد · (۱۰) پوشش تست قبلی حفظ شد — هیچ تستی حذف/جایگزین/تضعیف نشد؛ فقط **افزوده** شد (Suite R17 و `compute_suite_total.py`) · (۱۱) H1 و T همچنان BLOCKED.

**Item (1) — HIGH-3 (ERRATA-R17): بستن کامل پنجرهٔ pathname→exec برای ابزارهای Gate — پیاده‌سازی، تست و باقیماندهٔ صادقانه:**
(A) **پیاده‌سازی** (`gate/yk_gate_launcher.c`): هر "ابزار خارجی عملیاتی" که region اجرا می‌کند — ۱۶ ابزار اجباری (`tail mktemp wc od tr head cat cmp truncate readlink grep awk sort findmnt lsblk rm`) + ۲ اختیاری (`dmsetup`, `fscrypt`) + لنگرهای stat/realpath — با همان کامپوننت‌واک `openat(2)+O_NOFOLLOW` باز می‌شود؛ هر ancestor: directory-بودن + مالک ∈ {UID ۰, EUID} + بدون SUID/SGID + بدون group/other-write غیر-sticky (رد؛ sticky مجاز) تحت سیاست سخت‌گیرانهٔ `tool_ancestor_ok`؛ leaf روی **همان** descriptor با `fstat`: regular + `S_IXUSR` + UID ۰ + `nlink==۱` + بدون SUID/SGID + بدون group/other-write. Descriptorها پس از exec باز می‌مانند؛ اعداد آن‌ها (ساختهٔ خود launcher) به‌عنوان کلیدهای `YK_GATE_FD_<TOOL>` در env فرزند ساخته می‌شوند؛ caller هرگز این کلیدها را تزریق نمی‌کند.
(B) **awk به‌واسطهٔ alternatives** (Debian: `/usr/bin/awk → /etc/alternatives/awk → /usr/bin/mawk`): با readlink(2)-only canonicalization (`yk_canonicalize`، بدون resolve بلعیدن‌شونده در walk) resolve می‌شود و سپس با **همان** walk اعتبارسنجی می‌گردد (هرگز follow در خود walk؛ هر hop با readlink صریح و سقف عمق ۴۰)؛ فایل جایگزین نیز باید regular/UID۰/executable/nlink=۱/بدون SUID/SGID/g-o-write باشد؛ هر شکست ⇒ **۹۱**.
(C) **fexecve/exec از descriptor**: region فقط `/proc/self/fd/<n>` را exec/اجرا می‌کند؛ هیچ مسیر fallback به pathname لخت وجود ندارد؛ کلیدهای caller-supplied هرگز پذیرفته نمی‌شوند.
(D) **شکست‌های واقعی که در این دور دیده و رفع شد:** (i) آزمون‌ران harness شرط `[ ! -L "$f" ]` را در ۵ فایل تستی داشت ⇒ awk (symlink جایگزین) هرگز سنجاق نمی‌شد ⇒ region درست fail-closed می‌کرد (FATAL awk/۹۱) — شرط برداشته شد (harness؛ نه Gate)؛ (ii) util-linux **2.41.5** خروجی `findmnt` و `lsblk` را با **پد پایانی smartcols** می‌سازد (`findmnt -n -o SOURCE,FSTYPE,MAJ:MIN -T /tmp` ⇒ `tmpfs tmpfs   0:30␠\n`؛ `lsblk -n -o MAJ:MIN -- /dev/vda` ⇒ `254:0␠␠\n`) ولی regexهای anchored در region (`…$`) آن را رد می‌کردند ⇒ source-time "silent 91" روی میزبان واقعی — **رفع**: نرمال‌سازی یک‌نقطهٔ `_yk_strip_trailing_spaces` (حذف فقط 0x20 پایانی؛ bash-builtin؛ بدون تضعیف هیچ anchor دیگر؛ TAB/CR/NUL از پیش توسط `_yk_hex_precheck` رد می‌شوند) در `_yk_raw_scalar` و سه محل مستقیم (findmnt scratch-identity، lsblk TYPE، lsblk MAJ:MIN) اعمال شد؛ **هر دو region و sliceها بازتولید و `cmp`/`extract_regions.py`/`check_slices.py` سبز شدند**؛ با ابزارهای واقعی میزبان راستی‌آزمایی شد: `_yk_raw_scalar '^[0-9]+:[0-9]+$' lsblk … /dev/vda` ⇒ `rc=0 YK_SCALAR=[254:0]`؛ source-time `_yk_scratch_prove` روی همین میزبان (tmpfs /tmp، swap خاموش) اکنون با موفقیت می‌گذرد (پیش‌تر: ۹۱ سکوت). **هیچ regexای شل نشد.**
(E) **Suite جدید R17 (۱۰/۱۰)** (`testenv/suites/r17_tool_pinning.sh`): env-poison (PATH/LD_PRELOAD/BASH_ENV/values خصمانه) · سنجاق هر ابزار با artifact دلخواه و marker-exec هرگز · توصیفگر zero/non-digit/unopenable ⇒ 91 · awk-alternatives canonicalization · رفتار parity Backup≡Restore.
(F) **PASS4-R14 بدون تغییر**: والد root-owned غیر-sticky group/other-writable در این محیط unprivileged قابل‌fab نیست — پوشش فقط unit.
(G) **باقیماندهٔ صادقانه:** (الف) canonicalization با readlink جرقهٔ یک پنجرهٔ نظری میان resolve و walk می‌گذارد که منحرف‌شدنش نیازمند دسترسی نوشتن root-equivalent در /usr|/etc یا CAP_SYS_ADMIN است (خارج threat model) و walk نهایی همچنان policy را اعمال می‌کند؛ (ب) root همیشه خارج threat model است؛ (ج) fscrypt روی این میزبان غایب است ⇒ اختیاری-غایب ⇒ شاخهٔ UNKNOWN/۹۱ داخلی (بدون تضعیف)؛ dmsetup حاضر است و سنجاق شد (`/usr/sbin/dmsetup`); (د) exit-silent روی میزبان با TMP اثبات‌نشده عمدی است.

**Item (2) — شمارش کل (TOTAL) به‌صورت برنامه‌ای — دیگر هیچ عددی دستی نیست:**
(A) `testenv/compute_suite_total.py` تازه: برای **هر Suite** جداگانه expected/actual از regex مخصوص همان suite خوانده و تطبیق داده می‌شود؛ TOTAL **برنامه‌ای** از جمع محاسبه می‌شود؛ `--readme` خط «suites=» README را با همان محاسبه متقاطع-بررسی می‌کند (TOTAL literal + تک‌تک tokenها)؛ **هر مقدار گمشده/تکراری/مالفورم/ناند ⇒ rc=۱**.
(B) dedup صریح: unit tests (launcher ۷۷ + bootstrap ۲۵) خارج از suite total هستند؛ F-PARITY ۱۲/۱۲ و R-PARITY ۱۴/۱۴ زیرمجموعه‌های F=۲۴ و R=۲۸ اند و فقط یک‌بار (همان‌جا) شمرده می‌شوند؛ هیچ dedup دیگری اعمال نمی‌شود.
(C) **ACCOUNTING-SELFTEST** (خودِ بررسی‌گر؛ ۲۹ assertion: هر suite −۱ ⇒ FAIL · Suite گمشده ⇒ FAIL · summary مالفورم ⇒ FAIL · manifest با Suite تکراری ⇒ FAIL · README literal کهنه ⇒ FAIL · درخت سالم ⇒ PASS) **خارج از** suite total اجرا و rc آن gate می‌شود (خط `ACCOUNTING-SELFTEST … fail=0` در REPRODUCE.log).
(D) نتیجهٔ این اجرا (recompute مکانیکی از همین کد): base = A76+B90+E46+RAW220+C1 8+C2 6+D56+R28+E2E14+CRITICAL6+F24+F15 52+CP24 = **۶۵۰**؛ pass-2: L13+VT12+M11 = **۳۶**؛ pass-3: IT8+RD10 = **۱۸**؛ pass-4: R17=**۱۰** ⇒ **TOTAL = ۷۱۴** (README «suites=» line نیز TOTAL=714؛ `compute_suite_total.py --readme` هر دو را تطبیق داد). **اعلام قبلی ۷۰۳ باطل است** (۷۰۴ محاسبهٔ Pass 3 هم با افزودن فقط-افزایشی Suite R17 قدیمی بود)؛ اکنون عدد از محاسبه می‌آید، نه از اعلام.

**Item (3) — هدر سند و شمارش‌ها (sync با واقعیت محاسبه‌شده):** خط ۲ سند اکنون Candidate (13)/PASS 4 را نشان می‌دهد؛ sha256 بدن region = `46326e8ece1611c773a8a13dee1fa0c8c66f76ba4e8c25978a0847fc4d51b106`؛ parity حفظ؛ `extract_regions.py` دو نسخه را byte-identical گزارش داد؛ sliceها بازتولید و `check_slices.py` برای هر دو طرف سبز شد (x_tmp_*=۷۰۰ خط؛ x_swap_*=۵۸۰ خط؛ x_full_*=۷۹۶ خط؛ helperهای مشترک verbatim و single-definition).

**Item (4) — SHA256SUMS / raw-delivery-run / README بازتولید (این اجرا):** `YK_RAW_OUT_DIR=raw-delivery-run ./reproduce.sh` تازه اجرا شد (rc=۰؛ OVERALL: PASS)؛ raw-delivery-run/ با Suiteهای A/…/R17 + `suite_ACCOUNTING_out.txt` + `regions_extract.txt` + unit outputs تازه شد؛ README از روی artifact واقعی به‌روز شد (candidate-sha256/lines/bytes؛ region-*؛ suites line با `R17=10 TOTAL=714`؛ واحدها ۷۷+۲۵؛ raw-delivery-run list؛ DIFF فقط-افزایشی توصیفی pass 4)؛ سپس SHA256SUMS از نو ساخته شد؛ tarball بازسازی و روی استخراج تازه `sha256sum -c` تأیید شد.

**Item (5) — Regression کامل (این اجرا؛ اعداد از REPRODUCE.log):** A=۷۶ B=۹۰ E=۴۶ RAW=۲۲۰ C1=۸ C2=۶ D=۵۶ R=۲۸ E2E=۱۴ CRITICAL=۶ F=۲۴ F15=۵۲ CP=۲۴ L=۱۳ VT=۱۲ M=۱۱ IT=۸ RD=۱۰ **R17=۱۰** ⇒ **TOTAL=۷۱۴/۷۱۴** + R-PARITY ۱۴/۱۴ + F-PARITY ۱۲/۱۲ + unit **۷۷/۷۷ + ۲۵/۲۵** + accounting self-test **۲۹/۲۹** + provenance rebuilt==shipped هر ۱۰ artifact + SHA256SUMS ⇒ همه OK. هیچ تست قبلی حذف/تضعیف/جایگزین نشد.

**Item (6) — Deliverableهای این بسته:** (۱) این سند به‌روز · (۲) tarball `PHASE_01_PLAN_v5.21-errata.tar.gz` (کنار بسته) · (۳) `DIFF_candidate12_to_remediation.diff` (تجمیعی c12←این بسته؛ فقط-افزایشی) · (۴) باینری‌های static (۱۰/۱۰ verify؛ rebuilt==shipped این run) · (۵) `build-manifest.txt` · (۶) `SHA256SUMS` تازه · (۷) `raw-delivery-run/` تازه (شامل `suite_R17_out.txt` و `suite_ACCOUNTING_out.txt`) · (۸) `REPRODUCE.log` تازه (rc=۰؛ OVERALL: PASS — 714) · (۹) `testenv/compute_suite_total.py` + `testenv/suites/r17_tool_pinning.sh` (جدید) · (۱۰) `README.md` به‌روز · (۱۱) risk register: **ERRATA-R17 بسته شد**； PASS4-R14/PASS4-R15 باقی (پوشش فقط-unit؛ byte-reproducibility محدود به toolchain ثبت‌شده)؛ ERRATA-R6 (مدارای ancestor euid-0777) همچنان در انتظار تصمیم مالک است.

**Item (7) — گام بعدی:** این بسته فقط برای **ممیزی مستقل مالک/بازبین مستقل (ChatGPT)** است؛ **این سند هیچ تأییدی صادر نمی‌کند**؛ H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN؛ هیچ Supabase/SQL/migration/Backup/Restore-واقعی اجرا نشده؛ `PHASE_01_PLAN_v5.21.md` دست‌نخورده؛ آرشیوها دست‌نخورده؛ هیچ v5.22؛ verdict فقط با بازبین مستقل. **توقف در همین‌جا.**
### ۳۹-۱۴) PASS 5 — «Candidate (13)» — اصلاح یکپارچگی حسابداری + راستی‌آزمایی هدر (اعلام بازبین مستقل: REJECTED — ACCOUNTING INTEGRITY OPEN؛ رسیدگی ۲۰۲۶-۱۲-۲۲)

> **چارچوب (binding):** ریست‌های pass‌های قبلی همچنان معتبرند. این بخش فقط رسیدگی به رد PASS 4 را گزارش می‌کند؛ **verdict همچنان با بازبین مستقل (ChatGPT) است**؛ H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN. هیچ T/Production/SQL/migration/Supabase/Backup/Restore-واقعی اجرا نشده؛ `PHASE_01_PLAN_v5.21.md` دست‌نخورده؛ هیچ نسخهٔ جدید سند ساخته نشده (§۳۹ ادامه دارد؛ هیچ v5.22)؛ فقط داخل همین بستهٔ errata کار شده؛ آرشیوها دست‌نخورده؛ parity Backup≡Restore حفظ شد (region بدون تغییر: `46326e8ece1611c773a8a13dee1fa0c8c66f76ba4e8c25978a0847fc4d51b106`؛ ۷۹۶ خط / ۸۲٬۰۰۱ بایت). خط ۲ سند عمداً «Candidate (13) — PASS 4 REMEDIATION» باقی مانده است — قرارداد تسلیم فعلی (دقیقاً یک declaration با شناسهٔ PASS 4) صراحتاً در directive پاس 5 قید شده و reproduce.sh همان را enforce می‌کند (§ header، M7). اعلام ACCEPTance از این سند برداشت نمی‌شود.

**Item (0) — محدودیت‌های تغییرناپذیر:** هر ۱۱ قید اعمال شد — (۱) سند v5.21.md بایت‌به‌بایت دست‌نخورده · (۲) هیچ نسخهٔ جدید/چرخهٔ مستندات (§۳۹-۱۴ اضافه شد؛ نه v5.22) · (۳) کار فقط داخل همین بستهٔ errata · (۴) هیچ Supabase · (۵) هیچ SQL/migration · (۶) هیچ Backup/Restore واقعی (همهٔ اجراها در ns ایزوله یا «fail-closed پیش از هر mutation»؛ IT/RD/Suite R17 همچنان روی prefix اعلام‌شده و ns ایزوله) · (۷) Production ممنوع · (۸) آرشیوها دست‌نخورده · (۹) parity حفظ (x_full_* ≡ region ≡ backup≡restore؛ reproduce مرحلهٔ ۱) · (۱۰) پوشش تست قبلی حفظ شده (archive تمام self-tests pass 4؛ **هیچ تستی حذف/تضعیف/جایگزین نشد**؛ فقط افزوده شد) · (۱۱) H1 و T همچنان BLOCKED.

**Item (1) — رفع نقص جدی یکپارچگی حسابداری (ایراد اصلی رد PASS 4):**
(A) **پارسالر خلاصه‌ها سخت‌گیر شد** (`testenv/compute_suite_total.py`): برای هر Suite، تمام خطوط غیرخالی خروجی خوانده می‌شود؛ هر خطی که با grammar دقیق همان suite (matchFull روی **کل خط**، نه substring؛ گیم RD شامل پسوند اختیاری ` (ns-rc=<n>)` و حفظ شد) مطابقت کند، جمع‌آوری می‌شود؛ **دقیقاً یک** رکورد معتبر لازم است و آن رکورد **باید آخرین خط غیرخالی** باشد؛ هر محتوای غیرخالی پس از آن ⇒ FAIL (`trailing-content`)؛ خلاصه‌های تکراری (حتی اگر بایت‌به‌بایت یکسان باشند) ⇒ FAIL (`duplicate-summary`)؛ خود grammar با `re.fullmatch` روی کل خط اعمال می‌شود؛ حفظ grammar اختصاصی هر Suite و اعتبارسنجی expected-count و fail=0.
(B) **پارسالر README سخت‌گیر شد:** دقیقاً یک خط `suites=` در محدودهٔ manifest؛ هر token با `re.fullmatch([A-Za-z0-9]+=\d+)` سنجیده می‌شود؛ token تکراری/غیرمنتظره/گمشده ⇒ FAIL؛ دقیقاً یک `TOTAL=`؛ literal-TOTAL = TOTAL محاسبه‌شده (اکنون ۷۱۴) و تطبیق token-به-token؛ خروجی `ACCT|README-TOTAL|literal=…|matches-computed=yes` فقط در صورت تطابق کامل صادر می‌شود.
(C) **خود-تست‌ها اجباری و خصمانه شدند — از همان کد تولید (production total parser)، نه یک miniature:** چهارده سناریوی AC01–AC14 (AC01 سالم ⇒ PASS؛ AC02/ـAC03 trailing junk/blank+garbage؛ AC04 identical-dup؛ AC05 dup متفاوت؛ AC06 مالفورم پس از معتبر؛ AC07 گمشده/خراب؛ AC08 literal اشتباه؛ AC09 fail≠0 — همگی ×19 suite؛ AC10 dup token در README؛ AC11 token غیرمنتظره؛ AC12 دو literal TOTAL؛ AC13 suite گمشده در README؛ AC14 ماتریس کامل+صحیح ⇒ PASS) به self-test افزوده شدند؛ **تمام self-tests قبلی (۲۹ assertion) حفظ شده‌اند** ⇒ **ACCOUNTING-SELFTEST assertions=۱۸۷ passed=۱۸۷ fail=۰** (rc=۰؛ ۲۹ قدیمی + ۱۵۸ خصمانه؛ هیچ تستی برای حفظ شمارش حذف نشد).
(D) ایرادات رد Pass-4 به‌صورت مستقل بازتولید شد (duplicate-identical ⇒ `duplicate-summary`؛ trailing garbage ⇒ `trailing-content`؛ valid ⇒ `ok`) و با کد جدید بسته شدند (شواهد در `raw-delivery-run/suite_ACCOUNTING_out.txt`).

**Item (2) — reproduce.sh: راستی‌آزمایی هدر Candidate به‌صورت پویا (نه فهرست دوم hard-coded):**
(A) ماژول تازهٔ `testenv/check_candidate_header.py` (دو حالت): **verify** = از خود سند Candidate و دو region استخراج‌شده، PASS identifier، Region SHA256 (دقیقاً یک token backtick-quoted ۶۴-hex lowercase)، تعداد خطوط region و byte-count region را **پویا** استخراج و تطبیق می‌دهد: هر دو region باید byte-identical باشند؛ header sha256 == sha256(region استخراج‌شده)؛ header lines == تعداد `\n`؛ header bytes == طول بایت؛ و `--require-pass 4` قرارداد فعلی تسلیم را enforce می‌کند (exactly one declaration؛ missing/stale/dup/malformed/uppercase ⇒ FAIL). **هیچ فهرست دوم مقادیر صحیح hard-coded نیست.**
(B) **self-test جهش‌ها** روی همان سند واقعی اجرا می‌شود و هر جهش (M1 sha-flip؛ M2 region-lines+1؛ M3 region-bytes+1؛ M4 حذف metadata؛ M5 تکرار metadata؛ M6 sha مالفورم ۶۳-hex؛ M7 شناسهٔ PASS کهنه (PASS 4→3) ⇒ رد؛ **M8 کنترل سالم باید PASS کند**؛ M9 sha با hex بزرگ ⇒ رد) از طریق خود production verify رد/تأیید می‌شود ⇒ **HEADER-SELFTEST assertions=۹ passed=۹ fail=۰**.
(C) reproduce.sh مرحلهٔ «۱-آ» این دو گیت را الزامی می‌کند (rc و `fail=0` gate) و خروجی self-test را به `raw-delivery-run/header_selftest_out.txt` ثبت می‌کند (deliverable شواهد). هیچ hard-code جدولی جایگزین نشده؛ مقادیر از سند/استخراج محاسبه می‌شوند.

**Item (3) — ماتریس ۷۱۴ حفظ شد؛ حسابداری جدا گزارش می‌شود؛ شمارش دوباره نشده:** TOTAL = **۷۱۴** (base ۶۵۰ + pass-2 ۳۶ + pass-3 ۱۸ + pass-4 R17 ۱۰)؛ R-PARITY ۱۴/۱۴؛ F-PARITY ۱۲/۱۲؛ واحدها **۷۷ launcher + ۲۵ bootstrap**؛ accounting self-tests **۱۸۷** و candidate-header mutation M1–M9 **۹/۹** **خارج از** suite total اجرا و جدا گزارش می‌شوند؛ هیچ double counting اعمال نشده؛ TOTAL از پارسالر سخت‌گیر برنامه‌ای + قرارداد اعلام‌شده می‌آید (README literal == computed == 714)؛ خط «Suites preservation»: A76/B90/E46/RAW220/C1=8/C2=6/D56/R28/E2E14/CRITICAL6/F24/F15=52/CP24/L13/VT12/M11/IT8/RD10/R17=10 — هیچ‌کدام حذف/تضعیف/جایگزین نشده‌اند.

**Item (4) — freeze:** `PHASE_01_PLAN_v5.21.md` دست‌نخورده؛ gate/ yk_gate_launcher.c (و yk_bootstrap.c) و descriptor-pinning/allowlist/Region/ancestor/dm-crypt policy/Validator/`testenv/validate_tree.sh` **هیچ بازنویسی نداشتند** — فقط ابزار تست/حسابداری/بازتولید تغییر کرد (testenv/compute_suite_total.py؛ testenv/check_candidate_header.py جدید؛ reproduce.sh).

**Item (5) — بازتولید و همگام‌سازی artifactها (این اجرا):** `YK_RAW_OUT_DIR=raw-delivery-run ./reproduce.sh` تازه اجرا شد (rc=۰؛ OVERALL: PASS)؛ raw-delivery-run/ با header_selftest_out.txt و suite_ACCOUNTING_out.txt (۱۸۷/۱۸۷) تازه شد؛ README (manifest/rows/deliverables؛ Units ۷۷+۲۵؛ Accounting ۱۸۷؛ §۳۹-۱..§۳۹-۱۴) از artifact واقعی به‌روز شد؛ SHA256SUMS از نو ساخته شد (خود-استثنا + ۵ manifest تاریخی)؛ tarball بازسازی و روی استخراج تازه `sha256sum -c` تأیید شد (Backup≡Restore؛ standalone ≡ archived ≡ delivery-point byte-identical); REPRODUCE.log تازه با مرحلهٔ ۱-آ و self-test ۱۸۷.

**Item (6) — Deliverableهای این بسته (PASS 5):** (۱) این سند (§۳۹-۱۱ به‌روز + §۳۹-۱۴) · (۲) `README.md` به‌روز · (۳) `testenv/compute_suite_total.py` بازنویسی‌شده (strict) · (۴) `testenv/check_candidate_header.py` (تازه) · (۵) `reproduce.sh` به‌روز (مرحلهٔ ۱-آ + sync) · (۶) `DIFF_candidate12_to_remediation.diff` کامل (تجمیعی c12←این بسته؛ شامل pass 5) · (۷) `raw-delivery-run/` شامل `suite_ACCOUNTING_out.txt` (۱۸۷/۱۸۷) + `header_selftest_out.txt` (۹/۹) · (۸) `REPRODUCE.log` تازه (rc=۰؛ OVERALL: PASS — 714 + header 9/9 + accounting 187/187) · (۹) `SHA256SUMS` تازه · (۱۰) tarball `PHASE_01_PLAN_v5.21-errata.tar.gz` تازه · (۱۱) risk register به‌روز (ERRATA-R12/ERRATA-R13 بسته اعلام شد — داوری مستقل بعدی بستهٔ PASS 6 را تأیید کرد؛ ERRATA-R14/ERRATA-R15/ERRATA-R16 باز) · (۱۲) هیچ binary/region تغییری.

**Item (7) — گام بعدی:** این بسته فقط برای **بازبین مستقل مالک (ChatGPT)** است؛ **این سند هیچ تأییدی صادر نمی‌کند**؛ H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN؛ هیچ Supabase/SQL/migration/Backup/Restore-واقعی اجرا نشده؛ `PHASE_01_PLAN_v5.21.md` دست‌نخورده؛ آرشیوها دست‌نخورده؛ هیچ v5.22؛ **توقف در همین‌جا — verdict فقط با بازبین مستقل؛ خود-پذیرش ممنوع.**
### ۳۹-۱۵) PASS 6 — «Candidate (13)» — Pass 5 FOLLOW-UP: تکمیل اعتبارسنجی هدر و manifest (اعلام بازبین مستقل: REJECTED — HEADER/MANIFEST VALIDATION INCOMPLETE؛ رسیدگی ۲۰۲۶-۱۲-۲۲)

> **چارچوب (binding):** ریست‌های pass‌های قبلی همچنان معتبرند. این بخش فقط ادامهٔ رسیدگی Pass 5 را گزارش می‌کند (رد Pass 5، نه رد محتوای دیگری)؛ **verdict همچنان با بازبین مستقل (ChatGPT) است**؛ H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN. هیچ T/Production/SQL/migration/Supabase/Backup/Restore-واقعی اجرا نشده؛ `PHASE_01_PLAN_v5.21.md` دست‌نخورده؛ هیچ نسخهٔ جدید/چرخهٔ مستندات (§۳۹-۱۵ افزوده شد؛ نه v5.22؛ Candidate identity ثابت ماند: **Candidate (13) — PASS 4 REMEDIATION** — قرارداد تسلیم فعلی)؛ فقط داخل همین بستهٔ errata؛ آرشیوها دست‌نخورده؛ parity Backup≡Restore حفظ (region بدون تغییر: `46326e8ece1611c773a8a13dee1fa0c8c66f76ba4e8c25978a0847fc4d51b106`؛ ۷۹۶ خط / ۸۲٬۰۰۱ بایت).

**Item (0) — محدودیت‌های تغییرناپذیر:** هر ۱۱ قید اعمال شد — (۱) سند v5.21.md بایت‌به‌بایت دست‌نخورده · (۲) هیچ نسخهٔ جدید/چرخهٔ مستندات (§۳۹-۱۵؛ نه v5.22) · (۳) کار فقط داخل همین بستهٔ errata · (۴) هیچ Supabase · (۵) هیچ SQL/migration · (۶) هیچ Backup/Restore واقعی · (۷) Production ممنوع · (۸) آرشیوها دست‌نخورده · (۹) parity حفظ · (۱۰) پوشش تست قبلی حفظ شده (هیچ تستی حذف/تضعیف/جایگزین نشد؛ فقط **افزوده** شد: M10–M15 و AC15–AC26) · (۱۱) H1 و T همچنان BLOCKED.

**Item (1) — HIGH: strict Candidate header positioning & identity (`testenv/check_candidate_header.py`):**
(A) **دو false-accept مستقل اثبات و رفع شد:** (i) انتقال declaration از physical line 2 به انتهای سند هنوز `HEADER|PASS` می‌داد؛ (ii) تغییر `Candidate (13)` به `Candidate (12)` هنوز `HEADER|PASS` می‌داد.
(B) **قرارداد جدید (همگی اجباری و از خود سند/آرگومان‌های صریح):** دقیقاً یک declaration؛ **الزاماً physical line 2** (`misplaced-metadata-declaration`)؛ Candidate identifier فقط از `--require-candidate 13` (آرگومان اجباری؛ هرگز از خود سند حدس زده نمی‌شود)؛ PASS identifier فقط از `--require-pass 4`؛ Region SHA256 دقیقاً یک token backtick-quoted ۶۴-hex lowercase؛ lines/bytes با regionهای استخراج‌شده تطبیق؛ هر دو region byte-identical؛ **هیچ declaration دوم در هیچ جای سند** (count>1 ⇒ `duplicated-metadata-declaration`).
(C) **تست‌های جهش M10–M15** (همگی از production `verify()` روی کپی‌های واقعی سند): M10 declaration→EOF ⇒ FAIL؛ M11 declaration→خط ۳ ⇒ FAIL؛ M12 `Candidate (13)→(12)` ⇒ FAIL؛ M13 `Candidate (13)→(14)` ⇒ FAIL؛ **M14 کنترل اصلی روی خط ۲ ⇒ PASS**؛ M15 declaration دوم در body (نزدیکی خط ۲۰۰) ⇒ FAIL. M1–M9 حفظ شد ⇒ **HEADER-SELFTEST assertions=۱۵ passed=۱۵ fail=۰** (rc=۰).
(D) CLI اکنون `--require-candidate` و `--require-pass` را **اجباری** می‌کند؛ غیبت هر کدام ⇒ rc=2 (fail-closed).

**Item (2) — HIGH: strict README artifact-manifest boundaries (`testenv/compute_suite_total.py`):**
(A) **نقص اثبات‌شدهٔ مستقل رفع شد:** `readme_check` بدون اثبات boundaries، `suites=` را در کل README می‌گشت؛ با حذف هر دو مارکر هنوز RC=۰ می‌داد.
(B) **`parse_manifest()` جدید (بلوک bounded):** دقیقاً یک `<!-- ARTIFACT-MANIFEST-BEGIN -->` و یک `<!-- ARTIFACT-MANIFEST-END -->`؛ BEGIN باید قبل از END باشد؛ missing/dup/reversed ⇒ FAIL؛ هر خط داخل بلوک باید `key=value` باشد؛ **دقیقاً هفت key الزامی** (`candidate-sha256`، `candidate-lines`، `candidate-bytes`، `region-sha256`، `region-lines`، `region-bytes`، `suites`)؛ هر key **دقیقاً یک‌بار** — dup حتی byte-identical ⇒ FAIL؛ missing/unexpected/malformed ⇒ FAIL؛ shape validation (sha=۶۴-hex lowercase؛ counts=ASCII digits؛ suites=tokens `re.fullmatch([A-Za-z0-9]+=\d+)`)؛ `suites=` دقیقاً یک‌بار **داخل** manifest و **صفربار خارج** از آن (هر خط `suites=` در هر جای README خارج از بلوک ⇒ FAIL)؛ ۱۹ Suite با مقادیر declared حفظ؛ دقیقاً یک `TOTAL`؛ TOTAL == computed (total_mode) / declared contract (manifest mode).
(C) **خود-تست AC15–AC26** (همگی از production parser): AC15 correct boundaries+suites ⇒ PASS؛ AC16 markers removed ⇒ FAIL؛ AC17 dup BEGIN ⇒ FAIL؛ AC18 dup END ⇒ FAIL؛ AC19 END قبل BEGIN ⇒ FAIL؛ AC20 suites خارج/هیچ suites داخل ⇒ FAIL؛ AC21 inside valid + duplicate outside (identical) ⇒ FAIL؛ AC22 dup candidate-sha256 (identical) ⇒ FAIL؛ AC23 dup region-bytes (identical) ⇒ FAIL؛ AC24 missing required key ⇒ FAIL؛ AC25 unexpected manifest key ⇒ FAIL؛ AC26 manifest کامل و منحصربه‌فرد ⇒ PASS. AC01–AC14 و تمام خود-تست‌های pass-4/5 حفظ شد ⇒ **ACCOUNTING-SELFTEST assertions=۱۹۹ passed=۱۹۹ fail=۰** (rc=۰).
(D) reproduce.sh مرحلهٔ ۱۱-ل بدون تغییر گیت (rc + `fail=0`)؛ MANIFEST به‌صورت tee و در `raw-delivery-run/manifest_check_out.txt` ثبت می‌شود.

**Item (3) — HIGH: حذف last-wins از مرحلهٔ ۱۲ `reproduce.sh`:** `get_key() { … | tail -1; }` و استخراج دستی بلوک manifest حذف شد؛ مرحلهٔ ۱۲ اکنون مستقیماً از parser تولیدی `compute_suite_total.py` استفاده می‌کند: `manifest --readme` (اعتبارسنجی کامل boundaries/keys/suites/total) و `manifest-value --readme --key K` (خواندن مقدار **یگانه** هر key؛ dup حتی identicd ⇒ exit≠۰؛ سstale/missing/malformed ⇒ exit≠۰)؛ مقادیر پویا با `$CAND_SHA/$CAND_LINES/$CAND_BYTES` و regionهای استخراج‌شده تطبیق داده می‌شوند؛ **هیچ جدول دوم hard-coded و هیچ last-wins باقی نمانده**؛ anchors ثابت منطقه در مرحلهٔ ۱ دست‌نخورده ماندند (Item 4).

**Item (4) — Frozen Region anchors (KEEP):** مرحلهٔ ۱ همچنان `region sha256/lines/bytes` ثابت را pin می‌کند (تنها Frozen Region Integrity Pin)؛ جدا از Header Checker پویا؛ هیچ ماژول جدیدی این مقادیر را کپی نکرد (`check_candidate_header.py` و `compute_suite_total.py` حاوی هیچ sha/line/byte ثابت منطقه‌ای نیستند — تأیید مکانیکی)؛ region این پاس بازنویسی نشد (sha `46326e8e…`؛ ۷۹۶ خط / ۸۲٬۰۰۱ بایت؛ parity Backup≡Restore).

**Item (5) — risk register به‌روز شد (§۳۹-۱۱):** namespace تعیین شد: `PLAN-R1..PLAN-R57` (§۱۹) · `PASS4-R12..PASS4-R16` (§۳۹-۱۳ Item (10)) · `ERRATA-R1..ERRATA-R21` (§۳۹-۱۱). **ERRATA-R12 همچنان CLOSED است؛ شواهد آن به ۱۹۹/۱۹۹ ارتقا یافت**؛ **ERRATA-R13 بسته شد** — رفع‌نقص pass-6 (M10–M15 + AC15–AC26) + داوری مستقل بازبین (ChatGPT) برای این بسته انجام شد؛ **ERRATA-R18** (strict header) به‌عنوان کنترل پیاده‌سازیِ زیرمجموعهٔ ERRATA-R13 **CLOSED**؛ **ERRATA-R19** (bounded manifest) **CLOSED**؛ **ERRATA-R20** (last-wins→parser تولیدی) **CLOSED**؛ **ERRATA-R17** (tool pinning عملیاتی، pass 4) **CLOSED**؛ **ERRATA-R21** (Frozen Region Integrity Pin) **DECIDED — RETAINED**؛ **ERRATA-R14** (شمارش تاریخی؛ اعداد جاری ۱۹۹/۷۱۴)، **ERRATA-R15** (pin شناسهٔ PASS) و **ERRATA-R16** (ادعای مطلق §۳۹-۱۳) همچنان **OPEN**؛ ERRATA-R14 با اعداد جاری ۱۹۹/۷۱۴ اصلاح شد (۱۸۷ فقط سابقهٔ Pass 5)؛ ERRATA-R15/ERRATA-R16 بدون تغییر ماهوی؛ هیچ ریسک باز به‌صورت false-CLOSED ثبت نشد. **Suite IDها (Suite R17=10) بدون تغییر و خارج از namespace ریسک هستند.** هیچ سابقهٔ pass 4/5 پاک نشد. این ثبت به‌معنای بازگشایی H1/T/Production نیست — آن گیت‌ها همچنان BLOCKED هستند.

**Item (6) — Regression (این اجرا؛ اعداد از REPRODUCE.log):** A=۷۶ B=۹۰ E=۴۶ RAW=۲۲۰ C1=۸ C2=۶ D=۵۶ R=۲۸ E2E=۱۴ CRITICAL=۶ F=۲۴ F15=۵۲ CP=۲۴ L=۱۳ VT=۱۲ M=۱۱ IT=۸ RD=۱۰ **R17=۱۰** ⇒ **TOTAL=۷۱۴/۷۱۴** + R-PARITY ۱۴/۱۴ + F-PARITY ۱۲/۱۲ + unit **۷۷/۷۷ + ۲۵/۲۵** + accounting self-test **۱۹۹/۱۹۹** (خارج از suite total) + candidate-header mutation **۱۵/۱۵**؛ provenance rebuilt==shipped هر ۱۰ artifact؛ SHA256SUMS ⇒ همه OK. هیچ تست قبلی حذف/تضعیف/جایگزین نشد؛ هیچ bump خودسرانه‌ای در TOTAL انجام نشد.

**Item (7) — freeze:** Gate/Region/Validator/yk_gate_launcher.c/yk_bootstrap.c/descriptor-pinning/allowlist/ancestor/dm-crypt/Mount helper/Phase-01 plan هیچ‌کدام بازنویسی نشدند؛ فقط `testenv/compute_suite_total.py`، `testenv/check_candidate_header.py` (جدید در pass 5؛ در pass 6 سخت‌گیرتر) و `reproduce.sh` تغییر کردند + این سند (§۳۹-۱۵ + §۳۹-۱۱) + README/manifest/log/sums/tarball.

**Item (8) — Deliverableهای این بسته (PASS 6):** (۱) این سند (§۳۹-۱۱ به‌روز + §۳۹-۱۵) · (۲) `README.md` به‌روز · (۳) `testenv/compute_suite_total.py` (parse_manifest + manifest modes + AC15–AC26) · (۴) `testenv/check_candidate_header.py` (position/identifier contract + M10–M15) · (۵) `reproduce.sh` (مرحلهٔ ۱-آ با `--require-candidate/--require-pass`؛ مرحلهٔ ۱۲ strict از parser تولیدی؛ مرحلهٔ ۱۳ بدون تغییر) · (۶) `DIFF_candidate12_to_remediation.diff` (تجمیعی c12←این بسته؛ شامل pass 2..6) · (۷) `raw-delivery-run/` شامل `suite_ACCOUNTING_out.txt` (۱۹۹/۱۹۹) + `header_selftest_out.txt` (۱۵/۱۵) + `manifest_check_out.txt` · (۸) `REPRODUCE.log` تازه (rc=۰؛ OVERALL: PASS — 714 + header 15/15 + accounting 199/199) · (۹) `SHA256SUMS` تازه · (۱۰) tarball `PHASE_01_PLAN_v5.21-errata.tar.gz` تازه · (۱۱) risk register به‌روز (namespace تعیین‌شده: ERRATA-R1..ERRATA-R21؛ ERRATA-R12 CLOSED با شواهد ۱۹۹/۱۹۹؛ ERRATA-R13 CLOSED با داوری مستقل؛ ERRATA-R14/ERRATA-R15/ERRATA-R16 OPEN؛ ERRATA-R17 CLOSED (PASS 4 pin)؛ ERRATA-R18 CLOSED (زیرمجموعهٔ ERRATA-R13)؛ ERRATA-R19/ERRATA-R20 CLOSED؛ ERRATA-R21 DECIDED — RETAINED) · (۱۲) هیچ binary/region/gate تغییری.

**Item (9) — گام بعدی:** این بسته برای بازبین مستقل مالک (ChatGPT) آماده شد؛ داوری مستقل بر همین بسته انجام و راستی‌آزمایی شده است؛ **این سند هیچ تأییدی بر H1/T/Production صادر نمی‌کند**؛ H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN؛ هیچ Supabase/SQL/migration/Backup/Restore-واقعی اجرا نشده؛ `PHASE_01_PLAN_v5.21.md` دست‌نخورده؛ آرشیوها دست‌نخورده؛ هیچ v5.22؛ **توقف در همین‌جا — خود-پذیرش ممنوع.**
