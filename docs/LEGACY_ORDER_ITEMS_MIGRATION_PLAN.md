# طرح مهاجرت امن «اقلام سفارش‌های قدیمی» به ساختار `id`

> **وضعیت:** طرح — **هیچ داده‌ای تغییر نمی‌کند و هیچ SQLی در این برنچ ساخته/اجرا نشده است.**
> مهاجرت واقعی فقط پس از تأیید صریح مالک و در برنچ/پنجرهٔ مقرر خودش انجام می‌شود.
> **تاریخ:** ۲۰۲۶-۱۲-۰۸ — **مرتبط:** گارد `ORDER_ITEMS_LEGACY_INCOMPATIBLE` در `admin-api` و `docs/PRODUCTION_REMEDIATION_DESIGNS.md`.

---

## ۱. مسئله

| دوره | نحوهٔ ذخیرهٔ اقلام در `yehja_orders.data.items[]` |
|---|---|
| سفارش‌های قدیمی (قبل از `a06384c`) | کلید **`productId`** (مثلاً `{ "productId": "prod-9", "qty": 2, "unitPrice": ... }`) |
| سفارش‌های جدید (RPC `yehja_place_order_transactional`) | کلید **`id`** (مثلاً `{ "id": "prod-9", "title": ..., "qty": 2, "unitPrice": 100000 }`) |

`yehja_cancel_order` (لغو تراکنشی) فقط کلید **`id`** را می‌خواند و موجودی را برمی‌گرداند. برای سفارش‌های قدیمی درخواست لغو، موجودی را **اشتباه یا هرگز نمی‌برگرداند** (و بدتر: اگر اقلام مخلوط باشند می‌تواند بخشی را برگرداند).

**رفتار فعلی (fail-closed، پیاده‌شده در این برنچ):** مسیر `update_order(status=cancelled)` قبل از صدا زدن RPC، ساختار `data.items` را بررسی می‌کند؛ هر قلم با ساختار قدیمی/مخلوط/خراب یا نبودِ `items` ⇒ پاسخ کنترل‌شدهٔ `409` با کد `ORDER_ITEMS_LEGACY_INCOMPATIBLE` + `tracking` + ثبت در `yehja_security_events` و `yehja_audit_logs`. **RPC لغو اصلاً صدا زده نمی‌شود** و موجودی دست‌نمی‌خورد. لغو سفارشِ قبلاً `cancelled` همچنان `noop` امن است.

## ۲. هدف مهاجرت

یکپارچه‌سازیِ کلید به `id` در تمام سفارش‌ها، با حفظ کامل دادهٔ تاریخی؛ به‌گونه‌ای که:

1. پس از مهاجرت، گارد §۱ دیگر هیچ سفارش معتبری را بلاک نکند؛
2. هیچ مبلغ/موجودی/کد رهگیری/شناسه تغییر نکند — فقط **نام کلید** `productId` → `id` (و پرکردنِ کمِ فیلدهای ممکن‌الحذف)؛
3. قبل/بعد قابل راستی‌آزمایی باشد؛ در صورت هر تناقض، مهاجرت متوقف (abort) شود.

**نگاشت کلیدها (همهٔ سفارش‌های قدیمی؛ این ۱:۱ است):**
`items[].productId` → `items[].id` (همان مقدار رشته‌ای). `qty` و `unitPrice` دست‌نخورده می‌مانند.

## ۳. بررسی اولیه (فقط خواندنی — شمارنده‌های ایمنی)

قبل از هر تصمیم، این شمارش‌ها روی Replica/بک‌آپ اجرا می‌شود (با psql روی مقصد مشخص — **نه در این برنچ**):

```sql
-- شمارِ سفارش‌های دارای حداقل یک قلم قدیمی (productId و بدون id)
SELECT count(*) AS legacy_items_orders
FROM yehja_orders o
WHERE EXISTS (
  SELECT 1 FROM jsonb_array_elements(coalesce(o.data->'items','[]'::jsonb)) it
  WHERE jsonb_typeof(it) = 'object' AND it ? 'productId' AND NOT (it ? 'id')
);

-- شمارِ سفارش‌های مخلوط (هر دو نوع قلم در یک سفارش)
SELECT count(*) AS mixed_orders
FROM yehja_orders o
WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(o.data->'items') it WHERE it ? 'id')
  AND EXISTS (SELECT 1 FROM jsonb_array_elements(o.data->'items') it WHERE it ? 'productId');

-- سفارش‌های با items ناخوانا (items موجود ولی آرایه نیست)
SELECT count(*) AS unreadable_items
FROM yehja_orders o
WHERE o.data ? 'items' AND jsonb_typeof(o.data->'items') <> 'array';

-- سفارش‌های بدون data یا بدون items (باید جداگانه بررسی شوند)
SELECT count(*) FILTER (WHERE o.data IS NULL) AS null_data,
       count(*) FILTER (WHERE o.data IS NOT NULL AND NOT (o.data ? 'items')) AS no_items
FROM yehja_orders o;
```

