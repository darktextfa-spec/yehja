# آمادگی Admin API روی Staging — بررسی و آماده‌سازی قبل از Deploy

> **وضعیت: «فقط بررسی و مستندات؛ هیچ Deploy/Migration/SQL در این مأموریت اجرا نشد.»**
> تاریخ: **۲۰۲۶-۱۲-۰۸ (Asia/Tehran)** · شاخه: `fix/coupon-production-parity` · HEAD: `87b1a844eb444d195082e51de04c7aae21bd6874`
> محدودهٔ کد: `supabase/functions/admin-api/index.ts` (۲٬۷۹۵ خط، ~۱۹۸ KB؛ تنها فایل تابع) + `supabase/tests/` + `supabase/migrations/` + قراردادهای Frontend (`src/lib/orderApi.ts`، `src/lib/orderOutcome.ts`، `src/lib/storefrontApi.ts`، `src/lib/adminApi.ts`، `src/pages/Checkout.tsx`، `src/data/seed.ts`).
> رفرنس پروژهٔ Staging: `cmxlepeywtauyvvcksib` (Read-only + متادیتا). Production (`mxoklchpsqhkzanaxcxt`) **مطلقاً دست‌نخورده**.
> هیچ Secret/مقدار حساس در این سند نیست؛ نام‌های متغیرها و «ست/نیست» بودن آن‌ها فقط ثبت شده‌اند.

---

## ۱. حکم صریح

### **READY WITH BLOCKERS** — روی کاغذ قابل‌بازنویسی نیست؛ روی مقصد (Staging) امروز قابل اجرای End-to-End نیست.

- **کد `admin-api` برای Deploy روی Staging از نظر ساختاری و قراردادی سالم است** (احراز سمت سرور، گیت‌های fail-closed، مسیر تراکنشی سفارش؛ `admin_api_place_order_test.ts` به‌تنهایی ۱۵۷ `Deno.test` دارد و کل CI شاخه روی HEAD سبز است). هیچ باگ بحرانیِ جدیدِ تصحیح‌کننده در این بررسی پیدا نشد که در این شاخه رفع نشده باشد.
- اما **استیج امروز آمادهٔ استفاده نیست**: تابع اصلاً deploy نشده (۰ تابع Edge)، هیچ‌یک از RPCهای مورد نیاز (`yehja_place_order_transactional`، `yehja_quote_coupon`، `yehja_cancel_order`، `yehja_rate_*`، `yehja_ticket_append_reply`، `yehja_admin_update_coupon`، `yehja_claim_abandoned_carts`) وجود ندارد (تأیید مستقیم با `pg_proc` صِفر بود)، `yehja_rate_limits` ساخته نشده، Migrationهای ۱ تا ۹ِ مخزن روی استیج اعمال نشده‌اند (۱۶ migration پایه تا `20261218083612`؛ پروژه از restore پروداکشن ساخته شده).
- **چک‌اوت COD از سمت Frontend اصلاً قابل موفقیت نیست**: `src/data/seed.ts` روش‌های ارسال با idهای `tipax`/`pishtaz`/`tehran` را سخت‌کد می‌کند؛ ولی `yehja_misc.shippingMethods` روی استیج فقط `ship-standard` (هزینه ۰) دارد. RPC با id نامتناظر `P0003` می‌دهد ⇒ `INVALID_SHIPPING_METHOD` (۴۰۰) ⇒ سفارش ثبت نمی‌شود — **حتی بعد از Deploy**.
- **احراز هویت Staging بسته است**: `external_phone_enabled=false`، `hook_send_sms_enabled=false`، `sms_twilio_*` همه null ⇒ OTP پیامکی ممکن نیست. `external_email_enabled=true` ولی SMTP پیکربندی نشده (`smtp_host=null`)؛ `mailer_autoconfirm=false`؛ `otpStore`/`logs` در misc موجود است ولی Auth واقعیِ قابل اتکا نیست. یعنی حتی با Deploy کامل، ورود کاربر سنتتیک برای place_order/coupon_check/review_submit مسیر تضمینیِ آزمایش‌شده ندارد (تصمیم Auth لازم است — بدون مجوز مالک تغییری داده نشد/نشود).
- **CORS تابع فقط `https://yehja.ir` و `https://www.yehja.ir` را مجاز می‌کند.** تست مرورگری CI (`http://127.0.0.1:4173`) به تابع استیج درخواست **preflight** می‌فرستد که بدون افزودن Origin لوکال/استیج به allow-list مسدود می‌شود — برای E2E مرورگری نیازمند تغییر کوچک کد (افزودن Origin از ENV) یا تست سطح API (غیرمرورگری) است.

پس: **هیچ Deploy در این مأموریت انجام نشده و این سند مجوز Deploy نیست.** قبل از هر E2E احراز هویت/چک‌اوت/دیدگاه‌ها روی استیج، گیت‌های بخش ۸ باید به‌ترتیب و با مجوز صریح طی شوند؛ با هر بلوکرِ باز، حکم «READY FOR STAGING DEPLOY» صادر نمی‌شود. اگر فقط deploy تابع بدون migrations انجام شود ⇒ همهٔ مسیرهای تراکنشی با خطای کنترل‌شده (۵۰۰/۵۰۳ fail-closed) رد می‌شوند — «امن» ولی «بی‌فایده».

| سؤال | پاسخ |
|---|---|
| آیا کد تابع از نظر امنیتی deploy-پذیر است؟ | بله — با قیود این سند |
| آیا امروز می‌توان E2E مرورگری Checkout COD را پاس کرد؟ | **خیر** — BL-01 تا BL-05 باز هستند |
| آیا داده‌ای در این مأموریت نوشته شد؟ | خیر — فقط SELECT/متادیتا روی استیج |
| آیا Production لمس شد؟ | خیر |

---

## ۲. حقایق تأییدشدهٔ Staging (متادیتای خوانده‌شده در این مأموریت)

> زمان‌سنجش: ۲۰۲۶-۱۲-۰۸. فقط متادیتا و SELECT؛ هیچ دادهٔ شخصی در سند آورده نشده است.

