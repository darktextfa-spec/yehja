// اعتبارسنجی خالصِ تنظیمات عمومی کلاینت (بدون import.meta) — قابل آزمون واحد در Deno/Node.
// قرارداد env (جزئیات کامل در docs/ENVIRONMENT.md):
//   VITE_SUPABASE_URL              — الزامی؛ فقط https و میزبان معتبر (دامنهٔ پروژهٔ Supabase همان محیط است).
//   VITE_SUPABASE_PUBLISHABLE_KEY  — الزامی؛ کلید public/publishable همان محیط (هرگز service_role).
//   VITE_OWNER_PHONE               — اختیاری؛ فقط اشارهٔ UI برای نمایش میان‌بر مدیریت (کنترل واقعی سمت سرور است).
// هیچ fallback ی به هیچ پروژه‌ای وجود ندارد؛ نبود/نامعتبر بودنِ مقدارها ⇒ خطای صریح (fail-fast).

export interface PublicEnv {
  url: string
  publishableKey: string
  ownerPhone: string | null
}

const MISSING = (name: string) =>
  new Error(
    '[yehja] متغیر محیطی الزامی «' + name + '» تنظیم نشده است. ' +
    'قبل از build/run یکی از فایل‌های .env.<mode> را طبق docs/ENVIRONMENT.md تنظیم کنید؛ هیچ fallback ی به هیچ پروژه‌ای وجود ندارد.',
  )

export function validatePublicEnv(raw: Record<string, string | undefined>): PublicEnv {
  const url = String(raw.VITE_SUPABASE_URL ?? '').trim()
  if (!url) throw MISSING('VITE_SUPABASE_URL')
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    throw new Error('[yehja] مقدار «VITE_SUPABASE_URL» یک URL معتبر نیست: «' + url.slice(0, 60) + '»')
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('[yehja] «VITE_SUPABASE_URL» باید با https:// باشد (مقدار دریافتی: ' + parsed.protocol + '//)')
  }
  const key = String(raw.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim()
  if (!key) throw MISSING('VITE_SUPABASE_PUBLISHABLE_KEY')
  if (key.length > 512 || /\s/.test(key)) {
    throw new Error('[yehja] مقدار «VITE_SUPABASE_PUBLISHABLE_KEY» معتبر به نظر نمی‌رسد (فاصله/طول نامعتبر).')
  }
  const ownerPhone = String(raw.VITE_OWNER_PHONE ?? '').trim()
  return { url: url.replace(/\/+$/, ''), publishableKey: key, ownerPhone: ownerPhone || null }
}

/** آدرس فراخوانی Edge Function برای همین محیط — هرگز از literal ثابت استفاده نمی‌شود. */
export function deriveAdminApiUrl(env: PublicEnv): string {
  return env.url + '/functions/v1/admin-api'
}
