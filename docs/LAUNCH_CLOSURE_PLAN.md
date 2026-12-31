# YEHJA — لایحهٔ بستن موانع انتشار (LAUNCH_CLOSURE_PLAN)

> نحوهٔ این سند: **finite, actionable, honest**. این سند هیچ مجوزی تولید نمی‌کند؛ فقط وضعیت و مسیر را ثبت می‌کند.
> تاریخ: 2026-12-29 · شاخه: `fix/coupon-production-parity` @ **`b3b1feec47362ea6f280e3d2364b131ed16e05da`** · base `main` = `3bd97e17395e06d895510473529a39b747294364` · PR #3: **OPEN / unmerged**
> مرجع‌ها: `PR3_FINAL_AUDIT_REPORT.md` (ممیزی مستقل ۲۰۲۶-۱۲-۲۹)، `AUDIT.md` (ممیزی پایه ۲۰۲۶-۱۲-۱۸)، `docs/SUPABASE_DEPLOY_RUNBOOK.md`، `docs/STAGING_RESTORE_RUNBOOK.md` (v2)، `PR3_FINAL_GATE_AUDIT.md`، `G2_G3_STAGING_READINESS_AUDIT.md`، `G2_G3_BLOCKER_RESOLUTION_PLAN.md`.
> **جمع‌بندی یک‌خطی: هیچ مانع فنیِ حل‌نشده‌ای در کد باقی نمانده است. موانع باقی‌مانده همگی «شواهد عملیاتی روی دادهٔ واقعی + تصمیمات/اختیارات مالک» هستند. هر ادعای readiness زودهنگام خلاف واقع است.**

---

## ۱) وضعیت دقیق GitHub (راستی‌آزمایی‌شدهٔ زنده، 2026-12-29)

