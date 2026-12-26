# R11_CHANGES — رفع نقص بحرانی پوشش Large Object + تثبیت ارجاعات packet — 2026-12-26

**Cycle:** R11 (branch `remediation/r4-phase02-evidence`; PR #1) · **Trigger:** دستور صریح Owner (R11, 2026-12-26) — «رفع نقص بحرانی پوشش PostgreSQL Large Objects و تثبیت ارجاعات Packet» روی repo `darktextfa-spec/yehja`.
**Binding (بدون تغییر): H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN · MERGE = NOT AUTHORIZED · Independent Review = PENDING.** این تحویل فقط **fix + evidence** است؛ هیچ PASS/پذیرش/مجوز عملیاتی صادر نمی‌شود؛ R11-F1 تا verdict مستقل و تصمیم Owner بسته نمی‌شود.

## ۱) یافته — CRITICAL (شناسهٔ جدید: **R11-F1**؛ OPEN)

بستهٔ PHASE_02 **هیچ** پوششی برای موارد زیر نداشت: `pg_largeobject_metadata` (`lomowner`/`lomacl`)، privilegeهای SELECT/UPDATE روی Large Objectها (به تفکیک PUBLIC/نقش مستقیم/نقش‌های INHERIT-reachable/نقش‌های SET-reachable)، ownership Large Object از طریق INHERIT/SET، وضعیت `lo_compat_privileges`، و قابلیت تغییر آن با `has_parameter_privilege`. این نقص اثبات «read-only بودن نقش» را بی‌اعتبار می‌کند؛ طبق دستور Owner یافته CRITICAL ثبت شد و **هیچ PASS ی بدون این پوشش معتبر نیست**.

## ۲) تصمیم طراحی — catalog-based؛ سازگار با PG16/17؛ بدون `has_largeobject_privilege` (PG18-only؛ ممنوع)

| query | نقش | نکته |
|---|---|---|
| `LORQ` | چک **per-session اجباری هم‌سنگ RQ**: `SELECT current_setting('lo_compat_privileges');` | هر session؛ مقدار `on` ⇒ read-only اثبات نمی‌شود ⇒ **BLOCKED** مگر ثبت Owner |
| `LO1` | PUBLIC روی LOها (`grantee = 0`) + تفکیک `stored_acl`/`builtin_default` (`acldefault('L', lomowner)`) | built-in برای largeobject هیچ حق PUBLICی نمی‌دهد؛ `lomacl IS NULL` ⇒ owner-only (rw) |
| `LO2` | privilegeهای **مستقیم** نقش روی LOها برای `session_user`/`current_user` | ارزیابی `COALESCE(lomacl, acldefault('L', lomowner))` — همان الگوی NULL-ACL الزام‌آور R7؛ superuser با `src_is_superuser` + ردیف synthetic `ALL (superuser bypass)` |
| `LO3` | privilegeهای **INHERIT-reachable** (بازگشتی؛ هر یال `inherit_option=true`) | بدون SET ROLE قابل مصرف‌اند |
| `LO4` | privilegeهای **SET-reachable** (بازگشتی؛ یال‌های `set_option=true`) | فقط پس از `SET ROLE` قابل مصرف‌اند (الگوی V10a/V10b/V10c) |
| `LO5` | دسترسی به **تغییر** پارامتر `lo_compat_privileges` در سه طبقهٔ جدا: `DIRECT_INHERIT` (تابع موتور `has_parameter_privilege`؛ direct+INHERIT)، `VIA_SET` (پیمایش بازگشتی یال‌های SET + ارزیابی privilege نقش‌های SET-reachable؛ **هرگز در DIRECT_INHERIT ادغام نمی‌شود**)، `public` | برای `SET` و `ALTER SYSTEM`؛ `effective=true` ⇒ امکان خاموش/روشن‌کردن flag ⇒ اثبات read-only بی‌اعتبار ⇒ **BLOCKED** مگر ثبت Owner |
| `LO6` | ownership **مستقیم** Large Objectها برای هر دو پایه (tag `as_role`) | — |
| (V9e) | دامنهٔ هفتم `largeobject` (`obj = 'lo:' \|\| oid`) افزوده شد؛ `reach_class` ∈ {INHERIT_ONLY, SET_ONLY, COMBINED} | **فقط همین افزودن؛ سایر بایت‌های V9e بدون تغییر** |
| Group B: `C1m` | snapshot `(loid, owner, lomacl)` — مقایسهٔ Drill↔Prod (cluster-global) | بدون placeholder؛ text fixed |
| Group B: `C1n` | تعداد LO به تفکیک owner | fixed |
| Group B: `C4i` | وضعیت runtime پارامتر (`setting`, `context`, `pending_restart`) | fixed |
| Group B: `C4j` | `pg_parameter_acl` برای `lo_compat_privileges` | fixed |

- `has_parameter_privilege` روی PG16.16/PG17.12 تأیید شد: superuser ⇒ `t/t`؛ `GRANT SET ON PARAMETER …` ⇒ grantee `t/f`؛ INHERIT-TRUE عضو ⇒ `t`؛ INHERIT-FALSE ⇒ `f`؛ عضو SET-only ⇒ `f` (موتور SET-reach را داخل تابع لحاظ نمی‌کند؛ به همین دلیل طبقهٔ `VIA_SET` جدا پیاده شد)؛ literal `'public'` ⇒ `f`؛ `'PUBLIC'` ⇒ runtime error.
- شمارش‌ها: گروه A = **۳۴** (RQ, LORQ, V1..V10c, LO1..LO6)؛ گروه B = **۲۶** (C1a..C1n, C2a..C4j)؛ مجموع ثبت‌شده = **۶۰**.

## ۳) Fixture و اجرا — PG16.16 / PG17.12 (کلاسترهای دورریختنی محلی؛ fresh initdb؛ فقط unix socket؛ هیچ TCP/شبکه؛ هیچ Prod/Staging/Supabase)

`r11-fixture.sql` (commit این دور): roles `r11_a/r11_inh/r11_inh2/r11_inh_f/r11_set/r11_set2/r11_plain/r11_own/r11_own_inh/r11_own_set/r11_p/r11_p_inh/r11_p_set/r11_p_inh_f/r11_pub` و LOهای ثابت‌OID: **710001** (UPDATE→r11_a)، **710002** (UPDATE→PUBLIC)، **710003** (UPDATE→r11_a؛ probes INHERIT/SET)، **710004** (owner `r11_own`، بدون ACE)، **710005** (owner `postgres`، بدون ACE). پارامتر `lo_compat_privileges`: `GRANT SET … TO r11_p`.
Expectations **پیش از اجرا** در `r11-EXPECTED.txt` ثبت شد (شامل amendments A6 — پایین‌تگ LO5 به `public` برای اسکن zero-tolerance).

نتایج (هر دو engine): **۳۲/۳۲ assert ⇒ NO-CASE-FAIL** (`verification-runtime-largeobject-pg16.txt` / `-pg17.txt`):
- direct UPDATE (S1): `lo_put` OK؛ `lo_get` (ضد-UPDATE) ERROR؛ LO2 row `(710001, UPDATE)` ✓
- PUBLIC UPDATE (S2): `r11_plain` نوشت OK؛ خواند ERROR؛ LO1 ⇒ فقط `(710002, UPDATE, stored_acl)`؛ صفر `builtin_default` row ✓
- INHERIT (S3): تک‌قفزه/چندقفزه OK؛ INHERIT-FALSE control ERROR؛ LO3 rows درست؛ صفر برای r11_inh_f/r11_plain ✓
- SET-reachable (S4): بدون `SET ROLE` ERROR؛ با `SET ROLE r11_a` OK؛ چندقفزه SET OK؛ LO4 rows جداگانهٔ r11_a ✓ (ACE `r11_set` وجود ندارد ⇒ صفر row برای او)
- ownership از طریق INHERIT/SET (S5): `r11_own_inh` write OK؛ `r11_own_set` بدون SET ROLE ERROR؛ با SET ROLE OK؛ **V9e**: `domain=largeobject obj=lo:710004 reach_class=INHERIT_ONLY` (r11_own_inh) و `SET_ONLY` (r11_own_set)؛ برای مالک مستقیم صفر row (V9e فقط membership-reachable را پوشش می‌دهد)؛ **LO6** مالک مستقیم را گزارش می‌کند ✓
- NULL-ACL + owner default (S6): `lomacl IS NULL` برای 710004/710005؛ `acldefault('L')` ⇒ فقط owner (`rw`)؛ صفر grantee=0؛ `r11_plain` denied؛ `postgres` OK ✓
- `lo_compat_privileges=on` (S7): fresh sessions `off`؛ `r11_plain` SET ⇒ ERROR؛ `r11_p` SET OK؛ با flag روی همان session، `lo_put`/`lo_get` روی LO بدون هیچ ACE ⇒ OK (bypass)؛ session تازه دوباره `off` ✓
- role دارای SET privilege (S8): `pg_parameter_acl={postgres=sA/postgres,r11_p=s/postgres}`؛ matrix `has_parameter_privilege` درست (postgres `t/t`؛ r11_p `t/f`→ پس از `GRANT ALTER SYSTEM` `t/t` → پس از REVOKE باز `t/f`؛ `r11_p_inh` `t`؛ `r11_p_inh_f`/`r11_p_set`/`r11_plain` `f`؛ `public` `f`)؛ engine probes r11_p(OK)/r11_p_inh(OK)/r11_p_inh_f(ERROR)/r11_p_set(ERROR → با `SET ROLE r11_p` OK) ✓
- negative control (S9): همهٔ privilegeها `f`؛ LO2/LO4 صفر row؛ `VIA_SET` صفر row؛ `has_parameter_privilege` هر دو `f` ✓
- spec "as written" اجرا شد (S10): LORQ/LO1/LO2/LO3/LO4/LO5/LO6/V9e — بدون خطای parse/runtime روی هر دو engine ✓

## ۴) Hashها / شمارش‌ها / manifest

- **V9e:** `52ffdf68…` (R10) → **`753210f3476569e8613b6d3cdef04b91b4da90fafb123778926070ad3f5167e3`** (افزودن دامنهٔ largeobject). **LO5:** `b8b31496cd4f55eb86314de2e0555c25b06a1306881a2d573453f5619b7fd45c` (پس از پایین‌تگ شدن). بقیهٔ hashهای قبلی بدون تغییر؛ verifier hardened ⇒ **60/60 MATCH، integrity OK**.
- **spec:** `5c3b717165d8ba0f02c5d1f2a75e59775c135a8c55856d246565da620ef4326d` (R10.1) → **`afa17d452dd4d42f988c2ad9688d757f53be2ae953f7cc9ea411f5fb6a698bcb`** (R11).
- **manifest SHA256SUMS-PHASE_02.txt:** بازساخته پس از آخرین تغییر PHASE_02 → **`c24aade86bb1663ddf2fc3bb2d210b0fa0fa0f1aca32b5fe146a99df7e095108`** (**6/6 OK**؛ `verification-manifest-check.txt`).
- دو پارسر: pglast 6.17 (PG16.1 grammar) و 7.25 (PG17.7 grammar) ⇒ **60/60، 0 failures**؛ spell-check (`'public'` only؛ `has_parameter_privilege` افزوده شد) OK؛ forbidden-scan query lines clean (بدون md5/string_agg/`PUBLIC` uppercase؛ `has_largeobject_privilege` فقط در متن مستندات به‌عنوان «استفاده نشده» ذکر شده، نه در query lines)؛ dependency-order PASS بدون تغییر؛ frozen pins 7/7 (working tree؛ `git diff … PHASE_01` خالی).
- شش سند PHASE_02 هماهنگ شدند: شمارش‌ها ۲۷→**۳۴** (A) و ۴۹→**۶۰** (کل)؛ لینک‌های state زنده (branch + PR #1) به‌جای SHA مشخص؛ `N1_N145` binding model (خط ۴۱) هم LORQ/LOها را می‌شناسد؛ REPRODUCE/pinها بدون تغییر.
- verifierها به‌روز شدند: `verify_query_hashes.py` و `verify_query_syntax.py` و `verify_public_spelling.py` (grammarهای ID با `LORQ|LO\d+` و `has_parameter_privilege` برای spelling).

## ۵) محدودیت‌ها / غیرادعاها

- هیچ Gate/Drill/restore/comparison اجرا نشد؛ **هیچ Prod/Staging/Supabase لمس نشد**؛ هیچ PASS/پذیرشی صادر نشد؛ R11-F1 OPEN تا verdict مستقل + تصمیم Owner.
- runtime فقط و فقط روی کلاسترهای دورریختنی محلی (fresh initdb؛ socket-only؛ 2026-12-26) — این «اثبات Gate» نیست.
- `lo_compat_privileges` و `ALTER SYSTEM` این دور روی هیچ کلاستر پایدار نشد (فقط REVOKE پس از GRANT روی دورریختنی؛ zero-artifact).
- frozen pinها: working tree 7/7 OK؛ vs `03d32d6…` هیچ بایت PHASE_01/frozen تفاوت نکرد؛ PHASE_01 accepted artifacts دست‌نخورده.
- **H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN · MERGE = NOT AUTHORIZED** بدون تغییر.
