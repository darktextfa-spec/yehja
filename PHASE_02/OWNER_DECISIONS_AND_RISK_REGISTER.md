# OWNER_DECISIONS_AND_RISK_REGISTER — PHASE 02 (۲۰۲۶-۱۲-۲۳؛ Remediation R3)

**مأموریت:** PHASE 02 — CONTROLLED T READINESS & INDEPENDENT GATE PREPARATION.
**بازبین مستقل:** ChatGPT · **تصمیم نهایی:** Owner.
**اصل حاکم:** هیچ تصمیم مالک در این سند انتخاب/اعمال نمی‌شود. هر آیتم «گزینهٔ پیشنهادی» دارد ولی اجرا تا ثبت صریح Owner ممنوع است. ERRATA-R14/R15/R16 بدون شواهد مستقل بسته نمی‌شوند.
**منبع‌ها (بازرسی مستقیم این جلسه):** `PHASE_01_PLAN_v5.21-errata-CANDIDATE.md` — «## ۲۳) تصمیم‌های باقی‌ماندهٔ مالک» (~۴۸۴۶) · «## ۲۴) موارد Blocked» (~۴۸۸۰؛ ردیف‌های ۲۷–۳۳) · «## ۲۵) وضعیت نهایی گیت‌ها» (~۴۹۱۹) · «### ۳۹-۱۱) ریسک‌ها» (~۶۰۹۲) · «### ۳۹-۱۳) PASS 4» (~۶۱۵۱) · «### ۲۲) NEEDS TEST IN T» (~۴۷۷۱) · «## ۱۹) PLAN-R1..R57» (~۴۵۳۳).

---