| مورد | مقدار واقعی (تأییدشده) |
|---|---|
| تعداد migrationهای اعمال‌شده | ۱۶ (پایه تا `20261218083612`) — **Migrationهای شاخه (۱–۹) و نهایتاً ۱۰ اعمال نشده‌اند** |
| Edge Functions | **۰** (`admin-api` موجود نیست ⇒ `reviews_list_public` در مرورگرها 404 — در E2E Catalog دیده شد و به همین حکم برچسب‌گذاری شد) |
| RPCهای وابستهٔ تابع | **هیچ‌کدام** در `pg_proc` موجود نیست (`yehja_place_order_transactional`, `yehja_quote_coupon`, `yehja_cancel_order`, `yehja_admin_update_coupon`, `yehja_rate_check_and_incr`, `yehja_rate_outcome`, `yehja_ticket_append_reply`, `yehja_claim_abandoned_carts`) |
| RPC/جدول موردنیاز #7 | `yehja_rate_limits` **وجود ندارد** |
| `yehja_tickets` | ستون‌های `user_id`/`ticket_number`/`subject`/`status`/`data` **موجود است** (بازگردانی از restore پایه)؛ Migration #3 برای سیاست‌ها/محدودیت‌ها همچنان توصیه می‌شود |
| `yehja_abandoned_carts` | ستون‌های `claimed_by`/`claim_expires_at` **موجود نیست** ⇒ بدون Migration #9 مسیر claim آباندد-کارت/یادآور کار می‌کند؟ خیر — تابع `yehja_claim_abandoned_carts` هم نیست |
| `yehja_misc` کلیدها | `banners, faqs, logs, otpStore, pages, shippingMethods` |
| `shippingMethods` (دادهٔ واقعی) | یک روش: `id=ship-standard`, `cost=0`, `isActive=true` — **دقیقاً یک روش ارسال** |
| `yehja_settings.main` | `freeShippingThreshold=3000000`، `defaultShippingCost=250000`، `orderEmailNotifications=true`، `welcomeEmailNotifications=true`، sms.provider=demo (credentials خالی) |
| جداول پایه | همهٔ جداول تابع موجودند: `yehja_orders, yehja_coupons, yehja_products, yehja_categories, yehja_misc, yehja_settings, yehja_users, yehja_reviews, yehja_tickets, yehja_abandoned_carts, yehja_audit_logs, yehja_security_events, yehja_email_logs, yehja_secrets, yehja_user_permissions` |
| Auth config | `external_email_enabled=true`، `external_phone_enabled=false`، `hook_send_sms_enabled=false`، `sms_twilio_*=null`، `smtp_*=null`، `site_url=http://localhost:3000`، `mailer_autoconfirm=false`، `jwt_exp=3600`، `rate_limit_email_sent=2` |
| Secretهای Edge (نام‌ها فقط؛ مقادیر دیده/ثبت نشد) | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_PUBLISHABLE_KEYS`, `SUPABASE_SECRET_KEYS`, `SUPABASE_DB_URL`, `SUPABASE_JWKS` — **`OWNER_PHONE` تنظیم نشده**، `ABANDONED_CART_CRON_SECRET` تنظیم نشده، هیچ کلید ایمیل/پیامک/پرداخت/AI تنظیم نشده |

**بازبینی سند `docs/STAGING_PROJECT_READINESS.md`:** موارد «admin-api deploy نشده» و «migrations ۱–۹ اعمال نشده‌اند» با اندازه‌گیری امروز تأیید شدند («هیچ deploy»، «صفر تابع»). یعنی توصیف آن سند هنوز معتبر است.

---

## ۳. دسته‌بندی عملیات (۶۸ عملیات) — احراز، گارد سمت سرور، جدول‌ها، وابستگی به Migration، تست

### ۳.۱ احراز هویت و مدل دسترسی (از خود کد)

- فراخوانی: `action` از query string (پیش‌فرض `health`)؛ `OPTIONS→204`؛ بقیه نیاز به `Authorization: Bearer <access_token>`.
- توکن با `GET /auth/v1/user` به‌ازای ANON_KEY بررسی می‌شود (در خود تابع، مستقل از فرض‌های کلاینت). شماره تلفن نرمال می‌شود (`09…` ۱۱ رقمی)؛ پروفایل اگر نباشد با نقش `customer` **auto-provision** می‌شود.
- گیت پوشاننده: پروفایل `blocked` ⇒ ۴۰۳ برای همهٔ مسیرهای بعداً از gate.
- **owner = `role==='owner'` AND شمارهٔ احرازشده === `OWNER_PHONE` (فقط ENV)** — بدون تنظیم ENV یا شمارهٔ ناهماهنگ ⇒ fail-closed 403 + ثبت `owner_phone_mismatch` در `yehja_security_events`.
- **admin** = owner یا `role==='admin'`؛ **seller** = `role==='seller'` (fail-closed allow-list با `SELLER_ALLOWED_ACTIONS` — فقط مسیرهای self-service مثل همان مشتری؛ هیچ مسیر مدیریتی حتی با `yehja_user_permissions` دستی هم باز نمی‌شود).
- مجوزهای غیر owner با `PERMISSION_KEYS` از جدول `yehja_user_permissions` (پیش‌فرض‌های نقش اگر سند permissions نباشد)؛ نقشهٔ کامل `PERM_ACTIONS` در کد موجود است و هر action مدیریتی دقیقاً یکی از این کلیدها را لازم دارد؛ `TEAM_*` و `SECRETS_*` و `conversion_funnel` و `assistant_plan` صراحتاً **owner-only** هستند.

### ۳.۲ Public read (بدون احراز) — ۳ عملیات

| action | متد | خروجی | جدول‌ها | Migration | تست |
|---|---|---|---|---|---|
| `health` | GET | `{ok, service}` | — | ندارد | ندارد (smoke روتین است؛ بدون ریسک) |
| `store_info` | GET | `{faqs, shippingMethods, settings:{name,...whitelist}}` — کلیدهای whitelist شده | `yehja_misc`, `yehja_settings` | ندارد (پایه) | ندارد — خروجی فقط whitelisted؛ PII نمی‌دهد |
| `reviews_list_public` | GET | `{reviews:[…]}` فقط `approved`، نام ماسک‌شده (`maskDisplayName`)، عکس‌ها فقط با prefix مجاز، فیلدهای ثابت | `yehja_reviews` | ندارد (پایه) | ✅ `admin_api_place_order_test.ts` (#۲۵؛ ماسک نام چندحالتی) |

### ۳.۳ Service-internal (فقط cron) — ۱ عملیات

| action | متد | احراز | جدول‌ها/RPC | Migration | تست |
|---|---|---|---|---|---|
| `abandoned_cart_run` | POST | هدر `x-cron-secret` = `getSecret('ABANDONED_CART_CRON_SECRET')` (DB→ENV) | `yehja_abandoned_carts`, `yehja_coupons`, `yehja_orders?` + `rpc/yehja_claim_abandoned_carts` | **#9** (`20261229212000_abandoned_cart_claim.sql`) | ✅ `abandoned_cart_claim_local.mjs` (S1–S10، Embedded-PG) + استاب در `admin_api_place_order_test.ts` (رد/claim-loss/finalize/release) |

### ۳.۴ Authenticated customer / self-service (هر کاربر واردشده؛ `blocked` رد) — ۱۷ عملیات

| action | متد | خروجی/ورودی | جدول‌ها/RPC | Migration | تست |
|---|---|---|---|---|---|
| `cart_sync` | POST | `{id, qty}[]` → subtotal از DB (tile/salePrice) → upsert سبد رهاشدهٔ `user_id=خودت` | `yehja_abandoned_carts`, `yehja_products` | ندارد (پایه) | ✅ استاب (fingerprint/merge/تغییر) |
| `cart_clear` | POST | حذف سبد رهاشدهٔ خود | `yehja_abandoned_carts` | ندارد | ✅ استاب |
| `cart_my` | GET | `{items}` کوتاه‌شده ≤۳۰ | `yehja_abandoned_carts` | ندارد | ✅ استاب |
| `profile_get` | GET | `{profile:pub(...)}` — `pub()` فیلدهای حساس خام را نمی‌دهد | `yehja_users` | ندارد | ✅ استاب |
| `profile_update` | POST | patch محدود (`first/last/province/city/address/email/postal`) → return=representation | `yehja_users` | ندارد | ✅ استاب |
| `profile_sync_phone` | POST | همگام‌سازی شمارهٔ Auth→پروفایل (re-read از `/auth/v1/user`) | `yehja_users` + Auth | ندارد | ✅ استاب |
| `my_orders` | GET | ۵ سفارش آخر `user_id=خودت` (بدون تلفن/دیتابیس دیگران) | `yehja_orders` | ندارد | ✅ استاب |
| `place_order` | POST | **آیتم‌ها+آدرس+کوپن+کلید** → RPC تراکنشی → سفارش (`payment_provider=cod`, `payment_status=pending`, `status=pending` ثابت) | `yehja_orders` + `rpc/yehja_place_order_transactional`, `rpc/yehja_quote_coupon`, `yehja_abandoned_carts`, `yehja_coupons` | **#1** (`…081555_place_order_transactional.sql`) + **#6** (`…29110400_quote_coupon_phone_audience_fail_closed.sql`) برای quoteِ fail-closed | ✅✅ استاب (#۱–#۱۲، P16) + `race_place_order_local.mjs` (شرط‌بندی هم‌زمانی Embedded-PG) + `place_order_outcome_test.ts` (قرارداد کلاینت) + `dedup_order_test.ts` |
| `coupon_check` | POST | `{code, subtotal}` → `{ok, discount}` — با **rate-limit اتمیک DB** قبل از هر خوانش کوپن؛ fail-closed ۵۰۳/۴۲۹/۴۰۰ | `rpc/yehja_rate_check_and_incr`, `rpc/yehja_rate_outcome`, `yehja_coupons`, `rpc/yehja_quote_coupon` | **#7** (`…29210000_coupon_check_rate_limit.sql`) + **#1** (+ **#6** توصیه) | ✅ استاب (#۳۶+) + `rate_limit_local.mjs` (S1–S8 Embedded-PG) |
| `review_submit` | POST | ثبت دیدگاه `pending`؛ `verifiedPurchase` فقط از سفارش‌های `delivered`ِ همان `user_id` (بدون fallback تلفن) | `yehja_reviews`, `yehja_orders` | ندارد (پایه) | ✅ استاب (#۲۶) |
| `review_photo_upload` | POST | data-URL jpeg/png/webp ≤2MB → bucket `review-photos` | Storage | ندارد (bucket در پایه ساخته شده) | ✅ استاب |
| `email_welcome` | POST | ارسال ایمیل خوشامد به خود (skip `@otp.yehja.ir`؛ idempotent با `yehja_email_logs`) | `yehja_email_logs`, `yehja_users` | ندارد | ✅ استاب (forceEmailOk) |
| `email_order_received` | POST | ایمیل تأیید سفارش **فقط برای مالک همان سفارش یا staff**؛ idempotent با `yehja_email_logs` | `yehja_email_logs`, `yehja_orders` | ندارد | ✅ استاب |
| `ticket_create` | POST | ساخت تیکت `TK-######` (۳ retry) | `yehja_tickets` (+`user_id`,`ticket_number` در پایه موجود) | #3 توصیه‌ای (ستون‌ها در استیج هستند؛ `#3` policy/CHECK را همتراز می‌کند) | ✅ استاب |
| `tickets_my` | GET | تیکت‌های خود | `yehja_tickets` | #3 توصیه‌ای | ✅ استاب |
| `ticket_reply` | POST | RPC `yehja_ticket_append_reply` (قفل، `clientRef` برای idempotency، closed-guard P0022) | `rpc/yehja_ticket_append_reply` | **#8** (`…29211000_ticket_append_reply.sql`) | ✅ `ticket_append_reply_local.mjs` (S1–S11) |
| `ticket_close` | POST | بستن فقط تیکت خود؛ noop اگر از قبل بسته | `yehja_tickets` | #3 توصیه‌ای | ✅ استاب |

