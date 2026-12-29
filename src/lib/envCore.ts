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

const PUBLISHABLE_PREFIX = 'sb_publishable_'
const SECRET_PREFIX = 'sb_secret_'
const JWT_PART_RE = /^[A-Za-z0-9_-]+$/
// پیام‌های خطای این بخش عمداً مقدار کلید را چاپ نمی‌کنند (هیچ secretی در لاگ/گزارش نمی‌رود).

export type KeyVerdict = { ok: true; value: string } | { ok: false; error: string }

const b64urlDecode = (seg: string): string | null => {
  try {
    if (!JWT_PART_RE.test(seg)) return null
    const b64 = seg.replace(/-/g, '+').replace(/_/g, '/')
    const pad = '='.repeat((4 - (b64.length % 4)) % 4)
    const bin = atob(b64 + pad)
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
    return new TextDecoder().decode(bytes)
  } catch {
    return null
  }
}

/**
 * اعتبارسنجی کلید عمومی Supabase — مستقل و خالص (بدون import.meta، قابل آزمون واحد).
 *
 * سیاست fail-closed (چیزی جز دو شکل مجاز پذیرفته نمی‌شود):
 *   (الف) کلید جدیدِ publishable با پیشوند «sb_publishable_» (پسوند حداقل ۱۰ نویسه).
 *   (ب) JWT قدیمی با role==='anon' و (اگر exp داشته باشد) منقضی‌نشده.
 * صراحتاً رد می‌شود: «sb_secret_*» (پیشوند محرمانه)، هر JWT با role==='service_role'
 * (یا هر role دیگری به‌جز anon)، JWT مالفورم (segment/base64/JSON نامعتبر)، و هر پسوند/پیشوند ناشناخته.
 *
 * توجه صادقانه: در کلاینت فقط claim «role» و «exp» بررسی می‌شود؛ امضای JWT سمت سرور بررسی می‌شود.
 * هدف این تابع جلوگیری از قرار دادن کلید service_role/محرمانه در bundle است — نه احراز هویت.
 * پیام‌های خطا هرگز مقدار کلید را بازگردانند/چاپ نمی‌کنند.
 */
export function validatePublishableKey(raw: string | undefined): KeyVerdict {
  const key = String(raw ?? '').trim()
  if (!key) return { ok: false, error: '[yehja] متغیر محیطی الزامی «VITE_SUPABASE_PUBLISHABLE_KEY» تنظیم نشده است.' }
  if (key.length > 512) return { ok: false, error: '[yehja] «VITE_SUPABASE_PUBLISHABLE_KEY» بیش از حد طولانی است (سقف ۵۱۲ نویسه).' }
  if (/\s/.test(key)) return { ok: false, error: '[yehja] «VITE_SUPABASE_PUBLISHABLE_KEY» شامل فاصله/نویسهٔ کنترلی است.' }

  // (۱) پیشوندهای محرمانه — هرگز به bundle راه نمی‌یابند
  if (key.toLowerCase().startsWith(SECRET_PREFIX)) {
    return { ok: false, error: '[yehja] «VITE_SUPABASE_PUBLISHABLE_KEY» یک کلید محرمانه (sb_secret_…) است؛ کلید عمومی همان محیط لازم است. مقدار کلید نمایش داده نمی‌شود.' }
  }
  // (۲) کلید جدیدِ publishable
  if (key.startsWith(PUBLISHABLE_PREFIX)) {
    if (key.length < PUBLISHABLE_PREFIX.length + 10) {
      return { ok: false, error: '[yehja] «VITE_SUPABASE_PUBLISHABLE_KEY» مالفورم است (پسوند کلید publishable کوتاه است).' }
    }
    return { ok: true, value: key }
  }
  // (۳) JWT قدیمی — header معمولاً با eyJ آغاز می‌شود
  if (/^eyJ[A-Za-z0-9_-]*\./.test(key) || key.split('.').length === 3) {
    const parts = key.split('.')
    if (parts.length !== 3 || parts.some((p) => !JWT_PART_RE.test(p))) {
      return { ok: false, error: '[yehja] «VITE_SUPABASE_PUBLISHABLE_KEY» JWT نامعتبر است (segmentها نامعتبر).' }
    }
    const payloadText = b64urlDecode(parts[1])
    if (payloadText === null) {
      return { ok: false, error: '[yehja] «VITE_SUPABASE_PUBLISHABLE_KEY» JWT نامعتبر است (payload قابل decode نیست).' }
    }
    let payload: unknown
    try { payload = JSON.parse(payloadText) } catch {
      return { ok: false, error: '[yehja] «VITE_SUPABASE_PUBLISHABLE_KEY» JWT نامعتبر است (payload JSON نیست).' }
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return { ok: false, error: '[yehja] «VITE_SUPABASE_PUBLISHABLE_KEY» JWT نامعتبر است (payload object نیست).' }
    }
    const role = (payload as Record<string, unknown>).role
    if (role === 'service_role') {
      return { ok: false, error: '[yehja] «VITE_SUPABASE_PUBLISHABLE_KEY» یک JWT با نقش service_role است؛ کلید عمومی (anon) همان محیط لازم است. مقدار کلید نمایش داده نمی‌شود.' }
    }
    if (role !== 'anon') {
      return { ok: false, error: '[yehja] «VITE_SUPABASE_PUBLISHABLE_KEY» JWT با نقش ناشناخته است؛ فقط نقش anon مجاز است.' }
    }
    const exp = (payload as Record<string, unknown>).exp
    if (exp !== undefined) {
      if (typeof exp !== 'number' || !Number.isFinite(exp)) {
        return { ok: false, error: '[yehja] «VITE_SUPABASE_PUBLISHABLE_KEY» JWT نامعتبر است (exp نامعتبر).' }
      }
      if (exp * 1000 <= Date.now()) {
        return { ok: false, error: '[yehja] «VITE_SUPABASE_PUBLISHABLE_KEY» یک JWT منقضی است؛ یک کلید معتبر همان محیط تنظیم کنید.' }
      }
    }
    return { ok: true, value: key }
  }
  // (۴) هر پسوند sb_ ناشناخته یا فرمت ناشناخته — fail-fast (هیچ fallbackای وجود ندارد)
  if (/^sb_/i.test(key)) {
    return { ok: false, error: '[yehja] «VITE_SUPABASE_PUBLISHABLE_KEY» پیشوند sb_ ناشناخته دارد؛ فقط کلید publishable/anon مجاز است.' }
  }
  return { ok: false, error: '[yehja] «VITE_SUPABASE_PUBLISHABLE_KEY» معتبر به نظر نمی‌رسد؛ کلید عمومی همان محیط را طبق docs/ENVIRONMENT.md تنظیم کنید.' }
}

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
  const keyVerdict = validatePublishableKey(raw.VITE_SUPABASE_PUBLISHABLE_KEY)
  if (keyVerdict.ok === false) throw new Error(keyVerdict.error)
  const key = keyVerdict.value
  const ownerPhone = String(raw.VITE_OWNER_PHONE ?? '').trim()
  return { url: url.replace(/\/+$/, ''), publishableKey: key, ownerPhone: ownerPhone || null }
}

/** آدرس فراخوانی Edge Function برای همین محیط — هرگز از literal ثابت استفاده نمی‌شود. */
export function deriveAdminApiUrl(env: PublicEnv): string {
  return env.url + '/functions/v1/admin-api'
}
