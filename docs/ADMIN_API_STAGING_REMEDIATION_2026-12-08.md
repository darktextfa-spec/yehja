# گزارش مأموریت «رفع بلوکرهای Admin API روی Staging — BL-02 / BL-04 + آماده‌سازی اجرا»

> تاریخ: **۲۰۲۶‑۱۲‑۰۸ (Asia/Tehran)** · شاخه `fix/coupon-production-parity` · HEAD نهایی این گزارش: `36df6e4`
> رفرنس قبلی: `ADMIN_API_STAGING_READINESS_2026-12-08.md` (`043201f`) · Analytical companion: `STAGING_EXECUTION_PREP_2026-12-08.md`
> Staging فقط‌خواندنی و متادیتا بود؛ **هیچ Deploy/Migration/SQL/تغییر Auth/Secret/Storage/Production انجام نشد.**
> Migration #10 **ممنوع و اجرا نشد**؛ Migration #4 **فقط با مجوز جدا — اجرا نشد**.
> هیچ شماره/ایمیل شخصی واقعی استفاده نشد و در سند قرار نگرفت.

---

## ۱. حکم صریح

### **READY WITH BLOCKERS**

چرا «READY FOR STAGING EXECUTION PLAN» نیست: اعمال هشت migration (#1–#9)، deploy تابع، تنظیم `YEHJA_EXTRA_ALLOWED_ORIGINS` روی استیج (G‑13)، ساخت کاربر سنتتیک (G‑11) و هر نوشتن سنتتیک (G‑14/G‑15) **همگی محتاج مجوز صریح مالک‌اند** و در این مأموریت مطلقاً اجرا نشدند. چرا «NOT READY» نیست: بلوکرهای کد‑محور **BL‑02** و **BL‑04** رفع شدند و با شواهد (تست یونیت/Deno، tsc، build، CI کامل روی `36df6e4`) تأیید شدند؛ بقیهٔ بلوکرها تصمیم/مجوز مالک‌اند، نه نقص کد.

## ۲. جدول وضعیت بلوکرها

| بلوکر | وضعیت نهایی | شاهد |
|---|---|---|
| **BL‑02** شکستن قرارداد ارسال (seed `tipax/pishtaz/tehran` ↔ `ship-standard` واقعی) | **FIXED AND TESTED** در سطح کد/CI — تأیید end‑to‑end روی استیج: BLOCKED تا G‑01 + Phase A | `src/lib/storeInfo.ts` + `useStoreInfo.ts`؛ Checkout/CartDrawer دیگر seed را نمی‌خوانند؛ ۲۱ تست Deno سبز؛ CI سبز |
| **BL‑03** نمایش آستانهٔ ارسال رایگان از state محلی | **FIXED** (پوشش در همان رفع BL‑02) — این بلوکر نبود؛ اکنون نمایش از `freeShippingThreshold` سرور مشتق می‌شود | `CartDrawer.tsx`, `Checkout.tsx` (`freeThreshold`) |
| **BL‑04** CORS فقط پروداکشن | **CODE READY / RUNTIME BLOCKED** — کد و ۱۲ تست سبز؛ اثر واقعی فقط بعد از deploy تابع روی استیج با تنظیم `YEHJA_EXTRA_ALLOWED_ORIGINS` (G‑13) | `admin-api/index.ts` (`isOriginAllowed` + گیت 403 قبل از همهٔ مسیرها) |
| **BL‑01** تابع روی استیج deploy نشده (۰ Edge Function) | **OWNER DECISION REQUIRED** — خارج از محدودهٔ مجاز این مأموریت (no deploy/SQL) | همان سند قبلی؛ G‑01 باز |
| **BL‑05** هیچ مسیر احراز قابل‌اتکای استیج نیست | **OWNER DECISION REQUIRED** — طرح کامل Auth سنتتیک در `STAGING_EXECUTION_PREP_2026-12-08.md` بخش B نوشته شد؛ **هیچ تغییری در Auth اعمال نشد** | همان؛ G‑11 باز |

## ۳. Task 1 — BL‑02 (منبع واحدِ حقیقت روش ارسال)

- **قرارداد سرور (تأییدشده قبلی)**: روش‌ها از `yehja_misc.shippingMethods` (آرایه ≤۱۲، کلیدها `id/isActive/cost/title`)؛ غیرفعال = فقط بولیین/رشتهٔ `false`؛ id دقیقاً باید match کند (وگرنه `P0003`/RPC)؛ آستانه/هزینه از `yehja_settings.main` (`freeShippingThreshold`, `defaultShippingCost`)؛ ارسال رایگان ⇐ `threshold>0 && subtotal−discount ≥ threshold`؛ در نبود روش فعال RPC `no_active_methods` می‌دهد.
- **معماری نهایی**: `src/lib/storeInfo.ts` (خالص، بدون React) — parse/validate (throw `StoreInfoError`)، dedup اولی، سقف ۱۲ روش، `computeShipping`/`findShippingMethod`، `getStoreInfo` با کش ۶۰ ثانیه + dedup inflight + `forceRefresh`. `useStoreInfo` hook برای React.
- **Checkout**: کارت‌های ارسال از دادهٔ واقعی سرور؛ روش نامعتبر/حذف‌شده/غایب **هرگز پیش‌فرض تلقی نمی‌شود**؛ ثبت سفارش تا `status==='ready'` و حل مشکل روش مسدود است؛ **بازبررسی نهایی با دادهٔ تازهٔ سرور** (`getStoreInfo(..., {forceRefresh:true})` + `findShippingMethod`) دقیقاً قبل از `place_order`؛ تطبیق نشدن ⇒ toast + ریست انتخاب + **لغو سفارش**؛ `shippingMethodId` = همان id تازه.
- **CartDrawer**: نوار «ارسال رایگان» فقط با آستانهٔ **سرور** نمایش داده می‌شود؛ در نبودش (مثلاً تابع deploy نشده) پنهان می‌ماند — fail‑closed.
- **seed.ts دست‌نخورده**: `SHIPPING_METHODS` قدیمی هنوز خروجی می‌شود ولی **هیچ مصرف‌کننده‌ای باقی نمانده** (`grep`: فقط `seed.ts` و Admin/`content.freeShippingMin` که عمداً خارج از محدوده این رفع است).
- **تست‌ها**: `supabase/tests/store_info_test.ts` (۲۱ تست، SI‑۱…۱۶-ب) — هم‌ترازی با RPC (آستانهٔ برابری، تخفیف کم‌شود، روش غیرفعال رد، dedup، سقف ۱۲، کش/forceRefresh). نتیجه: **Deno suite کامل: ۴۲۷ passed / 0 failed / 1 ignored**.

## ۴. Task 2 — BL‑04 (CORS)

- allow-list صریح: فقط `https://yehja.ir` و `https://www.yehja.ir`؛ Origin اضافی **فقط** از env امانت‌دار `YEHJA_EXTRA_ALLOWED_ORIGINS` (کاما‑جدا، ≤۸، فقط https یا http روی localhost، wildcard/`*` رد، نرمال‌سازی lowercase/حذف اسلش پایانی).
- گیت **قبل از** OPTIONS و همهٔ مسیرها: Origin ناشناخته ⇒ **403 `ORIGIN_NOT_ALLOWED`** بدون ACAO؛ درخواست بدون Origin (curl/سرور) بی‌تأثیر.
- preflight مجاز: 204 + ACAO همان Origin؛ allow‑headers شامل `x-cron-secret`.
- **هیچ تغییر در Supabase/تنظیمات انجام نشد**؛ فعال‌سازی واقعی Origin لوکال/CI فقط با تنظیم env **روی استیج** و redeploy (G‑13) — این دو عمداً مالک‌محورند.
- **تست‌ها**: `supabase/tests/cors_origins_test.ts` (۱۲ تست، CORS‑۱…۱۲) — سبز.

## ۵. Task 3 — BL‑05 (آمادگی احراز سنتتیک؛ بدون اجرا)

سند: `docs/STAGING_EXECUTION_PREP_2026-12-08.md` بخش B.
- حقایق استیج (تأییدشده): `external_phone_enabled=false`، `hook_send_sms_enabled=false`، `smtp_*=null`، `mailer_autoconfirm=false`، `rate_limit_email_sent=2`، `site_url=http://localhost:3000` ⇒ **هیچ مسیر SMS/OTP فعالی نیست**.
- توصیه: **کاربر سنتتیک ایمیلِ تأییدشده از Auth Admin API** با `example.invalid` (TLD غیرقابل تحویل) و پسورد تصادفی؛ ساخت/حذف فقط توسط مالک/گرداننده با `service_role` استیج؛ **هرگز در CI/bundle/فرانت**؛ پاک‌سازی با `DELETE /auth/v1/admin/users/<id>`؛ تکرارپذیری با `staging-e2e-<timestamp>@example.invalid`.
- گزینه‌های رد شده: INSERT دستی در `auth.users` (ممنوع)، magic-link/default mailer (غیرقابل اتکا). گزینهٔ 3 (phone+send-sms-hook فقط روی استیج) فقط با مجوز جدا اگر مالک E2E واقعی OTP بخواهد.
- **owner (`phone===OWNER_PHONE`) حتی پس از G‑11 هم بدون تصمیم جدا عملی نیست** (OWNER_PHONE روی استیج تنظیم نیست و phone خاموش است) — عمداً دست‌نخورده.

## ۶. Task 4 — تحلیل آفلاین Migrationهای #1–#9 (بدون اجرا)

سند: `STAGING_EXECUTION_PREP_2026-12-08.md` بخش A. نتیجهٔ `node scripts/preflight-phase-a.mjs` ⇒ **PASS** (با sha256 هر ۱۲ فایل artifact). مسیر Phase A: `#1 → #2 → #3 → #5 → #6 → #7 → #8 → #9`. نگاشت RPC→Migration، اختلاف‌های schema (وجود ستون‌ها/ایندکس legacy) و اختلاف repo↔artifact ثبت شد. **#4 = فقط Phase B با مجوز جدا؛ #10 = ممنوع.** راستی‌آزمایی داخلی migrationها روی DB واقعی **BLOCKED** تا مجوز C‑4/C‑5.

## ۷. Task 5 — Runbook اجرایی ۱۰-گامی Staging (سند؛ هیچ گامی اجرا نشد)

سند: `STAGING_EXECUTION_PREP_2026-12-08.md` بخش C: C‑1 Snapshot → C‑2 تطبیق history+hash → C‑3 Dry‑run → C‑4 مجوز مالک (هشت نسخهٔ دقیق) → C‑5 اعمال Phase A (stop-on-first-failure؛ نه psql دستی) → C‑6 deploy تابع استیج → C‑7 health/store_info/reviews → C‑8 احراز سنتتیک (B.3) → C‑9 place_order COD سنتتیک (مجوز G‑15) → C‑10 Browser E2E (با G‑13 + `STAGING_STORE_INFO_READY=1`).

## ۸. تست‌ها و CI (شواهد)

| مورد | نتیجه |
|---|---|
| `npm run build` (vite) روی HEAD | ✅ موفق (۷ ثانیه) |
| `tsc --noEmit` (strict) | ✅ |
| `deno test --allow-env --allow-net --allow-read supabase/tests/` | ✅ **۴۲۷ passed / 0 failed / 1 ignored** |
| CI `PR Verify` @ `b611a3b` | ✅ success (Run `52770794565`) |
| CI `staging-browser-e2e` @ `b611a3b` | ❌ **failure** — فقط تست `۰۸`؛ ریشه: نوار «ارسال رایگان» که حالا از `store_info` سرور می‌آید و تابع روی استیج deploy نشده (۴۰۴ٔ شناخته‌شدهٔ همان فایل) |
| اصلاح تست `۰۸` (دروازهٔ `STAGING_STORE_INFO_READY=1`؛ تطبیق مبالغ دست‌نخورده) | ✅ commit `36df6e4` |
| CI `PR Verify` @ `36df6e4` (Run `52771327653`) | ✅ **success** |
| CI `staging-browser-e2e` @ `36df6e4` (Run `52771316163`) | ✅ **success** |

> صداقت: اصلاح E2E یعنی هم‌راستا کردنِ انتظار با واقعیت محیط (تابع منتشر نشده)، نه ضعیف کردن منطق بیزینس؛ خودِ نوار «خوش‌آمدیِ ۳ میلیون» عمداً fail‑closed شد تا وقتی آستانه از سرور نیاید هیچ وعدهٔ غلطی نشان داده نشود.

## ۹. آنچه **انجام نشد** (عمداً)

- هیچ Deploy/Migration/SQL/تغییر Auth/Secret/OWNER_PHONE/SMTP/Storage/Production.
- Migration #10 (ممنوع)؛ Migration #4 (مجوز جدا لازم است).
- تغییر `src/data/seed.ts` برای حذف `SHIPPING_METHODS` (امن رها شد تا diff کوچک بماند؛ بدون مصرف‌کننده).
- هیچ ورود/ثبت‌نام/سفارش واقعی روی استیج انجام نشد.

## ۱۰. گیت‌های باقی‌مانده برای مالک (۱۲ گام اصلی)

G‑01 deploy تابع استیج · G‑02…G‑09 اعمال هشت migration با مجوز مکتوب · G‑11 تنظیم OWNER_PHONE (فقط در صورت نیاز) + ساخت کاربر سنتتیک · G‑13 تنظیم `YEHJA_EXTRA_ALLOWED_ORIGINS` **فقط روی استیج** · G‑14/G‑15 احراز سنتتیک + نوشتن سنتتیک · G‑16 وضعیت ایمیل سفارش · G‑17 ممنوعیت `cart_remind` تا #10 · G‑18 CI سبز پس از هر تغییر (انجام شد روی این شاخه) · G‑19 پروداکشن خارج از محدوده · G‑20 گزارش BLOCKED صادقانه (این سند).

## ۱۱. جمع‌بندی

**حکم: READY WITH BLOCKERS.** BL‑02 و BL‑04 در کد با تست و CI سبز رفع شدند؛ اما تا مالک مجوز G‑01/G‑02…G‑09/G‑11/G‑13/G‑14/G‑15 را به‌ترتیب ندهد و Runbook بخش C اجرا نشود — که در این مأموریت **قطعاً ممنوع بود** — هیچ تضمین end‑to‑end روی استیج وجود ندارد و Migration #10 همچنان ممنوع است.