### ۳.۵ Staff-gated (owner/admin/seller؛ seller با allow-list بالا رد می‌شود) — ۴۷ عملیات

> گیت اول: owner-phone (fail-closed) → سپس seller allow-list → سپس `PERM_ACTIONS`/`isOwner`/`isAdmin`.

| action | متد | لازم | جدول‌ها/RPC | Migration | تست |
|---|---|---|---|---|---|
| `stats` | GET | `reports` | `yehja_orders`, `yehja_products` | ندارد | ✅ استاب |
| `orders` | GET | `orders` | `yehja_orders` | ندارد | ✅ استاب (فیلتر status/limit≤۲۰۰) |
| `update_order` | POST | `orders` | `yehja_orders` + (برای cancel) `rpc/yehja_cancel_order`؛ CAS روی `status=eq.prev`؛ فقط `processing/shipped/delivered/cancelled`؛ **هرگز `payment_status`**؛ گاردِ «paid⇒ لغو ممنوع (۴۰۹ + security_event)»؛ گارد آیتم‌های legacy ⇒ `409 ORDER_ITEMS_LEGACY_INCOMPATIBLE` | لغو: **#2** (`…091500_cancel_order_transactional.sql`)؛ بقیه ندارد | ✅ استاب (#۱۳–#۲۴) + `cancel_order_local.mjs`/`race` در embedded PG (CI) |
| `update_order_data` | POST | `orders` | `yehja_orders` (merge روی `data`) — **lost-update شناخته‌شده (LAUNCH_CLOSURE_PLAN L-07، LOW، ACCEPT RISK)** | ندارد | ✅ استاب |
| `products` | GET | `products` | `yehja_products` | ندارد | ✅ استاب |
| `update_product` | POST | `products` | `yehja_products` | ندارد | ✅ استاب |
| `product_save` | POST | `products_manage` | `yehja_products` | ندارد | ✅ استاب (بخشی) |
| `product_delete` | POST | `products_manage` | `yehja_products` | ندارد | ✅ استاب (بخشی) |
| `categories_list` | GET | `categories` | `yehja_categories` | ندارد | ✅ استاب (بخشی) |
| `category_save` | POST | `categories` | `yehja_categories` | ندارد | ✅ استاب (بخشی) |
| `category_toggle` | POST | `categories` | `yehja_categories` | ندارد | ✅ استاب (بخشی) |
| `coupons_list` | GET | `coupons` | `yehja_coupons` | ندارد | ✅ استاب |
| `coupon_save` | POST (کوپن موجود) / POST (کوپن جدید) | `coupons` | `rpc/yehja_admin_update_coupon` (موجود)؛ مستقیم (جدید؛ شمارنده‌ها صریح صفر) | **#5** (`…27120000_coupon_admin_update_transactional.sql`) | ✅ استاب (#۲۹، #۳۰، #۳۲، #۳۹) |
| `coupon_toggle` | POST | `coupons` | `rpc/yehja_admin_update_coupon` | **#5** | ✅ استاب (#۲۹، #۳۷) |
| `coupon_delete` | POST | `coupons` | `yehja_coupons` (حذف مستقیم) | ندارد | ✅ استاب |
| `reviews_list` | GET | `reviews` | `yehja_reviews` | ندارد | ✅ استاب |
| `review_set_status` | POST | `reviews` | `yehja_reviews` | ندارد | ✅ استاب |
| `review_delete` | POST | `reviews` | `yehja_reviews` | ندارد | ✅ استاب |
| `misc_get` | GET | `content` | `yehja_misc` | ندارد | ✅ استاب (بخشی) |
| `misc_set` | POST | `content` | `yehja_misc` | ندارد | ✅ استاب (بخشی) |
| `settings_get` | GET | `settings` | `yehja_settings` | ندارد | ✅ استاب |
| `settings_patch` | POST | `settings` | `yehja_settings`؛ فقط `SAFE_SETTINGS_KEYS` (whitelist در کد) | ندارد | ✅ استاب |
| `audit_logs_list` | GET | `logs` | `yehja_audit_logs` | ندارد | ✅ استاب (بخشی) |
| `carts_abandoned_list` | GET | `orders` | `yehja_abandoned_carts` | ندارد | ✅ استاب (بخشی) |
| `cart_remind` | POST | `orders` | `rpc/yehja_claim_abandoned_carts` + `yehja_abandoned_carts` + `yehja_coupons` (issue کوپن یک‌بارمصرف برای سبد) | **#9**؛ ضامن یکتاییِ issue **#10** — **#10 مطلقاً ممنوع** | ✅ `abandoned_cart_coupon_unique_local.mjs` (S1–S7) — ولی تا نبودنِ #10، هم‌زمانی issue قطعی نیست ⇒ **cart_remind روی استیج توصیه نمی‌شود** |
| `conversion_funnel` | GET | **owner-only** | `yehja_orders`, `yehja_abandoned_carts`, `yehja_products` | ندارد | ✅ استاب (بخشی) |
| `sms_logs_list` | GET | `logs` | `yehja_email_logs`/جدول لاگ پیامک (رجوع به پیاده‌سازی) | ندارد | ✅ استاب (بخشی) |
| `security_events_list` | GET | `logs` | `yehja_security_events` | ندارد | ✅ استاب (بخشی) |
| `email_status` | GET | `email` | `yehja_secrets`/وضعیت provider | ندارد | ✅ استاب (بخشی) |
| `email_broadcast_count` | GET | `email` | `yehja_users` | ندارد | ✅ استاب (بخشی) |
| `email_logs_list` | GET | `email` | `yehja_email_logs` | ندارد | ✅ استاب (بخشی) |
| `email_send` | POST | `email` | Resend + `yehja_email_logs` | ندارد | ✅ استاب (forceEmailOk) |
| `email_broadcast` | POST | `email` | Resend + `yehja_email_logs` | ندارد | ✅ استاب |
| `assistant_plan` | POST | **owner-only** | چابکان/OpenAI-سازگار از `getSecret('CHABOKAN_AI_API_KEY'|'OPENAI_API_KEY')`؛ ابزارهای خواندن داخلی (`assistantReadTool`) | ندارد (کلید AI لازم؛ در استیج ست نیست) | ✅ استاب (بخشی) |
| `secrets_list` | GET | **owner-only** | `yehja_secrets` (فقط `is_set`/`source`/label؛ مقدار sensitive برنمی‌گردد) | ندارد | ✅ استاب |
| `secrets_update` | POST | **owner-only** | `yehja_secrets`؛ کلید فقط از whitelist `SECRET_REGISTRY`؛ `OWNER_PHONE` فقط ENV (رد ذخیره‌سازی جدولی) | ندارد | ✅ استاب |
| `secrets_clear` | POST | **owner-only** | `yehja_secrets` | ندارد | ✅ استاب |
| `team_list` | GET | **owner-only** | `yehja_users` | ندارد | ✅ استاب (بخشی) |
| `team_create` | POST | **owner-only** | `yehja_users` + Auth admin API | ندارد | ✅ استاب (بخشی) |
| `team_update` | POST | **owner-only** | `yehja_users` | ندارد | ✅ استاب (بخشی) |
| `team_set_blocked` | POST | **owner-only** | `yehja_users` (block) | ندارد | ✅ استاب (بخشی) |
| `team_set_role` | POST | **owner-only** | `yehja_users` | ندارد | ✅ استاب (بخشی) |
| `team_reset_password` | POST | **owner-only** | `yehja_users` + Auth | ندارد | ✅ استاب (بخشی) |
| `team_update_permissions` | POST | **owner-only** | `yehja_user_permissions` | ندارد | ✅ استاب (بخشی) |
| `tickets_list` | GET | `isAdmin` | `yehja_tickets` | #3 توصیه‌ای | ✅ استاب |
| `ticket_admin_reply` | POST | `isAdmin` | `rpc/yehja_ticket_append_reply` | **#8** | ✅ `ticket_append_reply_local.mjs` (S1–S11) |
| `ticket_admin_close` | POST | `isAdmin` | `yehja_tickets` | #3 توصیه‌ای | ✅ استاب |