**قواعد تصمیم:**
- `legacy_items_orders == 0` و `mixed_orders == 0` و `unreadable_items == 0` ⇒ چیزی برای مهاجرت نیست؛ فقط گارد را با همین شواهد بازنگری کنید.
- هر مقدار > 0 ⇒ مهاجرت با مراحل §۴ انجام می‌شود؛ `unreadable` ابتدا **دستی** بررسی می‌شود (خودکار هرگز لمس نمی‌شود).
- `null_data`/`no_items`: فقط گزارش؛ لغو آن‌ها بدون دخالت انسانی ممنوع است.

## ۴. مراحل مهاجرت (پیشنهادی؛ اجرا نمی‌شود)

**پیش‌نیاز (الزامی):** بکاپ کامل دیتابیس + راستی‌آزمایی بازگردانی (طبق `docs/SUPABASE_DEPLOY_RUNBOOK.md`): `supabase db dump --remote` برای roles/schema/data در پوشهٔ امن خارج از git، یا PITR اگر فعال است. بدون نمونهٔ راستی‌آزمایی‌شدهٔ برگرداندن، هیچ مهاجرتی اجرا نشود.

**فاز ۰ — پنجره:** در ساعات کم‌ترافیک؛ «read-only mode» برای سفارش‌ها ترجیحی است ولی الزامی نیست اگر به‌صورت تراکنشی و دسته‌ای انجام شود.

**فاز ۱ — تست روی دادهٔ دورریختنی (staging/fork):**
کل مهاجرت را روی نمونهٔ محلی یا Supabase Branch اجرا کنید (نه روی Production):

```sql
BEGIN;
-- پیش‌بررسی: شمار legacy باید ثابت بماند پس از این SELECT
CREATE TEMP TABLE legacy_before ON COMMIT DROP AS
SELECT id, data->'items' AS items FROM yehja_orders
WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(coalesce(data->'items','[]'::jsonb)) it
              WHERE jsonb_typeof(it) = 'object' AND it ? 'productId');

UPDATE yehja_orders o
SET data = jsonb_set(o.data, '{items}', (
  SELECT jsonb_agg(
    CASE WHEN jsonb_typeof(it) = 'object' AND it ? 'productId' AND NOT (it ? 'id')
         THEN (it - 'productId') || jsonb_build_object('id', it->'productId')
         ELSE it END
    ORDER BY ord  -- ترتیب اقلام حفظ می‌شود
  )
  FROM jsonb_array_elements(o.data->'items') WITH ORDINALITY AS t(it, ord)
)), updated_at = now()
WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(o.data->'items') it
              WHERE jsonb_typeof(it) = 'object' AND it ? 'productId');

-- بررسی پسین: هیچ قلمی با productId نباید باقی مانده باشد
SELECT count(*) FROM yehja_orders o
WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(o.data->'items') it
              WHERE jsonb_typeof(it) = 'object' AND it ? 'productId');
-- باید ۰ برگردد؛ وگرنه ROLLBACK و گزارش
COMMIT;  -- یا ROLLBACK در صورت هر تناقض
```

- `id` هر سفارش و `order_number` دست‌نمی‌خورد؛ `created_at` دست‌نمی‌خورد (`updated_at` آگاهانه به‌روز می‌شود و در آدیت ثبت می‌شود)؛
- `productId` حذف می‌شود چون `id` همان معنا را با نام جدید دارد (تکرارِ کلید = ابهام برای مصرف‌کننده‌ها)؛ اگر ترجیح تیم نگه‌داشتن `productId` به‌عنوان alias موقت است، در `data` نگذارید — به‌جایش در جدول مستندات علامت بزنید (کهنه‌تر برای داده‌ها مفید نیست چون کلیدها یکتا هستند).

**فاز ۲ — Production (فقط با تأیید صریح مالک):**
اجرای همان اسکریپت در یک تراکنش واحد، با خروجی شمارنده‌های قبل/بعد در همان جلسه psql ذخیره شوند؛ سپس `VACUUM ANALYZE yehja_orders` و یک لغو آزمایشی روی **یک سفارش واقعیِ قدیمیِ کم‌ریسک** (پس از تأیید مالک) و راستی‌آزمایی `restocked`.

