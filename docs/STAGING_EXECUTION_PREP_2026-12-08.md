# آمادگی اجرای Admin API روی Staging — «مأموریت رفع بلوکرها» (تحلیل + Runbook)

> **وضعیت: فقط تحلیل و آماده‌سازی؛ هیچ Migration/SQL/Deploy/تغییر تنظیمی در این مأموریت اجرا نشد.**
> تاریخ: ۲۰۲۶‑۱۲‑۰۸ · شاخه `fix/coupon-production-parity` · مبنا: HEAD پس از این مأموریت (SHA نهایی در گزارش؛ سند قبلی: `ADMIN_API_STAGING_READINESS_2026-12-08.md`)
> پروژهٔ Staging: `cmxlepeywtauyvvcksib` (فقط‌خواندنی/متادیتا). Production (`mxoklchpsqhkzanaxcxt`) **مطلقاً دست‌نخورده**. Migration #10 **ممنوع**؛ #4 فقط با مجوز جدا.
> هیچ Secret/مقدار حساس در این سند نیست.

---

## بخش A — Task 4: تحلیل آفلاین وابستگی Migrationهای #1 تا #9

### A.1 وضعیت artifact موجود و راستی‌آزمایی hashها (اجراشده، آفلاین)

- **`node scripts/preflight-phase-a.mjs` ⇒ PASS** (۱۳ فایل؛ Phase A دقیقاً ۸ migration مورد انتظار؛ #4 فقط در Phase B؛ #10 غایب؛ SHA256 همهٔ ۱۲ فایل artifact تأیید شد).
- **sha256 فایل‌های مخزن = جدول صفحه‌ای `STAGING_PROJECT_READINESS.md` = sha256 فایل‌های `artifacts/staging-migrations-1-9-2026-12-30/phase-a/migrations/`** — هر هشت فایل بایت‑به‑بایت یکسان‌اند:

| # | فایل (Phase A) | sha256 (هر دو منبع یکسان) |
|---|---|---|
| 1 | `20261227081555_place_order_transactional.sql` | `711d7e47…e0bf` |
| 2 | `20261227091500_cancel_order_transactional.sql` | `b82477bf…ac6a6` |
| 3 | `20261227093000_support_tickets.sql` | `9206566d…95545a` |
| 5 | `20261227120000_coupon_admin_update_transactional.sql` | `d21209c4…94fdf` |
| 6 | `20261229110400_quote_coupon_phone_audience_fail_closed.sql` | `291278b1…25aecd` |
| 7 | `20261229210000_coupon_check_rate_limit.sql` | `78439eb6…ce99c32` |
| 8 | `20261229211000_ticket_append_reply.sql` | `bcc0d231…cbc632` |
| 9 | `20261229212000_abandoned_cart_claim.sql` | `1629bc99…f32178a` |

> #4 (`97de9e81…0368`) و #10 (`9678847e…111e8c`) عمداً **اجرا نمی‌شوند**.

### A.2 ترتیب معتبر اعمال (Phase A artifact — همان چیزی که preflight تأیید کرد)

`#1 → #2 → #3 → #5 → #6 → #7 → #8 → #9`

قیود الزامی که این ترتیب رعایت می‌کند: **#1 قبل از #6** (وگرنه replaceِ پیش‌از‌موعد quote؛ عملیات روی استیج خالی بودن RPCها تضمین می‌شود ولی ترتیب رسمی رعایت شود)، **#3 قبل از #8** (ساختار tickets قبل از تابع append)، بقیه مستقل ولی artifact این ترتیب را تثبیت کرده است. پس از اعمال هر migration، وجود RPCها با یک `SELECT proname …` (فقط‌خواندنی) باید راستی‌آزمایی شود (بخش C).

### A.3 وابستگی گام‌به‌گام + RPCها/جدول‌های ساخته‌شده

| # | اثر روی schema | پیش‌نیاز | RPC/شیء ساخته | پس از اعمال باید موجود باشد | rollback |
|---|---|---|---|---|---|
| 1 | ایندکس یکتای `(user_id, data->>'idempotencyKey')`؛ حذف ایندکس legacy `yehja_orders_idempotency_key_idx` (بعد از ساخت و اعتبارسنجی ایندکس جدید)؛ ایمن‌سازی تابع trigger `yehja_stock_decrement_trigger`؛ ایمن‌سازی `yehja_decrement_stock`؛ حذف تابع اشتباه `yehja_orders_decrement_stock()`؛ revoke EXECUTE عمومی از تابع‌های جدید | هیچ‌کدام (ابتدای کار)؛ **abors=fail** اگر duplicate `(user_id, idempotencyKey)` باشد (اسکن read-only داخل خود migration) | `yehja_quote_coupon(...)`, `yehja_place_order_transactional(...)` | #1 | restore snapshot |
| 2 | — | جدول `yehja_orders` (پایه ✓) | `yehja_cancel_order(p_order_id)` | #2 | restore snapshot |
| 3 | ستون‌های `ticket_number`/`user_id` (`IF NOT EXISTS` — **در استیج از قبل موجود است** پس no-op)، ایندکس یکتای `ticket_number` (پرش اگر موجود)، حذف همهٔ policyهای عمومی INSERT روی `yehja_tickets`، افزودن CHECK روی `status`، حذف policyهای SELECT عمومیِ اضافی | `yehja_tickets` پایه ✓ | — (ساختار/policy) | #3 | restore snapshot |
| 5 | — | `yehja_coupons` (پایه ✓) | `yehja_admin_update_coupon(text,integer,jsonb)` (SECURITY INVOKER) | #5 | restore snapshot |
| 6 | — | توصیه‌شده بعد از #1 (همان تابع را `CREATE OR REPLACE` می‌کند) | جایگزینی fail-closed `yehja_quote_coupon` | #6 (تحویل quoteِ نهایی) | restore snapshot |
| 7 | ساخت `yehja_rate_limits` + RLS بدون policy؛ دو تابع `SECURITY INVOKER`، EXECUTE فقط `service_role` | هیچ‌کدام | `yehja_rate_check_and_incr(text,int,int)`, `yehja_rate_outcome(text,bool,int,int)` | #7 | `DROP FUNCTION …; DROP TABLE yehja_rate_limits;` (سند قبلی) |
| 8 | — | **#3** | `yehja_ticket_append_reply(text,text,text,boolean,text)` | #8 | restore snapshot |
| 9 | `ADD COLUMN IF NOT EXISTS claimed_by text; ADD COLUMN IF NOT EXISTS claim_expires_at timestamptz;` + ایندکس جزئی؛ `CREATE TABLE IF NOT EXISTS` (no-op روی استیج) | جدول پایه ✓ | `yehja_claim_abandoned_carts(...)` | #9 | `DROP COLUMN`/restore snapshot |

### A.4 RPC → Migration (نگاشت قطعی برای بررسی پس از اعمال)

| RPC / شیء | از migration |
|---|---|
| `yehja_place_order_transactional` | **#1** |
| `yehja_quote_coupon` | **#1** (ساخت) → **#6** (fail-closed نهایی) |
| `yehja_cancel_order` | **#2** |
| `yehja_admin_update_coupon` | **#5** |
| `yehja_rate_check_and_incr`, `yehja_rate_outcome` | **#7** (+ جدول `yehja_rate_limits`) |
| `yehja_ticket_append_reply` | **#8** (پس از #3) |
| `yehja_claim_abandoned_carts` | **#9** |

### A.5 اختلاف‌های schema / history / content (صریح ثبت شد)

1. **History (`supabase_migrations.schema_migrations`)**: فقط ۱۶ migration پایه تا `20261218083612` ثبت است؛ **هیچ‌یک از ۱۰ فایل مخزن اعمال نشده** (تأیید امروز با `list_migrations`).
2. **Repo `supabase/migrations/`** شامل هر ۱۰ فایل است؛ artifact Phase A دقیقاً ۸ مورد (بدون #4، بدون #10). استفاده مستقیم از `supabase db push` **ممنوع** (ممکن است هر ۱۰ فایل را pending ببیند).
3. **`yehja_tickets`**: ستون‌های `user_id`/`ticket_number`/`subject`/`status`/`data` **موجود است** (restore پروداکشن) ⇒ #3 عملاً no‑op برای ستون‌ها؛ اثرات اصلیِ #3 policyها و CHECK هستند.
4. **`yehja_orders`**: ایندکس legacy یکتای سراسری `yehja_orders_idempotency_key_idx` ممکن است روی استیج موجود باشد (از restore)؛ migration #1 فقط **پس از** ساخت و اعتبارسنجی ایندکس ترکیبی جدید آن را `DROP` می‌کند (امن در استیج خالی؛ استیج امروز ۰ سفارش دارد).
5. **توابع پایه روی استیج**: `yehja_decrement_stock()` (trigger)، `yehja_decrement_stock(text,integer)`، `yehja_increment_stock(text,integer)`، `yehja_bump_coupon(text)` (ثبت‌شده در سند قبلی؛ امروز باز‑راستی‌آزمایی نشد — SELECT امروز فقط برای RPCهای جدید بود).
6. **Content**: `yehja_misc.shippingMethods` فقط `{id: ship-standard, cost: 0, isActive: true}`؛ `yehja_settings.main.freeShippingThreshold=3000000`، `defaultShippingCost=250000` — مبنای اصلاح BL-02 در همان شاخه.
7. هیچ ادعای «برابری byte‑level» دربارهٔ DB پایه وجود ندارد؛ بررسی فقط با version/نام ثبت‌شده + ساختار زنده + artifact بود.

### A.6 #4 و #10

- **#4 (`20261227094500_rls_tightening.sql`)**: فقط با مجوز جداگانه؛ اعمال زودهنگام آن `misc`/`reviews` را برای خواندن مستقیم فرانت ناموجود می‌کند (فرانت الان مستقیم نمی‌خواند؛ catalog فقط products/categories می‌خواند که policy عمومی‌شان باقی می‌ماند).
- **#10 (`20261230100000_abandoned_cart_coupon_issue_unique.sql`)**: **ممنوع**؛ هیچ گیت این تحلیل آن را مجاز نمی‌کند؛ اثر آن فقط گارانتی یکتاییِ issue کوپن آباندد‑کارت است و تا تصمیم جداگانهٔ مالک، `cart_remind` اجرا نشود.

### A.7 آنچه راستی‌آزمایی شد / آنچه نشد (BLOCKED)

- ✅ آفلاین: پیشتوالی، hashها، preflight، تطبیق artifact↔repo↔docs.
- ❌ BLOCKED (نیازمند اعمال روی DB واقعی — فقط پس از مجوز): نتیجهٔ داخلی #1 (اسکن duplicate)، اعمال موفق هر migration، grants واقعی پس از #7.
- ❌ BLOCKED (Supabase واقعی/Secret): هر تست/تأییدی که به Staging وصل شود؛ همهٔ موارد در بخش B/C فقط «برنامه»اند.

---

## بخش B — Task 3: آمادگی احراز هویت سنتتیک Staging (بدون اجرا)

### B.1 حقایق تأییدشدهٔ استیج (get_auth_config — ۲۰۲۶‑۱۲‑۰۸)

`external_email_enabled=true` · `mailer_autoconfirm=false` · `external_phone_enabled=false` · `hook_send_sms_enabled=false` · `sms_twilio_*=null` · `sms_test_otp=null` · `smtp_* = null (همه)` · `site_url=http://localhost:3000` · `jwt_exp=3600` · `rate_limit_email_sent=2` · `rate_limit_verify=30` · signup فعال · **هیچ مسیر پیامکی/تلفن فعالی وجود ندارد**.

### B.2 گزینه‌ها

| # | گزینه | نیاز به تغییر | نیاز به Secret/Admin | وضعیت |
|---|---|---|---|---|
| ۱ | **کاربر سنتتیک ایمیلِ تأییدشده از Auth Admin API** | هیچ تغییری در Auth | `service_role` استیج — **فقط لحظه‌ای توسط گرداننده/مالک، هرگز در CI/bundle/Frontend** | **توصیه‌شده**؛ پیش‌نیاز مجوز G‑11 |
| ۲ | magic link/OTP ایمیلی (default mailer) | هیچ | inbox واقعی/disposable لازم؛ rate_limit_email_sent=2 | غیرقابل اتکا؛ نه برای CI |
| ۳ | فعال‌سازی phone provider + send-sms-hook **فقط روی استیج** | تغییر Auth (خطر دامنهٔ پروداکشن ندارد ولی تغییر زیرساختی است) | Secret هوک + provider (KaveNegar) | فقط اگر مالک E2E واقعی OTP بخواهد؛ مجوز جدا |
| ۴ | INSERT دستی در `auth.users` | — | — | **ممنوع** (شکننده، خارج از قرارداد GoTrue) |

### B.3 گزینهٔ توصیه‌شده (۱) — طرح دقیق

**ساخت کاربر سنتتیک (یک‌باره؛ توسط مالک/گردانندهٔ مجاز، نه CI):**
```
curl -sS -X POST "https://cmxlepeywtauyvvcksib.supabase.co/auth/v1/admin/users" \
  -H "apikey: <SERVICE_ROLE_KEY از مالک>" \
  -H "Authorization: Bearer <SERVICE_ROLE_KEY از مالک>" \
  -H "Content-Type: application/json" \
  -d '{"email":"staging-e2e-<timestamp>@example.invalid","password":"<random-32B>","email_confirm":true,"user_metadata":{"synthetic":true,"mission":"staging-readiness"}}'
```
- `example.invalid` (TLD غیرقابل تحویل) — هیچ ایمیلی عملاً نمی‌رود ولی برای Admin API لازم هم نیست (نیاز به inbox ندارد).
- هیچ شماره تلفن/ایمیل واقعی استفاده نمی‌شود؛ پسورد تصادفی قوی.
- پروفایل خودکار با `role=customer` provision می‌شود (مکانیزم خود تابع) — هیچ تنظیم نقشی دستی لازم نیست.

**استفاده در E2E/curl:**
```
POST /auth/v1/token?grant_type=password { email, password }  ⇒ access_token ⇒
GET  /functions/v1/admin-api?action=profile_get   (Bearer …) ⇒ 200 (role=customer)
POST /functions/v1/admin-api?action=place_order  …           ⇒ فقط با G‑15
```

**پاک‌سازی (قابل تکرار):**
```
DELETE /auth/v1/admin/users/<user_id>   (Admin API؛ مالک)
```
توجه: حذف auth user، ردیف‌های اپ (`yehja_users`, `yehja_orders`, `yehja_reviews`, `yehja_tickets`) را حذف **نمی‌کند**؛ پاک‌سازیِ دادهٔ اپ = تصمیم مالک (یا نگه‌داشتن با برچسب synthetic برای تکرارهای بعدی). نشانی/سفارش از E2E باید عمداً «تستی» باشد (مثلاً «تهران، خیابان تستی، پلاک ۰»).

**تکرارپذیری:** هر اجرا `staging-e2e-<timestamp>@example.invalid` تازه می‌سازد؛ هیچ حالت مشترکی لازم نیست؛ موازی اجرا ایمن است.

### B.4 چه چیزی امروز ممکن است؟ (بی‌هیچ دخالتی نه)

| هدف | امروز ممکن؟ | چرا |
|---|---|---|
| ورود customer سنتتیک و `place_order`/`coupon_check`/`review_submit` | ❌ تا G‑11 (ساخت کاربر) + اعمال #1/#7 + deploy تابع | Auth/RPC/تابع موجود نیستند |
| ورود owner و تست پنل مدیریت (`stats`, `orders`, …) | ❌ **حتی با G‑11 هم نه** | owner = `phone === OWNER_PHONE` و phone خاموش است؛ نیازمند G‑11 + تنظیم OWNER_PHONE (مجوز جدا) + مسیر phone یا تصمیم دیگری؛ **در این مأموریت مجاز نبود** |
| E2E مرورگری (Origin لوکال) | ❌ تا G‑13 (`YEHJA_EXTRA_ALLOWED_ORIGINS` فقط روی استیج) | CORS |
| تست API‑level با curl (بدون Origin) | ✅ پس از G‑01/G‑02/G‑08/G‑11 به‌صورت سنتتیک | CORS خارج از مسیر curl است |

### B.5 محدودیت‌های سخت (غیرقابل تخفیف)

پروداکشن دست‌نخورده؛ سیاست OTP پروداکشن تضعیف نمی‌شود (پیشنهاده‌ای هم نشده)؛ هیچ شماره/ایمیل شخصی واقعی؛ هیچ Secret در کد/لاگ/سند؛ خروجی‌ها فقط با روش‌های بخش C راستی‌آزمایی می‌شوند.

---

## بخش C — Task 5: Runbook اجرایی Staging (هیچ گامی اجرا نشده)

> قالب هر گام: پیش‌نیاز → فرمان دقیق → نتیجهٔ مورد انتظار → معیار توقف. «ok» فقط وقتی ابزار همان خروجی را نشان داد.

**C-1 Snapshot/Backup استیج**
پیش‌نیاز: دسترسی مالک/گرداننده؛ نبود محدودیت روی استیج (استیج = restore پروداکشن؛ دادهٔ دورریختنی نیست).
فرمان: داشبورد Supabase → Database → Backups (PITR/روزانه) **یا** `pg_dump "$DB_URL_STAGING" --format=custom --file=yehja-staging-$(date +%F).dump` (اتصال direct/session‑pooler؛ پسورد DB نه service_role).
نتیجه: فایل/snapshot قابل بازگردانی + hash آن ثبت شود.
توقف: اگر backup تازه وجود نداشت/تست بازگردانی اخیر نیست ⇒ **از این‌جا جلوتر نرو**.

**C-2 تطبیق history و محتوای Migration**
پیش‌نیاز: C‑1 ✅؛ checkout همان شاخه.
فرمان:
```
list_migrations (connector، استیج)            # باید دقیقاً ۱۶ migration پایه را نشان دهد
sha256sum supabase/migrations/*.sql           # بایت‌به‌بایت با SHA256SUMS artifact برابر باشد
node scripts/preflight-phase-a.mjs            # باید PASS باشد
```
نتیجه: history=۱۶ پایه؛ hashها برابر؛ preflight PASS.
توقف: هر عدم‌تطبیق (حتی یک فایل) ⇒ **توقف؛ بدون «اصلاح» دستی**.

**C-3 Safe dry‑run**
پیش‌نیاز: C‑2 ✅.
فرمان:
```
# فقط روی Postgres disposable محلی/branch disposable استیج (با مجوز) — هرگز dry-run مستقیم روی استیج:
PG_TOOL=<embedded-postgres> node supabase/tests/race_place_order_local.mjs   # harness موجود
PG_TOOL=<embedded-postgres> node supabase/tests/cancel_order_local.mjs
npm run test:coupon-audience   &&   node supabase/tests/rate_limit_local.mjs
node supabase/tests/ticket_append_reply_local.mjs && node supabase/tests/abandoned_cart_claim_local.mjs && node supabase/tests/abandoned_cart_coupon_unique_local.mjs
# یا اعمال artifact روی branch disposable استیج (داشبورد Branching) اگر مالک مجوز Branch بدهد
```
نتیجه: همهٔ harnessها PASS (همان‌ها که CI شاخه اجرا می‌کند + مانور روی artifact دقیق).
توقف: هر خطا ⇒ توقف؛ فایل migration دستی «درست» نشود.

**C-4 مجوز مالک برای دقیق همین migrationها**
پیش‌نیاز: C‑3 ✅.
فرمان: بدون فرمان — تصمیم کتبی مالک با نام دقیق نسخه‌ها: `20261227081555, 20261227091500, 20261227093000, 20261227120000, 20261229110400, 20261229210000, 20261229211000, 20261229212000` (Phase A = ۸ مورد). **#4 و #10 در هیچ ردیفی قرار نمی‌گیرند.**
نتیجه: مجوز مکتوب برای همان هشت نسخه.
توقف: مجوز نصفه/مبهم ⇒ **توقف**.

**C-5 اعمال migrationهای مجاز (Phase A)**
پیش‌نیاز: C‑4 ✅ + DB_URL استیج از منبع معتبر؛ runner تأییدشده (migration runner با bookkeeping یا CI با artifact handoff)؛ **نه psql دستی**.
فرمان (runner مورد توافق؛ ترتیب artifact): اعمال در همین ترتیب `#1, #2, #3, #5, #6, #7, #8, #9` با qdx هر migration و توقف در اولین خطا.
نتیجهٔ مورد انتظار پس از هر migration: commit موفق؛ پس از کل مجموعه:
```
SELECT proname FROM pg_proc WHERE proname IN ('yehja_place_order_transactional','yehja_quote_coupon','yehja_cancel_order','yehja_admin_update_coupon','yehja_rate_check_and_incr','yehja_rate_outcome','yehja_ticket_append_reply','yehja_claim_abandoned_carts');
-- باید هر ۸ مورد را برگرداند (×توابع trigger پایه همچنان موجود)
SELECT relname FROM pg_class WHERE relname='yehja_rate_limits';   -- ۱ ردیف
```
توقف: هر خطای SQL، هر duplicate در precheck #1، هر migration ناموفق ⇒ **توقف فوری؛ بدون retry کور؛ rollback با restore snapshot (C‑1)**.

**C-6 Deploy تابع روی استیج**
پیش‌نیاز: C‑5 ✅؛ Secretهای پروژه: `SUPABASE_URL/ANON_KEY/SERVICE_ROLE_KEY` خودکار؛ **OWNER_PHONE (G‑11) اختیاریِ این گام** (بدون آن ownerها fail-closed می‌مانند — مجاز و امن).
فرمان: `supabase functions deploy admin-api --project-ref cmxlepeywtauyvvcksib` (CLI با توکن مالک؛ verify_jwt طبق داشبورد بازبینی شود).
نتیجه: تابع لیست می‌شود؛ نسخهٔ جدید فعال.
توقف: خطای deploy یا لیست‌نشدن تابع ⇒ توقف؛ **هیچ migration اضافه‌ای اجرا نشود**.

**C-7 راستی‌آزمایی سلامت و RPCها**
پیش‌نیاز: C‑6 ✅.
فرمان (curl؛ بدون Origin و با Origin معتبر، هر دو):
```
GET  .../admin-api?action=health                          ⇒ {"ok":true,...}
GET  .../admin-api?action=store_info                      ⇒ {"store":{... "freeShippingThreshold":3000000,...}}
GET  .../admin-api?action=reviews_list_public&productId=<id موجود استیج> ⇒ {"reviews":[...]}
POST .../admin-api?action=coupon_check (با توکن سنتتیک، بعد از C‑8)     ⇒ ۴۰۰/۲۰۰ (هرگز ۵۰۳)
```
نتیجه: health/store_info/reviews عمومی ۲۰۰؛ coupon_check بدون Secret=۴۲۹/۲۰۰/۴۰۰ (بسته به کوپن‌های استیج) اما نه ۵۰۳.
توقف: health غیر۲۰۰، store_info ناسالم، coupon_check=۵۰۳ (نشانهٔ نبود #7) ⇒ توقف.

**C-8 احراز سنتتیک**
پیش‌نیاز: B.3 (مجوز G‑11 برای ساخت کاربر؛ هیچ تغییری در Auth config ایجاد نمی‌شود).
فرمان: curlهای بخش B.3 (Admin API توسط مالک + signInWithPassword + `profile_get`).
نتیجه: access_token معتبر؛ `profile_get` ⇒ ۲۰۰ با role=customer؛ auto-provision ردیف در `yehja_users`.
توقف: هر 401/500 یا خطای provision ⇒ توقف؛ هیچ کار نمی‌شود تا مسیر Auth روشن شود.

**C-9 E2E ثبت سفارش COD (سنتتیک)**
پیش‌نیاز: C‑7 ✅ C‑8 ✅ + مجوز نوشتن سنتتیک (G‑15).
فرمان (با توکن سنتتیک):
```
GET  .../admin-api?action=profile_get
POST .../admin-api?action=coupon_check {"code":"<کد واقعیِ استیج یا هر کد نامعتبر>","subtotal":<مبلغ>}
POST .../admin-api?action=place_order {"items":[{"id":"<id کالای واقعی استیج>","qty":1}],"addressLine":"تهران، خیابان تستی، پلاک ۰","note":"staging-e2e synthetic","shippingMethodId":"ship-standard","couponCode":"","idempotencyKey":"e2e-<timestamp>-0123456789"}
GET  .../admin-api?action=my_orders
```
نتیجهٔ مورد انتظار: `place_order` ⇒ ۲۰۰ با `payment_status=pending`, `status=pending`, `payment_provider=cod`؛ `my_orders` سفارش را نشان می‌دهد؛ آستانه/کوپن بر اساس RPC اعمال شده؛ کلید idempotency همان سفارش را در تلاش مجدد برمی‌گرداند (dedup) — بدون RPC تازه.
توقف: هر 5xx/ابهام؛ هر نشانه‌ای از نوشتن در Production؛ `shippingMethodId` غیر از `ship-standard` ⇒ قبل از C‑9 متوقف شوید (BL‑02 حل شده ولی دادهٔ استیج منبع حقیقت است؛ روش غیر از این در استیج وجود ندارد).

**C-10 Browser E2E**
پیش‌نیاز: C‑9 ✅ + تصمیم G‑13 (تنظیم `YEHJA_EXTRA_ALLOWED_ORIGINS` **فقط روی استیج** برای `http://127.0.0.1:4173` یا origin استیج واقعی) + بیلد با env استیج.
فرمان: `npm ci && npm run build && E2E_BASE_URL=<origin> npx playwright test` (یا job موجود staging-browser-e2e پس از افزودن Origin به function استیج).
نتیجه: همهٔ تست‌های کاتالوگ/سبد سبز؛ تست Checkout فقط با G‑14/G‑15 (auth سنتتیک)؛ هیچ درخواست نوشتنی خارج از مسیرهای سنتتیک.
توقف: هر تماس با Production؛ هر Secret در خروجی؛ هر fail غیرمنتظره ⇒ توقف و گزارش.

### جمع‌بندی مجوزها (رجوع: G‑01..G‑20 سند قبلی)
G‑01 deploy تابع · G‑02..G‑09 هشت migration · G‑11 تنظیم OWNER_PHONE + ساخت کاربر سنتتیک · G‑12 تصمیم BL‑02 (انجام شد در این مأموریت — کد) · G‑13 تنظیم CORS استیج · G‑14/G‑15 auth سنتتیک + نوشتن روی استیج · G‑16 وضعیت ایمیل سفارش · G‑17 ممنوعیت cart_remind تا #10 · G‑18 CI سبز پس از هر تغییر · G‑19 پروداکشن خارج از محدوده · G‑20 صداقت BLOCKED در گزارش‌ها.
