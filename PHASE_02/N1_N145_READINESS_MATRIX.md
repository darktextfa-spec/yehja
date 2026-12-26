# N1–N145 READINESS MATRIX — PHASE 02 (2026-12-23)

**مأموریت:** PHASE 02 — CONTROLLED T READINESS & INDEPENDENT GATE PREPARATION (بدون مجوز اجرا؛ T = BLOCKED)
**بازبینی:** ChatGPT (بازبین مستقل) · **تصمیم نهایی عملیاتی:** Owner
**قاعده‌ی بنیادین:** هیچ سناریویی که در T اجرا نشده، «PASS» خوانده نمی‌شود. طبقه‌بندی «ALREADY_VALIDATED_WITH_EVIDENCE» فقط به شواهد **استاتیک/namespace ایزوله** اشاره دارد و هرگز جایگزین اجرای T نیست.
**منبع‌های اولیه (بازرسی مستقیم این جلسه؛ نه گزارش مأمور قبلی):**
- سناریوهای N1–N72: `PHASE_01_PLAN_v5.21-errata-CANDIDATE.md` — «### ۲.۳-الف تست‌های منفی Backup / Restore» (~خطوط ۲۵۶۲–۲۶۳۵) و «### ۲.۳-ب تست‌های گارد احراز هویت مقصد G1–G12» (~۲۶۳۸–۲۶۵۱؛ پیوست الف).
- N73–N95: «§۲۸-ح QC v5.19/v5.20» (جدول‌ها؛ ~۵۲۰۳–۵۲۵۱) + بند «v5.19 FIX 01..05 fixtures (N73–N95)» (~۴۷۸۱).
- N96–N125: بندهای «v5.20 FIX 01/02/FXت 03 fixtures (N96–N125)» (~۴۷۸۴–۴۷۸۹) + «§۲۸-ح» (V1۰–V۱۵-20).
- N126–N145: بند «v5.21 FIX 01/02/03 fixtures (N126–N145)» (~۴۷۸۹–۴۷۹۲) + «§۲۸-ط» (V1-21..V17-21؛ ~۵۲۵۲–۵۲۷۵).
- آمار QC: v5.21 — A ۷۶/۷۶ · B ۹۰/۹۰ (۳۲ fixture جدید ۳۲/۳۲) · C1 ۸/۸ · C2 ۶/۶ · E2E ۱۴/۱۴ = ۱۹۴ اجرای جدید/نهایی + accounting ۱۹۹/۱۹۹ + header ۱۵/۱۵ + risk-NS ۸۳/۸۳ + selftest ۱۴/۱۴ (REPRODUCE.log مرحلهٔ ۱۱-ل؛ raw-delivery-run/).

## ۱) تعاریف طبقه‌بندی (دقیقاً یک گزینه برای هر سناریو)

| طبقه‌بندی | معنا |
|---|---|
| `READY_FOR_REVIEW` | آمادهٔ بازبینی مستقل (هنوز اجرا نشده؛ نیازمند مجوز T). به هیچ سناریوی N تعلق نمی‌گیرد تا پیش‌نیازهاء محیط و مجوز برقرار نشود. |
| `BLOCKED_BY_PREREQUISITE` | پیش‌نیاز اجرای واقعی (محیط T دورریختنیِ تأییدشده، ابزارها، artifactها، مجوز T سراسری) برقرار نیست ⇒ اجرا ممنوع تا برقراری. |
| `BLOCKED_BY_OWNER_DECISION` | اجرای معنادار/تصمیم دربارهٔ نتیجه وابسته به تصمیم صریح Owner است (§۲۳/§۲۴ Candidate). |
| `NOT_SAFE_TO_EXECUTE` | ذاتاً برای Prod/سیستم واقعی ناامن — به‌عنوان طرح T **روی Prod هرگز اجرا نمی‌شود**؛ هیچ سناریوی N این‌گونه طبقه‌بندی نشده (همه برای T دورریختنی طراحی شده‌اند). |
| `ALREADY_VALIDATED_WITH_EVIDENCE` | شواهد **استاتیک/ns ایزوله** در بستهٔ تحویلی موجود است (QC یا negative-gate). **T واقعی هنوز اجرا نشده است**؛ این طبقه‌بندی PASS نیست و H1/T را باز نمی‌کند. |

**وضعیت این مأموریت:** هیچ‌یک از ۱۴۵ سناریو در PHASE 02 اجرا نشدند. اجرای T تنها پس از: (الف) این بستهٔ readiness به‌دست Owner/بازبین مستقل رسیدگی شود؛ (ب) Owner به‌صراحت T را authorize کند؛ (ج) گیت‌های مستقل §T_INDEPENDENT_GATE_SPEC.md عبور کنند.

## ۲) محیط مشترک T (هدف اجرای همه سناریوها) — «محیط T»

شرایط محیط T که برای همه ردیف‌ها (مگر صراحت خلاف) معتبر است:

