# تنظیمات محیطی کلاینت یه جا (AUDIT-05)

> وضعیت: این سند اجرا نبوده و فقط قرارداد پیکربندی را توضیح می‌دهد. هیچ staging/productionای از اینجا خودبه‌خود تغییر نمی‌کند.
> مرتبط: `src/lib/envCore.ts` (اعتبارسنجی خالص)، `src/lib/env.ts` (بارگذاری fail-fast با import.meta.env)، `.env.example`.

## متغیرهای الزامی Client

| متغیر | الزامی | معنا | مثال |
|---|---|---|---|
| `VITE_SUPABASE_URL` | ✅ | ریشهٔ پروژهٔ **همان محیط** (توسعه/آزمون/staging/production). فقط `https://`. بدون اسلش پایانی و بدون fallback. | `https://YOUR-PROJECT-REF.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | ✅ | کلید **عمومی** (publishable/anon) همان پروژه. طراحی Supabase آن را public می‌داند؛ داده‌ها با RLS محافظت می‌شوند. هرگز service_role. | `sb_publishable_REPLACE_ME` |
| `VITE_OWNER_PHONE` | ❌ | فقط میان‌بر نمایش UI (نمایش لینک مدیریت). کنترل واقعی فقط سمت سرور (OWNER_PHONE در Edge Function) است. نبودش ⇒ میان‌بر نمایش داده نمی‌شود. | `09xxxxxxxxx` |

هیچ مقدار fallback ی در کد وجود ندارد؛ اگر `VITE_SUPABASE_URL` یا `VITE_SUPABASE_PUBLISHABLE_KEY` نباشند/نامعتبر باشند، برنامه در لحظهٔ بارگذاری با پیام صریح متوقف می‌شود (fail-fast) و **هرگز** بی‌صدا به هیچ پروژه‌ای وصل نمی‌شود.

## جداسازی محیط‌ها

برای هر محیط یک فایل/پیکربندی مستقل داشته باشید (Vite از `.env.local`، `.env.production` و متغیرهای محیط build می‌خواند):

| محیط | فایل پیشنهادی | VITE_SUPABASE_URL | کلید |
|---|---|---|---|
| توسعه | `.env.local` (همین‌جا commit نشود) | پروژهٔ dev | publishable کلید dev |
| آزمون/E2E | `.env.test` | پروژهٔ test | publishable کلید test |
| staging | تنظیمات build سرویس میزبانی | پروژهٔ staging | publishable کلید staging |
| production | تنظیمات build سرویس میزبانی | پروژهٔ production | publishable کلید production |

هر build «همین محیط» را embed می‌کند؛ نتیجهٔ bundle هیچ پیوندی به پروژهٔ دیگر ندارد.

## قواعد امنیتی

- فقط مقادیر **عمومی** (URL و publishable key) مجازند در bundle قرار بگیرند.
- `SUPABASE_SERVICE_ROLE_KEY`، کلیدهای کاوه‌نگار/Resend/OTP/Vault و هر secret دیگر **هرگز** نباید در متغیرهای `VITE_*` یا bundle قرار بگیرد؛ آن‌ها فقط در Secretهای Edge Function هستند.
- `.env.local` و هر فایلی که مقدار واقعی دارد را commit نکنید (`.gitignore` را کنترل کنید).
- در CI/میزبانی، مقدارها را از Secret Manager/Environment variables بگیرید؛ نه از فایل داخل repo.

## استفاده

```bash
cp .env.example .env.local   # مقدارهای محیط توسعه را بنویسید
npm run build                # bundle همین محیط را embed می‌کند
npm test                     # تست‌های واحد (vitest) — به شبکه/پروژهٔ واقعی وصل نمی‌شود
npm run test:admin-api       # تست‌های Deno برای Edge Function — به شبکهٔ واقعی وصل نمی‌شود
```

تأیید عملی پس از build: رشتهٔ ref پروژهٔ واقعی (همان `YOUR-PROJECT-REF` که در build استفاده شده) نباید در `dist/assets/*.js` به‌صورت هاردکد وجود داشته باشد (یعنی bundle فقط از env خوانده باشد)؛ `service_role` نیز نباید در bundle ظاهر شود.

## مهاجرت‌های مرتبط (AUDIT-02/03/04 — فقط فایل؛ اجرا نشده)

| فایل | هدف | پیش‌نیاز | rollback |
|---|---|---|---|
| `20261229210000_coupon_check_rate_limit.sql` | محدودیت نرخ اتمیک coupon_check (جدول `yehja_rate_limits` + ۲ RPC) | ندارد | DROP دو تابع + DROP TABLE (پس از بازگرداندن admin-api سازگار) |
| `20261229211000_ticket_append_reply.sql` | append اتمیک پاسخ تیکت (تابع `yehja_ticket_append_reply`) | `20261227093000_support_tickets.sql` | DROP تابع |
| `20261229212000_abandoned_cart_claim.sql` | claim-then-send سبد رهاشده (ستون‌های `claimed_by`/`claim_expires_at` + تابع `yehja_claim_abandoned_carts`) | جدول `yehja_abandoned_carts` موجود (یا ایجاد fresh با ساختار مستندشده) | DROP تابع؛ ستون‌ها بی‌اثر می‌مانند |

جزئیات قرارداد، پیش‌نیاز، اثر، مجوزها و روش rollback هر migration در سربرگ خود همان فایل مستند شده است؛ همه آماده‌اند اما **روی هیچ محیط واقعی اجرا نشده‌اند**.
