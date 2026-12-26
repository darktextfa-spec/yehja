# CONTROLLED_T_EXECUTION_PLAN — اجرای Controlled T (آماده‌سازی؛ هرگز اجرا در PHASE 02) (Remediation R3 — 2026-12-23)

**مأموریت:** PHASE 02 — CONTROLLED T READINESS & INDEPENDENT GATE PREPARATION. **هیچ مرحله‌ای از این پلان در این مأموریت اجرا نشد و نباید اجرا شود تا زمانی که Owner صریحاً T را authorize کند.**
**بازبین مستقل:** ChatGPT · **تصمیم نهایی عملیاتی:** Owner.
**منبع‌ها:** BASELINE_VERIFICATION.md · N1_N145_READINESS_MATRIX.md · T_INDEPENDENT_GATE_SPEC.md (بازنگری Remediation) · OWNER_DECISIONS_AND_RISK_REGISTER.md · سند Candidate · raw-delivery-run/.

> **بازنگری Remediation R3 (پس از رد R2 — ۲۰۲۶-۱۲-۲۳):** (الف) **هیچ probe نوشتنی روی Prod — حتی permission-denied probe**؛ **اثبات فقط-خواندنی با دو گروه query §۰-ج (گروه A: RQ + V1..V10c (PG16/17 فقط)؛ گروه B: C1a..C1l + C2a..C4h (مجموع ۴۹ query))** با متن fixشده و SHA-256؛ direct-grant-only کافی نیست؛ هر عدم قطعیت ⇒ BLOCKED؛ مجوز Prod ثبت نشده ⇒ مقایسه‌ها DEFER (هرگز PASS)؛ (ب) **G1 کاملاً offline**؛ **G2 فقط transport verification** (TLS hostname/SAN/cert chain/fingerprint یا local system_identifier؛ مکانیزم: `openssl s_client` یا خواندن local system_identifier) — **هیچ DB session/query پیش از آن**؛ **P-PROV فقط پس از G1+G2 PASS** با D11 صریح Owner؛ **RQ (Read-only Session Check)** در اولین session پس از P-PROV و هر session بعدی؛ هویت endpoint اثبات‌شده توسط RQ نیست؛ **Prod session فقط با مجوز §۰-ج/۲ با scope خودش**؛ (پ) sign-offها اکنون **سه attestation canonical payload امضا‌شدهٔ جدا (Operator → Reviewer → Owner) + SIGNOFF_CHAIN_MANIFEST** با زنجیرهٔ hash (Reviewer به Operator attestation+sig binding؛ Owner به Reviewer attestation+sig)؛ **EVIDENCE_MANIFEST به‌تنهایی decision امضانشده را authenticate نمی‌کند**؛ **trust bootstrap بیرون از باند پیش از P0** (fingerprintهای ثبت‌شده با روش احراز independent؛ scope/expiry/revocation؛ کلیدهای Operator/Reviewer/Owner متمایز؛ Reviewer متمایز از Owner؛ **ChatGPT GPG/fingerprint ندارد — Owner باید human reviewer مستقل یا external review service را nominate کند**)؛ (ت) outcome G7/P8 دقیقاً **PASS|FAIL|DEFER** (بدون تغییر)؛ (ث) **D7: exception فقط با expiry اجباری — بدون expiry هیچ exception معتبر نیست**؛ exception ⇒ **DEFER/residual-risk**؛ (ج) ancestor isolation credentials حفظ می‌شود؛ (چ) ترتیب اجرایی: **P0 → G1(offline) → G2(transport) → P-PROV → G3..G7 → P8 → P9** هم‌سان؛ (ح) **OAR-01..OAR-20 حفظ و pending**؛ **OAR-21..OAR-24 اضافه شد** (Reviewer انسانی مستقل؛ fingerprint registration/trust bootstrap؛ revocation policy؛ comparison scope)؛ (د) برای R3 هیچ مجوز عملیاتی تازه‌ای لازم نیست — فقط documentation انجام شد.
> **بازنگری Remediation R5 (پس از verdict مستقل NEEDS REMEDIATION روی R4 — ۲۰۲۶-۱۲-۲۴):** (۱) **مدل manifestها acyclic شد** (M0 → M1 → gate_report → operator → reviewer → owner → M2 → gate_report.append → [P9: AGGREGATE_MANIFEST]؛ §۰-ز بازنویسی شد؛ دامنه و استثنای هر manifest صریح)؛ (۲) **V4a/V4b/V4c از کاتالوگ‌های معتبر (pg_class/pg_namespace + LATERAL aclexplode، grantee=0 برای PUBLIC)** بازطراحی شد؛ **V4b دیگر به View ناموجود وابسته نیست** (مستقیماً relacl)؛ (۳) **V3 بدون سقف عمق ثابت** — بازگشتی با cycle-breaking روی path (`NOT ... = ANY(path)`) و tracking `via_inherit`/`via_set`/`via_admin` (admin_option)؛ **فقط PostgreSQL 16 و 17 پشتیبانی می‌شوند**؛ هر نتیجهٔ ناقص/غیرقابل‌قطعیت ⇒ **BLOCKED**؛ (۴) **V5 توسعه یافت** به r/p/v/m/f (شامل View و Foreign Table) هم برای current_user و هم PUBLIC؛ (۵) **C2a/C2b/C3a بازطراحی شد**: identifier substitution با نشانگر `⟦TBL:…⟧/⟦COL:…⟧` + allowlist سخت + quoting صحیح identifier (double-quote؛ `"` دوبرابر)؛ مقایسهٔ قطعه‌ای **SHA-256 روی row_to_json(t)::text نرمال‌شده (LF) سمت runner** — **هیچ MD5 و هیچ string_agg(::text)**؛ server major ناسازگار ⇒ DEFER؛ (۶) **Group B کامل شد برای Gate 6/Gate 7**: C1g (relrowsecurity/force) + C1h (pg_policy) + C1i (triggers) + C1j (constraints) + C1k (indexes) + C1l (view/matview defs) + C4d (prosecdef/proconfig/owner/pub_exec) + C4g (membership graph با admin/inherit/set) + C4h (partition bounds)؛ هر query parameters/scope/timeout/output-cap/hash/failure-defer در جدول ثبت شد؛ (۷) هر شش سند هماهنگ شدند؛ N1–N145، ۱۴۶ ردیف، ۱۳۳/۵/۸ بدون تغییر؛ (۸) **هيچ PASS بدون اجرای واقعی صادر نشد**؛ H1/T BLOCKED و PRODUCTION FORBIDDEN بدون تغییر؛ **هیچ SQL عملیاتی اجرا نشد**.

