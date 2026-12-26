# BASELINE_VERIFICATION — PHASE 02 (2026-12-23)

**مأموریت:** PHASE 02 — CONTROLLED T READINESS & INDEPENDENT GATE PREPARATION
**نقش نگارنده:** آماده‌سازی readiness/planning؛ **هیچ artifact پذیرفته‌شده‌ای تغییر داده نشد.**
**مرجع بازبینی:** ChatGPT (بازبین مستقل). **صاحبِ نهایی عملیاتی:** Owner.
**وضعیت گیت‌ها:** H1 = BLOCKED · T = BLOCKED · Production = FORBIDDEN.

---

> **بازنگری Remediation R12 (رفع دو defect ممیزی مستقل؛ ۲۰۲۶-۱۲-۲۶ (محتوای spec در ۱۲-۲۶)؛ همان PR #1):** بستهٔ PHASE_02 دو defect واقعی (نه مستنداتی) را با اصلاح query-level رفع کرد: (۱) مدل membership اکنون مسیرهای **MIXED** (پیشاوند all-SET + پسوند all-INHERIT؛ `via_mixed`) را می‌شناسد و reach کلاس‌های V3/V9e/V10a..c/LO4/LO5 به‌روز شد (`reach_class` اکنون شامل `MIXED`؛ PUBLIC/ineligible edges همچنان صفر ردیف)؛ (۲) همهٔ سایت‌های `aclexplode` در LO1..LO4 ستون‌های **`grantor`/`is_grantable`** دارند و LO5 قابلیت re-grant `SET`/`ALTER SYSTEM` روی `lo_compat_privileges` را صریحاً از `pg_parameter_acl` + closure (DIRECT_INHERIT/VIA_SET) گزارش می‌کند (`is_grantable=true` ⇒ **NOT read-only ⇒ BLOCKED**). اجرای واقعی روی کلاسترهای دورریختنی **PG16.16 و PG17.12** (socket-only؛ ۶۴/۶۴ CASE-OK هر دو موتور؛ دو engine-log جدید `verification-runtime-r12-pg16/17.txt`؛ R11 logs دست‌نخورده)؛ fixture/expectations/hashes/syntax/manifest بازساخته شد (۶۰/۶۰ hash؛ ۶۰/۶۰ parser ×۲؛ manifest 6/6). **محدودیت‌ها بدون تغییر: H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN · MERGE = NOT AUTHORIZED · Independent Review PENDING · R11-F1 OPEN.**


## ۰) روش راستی‌آزمایی (این جلسه؛ ۲۰۲۶-۱۲-۲۳) — Provenance: PHASE 02 read-only inspection

این گزارش بر پایهٔ **بازرسی مستقیم فایل‌ها و اجرای دستورهای فقط-خواندنی** روی همین میزبان تهیه شده است — **نه** بر پایهٔ اعتماد به گزارش‌های مأمور قبلی؛ و **نه به‌معنی اجرای مجدد Suiteها در این جلسه**. هیچ تستی/Suite‌ای در PHASE 02 اجرا نشد؛ هیچ اسکریپت Backup/Restore اجرا نشد؛ هیچ SQL اجرا نشد؛ هیچ دسترسی/تغییری به Supabase یا سیستم واقعی انجام نشد. تمام بررسی‌های این جلسه از نوع `sha256sum`/`cmp`/`find`/`gzip -t`/`tar -tzf`/`grep`/`sed` بودند.

**برچسب provenance (binding برای همهٔ deliverableهای این بسته):**
- **PHASE 01 delivery evidence** — `REPRODUCE.log` (rc=0؛ 714 green؛ accounting 199/199؛ header 15/15) و `raw-delivery-run/*` Suiteها (in isolated ns با stubها) و `archive/candidate12-era/`؛ این‌ها **شواهد تاریخی آن تحویل‌اند**؛ این جلسه دوباره اجرا نشدند؛ صرفاً re-read شدند؛ **هرگز اثبات T نیستند**.
- **PHASE 02 read-only inspection** — هش‌ها/inventory/parity/sums rc=0 که در همین جلسه محاسبه/بررسی شدند (همین سند)؛ هیچ runner اجرا نشد.
- **Future T execution** — هیچ‌کدام از ۱۴۶ ردیف N1..N145 در این مأموریت اجرا نشدند.

محیط میزبان این راستی‌آزمایی: Linux 6.1.190+ x86_64 · uid 1000 (کاربر معمولی؛ root نیست).

---

## ۱) هویت Candidate (13) — PASS 4 REMEDIATION

| مورد | مقدار راستی‌آزمایی‌شده |
|---|---|
| فایل | `/home/user/yehja/PHASE_01_PLAN_v5.21-errata/PHASE_01_PLAN_v5.21-errata-CANDIDATE.md` |
| sha256 | `6607d788f33d9d02eb0596d87bf043fca8a71cb117df3e2307a49d987ff030b3` ✔ (دوباره در این جلسه محاسبه شد) |
| اندازه | ۱٬۱۱۷٬۳۲۲ بایت · ۶٬۲۳۷ خط |
| خط ۲ (declaration) | «Candidate (13) — PASS 4 REMEDIATION, ۲۰۲۶-۱۲-۲۲» — دقیقاً یک declaration ثبت‌شده (کنترل خودکار مرحلهٔ ۱-آ در reproduce.sh؛ اثبات کامل در REPRODUCE.log این بسته) |
| stand-alone delivery | `/home/user/yehja/PHASE_01_PLAN_v5.21-errata-CANDIDATE.md` — sha256 یکسان ✔ (FRESH_EXTRACTION_SHA_VERIFICATION.txt) |
| archive/…-MASTER-FINAL.md | sha256 یکسان ✔ (۶۶۰۷d۷۸۸…) |
| Candidate خط ۱ عنوان | «v5.21 — Final Swap Identity & findmnt Strict Validation, fscrypt Case-Insensitive Parsing …» |

**Candidate تغییر نکرده است.** هیچ خطی از آن در این مأموریت دست‌نخورده/ویرایش/بازنویسی نشد.

## ۲) Frozen Region — بدون هیچ تغییر

| مورد | مقدار |
|---|---|
| `region_v5.21-errata_backup.sh` | sha256 `46326e8ece1611c773a8a13dee1fa0c8c66f76ba4e8c25978a0847fc4d51b106` · ۸۲٬۰۰۱ بایت · ۷۹۶ خط ✔ |
| `region_v5.21-errata_restore.sh` | همان sha256 — byte-identical ✔ (`cmp` توسط این بسته؛ در این جلسه نیز sha256 هر دو برابر محاسبه شد) |
| `x_full_1.sh` ≡ `x_full_2.sh` | sha256 `46326e8e…` هر دو · `cmp` در این جلسه: **OK** ✔ |
| `x_swap_1.sh` ≡ `x_swap_2.sh` | sha256 `a66a98a6…` هر دو ✔ |
| `x_tmp_1.sh` ≡ `x_tmp_2.sh` | sha256 `e3842951…` هر دو ✔ |

Regoin/Frozen Region/Gate logic هیچ تغییری نپذیرفت. ERRATA-R21 (DECIDED — RETAINED) حاکم بر Pinها است.

## ۳) Tarball تحویلی کنونی (448e5d07…) — بررسی مجدد این جلسه

| آزمون | نتیجه (این جلسه) |
|---|---|
| `gzip -t` | **rc=0** ✔ |
| `tar -tzf \| wc -l` | **۴۵۵** عضو (۴۵۴ مسیر غیرریشه) ✔ |
| `sha256sum` tarball | `448e5d07c0783bbd4442768b135ee1fc0aeff50c184f9048cadf54751c58b62b` ✔ (با FRESH_EXTRACTION_SHA_VERIFICATION.txt و SHA256SUMS_VERIFICATION.txt همخوان) |
| `diff` لیست اعضا ↔ فایل‌های معمولی workspace | **IDENTICAL** — هیچ عضو کم‌وارد/اضافه/تکراری (۴۹۶ فایل) ✔ |
| `sha256sum -c SHA256SUMS` (در خود بسته) | **rc=0؛ ۴۹۰ ورودی، ۴۹۰ OK، ۰ غیر-OK** ✔ (خروجی کامل: /tmp/sums-check.log؛ در FRESH نیز ثبت شده) |
| Inventory | ۴۹۶ فایل معمولی − ۶ استثنای مستند (`./SHA256SUMS` + ۵ manifest تاریخی) = ۴۹۰ ورودی ✔ (FRESH_EXTRACTION_SHA_VERIFICATION.txt) |
| freshcheck (`/home/user/yehja/PHASE_01_PLAN_v5.21-errata-freshcheck/`) | sha256sum -c → 420/420 rc=0 (ثبت‌شده؛ فایل‌های freshcheck این جلسه دست ‌نخوردند) |

## ۴) سایر artifactهای تحویل — بررسی هویت

| Artifact | sha256 | وضعیت |
|---|---|---|
| README.md (بسته) | `1cfe0cc0b8113fc0a2e632b899a81f4324acf55ec76565562d6909069d022e88` | ✔ محاسبه شد |
| SHA256SUMS (بسته) | `8b47d0383c4c24b8d31f8bbbb59e55e1f27fd547dd2184a50170104c42b88ee6` | ✔ + rc=0 |
| REPRODUCE.log | `5ab29d235de5ff27424d37c8ac5705f45df4abae1b1d1123c272cc1dd2b9bc6c` | ✔ · خط OVERALL: «PASS — candidate 6607d788… — 714 checks green» |
| DIFF_candidate12_to_remediation.diff (تجمیعی) | `5e7c5497d74c762499318c800ce80a88661bbbdc4125e05101a97a5309b21a4f` | ✔ (محتوای تجمیعی Candidate (12) REJECTED ← بستهٔ کنونی) |
| DIFF_v5.21_to_v5.21-errata.diff (تاریخیِ قدیمی‌تر) | `9dd78999762b55c72955b75466855eaa1b3623e9734e29ce93c1bb4968d37209` | ✔ — توجه: این همان diff قدیمی «v5.21 → errata» است و با diff تجمیعی ۵e7c5497 یکی نیست (هر دو داخل بسته معتبرند؛ محض ثبت) |
| `PHASE_01_PLAN_v5.21.md` (سند مرجع؛ دست‌نخورده) | md5 `5cd617476ec7aa0f4250a117faa7ae0d` | ✔ محاسبه شد؛ مقدار md5 با Candidate (`PHASE_01_PLAN_v5.21.md` pin) همخوان |
| archive/candidate12-era/tarball | `a0383ad074200e316db5e9d4d0efa1e86a0ae1304aa0ed5b2e97a19e297d68bb` | ✔ (بدون تغییر؛ شاهد REJECTED) |
| archive/candidate12-era/Candidate | `1e8e4b0f24d6e35a8092a822f9417d3c4697a968a9773dd0ef3764874b32f405` | ✔ (REJECTED؛ حفظ‌شده) |
| archive/…-MASTER-FINAL.md | `6607d788f33d9d02eb0596d87bf043fca8a71cb117df3e2307a49d987ff030b3` | ✔ == Candidate کنونی |
| HOST-ENVIRONMENT.md | (بدون pin هش صریح در گزارش؛ در SHA256SUMS پوشش داده شده) | مشاهده: Linux x86_64؛ unshare -Urm OK؛ /home/user mode 0777 غیراستیکی (تصمیم deployment مالک لازم است — بند میزبان) |
| build-manifest.txt / gate/* | در SHA256SUMS پوشش داده شده؛ `summary: artifacts-failed=0` | static linking؛ بدون INTERP/DT_NEEDED |
| raw-delivery-run/ | ۲۹ فایل خروجی Suite موجود | Suite A ۷۶/۷۶ · B ۹۰/۹۰ · RAW ۲۲۰/۲۲۰ · E2E ۱۴/۱۴ · R17=10 (tail این جلسه دیده شد) |
| accounting / header / risk-ns | خودبستهٔ reproduce.sh ثبت کرده: accounting 199/199 · header 15/15 · risk NS 83/83 · selftest 14/14 | فقط-خواندنی؛ این جلسه دوباره اجرا نشد |

**تطبیق inventory:** ۴۹۶ فایل معمولی در workspace ← `find . -type f` = ۴۹۶؛ اعضای tarball پس از حذف دایرکتوری‌ها = ۴۹۶ مسیر؛ `diff` دو لیست: **بدون اختلاف** (این جلسه).

## ۵) عدم‌تغییرها (تأیید صریح)

- `PHASE_01_PLAN_v5.21.md` دست‌نخورده (md5 همخوان با pin Candidate).
- `archive/` (candidate9-era, candidate12-era, v2…v9، MASTER-FINALها) دست‌نخورده.
- Gate logic (`gate/yk_gate_launcher.c`, regionها, `reproduce.sh`, allowlistها, باینری‌ها) دست‌نخورده.
- هیچ نسخهٔ v5.22 صادر نشد؛ هیچ Candidate جدیدی ساخته نشد.
- Candidate / Frozen Region / Gate logic: **بدون تغییر** (فقط sha256 باز محاسبه شد).
- هیچ تستی/Backup/Restore/SQL اجرا نشد.

## ۶) ناهماهنگی‌ها و یافته‌ها (بدون تعمیر سکوت)

1. **ERRATA-R14 (OPEN):** شمارش‌های تاریخی «۲۹»/۱۸۷ در §۳۹-۱۳ و ردیف PASS 4 به‌عنوان سابقه باقی مانده‌اند؛ اعداد جاری (README/manifest/log) ۱۹۹/۷۱۴ هستند. این گزارش هیچ‌کدام را اظهار نمی‌کند؛ verdict با بازبین مستقل است. **هیچ تعمیر/بازنویسی ثبت تاریخی در این مأموریت انجام نشده است.**
2. **ERRATA-R15 (OPEN):** `reproduce.sh` هویت PASS هدر را با `--require-pass 4` pin می‌کند؛ به‌روزرسانی M7/pin فقط هم‌زمان با PASS-ID جدید و ثبت صریح بازبینی مجاز است؛ در غیر این صورت fail-closed درست است. **تغییر داده نشد.**
3. **ERRATA-R16 (OPEN):** عبارت «هر شکست اجباری ⇒ ۹۱» در سربرگ (خط ۲) سند Candidate، با §۳۹-۱۳، یک ادعای مطلقِ تصریح‌نشده باقی می‌ماند؛ manifest کهنهٔ README تاریخی (f1c673…/SYSTEM TOTAL=703) فقط در سوابق تاریخی آمده و در manifest جاری به‌روز است. **بدون false-PASS صادرشده و بدون تعمیر.**
4. **DIFF تجمیعی (`5e7c5497…`)** یک snapshot کهنهٔ SHA256SUMS را در خود جاسازی کرده است (as-of-generation)؛ authoritative = `SHA256SUMS` (8b47d038…) که **پس از** آن بازساخته شده است. این موضوع در FRESH_EXTRACTION_SHA_VERIFICATION.txt نیز صریح ثبت شده است؛ همین‌جا تکرار می‌شود: **SHA256SUMS مرجع است.**
5. **مسیر تحویل delivery-point:** کنترل مرحلهٔ ۱-ب (تطبیق sha256 با `~/yehja/PHASE_01_PLAN_v5.21-errata-CANDIDATE.md`) داخل بسته است، نه مجوز. در این جلسه: stand-alone == package Candidate == extracted (۶۶۰۷d۷۸۸…) ✔.
6. **مشاهدهٔ دایرکتوری خارج از اسکوپ:** `/home/user/yehja/phase02-readiness/` (زیر پوشهٔ پروژهٔ وب) حاوی فایل‌هایی با نام‌های شبیه deliverableهای PHASE 02 (`BASELINE_VERIFICATION.md`, `N1_N145_READINESS_MATRIX.md`, `gen_matrix.py`؛ تاریخ ۲۰۲۶-۱۲-۲۳) است. این دایرکتوری **در اسکوپ این مأموریت نیست** (اسکوپ: `/home/user/yehja/PHASE_02/`)؛ **محتوای آن مصرف/کپی/استشهاد نشده** و **هیچ تغییری در آن ایجاد نشده**. وضعیت و سرنوشت آن با Owner/بازبین مستقل است؛ توصیه: به‌عنوان artifact تأیید‌نشدهٔ یک اجرا/مأموریت دیگر بررسی شود و در صورت تأیید نامربوط بودن، دور ریخته شود.
7. **`/home/user` mode 0777 (non-sticky)** در HOST-ENVIRONMENT.md ثبت است. این شرایط **silent ignored** نیست و در T_INDEPENDENT_GATE_SPEC §۰-د «HOST PATH ISOLATION & ANCESTOR POLICY» به الزامی تبدیل شده است: (۱) مالکیت/mode **همهٔ ancestorها** از ریشهٔ installation root/evidence/registry/backup-destination **و از جمله credentials** (`PGPASSFILE`، `SSL_ROOTCERT` و والدهایشان) بررسی می‌شود — canonical realpath؛ regular-file؛ ownership=euid؛ mode 0600 برای PGPASSFILE؛ hardlink count؛ replacement-resistance؛ (۲) ancestor 0777 بدون sticky هرگز trusted root شناخته نمی‌شود، حتی اگر فایل leaf مال EUID و sha256 درست باشد؛ (۳) **secure staging option** فراهم شده است (کپی artifacts به درخت staging تازه mode 0700 EUID زیر ancestor sticky/root-owned مثل `/tmp` یا `/var/tmp`، با re-verify sha256 درون staging؛ یا trusted root صریح Owner در مسیر خارج از `/home/user` — نیازمند تصمیم Owner؛ **credentials هرگز کپی نمی‌شوند**)؛ (۴) هر stage/Gate که ancestor غیرمعتمد داشته باشد ⇒ Gate 1 FAIL / BLOCKED؛ (۵) **`/home/user` هیچ‌گاه در این مأموریت یا در T تغییر نمی‌یابد**؛ تشدید ancestor policy به Owner موکول است (L08).
8. هیچ ناهماهنگی جدیدی که نیازمند تغییر artifact پذیرفته‌شده باشد در این جلسه یافت نشد. تمام موارد §۶ مستند‌سازی شدند (نه تعمیر).

## ۷) آنچه این Baseline اثبات نمی‌کند

- این راستی‌آزمایی **مجوز H1/T نیست** و **H1/T را باز نمی‌کند**؛ فقط می‌گوید artifactهای پذیرفته‌شده سالم‌اند و سابقه‌شان دست‌نخورده است.
- تست‌های بسته روی استاب‌ها در namespace ایزوله اجرا شده‌اند؛ اجرای T روی سیستم دورریختنیِ واقعی **هنوز انجام نشده** و **هنوز مجوز نگرفته** است.
- hash سالم ≠ مجوز عملیاتی. Production = FORBIDDEN.

## ۸) جمع‌بندی Baseline

Baseline پذیرفته‌شده سالم، کامل و بدون تغییر تأیید شد ( Candidate ۶۶۰۷d۷۸۸…، Frozen Region ۴۶۳۲۶e۸e…، tarball ۴۴۸e5d۰۷…، sums rc=0/420، ۴۹۶↔۴۹۶، REPRODUCE rc=0/714 green). ERRATA-R14/R15/R16 همچنان OPEN و به verdict مستقل موکول‌اند. **وضعیت نهایی این سند: صرفاً ثبت راستی‌آزمایی برای بازبینی مستقل — هیچ تصمیم اجرایی در آن گرفته نشده است.**

نگارش: ۲۰۲۶-۱۲-۲۳ (Remediation R3) · بررسی: مستقل (ChatGPT؛ رد R2 — در انتظار re-verdict R3) · تصمیم نهایی: Owner.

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
