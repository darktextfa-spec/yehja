# گزارش اجرای فاز A — Migrationهای #1, #2, #3, #5, #6, #7, #8, #9 روی Staging

> تاریخ اجرا: **۲۰۲۶‑۱۲‑۰۸ (Asia/Tehran)** · شاخه `fix/coupon-production-parity` · HEAD در زمان اجرا: `7801bdb` (docs-only؛ این گزارش پس از اجرا commit شد)
> **پروژهٔ هدف: `cmxlepeywtauyvvcksib` («Yehja-new» — ACTIVE_HEALTHY, eu-west-1) — تأیید شد.**
> پروژهٔ Production (`mxoklchpsqhkzanaxcxt` — «yehja Project») **مطلقاً دست‌نخورده**؛ هیچ کوئری‌ای روی آن اجرا نشد.
> Migration #4 (Phase B) و #10 **اجرا نشدند و در مجوز نبودند**؛ تابع Deploy نشده؛ Auth/Secret/Storage/ENV تغییر نکرده است.
> **Backup**: مالک صریحاً اعلام کرد Backup نمی‌خواهد ⇒ این گزارش نبودِ Backup را به‌عنوان **«waiver ریسک بازیابی»** ثبت می‌کند (با مسئولیت مالک). هیچ Backup جدیدی تهیه نشد.
> هیچ Build سفارش/کاربر انجام نشد؛ هیچ داده‌ای نوشته نشد (همهٔ جداول قبل و بعد: ۰ ردیف).

## ۱. پیش‌بررسی‌های اجرا‌شده (read-only)

