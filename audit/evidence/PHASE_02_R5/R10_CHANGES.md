# R10_CHANGES — تصحیح معنایی ADMIN OPTION در V3 و ممیزی مستقل — 2026-12-25

**Cycle:** R10 (branch `remediation/r4-phase02-evidence`; PR #1) · **Trigger:** ماموریت صریح Owner (R10) — رفع گزارش اشتباه/مبهم `via_admin_option` در V3 (defect-of-meaning, همان ریشهٔ بخشی از خوانش‌های اشتباه پیرامون NEG-OWN-3).
**Binding (بدون تغییر): H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN · MERGE = NOT AUTHORIZED.** هیچ Push در این تحویل انجام نشد؛ push نیازمند دستور صریح جداگانهٔ Owner است.

## ۱) یافته (ریشهٔ خطا) — پاسخ به ۵ پرسش مأموریت

SQL واقعی V3 (R9، ثبت‌شدهٔ قبلی) ستون `via_admin` را به‌صورت `p.via_admin OR COALESCE(m.admin_option,false)` روی تمام یال‌های مسیر **OR** می‌کرد و خروجی را با نام `via_admin_option` گزارش می‌داد. قرارداد مستند (R5) صریحاً آن را «وجود admin_option در مسیر» تعریف کرده بود، ولی متن‌های بعدی آن را معادل قدرت «grant-reachable» جلوه دادند. دقیق:

1. **via_admin چگونه ساخته می‌شود؟** OR-انباشتی روی همهٔ یال‌های مسیر (در پایهٔ مستقیم: `COALESCE(m.admin_option,false)`؛ در بازگشتی: `p.via_admin OR COALESCE(...)`) — نه AND-انباشتی و نه مشروط به یال ورودی به مقصد.
2. **آیا به کل مسیر پایین‌دستی انتشار پیدا می‌کند؟** از نظر «presence» بله (OR) — یعنی هر یال admin در هر نقطهٔ مسیر پرچم را روشن می‌کند.
3. **آیا `via_admin_option=true` اختیار مؤثر کاربر برای مدیریت عضویتِ نقشِ مقصد است؟** **خیر.** قدرت واقعی GRANT/REVOKE نقش R روی PG16/17 با `has_admin_privs_of_role(member, R)` سنجیده می‌شود (src/backend/commands/user.c: `check_role_membership_authorization` (≈line 2148)؛ src/backend/utils/adt/acl.c `has_admin_privs_of_role`): پیمایش **فقط از یال‌های `inherit_option=true`** (`ROLERECURSE_PRIVS`) و سپس یالِ مستقیمِ هر یال ‌اسکن‌شده به R با `admin_option=true`. INHERIT-بودن یال ورودی به R ملاک نیست؛ SET گزینه اصلاً نقشی ندارد؛ superuser همیشه مجاز است. پس صرف وجود admin روی یک یال داخلیِ مسیر (غیرقابل‌پیمایش یا بی‌ربط به R) هیچ مجوزی برای GRANT/REVOKE نقش R نمی‌دهد.
4. **آیا ADMIN با INHERIT/SET اشتباه گرفته می‌شد؟** عملاً بله — ستون واحد `via_admin_option` با پرچم‌های دقیق‌تر `via_inherit`/`set_path_only` اشتباه‌خوانده‌می‌شد و در قرارداد «SET-خاردار» نام‌گذاری شد؛ علاوه بر آن، هر سه مدل مجوز (`has_privs_of_role`/`member_can_set_role`/`has_admin_privs_of_role` + `is_admin_of_role` برای ALTER/DROP/RENAME با `ROLERECURSE_MEMBERS` یعنی هر یال + مصادرهٔ `CREATEROLE`) ردیابی نمی‌شدند.
5. **paths_found و min(depth)؟** آن‌ها مسیرهای *usable* را می‌شمارند که شامل via_admin (در هر جای مسیر) بود؛ پس یک مسیر «فقط با admin بی‌اثر در انتهای مسیر شکست‌خورده» گزارش می‌شد و paths_found تورمی کاذب می‌داشت — برای هر تقاطعِ قرارداد این نادقيق بود.

**نتیجهٔ ممیزی:** گزارش R9 که می‌گفت «مسیرهای ADMIN-only مطابق قرارداد قبلی حفظ می‌شوند» از نظر نام‌بستنِ اختیار دقیق ناکافی بود؛ ستون `via_admin_option` هرگز نباید به‌عنوان «اختیار مؤثر» خوانده می‌شد. این یک نقص معنایی واقعی است، نه صِرف پاک‌سازی متن.

## ۲) تصمیم طراحی (Option الف) — و چرا

گزینه‌های مجاز: (الف) الگوریتم را طوری اصلاح کن که ADMIN فقط در محدودهٔ واقعی PostgreSQL گزارش شود؛ (ب) اطلاعات خام مسیر را نگه دار ولی نام/قرارداد ستون را طوری بنویس که صرفاً «حضور admin در یال/مسیر» باشد.
**تصمیم: ترکیب الف با حداقلِ صادقانهٔ ب** — نه صرفاً تغییر نام:
- ستون خامِ قدیمی با نام صریح **`via_admin_edge_in_path`** حفظ می‌شود (حضور admin در مسیر؛ هیچ اختیار مؤثری اثبات نمی‌کند).
- دو ستون جدید موتور‌دقیق افزوده شد:
  - **`via_admin_grant`** = معادل `has_admin_privs_of_role(member, dest)`: true iff روی مسیر، یال‌های **پیش از یالِ ورودیِ مقصد** همگی `inherit_option=true` و یالِ ورودی به مقصد `admin_option=true` (OR-تجمیع روی مسیرها؛ برای superuser مقدار true گزارش می‌شود چون موتور همیشه superuser را معاف می‌داند — سازگار با منابع).
  - **`via_admin_ddl`** = معادل `is_admin_of_role(member, dest)`: true iff یالِ ورودی به مقصد `admin_option=true` (پیمایش all-edges؛ بی‌قید inherit/set). ALTER/DROP/RENAME نقش به‌علاوه نیازمند `CREATEROLE` (یا superuser) روی کاربر منبع است.
- `usable` = `via_inherit OR via_set OR admin_all` (پوشش قبلی حفظ شد؛ هیچ ردیف‌ دید‌پذیری حذف نشد)؛ `paths_found`/`min(depth)` همان‌طور فقط روی usable محاسبه می‌شوند؛ `via_inherit`/`set_path_only`/چرخه‌شکنی بدون تغییر؛ **INHERIT/SET هیچ تغییری نکردند و NEG-OWN-9 صفر است.**
- **Option ب به‌تنهایی کافی نبود** چون ادعای «grant-reachable» را بی‌اثبات می‌گذاشت؛ **Option الف به‌تنهایی هم کافی نبود** چون visibility مسیرهای فقط-admin را حذف می‌کرد. ترکیب، ادعا را دقیق و دید را کامل نگه می‌دارد.
- **`set_path_only` بدون تغییر** (قرارداد R6-R9 حفظ شد).

پیاده‌سازی بازگشتی: ستون‌های `admin_all` (OR کل مسیر؛ مثل قبل)، `admin_grant_path` (در پایهٔ مستقیم: `admin(edge)`; در بازگشت: `via_inherit AND admin(new edge)`), `admin_ddl_path` (= `admin(last edge)`)؛ خروجی `bool_or` هرکدام؛ `WHERE NOT m.roleid = ANY (p.path)` بدون تغییر.

## ۳) diff واقعی V3 (قبل/بعد — تنها این query متن عوض شد؛ ۴۸ query دیگر بدون تغییر)

```diff
-V3 | WITH RECURSIVE membership(base, roleid, depth, path, via_inherit, via_set, via_admin) AS (... via_admin OR COALESCE(m.admin_option,false) ...
-  ), usable AS (SELECT * FROM membership WHERE via_inherit OR via_set OR via_admin)
-   SELECT base, r.rolname, r.rolsuper, r.rolbypassrls, r.rolcreaterole, r.rolcreatedb, r.rolreplication,
-          bool_or(p.via_inherit) AS via_inherit, bool_or(NOT p.via_inherit AND p.via_set) AS set_path_only,
-          bool_or(p.via_admin) AS via_admin_option, min(p.depth) AS min_depth, count(*) AS paths_found
+V3 | WITH RECURSIVE membership(base, roleid, depth, path, via_inherit, via_set, admin_all, admin_grant_path, admin_ddl_path) AS (... (ثلاث) ...)
+  ), usable AS (SELECT * FROM membership WHERE via_inherit OR via_set OR admin_all)
+   SELECT base, r.rolname, r.rolsuper, r.rolbypassrls, r.rolcreaterole, r.rolcreatedb, r.rolreplication,
+          bool_or(p.via_inherit) AS via_inherit, bool_or(NOT p.via_inherit AND p.via_set) AS set_path_only,
+          bool_or(p.admin_all) AS via_admin_edge_in_path,
+          bool_or(p.admin_grant_path) AS via_admin_grant,
+          bool_or(p.admin_ddl_path) AS via_admin_ddl,
+          min(p.depth) AS min_depth, count(*) AS paths_found
```
(متن کامل قبل/بعد: `git diff 9c850c5..<R10a commit> -- PHASE_02/T_INDEPENDENT_GATE_SPEC.md`)

## ۴) Hashها — قبل/بعد

- **V3:** `f835671c7826ba48bf560d91665bb7068e40fc3c082aae281ba565bb31398365` → **`31b27741f176475ce1be1a711d5f7b55c64a3a88f5f11e89e5df14c4dc9e1e13`** (تنها query تغییرکرده؛ ۴۸ query دیگر بدون تغییر؛ verify_query_hashes.py → **MATCH 49/49**، integrity OK)
- **spec:** `e9027e64…` (R8) → `b78f06d2…` (R9) → **`7caf7a8916a6d30a3fabd5d4190c1adc630096390703c36310a758accb612689`** (R10)
- **manifest SHA256SUMS-PHASE_02.txt:** rebuilt AFTER last PHASE_02 change → **`ef8251da4572e84eb7202ee2102407379f3b0259ef501f1808666099fa976755`** (6/6 OK)

## ۵) Fixture و اجرا — PostgreSQL 16.16 / 17.12 (کلاسترهای دورریختنی محلی؛ فقط unix socket؛ هیچ TCP/شبکه؛ هیچ Prod/Supabase/Staging)

`r10-fixture.sql` (commit این دور) سناریوهای الزام مأموریت را پياده می‌کند (➕ شاهدهای مرزی extra):

| # | سناریو | fixture | انتظار | PG16 | PG17 |
|---|---|---|---|---|---|
| A | ADMIN مستقیم + prefix شکست‌خورده؛ hop B بدون admin | `r10_u→r10_a (adm T,inh F,set F)`, `r10_a→r10_b` | dest r10_a: grant=t,ddl=t; dest r10_b: grant=f,ddl=f, **edge=t**، paths_found=1 | ✅ (لاگ) | ✅ (لاگ) |
| A′ | prefix inheritable + admin INTO target | `r10u1→r10a1 (adm T,inh T)`, `r10a1→r10b1 (adm T,inh F)` | dest r10b1: grant=t,ddl=t | ✅ | ✅ |
| A″ | prefix غیرِinheritable + admin INTO target (کنترل) | `r10u2→r10a2 (adm T,inh F)`, `r10a2→r10b2 (adm T,inh F)` | dest r10b2: grant=f,ddl=t,edge=t | ✅ | ✅ |
| B | ADMIN مستقیم (B_DIRECT) | `r10bu→r10b (adm T)` | dest r10b: grant=t,ddl=t, inh=f, set=f | ✅ | ✅ |
| C | multi-hop INHERIT | `r10cu→r10ci2→r10ca (INH)` | both inherit=t; r10ca depth=2 | ✅ | ✅ |
| D | multi-hop SET-only | `r10du→r10ds2→r10da (SET)` | both inh=f, set_path_only=t; r10da depth=2 | ✅ | ✅ |
| E | alternate paths (INHERIT + SET) | `r10eu→r10ea (INH)` + `r10eu→r10es2→r10ea (SET)` | r10ea: inherit=t, set_path_only=t, **paths_found=2** | ✅ | ✅ |
| F | both-disabled (NEG-OWN-9) | `r10fu→r10fa (INH F, SET F)` | V3=0 ردیف؛ V9e=0 | ✅ | ✅ |
| G | SET-hop سپس admin INTO destination | `r10gu→r10ga (SET)`, `r10ga→r10gb (adm T)` | dest r10gb: inh=f, set_path_only=f, edge=t, **grant=f**, ddl=t | ✅ | ✅ |
| H1 | inheritable prefix → admin INTO target | `r10h1u→r10h1a (INH)`, `r10h1a→r10h1t (ADM)` | dest r10h1t: inh=t, grant=t, ddl=t | ✅ | ✅ |
| H2 | broken prefix → admin INTO target | `r10h2u→r10h2a (inh F)`, `r10h2a→r10h2t (adm T)` | dest r10h2t: inh=f, grant=f, ddl=t, edge=t (ردیف میانی r10h2a به‌دلیل فیلتر usable اصلاً تولید نمی‌شود — NEG-OWN-9-class) | ✅ | ✅ |

**engine probes واقعی (SET SESSION AUTHORIZATION؛ هیچ تغییری در fixture پایدار نکرد — هر probe موفق با REVOKE بلافاصله برگشت داده شد):** P1 (u grant r10_b) ⇒ **ERROR**؛ P2 (u grant r10_a) ⇒ **GRANT OK**؛ P3 (A′) ⇒ **OK**؛ P4 (A″) ⇒ **ERROR**؛ P5 (H1) ⇒ **OK**؛ P6 (H2) ⇒ **ERROR**؛ P7 (B) ⇒ **OK**؛ P8 (F) ⇒ **ERROR**؛ P9 (G) ⇒ **ERROR** — همگی دقیقاً برآوردهٔ `has_admin_privs_of_role()` هستند. نکتهٔ بازگردان: پیام خطا از موتور: `Only roles with the ADMIN option on role R may grant this role.` (وقتی prefix شکست‌خورده باشد).

**ساختار خروجی:** هر دو لاگ PG16/PG17 از اجرای from-scratch؛ به‌جز بنرهای نسخه/پورت **بایت‌به‌بایت یکسان** (diff normalize شده — تأیید این session). مجموع 169 بخش `exit=` در هر لاگ: 156×exit=0 + 7 `'PUBLIC'` شکست‌خوردهٔ مستند + 1 ردّ cyclic GRANT + 5 probe ردشدهٔ engine — همگی انتظار و مستند.

## ۶) باز-اجرای R8/R9 (regression) — همگی در همان لاگ‌ها از ابتدا اجرا شدند

- R8 regression: probeهای `'PUBLIC'` ⇒ 7/7 ERROR؛ `'public'` ⇒ 7/7 OK؛ V4d/V4f/V6b as-written OK؛ default-ACL anchors OK؛ dependency-order PASS (بدون تغییر DAG)؛ forbidden-construct scan clean؛ frozen pins: fresh-clone re-verification **NOT re-run in R10** (last fresh-clone 7/7 at R9a `fe87ca4`)؛ Phase 01 untouched at R10 = `git diff --stat f8e742e..ab338fa -- PHASE_01` خالی.
- R9 regression (NEG-OWN-9): `v9e_rows_r9_none=0` و `v3_rows_r9_none=0` در هر دو سرور (داخل همین لاگ‌های بازتولیدشده). **باقی PASS.**

## ۷) اسناد/evidence به‌روزشده این دور

Spec (R10 note + title + 2 bullet + NEG-OWN-3 + V3 متن + recorded hash V3) · manifest بازساخته · `verification-runtime-pg16.txt`/`-pg17.txt` (regenerated، ۱۴ line exit هر کدام؛ یکسان به‌جز بنرها) · `verification-query-hashes.txt`/`verification-query-syntax*.txt`/`forbidden-construct-scan.txt`/`verification-dependency-order.txt` regenerated · **`r10-fixture.sql` (new)** · `R10_CHANGES.md` (این فایل) · `UNRESOLVED_FINDINGS.md` (E⁵ اضافه شد) · `PR_CHECKLIST.md` (بلاک R10) · `audit/INDEPENDENT_REVIEW_PACKET.md` (sync جداگانهٔ evidence-only پس از commit این دور).

## ۸) محدودیت‌ها و مرزهای اثبات (مهم)

- **`is_admin_of_role()` (مدل ALTER/DROP/RENAME + CREATEROLE):** معنا از منبع PG16/17 (`is_admin_of_role`، `ROLERECURSE_MEMBERS`) و از مستندات استخراج و در ستون `via_admin_ddl` تجسم یافته است؛ **end-to-end اجرایی (ALTER ROLE واقعی به‌عنوان کاربر fixture) این دور اجرا نشد** — نیازمند تغییر fixture (CREATEROLE روی نقش probe) و جهیدن فراتر از دامنهٔ حداقلی مأموریت بود؛ صریحاً اعلام می‌شود و فقط یک claimِ منبع‌بنیاد است، نه اثبات موتور. ممیزی DDL ADMIN باید با دسترسی CREATEROLE مجزا و زیر fixture اختیاری دنبال شود.
- **`via_admin_grant` روی کاربر منبع superuser:** **[R10.1-superseded 2026-12-26 — متن این بند در R10 اشتباه بود: متن V3 در R10 هیچ عبارت superuserی نداشت و این بند آن را نادرست ادعا می‌کرد. اصلاح قطعی: بند ۹ (R10.1) — CTE `src`, ستون `src_is_superuser`, پروب‌های P10–P15.]**
- **`via_admin_grant`/`ddl` is_path-derived:** استنتاج از لیست تمام مسیرهای سادهٔ usable مطابق enumeration بازگشتی؛ برای هر (N, edge N→R) با simple path به N، موتور به‌طور کامل پوشش داده می‌شود (چرخهٔ واقعی قابل‌ساخت نیست — GRANT رد می‌شود).
- fixture این دور فقط ماتریس ten-ish سناریوی R10 را کالیبره می‌کند؛ **gate/drill انجام نشد**؛ fixture جایگزین Production نیست.
- V9e بدون تغییر (هیچ ADMIN در آن نیست) و عیناً re-verify شد؛ V5m binding روی PG16 پایدار است.
- **Phase 01 و Frozen Artifacts دست‌نخورده** (`git diff --stat f8e742e..ab338fa -- PHASE_01` خالی؛ بررسی fresh-clone این دور **اجرا نشد** — آخرین fresh-clone verify در R9a `fe87ca4` انجام شد).
- **PR description:** **[R10.1-superseded 2026-12-26 — PR body/title در ۲۰۲۶-۱۲-۲۶ به head پوش‌شدهٔ R10 (`be6f40c…`) تطبیق داده شد و عنوان به «R4–R10 — …» تغییر یافت؛ پس از پوش R10.1 دوباره با head جدید تطبیق داده خواهد شد.]**
- **closure یافتهٔ R10:** نیازمند re-verdict مستقل و حکم Owner؛ تا آن زمان Bindings بدون تغییر.

**Nothing pushed. H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN · MERGE = NOT AUTHORIZED.**

**[R10.1-superseded 2026-12-26 — همان این فایل، بند ۹: R10 در ۲۰۲۶-۱۲-۲۶ با دستور صریح Owner («پوش کن» و حکم «وقتی میگم پوشکن یعنی دستور برای کل موضوعات هست») پوش شد (`903bfc2…` ← `be6f40c…`).]**

---

## ۹) R10.1 — superuser semantics + DDL ADMIN engine test + evidence/records consistency (2026-12-26)

**یافته (R10-4؛ residual of R10-F1):** مشخصهٔ R10 (spec R10 note + این فایل §۸ bullet ۲ + `UNRESOLVED_FINDINGS.md` E⁵ R10-3) ادعا می‌کرد برای superuser مبدأ `via_admin_grant=true` است؛ **متن واقعی V3 هیچ عبارت superuserی نداشت** — ادعا با کد متناقض بود. طبق دستور صریح مالک (R10.1) اصلاح شد.

### ۹.۱ اصلاح (query-level؛ حداقلی و دقیق)
- CTE مستقل و قابل‌ردیابی **`src(base, src_super)`** (rolsuper از pg_roles برای session_user و current_user) در هر دو پایهٔ membership؛ حمل در تمام سطوح بازگشتی؛ ستون خروجی صریح **`src_is_superuser`** (bool_or؛ ثابت per base).
- **`via_admin_grant = bool_or(admin_grant_path) OR bool_or(src_super)`** و **`via_admin_ddl = bool_or(admin_ddl_path) OR bool_or(src_super)`** — در **تمام** سطوح مسیر (نه فقط یال اول).
- `via_admin_edge_in_path` بدون تغییر (حضور خام ADMIN)؛ INHERIT/SET/`usable`/چرخه‌شکنی/`paths_found`/`min_depth` بدون تغییر؛ **NEG-OWN-9 = 0** (r9_none و r10fu→r10fa؛ هر دو موتور؛ هر دو لاگ بازتولیدشده).
- **دامنهٔ membership-path در برابر privilege جدا و روشن ماند:** superuser فقط ستون‌های مؤثر ADMIN را روی ردیف‌های گزارش‌شده true می‌کند؛ V3 به گزارش تمام نقش‌های دیتابیس تبدیل نشد. مرز ثبت‌شده (DISCLOSED): مسیر both-disabled حتی برای superuser در `usable` نیست (NEG-OWN-9 یکنواخت) — V3 ردیفی گزارش نمی‌کند؛ رفتار موتور (مجازبودن GRANT/ALTER) برقرار است؛ قدرت superuser روی نقش‌های بی‌مسیر هم گزارش نمی‌شود.

### ۹.۲ اثبات (قبل از اجرا در `r101-EXPECTED.txt` پیش‌ثبت شد؛ اصلاحات اجرا/انتظار من با [A1]–[A5] جدا ثبت شد)
- **منبع موتور (PG16.16 + PG17.12) تأیید شد:** `is_admin_of_role()` — `superuser_arg(member) ⇒ true`؛ `member == role ⇒ false`؛ پیمایش `ROLERECURSE_MEMBERS` (recurse unconditionally) + یال ورودی به target با `admin_option`؛ `has_admin_privs_of_role()` — `superuser_arg(member) ⇒ true`؛ پیمایش `ROLERECURSE_PRIVS` (فقط یال‌های `inherit_option=true`) + یال ورودی به target؛ ALTER/DROP/RENAME در user.c: `CREATEROLE` + `is_admin_of_role()` لازم است؛ PG17 region عیناً یکسان.
- **پروب‌های engine-executed** (SET SESSION AUTHORIZATION روی کلاسترهای دورریختنی؛ هیچ تغییری پایدار نکرد): P10 (superuser GRANT بدون ADMIN) **OK**؛ P11 (زنجیرهٔ ۲مرحله‌ای INHERIT) **OK**؛ P12 (non-super CREATEROLE، ADMIN مستقیم) **OK**؛ P13 (prefix غیراِرث‌بری) **ERROR**؛ **P14 (ALTER ROLE — is_admin_of_role prefix را نادیده می‌گیرد؛ admin-into-target + CREATEROLE کافی است) OK**؛ P15 (superuser ALTER بدون هیچ ADMIN) **OK**؛ **P16 OK / P17 ERROR / P18 ERROR** (کنترل‌های CREATEROLE). تغییر `work_mem` با `RESET` بلافاصله برگردانده شد.
- **R10-2 ترفیع یافت:** شاخهٔ `is_admin_of_role` اکنون **engine-executed** است (محدود به probeهای آزمون‌شده؛ تعمیم نمی‌یابد). قبل از این دور صرفاً source-derived بود.
- لاگ‌های V3 از ابتدا روی PG16.16/PG17.12 از initdb تازه تولید شدند؛ **همهٔ CASE-OKها سبز** (re r10a2/r10b2/SUP-01/02/03/04/E3)؛ لاگ‌ها به‌جز بنر/پورت بایت‌به‌بایت یکسان؛ exit tallies هر لاگ: `197×exit=0` و `25×exit=1` (شامل ۷ خطای مستند `'PUBLIC'` + ۱ ردّ cyclic GRANT + پروب‌های ردشدهٔ مستند).
- **دو انتظار pre-registration من نادرست بودند** (`set_path_only` برای t101d با AND-accumulation یال‌های SET؛ کنترل ر10_dlt2 که اساساً ردیف تولید نمی‌کند) — با [A4]/[A5] در `r101-EXPECTED.txt` ثبت و اصلاح شدند؛ Query بدون تغییر ماند؛ خطاها از آنِ انتظار من بود نه رفتار موتور/Query.
- **R8/R9 regression** (همان لاگ‌ها): 7/7 خطای `'PUBLIC'`؛ 7/7 سلامت `'public'`؛ V4d/V4f/V6b as-written OK؛ NEG-OWN-9 = 0؛ cyclic-GRANT رد شد؛ dependency-order PASS؛ forbidden-scan clean؛ spelling check OK.
- مقایسهٔ SUP-05: همهٔ پروب‌ها با خروجی V3 منطبق (در غیر این‌صورت FAIL ثبت می‌شد).

### ۹.۳ hashها و manifest
- تنها Query تغییرکرده از ۴۹ تا: **V3**؛ hash V3 = **`82dec018b8b6c9f96b2dac6fee1076a90a35c94da87327c7c52eb8fcc40d3e5e`** (قبلی `31b27741…`)؛ 49/49 MATCH؛ parse 49/49 روی pglast 6.17/7.25/8.9؛ manifest بازساخته **پس از آخرین تغییر PHASE_02** به sha256 **`8216918d578fdd9facd45be4ce264468b685d981c6e3025bde95fe5d120ab124`**؛ spec sha256 **`5c3b717165d8ba0f02c5d1f2a75e59775c135a8c55856d246565da620ef4326d`**؛ `sha256sum -c` ⇒ 6/6 OK.

### ۹.۴ Frozen / Phase 01
- **Frozen pins از fresh clone (f53f29d) بررسی شد ⇒ 7/7 OK** (addendum در `frozen-artifacts.txt`)؛ `git diff --stat f8e742e..f53f29d -- PHASE_01` خالی؛ frozen preservation copies از زمان 46b8b7f دست‌نخورده.

### ۹.۵ records/push consistency (بند ۵ مأموریت)
- `R10_CHANGES.md` (همین فایل — بندهای superseded با ارجاع)، `UNRESOLVED_FINDINGS.md` (E⁶ اضافه شد؛ مدخل‌های E⁵ با برچسب R10.1-superseded باقی ماندند)، `PR_CHECKLIST.md` (بلاک R10.1)، `audit/INDEPENDENT_REVIEW_PACKET.md` (بخش R10.1 + History/Next Action + push status)، PR body/title (به head پوش‌شده تطبیق داده شد) — همگی وضعیت واقعی را نشان می‌دهند؛ **تاریخچه حذف نشد؛ فقط وضعیت‌های قدیمی با توضیح و ارجاع اصلاح شدند.**
- Push این دور با دستور صریح Owner انجام می‌شود (همین تحویل): `903bfc2..be6f40c` قبلاً (R10)؛ این دور `db802a7` (push-record R10) + `f53f29d` (R10.1) + commit sync این دور.
- **تصحیح 2026-12-26 (پس از پوش):** پوش R10.1 واقعاً انجام شد (`be6f40c..f53f29d` و سپس `f53f29d..b82d9b5` برای commit sync)؛ اما **PR #1 title/body فقط در R10 به `be6f40c…` تطبیق داده شد و برای راس‌های R10.1 باز-تطبیق نشد** — توکن پوش یک‌بار مصرف بلافاصله پس از پوش R10.1 طبق مأموریت خود نابود شد و جلوی باز-تطبیق را گرفت؛ دسترسی بدون احراز هویت به API rate-limited بود (HTTP 403). آن کار نیازمند credential مالک بود. **تصحیح مجدد 2026-12-26 (همان روز):** PR باز-تطبیق شد — connector در این session `unsupported` بازگشت، پس توکن یک‌بارمصرفِ صادرشدهٔ مالک برای همین دور استفاده شد (API PATCH): عنوان PR = `R4–R10.1 — …`، بدنه با وضعیت R10.1 (سرصفحه در زمان ویرایش `b82d9b5…`) — verified http=200. `90d0700…` وضعیتِ میانی (پیش از ویرایش) را صادقانه ثبت کرده بود و اکنون superseded است.

### ۹.۶ محدودیت‌ها و DISCLOSEDها (مهم)
- superuser power فراتر از membership-path (نقش‌های بدون مسیر عضویت) در V3 گزارش نمی‌شود — مرز دامنهٔ membership-path در برابر privilege (DISCLOSED؛ پروب ندارد).
- مسیرهای both-disabled برای superuser ردیف V3 تولید نمی‌کنند (NEG-OWN-9 یکنواخت) در حالی‌که موتور GRANT را مجاز می‌کند — مرز `usable` (DISCLOSED؛ [A3] در `r101-EXPECTED.txt`).
- closure یافته‌ها همچنان نیازمند re-verdict مستقل و حکم Owner است؛ ERRATA-R14/R15/R16 OPEN؛ D1–D13 UNDECIDED؛ OARs PENDING_OWNER.
- V5m binding روی PG16؛ gate/drill انجام نشد؛ fixture کالیبراسیون است نه Production.

**R10.1 pushed 2026-12-26 (Owner instruction). H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN · MERGE = NOT AUTHORIZED.**

- **2026-12-26:** طبق اعلام مالک، تمام PATهای افشاشده (۲۰۲۶-۱۲-۲۴ جفت، توکن ۲۰۲۶-۱۲-۲۵، توکن R9، توکن R10 و توکن یک‌بارمصرف ۲۰۲۶-۱۲-۲۶) باطل شدند؛ این ادعا به‌صورت مستقل توسط عامل تأیید نشده است؛ هیچ secret در این مستودع ذخیره نیست.
