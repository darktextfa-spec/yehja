# طرح‌های اصلاح Production (فقط طراحی — هیچ SQL/Schema/RLS/Trigger/Policy در این برنچ اعمال نمی‌شود)

> **وضعیت:** طرح برای تصمیم مالک. اجرای هر بخش نیازمند تأیید صریح + PR جدا + بکاپ + پنجرهٔ نگهداری است.
> **تاریخ:** ۲۰۲۶-۱۲-۰۸ — **مرتبط:** PR #3 «رفع تنقیدی»، `docs/SELLER_SCOPE_SCHEMA_PROPOSAL.md`، `docs/LEGACY_ORDER_ITEMS_MIGRATION_PLAN.md`، `docs/SUPABASE_DEPLOY_RUNBOOK.md`.

---

## ۱. سازگاری RPC لغو با اقلام قدیمی

- **عارضه:** `yehja_cancel_order` اقلام را با کلید `id` می‌خواند؛ سفارش‌های قدیمی `productId` دارند ⇒ برگشت موجودی اشتباه/ناقص/دوبل.
- **تا این برنچ (پیاده‌شده):** گارد fail-closed در مسیر `update_order` قبل از RPC (§۱ `LEGACY_ORDER_ITEMS_MIGRATION_PLAN.md`): هر قلم ناخوانا/قدیمی/مخلوط ⇒ `409 ORDER_ITEMS_LEGACY_INCOMPATIBLE` + `tracking` + آدیت، **بدون صدا زدن RPC**؛ سفارشِ قبلاً `cancelled` ⇒ `noop` امن؛ `refunded` ⇒ `409`.
- **اصلاح نهایی (آینده، نیازمند تأیید):** (الف) مهاجرت اقلام طبق `LEGACY_ORDER_ITEMS_MIGRATION_PLAN.md`؛ یا (ب) تغییر تابع `yehja_cancel_order` به‌طوری که `coalesce(item->>'id', item->>'productId')` بخواند + اعتبارسنجی عمیق‌تر داخل تابع (qty معتبر، محصول موجود)؛ هر دو گزینه Schema/Function change‌اند و اینجا **اجرا نمی‌شوند**.
- **ریسک عدم اصلاح:** لغو سفارش‌های قدیمی با برگشت ناقص موجودی (oversell) یا بلاک ماندنِ لغو بدون مسیر جبران خودکار — هر دو امروز با گارد + پیام پیگیری انسانی مدیریت می‌شوند.

## ۲. اصلاح نهایی Trigger قدیمی موجودی (`yehja_orders_decrement_stock` → `yehja_decrement_stock()`)

- **وضعیت واقعی (راستی‌آزمایی‌شده در migration):** Trigger `AFTER INSERT` روی `yehja_orders` فقط اقلام `productId` را کسر می‌کند ⇒ روی سفارش‌های جدید (کلید `id`) **no-op** است؛ روی سفارش‌های قدیمی با `INSERT` دستی، کسر تکراری با منطق اپ ممکن است.
- **راهکار نهایی:** (الف) پس از مهاجرت کلید اقلام و بعد از یک بازهٔ مشاهده (چند هفته) بدون خطا، Trigger را **DROP** کنید: `DROP TRIGGER IF EXISTS yehja_orders_decrement_stock ON public.yehja_orders;` — و سپس تابع `public.yehja_decrement_stock()` را در release بعدی حذف کنید؛ **یا** (ب) اگر Trigger باید بماند: بازنویس تابع با `coalesce(item->>'id', item->>'productId')` و `SET search_path = ''` (امضا و RETURNS trigger حفظ شود).
- **چرا فعلاً نه:** DROP/CREATE Trigger و تغییر Function همگی **Schema change** هستند؛ ممنوع تا تأیید صریح. میانه‌ی کار، migration جایگرین (`20261227081555…`) تابع را فقط از نظر امنیتی (search_path) سخت‌گیر کرده و رفتار را دست‌نخورده نگه داشته است.
- **راستی‌آزمایی پس از اجرا:** شمارش `yehja_products.stock` قبل/بعد سفارش آزمایشی روی بستر دورریختنی (`race_place_order_local.mjs`) — انتظار: فقط RPC کسر می‌کند؛ Trigger no-op یا حذف‌شده.
- **ریسک عدم اصلاح:** هیچ دوبار-کسریِ فعالی روی مسیر سفارش جدید وجود ندارد، ولی یک مسیر قدیمی (INSERT مستقیم با productId) می‌تواند موجودی را بدون هماهنگی کمرنگ/دوبار کند و تشخیصش سخت است.

## ۳. fail-closed مخاطب `phone` در اعتبارسنجی SQL کوپن (`yehja_quote_coupon`)

- **عارضه (در migration `20261227081555…`):** شاخهٔ `audience = 'phone'` فقط وقتی اعمال می‌شود که `phones` **غیرخالی** باشد:
  `IF jsonb_array_length(v_phones) > 0 AND NOT (v_phones @> to_jsonb(p_phone))` ⇒ با `phones = []` یا نبود/خراب‌بودن `phones`، **هر کسی** کوپن «شمارهٔ خاص» را مصرف می‌کند (fail-open).
- **راهکار (پس از تأیید):** شاخهٔ phone باید fail-closed شود:
  ```sql
  ELSIF v_audience = 'phone' THEN
    v_phones := CASE WHEN jsonb_typeof(v_cd->'phones') = 'array' THEN v_cd->'phones' ELSE NULL END;
    IF v_phones IS NULL OR jsonb_array_length(v_phones) = 0 THEN
      RETURN jsonb_build_object('ok', false, 'error', 'کد تخفیف برای این شماره صادر نشده است.');
    END IF;
    IF NOT (v_phones @> to_jsonb(p_phone)) THEN
      RETURN jsonb_build_object('ok', false, 'error', 'این کد تخفیف برای این شمارهٔ همراه صادر نشده است.');
    END IF;
  END IF;
  ```
  (هم‌راستا با گارد Edge که برای audience=phone حداقل یک شمارهٔ معتبر می‌خواهد.)