> **بازنگری Remediation R12 (رفع دو defect ممیزی مستقل؛ ۲۰۲۶-۱۲-۲۶ (محتوای spec در ۱۲-۲۶)؛ همان PR #1):** بستهٔ PHASE_02 دو defect واقعی (نه مستنداتی) را با اصلاح query-level رفع کرد: (۱) مدل membership اکنون مسیرهای **MIXED** (پیشاوند all-SET + پسوند all-INHERIT؛ `via_mixed`) را می‌شناسد و reach کلاس‌های V3/V9e/V10a..c/LO4/LO5 به‌روز شد (`reach_class` اکنون شامل `MIXED`؛ PUBLIC/ineligible edges همچنان صفر ردیف)؛ (۲) همهٔ سایت‌های `aclexplode` در LO1..LO4 ستون‌های **`grantor`/`is_grantable`** دارند و LO5 قابلیت re-grant `SET`/`ALTER SYSTEM` روی `lo_compat_privileges` را صریحاً از `pg_parameter_acl` + closure (DIRECT_INHERIT/VIA_SET) گزارش می‌کند (`is_grantable=true` ⇒ **NOT read-only ⇒ BLOCKED**). اجرای واقعی روی کلاسترهای دورریختنی **PG16.16 و PG17.12** (socket-only؛ ۶۴/۶۴ CASE-OK هر دو موتور؛ دو engine-log جدید `verification-runtime-r12-pg16/17.txt`؛ R11 logs دست‌نخورده)؛ fixture/expectations/hashes/syntax/manifest بازساخته شد (۶۰/۶۰ hash؛ ۶۰/۶۰ parser ×۲؛ manifest 6/6). **محدودیت‌ها بدون تغییر: H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN · MERGE = NOT AUTHORIZED · Independent Review PENDING · R11-F1 OPEN.**


## الف) ERRATA-R14 — شمارش‌های تاریخی «۲۹»/۱۸۷ (OPEN)

**متن Candidate (سرخط §۳۹-۱۱):** شمارش‌های متنی «۲۹» در §۳۹-۱۳ و ردیف PASS 4 به‌عنوان سابقهٔ تاریخی حفظ شده‌اند؛ شمارش‌های جاری (README/manifest/log) به **۱۹۹/۷۱۴** به‌روزرسانی شده‌اند؛ مقدار ۱۸۷/۱۸۷ فقط سابقهٔ Pass 5 است؛ هرجا تعارض باقی بماند، اعداد جاری (۱۹۹/۷۱۴) مرجح‌اند؛ verdict با بازبین مستقل است.

**وضعیت فعلی (راستی‌آزمایی این جلسه):**
- REPRODUCE.log خط OVERALL: «714 checks green (base 650: A76 B90 … pass-4: R17=10) … accounting self-test 199/199 … header 15/15».
- README §۳: «TOTAL=714 (base 650 + pass-2 36 + pass-3 18 + pass-4 10؛ محاسبه‌شده با testenv/compute_suite_total.py)» و «accounting self-test 199/199».
- accounting self-test raw: `raw-delivery-run/suite_ACCOUNTING_out.txt` → ۱۹۹/۱۹۹ (این بسته).
- **تعارض باقی‌مانده:** متن تاریخی §۳۹-۱۳ و ردیف PASS 4 هنوز «۲۹» را به‌عنوان سابقهٔ تاریخی حمل می‌کنند؛ README/log/manifest (جاری) ۱۹۹ هستند. یعنی هم‌زیستی دو نسلِ شمارش در یک سند؛ اغلب مصرف‌کنندگان (پارسالر سخت‌گیرانهٔ reproduce.sh) تنها اعداد جاری را می‌پذیرند ولی خوانندهٔ انسانی ممکن است گیج شود.
**پیامد فنی:** هیچ false-PASS تولید نمی‌شود (پارسالر strict fullmatch؛ شمارش از runner واقعی). ریسک تنها مستنداتی/قابلیت بازتولید برای انسان است + امکان سوءبرداشت ممیزی.
**شواهد لازم برای بستن (پیشنهادی به بازبین مستقل):** (۱) یک pass رسمی با verdict بازبین + (۲) تاریخ‌نگاری صریح در §۳۹-۱۴ برای هر دو نسل + (۳) تأیید مجدد reproduce.sh بدون تغییر اعداد جاری. **این مأموریت هیچ‌کدام را انجام نمی‌دهد.**
**توصیه (نه اعمال):** OPEN نگه داشته شود تا بازبین مستقل verdict بدهد؛ هر ویرایش سند موکول به همان verdict است.
**بستن توسط این مأموریت:** ❌ ممنوع.

## ب) ERRATA-R15 — `--require-pass 4` pin (OPEN)

**متن Candidate:** reproduce.sh هویت PASS هدر را با `--require-pass 4` pin می‌کند؛ اگر در pass آتی شناسهٔ PASS هدر تغییر کند، این pin و M7 (stale-pass-identifier) باید هم‌زمان با ثبت صریح در بازبینی به‌روز شوند؛ عدم‌به‌روزرسانی ⇒ reproduce.sh درست fail-closed می‌کند.

**وضعیت فعلی:** Candidate خط ۲: «Candidate (13) — PASS 4 REMEDIATION»؛ reproduce.sh دارای `--require-candidate 13 --require-pass 4` (مرحلهٔ ۱-آ؛ به‌روزرسانی pass 6 در README خط ۱۳۴ ثبت است). M7 control در تست هدر ثبت شده است.
**پیامد فنی:** اگر PASS-ID هدر در آینده تغییر کند و pin/M7 با آن هم‌زمان تغییر نکند، **reproduce.sh fail-closed می‌شود** (درست است؛ نه یک نقص بلکه یک کنترل). ریسک: فشار فرآیند برای «رد کردن موقت» pin — که هرگز مجاز نیست.
**شواهد لازم برای بستن:** pass جدید = تغییر هدر PASS-ID + به‌روزرسانی هم‌زمان pin+M7 در همان تغییر + ثبت صریح بازبینی مستقل + تکرار reproduce.sh سبز. هیچ تغییری در این بسته؛ PASS 4 به‌قوت خود باقی است.
**توصیه:** OPEN نگه داشته شود؛ pin هرگز بدون pass جدید/بازبینی هم‌زمان تغییر نمی‌کند.
**بستن توسط این مأموریت:** ❌ ممنوع.

## ج) ERRATA-R16 — ادعای مطلق «هر شکست اجباری ⇒ ۹۱» (OPEN)

**متن Candidate:** عبارت «هر شکست اجباری ⇒ ۹۱» در §۳۹-۱۳ یک ادعای مطلقِ تصریح‌نشده باقی می‌ماند؛ این بسته هیچ false-PASS صادر نمی‌کند و بازنگری آن به verdict بازبین مستقل موکول است؛ همین‌طور manifest جاسازشدهٔ کهنهٔ README تاریخی (f1c673…/SYSTEM TOTAL=703) که فقط در سوابق تاریخی آمده و در manifest جاری به‌روز است.

**وضعیت فعلی (این جلسه):** سربرگ Candidate (خط ۲) همان عبارت را با «(جزئیات: §۳۹-۱۳)» حمل می‌کند؛ §۳۹-۱۳ هم «(f1c673…/SYSTEM TOTAL=703)» را فقط در سوابق تاریخی می‌آورد. manifest جاری (README §۴؛ ARTIFACT-MANIFEST-BEGIN) به‌روز است (README 1cfe0cc0…).
**پیامد فنی:** عبارت مطلق «هر شکست اجباری ⇒ ۹۱» با واقعیت هم‌خوان نیست به‌طور صددرصد: بعضی شکست‌ها عمداً **۱** (مثلاً zero length، ذاتاً معیوب، POLICY نقض-نشده ولی نامعتبر) و بعضی **۹۰** (Gate-stop: swap روشن بدون waiver) و بعضی **۹۱** (اثبات غیرممکن/ابزار غایب) هستند؛ یعنی «هر شکست ⇒ ۹۱» تعمیم بیش از حد است. خودشان این را OPEN نگه داشته‌اند و هیچ false-PASS ادعا نمی‌کنند.
**شواهد لازم برای بستن:** (۱) rewrite دقیق عبارت در یک pass رسمی با verdict بازبین؛ (۲) تطبیق README/Candidate wording؛ (۳) تکرار accounting/header self-tests. **همچنین:** تصمیم Owner دربارهٔ سرنوشت manifest کهنهٔ README تاریخی (حفظ به‌عنوان سابقه / پانویس صریح) — مستقل از تغییر متن.
**توصیه:** OPEN نگه داشته شود؛ هیچ ادعای مطلقی در گزارش T تکرار نشود؛ در T_INDEPENDENT_GATE_SPEC نیز از متن مطلق پرهیز شده است (چندمرتبه RC ∈ {0,1,90,91} استفاده شده).
**بستن توسط این مأموریت:** ❌ ممنوع.

## د) تصمیمات Ownerِ باقی‌مانده (بلوکنندهٔ T؛ با پیامد فنی + توصیه — **بدون اعمال**)

جدول‌ها: ستون «گزینهٔ پیشنهادی (اعمال‌نشده)» صرفاً توصیهٔ فنی است؛ **اجرای هیچ‌کدام بدون ثبت صریح Owner مجاز نیست.**

### D1. YK_TAINT_REGISTRY — §۲۴ ردیف ۲۷ (NEEDS OWNER APPROVAL؛ v5.15 FIX 03)
- **سؤال:** مسیر مطلق فایل registry که destinations آلوده FAILED/TAINTED را پایدار ثبت می‌کند (ایزوله از TMPDIR؛ غیر symlink؛ مالک euid؛ mode ۷۰۰/۷۵۰؛ sync؛ survive Restart) کدام است و برای T فعال می‌شود؟
- **پیامد فنی:** بدون آن، پیش از هر Mutation preflight FATAL؛ با آن، مقصد آلوده هرگز reuse نمی‌شود (N62). اگر روی tmpfs/tmp/زیرTMPDIR قرار گیرد ⇒ FATAL؛ پس باید مسیر دیسکی دائمی و ایزوله انتخاب شود.
- **گزینه‌ها:** (الف) دیسک دائمی euid-owned dir (مثلاً `/var/lib/yehja/taint-registry` 700) — توصیه؛ (ب) زیر `$HOME` euid dir (700) — قابل‌قبول با محدودیت؛ (ج) خود /tmp — **رد**.
- **توصیه (اعمال‌نشده):** گزینه (الف) با ثبت مسیر دقیق + ownership + mode در gate_report قبل از هر T.

### D2. سیاست swap برای T — §۲۴ ردیف ۲۸ (swap/encryption acceptance) + §۲۳ FIX 01 و §۲۴ YK_TMP_ALLOW_SWAP (waiver)
- **سؤال:** در T swap روشن باشد یا خاموش؟ اگر روشن: روی LUKS اثبات‌شده، یا با waiver `YK_TMP_ALLOW_SWAP=1`؟ و آیا هر waiver در H1 صریحاً ثبت می‌شود (هرگز PASS)؟
- **پیامد فنی:** بهترین حالت امنیتی swap خاموش (best-effort). swap روشن بدون اثبات crypt ⇒ Gate 4 می‌ایستد (۹۰). waiver ⇒ WAIVED_UNENCRYPTED_SWAP (RC=0) + ثبت H1 اجباری؛ هیچ توکن PASS صادر نمی‌شود. انتخاب swap روی LUKS سخت‌گیری عملیاتی می‌طلبد (fixture و T؛ N83).
- **گزینه‌ها:** (الف) swap خاموش حین T — توصیه (کاهش سطح حمله)؛ (ب) swap روشن روی LUKS اثبات‌شده؛ (ج) swap روشن plain + waiver امضا‌شده + ثبت H1 صریح (رسمی‌سازی ریسک باقی‌مانده).
- **توصیه (اعمال‌نشده):** (الف)؛ در صورت الزامی‌بودن swap روشن: (ب)؛ (ج) فقط با ریسک‌پذیرش کتبی Owner و ثبت waiver در هر گزارش H1.

### D3. سطح durability فایل‌سیستم مقصد T — §۲۴ ردیف ۲۹ (FIX 08)
- **سؤال:** مقصد Backup/Staging در T روی چه فیزیکی است؟ ext4 + journalling (+UPS)؟ btrfs؟ xfs؟ overlayfs؟ NFS/CIFS/cloud block؟ و چه سطحی در H1 ثبت می‌شود؟
- **پیامد فنی:** fsync/fdatasync روی شبکه‌ای/overlay fail می‌شود ⇒ exit ۹۱ ⇒ قرنطینه و توقف (N57). CoW/snapshot/journal هیچ تضمین secure-delete مطلق نمی‌دهد. cloud block نامشخص ⇒ durability ناقابل‌اثبات ⇒ Gate 5 رد.
- **گزینه‌ها:** (الف) ext4 محلی با journalling + UPS (یا معادل مستند) — توصیه؛ (ب) btrfs/xfs محلی با journalling مشابه؛ (ج) overlayfs/cloud block — **فقط با ریسک‌پذیرش صریح و غالباً بدون پذیرش**؛ (د) NFS/CIFS — **رد**.
- **توصیه (اعمال‌نشده):** (الف)؛ ثبت صریح در H1؛ در غیر این‌صورت T نباید شروع شود.

### D4. Protocol A در برابر B — §۲۴ ردیف ۳۰ (FIX 06) و §۲۳
- **سؤال:** اگر Protocol A در T مردود شد (`FAIL_A`/`snapshot_mode=B`)، آیا Protocol B (WAL_START/WAL_END + window_rows + seq/identity snapshot) به‌عنوان مسیر معتبر پذیرفته می‌شود؟
- **پیامد فنی:** Protocol A (REPEATABLE READ single snapshot) برای داده زیاد/throughput پایین ممکن است fail شود. بدون پذیرش B، T روی ماشین‌هایی که A در آن‌ها مردود است — مخصوصاً با ردیف‌های ≥۱MiB — غیرممکن است. پذیرش B نیازمند ثبت صریح + attribution «observed, not proven» (§۲۳ v5.10 FIX 14).
- **گزینه‌ها:** (الف) فقط A بمانیم — در صورت fail هیچ راه جایگزین نیست (توقف کامل T)؛ (ب) A تلاش شود؛ در fail، B به‌عنوان مسیر معتبر ثبت و اجرا شود — توصیه؛ (ج) فقط B.
- **توصیه (اعمال‌نشده):** (ب) با ثبت صریح «snapshot_mode=B, observed not proven» در گزارش H1.

### D5. dmsetup در T (برای اثبات TMP روی دیسک) — §۲۴ ردیف ۳۱
- **سؤال:** آیا اجازهٔ حضور/استفاده از dmsetup با table تمام-crypt برای اثبات TMP دیسک (§Gate 4) داده می‌شود؟
- **پیامد فنی:** بدون dmsetup، فقط مسیر TMP=tmpfs (یا LUKS خودبسنده بدون جداسازی crypt) قابل اثبات است؛ هر اثبات «TMP روی دیسک» غیرممکن ⇒ Gate 4 رد برای دیسک. با dmsetup: table strict (aes-xts-plain64؛ هر segment crypt؛ پیوسته از 0؛ length>۰) — policy (b) این بسته؛ هر چیز دیگر ۹۰/۹۱.
- **گزینه‌ها:** (الف) dmsetup حضور دارد و T فقط روی ردیف‌های table کامل-crypt کار کند — توصیه (در صورت نیاز واقعی به TMP دیسک)؛ (ب) dmsetup حضور ندارد؛ TMP اجباراً tmpfs/ramfs — توصیه در نبود نیاز به دیسک؛ (ج) dmsetup حضور دارد ولی TMP همچنان tmpfs.
- **توصیه (اعمال‌نشده):** (ب)؛ اگر دیسک لازم است: (الف) با همان سخت‌گیری.

### D6. YK_TMP_ALLOW_FSCRYPT=1 — §۲۴ ردیف ۳۲
- **سؤال:** آیا fscrypt به‌عنوان اثبات TMP پذیرفته می‌شود و با چه پرچم Owner؟ `YK_TMP_ALLOW_FSCRYPT=1` فقط برای fscrypt است؛ همیشه باید دقیقاً یک خط canonical `Encrypted: yes` باشد.
- **پیامد فنی:** fscrypt مدرک block-layer encryption **نیست**؛ فقط encryption-at-rest سطح فایل‌سیستم را اثبات می‌کند. این پرچم فقط وقتی معتبر است که مالک صریحاً آن را داده باشد؛ بدون آن ⇒ fscrypt path RC=1/۹۱. خطای پارسر (چند خط/maybe/empty/case-variant) ⇒ ۹۱ (N111–N121, N138–N141). روی ext4/f2fs/btrfs واقعی در T معنا دارد.
- **گزینه‌ها:** (الف) عدم پذیرش fscrypt برای اثبات TMP؛ TMP فقط tmpfs/LUKS — توصیه امنیتی؛ (ب) پذیرش fscrypt با پرچم Owner و ثبت صریح در H1؛ (ج) رد کامل و TMP اجباراً tmpfs.
- **توصیه (اعمال‌نشده):** (الف) یا (ج)؛ (ب) فقط با آگاهی کامل از سطح weaker و ثبت H1.

### D7. TMP plaintext روی دیسک عادی — §۲۳ v5.11 FIX 18 (Default Invariant + Owner-registered exception؛ این Agent هیچ‌کدام را انتخاب نمی‌کند)
- **Default Invariant (غیرفقابل waiver به‌صورت پیش‌فرض):** هیچ plaintext backup/staging artifact روی دیسک عادی (unencrypted) **هرگز پذیرفته نیست** مگر یک استثنای **صریح و مکتوب Owner** با **explicit scope + explicit expiry (RFC3339) + compensating controls + residual-risk acceptance + secure evidence record**. **بدون expiry هیچ exception معتبر نیست؛ no indefinite exception؛ exception ⇒ G4 = DEFER / separately-accepted residual risk (هرگز PASS)**. این invariant بر D3/D4/D5/D6 مقدم است و Gate 4 آن را الزاماً می‌خواند.
- **این Agent هیچ استثنا را انتخاب/تأیید/اعطا نکرده است؛ این سند (ii) را فعال نمی‌کند یا پیش‌فرض نمی‌سازد.**
- **دو حالت ممکن (ثبت Owner فقط):** **(i) اجراییِ Default Invariant** (TMPDIR در tmpfs/مسیر encrypted — توصیهٔ پیش‌فرض) یا **(ii) استثنای صریح Owner** با scope + **expiry اجباری** + compensating controls + روش گزارش residual risk (متن مکتوب Owner-approved)؛ **expiry اجباری است — exception بدون expiry باطل است؛ Owner نمی‌تواند exception بدون expiry صادر کند و این سند آن را نمی‌پذیرد؛ no indefinite exception**.
- **ثبت الزامی:** هر کدام ثبت شود، **باید صریحاً در P0 ثبت شود و Gate 4 آن را در gate_report بخواند و ثبت کند**؛ بدون این ثبت، Gate 4 FAIL است — مسیر TMP دیسک-plaintext برای T مجاز نیست.
- **اگر (i) ثبت شود یا D7 ثبت نشود:** فقط tmpfs/encrypted staging پذیرفته می‌شود (fail-closed).
- **اگر (ii) ثبت شود:** این حالت فقط به‌عنوان **«residually-accepted state»** (acceptance ریسک باقی‌مانده) ثبت می‌شود — **هرگز PASS**؛ **هرگز اثبات encryption یا secure deletion نیست**؛ در H1/Gate report باید صریحاً «plaintext-on-disk staging accepted as residual risk (D7 exception) — not an encryption proof» درج شود؛ H1 نمی‌تواند Green تلقی شود.
- **محدودیت واقعیِ حذف روی رسانه‌ها (ثبت الزام در گزارش؛ هیچ absolute claim):** unlink/حذف روی **SSD (wear-leveling)، CoW (btrfs/ZFS)، journalling (ext4/xfs)، snapshots/versioning** هیچ بازیافت‌ناپذیری تضمینی نمی‌دهد؛ داده‌های قبلی ممکن است در بلوک‌های آزاد/journal/snapshot باقی بمانند؛ **هیچ «secure-erase» این را مطلق نمی‌کند** و این سند‌های هرگز چنین ادعایی نمی‌کنند.
- **compensating controls حالت (ii)** (حداقلی؛ همه تأیید Owner لازم‌اند): staging روی tmpfs پیش از publish؛ حذف فایل پس از publish با digest ثبت‌شده **ولی بدون ادعای بازیافت‌ناپذیری**؛ restrictive permissions (0700)؛ ثبت حذف در H1 به‌عنوان residual risk؛ عدم reuse از media pool؛ ایزولاسیون staging از artifact منتشرشده.
- **توصیه (اعمال‌نشده):** حالت **(i)**. این سند هرگز (ii) را اعطا نمی‌کند.

### D8. مقصد FAILED/TAINTED — Disposal — §۲۳ v5.11 FIX 22 و §۲۴ (وابستگی صریح Gate 7 + هر مرحلهٔ شکست)
- **سؤال:** در صورت شکست restore (یا هر Failure/TAINTED در هر گیت)، مقصد را چگونه دور بریزیم: (الف) DROP DATABASE از روی maintenance DB با مالکیت Owner؛ (ب) حذف کل پروژهٔ دورریختنی؛ (پ) حذف فقط schema public از DB دورریختنی؟
- **وابستگی صریح:** این تصمیم **بند اجباری P0** است؛ **Gate 7** (Restore Integrity) بدون ثبت آن نمی‌تواند سبز شود؛ همچنین **هر مرحله‌ای که FAIL شد و مقصد/بستهٔ آلوده ساخت** فقط با همین مسیر Disposal نهایی می‌شود (نه حذف خودسرانه)؛ rollback تراکنشی DB مقصد را درست می‌کند، اما **خروج‌های فایلی/بسته/registry فقط با D8** بازیافت می‌شوند؛ **evidence هرگز حذف نمی‌شود**.
- **پیامد فنی:** reuse مقصد آلوده ممنوع؛ حذف اشتباه = فقدان evidence؛ حذف ناقص = بقای secretها؛ هر گزینه باید با YK_TAINT_REGISTRY همخوان باشد (D1) و در YK_T_EVIDENCE ثبت شود.
- **توصیه (اعمال‌نشده):** (ب) برای Supabase دورریختنی؛ (الف) برای local؛ با ثبت evidence قبل از Disposal و تأیید صریح Owner در هر مورد.

### D9. YK_LOCAL_SYSTEM_ID — ثبت هویت Local — §۲۳ v5.14
- **سؤال:** «system_identifier» خوشهٔ محلی دورریختنی باید مستقیماً از ماشین خوانده و ثبت شود (نه env). ثبت به‌عنوان YK_LOCAL_SYSTEM_ID برای Gate 2 الزامی است.
- **پیامد فنی:** بدون آن، Gate 2 غیرقابل عبور (fatal پیش از هر عمل)؛ Feigned fingerprint (N51 tunnel) تشخیص داده نمی‌شود.
- **توصیه (اعمال‌نشده):** ثبت پیش از شروع T با اعلام scope و UTC.

### D10. EXPECTED_MANIFEST_SHA256 + RSS budget + age retention — §۲۳
- **سؤال‌ها:** (الف) ثبت `MANIFEST_SHA256` در گزارش H1 اجباری باشد؟ (ب) بودجهٔ RSS هر اتصال psql (مثلاً ۲۵۶MB) پذیرفته است؟ (ج) نگهداری `.age` خارج از repo برای ۳۰ روز یا سیاست دیگر؟
- **پیامد فنی:** (الف) الزامی برای گیت restore (بازبینی هش گزارش H1 بعدی)؛ (ب) بودجهٔ کم صریح = fail زودهنگام روی جدول بزرگ؛ (ج) retention سیاست جذب‌اندازی حقوقی/امنیتی.
- **توصیه (اعمال‌نشده):** (الف) بله؛ (ب) ۲۵۶MB یا عددی که Owner می‌پذیرد با ثبت؛ (ج) ۳۰ روز خارج از repo.

### D11. مسیر Drill و Identity Guard — §۲۴ #۳۰ (مشترک با D4) و PGPASSFILE — §۲۳ v5.10 FIX 15 (credential policy: فقط PGPASSFILE)
- **سؤال‌ها:** (الف) انتخاب Drill: پروژهٔ Supabase دورریختنی (SSL_ROOTCERT لازم) یا pg محلی پورت صریح؟ (ب) سیاست احراز هویت جلسهٔ psql: فقط `PGPASSFILE` (0600) یا گزینهٔ دیگر؟
- **وضعیت فنیِ راسترو (Binding در این بسته):** اجرا-کنتراکت فعلی Gate 1/P0 **فقط** `PGPASSFILE` با mode ۶۰۰ (+ `SSL_ROOTCERT` برای verify-full) را پشتیبانی می‌کند. **`PGPASSWORD` پشتیبانی نمی‌شود و در این اسناد فعال نمی‌شود.** اگر Owner صراحتاً `PGPASSWORD` را انتخاب کند، Gate 1 و P0 باید بازطراحی و **re-audit** شوند؛ این سند silently آن را فعال نمی‌کند.
- **پیامد فنی گزینه‌ها (بدون انتخاب):**
  - `PGPASSFILE` 0600: فایل با lifecycle کنترل‌شده؛ env پاک (`HISTFILE=/dev/null`, umask 077)؛ leak surface کمترین؛ هماهنگ با env-strip و allowlist Gate 1.
  - `PGPASSWORD`: تنها داخل env همان session اعمال می‌شود؛ خطر افشای env در ps/proc/log/cleanup-miss؛ با allowlist فعلی ناسازگار؛ نیازمند re-audit کامل.
- **توصیه (اعمال‌نشده):** (الف) pg محلی دورریختنی؛ (ب) **`PGPASSFILE` 0600** — دقیقاً هماهنگ با اجرا-کنتراکت فعلی. Owner باید صریحاً این سیاست را بپذیرد؛ اگر Owner سیاست دیگری بخواهد، این بسته نمی‌تواند آن را فعال کند و باید بازنگری ممیزی شود.

### D12. ACL Fidelity قاعدهٔ Partial/Blocked — §۲۳ v5.13 FIX 04
- **سؤال:** تأیید قاعدهٔ «H1=Partial/Blocked در replay/diff ناموفق» + تصمیم برای هر role unrecoverable + تأیید Baseline (B1–B6) + پذیرش caveat grantor_lost؟
- **پیامد فنی:** بدون این‌ها Gate 6 قابل عبور نیست؛ Full ACL ادعا نمی‌شود.
- **توصیه (اعمال‌نشده):** تأیید قاعده؛ هر unrecoverable ⇒ Partial/Blocked؛ B1–B6 بررسی شوند.

### D13. تصمیمات خارج از مسیر بحرانی T ولی بلوک‌کنندهٔ پایان کار (یادآوری)
- `RATE_LIMIT_PEPPER` (≥۳۲ بایت) — M3؛ بدون آن M3 سبز نیست؛ پنجرهٔ rotation؛ atomic deploy/drain؛ پاکسازی bucket Prod هرگز؛ M4-A-EXC؛ vitest 5.1.2 (T0/Unblocks T0)؛ assistant/Admin.tsx/SEC-ROT — همهٔ این‌ها **قبل از هر بازشدن H1/Production** باید ثبت شوند؛ هیچ‌کدام در این مأموریت تصمیم گرفته نشده‌اند.

---

## هـ) مرور رجیستر ریسک‌ها

### E1. ERRATA-R1..R21 — وضعیت ثبت‌شده در Candidate (§۳۹-۱۱؛ نقل به‌نقل با خلاصه)

| ID | وضعیت | خلاصهٔ قید/پیامد |
|---|---|---|
| ERRATA-R1 | OPEN — residual | پیچیدگی/جبر distortion؛ پذیرفته‌شده به‌عنوان محدودیت طراحی؛ بدونfalse-PASS |
| ERRATA-R2 | OPEN — residual | هم‌زمانی تئوری canonicalization window (readlink-only) — خارج threat model root؛ ثبت صریح |
| ERRATA-R3 | OPEN — residual | fscrypt این میزبان غایب ⇒ شاخه UNKNOWN/۹۱؛ هرگز تضعیف نشد |
| ERRATA-R4 | OPEN — residual | سیاست (b) dm-crypt — davranش جدید fail-closed برای سیستم‌های بدون تایید cipher؛ عمدی |
| ERRATA-R5 | OPEN — residual | باینری‌ها به‌شرط byte-identical همین toolchain؛ provenance در build-manifest.txt؛ sha256 verify مرجح |
| ERRATA-R6 | OPEN — residual | /home/user 0777 و ancestor policy (L08) — ثبت؛ تصمیم deployment با Owner |
| ERRATA-R7 | OPEN — residual | raw-delivery-run مسیر مطلق ماشین‌محور؛ REPRODUCE.log ماشین‌محور؛ بازتولید روی ماشین دیگر تازه می‌خواهد |
| ERRATA-R8 | OPEN — residual | POLICY (b) روی میزبان بدون cipher تایید ⇒ ۹۱ — رفتار جدید عمدی fail-closed |
| ERRATA-R9 | OPEN — residual | هیچ اجرای عملیاتی Gate روی دادهٔ واقعی؛ اثبات نهایی منحصراً Gate مستقل Owner |
| ERRATA-R10 | OPEN — residual | reproduce.sh marker-count == ۲ (region دست‌نخورده)؛ افزایش marker مجاز نیست |
| ERRATA-R11 | OPEN — residual | `.yk-withhold` فقط خواندن allowlist؛ نبود toolها در ns = غیبت قطعی |
| ERRATA-R12 | CLOSED — PASS 5 | نقص جدی حسابداری PASS 4؛ امروز ۱۹۹/۱۹۹ شواهد |
| ERRATA-R13 | CLOSED — PASS 6 + داوری مستقل | false-accept هدر؛ رفع‌نقص کالک‌شده + تأیید ChatGPT |
| **ERRATA-R14** | **OPEN** | شمارش تاریخی «۲۹»/۱۸۷ vs جاری ۱۹۹/۷۱۴ — رکوردهای تاریخی حفظ؛ verdict با بازبین |
| **ERRATA-R15** | **OPEN** | pin `--require-pass 4`؛ به‌روزرسانی هم‌زمان pin+M7 فقط با pass جدید |
| **ERRATA-R16** | **OPEN** | ادعای مطلق §۳۹-۱۳؛ manifest کهنهٔ README تاریخی فقط سابقه |
| ERRATA-R17 | CLOSED — PASS 4 | pathname→exec TOCTOU tools؛ Suite R17 ≠ ERRATA-R17 |
| ERRATA-R18 | CLOSED — PASS 6 | کنترل پیاده‌سازی زیرمجموعهٔ R13 (enforce header) |
| ERRATA-R19 | CLOSED — PASS 6 | bounded manifest (BEGIN/END + ۷ key یگانه) |
| ERRATA-R20 | CLOSED — PASS 6 | last-wins حذف؛ parser تولیدی |
| ERRATA-R21 | **DECIDED — RETAINED** | Frozen Region Integrity Pin فقط anchor می‌ماند؛ هیچ ماژول جدیدی آن‌ها را hard-code نمی‌کند؛ verdict بازبین recorded |

### E2. PASS4-R12..R16 (§۳۹-۱۳ Item (10) — «PASS 4» پس از داوری؛ PASS4-namespace)
ثبت PASS4-* در Candidate عیناً حفظ شده؛ هیچ‌کدام به false-CLOSED تبدیل نشده‌اند؛ چارچوب: PASS4 = سابقهٔ تاریخی resolved/tracked Pass 4؛ ارجاع بدون پیشوند معتبر نیست.

### E3. PLAN-R1..PLAN-R57 (§۱۹ «ریسک‌های باقی‌مانده — v5.11»؛ ~خط ۴۵۳۳)
ریسک‌های پروژهٔ اصلی Phase 01 (PLAN- namespace)؛ نمونه‌های ثبت‌شده: PLAN-R1 یتیم سفارش ابدی‌NOT VALID · PLAN-R2 Trigger موجودی شکننده… — **هیچ‌کدام در این مأموریت بسته نشدند**؛ بررسی آن‌ها مستلزم verdict مستقل خودشان است؛ این سند فقط یادآور می‌کند که PLAN-Rها در کنار ERRATA/PASS4 تعریف هستند و هیچ ارجاع R-ای بدون پیشوند PLAN-/PASS4-/ERRATA- معتبر نیست.

### E4. namespace discipline
**PLAN- ≠ PASS4- ≠ ERRATA-.** «Suite R17» (اجرای pass 4؛ `testenv/suites/r17_tool_pinning.sh`؛ `R17-TOTAL`؛ R17=10) با **ERRATA-R17** متفاوت است؛ هیچ‌کدام به دیگری اشاره نمی‌کند؛ Agentic write-ups موظفند prefix کامل بنویسند.

### E5. ریسک‌های که این PHASE 02 به‌تنهایی نمی‌تواند ببندد
- ERRATA-R9 (اجرای واقعی Gate روی دادهٔ واقعی) — منوط به T با مجوز Owner + Gateهای مستقل.
- PLAN-Rها — منوط به verdict مستقل/های خودشان.
- ERRATA-R14/15/16 — منوط به verdict بازبین مستقل.
- تصمیمات D1–D13 — منوط به Owner.

---

## و) نقشهٔ وابستگی D1–D13 (تک‌منبع همسان؛ هیچ‌کدام انتخاب/اعمال نشده‌اند)

| Decision | بلوکنندهٔ کدام Gate/stage | الزامات ثبت | وضعیت | توصیه (اعمال‌نشده) |
|---|---|---|---|---|
| D1 YK_TAINT_REGISTRY | P0 · **G3** · هر گیت که FAILED/TAINTED می‌سازد | مسیر مطلق EUID, نه symlink, 700/750, خارج از TMPDIR | **UNDECIDED** | دیسک دائمی EUID 700 |
| D2 swap policy (T) | P0 · **G4** · P-PROV (اگر swap تست روشن) | حالت (خاموش/LUKS/waiver) + ثبت H1 waiver | **UNDECIDED** | swap خاموش حین T |
| D3 durability مقصد | P0 · **G5** | سطح (ext4+UPS/btrfs/xfs/…) در H1 | **UNDECIDED** | ext4+journalling+UPS |
| D4 Protocol A/B | P0 · **G6** · **G7** | ثبت A-only یا B-on-A-fail (observed not proven) | **UNDECIDED** | A تلاش؛ B-on-fail پذیرفته |
| D5 dmsetup در T | P0 · **G4** (TMP روی دیسک) | حضور/عدم + POLICY(b) (aes-xts-plain64؛ همه crypt) | **UNDECIDED** | عدم حضور؛ TMP=tmpfs |
| D6 YK_TMP_ALLOW_FSCRYPT=1 | P0 · **G4** | پذیرش/رد + ثبت H1؛ فقط exactly-one canonical yes | **UNDECIDED** | رد؛ TMP=tmpfs/LUKS |
| D7 TMP plaintext (Default Invariant + exception) | P0 · **G4** (الزامی خوانده و ثبت می‌شود) | (i) اجرای invariant یا (ii) exception صریح Owner با **scope + expiry اجباری + compensating controls + residual-risk acceptance**؛ **بدون expiry هیچ exception معتبر نیست؛ no indefinite exception**؛ exception ⇒ G4 = DEFER/Residual-risk (هرگز PASS)؛ هیچ absolute secure-erase claim | **UNDECIDED** | (i) اجرای invariant |
| D8 Disposal FAILED/TAINTED | P0 · **G7** · هر مرحلهٔ شکست | (الف) DROP محلی از maintenance DB / (ب) delete پروژهٔ دورریختنی؛ evidence حفظ | **UNDECIDED** | (ب) supabase دورریختنی؛ (الف) local |
| D9 YK_LOCAL_SYSTEM_ID | P0 · **G2** | ثبت از ماشین (نه env) + UTC + scope | **UNDECIDED** | ثبت پیش از T |
| D10 EXPECTED_MANIFEST_SHA256 + RSS budget + retention .age | P0 · **G7** · P9 | ثبت MANIFEST + بودجهٔ RSS (۲۵۶MB یا عدد Owner) + retention ۳۰d خارج از repo | **UNDECIDED** | بله + ۲۵۶MB + ۳۰d |
| D11 Drill مسیر + credential (PGPASSFILE) | P0 · **P-PROV** · **G1** · **G2** · P9 | ثبت حالت Drill + PGPASSFILE 0600 صریح (یا policy جایگزینِ نیازمند re-audit کامل Gate 1/P0)؛ ثبت `YK_LOCAL_SYSTEM_ID`/verify-full دیدن هویت؛ transport identity پیش از هر query | **UNDECIDED** | (الف) pg محلی؛ (ب) PGPASSFILE 0600 |
| D12 ACL Fidelity قاعده | P0 · **G6** · **N4b مجوز** | تأیید Partial/Blocked-on-replay/diff ناموفق + B1–B6 + N4b approval (در صورت نیاز) | **UNDECIDED** | تأیید قاعده؛ هر unrecoverable ⇒ Partial |
| D13 RATE_LIMIT_PEPPER و موارد H1-نهایی (خارج مسیر بحرانی T) | P9 · هر authorize نهایی H1 | pepper ≥۳۲B یا رد ⇒ توقف M3؛ پنجرهٔ rotation؛ atomic deploy/drain؛ M4-A-EXC؛ vitest | **UNDECIDED** | ندارد (تصمیم مستقل Owner) |

**قوانین مصرف نقشه:** هیچ Gate/stage پیش از ثبت Ownerِ وابستگی‌هایش شروع نمی‌شود؛ **failure injection (N4b) فقط با D12/N4b ثبت‌شده**؛ هر تغییری در این نقشه نیازمند به‌روزرسانی هم‌زمان T_INDEPENDENT_GATE_SPEC.md و CONTROLLED_T_EXECUTION_PLAN.md و PHASE_02_READINESS_REPORT.md است (تک‌منبع).

---

## و-۲) PRODUCTION ACCESS MODEL (تک‌منبع هم‌سان با T_INDEPENDENT_GATE_SPEC.md §۰-ج؛ R3)
- Production هرگز هدف mutation / مقصد restore / پروویژنینگ نیست.
- **هیچ probe نوشتنی روی Prod — حتی تست permission-denied** — ارسال نمی‌شود؛ تست رد نوشتی صرفاً روی Drill دورریختنی (P-PROV fixture) اجرا می‌شود.
- **شناسایی نقش فقط از catalog queries صریح انجام می‌شود** (spec §۰-ج، گروه A: RQ + V1..V10c (فقط PostgreSQL 16/17)؛ هر query با متن fixشده و SHA-256؛ هیچ `SHOW rol*` مبهم). پوشش الزامی: session_user و current_user؛ role attributes؛ **membership بازگشتی بدون سقف عمق با INHERIT/SET و admin_option (cycle-breaking روی path)**؛ privilegeهای PUBLIC؛ **effective** INSERT/UPDATE/DELETE/TRUNCATE (has_table_privilege)؛ schema CREATE/USAGE؛ database CREATE/TEMP؛ sequence USAGE/UPDATE؛ EXECUTE توابع + SECURITY DEFINER؛ ownership اشیا. **direct-grant-only کافی نیست؛ هر عدم قطعیت ⇒ BLOCKED؛ role اثبات read-only نشد ⇒ هیچ Gate نمی‌تواند PASS شود.**
- **transport identity verification پیش از هر DB session** (G2؛ openssl s_client یا local system_identifier): تطبیق SAN list / cert chain / endpoint fingerprint با پیش‌ثبت‌شدهٔ trust_bootstrap؛ تطبیق endpoint پیش‌ثبت‌شده؛ **RQ (Read-only Session Check) هویت endpoint را اثبات نمی‌کند** و فقط در اولین session پس از P-PROV و هر session بعدی اجرا می‌شود؛ در Prod فقط با مجوز §۰-ج/۲.
- در صورت ثبت مجوز Owner §۰-ج/۲: فقط queryهای گروه A و/یا گروه B (متن fixشده؛ هرکدام با parameter schema و scope) مجازند؛ هر query دیگر ⇒ FAIL + STOP؛ خروجی‌ها با UTC + hash در evidence ثبت؛ **out-of-allowlist ⇒ fail closed**. **مجوز مقایسه‌ها جداست از مجوز role-verification؛ هرکدام expiry الزامی دارد (OAR-15/OAR-24).**
- **role ناقابل اثبات (fail verification) ⇒ Production comparison = BLOCKED**؛ T نمی‌تواند Green باشد؛ هیچ Gate PASSی بدون comparisonهای اجباری ثبت‌شده و سبز ممکن نیست.
- بدون ثبت مجوز Owner §۰-ج/۲: **تمام مقایسه‌های Prod (ACL snapshot، chunked-hash diff، bucket_stats، cfg compare) = DEFER/BLOCKED_BY_OWNER_DECISION** (نه PASS، نه FAIL واقعی)؛ H1 غیر-Green.
- guard-only (N10) فقط **رشتهٔ ورودی** به گارد است؛ **هیچ اتصال Prod؛ هیچ fingerprint query روی Prod**؛ هر اتصال ⇒ STOP TOTAL.
- **«any Prod contact» بدون ثبت** = failure؛ دسترسی فقط-خواندنیِ مجاز مطابق این مدل نمی‌شکند.

---

## ز) توصیهٔ عملیاتی نهایی (بدون اعمال هیچ تصمیمی)

1. اولین گام Owner: ثبت **D1, D2, D3, D4, D5, D6, D7, D8, D9, D10, D11, D12** — بدون نقشهٔ وابستگی §و، هیچ Gate اجرایی قابل شروع نیست (D7 باید صراحتاً (i) یا (ii) انتخاب‌شدهٔ Owner ثبت شود؛ D8 Disposal برای هر FAIL الزامی).
2. سپس **D4 و D12** (مسیر A/B و قاعدهٔ ACL) برای آماده‌سازی Protocol A و G6.
3. تمام تصمیمات به‌عنوان «ثبت‌شده یا ردشده» در `gate_report.txt` هر Gate درج شود؛ بدون ثبت، Gate عبور نمی‌کند؛ **سه authenticated signoff (Operator attestation → Independent Reviewer verification → Owner authorization)** — هرکدام امضای detached روی **attestation payload canonical خودش**؛ **chain binding**: Reviewer در attestation خود `operator_attestation_sha256` + `operator_signature_sha256`؛ Owner در attestation خود `reviewer_attestation_sha256` + `reviewer_signature_sha256` + `authorization_scope` + `authorization_expiry` (الزامی)؛ **SIGNOFF_CHAIN_MANIFEST.txt** پوشش ۶ فایل + Gate ID + UTC؛ **trust bootstrap بیرون از باند پیش از P0** (identity/role/scope/expiry/revocation برای هر fingerprint؛ احراز مستقل هر fingerprint ثبت می‌شود؛ کلیدها متمایز سه نقش؛ Reviewer≠Owner؛ **ChatGPT GPG/fingerprint ندارد — Owner باید human reviewer یا external review service nominate کند**)؛ گواهی متنی ChatGPT signoff نیست؛ اگر روش امضای authenticated در دسترس نباشد ⇒ Gate نمی‌تواند PASS شود (T_INDEPENDENT_GATE_SPEC §۰-ز).
4. ERRATA-R14/15/16: فقط بازبین مستقل verdict می‌دهد؛ Owner می‌تواند آن‌ها را Acknowledge کند ولی بستن آن‌ها verdict-bound است.
5. این سند هیچ‌کدام را اعمال نکرده؛ فقط فنی توصیه کرده است.

نگارش: ۲۰۲۶-۱۲-۲۳ (Remediation R3) · بازبینی: مستقل (ChatGPT؛ رد R2 — در انتظار re-verdict R3) · تصمیم نهایی عملیاتی: Owner.

---

## R5 (Remediation R5 — ۲۰۲۶-۱۲-۲۴) — یادداشت هماهنگی

این سند در R5 با تغییرات spec §۰-ج/§۰-ز هماهنگ شد (**documentation-only؛ هیچ اجرای SQL/DB/Gate وجود ندارد**):
- گروه A اکنون **RQ + V1..V10c** (فقط PostgreSQL 16 و 17؛ membership بازگشتی بدون سقف عمق با INHERIT/SET/admin_option؛ V4a/V4b/V4c از کاتالوگ‌های معتبر با grantee=0 برای PUBLIC؛ V4b دیگر به View ناموجود وابسته نیست؛ V5 پوشش r/p/v/m/f هم برای current_user و هم PUBLIC).
- گروه B اکنون **C1a..C1l + C2a..C4h** (۴۹ query؛ C1g/C1h/C1i/C1j/C1k/C1l برای RLS/policy/trigger/constraint/index/view-def؛ C4d prosecdef/proconfig/owner/pub_exec؛ C4g membership graph با admin/inherit/set؛ C4h partition bounds؛ C2b مقایسهٔ قطعه‌ای **SHA-256 روی row_to_json(t)::text نرمال‌شده سمت runner**؛ هیچ MD5/string_agg(::text)).
- مدل evidence اکنون **acyclic** است: **M0 → M1 → gate_report → operator → reviewer → owner → M2 → gate_report.append → (P9: AGGREGATE_MANIFEST)**؛ دامنه و استثنای هر manifest صریح است (T_INDEPENDENT_GATE_SPEC §۰-ز)؛ هیچ PASS بدون اجرای واقعی صادر نمی‌شود.
- N1–N145: ۱۴۶ ردیف، طبقه‌بندی ۱۳۳/۵/۸ بدون تغییر؛ هیچ ردیفی حذف/تغییر نشد.
- H1 = BLOCKED · T = BLOCKED · PRODUCTION FORBIDDEN بدون تغییر؛ OARها همچنان PENDING_OWNER.

---

## R6 (audit دور دوم روی R4/R5 — ۲۰۲۶-۱۲-۲۴) — یادداشت هماهنگی

این سند با تغییرات R6 هم‌سان شد (**documentation-only؛ هیچ SQL/DB/Gate اجرا نشد**):
- **ماتریس نسخه‌ی پشتیبانی‌شده binding شد**: فقط **PostgreSQL 16.x/17.x**؛ **V5m (MAINTAIN) فقط PG17**؛ خارج از دامنه/نامعلوم ⇒ Group A نامعتبر و **BLOCKED**؛ Drill↔Prod باید server major برابر باشند.
- **گروه A اکنون ۲۷ query** (RQ + V1..V10c): **V4h** (PUBLIC در سطح ستون)، **V5m** (MAINTAIN؛ PG17)، **V5q** (effective INSERT/UPDATE سطح ستون برای current_user+PUBLIC)، **V7** با USAGE/SELECT/UPDATE روی sequences، **V9a–V9d + as_role tag** برای session_user و current_user، **V9e** (ownership هر نقش SET-reachable؛ relation/schema/database/function/type/extension)، **V10a/V10b/V10c** (effective privileges هر نقش SET-reachable: relations write / sequences / functions EXECUTE + any_secdef_exec) — هر row ⇒ مسیر switching ⇒ BLOCKED مگر ثبت Owner.
- **رفتار NULL ACL و default ACL binding شد**؛ **negative test specification برای nested owner-role membership** (NEG-OWN-1..6؛ فقط Drill؛ NOT executed) افزوده شد؛ caps خروجی ≤50,000 (تجاوز ⇒ abort ⇒ BLOCKED).
- **C2a/C2b/C3a**: شناسه‌ها مجزا — `⟦SCH:schema⟧` + `⟦TBL:table⟧` + `⟦COL:pk⟧` (هرکدام allowlisted + quoting جدا)؛ مقادیر همچنان literal؛ resolved-statement hash ثبت می‌شود.
- همه‌ی ارجاع‌ها به شمارش جدید (**۴۹ query**) به‌روز شد؛ **N1–N145 بدون تغییر** (۱۴۶ ردیف؛ ۱۳۳/۵/۸).
- H1 = BLOCKED · T = BLOCKED · PRODUCTION FORBIDDEN بدون تغییر؛ هیچ تصمیمی گرفته نشده.

---

## R7 (audit دور سوم — ۲۰۲۶-۱۲-۲۵) — یادداشت هماهنگی

این سند با تغییرات R7 هم‌سان شد (**documentation-only؛ هیچ SQL/DB/Gate اجرا نشد**؛ فقط پارسرهای محلی استفاده شد):
- **PUBLIC pseudo-role:** املای پشتیبانی‌شدهٔ PostgreSQL (`'PUBLIC'`) در همهٔ has_*_privilegeها یک‌دست است؛ **static regression check** (`audit/evidence/PHASE_02_R5/verify_public_spelling.py`) binding شد.
- **Ownership inheritance:** V9e بازنویسی شد — INHERIT و SET هر دو پوشش داده می‌شوند؛ هر ردیف `reach_class` ∈ {INHERIT_ONLY | SET_ONLY | COMBINED}؛ شش domain بدون تغییر (relation/schema/database/function/type/extension)؛ negative testهای **NEG-OWN-7..9** افزوده شد؛ خروجی ناقص ⇒ BLOCKED.
- **Default PUBLIC ACLs:** V4f بازنویسی شد (`stored_acl` در برابر `builtin_default` — `acldefault('d', datdba)` برای CONNECT/TEMP)؛ V4d بازنویسی شد (برای `proacl IS NULL` یک ردیف `acl_source='builtin_default'` برای EXECUTE)؛ **NULL ACL ⇒ built-in acldefault() حاکم است، نه «نبودِ حق»**؛ `pg_default_acl` صرفاً CREATE-time و در V4g مشهود است؛ **XR-DEF-1..8 و XR-OWN-1..3** (expected-result test cases صریح) افزوده شد.
- **Version compatibility:** کل ۴۹ query با دو پارسر مستقل اعتبارسنجی شد — **pglast 6.17 (PG16.1 grammar)** و **pglast 7.25 (PG17.7 grammar)** — هر دو ۴۹/۴۹ parse موفق؛ **هیچ runtime PG16/PG17 validation اجرا یا ادعا نشد**؛ V5m در PG16 ⇒ marker اجباری `V5m=NOT_APPLICABLE: server_major=16`.
- شمارش‌ها بدون تغییر است (**۴۹ query**)؛ **N1–N145 بدون تغییر** (۱۴۶ ردیف؛ ۱۳۳/۵/۸)؛ manifest پس از آخرین تغییر این دور بازساخته شد.
- H1 = BLOCKED · T = BLOCKED · PRODUCTION FORBIDDEN بدون تغییر؛ هیچ تصمیمی گرفته نشده.
---

## R11 (Remediation R11 — ۲۰۲۶-۱۲-۲۶) — یادداشت هماهنگی

این سند با تغییرات R11 هم‌سان شد (**documentation + runtime evidence فقط روی کلاسترهای دورریختنی محلی؛ هیچ SQL روی Production/Staging/Supabase اجرا نشد؛ هیچ Gate‌ای اجرا نشد**):
- **رفع نقص بحرانی (CRITICAL؛ شناسهٔ R11-F1 — OPEN تا verdict مستقل):** پوشش Large Object افزوده شد: **LORQ** (چک per-session اجباری هم‌سنگ RQ برای `lo_compat_privileges`)، **LO1** (PUBLIC روی `lomacl`؛ `acl_source` = `stored_acl`|`builtin_default`)، **LO2** (مستقیم، هر دو پایه)، **LO3** (INHERIT-reachable)، **LO4** (SET-reachable)، **LO5** (قابلیت تغییر پارامتر `lo_compat_privileges` در سه طبقهٔ جدا `DIRECT_INHERIT`/`VIA_SET`/`public`؛ برای `SET` و `ALTER SYSTEM`)، **LO6** (ownership مستقیم) — همه با `COALESCE(lomacl, acldefault('L', lomowner))` (الگوی NULL-ACL الزام‌آور R7)؛ **V9e دامنهٔ هفتم `largeobject` (`lo:<oid>`) افزوده شد**؛ Group B نیز: **C1m/C1n** (snapshot ACL/owner و شمارش LOها) و **C4i/C4j** (وضعیت `lo_compat_privileges` و `pg_parameter_acl`)؛ **`has_largeobject_privilege` استفاده نشد (PG18-only؛ ممنوع)**.
- شمارش‌ها به‌روز شد: **گروه A = ۳۴ query (RQ, LORQ, V1..V10c, LO1..LO6)؛ گروه B = ۲۶ query (C1a..C1n, C2a..C4j)؛ مجموع = ۶۰** (ارجاع‌های «۲۷/۴۹ query» در یادداشت‌های R5–R10 روایت تاریخی همان دورهاست و به همان شکل حفظ شده؛ این یادداشت جایگزین state فعلی است)؛ **N1–N145 بدون تغییر** (۱۴۶ ردیف؛ ۱۳۳/۵/۸). V5m در PG16 همچنان NOT_APPLICABLE است.
- runtime واقعی روی کلاسترهای دورریختنی محلی PG16.16/PG17.12 (بازتولیدشده، v2 + اصلاح تناقض S1/S2): **۵۴/۵۴ assert برای هر دو engine سبز (NO-CASE-FAIL)** (رجوع به `r11-s1s2-reassessment-EXPECTED.txt` و §۶ `R11_CHANGES.md`؛ fixture v2: مسیرهای مثبت `SELECT,UPDATE` و کنترل‌های quirk با UPDATE-only)؛ همهٔ queryهای §۰-ج "as written" اجرا شدند؛ logs: `verification-runtime-largeobject-pg16.txt` / `-pg17.txt`؛ ۶۰/۶۰ parse روی pglast 6.17/7.25؛ ۶۰/۶۰ MATCH hashها؛ spell-check OK؛ forbidden-scan clean؛ dependency-order PASS بدون تغییر.
- manifest پس از آخرین تغییر این دور بازساخته شد (۶/۶ OK)؛ **Phase 01 دست‌نخورده (۰ بایت)**؛ و ارجاع زندهٔ بسته دیگر به SHA مشخص بسته نمی‌شود — **مرجع زنده: branch `remediation/r4-phase02-evidence` + PR #1** (رکوردهای تاریخی HEAD قبلی حفظ شده‌اند).
- **R11-F1 تا verdict مستقل + تصمیم Owner بسته نمی‌شود.** H1 = BLOCKED · T = BLOCKED · PRODUCTION FORBIDDEN بدون تغییر؛ هیچ تصمیمی گرفته نشده.
