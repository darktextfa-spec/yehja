# PHASE_02_READINESS_REPORT — Controlled T Readiness & Independent Gate Preparation (REMEDIATION R3 — 2026-12-23؛ هماهنگ‌شده با R5 — 2026-12-24)

**مأموریت:** PHASE 02 — CONTROLLED T READINESS & INDEPENDENT GATE PREPARATION (آمادگی/برنامه‌ریزی؛ **نه** مجوز اجرا).
**کانانیکال workspace (binding):** این بسته دقیقاً و فقط `/home/user/yehja/PHASE_02/` است. هیچ فایل «(1)/(2)/(3)» یا variant دیگری از شش سند یا manifest در این workspace **وجود ندارد** و هیچ نسخهٔ دیگری به‌عنوان canonical پذیرفته نمی‌شود؛ هر کپی بیرونی (از جمله آپلودهای audit) byte-identical نیست مگر با hash همین بسته مطابقت داشته باشد؛ **هیچ فایلی خارج از دامنهٔ این شش سند و `SHA256SUMS-PHASE_02.txt` تغییر داده نشد** — نه در این دور و نه در دورهای قبلی؛ **هیچ artifact پذیرفته‌شده‌ای (Candidate (13)، Frozen Regionهای پذیرفته‌شده، Gate source و binaries پذیرفته‌شده، archiveهای تاریخی، `PHASE_01_PLAN_v5.21.md`) تغییر داده نشد.**
**بازنگری:** این نسخه اصلاح‌های «NEEDS REMEDIATION» دور اول + دور دوم (R2) + پیگیری رد R2 + بازنگری R3 (۲۰۲۶-۱۲-۲۳) را اعمال می‌کند؛ scope صریحاً فقط شش سند و manifest است. **کانانیکال (مبنای Owner R3):** مجموعه‌ای که Owner در دستور R3 «R2 Follow-up» نامیده است — `BASELINE_VERIFICATION (5)` · `N1_N145_READINESS_MATRIX (5)` · `T_INDEPENDENT_GATE_SPEC (2)` · `OWNER_DECISIONS_AND_RISK_REGISTER (3)` · `CONTROLLED_T_EXECUTION_PLAN (3)` · `PHASE_02_READINESS_REPORT (5)` — دقیقاً همین شش فایل workspace است؛ **Baseline (4) و Matrix (4) اگر نگه‌داری شوند SUPERSEDED/NONCANONICAL‌اند**؛ suffixهای نام فایل هویت‌بخش نیستند، SHA-256 هویت‌بخش است؛ manifest قبلی (pre-R3) این نسخه را پوشش نمی‌دهد — manifest جدید از بایت‌های نهایی R3 ساخته و verify می‌شود.
**نقش نگارنده:** آماده‌سازیِ شواهد/برنامه/دروازه‌ها؛ **هیچ ادعای پذیرش/تأیید/authorization برای H1 یا T نمی‌کند.**
**بازبین مستقل:** ChatGPT (نسخهٔ پیگیری‌شده در انتظار re-verdict) · **تصمیم نهایی عملیاتی:** Owner.
**وضعیت گیت‌ها:** H1 = BLOCKED · T = BLOCKED · Production = FORBIDDEN (بی‌وقفه).
**بازنگری R5 (۲۰۲۶-۱۲-۲۴):** پس از verdict مستقل NEEDS REMEDIATION روی R4؛ چرخهٔ R5 موارد ۱–۱۲ دستور Owner را اعمال کرد (acyclic manifest model؛ V3/V4/V5 بازطراحی؛ C2/C3 SHA-256؛ Group B کامل؛ هم‌سانی شش سند؛ manifest بازساخت پس از آخرین تغییر). جزئیات: audit/INDEPENDENT_REVIEW_PACKET.md و audit/evidence/PHASE_02_R5/.

---

