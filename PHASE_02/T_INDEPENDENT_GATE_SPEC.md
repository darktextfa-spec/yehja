# T_INDEPENDENT_GATE_SPEC — دروازه‌های مستقل Controlled T (PHASE 02 — R3 2026-12-23؛ هماهنگ‌شده با R5/R6/R7/R8/R9/R10 — 2026-12-25)

**مأموریت:** PHASE 02 — CONTROLLED T READINESS & INDEPENDENT GATE PREPARATION.
**نقش:** تعریف دروازه‌های پذیرش فنی برای T؛ این سند **T را authorize نمی‌کند**. اجرای T فقط با تصمیم صریح Owner و عبور از این دروازه‌ها (با راستی‌آزمایی مستقل بازبین) امکان‌پذیر است.
**بازبین مستقل:** ChatGPT · **تصمیم نهایی:** Owner · **H1 = BLOCKED · T = BLOCKED · Production = FORBIDDEN (بی‌وقفه).**
**عدم‌خودتأییدی (no self-approval):** هیچ دروازه‌ای خودش را تأیید نمی‌کند. هر PASS فقط وقتی شمرده می‌شود که **شواهد مستقلِ قابل بازتولید** ثبت و توسط بازبین مستقل بررسی شود؛ تأیید Owner و بازبین مستقل دو گیت مجزاست؛ Operator نمی‌تواند هیچ‌یک از آن‌ها را امضا کند.