**جمع:** Public ۳ + Service-internal/cron ۱ + Self-service ۱۷ + Staff-gated ۴۷ = **۶۸ عملیات** (تطبیق با `grep` روی `action ===` در کد). هیچ action ای خارج از این جدول‌ها/گیت‌ها یافت نشد.

---

## ۴. مسیر Checkout / COD — بررسی ویژه

| الزامات مأموریت | وضعیت در کد | محل اثبات |
|---|---|---|
| قیمت از DB محاسبه شود، نه مرورگر | ✅ سرور: `price` و `salePrice` (فقط اگر `>0` و `<price`) از `yehja_products` می‌خواند؛ حتی `subtotal` سبد رهاشده هم سروری است | RPC `…081555…sql` (`v_unit`) + `index.ts` `cart_sync` |
| موجودی سمت سرور | ✅ قفل `FOR UPDATE` با ترتیب id (ضد deadlock)؛ اعتبارسنجی `stock >= qty`؛ کسر در همان تراکنش؛ خطای P0001 → ۴۰۹ | همان Migration؛ `index.ts` (map به `INSUFFICIENT_STOCK`) |
| سفارش فقط یک‌بار ثبت شود | ✅ سه لایه: (۱) پیش‌بررسی `user_id + data->>'idempotencyKey'` در تابع؛ (۲) ایندکس یکتای سازگار `yehja_orders_user_idempotency_key` در Migration #1؛ (۳) dedup داخل RPC + بررسی race (`canonicalFromStored`) و بازگشت بدون هیچ اثر جانبی | `index.ts` (place_order) + Migration #1 + تست‌های #۲، #۱۲، race_place_order |
| عدم ایجاد وضعیت پرداخت جعلی | ✅ تابع `place_order` هیچ `payment_status` از ورودی نمی‌خواند؛ INSERT همیشه `payment_provider='cod'`, `payment_status='pending'`, `status='pending'`. فقط `update_order` می‌تواند `processing/shipped/delivered/cancelled` بگذارد؛ `paid/refunded` هرگز ثبت نمی‌شود؛ لغو سفارش «paid» قبل از RPC با ۴۰۹ + `security_events` مسدود (`order_cancel_blocked_paid_order`)؛ RPC هم با `P0009` دوباره رد می‌کند | `index.ts` + Migration #1 + Migration #2 + تست‌های #۱۳–#۲۴، #۲۷ |
| COD مطابق طراحی واقعی | ✅ «پرداخت درب محل»؛ `note_internal` = «پرداخت هنگام تحویل…»؛ هیچ مبلغی از کلاینت مبنای حقیقت نیست؛ کیف‌پول مشتری در مسیر سفارش لمس نمی‌شود | `AppContext.tsx` (completeOrder؛ paymentMethod ثابت «پرداخت درب محل»؛ «walletCharge» جداست) + RPC |
| خطای درخواست → پاسخ قابل‌فهم | ✅ نگاشت کدهای پایدار: `P0001→409 INSUFFICIENT_STOCK`، `P0002→400 INVALID_ORDER`، `P0003→400 INVALID_SHIPPING_METHOD`، `P0004→400 ORDER_PRODUCT_UNAVAILABLE`، `22023→400 INVALID_ORDER_REQUEST`؛ هر خطای دیگر → ۵۰۰ با `tracking` و **بدون ادعای «ثبت نشد»** (ابهام مجاز است؛ Attempt در کلاینت حفظ می‌شود) | `index.ts` + `src/lib/orderOutcome.ts` (allowlist صریح + `ambiguous`) + تست #P16 |
| امضای متنیِ کلید idempotency | ✅ در عملگر Edge (`RAW_IDEM`) و داخل RPC؛ قرارداد `^[A-Za-z0-9][A-Za-z0-9_:.-]{7,79}$`؛ طول ۸–۸۰؛ کلاینت با `genIdempotencyKey` + fingerprint تلاش می‌کند و تلاش مبهم هرگز کلید را عوض نمی‌کند | `index.ts` + `src/lib/idempotency.ts` + `src/lib/orderApi.ts` + `supabase/tests/idempotency_test.ts` + `checkout_refresh_lifecycle_test.ts` |
| مصرف کوپن | ✅ در **همان تراکنش** (پس از `yehja_quote_coupon`؛ قفل ردیف کوپن؛ شمارندهٔ پایدار `usedByPhoneCounts`؛ fail-closed روی دادهٔ خراب)؛ هیچ PATCH کوپنی بعد از ثبت سفارش باقی نمی‌ماند | Migration #1 (+#6) + `index.ts` + تست‌های #۲۸–#۳۹ |
| ارسال رایگان/آستانه | ✅ فقط از `yehja_settings.main` (`freeShippingThreshold`) — در استیج `3000000` است (هم‌تراز seed کلاینت) | RPC #1 |
| روش ارسال | 🔸 **شکستن قرارداد — BL-02** (بخش ۵.۳) | `Checkout.tsx` + seed `SHIPPING_METHODS` vs `yehja_misc.shippingMethods` (واقعی: فقط `ship-standard` هزینه ۰) |