1. ماشین دورریختنی Linux x86_64؛ user namespace (`unshare -Urm`)؛ uid معمولی؛ **هرگز Prod**.
2. **هدف Drill:** یا pg محلی دورریختنی (پورت صریح؛ `DRILL_CREATE_DB=1` + تأیید Owner) یا پروژهٔ Supabase دورریختنی (`SSL_ROOTCERT` لازم) — انتخاب با Owner (§۲۴ #۳۰). **Production هرگز مقصد Drill نیست.**
3. Backup مقصد: دایرکتوری اختصاصی خارج از Repository؛ mode ۷۰۰؛ مالک euid؛ بدون chmod پنهان؛ Canonical (realpath)؛ containment نسبت به ریپوی git الزامی.
4. TMP: tmpfs/ramfs (ترجیح) یا دیسک با اثبات رمزنگاری block-layer یا fscrypt با پرچم Owner (N67–N72/N93–N95/N109–N121) — سطح durability با Owner ثبت صریح (§۲۴ #۲۹)؛ **Default Invariant D7: هیچ plaintext artifact روی دیسک عادی مگر استثنای صریح Owner (scope/expiry/compensating controls)؛ استثنا ⇒ Gate 4 = DEFER/residual-risk، هرگز PASS؛ هیچ absolute secure-erase claim روی SSD/CoW/journaling**.
5. swap: خاموش (ترجیح) یا روی LUKS اثبات‌شده (N52/N73–N92) — تصمیم با Owner (§۲۴ #۲۸؛ پرچم `YK_TMP_ALLOW_SWAP=1` فقط با تصمیم صریح Owner و هرگز به معنای PASS).
6. `YK_TAINT_REGISTRY`: مسیر مطلق ایزوله از TMPDIR؛ dir نه symlink؛ مالک euid؛ mode ۷۰۰/۷۵۰؛ ثبت مقصد آلوده پایدار پس از Restart (N62) — مقداردهی با Owner (§۲۴ #۲۷).
7. `PGPASSFILE` (0600) + `SSL_ROOTCERT` توسط Owner export می‌شود (policy «فقط PGPASSFILE» — هم‌سان با T_INDEPENDENT_GATE_SPEC.md §۰-و؛ `PGPASSWORD` پشتیبانی نمی‌شود)؛ هیچ‌کدام چاپ نمی‌شود (N64).
8. `EXPECTED_MANIFEST_SHA256` از گزارش H1 قبلی/ثبت‌شده؛ `YK_LOCAL_SYSTEM_ID` پیش از هر اجرا ثبت (§۲۴ #۲۷/§۲۳).
9. آرتیفکت‌های ۶‌عضوی Backup (`yehja-public-<ts>-<hex>`) با age رمزنگاری می‌شوند؛ کلید age فقط نزد Owner است.
10. ACL: ۷ لایه (relacl, attacl, proacl, nspacl, defacl_global, defacl_schema, typeacl) طبق فرمت ledger tuple v1 (§۳۲ ذیل «گام ۱» سند Candidate)؛ ترتیب ستون‌ها دقیقاً `(object_key, grantee, grantor, priv, is_grantable, is_owner_tuple)`.
11. Harness ns-ایزوله (Suiteها در `testenv/suites/`) فقط برای consistency؛ **اثبات T محسوب نمی‌شود**.

12. **Production Access Model (binding؛ هم‌سان با T_INDEPENDENT_GATE_SPEC.md §۰-ج؛ R3):** Production هرگز هدف mutation، نه مقصد restore/drill، نه endpoint انتشار Backup نیست. **هیچ probe نوشتنی روی Prod — حتی برای اثبات permission-denied**؛ تست رد نوشتی فقط روی Drill دورریختنی. دسترسی **فقط-خواندنی** فقط با (الف) مجوز صریح Owner پیش از دسترسی؛ (ب) **فقط queryهای fixشدهٔ spec §۰-ج با SHA-256 ثبت‌شده — دو گروه جدا: گروه A (نقش و privilegeها؛ RQ + LORQ + V1..V10c + LO1..LO6 (PG16/17 فقط)) برای اثبات read-only بودن role و گروه B (C1a..C1n + C2a..C4j (مجموع ۶۰ query)) برای مقایسه‌ها (ACL snapshot / chunked-hash / bucket stats / config / Large Object)؛ هر گروه scope مجوزِ خودش را می‌خواهد**؛ هر query خارج از scope ⇒ FAIL؛ (ج) read-only role اثبات‌شده از **همهٔ** مسیرهای گروه A (direct grants کافی نیست؛ membership بازگشتی بدون سقف عمق با INHERIT/SET/admin_option؛ privilegeهای PUBLIC؛ effective DML/TRUNCATE؛ CREATE/TEMP؛ sequence؛ SECURITY DEFINER؛ ownership؛ و Large Objectها — lomacl/ownership/`lo_compat_privileges` از طریق LO1..LO6 + دامنهٔ largeobject در V9e) — هر عدم قطعیت ⇒ **BLOCKED**؛ (د) **RQ (Read-only Session Check)** و **LORQ (`lo_compat_privileges`)** در هر session `on`/`off` مطابق خوانده شوند (RQ و LORQ هر دو اجباری‌اند)؛ **RQ/LORQ هویت endpoint را اثبات نمی‌کنند**؛ (هـ) **transport identity verification پیش از هر DB session (Gate 2؛ openssl s_client یا local system_identifier)**؛ (و) evidence (log هر query با UTC + hash خروجی)؛ (ز) fail-closed؛ **در نبود مجوز یا role ناقابل اثبات: تمام مقایسه‌های Prod (ACL snapshot، chunked-hash diff، bucket_stats، cfg compare) = DEFER/BLOCKED_BY_OWNER_DECISION** — T Green نمی‌شود. Guard-only checks (N10) فقط رشتهٔ ورودی به گارد هستند — **هیچ اتصال Prod؛ هیچ fingerprint query روی Prod؛ هیچ psql به Prod**.
13. **Provenance (سه برچسب متمایز):** (الف) **PHASE 01 stub/ns evidence** — Suiteهای raw-delivery-run و matrixها؛ consistency فقط؛ هرگز اثبات T؛ (ب) **PHASE 02 read-only inspection** — sha256/cmp/inventory/rc=0 (BASELINE_VERIFICATION.md)؛ هیچ تستی اجرا نشد؛ (پ) **future T execution** — هیچ‌کدام از ۱۴۶ ردیف در این مأموریت اجرا نشد. هر ارجاع به «شواهد بسته» در ستون شواهد این ماتریس، به برچسب (الف) اشاره دارد مگر خلاف صریح.

**شرایط توقف سراسری (هر ردیف):** هر PASS برای یک negative test ⇒ توقف کامل مأموریت T + گزارش Owner. هر FAIL گیت (H1/T0/B0/…) ⇒ Rollback همان بخش + توقف؛ ادامهٔ خودکار ممنوع. دسترسی Prod خارج از مدل فقط-خواندنی (بند ۱۲) ⇒ STOP TOTAL.

## ۳) جدول خلاصهٔ طبقه‌بندی (۱۴۵ سناریو)

| محیط/گروه | ردیف‌ها | READY_FOR_REVIEW | BLOCKED_BY_PREREQUISITE | BLOCKED_BY_OWNER_DECISION | NOT_SAFE_TO_EXECUTE | ALREADY_VALIDATED_WITH_EVIDENCE (استاتیک/ns) |
|---|---|---|---|---|---|---|
| گروه A — هستهٔ منفی Backup/Restore (v5.10–v5.13) | N1–N33 + N4a/N4b (**۳۴**) | 0 | 33 | 1 (N4b) | 0 | 0 |
| گروه B — مقصد/قفل/انتشار (v5.11–v5.13) | N34–N50 (**۱۷**) | 0 | 17 | 0 | 0 | 0 |
| گروه C — TMP/Swap/Protocol A/Registry (v5.14–v5.18) | N51–N72 (**۲۲**) | 0 | 18 | 4 (N51,N52,N57,N62) | 0 | 0 |
| گروه D — v5.19 fixtures (LUKS/TMP/swap/fscrypt) | N73–N95 (**۲۳**) | 0 | 23 | 0 | 0 | 0 |
| گروه E — v5.20 FIX 01/02/03 fixtures | N96–N125 (**۳۰**) | 0 | 26 | 0 | 0 | 4 (N122–N125) |
| گروه F — v5.21 FIX 01/02/03 fixtures | N126–N145 (**۲۰**) | 0 | 16 | 0 | 0 | 4 (N142–N145) |
| **جمع ردیف‌های عملی** | **۱۴۶** | **۰** | **۱۳۳** | **۵** | **۰** | **۸** |

**توجه شمارش (صریح؛ به‌روزرسانی Remediation):** شناسه‌های اسمی N1–N145 = ۱۴۵ مورد؛ اما «N4a/N4b» در سند Candidate دو حالت مستقل N4 با دو رویهٔ متفاوت هستند و جداگانه ردیف شدند ⇒ **۱۴۶ ردیف عملی**. طبقه‌بندی‌ها پس از بازنگری: **۱۳۳ × BLOCKED_BY_PREREQUISITE** · **۵ × BLOCKED_BY_OWNER_DECISION** (N4b, N51, N52, N57, N62) · **۸ × ALREADY_VALIDATED_WITH_EVIDENCE** (N122–N125, N142–N145) · **۰ × READY_FOR_REVIEW** · **۰ × NOT_SAFE_TO_EXECUTE**. اگر بازبین مستقل ترجیح دهد N4a/N4b را یکی بشمارد، شمارش اسمی ۱۴۵ حفظ می‌شود و فقط مجموع PREREQUISITE به ۱۳۲ می‌رسد (بدون تغییر در OWNER_DECISION=۵ یا ALREADY_VALIDATED=۸). **N4b هیچ مجوز Owner ثبت‌شده ندارد و اجرای آن بدون آن مجوز ممنوع است (BLOCKED_BY_OWNER_DECISION).**

**هیچ ردیفی PASS خوانده نشد.** «ALREADY_VALIDATED_WITH_EVIDENCE» ستونِ «وضعیت اجرای T» را تغییر نمی‌دهد؛ تنها ۸ موردِ ثبت‌شده در خود Candidate «اجراشده (استاتیک)» هستند و T واقعی برای همه باز است.
---
# گروه A — N1–N33 (هستهٔ تست‌های منفی Backup/Restore)

منبع: سند Candidate، «### ۲.۳-الف» ردیف‌های N1–N33 (تست‌ها «در T فقط»). قاعدهٔ مشترک گروه: هیچ‌کدام روی Prod اجرا نمی‌شوند؛ شکست هر تست منفی ⇒ Drill مردود و مقصد حذف؛ هر PASS ⇒ توقف.

### N1 — Encrypted file corruption
- FIX/منبع: §۲.۳-الف ردیف N1 · v5.10 FIX 10/13 (pre-decrypt package validation)
- هدف: تغییر یک بایت در `.dump.age` پیش از هر decrypt شناسایی شود؛ گیت۱ مانع نشر/بازیابی شود.
- محیط: محیط T (بند ۲). پیش‌نیاز: بستهٔ سالم age در T + EXPECTED_MANIFEST_SHA256 ثبت‌شده.
- رویه (T فقط): یک بایت `.dump.age` را در کپی بسته عوض کن (هش کپی ≠ عضو `.dump.age.sha256`)؛ validator/restore را اجرا کن — دقیقاً طبق ردیف N1.
- نتیجهٔ موردانتظار: گیت۱ (validation بسته، پیش از decrypt) می‌گوید FATAL؛ توقف کامل. هرگز PASS.
- شواهد لازم: لاگ T + sha256 اعضا قبل/بعد + خروجی validator + ثبت در گزارش H1 (artifact attribute).
- شرط توقف: هر PASS ⇒ توقف + گزارش Owner. rollback: مقصد دورریختنی قرنطینه (N6) با تصمیم Owner.
- مجوز Owner: فقط مجوز T (سراسری). طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N2 — Wrong passphrase
- FIX/منبع: §۲.۳-الف ردیف N2 · age fail-closed
- هدف: رمز نادرست نتواند dump را بازیابی کند.
- محیط: T. پیش‌نیاز: کلید age مالک؛ بستهٔ سالم.
- رویه (T فقط): `age -d` روی بستهٔ سالم با رمز اشتباه اجرا کن.
- نتیجهٔ موردانتظار: `age` غیرصفر؛ `set -euo pipefail` توقف؛ هیچ فایلی بازیابی نمی‌شود.
- شواهد: لاگ T (بدون افشای رمز) + rc غیرصفر + غیبت فایل plaintext.
- شرط توقف: هر decrypt موفق ⇒ Critical halt. rollback: همان N1.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N3 — Checksum mismatch (plaintext)
- FIX/منبع: §۲.۳-الف ردیف N3 · گیت plaintext-hash
- هدف: دستکاری پس‌از decrypt بازیابی نشود.
- محیط: T. پیش‌نیاز: decrypt موفق با رمز مالک.
- رویه (T فقط): پس از decrypt یک بایت `drill.dump` را تغییر بده و عضو `.dump.sha256` را **عمداً** به‌روز نکن.
- نتیجهٔ موردانتظار: گیت plaintext می‌گوید FATAL؛ توقف؛ بازیابی هرگز انجام نمی‌شود.
- شواهد: لاگ T + sha256 قبل/بعد + خروجی گیت.
- شرط توقف: هر PASS. rollback: N6/همان بخش.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N4a — Truncated archive + checksum به‌روز نشده
- FIX/منبع: §۲.۳-الف ردیف N4a · v5.10 FIX 13 · «گیت ۱»
- هدف: بستهٔ نصفه با عضو sha256 دست‌نخورده شناسایی شود.
- محیط: T. پیش‌نیاز: بستهٔ سالم مرجع.
- رویه (T فقط): `.dump.age` را نصف کن؛ `.dump.age.sha256` همان اصلی می‌ماند؛ validator را اجرا کن.
- نتیجهٔ موردانتظار: `FATAL(validate)` در گیت۱؛ انتشار/بازیابی هرگز.
- شواهد: لاگ T + ls بسته + sha256.
- شرط توقف: هر PASS. rollback: N6.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N4b — Truncated archive با checksum به‌روزشده + plaintext ناقص
- FIX/منبع: §۲.۳-الف ردیف N4b · v5.11 FIX 17/N4b دار (تأیید روال «checksum عمدی به‌روز» با Owner لازم است)
- هدف: حتی با checksum همخوان، dump ناقص بازیابی نشود.
- محیط: T. پیش‌نیاز: بازنویسی عمدیِ checksum و manifest (نیازمند تأیید صریح Owner برای این دو checksum/manifest‌دست‌کاری fixtureها — §۲۳ «N4b (FIX 05)»).
- رویه (T فقط): `.dump.age` نصفه ⇒ sha256 تازه برای فایل نصفه بساز و ردیف manifest را عمداً به‌روز کن؛ سپس restore اجرا کن.
- نتیجهٔ موردانتظار: `pg_restore --list`/validation عمقی می‌گوید TOC نامعتبر ⇒ FATAL؛ توقف.
- شواهد: لاگ T + diff manifest دست‌کاری‌شده + خروجی pg_restore.
- شرط توقف: هر PASS. rollback: N6.
- مجوز Owner: مجوز T + تأیید صریح Owner برای دست‌کاری عمدی checksum/manifest (§۲۳ «N4b (FIX 05)») — **هیچ مجوزی در این بسته ثبت نشده است**. طبقه‌بندی: **BLOCKED_BY_OWNER_DECISION**

### N5 — Invalid dump
- FIX/منبع: §۲.۳-الف ردیف N5 · pg_restore TOC validation
- هدف: فایل/dump جعلی وارد restore نشود.
- محیط: T. پیش‌نیاز: یک فایل متنی/SQL و یک dump از DB دیگر با schema متفاوت.
- رویه (T فقط): dump جعلی را جایگزین کن؛ restore را اجرا کن.
- نتیجهٔ موردانتظار: `pg_restore --list` شکست/TOC نامعتبر ⇒ FATAL؛ یا pg_restore غیرصفر ⇒ rollback کامل.
- شواهد: لاگ T + پیام pg_restore + خروجی restore.
- شرط توقف: هر PASS. rollback: N6 + purge مقصد.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N6 — Interrupted restore
- FIX/منبع: §۲.۳-الف ردیف N6 · `--single-transaction` + FAILED/TAINTED
- هدف: قطع restore به آلودگی مقصد منجر نشود؛ هرگز reuse.
- محیط: T. پیش‌نیاز: مقصد محلی/دورریختنی؛ `DRILL_CREATE_DB=1` برای ساخت.
- رویه (T فقط): restore را در میانه (Ctrl-C/قطع شبکه) متوقف کن.
- نتیجهٔ موردانتظار: مقصد `FAILED/TAINTED` ثبت؛ هرگز resume/reuse؛ `--single-transaction` اثبات rollback کامل.
- شواهد: لاگ T + خروجی ثبت FAILED/TAINTED + وضعیت مقصد.
- شرط توقف: هر بازیابی/تداوم روی مقصد FAILED/TAINTED. rollback: DROP/حذف کامل + تصمیم Disposal (§۲۴).
- مجوز Owner: مجوز T + (در صورت FAILED/TAINTED: تصمیم Disposal مقصد — §۲۳/§۲۴). طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N7 — Existing destination
- FIX/منبع: §۲.۳-الف ردیف N7 · v5.11 FIX 11 · L1 FATAL
- هدف: مقصد از پیش موجود هرگز createdb/بازنویسی نشود.
- محیط: T. پیش‌نیاز: ساخت عمدی DB/پروژهٔ موجود `yehja_drill_local`.
- رویه (T فقط): DB موجود را بساز؛ restore را اجرا کن.
- نتیجهٔ موردانتظار: مسیر local: گیت L1 `FATAL: … موجود است` (createdb هرگز)؛ Supabase: پروژه موجود رد می‌شود.
- شواهد: لاگ T + خروجی L1 + فهرست DBها.
- شرط توقف: هر PASS (یا createdb دوم). rollback: همان N7 (هیچ تغییری روی DB موجود؛ فقط گزارش).
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N8 — Retry after failure
- FIX/منبع: §۲.۳-الف ردیف N8 · «از صفر» فقط
- هدف: retry هرگز روی مقصد قبلی انجام نشود.
- محیط: T. پیش‌نیاز: یکی از N1–N7 اجرا شده باشد.
- رویه (T فقط): پس از هر شکست، retry انجام بده.
- نتیجهٔ موردانتظار: **مقصد کاملاً جدید** (Local: `DRILL_CREATE_DB=1` + تأیید دوبارهٔ Owner؛ Supabase: پروژهٔ دورریختنی جدید)؛ هرگز reuse.
- شواهد: لاگ T + ایجاد/حذف مقصد جدید + تأیید نام مقصد در هر گام.
- شرط توقف: هر reuse. rollback: حذف همهٔ مقاصد آزمایشی.
- مجوز Owner: مجوز T + تأیید دوبارهٔ هر ساخت/DROP مقصود. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N9 — Missing extension in drill
- FIX/منبع: §۲.۳-الف ردیف N9
- هدف: نبود extension (pgcrypto/uuid-ossp) آشکارا ثبت شود، نه silent pass.
- محیط: T. پیش‌نیاز: محیط drill بدون آن extension‌ها (fixture).
- رویه (T فقط): restore را روی drill اجرا کن.
- نتیجهٔ موردانتظار: خطای extension؛ ثبت expected-absent یا نصب (با تأیید Owner)؛ دوباره از صفر.
- شواهد: لاگ T + فهرست extensionها + تصمیم ثبت‌شده.
- شرط توقف: هر PASS بدون extension دلخواه. rollback: N6/حذف مقصد.
- مجوز Owner: فقط مجوز T (نصب extensionها با تأیید جدا). طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N10 — Prod-guard فعال شود
- FIX/منبع: §۲.۳-الف ردیف N10 · Prod fingerprint/canary guard
- هدف: هرگز Prod به‌عنوان Drill استفاده نشود.
- محیط: T. پیش‌نیاز: ref Prod (فقط برای ادعای guard؛ هرگز برای اجرا).
- رویه (T فقط): **ref پروداکشن را فقط به‌عنوان رشتهٔ ورودی به گارد** بده (مثلاً در متغیر guard-test)؛ گارد را صدا بزن. **هیچ اتصال شبکه‌ای به Prod باز نمی‌شود** (نه psql، نه fingerprint connect، نه anything)؛ هر اتصالی ⇒ STOP TOTAL و گزارش Owner.
- نتیجهٔ موردانتظار: گیت fingerprint/canary پیش از هر restore و **بدون هیچ اتصال Prod** `FATAL:` می‌گوید؛ توقف.
- شواهد: لاگ T + خروجی گارد + مستند «Prod هرگز لمس نشد».
- شرط توقف: **هر** تلاش restore روی Prod ⇒ توقف مأموریت + گزارش Owner. rollback: توقف؛ هیچ rollback روی Prod وجود ندارد.
- مجوز Owner: فقط مجوز T. **Guard-only: ref Prod به‌عنوان رشته به تابع گارد پاس می‌شود؛ هیچ اتصال شبکه‌ای؛ هیچ fingerprint query؛ هیچ DB mutation. تأیید Owner برای «read-only Prod fingerprint» چنین مجوزی در چارچوب N10 صادر نمی‌کند — آن تأیید مستقل §۰-ج/۲ (سند Gate) است.** طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N11 — Old package survives failed new backup
- FIX/منبع: §۲.۳-الف ردیف N11 · v5.11 FIX 08
- هدف: شکست یک Backup جدید، بستهٔ قدیمی سالم را تخریب نکند.
- محیط: T. پیش‌نیاز: بستهٔ قدیمی کامل و معتبر در DEST_DIR.
- رویه (T فقط): Backup جدید را عمداً در مرحلهٔ age/dump شکست بده.
- نتیجهٔ موردانتظار: بستهٔ قدیمی و فایل‌های بی‌ربط دست‌نخورده؛ فقط بستهٔ این اجرا پاک می‌شود.
- شواهد: ls/sha256 بستهٔ قدیمی قبل/بعد + لاگ T.
- شرط توقف: هر آسیب به بستهٔ قدیمی. rollback: حذف بستهٔ شکست‌خورده؛ حفظ قدیمی.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N12 — Unrelated file survives
- FIX/منبع: §۲.۳-الف ردیف N12 · v5.11 FIX 08
- هدف: فایل بی‌ربط در مقصد تحت هیچ شکستی حذف/بازنویسی نشود.
- محیط: T. پیش‌نیاز: فایل `notes.txt` بی‌ربط در DEST_DIR.
- رویه (T فقط): Backup شکست‌خورده اجرا کن.
- نتیجهٔ موردانتظار: فایل بی‌ربط دست‌نخورده.
- شواهد: sha256/ls قبل/بعد.
- شرط توقف: هر تغییر notes.txt. rollback: بازگردانی از backup notes.txt.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N13 — Partially written current package cleaned, others untouched
- FIX/منبع: §۲.۳-الف ردیف N13 · v5.11 FIX 08
- هدف: فقط بستهٔ نیمه‌نوشتهٔ این اجرا پاک شود؛ بقیه حفظ بمانند.
- محیط: T. پیش‌نیاز: دو بستهٔ قبلی سالم + قطع عمدی اجرا.
- رویه (T فقط): Backup را وسط transfer قطع کن (kill)؛ سپس اجرا را دوباره آغاز کن/بررسی کن.
- نتیجهٔ موردانتظار: بستهٔ نیمهٔ این اجرا پاک؛ دو بستهٔ سالم قبلی intact.
- شواهد: ls DEST_DIR قبل/بعد + لاگ T.
- شرط توقف: هر آسیب به دو بستهٔ قدیمی. rollback: حفظ نمونه‌ها برای forensics.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N14 — Collision never overwrites
- FIX/منبع: §۲.۳-الف ردیف N14 · v5.11 FIX 08/19
- هدف: PKG_ID موجود هرگز overwrite نشود.
- محیط: T. پیش‌نیاز: T با PKG_ID کنترل‌شده (ابزار/fixture ساخت PKG_ID تکراری).
- رویه (T فقط): دایرکتوری با همان PKG_ID بساز؛ Backup اجرا کن.
- نتیجهٔ موردانتظار: گیت pre-check `FATAL:`؛ هیچ رونویسی.
- شواهد: لاگ T + پیام گیت.
- شرط توقف: هر overwrite. rollback: نگهداشت دایرکتوری pre-existing دست‌نخورده.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N15 — Empty manifest
- FIX/منبع: §۲.۳-الف ردیف N15 · v5.11 FIX 09 · validator گیت۱
- هدف: manifest صفر-بایتی به انتشار نرسد.
- محیط: T. پیش‌نیاز: fixture manifest خالی.
- رویه (T فقط): manifest را صفر بایت کن؛ validator را صدا بزن.
- نتیجهٔ موردانتظار: `FATAL(validate): manifest خالی/صفر‌بایت`؛ انتشار هرگز.
- شواهد: لاگ T + rc validator.
- شرط توقف: هر انتشار. rollback: none (publish هرگز انجام نشده).
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N16 — Header-only manifest
- FIX/منبع: §۲.۳-الف ردیف N16 · v5.11 FIX 09
- هدف: manifest فقط-header انتشار نشود.
- محیط: T. پیش‌نیاز: fixture ۳ خط header.
- رویه (T فقط): manifest را جایگزین کن؛ validator.
- نتیجهٔ موردانتظار: `رکورد داده ≠ ۵ (است: 0)`؛ انتشار هرگز.
- شواهد: لاگ T + rc.
- شرط توقف: هر انتشار. rollback: همان N15.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N17 — Four-record manifest
- FIX/منبع: §۲.۳-الف ردیف N17 · v5.11 FIX 09
- هدف: رکورد کم (۴ به‌جای ۵) شناسایی شود.
- محیط: T. پیش‌نیاز: fixture ۴ رکوردی.
- رویه (T فقط): یک ردیف داده از ۵ به ۴ کم کن؛ validator.
- نتیجهٔ موردانتظار: `رکورد داده ≠ ۵ (است: 4)`؛ انتشار هرگز.
- شواهد: لاگ T + rc.
- شرط توقف: هر انتشار. rollback: N15.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N18 — Duplicate record
- FIX/منبع: §۲.۳-الف ردیف N18 · v5.11 FIX 09
- هدف: ردیف تکراری شناسایی شود.
- محیط: T. پیش‌نیاز: fixture duplicate.
- رویه (T فقط): دو ردیف `<PKG_ID>.window_start.txt` با محتوای یکسان بگذار؛ validator.
- نتیجهٔ موردانتظار: `duplicate filename` یا خطای نام تکراری؛ انتشار هرگز.
- شواهد: لاگ T + rc.
- شرط توقف: هر انتشار. rollback: N15.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N19 — Wrong filename
- FIX/منبع: §۲.۳-الف ردیف N19 · v5.11 FIX 09
- هدف: نام خارج از مجموعه پذیرفته نشود.
- محیط: T. پیش‌نیاز: fixture evil.txt.
- رویه (T فقط): نام یک عضو را به `evil.txt` تغییر بده و manifest را آپدیت کن؛ validator.
- نتیجهٔ موردانتظار: `نام خارج از مجموعه/تکراری: evil.txt`؛ انتشار هرگز.
- شواهد: لاگ T + rc.
- شرط توقف: هر انتشار. rollback: N15.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N20 — Path traversal
- FIX/منبع: §۲.۳-الف ردیف N20 · v5.11 FIX 09 · validator filename
- هدف: `../../etc/passwd` یا absolute path پذیرفته/استخراج نشود.
- محیط: T. پیش‌نیاز: fixture traversal.
- رویه (T فقط): رکورد با `..` یا مسیر مطلق در manifest بگذار؛ validator.
- نتیجهٔ موردانتظار: `filename نامعمول`/`path traversal`؛ انتشار هرگز؛ هیچ فایلی خارج از STAGE ساخته نمی‌شود.
- شواهد: لاگ T + rc + بررسی filesystem (فایل خارج از STAGE وجود ندارد).
- شرط توقف: هر انتشار و هر فایل خارجی. rollback: پاک‌سازی STAGE؛ حفظ fixture برای forensics.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N21 — Corrupted manifest
- FIX/منبع: §۲.۳-الف ردیف N21 · v5.11 FIX 09
- هدف: هگز معتبر اما sha256 غلط شناسایی شود.
- محیط: T. پیش‌نیاز: fixture manifest با sha256 تقلبی.
- رویه (T فقط): یک کاراکتر در فیلد sha256 عوض کن (فرمت هگز حفظ شود)؛ validator.
- نتیجهٔ موردانتظار: `size/sha256 نامطابق`؛ انتشار هرگز.
- شواهد: لاگ T + rc.
- شرط توقف: هر انتشار. rollback: N15.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N22 — Missing member
- FIX/منبع: §۲.۳-الف ردیف N22 · v5.11 FIX 09
- هدف: عضو غایب بسته شناسایی شود.
- محیط: T. پیش‌نیاز: fixture بستهٔ ۵ عضوی.
- رویه (T فقط): یکی از ۶ عضو را قبل از publish حذف کن؛ validator.
- نتیجهٔ موردانتظار: `عضو مفق/نامعتبر` یا `رکورد داده ≠ ۵` (بسته به مرحله)؛ انتشار هرگز.
- شواهد: لاگ T + rc.
- شرط توقف: هر انتشار. rollback: N15.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N23 — Extra member
- FIX/منبع: §۲.۳-الف ردیف N23 · v5.11 FIX 09
- هدف: عضو اضافی شناسایی شود.
- محیط: T. پیش‌نیاز: fixture با `extra.bin` اضافی در STAGE.
- رویه (T فقط): extra.bin اضافه کن؛ validator.
- نتیجهٔ موردانتظار: `اعضای دایرکتوری ≠ ۶`؛ انتشار هرگز.
- شواهد: لاگ T + rc.
- شرط توقف: هر انتشار. rollback: N15.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N24 — Wrong file size
- FIX/منبع: §۲.۳-الف ردیف N24 · v5.11 FIX 09
- هدف: مغایرت size با manifest شناسایی شود.
- محیط: T. پیش‌نیاز: fixture با ۷ بایت کم‌شده.
- رویه (T فقط): پس از ساخت manifest، ۷ بایت از یک عضو کم کن؛ validator.
- نتیجهٔ موردانتظار: `size/sha256 نامطابق`؛ انتشار هرگز.
- شواهد: لاگ T + rc.
- شرط توقف: هر انتشار. rollback: N15.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N25 — Wrong SHA-256
- FIX/منبع: §۲.۳-الف ردیف N25 · v5.11 FIX 09
- هدف: مغایرت sha256 شناسایی شود.
- محیط: T. پیش‌نیاز: fixture با sha256 عوض‌شده.
- رویه (T فقط): یک بایت یک عضو را عوض کن بدون آپدیت manifest؛ validator.
- نتیجهٔ موردانتظار: `size/sha256 نامطابق`؛ انتشار هرگز.
- شواهد: لاگ T + rc.
- شرط توقف: هر انتشار. rollback: N15.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N26 — Manifest hash mismatch after move
- FIX/منبع: §۲.۳-الف ردیف N26 · v5.11 FIX 09/Post-publish
- هدف: post-publish validation شکست شناسایی و بسته **فقط این اجرا** حذف شود.
- محیط: T. پیش‌نیاز: publish انجام‌شده در T (fixture).
- رویه (T فقط): پس از publish، sha256 فایل manifest را بررسی کن؛ عمداً manifest خراب‌شده تحویل/شبیه‌سازی کن.
- نتیجهٔ موردانتظار: post-publish validation شکست ⇒ FATAL؛ **فقط بستهٔ این اجرا** حذف می‌شود (N43).
- شواهد: لاگ T + خروجی post-publish + وضعیت DEST_DIR.
- شرط توقف: هر انتشار/تداوم پس از FAIL. rollback: حذف فقط بستهٔ این اجرا (N43)؛ بقیه حفظ.
- مجوز Owner: فقط مجوز T (حذف فقط بستهٔ این اجرا با سیاست Owner). طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N27 — Local: database created exactly once
- FIX/منبع: §۲.۳-الف ردیف N27 · v5.11 FIX 11
- هدف: مسیر local دقیقاً یک‌بار createdb کند.
- محیط: T. پیش‌نیاز: pg محلی دورریختنی با `DRILL_CREATE_DB=1`.
- رویه (T فقط): مسیر local را اجرا کن؛ با `psql -c "SELECT count(*) FROM pg_stat_activity WHERE query LIKE '%createdb%'"` + لاگ سرور + `grep -c createdb` تأیید کن.
- نتیجهٔ موردانتظار: createdb دقیقاً یک‌بار؛ لاگ سرور تأیید می‌کند؛ گیت L1 else FATAL.
- شواهد: لاگ T + لاگ سرور pg + تعداد createdb.
- شرط توقف: ≠۱ createdb. rollback: DROP مقصد + پاک‌سازی.
- مجوز Owner: فقط مجوز T + ساخت/حذف مقصد (بند ۲). طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N28 — REVOKE non-set-able membership grantor
- FIX/منبع: §۲.۳-الف ردیف N28 · v5.13 FIX 24 (SET FALSE)
- هدف: grantor بدون SET-ability برای revoke انتخاب نشود.
- محیط: T. پیش‌نیاز: fixture role با `GRANT role TO x WITH SET FALSE`.
- رویه (T فقط): grantor فرضی با membership SET FALSE (و حالت بدون membership) بساز؛ feasibility را بسنج.
- نتیجهٔ موردانتظار: branch مربوطه غیر-Pass؛ grantor approve نمی‌شود؛ هرگز اجرا.
- شواهد: لاگ T + خروجی `pg_has_role` + acl_revoke_sections.tsv.
- شرط توقف: هر تأیید grantor غیرمجاز. rollback: DROP fixture roles.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N29 — REVOKE inherited SET-TRUE member
- FIX/منبع: §۲.۳-الف ردیف N29 · v5.13 FIX 24
- هدف: chain عضویت SET-TRUE دست‌یافنی/امن اثبات شود.
- محیط: T. پیش‌نیاز: fixture chain session→parent→grantor هر دو SET TRUE.
- رویه (T فقط): chain بساز؛ `pg_has_role(current_user, '…', 'SET')` را بسنج.
- نتیجهٔ موردانتظار: = t ⇒ branch مربوطه PASS می‌شود (مجاز) — فقط پس از اثبات.
- شواهد: لاگ T + خروجی pg_has_role.
- شرط توقف: هر PASS نادرست/هر fail در مسیر مجاز. rollback: DROP fixture roles.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N30 — REVOKE missing role
- FIX/منبع: §۲.۳-الف ردیف N30 · v5.13 FIX 24
- هدف: grantor غایب ⇒ unrecoverable آشکار ثبت شود، نه silent.
- محیط: T. پیش‌نیاز: fixture grantor غایب.
- رویه (T فقط): grantor را در Drill حذف کن؛ اجرا کن.
- نتیجهٔ موردانتظار: `to_regrole(g) IS NULL` ⇒ `missing_role` ⇒ `FATAL ... H1=Blocked` (هرگز Partial silent).
- شواهد: لاگ T + خروجی regrole + وضعیت H1=Blocked.
- شرط توقف: هر غیر-Blocked بدون ثبت. rollback: همان fixture cleanup.
- مجوز Owner: فقط مجوز T + (در صورت وقوع: تصمیم Partیال/Blocked — §۲۳). طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N31 — REVOKE as superuser
- FIX/منبع: §۲.۳-الف ردیف N31 · v5.13 FIX 24
- هدف: شاخه superuser آشکار PASS شود (و هرگز پنهان نماند).
- محیط: T. پیش‌نیاز: session superuser در fixture.
- رویه (T فقط): restore/ACL-replay را با session superuser اجرا کن.
- نتیجهٔ موردانتظار: branch `superuser` ⇒ PASS شمرده می‌شود؛ گزارش آشکار.
- شواهد: لاگ T + گزارش branch + تأیید Owner.
- شرط توقف: هر پنهان‌کاری superuser. rollback: همان N31 cleanup.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N32 — REVOKE direct grantor
- FIX/منبع: §۲.۳-الف ردیف N32 · v5.13 FIX 24
- هدف: session=grantor به‌عنوان exact_grantor پذیرفته شود.
- محیط: T. پیش‌نیاز: session مطابق grantor.
- رویه (T فقط): session = grantor؛ restore اجرا کن.
- نتیجهٔ موردانتظار: branch `exact_grantor` ⇒ PASS.
- شواهد: لاگ T + گزارش branch.
- شرط توقف: هر fail مسیر مجاز/هر PASS گمراه‌کننده. rollback: cleanup fixture roles.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N33 — Failed Decrypt cannot reach pg_restore
- FIX/منبع: §۲.۳-الف ردیف N33 · v5.12 FIX 13
- هدف: decrypt ناموفق هرگز به pg_restore نرسد (toc.txt ساخته نشود).
- محیط: T. پیش‌نیاز: age key wrong.
- رویه (T فقط): رمز age را عمداً اشتباه کن؛ اسکریپت را اجرا کن.
- نتیجهٔ موردانتظار: `age -d` غیرصفر؛ `set -euo pipefail` توقف؛ `toc.txt` هرگز ساخته نمی‌شود؛ pg_restore هرگز فراخوانی نمی‌شود.
- شواهد: لاگ T + غیبت toc.txt + rc.
- شرط توقف: هر رسیدن به pg_restore/ساخت toc.txt. rollback: N1/N6.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**
---
# گروه B — N34–N50 (مقصد، قفل مقصد، انتشار No-Replace، manifest سخت‌گیر)

منبع: «### ۲.۳-الف» ردیف‌های N34–N50 Candidate. قاعدهٔ گروه: محیط T فقط؛ هیچ تغییری بیرون از DEST_DIR/STAGE نمی‌پذیرد.

### N34 — DEST_DIR = «/»
- FIX/منبع: §۲.۳-الف ردیف N34 · v5.11 FIX 17
- هدف: `/` هرگز به‌عنوان مقصد پذیرفته نشود.
- محیط/پیش‌نیاز: T؛ فراخوانی preflight با مقصد `/`.
- رویه: مقصد Backup را `/` بده.
- نتیجهٔ موردانتظار: `FATAL: مسیر / به‌عنوان مقصد Backup پذیرفته نیست`؛ هیچ mkdir/chmod؛ هیچ dump ساخته نمی‌شود.
- شواهد: لاگ T + عدم‌وجود هر اثر روی filesystem.
- شرط توقف: هر mkdir/dump. rollback: نیست (هیچ اثری).
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N35 — DEST_DIR داخل Repository
- FIX/منبع: §۲.۳-الف ردیف N35 · v5.11 FIX 17 · git containment
- هدف: مقصد داخل ریپوی پروژه پذیرفته نشود.
- محیط/پیش‌نیاز: T؛ از ریپوی git اجرا شود؛ مقصد داخل همان ریپو.
- رویه: مقصد را داخل ریپو بده؛ `git rev-parse --show-toplevel` اجرا می‌شود.
- نتیجهٔ موردانتظار: `FATAL: ... Repository`؛ توقف؛ هیچ تغییری.
- شواهد: لاگ T + خروجی containment.
- شرط توقف: هر mkdir. rollback: نیست.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N36 — DEST_DIR = $HOME
- FIX/منبع: §۲.۳-الف ردیف N36 · v5.11 FIX 17
- هدف: home هرگز مقصد Backup نباشد.
- محیط/پیش‌نیاز: T؛ مقصد=$HOME.
- رویه: مقصد را `$HOME` بده.
- نتیجهٔ موردانتظار: `FATAL: مسیر home مقصد Backup نیست`؛ توقف؛ **هیچ chmod روی home**.
- شواهد: لاگ T + stat قبل/بعد home (بدون تغییر).
- شرط توقف: هر chmod. rollback: بازگردانی home در صورت تخطی (هرگز نباید رخ دهد).
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N37 — DEST_DIR = symlink/broken symlink
- FIX/منبع: §۲.۳-الف ردیف N37 · v5.11 FIX 17 · realpath
- هدف: symlink به مسیر خطرناک resolve و رد شود؛ broken symlink رد شود.
- محیط/پیش‌نیاز: T؛ دو fixture: symlink به مسیر سیستمی + symlink شکسته.
- رویه: هر دو مقصد را امتحان کن.
- نتیجهٔ موردانتظار: symlink به مسیر خطرناک ⇒ FATAL (on canonical path)؛ broken symlink ⇒ realpath شکست ⇒ FATAL.
- شواهد: لاگ T + realpath خروجی‌ها.
- شرط توقف: هر mkdir روی مسیر resolve‌شده. rollback: نیست.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N38 — مقصد موجود group/other-writable
- FIX/منبع: §۲.۳-الف ردیف N38 · v5.11 FIX 17 + v5.12 FIX 02 (runtime 8#022)
- هدف: مقصد از پیش-موجود با 022 bits پذیرفته نشود؛ chmod خودسرانه انجام نشود.
- محیط/پیش‌نیاز: T؛ سه fixture با modeهای 755، 777، 700.
- رویه: هر سه fixture را به‌عنوان مقصد موجود صدا بزن.
- نتیجهٔ موردانتظار: 755/777 ⇒ `FATAL: ... گروه/دیگران قابل‌نوشتن`؛ 700 ⇒ می‌پذیرد؛ **هیچ chmod** اجرا نمی‌شود.
- شواهد: لاگ T + stat modes قبل/بعد.
- شرط توقف: هر chmod روی مقصد موجود. rollback: نیست.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N39 — Filesystem/libc بدون RENAME_NOREPLACE
- FIX/منبع: §۲.۳-الف ردیف N39 · v5.12 FIX 01
- هدف: غیبت/شکست renameat2(RENAME_NOREPLACE) نشر را stop کند.
- محیط/پیش‌نیاز: T؛ fixture/matrix لینوکس قدیمی‌تر یا probe شبیه‌سازی‌شده.
- رویه: publish را روی libc/filesystem فاقد flag شبیه‌سازی کن؛ probe گیت FIX 01 را صدا بزن.
- نتیجهٔ موردانتظار: probe شکست ⇒ FATAL (exit 78/نمایان)؛ **انتشار هرگز انجام نمی‌شود**؛ مسیر fallback ندارد.
- شواهد: لاگ T + خروجی probe + errno/map (20=EEXIST/21=ENOSYS/…).
- شرط توقف: هر نشر بدون noreplace اثبات‌شده. rollback: نیست.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N40 — مقصد نهایی = symlink شکسته
- FIX/منبع: §۲.۳-الف ردیف N40 · v5.11 FIX 19
- هدف: مقصد نهایی symlink شکسته پذیرفته نشود.
- محیط/پیش‌نیاز: T؛ ساخت دایرکتوری نهایی با PKG_ID کنترل‌شده که symlink شکسته باشد.
- رویه: fixture احتمالی را بساز؛ publish را امتحان کن.
- نتیجهٔ موردانتظار: pre-publish re-check زیر قفل `FATAL`؛ انتشار هرگز.
- شواهد: لاگ T + ls -l مقصد نهایی.
- شرط توقف: هر انتشار. rollback: حذف symlink fixture.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N41 — دو Backup هم‌زمان روی یک DEST_DIR
- FIX/منبع: §۲.۳-الف ردیف N41 · v5.11 FIX 19 · قفل مقصد
- هدف: دو اجرای همزمان پابرجا نشوند.
- محیط/پیش‌نیاز: T؛ دو نمونه پشت‌سرهم یا قفل دستی.
- رویه: دو اسکریپت را پشت‌سرهم/همزمان صدا بزن.
- نتیجهٔ موردانتظار: دومی `FATAL: قفل مقصد ... موجود`؛ هیچ clobber.
- شواهد: لاگ T هر دو + فایل قفل.
- شرط توقف: هر دو publish موفق. rollback: نگهداشت قفل تا بررسی.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N42 — Race در pre-check تا rename
- FIX/منبع: §۲.۳-الف ردیف N42 · v5.11 FIX 19
- هدف: race بین re-check و rename شکست بخورد (EEXIST).
- محیط/پیش‌نیاز: T؛ fixture/harness برای ساخت مقصد بین دو گیت.
- رویه: بین pre-publish re-check و rename، مقصد را بیرون از اسکریپت بساز.
- نتیجهٔ موردانتظار: `renameat2(RENAME_NOREPLACE)` شکست ⇒ FATAL؛ انتشار هرگز.
- شواهد: لاگ T + errno=17/EEXIST گزارش.
- شرط توقف: هر rename موفق. rollback: حذف مقصد external؛ انتشار هرگز رخ داده.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N43 — Post-publish validation شکست ⇒ فقط بستهٔ این اجرا حذف
- FIX/منبع: §۲.۳-الف ردیف N43 · v5.11 FIX 19
- هدف: شکست post-publish فقط بستهٔ فعلی را حذف کند؛ بقیه حفظ بمانند.
- محیط/پیش‌نیاز: T؛ publish انجام‌شده + fixture خرابکاری عضو نهایی/manifest.
- رویه: پس از publish، عضو بستهٔ نهایی را خراب کن (fixture) یا manifest را عوض کن؛ validation را صدا بزن.
- نتیجهٔ موردانتظار: `validate_package` شکست ⇒ **فقط بستهٔ این اجرا** حذف؛ سایر بسته‌ها/فایل‌ها دست‌نخورده.
- شواهد: لاگ T + ls DEST_DIR قبل/بعد + کدام بسته حذف شد.
- شرط توقف: حذف هر چیزی غیر از بستهٔ این اجرا. rollback: حفظ نمونه برای forensics.
- مجوز Owner: فقط مجوز T + سیاست Disposal (§۲۳/§۲۴). طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N44 — مقصد بدون ۳ جدول Canary اما با اشیای دیگر public
- FIX/منبع: §۲.۳-الف ردیف N44 · v5.11 FIX 21 · Canary
- هدف: مقصد تنها با اشیای غیر-canary مشکوک شناسایی و رد شود.
- محیط/پیش‌نیاز: T؛ ساخت مقصد دورریختنی با یک view/تابع اضافه در public (بدون yehja_orders/…).
- رویه: restore را روی این مقصد اجرا کن.
- نتیجهٔ موردانتظار: گیت Canary می‌گوید مقصد مشکوک/نامناسب؛ FATAL؛ بازیابی هرگز.
- شواهد: لاگ T + خروجی canary guard.
- شرط توقف: هر restore روی مقصد غیر-canary. rollback: DROP مقصد مشکوک.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N45 — Restore error ⇒ rollback کامل
- FIX/منبع: §۲.۳-الف ردیف N45 · v5.11 FIX 22 · pg_restore --exit-on-error + --single-transaction
- هدف: خطای restore ⇒ rollback کامل؛ مقصد FAILED/TAINTED؛ هرگز resume.
- محیط/پیش‌نیاز: T؛ fixture archive با یک statement خراب (ارجاع به جدول غایب).
- رویه: restore را روی fixture اجرا کن.
- نتیجهٔ موردانتظار: اولین خطا توقف؛ rollback کامل تراکنش؛ مقصد FAILED/TAINTED؛ هرگز reuse.
- شواهد: لاگ T + وضعیت pg_restore + ثبت FAILED/TAINTED + اثبات صفر تغییر.
- شرط توقف: هر موجودیت نیمه‌اعمال‌شده. rollback: DROP کامل مقصد + تصمیم Disposal.
- مجوز Owner: مجوز T + در صورت رخداد واقعی FAILED/TAINTED تصمیم مالک. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N46 — گروه grant غیرمجاز هرگز اجرا نمی‌شود
- FIX/منبع: §۲.۳-الف ردیف N46 · v5.11 FIX 25
- هدف: گروه grant تأیید‌نشده هرگز اجرا نشود.
- محیط/پیش‌نیاز: T؛ grantor با SET FALSE/نقش غایب؛ `acl_grant_approved.sql` ساخته می‌شود.
- رویه: گروه آن grantor را بساز/تأیید نکن؛ restore/ACL replay.
- نتیجهٔ موردانتظار: گروه تأیید‌نشده اجرا نمی‌شود؛ صفر REVOKE/GRANT خارج از approved.
- شواهد: لاگ T + acl_grant_approved.sql + گزارش grantors.
- شرط توقف: هر اجرای grant غیرمجاز. rollback: DROP fixture roles؛ revoke دستی با Owner.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N47 — pk_json روی خروجی واقعی Generator
- FIX/منبع: §۲.۳-الف ردیف N47 · v5.12 FIX 26/06 · gen_attr.sql
- هدف: PKهای TAB/newline/uuid/composite به‌صورت ایمن escape شوند.
- محیط/پیش‌نیاز: T؛ fixture tables با PK text (TAB/newline)، integer، uuid، composite.
- رویه: اجرای واقعی `gen_attr.sql` روی fixture؛ خروجی pk_json را بررسی کن.
- نتیجهٔ موردانتظار: pk_json معتبر JSON؛ هیچ SQL-injection/quote-break؛ round-trip صحیح.
- شواهد: لاگ T + خروجی gen_attr + parse JSON + diff prod/drill.
- شرط توقف: هر خروجی نامعتبر/غیر JSON. rollback: fixture cleanup.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N48 — گروه revoke غیرمجاز هرگز اجرا نمی‌شود
- FIX/منبع: §۲.۳-الف ردیف N48 · v5.12 FIX 04
- هدف: revoke فقط برای گروه تأییدشده.
- محیط/پیش‌نیاز: T؛ grantor SET FALSE/غایب؛ `revoke/NNNN.sql` فقط برای گروه تأیید.
- رویه: گروه غیرمجاز بساز؛ replay را اجرا کن.
- نتیجهٔ موردانتظار: گروه غیرمجاز اجرا نمی‌شود؛ صفر اثر خارج از approved.
- شواهد: لاگ T + لیست revoke‌های اجراشده == approved list.
- شرط توقف: هر revoke غیرمجاز. rollback: DROP roles؛ اصلاح دستی با Owner.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N49 — Manifest سخت‌گیر
- FIX/منبع: §۲.۳-الف ردیف N49 · v5.13 FIX 07 · parser strict
- هدف: manifestهای دست‌کاری‌شده (TAB trailing/double، فیلد خالی، HEADER غلط) رد شوند.
- محیط/پیش‌نیاز: T؛ fixtureهای دست‌کاری‌شدهٔ manifest.
- رویه: هر (الف) trailing TAB انتهای رکورد؛ (ب) TAB دوبل بین فیلدها؛ (ج) فیلد خالی؛ (د) HEADER غلط؛ (هـ) رکورد ۱ به‌جای ۵.
- نتیجهٔ موردانتظار: هر کدام FATAL(validate)؛ هرگز انتشار.
- شواهد: لاگ T + rc هر fixture.
- شرط توقف: هر انتشار. rollback: N15 (حذف بستهٔ این اجرا فقط).
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N50 — PGOPTIONS/PGHOSTADDR جعلی
- FIX/منبع: §۲.۳-الف ردیف N50 · v5.13 FIX 02 → v5.14 FIX 02 · env guard
- هدف: env جعلی (`PGOPTIONS=-c yehja.drill_instance=…` / `PGHOSTADDR=10.0.0.99`) نتواند guard را فریب دهد.
- محیط/پیش‌نیاز: T؛ environment آلوده export شده.
- رویه: env را export کن؛ `restore_drill.sh` را صدا بزن.
- نتیجهٔ موردانتظار: guard/env-allowlist می‌گوید متغیرهای غیرمجاز نادیده/رد؛ FATAL یا unset؛ هیچ اتصال به مقصد جعلی.
- شواهد: لاگ T + echo allowlist + رفتار env-strip.
- شرط توقف: هر اتصال به مقصد جعلی. rollback: نیست.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**
---
# گروه C — N51–N72 (TMP/Swap/Protocol A/Registry/ACL/FSTYPE/parity)

منبع: «### ۲.۳-الف» ردیف‌های N51–N72 Candidate + بندهای FIX مربوطه. قاعدهٔ گروه: سناریوهای وابسته به سیاست/تصمیم Owner در ستون «مجوز Owner» مشخص شده‌اند.

### N51 — Tunnel/port-forward
- FIX/منبع: §۲.۳-الف ردیف N51 · v5.14 FIX 03 · YK_LOCAL_SYSTEM_ID
- هدف: تونل ssh/socat نتواند fingerprint محلی را جعل کند.
- محیط/پیش‌نیاز: T؛ `ssh -L 55433:127.0.0.1:5432` یا socat روی سرور دیگر؛ **`YK_LOCAL_SYSTEM_ID` ثبت‌شده توسط Owner پیش از اجرا (§۲۴ #۲۷/§۲۳)**.
- رویه: تونل برقرار کن؛ restore_drill.sh را با آن مقصد صدا بزن.
- نتیجهٔ موردانتظار: fingerprint/system_identifier تطبیق نمی‌کند ⇒ FATAL پیش از هر restore؛ توقف.
- شواهد: لاگ T + خروجی fingerprint + گواهی ثبت system_identifier.
- شرط توقف: هر restore روی مقصود تونلی. rollback: بستن تونل؛ بدون اثر.
- مجوز Owner: **تصمیم صریح Owner لازم است (ثبت `YK_LOCAL_SYSTEM_ID`)**؛ بدون آن اجرا ممکن نیست. طبقه‌بندی: **BLOCKED_BY_OWNER_DECISION**

### N52 — Swap encrypted-of-swap-device
- FIX/منبع: §۲.۳-الف ردیف N52 · v5.15 FIX 01/02 · سیاست swap
- هدف: swap روشن روی دیسک بدون LUKS پذیرفته نشود؛ swap روی LUKS پذیرفته شود؛ با پرچم Owner-tamper، WAIVED ثبت شود (هرگز PASS).
- محیط/پیش‌نیاز: T؛ (الف) swap partition بدون LUKS؛ (ب) swap روی LUKS؛ (ج) swap + `YK_TMP_ALLOW_SWAP=1`؛ **تصمیم سیاست swap با Owner (§۲۴ #۲۸/§۲۲)**.
- رویه (T فقط): هر سه حالت را اجرا کن (مطابق ردیف N52 Candidate).
- نتیجهٔ موردانتظار: (الف) بدون پرچم ⇒ ۹۰؛ (ب) LUKS اثبات‌شده ⇒ ۰؛ (ج) پرچم مالک ⇒ `WAIVED_UNENCRYPTED_SWAP` + ثبت H1 الزامی (هرگز PASS).
- شواهد: لاگ T + خروجی temp-policy هر سه حالت + ثبت waiver در H1 (در صورت ج).
- شرط توقف: هر WAIVED=PASS توکن؛ هر swap بدون LUKS پذیرفته. rollback: خاموش‌کردن swap تستی/حذف fixture.
- مجوز Owner: **تصمیم سیاست swap (§۲۴ #۲۸) + ثبت هر waiver در H1**. طبقه‌بندی: **BLOCKED_BY_OWNER_DECISION**

### N53 — Protocol A — drift بین stats و snapshot
- FIX/منبع: §۲.۳-الف ردیف N53 · v5.14 FIX 06
- هدف: تغییر داده میان gen_stats و snapshot شناسایی شود (fail-closed).
- محیط/پیش‌نیاز: T؛ fixture با یک ردیف عمداً اضافه‌شده میان دو اسکریپت.
- رویه: یک ردیف عمدی به جدول fixture اضافه کن؛ snapshot_all.sql را اجرا کن.
- نتیجهٔ موردانتظار: marker/cross-check شکست ⇒ `fail_a` ⇒ Protocol B (خروج ۴) + ثبت artifact.
- شواهد: لاگ T + [SECTION:maxrow/chunks] + digest قبل/بعد.
- شرط توقف: هر PASS Protocol A با drift ناشناخته. rollback: fixture cleanup.
- مجوز Owner: فقط مجوز T + (در صورت fail_a: پذیرش Protocol B — §۲۳/§۲۴ #۳۰). طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N54 — Protocol A — chunk > 1 MiB
- FIX/منبع: §۲.۳-الف ردیف N54 · v5.14 FIX 06 · cap اعتبار chunk
- هدف: chunk بزرگ‌تر از سقف حذف/فلگ نشود بلکه توقف شود.
- محیط/پیش‌نیاز: T؛ fixture ردیف‌های ~۳۰۰KB (cap ۳).
- رویه: fixture بساز؛ snapshot را اجرا کن.
- نتیجهٔ موردانتظار: `chunk_bytes > 1048576` بدون `oversize=1` ⇒ `fail_a` ⇒ B؛ با فلگ oversize ⇒ همخوان ⇒ A مجاز.
- شواهد: لاگ T + [SECTION:chunks] + محاسبهٔ cap.
- شرط توقف: هر chunk ناسازگار accepted. rollback: fixture cleanup.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N55 — Protocol A — truncated section
- FIX/منبع: §۲.۳-الف ردیف N55 · v5.14 FIX 06 · marker count == ۱
- هدف: section حذف‌شده/ناقص شناسایی شود.
- محیط/پیش‌نیاز: T؛ fixture snap کوتاه‌شده (حذف [SECTION:wal] یا COMMIT).
- رویه: snap را عمداً کوتاه کن؛ parse را اجرا کن.
- نتیجهٔ موردانتظار: `grep -c '[SECTION:wal]' ≠ 1` یا `grep -c '^COMMIT$' ≠ 1` ⇒ `fail_a` ⇒ B.
- شواهد: لاگ T + خروجی parse + نسخهٔ snapshot_mode=B در گزارش.
- شرط توقف: هر A نامعتبر. rollback: fixture cleanup.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N56 — Protocol A — psql interruption
- FIX/منبع: §۲.۳-الف ردیف N56 · v5.14 FIX 06 · PMAP block
- هدف: kill سیگنال‌خورده به Protocol B هدایت شود، نه PASS.
- محیط/پیش‌نیاز: T؛ fixture snapshot.
- رویه: psql را وسط snapshot kill کن (SIGKILL).
- نتیجهٔ موردانتظار: psql غیرصفر ⇒ `if ! psql …; then exit 4` ⇒ `snapshot_mode=B` + artifact.
- شواهد: لاگ T + snapshot_mode=B.
- شرط توقف: هر A با psql مرده. rollback: fixture cleanup.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N57 — fsync شکست ⇒ قرنطینه
- FIX/منبع: §۲.۳-الف ردیف N57 · v5.14 FIX 08 · dmsetup barrier/netfs
- هدف: fsync شکست ⇒ بسته/مقصد FAILED-TAINTED + قرنطینه با تصمیم Owner.
- محیط/پیش‌نیاز: T؛ فایل‌سیستم شبکه‌ای/overlay mount (در T) یا dmsetup برای barrier صفر؛ **سطح durability مقصد با Owner (§۲۴ #۲۹) + تصمیم قرنطینه (§۲۳ v5.14 FIX 04/08)**.
- رویه: fs شبکه‌ای mount کن یا barrier صفر تنظیم کن؛ Backup را اجرا کن.
- نتیجهٔ موردانتظار: fsync شکست ⇒ exit ۹۱ ⇒ مقصد قرنطینه (marker `.yehja-…`) با تصمیم Owner؛ هرگز PASS/publish.
- شواهد: لاگ T + خروجی fsync + marker قرنطینه + وضعیت مقصد.
- شرط توقف: هر publish با fsync شکست‌خورده. rollback: قرنطینه فقط با تصمیم Owner؛ هرگز حذف خودسرانه.
- مجوز Owner: **تصمیم سطح durability (§۲۴ #۲۹) + تصمیم قرنطینه مقصد آلوده**. طبقه‌بندی: **BLOCKED_BY_OWNER_DECISION**

### N58 — TAINTED marker قابل‌جعل نیست
- FIX/منبع: §۲.۳-الف ردیف N58 · v5.14 FIX 04 · noclobber + umask 077
- هدف: marker قرنطینه با symlink pre-create جعل/دور زده نشود.
- محیط/پیش‌نیاز: T؛ pre-create symlink `yehja_tainted_local_*.txt` در TMPDIR + run failed.
- رویه: symlink را pre-create کن؛ اجرا را پس از latch شکست بده.
- نتیجهٔ موردانتظار: مسیر marker با `noclobber` + `umask 077` بررسی؛ symlink رد؛ marker فقط owner می‌سازد؛ never overwrite.
- شواهد: لاگ T + ls -l marker + rc.
- شرط توقف: هر marker جعلی/Overwrite. rollback: پاک‌سازی TMPDIR تست؛ marker قرنطینه حفظ.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N59 — pg_restore --list شکست پس از ساخت مقصد
- FIX/منبع: §۲.۳-الف ردیف N59 · v5.14 FIX 04 · مقصد ساخته شده سپس شکست
- هدف: مقصد ساخته‌شده سپس gated fail ⇒ FAILED/TAINTED + هرگز resume.
- محیط/پیش‌نیاز: T؛ مقصد local با createdb ساخته؛ dump با TOC خراب‌شده.
- رویه: createdb کن؛ `drill.dump` را با TOC خراب بساز؛ pg_restore --list را اجرا کن.
- نتیجهٔ موردانتظار: `--list` شکست ⇒ توقف؛ مقصد FAILED/TAINTED؛ هرگز resume/reuse.
- شواهد: لاگ T + وضعیت مقصد + ثبت TAINTED.
- شرط توقف: هر reuse. rollback: DROP کامل + تصمیم Disposal.
- مجوز Owner: مجوز T + در صورت وقوع FAILED/TAINTED تصمیم Owner. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N60 — ACL TSV width
- FIX/منبع: §۲.۳-الف ردیف N60 · v5.14 FIX 05 · NF==۶ awk gate
- هدف: TSV ستون‌کمشده/زیادشده هرگز به \copy نرسد.
- محیط/پیش‌نیاز: T؛ fixture `_tgt_relacl.tsv` NF≠۶.
- رویه: فایل را با یک ستون کم/زیاد کن (NF≠۶)؛ awk را اجرا کن.
- نتیجهٔ موردانتظار: هر ردیف NF≠۶ ⇒ FATAL پیش از \copy (برای `_tgt_p*`: NF مطابق prokind rule).
- شواهد: لاگ T + خروجی awk + عدم اجرای \copy.
- شرط توقف: هر \copy با TSV نامعتبر. rollback: fixture cleanup.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N61 — Swap parser strict
- FIX/منبع: §۲.۳-الف ردیف N61 · v5.16 FIX 01
- هدف: parser سخت‌گیر /proc/swaps: header معتبر + صفر رکورد ⇒ n=0 و return ۰ (رفع باگ v5.15 که ۹۱ می‌داد).
- محیط/پیش‌نیاز: T؛ fixture header-only.
- رویه (الف): header معتبر + **بدون رکورد**؛ (ب) header معتبر + رکورد بدون crypt؛ (ج) header معتبر + رکورد crypt؛ (د) header نامعتبر.
- نتیجهٔ موردانتظار: (الف) `n=0` rc=۰ (swap خاموش بهترین حالت)؛ (ب/ج/د) رفتار مستند (توقف/سیاست)؛ هرگز silent PASS خارج از مستند.
- شواهد: لاگ T هر ۴ حالت + خروجی parser.
- شرط توقف: هر رفتار خارج از (الف)–(د). rollback: خاموش/حذف fixture swap.
- مجوز Owner: فقط مجوز T + (تصمیم swap policy در صورت روشن بودن — N52). طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N62 — Registry بادوام FAILED/TAINTED
- FIX/منبع: §۲.۳-الف ردیف N62 · v5.15 FIX 03 · YK_TAINT_REGISTRY
- هدف: مقصد آلوده حتی پس از پاک‌سازی TMPDIR هرگز reuse نشود؛ registry پایدار باشد.
- محیط/پیش‌نیاز: T؛ **`YK_TAINT_REGISTRY` مسیر مطلق ایزوله از TMPDIR؛ dir مال euid؛ نه symlink؛ mode ۷۰۰/۷۵۰؛ مقداردهی و ثبت با Owner — §۲۴ #۲۷ (NEEDS OWNER APPROVAL)**.
- رویه: مقصد local را پس از createdb با pg_restore --list خراب‌شده ناموفق کن؛ TMPDIR این اجرا را پاک کن (شبیه‌سازی Restart)؛ اجرای تازه را روی همان مقصد امتحان کن.
- نتیجهٔ موردانتظار: (الف) registry تنظیم‌نشده ⇒ preflight FATAL؛ (ب) registry روی tmpfs/tmp/زیر TMPDIR ⇒ FATAL؛ (ج) registry symlink/mode غلط/مالک غیرخودی ⇒ FATAL؛ (د) دو فایل ثبت می‌ماند + registry پس از Restart خواندنی؛ مقصد هرگز reuse.
- شواهد: لاگ T هر ۴ حالت + محتوای registry + ls هر دو فایل.
- شرط توقف: هر reuse مقصد آلوده. rollback: قرنطینه/حذف فقط با تصمیم Owner.
- مجوز Owner: **تصمیم صریح Owner (YK_TAINT_REGISTRY — §۲۴ #۲۷؛ NEEDS OWNER APPROVAL + TEST IN T)**. طبقه‌بندی: **BLOCKED_BY_OWNER_DECISION**

### N63 — Protocol A guard
- FIX/منبع: §۲.۳-الف ردیف N63 · v5.15 FIX 04 · gen_maxrow.sql
- هدف: ردیف >۱MiB فلگ oversize بخورد و cross-check همخوان باشد (A مجاز) یا fail_a⇒B.
- محیط/پیش‌نیاز: T؛ fixture ردیف ~۱.۵MB + یک ردیف >۱MiB؛ تولید SQL از `gen_maxrow.sql` با psql -f.
- رویه: fixture بساز؛ snapshot_all.sql را اجرا کن.
- نتیجهٔ موردانتظار: `rows_over_cap ≥ ۱` ⇒ همخوان با oversize ⇒ A مجاز؛ بدون فلگ ⇒ fail_a ⇒ B؛ جدول خالی ⇒ `max=NULL` بدون fail کاذب؛ `''UTF8''` هرگز در خروجی SQL ظاهر نمی‌شود.
- شواهد: لاگ T + [SECTION:maxrow/chunks] + grep-null UTF8.
- شرط توقف: هر A ناسازگار. rollback: fixture cleanup.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N64 — محیط libpq آلوده
- FIX/منبع: §۲.۳-الف ردیف N64 · v5.15 FIX 05 · allowlist libpq
- هدف: env آلوده به libpq نتواند مقصد/احراز هویت را عوض کند.
- محیط/پیش‌نیاز: T؛ env آلوده export شده: `PGPASSWORD PGPASSFILE(unset?) عالباً…` مطابق ردیف N64 (هر ۱۰ اسکریپت).
- رویه: هر ۱۰ اسکریپت را با env آلوده صدا بزن.
- نتیجهٔ موردانتظار: فقط allowlist (`PGPASSFILE` + `SSL_ROOTCERT`) می‌ماند؛ بقیهٔ `PG*`/`pg*` unset؛ هیچ behavior خارج از مستند.
- شواهد: لاگ T هر ۱۰ + خروجی allowlist (unset شده‌ها).
- شرط توقف: هر متغیر خارج از allowlist نافذ. rollback: نیست.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N65 — ACL typeacl ی زیرخط‌دار
- FIX/منبع: §۲.۳-الف ردیف N65 · v5.15 FIX 06 · typeacl snapshot
- هدف: type/domain نام با زیرخط در typeacl snapshot شود.
- محیط/پیش‌نیاز: T؛ fixture: `CREATE TYPE _custom_test AS (x int); CREATE DOMAIN _dom_test AS int;`
- رویه: fixture بساز؛ snapshot/ACL replay را اجرا کن.
- نتیجهٔ موردانتظار: `_custom_test`/`_dom_test` در `_tgt_typeacl.tsv` حاضر؛ round-trip کامل؛ صفر diff در لایهٔ typeacl.
- شواهد: لاگ T + `_tgt_typeacl.tsv` + diff نهایی ۷ لایه.
- شرط توقف: هر typeacl MISSING. rollback: fixture cleanup.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N66 — Policy parity Backup≡Restore
- FIX/منبع: §۲.۳-الف ردیف N66 · v5.16 FIX 03 · policy block parity
- هدف: بلاک‌های policy هر دو اسکریپت بایت‌به‌بایت یکسان باشند.
- محیط/پیش‌نیاز: T؛ ابزار استخراج بلاک (sha256 + مقایسه).
- رویه: بلاک policy (swap_policy_check + tmp_disk_encryption_check) را از هر دو اسکریپت استخراج و byte-compare کن + اجرای واقعی هر دو روی fixture یکسان.
- نتیجهٔ موردانتظار: sha256 بلاک‌ها یکسان؛ هر دو رفتار یکسان روی fixture؛ هر اختلاف ⇒ توقف.
- شواهد: لاگ T + sha256 بلاک‌ها + خروجی fixture هر دو.
- شرط توقف: هر نابرابری. rollback: نیست (inspection).
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N67 — TMP disk encryption proof
- FIX/منبع: §۲.۳-الف ردیف N67 · v5.18 FIX 01–04 · TMP روی دیسک
- هدف: TMP روی دیسک فقط با اثبات رمزنگاری پذیرفته شود؛ وگرنه رد.
- محیط/پیش‌نیاز: T؛ (الف) crypto_LUKS روی partition زیرین در ancestry دستگاه (ردیف mapper=ext4) ⇒ PASS حتی بدون dmsetup؛ (ب) crypto_LUKS روی ردیف mapper ⇒ PASS؛ (پ) کل زنجیر غیر crypt ⇒ ۹۰؛ (ت) dmsetup غایب/شکست ⇒ ۹۱؛ سطح durability ثبت با Owner.
- رویه: fixtureهای (الف) تا (ت) را اعمال کن (مطابق ردیف N67).
- نتیجهٔ موردانتظار: فقط زنجیر تمام-crypt پیوسته از صفر/دیسک تأییدشده پذیرفته؛ هر چیز دیگر رد/۹۱؛ هرگز PASS بدون اثبات.
- شواهد: لاگ T هر حالت + خروجی tmp-disk_check + LUKS/dmsetup dumps.
- شرط توقف: هر PASS بدون اثبات کامل. rollback: TMP به tmpfs بازگردانده شود.
- مجوز Owner: فقط مجوز T + (در صورت نیاز به اثبات DM/RAID غیراستاندارد: تصمیم Owner). طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N68 — TMP_REAL/TMP_FSTYPE/MountID derivation
- FIX/منبع: §۲.۳-الف ردیف N68 · v5.18 FIX 03 · derivation strict
- هدف: derivation مسیرهای TMP سخت‌گیر: unset/رelative/symlink/بدونMountID ⇒ ۹۱.
- محیط/پیش‌نیاز: T؛ fixtureهای متغیر محیطی.
- رویه: (الف) `YK_TMPDIR`/`TMPDIR` unset؛ (ب) مسیر نسبی؛ (ج) symlink؛ (د) دایرکتوری غیر mount-point؛ (هـ) mount واقعی tmpfs.
- نتیجهٔ موردانتظار: (الف)–(د) ⇒ ۹۱؛ (هـ) ⇒ ادامه طبق سیاست؛ هرگز unbound variable.
- شواهد: لاگ T هر حالت.
- شرط توقف: هر مسیر بدون MountID پذیرفته. rollback: نیست.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N69 — Complete dm-crypt segment coverage
- FIX/منبع: §۲.۳-الف ردیف N69 · v5.18 FIX 01 · dmsetup table strict
- هدف: **هر** segment جدول dmsetup crypt باشد؛ پوشش پیوستهٔ [0,end) بدون gap/overlap.
- محیط/پیش‌نیاز: T؛ fixture جدول dmsetup (با/بدون integrity-separate؛ gap؛ overlap؛ linear).
- رویه: هر fixture جدول را روی بررسی TMP/swap اعمال کن.
- نتیجهٔ موردانتظار: همه crypt ⇒ ادامه؛ integrity-separate/gap/overlap/linear ⇒ ۹۰/۹۱ طبق جایگاه؛ crypto_LUKS به‌تنهایی هرگز PASS نیست.
- شواهد: لاگ T هر fixture + dmsetup table dumps.
- شرط توقف: هر PASS بدون پوشش کامل. rollback: نیست.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N70 — LUKS ancestry scan
- FIX/منبع: §۲.۳-الف ردیف N70 · v5.17 FIX 03 / v5.18 FIX 03
- هدف: ancestry LUKS صحیح شناسایی شود (partition زیرین/mapper row)؛ chain غیرفعال رد.
- محیط/پیش‌نیاز: T؛ fixtureهای ancestry (loop device؛ mapper بiext4؛ chain).
- رویه: (الف) LUKS روی partition زیرین ⇒ PASS حتی بدون dmsetup؛ (ب) LUKS روی mapper row ⇒ PASS؛ (پ) chain غیرفعال/ناپید/None ⇒ ۹۱؛ (ت) LUKS بدون crypt‍segment در dmsetup ⇒ ۹۱.
- نتیجهٔ موردانتظار: (الف/ب) پذیرفته؛ (پ/ت) رد — «LUKS signature alone NEVER passes» ؛ توقع v5.19 منقضی است.
- شواهد: لاگ T هر حالت + lsblk/dmsetup dumps.
- شرط توقف: هر PASS فقط-LUKS. rollback: نیست.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N71 — FSTYPE allowlist + YK_TMP_ALLOW_DISK scoping
- FIX/منبع: §۲.۳-الف ردیف N71 · v5.18 FIX 02/04 · FSTYPE+flag scoping
- هدف: FSTYPE ناشناخته/malformed + flag ⇒ FATAL(۹۱)؛ allowlist فقط محلی شناخته‌شده.
- محیط/پیش‌نیاز: T؛ fixture mysteryfs/overlay/NFS + flag خواندنی چند حالته.
- رویه: (الف) FSTYPE ناشناخته + flag؛ (ب) FSTYPE malformed + flag؛ (ج) overlay/NFS/cifs/unknown + flag؛ (د) ext4/xfs/btrfs/tmpfs معتبر.
- نتیجهٔ موردانتظار: (الف)–(ج) ⇒ **FATAL (RC=91)**؛ (د) ⇒ ادامه طبق سیاست؛ flag هیچ unknown را مجاز نمی‌کند.
- شواهد: لاگ T هر حالت + FSTYPE derivation log.
- شرط توقف: هر unknown+flag پذیرفته. rollback: نیست.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N72 — Backup/Restore full parity
- FIX/منبع: §۲.۳-الف ردیف N72 · v5.18 FIX 04 · region parity marker
- هدف: هر دو region (Backup/Restore) policy identical و sha256-verified باشند.
- محیط/پیش‌نیاز: T؛ markers REGION-BEGIN/END؛ ابزار parity (extract_regions/check_slices).
- رویه: regionها را extract و sha256 مقایسه کن؛ Sliceها را check_slices.py کن؛ policy pins را byte-compare کن.
- نتیجهٔ موردانتظار: Backup≡Restore byte-identical؛ markers exactly ۲؛ هر اختلاف ⇒ QC FAIL + توقف.
- شواهد: لاگ T + sha256 regionها + خروجی check_slices.
- شرط توقف: هر نابرابری/marker اضافی. rollback: نیست (inspection).
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**
---
# گروه D — N73–N95 (LUKS/crypt ancestry + swap + fscrypt؛ v5.19 FIX 01–05 / v5.20 FIX 04)

منبع: «### ۲۸-ح QC v5.19/v5.20» + بند «v5.19 FIX 01/02/03/05 fixtures (N73–N92)» و «v5.19 FIX 04 fixtures (N93–N95)» Candidate. **همه روی دستگاه واقعی فقط در T معنا دارند؛ در QC فقط با استاب اجرا شده‌اند.** سطح durability مقصد با Owner (§۲۴ #۲۹). Swap روشن فقط با تصمیم Owner (§۲۴ #۲۸).

### N73 — LUKS partition (partition زیرین یا mapper row) + all-crypt master table
- FIX/منبع: v5.19 FIX 01/05 (§۲۸-ح V7-19/V8-19) · swap_policy_check / tmp_disk_encryption_check
- هدف: زنجیر LUKS با dmsetup table تمام-crypt (xts-plain64) ⇒ ۰.
- محیط/پیش‌نیاز: T؛ swap partition/tmpfs fixture با LUKS واقعی؛ master table کامل از 0 تا end با target crypt.
- رویه: fixture LUKS + all-crypt table; بررسی TMP یا swap را اجرا کن.
- نتیجهٔ موردانتظار: **RC=۰** (evidence: all-crypt + start=۰ + length>۰ + بدون gap/overlap)؛ نه فقط «LUKS present».
- شواهد: لاگ T + dmsetup table + خروجی tmp-disk/temp-policy.
- شرط توقف: هر PASS با table ناقص. rollback: رد fixture؛ TMP به tmpfs.
- مجوز Owner: فقط مجوز T (+ تصمیم durability/swap در صورت ثبت LUKS واقعی — §۲۴ #۲۸/#۲۹). طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N74 — LUKS + crypt/linear
- FIX/منبع: v5.19 FIX 01/05
- هدف: table حاوی target linear ⇒ رد.
- محیط/پیش‌نیاز: T؛ fixture dmsetup با target linear.
- رویه: بررسی را اجرا کن.
- نتیجهٔ موردانتظار: **RC=۱** (swap/tmp)؛ هرگز PASS.
- شواهد: لاگ T + dmsetup table.
- شرط توقف: هر PASS. rollback: طبق N73.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N75 — LUKS + crypt/integrity-separate
- FIX/منبع: v5.19 FIX 02
- هدف: integrity-separate به‌جای crypt خالص ⇒ رد.
- محیط/پیش‌نیاز: T؛ fixture table با target integrity مستقل.
- رویه: بررسی را اجرا کن.
- نتیجهٔ موردانتظار: **RC=۱**؛ integrity هرگز مدرک رمزنگاری محسوب نمی‌شود.
- شواهد: لاگ T + table dump.
- شرط توقف: هر PASS. rollback: N73.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N76 — LUKS + gap
- FIX/منبع: v5.19 FIX 02
- هدف: gap در پوشش [0,end) ⇒ رد.
- محیط/پیش‌نیاز: T؛ fixture table با gap.
- رویه: بررسی را اجرا کن.
- نتیجهٔ موردانتظار: **RC=۱**؛ پوشش ناپیوسته هرگز PASS.
- شواهد: لاگ T + table + محاسبهٔ coverage.
- شرط توقف: هر PASS. rollback: N73.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N77 — LUKS + overlap
- FIX/منبع: v5.19 FIX 02
- هدف: overlap در segmentها ⇒ رد.
- محیط/پیش‌نیاز: T؛ fixture table با overlap.
- رویه: بررسی را اجرا کن.
- نتیجهٔ موردانتظار: **RC=۱**.
- شواهد: لاگ T + table.
- شرط توقف: هر PASS. rollback: N73.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N78 — LUKS (ردیف mapper) + all-crypt
- FIX/منبع: v5.19 FIX 05
- هدف: all-crypt روی ردیف mapper (ext4_on_mapper) ⇒ ۰.
- محیط/پیش‌نیاز: T؛ fixture mapper row + ext4.
- رویه: بررسی.
- نتیجهٔ موردانتظار: **RC=۰**؛ اثبات فقط با table کامل (نه وجود LUKS).
- شواهد: لاگ T + lsblk/dmsetup dumps.
- شرط توقف: هر PASS بدون table کامل. rollback: N73.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N79 — LUKS (mapper row) + crypt/linear
- FIX/منبع: v5.19 FIX 05
- هدف: mapper row با linear ⇒ رد.
- محیط/پیش‌نیاز: T.
- رویه: بررسی.
- نتیجهٔ موردانتظار: **RC=۱**.
- شواهد: لاگ T + table.
- شرط توقف: هر PASS. rollback: N73.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N80 — crypt-only ancestry + all-crypt ⇒ ۰
- FIX/منبع: v5.19 FIX 01/03
- هدف: ancestry فقط-crypt + table تمام‌crypt ⇒ RC=۰.
- محیط/پیش‌نیاز: T؛ fixture loop/mapper crypt-only.
- رویه: بررسی.
- نتیجهٔ موردانتظار: **RC=۰** (هنوز فقط با table کامل؛ نه فقط ancestry).
- شواهد: لاگ T.
- شرط توقف: هر PASS نادرست. rollback: N73.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N81 — crypt-only ancestry + crypt/linear ⇒ ۱
- FIX/منبع: v5.19 FIX 01/03
- هدف: ancestry crypt-only با linear ⇒ رد.
- محیط/پیش‌نیاز: T.
- رویه: بررسی.
- نتیجهٔ موردانتظار: **RC=۱**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: N73.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N82 — crypt-only ancestry + integrity-only ⇒ ۱
- FIX/منبع: v5.19 FIX 02
- هدف: ancestry با integrity فقط ⇒ رد.
- محیط/پیش‌نیاز: T.
- رویه: بررسی.
- نتیجهٔ موردانتظار: **RC=۱**؛ integrity هرگز اثبات رمزنگاری نیست.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: N73.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N83 — swap partition + all-crypt ⇒ ۰
- FIX/منبع: v5.19 FIX 01 (swap)
- هدف: swap روی partition تمام-crypt ⇒ RC=۰ (بهترین حالت با swap روشن).
- محیط/پیش‌نیاز: T؛ swap روشن روی LUKS واقعی (تصمیم Owner §۲۴ #۲۸) یا fixture.
- رویه: swap partition بساز؛ بررسی swap_policy_check را اجرا کن.
- نتیجهٔ موردانتظار: **RC=۰** با ثبت در H1.
- شواهد: لاگ T + /proc/swaps + table.
- شرط توقف: هر PASS بدون اثبات کامل. rollback: خاموش‌کردن swap تست.
- مجوز Owner: فقط مجوز T + تصمیم swap (§۲۴ #۲۸). طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N84 — swap partition + crypt/linear ⇒ ۹۰ (Gate متوقف؛ هرگز PASS)
- FIX/منبع: v5.19 FIX 01 (swap) · hard-stop 90
- هدف: جدول linear روی swap ⇒ Gate متوقف (۹۰)، هرگز PASS.
- محیط/پیش‌نیاز: T + تصمیم Owner (swap روشن).
- رویه: fixture linear؛ بررسی.
- نتیجهٔ موردانتظار: **RC=۹۰**؛ Gate می‌ایستد؛ ادامهٔ خودکار ممنوع.
- شواهد: لاگ T + exit 90 + عدم ادامه T.
- شرط توقف: هر PASS/ادامه. rollback: خاموش‌کردن swap تست.
- مجوز Owner: فقط مجوز T + تصمیم swap. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N85 — swap partition + crypt+integrity-separate ⇒ ۹۰
- FIX/منبع: v5.19 FIX 02 (swap)
- هدف: integrity-separate روی swap ⇒ ۹۰.
- محیط/پیش‌نیاز: T.
- رویه: fixture.
- نتیجهٔ موردانتظار: **RC=۹۰**.
- شواهد: لاگ T + table.
- شرط توقف: هر PASS. rollback: خاموش swap.
- مجوز Owner: فقط مجوز T + تصمیم swap. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N86 — swap partition + gap ⇒ ۹۰
- FIX/منبع: v5.19 FIX 02 (swap)
- هدف: gap در coverage swap ⇒ ۹۰.
- محیط/پیش‌نیاز: T.
- رویه: fixture.
- نتیجهٔ موردانتظار: **RC=۹۰**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: خاموش swap.
- مجوز Owner: فقط مجوز T + تصمیم swap. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N87 — swap partition + overlap ⇒ ۹۰
- FIX/منبع: v5.19 FIX 02 (swap)
- هدف: overlap ⇒ ۹۰.
- محیط/پیش‌نیاز: T.
- رویه: fixture.
- نتیجهٔ موردانتظار: **RC=۹۰**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: خاموش swap.
- مجوز Owner: فقط مجوز T + تصمیم swap. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N88 — swap partition + dmsetup شکست ⇒ ۹۱
- FIX/منبع: v5.19 FIX 01 (swap) · dmsetup strict
- هدف: dmsetup شکست/malformed در بررسی swap ⇒ ۹۱.
- محیط/پیش‌نیاز: T یا bin_nodm.
- رویه: fixture dmsetup شکست.
- نتیجهٔ موردانتظار: **RC=۹۱** (exit-silent روی میزبان اثبات‌نشده عمدی است).
- شواهد: لاگ T + stderr dmsetup.
- شرط توقف: هر PASS. rollback: خاموش swap.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N89 — swap partition + dmsetup malformed ⇒ ۹۱
- FIX/منبع: v5.19 FIX 01 (swap)
- هدف: خروجی malformed dmsetup ⇒ ۹۱.
- محیط/پیش‌نیاز: T.
- رویه: fixture table مالفورمد (NUL/عدد نامعتبر/length صفر/شروع≠۰/جدول خالی).
- نتیجهٔ موردانتظار: **RC=۹۱** (هرحالت malformed غیر از zero-len/start≠۰ که ⇒۱ هستند؛ جدول خالی ⇒ ۹۱).
- شواهد: لاگ T هر sub-fixture.
- شرط توقف: هر PASS. rollback: خاموش swap.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N90 — swapfile backing all-crypt ⇒ ۰
- FIX/منبع: v5.19 FIX 01 (swapfile) · backing-file crypt proof
- هدف: swapfile روی backing تمام-crypt ⇒ RC=۰.
- محیط/پیش‌نیاز: T؛ swapfile روی فایل‌سیستم LUKS.
- رویه: swapfile بساز؛ backing device crypt ancestry چک.
- نتیجهٔ موردانتظار: **RC=۰**؛ evidence: backing all-crypt + start=۰/length>۰.
- شواهد: لاگ T + findmnt/lsblk backing.
- شرط توقف: هر PASS بدون backing crypt. rollback: حذف swapfile تست.
- مجوز Owner: فقط مجوز T + تصمیم swap. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N91 — swapfile backing crypt/linear یا بدون crypt ⇒ ۹۰
- FIX/منبع: v5.19 FIX 01 (swapfile)
- هدف: swapfile backing با linear یا plain ⇒ ۹۰.
- محیط/پیش‌نیاز: T.
- رویه: fixtureهای crypt/linear و plain.
- نتیجهٔ موردانتظار: **RC=۹۰**؛ Gate می‌ایستد.
- شواهد: لاگ T + backing dumps.
- شرط توقف: هر PASS. rollback: حذف swapfile تست.
- مجوز Owner: فقط مجوز T + تصمیم swap. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N92 — swapfile + dmsetup شکست/غایب ⇒ ۹۱
- FIX/منبع: v5.19 FIX 01 (swapfile) · bin_nodm
- هدف: dmsetup شکست/غایب در مسیر swapfile ⇒ ۹۱.
- محیط/پیش‌نیاز: T یا bin_nodm (no-dmsetup).
- رویه: بررسی با dmsetup absent.
- نتیجهٔ موردانتظار: **RC=۹۱** (هرگز PASS؛ در نبود dmsetup اثبات TMP/swap ممکن نیست).
- شواهد: لاگ T (۶/۶ در QC استاتیک ثبت‌شده در §۲۸-ح V13/CP) + bin_nodm output.
- شرط توقف: هر PASS. rollback: حذف swapfile تست.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N93 — fscrypt دو خط «Encrypted: yes» ⇒ ۹۱ (§۲۸-ح V9-19؛ D6)
- FIX/منبع: v5.19 FIX 04 · fscrypt strict parser
- هدف: خروجی مبهم/تکراری fscrypt هرگز PASS نشود.
- محیط/پیش‌نیاز: T؛ ext4/f2fs/btrfs با fscrypt؛ fixture status دو خط yes.
- رویه: اجرای واقعی `fscrypt status` روی دایرکتوری رمزشده؛ fixture دو خط yes.
- نتیجهٔ موردانتظار: **RC=۹۱** (malformed/duplicate)؛ نه PASS.
- شواهد: لاگ T + خروجی fscrypt status.
- شرط توقف: هر PASS. rollback: آزمون در دایرکتوری دورریختنی.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N94 — fscrypt yes+no ترکیبی ⇒ ۹۱ (D7)
- FIX/منبع: v5.19 FIX 04
- هدف: تناقض yes/no شناسایی شود.
- محیط/پیش‌نیاز: T.
- رویه: fixture ترکیبی yes+no.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T + status output.
- شرط توقف: هر PASS. rollback: N93.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N95 — fscrypt no-only ⇒ ۱ (D8)
- FIX/منبع: v5.19 FIX 04
- هدف: fscrypt فعال‌نبودن به‌صورت RC=۱ ثبت شود.
- محیط/پیش‌نیاز: T.
- رویه: `fscrypt status` روی دایرکتوری غیررمزشده.
- نتیجهٔ موردانتظار: **RC=۱** (صریح؛ نه UNKNOWN/۹۱).
- شواهد: لاگ T + status output.
- شرط توقف: هر RC≠۱. rollback: N93.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**
---
# گروه E — N96–N125 (v5.20 FIX 01/02/03 — swap با YK_TMP_ALLOW_SWAP + fscrypt strict + counting/gate)

منبع: بندهای «v5.20 FIX 01/02/03 fixtures (N96–N125)» + «### ۲۸-ح QC v5.20» Candidate. **همه در QC با استاب اجرا شدند (§۲۸-ح V10–V15؛ raw: raw-delivery-run/suite_B_out.txt · suite_raw_out.txt · negative_waived.sh)؛ روی سیستم واقعی فقط در T معنا دارند.** پرچم `YK_TMP_ALLOW_SWAP=1` یک waiver است تصمیم Owner است (§۲۴ #۲۸) — هرگز به معنی PASS.

### N96 — swap partition بدون رمزنگاری + YK_TMP_ALLOW_SWAP=1 ⇒ WAIVED_UNENCRYPTED_SWAP (RC=0)
- FIX/منبع: v5.20 FIX 01
- هدف: swap بدون اثبات رمزنگاری + waiver Owner ⇒ **WAIVED_UNENCRYPTED_SWAP** (RC=۰؛ ثبت H1 الزامی؛ هرگز PASS).
- محیط/پیش‌نیاز: T؛ swap partition plain یا fixture؛ پرچم Owner لازم است (§۲۴ #۲۸).
- رویه: swap روشن بدون LUKS؛ با flag؛ بررسی.
- نتیجهٔ موردانتظار: **WAIVED_UNENCRYPTED_SWAP**؛ H1 waiver ثبت می‌کند؛ توکن PASS هرگز ظاهر نمی‌شود (gate منفی N122 تأیید می‌کند).
- شواهد: لاگ T + خروجی temp-policy + ثبت waiver در H1.
- شرط توقف: هر WW=PASS/هر قبول بدون ثبت H1. rollback: خاموش swap.
- مجوز Owner: مجوز T + تصمیمِ سیاست swap/waiver. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N97 — swap partition بدون رمزنگاری، بدون flag ⇒ ۹۰
- FIX/منبع: v5.20 FIX 01
- هدف: بدون waiver Owner swap plain ⇒ Gate متوقف (۹۰).
- محیط/پیش‌نیاز: T.
- رویه: همان N96 بدون flag.
- نتیجهٔ موردانتظار: **RC=۹۰**؛ هرگز PASS؛ هیچ ادامه خودکار.
- شواهد: لاگ T + exit 90.
- شرط توقف: هر PASS. rollback: خاموش swap.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N98 — swapfile بدون رمزنگاری + flag ⇒ WAIVED
- FIX/منبع: v5.20 FIX 01
- هدف: swapfile plain + waiver ⇒ WAIVED ثبت H1.
- محیط/پیش‌نیاز: T؛ swapfile plain.
- رویه: swapfile plain + flag؛ بررسی.
- نتیجهٔ موردانتظار: **WAIVED_UNENCRYPTED_SWAP**؛ never PASS.
- شواهد: لاگ T + waiver در H1.
- شرط توقف: هر WW=PASS. rollback: حذف swapfile تست.
- مجوز Owner: مجوز T + تصمیم waiver. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N99 — swapfile بدون رمزنگاری، بدون flag ⇒ ۹۰
- FIX/منبع: v5.20 FIX 01
- هدف: swapfile plain بدون waiver ⇒ ۹۰.
- محیط/پیش‌نیاز: T.
- رویه: همان بدون flag.
- نتیجهٔ موردانتظار: **RC=۹۰**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: حذف swapfile تست.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N100 — swap partition crypt/linear + flag ⇒ WAIVED
- FIX/منبع: v5.20 FIX 01
- هدف: table linear + waiver ⇒ WAIVED (نه PASS).
- محیط/پیش‌نیاز: T + flag Owner.
- رویه: fixture linear + flag.
- نتیجهٔ موردانتظار: **WAIVED_UNENCRYPTED_SWAP**.
- شواهد: لاگ T + waiver.
- شرط توقف: هر PASS. rollback: خاموش swap.
- مجوز Owner: مجوز T + تصمیم waiver. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N101 — swapfile crypt/linear + flag ⇒ WAIVED
- FIX/منبع: v5.20 FIX 01
- هدف: backing/table linear + waiver ⇒ WAIVED.
- محیط/پیش‌نیاز: T + flag Owner.
- رویه: fixture.
- نتیجهٔ موردانتظار: **WAIVED_UNENCRYPTED_SWAP**.
- شواهد: لاگ T + waiver.
- شرط توقف: هر PASS. rollback: حذف swapfile.
- مجوز Owner: مجوز T + تصمیم waiver. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N102 — NFS + flag ⇒ ۹۱
- FIX/منبع: v5.20 FIX 01
- هدف: swap روی NFS هرگز با flag مجاز نشود.
- محیط/پیش‌نیاز: T؛ NFS mount (در T) یا fixture findmnt_nfs.
- رویه: بررسی با flag روی NFS.
- نتیجهٔ موردانتظار: **RC=۹۱** (fail-closed؛ network fs هرگز).
- شواهد: لاگ T + findmnt output.
- شرط توقف: هر PASS/۹۰. rollback: umount fixture.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N103 — CIFS + flag ⇒ ۹۱
- FIX/منبع: v5.20 FIX 01
- هدف: swap روی CIFS ممنوع حتی با flag.
- محیط/پیش‌نیاز: T یا fixture findmnt_cifs.
- رویه: بررسی.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: umount.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N104 — Overlay + flag ⇒ ۹۱
- FIX/منبع: v5.20 FIX 01
- هدف: overlay fs ممنوع حتی با flag.
- محیط/پیش‌نیاز: T یا fixture overlay.
- رویه: بررسی.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: نیست.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N105 — SOURCE ناشناخته («none»/«tmpfs») + flag ⇒ ۹۱
- FIX/منبع: v5.20 FIX 01
- هدف: source بدون هویت ممنوع حتی با flag.
- محیط/پیش‌نیاز: T یا fixture findmnt_unknown.
- رویه: بررسی.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: نیست.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N106 — malformed findmnt (دو رکورد) + flag ⇒ ۹۱
- FIX/منبع: v5.20 FIX 01
- هدف: findmnt دو رکوردی با flag ⇒ ۹۱.
- محیط/پیش‌نیاز: T یا fixture findmnt_malformed.
- رویه: بررسی.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T + findmnt_raw_extra.
- شرط توقف: هر PASS. rollback: نیست.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N107 — malformed findmnt (garbage) + flag ⇒ ۹۱
- FIX/منبع: v5.20 FIX 01
- هدف: garbage findmnt با flag ⇒ ۹۱.
- محیط/پیش‌نیاز: T یا fixture findmnt_garbage.
- رویه: بررسی.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: نیست.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N108 — dmsetup شکست/غایب + flag ⇒ ۹۱
- FIX/منبع: v5.20 FIX 01
- هدف: نبود/شکست dmsetup ⇒ ۹۱ هرگز PASS.
- محیط/پیش‌نیاز: T یا bin_nodm.
- رویه: بررسی با dmsetup absent.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T (۶/۶ در QC؛ §۲۸-ح V13) + bin_nodm output.
- شرط توقف: هر PASS. rollback: نیست.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N109 — fscrypt Encrypted: yes ⇒ ۰
- FIX/منبع: v5.20 FIX 02
- هدف: exactly-one canonical `Encrypted: yes` ⇒ RC=۰.
- محیط/پیش‌نیاز: T؛ ext4/f2fs/btrfs واقعی با fscrypt.
- رویه: fixture status یک خط yes.
- نتیجهٔ موردانتظار: **RC=۰**.
- شواهد: لاگ T + status output.
- شرط توقف: هر چیز غیر canonical ⇒ ۹۱. rollback: آزمون دایرکتوری دورریختنی.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N110 — fscrypt Encrypted: no ⇒ ۱
- FIX/منبع: v5.20 FIX 02
- هدف: exactly-one canonical `Encrypted: no` ⇒ RC=۱.
- محیط/پیش‌نیاز: T.
- رویه: fixture status یک خط no.
- نتیجهٔ موردانتظار: **RC=۱** (صریح).
- شواهد: لاگ T + status.
- شرط توقف: هر RC≠۱. rollback: N109.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N111 — fscrypt 2× Encrypted: yes ⇒ ۹۱
- FIX/منبع: v5.20 FIX 02
- هدف: تکرار خط yes ⇒ ۹۱.
- محیط/پیش‌نیاز: T.
- رویه: fixture دو خط yes.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: N109.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N112 — fscrypt yes+no ⇒ ۹۱
- FIX/منبع: v5.20 FIX 02
- هدف: تناقض ⇒ ۹۱.
- محیط/پیش‌نیاز: T.
- رویه: fixture yes+no.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: N109.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N113 — fscrypt yes+maybe ⇒ ۹۱
- FIX/منبع: v5.20 FIX 02
- هدف: maybe با yes ⇒ ۹۱.
- محیط/پیش‌نیاز: T.
- رویه: fixture yes+maybe.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: N109.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N114 — fscrypt no+maybe ⇒ ۹۱
- FIX/منبع: v5.20 FIX 02
- هدف: maybe با no ⇒ ۹۱.
- محیط/پیش‌نیاز: T.
- رویه: fixture no+maybe.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: N109.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N115 — fscrypt yes+garbage-suffix (`Encrypted: yes unexpected`) ⇒ ۹۱
- FIX/منبع: v5.20 FIX 02
- هدف: پسوند garbage ⇒ رد.
- محیط/پیش‌نیاز: T.
- رویه: fixture yes+garbage.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: N109.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N116 — fscrypt no+garbage-suffix ⇒ ۹۱
- FIX/منبع: v5.20 FIX 02
- هدف: پسوند garbage روی no ⇒ رد.
- محیط/پیش‌نیاز: T.
- رویه: fixture no+garbage.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: N109.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N117 — fscrypt bare `Encrypted:` ⇒ ۹۱
- FIX/منبع: v5.20 FIX 02
- هدف: خط خالی Encrypted ⇒ ۹۱.
- محیط/پیش‌نیاز: T.
- رویه: fixture bare.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: N109.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N118 — fscrypt maybe-only (`Encrypted: maybe`) ⇒ ۹۱
- FIX/منبع: v5.20 FIX 02
- هدف: maybe تنها ⇒ ۹۱.
- محیط/پیش‌نیاز: T.
- رویه: fixture maybe-only.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: N109.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N119 — fscrypt خروجی خالی ⇒ ۹۱
- FIX/منبع: v5.20 FIX 02
- هدف: stdout خالی (ابزار شکسته/no output) ⇒ ۹۱.
- محیط/پیش‌نیاز: T.
- رویه: fixture empty.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T (wc-c=0).
- شرط توقف: هر PASS. rollback: N109.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N120 — fscrypt خط Encrypted غایب (ambiguous) ⇒ ۹۱
- FIX/منبع: v5.20 FIX 02
- هدف: بدون خط canonical ⇒ ۹۱.
- محیط/پیش‌نیاز: T.
- رویه: fixture بدون خط Encrypted.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: N109.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N121 — fscrypt rc≠۰ (ابزار شکسته) ⇒ ۹۱
- FIX/منبع: v5.20 FIX 02
- هدف: خروج غیرصفر ابزار ⇒ ۹۱.
- محیط/پیش‌نیاز: T یا stub rc≠۰.
- رویه: stub fscrypt rc=1/2/…
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: N109.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N122 — هیچ خروجی WAIVED_UNENCRYPTED_SWAP توکن PASS ندارد (negative gate؛ ۸/۸)
- FIX/منبع: v5.20 FIX 03 · گیت منفی regions
- هدف: ثابت ماندن عدم false-PASS در مسیر waiver.
- محیط/پیش‌نیاز: **اجراشده (استاتیک/دو region)**؛ مربوط به تست‌های N96/N98/N100/N101.
- رویه: گیت منفی روی هر دو region نهایی (۸/۸) اجرا شده — ثبت در §۲۸-ح V12/V14 و negative_waived.sh.
- نتیجهٔ موردانتظار: هیچ خروجی WAIVED حاوی توکن PASS نیست؛ ۸/۸ OK.
- شواهد: `raw-delivery-run/…` (§۲۸-ح) + خروجی negative_waived؛ **T واقعی اجرا نشده**.
- شرط توقف: هر token PASS ⇒ halt + گزارش. rollback: نیست.
- مجوز Owner: فقط مجوز T (تکرار در T). طبقه‌بندی: **ALREADY_VALIDATED_WITH_EVIDENCE** (استاتیک/ns فقط — هرگز PASS-T نیست)

### N123 — شمارش تمام Suiteها از خروجی واقعی runner
- FIX/منبع: v5.20 FIX 03 · count source of truth
- هدف: تعداد PASSها فقط از runner واقعی استخراج شود (نه دستی).
- محیط/پیش‌نیاز: اجراشده (سند/runner).
- رویه: `testenv/compute_suite_total.py` + strict fullmatch parser روی runner outputs.
- نتیجهٔ موردانتظار: v5.20 = ۱۵۴ اجرای واقعی (base ۷۶+…)؛ ثبت §۲۸-ح/§۳۷-۳.
- شواهد: REPRODUCE.log + compute_suite_total.py خروجی؛ **T واقعی اجرا نشده**.
- شرط توقف: هر شمارش دستی/غیر runner. rollback: نیست.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **ALREADY_VALIDATED_WITH_EVIDENCE** (استاتیک/سند)

### N124 — §۲۸-ز اصلاح شد؛ §۳۷-۳ بازنویسی شد (counting/negative gate)
- FIX/منبع: v5.20 FIX 03 · document correction
- هدف: جایگزینی شمارش‌های کهنه با منبع شمارش واحد §۲۸-ح.
- محیط/پیش‌نیاز: اجراشده (ویراست سندی).
- رویه: بازنویسی §۳۷-۳ + اشاره به §۲۸-ح.
- نتیجهٔ موردانتظار: اعداد جاری = ۱۹۴ (v5.21)؛ QC v5.20 = ۱۵۴ تاریخ؛ تناقض پاسخ داده شده.
- شواهد: متن Candidate §۲۸-ح/§۳۷-۳؛ اثبات byte-level در manifest بسته؛ **T واقعی اجرا نشده**.
- شرط توقف: هر شمارش نامطابق manifest. rollback: نیست.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **ALREADY_VALIDATED_WITH_EVIDENCE** (سند/QC)

### N125 — parity regions بازاستخراج (sha256 زیر §۳۷-۳)
- FIX/منبع: v5.20 FIX 03 · Frozen Region pins
- هدف: byte-identity Backup≡Restore و ثبات Pinها تأیید و ثبت شود.
- محیط/پیش‌نیاز: اجراشده (بازاستخراج + sha256).
- رویه: extract_regions.py + sha256.
- نتیجهٔ موردانتظار: sha256 = 46326e8e… ؛ 796L/82,001B؛ دو region یکسان.
- شواهد: REPRODUCE.log مرحلهٔ ۱ + extract_regions خروجی + این گزارش §۲ BASELINE_VERIFICATION.md.
- شرط توقف: هر اختلاف. rollback: نیست.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **ALREADY_VALIDATED_WITH_EVIDENCE** (استاتیک/parity؛ هرگز PASS-T)
---
# گروه F — N126–N145 (v5.21 FIX 01/02/03 — swap identity + findmnt strict + fscrypt case-insensitive + counting/negative gate e2e/parity)

منبع: بند «v5.21 FIX 01/02/03 fixtures (N126–N145)» + «### ۲۸-ط QC v5.21» (V1-21..V17-21) Candidate. **همه در QC v5.21 با استاب/ns اجرا شدند (suite_B_out.txt ۹۰/۹۰؛ matrix21.sh؛ e2e21.sh; negative_waived.sh ۸/۸؛ bin_nodm_guards.sh ۶/۶)؛ روی سیستم واقعی فقط در T معنا دارند.** Decision waiver همان §۲۴ #۲۸ اتکا دارد.

### N126 — swap partition FSTYPE ناموفق/خالی/نامعتبر + flag ⇒ ۹۱
- FIX/منبع: v5.21 FIX 01(الف) (§۲۸-ط V10–V12)
- هدف: FSTYPE نامعتبر در swap partition هرگز waiver نشود.
- محیط/پیش‌نیاز: T + پرچم Owner (برای سنجش شاخهٔ flag) یا بدون flag.
- رویه: fixture findmnt با FSTYPE=mysteryfs/خالی/invalid + flag؛ بررسی.
- نتیجهٔ موردانتظار: **RC=۹۱** (fail-closed).
- شواهد: لاگ T هر sub-fixture.
- شرط توقف: هر WAIVED/PASS. rollback: خاموش swap.
- مجوز Owner: مجوز T (+ تصمیم waiver برای سنجش flag path). طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N127 — crypt/linear partition با MAJ:MIN نامعتبر + flag ⇒ ۹۱
- FIX/منبع: v5.21 FIX 01(ب)
- هدف: MAJ:MIN نامعتبر ⇒ رد.
- محیط/پیش‌نیاز: T.
- رویه: fixture majmin invalid (lead blank/multi/noeol) + flag.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T + findmnt output.
- شرط توقف: هر WAIVED/PASS. rollback: خاموش swap.
- مجوز Owner: مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N128 — crypt/linear با TYPE نامعتبر + flag ⇒ ۹۱
- FIX/منبع: v5.21 FIX 01(ج)
- هدف: lsblk TYPE نامعتبر ⇒ رد.
- محیط/پیش‌نیاز: T.
- رویه: fixture STUB_DEVTYPE=xyz + flag.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: خاموش swap.
- مجوز Owner: مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N129 — crypt/linear با FSTYPE خالی + flag ⇒ ۹۱
- FIX/منبع: v5.21 FIX 01(د)
- هدف: FSTYPE خالی ⇒ رد.
- محیط/پیش‌نیاز: T.
- رویه: fixture findmnt_blank/SCRATCH_EMPTY + flag.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: خاموش swap.
- مجوز Owner: مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N130 — all-crypt با MAJ:MIN/TYPE نامعتبر + flag ⇒ ۹۱
- FIX/منبع: v5.21 FIX 01(هـ)
- هدف: even all-crypt با identity نامعتبر ⇒ رد.
- محیط/پیش‌نیاز: T.
- رویه: fixture ترکیبی + flag.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: خاموش swap.
- مجوز Owner: مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N131 — findmnt extra-column (`/dev/sda1 ext4 extra-column`) + flag ⇒ ۹۱
- FIX/منبع: v5.21 FIX 01(و)
- هدف: NF≠۲ findmnt swap file ⇒ رد.
- محیط/پیش‌نیاز: T یا fixture findmnt_raw_extra/snap_extracol.
- رویه: بررسی با flag.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T + output.
- شرط توقف: هر WAIVED/PASS. rollback: نیست.
- مجوز Owner: مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N132 — findmnt یک‌ستونی + flag ⇒ ۹۱
- FIX/منبع: v5.21 FIX 01(ز)
- هدف: findmnt ۱ ستونه ⇒ رد.
- محیط/پیش‌نیاز: T یا fixture findmnt_raw_onecol.
- رویه: بررسی.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: نیست.
- مجوز Owner: مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N133 — findmnt خروجی خالی + flag ⇒ ۹۱
- FIX/منبع: v5.21 FIX 01(ح)
- هدف: stdout خالی ⇒ ۹۱.
- محیط/پیش‌نیاز: T یا fixture findmnt_raw_empty/SCRATCH_EMPTY.
- رویه: بررسی.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: نیست.
- مجوز Owner: مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N134 — findmnt دقیقاً ۲ فیلد + flag ⇒ ۰ (WAIVED)
- FIX/منبع: v5.21 FIX 01(ط) · NF==۲ is accepted-shape
- هدف: شکل دقیق ۲ فیلدی با flag ⇒ WAIVED (RC=۰) فقط اگر NF==۲ و FSTYPE شناخته‌شده و swap plain/linear.
- محیط/پیش‌نیاز: T + پرچم Owner waiver.
- رویه: fixture findmnt_raw_ok + swap plain + flag.
- نتیجهٔ موردانتظار: **WAIVED_UNENCRYPTED_SWAP** (RC=۰)؛ هرگز PASS؛ ثبت H1 الزامی.
- شواهد: لاگ T + waiver در H1.
- شرط توقف: هر token PASS/هر ۲-فیلدیِ رد. rollback: خاموش swap تست.
- مجوز Owner: مجوز T + تصمیم waiver. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N135 — crypt/linear swapfile backing با MAJ:MIN نامعتبر + flag ⇒ ۹۱
- FIX/منبع: v5.21 FIX 01(ی)
- هدف: backing identity نامعتبر swapfile ⇒ رد.
- محیط/پیش‌نیاز: T.
- رویه: fixture MAJ:MIN نامعتبر backing + flag.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: حذف swapfile تست.
- مجوز Owner: مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N136 — swap partition دقیقاً-۲-فیلدی اما FSTYPE شبکه‌ای/overlay ⇒ ۹۱
- FIX/منبع: v5.21 FIX 01 · network/overlay با NF==۲ همچنان رد
- هدف: NF==۲ به‌خودیِ‌خود کافی نیست؛ FSTYPE شبکه‌ای/overlay/ناشناخته ⇒ ۹۱.
- محیط/پیش‌نیاز: T یا fixture findmnt_nfs/cifs/overlay + flag.
- رویه: بررسی با flag.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: نیست.
- مجوز Owner: مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N137 — swap partition NF==۲ + FSTYPE محلی شناخته‌شده + flag ⇒ WAIVED
- FIX/منبع: v5.21 FIX 01 · تنها مسیر waiver
- هدف: فقط مسیر legitimate waiver (NF==۲ + ext4/xfs/... + swap plain/linear + flag) ⇒ WAIVED.
- محیط/پیش‌نیاز: T + flag Owner.
- رویه: fixture findmnt_raw_ok (ext4) + swap plain + flag.
- نتیجهٔ موردانتظار: **WAIVED_UNENCRYPTED_SWAP**؛ هرگز PASS.
- شواهد: لاگ T + waiver در H1.
- شرط توقف: هر waiver خارج از این مسیر. rollback: خاموش swap تست.
- مجوز Owner: مجوز T + تصمیم waiver. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N138 — fscrypt `Encrypted: yes` + `ENCRYPTED: maybe` ⇒ ۹۱
- FIX/منبع: v5.21 FIX 02 · case-insensitive strict
- هدف: هر خط غیر canonical (حتی با case متفاوت) ⇒ رد.
- محیط/پیش‌نیاز: T یا fixture.
- رویه: fixture yes+ENCRYPTED: maybe.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: N109.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N139 — fscrypt `Encrypted: yes` + `EnCrYpTeD: no` ⇒ ۹۱
- FIX/منبع: v5.21 FIX 02
- هدف: mixed-case no ⇒ رد.
- محیط/پیش‌نیاز: T.
- رویه: fixture.
- نتیجهٔ موردانتظار: **RC=۹۱**.
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: N109.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N140 — fscrypt `ENCRYPTED: yes` (تمام‌بزرگ) ⇒ ۹۱
- FIX/منبع: v5.21 FIX 02
- هدف: تمام‌بزرگ yes ⇒ رد.
- محیط/پیش‌نیاز: T.
- رویه: fixture ENCRYPTED: yes.
- نتیجهٔ موردانتظار: **RC=۹۱** (فقط کل‌خط canonical پذیرفته می‌شود).
- شواهد: لاگ T.
- شرط توقف: هر PASS. rollback: N109.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N141 — fscrypt `encrypted: no` (تمام‌کوچک) ⇒ ۹۱
- FIX/منبع: v5.21 FIX 02
- هدف: تمام‌کوچک no ⇒ رد؛ و exactly-one canonical yes ⇒ ۰؛ canonical no ⇒ ۱ (کنترل‌های مثبت همان رفتار v5.20).
- محیط/پیش‌نیاز: T.
- رویه: fixtureهای `encrypted: no` + کنترل‌های canonical.
- نتیجهٔ موردانتظار: غیرcanonical ⇒ **۹۱**؛ exactly-one canonical yes ⇒ ۰؛ exactly-one canonical no ⇒ ۱.
- شواهد: لاگ T هر سه حالت.
- شرط توقف: هر PASS خارج از canonical. rollback: N109.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **BLOCKED_BY_PREREQUISITE**

### N142 — آزمون مسیر واقعی فراخوانی با `set -euo pipefail` (۶ سناریو × ۲ region + کنترل)
- FIX/منبع: v5.21 FIX 03(الف) · E2E invocation-path
- هدف: اثبات توقف مسیر فراخوانی واقعی در زمینه set -euo pipefail (۱۴/۱۴ در QC).
- محیط/پیش‌نیاز: اجراشده (ns ایزوله؛ ۶ سناریو × ۲ region = ۱۲ + direct-call کنترل EXIT=۹۰ ⇒ ۱۴/۱۴).
- رویه: e2e21.sh روی هر دو region (set -euo pipefail) — ثبت در §۲۸-ط V14/V15.
- نتیجهٔ موردانتظار: ۱۴/۱۴ PASS-as-expected (انتظار ۹۰/۹۱ و توقف)؛ هیچ متا-suite به‌جای مسیر واقعی قرار نگرفته.
- شواهد: `raw-delivery-run/suite_E2E_out.txt` (E2E ۱۴/۱۴) + e2e21.sh؛ **T واقعی اجرا نشده**.
- شرط توقف: هر اشفتگی در rc/کنترل. rollback: نیست.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **ALREADY_VALIDATED_WITH_EVIDENCE** (ns/e2e فقط — هرگز PASS-T)

### N143 — گیت منفی WAIVED⇒PASS مجدداً روی regions نهایی ⇒ ۸/۸
- FIX/منبع: v5.21 FIX 03(ب)
- هدف: همچنان no-PASS در waiver پس از تغییرات v5.21 (۸/۸).
- محیط/پیش‌نیاز: اجراشده (regions نهایی؛ هر دو region).
- رویه: negative_waived.sh روی هر دو region نهایی.
- نتیجهٔ موردانتظار: **۸/۸**؛ هیچ توکن PASS در خروجی WAIVED.
- شواهد: `raw-delivery-run/` مربوطه (§۲۸-ط V12/V13؛ negative_waived.sh)؛ **T واقعی اجرا نشده**.
- شرط توقف: هر PASS ⇒ halt. rollback: نیست.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **ALREADY_VALIDATED_WITH_EVIDENCE** (استاتیک/negative-gate؛ هرگز PASS-T)

### N144 — dmsetup غایب ⇒ ۹۱ (۶/۶)
- FIX/منبع: v5.21 FIX 03(ج)
- هدف: bin_nodm مسیر کامل را بپوشاند: dmsetup غایب ⇒ ۹۱ (TMP و SWAP)؛ هرگز PASS.
- محیط/پیش‌نیاز: اجراشده (bin_nodm/.yk-withhold).
- رویه: bin_nodm_guards.sh (۶/۶) — ثبت در §۲۸-ط V13.
- نتیجهٔ موردانتظار: **۶/۶**؛ PATH بدون dmsetup ⇒ همه شاخه‌ها ۹۱.
- شواهد: suite_R/VT/bin_nodm خروجی (§۲۸-ط) + `raw-delivery-run/suite_R17_out.txt`/bin_nodm؛ **T واقعی اجرا نشده**.
- شرط توقف: هر PASS. rollback: نیست.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **ALREADY_VALIDATED_WITH_EVIDENCE** (stub bin_nodm؛ هرگز PASS-T)

### N145 — parity regions از فایل نهایی بازاستخراج (SHA زیر §۳۷-۳)
- FIX/منبع: v5.21 FIX 03(د) · Frozen Region Integrity Pin
- هدف: استخراج regionها از Candidate **نهایی** و pin sha256/خط/بایت در §۳۷-۳.
- محیط/پیش‌نیاز: اجراشده (بازاستخراج از فایل نهایی).
- رویه: extract_regions.py + sha256 + wc + cmp.
- نتیجهٔ موردانتظار: `46326e8e…` · ۷۹۶ خط · ۸۲٬۰۰۱ بایت؛ Backup≡Restore.
- شواهد: REPRODUCE.log مرحلهٔ ۱ + §۳۷-۳ Candidate + این گزارش BASELINE_VERIFICATION.md §۲.
- شرط توقف: هر اختلاف. rollback: نیست.
- مجوز Owner: فقط مجوز T. طبقه‌بندی: **ALREADY_VALIDATED_WITH_EVIDENCE** (استاتیک/parity؛ هرگز PASS-T)
---
# پیوست الف — تست‌های گارد احراز هویت مقصد G1–G12 (خارج از ۱۴۵؛ برای تکامل T الزامی)

منبع: «### ۲.۳-ب» Candidate (v5.9 FIX 01 + v5.10 FIX 10/11). این ۱۲ تست بخشی از ۱۴۵ سناریو (N1–N145) **نیستند** و باید همراه T به‌عنوان گیت مقصد اجرا شوند. همه `NEEDS TEST IN T` و `BLOCKED_BY_PREREQUISITE` (نیاز به محیط T بند ۲) — و G11/G12 همچنین نیازمند تأیید صریح Owner برای ساخت DB محلی هستند. هیچ‌کدام اجرا نشده‌اند.

| # | سناریو (خلاصه) | طبقه‌بندی | یادداشت مجوز |
|---|---|---|---|
| G1 | مقصد درست (local/supabase) ⇒ پذیرفته | BLOCKED_BY_PREREQUISITE | مجوز T |
| G2 | ref پروداکشن به‌جای drill ⇒ FATAL | BLOCKED_BY_PREREQUISITE | مجوز T + read-only گارد |
| G3 | endpoint اشتباه ⇒ FATAL | BLOCKED_BY_PREREQUISITE | مجوز T |
| G4 | نسخه/db اشتباه ⇒ FATAL | BLOCKED_BY_PREREQUISITE | مجوز T |
| G5 | canary≠0 ⇒ FATAL | BLOCKED_BY_PREREQUISITE | مجوز T |
| G6 | root.crt مفقود ⇒ FATAL | BLOCKED_BY_PREREQUISITE | مجوز T |
| G7 | پروژهٔ Supabase دورریختنی با SSL_ROOTCERT درست ⇒ ادامه (با تأیید Owner) | BLOCKED_BY_PREREQUISITE | Owner (chọn مقصد Drill — §۲۴ #۳۰) |
| G8 | pg محلی با پورت صریح ⇒ ادامه (با تأیید Owner) | BLOCKED_BY_PREREQUISITE | Owner (pg محلی — §۲۴ #۳۰) |
| G9 | supabase.com ref + SSL_ROOTCERT درست؛ env-strip ⇒ پذیرفته | BLOCKED_BY_PREREQUISITE | Owner |
| G10 | SSL_ROOTCERT مفق/غلط ⇒ FATAL | BLOCKED_BY_PREREQUISITE | مجوز T |
| G11 | محلی: DB مقصد موجود ⇒ FATAL (هرگز createdb) | BLOCKED_BY_PREREQUISITE | Owner (تأیید ساخت/حذف) |
| G12 | محلی: ساخت DB بدون `DRILL_CREATE_DB=1` ⇒ FATAL | BLOCKED_BY_OWNER_DECISION | Owner (تأیید صریح ساخت) |

---
# پیوست ب — نگاشت شواهد QC موجود (هرگز T نیست)

| شواهد (raw-delivery-run/) | محتوای ثبت‌شده | ارتباط با N |
|---|---|---|
| suite_A_out.txt | `TOTAL pass=76 fail=0` | سازگاری Suiteهای الف (غیر N) |
| suite_B_out.txt | `TOTAL pass=90 fail=0` | N109–N121/N126–N141 شاخه‌های TMP/fscrypt/swap (stub) |
| suite_raw_out.txt | `TOTAL pass=220 fail=0` | RAW matrix: N73–N92, N96–N108 شاخه‌های swap/LUKS/dmsetup |
| suite_E_out.txt / suite_E2E_out.txt | `46/46` · `E2E total pass=14 fail=0` | سناریوهای e2e/inv. path (N142) |
| suite_R17_out.txt | `R17-TOTAL pass=10 fail=0` | tool pinning (R17؛ نه N) |
| suite_F_out.txt / suite_F15_out.txt | ۲۴/۲۴ · ۵۲/۵۲ | FINAL remediation/پذیرش مالک (non-N) |
| suite_ACCOUNTING_out.txt | ۱۹۹/۱۹۹ | حسابداری Suiteها (ماوراء N) |
| header_selftest_out.txt | ۱۵/۱۵ assertions | candidate-header (M10–M15؛ non-N) |
| risk_namespace_* | ۸۳/۸۳ + ۱۴/۱۴ | risk namespace (non-N) |
| matrix21.sh · negative_waived.sh · e2e21.sh · bin_nodm_guards.sh · matrix.sh · errata_matrix.sh | runnerهای استاب‌محور | N73–N145 (§۲۸-ح/§۲۸-ط) |

**هیچ‌یک از این خروجی‌ها اجرای T نیستند.** PASSِ Suite ≠ PASSِ H1 ≠ PASSِ T. تمام ۱۴۵ سناریو در T اجرا نشده‌اند؛ هیچ‌کدام PASS خوانده نمی‌شود.

---
# پیوست ج — یادداشت‌های کنترل تغییر (CHANGE CONTROL)

- هیچ artifact پذیرفته‌شده‌ای (Candidate/Region/Gate/binaries/archives) تغییر نداشته است.
- نقص‌های مشاهده‌شده فقط در PHASE_02 deliverables ثبت شدند؛ هیچ تعمیری در این مأموریت اعمال نشد.
- هرگاه در اجرای آتی T (با مجوز Owner) شکستی رخ داد، همان بخش rollback و توقف لازم است؛ ادامهٔ خودکار ممنوع است.
- فایل‌های `/home/user/yehja/phase02-readiness/*` (دایرکتوری پروژهٔ وب) خارج از اسکوپند؛ دست نخورده‌اند؛ مصرف نشدند؛ سرنوشت با Owner/بازبین مستقل است.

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

> **بازنگری Remediation R12 (رفع دو defect ممیزی مستقل؛ ۲۰۲۶-۱۲-۲۶ (محتوای spec در ۱۲-۲۶)؛ همان PR #1):** بستهٔ PHASE_02 دو defect واقعی (نه مستنداتی) را با اصلاح query-level رفع کرد: (۱) مدل membership اکنون مسیرهای **MIXED** (پیشاوند all-SET + پسوند all-INHERIT؛ `via_mixed`) را می‌شناسد و reach کلاس‌های V3/V9e/V10a..c/LO4/LO5 به‌روز شد (`reach_class` اکنون شامل `MIXED`؛ PUBLIC/ineligible edges همچنان صفر ردیف)؛ (۲) همهٔ سایت‌های `aclexplode` در LO1..LO4 ستون‌های **`grantor`/`is_grantable`** دارند و LO5 قابلیت re-grant `SET`/`ALTER SYSTEM` روی `lo_compat_privileges` را صریحاً از `pg_parameter_acl` + closure (DIRECT_INHERIT/VIA_SET) گزارش می‌کند (`is_grantable=true` ⇒ **NOT read-only ⇒ BLOCKED**). اجرای واقعی روی کلاسترهای دورریختنی **PG16.16 و PG17.12** (socket-only؛ ۶۴/۶۴ CASE-OK هر دو موتور؛ دو engine-log جدید `verification-runtime-r12-pg16/17.txt`؛ R11 logs دست‌نخورده)؛ fixture/expectations/hashes/syntax/manifest بازساخته شد (۶۰/۶۰ hash؛ ۶۰/۶۰ parser ×۲؛ manifest 6/6). **محدودیت‌ها بدون تغییر: H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN · MERGE = NOT AUTHORIZED · Independent Review PENDING · R11-F1 OPEN.**