> **بازنگری Remediation R10 (اصلاح معنایی ADMIN OPTION در V3 و ممیزی مستقل؛ ۲۰۲۶-۱۲-۲۵؛ همان PR #1):** (۱) **یافته‌:** در R9 ستون `via_admin_option` صرفاً `bool_or` وجود `admin_option` در هر یالِ مسیر بود؛ این با اختیار مؤثرِ مدیریت عضویت (که PostgreSQL آن را با `has_admin_privs_of_role()` برای GRANT/REVOKE — پیمایش فقط یال‌های `inherit_option=true` + یالِ مستقیمِ ورودی به نقش مقصد با `admin_option=true` — و با `is_admin_of_role()` برای ALTER/DROP/RENAME — پیمایش از طریق هر یالی + `admin_option` روی نقش مقصد + `CREATEROLE` می‌سنجد) تفاوت معنایی دارد؛ علاوه بر آن «وجود admin deep در مسیر اما نه در یال ورودی به مقصد» به‌اشتباه به‌عنوان grant-reachable نقش مقصد گزارش می‌شد. (۲) **اصلاح (option الف؛ معنای موتوری، نه صرف جایگزینی نام):** ستون‌های دقیق پیاده‌سازی شد: `via_admin_edge_in_path` (صرف وجود admin در مسیر؛ معادل رفتار قدیم ولی با نام صریح)، **`via_admin_grant`** (شرط AUTHORIZATION واقعی PG16/17 برای GRANT/REVOKE: یال‌های prefix همه `inherit_option=true` + یال ورودی به مقصد `admin_option=true`؛ superuser کاربر منبع همیشه true) و **`via_admin_ddl`** (شرط `is_admin_of_role()`: هر یال ورودی به مقصد با `admin_option=true` بدون قید inherit/set؛ پیمایش all-edges مطابق منبع). `usable` اکنون `via_inherit OR via_set OR via_admin_edge_in_path` (همان پوشش قبلی) را به‌عنوان مسیر قابل‌ممیزی نگه می‌دارد؛ `INHERIT`/`SET`/`paths_found`/`min(depth)`/چرخه‌شکنی بدون تغییر. **هیچ تغییری در semantics INHERIT/SET ایجاد نشد؛ NEG-OWN-9 همچنان صفر ردیف.** (۳) **ممیزی ADMIN الزام‌آور:** سطرهای `via_admin_grant=true` یا `via_admin_ddl=true` باید صراحتاً برای GRANT/REVOKE (با شرط inheritable-prefix) و جداگانه برای ALTER/DROP/RENAME (با CREATEROLE) ممیزی شوند؛ `via_admin_edge_in_path` صرفاً پرچم حضور admin است و به‌تنهایی هیچ اختیار مؤثری اثبات نمی‌کند. **`via_admin_option` دیگر وجود ندارد؛ هر رفرنس قدیمی در خط‌های بازگشت R8/R9 تاریخچه است.** (۴) **اثبات:** fixture `r10-fixture.sql` (سناریوهای A–H شامل A′/A″/H1/H2 برای مرزهای inheritable-prefix) + probeهای واقعی `SET SESSION AUTHORIZATION` + اجرای واقعی روی کلاسترهای دورریختنی PG16.16/17.12؛ جزئیات و جدول رفتار در `audit/evidence/PHASE_02_R5/R10_CHANGES.md`. **محدودیت‌ها بدون تغییر: H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN · MERGE = NOT AUTHORIZED.**
> **بازنگری Remediation R11 (رفع نقص بحرانی پوشش Large Object + تثبیت ارجاعات packet؛ ۲۰۲۶-۱۲-۲۶؛ همان PR #1):** (۱) **یافته — CRITICAL (شناسهٔ جدید: R11-F1؛ OPEN تا verdict مستقل):** بستهٔ PHASE_02 هیچ پوششی برای `pg_largeobject_metadata` (`lomowner`/`lomacl`)، privilegeهای SELECT/UPDATE روی Large Objectها (به تفکیک PUBLIC/نقش مستقیم/نقش‌های INHERIT-reachable/نقش‌های SET-reachable)، ownership Large Object از طریق INHERIT/SET، وضعیت `lo_compat_privileges` و قابلیت تغییر آن (`has_parameter_privilege`) نداشت؛ این نقص اثبات «read-only بودن نقش» را بی‌اعتبار می‌کند. (۲) **اصلاح (query-level؛ هیچ PASSی صادر نشده است):** (الف) **LORQ** — چک اجباری per-session هم‌سنگ RQ (`SELECT current_setting('lo_compat_privileges');`؛ هر session؛ `on` ⇒ read-only اثبات نمی‌شود ⇒ BLOCKED مگر ثبت Owner)؛ (ب) **LO1** پوشش PUBLIC روی `lomacl` با تفکیک `stored_acl` در برابر `builtin_default` (`acldefault('L', lomowner)` = فقط owner با SELECT+UPDATE؛ PUBLIC هیچ؛ `lomacl IS NULL` ⇒ owner-only)؛ (ج) **LO2** privilege مستقیم نقش روی LOها برای `session_user`/`current_user` (ارزیابی با `COALESCE(lomacl, acldefault('L', lomowner))` — همان الگوی NULL-ACL الزام‌آور R7؛ superuser با ستون صریح `src_is_superuser` و ردیف synthetic `ALL (superuser bypass)`)؛ (د) **LO3** privilegeهای INHERIT-reachable (بازگشتی؛ همهٔ لبه‌های مسیر `inherit_option=true`)؛ (هـ) **LO4** privilegeهای SET-reachable (بازگشتی؛ این privilegeها فقط پس از `SET ROLE` قابل اعمال‌اند — همان قرارداد V10a/V10b/V10c)؛ (و) **LO5** inventory دسترسی به پارامتر `lo_compat_privileges` در سه طبقهٔ مجزا: `DIRECT_INHERIT` (تابع موتور `has_parameter_privilege` که direct+INHERIT را لحاظ می‌کند)، `VIA_SET` (پیمایش بازگشتی یال‌های SET و ارزیابی privilege نقش‌های SET-reachable جداگانه — موتور این را در تابع داخلی لحاظ نمی‌کند) و `public` (تگ طبقه با املای pseudo-role «public»؛ هیچ املای uppercase در query lines وجود ندارد)؛ برای هر دو privilege `SET` و `ALTER SYSTEM`؛ **DIRECT_INHERIT هرگز با VIA_SET ادغام نمی‌شود**؛ (ز) **LO6** ownership مستقیم Large Objectها برای هر دو پایه (`as_role` tag)؛ (ح) **V9e** توسعه یافت: دامنهٔ هفتم `largeobject` (`obj` = `lo:<oid>`) فقط با این افزودن؛ بایت‌های دیگر V9e بدون تغییر؛ (ط) **Group B** توسعه یافت: **C1m** (snapshot loid/owner/ACL برای مقایسهٔ Drill↔Prod؛ cluster-global)، **C1n** (تعداد LO به تفکیک owner)، **C4i** (وضعیت و context پارامتر `lo_compat_privileges`)، **C4j** (`pg_parameter_acl` همان پارامتر)؛ (ی) **PG16/17: تابع `has_largeobject_privilege` استفاده نمی‌شود (فقط PG18؛ صراحتاً ممنوع)** — کل راه‌حل بر کاتالوگ‌های `pg_largeobject_metadata`/`aclexplode`/`acldefault('L', …)`/`pg_parameter_acl` بنا شده و روی PG16/PG17 سازگار است. (۳) **پوشش/evidence:** fixture `audit/evidence/PHASE_02_R5/r11-fixture.sql` (سناریوهای S1–S10: direct UPDATE، PUBLIC UPDATE، UPDATE از طریق INHERIT (تک‌قفزه و چندقفزه)، UPDATE از طریق SET-reachable (تک/چندقفزه)، ownership از طریق INHERIT/SET، NULL-ACL + رفتار پیش‌فرض owner، `lo_compat_privileges=on`، نقش دارای SET privilege روی پارامتر، negative control بدون هیچ privilege) + اجرای واقعی queryهای spec "as written" روی همان کلاسترهای دورریختنی PG16.16/PG17.12؛ خروجی/نسخه/دستورات/exit codeها در `verification-runtime-largeobject-pg16.txt`/`verification-runtime-largeobject-pg17.txt`؛ expectations اجرای اولیه در `r11-EXPECTED.txt` ثبت شد (پیش‌ثبتِ دور اولیه؛ **pre-registration برای دور نهایی نیست**)؛ برای اجرای بازتولید‌شدهٔ v2، انتظارها در `r11-s1s2-reassessment-EXPECTED.txt` ثبت شد — فایلی که **بعد از** probe اکتشافی موتور (کشف قاعده‌ی binding: `inv_open()` ⇒ `INV_WRITE ⇒ IFS_WRLOCK|IFS_RDLOCK` ⇒ UPDATE-only روی Large Object را برای `lo_put` مجاز نمی‌کند) و **قبل از** اجرای نهایی نوشته شد؛ ادعای پیش‌ثبت کورکورانه (blind) **برای این فایل نباید برداشت شود**. `r11-EXPECTED.txt` به‌عنوان پیش‌ثبت تاریخی دور اولیه با یادداشت راهنمای amendment در ابتدای آن حفظ شده است و برای دور v2 معتبر نیست. (۴) **هیچ PASS/پذیرشی صادر نشد؛ R11-F1 تا verdict مستقل و تصمیم Owner بسته نمی‌شود.** **محدودیت‌ها بدون تغییر: H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN · MERGE = NOT AUTHORIZED.**
> **بازنگری Remediation R12 (رفع دو defect ممیزی مستقل؛ ۲۰۲۶-۱۲-۲۶؛ همان PR #1):** (۱) **defect اول — مسیر MIXED (SET-prefix + INHERIT-suffix) در مدل membership مفقود بود:** در نسخهٔ قبلی، بازگشت membership پرچم‌های `via_inherit`/`via_set` را انباشت می‌کرد؛ یک مسیر با پیشاوند SET-only و پسوند INHERIT-only هر دو پرچم را `false` می‌کرد و نقش مقصد حذف می‌شد. مدل R12 یک پرچم سوم `via_mixed` اضافه می‌کند: `via_mixed(edge) := inherit_option AND (parent.via_set OR parent.via_mixed)` — یعنی تمام پیشاوند همهٔ یال‌ها `set_option=true` و پیشاوند غیرخالی لازم است و suffix باید `inherit_option=true` باشد؛ طبقه‌بندی per-path با اولویت `INHERIT_ONLY > SET_ONLY > MIXED`. این اصلاح در **V3** (ستون جدید `via_mixed` پس از `set_path_only`؛ `usable` شامل `via_mixed`)، **V9e** (`has_mixed`؛ `reach_class` اکنون ∈ {`INHERIT_ONLY`,`SET_ONLY`,`COMBINED`,`MIXED`}؛ largeobject/domain)، **V10a/V10b/V10c** (reach اکنون `(via_set OR via_mixed)`؛ مقادیر `effective` موتور با INHERIT-closure کار می‌کنند)، **LO4** (بازطراحی کامل: CTE `membership` با سه پرچم؛ `reach0` فقط `via_set OR via_mixed`؛ ستون جدید `reach_class ∈ {SET_ONLY, COMBINED, MIXED}`؛ دربرگیرندهٔ ACLs نقش‌های INHERIT-ed نقش SET-reachable — دقیقاً نقص defect ۱) و **LO5** (`setreach` اکنون `(via_set OR via_mixed)`) اعمال شد. مسیرهای کاملاً غیرفعال (هر دو false) همچنان صفر ردیف تولید می‌کنند (NEG-OWN-9 خانواده). (۲) **defect دوم — GRANT OPTION در ACL نادیده گرفته می‌شد:** همهٔ سایت‌های `aclexplode` بررسی و **ستون‌های `grantor`، `is_grantable` اضافه شدند**: **LO1** (PUBLIC؛ `acl_source` حفظ شد؛ `builtin_default` هم)، **LO2** (direct/superuser؛ شاخهٔ bypass `NULL` می‌دهد)، **LO3** (INHERIT-reachable؛ `grantor`/`is_grantable`)، **LO4** (MIXED/SET؛ `grantor`/`is_grantable`/`reach_class`). **LO5** re-grant پارامتر `lo_compat_privileges` را صریحاً گزارش می‌کند: `DIRECT_INHERIT`/`VIA_SET`/`public` برای `SET` و `ALTER SYSTEM` به‌همراه ستون جدید **`is_grantable`** (محاسبه از `pg_parameter_acl` + `aclexplode(is_grantable)` روی closure نقش‌های قابل‌تاوش رسیدن؛ `has_parameter_privilege` قابلیت grant option را نمی‌بیند). **نکتهٔ موتور (اثبات‌شده روی PG16.16 و PG17.12):** GRANT OPTION از طریق عضویت INHERIT و از طریق زنجیرهٔ MIXED (`SET ROLE` + INHERIT suffix) قابل استفاده است — member (بدون option ذاتی) می‌تواند `GRANT ... WITH GRANT OPTION` باز-اعطا کند (`r12_go_m`/`r12_go2_m`/`r12_mix_login→SET ROLE→r12_mix_set`)؛ بنابراین گزارش «فقط holder مستقیم» بی‌معنی است. **PUBLIC هرگز نمی‌تواند GRANT OPTION بگیرد** (engine: `grant options can only be granted to roles`)؛ ردیف‌های public همیشه `is_grantable=f`. `acldefault('L')` گزینه‌های owner ضمنی را با `is_grantable=f` نمایش می‌دهد (مستند DD§ privileges). (۳) **semantics صریح و رفتارهای متناظر (تست اثباتی در هر دو موتور):** LO4 برای `r12_mix_login` دقیقاً ۶ ردیف `reach_class='MIXED'` برمی‌گرداند (710009 ×۲ از acldefault owner row با `grantor=r12_mix_owner`، `is_grantable=f`؛ 710010 ×۲ `stored_acl` با `grantor=postgres`، `f`؛ 710013 ×۲ `stored_acl` با `grantor=postgres`، **`t`** — GO روی pivot mixed)؛ V9e ردیف `largeobject lo:710009 reach_class='MIXED'` برمی‌گرداند؛ V10a/V10b/V10c اشیاي `public.r12_mix_t`/`r12_mix_s`/`r12_mix_f()` را از طریق مسیر mixed تشخیص می‌دهند؛ بعد از `SET ROLE r12_mix_set`، تابع/جدول/دنباله/Large Object مالکِ `r12_mix_owner` قابل مصرف‌اند (تست `lo_put`/`lo_get` = exit 0). (۴) **الزام صادقانه:** هر ردیف با `is_grantable=t` ⇒ آن نقش می‌تواند privilege را دوباره اعطا کند ⇒ **NOT read-only ⇒ هیچ PASSی صادر نمی‌شود**؛ فعلاً تنها holderها `r12_go2` (SET+ALTER SYSTEM) و `r12_go`/`r12_mix_owner` (LOها) هستند و از `r12_plain2` (بدون option) باز-اعطاهای plain انجام شد. (۵) **evidence:** fixture `audit/evidence/PHASE_02_R5/r12-fixture.sql` (نقش‌ها/LOs 710009..710014؛ GO officers؛ negative controls)؛ expectations `r12-EXPECTED.txt` (پیش‌ثبت پیش از اجرای formal؛ **probe اکتشافی engine افشا شده — blind pre-registration ادعا نمی‌شود**)؛ اجرای واقعی روی کلاسترهای دورریختنی PG16.16/PG17.12؛ لاگ‌های runtime: `verification-runtime-r12-pg16.txt`/`verification-runtime-r12-pg17.txt` (پترن R11؛ R11 logs دست‌نخورده تاریخی‌اند). hashهای ۱۰ query تغییرکرده بازمحاسبه شد؛ verifier missing/duplicate/extra IDs دوباره اجرا شد؛ Syntax هر ۶۰ query با هر دو parser بررسی شد؛ manifest شش‌فایلی پس از آخرین تغییر بازساخته شد (۶/۶)؛ pinهای frozen بدون تغییر. (۶) **محدودیت‌ها بدون تغییر: H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN · MERGE = NOT AUTHORIZED · Independent Review PENDING · R11-F1 (CRITICAL) OPEN.** R12 هیچ verdict مستقلی صادر نمی‌کند.


> **بازنگری Remediation R10.1 (superuser semantics + evidence consistency؛ ۲۰۲۶-۱۲-۲۶؛ همان PR #1):** (۱) **یافته (باقی‌ماندهٔ R10-F1):** مشخصهٔ R10 ادعا می‌کرد برای superuser مبدأ، `via_admin_grant`/`via_admin_ddl` همیشه true است، اما متن واقعی V3 هیچ عبارت superuserی نداشت و آن ادعا با کوئری منطبق نبود. (۲) **اصلاح (query-level، معنای موتوری):** CTE مستقل `src(base, src_super)` سوپر‌یوزر بودن منبع را در تمام سطوح مسیر بازگشتی حمل می‌کند (مستقل و قابل‌ردیابی؛ ستون صریح **`src_is_superuser`** در خروجی)؛ برای منبع superuser هر دو ستون مؤثر ADMIN روی تمام ردیف‌های گزارش‌شده true هستند (منطبق با `has_admin_privs_of_role()`/`is_admin_of_role()` که برای superuser مبدأ بدون قید زنجیرهٔ ADMIN OPTION true برمی‌گردانند)؛ `via_admin_edge_in_path` بدون تغییر (صرف حضور ADMIN در مسیر)؛ INHERIT/SET/`usable`/چرخه‌شکنی/`paths_found`/`min_depth` بدون تغییر؛ **NEG-OWN-9 همچنان صفر ردیف.** (۳) **دامنهٔ membership-path حفظ شد:** superuser فقط ستون‌های مؤثر ADMIN را روی ردیف‌های گزارش‌شده true می‌کند؛ V3 به گزارش تمام نقش‌های دیتابیس تبدیل نشد (دامنهٔ privilege جدا و روشن باقی ماند)؛ superuser قدرت GRANT روی نقش‌های بدون مسیر عضویت دارد اما در V3 گزارش نمی‌شود؛ هم‌چنین یال‌های both-disabled حتی برای superuser مبدأ در `usable` نیستند (NEG-OWN-9 یکنواخت) — ردیف گزارش نمی‌شود؛ رفتار موتور (مجازبودن GRANT/ALTER) همچنان برقرار است؛ این مرز به‌عنوان محدودیت دامنهٔ `usable` ثبت شد (DISCLOSED؛ probeها فقط برای SUP-01..05/P10..P18). (۴) **اثبات engine-executed:** probeهای P10–P15 (GRANT/ALTER ROLE زیر `SET SESSION AUTHORIZATION` روی کلاسترهای دورریختنی PG16.16/17.12)؛ **R10-2 ترفیع یافت: شاخهٔ `is_admin_of_role` با آزمون واقعی ALTER ROLE روی نقش non-superuser با CREATEROLE اثبات شد (engine-executed؛ محدود به probeهای آزمون‌شده — P16/P17/P18).** (۵) hash V3 و manifest پس از این تغییر بازمحاسبه/بازساخت شد؛ frozen pins از fresh clone 2026-12-26 reverify شدند. **محدودیت‌ها بدون تغییر: H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN · MERGE = NOT AUTHORIZED.**
> **بازنگری Remediation R9 (رفع قطعی R8-F2؛ ۲۰۲۶-۱۲-۲۵؛ همان PR #1):** (۱) **V9e:** CTE `reachable` اکنون فقط مسیرهایی را گروه می‌کند که `via_inherit OR via_set` باشند؛ مسیرهای کاملاً غیرفعال (inherit=false و set=false) اصلاً وارد گروه‌بندی نمی‌شوند و `reach_class ∈ {INHERIT_ONLY, SET_ONLY, COMBINED}` فقط برای مسیرهای معتبر بازگردانده می‌شود؛ `SET_ONLY` دیگر برچسب پیش‌فرض مسیرهای غیرقابل‌دسترسی نیست. (۲) **V3:** CTE `usable` فقط مسیرهای دارای `via_inherit OR via_set OR via_admin` را به `GROUP BY` می‌رساند؛ ردیف roles بدون هیچ مسیر معتبر اصلاً تولید نمی‌شود؛ `paths_found` و `min(depth)` فقط مسیرهای معتبر را می‌شمارند؛ مسیرهای ADMIN-only مطابق قرارداد قبلی (`via_admin_option=true`) حفظ می‌شوند. (۳) **multi-hop و مسیرهای جایگزین:** ربط AND/OR در لبه‌های بازگشتی (via_inherit/via_set) بدون تغییر؛ فیلتر فقط در سطح گزارش اعمال می‌شود؛ مسیرهای جایگزین از طریق `bool_or` تجمیع می‌شوند؛ NEG-OWN-9 در هر دو موتور روی PG16/PG17 صفر ردیف می‌دهد (اثبات در `verification-runtime-pg16.txt` / `-pg17.txt`). (۴) **hashها و evidence:** hash V3 (`f835671c…`) و V9e (`52ffdf68…`) بازمحاسبه و ثبت شد؛ هر ۴۹ query دوباره از نظر syntax با هر دو parser بررسی شد؛ runtime evidence از ابتدا روی کلاسترهای دورریختهٔ محلی (۱۶/۱۷) اجرا شد؛ هیچ اتصال/SQL روی Prod/Supabase انجام نشد. **محدودیت‌ها بدون تغییر: H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN · MERGE = NOT AUTHORIZED.**
> **بازنگری Remediation R8 (REJECT بازبین مستقل روی R7 — CRITICAL-01/CRITICAL-02؛ ۲۰۲۶-۱۲-۲۵؛ همان PR #1):** (۱) **CRITICAL-01 رفع شد:** R7 املای `'PUBLIC'` را برای pseudo-role در همهٔ `has_*_privilege`ها «صحیح» تعریف کرده بود — **اشتباه بود**. PostgreSQL فقط `'public'` (lower-case) را به‌عنوان نام کاربرِ ویژهٔ pseudo-role قبول می‌کند (PG16 docs §9.26.2 «if the name is given as `public` then the privileges of the PUBLIC pseudo-role are checked»؛ کد مرجع `get_role_oid_or_public()` ⇒ `strcmp(rolname, "public") == 0` → `ACL_ID_PUBLIC`، `src/backend/utils/adt/acl.c`). `'PUBLIC'` به‌عنوان role وجود ندارد ⇒ **runtime error** `role "PUBLIC" does not exist`. اصلاحات اعمال‌شده: همهٔ **۱۹** فراخوان `has_*_privilege` (و نمونهٔ inline در XR-DEF-3) از `'PUBLIC'` به `'public'` تغییر یافت؛ `verify_public_spelling.py` **معکوس** شد (`'public'` ⇒ PASS؛ `'PUBLIC'`/هر املای دیگر ⇒ FAIL)؛ تست‌های مثبت و منفی واقعی ثبت شد (`verification-public-spelling.txt`)؛ همهٔ query hashها بازمحاسبه و hardened verifier دوباره اجرا شد. (۲) **CRITICAL-02 — تصحیح runtime:** پس از این اصلاح، در **محیط ایزولهٔ محلی** (بدون Production/Supabase) با باینری‌های رسمی PostgreSQL **۱۶.۱۶** و **۱۷.۱۲** (linux-amd64؛ فقط unix socket؛ `listen_addresses=''`) **test fixture واقعی** ساخته و رفتاری واقعی ثبت شد: `'public'` کار می‌کند؛ `'PUBLIC'` خطای `role "PUBLIC" does not exist` می‌دهد؛ رفتار V4d/V4f/V9e و default ACLها (builtin vs stored vs pg_default_acl) اجرا و ثبت شد (`verification-runtime-pg16.txt` / `verification-runtime-pg17.txt`). **هیچ runtime بر روی Production انجام نشد؛ هیچ SQL عملیاتی روی Prod اجرا نشد.** (۳) **hashها و evidence:** پس از آخرین تغییر در این سند، manifest `SHA256SUMS-PHASE_02.txt` بازساخته شد؛ PG16/PG17 parser دوباره اجرا و خروجی واقعی ثبت شد؛ اعداد این سند فقط با خروجی همین لحظه معتبرند. **محدودیت‌ها بدون تغییر: H1 = BLOCKED · T = BLOCKED · PRODUCTION = FORBIDDEN · MERGE = NOT AUTHORIZED.**

> **بازنگری Remediation R7 (audit دور سوم — ۲۰۲۶-۱۲-۲۵؛ همان PR #1):** (۱) **PUBLIC pseudo-role — در R8 به‌دلیل CRITICAL-01 (REJECT بازبین مستقل روی R7) اصلاح شد:** همهٔ فراخوانی‌های `has_table_privilege`/`has_function_privilege`/`has_sequence_privilege`/`has_schema_privilege`/`has_database_privilege`/`has_column_privilege` مرور شدند؛ **PostgreSQL فقط `'public'` (کوچک، case-sensitive مقایسه) را به‌عنوان نام کاربرِ ویژهٔ pseudo-role PUBLIC می‌پذیرد** (PG16 docs §9.26.2 «if the name is given as `public` then the privileges of the PUBLIC pseudo-role are checked»؛ کد مرجع `get_role_oid_or_public` ⇒ `strcmp(rolname, "public") == 0` → `ACL_ID_PUBLIC`). `'PUBLIC'` یک **نقشِ موجود نیست** ⇒ در runtime خطای `role "PUBLIC" does not exist` می‌دهد. R7 املای `'PUBLIC'` را «صحیح» تعریف کرده بود — این اشتباه بود و در R8 همهٔ ۱۹ فراخوان (و inline نمونهٔ XR-DEF-3) به `'public'` تغییر یافت؛ **static regression check** (`verify_public_spelling.py`) اکنون binding است: `'public'` ⇒ PASS و `'PUBLIC'`/هر املای دیگر ⇒ FAIL؛ (۲) **ownership inheritance:** **V9e بازنویسی شد** تا ناحیهٔ **INHERIT** علاوه بر SET پوشش داده شود؛ هر (base, owner_role, domain, obj) با `reach_class` ∈ {`INHERIT_ONLY` | `SET_ONLY` | `COMBINED`} برچسب می‌خورد؛ همان شش domain (relation/schema/database/function/type/extension)؛ negative testهای **NEG-OWN-7..9** افزوده شد؛ خروجی ناقص/timeout ⇒ **BLOCKED**؛ (۳) **default PUBLIC ACLs:** **V4f بازنویسی شد** (مسیرهای `stored_acl` در برابر `builtin_default` — `acldefault('d', datdba)`) و **V4d بازنویسی شد** (`builtin_default` EXECUTE برای `proacl IS NULL`)؛ **NULL ACL ⇒ default ACL حاکم، نه «نبودِ حق»**؛ `pg_default_acl` فقط برای اشیأِ آینده (CREATE-time) اعمال می‌شود (V4g) و با built-in `acldefault()` صراحتاً مقوله‌بندی شده؛ **test caseهای expected-result صریح** افزوده شد (XR-DEF-1..8, XR-OWN-1..3)؛ (۴) **version compatibility:** کل مجموعه ۴۹ query با **دو پارسر مستقل** اعتبارسنجی شد: **pglast 6.17 (libpg_query PostgreSQL 16.1 grammar)** و **pglast 7.25 (libpg_query PostgreSQL 17.7 grammar)**؛ خروجی‌ها در `verification-query-syntax-pg16.txt` و `verification-query-syntax-pg17.txt`؛ **هیچ runtime database validation ادعا نمی‌شود** (سرور محلی ۱۶/۱۷ در دسترس نیست)؛ V5m در PG16 ⇒ marker اجباری `V5m=NOT_APPLICABLE: server_major=16`؛ (۵) **evidence:** همهٔ query hashها بازمحاسبه؛ verifier hardened (missing/duplicate/unexpected IDs) دوباره اجرا؛ **fresh-clone ۷/۷**؛ diff repro از `f8e742e` تا HEAD نهایی؛ شمارش‌ها/HEADها به‌روز؛ شش سند PHASE_02 هماهنگ. **محدودیت‌ها بدون تغییر: H1/T BLOCKED؛ PRODUCTION FORBIDDEN؛ MERGE NOT AUTHORIZED.**

> **بازنگری Remediation R6 (audit دور دوم روی R4/R5 — ۲۰۲۶-۱۲-۲۴؛ همان PR #1):** (۱) **V3 از قبل بدون سقف عمق و با `via_admin_option` بود؛ «acceptance criteria» طبق آن به‌روز شد و نمونهٔ truncation حذف شد.** (۲) **V4h اضافه شد** (سطح ستون PUBLIC؛ `aclexplode(attacl) grantee=0`) تا privilegeهای column-level پوشش داده شود؛ **رفتار NULL ACL و default ACL binding شد**: NULL ⇒ فقط default ACL (V4g) حاکم؛ ابهام ⇒ BLOCKED؛ (۳) **sequences**: V4b همهٔ privilegeها (USAGE/SELECT/UPDATE) را raw ثبت می‌کند؛ **V7 اکنون USAGE/SELECT/UPDATE برای current_user و PUBLIC**؛ (۴) **V5m اضافه شد — MAINTAIN فقط PostgreSQL 17** (version-aware؛ PG16: marker اجباری NOT_APPLICABLE؛ ناشناخته ⇒ BLOCKED)؛ **V5q اضافه شد — effective INSERT/UPDATE سطح ستون** برای current_user و PUBLIC (هر row ⇒ BLOCKED)؛ (۵) **V9a–V9d اکنون برای هر دو session_user و current_user** با tag در `as_role`؛ **V9e اضافه شد — ownership هر نقش SET-reachable** (relation/schema/database/function/type/extension)؛ **V10a/V10b/V10c اضافه شدند — effective privileges برای هر نقش SET-reachable** (relations write / sequences USAGE·SELECT·UPDATE / functions EXECUTE + `any_secdef_exec`)؛ هر row ⇒ مسیر switching ⇒ BLOCKED مگر ثبت Owner؛ (۶) **ماتریس نسخهٔ پشتیبانی‌شده binding شد** (PG16.x/17.x فقط؛ V5m فقط ۱۷؛ خارج از دامنه/نامعلوم ⇒ Group A نامعتبر و BLOCKED)؛ (۷) **C2a/C2b/C3a: شناسه‌ها مجزا شدند — `⟦SCH:schema⟧` + `⟦TBL:table⟧` (هر دو allowlisted، quoting جدا) + `⟦COL:pk⟧`**؛ مقادیر همچنان literal؛ جدول پارامترها به‌روز شد؛ (۸) **negative test specification برای nested owner-role membership** (NEG-OWN-1..6) افزوده شد؛ (۹) **evidence repair: `frozen/REPRODUCE.log` اکنون tracked است** (قبلاً .gitignore آن را از PR #1 حذف کرده بود؛ ۷/۷ روی fresh clone تأیید شد)؛ **pre-R3 baseline identity مشتق شد** (reverse-apply committed diff روی ddfa1de؛ composite sha256 ثبت شد)؛ (۱۰) **verify_query_hashes.py سخت‌گیرانه شد**: detect missing/duplicate/unexpected query IDs؛ **هیچ ادعای «N/N» بدون اجرای واقعی نیست؛ اعداد این سند فقط با خروجی همین لحظه اعتبار دارند.**

> **بازنگری Remediation R5 (پس از verdict مستقل NEEDS REMEDIATION روی R4 — ۲۰۲۶-۱۲-۲۴):** این دور، ایرادهای R4 را اعمال کرد؛ **هیچ PASS‌ بدون اجرای واقعی صادر نمی‌شود؛ هیچ SQL عملیاتی اجرا نشد؛ هیچ مجوز Prod صادر نشد؛ H1/T BLOCKED و PRODUCTION FORBIDDEN بدون تغییر است.** (۱) **§۰-ز بازنویسی شد — مدل manifest اکنون acyclic است:** **M0 (raw evidence leaves؛ دامنه/استثنا صریح) → M1 (EVIDENCE_MANIFEST؛ فقط M0) → gate_report.txt (فقط M1_SHA) → signoff_operator → signoff_reviewer → signoff_owner → M2 (SIGNOFF_CHAIN_MANIFEST؛ دقیقاً ۶ فایل) → gate_report.append.txt (فقط M2_SHA؛ append-only) → [P9 فقط] AGGREGATE_MANIFEST (M1_SHA/M2_SHA هر Gate؛ exclude self)**؛ ترتیب تولید binding است؛ «یال‌های ممنوع» صریح‌اند؛ هر خروجی از این ترتیب ⇒ Gate FAIL؛ (۲) **V4a/V4b/V4c بازطراحی شد** — از کاتالوگ‌های معتبر PostgreSQL (`pg_class`/`pg_namespace`/`pg_attribute`/`pg_proc`/`pg_type`/`pg_database`/`pg_default_acl` + `aclexplode` با `grantee = 0` برای PUBLIC)؛ **V4b دیگر به هیچ View ناموجود وابسته نیست** (مستقیماً `relacl` روی `relkind='S'`)؛ (۳) **V3 بازنویسی شد** — بازگشتی بدون سقف عمق ثابت؛ cycle-breaking با `WHERE NOT m.roleid = ANY (p.path)`؛ رهگیری `via_inherit` (همهٔ لبه‌ها INHERIT)، `set_path_only` (SET-only) و **`via_admin_option` (وجود admin_option در مسیر؛ قابلیت SET خاردار)**؛ **فقط PostgreSQL 16 و 17 پشتیبانی می‌شوند** (`pg_auth_members.inherit_option/set_option/admin_option` از PG16)؛ خارج از این دامنه ⇒ گروه A نامعتبر/BLOCKED؛ **هر نتیجهٔ ناقص یا غیرقابل‌قطعیت ⇒ BLOCKED (هرگز PASS)**؛ (۴) **V5 توسعه یافت** — `relkind IN ('r','p','v','m','f')` (جدول، partitioned، **view، matview، foreign table**) هم برای `current_user` و هم برای `PUBLIC`؛ و effective DDL: V6a/V6b (CREATE روی schema/database) برای current_user و PUBLIC؛ (۵) **C2a/C2b/C3a بازطراحی شد** — identifier substitution با نشانگرهای جدأ `⟦SCH:schema⟧` و `⟦TBL:table⟧` و `⟦COL:pk⟧` + allowlist سخت (regex `^[a-z_][a-z0-9_]{0,62}$` یا allowlist ثبت‌شدهٔ Owner) + **identifier quoting صحیح** (double-quote؛ `"` داخلی دوبرابر)؛ resolved statement با sha256 ثبت می‌شود؛ مقایسهٔ قطعه‌ای **deterministic و SHA-256-based روی `row_to_json(t)::text` نرمال‌شده (LF) سمت runner** — **هیچ MD5؛ هیچ `string_agg(::text)`**؛ `row_to_json` فقط روی همان server major (۱۶ یا ۱۷) معتبر است؛ ناسازگاری ⇒ DEFER؛ (۶) **Group B برای Gate 6/Gate 7 کامل شد**: C1g (relrowsecurity/force) · C1h (pg_policy + polqual/polwithcheck/polroles) · C1i (pg_trigger؛ بدون tgisinternal) · C1j (pg_constraint + pg_get_constraintdef) · C1k (pg_indexes) · C1l (view/matview defs) · C4d (prosecdef/proconfig/owner/pub_exec) · C4g (membership graph با admin/inherit/set) · C4h (partition bounds)؛ هر query parameters/scope/timeout/output-cap/output-hash/failure(defer|fail|block) در جدول ثبت شد؛ (۷) **هر شش سند PHASE_02 هماهنگ شدند**؛ N1–N145، ۱۴۶ ردیف، طبقه‌بندی ۱۳۳/۵/۸ بدون تغییر؛ manifest پس از آخرین تغییر بازساخته و verify شد؛ (۸) نام‌های فایل‌ها (`EVIDENCE_MANIFEST.txt`، `SIGNOFF_CHAIN_MANIFEST.txt`) حفظ شدند اما معنا/دامنه/ترتیب دقیق آن‌ها §۰-ز تثبیت شد.

---

> **بازنگری Remediation R3 (پس از رد R2 — ۲۰۲۶-۱۲-۲۳):** (الف) **هیچ probe نوشتنی روی Production نیست**؛ **اثبات فقط-خواندنی اکنون با دو گروه query صریح انجام می‌شود** — گروه A (V1..V9؛ نقش، membership بازگشتی با INHERIT/SET، privilegeهای PUBLIC، effective DML/TRUNCATE، CREATE/TEMP، SECURITY DEFINER، ownership) و گروه B (C1a..C4e؛ ACL snapshot / chunked-hash / bucket stats / config — فقط با مجوز Owner و فقط برای G6/G7/P8؛ در غیر این صورت DEFER) — هر query با متن fixشده و SHA-256 ثبت‌شده؛ direct-grant-only کافی نیست؛ هر عدم قطعیت ⇒ BLOCKED؛ تست denied-write فقط روی Drill دورریختنی (§۰-ج). **RQ (Read-only Session Check)** هویت endpoint را اثبات نمی‌کند و فقط session read-only را می‌سنجد؛ **هویت transport پیش از هر DB session اثبات می‌شود** (§۰-هـ). (ب) **G1 کاملاً offline**؛ **G2 فقط transport verification (TLS hostname/SAN/cert chain/fingerprint یا local system_identifier) قبل از هر session/query**؛ **هیچ DB protocol session پیش از آن باز نمی‌شود**؛ **P-PROV فقط پس از G1+G2 PASS** و D11 صریح Owner؛ **RQ در اولین session مجاز پس از P-PROV و هر session بعدی**؛ **Prod فقط با مجوز جداگانه §۰-ج/۲ تحت scope خودش** (§۰-هـ). (پ) Evidence sign-off اکنون **سه attestation canonical payload + امضای detached روی خود payload + زنجیرهٔ hash (Reviewer به Operator attestation+signature hash؛ Owner به Reviewer attestation+signature hash) + SIGNOFF_CHAIN_MANIFEST** است؛ SIGNOFF_CHAIN_MANIFEST پوشش ۶ فایل (operator/reviewer/owner .txt/.sig) + Gate ID + UTC دارد؛ **امضا روی manifest به‌تنهایی، فایل decision امضانشده را authenticate نمی‌کند**؛ **trust bootstrap بیرون از باند** (fingerprintها پیش از P0 independent verified؛ ثبت method؛ scope/expiry/revocation؛ کلیدها متمایز Operator/Reviewer/Owner؛ Reviewer≠Owner key)؛ **امضای ChatGPT وجود ندارد (نه GPG دارد نه fingerprint)؛ Owner باید human reviewer مستقل یا external review service را nominate کند**؛ اگر سازوکار authenticated در دسترس نباشد ⇒ Gate **نمی‌تواند PASS** شود (§۰-ز). (ت) outcome دقیقاً یکی: **PASS|FAIL|DEFER** برای G7/P8 (بدون تغییر). (ث) **D7**: Default Invariant + exception صریح Owner با **expiry اجباری — بدون expiry هیچ exception معتبر نیست؛ no indefinite exception**؛ exception ⇒ G4 = **DEFER / separately-accepted residual risk** (هرگز PASS) (§Gate 4). (ج) Ancestor isolation credentials حفظ می‌شود. (چ) ترتیب **P0 → G1(offline) → G2(transport) → P-PROV → G3..G7 → P8 → P9** در همهٔ سندها هم‌سان است.

---

## ۰) اصول بنیادین و قرارداد مشترک

1. **Fail-closed:** هر شک، نبود شواهد، نبود ابزار لازم، نبود تصمیم Owner ⇒ ۹۱/بلوک. هیچ «تقریباً pass» وجود ندارد.
2. **ترتیب و عدم ادامه خودکار:** دروازه‌ها به ترتیب ۱→۷ اجرا می‌شوند. شکست یک دروازهٔ اجباری ⇒ **توقف کامل**؛ هیچ دروازهٔ بعدی اجرا نمی‌شود؛ ازسرگیری فقط پس از رفع نقص + بازبینی مستقل تازه + مجوز دوبارهٔ Owner.
3. **محیط اجرای اثبات‌شده (staging):** به‌علت اینکه `/home/user` با mode 0777 (بدون sticky) یک ancestor غیرمعتمد است (§۰-د)، تمام pin/verification/اجرا روی **نسخه‌های کپی‌شدهٔ staging** با sha256 تأییدشده انجام می‌شود؛ artifactهای پذیرفته‌شده هرگز تغییر نمی‌کنند.
4. **شواهد:** هر دروازه یک پوشهٔ `YK_T_EVIDENCE_<gate>_<UTC-ts>/` می‌سازد طبق schema بخش «evidence pack» (§۰-ز).
5. **Pristine-before:** پیش از هر دروازه، قبل/بعد snapshot مختصر (mounts/swaps/DB list) ثبت؛ drift غیرمنتظره = FAIL.
6. **Scope pins:** Candidate `6607d788…` · regionها `46326e8e…` · SHA256SUMS `8b47d038…` · README `1cfe0cc0…`؛ هر مغایرت ⇒ پیش از هر دروازه توقف.
7. **عدم‌استفاده از نتایج ns/stub به‌عنوان اثبات T:** Suiteهای بسته فقط consistency هستند؛ هر PASS این spec نیازمند شواهد سیستم دورریختنیِ واقعی است.
8. **Owner decisions blocking:** هر گیت وابسته به تصمیمات §۲۳/§۲۴ Candidate (D1..D13) تا ثبت صریح آن تصمیمات اجرا نمی‌شوند. **D7 (TMP plaintext) و D8 (Disposal) نیز در همین دسته‌اند؛ رگرسیون «تصمیم اختیاری» در این بازنگری رفع شد: D7 یک invariant غیرقابل waiver دارد (§Gate 4).**

---

### ۰-ج) PRODUCTION ACCESS MODEL — دو گروه query (binding)

**Production هرگز mutation target / restore destination / پروویژنینگ endpoint نیست؛ هیچ write (INSERT/UPDATE/DELETE/DDL/TRUNCATE) هرگز به Prod ارسال نمی‌شود — حتی permission-denial probe؛ هر اتصال خارج از این مدل ⇒ STOP TOTAL؛ هر عدم قطعیت ⇒ BLOCKED (هرگز PASS).**

**جلسه/session boundary (binding):** «Session» = یک اتصال libpq احراز‌شدهٔ یکتا (TLS + credentials) به یک endpoint/database مشخص. **G1: صفر session؛ G2: transport verification فقط** (TLS handshake یا local system_identifier — هیچ DB protocol session)؛ **اولین DB session پس از P-PROV روی Drill دورریختنی** و هر session بعدی ابتدا **Read-only Session Check (RQ)** می‌خورد و باید `on` برگردد؛ **هر session تولید (Prod) فقط با مجوز §۰-ج/۲ صریح Owner — زیر scoped query scope — و هر session Prod ابتدا RQ می‌خورد**. هیچ query پیش از transport identity verification در G2 ارسال نمی‌شود.

**ماتریس نسخهٔ پشتیبانی‌شدهٔ PostgreSQL (binding؛ fail-closed):**

| نسخهٔ سرور (تأیید از `pg_settings.server_version` / C4a) | وضعیت |
|---|---|
| **PostgreSQL 16.x** | پشتیبانی‌شده — همهٔ Group A معتبر است **به‌جز V5m (NOT_APPLICABLE؛ MAINTAIN وجود ندارد)**؛ evidence باید marker صریح «V5m=NOT_APPLICABLE: server_major=16» داشته باشد (حذف سکوت؛ وگرنه BLOCKED) |
| **PostgreSQL 17.x** | پشتیبانی‌شده — **همهٔ Group A از جمله V5m (MAINTAIN) الزامی است** |
| **< 16 یا > 17.x یا ناخوانا/نامشخص** | **همهٔ گروه A نامعتبر و BLOCKED** (هرگز PASS) — هیچ exemption وجود ندارد |
| Drill و Prod (در صورت مقایسه) | **server major هر دو طرف باید برابر و در {16,17} باشد**؛ ناسازگاری ⇒ مقایسه DEFER (هرگز PASS) |

**اعتبارسنجی پارسر (R7 + R11؛ binding برای evidence):** کل ۶۰ query (شامل LORQ، LO1..LO6، C1m/C1n، C4i/C4j) با دو پارسر مستقل اعتبارسنجی شده‌اند (بازاجرای کامل در R11 روی همان دو محیط) — **PG16 grammar: pglast 6.17 (libpg_query PostgreSQL 16.1)** و **PG17 grammar: pglast 7.25 (libpg_query PostgreSQL 17.7)** — خروجی در `audit/evidence/PHASE_02_R5/verification-query-syntax-pg16.txt` و `verification-query-syntax-pg17.txt`. **این فقط اعتبارسنجی grammar است؛ runtime این بسته فقط روی کلاسترهای دورریختنی محلی (socket-only؛ PG16.16/PG17.12) انجام شد (`verification-runtime-pg16.txt`/`-pg17.txt`؛ R11: `verification-runtime-largeobject-pg16.txt`/`-pg17.txt`)؛ هیچ runtime روی Production/Supabase/Staging انجام یا ادعا نشده است.** V5m در PG16 متنی قابل‌پارس است (MAINTAIN فقط یک string privilege-type است) اما **«✓ اجراشده» نیست**؛ runner روی سرور PG16 باید marker `V5m=NOT_APPLICABLE: server_major=16` ثبت کند و ردیف evidence تولید نکند (سکوت ⇒ BLOCKED).

نسخهٔ سرور باید در evidence ثبت شود (C4a + `server_version_num`)؛ نبود آن، خواندن ناموفق، یا خارج از دامنه ⇒ **BLOCKED** (هرگز PASS). هیچ گزینهٔ «best-effort» وجود ندارد.

**گروه A — Production role verification queries (اثبات read-only بودن role؛ فقط برای Drill یا Prod با مجوز §۰-ج/۲؛ text عیناً — هر بایت متفاوت ⇒ اجرا نمی‌شود؛ identifiers در این گروه ثابت‌اند؛ literalها فقط `current_user`/`session_user`/کاتالوگ‌اند؛ **مجموعاً ۳۴ query: RQ, LORQ, V1, V2, V3, V4a..V4h, V5, V5m (PG17 only), V5q, V6a, V6b, V7, V8, V9a..V9e, V10a..V10c, LO1..LO6**).**

```
RQ | SELECT current_setting('transaction_read_only');
LORQ | SELECT current_setting('lo_compat_privileges');
V1 | SELECT session_user, current_user;
V2 | SELECT rolname, rolsuper, rolbypassrls, rolcreatedb, rolcreaterole, rolreplication, rolcanlogin, rolinherit FROM pg_roles WHERE rolname IN (session_user, current_user) ORDER BY rolname;
V3 | WITH RECURSIVE src(base, src_super) AS (SELECT 'session_user', COALESCE((SELECT rolsuper FROM pg_roles WHERE rolname = session_user), false) AS src_super UNION ALL SELECT 'current_user', COALESCE((SELECT rolsuper FROM pg_roles WHERE rolname = current_user), false) WHERE session_user IS DISTINCT FROM current_user), membership(base, src_super, roleid, depth, path, via_inherit, via_set, via_mixed, admin_all, admin_grant_path, admin_ddl_path) AS (SELECT s.base, s.src_super, m.roleid, 1, ARRAY[m.roleid], COALESCE(m.inherit_option, true), COALESCE(m.set_option, true), false, COALESCE(m.admin_option, false), COALESCE(m.admin_option, false), COALESCE(m.admin_option, false) FROM src s JOIN pg_auth_members m ON m.member = (SELECT oid FROM pg_roles WHERE rolname = CASE WHEN s.base = 'session_user' THEN session_user ELSE current_user END) UNION ALL SELECT p.base, p.src_super, m.roleid, p.depth + 1, p.path || m.roleid, p.via_inherit AND COALESCE(m.inherit_option, true), p.via_set AND COALESCE(m.set_option, true), COALESCE(m.inherit_option, true) AND (p.via_set OR p.via_mixed), p.admin_all OR COALESCE(m.admin_option, false), p.via_inherit AND COALESCE(m.admin_option, false), COALESCE(m.admin_option, false) FROM pg_auth_members m JOIN membership p ON m.member = p.roleid WHERE NOT m.roleid = ANY (p.path)), usable AS (SELECT * FROM membership WHERE via_inherit OR via_set OR via_mixed OR admin_all) SELECT base, r.rolname, r.rolsuper, r.rolbypassrls, r.rolcreaterole, r.rolcreatedb, r.rolreplication, bool_or(p.via_inherit) AS via_inherit, bool_or(NOT p.via_inherit AND p.via_set) AS set_path_only, bool_or(NOT p.via_inherit AND NOT p.via_set AND p.via_mixed) AS via_mixed, bool_or(p.admin_all) AS via_admin_edge_in_path, (bool_or(p.admin_grant_path) OR bool_or(p.src_super)) AS via_admin_grant, (bool_or(p.admin_ddl_path) OR bool_or(p.src_super)) AS via_admin_ddl, bool_or(p.src_super) AS src_is_superuser, min(p.depth) AS min_depth, count(*) AS paths_found FROM usable p JOIN pg_roles r ON r.oid = p.roleid GROUP BY base, r.rolname, r.rolsuper, r.rolbypassrls, r.rolcreaterole, r.rolcreatedb, r.rolreplication ORDER BY base, r.rolname;
V4a | SELECT n.nspname, c.relname, c.relkind, a.privilege_type FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace, LATERAL aclexplode(c.relacl) a WHERE a.grantee = 0 AND c.relkind IN ('r','p','v','m','f') AND n.nspname NOT IN ('pg_catalog','information_schema') ORDER BY 1,2,3,4;
V4b | SELECT n.nspname, c.relname, a.privilege_type FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace, LATERAL aclexplode(c.relacl) a WHERE a.grantee = 0 AND c.relkind = 'S' AND n.nspname NOT IN ('pg_catalog','information_schema') ORDER BY 1,2,3;
V4c | SELECT n.nspname, c.relname, c.relkind, a.privilege_type FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace, LATERAL aclexplode(c.relacl) a WHERE a.grantee = 0 AND a.privilege_type IN ('INSERT','UPDATE','DELETE','TRUNCATE') AND c.relkind IN ('r','p','v','m','f') AND n.nspname NOT IN ('pg_catalog','information_schema') ORDER BY 1,2,3,4;
V4d | SELECT n.nspname, p.proname, p.pronargs, p.prosecdef AS security_definer, 'stored_acl' AS acl_source FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE has_function_privilege('public', p.oid, 'EXECUTE') AND p.proacl IS NOT NULL AND n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_toast%' UNION ALL SELECT n.nspname, p.proname, p.pronargs, p.prosecdef AS security_definer, 'builtin_default' AS acl_source FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE p.proacl IS NULL AND n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_toast%' ORDER BY 1,2,3,5;
V4e | SELECT n.nspname, a.privilege_type FROM pg_namespace n, LATERAL aclexplode(n.nspacl) a WHERE a.grantee = 0 AND n.nspname NOT IN ('pg_catalog','information_schema') ORDER BY 1,2;
V4f | SELECT datname, a.privilege_type, 'stored_acl' AS acl_source FROM pg_database d, LATERAL aclexplode(d.datacl) a WHERE a.grantee = 0 UNION ALL SELECT d.datname, x.privilege_type, 'builtin_default' AS acl_source FROM pg_database d, LATERAL aclexplode(acldefault('d', d.datdba)) x WHERE d.datacl IS NULL AND x.grantee = 0 ORDER BY 1,2,3;
V4g | SELECT pg_get_userbyid(d.defaclrole) AS owner, d.defaclobjtype, COALESCE(d.defaclnamespace::regnamespace::text, '<global>') AS nsp, a.privilege_type, a.grantee FROM pg_default_acl d, LATERAL aclexplode(d.defaclacl) a WHERE a.grantee = 0 ORDER BY 1,2,3,4,5;
V4h | SELECT n.nspname, c.relname, a.attnum, a.attname, x.privilege_type FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace, LATERAL aclexplode(a.attacl) x WHERE x.grantee = 0 AND NOT a.attisdropped AND n.nspname NOT IN ('pg_catalog','information_schema') ORDER BY 1,2,3,5;
V5 | SELECT n.nspname, c.relname, c.relkind, has_table_privilege(current_user, c.oid, 'INSERT') AS ins_cu, has_table_privilege(current_user, c.oid, 'UPDATE') AS upd_cu, has_table_privilege(current_user, c.oid, 'DELETE') AS del_cu, has_table_privilege(current_user, c.oid, 'TRUNCATE') AS trunc_cu, has_table_privilege('public', c.oid, 'INSERT') AS ins_pub, has_table_privilege('public', c.oid, 'UPDATE') AS upd_pub, has_table_privilege('public', c.oid, 'DELETE') AS del_pub, has_table_privilege('public', c.oid, 'TRUNCATE') AS trunc_pub FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind IN ('r','p','v','m','f') AND n.nspname NOT IN ('pg_catalog','information_schema') ORDER BY 1,2;
V5m | SELECT n.nspname, c.relname, c.relkind, has_table_privilege(current_user, c.oid, 'MAINTAIN') AS maint_cu, has_table_privilege('public', c.oid, 'MAINTAIN') AS maint_pub FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind IN ('r','p','v','m','f') AND n.nspname NOT IN ('pg_catalog','information_schema') ORDER BY 1,2;
V5q | SELECT n.nspname, c.relname, a.attname, a.attnum, has_column_privilege(current_user, c.oid, a.attnum, 'INSERT') AS ins_cu, has_column_privilege(current_user, c.oid, a.attnum, 'UPDATE') AS upd_cu, has_column_privilege('public', c.oid, a.attnum, 'INSERT') AS ins_pub, has_column_privilege('public', c.oid, a.attnum, 'UPDATE') AS upd_pub FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind IN ('r','p','v','m','f') AND a.attnum > 0 AND NOT a.attisdropped AND n.nspname NOT IN ('pg_catalog','information_schema') AND (has_column_privilege(current_user, c.oid, a.attnum, 'INSERT') OR has_column_privilege(current_user, c.oid, a.attnum, 'UPDATE') OR has_column_privilege('public', c.oid, a.attnum, 'INSERT') OR has_column_privilege('public', c.oid, a.attnum, 'UPDATE')) ORDER BY 1,2,4;
V6a | SELECT n.nspname, has_schema_privilege(current_user, n.oid, 'CREATE') AS cu_create, has_schema_privilege('public', n.oid, 'CREATE') AS pub_create, has_schema_privilege(current_user, n.oid, 'USAGE') AS cu_usage FROM pg_namespace n WHERE n.nspname NOT IN ('pg_catalog','information_schema') ORDER BY 1;
V6b | SELECT has_database_privilege(current_user, current_database(), 'CREATE') AS cu_create, has_database_privilege('public', current_database(), 'CREATE') AS pub_create, has_database_privilege(current_user, current_database(), 'TEMP') AS cu_temp, has_database_privilege('public', current_database(), 'TEMP') AS pub_temp;
V7 | SELECT n.nspname, c.relname, has_sequence_privilege(current_user, c.oid, 'USAGE') AS cu_usage, has_sequence_privilege(current_user, c.oid, 'SELECT') AS cu_select, has_sequence_privilege(current_user, c.oid, 'UPDATE') AS cu_update, has_sequence_privilege('public', c.oid, 'USAGE') AS pub_usage, has_sequence_privilege('public', c.oid, 'SELECT') AS pub_select, has_sequence_privilege('public', c.oid, 'UPDATE') AS pub_update FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind = 'S' AND n.nspname NOT IN ('pg_catalog','information_schema') ORDER BY 1,2;
V8 | SELECT n.nspname, p.proname, p.pronargs, p.prosecdef AS security_definer, p.proconfig, (SELECT rolname FROM pg_roles WHERE oid = p.proowner) AS owner, has_function_privilege(current_user, p.oid, 'EXECUTE') AS cu_exec, has_function_privilege('public', p.oid, 'EXECUTE') AS pub_exec FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_toast%' ORDER BY 1,2,3;
V9a | SELECT 'session_user' AS as_role, n.nspname, c.relname, c.relkind FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relowner = (SELECT oid FROM pg_roles WHERE rolname = session_user) AND n.nspname NOT IN ('pg_catalog','information_schema') UNION ALL SELECT 'current_user', n.nspname, c.relname, c.relkind FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relowner = (SELECT oid FROM pg_roles WHERE rolname = current_user) AND session_user IS DISTINCT FROM current_user AND n.nspname NOT IN ('pg_catalog','information_schema') ORDER BY 1,2,3;
V9b | SELECT 'session_user' AS as_role, n.nspname FROM pg_namespace n WHERE n.nspowner = (SELECT oid FROM pg_roles WHERE rolname = session_user) AND n.nspname NOT IN ('pg_catalog','information_schema') UNION ALL SELECT 'current_user', n.nspname FROM pg_namespace n WHERE n.nspowner = (SELECT oid FROM pg_roles WHERE rolname = current_user) AND session_user IS DISTINCT FROM current_user AND n.nspname NOT IN ('pg_catalog','information_schema') ORDER BY 1,2;
V9c | SELECT 'session_user' AS as_role, datname FROM pg_database d WHERE d.datdba = (SELECT oid FROM pg_roles WHERE rolname = session_user) UNION ALL SELECT 'current_user', datname FROM pg_database d WHERE d.datdba = (SELECT oid FROM pg_roles WHERE rolname = current_user) AND session_user IS DISTINCT FROM current_user ORDER BY 1,2;
V9d | SELECT 'session_user' AS as_role, n.nspname, p.proname, p.pronargs FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE p.proowner = (SELECT oid FROM pg_roles WHERE rolname = session_user) AND n.nspname NOT IN ('pg_catalog','information_schema') UNION ALL SELECT 'current_user', n.nspname, p.proname, p.pronargs FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE p.proowner = (SELECT oid FROM pg_roles WHERE rolname = current_user) AND session_user IS DISTINCT FROM current_user AND n.nspname NOT IN ('pg_catalog','information_schema') ORDER BY 1,2,3,4;
V9e | WITH RECURSIVE membership(base, roleid, depth, path, via_inherit, via_set, via_mixed) AS (SELECT 'session_user', m.roleid, 1, ARRAY[m.roleid], COALESCE(m.inherit_option, true), COALESCE(m.set_option, true), false FROM pg_auth_members m WHERE m.member = (SELECT oid FROM pg_roles WHERE rolname = session_user) UNION ALL SELECT 'current_user', m.roleid, 1, ARRAY[m.roleid], COALESCE(m.inherit_option, true), COALESCE(m.set_option, true), false FROM pg_auth_members m WHERE m.member = (SELECT oid FROM pg_roles WHERE rolname = current_user) AND session_user IS DISTINCT FROM current_user UNION ALL SELECT p.base, m.roleid, p.depth + 1, p.path || m.roleid, p.via_inherit AND COALESCE(m.inherit_option, true), p.via_set AND COALESCE(m.set_option, true), COALESCE(m.inherit_option, true) AND (p.via_set OR p.via_mixed) FROM pg_auth_members m JOIN membership p ON m.member = p.roleid WHERE NOT m.roleid = ANY (p.path)), reachable AS (SELECT m.base, m.roleid, bool_or(m.via_inherit) AS has_inherit, bool_or(m.via_set) AS has_set, bool_or(NOT m.via_inherit AND NOT m.via_set AND m.via_mixed) AS has_mixed FROM membership m WHERE m.via_inherit OR m.via_set OR m.via_mixed GROUP BY m.base, m.roleid) SELECT m.base, r.rolname AS owner_role, x.domain, x.obj, CASE WHEN m.has_inherit AND m.has_set THEN 'COMBINED' WHEN m.has_inherit THEN 'INHERIT_ONLY' WHEN m.has_set THEN 'SET_ONLY' ELSE 'MIXED' END AS reach_class FROM reachable m JOIN pg_roles r ON r.oid = m.roleid CROSS JOIN LATERAL (SELECT 'relation' AS domain, n.nspname || '.' || c.relname AS obj FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relowner = m.roleid AND n.nspname NOT IN ('pg_catalog','information_schema') UNION ALL SELECT 'schema', n.nspname FROM pg_namespace n WHERE n.nspowner = m.roleid AND n.nspname NOT IN ('pg_catalog','information_schema') UNION ALL SELECT 'database', d.datname FROM pg_database d WHERE d.datdba = m.roleid UNION ALL SELECT 'function', n.nspname || '.' || p.proname || '/' || p.pronargs::text FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE p.proowner = m.roleid AND n.nspname NOT IN ('pg_catalog','information_schema') UNION ALL SELECT 'type', n.nspname || '.' || t.typname FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace WHERE t.typowner = m.roleid AND n.nspname NOT IN ('pg_catalog','information_schema') UNION ALL SELECT 'extension', e.extname FROM pg_extension e WHERE e.extowner = m.roleid UNION ALL SELECT 'largeobject', 'lo:' || l.oid::text FROM pg_largeobject_metadata l WHERE l.lomowner = m.roleid) AS x ORDER BY 1,2,3,4,5;
V10a | WITH RECURSIVE membership(base, roleid, depth, path, via_set, via_mixed) AS (SELECT 'session_user', m.roleid, 1, ARRAY[m.roleid], COALESCE(m.set_option, true), false FROM pg_auth_members m WHERE m.member = (SELECT oid FROM pg_roles WHERE rolname = session_user) UNION ALL SELECT 'current_user', m.roleid, 1, ARRAY[m.roleid], COALESCE(m.set_option, true), false FROM pg_auth_members m WHERE m.member = (SELECT oid FROM pg_roles WHERE rolname = current_user) AND session_user IS DISTINCT FROM current_user UNION ALL SELECT p.base, m.roleid, p.depth + 1, p.path || m.roleid, p.via_set AND COALESCE(m.set_option, true), COALESCE(m.inherit_option, true) AND (p.via_set OR p.via_mixed) FROM pg_auth_members m JOIN membership p ON m.member = p.roleid WHERE NOT m.roleid = ANY (p.path)) SELECT m.base, n.nspname, c.relname, c.relkind, bool_or(has_table_privilege(r.rolname, c.oid, 'INSERT')) AS any_ins, bool_or(has_table_privilege(r.rolname, c.oid, 'UPDATE')) AS any_upd, bool_or(has_table_privilege(r.rolname, c.oid, 'DELETE')) AS any_del, bool_or(has_table_privilege(r.rolname, c.oid, 'TRUNCATE')) AS any_trunc FROM membership m JOIN pg_roles r ON r.oid = m.roleid AND (m.via_set OR m.via_mixed) JOIN pg_class c ON c.relkind IN ('r','p','v','m','f') JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname NOT IN ('pg_catalog','information_schema') GROUP BY m.base, n.nspname, c.relname, c.relkind HAVING bool_or(has_table_privilege(r.rolname, c.oid, 'INSERT')) OR bool_or(has_table_privilege(r.rolname, c.oid, 'UPDATE')) OR bool_or(has_table_privilege(r.rolname, c.oid, 'DELETE')) OR bool_or(has_table_privilege(r.rolname, c.oid, 'TRUNCATE')) ORDER BY 1,2,3;
V10b | WITH RECURSIVE membership(base, roleid, depth, path, via_set, via_mixed) AS (SELECT 'session_user', m.roleid, 1, ARRAY[m.roleid], COALESCE(m.set_option, true), false FROM pg_auth_members m WHERE m.member = (SELECT oid FROM pg_roles WHERE rolname = session_user) UNION ALL SELECT 'current_user', m.roleid, 1, ARRAY[m.roleid], COALESCE(m.set_option, true), false FROM pg_auth_members m WHERE m.member = (SELECT oid FROM pg_roles WHERE rolname = current_user) AND session_user IS DISTINCT FROM current_user UNION ALL SELECT p.base, m.roleid, p.depth + 1, p.path || m.roleid, p.via_set AND COALESCE(m.set_option, true), COALESCE(m.inherit_option, true) AND (p.via_set OR p.via_mixed) FROM pg_auth_members m JOIN membership p ON m.member = p.roleid WHERE NOT m.roleid = ANY (p.path)) SELECT m.base, n.nspname, c.relname, bool_or(has_sequence_privilege(r.rolname, c.oid, 'USAGE')) AS any_usage, bool_or(has_sequence_privilege(r.rolname, c.oid, 'SELECT')) AS any_sel, bool_or(has_sequence_privilege(r.rolname, c.oid, 'UPDATE')) AS any_upd FROM membership m JOIN pg_roles r ON r.oid = m.roleid AND (m.via_set OR m.via_mixed) JOIN pg_class c ON c.relkind = 'S' JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname NOT IN ('pg_catalog','information_schema') GROUP BY m.base, n.nspname, c.relname HAVING bool_or(has_sequence_privilege(r.rolname, c.oid, 'USAGE')) OR bool_or(has_sequence_privilege(r.rolname, c.oid, 'SELECT')) OR bool_or(has_sequence_privilege(r.rolname, c.oid, 'UPDATE')) ORDER BY 1,2,3;
V10c | WITH RECURSIVE membership(base, roleid, depth, path, via_set, via_mixed) AS (SELECT 'session_user', m.roleid, 1, ARRAY[m.roleid], COALESCE(m.set_option, true), false FROM pg_auth_members m WHERE m.member = (SELECT oid FROM pg_roles WHERE rolname = session_user) UNION ALL SELECT 'current_user', m.roleid, 1, ARRAY[m.roleid], COALESCE(m.set_option, true), false FROM pg_auth_members m WHERE m.member = (SELECT oid FROM pg_roles WHERE rolname = current_user) AND session_user IS DISTINCT FROM current_user UNION ALL SELECT p.base, m.roleid, p.depth + 1, p.path || m.roleid, p.via_set AND COALESCE(m.set_option, true), COALESCE(m.inherit_option, true) AND (p.via_set OR p.via_mixed) FROM pg_auth_members m JOIN membership p ON m.member = p.roleid WHERE NOT m.roleid = ANY (p.path)) SELECT m.base, n.nspname, p.proname, p.pronargs, bool_or(p.prosecdef AND has_function_privilege(r.rolname, p.oid, 'EXECUTE')) AS any_secdef_exec, bool_or(has_function_privilege(r.rolname, p.oid, 'EXECUTE')) AS any_exec FROM membership m JOIN pg_roles r ON r.oid = m.roleid AND (m.via_set OR m.via_mixed) CROSS JOIN pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace AND n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_toast%' GROUP BY m.base, n.nspname, p.proname, p.pronargs HAVING bool_or(has_function_privilege(r.rolname, p.oid, 'EXECUTE')) ORDER BY 1,2,3,4;
LO1 | SELECT oid AS loid, privilege_type, 'stored_acl' AS acl_source, pg_get_userbyid(a.grantor) AS grantor, a.is_grantable FROM pg_largeobject_metadata, LATERAL aclexplode(lomacl) a WHERE a.grantee = 0 UNION ALL SELECT oid, privilege_type, 'builtin_default' AS acl_source, pg_get_userbyid(b.grantor), b.is_grantable FROM pg_largeobject_metadata, LATERAL aclexplode(acldefault('L', lomowner)) b WHERE lomacl IS NULL AND b.grantee = 0 ORDER BY 1,2,3,4,5;
LO2 | WITH src(base, src_super) AS (SELECT 'session_user', COALESCE((SELECT rolsuper FROM pg_roles WHERE rolname = session_user), false) UNION ALL SELECT 'current_user', COALESCE((SELECT rolsuper FROM pg_roles WHERE rolname = current_user), false) WHERE session_user IS DISTINCT FROM current_user) SELECT s.base, l.oid AS loid, pg_get_userbyid(l.lomowner) AS owner, x.privilege_type, s.src_super, pg_get_userbyid(x.grantor) AS grantor, x.is_grantable FROM src s JOIN pg_largeobject_metadata l ON true JOIN pg_roles u ON u.rolname = CASE WHEN s.base = 'session_user' THEN session_user ELSE current_user END, LATERAL aclexplode(COALESCE(l.lomacl, acldefault('L', l.lomowner))) x WHERE x.grantee = u.oid UNION ALL SELECT s.base, l.oid, pg_get_userbyid(l.lomowner), 'ALL (superuser bypass)', s.src_super, NULL, NULL FROM src s JOIN pg_largeobject_metadata l ON true WHERE s.src_super ORDER BY 1,2,4;
LO3 | WITH RECURSIVE membership(base, roleid, depth, path, via_inherit) AS (SELECT 'session_user', m.roleid, 1, ARRAY[m.roleid], COALESCE(m.inherit_option, true) FROM pg_auth_members m WHERE m.member = (SELECT oid FROM pg_roles WHERE rolname = session_user) UNION ALL SELECT 'current_user', m.roleid, 1, ARRAY[m.roleid], COALESCE(m.inherit_option, true) FROM pg_auth_members m WHERE m.member = (SELECT oid FROM pg_roles WHERE rolname = current_user) AND session_user IS DISTINCT FROM current_user UNION ALL SELECT p.base, m.roleid, p.depth + 1, p.path || m.roleid, p.via_inherit AND COALESCE(m.inherit_option, true) FROM pg_auth_members m JOIN membership p ON m.member = p.roleid WHERE NOT m.roleid = ANY (p.path)), reach AS (SELECT DISTINCT base, roleid FROM membership WHERE via_inherit) SELECT r.base, l.oid AS loid, pg_get_userbyid(l.lomowner) AS owner, pg_get_userbyid(x.grantee) AS via_role, x.privilege_type, pg_get_userbyid(x.grantor) AS grantor, x.is_grantable FROM reach r JOIN pg_largeobject_metadata l ON true, LATERAL aclexplode(COALESCE(l.lomacl, acldefault('L', l.lomowner))) x WHERE x.grantee = r.roleid ORDER BY 1,2,4,5;
LO4 | WITH RECURSIVE membership(base, roleid, depth, path, via_inherit, via_set, via_mixed) AS (SELECT 'session_user', m.roleid, 1, ARRAY[m.roleid], COALESCE(m.inherit_option, true), COALESCE(m.set_option, true), false FROM pg_auth_members m WHERE m.member = (SELECT oid FROM pg_roles WHERE rolname = session_user) UNION ALL SELECT 'current_user', m.roleid, 1, ARRAY[m.roleid], COALESCE(m.inherit_option, true), COALESCE(m.set_option, true), false FROM pg_auth_members m WHERE m.member = (SELECT oid FROM pg_roles WHERE rolname = current_user) AND session_user IS DISTINCT FROM current_user UNION ALL SELECT p.base, m.roleid, p.depth + 1, p.path || m.roleid, p.via_inherit AND COALESCE(m.inherit_option, true), p.via_set AND COALESCE(m.set_option, true), COALESCE(m.inherit_option, true) AND (p.via_set OR p.via_mixed) FROM pg_auth_members m JOIN membership p ON m.member = p.roleid WHERE NOT m.roleid = ANY (p.path)), reach AS (SELECT m.base, m.roleid, bool_or(m.via_inherit) AS has_inherit, bool_or(m.via_set) AS has_set, bool_or(NOT m.via_inherit AND NOT m.via_set AND m.via_mixed) AS has_mixed FROM membership m WHERE m.via_set OR m.via_mixed GROUP BY m.base, m.roleid) SELECT r.base, l.oid AS loid, pg_get_userbyid(l.lomowner) AS owner, pg_get_userbyid(x.grantee) AS via_role, x.privilege_type, pg_get_userbyid(x.grantor) AS grantor, x.is_grantable, CASE WHEN r.has_inherit AND r.has_set THEN 'COMBINED' WHEN r.has_set THEN 'SET_ONLY' ELSE 'MIXED' END AS reach_class FROM reach r JOIN pg_largeobject_metadata l ON true, LATERAL aclexplode(COALESCE(l.lomacl, acldefault('L', l.lomowner))) x WHERE x.grantee = r.roleid ORDER BY 1,2,4,5;
LO5 | WITH RECURSIVE iset(base, roleid, depth, path, via_inherit) AS (SELECT 'session_user', m.roleid, 1, ARRAY[m.roleid], COALESCE(m.inherit_option, true) FROM pg_auth_members m WHERE m.member = (SELECT oid FROM pg_roles WHERE rolname = session_user) UNION ALL SELECT 'current_user', m.roleid, 1, ARRAY[m.roleid], COALESCE(m.inherit_option, true) FROM pg_auth_members m WHERE m.member = (SELECT oid FROM pg_roles WHERE rolname = current_user) AND session_user IS DISTINCT FROM current_user UNION ALL SELECT p.base, m.roleid, p.depth + 1, p.path || m.roleid, p.via_inherit AND COALESCE(m.inherit_option, true) FROM pg_auth_members m JOIN iset p ON m.member = p.roleid WHERE NOT m.roleid = ANY (p.path)), setm(base, roleid, depth, path, via_set, via_mixed) AS (SELECT 'session_user', m.roleid, 1, ARRAY[m.roleid], COALESCE(m.set_option, true), false FROM pg_auth_members m WHERE m.member = (SELECT oid FROM pg_roles WHERE rolname = session_user) UNION ALL SELECT 'current_user', m.roleid, 1, ARRAY[m.roleid], COALESCE(m.set_option, true), false FROM pg_auth_members m WHERE m.member = (SELECT oid FROM pg_roles WHERE rolname = current_user) AND session_user IS DISTINCT FROM current_user UNION ALL SELECT p.base, m.roleid, p.depth + 1, p.path || m.roleid, p.via_set AND COALESCE(m.set_option, true), COALESCE(m.inherit_option, true) AND (p.via_set OR p.via_mixed) FROM pg_auth_members m JOIN setm p ON m.member = p.roleid WHERE NOT m.roleid = ANY (p.path)), setreach AS (SELECT DISTINCT base, roleid FROM setm WHERE via_set OR via_mixed), isetreach AS (SELECT DISTINCT base, roleid FROM iset WHERE via_inherit) SELECT 'DIRECT_INHERIT' AS via_class, src.base, 'SET' AS privilege, has_parameter_privilege(CASE WHEN src.base = 'session_user' THEN session_user ELSE current_user END, 'lo_compat_privileges', 'SET') AS effective, COALESCE((SELECT bool_or(x.is_grantable) FROM aclexplode((SELECT paracl FROM pg_parameter_acl WHERE parname = 'lo_compat_privileges')) x WHERE x.privilege_type = 'SET' AND (x.grantee = (SELECT oid FROM pg_roles WHERE rolname = CASE WHEN src.base = 'session_user' THEN session_user ELSE current_user END) OR x.grantee IN (SELECT i.roleid FROM isetreach i WHERE i.base = src.base))), false) AS is_grantable FROM (SELECT 'session_user' AS base UNION ALL SELECT 'current_user' WHERE session_user IS DISTINCT FROM current_user) src UNION ALL SELECT 'DIRECT_INHERIT', src.base, 'ALTER SYSTEM', has_parameter_privilege(CASE WHEN src.base = 'session_user' THEN session_user ELSE current_user END, 'lo_compat_privileges', 'ALTER SYSTEM'), COALESCE((SELECT bool_or(x.is_grantable) FROM aclexplode((SELECT paracl FROM pg_parameter_acl WHERE parname = 'lo_compat_privileges')) x WHERE x.privilege_type = 'ALTER SYSTEM' AND (x.grantee = (SELECT oid FROM pg_roles WHERE rolname = CASE WHEN src.base = 'session_user' THEN session_user ELSE current_user END) OR x.grantee IN (SELECT i.roleid FROM isetreach i WHERE i.base = src.base))), false) FROM (SELECT 'session_user' AS base UNION ALL SELECT 'current_user' WHERE session_user IS DISTINCT FROM current_user) src UNION ALL SELECT 'VIA_SET', s.base, 'SET', bool_or(has_parameter_privilege(r.rolname, 'lo_compat_privileges', 'SET')), COALESCE((SELECT bool_or(x.is_grantable) FROM aclexplode((SELECT paracl FROM pg_parameter_acl WHERE parname = 'lo_compat_privileges')) x WHERE x.privilege_type = 'SET' AND x.grantee IN (SELECT t.roleid FROM setreach t WHERE t.base = s.base)), false) FROM setreach s JOIN pg_roles r ON r.oid = s.roleid GROUP BY s.base UNION ALL SELECT 'VIA_SET', s.base, 'ALTER SYSTEM', bool_or(has_parameter_privilege(r.rolname, 'lo_compat_privileges', 'ALTER SYSTEM')), COALESCE((SELECT bool_or(x.is_grantable) FROM aclexplode((SELECT paracl FROM pg_parameter_acl WHERE parname = 'lo_compat_privileges')) x WHERE x.privilege_type = 'ALTER SYSTEM' AND x.grantee IN (SELECT t.roleid FROM setreach t WHERE t.base = s.base)), false) FROM setreach s JOIN pg_roles r ON r.oid = s.roleid GROUP BY s.base UNION ALL SELECT 'public', 'public', 'SET', has_parameter_privilege('public', 'lo_compat_privileges', 'SET'), COALESCE((SELECT bool_or(x.is_grantable) FROM aclexplode((SELECT paracl FROM pg_parameter_acl WHERE parname = 'lo_compat_privileges')) x WHERE x.privilege_type = 'SET' AND x.grantee = 0), false) UNION ALL SELECT 'public', 'public', 'ALTER SYSTEM', has_parameter_privilege('public', 'lo_compat_privileges', 'ALTER SYSTEM'), COALESCE((SELECT bool_or(x.is_grantable) FROM aclexplode((SELECT paracl FROM pg_parameter_acl WHERE parname = 'lo_compat_privileges')) x WHERE x.privilege_type = 'ALTER SYSTEM' AND x.grantee = 0), false) ORDER BY 1,2,3;
LO6 | SELECT 'session_user' AS as_role, l.oid AS loid, pg_get_userbyid(l.lomowner) AS owner FROM pg_largeobject_metadata l WHERE l.lomowner = (SELECT oid FROM pg_roles WHERE rolname = session_user) UNION ALL SELECT 'current_user', l.oid, pg_get_userbyid(l.lomowner) FROM pg_largeobject_metadata l WHERE l.lomowner = (SELECT oid FROM pg_roles WHERE rolname = current_user) AND session_user IS DISTINCT FROM current_user ORDER BY 1,2;
```

SHA-256 (recompute at P0؛ ارسال نمی‌شوند):
```
RQ 7200618e3f89c8fb8c6f8dbc187d1709fe056f6aadee9577cad1b02a1bb0476e
LORQ 84b425f0d31e2d69f77a42cf50910e2cd6e093489187470a01f1763b2f7bc12d
V1 0b35ed378958aa80a8aabcd9173713e9da98735e7040b672253c655629fda27b
V2 9ed67f8a685e17c236f1b908138a6e1b794bcf73b03a3866453699bdd2be9639
V3 096dc52b5e2605ac480911c9c0b7ddc73058e59e6c480c066a6b2651f1710780
V4a 4757f12753d4d033fb73a24544d8dac960cd1da26bfb4472bcf27cab327ee9a2
V4b 889e8c351664cfd1707424b8823c2c93e44d71a15340ae86c3f37d861d526d71
V4c 4774c2d298b8b60ea11849b2747a3591a0e4ee88f9359a39bbf28e718fac54ff
V4d 1aa15b2a52257b02ed339487d4770c860134888fbde4549aff41b5fc1f333eaa
V4e c97a0b16ae54f3cb5ecaf17a3c1091afc1577e7cb530db30d6d7fa487b53984f
V4f 3587c6530555168bf84158ca9d060ee4c81ed1fa960ad5eaea68c1666de1c2cb
V4g 0b0247814c72d13d312295a3b93aa3d5d08bb7d1e9073229cc1b952d6fd3e1ec
V4h 81e71be1a1cdbc86ece290099afa731d82270158c8100bebed3c1b2fe02bdbcc
V5 5bbd1c7b5c581c6c4f5819bba98e0d4ee8b35cc78c99129d0caf4c0b36866c62
V5m fb0c4659b860cf14530776438e9292a8fcdc7a0e6c1fdae89c276ac6d400b464
V5q 0115098fd16335706c7fdd6d077d7b36931981b4ccb688f5fc64b264b3b47155
V6a 976882cb17909fe66506fdf5e63fa68820956f57c27dbf79e3f18d718e910b22
V6b 8e353e4393328ae6c094698586a3cc6f3cc5c52f90c533f0fa1598338c21d8c1
V7 a2cd9038385ce9692d06e25491f457cd27adccef4eff0904d199b9edcc36d22c
V8 7b3a44714dff0b68e19f78f6c1755a843285193642c0dda535d544332a909408
V9a b892d751380886de8e8de1af894ff28ec2a6e76f97f2a6b01d56e004e96ff592
V9b c91e30da9ae7a53a61a64ea26eb0e1e16f1339c5bef416f85584fd6fef3eb135
V9c d2f358c9081c69f9c3010c6258c1d91a852dd15c995b6df414cced8a4e120dc4
V9d 3ccf2a54f7d7af4a811e7d87abbf98a23036df57a8b0f7bae8c762eb993cd35e
V9e 9e1ddbe1746074db4c3eeb5ab851e7d7cf791f042b168ba1a73a11a7df8ffd39
V10a 9436640746a2654727213ba62cce30e61d49c2a92bb9b6bbfa8021dac4c33458
V10b c328429df7b5ed1318d80745981ffc785ac75d304c45b0d63c552cd8f00519e3
V10c 81a2848ae536a431808814f5ef0373e669138911a782fd2d8626ae55371fb21a
LO1 a9e7c9aef4e0743ec746c80a5c899ac89f04324f2db21431029171a97504580d
LO2 600a47bfe4493b6cbb6c5b16951dea929adae97c0daee76ae13cbde1c5bf1f61
LO3 5b7234a3de5a588d0c670e4bec9d986f8cccc36c78f3851d95074495498fba68
LO4 d1522ae817a50924e8d6f69d35bb75f4d629e894570be310d07ae5dd6693bd72
LO5 333395bd0d2383f9a4b0ac4853e284b0aae0a0063b9182c5b7fc934cbb61c38c
LO6 4676e3c54ca31613098fee040e64b9c06a18af0e9fa84ed386731d9861aca40c
```

**پوشش الزامی (اثبات کامل — direct grants کافی نیست؛ هر عدم قطعیت ⇒ BLOCKED؛ هیچ claim «صفر row یافت شد» بدون ممیزی Reviewer معتبر نیست):** session_user و current_user (V1)؛ role attributes هر دو (V2)؛ **membership مستقیم و بازگشتیِ کامل** — V3 هر مسیر قابل‌دسترس را از هر دو پایه (session_user و current_user) تا نقطهٔ تغییر نقش طی می‌کند؛ **هیچ سقف عمقی وجود ندارد** (هیچ truncation بی‌صدا)؛ چرخه‌ها با `WHERE NOT m.roleid = ANY(p.path)` شکسته می‌شوند (کامل ولی متناهی؛ finite because roles are finite)؛ هر لبه `INHERIT`/`SET`/`admin_option` در مسیر رهگیری می‌شود: `via_inherit=true` ⇒ همهٔ لبه‌های مسیر INHERIT دارند؛ `set_path_only=true` ⇒ مسیر SET-only است (صریح گزارش می‌شود)؛ **`via_admin_edge_in_path=true` ⇒ صرفاً وجود `admin_option` در یکی از یال‌های مسیر** (هیچ اختیار مؤثری اثبات نمی‌کند)؛ **`via_admin_grant=true` ⇒ موتور PG16/17 برای GRANT/REVOKE آن نقش مقصد اجازه می‌دهد** (یال‌های prefix همه `inherit_option=true` + یال ورودی به مقصد `admin_option=true`؛ معادل `has_admin_privs_of_role()`؛ **یا کاربر منبع superuser باشد** — ستون صریح `src_is_superuser=true`)؛ **`via_admin_ddl=true` ⇒ شرط `is_admin_of_role()` برقرار است** (یال ورودی به مقصد `admin_option=true`؛ پیمایش all-edges؛ ALTER/DROP/RENAME به‌علاوه نیازمند `CREATEROLE` روی کاربر منبع؛ **یا کاربر منبع superuser باشد** — ستون صریح `src_is_superuser=true`)؛ هر نقش elevated از هر مسیر ⇒ BLOCKED مگر Owner صریحاً ثبت کرده باشد — ثبت هرگز به PASS تبدیل نمی‌شود. **privilegeهای PUBLIC روی روابط (V4a؛ شامل r/p/v/m/f)، sequences (V4b؛ مستقیماً `pg_class relacl` — هیچ View‌ای ندارد؛ **USAGE/SELECT/UPDATE هر سه پوشش داده می‌شوند** و `privilege_type` خام در خروجی ثبت می‌شود)، DML نوشتن (V4c)، توابع EXECUTE+SECURITY DEFINER (V4d)، schemas (V4e)، databases (V4f)، default ACLهای PUBLIC (V4g) و **سطح ستون (V4h — attacl با grantee=0)**. **رفتار NULL ACL و default ACL (binding — R7):** `relacl`/`attacl`/`proacl`/`nspacl`/`datacl`/`typacl` با مقدار NULL ⇒ **هیچ rowی از aclexplode بیرون نمی‌آید، اما NULL ACL «نبودِ PUBLIC privilege» نیست**؛ در این حالت فقط **built-in `acldefault()`** حاکم است: functions ⇒ **PUBLIC EXECUTE** (`acldefault('f', proowner)`)؛ **databases ⇒ PUBLIC CONNECT + TEMP** (`acldefault('d', datdba)`)؛ types ⇒ PUBLIC USAGE (`acldefault('T', typowner)`)؛ languages ⇒ PUBLIC USAGE؛ tables/sequences/schemas ⇒ بدون default عمومی. **V4d** (با `acl_source='builtin_default'` برای `proacl IS NULL`) و **V4f** (با `acl_source='builtin_default'` برای `datacl IS NULL`) این built-inها را صریحاً گزارش می‌کنند؛ **`pg_default_acl` (V4g) فقط برای اشیأ ساخته‌شدهٔ آینده اعمال می‌شود (CREATE-time)**؛ هرگز به اشیأ موجود با ACL NULL اعمال نمی‌شود؛ اشیأ موجود: حکم = `acldefault()`. تلفیق `relacl IS NULL` با نبودِ row V4g به‌معنای «بدون حق PUBLIC» **ممنوع** است؛ evidence باید مسیر acl_source را ثبت کند؛ ابهام یا ناتوانی در parse هر ACL ⇒ **BLOCKED** (هرگز PASS)؛ **هر مورد بدون تعریف/مبهم/خارج از دامنه ⇒ BLOCKED**. **effective DML/TRUNCATE هم برای current_user و هم PUBLIC** روی همهٔ نوع relation (V5 — **tables، partitioned tables، views، matviews، foreign tables**؛ هر flag true ⇒ not-read-only ⇒ BLOCKED؛ write-priv روی view هرچند غیر-updatable به‌صورت محافظه‌کارانه BLOCKED و دلیل در گزارش می‌آید؛ **V5m فقط PG17 (MAINTAIN؛ version-aware؛ در PG16 NOT_APPLICABLE صریح لازم است)**؛ **V5q: سطح ستون — effective INSERT/UPDATE برای current_user و PUBLIC؛ هر row ⇒ BLOCKED**؛ هر DDL effective: CREATE روی schema/database (V6a/V6b برای current_user و PUBLIC) ⇒ BLOCKED)؛ **sequence USAGE/SELECT/UPDATE هم current_user و هم PUBLIC** (V7)؛ **EXECUTE توابع + SECURITY DEFINER + `proconfig` (search_path و …) + ownership + pub_exec** (V8؛ هر SECURITY DEFINER اجراشدنی بدون پیش‌ثبت Owner ⇒ BLOCKED؛ `proconfig` غیر-NULL و بدون ثبت ⇒ BLOCKED)؛ **ownership اشیا** (V9a–V9d — برای **هر دو** session_user و current_user و با tag در ستون `as_role`؛ هر row ⇒ نقش read-only نیست ⇒ BLOCKED) و **V9e — ownership اشیاي هر نقش INHERIT- یا SET-reachable یا MIXED (پیشاوند SET + پسوند INHERIT)** (relation/schema/database/function/type/extension؛ هر row با هر `reach_class` ∈ {`INHERIT_ONLY`,`SET_ONLY`,`COMBINED`,`MIXED`} ⇒ مسیر owner-acquisition/owner-priv-effective ⇒ **BLOCKED** مگر ثبت نقش مرتبط توسط Owner)؛ **INHERIT_ONLY مسیر خودکار و بی‌نیاز به SET ROLE است و به‌طور خودکار رای می‌شود؛ MIXED صرفاً پس از `SET ROLE` قابل‌اعمال است**؛ خروجی ناقص/timeout/error ⇒ **BLOCKED**؛ **reachability effective privileges از طریق SET ROLE (SET خالص + MIXED)**: **V10a** (relations: هر نقش SET/MIXED-reachable با capability نوشتن — INSERT/UPDATE/DELETE/TRUNCATE؛ خروجی فقط اشیاي مجرم)، **V10b** (sequences: USAGE/SELECT/UPDATE) و **V10c** (functions: EXECUTE؛ `any_secdef_exec=true` پرچم قرمز صریح)؛ هر row در V10a/V10b/V10c ⇒ not-read-only-under-switching ⇒ BLOCKED مگر ثبت نقش‌های SET-reachable مرتبط توسط Owner (rolenameهای SET-reachable مستقیماً از V3 در دسترس‌اند)؛ **caps خروجی (binding):** V5q/V9e/V10a/V10b/V10c/LO1/LO2/LO3/LO4/LO5/LO6 هریک ≤50,000 row؛ تجاوز ⇒ session abort ⇒ **BLOCKED** (fail-closed)؛ همین cap برای تمام `reach_class`ها اعمال می‌شود؛ **admin-only edges** (SET-reachable نیستند) از V3 گزارش می‌شوند: سطرهای `via_admin_grant=true` (اختیار GRANT/REVOKE واقعی) یا `via_admin_ddl=true` (پیش‌شرط is_admin_of_role) باید صراحتاً ممیزی شوند؛ سطرهای فقط `via_admin_edge_in_path=true` بدون دو پرچم دیگر صرفاً «حضور admin در مسیر» است و باید به‌عنوان unusable-for-privileges ولی semantical flagged ثبت شوند؛ unreviewed ⇒ BLOCKED؛ **RQ در هر session لازم است؛ RQ وضعیت transaction_read_only را ثابت می‌کند نه هویت endpoint** — هویت destination فقط در G2 اثبات می‌شود.

**پوشش الزامی Large Object (R11؛ binding — کامل؛ هر عدم قطعیت ⇒ BLOCKED):** (۱) **LORQ در هر session (هم‌سنگ RQ):** `current_setting('lo_compat_privileges')` باید `off` برگردد؛ `on` ⇒ نقش اثباتاً read-only نیست ⇒ **BLOCKED** (مگر ثبت صریح Owner پیش از جلسه)؛ LORQ هویت endpoint را اثبات نمی‌کند؛ (۲) **ارزیابی PUBLIC / نقش مستقیم / INHERIT / SET-reachable به‌تفکیک:** **LO1** PUBLIC (`aclexplode(lomacl)` با `grantee = 0`؛ `acl_source='stored_acl'` در برابر `builtin_default`؛ built-in `acldefault('L', owner)` هیچ حق PUBLICی نمی‌دهد؛ **`lomacl IS NULL` ⇒ فقط owner با SELECT+UPDATE — هرگز «نبودِ دسترسی owner» یا «وجود PUBLIC» نتیجه نمی‌شود**)؛ **LO2** مستقیم برای هر دو پایه (ستون `src_is_superuser`؛ superuser ⇒ همهٔ LOها عملاً دسترسی‌پذیرند و ردیف synthetic `ALL (superuser bypass)` تولید می‌شود)؛ **LO3** INHERIT-reachable (بازگشتی؛ هر یال مسیر باید `inherit_option=true` داشته باشد؛ ستون‌های `grantor`/`is_grantable` اضافه شد) — اجرای privilege بدون SET ROLE؛ **LO4** SET-reachable اعم از SET خالص و MIXED (SET-prefix + INHERIT-suffix) (بازگشتی؛ پیشاوند همهٔ یال‌ها `set_option=true` و پسوند `inherit_option=true`؛ طبقه‌بندی per-role: `SET_ONLY`/`COMBINED`/`MIXED`) — این privilegeها صرفاً پس از `SET ROLE` قابل مصرف‌اند (الگوی V10a/V10b/V10c)؛ همه با `COALESCE(lomacl, acldefault('L', lomowner))` ارزیابی می‌شوند؛ همهٔ LO1..LO4 ستون‌های کامل `aclexplode` یعنی `grantor` و `is_grantable` (و در LO4 `reach_class`) را گزارش می‌کنند؛ (۳) **ownership Large Object از هر دو مسیر:** مستقیم برای هر دو پایه (**LO6** با tag `as_role`) و membership-reachable (**V9e**؛ دامنهٔ هفتم `largeobject`؛ `obj='lo:' || oid`؛ `reach_class ∈ {INHERIT_ONLY, SET_ONLY, COMBINED, MIXED}`)؛ هر row ⇒ نقش read-only نیست ⇒ **BLOCKED** مگر ثبت نقش مرتبط توسط Owner (همان قرارداد V9a–V9d/V9e)؛ (۴) **`lo_compat_privileges` — قابلیت تغییر:** **LO5** سه طبقهٔ مجزا را گزارش می‌کند — `DIRECT_INHERIT` (تابع موتور `has_parameter_privilege`: direct + INHERIT-chain؛ برای `SET` و `ALTER SYSTEM`)، `VIA_SET` (پیمایش بازگشتی یال‌های SET از هر دو پایه؛ ارزیابی `has_parameter_privilege` برای نقش‌های SET-reachable؛ **این طبقه هرگز در DIRECT_INHERIT ادغام نمی‌شود** و موتور نیز آن را در تابع داخلی لحاظ نمی‌کند) و `public`؛ `effective=true` در هر طبقه ⇒ امکان خاموش/روشن‌کردن flag ⇒ بی‌اثرشدن هر اثبات read-only ⇒ **BLOCKED** مگر ثبت Owner؛ ستون **`is_grantable`** (R12) قابلیت re-grant `SET`/`ALTER SYSTEM` روی `lo_compat_privileges` را صریحاً از روی `pg_parameter_acl` + `aclexplode` (closure نقش‌های DIRECT_INHERIT و VIA_SET) گزارش می‌کند — `true` ⇒ نقش می‌تواند به دیگری grant کند ⇒ **NOT read-only ⇒ BLOCKED** (claim no read-only PASS until resolved؛ PUBLIC هرگز `true` ندارد — grant option به PUBLIC رد می‌شود)؛ (۵) **PG16/17: `has_largeobject_privilege` صراحتاً ممنوع است (فقط PG18)** — این بسته کاملاً بر کاتالوگ‌های `pg_largeobject_metadata`، `aclexplode`، `acldefault('L', …)` و `pg_parameter_acl` بنا شده است؛ (۶) **هر session اول RQ و LORQ می‌خورد؛ هر نتیجهٔ ناقص/timeout/error در LO1..LO6 یا V9e(largeobject) ⇒ session abort ⇒ BLOCKED (هرگز PASS)؛ هر مورد بدون تعریف/مبهم/خارج از دامنه ⇒ BLOCKED؛ هیچ PASS بدون verdict مستقل و تصمیم Owner صادر نمی‌شود.**

**گروه B — Production comparison queries (برای G6/G7/P8 — صرفاً با مجوز صریح Owner دقیقاً برای همین مجموعه؛ تا آن زمان همه BLOCKED/DEFER هستند؛ هرگز PASS نیستند).**

**قرارداد جایگزینی پارامترها (binding؛ بدون این قرارداد این کوئری‌ها اجرا نمی‌شوند):**
1. **نشانگر شناسه (identifier placeholders):** در متن کوئری‌ها هرگز شناسهٔ خام نمی‌آید؛ شناسه‌ها **مجزا**‌اند: `⟦SCH:schema⟧` (schema) و `⟦TBL:table⟧` (table بدون qualification) و `⟦COL:pk⟧` (نام ستون PK/بکت). runner باید پیش از اجرا: (الف) هر یک از سه شناسه را **مجزا** با regex سخت `^[a-z_][a-z0-9_]{0,62}$` تطبیق دهد یا در allowlist ثبت‌شدهٔ Owner (فایل هش‌شده) باشد؛ (ب) هرکدام را با **identifier quoting صحیح** جایگزین کند: double-quote و هر `"` داخلی دوبرابر (هرچند با allowlist غیرقابل رخداد)؛ (پ) جفت schema/table همواره به‌صورت `"schema"."table"` تولید می‌شود — هرگز رشتهٔ مشترک خام concat نمی‌شود؛ (ت) `⟦COL:pk⟧` نیز همواره به‌صورت شناسهٔ double-quote‌شدهٔ امن جایگزین می‌گردد. **کاربر هرگز شناسهٔ user-controlled بدون این لایه به SQL راه نمی‌یابد.** هر عدم تطابق ⇒ session abort + FAIL.
2. **literalها فقط با quoting صحیح psql:** مقادیر (مانند `:'lo'`, `:'hi'`, `:'schema'`, `:'b0'`, `:'b1'`) از psql `:'var'` استفاده می‌کنند (quoted literal — درست است)؛ **هرگز برای شناسه از psql interpolation استفاده نمی‌شود** (psql syntax برای quoted literal است نه identifier)؛ **هیچ جای دیگری با psql substitution حلقه‌ای نمی‌شود**.
3. **resolved statement ثبت و هش می‌شود** (sha256 متن نهایی پس از جایگزینی) و در evidence + manifest می‌رود؛ عدم تطابق نشانگرها با allowlist ⇒ FAIL.
4. **مقایسهٔ قطعه‌ای deterministic و مبتنی بر SHA-256 (runner-side):** هر chunk (≤10,000 ردیف؛ کل ≤1,000,000؛ ≤2,000 batch) با یک `SELECT` بازه‌ای بر اساس PK خوانده می‌شود؛ runner هر ردیف را به `row_to_json(t)::text` (PostgreSQL **16/17 فقط**، همان server major برای مقایسهٔ Drill↔Prod — در غیر این صورت DEFER) تبدیل؛ خطوط با LF جدا؛ **SHA-256 روی بایت‌های stream** حساب می‌شود و فهرست hashها مقایسه می‌شود؛ **هیچ MD5 و هیچ `::text` روی کل ردیف‌های string_agg استفاده نمی‌شود**؛ server major ناسازگار ⇒ DEFER (هرگز PASS).
5. **خروجی normalization:** متن ORDER BY قطعی؛ runner خطوط انتهایی را normalize (LF) می‌کند؛ sha256 در evidence ثبت می‌شود.

```
C1a | SELECT n.nspname, c.relname, c.relkind, COALESCE(c.relacl::text, '<NULL>') AS acl FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = :'schema' ORDER BY n.nspname, c.relname;
C1b | SELECT n.nspname, c.relname, a.attnum, a.attname, COALESCE(a.attacl::text, '<NULL>') AS acl FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = :'schema' AND a.attacl IS NOT NULL AND NOT a.attisdropped ORDER BY n.nspname, c.relname, a.attnum;
C1c | SELECT n.nspname, p.proname, p.pronargs, COALESCE(p.proacl::text, '<NULL>') AS acl FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = :'schema' AND p.proacl IS NOT NULL ORDER BY n.nspname, p.proname, p.pronargs;
C1d | SELECT n.nspname, COALESCE(n.nspacl::text, '<NULL>') AS acl FROM pg_namespace n WHERE n.nspname = :'schema';
C1e | SELECT pg_get_userbyid(d.defaclrole) AS role, d.defaclobjtype AS objtype, COALESCE(d.defaclnamespace::regnamespace::text, '<global>') AS namespace, COALESCE(d.defaclacl::text, '<NULL>') AS acl FROM pg_default_acl d WHERE d.defaclnamespace = 0 OR d.defaclnamespace::regnamespace::text = :'schema' ORDER BY 1,2,3;
C1f | SELECT n.nspname, t.typname, COALESCE(t.typacl::text, '<NULL>') AS acl FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace WHERE n.nspname = :'schema' AND t.typacl IS NOT NULL ORDER BY n.nspname, t.typname;
C1g | SELECT n.nspname, c.relname, c.relkind, c.relrowsecurity, c.relforcerowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind IN ('r','p') AND n.nspname = :'schema' ORDER BY n.nspname, c.relname;
C1h | SELECT n.nspname, c.relname, p.polname, p.polcmd, pg_get_expr(p.polqual, p.polrelid) AS qual, pg_get_expr(p.polwithcheck, p.polrelid) AS with_check, ARRAY(SELECT rolname FROM pg_roles WHERE oid = ANY(p.polroles)) AS roles FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = :'schema' ORDER BY n.nspname, c.relname, p.polname;
C1i | SELECT n.nspname, c.relname, t.tgname, t.tgenabled, pg_get_triggerdef(t.oid) AS def FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace WHERE NOT t.tgisinternal AND n.nspname = :'schema' ORDER BY n.nspname, c.relname, t.tgname;
C1j | SELECT n.nspname, COALESCE(c.relname, '<domain:' || t.typname || '>') AS obj, con.conname, con.contype, pg_get_constraintdef(con.oid) AS def FROM pg_constraint con LEFT JOIN pg_class c ON c.oid = con.conrelid LEFT JOIN pg_type t ON t.oid = con.contypid JOIN pg_namespace n ON n.oid = con.connamespace WHERE n.nspname = :'schema' ORDER BY 1,2,3;
C1k | SELECT schemaname AS schema, tablename AS table_name, indexname, indexdef FROM pg_indexes WHERE schemaname = :'schema' ORDER BY 1,2,3;
C1l | SELECT n.nspname, c.relname, c.relkind, pg_get_viewdef(c.oid, true) AS def FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind IN ('v','m') AND n.nspname = :'schema' ORDER BY 1,2;
C1m 52a47efdc841c4c10b250ebfdbc87792850e364dc4bad0bfc98851ecd18d9a33
C1n 2f1062e04fcdacfaa60972e0571c59697d86f7b8e27917ff870e8c41ded1f85b
C1m | SELECT m.oid AS loid, pg_get_userbyid(m.lomowner) AS owner, COALESCE(m.lomacl::text, '<NULL>') AS acl FROM pg_largeobject_metadata m ORDER BY m.oid;
C1n | SELECT pg_get_userbyid(m.lomowner) AS owner, count(*) AS lo_count FROM pg_largeobject_metadata m GROUP BY 1 ORDER BY 1;
C2a | SELECT min(⟦COL:pk⟧) AS lo, max(⟦COL:pk⟧) AS hi, count(*) FROM ⟦SCH:schema⟧.⟦TBL:table⟧;
C2b | SELECT row_to_json(t)::text FROM (SELECT * FROM ⟦SCH:schema⟧.⟦TBL:table⟧ WHERE ⟦COL:pk⟧ BETWEEN :'lo' AND :'hi' ORDER BY ⟦COL:pk⟧) t;
C3a | SELECT count(*) FILTER (WHERE ⟦COL:pk⟧ < :'b0') AS bucket_0, count(*) FILTER (WHERE ⟦COL:pk⟧ >= :'b0' AND ⟦COL:pk⟧ < :'b1') AS bucket_1, count(*) AS total FROM ⟦SCH:schema⟧.⟦TBL:table⟧;
C4a | SELECT name, setting FROM pg_settings WHERE name IN ('server_version','server_encoding','lc_collate','lc_ctype','timezone','max_connections','shared_buffers','wal_level','data_checksums','max_wal_size','synchronous_commit') ORDER BY name;
C4b | SELECT extname, extversion FROM pg_extension ORDER BY extname;
C4c | SELECT rolname, rolsuper, rolbypassrls, rolcreatedb, rolcreaterole, rolreplication, rolcanlogin FROM pg_roles ORDER BY rolname;
C4d | SELECT n.nspname, p.proname, p.pronargs, p.prosecdef, p.proconfig, pg_get_userbyid(p.proowner) AS owner, has_function_privilege('public', p.oid, 'EXECUTE') AS pub_exec FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname NOT IN ('pg_catalog','information_schema') ORDER BY 1,2,3;
C4e | SELECT datname, pg_encoding_to_char(encoding) AS enc, datcollate, datctype, pg_get_userbyid(datdba) AS db_owner FROM pg_database WHERE datname = current_database();
C4g | SELECT ro.rolname AS member, rn.rolname AS role, m.admin_option, m.inherit_option, m.set_option FROM pg_auth_members m JOIN pg_roles ro ON ro.oid = m.member JOIN pg_roles rn ON rn.oid = m.roleid ORDER BY 1,2;
C4h | SELECT n.nspname, c.relname, pg_get_expr(c.relpartbound, c.oid) AS bound FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relispartition AND n.nspname = :'schema' ORDER BY 1,2;
C4i 5042691e87cc6fae423e9dbb42aabe269d75ae34ff688f57b2a83a2314843407
C4j 6738d1905be5a947a30856acf11e0dc1886891e48113182e844b733320bd891c
C4i | SELECT name, setting, context, pending_restart FROM pg_settings WHERE name = 'lo_compat_privileges';
C4j | SELECT parname, COALESCE(paracl::text, '<NULL>') AS acl FROM pg_parameter_acl WHERE parname = 'lo_compat_privileges';
```

SHA-256 (recompute at P0؛ ارسال نمی‌شوند):
```
C1a 8032962ae5127655b8d40512c930cbbd51690aea0cd89933a978e75d9b7c07a4
C1b 842b9735f0aa556faf044c20119d09de9ae78e14c20883f86f85efdfb638ed00
C1c 340f2e244a58e97f287e6908dbc65552d69465fdc1bdc4262072f760a4372e65
C1d 2cec3c54c00b167f24cc8233e1108d7e6d2a6d66b5614eba30ccddba572cc157
C1e 3c60be753f3c26769ba02d3474fa0b41425021da4fbffe4dd4346063c85b93da
C1f 25f99f6e53e1eee6509c724413c1f03ed4e546978366da1cb9bcf03bdc6c7aee
C1g 13b73a1348b698a9fde04ad7405c8f2fb6114b658d0ddb7f5b53c23328f42494
C1h 63df4e9bc974c5d610fab0acd945a3bc3af220ca678eb890d685e1f30575dc36
C1i 7141102d27c99f941b6b2c84671d9a85d95a9c4ca07897d7e442d94e5ac624f5
C1j 1402882e9a0a069871aee9d74e2c1b3330210e245a41c8883480ae4d60b34580
C1k 8959e6bf4ca8782f709de7e3fca3ce342358a79f4ad478675ba99032de1f92d2
C1l 86d70363f59786edb6cf358be8f2ef4d5e260b1aedd4881dd9d1d187f8d2d927
C2a 785105acf70bc97d52b667547118cc4b0fa5364959e6ce50fad470a2dbc92123
C2b 6ece0368edda5f581dfc07338d3968024fcfec5c1bd843b18883deb96baccccd
C3a 1e44dc406c96a78e1b1d73ca27876e7ec778ddad0ada5221b10bac3f42f34f97
C4a 18acddd5b4127a66764a3d824be57c43677f0a6f1da15bfbe8169fdfccfe25e6
C4b d6a13d00cbb0605127c18ceaf45f3e6c9bc58d7326428e418b92151ba2ad40ba
C4c 395d3aa238afc5517163b3712a184e977615e42ecd07f7fc8ca129958c910a1b
C4d 93bfb95d05083e470f5da8db9f6f7cf0f2e5fb8f0720f95cc394c763a11bd0c9
C4e a2bc16621931b75430fdcafe5193255ca33733e5b7417b48477412715853bb2a
C4g 77428ac318c06c8849ec0bcfcd8b75ade2a7598639517896c22252f999a9be01
C4h acb51143cb40f5542b1a791824ee2289ac1b2c1de65079b427a35402482d0ab6
```

| شناسه | parameter schema | allowed tables/schemas | max rows/batch | timeout | output hashing | data minimization | expected result | failure behavior |
|---|---|---|---|---|---|---|---|---|
| C1a | `:'schema'` ∈ Owner allowlist (یک schema در هر اجرا) | فقط schemas ثبت‌شده | ≤1,000,000 rows؛ abort بالاتر | 30s | sha256(normalized ordered text) در runner | فقط ACL text | Drill≡Prod یا diff == pre-approved allowlist | error/timeout ⇒ FAIL(FAIL-DRIFT) اگر مجوز valid بود؛ وگرنه DEFER؛ session terminated |
| C1b | idem | idem | idem | 30s | idem | idem | idem | idem |
| C1c | idem | idem | idem | 30s | idem | idem | idem | idem |
| C1d | idem | idem | idem | 30s | idem | idem | idem | idem |
| C1e | idem | idem | idem | 30s | idem | idem | idem | idem |
| C1f | idem | idem | idem | 30s | idem | idem | idem | idem |
| C1g | idem | idem | ≤100,000 | 30s | idem | فقط row-security flags | idem | idem |
| C1h | idem | idem | ≤100,000 | 30s | idem | فقط policy text/roles | idem | idem |
| C1i | idem | idem | ≤100,000 | 30s | idem | فقط trigger defs | idem | idem |
| C1j | idem | idem | ≤100,000 | 30s | idem | فقط constraint defs | idem | idem |
| C1k | idem | idem | ≤100,000 | 30s | idem | فقط index defs | idem | idem |
| C1l | idem | idem | ≤50,000 | 30s | idem | فقط view/matview defs | idem | idem |
| C1m | بدون پارامتر (cluster-global؛ خارج از allowlist schemaها) | — | ≤50,000 ردیف | 30s | sha256 | فقط loid/owner/acl متن | برابر snapshot ذخیره‌شده (Drill≡Prod) | diff ⇒ FAIL |
| C1n | بدون پارامتر (cluster-global) | — | ≤50,000 ردیف | 30s | sha256 | فقط owner + count | برابر | diff ⇒ FAIL |
| C2a | `⟦SCH:schema⟧`,`⟦TBL:table⟧`,`⟦COL:pk⟧` هرکدام مجزا از allowlist (identifier quoting توسط runner) | فقط tables ثبت‌شده | ۱ ردیف | 30s | sha256 | فقط bounds+count | chunk size ≤10,000 یا repartition | error ⇒ FAIL/DEFER |
| C2b | `:'lo'`,`:'hi'` literal + `⟦SCH:schema⟧`,`⟦TBL:table⟧`,`⟦COL:pk⟧` از allowlist | idem | chunk ≤10,000؛ کل ≤1,000,000؛ ≤2,000 batch | 60s هر chunk | **sha256 دقیقاً روی stream طبیعی‌شدهٔ ردیف‌ها (LF) در runner** | فقط row text طبیعی‌شده؛ بدون ورودی فرم خام لاگ | فهرست hashها برابر ⇒ ۰ diff | mismatch ⇒ FAIL (data drift)؛ license غایب ⇒ DEFER؛ server major ناسازگار ⇒ DEFER؛ overflow/timeout ⇒ DEFER |
| C3a | `:'b0'`,`:'b1'` literal + `⟦SCH:schema⟧`,`⟦TBL:table⟧`,`⟦COL:pk⟧` از allowlist؛ bucket profile هش‌شدهٔ Owner | idem | ۱ ردیف | 30s | sha256 | aggregate فقط | برابر Prod | profile غایب ⇒ DEFER (هرگز PASS)؛ mismatch ⇒ FAIL |
| C4a | بدون پارامتر | — | ≤64 ردیف | 30s | sha256 | فقط name/setting | server major برابر؛ diff ⇒ ثبت/تحلیل | diff ⇒ FAIL |
| C4b | بدون پارامتر | — | ≤500 ردیف | 30s | sha256 | فقط name/version | برابر | diff ⇒ FAIL |
| C4c | بدون پارامتر | — | ≤500 ردیف | 30s | sha256 | فقط specs | برابر | diff ⇒ FAIL |
| C4d | بدون پارامتر | — | ≤50,000 ردیف | 30s | sha256 | prosecdef/proconfig/owner/pub_exec | برابر | diff ⇒ FAIL |
| C4e | بدون پارامتر | — | ۱ ردیف | 30s | sha256 | فقط identity/encoding | برابر | diff ⇒ FAIL |
| C4g | بدون پارامتر | — | ≤100,000 ردیف | 30s | sha256 | فقط membership graph | برابر | diff ⇒ FAIL |
| C4h | `:'schema'` ∈ allowlist | idem | ≤100,000 ردیف | 30s | sha256 | فقط partition bounds | برابر | diff ⇒ FAIL |
| C4i | بدون پارامتر | — | ۱ ردیف | 30s | sha256 | فقط name/setting/context | Drill≡Prod (هر دو باید off بوده یا diff ثبت شود) | diff ⇒ FAIL |
| C4j | بدون پارامتر | — | ≤10 ردیف | 30s | sha256 | فقط پارامتر lo_compat_privileges | برابر | diff ⇒ FAIL |

**قواعد گروه B (binding):** scope فقط طبق مجوز Owner (endpoint + schema list + table list + bucket profile + expiry/UTC window + server major)؛ **Production comparisons به طور پیش‌فرض BLOCKED‌اند**؛ مجوز رد ⇒ G6/G7/P8 **DEFER** — هیچ PASS اختراعی؛ **هیچ write query هرگز**؛ هر error/timeout/mismatch/overflow ⇒ session بسته می‌شود؛ **هیچ retry خودکار**؛ evidence = normalized output + sha256 + resolved statement hash؛ **C2 معتبر فقط وقتی server major هر دو طرف برابر ۱۶ یا ۱۷ است** (در غیر این صورت DEFER)؛ مقایسهٔ قطعه‌ای بر اساس **SHA-256 روی row_to_json(t)::text naturalized (LF) در runner** انجام می‌شود (نه MD5، نه string_agg(::text))؛ bucket profile (C3a) بدون فایل ثبت‌شدهٔ Owner ساخته نمی‌شود؛ **RLS/policy/trigger/constraint/index/view/SECDEF/membership/partition/LargeObject/parameter-ACL coverage (C1g–C1n, C4d, C4g–C4j) برای اثبات ادعاهای Gate 6 و Gate 7 الزامی است**؛ `server_version` Drill/Prod باید با C4a هم‌راستا ثبت شود تا مقایسه معتبر باشد.

**مجوزهای Prod در این بسته ثبت نشده‌اند.** بدون آن: هیچ session Prod باز نمی‌شود.

### ۰-ج/۲-bis) Expected-Result Test Cases — Default PUBLIC ACLs و V9e (binding؛ specification — تا R9 اجرا نمی‌شد؛ از R9 روی کلاستر ایزولهٔ محلی اجرا و خروجی در `verification-runtime-pg16.txt` / `-pg17.txt` ثبت شده)

**XR-DEF-1 (database NULL datacl):** هر database با `datacl IS NULL` (رفتار built-in) ⇒ V4f دقیقاً **دو** ردیف `acl_source='builtin_default'` با `privilege_type` ∈ {CONNECT, TEMP} می‌دهد؛ کمتر/بیشتر ⇒ موتور خراب است ⇒ **BLOCKED**.
**XR-DEF-2 (database stored default):** database با `datacl` ذخیره‌شدهٔ معادل default (مثل `{=Tc/owner}`) ⇒ V4f فقط ردیف‌های `acl_source='stored_acl'` با CONNECT/TEMP می‌دهد؛ ردیف builtin_default ممنوع است (شرط `d.datacl IS NULL` نادرست نتیجه می‌دهد) ⇒ در غیر این صورت **FAIL**.
**XR-DEF-3 (function NULL proacl):** برای هر تابع با `proacl IS NULL` ⇒ V4d یک ردیف `acl_source='builtin_default'` با `has_function_privilege('public', oid, 'EXECUTE')=true` می‌دهد؛ نبودن ردیف ⇒ **BLOCKED**.
**XR-DEF-4 (function stored proacl شامل PUBLIC EXECUTE):** تابع با proacl صریح که EXECUTE به PUBLIC می‌دهد ⇒ V4d ردیف `stored_acl` می‌دهد؛ proacl صریح که EXECUTE را از PUBLIC **revoke** کند ⇒ V4d ردیف نمی‌دهد (حق ندارد)؛ نوع اشتباه ⇒ **FAIL**.
**XR-DEF-5 (pg_default_acl CREATE-time):** ورودی `pg_default_acl` با grantee=0 برای objtype=f ⇒ V4g آن را با owner/nsp/privileges نشان می‌دهد؛ **اشیأ موجود با proacl NULL تحت‌تأثیر قرار نمی‌گیرند** (حکم = acldefault())؛ evidence باید صریح بنویسد که V4g قواعد CREATE-time را نشان می‌دهد نه وضعیت اشیأ موجود را؛ خلط این دو ⇒ **FAIL**.
**XR-DEF-6 (type NULL typacl):** هر type با `typacl IS NULL` ⇒ PUBLIC حق USAGE (built-in `acldefault('T', typowner)`)؛ چون هیچ query لازم به اثبات این مورد را exhaustively نمی‌پوشاند، **هر ادعای «بدون privilege» روی types بدون بررسی این قاعده ⇒ BLOCKED** (typacl ذخیره‌شدهٔ NOT NULL را C1f پوشش می‌دهد).
**XR-DEF-7 (تفسیر ممنوع):** هر گزارشی که `*acl IS NULL` را به‌معنای «هیچ PUBLIC privilege ندارد» بخواند ⇒ **FAIL** (نقض binding).
**XR-DEF-8 (mismatch built-in):** اگر سرور برای `acldefault('d', datdba)`/`acldefault('f', proowner)` چیزی خارج از CONNECT+TEMP/EXECUTE برگرداند ⇒ authoritative نیست ⇒ **BLOCKED** (هرگز PASS).

**XR-OWN-1 (INHERIT-only):** fixture مشابه NEG-OWN-7 ⇒ V9e ردیف با `reach_class='INHERIT_ONLY'`؛ فقدان آن ⇒ **FAIL**.
**XR-OWN-2 (SET-only):** fixture مشابه NEG-OWN-5 ⇒ V9e ردیف با `reach_class='SET_ONLY'`؛ فقدان آن ⇒ **FAIL**.
**XR-OWN-3 (COMBINED):** fixture مشابه NEG-OWN-8 ⇒ V9e ردیف با `reach_class='COMBINED'`؛ اگر یکی از دو ناحیهٔ مسیر از دست برود ⇒ **FAIL**.

**قواعد کلی XRها:** همهٔ caseها فقط روی Drill دورریختنی اجرایی‌اند؛ **هیچ caseای در این delivery اجرا نشده**؛ caseها کالیبراسیون موتور و Reviewer هستند و هرگز «PASS» خودکار صادر نمی‌کنند؛ هر عدم‌انطباق ⇒ **BLOCKED**.

---

### ۰-ج/۳) Negative Test Specification — Nested Owner-Role Membership (binding برای هر fixture آینده در Drill؛ fixtureهای وارث این قرارداد در R9 روی کلاستر دورریختنی محلی اجرا شدند — خروجی در evidence)

هر fixture برای آزمایش موتورهای ownership-verification (V9a–V9e) **باید** شامل حداقل این سناریوها باشد؛ اثبات عدم‌تشخیص = FAIL fixture (موتور خراب است)، نه PASS.

**fixture `NEG-OWN-1` (nested SET-reachable ownership):** نقش‌های `nt_own_a` (owner) → `nt_own_b` (member of a؛ SET true) → `nt_own_c` (member of b؛ SET true)؛ شیء (جدول) متعلق به `nt_own_a`؛ سشن با `nt_own_c`.
- **انتظار:** V3 مسیر `session_user → b → a` را با `via_set=true` نشان می‌دهد؛ **V9e باید شیء را با `owner_role=nt_own_a` و `base=session_user` برگرداند**؛ V9e خالی ⇒ **fixture FAIL (مالکِ قابل‌دسترس تشخیص داده نشد)**.

**fixture `NEG-OWN-2` (INHERIT-only ownership؛ بدون SET ROLE):** همان زنجیره اما همهٔ یال‌ها `set_option=false, inherit_option=true`.
- **انتظار:** **V9e باید شیء را با `reach_class='INHERIT_ONLY'` برگرداند** (مسیر خودکار؛ نیازی به SET ROLE ندارد)؛ **V3 باید مسیر را با `set_path_only=false` و `via_inherit=true` نشان دهد**؛ خالی بودن V9e ⇒ **FAIL**.

**fixture `NEG-OWN-3` (admin_option خاردار):** `nt_own_x` با ADMIN OPTION نسبت به `nt_own_y` (owner) اما `set_option=false`.
- **انتظار:** V3 این مسیر را با `via_admin_grant=true` (اگر یال ورودی به مقصد `admin_option=true` و prefix همه inheritable باشد) و/یا `via_admin_edge_in_path=true` ثبت می‌کند؛ `via_inherit=false` و `set_path_only=false`؛ **V9e نباید هیچ ردیفی با `reach_class` ∈ {`SET_ONLY`,`COMBINED`} برگرداند** (یال‌های SET وجود ندارد)؛ اگر یال‌ها `inherit_option=true` باشند، ردیف `INHERIT_ONLY` **باید** برگردد (آن مسیر معتبر است و مالکیت را مؤثر می‌کند)؛ اگر `inherit_option=false` هم باشد، هیچ ردیف مالکیتی نباید برگردد؛ **گزارش باید این مسیر را صریحاً «admin-present / not SET-reachable» علامت بزند و اختیار مؤثر را فقط از `via_admin_grant`/`via_admin_ddl` بخواند**؛ بدون این علامت‌گذاری ⇒ **FAIL**.

**fixture `NEG-OWN-4` (mixed cycle):** چرخهٔ membership بین `nt_cyc_1 ↔ nt_cyc_2` + یک شیء متعلق به `nt_cyc_2`.
- **انتظار:** V3/V9e بدون حلقهٔ بی‌نهایت کامل می‌شوند (path-based cycle breaking)؛ شیء تشخیص داده می‌شود؛ اگر query خطای infinite recursion بدهد یا خروجی ناقص باشد ⇒ **FAIL** (نتیجهٔ ناتمام ⇒ BLOCKED در اجرای واقعی).

**fixture `NEG-OWN-5` (extension/type ownership؛ SET-path خالص):** extension متعلق به `nt_own_a`؛ سشن `nt_own_c`؛ زنجیرهٔ `c → b → a` با `set_option=true, inherit_option=false`.
- **انتظار:** V9e با `domain='extension'` ردیف **`reach_class='SET_ONLY'`** برمی‌گرداند؛ خالی ⇒ **FAIL**.

**fixture `NEG-OWN-7` (INHERIT-only بدون SET ROLE — مسیر خودکار):** `nt_own_p` مالک تابع است؛ `nt_own_c → nt_own_p` با `inherit_option=true, set_option=false`.
- **انتظار:** V9e ردیف با `domain='function'` و **`reach_class='INHERIT_ONLY'`** برمی‌گرداند؛ V3 مسیر را با `via_inherit=true` و `set_path_only=false` نشان می‌دهد؛ خالی ⇒ **FAIL**.

**fixture `NEG-OWN-8` (COMBINED: دو مسیر مجزا به همان نقش مالک):** `nt_own_c` دو عضویت دارد: (الف) `nt_own_c → nt_own_b` با `inherit_option=true, set_option=false` و `nt_own_b → nt_own_a` با `inherit_option=true`؛ و (ب) عضویت مستقیم `nt_own_c → nt_own_a` با `set_option=true, inherit_option=false`؛ شیء متعلق به `nt_own_a`.
- **انتظار:** `has_inherit=true` (مسیر الف) و `has_set=true` (مسیر ب) ⇒ V9e ردیف با **`reach_class='COMBINED'`** برمی‌گرداند؛ اگر موتور یکی از دو مسیر را گم کند ⇒ **FAIL**.

**fixture `NEG-OWN-9` (بدون INHERIT و بدون SET):** `nt_own_c → nt_own_a` با `inherit_option=false, set_option=false`؛ شیء متعلق به `nt_own_a`.
- **انتظار:** هیچ‌یک مسیر مؤثری برقرار نیست؛ **V9e هیچ ردیفی برای این مالک برنمی‌گرداند**؛ V3 نیز roleid=nt_own_a را به عنوان SET/INHERIT-reachable گزارش نمی‌کند (یال در membership recursive شرکت نمی‌کند چون هر دو مسیر غیرفعال‌اند — گزارش باید این را صریح نشان دهد)؛ هر ردیف جعلی ⇒ **FAIL**؛ query باید کامل شود؛ نتیجهٔ ناتمام/timeout ⇒ **BLOCKED**.

**fixture `NEG-OWN-6` (current_user ≠ session_user):** `SET ROLE nt_own_b` صریح پس از اتصال؛ جدول متعلق به `nt_own_a`.
- **انتظار:** V9d/V9a ستون `as_role='current_user'` ردیف مالکیت را نشان می‌دهد (یا V9e با base=`current_user`)؛ خالی ⇒ **FAIL**.

**قواعد کلی fixtureها:** اجرا **فقط** روی Drill دورریختنی؛ **هیچ fixtureای در این delivery اجرا نشد**؛ هر fixture باید در evidence آیندهٔ Drill با خروجی کامل ثبت شود؛ هیچ fixture result نمی‌تواند به‌عنوان «PASS gate» تفسیر شود — fixtureها کالیبراسیون موتورند.

---

### ۰-د) HOST PATH ISOLATION & ANCESTOR POLICY (binding؛ اکنون شامل credentials)

**مشاهدۀ verified در BASELINE_VERIFICATION.md: `/home/user` mode 0777، بدون sticky، مالک uid 1000.** این یعنی **هر کاربر محلی می‌تواند هر entry در `/home/user` را rename/unlink کند** (naming substitution)؛ بنابراین هیچ فایلی صرفاً به خاطر «مالک EUID من + sha256 درست» trusted نیست.

الزامات Gate 1 (اجباری):
1. **ancestor verification — فهرست کاملِ مسیرها:** مالکیت (chown/uid) و mode و canonical path (realpath واقعی، نه رشتهٔ خام) و مقاومت در برابر replacement برای **همهٔ** موارد زیر بررسی و در evidence ثبت می‌شود:
   (الف) installation root اجرای Gate (ریشهٔ `gate/` و باینری‌ها)؛
   (ب) evidence directory؛
   (ج) `YK_TAINT_REGISTRY`؛
   (د) Backup destination (به‌همراه خودِ dir)؛
   (هـ) staging directory؛
   (و) **`PGPASSFILE`** و **دایرکتوری والد آن**؛
   (ز) **`SSL_ROOTCERT`** و **دایرکتوری والد آن**؛
   (ح) هر fixture/inputs artifact که Gate 2+ مصرف می‌کند (pin فایل‌ها).
   برای هر مسیر ثبت: realpath · uid/mode هر ancestor · برای فایل‌های leaf: regular-file؟ · symlink؟ (هرگز) · hardlink count (جایز نیست مگر در فهرست تأییدشده) · digest/mode؛ هر symlink/replacement غیرمنتظره ⇒ FAIL.
   **`/home/user` (0777 non-sticky) روی هیچ مسیر binding پذیرفته نمی‌شود** حتی با leaf مال EUID و sha256 درست.
2. **substitution window:** فاصلهٔ pin-check→exec بسته می‌شود: (الف) کپی artifacts به درخت staging تازه §۰-د/۳؛ (ب) re-verify درون staging؛ (ج) اجرا فقط درون staging؛ (د) pin re-verify بی‌درنگ پیش از هر گیت؛ (هـ) credentials نیز پیش از هر مصرف re-verify می‌شوند (PGPASSFILE: mode==0600 · مالک==EUID · نه symlink · محتوا hash با digest گزارش‌شده)؛ (و) evidence پس از P9 فقط با re-hash منتقل می‌شود.
3. **Secure staging option (اجباری یکی از دو راه):**
   - **(A) staging در مسیر sticky یا root-owned trusted:** درخت تازه mode 0700 EUID زیر `/tmp` یا `/var/tmp` (root-owned / sticky 1777)؛ کپی artifacts + re-verify درون staging؛ credentials فقط برای دسترسی خود Gate به staging کپی نمی‌شوند — فقط digest/mode بررسی می‌شوند و از مسیر اصلی خوانده می‌شوند (نه کپی) — کپی credential روی دیسک ممنوع؛ یا
   - **(B) trusted root صریح Owner** (خارج از `/home/user`؛ نیازمند تغییر میزبان؛ فقط با تصمیم Owner؛ هرگز توسط Agent).
   بدون یکی از (A)/(B)، **Gate 1 = BLOCKED**.
4. **`/home/user` تغییر نمی‌یابد؛ میزبان تغییر نمی‌یابد؛ هیچ chmod اجرا نمی‌شود.** (ثبت توصیه در HOST-ENVIRONMENT.md L08 = تصمیم Owner، خارج این بسته).
5. **G1 fail condition:** هر ancestor غیرمعتمد یا هر credential نامطابق (mode/مالک/symlink/replacement) ⇒ Gate 1 FAIL.

### ۰-هـ) ترتیب اجرا (P0 → G1 → G2 → P-PROV → G3 …) — NO DB SESSION BEFORE G1+G2 + Session Boundary

**هیچ اتصال DB (از جمله Prod)، هیچ session، هیچ query و هیچ create/drop پیش از G1 و G2 PASS ممکن نیست. فقط offline checks (P0) و transport verification (G2) پیش از هر session مجازند.**

```
P0 Pins + Ancestor/Staging (offline) ──► G1 Environment (NO connections at all)
        ──► G2 Host/Device Identity (transport identity first — TLS hostname/SAN/cert chain/fingerprint یا local system_identifier؛ هیچ DB session تا این تطبیق ثبت نشود)
        ──► P-PROV Authorized Drill Provisioning (D11؛ فقط پس از G1+G2 PASS)
        ──► G3 Destination & Taint ──► G4 Encryption & Swap (+D7) ──► G5 Durability
        ──► G6 ACL Full Fidelity (۷ لایه) ──► G7 Restore Integrity & Post-Restore ──► P9 Sign-off
```

**P0 — Pins + Ancestor/Staging (Offline only):** pin-check (Candidate/region/sums/README)؛ ancestor verification کامل (§۰-د) از جمله credentials؛ staging (A) یا (B)؛ **offline environment checks** (uname/id/findmnt/swaps؛ ns smoke)؛ **هیچ اتصال شبکه‌ای و هیچ Db**؛ ثبت D1..D12.

**G1 — Environment Identity & Isolation (NO connections):** namespace + environment + credential allowlist (فقط `PGPASSFILE` 0600 + در صورت ثبت Owner `SSL_ROOTCERT`) + ancestor verification؛ **هیچ اتصال DB؛ هیچ اتصال Prod؛ هیچ create/drop؛ هیچ DDL/DML/extension/ACL؛ هیچ query — حتی read-only**. endpoint identity/fingerprint در این Gate انجام نمی‌شود.

**G2 — Host/Device Identity (transport first):**
- **transport identity verification:** تطبیق hostname/certificate (CN/Issuer/fingerprint) و endpoint پیش‌ثبت‌شده (یا `YK_LOCAL_SYSTEM_ID` برای مسیر local)؛ در مسیر supabase دورریختنی: `db.<ref>.supabase.co` + verify-full + `SSL_ROOTCERT`؛ در مسیر local: `system_identifier` مستقیماً از ماشین؛ **بدون تطبیق transport، هیچ query ارسال نمی‌شود**؛
- **Read-only Session Check (RQ):** `SELECT current_setting('transaction_read_only');` — **این query وضعیت transaction_read_only را می‌سنجد و هویت endpoint را اثبات نمی‌کند؛** فقط در اولین session مجاز پس از P-PROV و در هر session بعدی اجرا می‌شود و باید `on` بازگردد؛ در Prod — فقط اگر Owner session Prod را صریحاً مجاز کرده باشد — در هر session Prod هم اجرا می‌شود؛
- مقاصد ≠ Prod اثبات‌شده (guard-only رشته؛ هیچ اتصال Prod)؛ **اگر مجوز read-only Prod ثبت نشده باشد: هیچ اتصال Prod — period**؛
- **هیچ query دیگری پیش از transport verification مجاز نیست**؛
- identity پروژهٔ Supabase دورریختنی یا system_identifier local؛ هرگز Prod.

**P-PROV — Authorized Drill Provisioning (فقط پس از G1 و G2 PASS):**
- ثبت صریح **D11** (PGPASSFILE 0600 policy یا سیاست تأییدشدهٔ Owner؛ اگر Owner `PGPASSWORD` بخواهد ⇒ بازطراحی/re-audit Gate 1 و P0 پیش از هر T — این سند فعال نمی‌کند)؛
- مسیر **local**: ساخت **یک** DB دورریختنی با `DRILL_CREATE_DB=1` و **تأیید صریح Owner**؛ نام از evidence hash مشتق (`yehja_drill_<UTC-ts>_<short-sha>`)؛ createdb دقیقاً یک بار (N27)؛ ثبت identity (نام/port/owner) در `inputs.sha256`؛ **هرگز reuse DB موجود/ناشناخته**؛
- مسیر **supabase دورریختنی**: identity پروژهٔ Owner تأیید؛ هیچ ساخت/حذف پروژهٔ Prod هرگز؛
- **هیچ DROP/reuse بدون تأیید صریح Owner**؛ ثبت در evidence الزامی.

**G3 به بعد** فقط روی مقصد provisioned اجرا می‌شوند.

**وابستگی تصمیمات Owner (binding):** P0 ← D1,D2,D3,D4,D5,D6,**D7,D8**,D9,D10,D11,D12 · G1 ← D7,D9,D11(credential allowlist) · G2 ← D9,D11 · P-PROV ← **D11** · G3 ← D1 · G4 ← D2,D5,D6,**D7** · G5 ← D3 · G6 ← D12 (+ مجوز §۰-ج/۲ برای snapshot Prod) · G7 ← D4,D8,D10,D11 (+ read-only Prod فقط با مجوز §۰-ج/۲) · P9 ← همه + fingerprints of signing keys (Owner).

### ۰-و) Credential Policy — سیاست احراز هویت (binding در این اجرای T)

- **فقط `PGPASSFILE` با mode 0600** (به‌علاوهٔ `SSL_ROOTCERT` برای verify-full) مجاز است — دقیقاً همان allowlist Gate 1/P0 این بسته.
- **`PGPASSWORD` پشتیبانی نمی‌شود** و این اسناد آن را فعال نمی‌کنند؛ اگر Owner صراحتاً `PGPASSWORD` را انتخاب کند، Gate 1 و P0 و تمام معیارهای sign-off باید **بازطراحی و re-audit** شوند پیش از هر T؛ این سند به‌جای Owner تصمیم نمی‌گیرد و silently PGPASSWORD را فعال نمی‌کند.
- **توصیهٔ فنی (بدون اعمال):** `PGPASSFILE` 0600 + `SSL_ROOTCERT`، هماهنگ با اجرا-کنتراکت فعلی؛ تصمیم نهایی با Owner (D11). هر دو وضعیت پیامد فنی‌شان: `PGPASSWORD` در env به‌راحتی readonly leak می‌شود (ps/proc/log)؛ `PGPASSFILE` فایل 0600 با lifecycle صریح قبل/بعد از T پاک‌سازی می‌شود.
- هر `PG*` خارج از allowlist unset می‌شود (env-strip)؛ `PGPASSFILE` به‌طور صریح Owner-generated و 0600 بررسی می‌شود (Gate 1).

### ۰-ز) Dependency Order for Evidence Manifests + Authenticated Sign-off Schema (الزام‌آور برای هر Gate — R5: بدون چرخه؛ ترتیب تولید صریح)

**هیچ امضای متنی ساده، هیچ verdict متنی ChatGPT، و هیچ فایلی به‌تنهایی Gate را قبول نمی‌کند. Gate فقط وقتی PASS است که زنجیرهٔ تولید زیر کامل و verify شده باشد.**

#### (الف) مدل سه manifest مستقل + تجمیع P9 (binding؛ بدون چرخهٔ وابستگی)
نام‌ها و استثناها دقیقاً به همین شکل ثبت‌اند؛ هرگونه مرجع‌دهی خارج از این مدل ⇒ Gate FAIL.

**M0 — Raw Evidence Leaves (هر فایل زیر پوشهٔ evidence به‌جز استثناها).** پوشه: `YK_T_EVIDENCE_<gate>_<UTC-ts>/`. پوشش M0: **همهٔ** فایل‌های regular زیر پوشه (بازگشتی) **به‌جز دقیقاً این استثناها**: `EVIDENCE_MANIFEST.txt`، `SIGNOFF_CHAIN_MANIFEST.txt`، `AGGREGATE_MANIFEST.txt`، `signoff_operator.txt`، `signoff_operator.sig`، `signoff_reviewer.txt`، `signoff_reviewer.sig`، `signoff_owner.txt`، `signoff_owner.sig`، `gate_report.txt`، `gate_report.append.txt`، و `trust_bootstrap.txt` (پیکربندی pre-P0؛ نه evidence همین Gate). **M1 verification دقیقاً با همین قانون استثنا اجرا می‌شود**؛ نبود/اضافهٔ فایل نسبت به این قانون ⇒ Gate FAIL. symlink/hardlink فقط با allowlist ثبت‌شدهٔ Owner و با ثبت هش مقصد مجازند؛ filetype ∈ `regular|symlink|hardlink`.

**M1 — EVIDENCE_MANIFEST.txt (پوشش M0 فقط).** فرمت هر خط: `<sha256>  <filetype>  <bytes>  <relative-path>`؛ ordering **byte-wise sorted بر اساس relative-path**؛ relative-path با `/`؛ بدون `.`/`..`؛ manifest خودش در manifest نیست. **دامنهٔ پوشش دقیقاً همان استثناهای §M0 است و هیچ‌چیز دیگر.** استثناها دقیقاً همان فهرست M0‌اند (شامل `gate_report.append.txt`). sha256 نسخهٔ نهایی M1 = `M1_SHA` (ثبت در gate_report اولیه و در هر سه attestation).
- verification: بازساخت M1 از disk (sorted؛ re-hash؛ re-stat) و مقایسه؛ هر mismatch/فایل لیست‌نشده/دوگانه/گم‌شده/جایگزین‌شده ⇒ **Gate FAIL**.

**gate_report.txt (تک‌طرفه؛ فقط به M1 ارجاع دارد).** محتوا: Gate ID، UTC، تصمیم (PASS/FAIL/DEFER)، خلاصهٔ checks، `M1_SHA=<hex>`، `bundle=<sha256 مجموعه raw inputs>`؛ **هیچ هش attestation/M2/AGGREGATE داخل آن ثبت نمی‌شود**؛ خود gate_report در M0/M1 نیست (استثنای پوششی بالا) و فقط پس از ساخته‌شدن M1 تولید می‌شود.

**M2 — SIGNOFF_CHAIN_MANIFEST.txt (پوشش دقیقاً ۶ فایل).** محتوا: gate id + UTC + **دقیقاً شش entry** `<sha256>  <filetype>  <bytes>  <relative-path>` برای `signoff_operator.txt`, `signoff_operator.sig`, `signoff_reviewer.txt`, `signoff_reviewer.sig`, `signoff_owner.txt`, `signoff_owner.sig`؛ ordering byte-wise؛ **M2 هیچ فایل دیگری را پوشش نمی‌دهد**؛ **M2 داخل M1 نیست** (M1 پیش از تولید این ۶ فایل ساخته شده)؛ sha256 نسخهٔ نهایی M2 = `M2_SHA` (فقط در gate_report_append و P9 ثبت می‌شود — در خود gate_report اولیه ثبت نمی‌شود تا M1→report→M2 چرخه نسازد؛ append باید پس از تولید M2 با یک فرمت صریح و بدون ویرایش بایت‌های قبلی انجام شود).

**AGGREGATE_MANIFEST.txt (فقط P9).** برای هر Gate: entryهای `M1_SHA` و `M2_SHA` به‌ترتیب G1..G7,P-PROV؛ ordering byte-wise؛ **exclude self**؛ هیچ attestation در آن نیست؛ sha256 آن در P9 attestationهای زنجیره‌ای (Operator→Reviewer→Owner) ثبت می‌شود؛ fail ⇒ P9 FAIL.

**ترتیب تولید صریح و اجباری (binding) — زیبا خروج از آن چرخه می‌سازد و خودکار Gate FAIL:**
```
(1) raw evidence files ──► (2) M1 (EVIDENCE_MANIFEST over M0) ──► (3) gate_report.txt (embeds M1_SHA only)
        │                                                            │
        └────────────────► (4) operator attestation (binds M1_SHA) ──┘
                                        ▼
                          (5) operator signature (detached, on payload)
                                        ▼
                          (6) reviewer attestation (binds M1_SHA + operator attestation sha256 + operator signature sha256 + manifest_verification complete)
                                        ▼
                          (7) reviewer signature (detached, on payload)
                                        ▼
                          (8) owner attestation (binds M1_SHA + reviewer attestation sha256 + reviewer signature sha256 + authorization_scope + authorization_expiry [mandatory])
                                        ▼
                          (9) owner signature (detached, on payload)
                                        ▼
                          (10) M2 (SIGNOFF_CHAIN_MANIFEST over exactly the six files)
                                        ▼
                          (11) gate_report.append.txt (computed after M2; append-only; records M2_SHA)
                                        ▼
                          (P9 only) AGGREGATE_MANIFEST.txt over all gates' M1_SHA/M2_SHA
```
**یال‌های ممنوع (binding؛ هرکدام ⇒ Gate FAIL):** M1→M2/attestations/gate_report/AGGREGATE؛ gate_report→(attestations/M2/AGGREGATE)؛ attestation→M2/AGGREGATE (prev فقط اشاره به attestation قبلی **در همین Gate** یا attestation قبلی **همان role در Gate قبلی** مجاز است — ترتیب زمانی همیشه رو به جلو، هرگز به عقب)؛ M2→M1/attestation content فراتر از هش ۶ فایل؛ attestation‌ها mutual-reference سبک چرخه‌ای (فقط زنجیرهٔ خطی operator→reviewer→owner مجاز است).

#### (ب) سه canonical attestation payload (binding)
هر attestation یک فایل متنی canonical تک‌خطی است؛ امضا (detached) روی **بایت‌های همان خط** انجام می‌شود — **هرگز روی فایل تصمیم امضانشده؛ هرگز روی M1 به‌تنهایی**.

**فرمت canonical خط (single line؛ LF-terminated؛ UTF-8؛ هیچ whitespace اضافی؛ فیلدها با `|`؛ مقادیر هرگز شامل `|` یا newline نمی‌شوند):**
```
YK-ATTEST|v1|gate=<GATE_ID>|role=operator|identity=<identity>|fingerprint=<signer-fp>|manifest_sha256=<M1_SHA>|decision=PASS|utc=<RFC3339>|scope=<gate-scope>|prev=<hex|initial>
```

**۱) Operator Execution Attestation** (`signoff_operator.txt` + `signoff_operator.sig`): `role=operator` · identity/fingerprint Operator · Gate ID · **M1_SHA** · decision (PASS/FAIL/DEFER) · UTC RFC3339 · **scope** (شناسهٔ scope Gate، مثلاً `gate:G7:restore`) · **previous state** (`prev=<sha256 attestation قبلی این operator برای همین Gate>` یا `prev=initial`).

**۲) Independent Reviewer Verification** (`signoff_reviewer.txt` + `signoff_reviewer.sig`): همهٔ فیلدهای پایه با `role=reviewer` + `manifest_sha256=<M1_SHA>` + **`operator_attestation_sha256=<sha256 signoff_operator.txt>`** + **`operator_signature_sha256=<sha256 signoff_operator.sig>`** + **`manifest_verification=complete:rehashed-N-entries:reproduced-k-artifacts`** (N و k ارقام واقعی) + decision + scope + prev.

**۳) Owner Authorization** (`signoff_owner.txt` + `signoff_owner.sig`): همهٔ فیلدهای پایه با `role=owner` + **`reviewer_attestation_sha256=<sha256 signoff_reviewer.txt>`** + **`reviewer_signature_sha256=<sha256 signoff_reviewer.sig>`** + **`authorization_scope=<متن صریح scope تأیید>`** + **`authorization_expiry=<RFC3339 | until-revoked (scope-limited)>`** (الزامی — بدون آن Owner attestation معتبر نیست) + decision + scope + prev.

**زنجیرهٔ امضا (binding):** Reviewer attestation باید به Operator attestation و signature hash bind شود؛ Owner attestation باید به Reviewer attestation و signature hash bind شود — **هر تغییری در هر entry/bytes/attestation قبلی ⇒ همهٔ attestationهای بعدی باطل‌اند و از صفر ساخته می‌شوند**.

#### (ج) M2 — SIGNOFF_CHAIN_MANIFEST (پوشش دقیقاً ۶ فایل؛ تعریف دامنه و استثنا)
برای هر Gate یک فایل canonical `SIGNOFF_CHAIN_MANIFEST.txt` ساخته می‌شود؛ محتوا: gate id + UTC + **دقیقاً شش entry** به ترتیب `<sha256>  <filetype>  <bytes>  <relative-path>` برای `signoff_operator.txt`, `signoff_operator.sig`, `signoff_reviewer.txt`, `signoff_reviewer.sig`, `signoff_owner.txt`, `signoff_owner.sig`؛ ordering byte-wise؛ **M2 هیچ فایل دیگری را پوشش نمی‌دهد** (نه M1، نه gate_report، نه AGGREGATE)؛ **M2 داخل M1 نیست**؛ sha256 نسخهٔ نهایی M2 (`M2_SHA`) فقط در `gate_report.append.txt` و در P9 AGGREGATE ثبت می‌شود؛ **امضای یک manifest به‌تنهایی قادر به authenticate کردن decision تصمیم‌نشده نیست — زنجیرهٔ کامل لازم است.**

#### (د) Trust Bootstrap (غیر مدور — پیش از P0؛ binding)
**fingerprintها نباید صرفاً در همان P0 evidence که امضا می‌شود ثبت شوند** — وابستگی مدور ممنوع است.
1. **Independent pre-P0 verification:** هر یک از سه fingerprint (Operator/Reviewer/Owner) **پیش از شروع T و پیش از P0** از مسیر out-of-band مستقل (احراز حضور فیزیکی / تماس تلفنی معتمد / channel از پیش تأییدشدهٔ Owner؛ به‌نحو ثبت‌شدهٔ کتبی در `trust_bootstrap.txt`) تأیید می‌شود؛
2. **روش احراز هر fingerprint ثبت می‌شود** (چه چیزی، چه زمانی (UTC)، توسط چه کانالی، با چه مدرکی)؛ هیچ fingerprintی بدون روش احراز ثبت‌شده پذیرفته نمی‌شود؛
3. **record برای هر fingerprint:** role (operator/reviewer/owner) · identity · scope (کدام Gateها) · expiry (RFC3339 یا `until-revoked` به‌همراه scope) · **revocation procedure** (چه کسی، کجا ثبت می‌شود، چه اثری دارد) · کانال تأیید out-of-band؛
4. **هویت‌های امضا مشترک ممنوع:** Operator، Reviewer و Owner هرکدام کلید/fingerprint مخصوص خود؛ **هیچ دو نقشی از یک کلید استفاده نمی‌کنند**؛ **Reviewer key باید از Owner key متمایز باشد**؛ **Reviewer نمی‌تواند Agent یا Operator باشد**؛
5. **ChatGPT این verdict فنی را می‌دهد اما GPG signature یا signing fingerprint ندارد** — و **هیچ‌گاه نباید برای آن fingerprint درخواستی شود یا ساخته شود**؛ اگر Reviewer انسانی مستقل تعیین نشده باشد، **Owner باید او یا یک external review service را nominate کند** — تا آن زمان Gateهای نیازمند sign-off در PENDING_OWNER/DEFER می‌مانند؛
6. **revocation/expiry (binding؛ ثبت در trust_bootstrap.txt):** انقضا/لغو هر کلید ⇒ تمام امضاهای آن روی هر manifest باطل؛ rotation = registration جدید در P0/Trust Bootstrap + هر سه re-attestation از صفر؛ **نبود revocation policy ⇒ P0 نمی‌تواند PASS شود**؛
7. **تأیید مجوز Owner برای T fingerprint هیچ کلیدی را عوض/تجدید نمی‌کند**؛ suspension/revocation فقط با متن Owner + ثبت در trust_bootstrap + اطلاع out-of-band.

#### (هـ) Authentication — امضا باید قابل راستی‌آزمایی باشد (هیچ کلید private توسط Agent ساخته نمی‌شود)
- **روش امضای تأییدشده:** امضای detached (`gpg --detach-sign` یا معادل تأییدشدهٔ Owner) روی **فایل attestation canonical** (نه فقط M1)؛ کلید عمومی هر امضاکننده **از قبل از P0 در trust_bootstrap ثبت و out-of-band تأیید** شده باشد؛
- گام‌های verification (به همین ترتیب، همه الزامی): (۱) fingerprint هر امضای بررسی‌شده با فهرست trust_bootstrap تطبیق دارد و هنوز valid/unexpired/unrevoked است؟ (۲) signature روی attestation payload معتبر است؟ (۳) attestation به M1 فعلی و Gate ID bind است؟ (۴) chain: Operator attestation/sig hash در Reviewer attestation هست و تطبیق دارد؟ (۵) chain: Reviewer attestation/sig hash در Owner attestation هست و تطبیق دارد؟ (۶) ordering: Operator → Reviewer → Owner — **بدون override، بدون role substitution، بدون self-approval**؛ (۷) **M1 re-verified از disk؟** (۸) **M2 برای همان شش فایل تطبیق دارد؟** (۹) **gate_report.append.txt (در صورت وجود) با M2_SHA واقعی تطبیق دارد؟**؛
- **اگر هیچ روش امضای تأییدشده‌ای در دسترس نباشد ⇒ Gate نمی‌تواند PASS شود** — حتی اگر همهٔ کارها درست باشد؛ نتیجه همیشه DEFER تا روش ثبت شود؛
- **امضای متنی Owner و verdict متنی ChatGPT جایگزین امضای authenticated نیستند** — صرفاً شواهد اطلاعاتی؛
- **کلید خصوصی هرگز توسط این Agent ساخته/درخواست/مشاهده نمی‌شود؛ فقط درخواست public key + fingerprint از کانال تأییدشده مجاز است؛ private key هرگز در chat درخواست نمی‌شود**؛
- **approval برای attestation/manifest hash قدیمی هرگز reusable نیست**: هر تغییر در هر entry (حتی یک بایت) ⇒ M1 جدید ⇒ هر سه attestation + M2 دوبار از صفر.

#### (و) ترتیب سخت‌گیرانه
Operator record → Reviewer verification → Owner authorization. **هیچ ترتیب دیگری FAIL است.** Owner حق override این ترتیب را ندارد. **Reviewer باید کل M1 + همهٔ لایه‌های chain را بررسی کند** (نه فقط gate_report).


### ۰-ح) Rollback semantics — صریح و محدود

- **`pg_restore --single-transaction`** تنها چیزی است که rollback تراکنشی واقعی می‌دهد: تمام DDL/DML شکست‌خوردهٔ restore در Postgres به حالت قبل برمی‌گردد.
- **سیستم فایلی / انتشار / registry / evidence تراکنش DB نیستند.** مدل بازیابی آن‌ها:
  (الف) **انتشار اتمیک No-Replace** (`renameat2(RENAME_NOREPLACE)`؛ هیچ fallback به rename عادی؛ errno map صریح) — یعنی "یا کامل یا هیچ چیز در مقصد نهایی"؛
  (ب) **quarantine** — مقصد/بستهٔ مشکوک با marker `.yehja_tainted_*` (noclobber+umask 077) قرنطینه می‌شود و در `YK_TAINT_REGISTRY` ثبت می‌گردد؛ هرگز reuse نمی‌شود؛
  (ج) **taint registry** — ثبت پایدار حتی پس از Restart؛ مسیر مطلق EUID-owned؛ survive TMPDIR deletion؛
  (د) **Owner-approved disposal** — حذف نهایی فقط با تأیید Owner (D8)؛ هرگز DROP خودسرانه؛ هرگز حذف evidence؛
  (هـ) **evidence NEVER destroyed** — هیچ rollback evidence را حذف نمی‌کند؛ evidence همیشه حفظ، hash، و در صورت نیاز به Owner منتقل می‌شود.
- **هیچ ادعای "rollback کامل"** در این اسناد وجود ندارد؛ پایان T همیشه یک از اینهاست: (سبز کامل) یا (FAILED/TAINTED + قرنطینه + Disposal با Owner) یا (DEFER).

---

## ۱) روند تصمیم کلی

```
P0 Pre-Flight Pins & Ancestor/Staging Verify ─► G1 (NO DB) ─► G2 (Identity) ─► P-PROV (D11؛ پس از G1+G2)
   ─► G3 Destination & Taint ─► G4 Encryption & Swap (+D7) ─► G5 Durability
   ─► G6 ACL Full Fidelity (۷ لایه؛ read-only Prod فقط مطابق §۰-ج/۲) ─► G7 Restore Integrity & Post-Restore
   ─► P9 Evidence Pack + Authenticated Sign-offs ─► [Owner تصمیم نهایی H1/T]
```

**وابستگی تصمیمات Owner:** G3 ← D1 (registry) · G4 ← D2 (swap) + D5 (dmsetup) + D6 (fscrypt) + **D7 (TMP plaintext invariant/exception)** · G5 ← D3 (durability) · G6 ← D12 (ACL rule) + (read-only Prod، در صورت نیاز، بند §۰-ج/۲) · G7 ← D4 (Protocol A/B) + D8 (Disposal) + D10 (MANIFEST/RSS/retention) + D11 (credential policy) · P-PROV ← **D11** · P0 ← D1,D2,D3,D4,D5,D6,**D7,D8**,D9,D10,D11,D12 · G1 ← D7 (staging/encryption) · D9 (timing) · **D11 (credential allowlist)** · G2 ← D9 · **D11**. **هیچ Gateای بدون ثبت متناظر اجرا نمی‌شود.**

---

## Gate 1 — Environment Identity & Isolation (NO connections of any kind)

**هدف:** اثبات اینکه T روی محیط دورریختنی صحیح و ایزوله اجرا می‌شود؛ **فقط تأیید آفلاین محیط؛ هیچ اتصال DB/Prod؛ هیچ query — حتی read-only**.

**Preconditions:** P0 کامل؛ **pristine pins (Candidate/region/sums/README) green**؛ **ancestors §۰-د (از جمله credentials) verified یا staging (A)/(B) provisioned**؛ Linux x86_64؛ user namespace فعال (`unshare -Urm true` ⇒ rc 0)؛ PGPASSFILE mode 0600 بررسی‌شده (fs checks، نه اتصال)؛ env-strip دقیقاً `PGPASSFILE`+(در صورت ثبت Owner)`SSL_ROOTCERT` (§۰-و)؛ `DRILL_MODE` صریح؛ **هیچ DB وجود/ساخت در این Gate؛ هیچ شبکه؛ D7 ثبت‌شده (invariant در صورت عدم ثبت exception)**.

**Independent evidence:**
- `pre.env.txt` + `ancestors.txt`: uname, id, findmnt, /proc/swaps + ownership/mode/uid همهٔ مسیرهای §۰-د (نصب، evidence، registry، مقصد، staging، **PGPASSFILE و SSL_ROOTCERT و والدهایشان**) با realpath؛
- staging evidence: درخت کپی mode 0700 + re-verify sha256 درون staging (Candidate/region/binaries) + لیست exact files + (در صورت ثبت) digest credentialها — **credentials فقط از مسیر اصلی خوانده/بررسی می‌شوند؛ کپی نمی‌شوند**؛
- خروجی env-strip: فقط allowlist باقی‌مانده؛ هر `PG*` دیگر absent؛ PGPASSFILE mode=600/مالک=euid (fstat/lstat، نه اتصال)؛
- ns smoke: `unshare -Urm` روی scratch mode 0700 زیر staging؛ rc 0؛ **هیچ mount واقعی روی /**؛
- **هیچ اتصال DB/Prod؛ هیچ query در هیچ حالت؛ endpoint checks در G1 انجام نمی‌شوند.**
- pin re-verify بی‌درنگ پیش از ثبت gate_report.

**Positive test:** staging/ancestors §۰-د green (از جمله credentials) + pins سبز + ns ok + env-strip exact ⇒ Gate 1 ثبت می‌شود.
**Negative test:** (الف) ancestor 0777 non-sticky باقی ⇒ FAIL؛ (ب) env-strip leakage (PGHOST/PGHOSTADDR/PGUSER/…) ⇒ FAIL؛ (پ) PGPASSFILE mode≠600/مالک≠euid/symlink ⇒ FAIL؛ (ت) هر اتصال DB/Prod/Redis/هر network در این Gate ⇒ FAIL + STOP TOTAL؛ (ث) هر fixture مفق/اضافه در staging ⇒ FAIL؛ (ج) هر query ارسالی ⇒ FAIL.

**Fail-closed:** هر نبود/غیرشفافیت ⇒ Gate FAIL ⇒ توقف؛ صفر اتصال.
**Acceptance criteria (همه لازم):** (1) ancestors/staging §۰-د کامل (incl. credentials) اثبات‌شده؛ (2) env-strip دقیقاً allowlist + PGPASSFILE 0600؛ (3) namespace smoke ok؛ (4) **صفر اتصال DB/Prod؛ صفر query؛ صفر create/drop/delete/DDL/DML/ACL/extension**؛ (5) همهٔ checks آفلاین‌اند.
**Verification of the Gate (NO self-approval):** §۰-ز؛ Operator attestation → Independent Reviewer verification (کل manifest) → Owner authorization؛ سه attestation + SIGNOFF_CHAIN_MANIFEST (Operator→Reviewer→Owner؛ EVIDENCE_MANIFEST-bound؛ chain hash-binding).
**Stop conditions:** هر اتصال DB/Prod؛ هر ancestor غیرمعتمد؛ هر credential نامطابق؛ هر query؛ هر create/drop؛ هر staging ناقص.

---

## Gate 2 — Host/Device Identity (transport identity FIRST — هیچ DB session پیش از آن)

**هدف:** اثبات هویت میزبان و مقصد Drill **پیش از باز شدن هر DB session**؛ مقصد هرگز Prod؛ RQ هویت را اثبات نمی‌کند — transport verification جداگانه و پیش از هر query انجام می‌شود.

**Preconditions:** Gate 1 PASS (signoff کامل روی manifest فعلی)؛ D9 ثبت (local) یا D11+SSL_ROOTCERT (supabase دورریختنی)؛ D4/D8 زمان‌بندی شده؛ **هیچ query پیش از transport verification مجاز نیست**.

**Independent evidence (به همین ترتیب):**
- **(۱) Transport identity verification (Core؛ مکانیزم دقیق):**
  - **مسیر supabase دورریختنی:** `openssl s_client -connect db.<ref>.supabase.co:5432 -servername db.<ref>.supabase.co -showcerts </dev/null` — استخراج **SAN list، full cert chain، و fingerprint هر cert**؛ تطبیق SAN با endpoint پیش‌ثبت‌شده؛ تطبیق fingerprint(s) با fingerprintهای پیش‌ثبت‌شدهٔ P0 (out-of-band تأییدشده)؛ `sslmode=verify-full` + `SSL_ROOTCERT` برای اتصال واقعی لازم است. **این دستshake یک DB protocol session نیست و هیچ query ارسال نمی‌کند.**
  - **مسیر local:** خواندن `system_identifier` مستقیماً از خود ماشین (به‌عنوان command محلی، بدون network) و تطبیق با `YK_LOCAL_SYSTEM_ID` ثبت‌شدهٔ Owner (D9)؛ در نبود registry: P0 نمی‌تواند PASS شود؛
  - **تطبیق hostname/certificate (CN/SAN/Issuer) و endpoint fingerprint با پیش‌ثبت‌شده؛ هر mismatch ⇒ FATAL پیش از هر session.**
- **(۲) Guard-only Prod refs:** فقط به‌عنوان رشتهٔ ورودی به گارد مقایسه می‌شود — **هیچ session، هیچ query، هیچ اتصال Prod**؛ mismatch/== Prod ⇒ FATAL.
- **(۳) Prod؟** — **در این بسته ثبت نشده است**: هیچ session Prod؛ اگر Owner بعداً مجوز §۰-ج/۲ را ثبت کرد، صرفاً **پس از** (۱) و فقط با queryهای گروه A و/یا B مطابق scope مجوز (و RQ در هر session) انجام می‌شود.
- **(۴) در این Gate هیچ query ارسال نمی‌شود** — نه RQ، نه هیچ چیز دیگری؛ **اولین RQ در اولین session پس از P-PROV اجرا می‌شود.**
- mounts/ancestry TMP/swap مطابق Gate 4/5؛ دستگاه دستی Owner درج‌شده.

**Positive test:** local+system_identifier مطابق (transport ok) ⇒ Gate سبز (**صفر session**)؛ یا supabase دورریختنی+verify-full (transport ok) ⇒ سبز.
**Negative test:** (الف) تونل ssh/socat (N51) ⇒ fingerprint mismatch ⇒ FATAL پیش از هر session؛ (ب) Prod ref به‌عنوان drill/guard (N10-as-string-only) ⇒ FATAL؛ (پ) SSL_ROOTCERT پروژهٔ دیگر ⇒ verify-full شکست ⇒ FATAL؛ (ت) هر query پیش از transport verification ⇒ FAIL؛ (ث) هر session Prod در نبود مجوز §۰-ج/۲ ⇒ STOP TOTAL؛ (ج) RQ غیر-`on` در اولین session پس از P-PROV ⇒ توقف؛ (د) system_identifier ثبت‌نشده ⇒ توقف؛ (هـ) SAN/cert chain/fingerprint مطابق نیست ⇒ توقف.

**Acceptance criteria:** (1) transport identity verified (یا mismatch⇒FAIL)؛ (2) مقصد ≠ Prod اثبات‌شده؛ (3) **صفر query در این Gate؛ صفر DB session**؛ (4) در نبود مجوز §۰-ج/۲: **صفر session Prod**؛ (5) صفر create/drop/DDL (ساخت فقط در P-PROV)؛ (6) mounts مطابق برنامه.
**Verification of the Gate:** §۰-ز (Operator/Reviewer/Owner؛ سه attestation + SIGNOFF_CHAIN_MANIFEST؛ روی EVIDENCE_MANIFEST فعلی؛ chain hash-binding الزامی).
**Stop conditions:** هر mismatch؛ هر session Prod در نبود مجوز؛ هر query در این Gate؛ هر حدس/fallback دستی؛ هر تلاش ایجاد DB در این Gate.

---

---

## P-PROV — Authorized Drill Provisioning (مرحلهٔ جدا؛ فقط پس از G1+G2 PASS)

**هدف:** ساخت/تأیید مقصد Drill دورریختنی با مجوز D11؛ **پیش از آن G1 و G2 باید هر دو PASS باشند و هر دو signoff داشته باشند.**

**Preconditions:** G1 PASS + G2 PASS ( هر دو signoff کامل؛ sha256ها ثبت‌شده )؛ D11 ثبت‌شده (§۰-و)؛ D8 ثبت‌شده (مسیر disposal در صورت ساخت DB جدید)؛ evidence state جاری hash دار.

**کارها:**
- مسیر local: **یک** `DRILL_CREATE_DB=1` با تأیید صریح Owner؛ نام DB از evidence hash مشتق/ثبت (`yehja_drill_<UTC-ts>_<short-sha>`)؛ createdb دقیقاً یک بار (N27)؛ لاگ سرور pg ثبت؛ رکورد در `inputs.sha256` gate_report؛ **هرگز reuse DB موجود یا ناشناخته**.
- مسیر supabase دورریختنی: identity پروژهٔ دورریختنی Owner تأیید؛ هیچ ساخت/حذف پروژهٔ Prod هرگز.
- **هیچ DROP/reuse در هیچ حالتی بدون تأیید صریح Owner انجام نمی‌شود.**

**PASS:** identity ساخته/تأیید شده و دقیقاً در evidence ثبت + Owner signoff (D11) + Reviewer re-hash.
**FAIL:** هر تلاش create/drop پیش از G1/G2؛ هر reuse؛ هر عدم ثبت D11 ⇒ STOP TOTAL.
**Verification of the stage:** §۰-ز (Operator/Reviewer/Owner).

---

## Gate 3 — Backup Destination Isolation & Taint Registry

**هدف:** اثبات اینکه انتشار Backup از لحظهٔ publish تا بازیافت، آلودگی/placeholder/reuse ناممکن است؛ مسیرهای FAILED/TAINTED پایدار و غیرقابل reuse هستند.

**Preconditions:** Gates 1–2 و P-PROV PASS؛ D1 ثبت‌شده؛ DEST_DIR انتخاب Owner؛ `YK_TAINT_REGISTRY` مسیر مطلق EUID-owned، نه symlink، mode ۷۰۰/۷۵۰، **خارج از TMPDIR** و ایزوله از مقصدها؛ ancestors §۰-د برای مقصد بررسی‌شده؛ `EXPECTED_MANIFEST_SHA256` ثبت‌شده (گزارش H1 مرجع) یا ثبت در gate_report با تأیید Owner.

**Independent evidence:**
- canonical realpath مسیر مقصد؛ containment نسبت به ریپوی git (نه خود ریپو، نه داخل آن، نه والد آن)؛ `/`, `$HOME`, `/etc|...` رد می‌شوند (N34–N38)؛
- publish فقط با `renameat2(RENAME_NOREPLACE)` و هیچ fallback (libc/FS probe؛ glibc ≥ 2.28/kernel ≥ 3.15 یا probe مستقل OK — N39/N40/N42)؛
- قفل مقصد (`FATAL: قفل مقصد … موجود`) — اجرای همزمان دوم رد می‌شود (N41)؛
- pre-publish validator (`validate_package`): بستهٔ ۶‌عضوی قطعی با نام‌گذاری از `PKG_ID=yehja-public-<yyyymmdd-HHMMSS>-<18hex>`: `<PKG_ID>.dump.age`, `.dump.age.sha256`, `.dump.sha256`, `.window_start.txt`, `.window_end.txt` (۵ عضو داده در manifest) + `<PKG_ID>.manifest.txt` (دقیقاً ۵ رکورد داده + HEADER؛ NF==۳ per رکورد؛ filename قطعی از PKG_ID — N49)؛
- YK_TAINT_REGISTRY: (الف) تنظیم‌نشده ⇒ preflight FATAL؛ (ب) روی tmpfs/tmp/زیر TMPDIR ⇒ FATAL؛ (ج) symlink/mode غلط/مالک غیرخودی ⇒ FATAL؛ (د) پس از Restart (TMPDIR پاک‌شده) registry خواندنی؛ دو فایل (run-local + registry) باقی می‌مانند؛ مقصد آلوده هرگز reuse (N62) — **نیازمند gate approval Owner**؛
- انتشار اتمیک No-Replace با errno map صریح (20=EEXIST؛ 25=ENOTDIR؛ 18=EXDEV؛ 21=ENOSYS؛ …)؛ هر errno خارج از لیست ⇒ توقف + گزارش، نه retry بصری؛
- **ancestors of destination §۰-د re-verified بلافاصله پیش از publish** (پنجرهٔ substitution بسته شد).

**Positive test:** Backup دورریختنی در T منتشر می‌شود؛ بستهٔ ۶‌عضوی با validator + renameat2 NOREPLACE؛ ls نهایی + sha256 اعضا + manifest ثبت؛ step دست‌خط smoke خالی.
**Negative test:** (الف) publish روی PKG_ID موجود ⇒ EEXIST/20 ⇒ FATAL؛ (ب) symlink نهایی شکسته ⇒ pre-publish FATAL؛ (پ) corrupt یک عضو ⇒ validate شکست ⇒ **فقط بستهٔ این اجرا** حذف (N43)؛ (ت) registry روی tmpfs ⇒ FATAL؛ (ث) ancestor غیرمعتمد در لحظهٔ publish ⇒ FAIL.

**Acceptance criteria:** (1) realpath containment pass؛ (2) renameat2 NOREPLACE (بدون fallback) اثبات‌شده؛ (3) validator صفر خطا؛ (4) registry سالم + ثبت FAILED/TAINTED survive Restart؛ (5) هیچ فایل خارج از بستهٔ این اجرا حذف/تغییر نکرده؛ (6) ancestors of DEST re-verified pre-publish.
**Verification of the Gate:** §۰-ز (Operator/Reviewer/Owner).
**Stop conditions:** هر rename موفق بدون NOREPLACE؛ هر overwrite یک عضو؛ هر مقصد reuse پس از FAILED/TAINTED؛ مقصد group/other-writable (N38)؛ هر ancestor غیرمعتمد pre-publish.

---

## Gate 4 — Encryption & Swap Policy (+ D7 invariant)

**هدف:** اثبات رمزنگاری واقعی هر فضای درگیر (بستهٔ digest؛ TMP؛ swap) و اعمال سیاست swap انتخاب Owner؛ **D7 (TMP plaintext) الزاماً ثبت می‌شود — تصمیم Owner، نه تصمیم این مأموریت.**

**Preconditions:** Gates 1–P-PROV PASS؛ **D2 ثبت‌شده (swap policy)**؛ **D3 ثبت‌شده (durability؛ لازم برای Gate 5 ولی pre-req)**؛ **D5 (dmsetup)، D6 (fscrypt) ثبت‌شده**؛ **D7 ثبت‌شده** (بند زیر)؛ PGPASSFILE فقط (§۰-و).

**D7 — TMP plaintext روی دیسک عادی (Default Invariant + Owner-registered exception؛ این Agent هیچ‌کدام را انتخاب نمی‌کند):**
- **Default Invariant (غیرفقابل waiver به‌صورت پیش‌فرض):** هیچ plaintext backup/staging artifact روی دیسک عادی (unencrypted) **هرگز** پذیرفته نیست — مگر یک استثنای **مکتوب و صریح Owner** با scope + expiry + compensating controls.
- **این Agent هیچ استثنا را انتخاب/تأیید/اعطا نکرده است**؛ و این سند T را با exception فعال نمی‌کند.
- **دو حالت ممکن (فقط ثبت Owner):** **(i) اعمال Default Invariant** (TMPDIR در tmpfs یا مسیر encrypted؛ §۲۳ v5.11 FIX 18؛ توصیه) یا **(ii) استثنای صریح Owner** با متن مکتوب: scope دقیق، expiry، compensating controls، و شیوهٔ گزارش ریسک باقی‌مانده.
- **اگر Owner استثنا را ثبت نکند (یا (i) را ثبت کند):** Gate 4 برای مسیر TMP دیسک-plaintext FAIL است؛ فقط مسیر tmpfs/encrypted پذیرفته می‌شود.
- **اگر Owner حالت (ii) را ثبت کند:** Gate 4 outcome برای این شاخه **DEFER / separately-accepted residual-risk state** است — **هرگز PASS**؛ این حالت **هرگز اثبات encryption یا secure deletion نیست**؛ در گزارش H1 باید صریحاً «residually-accepted plaintext-on-disk staging (D7 exception) — not an encryption proof» درج شود؛ H1 نمی‌تواند Green باشد.
- **محدودیت واقعیِ حذف روی رسانه‌ها (ثبت الزامی در گزارش، هیچ absolute claim):** حذف/unlink روی **SSD، CoW (btrfs/ZFS)، journalling (ext4/xfs)، snapshots و نسخه‌سازی** هیچ تضمین بازیافت‌ناپذیر بودن نمی‌دهد؛ داده‌های قبلی ممکن است در بلوک‌های آزاد/Journal/Snapshot/Wear-leveling باقی بمانند؛ «secure-erase» نمی‌تواند این را مطلق کند؛ این اسناد هرگز ادعای «پاک‌سازی قابل‌اعتماد» نمی‌کنند.
- **compensating controls حالت (ii)** (نمونه‌های حداقلی؛ همه توسط Owner تأیید شوند): staging روی tmpfs قبل از publish؛ حذف فایل پس از publish با digest ثبت‌شده **ولی بدون ادعای بازیافت‌ناپذیری**؛ restrictive permissions؛ ثبت حذف در H1 به‌عنوان residual risk صریح؛ عدم reuse media pool.
- **Gate 4 باید D7 را در gate_report بخواند و حالت ثبت‌شده را عیناً ثبت کند**؛ هر گزارش بدون این ثبت ⇒ **Gate FAIL**.
- **توصیه (اعمال‌نشده):** حالت **(i)**. این سند هرگز (ii) را اعطا نمی‌کند.

**Independent evidence:**
- بسته: `age` فایل با کلید مالک؛ decrypt round-trip فقط در گیت خودمان؛ passphrase هرگز log؛ HISTFILE=/dev/null؛ umask 077؛
- TMP: (الف) tmpfs/ramfs ⇒ ثبت best-effort؛ (ب) TMP روی دیسک: فقط با اثبات block-layer تمام-crypt از 0 تا end (LUKS روی partition زیرین یا mapper row یا crypt-only ancestry + dmsetup table کامل-crypt پیوسته) — «LUKS به‌تنهایی هرگز PASS نیست»؛ fscrypt: فقط exactly-one canonical `Encrypted: yes` با پرچم Owner (D6) ⇒ ۰؛ در غیر آن ⇒ ۹۱ (N114–N121)؛ fscrypt مدرک block-layer نیست؛
- swap: (الف) swap خاموش ⇒ best-effort؛ (ب) swap روی LUKS اثبات‌شده ⇒ مطابق N83؛ (پ) swap plain + `YK_TMP_ALLOW_SWAP=1` (D2) ⇒ **WAIVED_UNENCRYPTED_SWAP** (RC=0، هرگز PASS) + ثبت H1 الزامی؛ Gate 4 فقط با امضای Owner «Accepted with waiver» ثبت می‌کند (N96/N98/N100/N101/N134/N137)؛ (ت) هر حالت دیگر ⇒ ۹۰/۹۱؛
- dmsetup table (D5): **هر segment target=crypt** (aes-xts-plain64 فقط؛ POLICY (b))؛ integrity-separate/linear/gap/overlap/start≠0/length=0/جدول خالی ⇒ رد (N69/N84–N89)؛ طول صفر/منفی ⇒ ۱؛ malformed ⇒ ۹۱؛
- fscrypt (D6): case-strict canonical — هر خط غیر canonical ⇒ ۹۱ (N138–N141)؛ صفر خط canonical ⇒ ۹۱؛
- network/overlay/unknown/NFS/CIFS/malformed findmnt ⇒ ۹۱ حتی با flag (N102–N108, N136).

**Positive test:** swap خاموش + TMP tmpfs ⇒ سبز؛ یا swap روی LUKS اثبات‌شده ⇒ سبز؛ + ثبت صریح D7=(i) در evidence.
**Negative test:** (الف) swap plain بدون waiver ⇒ ۹۰؛ (ب) TMP دیسک بدون crypt ⇒ ۹۰؛ (پ) fscrypt خراب/multi ⇒ ۹۱؛ (ت) dmsetup malformed/absent ⇒ ۹۱؛ (ث) waiver ثبت‌نشده در H1 ⇒ FAIL حتی با RC=0؛ (ج) D7 ثبت‌نشده/استثنای بدون compensating controls ⇒ FAIL.

**Acceptance criteria:** (1) age round-trip اثبات؛ (2) TMP: tmpfs یا block-layer crypt اثبات‌شده یا fscrypt+پرچم (D6) + **D7 در gate_report ثبت‌شده**؛ (3) swap: خاموش یا LUKS یا waiver امضا‌شده (D2) + ثبت H1؛ (4) dmsetup table کامل-crypt یا غیبت مستند (D5)؛ (5) PGPASSFILE فقط (§۰-و).
**Verification of the Gate:** §۰-ز.
**Stop conditions:** swap plain بدون waiver؛ هر WAIVED=PASS؛ هر linear پذیرفته؛ هر fscrypt غیرcanonical؛ هر network fs؛ هر plaintext-on-disk بدون استثنای ثبت‌شدهٔ D7.

---

## Gate 5 — Filesystem Durability

**هدف:** اثبات پایداری دیسکی مقصد Backup و TMP (sync/fsync/journal/CoW/overlay/NFS) **سطحِ ثبت‌شدهٔ Owner** پیش از publish واقعی.

**Preconditions:** Gates 1–4 PASS؛ **D3 ثبت‌شده** (ext4+journalling [+UPS] / btrfs / xfs / …)؛ دستگاه مقصد و ancestry مشخص؛ D7 ثبت‌شده (نه اجباراً؛ ولی ترکیب انتخاب‌شده باید سازگار باشد).

**Independent evidence:**
- `findmnt -T <DEST_DIR>` + NF==۲ canonical (v5.21 FIX 01)؛ FSTYPE محلی شناخته‌شده (ext4/xfs/btrfs/tmpfs/…)؛ NFS/CIFS/overlay ⇒ ۹۱ (N102–N104, N136)؛
- fsync/fdatasync واقعی روی فایل بسته + دایرکتوری والد (fsync parent dir) — با strace یا fixture fault؛ شبکه‌ای/overlay ⇒ fsync شکست ⇒ exit ۹۱ (N57)؛
- محدودیت پایداری/حذف: **SSD/CoW/journaling/snapshot هیچ erasure تضمینی نمی‌دهند**؛ این همیشه «residual risk باقی‌مانده» ثبت می‌شود؛ هیچ absolute claim برای secure-delete مجاز نیست؛
- **pre-publish sync -f** روی مقصد؛ در صورت شکست ⇒ FATAL ۹۱ ⇒ بستهٔ این اجرا قرنطینه (marker `.yehja_tainted_*` با noclobber+umask 077 — N58) + **تصمیم Owner برای قرنطینهٔ FAILED/TAINTED** (§۲۳ v5.14 FIX 04/08)؛
- هیچ ادعای fstrim/secure-delete یا «پاک‌سازی کامل» مطلق ثبت نمی‌شود؛ اگر مالک خواهان چیزی beyond این است ⇒ تصمیم Owner (D3/D7) ثبت شود.

**Positive test:** fsync روی ext4 مقصد fixture ⇒ rc 0؛ sync -f موفق؛ ثبت durability owner.
**Negative test:** (الف) NFS/overlay fixture ⇒ fsync شکست ⇒ ۹۱ (N57)؛ (ب) dmsetup barrier صفر ⇒ ۹۱؛ (پ) FSTYPE نامعتبر/mysteryfs + هر flag ⇒ ۹۱ (N71/N126/N136)؛ (ت) NF≠۲ findmnt ⇒ ۹۱.

**Acceptance criteria:** (1) FSTYPE محلی ثبت‌شدهٔ Owner؛ (2) fsync parent+file موفق؛ (3) network fs هرگز؛ (4) durability در gate_report درج؛ (5) صفر ادعای absolute secure-delete.
**Verification of the Gate:** §۰-ز.
**Stop conditions:** هر fsync شکست؛ هر FSTYPE نامعتبر؛ هر cloud block نامشخص؛ هر durability ناثبت.

---

## Gate 6 — ACL Full Fidelity (هر ۷ لایه)

**هدف:** اثبات بازیابی کامل ACL (هر ۷ لایه: relacl, attacl, proacl, nspacl, defacl_global, defacl_schema, typeacl) پس از replay — مطابق §گام‌های ۱۰ Candidate؛ بدون این Gate هیچ «Full ACL Restore» مجاز نیست؛ فقط "Partial with owner registration" ممکن است.

**Preconditions:** Gates 1–5 PASS؛ P-PROV done؛ محیط Drill دورریختنی provisioned؛ **Owner تأیید کرده برنامهٔ ACL در T اجرا شود (D12)**؛ target snapshot: اگر §۰-ج/۲ مجوز read-only Prod داده شده، snapshot Public/ACL روی Prod **فقط** با آن مجوز و allowlist اجرا می‌شود؛ در غیر این‌صورت snapshot از fixture/بستهٔ دورریختنی تأمین می‌شود و T برای مسیر Prod-comparison BLOCKED ثبت می‌کند؛ TSVها و queryها مطابق ledger tuple v1؛ grantor/revoke artifacts ساخته؛ `gen_post.sql`/`diff_<layer>.sql` تولید.

**Independent evidence (هر ۷ لایه):**
- TSVها: `_tgt_relacl.tsv`, `_tgt_attacl.tsv`, `_tgt_proacl.tsv` (+prokind، ۷۷ cols), `_tgt_nspacl.tsv`, `_tgt_defacl_global.tsv`, `_tgt_defacl_schema.tsv`, `_tgt_typeacl.tsv` — فرمت دقیقاً `(object_key, grantee, grantor, priv, is_grantable, is_owner_tuple)` (proacl انتها `prokind`)؛ defacl_global key = `for_role|objtype|GLOBAL`؛ defacl_schema key = `for_role|objtype|namespace`؛ typeacl key = `quote_ident(nspname).'.'.quote_ident(typname)`؛ NF per awk صحیح؛ هر ردیف خارج از NF ⇒ FATAL پیش از \copy (N60)؛
- Query خروجی هر لایه دقیقاً همین ستون‌ها همین ترتیب؛ `psql -At -F $'\t'`؛ \copy بدون لیست ستون؛ quote_ident/quote_literal؛
- Multi-grantor: `array_agg(DISTINCT grantor ORDER BY grantor)`؛ انتخاب deterministic اولین grantor با SET-ability (`pg_has_role(...,'SET')=t`)؛ implicit هرگز؛ همهٔ grantorها در `acl_grantor_report.txt`؛
- گام ۱۰ — **هر ۸ شرط** (§ Candidate «Full Fidelity»): (۱) replay کامل بدون خطا + پیش‌شرط ۴-الف (SET-feasibility per grantor از `acl_revoke_sections.tsv`) همه PASS؛ فقط `acl_revoke_approved.sql` و `acl_grant_approved.sql` اجرا شدند؛ (۱-ب) `acl_revoke_sections.tsv` empty ⇒ فقط diff grant/revoke؛ (۲) ز1–ز10 روی Drill پس از replay == Prod برای **هر ۷ لایه** — `post_replay_diff.txt` موجود، regular file، بدون هیچ ردیف diff غیر از سربرگ لایه؛ (۳) بیش‌مجوزی = ۰؛ (۴) unrecoverable = ۰؛ (۵) `acl_grantor_lost.txt` خالی یا waiver صریح Owner؛ `acl_revoke_grantor_lost.txt` خالی (بدون استثنا)؛ (۶) report شامل هر دو ledger + `acl_grantor_report.txt` + `acl_revoke_grantors.txt` + `acl_grant_grantors.txt`؛ (۷) **تست در T برای هر ۷ لایه سبز** (§۲۲؛ بدون آن Full ادعا نمی‌شود)؛ (۸) برای هر revoke section، `SET LOCAL ROLE` صریح داخل section ثبت و قابل بازرسی؛
- is_grantable مستقل per key با bool_or؛ type/domain زیرخط‌دار (`_custom_test`,`_dom_test`) حاضر؛ PUBLIC invariant؛ WITH GRANT OPTION round-trip؛ N4b فقط در T با مجوز Owner (D12/N4b).
- Statementها parse؛ هر خروجی خارج از whitelist ⇒ مردود.

**Positive test:** یک دور کامل target snapshot → replay → post-diff = ۰ برای هر ۷ لایه؛ گزارش Full Fidelity با ۸ شرط satisfied.
**Negative test:** (الف) هر diff غیر صفر ⇒ FATAL؛ (ب) TSV NF غلط ⇒ FATAL؛ (پ) grantor بدون SET-ability ⇒ revoke section غیرفعال (N28)؛ (ت) typeacl زیرخط‌دار غایب ⇒ رد؛ (ث) replay با کوچک‌ترین خطا ⇒ توقف؛ Partial فقط با waiver صریح Owner.

**Acceptance criteria:** هر ۸ شرط گام ۱۰ برای هر ۷ لایه؛ post_replay_diff صفر diff؛ unrecoverable=۰؛ grantor_lost خالی/waiver؛ SET LOCAL ROLE ثبت؛ report complete.
**Verification of the Gate:** §۰-ز (Reviewer باید post_replay_diff.txt را خودش re-hash/parse کند).
**Stop conditions:** هر diff غیر صفر؛ نبود/symlink/غیر regular post_replay_diff؛ grantor_lost پر؛ unrecoverable؛ TSV NF غلط؛ اجرای `acl_grant|revoke.sql` اصلی اشتباهاً.

---

## Gate 7 — Restore Integrity & Post-Restore Verification (PASS / FAIL / DEFER — بدون «blocked اما pass»)

**هدف:** اثبات کاملِ end-to-end بازیابی: بستهٔ backup معتبر؛ restore در یک تراکنش کامل؛ داده+ACL+schema+extensions دقیقاً baseline؛ مقاصد آلوده reuse نمی‌شوند؛ گزارش H1 کامل. **هر حالت (state) دقیقاً یک outcome دارد: PASS یا FAIL یا DEFER.**

**Preconditions:** Gates 1–6 PASS؛ **P-PROV done (مقصد Drill identity ثبت‌شده)**؛ بستهٔ backup ۶‌عضوی سالم (Gate 3)؛ **EXPECTED_MANIFEST_SHA256**؛ **D4** ثبت؛ **D8** ثبت؛ **D10** ثبت؛ D11 (§۰-و)؛ (اگر comparison با Prod لازم است: §۰-ج/۲ مجوز read-only Owner).

**Independent evidence:**
- pre-restore: sha256 هر ۶ عضو بسته == manifest؛ decrypt round-trip؛ `.dump.sha256`؛ age fail ⇒ toc.txt ساخته نمی‌شود (N33)؛
- restore: `pg_restore --single-transaction --exit-on-error`؛ اولین خطا ⇒ rollback کامل + مقصد FAILED/TAINTED + registry (N6/N45/N59/N62)؛ **هرگز resume، هرگز reuse**؛ `pg_restore --list` پیش از مقصد نهایی؛
- Canary (۳ جدول + schema public)؛ مقاصد canary-missing reject (N44)؛
- post-restore اثبات داده: **chunked hash diff Prod vs Drill — فقط اگر §۰-ج/۲ مجوز read-only Prod داده شده**؛ در غیر این‌صورت: مقایسهٔ dump-to-drill hash-only (Drill vs بسته) + ثبت **DEFER** صریح (به دلیل نبود مجوز Owner برای مقایسهٔ Prod)؛ **این DEFER هرگز PASS تلقی نمی‌شود**؛
- cfg byte-identical؛ extensions/roles/sequences inventory؛ no extension نصب/حذف مگر با تأیید؛
- integrity report `H1_REPORT.md`: MANIFEST_SHA256، ۳ canary، chunk-diff (یا DEFER-blocked)، ACL 7-layer=0، extensions، RSS، Protocol mode، waivers، taint registry paths، UTC؛
- **Disposal (D8)** فقط با Owner؛ **evidence هرگز حذف نمی‌شود**.

**PASS semantics (همه لازم؛ و هیچ blocked comparison وجود ندارد):** (۱) اعضای بسته sha256-verified؛ (۲) restore تراکنش واحد موفق؛ (۳) **chunked-hash diff Prod≡Drill = ۰ اجرا شد و سبز** (شرط لازم برای PASS — نبود مجوز §۰-ج/۲ ⇒ **DEFER**)؛ (۴) ACL ۷ لایه = ۰ diff؛ (۵) extensions/canary/roles اثبات؛ (۶) گزارش complete + MANIFEST_SHA256 جدید؛ (۷) مقصد سالم؛ (۸) صفر reuse؛ (۹) **evidence دست‌نخورده**. **هیچ PASSی بدون (۳) مجاز نیست.**

**FAIL semantics (هرکدام ⇒ Gate FAIL؛ T متوقف؛ H1 نمی‌تواند Green باشد):**
- هر checksum/age/TOC ناموفق؛ هر restore error؛ هر canary FAIL؛ هر ACL diff غیرصفر؛ هر extensions drift؛ هر reuse؛ هر cfg اختلاف؛ **هر blocked-state پنهان‌شده**؛
- **security-critical catalogue drift قبل/بعد restore = FAIL اجباری (hard fail)** — موارد حداقلی:
  (الف) **RLS disabled یا policy تغییر کرده/حذف**؛
  (ب) **هر اختلاف ACL / privilege روی object یا role** (از جمله PUBLIC grants و `WITH ADMIN OPTION`)؛
  (ج) **هر تغییر در `SECURITY DEFINER` functions**: مالک (owner)، `search_path` setting، execution privilege (EXECUTE)، proconfig؛
  (د) **هر اختلاف Trigger** (تعریف، enabled/disabled، لزن وابسته)؛
  (هـ) **هر اختلاف Constraintی که امنیت/تمامیت را تحت تأثیر قرار دهد** (NOT NULL/CHECK/UNIQUE/FK/EXCLUDE که در restore گمشده/تغییر کرده)؛
  (و) **هر schema/table/function/extension غیرمجاز (جدید یا حذف‌شده)** — می‌بایست یا صفر باشد یا در pre-approved allowlist ثبت‌شده (زیر)؛
  (ز) **هر افشای غیرمنتظرهٔ داده/RPCهای public** (جدول/RPC public که در baseline نیست/تغییر کرده)؛
  (ح) هر role membership تغییرکرده (به‌خصوص escalation با superuser/bypassRLS/createrole).
- **هیچ acceptance پست‌فکتوOwner این hard-failها را به PASS تبدیل نمی‌کند.** Owner فقط می‌تواند اجرای T را متوقف کند یا remediation بخواهد؛ هرگز «drift را بپذیر».

**DEFER semantics (Gate نه PASS است نه FAIL — اما T نمی‌تواند ادامهٔ Green بگیرد):**
- **مجوز read-only Prod ثبت نشده»** ⇒ chunked-hash/ACL/bucket_stats/cfg comparisons **BLOCKED** ⇒ **DEFER (BLOCKED_BY_OWNER_DECISION)** — نه PASS؛ H1/T non-green؛
- هر ابزار/fixture الزامی غایب (مثلاً dmsetup برای Gate 4) ⇒ **DEFER** برای گیت مربوطه (نه PASS)؛
- هر تصمیم Owner ثبت‌نشده که Gate به آن نیاز دارد (مثل D4/D8) ⇒ **DEFER**؛
- **هر DEFER نیازمند ثبت صریح «BLOCKED_BY_OWNER_DECISION» یا «DEFER — pending <decision>» در gate_report است؛ هرگز بدون ثبت رد نمی‌شود.**

**Pre-approved allowlist (فقط برای اختلافات غیر امنیتی؛ ثبت پیش از اجرا):**
- مثال‌های مجاز (باید **پیش از** هر run و **پیش از** تولید گزارش، توسط Owner در evidence ثبت شوند): ترتیب serialize/dump-format artifacts که semantic نیستند؛ comment/title دلخواه غیر-row در فایل report؛ physical ordering in TSV-lines که semantic نیست (اگر sort پایدار استفاده شده). **هر چیز غیر از این فهرست = hard FAIL.**
- هر exception پذیرفته‌شده باید (الف) صریحاً classified و reviewed ثبت‌شده، (ب) در گزارش صریح «exception — accepted by Owner — <id/evidence>» درج، (ج) هرگز برای پنهان کردن missing comparison استفاده شود.

**P8 — Post-Restore Catalogue & Cross-Check (نتیجه دقیقاً یکی):**
| یافته | outcome |
|---|---|
| drift=۰ (یا فقط pre-approved allowlist) + تمام comparisons Green | **PASS** |
| هر security-critical drift (بند FAIL) | **FAIL** |
| مقایسهٔ Prod انجام‌نشده/مجوز Owner غایب | **DEFER** |
| گزارش کامل نیست یا evidence دست‌کاری‌شده | **FAIL** |

**G7 state table (نتیجه دقیقاً یکی):**
| state | outcome |
|---|---|
| همهٔ بندهای PASS (۱)–(۹) | **PASS (+three authenticated signoffs §۰-ز)** |
| هر hard-fail security-critical drift | **FAIL** |
| chunked-hash/Prod comparison blocked (نبود مجوز §۰-ج/۲) | **DEFER (BLOCKED_BY_OWNER_DECISION)** — **هرگز PASS** |
| هر ثبت‌نشده decision/Tool/dependency | **DEFER** |
| هر تناقض در evidence/manifest | **FAIL** |

**Verification of the Gate:** §۰-ز (Reviewer باید کل EVIDENCE_MANIFEST را بازرسی کند؛ ≥۱ checksum و ≥۱ parse Diff از خودش).
**Stop conditions:** هر FAIL در PASS/FAIL list؛ هر QA blocked به‌عنوان PASS گزارش شده؛ هر blocked-state پنهان‌شده؛ هر Writer روی Prod؛ هر reuse؛ هر drift امنیتی.
**Fail-closed:** هر چیز مبهم ⇒ FAIL یا DEFER (هرگز PASS).

---

---

## ۲) روند تصمیم و حفظ H1 BLOCKED تا تأیید نهایی

- عبور هر ۷ Gate (+P-PROV) ⇒ **«T Ready For Owner Decision — NOT AUTHORIZED»**؛ H1 BLOCKED می‌ماند تا Owner صریحاً authorize کند.
- هر Gate FAIL ⇒ **«T Failed — No Continuation»**؛ ازسرگیری فقط با رفع نقص + بازبینی مستقل تازه + مجوز دوبارهٔ Owner؛ **هرگز auto-continuation**.
- هیچ‌یک از این Gateها «H1 را سبز» نمی‌کند؛ H1 فقط وقتی مطرح است که Owner + بازبین مستقل T را تأیید کرده باشند و این spec evidence-complete باشد.
- **PASSِ یک Suite ns هرگز Gate PASS نیست.**

نگارش: ۲۰۲۶-۱۲-۲۳ (Remediation R3) · بازبینی: مستقل (ChatGPT؛ رد R2 — در انتظار re-verdict R3) · تصمیم نهایی عملیاتی: Owner.