**نتیجهٔ بخش ۴:** از نظر امنیتی و یکپارچگی داده، COD «سالم» است؛ **اما روی استیج امروز اصلاً قابل تکمیل نیست** و حتی بعد از Deploy هم بدون تصمیم روی BL-02/BL-03 تکمیل نمی‌شود.

---

## ۵. تطبیق Frontend ↔ Admin API

### ۵.۱ عملیاتی که Frontend واقعاً صدا می‌زند (زنده در کد)

| Frontend | Action | انتظار پاسخ | واقعیت امروز استیج |
|---|---|---|---|
| PDP (`storefrontApi.ts`) `fetchPublicReviews` | `reviews_list_public` (بدون احراز) | `{reviews:[…]}` یا `{ok:false}` | **404** (تابع deploy نشده) ⇒ UI «هیچ دیدگاهی نیست» — بی‌خطا ولی خالی |
| PDP `submitReviewRemote` | `review_submit` (احراز) | `{ok:true}` | 401/404 — غیرقابل تست |
| Checkout `coupon_check` | `coupon_check` (احراز) | `{ok,discount}` | **503 fail-closed** (نبود RPC/جدول) |
| Checkout `place_order` | `place_order` (احراز) | سفارش | **500 ORDER_RPC_FAILED** (نبود RPC) — با کلید حفظ‌شده |
| پنل مدیریت (`adminApi.ts`) | `stats, orders, update_order, update_order_data, products, update_product, coupons_list, coupon_save/toggle/delete, reviews_list, review_set_status, review_delete` | — | همگی 404 — پنل مدیریت بی‌فایده |
| صفحات کاربری (تیکت/سبد/پروفایل/سفارش‌ها) | **هیچ call-sitesای در کد نیست** (`ticket_create`, `cart_sync`, `profile_get`, `my_orders`, …) | — | پیاده‌سازی‌شده ولی **مشتری ندارد** — برای این ماموریت ریسک نیست، ولی ادعای «کار می‌کنند» هم بدون E2E نباید بشود |

### ۵.۲ قرارداد درخواست/پاسخ — نکته‌های مهم

- `ADMIN_API_URL = VITE_SUPABASE_URL + '/functions/v1/admin-api'` (`src/lib/env.ts`) ⇒ بیلد استیج خودکار به استیج اشاره می‌کند. ✅
- هدرها: `Authorization`, `Content-Type` — با CORS allow-list تابع (فقط `yehja.ir`/`www.yehja.ir`) ⇒ **هر Origin دیگری (مثلاً `http://127.0.0.1:4173` یا نشانی preview) preflight را رد می‌کند** — BL-04.
- خطاها: کلاینت `orderOutcome` فقط کد allowlist + status دقیق را «قطعی» می‌داند؛ بقیه «مبهم» ⇒ Attempt حفظ؛ هیچ سفارشی گم نمی‌شود. ✅
- `store_info`/`reviews_list_public` عمومی‌اند ⇒ بدون توکن هم کار می‌کنند (بعد از deploy). ✅
- Frontend هرگز `payment_status`/`subtotal` خود را به‌عنوان حقیقت نمی‌فرستد (کلاینت فقط انتخاب‌ها را می‌فرستد). ✅

### ۵.۳ شکست‌های قراردادی (بلوکرها)