- **چرا فعلاً نه:** تغییر Function = Schema change. تست‌های کوپن موجود (couponQuote با phones خراب) تا سطح Edge پوشش می‌دهند؛ تهی‌سازی واقعی SQL فقط با migration جدید ممکن است.
- **تست‌های مورد انتظار پس از اجرا (روی بستر دورریختنی، هرگز روی Production):**
  1. **phones تهی (`audience='phone'`, `phones=[]`):** هر شماره‌ای، حتی صاحب کوپن ⇒ `{ ok:false, error:'کد تخفیف برای این شماره صادر نشده است.' }` — هیچ مصرفی ثبت نمی‌شود؛ `yehja_coupon_usages` دست‌نخورده؛ `used_count` ثابت.
  2. **phones خراب (`phones` غیر-آرایه / اعداد داخل آرایه / اشیاء):** همان شاخه fail-closed — `ok:false`؛ هیچ ردیف مصرف درج نمی‌شود.
  3. **شمارهٔ خارج از لیست (`phones=['0912…']`, p_phone دیگر):** `ok:false`؛ کوپن مصرف نمی‌شود.
  4. **شمارهٔ داخل لیست:** رفتار امروز حفظ می‌شود (`ok:true`).
  5. **رگرسیون سایر مخاطب‌ها** (`audience='all'` / `'first'`): بدون تغییر.
  6. **هم‌زمانی (دو مصرف هم‌زمان با شمارهٔ مجاز):** الگوی `FOR UPDATE`/شمارندهٔ `used_count` دست‌نخورده می‌ماند — فقط شاخهٔ phone سخت‌تر می‌شود.
- **دروازهٔ اجرا:** این تغییر فقط با **تأیید مستقل مالک** (و migration جدید + بکاپ راستی‌آزمایی‌شده طبق §۶) مجاز است؛ ادغام/استقرار/اجرای SQL در این PR اکیداً ممنوع است.
- **ریسک عدم اصلاح:** سوءاستفاده از کوپن‌های تک‌شماره‌ای توسط افراد خارج از لیست (خسارت مالی محدود به سقف کوپن).

## ۴. append اتمیک پاسخ‌های تیکت و جلوگیری از Lost Update

- **عارضه:** `ticket_reply` / `ticket_admin_reply` به‌صورت «خواندن `data.replies` → push در کلاینت → `PATCH data` با CAS روی `status` پایان‌باز» عمل می‌کنند. دو پاسخ هم‌زمان (کاربر/پشتیبان) می‌توانند یکی را گم کنند (read-modify-write بدون قفل روی `data`).
- **راهکار (نیازمند تأیید — Function/Schema):**
  - یا RPC `yehja_ticket_append_reply(p_ticket_id, p_from, p_body text, p_at bigint)` که با `SELECT … FOR UPDATE` روی ردیف تیکت، آرایه را داخل دیتابیس append می‌کند و `status` را با قواعد ثابت (`open`/`answered`) تنظیم می‌کند؛
  - یا جدول `yehja_ticket_replies` (id، ticket_id FK، from_role، body، created_at) + نمای تجمیعی — مهاجرت از `data.replies` با اسکریپت یک‌باره؛
  - در هر دو حالت: شمارندهٔ پاسخ برای تشخیص gap و `updated_at` سمت سرور (نه کلاینت).
- **چرا فعلاً نه:** نیازمند Function/Table جدید = Schema change؛ تا آن زمان، پاسخ‌ها با همان CAS فعلی کار می‌کنند و صرفاً «احتمال از دست رفتن پاسخ هم‌زمان» باقی می‌ماند (پیام خطای 409 به‌جای سکوت).
- **ریسک عدم اصلاح:** از دست رفتن یک پاسخ در رقابت کاربر/پشتیبان؛ دادهٔ تیکت ناسازگار (غیرقابل‌اتکا برای SLA).

## ۵. سیاست RLS و مجوزهای نهایی فروشنده (خلاصه — مرجع کامل: `docs/SELLER_SCOPE_SCHEMA_PROPOSAL.md`)

- **وضعیت:** وصلهٔ fail-closed در `admin-api` همهٔ مسیرهای سراسریِ seller را می‌بندد (پیاده‌شده). RLS نهایی **هنوز وجود ندارد** و عمداً لایهٔ دوم است.
- **طرح نهایی (پس از تأیید):** `seller_id` روی `yehja_products` + Snapshot روی اقلام سفارش؛ endpointهای `seller_orders_*` با شرط مالکیت سرور-ساید (صفر ردیف ⇒ 404 یکسان)؛ RLS روی جداول seller با `USING (seller_id = (SELECT id FROM yehja_users WHERE auth_user_id = auth.uid()))` برای role‌های محدود + **بازچک Edge Function** (چون service role از RLS رد می‌شود)؛ هیچ policy مستقیمی روی `yehja_orders` برای seller؛ IDOR با تست‌های اختصاصی؛ آدیت همهٔ دسترسی‌ها.
- **چرا فعلاً نه:** Schema/Policy/Function change همگی خارج از مجوز این مرحله‌اند.

## ۶. Migration انتقال امن داده‌های فعلی (سیاست کلی)

برای هر تغییر داده‌ایِ آینده (همین موارد بالا + SELLER doc):