> **بازنگری Remediation R12 (رفع دو defect ممیزی مستقل؛ ۲۰۲۶-۱۲-۲۶ (محتوای spec در ۱۲-۲۶)؛ همان PR #1):** بستهٔ PHASE_02 دو defect واقعی (نه مستنداتی) را با اصلاح query-level رفع کرد: (۱) مدل membership اکنون مسیرهای **MIXED** (پیشاوند all-SET + پسوند all-INHERIT؛ `via_mixed`) را می‌شناسد و reach کلاس‌های V3/V9e/V10a..c/LO4/LO5 به‌روز شد (`reach_class` اکنون شامل `MIXED`؛ PUBLIC/ineligible edges همچنان صفر ردیف)؛ (۲) همهٔ سایت‌های `aclexplode` در LO1..LO4 ستون‌های **`grantor`/`is_grantable`** دارند و LO5 قابلیت re-grant `SET`/`ALTER SYSTEM` روی `lo_compat_privileges` را صریحاً از `pg_parameter_acl` + closure (DIRECT_INHERIT/VIA_SET) گزارش می‌کند (`is_grantable=true` ⇒ **NOT read-only ⇒ BLOCKED**). اجرای واقعی روی کلاسترهای دورریختنی **PG16.16 و PG17.12** (socket-only؛ ۶۴/۶۴ CASE-OK هر دو موتور؛ دو engine-log جدید `verification-runtime-r12-pg16/17.txt`؛ R11 logs دست‌نخورده)؛ fixture/expectations/hashes/syntax/manifest بازساخته شد (۶۰/۶۰ hash؛ ۶۰/۶۰ parser ×۲؛ manifest 6/6). **محدودیت‌ها بدون تغییر: H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN · MERGE = NOT AUTHORIZED · Independent Review PENDING · R11-F1 OPEN.**


## ۱) چکیدهٔ اجرایی (پس از Remediation)

(۱) baseline re-verified · (۲) ماتریس N1–N145: ۱۴۶ ردیف، شمارش اصلاح‌شدهٔ ۱۳۳/۵/۸ · (۳) مشخصات ۷ دروازهٔ مستقل T + مرحلهٔ P-PROV + مدل دسترسی Production (zero write probes؛ گروه A — نقش/privilegeها؛ RQ + V1..V10c (PG16/17 فقط)؛ گروه B — comparisonها؛ C1a..C1l + C2a..C4h؛ هرکدام متن fixشده + SHA-256 ثبت‌شده) + ancestor isolation (شامل credentials) + **EVIDENCE_MANIFEST + سه attestation canonical payload امضا‌شده (Operator → Independent Reviewer → Owner؛ chain binding + SIGNOFF_CHAIN_MANIFEST) + trust bootstrap بیرون از باند پیش از P0 (fingerprintهای متمایز سه نقش؛ Reviewer ≠ Owner؛ ChatGPT GPG/fingerprint ندارد — Owner human reviewer nominate می‌کند)** · (۴) رجیستر تصمیمات Owner + نقشهٔ وابستگی D1–D13 (تک‌منبع: D7 و D8 اکنون صریحاً در P0/G4/G7 ثبت‌اند) · (۵) پلان اجرای مرحله‌ای با outcome دقیقاً PASS|FAIL|DEFER · (۶) همین گزارش. **هیچ تستی اجرا نشد؛ هیچ Backup/Restore/SQL/Supabase/migration انجام نشد؛ هیچ artifact پذیرفته‌شده‌ای تغییر داده نشد؛ هیچ نسخهٔ v5.22 ساخته نشد.**

## ۲) فهرست deliverableهای PHASE 02 (پوشهٔ `PHASE_02/`)

| # | فایل | نقش |
|---|---|---|
| ۱ | BASELINE_VERIFICATION.md | راستی‌آزمایی baseline + provenance (P1 re-read only) |
| ۲ | N1_N145_READINESS_MATRIX.md | ۱۴۵ شناسهٔ اسمی / ۱۴۶ ردیف عملی؛ شمارش Remediation |
| ۳ | T_INDEPENDENT_GATE_SPEC.md | ۷ دروازه + P-PROV + مدل‌های Production/ancestor/**EVIDENCE_MANIFEST + attestation-chain sign-off (Operator→Independent Reviewer→Owner؛ SIGNOFF_CHAIN_MANIFEST)** |
| ۴ | OWNER_DECISIONS_AND_RISK_REGISTER.md | ERRATA-R14/R15/R16 OPEN؛ D1–D13 (غیرقابل waiver invariant D7) + نقشهٔ وابستگی |
| ۵ | CONTROLLED_T_EXECUTION_PLAN.md | P0 → G1 → G2 → **P-PROV** → G3..G7 → P8 → P9؛ rollback semantics صریح |
| ۶ | PHASE_02_READINESS_REPORT.md | این گزارش |
| ۷ | SHA256SUMS-PHASE_02.txt | manifest هش ۶ فایل فوق (این فایل پس از آخرین نگارش تولید می‌شود؛ خود manifest در آن گنجانده نمی‌شود؛ دقیقاً ۶ entry یگانه) |

**CANONICAL FILE SET & MANIFEST INTEGRITY (R3 — binding):**
- شش فایل canonical دقیقاً (مبنای Owner R3 «R2 Follow-up set»): `BASELINE_VERIFICATION.md` (=نسخهٔ (5)) · `N1_N145_READINESS_MATRIX.md` (=نسخهٔ (5)) · `T_INDEPENDENT_GATE_SPEC.md` (=نسخهٔ (2)) · `OWNER_DECISIONS_AND_RISK_REGISTER.md` (=نسخهٔ (3)) · `CONTROLLED_T_EXECUTION_PLAN.md` (=نسخهٔ (3)) · `PHASE_02_READINESS_REPORT.md` (=نسخهٔ (5)) — و manifest `SHA256SUMS-PHASE_02.txt` (۶ entry یگانه؛ **جدید؛ manifest قبلی reuse نمی‌شود**).
- **Baseline (4) و Matrix (4) در صورت نگه‌داری SUPERSEDED/NONCANONICAL‌اند** و نباید به‌عنوان ورودی audit/Owner استفاده شوند.
- **هیچ فایل «(1)/(2)/(3)/(4)/(5)» یا variant دیگری از این شش سند در این workspace وجود ندارد**؛ جستجوی این دور آن را تأیید کرد؛ فایل‌های `phase02-readiness/` (پوشهٔ خارج از اسکوپ) حاوی فایل‌های هم‌نام متفاوت‌اند و **هیچ‌گاه با این بسته مخلوط/تعویض نمی‌شوند**؛ کپی‌های بیرونی صرفاً اگر SHA-256 آن‌ها برابر مقادیر این manifest (R3) باشد معتبرند؛ suffix عددی هویت‌بخش نیست.
- **manifest هرگز از بایت‌های کهنه/pre-R3 ساخته نمی‌شود:** این manifest از بایت‌های نهایی همین نسخه بازتولید می‌شود و با `sha256sum -c` پس از آخرین نگارش verify می‌شود؛ **هرگز ادعا نمی‌شود manifest قبلی «پاس» شده است**؛ خروجی verify کامل در تحویل نهایی ارائه می‌شود.
- **فایل‌های unavailable/mismatch:** هیچ‌کدام از شش سند canonical در این workspace unavailable یا mismatch نیست؛ کپی‌های بیرونیِ audit (در صورت وجود) مگر با آوردهٔ مجدد از همین مسیر مطابقت ندارند و canonical نیستند؛ هر mismatch باید صریحاً گزارش شود و بسته از همین مسیر canonical بازتولید شود.

## ۳) خلاصهٔ شواهد راستی‌آزمایی baseline (جزئیات: BASELINE_VERIFICATION.md)

**Provenance (binding):** این جلسه فقط **read-only inspection** بود؛ Suiteها/reproduce.sh در PHASE 02 **re-run نشدند**؛ ارقام Suite از **PHASE 01 delivery evidence** (REPRODUCE.log `5ab29d23…`؛ rc=0؛ 714 green؛ accounting 199/199؛ header 15/15؛ risk NS 83/83؛ selftest 14/14) re-read شدند؛ **هیچ‌کدام اثبات T نیستند**.

- Candidate (13) — PASS 4 REMEDIATION: sha256 `6607d788f33d9d02eb0596d87bf043fca8a71cb117df3e2307a49d987ff030b3` (۱٬۱۱۷٬۳۲۲ بایت؛ ۶٬۲۳۷ خط؛ خط ۲ = declaration).
- Frozen Region: `46326e8e…` ≡ Backup/Restore؛ ۸۲٬۰۰۱ بایت؛ ۷۹۶ خط؛ `x_full_1==x_full_2`؛ x_swap/x_tmp parity OK.
- Tarball `448e5d07…` (۹۱٬۷۶۹٬۲۲۸ بایت): `gzip -t` rc=0؛ اعضا == ۴۹۶ فایل workspace؛ `sha256sum -c SHA256SUMS` ⇒ rc=0؛ ۴۹۰/۴۹۰ OK؛ Inventory ۴۹۶−۶=۴۹۰.
- README `1cfe0cc0…` · SHA256SUMS `8b47d038…` · REPRODUCE.log `5ab29d23…` · DIFF تجمیعی `5e7c5497…` · `PHASE_01_PLAN_v5.21.md` untouched (md5 `5cd61747…`) · archive/ candidate12-era untouched · no Candidate جدید · no v5.22.
- **Host ancestor isolation (تغییر مهم Remediation):** `/home/user` 0777 غیر sticky در artifactهای بسته مستند بوده؛ اکنون در T_INDEPENDENT_GATE_SPEC §۰-د و P0 به الزامی Gate 1 تبدیل شد: بررسی ancestors همهٔ مسیرها + **secure staging option** (درخت کپی 0700 EUID زیر `/tmp` یا `/var/tmp` با re-verify sha256؛ یا trusted root صریح Owner خارج از `/home/user`). **بدون آن Gate 1 BLOCKED است.** `/home/user` تغییر نکرده و نمی‌شود.

## ۴) خلاصهٔ ماتریس N1–N145 (جزئیات: N1_N145_READINESS_MATRIX.md)

- ۱۴۶ ردیف عملی (N4a/N4b دو حالت مستقل N4؛ مستند)؛ هر ردیف: FIX/منبع · هدف · محیط · پیش‌نیاز · رویه (T فقط) · نتیجهٔ موردانتظار · شواهد · شرط توقف · rollback · مجوز Owner · طبقه‌بندی.
- **شمارش پس از Remediation:** **۱۳۳ × BLOCKED_BY_PREREQUISITE** · **۵ × BLOCKED_BY_OWNER_DECISION** (**N4b**, N51, N52, N57, N62) · **۸ × ALREADY_VALIDATED_WITH_EVIDENCE** (N122–N125, N142–N145 — فقط استاتیک/ns؛ هرگز PASS-T) · **۰ × READY_FOR_REVIEW** · **۰ × NOT_SAFE_TO_EXECUTE**. مجموع = **۱۴۶**.
- **N4b** (دست‌کاری عمدی checksum/manifest) اکنون صراحتاً **BLOCKED_BY_OWNER_DECISION** است؛ هیچ مجوز Owner در بستهٔ حاضر ثبت نشده و اجرای آن بدون آن مجوز ممنوع است.
- **هیچ ردیفی PASS خوانده نشد. هیچ اجرای T در این مأموریت انجام نشد.**

## ۵) دروازه‌های مستقل T (جزئیات: T_INDEPENDENT_GATE_SPEC.md)

توالی اصلاح‌شده (Remediation R3): `P0 Pre-Flight (offline: pins + ancestors + **trust bootstrap** + staging) → G1 Environment (NO DB — صفر session/query؛ namespace+env+credentials fs-checks) → G2 Host/Device Identity (transport identity verification — TLS hostname/SAN/cert chain/fingerprint یا local system_identifier؛ **صفر DB session/query در این Gate**) → P-PROV Authorized Drill Provisioning (D11؛ فقط پس از G1+G2 PASS؛ اولین session فقط پس از این مرحله) → G3 Destination & Taint → G4 Encryption & Swap (+D7) → G5 Durability → G6 ACL Full Fidelity (۷ لایه) → G7 Restore Integrity & Post-Restore (PASS|FAIL|DEFER) → P8 (PASS|FAIL|DEFER) → P9 (authenticated attestation chain + SIGNOFF_CHAIN_MANIFEST)`.

- **G1 (offline):** env-strip دقیقاً `PGPASSFILE`+(در صورت ثبت)`SSL_ROOTCERT`؛ namespace checks؛ **صفر اتصال DB/Prod؛ صفر query — حتی read-only؛ هیچ DB هیچ network**؛ **ancestors re-verified شامل credentials** (PGPASSFILE/SSL_ROOTCERT + والدها: canonical realpath، regular file، ownership=euid، mode 0600 برای PGPASSFILE، hardlink count، replacement-resistance)؛ PGPASSFILE 0600.
- **G2 (transport identity FIRST — صفر session/query):** مکانیزم: local ⇒ خواندن `system_identifier` مستقیماً از ماشین (بدون network)؛ supabase دورریختنی ⇒ `openssl s_client -connect db.<ref>.supabase.co:5432 -servername db.<ref>.supabase.co -showcerts </dev/null`؛ تطبیق **SAN list + full cert chain + fingerprintها** با پیش‌ثبت‌شدهٔ trust_bootstrap (out-of-band تأییدشده) + verify-full + `SSL_ROOTCERT`؛ **بدون این تطبیق هیچ DB session باز نمی‌شود و هیچ query ارسال نمی‌شود — نه RQ**؛ مقصد ≠ Prod اثبات‌شده؛ guard-only Prod refs به‌عنوان **رشته**؛ **در نبود مجوز §۰-ج/۲: صفر session Prod**؛ mismatch ⇒ FATAL.
- **P-PROV (جدید):** فقط پس از G1+G2 PASS؛ ساخت **یک** مقصد دورریختنی با `DRILL_CREATE_DB=1` و **D11 صریح Owner**؛ identity ساخته‌شده در evidence ثبت؛ **اولین DB session فقط پس از این مرحله**؛ در اولین session و هر session بعدی **Read-only Session Check (RQ)** باید `on` بازگردد؛ **RQ هویت endpoint را اثبات نمی‌کند** (transport در G2 اثبات شده)؛ **بدون G1/G2 PASS ایجاد ممنوع؛ reuse ممنوع**.
- **Production Access Model §۰-ج (R3؛ binding):** **صفر Probe نوشتنی روی Prod — حتی permission-denied**؛ اثبات فقط-خواندنی صرفاً با دو گروه query fixشده با SHA-256: **گروه A — role verification (RQ + V1..V10c؛ PG16/17)**: session_user/current_user؛ role attributes؛ **membership بازگشتی بدون سقف عمق با INHERIT/SET/admin_option**؛ privilegeهای PUBLIC (جداول/sequences/schemas/databases/functions)؛ **effective** INSERT/UPDATE/DELETE/TRUNCATE؛ schema CREATE/USAGE؛ database CREATE/TEMP؛ sequence USAGE/UPDATE؛ EXECUTE + SECURITY DEFINER؛ ownership — **direct-grant-only کافی نیست؛ هر عدم قطعیت ⇒ BLOCKED**؛ **گروه B — comparisons (C1a..C1l؛ C2a..C4h): ACL snapshot ۷ لایه / RLS·policy·trigger·constraint·index·view-def (C1g..C1l) / chunked-hash diff SHA-256 (C2a/C2b) / bucket stats (C3a) / config compare (C4a..C4h؛ شامل prosecdef/proconfig C4d و membership graph C4g و partition bounds C4h)** با parameter schema و scopeهای ثبت‌شده (max rows/batch، timeout، output hashing، data minimization، expected result، failure behavior — در spec §۰-ج کامل آمده)؛ **هر گروه license مجوز جداگانه با expiry دارد (OAR-15 برای role-verification؛ OAR-24 برای comparisons)**؛ **در نبود مجوز یا role ناقابل اثبات ⇒ همهٔ مقایسه‌ها DEFER/BLOCKED — هرگز PASS**؛ denied-write testing فقط روی Drill؛ Guard-only (N10) فقط رشتهٔ ورودی (هیچ اتصال).
- **Credential policy (جدید):** فقط `PGPASSFILE` 0600 + `SSL_ROOTCERT`؛ `PGPASSWORD` پشتیبانی نمی‌شود و این سندها فعال نمی‌کنند؛ در صورت انتخاب Owner، Gate 1/P0 باید بازطراحی و re-audit شوند (D11).
- **Evidence sign-off (R3):** **EVIDENCE_MANIFEST.txt canonical** (recursive؛ sorted byte-wise؛ per-entry `<sha256> <filetype> <bytes> <relpath>`؛ symlink/hardlink فقط با allowlist Owner)؛ **سه canonical attestation payload امضا‌شده** — فرمت خطی `YK-ATTEST|v1|...`: **Operator** (role, identity, fingerprint, Gate ID, manifest sha256, decision, UTC RFC3339, scope=`gate:<id>`, prev=`initial`/prior attestation hash)؛ **Independent Reviewer** (همان base + `operator_attestation_sha256` + `operator_signature_sha256` + `manifest_verification=complete:rehashed-N-entries:reproduced-k-artifacts`)؛ **Owner** (همان base + `reviewer_attestation_sha256` + `reviewer_signature_sha256` + `authorization_scope` + `authorization_expiry` (الزامی))؛ **chain binding**: هر attestation به attestation و signature قبلی bind؛ **SIGNOFF_CHAIN_MANIFEST.txt** پوشش ۶ فایل (`signoff_operator/reviewer/owner .txt/.sig`) + Gate ID + UTC؛ ordering سخت **Operator → Reviewer → Owner — بدون override، بدون role substitution، بدون self-approval**؛ گواهی متنی ChatGPT signoff نیست؛ **اگر سازوکار authenticated در دسترس نباشد ⇒ Gate نمی‌تواند PASS شود**؛ هر تغییر در هر entry ⇒ manifest جدید ⇒ هر سه attestation + SIGNOFF_CHAIN از صفر؛ **trust bootstrap بیرون از باند پیش از P0** (fingerprintها independent verified؛ ثبت identity/role/scope/expiry/revocation؛ method احراز هر fingerprint ثبت؛ کلیدها متمایز سه نقش؛ Reviewer≠Owner؛ **ChatGPT GPG/fingerprint ندارد — Owner must nominate a human reviewer or authenticated external review service**)؛ نبود revocation policy ⇒ P0 نمی‌تواند PASS شود.
- **G4 (+D7):** **Default Invariant** «هیچ plaintext backup/staging artifact روی دیسک عادی (unencrypted)» مگر استثنای **صریح مکتوب Owner** با scope/**expiry اجباری**/compensating controls/**residual-risk acceptance**/**secure evidence record**؛ **بدون expiry هیچ D7 exception معتبر نیست؛ no indefinite exception**؛ بدون ثبت D7 ⇒ Gate 4 FAIL؛ استثنا ⇒ outcome این شاخه **DEFER / separately-accepted residual risk — هرگز PASS و هرگز اثبات encryption/secure deletion**؛ **هیچ absolute secure-erase claim** برای SSD/CoW/journaling/snapshots؛ **Agent هیچ D7 exception را انتخاب/تأیید/اعطا نکرده**؛ توصیه (i) اعمال invariant.
- **G7 (+D8):** rollback تراکنشیِ DB فقط؛ خروج‌های فایلی با no-replace/quarantine/registry/**Owner-disposal (D8)**؛ **evidence هرگز حذف نمی‌شود**؛ chunked-hash diff فقط با مجوز §۰-ج/۲ و در غیر این صورت **DEFER (BLOCKED_BY_OWNER_DECISION)**؛هر outcome دقیقاً یکی از **PASS|FAIL|DEFER**؛ **security-critical catalogue drift = FAIL hard** (RLS disabled/changed policies؛ ACL/role privilege drift؛ SECURITY DEFINER ownership/search_path/EXECUTE changes؛ trigger differences؛ integrity/security constraint differences؛ unauthorized schema/table/function/extension changes؛ unexpected public data/RPC exposure)؛ **هیچ Owner post-hoc acceptance این hard-failها را به PASS بدل نمی‌کند**؛ pre-approved allowlist فقط برای اختلافات غیر امنیتی.

## ۶) تصمیمات Owner و ریسک‌ها (جزئیات: OWNER_DECISIONS_AND_RISK_REGISTER.md؛ نقشهٔ وابستگی §و آن فایل)

- **ERRATA-R14 (OPEN):** «۲۹»/۱۸۷ تاریخی vs ۱۹۹/۷۱۴ جاری؛ بدون false-PASS؛ verdict با بازبین مستقل.
- **ERRATA-R15 (OPEN):** pin `--require-pass 4`؛ pin+M7 هم‌زمان فقط با pass جدید.
- **ERRATA-R16 (OPEN):** ادعای مطلق §۳۹-۱۳؛ no false-PASS؛ manifest کهنهٔ README تاریخی فقط سابقه.
- **ERRATA-R21 (DECIDED—RETAINED):** بدون تغییر.
- **نقشهٔ وابستگی D1–D13 (uniq single-source):** D1→G3 · D2→G4 · D3→G5 · D4→G6/G7 · D5→G4 · D6→G4 · **D7→P0/G4** · **D8→P0/G7/Disposal** · D9→G2 · D10→G7/P9 · **D11→P0/G1/G2/P-PROV** (+ RQ در هر session) · D12→G6/N4b · D13→P9/H1-نهایی. **D7 نمایش "تصمیم اختیاری" داده نمی‌شود: Default Invariant غیرقابل waiver + استثنای صریح Owner (scope/expiry/compensating controls)؛ exception ⇒ G4 = DEFER/Residual-risk، هرگز PASS.** **D8 وابستگی صریح Gate 7 و هر Failure/Disposal است.**
- PLAN-R1..R57 ثبت و مرور شده‌اند؛ هیچ‌کدام بسته نشدند؛ namespace discipline (PLAN- ≠ PASS4- ≠ ERRATA-؛ Suite R17 ≠ ERRATA-R17) رعایت.

## ۷) پلان اجرای Controlled T (جزئیات: CONTROLLED_T_EXECUTION_PLAN.md)

ترتیب: `P0 → G1 → G2 → P-PROV → G3 → G4 → G5 → G6 → G7 → P8 → P9`؛ هر مرحله outcome دقیقاً **PASS|FAIL|DEFER**؛ **شکست اجباری ⇒ توقف**؛ P-PROV فقط پس از G1+G2؛ rollback تراکنشیِ DB فقط؛ evidence حفظ؛ Disposal فقط با D8/Owner؛ **outcome هر Gate صریح؛ missing mandatory comparison ⇒ DEFER هرگز PASS**.

## ۸) Test accounting & provenance (صریح؛ نه ادعای ضمنی)

| قلم | مقدار | وضعیت/رابطه |
|---|---|---|
| سناریوهای اسمی | ۱۴۵ (N1–N145) | شمارش اسمی Candidate |
| ردیف‌های عملی ماتریس | **۱۴۶** (N4a/N4b جدا) | Remediation؛ مستند |
| Suiteهای خام (P1؛ re-read این جلسه) | ۱۹ ID؛ **714** (A76 B90 E46 RAW220 C1=8 C2=6 D56 R28 E2E14 CRITICAL6 F24 F15=52 CP=24 L13 VT12 M11 IT8 RD10 R17=10) | PHASE 01 stub/ns؛ consistency؛ **هرگز PASS-T** |
| Accounting self-test | **199/199** | P1 delivery؛ re-read؛ اجرا نشد در P2 |
| Header mutation self-test | **15/15** | P1؛ re-read |
| Risk namespace definitions | **83/83** | P1؛ re-read |
| Risk namespace mutations | **14/14** | P1؛ re-read |
| Suite اجرا در PHASE 02 | **۰** | این مأموریت هیچ runner را اجرا نکرد |
| Future T execution | **۰** | هیچ بخش T اجرا نشد |

هیچ نتیجهٔ stub/ns به‌عنوان «اثبات T» ارائه نمی‌شود. شواهد «ALREADY_VALIDATED_WITH_EVIDENCE» به این جدول و ستون شواهد هر ردیف ارجاع دارند.

## ۹) Rollback semantics — صریح

- **تراکنش DB:** فقط `pg_restore --single-transaction` rollback واقعی است.
- **Filesystem/publish/artifact/registry/evidence تراکنش DB نیستند:** بازیابی = انتشار اتمیک No-Replace (renameat2؛ بدون fallback) + **quarantine** (`.yehja_tainted_*`؛ noclobber+umask 077؛ N58) + **`YK_TAINT_REGISTRY`** (D1؛ survive Restart) + **Owner-approved Disposal (D8)**.
- **evidence NEVER destroyed:** هیچ rollback evidence را حذف نمی‌کند؛ evidence همیشه حفظ و hash می‌شود.
- **هیچ ادعای absolute rollback:** حالت نهایی T یکی از (Green) / (FAILED/TAINTED + قرنطینه + Disposal ثبت‌شده) / (DEFER) است.

## ۱۰) نقص‌ها و مشاهدات (CHANGE CONTROL؛ بدون تعمیر روی artifactهای پذیرفته‌شده)

1. **`/home/user/yehja/phase02-readiness/`** — خارج از اسکوپ (اسکوپ: `/home/user/yehja/PHASE_02/`)؛ خوانده/کپی/مصرف/تغییر داده نشد؛ سرنوشت با Owner/بازبین مستقل است.
2. **DIFF تجمیعی (`5e7c5497…`)** snapshot کهنهٔ SHA256SUMS را دارد؛ `SHA256SUMS` (8b47d038…) مرجع است.
3. **«۲۹» تاریخی vs ۱۹۹/۷۱۴** — ERRATA-R14 OPEN.
4. **ادعای مطلق §۳۹-۱۳** — ERRATA-R16 OPEN؛ در deliverableها از مطلق پرهیز شده.
5. **Pin `--require-pass 4`** — ERRATA-R15 OPEN.
6. **DIFF تاریخی `DIFF_v5.21_to_v5.21-errata.diff`** (9dd78999…) ≠ diff تجمیعی ۵e7c5497 — مستندسازی.
7. **`/home/user` 0777 non-sticky** — اکنون Gate 1 ancestor isolation + staging option الزامی است (§۳ بالا)؛ خود `/home/user` تغییر نکرده است.
8. ** freshcheck** retained همان‌طور که بود.
9. هیچ ناهماهنگی جدیدی که نیازمند تغییر Candidate/Gate باشد یافت نشد؛ یافته‌های NEEDS REMEDIATION در همین نسخه لحاظ شدند (بدون تغییر Candidate/Gate).
10. N4b اکنون BLOCKED_BY_OWNER_DECISION؛ شمارش به‌روز (۱۳۳/۵/۸/۱۴۶) ثبت شد.
11. D7 دیگر «تصمیم اختیاری» نمایش داده نمی‌شود؛ Invariant + ثبت الزامی؛ D8 وابستگی صریح G7/Failure-Disposal.
12. D11 policies هم‌سان شد: فقط `PGPASSFILE` 0600؛ `PGPASSWORD` نیازمند re-audit؛ silently فعال نشد.

## ۱۱) جدول وابستگی‌های باز (تک‌منبع؛ هم‌سان با OWNER_DECISIONS_AND_RISK_REGISTER.md §و)

| وابستگی | صاحب | مانع برای |
|---|---|---|
| D1 registry path | Owner | G3/تداوم هر failure |
| D2 swap policy (+waiver ثبت H1) | Owner | G4 |
| D3 durability سطح | Owner | G5 |
| D4 Protocol A/B (observed not proven) | Owner | G6/G7 |
| D5 dmsetup در T (presence + POLICY(b)) | Owner | G4 (TMP دیسک) |
| D6 YK_TMP_ALLOW_FSCRYPT (پذیرش/رد) | Owner | G4 |
| **D7 TMP plaintext invariant (i) یا استثنای مکتوب (ii)** | Owner | P0/G4 (بدون ثبت ⇒ FAIL) |
| **D8 Disposal FAILED/TAINTED (الف/ب)** | Owner | G7 + هر Failure path |
| D9 system_identifier ثبت‌شده | Owner | G2 |
| D10 MANIFEST/RSS/retention | Owner | G7/P9 |
| **D11 Drill مسیر + PGPASSFILE 0600** | Owner | P-PROV/G1/P0/P9 |
| D12 ACL قاعده (Partial/Blocked) + N4b approval | Owner | G6/N4b |
| Staging (A)/(B) — root معتمد | Owner (انتخاب B) / Agent (A) | G1 (A بدون Owner ممکن است؛ B نیازمند Owner) |
| Read-only Prod authorization (§۰-ج/۲) | Owner | G6/G7/P8 مقایسه‌ها |
| verdict ERRATA-R14/R15/R16 | بازبین مستقل + Owner | هر ادعای release/H1 |
| مجوز صریح T (start/stop) | Owner | هر چیز عملیاتی |

## ۱۲) جمع‌بندی نهایی — یک وضعیت (دقیقاً یکی)

### وضعیت نهایی (دقیقاً یکی): **READY_FOR_INDEPENDENT_REVIEW**

**دلایل:** (۱) هر مورد NEEDS REMEDIATION دور اول + دور دوم + پیگیری رد R2 + بازنگری **R3** اعمال شد (شمارش ۱۴۶=۱۳۳+۵+۸؛ D7 expiry اجباری؛ D8 صریح؛ D11 هم‌سان با allowlist؛ Production model گروه A/گروه B؛ ancestor isolation؛ **attestation chain canonical + SIGNOFF_CHAIN_MANIFEST**؛ PASS/FAIL/DEFER outcome دقیقاً یکی؛ security-hard-fail catalogue drift؛ provenance صریح؛ P-PROV پس از G1+G2؛ صفر DB/session **پیش از P-PROV**؛ **RQ فقط پس از P-PROV و در هر session؛ RQ هویت endpoint را اثبات نمی‌کند؛ transport identity (G2) پیش از هر DB session**؛ **Production: صفر write probe + گروه A (RQ + V1..V10c) + گروه B (C1a..C1l + C2a..C4h) با SHA-256 و scopeهای صریح**)؛ (۲) راستی‌آزمایی baseline انجام و مستقیم ثبت شد؛ (۳) اما: **هیچ Gate در سیستم واقعی اجرا نشد؛ هیچ attestation/امضای Gate وجود ندارد (signoff mechanism Owner در دسترس نیست)؛ بازبین مستقل verdict این نسخهٔ بازنگری‌شده را نداده؛ trust_bootstrap (OAR-21/22/23) ثبت نشده؛ Owner هنوز مجوز T صادر نکرده** — بنابراین **READY_FOR_OWNER_T_AUTHORIZATION نیست** و نه NOT_READY؛ بسته آمادهٔ بازبینی مستقل حینِ بقای تمام محدودیت‌ها است؛ هرگونه ادعای «READY_FOR_OWNER_T_AUTHORIZATION» یا «T authorized» در این بسته صریحاً ممنوع است.

**این وضعیت هیچ‌کدام از موارد زیر را تغییر نمی‌دهد:** T = BLOCKED · H1 = BLOCKED · Production = FORBIDDEN · ERRATA-R14/R15/R16 = OPEN · هیچ Gateای سبز نیست · هیچ سناریویی اجرا نشده (ALREADY_VALIDATED = فقط استاتیک/ns) · هیچ امضای H1/T صادر نشده است.

---

**رونوشت نهایی تحویل:** شش سند اصلاح‌شده به‌همراه `SHA256SUMS-PHASE_02.txt` (manifest هش) جهت re-verdict بازبین مستقل تحویل می‌شود؛ شکست = رد این بسته؛ موفقیت = Owner می‌تواند رسماً دربارهٔ CONTROLLED T تصمیم بگیرد. **هیچ‌کدام از این دو به‌معنای مجوز خودکار نیست.**

## ۱۳) OWNER ACTIONS REQUIRED — پروتکل Owner Authorization (R3)

**بازرسی records موجود (پیش از هر درخواست) — انجام شد:** در `/home/user/yehja/PHASE_02/` و تمام workspace هیچ record/مجوز Owner برای اجرای T، H1، ثبت P0-fingerprints، P-PROV، authorization فقط-خواندنی Prod (§۰-ج/۲)، هیچ D1–D13، یا هیچ امضای Gate وجود ندارد؛ تنها مدرک مطابق دستور این دور است (همین directive، که فقط Documentation را authorize می‌کند). **سکوت = رضایت نیست؛ استنباط مجوز ممنوع است؛ هیچ مجوز قبلی‌ای وجود ندارد که reuse شود.** هیچ چیزی در این سند امضا/تأیید Owner را seed نمی‌کند؛ ChatGPT verdict امضای Owner نیست؛ هیچ signature fabrication صورت نمی‌گیرد؛ **کلید خصوصی هرگز از Owner درخواست نمی‌شود.**

**قالب هر request (binding):** `کد | تصمیم دقیق | دلیل | هدف و scope | Gate | عملیات مورد انتظار | ریسک approve/reject | انقضا | فرمت امضا/کانال | documentation-only یا operational | وضعیت`. **هر Gate وابسته، تا دریافت مجوز authenticated مطابق §۰-ز (fingerprint/public-key ثبت‌شدهٔ trust_bootstrap + کانال out-of-band احراز‌شده + ترتیب Operator→Independent Reviewer→Owner + chain binding + SIGNOFF_CHAIN_MANIFEST) در وضعیت PENDING_OWNER / BLOCKED (یا DEFER) می‌ماند؛ هیچ‌کدام قابل پیش‌بردن نیست.**


**(الف) برای R3 فعلی (documentation-only) اکنون چیزی لازم نیست:** این دور فقط مستندات را اصلاح می‌کند؛ **برای R3 هیچ مجوز عملیاتی تازه‌ای درخواست/تولید نشده و لازم نیست**؛ تمام درخواست‌های زیر PENDING_OWNER می‌مانند تا Gateهایشان پیش آیند. **برای عبور از هر Gate عملیاتی، درخواست صریح Owner + authenticated authorization الزامی است.**

**(ب) پیش‌نیاز مراحل آینده (همه PENDING_OWNER تا ثبت Owner):**

| کد | تصمیم دقیق (Exact decision) | دلیل | هدف و scope | Gate | عملیات مورد انتظار | ریسک approve / reject | انقضا | فرمت امضا | نوع | وضعیت |
|---|---|---|---|---|---|---|---|---|---|---|
| OAR-01 | P0 baseline lock + ثبت method احراز هر fingerprint (روش out-of-band برای هر یک از سه نقش) + ثبت امضاهای نهایی P0 | بدون آن هیچ Gate نمی‌تواند sign شود؛ binding-required by §۰-ز؛ **وابسته به OAR-21 (Reviewer انسانی) + OAR-22 (fingerprintها) + OAR-23 (سیاست)** | baseline pins؛ registry خارج T؛ scope: P0 فقط | P0 | ثبت trust bootstrap + manifest P0 | approve: امکان sign-off؛ reject: T/H1 نمی‌تواند آغاز شود | ۲۰۲۶-۱۲-۳۱ یا cancel by Owner | gpg fingerprint + OOB method (Outlook/Phone/حضور) — Owner-approved | operational-prerequisite | PENDING_OWNER |
| OAR-02 | D1 — YK_TAINT_REGISTRY path | پیش‌نیاز G3 + هر Gate که FAILED/TAINTED می‌سازد | مسیر مطلق EUID؛ mode 700/750؛ خارج از TMPDIR؛ scope: T | G3 | ثبت در gate_report | approve: ادامه G3 ممکن؛ reject: G3 FAIL/BLOCKED | ثبت Owner لازم؛ expiry نامحدود تا revoke | متنی Owner در gate_report + OOB تأیید | operational | PENDING_OWNER |
| OAR-03 | D2 — swap policy (off/LUKS/waiver) | G4 بدون آن FAIL؛ روشن بدون LUKS ⇒ WAIVED، هرگز PASS | مقصد T؛ scope: swap/TMP policy | G4 | WAIVED_UNENCRYPTED_SWAP ثبت یا خاموش | approve: G4 ادامه؛ reject: G4 توقف | تا revoke با امضای Owner | per policy | operational | PENDING_OWNER |
| OAR-04 | D3 — durability مقصد | G5 بدون آن FAIL؛ fsync receipt | ext4+UPS یا معادل مستند | G5 | ثبت سطح در H1 | approve: G5 ممکن؛ reject: توقف | تا revoke | per policy | operational | PENDING_OWNER |
| OAR-05 | D4 — Protocol A فقط یا B-on-A-fail | بدون ثبت، G6/G7 مبهم‌اند | replay policy | G6/G7 | «snapshot_mode=B observed not proven» در صورت B | approve: ادامه؛ reject: فقط A (توقف در صورت fail) | تا revoke | متنی Owner در گزارش | operational | PENDING_OWNER |
| OAR-06 | D5 — dmsetup (حضور/عدم) | TMP روی دیسک بدون آن اثبات‌نشدنی؛ G4 رد | scope: T environment | G4 | POLICY(b) strict table | approve: دیسک روی encrypted ممکن؛ reject: tmpfs فقط | تا revoke | per policy | operational | PENDING_OWNER |
| OAR-07 | D6 — fscrypt enforcement (قبول/رد) | fscrypt مدرک block-layer نیست؛ weaker سطح | scope: T environment | G4 | ثبت accept/reject | approve: با پرچم Owner؛ reject: tmpfs/LUKS | تا revoke | per policy | operational | PENDING_OWNER |
| OAR-08 | D7 — ثبت صریح (i) یا (ii)؛ در صورت (ii): **scope صریح + expiry اجباری + compensating controls + residual-risk acceptance + secure evidence record** | این Agent تصمیم را نمی‌گیرد؛ G4 بدون ثبت FAIL؛ **بدون expiry هیچ exception معتبر نیست؛ no indefinite exception** | TMP plaintext؛ scope: staging | G4 | ثبت در P0 + gate_report | approve-i: tmpfs/encrypted ادامه؛ approve-ii: branch دیسک = DEFER/residual-risk (هرگز PASS)؛ reject: Gate 4 توقف | **expiry اجباری (RFC3339)؛ استثنا بدون expiry = باطل** | متنی Owner + OOB | operational | PENDING_OWNER |
| OAR-09 | D8 — Disposal برای هر FAILED/TAINTED | evidence hands-on؛ reuse ممنوع | مقصدهای T | G7 + failure paths | DROP محلی / delete پروژه دورریختنی؛ evidence حفظ | approve: بازیافت G7 ممکن؛ reject: مقصد آلوده نگه داشته می‌شود (safest) | تا revoke | متنی Owner + OOB | operational | PENDING_OWNER |
| OAR-10 | D9 — `YK_LOCAL_SYSTEM_ID` (local) یا مسیر جایگزین Owner-approved | G2 بدون آن عبور نمی‌کند | Host identity؛ scope: local path | G2 | ثبت UTC + scope | approve: G2 ممکن؛ reject: توقف | تا revoke | متنی Owner | operational | PENDING_OWNER |
| OAR-11 | D10 — EXPECTED_MANIFEST_SHA256 + RSS budget + `.age` retention | G7/P9 بدون آن fail-closed | restore integrity | G7/P9 | ثبت + RSS ≤ بودجه | approve: G7 ممکن؛ reject: توقف | تا revoke | per policy | operational | PENDING_OWNER |
| OAR-12 | D11 — سیاست credential: فقط `PGPASSFILE` 0600 (یا بازطراحی کامل Gate 1/P0 + re-audit اگر policy دیگری می‌خواهید) | `PGPASSWORD` پشتیبانی نمی‌شود؛ این بسته آن را فعال نمی‌کند | credential policy؛ scope: T | P0/G1/G2/P-PROV | ثبت policy | approve: ادامه؛ reject/شرایط دیگر: re-audit کامل | تا revoke | متنی Owner + OOB | operational | PENDING_OWNER |
| OAR-13 | D12 — ACL replay rule + برنامهٔ ACL + B1–B6 + permission مجوز N4b (در صورت نیاز) | G6 بدون آن fail-closed | ACL full fidelity | G6/N4b | ثبت قاعده + تأیید | approve: G6 ممکن؛ reject: توقف | تا revoke | متنی Owner + OOB | operational | PENDING_OWNER |
| OAR-14 | D13/H1-final — تصمیمِ human-in-the-loop (M3/RATE_LIMIT_PEPPER و …) | بدون آن هیچ H1/Production باز نمی‌شود | post-T؛ خارج از مسیر T | P9/H1 | ثبت pepper یا توقف | approve: H1 ممکن (پس از P9)؛ reject: توقف | تا revoke | متنی Owner + OOB | operational | PENDING_OWNER |
| OAR-15 | §۰-ج/۲ — مجوز فقط-خواندنی Prod **گروه A (role verification؛ RQ + V1..V10c)** با scope صریح (endpoint/DB/schema-window)؛ **جدا از گروه B (comparisons → OAR-24)** | بدون آن، حتی proof نقش read-only Prod امکان‌پذیر نیست ⇒ همهٔ Prod غیرقابل اتکا؛ H1 غیر-Green | scope: RQ + V1..V10c؛ endpoint + database + window UTC؛ expiry لازم | G2/G6/G7/P8 (role proof) | صدور مجوز صریح با expiry + scope؛ ثبت در evidence | approve: role verification ممکن؛ reject: Prod comparison و Prod role-proof = DEFER | expiry صریح Owner الزامی | متنی Owner + OOB + binding-to-manifest در P9 | operational | PENDING_OWNER |
| OAR-16 | Staging root — (A) `/tmp`/`​/var/tmp` sticky parent 0700 EUID یا (B) trusted root Owner | اگر root معتمد ثبت نشود، ancestors FAIL | staging؛ scope: T | P0/G1 | ثبت انتخاب | approve: ادامه؛ reject: Gate 1 BLOCKED | تا revoke | متنی Owner | operational | PENDING_OWNER |
| OAR-17 | P-PROV — مجوز ساخت یک مقصد دورریختنی (local با `DRILL_CREATE_DB=1` یا supabase دورریختنی) | P-PROV بدون D11 + این مجوز FAIL است؛ هرگز reuse | یک مقصد دورریختنی؛ نام مشتق-از-hash | P-PROV | ساخت دقیقاً یک مقصد؛ ثبت identity | approve: G3+ ممکن؛ reject: T متوقف | یکی‌باره برای همان destino؛ تا revoke | متنی Owner + OOB | operational | PENDING_OWNER |
| OAR-18 | P9 sign-offs (Operator → Independent Reviewer → Owner؛ bound به attestation payload + SIGNOFF_CHAIN_MANIFEST) | بدون این هیچ Gateای PASS نمی‌شود؛ ChatGPT verdict جایگزین نیست؛ امضای manifest به‌تنهایی decision امضانشده را authenticate نمی‌کند | همهٔ Gateهای T | P9 | امضای سه attestation canonical برای هر Gate + SIGNOFF_CHAIN_MANIFEST | approve: Gate PASS ممکن؛ reject: Gate FAIL/DEFER | هر امضا فقط برای همان attestation/manifest معتبر است؛ قدیمی‌ها باطل | detached gpg/Owner-approved + fingerprintهای OAR-22 + chain binding (reviewer←operator؛ owner←reviewer) | operational-signature | PENDING_OWNER |
| OAR-19 | verdict ERRATA-R14/R15/R16 (بازبین مستقل + Owner) | بدون verdict، claimsهای release/H1 قابل بیان نیستند | Candidate text | هر release claim | ثبت verdict هر سه | approve: ثبت تاریخی؛ reject: به‌وضع باقی | تا revoke | بازبین + Owner | governance | PENDING_OWNER |
| OAR-20 | revocation/expiry registration برای fingerprintها (scope + expiry + owner-of-revocation) — **ادغام منطقی با OAR-22/OAR-23؛ این ردیف فقط نگه‌داری می‌شود** | بدون آن، signing trust model مبهم است؛ P0 fail-closed می‌شود | P0 evidence | P0 | ثبت policy صریح (یا ثبت آن در trust_bootstrap) | approve: P0 ممکن؛ reject: P0 BLOCKED | scope و expiry باید صریح باشند | متنی Owner + OOB | documentation-of-trust (operational-prerequisite) | PENDING_OWNER |
| OAR-21 | **Designate an independent human Reviewer** (یا authenticated external review service) — `role=reviewer`، متمایز از Operator و Owner | مستقل نبودن Reviewer = شکست کل زنجیرهٔ §۰-ز؛ ChatGPT **GPG signature یا signing-key fingerprint تولید نمی‌کند و نخواهد کرد** — و هیچ‌گاه نباید برایش fingerprint درخواست شود؛ در نبود Reviewer مشخص، هیچ Gateای نمی‌تواند PASS شود | همهٔ Gateهای T؛ scope صریح (کدام Gateها) · identity و ارتباط کانال تأیید | P0 + همهٔ Gateها (sign-off) | Owner این درخواست را انتخاب/امضا می‌کند و نام/کانال Reviewer مستقل را اعلام می‌کند (یا سرویس معادل Owner-approved) | approve: sign-off chain کامل ممکن؛ reject: P0/هر Gate = DEFER/BLOCKED — T/H1 آغاز نمی‌شود | تا revoke؛ scope صریح در designation ثبت می‌شود | متنی/رسمی Owner از طریق channel تأییدشده (نه chat عادی) | documentation-only (اما operational-prerequisite) | PENDING_OWNER |
| OAR-22 | **Public-key fingerprint registration برای هر سه نقش** (Operator/Reviewer/Owner) + **روش احراز مستقل هر fingerprint** — فقط **Public Key + Fingerprint**؛ **Private Key هرگز درخواست/ارسال نمی‌شود** | trust bootstrap غیر مدور؛ fingerprintها نباید صرفاً در همان evidence P0 که امضا می‌شود ثبت شوند | trust_bootstrap.txt؛ هر سه نقش؛ identity · role · scope · expiry · revocation | P0 | ثبت public key + fingerprint + method احراز | approve: P0 می‌تواند sign شود؛ reject: P0 BLOCKED | مطابق OAR-23 (سیاست) | Public key + fingerprint از کانال تأییدشدهٔ از پیش تعیین‌شده | documentation-only (operational-prerequisite) | PENDING_OWNER |
| OAR-23 | **Trust bootstrap & revocation policy** — تعریف صریح scope/expiry/revocation/suspension برای هر کلید + کانال out-of-band registry + ترتیب و ترتیب revoked-keys | بدون policy، verification مبهم است؛ P0 fail-closed | trust_bootstrap.txt + P0 evidence | P0 | ثبت policy صریح (انتخاب Owner از میان گزینه‌های §۰-ز/د؛ این Agent انتخاب نمی‌کند) | approve: P0 معتبر؛ reject: P0 BLOCKED | policy باید expiry هر کلید را مشخص کند | متنی Owner + OOB تأیید | documentation-only (operational-prerequisite) | PENDING_OWNER |
| OAR-24 | **Production read-only Comparison Scope license (فقط اگر می‌خواهید comparisons انجام شوند)** — endpoint/database/schema list/table list/bucket profile (file + sha256)/maximum rows/UTC window/expiry — **فقط queryهای گروه B (C1a..C1l + C2a..C4h و/یا زیرمجموعهٔ صریح ثبت‌شده) + گروه A اگر نقش‌به‌نوبت بررسی شود** | بدون آن همهٔ Prod comparisons = DEFER/BLOCKED؛ H1 non-Green می‌ماند و هرگز PASS نمی‌شود | مقایسه‌های G6/G7/P8؛ هیچ write query؛ denied-write فقط روی Drill | G6/G7/P8 | صدور مجوز با expiry + scope کامل + bucket profile hash + batch ceilings | approve: comparisons ممکن؛ reject: DEFER باقی می‌ماند (هرگز PASS)؛ T متوقف | expiry اجباری (RFC3339) | متنی Owner + OOB + binding-to-manifest در P9 | operational | PENDING_OWNER |

**قاعده (binding):** (۱) هیچ‌کدام از این requestها توسط این Agent صادر/امضا نمی‌شود؛ (۲) silence = deny؛ (۳) هر Gate وابسته تا رسید مجوز authenticated طبق §۰-ز و مطابق §item 10 directive (inspect → verify scope/hash/Gate/target/time-window/expiry → reuse تنها در صورت پوشش صریح) **PENDING_OWNER / BLOCKED (یا DEFER)** می‌ماند؛ (۴) هر request فقط پس از دریافت authenticated authorization از PENDING_OWNER خارج می‌شود؛ (۵) **هیچ authorization قبلی‌ای در این workspace وجود ندارد که این درخواست‌ها را پوشش دهد؛ reuse ممنوع است.**

اگر هیچ‌کدام از این‌ها هنوز انجام نشده ⇒ **T = BLOCKED؛ H1 = BLOCKED؛ هیچ Gate سبز نیست**؛ فقط همین documentation می‌تواند تکمیل شود.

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