| شناسه | شکست | شواهد | اثر |
|---|---|---|---|
| **BL-01** | `admin-api` روی استیج **اصلاً deploy نشده** (۰ تابع Edge؛ `reviews_list_public` در مرورگرها 404) | `list_edge_functions(cmxlepeywtauyvvcksib)` = `[]` | همهٔ مسیرها 404؛ پنل مدیریت/دیدگاه/چک‌اوت غیرفعال |
| **BL-02** | `SHIPPING_METHODS` در seed (`tipax/pishtaz/tehran`) با `yehja_misc.shippingMethods` استیج (`ship-standard` هزینه ۰) تطبیق ندارد | `src/data/seed.ts` خطوط ~۹۸ + خروجی واقعی `yehja_misc` | `place_order` با `P0003` رد می‌شود ⇒ **Checkout COD غیرممکن**؛ هزینهٔ نمایش داده‌شده (۳۵٬۰۰۰/۴۵٬۰۰۰/۵۵٬۰۰۰) با **۰ واقعی** و `defaultShippingCost=250000` بی‌ربط است |
| **BL-03** | نمایش `freeShippingMin` در UI از state محلی (پیش‌فرض ۳٬۰۰۰٬۰۰۰) می‌آید نه از `store_info` — تصادفاً با `yehja_settings.freeShippingThreshold=3000000` برابر است ولی مستقل و فوری‌آزمن نیست | `AppContext.tsx` + `Checkout.tsx` + `CartDrawer.tsx` | فعلاً هم‌تراز؛ هر تغییر سمت سرور بی‌اثر بر UI می‌شود — بهبود پیشنهادی، نه بلوکر |
| **BL-04** | CORS allow-list تابع فقط دامنهٔ پروداکشن را قبول دارد | `index.ts` سرِ فایل (`ALLOWED_ORIGINS`) | E2E مرورگری CI روی استیج (Origin لوکال) preflight را رد می‌کند؛ `localhost` هم در list نیست |
| **BL-05** | هیچ مسیر احرازِ قابل‌اتکای استیج نیست (phone خاموش؛ SMTP خالی؛ default mailer نامعلوم؛ `sms_test_otp=null`) | `get_auth_config` استیج | `place_order`/`coupon_check`/`review_submit`/پنل مدیریت برای هیچ حساب سنتتیکی عملی نیست — E2E قفل است تا مالک مسیر Auth سنتتیک را انتخاب/مجوز کند (مثلاً email+test OTP یا fixture Auth) |

---

## ۶. باگ‌های بحرانی و تست‌های بازتولیدکننده

### ۶.۱ باگ‌های بحرانیِ **قبلاً رفع‌شده** که تست بازتولیدکننده دارند (در این شاخه؛ تأیید CI سبز روی HEAD `87b1a84`)