1. **بکاپ راستی‌آزمایی‌شده الزامی است** (dump یا PITR) — نسخهٔ قابل‌برگرداندن و آزمون‌شده؛ هرگز «بکاپ افتاده» بدون تست restore.
2. **شمارنده‌های pre/post** در همان جلسه ثبت می‌شوند (legacy items، phone-audience invalids، stock consistency sample).
3. **اجرا در تراکنش یا دسته‌های کوچک**؛ هر تناقض ⇒ `ROLLBACK` خودکار؛ هیچ `DELETE`/`UPDATE` کور.
4. **پنجرهٔ کم‌ترافیک + مانیتoring** (Sentry/لاگ) برای ۴۸h پس از cutover.
5. **Rollback = restore از بکاپ**؛ به همین دلیل هر migration «یک‌طرفه» باید قبل از Production روی نمونهٔ دورریختنی اجرا شود (`supabase/tests/race_place_order_local.mjs` الگوی اجرای محلی است).
6. **PR نهایی همیشه:** diff محدود، بدون touch کردن Production در CI، merge فقط با تأیید مالک.

## ۷. جمع‌بندی مجوزها

| مورد | نوع تغییر | وضعیت این برنچ |
|---|---|---|
| گارد legacy اقلام در لغو | app/Edge (مجاز) | ✅ پیاده شد + تست |
| جداسازی status عملیاتی/مالی + UI | app/Edge (مجاز) | ✅ پیاده شد + تست |
| Trigger legacy موجودی | Schema/Trigger | ❌ فقط طرح (§۲) |
| fail-closed کوپن phone در SQL | Function change | ❌ فقط طرح (§۳) |
| append اتمیک پاسخ تیکت | Function/Table change | ❌ فقط طرح (§۴) |
| RLS/مجوزهای نهایی seller | Policy/Schema + Edge | ❌ فقط طرح (§۵) |
| Migration دادهٔ قدیمی | Data change | ❌ فقط طرح (§۶ و LEGACY_ORDER_ITEMS_MIGRATION_PLAN.md) |

## ۸. گارد «وضعیت مالی ناسازگار» در لغو سفارش (گارد Edge پیاده شد؛ گارد SQL فقط طرح)

- **وضعیت امروز (پیاده‌شده در این PR):** `update_order` در شاخهٔ `cancelled` قبل از هر RPC،
  `status` و `payment_status` را می‌خواند؛ اگر **هرکدام** `paid` باشد — حتی اگر دیگری
  `pending` باشد — پاسخ کنترل‌شده `409 ORDER_ALREADY_PAID` با `tracking` + ثبت
  `security_event` (`order_cancel_blocked_paid_order`) + audit برمی‌گردد.
  `yehja_cancel_order` هرگز صدا نمی‌خورد؛ هیچ برگشت موجودی‌ای رخ نمی‌دهد.
  `cancelled` قبلی همچنان noop امن است؛ `refunded` بازنویسی نمی‌شود. RPC همچنان
  `P0009` را به‌عنوان لایهٔ دوم (defense-in-depth) دارد.
- **تعمیقِ لایهٔ SQL (فقط طرح — نیازمند تأیید مستقل مالک + migration + بکاپ):**
  داخل `yehja_cancel_order` (پس از `SELECT … FOR UPDATE`)، قبل از هر `UPDATE` یا
  برگشت موجودی:
  ```sql
  IF v_order.status = 'paid' OR coalesce(v_order.payment_status, 'pending') = 'paid' THEN
    RAISE EXCEPTION 'order is paid; refund path required: %', p_order_id
      USING errcode = 'P0009';
  END IF;
  ```
  همچنین پیشنهاد می‌شود گارد اقلام قدیمی/خالی (`ORDER_ITEMS_LEGACY_INCOMPATIBLE`) به‌صورت
  اعتبارسنجیِ داخل تابع هم اعمال شود تا مسیرهای مستقیمِ RPC هم ایمن شوند.
- **تست‌های مورد انتظار پس از اجرا (بستر دورریختنی):** paid|pending، processing|paid،
  pending|paid (هر سه ⇒ P0009 → 409)، pending|pending (لغو عادی)، cancelled|pending (dedup)،
  refunded|refunded (نهایی)، و هیچ تغییری در stock یا status سفارش.
- **چرا حالا نه:** تغییر Function = Schema change؛ خارج از مجوز این مأموریت. اجرای آن
  فقط با تأیید صریح مالک و پس از راستی‌آزمایی روی بستر دورریختنی مجاز است.

## ۹. بازیابی فرم بعد از Refresh در تلاش attempted (draft در sessionStorage)

- **مسئله:** `note`, `appliedCode`, `shippingId`, `selectedAddressId` بعد از Refresh بازنشانی می‌شدند؛ درحالی‌که fingerprint قبلی شامل آن‌هاست ⇒ کلید تلاش attempted ممکن بود با payload جدید ارسال شود (همان باگ تطابق payload).
- **راهکار پیاده‌شده (app/Edge مجاز):** «پیش‌نویس تلاش» (`draft`) کنار کلید در همان اسلات sessionStorage ذخیره می‌شود:
  `{ a: appliedCode, s: shippingId, d: selectedAddressId, n: note (حداکثر ۵۰۰ کاراکتر) }`
  - دادهٔ خام نشانی/شمارهٔ تلفن/کدپستی/آیدی کاربر **هرگز** ذخیره نمی‌شوند.
  - کوپن (`a`) و شناسهٔ روش ارسال (`s`) و شناسهٔ نشانی (`d`) دادهٔ شخصی نیستند.
  - `n` خودِ یادداشت کاربر است — **استثنای عمدی و مستند**: بدون آن، retry با payload یکسان بعد از Refresh غیرممکن است (باگ بحرانی تطابق payload). دامنه: sessionStorage، همان تب، پاک‌سازی خودکار با موفقیت قطعی (با تأیید readback) / خطای قطعی و هنگام بستن تب. («انصراف از تلاش قبلی» حذف شد — رجوع §۱۱.)