---

> **بازنگری Remediation R12 (رفع دو defect ممیزی مستقل؛ ۲۰۲۶-۱۲-۲۶ (محتوای spec در ۱۲-۲۶)؛ همان PR #1):** بستهٔ PHASE_02 دو defect واقعی (نه مستنداتی) را با اصلاح query-level رفع کرد: (۱) مدل membership اکنون مسیرهای **MIXED** (پیشاوند all-SET + پسوند all-INHERIT؛ `via_mixed`) را می‌شناسد و reach کلاس‌های V3/V9e/V10a..c/LO4/LO5 به‌روز شد (`reach_class` اکنون شامل `MIXED`؛ PUBLIC/ineligible edges همچنان صفر ردیف)؛ (۲) همهٔ سایت‌های `aclexplode` در LO1..LO4 ستون‌های **`grantor`/`is_grantable`** دارند و LO5 قابلیت re-grant `SET`/`ALTER SYSTEM` روی `lo_compat_privileges` را صریحاً از `pg_parameter_acl` + closure (DIRECT_INHERIT/VIA_SET) گزارش می‌کند (`is_grantable=true` ⇒ **NOT read-only ⇒ BLOCKED**). اجرای واقعی روی کلاسترهای دورریختنی **PG16.16 و PG17.12** (socket-only؛ ۶۴/۶۴ CASE-OK هر دو موتور؛ دو engine-log جدید `verification-runtime-r12-pg16/17.txt`؛ R11 logs دست‌نخورده)؛ fixture/expectations/hashes/syntax/manifest بازساخته شد (۶۰/۶۰ hash؛ ۶۰/۶۰ parser ×۲؛ manifest 6/6). **محدودیت‌ها بدون تغییر: H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN · MERGE = NOT AUTHORIZED · Independent Review PENDING · R11-F1 OPEN.**


## ۰) قوانین حاکم (همیشه برقرار)

1. این پلان **«نقشهٔ اجرا» برای T است، نه مجوز اجرا.** T در وضعیت **BLOCKED** می‌ماند تا Owner صریحاً مجوز بدهد.
2. هر مرحله PASS/FAIL صریح دارد. **شکست یک مرحلهٔ اجباری = توقف کامل**؛ هیچ مرحلهٔ بعدی اجرا نمی‌شود؛ ادامهٔ خودکار ممنوع؛ ازسرگیری فقط با مجوز تازهٔ Owner + پاکسازی/قرنطینهٔ کامل.
3. Gateهای مستقل (T_INDEPENDENT_GATE_SPEC.md) **پیش از** مراحل متناظر اجرا می‌شوند؛ هیچ‌کدام خودشان را تأیید نمی‌کنند؛ سه authenticated signoff §۰-ز سند Gate (Operator attestation → Independent Reviewer verification → Owner authorization؛ هرکدام امضای detached روی attestation payload canonical؛ chain: Reviewer به Operator attestation/sig binding؛ Owner به Reviewer attestation/sig binding؛ SIGNOFF_CHAIN_MANIFEST برای ۶ فایل؛ trust bootstrap بیرون از باند پیش از P0) برای هر Gate لازم است.
4. هر action مخرب (kill/DROP/rollback/حذف) فقط پس از ثبت صریح علت و تأیید Owner انجام می‌شود.
5. **Production هرگز هدف mutation/destination/restore نیست.** دسترسی فقط-خواندنی مطابق «PRODUCTION ACCESS MODEL (گروه A: نقش و privilegeها V1..V10c؛ گروه B: مقایسه‌ها C1a..C4h)» فقط با مجوز Owner + دقیقاً همان queryهای §۰-ج + read-only role اثبات‌شده (همهٔ مسیرهای V1..V10c و RQ) + transport identity (G2) + evidence + fail-closed؛ RQ هویت endpoint را اثبات نمی‌کند. نبود مجوز ⇒ همهٔ مقایسه‌های Prod با وضعیت **DEFER/BLOCKED** (هرگز PASS) و T سبز نمی‌شود. Guard-only (N10) فقط رشتهٔ ورودی؛ هیچ اتصال.
6. شواهد در `YK_T_EVIDENCE_<stage>_<UTC-ts>/` طبق schema §۰-ز ذخیره؛ بدون **سه attestation canonical payload امضا‌شدهٔ متوالی (Operator → Independent Reviewer → Owner) + SIGNOFF_CHAIN_MANIFEST**، هر مرحله FAIL است.
7. هیچ PASS روی Prod؛ هیچ WAIVED=PASS؛ هیچ شمارش دستی Suite.
8. Candidate/region/gate/**staging copies** تا پایان T pin-verified بمانند؛ هر مغایرت ⇒ توقف قبل از هر چیز.
9. **هیچ mutation (از جمله create/drop DB) پیش از G1+G2 PASS انجام نمی‌شود.** پروویژنینگ Drill فقط در P-PROV با D11 صریح Owner.
10. **evidence هرگز پس از rollback/quarantine حذف نمی‌شود.**

## ۱) ترتیب اجرا و وابستگی‌ها

```
P0  Pre-Flight Pins & Ancestor/Staging Verify
      └─► G1 Environment (NO DB — offline) ──► G2 Host/Device Identity (transport first; صفر query پیش از آن)
            └─► P-PROV Authorized Drill Provisioning (D11؛ فقط پس از G1+G2 PASS)
                  └─► G3 Backup Destination & Taint Registry
                        └─► G4 Encryption & Swap Policy (+D7) ──► G5 Filesystem Durability (D3)
                              └─► G6 ACL Full Fidelity (۷ لایه) ──► G7 Restore Integrity & Post-Restore
                                    └─► P8 Post-Restore Cross-Check ──► P9 Evidence + Authenticated Sign-offs
```

**وابستگی تصمیمات Owner (binding):** P0 ← (trust bootstrap + nomination Reviewer) + D1,D2,D3,D4,D5,D6,**D7,D8**,D9,D10,D11,D12 · G1 ← D7,D9,**D11 (credential allowlist؛ بدون آن هیچ اجرایی)** (+staging root (A)/(B) §۰-د) · G2 ← D9,**D11** · **P-PROV ← D11** · G3 ← D1 · G4 ← D2,D5,D6,**D7** · G5 ← D3 · G6 ← D12 (+ read-only Prod بند §۰-ج/۲ فقط با مجوز) · G7 ← D4,D8,D10,D11 (+ read-only Prod فقط با مجوز) · **P9 ← همه + trust_bootstrap (fingerprintهای ثبت‌شدهٔ out-of-band)**. **هیچ Gateای بدون ثبت Owner شروع نمی‌شود.**

---

## ۲) مراحل تفصیلی — هر مرحله PASS/FAIL صریح

### P0 — Pre-Flight Pins & Ancestor/Staging Verify
- کارها: (۱) pin-check Candidate/region/SHA256SUMS/README (بدون re-run کل تست‌ها؛ فقط sha256 + اندازه)؛ (۱-bis) **Trust Bootstrap (pre-P0):** تعیین و ثبت بیرون از باند identity و fingerprint هر سه نقش (Operator/Reviewer/Owner) در `trust_bootstrap.txt`؛ **Reviewer انسانی مستقل یا external review service توسط Owner nominate می‌شود (ChatGPT GPG/fingerprint ندارد)**؛ کلیدها متمایز (هیچ two-role share)؛ ثبت: identity · role · scope (Gateهای قابل sign) · expiry (RFC3339 یا until-revoked+scope) · revocation procedure (چه کسی / کجا / اثر) · نحوهٔ احراز هر fingerprint (کانال out-of-band + مدرک)؛ **بدون trust_bootstrap کامل، P0 FAIL است**؛ (۲) ancestor isolation (§۰-د): انتخاب **(A) staging sticky/root parent** (`/tmp/yehja-t-staging-<UTC-ts>` mode 0700 EUID) یا **(B) trusted root Owner**؛ کپی artifacts داخل staging + re-verify؛ **credentials (PGPASSFILE/SSL_ROOTCERT + والدها) هم §۰-د هستند**: canonical realpath؛ regular file؛ ownership euid؛ mode 0600 برای PGPASSFILE؛ hardlink count بررسی؛ symlink رد؛ replacement resistance؛ **هیچ کپی‌ای از credentials به staging ساخته نمی‌شود**؛ **بدون هیچ تغییر روی artifactها**؛ (۳) ثبت **D1..D12** (هر کدام in gate_report یا P0 record): D1 registry path · D2 swap policy+waiver؟ · D3 durability · D4 Protocol A/B + (اگر B پذیرفته: ثبت صریح) · D5 dmsetup (حضور/عدم + table strict) · D6 fscrypt (پذیرش یا رد) · **D7 حالت (i) یا (ii)** · **D8 مسیر Disposal (local DROP / supabase delete project + تأیید)** · D9 system_identifier (یا SSL_ROOTCERT روش جایگزین) · D10 EXPECTED_MANIFEST_SHA256 + RSS budget + age retention · D11 PGPASSFILE 0600 (یا policy جایگزینِ صاحب‌اجازه؛ بند §۰-و — بدون آن اجرا شروع نمی‌شود) · D12 ACL rule + برنامهٔ ACL؛ (۴) `PGPASSFILE` 0600 بررسی mode/owner؛ umask 077؛ HISTFILE=/dev/null؛ (۵) env-strip libpq (فقط `PGPASSFILE`+`SSL_ROOTCERT`)؛ (۶) `DRILL_MODE` صریح؛ (۷) فهرست artifactها + sha256 در `inputs.sha256`؛ (۸) snapshot قبل/بعد محیط init.
- **PASS:** staging/ancestors §۰-د سبز؛ همهٔ D1–D12 ثبت‌شده؛ pins سبز؛ PGPASSFILE 0600؛ env-strip exact.
- **FAIL/Stop:** هر pin mismatch؛ هر ancestor غیرمعتمد؛ هر D غایب؛ ⇒ **توقف؛ شروع T ممنوع**؛ Owner موظف به تصمیم/ثبت است یا T کنسل می‌شود.
- **rollback:** نیست (بدون mutation).

### مرحلهٔ G1 — Gate Environment (NO connections؛ offline)
اجرا طبق سند Gate §«Gate 1»: **صفر اتصال DB/Prod؛ صفر query — حتی read-only؛ هیچ DB ساخته/حذف نمی‌شود؛ هیچ DDL/DML/ACL/extension/network**. ancestor re-verify شامل credentials؛ staging 0700؛ env-strip exact (`PGPASSFILE`+(در صورت ثبت)`SSL_ROOTCERT`). endpoint identity در این مرحله انجام نمی‌شود. **PASS** فقط با سه attestation + SIGNOFF_CHAIN_MANIFEST (مطابق §۰-ز؛ EVIDENCE_MANIFEST-bound). هر اتصال/query ⇒ FAIL + توقف.

### مرحلهٔ G2 — Gate Host/Device Identity (transport identity FIRST؛ NO DB تا آن مرحله)
همان spec Gate 2: **transport verification پیش از هر DB session/query — بدون آن هیچ session باز نمی‌شود**؛ مکانیزم: local ⇒ خواندن `system_identifier` مستقیماً از ماشین (بدون network)؛ supabase دورریختنی ⇒ `openssl s_client -connect db.<ref>.supabase.co:5432 -servername db.<ref>.supabase.co -showcerts </dev/null`؛ استخراج **SAN list + full cert chain + fingerprintها** و تطبیق با پیش‌ثبت‌شدهٔ P0 (out-of-band تأییدشده)؛ `sslmode=verify-full` + `SSL_ROOTCERT`؛ guard-only Prod refs به‌عنوان **رشته** (هیچ اتصال Prod)؛ **در این Gate هیچ query ارسال نمی‌شود — نه RQ**؛ mismatch ⇒ FATAL. **هیچ DB ساخته نمی‌شود.** FAIL ⇒ توقف.

### مرحلهٔ P-PROV — Authorized Drill Provisioning (فقط پس از G1+G2 PASS)
همان spec §۰-هـ/P-PROV: D11 ثبت؛ ساخت **یک** DB دورریختنی local با `DRILL_CREATE_DB=1` و تأیید صریح Owner **یا** تأیید پروژهٔ دورریختنی supabase؛ ثبت identity دقیق (نام/port/UTC/hash) در evidence؛ **بدون G1/G2 PASS این مرحله FAIL است**؛ هرگز reuse؛ هرگز DROP/CREATE بدون D11 و Owner. **PASS⇒** ثبت identity؛ **FAIL⇒** STOP TOTAL + هیچ G3.

### مرحلهٔ G3 — Gate Destination & Taint
همان spec Gate 3 (DEST canonical؛ containment؛ renameat2 NOREPLACE؛ قفل؛ ۶عضو validator؛ registry؛ ancestors pre-publish re-verify). FAIL ⇒ صفر publish (یا حذف فقط بستهٔ این اجرا؛ N43)؛ توقف.

### مرحلهٔ G4 — Gate Encryption & Swap (+D7)
همان spec Gate 4: age round-trip؛ TMP policy؛ swap policy (D2)؛ dmsetup table (D5)؛ fscrypt parser (D6)؛ **D7 — plaintext-on-disk invariant: (i) اعمال (TMPDIR tmpfs/encrypted) یا (ii) استثنای ثبت‌شدهٔ Owner با compensating controls؛ بدون D7 ثبت‌شده Gate 4 FAIL**؛ **PGPASSFILE فقط**. FAIL ⇒ توقف؛ staging قرنطینه؛ صفر publish.

### مرحلهٔ G5 — Gate Filesystem Durability
همان spec Gate 5 (FSTYPE محلی؛ fsync file+parent؛ D3 درج؛ sync -f pre-publish). FAIL ⇒ توقف؛ قرنطینه؛ فقط Owner.

### مرحلهٔ G6 — Gate ACL Full Fidelity (۷ لایه)
- کارها (Drill provisioned): (۱) target snapshot با `snapshot_all.sql` REPEATABLE READ + markers parse؛ Protocol A تلاش؛ fail_a ⇒ Protocol B **فقط با D4 ثبت‌شده**؛ (۲) ۷ TSV + NF؛ (۳) gen_post + diff_<layer>؛ (۴) replay با approved ledgers؛ SET LOCAL ROLE؛ grantor blast-radius؛ (۵) ز1–ز10 × ۷ لایه = ۰؛ (۶) post_replay_diff.txt regular-file صفر diff؛ (۷) grantor_lost خالی/waiver؛ (۸) RSS بند D10؛ (۹) PUBLIC invariant + GRANT OPTION round-trip + typeacl زیرخط‌دار؛ (۱۰) B1–B6؛ **اگر snapshot از Prod لازم است، فقط طبق §۰-ج/۲ با مجوز Owner — در غیر این‌صورت fixture/بسته؛ و حالت «Prod ACL snapshot blocked» ثبت می‌شود و Gate 6 نمی‌تواند سبز تلقی شود برای مسیر Prod-anchored**.
- **PASS:** ۸ شرط گام ۱۰ satisfied × ۷ لایه.
- **FAIL:** هر diff غیرصفر/unrecoverable/NF غلط ⇒ توقف؛ H1 ≤ Partial؛ DROP فقط با Owner (D8).

### مرحلهٔ G7 — Gate Restore Integrity & Post-Restore Verification
- کارها: (۱) pre-restore validation (sha256 ۶عضو؛ age decrypt؛ TOC)؛ (۲) `pg_restore --single-transaction --exit-on-error`؛ اولین خطا ⇒ rollback + FAILED/TAINTED + registry؛ (۳) canary؛ (۴) **chunked hash diff Prod vs Drill — فقط با مجوز §۰-ج/۲؛ وگرنه DEFER (BLOCKED_BY_OWNER_DECISION) صریح ثبت و گیت نمی‌تواند Green باشد**؛ (۵) cfg byte-identical؛ (۶) extensions/roles/sequences inventory؛ (۷) RSS بند D10؛ (۸) Protocol mode درج؛ (۹) EXPECTED_MANIFEST_SHA256 جدید؛ (۱۰) گزارش complete؛ **D8 Disposal فقط با Owner**؛ **evidence هرگز حذف نمی‌شود**.
- **PASS (همه لازم):** بندهای (۱)–(۹) سبز + ACL ۷ لایه=۰ + drift کاتالوگی=۰ (یا فقط pre-approved allowlist غیر امنیتی) + گزارش complete + سه attestation authenticated زنجیره‌ای (SIGNOFF_CHAIN_MANIFEST). **هیچ PASSی بدون chunked-hash/Prod comparison اجراشده و سبز مجاز نیست.**
- **FAIL (hard):** هر security-critical catalogue drift = FAIL اجباری: RLS disabled/حذف policy؛ هر ACL/privilege drift روی object/role (PUBLIC grants، WITH ADMIN OPTION)؛ تغییر SECURITY DEFINER (ownership/search_path/EXECUTE/proconfig)؛ هر اختلاف Trigger؛ هر constraint امنیتی/تمامیتی؛ هر schema/table/function/extension غیرمجاز؛ افشای غیرمنتظرهٔ داده/RPC public؛ هر role-membership escalation. **هیچ Owner post-hoc acceptance این hard-failها را PASS نمی‌کند.**
- **DEFER:** نبود مجوز §۰-ج/۲ ⇒ همهٔ مقایسه‌های Prod = **DEFER (BLOCKED_BY_OWNER_DECISION)** (T non-green؛ H1 غیر-Green)؛ غیبت D4/D8/D10/ابزار ⇒ DEFER؛ هر DEFER باید در gate_report صریحاً ثبت شود.
- **FAIL از rollback:** rollback تراکنشی DB انجام می‌شود (اثبات pg single-transaction)؛ اما **خروج‌های فایلی evidence/registry/marker قرنطینه حفظ می‌شوند**؛ مقصد FAILED/TAINTED؛ Disposal فقط با Owner (D8)؛ گزارش = FAIL؛ هیچ ادعای H1.

### P8 — Post-Restore Catalogue & Cross-Check
- کارها: (۱) تأیید شمارش/انطباق جداول public، FKها، indexes، RPCها، triggerها، RLS policies؛ (۲) diff کاتالوگی Prod vs Drill — **فقط با مجوز §۰-ج/۲**؛ در غیر این‌صورت **DEFER (BLOCKED_BY_OWNER_DECISION)** ثبت؛ (۳) bucket_stats دست‌چین؛ (۴) گزارش Post-Restore کامل؛ (۵) هیچ کوئری خارج از §۰-ج/۲.
- **PASS:** drift=۰ (یا فقط **pre-approved allowlist**ِ غیر امنیتی؛ هر اختلاف امنیتی ⇒ FAIL اجباری — هیچ post-hoc Owner acceptance).
- **FAIL:** هر security-critical drift (فهرست §Gate 7) یا drift نامستند ⇒ توقف؛ H1=Blocked.
- **DEFER:** نبود مجوز §۰-ج/۲ یا تصمیم ثبت‌نشده ⇒ **DEFER — BLOCKED_BY_OWNER_DECISION** (نه PASS، نه FAIL واقعی)؛ T غیر-Green.

### P9 — Evidence Pack Complete & Owner Final Sign-off
- کارها: (۱) جمع‌آوری همهٔ `YK_T_EVIDENCE_*`؛ (۲) **EVIDENCE_MANIFEST.txt canonical** (بازگشتی؛ recursive؛ sorted byte-wise؛ per-entry `<sha256> <filetype> <bytes> <relpath>`) + sha256 مستقل آن؛ (۳) **سه canonical attestation امضا‌شده برای هر Gate/stage (§۰-ز)** — Operator → Reviewer → Owner؛ هرکدام detached signature روی **attestation payload canonical** خودش؛ **chain binding**: Reviewer در attestation خود operator_attestation_sha256 + operator_signature_sha256 را درج می‌کند؛ Owner در attestation خود reviewer_attestation_sha256 + reviewer_signature_sha256 را درج می‌کند؛ **SIGNOFF_CHAIN_MANIFEST.txt** پوشش ۶ فایل (`signoff_*.txt/.sig`) + Gate ID + UTC دارد؛ fingerprintها در **trust_bootstrap** ثبت‌شده (پیش از P0، out-of-band، متمایز برای سه نقش)؛ **ChatGPT نه GPG signature دارد نه fingerprint — Owner human reviewer یا external service nominate می‌کند**؛ (۴) MANIFEST_SHA256 جدید؛ (۵) تصمیم صریح Owner: **authorize H1** یا **defer/reject** (فقط پس از سه signoff authenticated کامل)؛ (۶) Disposal طبق D8؛ (۷) آرشیو evidence خارج از repo طبق D10 retention با re-verify.
- **PASS:** هر Gate سبز (هیچ DEFER ثبت‌نشده‌ای باقی نمانده) + سه attestation authenticated زنجیره‌ای کامل برای هر Gate (SIGNOFF_CHAIN_MANIFEST) + گزارش complete + Owner authorization ⇒ Owner می‌تواند H1 را تعیین‌تکلیف کند.
- **FAIL/Partial:** هر نقص ⇒ H1 ≤ Partial؛ هیچ authorization صادر نمی‌شود؛ evidence باز؛ T این دور «failed».

---

## ۳) جدول PASS/FAIL صریح هر مرحله (خلاصه)

| مرحله | PASS اگر | FAIL اگر | اقدام FAIL |
|---|---|---|---|
| P0 | staging/ancestors سبز + D1..D12 ثبت + pins | هر pin/ancestor/تصمیم غایب | توقف؛ T شروع نمی‌شود |
| G1 | env-strip exact + ns ok + صفر اتصال/DB/query + ancestors (incl. credentials) + D7/D9 ثبت | هر leakage/ancestor/credential نامطابق/هر اتصال یا query | توقف؛ صفر mutation |
| G2 | transport identity verification پیش از هر DB session (openssl s_client یا local system_identifier)؛ **صفر session/query در این Gate**؛ RQ فقط در اولین session پس از P-PROV | mismatch/هر query یا session پیش از transport/Prod connection بدون مجوز | توقف؛ re-register |
| P-PROV | ثبت identity DB/پروژهٔ دورریختنی؛ D11 ثبت؛ پس از G1+G2 | هر create/drop قبل از G1/G2؛ هر reuse؛ D11 غایب | STOP TOTAL؛ G3 ممنوع |
| G3 | canonical + renameat2 + validator + registry + ancestors re-verify | ANY pre-check/validator fail | توقف؛ صفر publish (یا حذف فقط بستهٔ این اجرا) |
| G4 | age ok + TMP اثبات + swap policy + **D7 ثبت (invariant یا exception Owner)** + PGPASSFILE فقط | اثبات ناقص/waiver بدون ثبت/D7 غایب؛ هر ادعای absolute secure-delete | توقف؛ staging قرنطینه؛ exception ⇒ DEFER/residual-risk (هرگز PASS) |
| G5 | FSTYPE local + fsync ok + D3 درج | fsync fail/خلأ durability | توقف؛ قرنطینه؛ فقط Owner |
| G6 | ۸ شرط × ۷ لایه = ۰ (snapshot Prod فقط با مجوز §۰-ج/۲) | هر diff/unrecoverable/prose شکست | توقف؛ H1≤Partial؛ DROP با Owner |
| G7 | restore single-transaction موفق؛ ACL=۰؛ chunk-diff اجراشده و سبز؛ گزارش complete؛ سه attestation زنجیره‌ای authenticated | هر hard-fail security-critical (RLS/ACL/SECDEF/trigger/constraint/extension/public-RPC) یا blocked-state پنهان؛ نبود مجوز §۰-ج/۲ ⇒ **DEFER (هرگز PASS)** | rollback DB؛ FAILED/TAINTED؛ evidence حفظ؛ D8 |
| P8 | drift=۰ (فقط pre-approved allowlist غیر امنیتی) | هر security-critical drift/نامستند | توقف؛ H1=Blocked |
| P9 | سه attestation زنجیره‌ای × هر Gate + SIGNOFF_CHAIN_MANIFEST + EVIDENCE_MANIFEST + گزارش + MANIFEST_SHA256 | هر نقص / امضا نامعتبر / ترتیب Operator→Reviewer→Owner رعایت نشده | H1 ≤ Partial؛ نه authorize |

**هیچ «continue on fail» در هیچ ستونی مجاز نیست.** هر FAIL نیازمند رفع نقص + بازبینی مستقل + مجوز تازهٔ Owner است.

## ۴) Rollback / Quarantine / Disposal — قوانین قطعی و صریح

- **pg_restore --single-transaction** تنها Rollback تراکنشیِ واقعی است: DDL/DML restore یک‌جا کامیت یا رول‌بک می‌شود.
- **Filesystem publish / artifact creation / registry updates / evidence creation تراکنش DB نیستند.** مدل بازیابی آن‌ها:
  (الف) انتشار اتمیک No-Replace — مقصد نهایی یا کامل یا اصلاً (بدون fallback؛ errno map صریح)؛
  (ب) quarantine با marker `.yehja_tainted_*` (noclobber+umask 077) — N58؛
  (ج) `YK_TAINT_REGISTRY` — ثبت پایدار survive Restart (D1)؛
  (د) Disposal فقط با تأیید Owner (D8): Supabase دورریختنی = delete project؛ local = DROP DATABASE از maintenance DB؛ **هرگز Prod؛ هرگز DROP بدون Owner؛ هرگز حذف evidence**؛ با ثبت کامل قبل/بعد هر عمل؛
  (هـ) **evidence NEVER destroyed**؛ فقط حفظ/hash/انتقالِ موردتأیید Owner.
- **هیچ ادعای «rollback کامل» مجاز نیست.** حالت نهایی T همیشه یکی از اینهاست: (سبز کامل) یا (FAILED/TAINTED + قرنطینه + Disposal ثبت‌شدهٔ Owner) یا (DEFER).

## ۵) زمان‌بندی و نقش‌ها (نمای عملیاتی؛ نه ادعای واقعی)

| بخش | نقش | مدت تقریبی | خروجی |
|---|---|---|---|
| P0 + G1 + G2 + P-PROV | Operator + Owner + بازبین | ~نیم‌روز | staging + evidence Gate1/2/P-PROV |
| G3–G5 | Operator + Owner | ~نیم‌روز + fixture time | evidence Gate3/4/5 |
| G6 | Operator + DB fixtures + بازبین | ۱–۲ روز | evidence Gate6 |
| G7 + P8 | Operator + QA | ۱ روز | evidence Gate7 + گزارش |
| P9 | Owner + بازبین | ~ساعت | H1 verdict |

**قبل از هر بخش:** sync با Owner؛ **پس از هر بخش:** evidence آمادهٔ review؛ بدون review شروع بخش بعد ممنوع.

## ۶) اثبات منفی (برای اعتماد؛ همه در T)

اجرای عمدی هر یک از N1/N4a/**N4b**/N6/N10 (رشتهٔ guard، بدون اتصال)/N33/N44/N57 باید آشکارا FAIL شود؛ اگر PASS شد، Gate مربوطه FAIL است و T متوقف (N1_N145_READINESS_MATRIX.md). N4b فقط با مجوز Owner (D12/N4b ثبت) اجرا می‌شود — BLOCKED_BY_OWNER_DECISION. **N10: رشتهٔ guard به تابع گارد پاس می‌شود — هیچ اتصال Prod؛ هیچ fingerprint query روی Prod؛ هرگونه «Owner approval برای fingerprint Prod» چنین مجوزی صادر نمی‌کند؛ مقایسهٔ فقط-خواندنی Prod فقط از مسیر مستقل §۰-ج/۲ با Owner authorization جداگانه و دقیقاً همان queryهای گروه A/B §۰-ج اجرا می‌شود.**

## ۷) آنچه این پلان صریحاً ممنوع می‌کند

- اجرای هر مرحله بدون مجوز Owner.
- ساخت/حذف هر DB پیش از G1+G2 PASS (§۰-هـ سند Gate) — **هرگز**.
- تغییر artifact پذیرفته‌شده برای «سبز کردن» T؛ هیچ v5.22؛ هیچ patch Candidate.
- استفاده از تست‌های ns/stub به‌عنوان «اثبات T».
- auto-continuation پس از هر FAIL.
- WAIVED=PASS؛ PGPASSWORD (بدون re-audit §۰-و سند Gate)؛ هر اتصال Prod خارج از §۰-ج/۲.
- حذف evidence حتی پس از rollback.
- /home/user chmod یا هر تغییر میزبان.

## ۸) تعریف DONE برای Controlled T (فقط پس از مجوز)

T وقتی «DONE» خوانده می‌شود که G1..G7 (+P-PROV) همگی سبز (هیچ DEFER ثبت‌نشده) با evidence + **سه attestation authenticated زنجیره‌ای (Operator→Reviewer→Owner؛ SIGNOFF_CHAIN_MANIFEST) برای هر مرحله** + P8 + Owner authorization در P9 باشند. تا آن لحظه: **T = BLOCKED؛ H1 = BLOCKED؛ Production = FORBIDDEN.**

نگارش: ۲۰۲۶-۱۲-۲۳ (Remediation R3) · بازبینی: مستقل (ChatGPT؛ رد R2 — در انتظار re-verdict R3) · تصمیم نهایی عملیاتی: Owner.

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