| مرجع | مقدار |
|---|---|
| `main` | `3bd97e17395e06d895510473529a39b747294364` — **بدون تغییر** |
| PR #1 (docs remediation) | OPEN · mergeable · head `c9788a3…` · +26714/0 · CI: ندارد (docs) |
| PR #2 (launch candidate: COD checkout + Chabokan pipeline) | OPEN · mergeable · head `1b5b6fefa1…` · +918/−1388 · CI دو run `build: success` |
| PR #3 (این شاخه) | OPEN · mergeable · head `b3b1feec47…` · ۳۴ کامیت · ۵۴ فایل · CI `Verify (tests + typecheck + build)`: **success** |
| Branchهای دیگر | `dev/yehja-store-build@f5b3241` (قدیمی‌تر؛ خارج از مسیر انتشار) · `launch/storefront-cod-checkout@1b5b6fe` (= PR #2) · `remediation/r4-phase02-evidence@c9788a3` (= PR #1) |
| **هم‌پوشانی PR #2 ∩ PR #3** | `package.json` · `src/lib/adminApi.ts` · `src/lib/supabase.ts` · `src/pages/Checkout.tsx` · `src/store/AppContext.tsx` — **تعارض احتمالی هنگام merge؛ ترتیب merge باید توسط مالک تعیین شود** |
| Working tree | ۰ تغییر tracked؛ همهٔ artifactهای AUDIT/PHASE_*/untracked هرگز commit نشده‌اند |

## ۲) رجیستر موانع (BLOCKER REGISTER) — دسته‌بندی و حکم

**افسانهٔ وضعیت:** `PASS` = تعمیرشده + راستی‌آزمایی محلی/CI · `FAIL` = نقص تأییدشدهٔ باقی‌مانده · `BLOCKED` = منتظر دسترسی/شواهد روی دادهٔ واقعی · `OWNER` = نیازمند تصمیمِ صریح مالک · `N/A` = خارج از دامنه.

| # | یافتهٔ مرجع | فایل/تابع | نوع | اقدام حداقلی | تست regression | اثر بر production | وضعیت |
|---|---|---|---|---|---|---|---|
| L-01 | AUDIT-01 کوپن phone-audience fail-open | `yehja_quote_coupon` (migration `20261229110400`) + `isCanonicalPhone` (admin-api) | **نقص واقعی — برطرف‌شده** | اعمال migration #6 در پنجرهٔ پروداکشن | `quote_coupon_phone_audience_local.mjs` S1–S19 LOCAL-PG PASS؛ CI سبز | پروداکشن هنوز آسیب‌پذیر است تا migration اعمال شود + deploy تابع | **PASS (code)** — اعمال: BLOCKED |
| L-02 | AUDIT-02 brute-force / نبود rate limit | `coupon_check` + `yehja_rate_check_and_incr/yehja_rate_outcome` (migration `20261229210000`) | **نقص واقعی — برطرف‌شده** | apply migration #7 + deploy تابع | harness S1–S8 PASS؛ تست‌های 429/503 در admin-api PASS | brute-force تا اعمالِ migration در پروداکشن باز است | **PASS (code)** — اعمال: BLOCKED |
| L-03 | AUDIT-03 تیکت reply lost update | RPC `yehja_ticket_append_reply` + migration `20261229211000` | **نقص واقعی — برطرف‌شده** | apply migration #8 + deploy | harness S1–S11 PASS | پاسخ‌های تیکت تا اعمال هدررفت می‌رود | **PASS (code)** — اعمال: BLOCKED |
| L-04 | AUDIT-04 تکرار SMS/کوپن سبد رهاشده | claim-then-send + کوپن deterministic + revalidation + migration `20261229212000` + `20261230100000` | **نقص واقعی — برطرف‌شده (اپ-لیر)** | apply #9؛ **migration ۱۰ فقط با گیت ۶الف=۰** | harnesses S1–S10 + S1–S7 PASS | تا اعمال، خطر کد/SMS تکراری پابرجاست | **PASS (code)** — اعمال: BLOCKED |
| L-05 | AUDIT-05/SEC-01 URL سخت‌کدشدۀ پروداکشن | `src/lib/envCore.ts`، `env.ts`، `check-public-env.mjs`، `.env.example` | **نقص واقعی — برطرف‌شده** | build با env واقعی هنگام انتشار استیج/پرود | build fail-closed تست شد؛ bundle: ۰ literal JWT/ref | بدون این اصلاح، هر build به پروداکشن وصل می‌شد | **PASS** |
| L-06 | AUDIT-06 `validateCoupon` مرده | `src/store/AppContext.tsx` (path مرده) | بهبود اختیاری | حذف در کامیت follow-up | n/a | هیچ (unreachable) | **N/A** — بهبود اختیاری، نه مانع |
| L-07 | SEC-06 `update_order_data` lost update (trackingCode/note) | admin-api `update_order_data` | **نقص واقعی — باقی‌مانده (LOW)** | fix = follow-up؛ ACCEPT RISK مکتوب یا اعمال قفل CAS در follow-up | n/a (هنوز کد نشده) | ویرایش هم‌زمان ادمین می‌تواند یک update را گم کند؛ بدون اثر مالی | **OWNER** — قبول ریسک یا follow-up؛ **نه مانع launch** |
| L-08 | DB-11 `yehja_admin_update_coupon` phones را canonical نمی‌کند | migration `20261227120000` (phones branch) | **سخت‌سازی لایهٔ دفاعی — باقی‌مانده (LOW)** | follow-up: reject non-canonical مثل TS | n/a | کوپن phone با شمارهٔ ناجور تا اعمال fail-closed در مصرف رد می‌شود | **OWNER** — follow-up؛ **نه مانع launch** |
| L-09 | PR body stale («PARTIALLY REMEDIATED — BLOCK MERGE @ e2cde5b») | PR #3 body | **سند چابک/قدیمی — نه کد** | **مالک** body را جایگزین کند (متن پیشنهادی در audit §14.1 موجود است؛ agent مجاز به ویرایش نیست) | n/a | اگر merge با بنر غلط انجام شود، تاریخچه گمراه می‌شود | **OWNER** |
| L-10 | بدون CI/ریویو/branch protection | repo settings | **governance — حریف امنیتی** | CI اکنون وجود دارد: `pr-verify.yml`، ۵ run سبز متوالی روی `63e7d7d`/`35d972c`/`f6bf74b`/`b3b1fee`؛ **branch protection + required check یا پذیرش ریسک مکتوب** با مالک است | runهای واقعی Actions | ادغام بدون گیت = ریسک پذیرفته‌شدهٔ مالک | **PASS (CI)** + **OWNER** (protection/review) |
| L-11 | نبود Staging/بکاپ بازیابی اثبات‌شده | infra | **عملیاتی — Release Blocker** | اجرای `docs/STAGING_RESTORE_RUNBOOK.md` (v2) گام A→D؛ امضای «backup قابل بازیابی اثبات شد» | V-1..V-13 | **بدون این، هیچ migration روی پروداکشن نباید زده شود** | **BLOCKED** |
| L-12 | precheckهای §6/۶الف هرگز روی دادهٔ واقعی اجرا نشده‌اند (idempotency duplicates، کوپن خراب، تیکت status، issuedCartId) | SQL در Runbook (read-only) | **عملیاتی** | اجرا روی Staging (سپس پروداکشن) طبق Runbook؛ **issuedCartId=۰ شرط migration 10** | n/a | کلیدها/دادهٔ خراب ناشناخته تا اجرا | **BLOCKED** |
| L-13 | هیچ migrationای هیچ‌جا اعمال نشده | `supabase/migrations/*` | **عملیاتی — ترتیب اجباری** | بعد از L-11/L-12: اعمال ۱..۹ (به‌ترتیب) روی Staging → smoke → (دستور جدا) پروداکشن؛ **migration 10 فقط با گیت L-12/G** | harnessها (لوکال) ✔؛ روی مقصد: خیر | پروداکشن هنوز روی v28/۱۶ migration است؛ تا اعمال، همهٔ رفع‌ها در انتظارند | **BLOCKED** |
| L-14 | Rollback rehearsal/بازیابی | نابودی بازیابی → فقط backup+forward-fix | **عملیاتی** | اثبات restore (L-11) + ثبت route rollback؛ هرگز تابع را به v28 برنگردان | restore drill | بدون backup اثبات‌شده، بازگشت از فاجعه ممکن نیست | **BLOCKED** |
| L-15 | PR #2 ∩ PR #3 هم‌پوشانی (۵ فایل: package.json، adminApi.ts، supabase.ts، Checkout.tsx، AppContext.tsx) | هر دو PR | **یکپارچگی انتشار** | **مالک** ترتیب merge را تعیین کند (توصیه: #3 → سپس #2 rebase روی main و حل تعارض + re-run CI هر دو) | CI هر دو | merge نامنظم = build شکننده/رفت‌وبرگشت behavior | **OWNER** |
| L-16 | درگاه آنلاین (Snappay/Digipay اقساطی طبق پاسخ‌های مالک) وصل نیست | checkout | **یکپارچگی خارجی** | launch با **COD-only** (تصریح در یادداشت انتشار)؛ آنلاین فاز بعد با merchant + verify سروری + تست sandbox | n/a | COD از قبل production است؛ صفر رگرسیون لازم | **OWNER** — COD-only launch مجاز است |
| L-17 | MFA حساب Owner سازمان خاموش است؛ پروژهٔ «Yehja-new» بدون هویت مستند | سازمان/پروژهٔ دوم | **امنیتی/بهداشتی** | روشن‌کردن MFA؛ تعیین سرنوشت `cmxl…sib` (استیج یا حذف) | n/a | ریسک حساب owner + سردرگمی عملیاتی | **OWNER** |
| L-18 | انحراف اسناد (RUNBOOK SHA header stale؛ DB-DOC) | docs | **سند — نه کد** | یک کامیت docs در follow-up (خارج از این PR) | n/a | هیچ | **N/A** — اختیاری |
| L-19 | فایل‌های untracked محلی (ci.yml غیرمصوب، PHASE_*) | working tree | **بهداشت** | هرگز commit نشوند (تأیید شد: tracked-mods=۰) | n/a | اگر سهواً ride-along شوند می‌توانند deploy route بسازند | **PASS** (discipline رعایت شد) |
| L-20 | کوپن‌های legacy phone-audience خراب (phones نامعتبر) | دادهٔ پروداکشن | **عملیاتی — تصمیم مالک** | ب-۵/ب-۶ Runbook؛ سپس: اصلاح دستی یا پذیرش fail-closed | n/a | پس از migration #6 این کوپن‌ها غیرقابل‌مصرف می‌شوند (خواسته‌شده) | **OWNER** — تصمیم قبل از اعمال #6 |
| L-21 | بازگردانی به «پروژهٔ جدید» ⇒ Vault root key منتقل نمی‌شود | Runbook §۵/۶ | **محدودیت ساختاری مستندشده** | ترجیح مسیر C2 (pack منطقی)؛ Vault در استیج mock | n/a | restore به مقصد جدید secrets را بی‌فایده می‌کند — طبیعی است، اما باید ثبت شود | **N/A** (مستند شد) |
| L-22 | COD impossibility of paid-forgery؛ cancel paid-order refusal؛ oversell | place_order/cancel/update_order | **تأییدشدهٔ مستقل** | — | race harness PASS؛ audit ORD-01..08 | — | **PASS** (verification مستقل) |
| L-23 | قفل brute-force coupon_check فعال است اما آستانه/lockout advisory | RPC rate outcome | **رفتاریِ پذیرفتنی** | مستند؛ monitor در security_events | harness S1–S8 | tolerated; دسترسی advisory است نه block سخت | **PASS** (با مستندات) |

**شمارش نهایی رجیستر:** PASS = ۹ (L-01, L-02, L-03, L-04, L-05, L-10(CI), L-19, L-22, L-23) · FAIL = ۰ · BLOCKED (اجرا روی دادهٔ واقعی) = ۴ (L-11, L-12, L-13, L-14) · OWNER (تصمیم) = ۸ (L-07, L-08, L-09, L-10(protection), L-15, L-16, L-17, L-20) · N/A-اختیاری = ۳ (L-06, L-18, L-21). **هیچ FAIL باقی‌مانده‌ای وجود ندارد.**

## ۳) تست‌شده در برابر تست‌نشده (صراحت الزامی)

**تست‌شده و سبز (محلی/CI، نه پروداکشن):** `npm test` 393/0/1 ignored · `test:admin-api` 282/0/1 · env-core 13/13 · harnesses Embedded-PG (coupon-audience S1–S19، rate-limit S1–S8، ticket-append S1–S11، abandoned-cart claim S1–S10، coupon-unique S1–S7، race_place_order RACE-PROOF) · `tsc --noEmit`=0 · `check-public-env` fail-closed تست‌شدهٔ کنترل‌شده · bundle: ۰ literal JWT / ۰ ref پروداکشن · CI روی `b3b1fee` سبز · RLS migration #4 و #10 روی Embedded-PG اعمال و سنجیده شده‌اند.

**تست‌نشده (هیچ‌کدام از این‌ها روی هیچ Supabase واقعی اجرا نشده):** سیم‌کشی PostgREST پروداکشن با RLS واقعی؛ auth OTP واقعی؛ ارسال واقعی SMS/ایمیل (کاوه‌نگار/Resend)؛ `pg_cron` زنده (تداخل با `abandoned_cart_run`، claim/release واقعی)؛ اجرای migrationهای ۱–۱۰ روی دادهٔ واقعی (قفسهٔ ناکجا: نه پروداکشن، نه استیج)؛ restore واقعی روی مقصد مستقل؛ smoke واقعی (`coupon_check` 429/503, `place_order` تراکنشی, `ticket_append_reply`, `abandoned_cart_run`)؛ عملکرد `verify_jwt` فعلی تابع؛ مانیتورینگ `security_events` در عمل. **هیچ‌کدام نباید «انجام‌شده» تلقی شود.**

## ۴) توالی دقیق انتشار (فقط و فقط با اجرای مالک؛ هیچ‌کدام جز گام ۰-۲ در این مأموریت انجام نشده)

**گام ۰ (۵ دقیقه، مالک):** تصمیم merge-order (#3 → سپس #2). جایگزینی PR body (متن audit §14.1). روشن‌کردن MFA. تصمیم `cmxl…sib`.
**گام ۱ (۳۰ دقیقه، مالک):** branch protection روی `main` + required check «PR Verify» (یا پذیرش ریسک مکتوب). ثبت ریسک‌های پذیرفته‌شده (L-07, L-08).
**گام ۲ (۲–۴ ساعت، مالک+اپراتور با حضور او):** اجرای `STAGING_RESTORE_RUNBOOK.md` گام A→D (تأیید مقصد؛ backup+SHA256+encrypt؛ restore در scratch؛ خنثی‌سازی side-effects؛ V-1..V-13؛ امضای «backup قابل بازیابی»).
**گام ۳ (فقط استیج، مالک):** `migration list` + `db push --dry-run`؛ precheckهای A,B,C,D,E,F (Runbook §6/§6الف)؛ **issuedCartId** → اگر ۰ نباشد توقف کامل؛ اگر ۰ بود → اعمال ۱..۹ روی استیج؛ smoke کامل؛ گزارش بستن G2/G3 (docs) + کامیت/push.
**گام ۴ (پروداکشن، فقط با دستور صریح جداگانهٔ مالک):** تکرار backup پروداکشن + ثبت hash؛ precheckهای §6/۶الف روی پروداکشن (تکراری‌ها ⇒ اعمال ۱ متوقف و مالک وارد شود)؛ اعمال ۱..۹ به‌ترتیب؛ deploy `admin-api` (v29)؛ build فرانت با env واقعی پروداکشن + verify bundle؛ smoke (coupon_check/place_order/cancel/تیکت) استیج-واری؛ ثبت RLS بعد از #4 (۰ policy روی coupons/misc/reviews)؛ **watch ۷ روزه `security_events`** (موارد: `coupon_check_rate_outcome_unavailable`, `abandoned_cart_claim_lost_before_send`, `abandoned_cart_release_failed`, `abandoned_cart_finalize_lost`, `owner_phone_mismatch`).
**گام ۵ (migration 10):** فقط و فقط پس از گام ۴ و ۳ تأیید `issuedCartId=۰` روی خود پروداکشن؛ سپس apply؛ rollback = `DROP INDEX` (بدون تغییر داده).
**گام ۶ (انتشار استور):** merge PR #3؛ سپس rebase PR #2 روی main (حل تعارض ۵ فایلِ هم‌پوشان؛ CI هر دو سبز)؛ merge PR #2 (یا انتشار از طریق Chabokan طبق pipeline موجود با opt-in `CHABOKAN_DEPLOY_ENABLED=true`)؛ اعلان نسخهٔ COD-only.
**گام ۷ (بستن):** شمارش‌های قبل/بعد (سفارش‌های تستی، کوپن مصرف‌شده)؛ حذف/scrub استیج یا نگه‌داری mask‌شده؛ آرشیو dump رمزگذاری‌شده؛ این سند → به «وضعیت: بسته» با شواهد به‌روز می‌شود.

**اگر هر گام ناموفق/نامشخص بود: توقف؛ هیچ گام بعدی اجرا نمی‌شود؛ گزارش واقعیت نوشته می‌شود.**

## ۵) خطرهای باقی‌ماندهٔ آگاهانه و پذیرفته‌شده (تصمیم مالک ثبت‌شدنی)

- at-least-once تحویل سبد رهاشده پس از crash بین send و finalize؛ تلاش دوم retry نمی‌شود (partial delivery)؛ deterministic coupon جلوی تکرار کد را می‌گیرد ولی خودِ ارسال ایمیل/SMS در پنجرهٔ crash ممکن است دوباره برود — **حذف‌نشدنی بدون idempotency سمت provider یا صف بیرونی**؛ این تصمیم آگاهانه و مستند است.
- migration ۱۰ تا اعمال، صدور تکراری از نظر تئوریک از race دو worker ممکن است (عملاً خنثی با CAS-persist-exact-one-row).
- `is_blocked` هنوز روی staff actions اعمال نمی‌شود (design choice ریشه‌دار؛ owner decision).
- Puppeteer/Playwright E2E هیچ‌گاه نبوده؛ regressions سطح browser فقط با CI + دستی.

## ۶) تأیید نهایی این مأموریت

- **هیچ کد تغییری لازم نبود و هیچ کد تغییری انجام نشد**؛ فقط همین سند به docs/ اضافه شد. هیچ merge/deploy/SQL/migration/secret/BranchProtection انجام نشد.
- **SHA نهایی این لایحه:** راس `fix/coupon-production-parity` در زمان بسته‌شدن مأموریت — مقدار دقیق در گزارش نهایی مأموریت ثبت می‌شود (سند در ۳c32f40 اضافه شد؛ شاخه از b3b1feec47362ea6f280e3d2364b131ed16e05da زنجیره شد).
- **حکم نهایی: «LAUNCHABLE پس از گام‌های ۰–۶ توسط مالک؛ امروز: NOT READY؛ هیچ گیت فنی در کد باز نیست؛ همهٔ گیت‌های باقی‌مانده عملیاتی/اختیاراتی‌اند.»**