- **گیت hydration:** بازیابی draft روی Mount و **قبل از هر fingerprint** انجام می‌شود تا fp نادرست محاسبه نشود؛ تا بازیابی، دکمهٔ ثبت و هر fingerprint ممنوع.
- **گارد تطابق:** قبل از هر ارسال، `restoreOrderAttempt` با fp همین لحظه صدا زده می‌شود؛ اگر اسلات attempted باشد و fp فرق کند ⇒ ارسال مسدود (بدون ساخت کلید تازه)؛ اگر نه، همان کلیدِ not_attempted می‌رود. در attempted، همهٔ ورودی‌های فرم disabled می‌شوند.
- **تأیید صریح بر imports رمزگذاری‌شده:** این سند هیچ آنالیتیکس/لاگ خارجیِ دادهٔ خام اضافه نمی‌کند.

## ۱۰. RPC لغو سفارش: چاه وضعیت مالی در خود DB (فقط طرح — نیازمند تأیید مالک)

- ممیزی مستقل لحظه‌نگاری کرد: `yehja_cancel_order` (مهاجرت `20261227091500_cancel_order_transactional.sql`) با وجود `SELECT ... FOR UPDATE` فقط `payment_status = 'paid'` را چک می‌کند و `status = 'paid'` را نه ⇒ Edge-guard فعلی یک گارد اتمیکِ کامل نیست (race خواندن↔RPC).
- طرح: در تابع (پس از قفل) این شرط اضافه شود: `IF v_order.status = 'paid' OR coalesce(v_order.payment_status, 'pending') = 'paid' THEN RAISE ... P0009;`
- **اجرا: فقط Migration جدید + تأیید صریح مالک + بکاپ راستی‌آزمایی‌شده. خارج از این PR.**

## ۱۱. حذف کامل «انصراف از تلاش قبلی» و قفل دائمی Attempt (همین PR)

- **مسئله:** Checkout دکمهٔ «انصراف از تلاش قبلی و ساخت کلید جدید» داشت و `rotateOrderKey` روی اسلات attempted قابل فراخوانی بود ⇒ کاربر/برنامه می‌توانست Attemptِ حل‌نشده را دور بیندازد و سفارش تکراری ثبت شود (ناقض fail-closed).
- **راهکار پیاده‌شده:**
  - دکمه و `discardAttempt` و همهٔ مسیرهای rotate-of-attempted حذف شدند (`rotateOrderKey` حالا خودش روی attempted خطا می‌دهد — S17).
  - Attemptِ حل‌نشده فقط با **پاسخ قطعیِ سرور** (موفقیت، یا کد خطای پایدارِ allowlist + status مطابق) خاتمه می‌یابد؛ network/timeout/5xx/JSON ناقص/کد ناشناخته/mismatch ⇒ کلید حفظ می‌شود؛ بعد از Refresh همان attempted بازیابی می‌شود (R2/R3).
  - `IDEMPOTENCY_KEY_PAYLOAD_MISMATCH` (از Edge) به‌جای «خطای قطعی 4xx»، «Attempt حل‌نشده» تلقی می‌شود؛ کلید پاک/جایگزین نمی‌شود (classify § `mismatch`؛ orderApi code پاس‌ثرو؛ Checkout بنر قفل).

## ۱۲. three-state Storage: EMPTY / VALID / CORRUPT + خواندن/نوشتن/حذفِ تأییدشده (همین PR)

- **مسئلهٔ اصلیِ قبلی:** `getItem` خطا / JSON خراب / اسキーمای نامعتبر با «EMPTY» (کلید تازه) یکسان دانسته می‌شد ⇒ Attempt حل‌نشده گم و سفارش تکراری ممکن بود.
- **مدل جدید (`src/lib/idempotency.ts`):**
  - `readSlot` سه‌وضعیتی: `EMPTY | VALID | CORRUPT` — هیچ خطا/خرابی‌ای EMPTY تلقی نمی‌شود.
  - `writeSlotVerified` (setItem + readback کامل با schema اعتبارسنجی) و `removeSlotVerified` (removeItem + readback باید null باشد) — شکست هرکدام ⇒ خطا/false، هرگز «محاسبهٔ انجام‌شده فرض» نیست. `clearOrderKeyVerified` **هم v3 هم legacy v2** را تأییدشده پاک می‌کند.
  - `CorruptStorageError` (زیرشاخهٔ `OrderKeyPersistError`): attempted/draft/key هرگز overwrite یا بازسازی نمی‌شود.
  - `beginOrderAttempt` پس از mark، اسلات must-attempted می‌شود و **قبل از هر ارسال** تأیید می‌شود؛ شکست ⇒ ارسال نمی‌شود (R6/R11/R13).
  - `finishOrderAttemptSuccess` پاک‌سازی را از موفقیتِ سرور جدا می‌کند: اگر clear تأیید نشد ⇒ **هیچ کلید تازه‌ای ساخته نمی‌شود**، سفارش بعدی در این تب مسدود (`storageStuck`)، فقط «تلاش دوباره برای پاک‌سازی» مجاز و امن است (S19–S22؛ Checkout).
  - `finishOrderAttemptDefinitiveFailure` مثل قبل اما clear آن تأییدشده است؛ شکست ⇒ null ⇒ Checkout fail-closed (S28).
  - گیت hydration همهٔ مسیرهای idempotency را از Refresh بازیابی می‌کند؛ ذخیره‌سازی سه‌وضعیتی یعنی peek هم fail-closed است (S18، R13).

## ۱۳. سازگاری v2/v3 اسلات Attempt (همین PR)