| باگ (AUDIT) | تست بازتولیدکننده (سبز در CI) |
|---|---|
| AUDIT-01 «کوپن phone-audience fail-open» | `supabase/tests/quote_coupon_phone_audience_local.mjs` S1–S19 (Embedded-PG) + استاب `#۳۱`, `#۳۴`, `#۳۵` |
| AUDIT-02 «brute-force coupon_check / نبود rate-limit» | `rate_limit_local.mjs` S1–S8 + استاب (429/503/قفل ۱۰ شکست) |
| ثبت سفارش هم‌زمان / lost race | `race_place_order_local.mjs` (Embedded-PG) + استاب `#۲` (dedup) + `#۱۲` |
| نگاشت خطا به قرارداد پایدار | `admin_api_place_order_test.ts` **#P16** (P0001..P0004, 22023, کد ناشناخته) |
| «paid لغو شود و موجودی برگردد» | استاب `#۲۷` + گاردِ `order_cancel_blocked_paid_order` + `P0009` |
| dedup ولی payload متفاوت (سو استفاده از کلید) | استاب (mismatch ⇒ ۴۰۹ + `security_events` + `audit`) |
| `payment_status` از مرورگر/endpoint نوشته شود | استاب `#۱۹`، `#۲۳` (CAS/نهایی) — «هرگز payment_status نوشته نمی‌شود» |
| دیدگاه «خرید تأییدشده» با تلفنِ سفارش دیگری | استاب (`review_submit` فقط `delivered`ِ همان `user_id`) |
| Coupon admin race / overwrite `data` | استاب `#۲۹`, `#۳۰`, `#۳۲`, `#۳۷`, `#۳۸` + `yehja_admin_update_coupon` (#5) |

### ۶.۲ موارد **جدید** این بررسی (با شدت و وضعیت)

| شناسه | مورد | شدت | تست بازتولیدکننده | حکم |
|---|---|---|---|---|
| BL-02 | شکست قرارداد ارسال (seed ↔ misc) ⇒ `place_order` با P0003 رد می‌شود | **بحرانی برای استیج** (عملیاتی می‌شود اما سفارش ثبت نمی‌شود؛ بدون فساد داده) | نیازمند تست تطبیق میان‌لایه‌ای که در CI وجود ندارد؛ دلیل معلولی آن در کد قابل بازتولید است (P0003 ⇒ ۴۰۰) ولی هیچ تستی این جفت (seed ↔ `yehja_misc` واقعی استیج) را چک نمی‌کند | نیازمند **تصمیم مالک**: یا فرانت به `store_info` وصل شود، یا `shippingMethods` استیج با idهای مورد انتظار همگام شود، یا هر دو |
| BL-04 | CORS فقط پروداکشن | متوسط (deploy/E2E) | تست مرورگری پس از deploy خواهد داشت؛ در CI قابل تکثیر با `Origin: http://127.0.0.1:4173` روی preflight | تغییر کوچک کد لازم است (افزودنی از ENV، مثل `YEHJA_EXTRA_ALLOWED_ORIGINS`) — **فقط با مجوز** |
| L-07 | `update_order_data` lost-update | LOW (بدون اثر مالی) | ندارد (accepted) | عیناً از LAUNCH_CLOSURE_PLAN منتقل شد؛ قبول ریسک مکتوب معتبر است |
| — | `cart_remind` issue هم‌زمان کوپن بدون یکتایی (نبود #10) | متوسط | `abandoned_cart_coupon_unique_local.mjs` اثر نبود #10 را نشان می‌دهد | **#10 مطلقاً ممنوع** ⇒ تا تصمیم مالک، `cart_remind` روی استیج اجرا نشود |

### ۶.۳ تست‌های موجود ولی **BLOCKED در این محیط محلی** (نه PASS)

- `npm test` / `test:admin-api` / harnessهای Embedded-PG (`quote_coupon_phone_audience_local`, `rate_limit_local`, `ticket_append_reply_local`, `abandoned_cart_claim_local`, `abandoned_cart_coupon_unique_local`, `race_place_order_local`, `cancel_order_local`) در این ماشین اجرا نشدند؛ **`deno` نصب نیست.** وضعیت آن‌ها در CI آخرین اجرای شاخه: **PR Verify 52765884815 — SUCCESS** و **staging-browser-e2e 52765875241 — SUCCESS** روی `87b1a84`. محلی: `npx tsc --noEmit` ✅ و `node scripts/check-public-env.mjs` ✅.
- هیچ تستی با Supabase واقعی/Secret استیج اجرا نشد (و نباید بشود بدون مجوز). **همهٔ چنین مواردی BLOCKED هستند نه PASS.**

### ۶.۴ تست‌های گم‌شده (پیشنهاد، بدون پیاده‌سازی در این مأموریت)

1. تست قرارداد «روش‌های ارسال»: بررسی اینکه `src/data/seed.ts` با منبع حقیقت (misc/settings) هم‌تراز است (یا حذف seed و استفاده از `store_info`).
2. تست CORS preflight برای Origin استیج/لوکال (پس از تصمیم BL-04).
3. تست E2E احراز→سبد→`coupon_check`→`place_order`→`my_orders` روی استیج (پس از BL-05 + مجوز).
4. Smoke پس از deploy: `health`, `store_info`, `reviews_list_public` (GET عمومی) و مسیر خطای کنترل‌شدهٔ `coupon_check` بدون RPC (۵۰۳) حتی قبل از migrations.

---

## ۷. برنامهٔ Deploy مستقل Staging (فقط برنامه — **اجرا نشود بدون مجوز جداگانه**)

### ۷.۱ پیش‌نیازهای عمومی

1. **مجوز صریح مالک** برای deploy تابع + اعمال migrationهای مشخص روی استیج (هر migration جداگانه نام‌برده شود).
2. **Backup استیج** تازه (استیج یک restore تولید است؛ «سرور تستی» ≠ «دادهٔ دورریختنی»): snapshot دیتابیس + ثبت اثر Download قبل از هر تغییر؛ تأیید بازیابی حداقل یک‌بار در گذشته ثبت شده (V-1..V-13 در `STAGING_PROJECT_READINESS.md`).
3. **Dry-run بازبینی‌شده** با artifact حاوی فقط Migrationهای مجاز؛ **Migration #10 حذف/جداسازی قطعی**؛ **#4 فقط با مجوز جداگانه**؛ `db push` بدون bookkeeping ممنوع.
4. **ترتیب اعمال Migrationها** (بومی‌سازی filesystem، وابستگی‌ها معتبر):
   `#1 (…081555 place_order) → #6 (…29110400 quote phone fail-closed) → #2 (…091500 cancel) → #3 (…093000 support_tickets) → #8 (…29211000 ticket_append_reply)`
   سپس `#5 (…27120000 coupon_admin_update)`، `#7 (…29210000 rate_limit)`، `#9 (…29212000 abandoned_cart_claim)` به‌ترتیب filesystem؛ **#4 (RLS) فقط با مجوز جدا؛ #10 هرگز.**
5. **راستی‌آزمایی post-migration** (SELECTهای ساده): وجود RPCها در `pg_proc`، وجود `yehja_rate_limits` + RLS، grants فقط `service_role` برای تابع‌های حساس.

### ۷.۲ Deploy تابع

- `supabase functions deploy admin-api --project-ref cmxlepeywtauyvvcksib` (یا مسیر مورد توافق مالک؛ CLI روی دستگاه مالک/CI با `SUPABASE_ACCESS_TOKEN`).
- **بدون هیچ تغییر Auth/Secret/Storage/Database؛ بدون لمس پروداکشن؛ بدون تغییر سایت Auth.**
- verify_jwt داشبورد: تابع از توکن دلخواه `Bearer` می‌پذیرد؛ وضعیت `verify_jwt` (باید OFF یا طبق الگوی موجود) قبل از deploy در داشبورد بازبینی شود — این مورد روی پروداکشن v28 هم همین‌طور بوده است.

### ۷.۳ متغیرها و Secretها (فقط نام‌ها؛ هیچ مقداری لازم نیست/نباید اینجا باشد)

**ضروری برای کارکرد کامل:**
| نام | نقش | وضعیت استیج امروز |
|---|---|---|
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` | خودکار توسط پلتفرم ست می‌شوند | ✅ موجود (متادیتا) |
| `OWNER_PHONE` | احراز هویت نقش owner (فقط ENV) | ❌ **تنظیم نشده** ⇒ owner = هیچ‌کس (fail-closed) تا تنظیم شود — تنظیمش مجوز جدا دارد |
| `ABANDONED_CART_CRON_SECRET` | فعال‌سازی `abandoned_cart_run`/`cart_remind` | ❌ نیست — اختیاری؛ بدون آن cron رد می‌شود (امن) |

**اختیاری (سرویس‌های جانبی؛ بدون آن‌ها مسیرها degrade می‌شوند ولی ثبت سفارش COD سالم می‌ماند):**
| نام | نقش | یادداشت |
|---|---|---|
| `RESEND_API_KEY`, `RESEND_FROM` | ایمیل | `orderEmailNotifications=true` در استیج ⇒ سفارش COD ایمیل می‌خواهد؛ بدون کلید: ارسال fail می‌شود و فقط در `yehja_email_logs` ثبت می‌شود (سفارش ثبت می‌شود؛ ایمیل نه) — یا موقتاً با مجوز مالک `orderEmailNotifications=false` شود (تغییر settings — مجوز لازم است) |
| `KAVENEGAR_API_KEY`, `KAVENEGAR_TEMPLATE` | پیامکِ سیستمی تابع | sms.provider=demo در استیج ⇒ مسیر SMS تابع هم بدون کلید no-op/fail است |
| `CHABOKAN_AI_API_KEY` / `OPENAI_API_KEY` (+BASE_URL/MODEL) | assistant_plan | ❌ نیست ⇒ دستیار مالک ۵۰۲ می‌دهد — بدون اثر بر COD |
| کلیدهای پرداخت (ZIBAL/ZARINPAL/SNAPPAY/DIGIPAY/TOROBPAY) | درگاه آنلاین | **برای این ماموریت لازم نیست** (COD فقط)؛ `shaparak_demo` در settings است اما مسیر پرداخت آنلاین در این شاخه اصلاً پیاده نشده است |

**هرگز**: service_role یا هر Secret سمت سرور در Frontend/بیلد عمومی قرار نگیرد؛ در این سند و هیچ فایلی ذخیره نشود.

### ۷.۴ راستی‌آزمایی پس از Deploy (به‌ترتیب)

1. `GET https://cmxlepeywtauyvvcksib.supabase.co/functions/v1/admin-api?action=health` ⇒ `{ok:true, service:'yehja-admin-api'}` (بدون احراز).
2. `GET …?action=store_info` ⇒ کلیدهای whitelisted. `GET …?action=reviews_list_public&productId=<id واقعی استیج>` ⇒ `{reviews:[…]}` (فعلاً آرایهٔ خالی).
3. `GET/POST` با توکن یک **کاربر سنتتیک استیج** (پس از BL-05): `profile_get` ⇒ ۲۰۰؛ `coupon_check` ⇒ بسته به کدهای موجود ۲۰۰/۴۰۰ (نه ۵۰۳ پس از #7) ؛ `place_order` با آیتم معتبر ⇒ ۲۰۰ و سفارش `cod/pending` — **این قدم نوشتن است ⇒ فقط با مجوز صریح مالک و با حساب سنتتیک**.
4. اگر BL-04 رفع نشد، راستی‌آزمایی‌ها با `curl` (بدون Origin) انجام شوند؛ E2E مرورگری تا رفع BL-04/BL-05 **اجرا نشود**.
5. پنل مدیریت با ورود سنتتیکِ owner (تنظیم `OWNER_PHONE` لازم) ⇒ `stats`, `orders` ⇒ ۲۰۰. بدون تنظیم OWNER_PHONE همهٔ مسیرهای owner fail-closed می‌مانند — **رفتار درست است**.

### ۷.۵ Rollback

- Deploy تابع: redeploy نسخهٔ قبلی (در صورت وجود) یا `functions delete admin-api` استیج (همهٔ مسیرها 404 می‌شوند؛ هیچ داده‌ای تغییر نمی‌کند).
- Migrationها: استیج restore = خط مبنا؛ هر migration «فایل-forward-fix» دارد؛ #1 ایندکس legacy را Drop می‌کند (غیرقابل‌بازگشت بی‌اثر)؛ توصیهٔ اصلی: **قبل از deploy گرفتن snapshot؛ rollback = restore snapshot استیج** (نه دستکاری دستی schema).
- `#4`: re-create policyها طبق بخش rollback `STAGING_PROJECT_READINESS.md` (فقط اگر مالک بعداً اجرا کند).

---

## ۸. گیت‌های مجوز موردنیاز (چک‌لیست مالک)

| شناسه | گیت | وابسته به / بلاک می‌کند |
|---|---|---|
| G-01 | مجوز **Deploy تابع** `admin-api` روی استیج | راه‌اندازی همهٔ مسیرها |
| G-02 | مجوز **Migration #1** (place_order transactional) روی استیج + backup تأییدشده | place_order/coupon_check/cancel |
| G-03 | مجوز **Migration #6** (quote phone fail-closed) — بعد از #1 | fail-closed کوپن |
| G-04 | مجوز **Migration #2** (cancel transactional) | لغو تراکنشی سفارش |
| G-05 | مجوز **Migration #3** (support_tickets: policies/CHECK) | تیکت‌ها همتراز |
| G-06 | مجوز **Migration #8** (ticket_append_reply) — بعد از #3 | پاسخ تیکت اتمیک |
| G-07 | مجوز **Migration #5** (coupon_admin_update) | coupon_save/toggle ادمین |
| G-08 | مجوز **Migration #7** (rate_limits + RPCها) | coupon_check به‌جای ۵۰۳ |
| G-09 | مجوز **Migration #9** (abandoned_cart_claim) | abandoned_cart_run / cart_remind |
| — | **Migration #10 — ممنوع (هیچ گیت این مأموریت آن را مجاز نمی‌کند)** | cart_remind یکتاسازی |
| G-10 | **تصمیم + مجوز Migration #4** (RLS tightening) — جدا از deployment تابع؛ اثر بر catalog اگر فرانت مستقیم بخواند (الان نمی‌خواند) | بستن enumeration |
| G-11 | تنظیم `OWNER_PHONE` به‌عنوان Secret Edge روی استیج (فقط با مجوز؛ مقدار هرگز در سند/لاگ) | نقش owner/admin |
| G-12 | تصمیم **BL-02 (روش‌های ارسال)**: همگام‌سازی seed با `shippingMethods` (کد فرانت) یا افزودن روش‌ها به misc (دادهٔ استیج) — **تصمیم مالک؛ هر دو نیازمند اقدام** | Checkout COD |
| G-13 | تصمیم **BL-04 (CORS)**: افزودن Origin استیج/لوکال از ENV (تغییر کوچک تابع + redeploy) یا تست API-level | E2E مرورگری |
| G-14 | تصمیم **BL-05 (Auth سنتتیک استیج)**: مسیر ورود سنتتیک (مثلاً email OTP با smtp تنظیم‌شده یا fixture) **بدون احراز واقعی پروداکشن** | E2E احراز/place_order |
| G-15 | مجوز **نوشتن سنتتیک** روی استیج (place_order واقعی، review_submit، ticket_create) — حساب‌های throwaway، نه دادهٔ واقعی | E2E Checkout |
| G-16 | تنظیم موقت `orderEmailNotifications=false` یا کلید Resend برای استیج (یا قبول «ایمیل fail ولی سفارش ثبت می‌شود») | تجربهٔ COD |
| G-17 | رفتار `cart_remind` تا تعیین تکلیف #10: غیرفعال ماندن | جلوگیری از issue تکراری کوپن |
| G-18 | اجرای مجدد CI کامل روی شاخه پس از هر تغییر کد (BL-04 و احتمالاً BL-02) + تأیید `tsc/build/tests` | سلامت فرانت |
| G-19 | **Production: دست‌نخورده می‌ماند** — هیچ گیت این فهرست شامل پروداکشن نیست؛ deploy استیج هرگز مجوز پروداکشن نمی‌دهد | — |
| G-20 | ثبت صریح اهداف «BLOCKED نه PASS» در گزارش هر مرحله (تست‌های نیازمند Resolver/Auth/Write روی استیج) | انضباط راستی‌آزمایی |

---

## ۹. خلاصهٔ تصمیم برای مالک (یک نگاه)

**امروز می‌توان انجام داد (بدون هیچ تغییری):** deploy *برنامهٔ* این سند را بازبینی کند؛ تصمیم‌های G-11 تا G-17 را بگیرد؛ مجوز G-02..G-09 را جدا جدا بدهد؛ snapshot تازه بگیرد.
**نباید انجام شود:** deploy تابع بدون migrationهای مذکور (همه چیز fail-closed 503/500 است — بی‌فایده)؛ اجرای #4 و #10 بدون مجوز جدا/هرگز؛ لمس پروداکشن؛ اجرا یا «PASS» خواندن تست‌های Auth/Write روی استیج بدون G-14/G-15.
**حکم:** تا رفع BL-01 (تابع نیست) و BL-02 (ارسال) و G-02/G-08 (RPCهای تراکنشی/rate-limit) و G-11/G-14 (owner/auth) — سیستم برای E2E checkout آماده **نیست**؛ پس از آن‌ها و با مجوزهای بالا: **READY FOR STAGING DEPLOY** قابل صدور است.

---

## ۱۰. پیوست: راستی‌آزمایی‌های اجراشده در این مأموریت (همگی read-only)

- `npx tsc --noEmit` ⇒ **PASS**؛ `node scripts/check-public-env.mjs` ⇒ **PASS** (`.env.local` فقط URL+کلید عمومی استیج).
- `deno` در این محیط نیست ⇒ `npm test` و harnessها **محلی = BLOCKED**؛ مرجع = CI سبز روی `87b1a84` (**Verify 52765884815**, **staging-browser-e2e 52765875241 — 21 passed**).
- کانتکتور Supabase (استیج، فقط متادیتا/SELECT): `list_migrations` (16)، `list_edge_functions` (0)، `list_secrets` (فقط نام‌ها — مقادیر دیده و عمداً جایی ثبت نشد)، `execute_query` روی `pg_proc` (۰ نتیجه برای RPCهای وابسته)، روی `information_schema.tables/columns`، روی `yehja_misc.shippingMethods`، `yehja_settings.main`. هیچ INSERT/UPDATE/DDL/RPCای اجرا نشد.
- Production: **صفر تماس**. هیچ deploy/migration/تغییر Auth/Secret/Storage انجام نشد. هیچ credential در این سند یا commit بعدی نیست.

**SHA مبنایی این بررسی:** `87b1a844eb444d195082e51de04c7aae21bd6874`