**فاز ۳ — بازگشایی گارد:**
اگر فاز ۲ با شمارنده‌های سالم تمام شد، می‌توان در PR بعدی گارد `ORDER_ITEMS_LEGACY_INCOMPATIBLE` را به‌جای «بلاک» به «لاگ + ادامه» تبدیل کرد — یا آن را نگه داشت تا داده‌های مخلوطِ باقی‌مانده (اگر بود) دستی رفع شوند. **پیش‌فرض: نگه‌داشتن گارد.**

## ۵. راستی‌آزمایی و rollback

**راستی‌آزمایی (بعد از مهاجرت):**

```sql
-- ۱) هیچ productId ی در هیچ آیتمی نماند
SELECT count(*) AS remaining_legacy FROM yehja_orders o,
  jsonb_array_elements(coalesce(o.data->'items','[]'::jsonb)) it
WHERE it ? 'productId';

-- ۲) تعداد اقلام هر سفارش تغییر نکرده باشد (مقایسه با legacy_before)
-- ۳) مجموع qty و unitPrice قبل/بعد یکسان باشد
-- ۴) تست لغو واقعی (§۴ فاز ۲)
```

**Rollback:** چون UPDATE یک‌طرفه است، rollback = **بازگرداندن از بکاپ** (§۴ پیش‌نیاز) یا `pg_restore` روی همان snapshot؛ به همین دلیل بکاپ راستی‌آزمایی‌شده شرط اجراست، نه توصیه.

## ۶. چه چیزی «خارج» از این مهاجرت است

- ساخت/حذف/تغییر **trigger** موجودی (`yehja_orders_decrement_stock`) → `docs/PRODUCTION_REMEDIATION_DESIGNS.md` §۲.
- سفارش‌های `data IS NULL` یا `items` غیرآرایه ⇒ فقط دستی، با سیاست جداگانه (§۳).
- سفارش‌های تستی/بذری (اگر از seed قدیمی مانده‌اند) ⇒ جدا و با تأیید مالک پاک/اصلاح می‌شوند — هرگز در همان تراکنش.

## ۷. یادداشت الحاقی — مالکیت سفارش‌ها و `user_id` (تصمیم: بدون fallback به شماره تلفن)

**وضعیت امروز (این PR):** `my_orders` و «راستی‌آزمایی خرید» (`review_submit`) سفارش‌ها را **فقط با `user_id`** فیلتر می‌کنند؛ هیچ fallback به `customer_phone` وجود ندارد. شماره تلفن اثبات مالکیت سفارش نیست؛ تغییر شمارهٔ تلفن کاربر نیز مالکیت را منتقل نمی‌کند.

**پیامد برای داده‌های قدیمی:** سفارش‌های legacy که ستون/مقدار `user_id` ندارند (یا `user_id` تهی/نامعتبر دارند) **هرگز** به‌صورت خودکار به پروفایلی منتسب نمی‌شوند؛ بنابراین در `my_orders` و verifiedPurchase برای چنین سفارش‌هایی «مالکیت اثبات‌نشده» باقی می‌مانند و کاربر آن‌ها را نمی‌بیند/به‌عنوان خرید قطعی تأیید نمی‌شود. این رفتار عمدی و fail-closed است.

**طرح انتسابِ احتمالیِ آتی (نیازمند تأیید صریح مالک + بکاپ راستی‌آزمایی‌شده + migration جدا — خارج از این PR):**

1. شناسایی کاندیدهای انتساب: سفارش‌های legacy با `data->>'customerPhone'`/`customer_phone` که شماره‌شان دقیقاً با **یک** پروفایل موجود تطبیق دارد (شمارهٔ یکتا در `yehja_profiles`).
2. گزارش pre-flight: تعداد کاندیدها، چندشماره‌ای‌ها (شماره متعلق به بیش از یک پروفایل)، شمارهٔ بدون صاحب — همه به‌صورت گزارش خروجی می‌شوند؛ **هیچ تغییر خودکاری اعمال نمی‌شود**.
3. پس از تأیید مالک و بکاپ: `UPDATE` فقط برای کاندیدهای یکتا، در دسته‌های کوچک، با شمارنده‌های قبل/بعد و ثبت در audit log؛ تراکنش واحد یا دسته‌ای؛ ROLLBACK در هر تناقض.
4. مواردی که خودکار نمی‌شوند: شمارهٔ چندصاحبه، شمارهٔ بدون صاحب، `data IS NULL`، اقلام مخلوط — دستی و با مستندات جدا.
5. تا قبل از اجرای این طرح، «سفارش قدیمی بدون `user_id`» به معنای **عدم اثبات مالکیت** است و هیچ endpoint ای نباید آن را برگرداند.