- اسلات v2 (`yehja-order-idem-v2:`) قبل از v3 خوانده می‌شود (`readV2`)؛ هرگز نادیده گرفته نمی‌شود.
- قانون‌ها (`reconcileV2AndV3`) — **تطابق کامل کلید+اثرانگشت+وضعیت+draft، نه فقط کلید**:
  - فقط v2 VALID ⇒ **مهاجرت key-preserving** به v3 (با `src:'v2'`) **با حفظ draft** (`src:'v2'` + draft منتقل می‌شود) + write تأییدشده + remove v2 **حتماً** تأییدشده؛ شکست پاک‌سازی ⇒ `CorruptStorageError` و توقف کامل (هرگز warn-and-continue) — S23/S32/S33.
  - هر دو VALID با کلید یکسان:
    - **fp متفاوت ⇒ CorruptStorageError** — Attempt قبلی ممکن است مصرف‌نشده باشد؛ هیچ‌کدام rewritten نمی‌شوند (S29 family).
    - **v3.state از v2 عقب‌روتر (attempted→not_attempted) ⇒ CorruptStorageError** — Attempt حفظ می‌شود (S29).
    - draftهای متفاوت ⇒ CorruptStorageError (S31)؛ v3 خالی و v2 دارای draft ⇒ draft به v3 مهاجرت می‌کند (تأییدشده).
    - v3 مساوی/جلوتر و draftها سازگار ⇒ dup v2 تأییدشده حذف می‌شود؛ شکست پاک‌سازی ⇒ CorruptStorageError و توقف (S30/S33/S34).
    - کلیدهای متفاوت ⇒ CorruptStorageError — هیچ‌کدام rewritten نمی‌شوند (S24).
  - v2 CORRUPT ⇒ خطا؛ v3 ساخته نمی‌شود (S25). v3 CORRUPT با v2 VALID ⇒ خطا؛ هیچ‌کدام overwrite نمی‌شوند.
  - v2 attempted با fingerprint متفاوت ⇒ همان کلید حفظ و attempted می‌ماند (S26).
  - هیچ مسیرِ «ساخت کلید تازه هنگام وجود Attempt» نداریم — حتی اگر caller اشتباه کند (`rotateOrderKey` گارد دارد — S17).

## ۱۴. مسیر مستقل deduplicated + اعتبارسنجی server-side (همین PR)

- **Edge (`admin-api/index.ts`):**
  - پیش‌از RPC: `user_id=eq.<id>&data->>idempotencyKey=eq.<key>&limit=1` خوانده می‌شود؛ خطا ⇒ ۵۰۰ fail-closed (RPC ارسال نمی‌شود)؛ اگر یافت شد:
    - payload canonical-محور (اقلام مرتب‌شده + addressLine + note + shippingMethodId + couponCode) یکسان بود ⇒ **۲۰۰ `{ok,deduplicated:true,order}` بدون RPC/هیچ اثر جانبی**؛
    - متفاوت بود ⇒ **۴۰۹ `IDEMPOTENCY_KEY_PAYLOAD_MISMATCH` + audit + `order_idem_key_payload_mismatch` security_event** (sem هیچ RPC، هیچ سفارش، هیچ تغییر موجودی).
  - مسیر مسابقه‌ای RPC که `deduplicated:true` برمی‌گرداند هم قبل از پاسخ **مجدداً payload را اعتبارسنجی** می‌کند؛ در ناسازگاری همان ۴۰۹/ثبت رویداد (P1–P7 آزمون‌లోث).
  - هیچ Migration/SQL/RPC/RLS/trigger تغییری نخورده است. canonicalize برای تلاش انجام‌شده مستقل از ترتیب کلیدها/آیتم‌هاست.
- **کلاینت (`src/lib/dedupOrder.ts`، `AppContext.tsx`):**
  - پاسخ deduplicated قبل از هر چیز با `recoverDeduplicatedOrder` اعتبارسنجی کامل می‌شود؛ نقص ⇒ `{ok:false,ambiguous:true,code:'ORDER_RESPONSE_INCOMPLETE'}` — **هرگز سفارش از فرم بازسازی نمی‌شود** (D1–D2).
  - مسیر deduplicated **کاملاً مستقل** است: نه کسر موجودی، نه افزایش sales، نه مصرف کوپن، نه audit log، نه `maybeAutoCommit`، نه تعهد محلی (`commitLedger`)، نه amount از کلاینت؛ فقط merge سفارش به `orders` محلی (اگر نبود) و پاک‌سازی سبد **فقط در برابری دقیق اقلام سرور** (D4–D5).
  - `ServerPlacedOrder` گسترش یافت: `shippingMethodId / paymentStatus / addressLine / note / couponCode / createdAtMs` — سفارش بازیابی‌شده از **دادهٔ خودِ سرور** ساخته می‌شود (D1).
  - `Order['status']` فقط از enum مجاز انتخاب می‌شود؛ Unknown ⇒ `pending`؛ `createdAtMs` سرور مبناست (fallback: Date.now() فقط برای دادهٔ ناقص؛ خودِ سفارش ساخته نمی‌شود).

## ۱۵. دیاگرام مسیر تصمیم (همین PR)

```
submit → fingerprint → restoreOrderAttempt
   ├─ slot EMPTY / not_attempted(+fp یکسان) → beginOrderAttempt(mark attempted, verified) → RPC
   ├─ attempted + fp یکسان → beginOrderAttempt (idempotent, تأییدشده) → RPC
   ├─ attempted + fp متفاوت → ارسال مسدود (بدون ساخت کلید/rotate/replace)
   └─ CORRUPT (v2 یا v3) → fail-closed، هیچ چیزی ارسال نمی‌شود
RPC/پاسخ:
   ├─ 200 موفقیت/deduplicated → recover (سرور) → finishOrderAttemptSuccess (clear تأییدشده)
   │     └─ clear fail → storageStuck: موفقیت اعلام می‌شود + ثبت سفارش بعدی مسدود + «تلاش دوباره برای پاک‌سازی»
   ├─ ambiguous (network/5xx/JSON ناقص) → کلید حفظ؛ صبر یا retry با همان payload
   └─ 409 mismatch → کلید حفظ، سفارش تازه ساخته نمی‌شود؛ پشتیبانی بررسی می‌کند
```