| چک | نتیجه |
|---|---|
| رؤیت ref پروژه (get_project/list_projects) | ✅ `cmxlepeywtauyvvcksib` = «Yehja-new»؛ prod جدا و دست‌نخورده |
| Edge Functions (list_edge_functions) | ✅ `[]` — هیچ تابعی deploy نشده (deploy خارج از مجوز بود) |
| Migration history (list_migrations) قبل اجرا | ✅ **دقیقاً ۱۶ migration پایهٔ** قبلی (تا `20261218083612`)؛ هیچ‌کدام از ۱۰ فایل مخزن اعمال نشده بود |
| `yehja_orders` | ✅ ۰ ردیف · duplicate `(user_id, idempotencyKey)` = ۰ (پیش‌بررسی داخلی #1 هم pass) |
| `yehja_tickets` | ✅ ۰ ردیف · status نامعتبر وجود ندارد · CHECK ایمن افزوده شد · policy عمومی روی آن نبود و حذف شدند (۰ باقی) · RLS فعال |
| ایندکس‌ها | `yehja_orders_idempotency_key_idx` (legacy unique) موجود و طبق #1 حذف شد؛ `yehja_tickets_ticket_number_key` از قبل موجود بود و #3 با گارد IF NOT EXISTS ردش کرد |
| `yehja_abandoned_carts` | ✅ ستون‌های `claimed_by`/`claim_expires_at` **موجود نبود**؛ #9 اضافه کرد |
| `yehja_rate_limits` | ✅ **موجود نبود**؛ #7 ساخت (RLS فعال، policy عمومی: صفر) |
| `pg_proc` | ✅ فقط توابع پایه موجود بودند (`yehja_decrement_stock`×۲، `yehja_increment_stock`، `yehja_bump_coupon`)؛ هیچ RPC هدفی وجود نداشت |
| کوپن‌های `audience='phone'` | ✅ **۰ عدد** ⇒ fail-closed در #6 هیچ کوپن زنده‌ای را مسدود نمی‌کند |
| `sha256sum` هر ۸ فایل با MANIFEST.json و `scripts/preflight-phase-a.mjs` (PASS) | ✅ تطبیق کامل (جدول بخش ۲) |

## ۲. جدول نتیجهٔ هر Migration

| گام | فایل (sha256 هر دو منبع یکسان) | نسخهٔ ثبت‌شده در history | نتیجه |
|---|---|---|---|
| 1 | `20261227081555_place_order_transactional.sql` · `711d7e47dd99c1a51e0ed543bb7333bc8d0332a9d426af49b0f0e3c01e45e0bf` | `20261230152727` `place_order_transactional` | ✅ اجرا و اعمال شد |
| 2 | `20261227091500_cancel_order_transactional.sql` · `b82477bf057bfa4d492a4902607c4ecc23c8bc5b14b6d6881a631c4bff5ac6a6` | `20261230152745` `cancel_order_transactional` | ✅ |
| 3 | `20261227093000_support_tickets.sql` · `9206566d339a57745b35498c301240c72d37f184224c43c9822b0b92bc95545a` | `20261230152758` `support_tickets` | ✅ |
| 4 | `20261227120000_coupon_admin_update_transactional.sql` · `d21209c4dd6759ec1a023cbf512de5bf80a198a83c0c2d3b7f4a037cfa894fdf` | `20261230152843` `coupon_admin_update_transactional` | ✅ |
| 5 | `20261229110400_quote_coupon_phone_audience_fail_closed.sql` · `291278b14f75483f4f4bb06ba4c018003287cd00869c3ef64a938be01825aecd` | `20261230152917` `quote_coupon_phone_audience_fail_closed` | ✅ |
| 6 | `20261229210000_coupon_check_rate_limit.sql` · `78439eb62a693a7d17bcda6e6e43c44aad893c13b5278fe054ba5ec6ace99c32` | `20261230152938` `coupon_check_rate_limit` | ✅ |
| 7 | `20261229211000_ticket_append_reply.sql` · `bcc0d231b2d509cd940bea27064a0b22d01fd540d107dbea71317d39b2cbc632` | `20261230153000` `ticket_append_reply` | ✅ |
| 8 | `20261229212000_abandoned_cart_claim.sql` · `1629bc995f6cd149dc2348e2d74f74b5d1344681dd33902603ab7a354f32178a` | `20261230153014` `abandoned_cart_claim` | ✅ |

> نام نسخه‌ها نسخهٔ `create_migration` هستند (timestamp اجرای استیج)؛ نام توابع/مهاجرت‌ها با فایل‌ها مطابقت دارد. ترتیب اعمال دقیقاً ترتیب B (همان `apply_sequence` artifact و preflight PASS) رعایت شد؛ #1 قبل از #6؛ #3 قبل از #8؛ هیچ Migration خارج از فهرست وارد صف نشد.

## ۳. راستی‌آزمایی پس از اعمال (واقعیت DB استیج)

- **توابع/RPCها (هر ۸ وجود دارند؛ همه SECURITY INVOKER؛ ACL دقیقاً `postgres + service_role` — هیچ‌کدام EXECUTE عمومی/anon/authenticated ندارند):**
  `yehja_place_order_transactional(p_user_id text, p_customer_name text, p_customer_phone text, p_items jsonb, p_address_line text, p_note text, p_shipping_method_id text, p_coupon_code text, p_idempotency_key text)` ·
  `yehja_quote_coupon(p_code text, p_subtotal bigint, p_phone text)` · `yehja_cancel_order(p_order_id text)` · `yehja_admin_update_coupon(p_id text, p_expected_used_count integer, p_fields jsonb)` · `yehja_rate_check_and_incr(p_key text, p_limit integer, p_window_seconds integer)` · `yehja_rate_outcome(p_key text, p_success boolean, p_max_fails integer, p_lockout_seconds integer)` · `yehja_ticket_append_reply(p_ticket_id text, p_body text, p_actor_user_id text, p_is_admin boolean, p_client_ref text)` · `yehja_claim_abandoned_carts(p_worker text, p_limit integer, p_ttl_seconds integer, p_ids text[])`.
- **#1**: ایندکس ترکیبی `yehja_orders_user_idempotency_key` ساخته و اعتبارسنجی شد؛ ایندکس legacy `yehja_orders_idempotency_key_idx` حذف شد؛ trigger `yehja_orders_decrement_stock` روی `yehja_orders` **سالم و متصل است**؛ توابع legacy (`yehja_decrement_stock` ×۲، `yehja_increment_stock`، `yehja_bump_coupon`) EXECUTE عمومی‌شان گرفته شد (postgres+service_role)؛ `yehja_orders_decrement_stock()` حذف شد.
- **#6 (fail-closed کوپن)** روی استیج زنده است: markers «audience فقط all|new|phone»، «phones باید آرایهٔ غیرخالیِ canonical باشد» و «char_length/octet_length(p_phone)=11 + ^09[0-9]{9}$» در source تابع تأیید شد؛ ۰ کوپن audience=phone روی استیج (اثر جانبی: صفر).
- **#3 + #8 (تیکت‌ها)**: CHECK `yehja_tickets_status_check` روی `status ∈ {open, answered, closed}` برقرار؛ policy عمومی روی `yehja_tickets` = **۰**؛ RLS فعال؛ `yehja_ticket_append_reply` مالکیت/idempotency را داخل تابع اعمال می‌کند.
- **#7**: جدول `public.yehja_rate_limits` ساخته شد؛ RLS فعال؛ **هیچ policy عمومی**؛ دو تابع آن فقط `service_role`.
- **#9**: ستون‌های `claimed_by`/`claim_expires_at` اضافه شد؛ ایندکس جزئی `yehja_abandoned_carts_claim_idx` ساخته شد؛ تابع claim (SKIP LOCKED + TTL) فعال است. **cart_remind/abandoned_cart_run اجرا نشده و همچنان تا تعیین تکلیف #10 ممنوع است.**
- **داده**: `yehja_orders`=0، `yehja_tickets`=0، `yehja_rate_limits`=0، `yehja_abandoned_carts`=0 (قبل و بعد یکسان ⇒ هیچ نوشتن/حذف داده رخ نداده).
- **history**: ۱۶ + **۸ = ۲۴ migration** ثبت شد (`place_order_transactional`, `cancel_order_transactional`, `support_tickets`, `coupon_admin_update_transactional`, `quote_coupon_phone_audience_fail_closed`, `coupon_check_rate_limit`, `ticket_append_reply`, `abandoned_cart_claim`).

## ۴. آنچه انجام نشد (عمداً، و طبق مجوز)

- **هیچ** Deploy تابع، تغییر Auth/Secret/OWNER_PHONE/ENV/Storage/pg_cron، ساخت کاربر/سفارش/تیکت/دیدگاه، لمس Production، یا اعمال #4/#10.
- هیچ SQL اصلاحی یا repair دستی؛ هیچ migration خارج از فهرست وارد صف نشد؛ هیچ migration «repair» نشد.
- هیچ خطایی رخ نداد؛ توقف اضطراری لازم نشد؛ هر ۸ migration در اولین تلاش با موفقیت اعمال شدند.

## ۵. آنچه هنوز لازم است (نیازمند مجوز/اقدام جدا)

- **G‑01** Deploy تابع `admin-api` روی استیج (حالا که RPCها موجودند، health/store_info/reviews باید ۲۰۰ بدهند).
- **G‑13** تنظیم `YEHJA_EXTRA_ALLOWED_ORIGINS` فقط روی استیج + redeploy (برای E2E مرورگری).
- **G‑14** ساخت کاربر سنتتیک از Auth Admin API (`example.invalid`) توسط مالک؛ **G‑15** نوشتن سنتتیک فقط پس از آن.
- **G‑16** سیاست ایمیل سفارش (بدون کلید Resend: سفارش ثبت می‌شود، ایمیل fail-closed لاگ می‌شود).
- **G‑17** cart_remind/abandoned_cart_run همچنان **غیرفعال** تا تکلیف #10.
- Clone آنلاین تست‌ها روی استیج (CI شاخه) پس از deploy تابع.

## ۶. حکم نهایی

### **PHASE A COMPLETE — VERIFIED**

هر هشت Migration Phase A روی Staging با ترتیب B و با hashهای تأیید‌شده اعمال شدند؛ رابطهٔ وابستگی #1→#6 و #3→#8 رعایت شد؛ همهٔ توابع هدف وجود دارند، امضای دقیقشان تأیید شد، ACL آن‌ها فقط `postgres + service_role` است؛ history ۲۴تایی است؛ هیچ داده‌ای تغییر نکرده؛ هیچ مرزی از مجوز رد نشده است.