## ۱۶. اصلاحات تکمیلی ممیزی مستقل (commit پس از 2a47e70)

نقص‌های گزارش‌شده و راه‌حل‌های پیاده‌شده (هیچ Migration/RPC/SQL تغییری نکرد):

1. **Critical — تعارض v2/v3 با کلید یکسان و state متفاوت**: `reconcileV2AndV3` حالا کلید + fingerprint + state (با رتبهٔ not_attempted<attempted) + draft را می‌سنجد؛ عقب‌روی Attempted⇒CorruptStorageError و توقف کامل (S29–S31).
2. **High — حذف Draft در مهاجرت**: draft از v2 به v3 منتقل می‌شود (هرگز `null` ساختگی نمی‌شود)؛ تست مهاجرت draft round-trip (S32).
3. **High — پاک‌سازی v2 تأییدنشده**: مهاجرت (v2-only یا سازگار) فقط وقتی ادامه می‌یابد که پاک‌سازی v2 تأیید شود؛ شکست ⇒ CorruptStorageError و توقف (هرگز warn)؛ `clearOrderKeyVerified` هم v3 و هم v2 را تأییدشده پاک می‌کند (S33/S34).
4. **High — دکمهٔ «تلاش دوباره برای پاک‌سازی» بعد از Refresh**: marker `yehja-order-clear-pending:<slot>` ({v:1, reason, orderId?, code?, at}) پس از server-success/خطای قطعی با شکست پاک‌سازی نوشته (verified) و روی Mount خوانده می‌شود؛ اگر attempted باقی مانده باشد ⇒ بنر + مسدودسازی + دکمه؛ اگر attempt قبلاً پاک شده باشد ⇒ marker تأییدشده پاک و مسیر عادی؛ خرابی marker ⇒ fail-closed (S35/S36، Checkout گام ۱، R14).
5. **High — اعتبارسنجی deduplicated و جعل داده**: `mergeQtyMap` هر قلم نامعتبر را رد می‌کند (هرگز silently drop)، `placedOrderFromRow` هر نقص (qty غیرصحیح/صفر، مبلغ نامحدود، کد خالی، اقلام خالی) را رد و به ۵۰۰ می‌رساند (P8/P9)؛ `orderApi` در کلاینت دیگر qty را ۱ و مبلغ‌ها را ۰ فیکس نمی‌کند — هر نقص ⇒ `ambiguous` (کلید حفظ)؛ معیار مشترک `serverOrderProblem` در `dedupOrder.ts` به‌کار می‌رود (D7)؛ سفارش merge با `mergeRecoveredOrder` additive/idempotent است (D6)؛ D5 همچنان گارد ساختاری AppContext است.
6. **تست‌ها**: R14 گارد ساختاری Checkout (ترتیب restore→begin→completeOrder، حذف discardAttempt، wiring marker)؛ D5/D6/D7؛ محدودیت‌های شناخته‌شدهٔ قبلی پابرجاست: Handler واقعی React رندر نمی‌شود (pipeline با همان توابع پروداکشن + گارد ساختاری پوشش داده می‌شود)؛ تست‌های stub ≠ اثبات E2E/دیتابیس واقعی؛ CI وجود ندارد.

### ۱۶-ب. اصلاحات تکمیلی ممیزی مستقل دوم (سه نقص باقی‌مانده)

1. **High — خطای قطعی فقط v3 را پاک می‌کرد**: `resolveDefinitiveFailure` حالا `clearOrderKeyVerified` (هم v3 هم legacy v2) را صدا می‌زند؛ Attempt قدیمیِ مصرف‌نشده در v2 بعد از خطای قطعی زنده نمی‌ماند (S37).
2. **High — Marker حتی با شکست پاک‌سازی Attempt پاک می‌شد**: `clearAllAttemptStateVerified` دیگر marker را پاک نمی‌کند مگر آن‌که پاک‌سازی attempt تأییدشده باشد (S38). همچنین Checkout گام ۱ بازساختاربندی شد: خواندن attempt و خواندن marker دو مسیر مستقل‌اند؛ شکست/Corruptِ attempt مانع اجرای بررسی marker نمی‌شود (marker corrupt ⇒ fail-closed کامل) (R15).
3. **High — اعتبارسنجی عددی نوع‌ناآگاه**: همهٔ مسیرها حالا فقط `typeof x === 'number'` (+ isFinite/isInteger/دامنه) را می‌پذیرند: سبد ارسالی کاربر (P10)، اقلام/مبالغ سفارش ذخیره‌شده و canonical (P11/P12)، `mergeQtyMap`، `placedOrderFromRow` (شامل `nonNegFinite`)، پاسخ کلاینت در orderApi (`rawNum`) و معیار مشترک `serverOrderProblem`. رشتهٔ "2"/`true`/`null` هرگز به مقدار معتبر تبدیل نمی‌شوند (D8).

### ۱۶-ج. اصلاحات تکمیلی ممیزی مستقل سوم (commit بعد از 8027ac9)

1. **Critical — peekOrderAttempt تعارض v2/v3 را نادیده می‌گرفت**: حالا بازرسیٔ read-only مشترک `inspectV2V3` (کلید+fingerprint+state+draft) هم `peekOrderAttempt` و هم `clearOrderKeyVerified` را تغذیه می‌کند؛ هر تعارض ⇒ `CorruptStorageError`/false — هرگز v3 کورکورانه انتخاب یا حذف نمی‌شود (S39).
2. **High — پاک‌سازی بدون بررسی تعارض**: `clearOrderKeyVerified` ابتدا هر دو اسلات را می‌خواند و تطبیق می‌دهد؛ تعارض ⇒ **هیچ‌کدام حذف نمی‌شوند**؛ سازگار ⇒ هر دو تأییدشده حذف می‌شوند (S40؛ draft ادغام‌شده در view peek بدون نوشتن — S41).
3. **High — خطاهای قطعی دیگر status-only نیستند (قرارداد کد صریح)**: پاک‌سازیِ Attempt فقط با **کد خطای پایدار سرور + status دقیقاً مطابق قرارداد** انجام می‌شود. کدهای مجاز (allowlist؛ `src/lib/orderOutcome.ts`): `INVALID_IDEMPOTENCY_KEY`→۴۰۰، `INVALID_ORDER_REQUEST`→۴۰۰، `UNAUTHORIZED`→۴۰۱، `FORBIDDEN`→۴۰۳، `INSUFFICIENT_STOCK`→۴۰۹، `INVALID_ORDER`→۴۰۰، `INVALID_SHIPPING_METHOD`→۴۰۰، `ORDER_PRODUCT_UNAVAILABLE`→۴۰۰. **status به‌تنهایی (حتی 400/401/403/409) هرگز قطعی نیست؛ کد ناشناخته/نبود کد ⇒ ambiguous (Attempt حفظ)؛ mismatch ⇒ mismatch و هرگز قطعی نیست.** رفتار: ۴۰۸/۴۲۹/۵xx/4xx ناشناخته و هر status دیگر = ambiguous؛ `IDEMPOTENCY_KEY_PAYLOAD_MISMATCH` با هر status ⇒ «mismatch» (S42؛ گارد ساختاری R17؛ C1–C14؛ گیت success=code در src/lib/orderOutcome.ts).
4. **Medium — سقف مجموع اقلام ادغام‌شده کنترل نمی‌شد**: هم در سبد ارسالی کاربر (بعد از ادغام ⇒ ۴۰۰) و هم در `mergeQtyMap` (مجموع >۹۹ ⇒ null ⇒ fail-closed) کنترل می‌شود؛ قرارداد DB (۱ تا ۹۹) در همهٔ مسیرها برقرار است (P13/P14/P15/P16).


### ۱۶-د. قرارداد کدهای پایدار سرور برای place_order (commit بعد از 1a793f1)

**چرا**: طبقه‌بندی «قطعی» بر پایهٔ صرفِ status دیگر قابل دفاع نبود — یک پاسخ ۴۰۰/۴۰۱/۴۰۳/۴۰۹ ممکن بود از لایه‌ای عبور کند که چیزی دربارهٔ درج‌نشدن سفارش نمی‌داند (مثلاً proxy/احراز هویت شخص ثالث). قطعی حالا فقط وقتی رخ می‌دهد که سرور **کد پایدار + status دقیقاً مطابق** بدهد.

**ماژول مشترک کلاینت: `src/lib/orderOutcome.ts`**
- `DEFINITIVE_PLACE_ORDER_CODES` (allowlist قطعی — دقیقاً ۸ کد): `INVALID_IDEMPOTENCY_KEY`→۴۰۰، `INVALID_ORDER_REQUEST`→۴۰۰، `UNAUTHORIZED`→۴۰۱، `FORBIDDEN`→۴۰۳، `INSUFFICIENT_STOCK`→۴۰۹، `INVALID_ORDER`→۴۰۰، `INVALID_SHIPPING_METHOD`→۴۰۰، `ORDER_PRODUCT_UNAVAILABLE`→۴۰۰. هرکدام تضمین می‌کند هیچ سفارشی درج نشده است (رد قبل از RPC یا abort داخل تراکنش قبل از insert).
- `isDefinitivePlaceOrderFailure(status, code)` — قطعی فقط وقتی کد در allowlist و status دقیقاً برابر نگاشت است.
- `failureFromHttpResponse(status, body)` — معادل مسیر خطای HTTP در orderApi: mismatch ⇒ دستهٔ `mismatch` (نه قطعی نه مبهم؛ Attempt هرگز پاک/عوض نمی‌شود)؛ allowlist+status ⇒ قطعی؛ هر چیز دیگر (کد ناشناخته/نبود کد/status نامناسب/بدنهٔ نال یا غیر JSON) ⇒ **ambiguous**.
- `networkFailureOutcome()` — خطای شبکه ⇒ ambiguous.
- `placeOrderSuccessProblem(body)` — گیت موفقیت: ok!==true / نبود id / هر نقص در دادهٔ سفارش ⇒ مشکل‌گیت آن را رد می‌کند ⇒ ambiguous (هیچ سفارش ساختگی ساخته نمی‌شود).
- `classifyPlaceOrderOutcome` (در idempotency.ts) — **ناوردایی سختگیر (Phase 6)**: «definitive_failure» فقط وقتی ممکن است که outcome هم **کد allowlist شناخته‌شده** داشته باشد هم **status دقیقاً منطبق** (outcome از مسیر parse پاسخ HTTP آمده باشد؛ status=۰ یعنی روی-سیم نیست). پرچمِ `ambiguous:false` دیگر مدرک قطعی بودن نیست؛ نبود status یا نبود کد ⇒ ambiguous (S42/C16).
- خطای محلی نبود نشست/شکست `getSession` ⇒ `localAuthFailureOutcome` (ambiguous، status=۰؛ هیچ پاسخی از سرور نیست؛ Attempt حفظ می‌شود؛ پیام‌های فارسی کاربر حفظ شد). `getSession()` reject صراحتاً catch می‌شود (S52؛ C15).

**سرور (`supabase/functions/admin-api/index.ts`)**: همهٔ مسیرهای رد place_order حالا `code` پایدار می‌دهند و کدهای تراکنش نگاشت می‌شوند: P0001→۴۰۹ `INSUFFICIENT_STOCK`، P0002→۴۰۰ `INVALID_ORDER`، P0003→۴۰۰ `INVALID_SHIPPING_METHOD`، P0004→۴۰۰ `ORDER_PRODUCT_UNAVAILABLE`، ۲۲۰۲۳→۴۰۰ `INVALID_ORDER_REQUEST`؛ احراز/مسدودی→`UNAUTHORIZED`/`FORBIDDEN`؛ کلید نامعتبر→`INVALID_IDEMPOTENCY_KEY`؛ ورودی/اعتبارسنجی/ادغام>۹۹→`INVALID_ORDER_REQUEST`؛ خطاهای پیش‌بررسی/RPC نامعلوم→۵۰۰ `ORDER_PRECHECK_FAILED`/`ORDER_RPC_NETWORK`/`ORDER_RPC_FAILED`/`ORDER_RPC_UNEXPECTED`/`ORDER_ROW_INVALID`/`ORDER_PRIOR_UNREADABLE` (همگی مبهم). `IDEMPOTENCY_KEY_PAYLOAD_MISMATCH` عمداً در allowlist نیست (mismatch می‌ماند). پیام‌های کاربر (فارسی) بدون تغییر مانده‌اند.

**هرگز قطعی نیستند حتی با ۴۰۰/۴۰۱/۴۰۳/۴۰۹**: کد ناشناخته یا نبود کد؛ **۴۰۸/۴۲۹/۵xx** همیشه ambiguous؛ **mismatch** هرگز قطعی و هرگز پاک‌کنندهٔ کلید نیست؛ **200 با دادهٔ ناقص سفارش** ambiguous است.

**تست‌ها (همه محلی اجرا شده‌اند)**: C1–C20 در `supabase/tests/place_order_outcome_test.ts` (مسیر خطای HTTP، شبکه، JSON ناقص، mismatch، allowlist کامل، دفاع عمقی Phase 6: خطای محلی نشست، نبود status/کد، کد ناشناخته با status allowlist)؛ S42–S54 در `idempotency_test.ts` (status-only حذف، v2/v3+marker رگرسیون‌ها، cleanup نیمه‌تأییدشده، قطعی+cleanup تأییدشده، خطای محلی نشست ⇒ ambiguous، قطعی با پاک‌سازیِ ناموفق ⇒ fail-closed بدون کلید جایگزین، قطعی با پاک‌سازی سالم ⇒ کلید تازهٔ not_attempted)؛ P13–P17 در `admin_api_place_order_test.ts` (ادغام اقلام: ۹۹ قبول/۱۰۰ رد + کد `INVALID_ORDER_REQUEST`، نگاشت P000x/۲۲۰۲۳/ناشناخته، احراز/مسدودی/کلید/ورودی با کد+status مطابق)؛ گارد ساختاری R17 با قرارداد جدید هماهنگ شد. شمردن آزمون‌ها در گزارش نهایی §«نتایج» آمده است.

**محدودیت‌ها (بدون تغییر)**: تست‌های stub ≠ اثبات E2E/دیتابیس واقعی؛ CI وجود ندارد؛ هیچ Migration/SQL/RPC/RLS/trigger تغییری نخورده است؛ پاک‌سازیِ attempted فقط از مسیر تأییدشده (`finishOrderAttemptDefinitiveFailure`/`finishOrderAttemptSuccess`/`clearAllAttemptStateVerified`) انجام می‌شود.


### ۱۶-هـ. بستن دورزدن طبقه‌بندی خطای احراز هویت محلی (commit بعد از fe7608c)

- **نقص**: orderApi هنگام نبود access token برمی‌گرداند `{ ok:false, ambiguous:false, error:'برای ثبت سفارش وارد حساب شوید.' }` بدون هیچ status/کدی؛ `classifyPlaceOrderOutcome` بدون status پرچمِ `ambiguous:false` را «definitive» می‌گرفت ⇒ Attempt متخلص‌نشده ممکن بود بدون پاسخ قطعی سرور پاک شود.
- **اصلاح (Phase 6)**: (۱) `localAuthFailureOutcome(message)` در orderOutcome.ts — ambiguous، status=۰؛ نبود نشست یا شکست `getSession()` ( reject صریح catch) هر دو این مسیر را می‌روند؛ پیام فارسی کاربر حفظ شد؛ (۲) `classifyPlaceOrderOutcome` حالا اصلاً به پرچمِ `ambiguous` تکیه نمی‌کند: قطعی فقط با **کد allowlist + status دقیقاً منطبق** (S42؛ C16/C20)؛ (۳) هیچ کدِ کلاینت‌ساخته‌ای نمی‌تواند allowlist را تطبیق دهد مگر statusش منطبق باشد (status=۰ هرگز تطبیق نمی‌کند؛ C15).
- **ناوردایی نهایی classifier**: definitive ⇔ code∈allowlist ∧ status=map[code] ∧ outcome از مسیر HTTP آمده باشد؛ در غیر این صورت ambiguous/mismatch. mismatch بدون تغییر.
- **تست‌های جدید**: S52 (خطای محلی نشست ⇒ ambiguous؛ Attempt حفظ)، S53 (قطعی + پاک‌سازی ناموفق ⇒ fail-closed، بدون کلید جایگزین)، S54 (قطعی + پاک‌سازی سالم ⇒ کلید تازه not_attempted)؛ C15–C20 (محلی نشست، نبود status/کد، ناوردایی classifier مستقل از پرچم).
- هیچ SQL/RPC/RLS/trigger/Migration/CI/main تغییری نکرد؛ قرارداد ۸ کد فیز ۵ دست‌نخورده ماند (C13 تأیید می‌کند).
