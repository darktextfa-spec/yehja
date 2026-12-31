// Admin API for Yehja store — owner-only management + self-service profile API.
// Auth: caller presents a Supabase Auth access_token (phone OTP یا ایمیل). Verified via /auth/v1/user.
// G18 — مدل هویت دوگانه (fail-closed): JWT معتبر برای همهٔ اکشن‌ها الزامی است؛ اکشن‌های وابسته به هویت تلفنی
// برای کاربر ایمیلی با 403 (code PHONE_REQUIRED) رد می‌شوند؛ مالکیت مالک فقط با شماره تأییدشدهٔ مطابق OWNER_PHONE؛
// نقش‌ها هرگز از ایمیل/نبودن شماره استنتاج نمی‌شوند؛ اکشن ناشناخته پس از احراز هویت معتبر با 404 برگردانده می‌شود.
// Management actions require yehja_users.role === 'owner' AND the authenticated phone to equal the
// ENV-configured OWNER_PHONE allow-list (fail-closed: when unset/invalid, no account is owner).
// profile_* actions work for any signed-in user; each can only read/update their own row.
// Written without regex escapes so the JSON payload needs no manual escaping.

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

// Phase 2 payment provider adapters (provider-specific DTOs/auth live in ./payments/*).
import { DigiPayAdapter } from './payments/digipay.ts'
import { SnappPayAdapter } from './payments/snappay.ts'
import { TorobPayAdapter } from './payments/torobpay.ts'
import {
  tomanToRial,
  type PaymentProvider, type PaymentProviderKey, type ProviderConfig, type ProviderOpResult,
} from './payments/types.ts'

// ---------- CORS: allow-list صریح و محدود ----------
// پروداکشن: فقط Originهای رسمی فروشگاه (هویت عمومی دامنه؛ نه Secret).
// هر Origin دیگر — از جمله لوکال CI/E2E — فقط با تنظیم صریح YEHJA_EXTRA_ALLOWED_ORIGINS
// به‌عنوان Secret/ENV روی همان پروژه (مثلاً فقط Staging) اضافه می‌شود؛ wildcard مجاز نیست؛
// بیش از ۸ Origin اضافی یا ورودی نامعتبر نادیده گرفته می‌شود.
// درخواست بدون Origin (curl/سرور به سرور) از محدودیت CORS مستثناست چون CORS مفهومی مرورگری است.
const PRODUCTION_ORIGINS: readonly string[] = ['https://yehja.ir', 'https://www.yehja.ir']
const MAX_EXTRA_ORIGINS = 8
// https با دامنهٔ معتبرِ مشخص، یا http فقط روی localhost/127.0.0.1 (CI/E2E). هیچ wildcard/path مجاز نیست.
const ORIGIN_RE = /^(https:\/\/[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+|http:\/\/(localhost|127\.0\.0\.1)(:[0-9]{1,5})?)$/
const normalizeOrigin = (raw: string): string | null => {
  const o = raw.trim().toLowerCase().replace(/\/+$/g, '')
  if (!o || o.length > 120 || o.includes('*')) return null
  return ORIGIN_RE.test(o) ? o : null
}
const allowedOrigins = (): Set<string> => {
  const out = new Set<string>(PRODUCTION_ORIGINS)
  const extra = Deno.env.get('YEHJA_EXTRA_ALLOWED_ORIGINS') ?? ''
  for (const part of extra.split(',')) {
    if (out.size >= PRODUCTION_ORIGINS.length + MAX_EXTRA_ORIGINS) break
    const o = normalizeOrigin(part)
    if (o) out.add(o)
  }
  return out
}
/** true یعنی مسیر درخواست مجاز است (بدون Origin ⇒ مسیر غیرمرورگریِ مجاز). */
export function isOriginAllowed(origin: string | null): boolean {
  if (origin === null) return true
  const o = normalizeOrigin(origin)
  return o !== null && allowedOrigins().has(o)
}

function corsFor(req: Request): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, content-type, x-cron-secret',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    Vary: 'Origin',
  }
  const origin = req.headers.get('origin')
  const o = origin ? normalizeOrigin(origin) : null
  if (o && allowedOrigins().has(o)) headers['Access-Control-Allow-Origin'] = o
  return headers
}
const jsonWith = (c: Record<string, string>, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...c, 'Content-Type': 'application/json; charset=utf-8' } })

// canonical phone — دقیقاً ۱۱ نویسهٔ ASCII: «09» + ۹ رقم.
// نکتهٔ حیاتی: در جاوااسکریپت، anchor «$» قبل از پایانهٔ خط پایانی (بک‌اسلش-n / بک‌اسلش-r / U+2028 / U+2029) هم match می‌کند؛
// پس صرفاً regex کافی نیست — طول دقیق رشته صریحاً کنترل می‌شود (و regex فقط ASCII [0-9] را قبول می‌کند).
// همین قرارداد در لایهٔ SQL نیز با «char_length = 11» + regex هم‌تراز اعمال می‌شود.
export function isCanonicalPhone(p: unknown): p is string {
  return typeof p === 'string' && p.length === 11 && /^09[0-9]{9}$/.test(p)
}

function normalizePhone(p?: string | null): string | null {
  if (!p) return null
  let s = String(p).replace(/[^0-9+]/g, '')
  if (s.startsWith('+98')) s = '0' + s.slice(3)
  else if (s.startsWith('98')) s = '0' + s.slice(2)
  if (s.length === 11 && s.startsWith('09')) return s
  return null
}

function bearerToken(req: Request): string {
  const raw = req.headers.get('authorization') || ''
  if (raw.length > 7 && raw.slice(0, 7).toLowerCase() === 'bearer ') return raw.slice(7).trim()
  return ''
}

const svcHeaders = { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' }

async function rest(path: string, init?: RequestInit): Promise<Response> {
  return fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: { ...svcHeaders, ...(init?.headers ?? {}) } })
}


// ---------- Secret registry (owner-editable from the owner panel; values never leave the server) ----------
const SECRET_REGISTRY = [
  { key: 'RESEND_API_KEY', label: 'کلید API ایمیل Resend', category: 'email', sensitive: true, description: 'برای ارسال ایمیل‌های خودکار و دستی' },
  { key: 'RESEND_FROM', label: 'فرستندهٔ ایمیل (no-reply@yehja.ir)', category: 'email', sensitive: false, description: 'آدرس فرستندهٔ ایمیل‌ها' },
  { key: 'KAVENEGAR_API_KEY', label: 'کلید API کاوه‌نگار', category: 'sms', sensitive: true, description: 'ارسال پیامک OTP و اطلاع‌رسانی' },
  { key: 'KAVENEGAR_TEMPLATE', label: 'قالب پیامک OTP کاوه‌نگار', category: 'sms', sensitive: false, description: 'نام قالب Verify Lookup (پیش‌فرض yehja-otp)' },
  { key: 'SEND_SMS_HOOK_SECRET', label: 'امضای هوک ارسال پیامک Supabase', category: 'security', sensitive: true, description: 'برای اعتبارسنجی Webhook ارسال پیامک' },
  { key: 'ZIBAL_MERCHANT', label: 'کد پذیرندهٔ زیبال', category: 'payment', sensitive: true, description: 'مرچنت‌کد درگاه نهایی زیبال' },
  { key: 'ZIBAL_CALLBACK_URL', label: 'کال‌بک زیبال', category: 'payment', sensitive: false, description: 'آدرس بازگشت پس از پرداخت' },
  { key: 'ZARINPAL_MERCHANT_ID', label: 'کلید مرچنت زرین‌پال', category: 'payment', sensitive: true, description: 'درگاه جایگزین زرین‌پال' },
  { key: 'SNAPPAY_CLIENT_ID', label: 'اسنپ‌پی Client ID', category: 'payment', sensitive: true, description: 'درگاه اقساطی اسنپ‌پی' },
  { key: 'SNAPPAY_CLIENT_SECRET', label: 'اسنپ‌پی Client Secret', category: 'payment', sensitive: true, description: 'درگاه اقساطی اسنپ‌پی' },
  { key: 'DIGIPAY_CLIENT_ID', label: 'دیجی‌پی Client ID', category: 'payment', sensitive: true, description: 'درگاه اقساطی دیجی‌پی' },
  { key: 'DIGIPAY_CLIENT_SECRET', label: 'دیجی‌پی Client Secret', category: 'payment', sensitive: true, description: 'درگاه اقساطی دیجی‌پی' },
  { key: 'TOROBPAY_API_KEY', label: 'ترب‌پی API Key', category: 'payment', sensitive: true, description: 'درگاه اقساطی ترب‌پی' },
  { key: 'DIGIPAY_USERNAME', label: 'دیجی‌پی نام کاربری (OAuth)', category: 'payment', sensitive: true, description: 'نام کاربری سرویس دیجی‌پی برای دریافت توکن' },
  { key: 'DIGIPAY_PASSWORD', label: 'دیجی‌پی رمز عبور (OAuth)', category: 'payment', sensitive: true, description: 'رمز عبور سرویس دیجی‌پی برای دریافت توکن' },
  { key: 'SNAPPAY_USERNAME', label: 'اسنپ‌پی نام کاربری (OAuth)', category: 'payment', sensitive: true, description: 'نام کاربری پرتال فنی اسنپ‌پی' },
  { key: 'SNAPPAY_PASSWORD', label: 'اسنپ‌پی رمز عبور (OAuth)', category: 'payment', sensitive: true, description: 'رمز عبور سرویس اسنپ‌پی برای دریافت توکن' },
  { key: 'TOROBPAY_CLIENT_ID', label: 'ترب‌پی Client ID', category: 'payment', sensitive: true, description: 'شناسه مشتری CPG ترب‌پی (Basic Auth)' },
  { key: 'TOROBPAY_CLIENT_SECRET', label: 'ترب‌پی Client Secret', category: 'payment', sensitive: true, description: 'کلید محرمانه مشتری CPG ترب‌پی' },
  { key: 'TOROBPAY_USERNAME', label: 'ترب‌پی نام کاربری (OAuth)', category: 'payment', sensitive: true, description: 'نام کاربری سرویس ترب‌پی برای دریافت توکن' },
  { key: 'TOROBPAY_PASSWORD', label: 'ترب‌پی رمز عبور (OAuth)', category: 'payment', sensitive: true, description: 'رمز عبور سرویس ترب‌پی برای دریافت توکن' },
  { key: 'CHABOKAN_AI_API_KEY', label: 'کلید هوش مصنوعی چابکان', category: 'ai', sensitive: true, description: 'API سازگار با OpenAI؛ کلید با sk-chbk- شروع می‌شود' },
  { key: 'CHABOKAN_AI_BASE_URL', label: 'آدرس پایهٔ هوش مصنوعی چابکان', category: 'ai', sensitive: false, description: 'پیش‌فرض https://ai.chabokan.net/v1' },
  { key: 'CHABOKAN_AI_MODEL', label: 'مدل هوش مصنوعی چابکان', category: 'ai', sensitive: false, description: 'مثلاً z-ai/glm-flash-latest یا openai/gpt-4o-mini' },
  { key: 'OPENAI_API_KEY', label: 'کلید OpenAI (سازگار)', category: 'ai', sensitive: true, description: 'جایگزین اختیاری کلید چابکان' },
  { key: 'OPENAI_BASE_URL', label: 'آدرس پایهٔ OpenAI (سازگار)', category: 'ai', sensitive: false, description: 'پیش‌فرض https://api.openai.com/v1' },
  { key: 'OPENAI_MODEL', label: 'مدل OpenAI (سازگار)', category: 'ai', sensitive: false, description: 'مثلاً gpt-4o-mini' },
  { key: 'SECURITY_WEBHOOK_SECRET', label: 'secret وب‌هوک امنیتی', category: 'security', sensitive: true, description: 'برای اعتبارسنجی رویدادهای امنیتی/سیستمی' },
  { key: 'OWNER_PHONE', label: 'شمارهٔ مجاز مالک', category: 'security', sensitive: true, description: 'فقط از ENV تنظیمات Edge Function خوانده می‌شود؛ ذخیرهٔ جدولی آن هیچ اثری ندارد؛ از پنل قابل تغییر/حذف نیست؛ مقدارش هرگز نمایش داده نمی‌شود' },
] as const
// کلیدهایی که فقط از ENV می‌آیند و ذخیرهٔ جدولی برایشان بی‌اثر است؛ نوشتن/حذف از پنل ممنوع
const ENV_ONLY_KEYS: Set<string> = new Set(['OWNER_PHONE'])
const SECRET_KEYS: Set<string> = new Set(SECRET_REGISTRY.map((x) => x.key))
// کش درون‌فرآیندی کلیدهای Vault — در تست‌ها با YEHJA_DISABLE_SECRET_CACHE=1 خاموش می‌شود (فقط تست؛ بدون اثر امنیتی: خواندن مجدد از db/env)
const SECRET_CACHE_ENABLED = Deno.env.get('YEHJA_DISABLE_SECRET_CACHE') !== '1'
const secretCache = new Map<string, string>()
async function getSecret(key: string): Promise<string> {
  if (ENV_ONLY_KEYS.has(key)) return Deno.env.get(key) ?? ''
  if (SECRET_CACHE_ENABLED && secretCache.has(key)) return secretCache.get(key) ?? ''
  let value = ''
  try {
    const r = await rest(`yehja_secrets?select=value&key=eq.${encodeURIComponent(key)}&limit=1`)
    const rows = r.ok ? await r.json() : []
    const dbValue = rows?.[0]?.value
    if (typeof dbValue === 'string' && dbValue.length > 0) value = dbValue
  } catch (e) { console.error('secret read failed', key, e) }
  if (!value) value = Deno.env.get(key) ?? ''
  if (SECRET_CACHE_ENABLED) secretCache.set(key, value)
  return value
}
async function secretStatus(profileId: string | undefined) {
  const r = await rest('yehja_secrets?select=key,value,updated_at,updated_by&limit=200')
  const rows = (r.ok ? await r.json() : []) as { key: string; value?: string; updated_at?: string; updated_by?: string | null }[]
  const byKey = new Map(rows.map((x) => [x.key, x]))
  return Promise.all(SECRET_REGISTRY.map(async (item) => {
    const envOnly = ENV_ONLY_KEYS.has(item.key)
    const envValue = Deno.env.get(item.key) ?? ''
    const row = envOnly ? undefined : byKey.get(item.key)
    const dbValue = typeof row?.value === 'string' ? row.value : ''
    const effective = envOnly ? envValue : (dbValue || envValue)
    const entry: Record<string, unknown> = {
      key: item.key, label: item.label, category: item.category, sensitive: item.sensitive,
      description: item.description, is_set: !!effective, source: dbValue ? 'supabase' : (envValue ? 'edge' : 'none'),
      updated_at: row?.updated_at ?? null, updated_by: row?.updated_by ?? null, env_only: envOnly,
    }
    if (!item.sensitive && !envOnly) entry.value = effective
    return entry
  }))
}



// ---------- Owner assistant (Chabokan AI / OpenAI-compatible) ----------
type ChatMsg = { role: 'system' | 'user' | 'assistant'; content: string }
const ASSISTANT_SYSTEM = `تو «دستیار فوق‌هوشمند مالک» فروشگاه اینترنتی «یه جا» هستی. فقط و فقط JSON معتبر برگردان؛ هیچ متن اضافه‌ای خارج از JSON ننویس.
زبان: فارسی. لحن: محترمانه و صریح.
قالب خروجی یکی از این سه حالت است:
1) {"mode":"read","tool":"stats"|"orders"|"products"|"team"|"reviews"|"coupons"|"settings"|"sms_logs"|"security_events"|"content","args":{}}
2) {"mode":"final","text":"پاسخ کوتاه و مفید","quick":["..."]}
3) {"mode":"propose","text":"برای تأیید این تغییر...","quick":["..."],"action":{"kind":"...","title":"...","detail":"...","danger":false,"args":{}}}
هر تغییری در داده‌ها باید حالت propose باشد؛ هرگز خودت تغییر نده. عملیات خطرناک (حذف محصول/کوپن/دیدگاه، ایمیل همگانی، تغییر secret) danger=true باشد.
ابزارهای خواندنی را هر وقت لازم است صدا بزن (حداکثر چند دور). اگر خواست کاربر مبهم بود، با mode=final توضیح کوتاه بخواه.
Action kinds مجاز و args:
- update_order {id?, order_number?, status: pending|paid|processing|shipped|delivered|cancelled|refunded}
- update_product {id?, title?, price?, stock?, is_active?, featured?}
- product_save {id?, title, slug?, price, stock, category_id?, is_active?, featured?, salePrice?, sku?, short?, description?, specs?:[{key,value}], imageUrl?, model?, bestseller?, seoTitle?, seoDesc?}
- product_delete {id?, title?}
- category_save {id?, name, slug, sort_order?, is_active?}
- category_toggle {id, is_active}
- coupon_save {code,title?,type: percent|fixed,value,minOrderAmount?,maxDiscountAmount?,usageLimit?,expiresAt?,isActive?}
- coupon_toggle {id?, code?, is_active}
- coupon_delete {id?, code?}
- review_status {id?, status: pending|approved|rejected}
- review_delete {id?}
- settings_patch {patch: { ...safe settings keys... }}
- secret_update {key, value}
- team_create {phone, first_name, last_name, password, role: admin|seller|customer}
- team_set_blocked {id?, phone?, name?, blocked}
- team_set_role {id?, phone?, name?, role: customer|seller|admin}
- team_reset_password {id?, phone?, name?, password}
- team_update_permissions {id?, phone?, name?, permissions: {reports,orders,products,products_manage,categories,coupons,reviews,content,settings,email,logs}}
- email_send {to, subject, message}
- email_broadcast {subject, message}
- content_set {key: banners|faqs|pages|shippingMethods, data: array}
اگر اطلاعات کافی نداشتی، action نساز و سؤال بپرس. داده‌های حساس (secretها) را هرگز در پاسخ نمایش نده.`

const ORDER_STATUSES = new Set(['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'])
const SAFE_SETTINGS_KEYS = new Set(['storeName', 'storeNameEn', 'slogan', 'heroTitle', 'heroSubtitle', 'heroBadge', 'announcementBar', 'announcementEnabled', 'orderEmailNotifications', 'welcomeEmailNotifications', 'supportMobile', 'supportHoursText', 'email', 'phone', 'address', 'deliveryEstimateText', 'taxPercent', 'freeShippingThreshold', 'defaultShippingCost'])
const PERMISSION_KEYS_LIST = ['reports', 'orders', 'products', 'products_manage', 'categories', 'coupons', 'reviews', 'content', 'settings', 'email', 'logs']
const asObj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {})
const cleanNum = (v: unknown): number | undefined => { const n = Number(v); return Number.isFinite(n) ? n : undefined }
const cleanStr = (v: unknown, max: number): string | undefined => typeof v === 'string' ? v.trim().slice(0, max) : undefined
const cleanBool = (v: unknown): boolean | undefined => typeof v === 'boolean' ? v : undefined
// شکست fail-closed: هر نقص داده (اقلام/مبلغ/کد) ⇒ null — هرگز qty ساختگی ۱ یا عدد ساختگی صفر تحویل داده نمی‌شود
function placedOrderFromRow(o: { id: string; order_number?: string | null; total_amount?: number | null; status?: string | null; payment_status?: string | null; created_at?: string | null; data?: unknown }): {
  id: string; code: string; subtotal: number; shippingCost: number; shippingMethod: string; shippingMethodId: string;
  discount: number; total: number; paymentProvider: string; status: string; paymentStatus: string;
  addressLine: string; note: string; couponCode: string; createdAtMs: number;
  items: { id: string; title: string; qty: number; unitPrice: number }[]
} | null {
  const d = asObj(o.data)
  const itemsIn = Array.isArray(d.items) ? (d.items as unknown[]) : null
  if (!itemsIn || itemsIn.length === 0) return null
  const items: { id: string; title: string; qty: number; unitPrice: number }[] = []
  for (const raw of itemsIn) {
    const r = asObj(raw)
    const id = String(r.id ?? '').trim()
    const title = String(r.title ?? '').trim()
    const qty = typeof r.qty === 'number' ? r.qty : NaN
    const unitPrice = typeof r.unitPrice === 'number' ? r.unitPrice : NaN
    if (!id || title.length === 0) return null
    if (!Number.isFinite(qty) || !Number.isInteger(qty) || qty < 1) return null
    if (!Number.isFinite(unitPrice) || unitPrice < 0) return null
    items.push({ id, title: title.slice(0, 180), qty, unitPrice })
  }
  const nonNegFinite = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null)
  const subtotal = nonNegFinite(d.subtotal); const shippingCost = nonNegFinite(d.shippingCost)
  const discount = nonNegFinite(d.discount); const total = nonNegFinite(o.total_amount)
  if (subtotal === null || shippingCost === null || discount === null || total === null) return null
  const code = String(o.order_number ?? '')
  if (!code) return null
  const createdAtMs = typeof d.createdAt === 'number' && Number.isFinite(d.createdAt) ? d.createdAt : (Date.parse(String(o.created_at ?? '')) || 0)
  return {
    id: o.id,
    code,
    subtotal,
    shippingCost,
    shippingMethod: String(d.shippingMethod ?? ''),
    shippingMethodId: String(d.shippingMethodId ?? ''),
    discount,
    total,
    paymentProvider: 'cod',
    status: String(o.status ?? 'pending'),
    paymentStatus: String(o.payment_status ?? 'pending'),
    addressLine: String(d.addressLine ?? ''),
    note: String(d.note ?? ''),
    couponCode: String(d.couponCode ?? ''),
    createdAtMs: Number.isFinite(createdAtMs) ? createdAtMs : 0,
    items,
  }
}

// مقایسهٔ canonical و deterministic payload سفارش: اقلام (ادغام و مرتب)+نشانی+یادداشت+روش ارسال+کوپن.
// هرگز به ترتیب آیتم‌ها، فیلدهای نامرئی یا اطلاعات کاربر وابسته نیست.
// هر قلم نامعتبر ⇒ null (fail-closed) — هرگز قلم خراب را نادیده نمی‌گیرد:
const mergeQtyMap = (itemsIn: unknown): Map<string, number> | null => {
  if (!Array.isArray(itemsIn)) return null
  const m = new Map<string, number>()
  for (const raw of itemsIn) {
    const it = asObj(raw)
    const id = typeof it.id === 'string' ? it.id.trim().slice(0, 120) : ''
    const qty = typeof it.qty === 'number' ? it.qty : NaN
    if (!id || !Number.isFinite(qty) || !Number.isInteger(qty) || qty < 1) return null
    const merged = (m.get(id) ?? 0) + qty
    if (merged > 99) return null // مجموع اقلام ادغام‌شده از سقف قرارداد DB (۱ تا ۹۹) بیشتر است ⇒ fail-closed
    m.set(id, merged)
  }
  return m
}
const canonicalPayload = (args: { items: unknown; addressLine: string; note: string; shippingMethodId: string; couponCode: string }): string | null => {
  const merged = mergeQtyMap(args.items)
  if (!merged) return null
  const items = [...merged].map(([id, qty]) => ({ id, qty })).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  return JSON.stringify({
    i: items,
    a: args.addressLine,
    n: args.note,
    s: args.shippingMethodId,
    c: args.couponCode,
  })
}
// canonical از سفارش ذخیره‌شده؛ در صورت خرابی داده null (هرگز عدم تطابق با فرض بی‌دلیل تلقی نمی‌شود)
const canonicalFromStored = (row: { data?: unknown }): string | null => {
  const d = asObj(row?.data)
  if (!d || typeof d !== 'object') return null
  const items = mergeQtyMap(Array.isArray(d.items) ? d.items : null)
  if (!items || items.size === 0) return null
  const addressLine = String(d.addressLine ?? '').trim()
  if (addressLine.length < 5) return null
  const note = String(d.note ?? '').trim()
  const shippingMethodId = String(d.shippingMethodId ?? '').trim()
  const couponCode = String(d.couponCode ?? '').trim().toUpperCase()
  return JSON.stringify({
    i: [...items].map(([id, qty]) => ({ id, qty })).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
    a: addressLine,
    n: note,
    s: shippingMethodId,
    c: couponCode,
  })
}

async function assistantReadTool(name: string, args: Record<string, unknown>): Promise<unknown> {
  if (name === 'stats') {
    const [ordersRes, productsRes, pendingRes] = await Promise.all([
      rest('yehja_orders?select=total_amount'),
      rest('yehja_products?select=id'),
      rest('yehja_orders?select=id&status=eq.pending'),
    ])
    const orders = ordersRes.ok ? await ordersRes.json() : []
    const products = productsRes.ok ? await productsRes.json() : []
    const pending = pendingRes.ok ? await pendingRes.json() : []
    return { orders: orders.length, revenue: orders.reduce((sum: number, r: { total_amount?: number | null }) => sum + Number(r?.total_amount ?? 0), 0), products: products.length, pending: pending.length }
  }
  if (name === 'orders') {
    const status = cleanStr(args.status, 30)
    let path = 'yehja_orders?select=id,order_number,customer_name,customer_phone,total_amount,status,payment_status,created_at&order=created_at.desc&limit=8'
    if (status && status !== 'all') path += '&status=eq.' + encodeURIComponent(status)
    const r = await rest(path)
    return r.ok ? await r.json() : { error: 'rest failure ' + r.status }
  }
  if (name === 'products') {
    const q = cleanStr(args.q ?? args.query ?? args.title, 120)
    let path = 'yehja_products?select=id,slug,title,price,stock,category_id,is_active,featured,updated_at&order=updated_at.desc&limit=10'
    if (q) path += '&title=ilike.*' + encodeURIComponent(q) + '*'
    const r = await rest(path)
    return r.ok ? await r.json() : { error: 'rest failure ' + r.status }
  }
  if (name === 'team') {
    const r = await rest(`yehja_users?select=${COLS}&order=created_at.desc&limit=30`)
    return r.ok ? await r.json() : { error: 'rest failure ' + r.status }
  }
  if (name === 'reviews') {
    const status = cleanStr(args.status, 20)
    let path = 'yehja_reviews?select=id,product_id,status,rating,data,created_at&order=created_at.desc&limit=8'
    if (status && status !== 'all') path += '&status=eq.' + encodeURIComponent(status)
    const r = await rest(path)
    return r.ok ? await r.json() : { error: 'rest failure ' + r.status }
  }
  if (name === 'coupons') {
    const r = await rest('yehja_coupons?select=id,code,is_active,data&limit=10')
    return r.ok ? await r.json() : { error: 'rest failure ' + r.status }
  }
  if (name === 'settings') {
    const r = await rest('yehja_settings?id=eq.main&select=data,updated_at&limit=1')
    return r.ok ? await r.json() : { error: 'rest failure ' + r.status }
  }
  if (name === 'sms_logs') {
    const r = await rest('yehja_sms_logs?select=id,recipient,event,status,created_at&order=created_at.desc&limit=5')
    return r.ok ? await r.json() : { error: 'rest failure ' + r.status }
  }
  if (name === 'security_events') {
    const r = await rest('yehja_security_events?select=id,event_type,severity,created_at&order=created_at.desc&limit=5')
    return r.ok ? await r.json() : { error: 'rest failure ' + r.status }
  }
  if (name === 'content') {
    const r = await rest('yehja_misc?key=in.(banners,faqs,pages,shippingMethods)&select=key,data,updated_at')
    return r.ok ? await r.json() : { error: 'rest failure ' + r.status }
  }
  return { error: 'unknown read tool' }
}

async function chatJson(messages: ChatMsg[]): Promise<Record<string, unknown>> {
  const chabokanKey = await getSecret('CHABOKAN_AI_API_KEY')
  const openaiKey = await getSecret('OPENAI_API_KEY')
  const useChabokan = !!chabokanKey
  const apiKey = chabokanKey || openaiKey
  if (!apiKey) throw new Error('کلید هوش مصنوعی ثبت نشده است؛ از تب «تنظیمات ← کلیدها و سرویس‌ها» کلید چابکان را اضافه کنید.')
  const base = ((useChabokan ? await getSecret('CHABOKAN_AI_BASE_URL') : await getSecret('OPENAI_BASE_URL')) || (useChabokan ? 'https://ai.chabokan.net/v1' : 'https://api.openai.com/v1')).replace(/\/+$/, '')
  const model = (useChabokan ? await getSecret('CHABOKAN_AI_MODEL') : await getSecret('OPENAI_MODEL')) || (useChabokan ? 'z-ai/glm-flash-latest' : 'gpt-4o-mini')
  const res = await fetch(base + '/chat/completions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages, temperature: 0.2, response_format: { type: 'json_object' } }),
  })
  const text = await res.text()
  let body: Record<string, unknown> = {}
  try { body = JSON.parse(text) } catch { body = { raw: text } }
  if (!res.ok) throw new Error('هوش مصنوعی خطا داد: ' + String((body as Record<string, unknown>)?.error ?? (body as Record<string, unknown>)?.message ?? text).slice(0, 300))
  const content = String((((body?.choices as unknown[])?.[0] as Record<string, unknown>)?.message as Record<string, unknown>)?.content ?? '').trim()
  if (!content) throw new Error('هوش مصنوعی پاسخ خالی داد.')
  try { return JSON.parse(content) as Record<string, unknown> } catch {
    const m = content.match(/\{[\s\S]*\}/)
    if (m) return JSON.parse(m[0]) as Record<string, unknown>
    throw new Error('پاسخ هوش مصنوعی JSON معتبر نبود.')
  }
}

function sanitizeAssistantAction(raw: unknown): Record<string, unknown> | null {
  const a = asObj(raw)
  const kind = cleanStr(a.kind, 60)
  if (!kind) return null
  const danger = !!a.danger
  let args: Record<string, unknown> = {}
  if (kind === 'update_order') {
    const status = String(a.args && (a.args as Record<string, unknown>).status || '')
    if (!ORDER_STATUSES.has(status)) return null
    args = { id: cleanStr(asObj(a.args).id, 120), order_number: cleanStr(asObj(a.args).order_number, 80), status }
  } else if (kind === 'update_product') {
    const src = asObj(a.args)
    args = { id: cleanStr(src.id, 160), title: cleanStr(src.title, 220), price: cleanNum(src.price), stock: cleanNum(src.stock), is_active: cleanBool(src.is_active), featured: cleanBool(src.featured) }
    Object.keys(args).forEach((k) => args[k] === undefined && delete args[k])
  } else if (kind === 'product_save') {
    const src = asObj(a.args)
    const title = cleanStr(src.title, 220)
    if (!title) return null
    const specs = Array.isArray(src.specs) ? (src.specs as unknown[]).slice(0, 40).map((x) => asObj(x)).map((x) => ({ key: cleanStr(x.key, 80) ?? '', value: cleanStr(x.value, 300) ?? '' })).filter((x) => x.key) : undefined
    args = { ...src, title, price: Math.max(0, Math.round(Number(src.price) || 0)), stock: Math.max(0, Math.round(Number(src.stock) || 0)), specs }
  } else if (kind === 'product_delete') {
    args = { id: cleanStr(asObj(a.args).id, 160), title: cleanStr(asObj(a.args).title, 220) }
  } else if (kind === 'category_save' || kind === 'category_toggle') {
    const src = asObj(a.args)
    args = kind === 'category_save'
      ? { id: cleanStr(src.id, 120), name: cleanStr(src.name, 140), slug: cleanStr(src.slug, 140), sort_order: cleanNum(src.sort_order), is_active: cleanBool(src.is_active) }
      : { id: cleanStr(src.id, 120), is_active: !!src.is_active }
    if (kind === 'category_save' && (!args.name || !args.slug)) return null
    if (kind === 'category_toggle' && !args.id) return null
  } else if (kind === 'coupon_save') {
    const src = asObj(a.args)
    const code = cleanStr(src.code, 40)?.toUpperCase()
    const value = cleanNum(src.value)
    const type = src.type === 'fixed' ? 'fixed' : 'percent'
    if (!code || !value) return null
    args = { code, title: cleanStr(src.title, 120) ?? code, type, value, minOrderAmount: cleanNum(src.minOrderAmount) ?? 0, maxDiscountAmount: cleanNum(src.maxDiscountAmount) ?? 0, usageLimit: cleanNum(src.usageLimit) ?? 100, expiresAt: cleanStr(src.expiresAt, 60) ?? null, isActive: src.isActive !== false }
  } else if (kind === 'coupon_toggle' || kind === 'coupon_delete') {
    const src = asObj(a.args)
    args = { id: cleanStr(src.id, 120), code: cleanStr(src.code, 40)?.toUpperCase(), is_active: cleanBool(src.is_active) }
    if (kind === 'coupon_toggle' && args.is_active === undefined) return null
    if (!args.id && !args.code) return null
  } else if (kind === 'review_status') {
    const src = asObj(a.args)
    const status = String(src.status ?? '')
    if (!new Set(['pending', 'approved', 'rejected']).has(status)) return null
    args = { id: cleanStr(src.id, 120), status }
  } else if (kind === 'review_delete') {
    args = { id: cleanStr(asObj(a.args).id, 120) }
    if (!args.id) return null
  } else if (kind === 'settings_patch') {
    const patch = asObj(asObj(a.args).patch)
    const clean: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(patch)) { if (SAFE_SETTINGS_KEYS.has(k)) clean[k] = typeof v === 'string' ? v.slice(0, 500) : typeof v === 'number' ? v : typeof v === 'boolean' ? v : undefined }
    Object.keys(clean).forEach((k) => clean[k] === undefined && delete clean[k])
    if (Object.keys(clean).length === 0) return null
    args = { patch: clean }
  } else if (kind === 'secret_update') {
    const src = asObj(a.args)
    const key = cleanStr(src.key, 120)
    if (!key || !SECRET_KEYS.has(key) || ENV_ONLY_KEYS.has(key)) return null
    args = { key, value: typeof src.value === 'string' ? src.value.slice(0, 4000) : '' }
    if (!args.value) return null
  } else if (kind === 'team_create') {
    const src = asObj(a.args)
    const phone = cleanStr(src.phone, 30)
    const fn = cleanStr(src.first_name, 80) ?? ''
    const ln = cleanStr(src.last_name, 80) ?? ''
    const password = typeof src.password === 'string' ? src.password.slice(0, 128) : ''
    const role = new Set(['admin', 'seller', 'customer']).has(String(src.role)) ? String(src.role) : null
    if (!phone || (!fn && !ln) || password.length < 6 || !role) return null
    args = { phone, first_name: fn, last_name: ln, password, role }
  } else if (kind === 'team_set_blocked' || kind === 'team_set_role' || kind === 'team_reset_password' || kind === 'team_update_permissions') {
    const src = asObj(a.args)
    args = { id: cleanStr(src.id, 120), phone: cleanStr(src.phone, 30), name: cleanStr(src.name ?? src.query, 160) }
    if (kind === 'team_set_blocked') args.blocked = !!src.blocked
    if (kind === 'team_set_role') { const role = String(src.role ?? ''); if (!new Set(['customer', 'seller', 'admin']).has(role)) return null; args.role = role }
    if (kind === 'team_reset_password') { const pw = typeof src.password === 'string' ? src.password : ''; if (pw.length < 6) return null; args.password = pw.slice(0, 128) }
    if (kind === 'team_update_permissions') { const p = asObj(src.permissions); const clean: Record<string, boolean> = {}; for (const k of PERMISSION_KEYS_LIST) clean[k] = !!p[k]; args.permissions = clean }
  } else if (kind === 'email_send') {
    const src = asObj(a.args); args = { to: cleanStr(src.to, 320), subject: cleanStr(src.subject, 180), message: typeof src.message === 'string' ? src.message.slice(0, 5000) : '' }
    if (!args.to || !args.subject || !args.message) return null
  } else if (kind === 'email_broadcast') {
    const src = asObj(a.args); args = { subject: cleanStr(src.subject, 180), message: typeof src.message === 'string' ? src.message.slice(0, 5000) : '' }
    if (!args.subject || !args.message) return null
  } else if (kind === 'content_set') {
    const src = asObj(a.args); const key = String(src.key ?? ''); if (!new Set(['banners', 'faqs', 'pages', 'shippingMethods']).has(key)) return null
    if (!Array.isArray(src.data)) return null
    args = { key, data: src.data.slice(0, 300) }
  } else return null
  return { kind, title: cleanStr(a.title, 180) ?? kind, detail: cleanStr(a.detail, 600) ?? '', danger, args }
}

// ---------- Phase 1: owner service-management foundation ----------
// Persisted provider metadata lives in yehja_service_configs (migration 20261231100000).
// Secret VALUES never go there: credentials stay in yehja_secrets / Edge env and this layer
// returns only presence booleans. verification_status is server-derived only; clients cannot
// set it. No payment/installment provider call exists yet, so nothing here can claim a
// successful provider test in Phase 1.
type ServiceProviderDef = {
  providerId: string
  kind: 'online_payment' | 'installment' | 'wallet' | 'phone_sms' | 'email' | 'shipping' | 'merchant'
  titleFa: string
  secretKeys: string[]
  requiredSecretKeys?: string[]
  configFields: string[]
}

const SERVICE_PROVIDERS: ServiceProviderDef[] = [
  { providerId: 'zibal', kind: 'online_payment', titleFa: 'زیبال', secretKeys: ['ZIBAL_MERCHANT', 'ZIBAL_CALLBACK_URL'], requiredSecretKeys: ['ZIBAL_MERCHANT'], configFields: ['endpoint'] },
  { providerId: 'zarinpal', kind: 'online_payment', titleFa: 'زرین‌پال', secretKeys: ['ZARINPAL_MERCHANT_ID'], configFields: ['endpoint'] },
  { providerId: 'snappay', kind: 'installment', titleFa: 'اسنپ‌پی', secretKeys: ['SNAPPAY_CLIENT_ID', 'SNAPPAY_CLIENT_SECRET', 'SNAPPAY_USERNAME', 'SNAPPAY_PASSWORD'], configFields: ['endpoint', 'callbackUrl', 'storefrontUrl', 'contractConfirmed', 'ipWhitelisted'] },
  { providerId: 'digipay', kind: 'installment', titleFa: 'دیجی‌پی', secretKeys: ['DIGIPAY_CLIENT_ID', 'DIGIPAY_CLIENT_SECRET', 'DIGIPAY_USERNAME', 'DIGIPAY_PASSWORD'], configFields: ['endpoint', 'callbackUrl', 'storefrontUrl'] },
  { providerId: 'torobpay', kind: 'installment', titleFa: 'ترب‌پی', secretKeys: ['TOROBPAY_CLIENT_ID', 'TOROBPAY_CLIENT_SECRET', 'TOROBPAY_USERNAME', 'TOROBPAY_PASSWORD'], requiredSecretKeys: ['TOROBPAY_CLIENT_ID', 'TOROBPAY_CLIENT_SECRET', 'TOROBPAY_USERNAME', 'TOROBPAY_PASSWORD'], configFields: ['endpoint', 'callbackUrl', 'storefrontUrl', 'contractConfirmed', 'ipWhitelisted'] },
  { providerId: 'wallet', kind: 'wallet', titleFa: 'کیف پول', secretKeys: [], configFields: ['maxChargeToman'] },
  { providerId: 'phone_sms', kind: 'phone_sms', titleFa: 'پیامک و ورود با کد یک‌بارمصرف (کاوه‌نگار)', secretKeys: ['KAVENEGAR_API_KEY', 'KAVENEGAR_TEMPLATE'], configFields: ['template', 'otpExpirySeconds', 'otpLength', 'maxPerWindow'] },
  { providerId: 'email', kind: 'email', titleFa: 'ایمیل (Resend)', secretKeys: ['RESEND_API_KEY', 'RESEND_FROM'], requiredSecretKeys: ['RESEND_API_KEY'], configFields: ['fromName', 'welcomeEnabled', 'orderEnabled'] },
  { providerId: 'shipping', kind: 'shipping', titleFa: 'ارسال', secretKeys: [], configFields: ['methodsNote'] },
  { providerId: 'merchant_enamad', kind: 'merchant', titleFa: 'نماد اعتماد و مجوزها', secretKeys: [], configFields: ['enamadCode', 'enamadLink', 'licenseText'] },
]
const SERVICE_PROVIDER_MAP = new Map(SERVICE_PROVIDERS.map((p) => [p.providerId, p]))
const SERVICE_MODES = new Set(['sandbox', 'live'])
const SERVICE_COMMERCIAL_VALUES = new Set(['not_active', 'pending', 'active', 'suspended'])

type ServiceConfigRow = {
  provider_id: string
  kind: string
  mode: string
  enabled: boolean
  commercial_status: string
  verification_status: string
  verification_mode: string | null
  last_verified_at: string | null
  last_verification_result: string | null
  last_error_summary: string | null
  config_data: Record<string, unknown>
  customer_visible?: boolean
  contract_status?: string
  contract_confirmed_at?: string | null
  ip_whitelisted?: boolean
  updated_by: string | null
  created_at: string
  updated_at: string
}

const defaultServiceRow = (def: ServiceProviderDef): ServiceConfigRow => ({
  provider_id: def.providerId, kind: def.kind, mode: 'sandbox', enabled: false,
  commercial_status: 'not_active', verification_status: 'unverified', verification_mode: null,
  last_verified_at: null, last_verification_result: null, last_error_summary: null,
  config_data: {}, customer_visible: false, contract_status: 'pending', contract_confirmed_at: null, ip_whitelisted: false,
  updated_by: null, created_at: '', updated_at: '',
})

async function serviceSecretPresence(keys: string[]): Promise<Record<string, boolean>> {
  const presence: Record<string, boolean> = {}
  await Promise.all(keys.map(async (k) => { presence[k] = !!(await getSecret(k)) }))
  return presence
}

function serviceConfigured(def: ServiceProviderDef, presence: Record<string, boolean>): boolean {
  const requiredKeys = def.requiredSecretKeys ?? def.secretKeys
  return requiredKeys.length === 0 ? true : requiredKeys.every((k) => presence[k] === true)
}

function cleanServiceConfigData(def: ServiceProviderDef, raw: unknown): Record<string, unknown> {
  const src = asObj(raw)
  const out: Record<string, unknown> = {}
  for (const field of def.configFields) {
    if (!(field in src)) continue
    const v = src[field]
    if (typeof v === 'string') out[field] = v.trim().slice(0, 500)
    else if (typeof v === 'number' && Number.isFinite(v)) out[field] = v
    else if (typeof v === 'boolean') out[field] = v
    else if (v === null) out[field] = null
  }
  return out
}

// Official-contract status from code: DigiPay is implemented against the public
// official UPG documentation; SnappPay/TorobPay stay BLOCKED_PENDING_OFFICIAL_SPEC
// until the owner confirms the official contract (config_data.contractConfirmed).
const PAYMENT_CONTRACT_BASE: Record<string, 'verified' | 'blocked'> = {
  digipay: 'verified', snappay: 'blocked', torobpay: 'blocked',
}
function effectiveContractStatus(row: ServiceConfigRow, def: ServiceProviderDef): 'verified' | 'blocked' | 'pending' {
  if (PAYMENT_CONTRACT_BASE[def.providerId] === 'verified') return 'verified'
  if (row.config_data?.contractConfirmed === true) return 'verified'
  if (row.contract_status === 'verified') return 'verified'
  if (row.contract_status === 'blocked') return 'blocked'
  return PAYMENT_CONTRACT_BASE[def.providerId] === 'blocked' ? 'blocked' : 'pending'
}

function serviceCustomerAvailable(row: ServiceConfigRow, contractVerified = false): boolean {
  return row.enabled === true
    && row.mode === 'live'
    && row.commercial_status === 'active'
    && row.customer_visible === true
    && contractVerified
    && row.verification_status === 'live_verified'
}

// Payment checkout availability: a first live transaction is itself the operational
// evidence, so live_verified is a displayed trust status, not a precondition.
// All other gates (contract, credentials, enabled, customer visibility, commercial
// activation, live mode) remain hard requirements.
function paymentCheckoutAvailable(row: ServiceConfigRow, contractVerified: boolean, configured: boolean): boolean {
  return row.enabled === true
    && row.mode === 'live'
    && row.commercial_status === 'active'
    && row.customer_visible === true
    && contractVerified
    && configured
}

async function buildServiceView(row: ServiceConfigRow, def: ServiceProviderDef) {
  const presence = await serviceSecretPresence(def.secretKeys)
  const configured = serviceConfigured(def, presence)
  const contractStatus = effectiveContractStatus(row, def)
  const isPaymentProvider = def.providerId === 'digipay' || def.providerId === 'snappay' || def.providerId === 'torobpay'
  return {
    providerId: row.provider_id,
    kind: def.kind,
    titleFa: def.titleFa,
    mode: row.mode,
    enabled: row.enabled,
    commercialStatus: row.commercial_status,
    verificationStatus: row.verification_status,
    verificationMode: row.verification_mode,
    lastVerifiedAt: row.last_verified_at,
    lastVerificationResult: row.last_verification_result,
    lastErrorSummary: row.last_error_summary,
    configData: row.config_data ?? {},
    configured,
    secretsPresent: presence,
    customerVisible: row.customer_visible === true,
    contractStatus,
    contractVerified: contractStatus === 'verified',
    ipWhitelisted: row.ip_whitelisted === true || row.config_data?.ipWhitelisted === true,
    customerAvailable: isPaymentProvider
      ? paymentCheckoutAvailable(row, contractStatus === 'verified', configured)
      : serviceCustomerAvailable(row, contractStatus === 'verified' || !(def.providerId in PAYMENT_CONTRACT_BASE)),
    implemented: true,
    updatedBy: row.updated_by,
    updatedAt: row.updated_at,
    createdAt: row.created_at,
  }
}

async function loadServiceRows(): Promise<ServiceConfigRow[]> {
  const res = await rest('yehja_service_configs?select=*&limit=50')
  if (!res.ok) return []
  const rows = (await res.json().catch(() => [])) as ServiceConfigRow[]
  return Array.isArray(rows) ? rows : []
}

async function upsertServiceConfig(row: Record<string, unknown>): Promise<Response> {
  return rest('yehja_service_configs', {
    method: 'POST',
    body: JSON.stringify(row),
    headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
  })
}

// ---------- Phase 2: payment orchestration (DigiPay / SnappPay / TorobPay) ----------
// Money rule: orders.total_amount is Toman (IRT, integer, authoritative). Provider
// amounts are Rial (IRR) = Toman x 10 exactly, stored side by side. A browser
// redirect/callback is never proof of payment: only a successful server-to-server
// verify (and settle where the provider requires it) finalizes an order, exactly
// once, through yehja_payment_finalize_order.
const PAYMENT_ADAPTERS: Record<string, PaymentProvider> = {
  digipay: new DigiPayAdapter(),
  snappay: new SnappPayAdapter(),
  torobpay: new TorobPayAdapter(),
}
const PAYMENT_PROVIDER_KEYS = ['digipay', 'snappay', 'torobpay']

type PaymentTxRow = {
  id: string; order_id: string; user_id: string; provider_key: string; environment: string
  status: string; amount: number; currency: string; provider_amount: number; provider_currency: string
  merchant_reference: string; idempotency_key: string; provider_transaction_id: string | null
  provider_payment_token: string | null; provider_reference: string | null; redirect_url: string | null
  purchase_type: string | null; callback_received_at: string | null; verified_at: string | null
  settled_at: string | null; failure_code: string | null; safe_failure_message: string | null
  created_at: string; updated_at: string
}
type PaymentRefundRow = {
  id: string; transaction_id: string; order_id: string; provider_key: string; refund_reference: string
  idempotency_key: string; amount: number; provider_amount: number; status: string
  provider_reference: string | null; safe_failure_message: string | null; created_at: string; updated_at: string
}

function safeStorefrontUrl(v: unknown): string {
  const str = typeof v === 'string' ? v.trim().replace(/\/+$/, '') : ''
  return /^https:\/\/[a-z0-9.-]+$/i.test(str) ? str : 'https://yehja.ir'
}

async function loadProviderConfig(providerKey: string): Promise<{ def: ServiceProviderDef; row: ServiceConfigRow; cfg: ProviderConfig; contractVerified: boolean; configured: boolean } | null> {
  const def = SERVICE_PROVIDER_MAP.get(providerKey)
  if (!def || !(providerKey in PAYMENT_ADAPTERS)) return null
  const rows = await loadServiceRows()
  const row = rows.find((r) => r.provider_id === providerKey) ?? defaultServiceRow(def)
  const credentials: Record<string, string> = {}
  await Promise.all(def.secretKeys.map(async (k) => { credentials[k] = await getSecret(k) }))
  const presence: Record<string, boolean> = {}
  for (const [k, v] of Object.entries(credentials)) presence[k] = !!v
  const cd = row.config_data ?? {}
  const cfg: ProviderConfig = {
    providerKey: providerKey as PaymentProviderKey,
    environment: row.mode === 'live' ? 'live' : 'sandbox',
    baseUrl: typeof cd.endpoint === 'string' ? cd.endpoint : '',
    callbackUrl: typeof cd.callbackUrl === 'string' ? cd.callbackUrl : '',
    storefrontUrl: safeStorefrontUrl(cd.storefrontUrl),
    contractConfirmedByOwner: cd.contractConfirmed === true,
    ipWhitelistedByOwner: cd.ipWhitelisted === true || row.ip_whitelisted === true,
    credentials,
  }
  return { def, row, cfg, contractVerified: effectiveContractStatus(row, def) === 'verified', configured: serviceConfigured(def, presence) }
}

function buildCallbackUrl(cfg: ProviderConfig, providerKey: string, merchantReference: string): string {
  const base = cfg.callbackUrl.replace(/\/+$/, '')
  const sep = base.includes('?') ? '&' : '?'
  return providerKey === 'digipay'
    ? `${base}${sep}provider=digipay`
    : `${base}${sep}provider=${providerKey}&merchantReference=${encodeURIComponent(merchantReference)}`
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

async function recordPaymentEvent(txId: string, providerKey: string, eventType: string, safeFields: Record<string, unknown>): Promise<{ duplicate: boolean; hash: string }> {
  const hash = await sha256Hex(JSON.stringify(safeFields))
  const row = {
    id: 'evt-' + crypto.randomUUID().slice(0, 12),
    transaction_id: txId, provider_key: providerKey, event_type: eventType,
    event_reference: typeof safeFields.providerTransactionId === 'string' ? safeFields.providerTransactionId : null,
    payload_hash: hash, safe_payload_metadata: safeFields, processing_status: 'received',
    received_at: new Date().toISOString(),
  }
  const res = await rest('yehja_payment_events', { method: 'POST', body: JSON.stringify(row), headers: { Prefer: 'return=minimal' } })
  if (!res.ok && res.status === 409) return { duplicate: true, hash }
  if (!res.ok) console.error('payment event insert failed', txId, res.status)
  return { duplicate: false, hash }
}

async function patchPaymentEvent(txId: string, eventType: string, hash: string, processingStatus: string) {
  await rest(`yehja_payment_events?transaction_id=eq.${encodeURIComponent(txId)}&event_type=eq.${encodeURIComponent(eventType)}&payload_hash=eq.${encodeURIComponent(hash)}`, {
    method: 'PATCH',
    body: JSON.stringify({ processing_status: processingStatus, processed_at: new Date().toISOString() }),
    headers: { Prefer: 'return=minimal' },
  }).catch(() => null)
}

async function rpcPaymentSetStatus(txId: string, expected: string[], next: string, failureCode: string | null, safeMsg: string | null): Promise<{ ok: boolean; unexpected?: boolean }> {
  const res = await rest('rpc/yehja_payment_set_status', {
    method: 'POST',
    body: JSON.stringify({ p_transaction_id: txId, p_expected_statuses: expected, p_new_status: next, p_failure_code: failureCode, p_safe_message: safeMsg }),
  })
  if (res.ok) return { ok: true }
  const text = await res.text().catch(() => '')
  let code = ''
  try { code = String((JSON.parse(text) as Record<string, unknown>)?.code ?? '') } catch { /* keep '' */ }
  return { ok: false, unexpected: code === 'P0032' }
}

async function rpcErrorCode(res: Response): Promise<string> {
  const text = await res.text().catch(() => '')
  try { return String((JSON.parse(text) as Record<string, unknown>)?.code ?? '') } catch { return '' }
}

// A2: payment-creation lease helpers. The claim is atomic in the database:
// only the lease owner may call the provider, persist its ticket, or move the
// transaction out of the claimed state. A worker that lost its lease gets
// leaseHeld/leaseLost and must not mutate the newer owner's state.
async function rpcClaimCreation(txId: string, expected: string[], next: string, claimToken: string, leaseSeconds: number): Promise<{ ok: boolean; leaseHeld?: boolean; ambiguous?: boolean }> {
  const res = await rest('rpc/yehja_payment_claim_creation', {
    method: 'POST',
    body: JSON.stringify({ p_transaction_id: txId, p_expected_statuses: expected, p_new_status: next, p_claim_token: claimToken, p_lease_seconds: leaseSeconds }),
  })
  if (res.ok) {
    // F-A2-1: the claim RPC may route an ambiguous creation (previous worker
    // recorded provider-call intent) to reconciliation and return
    // {ambiguous:true} WITHOUT granting a lease — that is not a success.
    const parsed = (await res.json().catch(() => ({}))) as Record<string, unknown>
    if (parsed?.ambiguous === true) return { ok: false, ambiguous: true }
    return { ok: true }
  }
  const code = await rpcErrorCode(res)
  return { ok: false, leaseHeld: code === 'P0036', ambiguous: code === 'P0038' }
}

async function rpcSetStatusWithLease(txId: string, expected: string[], next: string, failureCode: string | null, safeMsg: string | null, claimToken: string): Promise<{ ok: boolean; leaseLost?: boolean }> {
  const res = await rest('rpc/yehja_payment_set_status_with_lease', {
    method: 'POST',
    body: JSON.stringify({ p_transaction_id: txId, p_expected_statuses: expected, p_new_status: next, p_failure_code: failureCode, p_safe_message: safeMsg, p_claim_token: claimToken }),
  })
  if (res.ok) return { ok: true }
  const code = await rpcErrorCode(res)
  return { ok: false, leaseLost: code === 'P0037' }
}

async function rpcPersistTicket(txId: string, claimToken: string, providerToken: string | null, providerTxnId: string | null, redirectUrl: string): Promise<{ ok: boolean; leaseLost?: boolean }> {
  const res = await rest('rpc/yehja_payment_persist_ticket', {
    method: 'POST',
    body: JSON.stringify({ p_transaction_id: txId, p_claim_token: claimToken, p_provider_payment_token: providerToken, p_provider_transaction_id: providerTxnId, p_redirect_url: redirectUrl }),
  })
  if (res.ok) return { ok: true }
  const code = await rpcErrorCode(res)
  return { ok: false, leaseLost: code === 'P0037' }
}


// F-A2-1: durably record provider-call intent under the live lease. Must
// succeed immediately before ANY provider network activity (OAuth included).
// Once recorded, no other worker can ever issue a provider request for this
// transaction: a reclaim attempt is denied P0038 by the claim RPC and the
// transaction is routed to reconciliation instead of a second ticket.
async function rpcRecordCallIntent(txId: string, claimToken: string): Promise<{ ok: boolean; leaseLost?: boolean; ambiguous?: boolean }> {
  const res = await rest('rpc/yehja_payment_record_call_intent', {
    method: 'POST',
    body: JSON.stringify({ p_transaction_id: txId, p_claim_token: claimToken }),
  })
  if (res.ok) return { ok: true }
  const code = await rpcErrorCode(res)
  return { ok: false, leaseLost: code === 'P0037', ambiguous: code === 'P0038' }
}

// F-A3-2: recompute a refund parent's state from FRESH persisted refund rows
// and move it out of refund_pending — but only when no other non-terminal
// refund exists, and only from refund_pending (never overwriting a newer
// state owned by a later refund). Safe to retry any number of times (after
// transient failures, on terminal-refund replay, or during recovery).
// Returns ok=false ONLY for transient failures (fresh read failed, parent
// unreadable, or the guarded transition failed for a non-race reason); race
// losses (P0032, parent already moved) and sibling reservations are ok.
async function restoreRefundParent(txId: string, settledRefundId: string): Promise<{ ok: boolean }> {
  const tx = await getPaymentTxById(txId).catch(() => null)
  if (!tx) return { ok: false }
  if (tx.status !== 'refund_pending') return { ok: true }
  const freshRefundsRes = await rest(`yehja_payment_refunds?select=id,provider_amount,status&transaction_id=eq.${encodeURIComponent(txId)}&limit=50`).catch(() => null)
  if (!freshRefundsRes?.ok) return { ok: false }
  const freshRows = ((await freshRefundsRes.json().catch(() => [])) as Array<{ id?: string; provider_amount: number; status: string }>)
  const rowsNow = Array.isArray(freshRows) ? freshRows : []
  const hasOtherNonTerminal = rowsNow.some((r) => String(r.id ?? '') !== settledRefundId && ['pending', 'processing', 'reconciliation_required'].includes(r.status))
  if (hasOtherNonTerminal) return { ok: true }
  const succeededRial = rowsNow.filter((r) => r.status === 'succeeded').reduce((sum, r) => sum + Number(r.provider_amount ?? 0), 0)
  const restoreTo = succeededRial >= Number(tx.provider_amount) ? 'refunded' : succeededRial > 0 ? 'partially_refunded' : (tx.settled_at ? 'settled' : 'verified')
  const moved = await rpcPaymentSetStatus(txId, ['refund_pending'], restoreTo, null, null)
  return { ok: moved.ok || moved.unexpected === true }
}

async function rpcFinalizeOrder(orderId: string, providerKey: string, txId: string, providerRef: string | null): Promise<{ ok: boolean; already: boolean }> {
  const res = await rest('rpc/yehja_payment_finalize_order', {
    method: 'POST',
    body: JSON.stringify({ p_order_id: orderId, p_provider_key: providerKey, p_transaction_id: txId, p_provider_ref: providerRef }),
  })
  if (!res.ok) { await res.text().catch(() => ''); return { ok: false, already: false } }
  const parsed = await res.json().catch(() => ({} as Record<string, unknown>))
  return { ok: true, already: parsed?.already === true }
}

async function getPaymentTxByMerchantReference(providerKey: string, merchantReference: string): Promise<PaymentTxRow | null> {
  const res = await rest(`yehja_payment_transactions?select=*&provider_key=eq.${encodeURIComponent(providerKey)}&merchant_reference=eq.${encodeURIComponent(merchantReference)}&limit=1`).catch(() => null)
  if (!res?.ok) return null
  const rows = (await res.json().catch(() => [])) as PaymentTxRow[]
  return Array.isArray(rows) && rows[0] ? rows[0] : null
}

async function getPaymentTxById(id: string): Promise<PaymentTxRow | null> {
  const res = await rest(`yehja_payment_transactions?select=*&id=eq.${encodeURIComponent(id)}&limit=1`).catch(() => null)
  if (!res?.ok) return null
  const rows = (await res.json().catch(() => [])) as PaymentTxRow[]
  return Array.isArray(rows) && rows[0] ? rows[0] : null
}

function txSafeView(tx: PaymentTxRow) {
  return {
    id: tx.id, orderId: tx.order_id, provider: tx.provider_key, environment: tx.environment,
    status: tx.status, amountToman: Number(tx.amount), providerAmountRial: Number(tx.provider_amount),
    merchantReference: tx.merchant_reference, providerTransactionId: tx.provider_transaction_id,
    providerReference: tx.provider_reference, failureCode: tx.failure_code,
    safeFailureMessage: tx.safe_failure_message, callbackReceivedAt: tx.callback_received_at,
    verifiedAt: tx.verified_at, settledAt: tx.settled_at, createdAt: tx.created_at, updatedAt: tx.updated_at,
  }
}

function refundSafeView(rf: PaymentRefundRow) {
  return {
    id: rf.id, transactionId: rf.transaction_id, orderId: rf.order_id, provider: rf.provider_key,
    status: rf.status, amountToman: Number(rf.amount), providerAmountRial: Number(rf.provider_amount),
    refundReference: rf.refund_reference, providerReference: rf.provider_reference,
    safeFailureMessage: rf.safe_failure_message, createdAt: rf.created_at, updatedAt: rf.updated_at,
  }
}

const ACTIVE_TX_STATUSES = ['created', 'eligibility_pending', 'eligibility_approved', 'payment_requested', 'redirect_pending', 'callback_received', 'verification_pending', 'verified', 'cancel_pending', 'settlement_pending', 'refund_pending']
// N-5: callback hints (amount mismatch / failure / cancel) may only move
// pre-verification states. Protected states — verified, settlement_pending,
// settled, refund_pending, partially_refunded, refunded — can never be
// rewritten by a callback hint, however it is forged or replayed.
const CALLBACK_HINT_STATUSES = ['created', 'eligibility_pending', 'eligibility_approved', 'payment_requested', 'redirect_pending', 'callback_received', 'verification_pending']

// Public provider callback (browser redirect from the provider). The callback
// itself is only a hint: payment is finalized exclusively after a successful
// server-to-server verify (and settle where required), exactly once.
async function handlePaymentCallback(req: Request): Promise<Response> {
  const url = new URL(req.url)
  const params = new URLSearchParams(url.search)
  if (req.method === 'POST') {
    const ct = req.headers.get('content-type') ?? ''
    const text = await req.text().catch(() => '')
    if (text) {
      if (ct.includes('application/json')) {
        try {
          const j = JSON.parse(text) as Record<string, unknown>
          if (j && typeof j === 'object') for (const [k, v] of Object.entries(j)) if (v !== undefined && v !== null) params.set(k, String(v))
        } catch { /* fall through to form parsing */ }
      }
      if (!ct.includes('application/json')) {
        try { new URLSearchParams(text).forEach((v, k) => params.set(k, v)) } catch { /* ignore */ }
      }
    }
  }
  let providerKey = params.get('provider') ?? ''
  if (!providerKey && params.get('trackingCode')) providerKey = 'digipay'
  const loaded = providerKey ? await loadProviderConfig(providerKey).catch(() => null) : null
  const storefront = loaded?.cfg.storefrontUrl ?? 'https://yehja.ir'
  const redirect = (result: string) => Response.redirect(`${storefront}/checkout/payment-result?provider=${encodeURIComponent(providerKey)}&result=${result}`, 302)
  if (!loaded) return redirect('failed')
  const adapter = PAYMENT_ADAPTERS[providerKey]
  const parsed = adapter.parseCallback(params)
  const tx = parsed.merchantReference ? await getPaymentTxByMerchantReference(providerKey, parsed.merchantReference) : null
  if (!tx) return redirect('failed')
  const ev = await recordPaymentEvent(tx.id, providerKey, 'callback', parsed.safeFields)
  if (ev.duplicate) {
    return redirect(tx.status === 'settled' || tx.status === 'verified' ? 'success' : tx.status === 'failed' || tx.status === 'cancelled' ? 'failed' : 'pending')
  }
  const done = (processing: string) => patchPaymentEvent(tx.id, 'callback', ev.hash, processing)
  // Callback amount (when the provider sends one) must match the stored amount exactly.
  if (parsed.callbackAmountRial !== null && parsed.callbackAmountRial !== Number(tx.provider_amount)) {
    const mm = await rpcPaymentSetStatus(tx.id, CALLBACK_HINT_STATUSES, 'reconciliation_required', 'CALLBACK_AMOUNT_MISMATCH', 'مبلغ callback با مبلغ ثبت‌شده مطابقت ندارد.')
    void mm // rejected on protected states: state stays untouched; the attempt is still audited below
    await done('failed')
    await audit(null, 'payment_callback_amount_mismatch', tx.id, { provider: providerKey })
    return redirect('failed')
  }
  if (parsed.outcome === 'failure_hint') {
    const fh = await rpcPaymentSetStatus(tx.id, CALLBACK_HINT_STATUSES, 'failed', 'PROVIDER_FAILURE', 'پرداخت توسط ارائه‌دهنده ناموفق اعلام شد.')
    if (!fh.ok) { await done('failed'); return redirect(tx.status === 'verified' || tx.status === 'settled' ? 'success' : tx.status === 'failed' || tx.status === 'cancelled' ? 'failed' : 'pending') }
    await done('processed')
    return redirect('failed')
  }
  if (parsed.outcome === 'cancel_hint') {
    const ch = await rpcPaymentSetStatus(tx.id, CALLBACK_HINT_STATUSES, 'cancelled', 'CUSTOMER_CANCELLED', 'مشتری از پرداخت منصرف شد.')
    if (!ch.ok) { await done('failed'); return redirect(tx.status === 'verified' || tx.status === 'settled' ? 'success' : tx.status === 'failed' || tx.status === 'cancelled' ? 'failed' : 'pending') }
    await done('processed')
    return redirect('failed')
  }
  if (parsed.outcome !== 'success_hint') {
    await done('failed')
    return redirect('pending')
  }
  const nowIso = new Date().toISOString()
  const cbPurchaseType = parsed.purchaseType ?? tx.purchase_type
  const cbTrackingCode = parsed.providerTransactionId ?? tx.provider_transaction_id
  // F-B2: the guarded transition owns the race. Callback-supplied identifiers are
  // persisted only AFTER this request wins the transition; a concurrent or forged
  // callback whose transition is rejected can never overwrite stored references.
  const toCallback = await rpcPaymentSetStatus(tx.id, ['created', 'eligibility_pending', 'eligibility_approved', 'payment_requested', 'redirect_pending'], 'callback_received', null, null)
  if (!toCallback.ok) {
    return redirect(tx.status === 'verified' || tx.status === 'settled' ? 'success' : tx.status === 'failed' || tx.status === 'cancelled' ? 'failed' : 'pending')
  }
  const cbPatchRes = await rest(`yehja_payment_transactions?id=eq.${encodeURIComponent(tx.id)}`, {
    method: 'PATCH',
    body: JSON.stringify({
      callback_received_at: nowIso,
      purchase_type: cbPurchaseType,
      provider_transaction_id: cbTrackingCode,
      updated_at: nowIso,
    }),
    headers: { Prefer: 'return=minimal' },
  }).catch(() => null)
  if (!cbPatchRes?.ok) {
    // N-5: identifier persistence failed — never continue as if it succeeded.
    await rpcPaymentSetStatus(tx.id, ['callback_received'], 'reconciliation_required', 'CALLBACK_PERSIST_FAILED', 'ذخیرهٔ شناسه‌های callback ناموفق بود؛ پرداخت نیازمند بررسی است.')
    await done('failed')
    return redirect('pending')
  }
  const toVerification = await rpcPaymentSetStatus(tx.id, ['callback_received'], 'verification_pending', null, null)
  if (!toVerification.ok) { await done('failed'); return redirect('pending') }
  const caps = adapter.getCapabilities()
  const verifyRes = await adapter.verifyPayment(loaded.cfg, {
    merchantReference: tx.merchant_reference,
    providerTransactionId: cbTrackingCode,
    providerPaymentToken: tx.provider_payment_token,
    purchaseType: cbPurchaseType,
    expectedAmountRial: Number(tx.provider_amount),
  })
  if (!verifyRes.ok) {
    const vt = verifyRes.uncertain
      ? await rpcPaymentSetStatus(tx.id, ['verification_pending'], 'reconciliation_required', verifyRes.code, verifyRes.message.slice(0, 300))
      : await rpcPaymentSetStatus(tx.id, ['verification_pending'], 'failed', verifyRes.code, verifyRes.message.slice(0, 300))
    await done(vt.ok ? 'processed' : 'failed')
    return redirect(verifyRes.uncertain ? 'pending' : 'failed')
  }
  const verifyPatchRes = await rest(`yehja_payment_transactions?id=eq.${encodeURIComponent(tx.id)}`, {
    method: 'PATCH',
    body: JSON.stringify({
      provider_transaction_id: verifyRes.data.providerTransactionId,
      provider_reference: verifyRes.data.providerReference,
      updated_at: new Date().toISOString(),
    }),
    headers: { Prefer: 'return=minimal' },
  }).catch(() => null)
  if (!verifyPatchRes?.ok) {
    // N-5: payment verified at the provider but its identifiers could not be
    // persisted — route to reconciliation instead of finalizing blindly.
    await rpcPaymentSetStatus(tx.id, ['verification_pending'], 'reconciliation_required', 'VERIFY_PERSIST_FAILED', 'ذخیرهٔ شناسه‌های پرداخت تأییدشده ناموفق بود؛ نیازمند بررسی است.')
    await done('failed')
    return redirect('pending')
  }
  const toVerified = await rpcPaymentSetStatus(tx.id, ['verification_pending'], 'verified', null, null)
  if (!toVerified.ok) { await done('failed'); return redirect('pending') }
  if (caps.settleRequired) {
    const toSettlement = await rpcPaymentSetStatus(tx.id, ['verified'], 'settlement_pending', null, null)
    if (!toSettlement.ok) { await done('failed'); return redirect('pending') }
    const settleRes = await adapter.settlePayment(loaded.cfg, { providerPaymentToken: tx.provider_payment_token, merchantReference: tx.merchant_reference })
    if (!settleRes.ok) {
      const st = await rpcPaymentSetStatus(tx.id, ['settlement_pending'], 'reconciliation_required', settleRes.code, settleRes.message.slice(0, 300))
      void st
      await done('processed')
      return redirect('pending')
    }
  }
  const fin = await rpcFinalizeOrder(tx.order_id, providerKey, tx.id, verifyRes.data.providerReference ?? verifyRes.data.providerTransactionId)
  if (!fin.ok) {
    const ft = await rpcPaymentSetStatus(tx.id, caps.settleRequired ? ['settlement_pending', 'verified'] : ['verified'], 'reconciliation_required', 'ORDER_FINALIZE_FAILED', 'نهایی‌سازی سفارش پس از تأیید پرداخت ناموفق بود.')
    void ft
    await done('failed')
    return redirect('pending')
  }
  if (caps.settleRequired) {
    const toSettled = await rpcPaymentSetStatus(tx.id, ['settlement_pending'], 'settled', null, null)
    if (!toSettled.ok) await audit(null, 'payment_settle_state_conflict', tx.id, { provider: providerKey, orderId: tx.order_id })
  }
  await done('processed')
  await audit(null, 'payment_finalized', tx.id, { provider: providerKey, orderId: tx.order_id, alreadyFinalized: fin.already })
  return redirect('success')
}


// ---------- Resend transactional email (owner-only actions + order status hooks) ----------
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const cleanSubject = (s: unknown) => String(s ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, 180)
const msgToHtml = (m: string) => esc(m).slice(0, 5000).replace(/\n/g, '<br>')

function emailShell(title: string, bodyHtml: string): string {
  return '<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;background:#f4efe4;padding:28px 12px">'
    + '<div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e5dcc8">'
    + '<div style="background:#101828;padding:16px 22px;color:#f6c453;font-size:20px;font-weight:800">یه<span style="color:#fda12b">جا</span>'
    + '<span style="display:block;font-size:10px;color:#cbd5e1;font-weight:400;margin-top:2px">فروشگاه اینترنتی یه جا</span></div>'
    + '<div style="padding:22px;color:#1f2937;font-size:13px;line-height:1.9"><h1 style="font-size:16px;margin:0 0 12px;color:#101828">' + esc(title) + '</h1>' + bodyHtml + '</div>'
    + '<div style="border-top:1px solid #eee5d3;padding:12px 22px;font-size:10px;color:#8a7d63">این ایمیل به‌صورت خودکار از طرف yehja.ir ارسال شده است.</div>'
    + '</div></div>'
}

async function sendResend(to: string[], subject: string, html: string): Promise<{ ok: boolean; id?: string; error?: string }> {
  const resendKey = await getSecret('RESEND_API_KEY')
  const resendFrom = (await getSecret('RESEND_FROM')) || 'onboarding@resend.dev'
  if (!resendKey) return { ok: false, error: 'RESEND_API_KEY تنظیم نشده است' }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + resendKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: 'یه جا <' + resendFrom + '>', to, subject, html }),
  })
  const body = await res.json().catch(() => ({} as Record<string, unknown>))
  if (!res.ok) return { ok: false, error: String((body as Record<string, unknown>)?.message ?? (body as Record<string, unknown>)?.error ?? ('resend http ' + res.status)).slice(0, 300) }
  return { ok: true, id: String((body as Record<string, unknown>)?.id ?? '') }
}

async function logEmail(to: string, subject: string, event: string, status: string, error?: string | null) {
  try {
    await rest('yehja_email_logs', {
      method: 'POST',
      body: JSON.stringify({ to_addr: String(to).slice(0, 320), subject: String(subject).slice(0, 200), event, status, error: error ? String(error).slice(0, 500) : null }),
      headers: { Prefer: 'return=minimal' },
    })
  } catch (e) { console.error('email log failed', e) }
}

async function audit(actor: Record<string, unknown> | null | undefined, action: string, target: string | null, details?: Record<string, unknown>) {
  try {
    const row = {
      id: 'aud-' + crypto.randomUUID().slice(0, 10),
      actor_id: actor ? String(actor.id ?? '') : null,
      actor_name: actor ? String(actor.name ?? '').slice(0, 120) : null,
      actor_role: actor ? String(actor.role ?? '') : null,
      action: action.slice(0, 80),
      target: target ? String(target).slice(0, 160) : null,
      details: details ?? {},
    }
    await rest('yehja_audit_logs', { method: 'POST', body: JSON.stringify(row), headers: { Prefer: 'return=minimal' } })
  } catch (e) { console.error('audit failed', action, e) }
}

const STORAGE_PUBLIC_PREFIX = SUPABASE_URL + '/storage/v1/object/public/review-photos/'

function maskDisplayName(input: string): string {
  const parts = String(input ?? '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'کاربر یه جا'
  const first = parts[0].slice(0, 40)
  const lastInitial = parts.length > 1 ? ' ' + parts[parts.length - 1].charAt(0) + '.' : ''
  return first + lastInitial
}

// ارسال پیامک از طریق کاوه‌نگار (خط پیش‌فرض حساب)؛ نتیجه در yehja_sms_logs ثبت می‌شود
async function sendKaveNegar(phone: string, message: string, event: string): Promise<{ ok: boolean; error?: string }> {
  const apiKey = await getSecret('KAVENEGAR_API_KEY')
  if (!apiKey) return { ok: false, error: 'KAVENEGAR_API_KEY تنظیم نشده است' }
  let outcome: { ok: boolean; error?: string }
  try {
    const res = await fetch('https://api.kavenegar.com/v1/' + encodeURIComponent(apiKey) + '/sms/send.json?receptor=' + encodeURIComponent(phone) + '&message=' + encodeURIComponent(message))
    if (!res.ok) outcome = { ok: false, error: 'kavenegar http ' + res.status }
    else outcome = { ok: true }
  } catch (e) {
    outcome = { ok: false, error: (e as Error).message }
  }
  try {
    await rest('yehja_sms_logs', { method: 'POST', body: JSON.stringify({ id: 'sms-' + crypto.randomUUID().slice(0, 10), recipient: phone, recipient_role: 'customer', event, status: outcome.ok ? 'sent' : 'failed', message: message.slice(0, 200) }), headers: { Prefer: 'return=minimal' } })
  } catch (_) { /* best effort */ }
  return outcome
}

// FNV-1a ۳۲بیتی — فقط برای ساخت شناسهٔ قطعیِ کوپن سبد رهاشده (بدون دادهٔ حساس)
function fnv1aHex(input: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

// ارسال یادآوری سبد رهاشده (ایمیل + پیامک) همراه با کوپن اختصاصی یک‌بارمصرف؛ نتیجهٔ هر مورد مستقل ثبت می‌شود
// ---------- AUDIT-04: claim-then-send ----------
// هیچ ارسال/کوپنی بدون claim اتمیک در دیتابیس انجام نمی‌شود. دو worker هرگز یک سبد را claim نمی‌کنند
// (FOR UPDATE SKIP LOCKED در yehja_claim_abandoned_carts). claim با TTL (پیش‌فرض ۱۵ دقیقه) منقضی می‌شود،
// پس crash worker → سبد خودبه‌خود قابل بازیابی است. پس از claim:
//   ۱) اگر قبلاً (اجرای قبلیِ crashشده) کوپن ساخته و روی سبد ذخیره شده باشد همان استفاده می‌شود — کوپن تکراری ساخته نمی‌شود؛
//   ۲) وگرنه کوپن با شناسهٔ قطعی و گره cart↔coupon ساخته و «پیش از ارسال» روی سبد ذخیره می‌شود؛
//      اگر crash بین ساخت کوپن و ذخیره رخ داد، اجرای مجدد کوپن قبلی را از روی issuedCartId پیدا و reuse می‌کند؛
//      persist فقط با CAS روی claimed_by و با تأییدِ دقیقاً یک ردیفِ تغییرکرده انجام می‌شود؛
//      صفر ردیف ⇒ claim از دست رفته ⇒ NO RELEASE، NO SEND، ثبت security_event؛
//      و درست پیش از ارسال یک revalidation خواندنیِ مالکیت انجام می‌شود (NO SEND اگر claim از دست رفته)؛
//   ۳) ارسال ایمیل/پیامک؛ سپس finalize با شرط مالکیت claim (claimed_by=<worker>) — compare-and-set؛
//      اگر کارگر دیگری سبد را بازیابی کرده بود، این worker چیزی نمی‌نویسد و sent حساب نمی‌کند؛
//   ۴) هر دو کانال شکست خوردند ⇒ notified_at هرگز تنظیم نمی‌شود؛ claim با CAS آزاد (claimed_by=<worker>) و notify_count+1؛
//      retry کنترل‌شده و محدود: حداکثر ۳ نوبت طبق eligibility تابع claim. اگر فقط یک کانال موفق باشد (partial delivery)،
//      آن اجرا موفق حساب می‌شود و notified_at ثبت می‌شود — successِ هر دو کانال هرگز ادعا نمی‌شود (audit هر کانال جدا ثبت می‌شود).
// محدودیت صادقانه: exactly-once برای پیامک/ایمیل تضمین‌شده نیست (providerها idempotency ندارند)؛
// crash بین «ارسال» و «finalize» می‌تواند به ارسال تکراری منجر شود — این پنجره مستند است و غیرقابل حذف بدون idempotency provider.
// کوپن هرگز تکراری نمی‌شود (کد پایدار روی سبد ذخیره و reuse می‌شود).
async function processAbandonedCarts(actor: Record<string, unknown> | null, ids?: string[]): Promise<{ total: number; sent: number; failed: number }> {
  const worker = 'cart-' + crypto.randomUUID().replace(/-/g, '').slice(0, 16)
  const claimBody: Record<string, unknown> = { p_worker: worker, p_limit: 100, p_ttl_seconds: 900 }
  if (ids && ids.length > 0) claimBody.p_ids = ids.slice(0, 100).map(String)
  const claimRes = await rest('rpc/yehja_claim_abandoned_carts', { method: 'POST', body: JSON.stringify(claimBody) })
  if (!claimRes.ok) {
    // fail-closed: بدون claim هیچ ارسالی انجام نمی‌شود؛ خطا فقط لاگ می‌شود (بدون PII)
    console.error('abandoned cart claim failed', claimRes.status)
    try { await rest('yehja_security_events', { method: 'POST', body: JSON.stringify({ id: 'sec-' + crypto.randomUUID().slice(0, 8), event_type: 'abandoned_cart_claim_failed', severity: 'high', details: 'worker ' + worker + ' — claim RPC failed; NO cart was sent' }), headers: { Prefer: 'return=minimal' } }) } catch (_) { /* best effort */ }
    return { total: 0, sent: 0, failed: 0 }
  }
  const claimed = (await claimRes.json().catch(() => [])) as { id: string; user_id: string; phone: string; email: string | null; name: string | null; items: unknown; subtotal: number; notify_count: number; coupon_code: string | null }[]
  const carts = Array.isArray(claimed) ? claimed : []
  const nowIso = () => new Date().toISOString()
  // آزادسازی claim در شکست — فقط با مالکیت claim (CAS، شرط claimed_by=<worker>)؛ هرگز claim کارگر دیگر آزاد نمی‌شود.
  // notified_at تنظیم نمی‌شود؛ notify_count یک واحد افزایش می‌یابد (تلاشِ مصرف‌شده، کنترل‌شده)؛ retry طبق eligibility و سقف notify_count<3.
  // موفقیت فقط با تغییر دقیقاً یک ردیف تأیید می‌شود؛ شکست/loss با لاگِ امن (بدون PII) و security_event ثبت می‌شود؛ در غیر این صورت claim به TTL سپرده می‌شود.
  const releaseClaim = async (cartId: string, notifyCount: number): Promise<boolean> => {
    const res = await rest('yehja_abandoned_carts?id=eq.' + encodeURIComponent(cartId) + '&claimed_by=eq.' + encodeURIComponent(worker), {
      method: 'PATCH',
      body: JSON.stringify({ claimed_by: null, claim_expires_at: null, notify_count: notifyCount + 1, updated_at: nowIso() }),
      headers: { Prefer: 'return=representation' },
    }).catch(() => null)
    const rows = res && res.ok ? await res.json().catch(() => null) : null
    if (!Array.isArray(rows) || rows.length !== 1) {
      console.error('abandoned release failed/lost claim', cartId)
      try { await rest('yehja_security_events', { method: 'POST', body: JSON.stringify({ id: 'sec-' + crypto.randomUUID().slice(0, 8), event_type: 'abandoned_cart_release_failed', severity: 'medium', details: 'cart ' + cartId + ' — release PATCH failed or claim lost; claim expires by TTL' }), headers: { Prefer: 'return=minimal' } }) } catch (_) { /* best effort */ }
      return false
    }
    return true
  }
  // persist کد کوپن روی سبد با CAS روی claimed_by + الزامِ دقیقاً یک ردیف — 'persisted' | 'zero_rows' | 'http_failed'
  const persistCouponCode = async (cartId: string, code: string): Promise<'persisted' | 'zero_rows' | 'http_failed'> => {
    const res = await rest('yehja_abandoned_carts?id=eq.' + encodeURIComponent(cartId) + '&claimed_by=eq.' + encodeURIComponent(worker), {
      method: 'PATCH',
      body: JSON.stringify({ coupon_code: code, updated_at: nowIso() }),
      headers: { Prefer: 'return=representation' },
    }).catch(() => null)
    if (!res || !res.ok) return 'http_failed'
    const rows = await res.json().catch(() => [])
    return Array.isArray(rows) && rows.length === 1 ? 'persisted' : 'zero_rows'
  }
  // ثبت امنِ از دست رفتن claim پیش از ارسال — هرگز شامل PII نمی‌شود؛ claim کارگر دیگر دست‌نخورده می‌ماند
  const logClaimLostBeforeSend = async (cartId: string, why: string): Promise<void> => {
    try { await rest('yehja_security_events', { method: 'POST', body: JSON.stringify({ id: 'sec-' + crypto.randomUUID().slice(0, 8), event_type: 'abandoned_cart_claim_lost_before_send', severity: 'high', details: 'cart ' + cartId + ' — ' + why + '; no email/SMS was sent; claim (if any) expires by TTL' }), headers: { Prefer: 'return=minimal' } }) } catch (_) { /* best effort */ }
  }
  const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let sent = 0
  let failed = 0
  for (const cart of carts) {
    const notifyCount = Number(cart.notify_count) || 0
    const cartId = String(cart.id)
    // ۱) کوپن: reuse کد ذخیره‌شده (بازیابی crash) یا ساخت و ذخیرهٔ آن پیش از ارسال
    //    ارتباط پایدار cart↔coupon: شناسهٔ قطعیِ مشتق از cartId + data.issuedCartId (هردو قابل بازبینی)؛
    //    بعد از crash، اجرا مجدد کوپن قبلی را می‌سازد/پیدا می‌کند و تکراری ایجاد نمی‌کند
    //    (UNIQUE INDEX جزئی پیشنهادی آمادهٔ بازبینی در migration 20261230100000؛ بدون آن هم این مسیر idempotent-ish است).
    let code = typeof cart.coupon_code === 'string' && cart.coupon_code.trim() ? cart.coupon_code.trim() : null
    const findCartCoupon = async (): Promise<{ code: string } | null> => {
      const r = await rest('yehja_coupons?select=id,code,data&data->>issuedFor=eq.abandoned_cart&data->>issuedCartId=eq.' + encodeURIComponent(cartId) + '&limit=1').catch(() => null)
      if (!r || !r.ok) return null
      const rows = await r.json().catch(() => [])
      if (!Array.isArray(rows) || rows.length !== 1) return null
      const row = rows[0] as { id?: unknown; code?: unknown; data?: unknown }
      const d = row.data && typeof row.data === 'object' && !Array.isArray(row.data) ? row.data as Record<string, unknown> : {}
      // دفاع در عمق: فقط اگر کوپن صریحاً به همین cart گره خورده باشد reuse می‌شود (هرگز کوپن cart دیگر)
      if (String(d.issuedCartId ?? '') !== cartId || String(d.issuedFor ?? '') !== 'abandoned_cart') return null
      const c = String(row.code ?? '').trim()
      return c ? { code: c } : null
    }
    const cartKey = fnv1aHex(cartId)
    const cartSafe = cartId.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 60)
    const deterministicCouponId = 'cpn-ac-' + cartSafe + '-' + cartKey
    if (!code) {
      const existing = await findCartCoupon()
      if (existing) {
        code = existing.code // بازیابی crash: همان کوپن قبلی؛ هرگز کد جدید ساخته نمی‌شود
      } else {
        let newCode = 'BACK'
        for (let i = 0; i < 6; i++) newCode += CODE_ALPHABET.charAt(Math.floor(Math.random() * CODE_ALPHABET.length))
        const expiresAt = new Date(Date.now() + 7 * 86400e3).toISOString()
        const couponRow = {
          id: deterministicCouponId,
          code: newCode,
          is_active: true,
          data: {
            id: 'cpn-' + newCode, code: newCode, type: 'percent', value: 10, title: 'هدیه بازگشت به سبد',
            isActive: true, expiresAt, usedCount: 0, usageLimit: 1, minOrderAmount: 0, maxDiscountAmount: 0,
            audience: 'phone', phones: [cart.phone], maxUsesPerPhone: 1, issuedFor: 'abandoned_cart', issuedCartId: cartId,
          },
        }
        const cRes = await rest('yehja_coupons', { method: 'POST', body: JSON.stringify(couponRow), headers: { Prefer: 'return=minimal' } }).catch(() => null)
        if (cRes && cRes.ok) {
          code = newCode // کوپن با گره cart↔coupon ساخته شد
        } else {
          // تعارض احتمالی (شناسه تکراری) ⇒ یک‌بار دیگر reuse را تلاش کن؛ در غیر این صورت شکست کنترل‌شده
          const conflict = cRes ? (cRes.status === 409 || (await cRes.text().catch(() => '')).includes('23505')) : false
          const recovered = conflict ? await findCartCoupon() : null
          if (recovered) {
            code = recovered.code
          } else {
            failed++
            console.error('abandoned coupon create failed', cRes ? cRes.status : 'network')
            await releaseClaim(cartId, notifyCount)
            continue
          }
        }
      }
      // ذخیرهٔ coupon_code روی سبد — CAS روی claimed_by؛ تعداد ردیف‌های تغییرکرده دقیقاً ۱ باشد
      const persistStatus = await persistCouponCode(cartId, code)
      if (persistStatus === 'zero_rows') {
        // HTTP موفق با صفر ردیف ⇒ claim مالِ ما نیست؛ به هیچ ردیفی دست نمی‌زنیم؛ هیچ ارسالی هم نمی‌شود
        failed++
        console.error('abandoned coupon_code persist matched 0 rows — claim lost', cartId)
        await logClaimLostBeforeSend(cartId, 'persist matched 0 rows')
        continue
      }
      if (persistStatus === 'http_failed') {
        failed++
        console.error('abandoned coupon_code persist http failure', cartId)
        await releaseClaim(cartId, notifyCount)
        continue
      }
    }
    // ۲) بازبینی نهاییِ مالکیت claim درست پیش از ارسال — اگر claim از دست رفته باشد هیچ ایمیل/SMS ارسال نمی‌شود
    const ownRes = await rest('yehja_abandoned_carts?select=id&id=eq.' + encodeURIComponent(cartId) + '&claimed_by=eq.' + encodeURIComponent(worker) + '&limit=1').catch(() => null)
    const ownRows = ownRes && ownRes.ok ? await ownRes.json().catch(() => []) : []
    if (!Array.isArray(ownRows) || ownRows.length !== 1) {
      failed++
      console.error('abandoned claim lost before send', cartId)
      await logClaimLostBeforeSend(cartId, 'claim revalidation before send failed')
      continue
    }
    // ۳) ارسال
    const link = 'https://yehja.ir/checkout?restore=1'
    const sub = Number(cart.subtotal ?? 0) || 0
    const itemCount = Array.isArray(cart.items) ? (cart.items as unknown[]).length : 0
    // نتیجهٔ هر کانال جدا ردیابی می‌شود — «تحویل» یعنی «حداقل یک کانال موفق»، نه موفقیتِ هر دو کانال.
    // partial delivery: اگر دقیقاً یک کانال موفق باشد، این اجرا «موفق» حساب می‌شود (نه notified_at برای هر دو ادعا نمی‌شود)؛
    // کانال ناموفق در اجرای بعدی retry نمی‌شود (notified_at ثبت شده و eligibility فاصلهٔ ۷ روز می‌خواهد) — محدودیت صریح و مستند.
    let emailDelivered = false
    let smsDelivered = false
    const email = String(cart.email ?? '').trim().toLowerCase()
    if (EMAIL_RE.test(email) && !email.endsWith('@otp.yehja.ir')) {
      const subject = 'سبد خرید شما در یه جا هنوز منتظرته'
      const bodyHtml =
        '<p>سلام ' + esc(String(cart.name || 'دوست عزیز')) + '،</p>'
        + '<p>سبد خرید شما (' + String(itemCount) + ' کالا به ارزش ' + sub.toLocaleString('fa-IR') + ' تومان) ذخیره شده و هنوز در انتظارتان است.</p>'
        + '<p>به‌عنوان هدیه، با کد <b dir="ltr">' + esc(code) + '</b> از <b>۱۰٪ تخفیف</b> روی همین سبد استفاده کنید (یک‌بارمصرف، تا ۷ روز معتبر).</p>'
        + '<p><a href="' + link + '" style="color:#b45309;font-weight:bold">برگشت به سبد و تکمیل خرید ←</a></p>'
      const r = await sendResend([email], subject, emailShell(subject, bodyHtml))
      await logEmail(email, subject, 'abandoned_cart', r.ok ? 'sent' : 'failed', r.ok ? null : r.error ?? 'unknown')
      if (r.ok) emailDelivered = true
    }
    const sms = await sendKaveNegar(cart.phone, 'یه جا: سبدت منتظرته! با کد ' + code + ' از ۱۰٪ تخفیف استفاده کن (۷ روز معتبر): ' + link, 'abandoned_cart')
    if (sms.ok) smsDelivered = true
    const delivered = emailDelivered || smsDelivered
    if (!delivered) {
      // هر دو کانال شکست خوردند — notified_at هرگز تنظیم نمی‌شود؛ claim با CAS آزاد (شرط claimed_by=<worker>)؛
      // notify_count یک واحد افزایش می‌یابد (تلاش مصرف‌شده)؛ retry طبق eligibility و سقف notify_count<3 باقی می‌ماند.
      await releaseClaim(cartId, notifyCount)
      failed++
      continue
    }
    // ۳) finalize فقط با حداقل یک کانال موفق و فقط با مالکیت claim (CAS) — اگر کارگر دیگری سبد را بازیابی کرده باشد، چیزی نمی‌نویسیم؛
    //    NOT notified_at اگر claim را از دست داده‌ایم؛ NOT released (ارسال انجام شده؛ release باعث ارسال دوبارهٔ فوری می‌شد).
    const finRes = await rest('yehja_abandoned_carts?id=eq.' + encodeURIComponent(cartId) + '&claimed_by=eq.' + encodeURIComponent(worker), {
      method: 'PATCH',
      body: JSON.stringify({ notified_at: nowIso(), notify_count: notifyCount + 1, coupon_code: code, updated_at: nowIso(), claimed_by: null, claim_expires_at: null }),
      headers: { Prefer: 'return=representation' },
    }).catch(() => null)
    const finRows = finRes && finRes.ok ? await finRes.json().catch(() => []) : []
    if (!Array.isArray(finRows) || finRows.length !== 1) {
      // ارسال ممکن است انجام شده باشد ولی ثبت با شکست مواجه شد — provider idempotency ندارد؛ لاگ بدون PII؛ claim به TTL سپرده می‌شود (بدون release)
      console.error('abandoned finalize lost claim or failed', cartId)
      try { await rest('yehja_security_events', { method: 'POST', body: JSON.stringify({ id: 'sec-' + crypto.randomUUID().slice(0, 8), event_type: 'abandoned_cart_finalize_lost', severity: 'medium', details: 'cart ' + cartId + ' — finalize CAS failed/lost claim after send; claim expires by TTL' }), headers: { Prefer: 'return=minimal' } }) } catch (_) { /* best effort */ }
      failed++
      continue
    }
    await audit(actor, 'cart_remind', cartId, { code, subtotal: sub, email_delivered: emailDelivered, sms_delivered: smsDelivered })
    sent++
  }
  return { total: carts.length, sent, failed }
}

const STATUS_EMAILS: Record<string, (orderNumber: string) => { subject: string; body: string }> = {
  paid: (n) => ({ subject: `سفارش ${n} با موفقیت ثبت شد`, body: `<p>سفارش شما با شمارهٔ <b>${esc(n)}</b> پرداخت و ثبت شد. به‌زودی پردازش آن آغاز می‌شود.</p>` }),
  processing: (n) => ({ subject: `سفارش ${n} در حال پردازش است`, body: `<p>تیم یه جا در حال آماده‌سازی سفارش شمارهٔ <b>${esc(n)}</b> است.</p>` }),
  shipped: (n) => ({ subject: `سفارش ${n} ارسال شد`, body: `<p>سفارش شمارهٔ <b>${esc(n)}</b> تحویل پست شد. شمارهٔ رهگیری را می‌توانید در صفحهٔ سفارش‌های حساب خود ببینید.</p>` }),
  delivered: (n) => ({ subject: `سفارش ${n} تحویل داده شد`, body: `<p>سفارش شمارهٔ <b>${esc(n)}</b> به شما تحویل داده شد. از خرید شما ممنونیم — نظرتان دربارهٔ محصولات، تجربهٔ دیگر مشتریان را بهتر می‌کند.</p>` }),
}

async function maybeSendOrderEmail(orderId: string, newStatus: string) {
  try {
    const tpl = STATUS_EMAILS[newStatus]
    if (!tpl) return
    const sRes = await rest('yehja_settings?id=eq.main&select=data&limit=1')
    const sRows = sRes.ok ? await sRes.json() : []
    if (sRows?.[0]?.data?.orderEmailNotifications === false) return
    const oRes = await rest('yehja_orders?select=id,order_number,user_id&id=eq.' + encodeURIComponent(orderId) + '&limit=1')
    const oRows = oRes.ok ? await oRes.json() : []
    const order = oRows?.[0]
    if (!order) return
    const orderNumber = String(order.order_number ?? order.id ?? '')
    let email: string | null = null
    if (order.user_id) {
      const uRes = await rest('yehja_users?select=email&id=eq.' + encodeURIComponent(String(order.user_id)) + '&limit=1')
      const uRows = uRes.ok ? await uRes.json() : []
      email = uRows?.[0]?.email ?? null
    }
    if (!email || !EMAIL_RE.test(email) || email.endsWith('@otp.yehja.ir')) {
      await logEmail(email ?? '(none)', '', 'order_' + newStatus, 'skipped_no_recipient')
      return
    }
    const t = tpl(orderNumber)
    const html = emailShell(t.subject, t.body)
    const r = await sendResend([email], t.subject, html)
    await logEmail(email, t.subject, 'order_' + newStatus, r.ok ? 'sent' : 'failed', r.ok ? null : r.error ?? 'unknown')
  } catch (e) {
    console.error('order email failed', e)
  }
}

const WELCOME_EMAIL = (name: string) => ({
  subject: 'به یه جا خوش آمدید!',
  body:
    '<p>سلام ' + esc(name) + ' عزیز،</p>'
    + '<p>به فروشگاه اینترنتی «یه جا» خوش آمدید. از لحظهٔ ثبت‌نام، همه‌چیز اینجا در اختیارتان است: ساعت هوشمند و بازار کیف (تک و عمده) با قیمت واقعی، ارسال مطمئن به سراسر کشور (۵ تا ۷ روز کاری)، ضمانت اصالت و ۷ روز مهلت تست.</p>'
    + '<p>برای پیگیری سفارش‌ها: حساب من ← سفارش‌های من · برای سؤال و پشتیبانی: تلفن ۰۹۹۲۴۹۶۵۲۰۵ یا ایمیل support@yehja.ir (شنبه تا پنجشنبه، تایم اداری)</p>'
    + '<p><a href="https://yehja.ir" style="color:#b45309;font-weight:bold">مشاهدهٔ فروشگاه ←</a></p>',
})

const COLS = 'id,auth_user_id,phone,name,first_name,last_name,email,role,wallet_balance,is_blocked,province,city,address,postal_code'

// Look up the caller profile by EXACT auth link only. Never rebind by phone:
// management access is granted solely from the row stored with this auth_user_id + owner role.
async function findProfile(userId: string) {
  const r1 = await rest(`yehja_users?select=${COLS}&auth_user_id=eq.${userId}&limit=1`)
  const rows1 = r1.ok ? await r1.json() : []
  return rows1[0] ?? null
}

// سخت‌گیری fail-closed برای شمارنده‌ها/حدها: هر مقدار موجود باید typeof 'number'، صحیح، غیرمنفی و ≤ max باشد؛
// فقط نبودنِ کلید (undefined/null/'') به پیش‌فرض می‌رسد. مقدار خراب هرگز به صفر تبدیل نمی‌شود.
function strictCountedNumber(v: unknown, max: number, integerOnly = true): { ok: true; value: number } | { ok: false } {
  // فقط «نبودنِ کلید» (undefined) به پیش‌فرض می‌رسد؛ کلیدِ موجود با مقدار null/''/غیرعدد خراب است (fail-closed)
  if (v === undefined) return { ok: true, value: 0 }
  if (typeof v !== 'number' || !Number.isFinite(v) || (integerOnly && !Number.isInteger(v)) || v < 0 || v > max) return { ok: false }
  return { ok: true, value: v }
}

// اعتبارسنجی کوپن بدون اثر جانبی — مشترک بین place_order و coupon_check
async function couponQuote(codeRaw: string, subtotal: number, phone: string): Promise<{ ok: true; discount: number; code: string } | { ok: false; error: string }> {
  const code = String(codeRaw || '').trim().toUpperCase()
  if (!code) return { ok: true, discount: 0, code: '' }
  const cRes = await rest('yehja_coupons?select=id,code,is_active,data&code=eq.' + encodeURIComponent(code) + '&limit=1')
  const cRows = cRes.ok ? await cRes.json() : []
  const coupon = cRows?.[0]
  if (!coupon || coupon.is_active === false) return { ok: false, error: 'کد تخفیف نامعتبر است.' }
  const cd = asObj(coupon.data)
  const usedR = strictCountedNumber(cd?.usedCount, 2147483647)
  if (!usedR.ok) return { ok: false, error: 'کد تخفیف در حال حاضر قابل استفاده نیست.' }
  const used = usedR.value
  // سقف فنی شمارندهٔ کل (همان گیت مصرف): روی int4 max، سفارش بعداً رد می‌شود — quote هم باید رد کند
  if (used >= 2147483647) return { ok: false, error: 'کد تخفیف در حال حاضر قابل استفاده نیست.' }
  const limitR = strictCountedNumber(cd?.usageLimit, 2147483647)
  if (!limitR.ok) return { ok: false, error: 'کد تخفیف در حال حاضر قابل استفاده نیست.' }
  const limit = limitR.value
  if (limit > 0 && used >= limit) return { ok: false, error: 'ظرفیت این کد تخفیف تکمیل شده است.' }
  const minOrderR = strictCountedNumber(cd?.minOrderAmount, 1000000000000, false)
  if (!minOrderR.ok) return { ok: false, error: 'کد تخفیف نامعتبر است.' }
  const minOrder = Math.floor(minOrderR.value)
  if (subtotal < minOrder) return { ok: false, error: 'حداقل خرید برای این کد ' + minOrder.toLocaleString('en-US') + ' تومان است.' }
  const exp = cd?.expiresAt ? Date.parse(String(cd.expiresAt)) : NaN
  if (Number.isFinite(exp) && exp < Date.now()) return { ok: false, error: 'این کد تخفیف منقضی شده است.' }
  // مخاطب (audience): نبودنِ کلید ⇒ پیش‌فرض all؛ هر مقدارِ موجودِ غیررشته (شامل JSON null/عدد/object/آرایه/بولین) ⇒ رد؛ رشتهٔ ناشناخته ⇒ رد (fail-closed)
  const audienceRaw = cd?.audience
  if (audienceRaw !== undefined && typeof audienceRaw !== 'string') {
    return { ok: false, error: 'کد تخفیف نامعتبر است.' }
  }
  const audience = audienceRaw === undefined ? 'all' : audienceRaw
  if (audience !== 'all' && audience !== 'new' && audience !== 'phone') {
    return { ok: false, error: 'کد تخفیف نامعتبر است.' }
  }

  // شماره کاربر برای مخاطب‌های وابسته به شماره باید canonical (دقیقاً ۱۱ نویسهٔ ASCII: «09» + ۹ رقم — همان قرارداد normalizePhone) باشد
  if (audience === 'new' || audience === 'phone') {
    if (!isCanonicalPhone(phone)) {
      return { ok: false, error: 'این کد تخفیف برای این شمارهٔ همراه صادر نشده است.' }
    }
  }

  if (audience === 'new') {
    const prior = await rest('yehja_orders?select=id&customer_phone=eq.' + encodeURIComponent(phone) + '&status=not.in.(cancelled,refunded)&limit=1')
    const priorRows = prior.ok ? await prior.json() : []
    if (priorRows.length > 0) return { ok: false, error: 'این کد فقط برای اولین خرید شما معتبر است.' }
  } else if (audience === 'phone') {
    // fail-closed کامل: «phones» باید آرایهٔ غیرخالیِ رشته‌های canonical باشد و شماره کاربر عضو آن باشد؛
    // هیچ fallback permissive باقی نمی‌ماند — مفقود/NULL/غیرآرایه/خالی/عضو خراب/عدم عضویت ⇒ رد
    const rawPhones: unknown = cd?.phones
    if (!Array.isArray(rawPhones) || rawPhones.length === 0) {
      return { ok: false, error: 'این کد تخفیف برای این شمارهٔ همراه صادر نشده است.' }
    }
    const phones: string[] = []
    for (const entry of rawPhones) {
      // تطبیق دقیق — بدون trim؛ هم‌ردیف با اعتبارسنجی SQL (اعضای دارای فاصله/نویسهٔ اضافی غیر canonical هستند)
      if (!isCanonicalPhone(entry)) {
        return { ok: false, error: 'این کد تخفیف در حال حاضر قابل استفاده نیست.' }
      }
      phones.push(entry)
    }
    if (!phones.includes(phone)) {
      return { ok: false, error: 'این کد تخفیف برای این شمارهٔ همراه صادر نشده است.' }
    }
  }
  // «usedByPhones» در صورت وجود باید آرایهٔ رشته‌ها باشد؛ فقط نبودنِ کامل کلید به آرایهٔ خالی می‌رسد (هر مسیر)
  const usedByRaw = cd?.usedByPhones
  if (usedByRaw !== undefined) {
    if (!Array.isArray(usedByRaw) || !usedByRaw.every((x) => typeof x === 'string')) {
      return { ok: false, error: 'کد تخفیف در حال حاضر قابل استفاده نیست.' }
    }
  }
  // «usedByPhoneCounts» مستقل از فعال‌بودن سقف هر شماره اعتبارسنجی می‌شود (ساختار + تمام مقدارها)
  const countsRaw = cd?.usedByPhoneCounts
  // کلیدِ موجود با مقدار null خراب است؛ فقط undefined (نبودن کلید) مجاز به fallback است
  const countsIsObject = !!countsRaw && typeof countsRaw === 'object' && !Array.isArray(countsRaw)
  if (countsRaw !== undefined && !countsIsObject) {
    return { ok: false, error: 'کد تخفیف در حال حاضر قابل استفاده نیست.' }
  }
  let validatedCounts: Record<string, number> | null = null
  if (countsIsObject) {
    const counts = countsRaw as Record<string, unknown>
    // اعتبارسنجی کل map (fail-closed): هر مقدار باید عددِ صحیحِ غیرمنفیِ ≤ ۱٬۰۰۰٬۰۰۰ باشد
    const out: Record<string, number> = {}
    for (const k of Object.keys(counts)) {
      const v = counts[k]
      if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > 1000000) {
        return { ok: false, error: 'کد تخفیف در حال حاضر قابل استفاده نیست.' }
      }
      out[k] = v
    }
    validatedCounts = out
  }
  const maxPerPhoneR = strictCountedNumber(cd?.maxUsesPerPhone, 100)
  if (!maxPerPhoneR.ok) return { ok: false, error: 'کد تخفیف در حال حاضر قابل استفاده نیست.' }
  const maxPerPhone = maxPerPhoneR.value
  // شمارندهٔ شمارهٔ جاری را مستقل از سقف هر شماره می‌خوانیم (همان منطق yehja_quote_coupon):
  // منبع حقیقت شمارندهٔ پایدار است؛ فقط نبودنِ کلید به fallback آرایهٔ قدیمی می‌رود.
  let usedByPhoneCount: number
  if (validatedCounts && Object.prototype.hasOwnProperty.call(validatedCounts, phone)) {
    usedByPhoneCount = validatedCounts[phone] as number
  } else {
    const usedBy = (usedByRaw as string[] | undefined) ?? []
    usedByPhoneCount = usedBy.filter((x) => x === phone).length
  }
  // سقف فنی شمارندهٔ هر شماره (همان گیت مصرف): اگر روی ۱٬۰۰۰٬۰۰۰ باشد، سفارش بعداً رد می‌شود
  if (usedByPhoneCount >= 1000000) return { ok: false, error: 'کد تخفیف در حال حاضر قابل استفاده نیست.' }
  if (maxPerPhone > 0 && usedByPhoneCount >= maxPerPhone) {
    return { ok: false, error: 'این کد تخفیف قبلاً برای این شماره استفاده شده است.' }
  }
  const ctype = cd?.type === 'fixed' ? 'fixed' : 'percent'
  const cval = Number(cd?.value ?? 0)
  let discount = 0
  if (ctype === 'percent') {
    if (!(cval >= 1 && cval <= 100)) return { ok: false, error: 'کد تخفیف نامعتبر است.' }
    discount = Math.floor((subtotal * cval) / 100)
    const cap = Number(cd?.maxDiscountAmount ?? 0) || 0
    if (cap > 0) discount = Math.min(discount, cap)
  } else {
    if (!Number.isFinite(cval) || cval < 1000) return { ok: false, error: 'کد تخفیف نامعتبر است.' }
    discount = Math.min(Math.round(cval), subtotal)
  }
  return { ok: true, discount, code }
}

async function autoProvision(userId: string, phone: string) {
  // self-service signups are always plain customers; staff roles are granted explicitly
  const row: Record<string, unknown> = {
    id: userId,
    auth_user_id: userId,
    phone,
    name: 'کاربر ' + phone.slice(-4),
    role: 'customer',
    wallet_balance: 0,
    data: {},
  }
  const r = await rest('yehja_users', { method: 'POST', body: JSON.stringify(row), headers: { Prefer: 'return=representation' } })
  const rows = r.ok ? await r.json() : []
  if (!r.ok || rows.length !== 1) throw new Error('profile provision failed: ' + r.status)
  return rows[0]
}

// G18 — مدل هویت دوگانه، fail-closed:
//  - JWT معتبر Supabase همیشه اجباری است.
//  - شمارهٔ همراه تأییدشده برای هیچ‌چیز «دانشگاهی» اختیاری نیست؛ اکشن‌های نیازمند به هویت تلفنی
//    (place_order, coupon_check, سبدها، تیکت‌ها، دیدگاه‌ها، profile_update/sync_phone و غیره) برای
//    کاربر ایمیلی با 403 (code PHONE_REQUIRED) رد می‌شوند.
//  - فقط اکشن‌های کاملاً بی‌خطر (مثلاً profile_get با نمای خالی) برای کاربر ایمیلی مجازند.
//  - نقش‌ها هرگز از ایمیل/JWT/نبودن شماره استنتاج نمی‌شوند؛ OWNER نیازمند phone تأییدشدهٔ تطابق‌یافته با OWNER_PHONE است.
//  - هیچ پروفایل خودکار برای کاربر بدون شماره ساخته نمی‌شود (yehja_users.phone اجباری است).
async function authenticate(req: Request, c: Record<string, string>) {
  const token = bearerToken(req)
  const json = (b: unknown, st = 200) => jsonWith(c, b, st)
  if (!token) return { error: json({ error: 'missing token', code: 'UNAUTHORIZED' }, 401) as Response }
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: ANON_KEY, Authorization: `Bearer ${token}` } })
  if (!res.ok) return { error: json({ error: 'invalid token', code: 'UNAUTHORIZED' }, 401) }
  const user = await res.json()
  const phone = normalizePhone(user?.phone) ?? null
  let profile = await findProfile(String(user.id))
  if (!profile && phone) profile = await autoProvision(String(user.id), phone)
  return { user, phone, profile, token, ownerPhoneOk: phone !== null && OWNER_PHONE_NORM !== null && phone === OWNER_PHONE_NORM }
}

const pub = (p: Record<string, unknown>) => ({
  id: p.id,
  phone: p.phone ?? null,
  name: p.name ?? '',
  first_name: p.first_name ?? '',
  last_name: p.last_name ?? '',
  email: p.email ?? '',
  role: p.role ?? 'customer',
  wallet_balance: Number(p.wallet_balance ?? 0),
  is_blocked: !!p.is_blocked,
  province: p.province ?? '',
  city: p.city ?? '',
  address: p.address ?? '',
  postal_code: p.postal_code ?? '',
})

const s = (v: unknown, max: number): string | undefined =>
  typeof v === 'string' ? v.trim().slice(0, max) : undefined

// Normalize Persian and Arabic digits to ASCII.
const FA_D = '۰۱۲۳۴۵۶۷۸۹'
const AR_D = '٠١٢٣٤٥٦٧٨٩'
const toAsciiDigits = (input: string): string =>
  [...input].map((ch) => {
    const fa = FA_D.indexOf(ch)
    if (fa >= 0) return String(fa)
    const ar = AR_D.indexOf(ch)
    if (ar >= 0) return String(ar)
    return ch
  }).join('')

// ---------- Owner hard gate (defense in depth) ----------
// نقش «owner» در yehja_users به‌تنهایی برای عملیات only-owner کافی نیست:
// شمارهٔ تماس احرازشده نیز باید با شمارهٔ پیکربندی‌شده در ENV OWNER_PHONE یکی باشد.
// هیچ شمارهٔ پیش‌فرضی در کد وجود ندارد؛ اگر OWNER_PHONE تنظیم/معتبر نباشد، OWNER_PHONE_NORM
// برابر null می‌ماند و هیچ حسابی (حتی role='owner') واجد شرایط عملیات only-owner نمی‌شود (fail-closed).
const OWNER_PHONE_RAW = (Deno.env.get('OWNER_PHONE') ?? '').trim()
const OWNER_PHONE_NORM = OWNER_PHONE_RAW.length > 0 ? normalizePhone(OWNER_PHONE_RAW) : null

const POSTAL_RE = /^[0-9]{10}$/
// Returns undefined for non-string input, '' to clear, the 10-digit string when valid, null when invalid.
const cleanPostal = (v: unknown): string | null | undefined => {
  if (typeof v !== 'string') return undefined
  const d = toAsciiDigits(v).trim().replace(/-/g, '').replace(/ /g, '')
  if (!d) return ''
  return POSTAL_RE.test(d) ? d : null
}

const isEmail = (e: string): boolean => {
  if (e.length > 254) return false
  const at = e.indexOf('@')
  if (at <= 0 || at !== e.lastIndexOf('@')) return false
  const local = e.slice(0, at)
  const domain = e.slice(at + 1)
  if (!local || !domain) return false
  if (local.includes(' ') || domain.includes(' ')) return false
  const dot = domain.lastIndexOf('.')
  if (dot <= 0 || dot >= domain.length - 2) return false
  for (const label of domain.split('.')) {
    if (!label || label.startsWith('-') || label.endsWith('-')) return false
  }
  return true
}

const handler = async (req: Request): Promise<Response> => {
  // گیتِ اول: Origin ناشناخته — قبل از OPTIONS و قبل از هر مسیر؛ پاسخ ۴۰۳ بدون ACAO.
  // (درخواست بدون Origin — curl/سرور به سرور — از این گیت مستثناست.)
  const requestOrigin = req.headers.get('origin')
  if (!isOriginAllowed(requestOrigin)) {
    return new Response(JSON.stringify({ error: 'forbidden origin', code: 'ORIGIN_NOT_ALLOWED' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json; charset=utf-8', Vary: 'Origin' },
    })
  }
  const cors = corsFor(req)
  const json = (b: unknown, st = 200) => jsonWith(cors, b, st)

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })

  const url = new URL(req.url)
  const action = url.searchParams.get('action') || 'health'
  if (action === 'health') return json({ ok: true, service: 'yehja-admin-api' })

  // Public, read-only storefront facts for the guest assistant. Whitelisted keys only — never secrets.
  if (action === 'store_info' && req.method === 'GET') {
    const [miscRes, setRes] = await Promise.all([
      rest('yehja_misc?key=in.(faqs,shippingMethods)&select=key,data'),
      rest('yehja_settings?id=eq.main&select=data&limit=1'),
    ])
    const miscRows = (miscRes.ok ? await miscRes.json() : []) as { key: string; data: unknown }[]
    const setRows = setRes.ok ? await setRes.json() : []
    const sd = (setRows?.[0]?.data ?? {}) as Record<string, unknown>
    const str = (v: unknown, m: number) => (typeof v === 'string' ? v.slice(0, m) : (typeof v === 'number' ? String(v).slice(0, m) : ''))
    const arr = (k: string, max: number) => { const r = miscRows.find((x) => x.key === k); return Array.isArray(r?.data) ? (r.data as unknown[]).slice(0, max) : [] }
    return json({
      store: {
        storeName: str(sd.storeName, 60), slogan: str(sd.slogan, 120),
        supportMobile: str(sd.supportMobile, 20), supportHoursText: str(sd.supportHoursText, 80),
        email: str(sd.email, 80), phone: str(sd.phone, 20), address: str(sd.address, 200),
        deliveryEstimateText: str(sd.deliveryEstimateText, 120),
        announcementBar: str(sd.announcementBar, 200), announcementEnabled: sd.announcementEnabled !== false,
        freeShippingThreshold: Number(sd.freeShippingThreshold ?? 0) || 0,
        defaultShippingCost: Number(sd.defaultShippingCost ?? 0) || 0,
        analytics: {
          gtmId: str(sd.analyticsGtmId, 40),
          ga4Id: str(sd.analyticsGa4Id, 40),
          metaPixelId: str(sd.analyticsMetaPixelId, 40),
          clarityId: str(sd.analyticsClarityId, 40),
          consentRequired: sd.analyticsConsentRequired !== false,
        },
        faqs: arr('faqs', 40),
        shippingMethods: arr('shippingMethods', 12),
      },
    })
  }

  // دیدگاه‌های تأییدشدهٔ یک محصول — عمومی و فقط خواندنی؛ اطلاعات حساس کاربر برگردانده نمی‌شود
  if (action === 'reviews_list_public' && req.method === 'GET') {
    const pid = cleanStr(url.searchParams.get('productId'), 120)
    if (!pid) return json({ error: 'productId is required' }, 400)
    const r = await rest('yehja_reviews?select=id,rating,data,created_at&product_id=eq.' + encodeURIComponent(pid) + '&status=eq.approved&order=created_at.desc&limit=30')
    const rows = (r.ok ? await r.json() : []) as { id: string; rating: number; data: Record<string, unknown> | null; created_at: string }[]
    const reviews = rows.map((x) => {
      const d = asObj(x.data)
      const photos = Array.isArray(d.photos) ? (d.photos as unknown[]).filter((u): u is string => typeof u === 'string' && u.startsWith(STORAGE_PUBLIC_PREFIX)).slice(0, 4) : []
      return {
        id: x.id,
        rating: Number(x.rating ?? 0) || 0,
        title: String(d.title ?? '').slice(0, 140),
        body: String(d.body ?? d.comment ?? '').slice(0, 2000),
        photos,
        userName: maskDisplayName(String(d.userName ?? '')), // نام ذخیره‌شده هم هرگز خام برنمی‌گردد؛ خالی ⇒ «کاربر یه جا»
        verifiedPurchase: !!d.verifiedPurchase,
        created_at: x.created_at,
      }
    })
    return json({ reviews })
  }

  // اجرای خودکار بازیابی سبد رهاشده — فقط با هدر secret داخلی (فراخوانی از pg_cron)
  if (action === 'abandoned_cart_run' && req.method === 'POST') {
    const cronSecret = await getSecret('ABANDONED_CART_CRON_SECRET')
    if (!cronSecret || req.headers.get('x-cron-secret') !== cronSecret) return json({ error: 'forbidden' }, 403)
    const result = await processAbandonedCarts(null)
    return json({ ok: true, ...result })
  }

  // پرداخت: فهرست عمومی ارائه‌دهندگان برای تسویه (فقط وضعیت‌های امن؛ بدون هیچ secret)
  if (action === 'payment_providers_public' && req.method === 'GET') {
    const providers = []
    for (const def of SERVICE_PROVIDERS.filter((d) => d.kind === 'online_payment' || d.kind === 'installment')) {
      const loaded = PAYMENT_PROVIDER_KEYS.includes(def.providerId) ? await loadProviderConfig(def.providerId).catch(() => null) : null
      if (!loaded) {
        providers.push({ providerId: def.providerId, titleFa: def.titleFa, kind: def.kind, implemented: false, contractStatus: 'blocked', customerAvailable: false })
        continue
      }
      const view = await buildServiceView(loaded.row, def)
      providers.push({
        providerId: def.providerId, titleFa: def.titleFa, kind: def.kind,
        implemented: true, contractStatus: view.contractStatus, customerAvailable: view.customerAvailable,
      })
    }
    return json({ ok: true, providers })
  }
  // پرداخت: callback عمومی ارائه‌دهنده (فقط hint مرورگری؛ نهایی‌سازی فقط با Verify سروربه‌سرور)
  if (action === 'payment_callback' && (req.method === 'GET' || req.method === 'POST')) {
    return handlePaymentCallback(req)
  }

  let authRes: { error?: Response; user?: { id: string }; phone?: string | null; profile?: Record<string, unknown> | null; token?: string; ownerPhoneOk?: boolean }
  try {
    authRes = await authenticate(req, cors)
  } catch (err) {
    console.error('authenticate failed', err)
    return json({ error: 'auth failed' }, 500)
  }
  if (authRes.error) return authRes.error
  const authCtx = authRes as { user: { id: string }; phone: string | null; profile: Record<string, unknown> | null; token: string; ownerPhoneOk?: boolean }
  const { user, phone, profile, token } = authCtx
  const phoneVerified = isCanonicalPhone(phone)
  const blocked = !!profile?.is_blocked
  // خطای متمایز برای «نبود شمارهٔ تأییدشده» — مستقل از 401 (توکن نیست/نامعتبر) و 403 (نقش ناکافی)
  const phoneRequired = () => json({ error: 'این عملیات نیازمند شمارهٔ همراه تأییدشدهٔ متصل به حساب است.', code: 'PHONE_REQUIRED' }, 403)
  // G18: فهرست نام‌های اکشن‌های مدیریتی — فقط این‌ها برای کاربر غیر Staff با 403 رد می‌شوند؛
  // اکشن ناشناخته در انتهای زنجیره با 404 برگردانده می‌شود (بدون اینکه هیچ مدیریتی برایش باز شود).
  const MANAGEMENT_ACTION_NAMES = new Set([
    'misc_get', 'misc_set', 'settings_get', 'settings_patch',
    'sms_logs_list', 'security_events_list',
    'email_status', 'email_send', 'email_broadcast', 'email_broadcast_count', 'email_logs_list',
    'categories_list', 'category_save', 'category_toggle',
    'coupons_list', 'coupon_save', 'coupon_toggle', 'coupon_delete',
    'reviews_list', 'review_set_status', 'review_delete',
    'audit_logs_list', 'carts_abandoned_list', 'cart_remind',
    'stats', 'orders', 'update_order', 'update_order_data',
    'products', 'update_product', 'product_save', 'product_delete',
    'team_list', 'team_create', 'team_update', 'team_set_blocked', 'team_set_role', 'team_reset_password', 'team_update_permissions',
    'secrets_list', 'secrets_update', 'secrets_clear',
    'services_list', 'service_patch', 'service_verify',
    'payment_transactions_list', 'payment_reconciliation_list', 'payment_refund_create', 'payment_refund_status', 'payment_refund_recover', 'payment_cancel', 'payment_deliver', 'service_test_ticket',
    'conversion_funnel', 'tickets_list', 'ticket_admin_reply', 'ticket_admin_close', 'assistant_plan',
  ])
  // G18: همهٔ اکشن‌هایی که به هویت تلفنی یا پروفایل خودش (ساخته‌شده با phone) وابسته‌اند؛ برای کاربر ایمیلی fail-closed.
  // profile_get عمداً خارج از این‌هاست: نمای { profile: null, phoneVerified: false } را برمی‌گرداند (بدون فاش‌کردن هیچ داده‌ای از سایرین).
  const PHONE_REQUIRED_ACTIONS = new Set([
    'email_welcome', 'email_order_received',
    'review_photo_upload', 'review_submit',
    'ticket_create', 'tickets_my', 'ticket_reply', 'ticket_close',
    'cart_sync', 'cart_clear', 'cart_my',
    'profile_update', 'profile_sync_phone',
    'my_orders', 'place_order', 'coupon_check', 'payment_create', 'payment_status_my',
  ])
  if (PHONE_REQUIRED_ACTIONS.has(action) && (!phoneVerified || !profile)) return phoneRequired()
  // G18: کاربر احرازشدهٔ بدون پروفایل (ایمیلیِ بدون self-service) — سطح دسترسی او همین‌جا تمام می‌شود:
  // profile_get ⇒ نمای خالیِ ۲۰۰ (امن)؛ اکشن مدیریتی ⇒ ۴۰۳ FORBIDDEN_ROLE؛ هر چیز دیگر (شامل ناشناخته) ⇒ ۴۰۴.
  // هر سه fail-closed؛ هرگز ۵۰۰.
  if (!profile) {
    if (action === 'profile_get' && req.method === 'GET') return json({ profile: null, phoneVerified })
    return MANAGEMENT_ACTION_NAMES.has(action)
      ? json({ error: 'forbidden', code: 'FORBIDDEN_ROLE' }, 403)
      : json({ error: 'unknown action' }, 404)
  }

  try {
    // ---------------- خودکار: خوشامدگویی و تأیید ثبت سفارش (هر کاربر واردشده؛ idempotent) ----------------
    if (action === 'email_welcome' && req.method === 'POST') {
      const sRes = await rest('yehja_settings?id=eq.main&select=data&limit=1')
      const sRows = sRes.ok ? await sRes.json() : []
      if (sRows?.[0]?.data?.welcomeEmailNotifications === false) return json({ sent: false, reason: 'disabled' })
      const email = String(profile.email ?? '').trim().toLowerCase()
      if (!EMAIL_RE.test(email) || email.endsWith('@otp.yehja.ir')) return json({ sent: false, reason: 'no_email' })
      const lRes = await rest(`yehja_email_logs?select=id&to_addr=eq.${encodeURIComponent(email)}&event=eq.welcome&limit=1`)
      const lRows = lRes.ok ? await lRes.json() : []
      if (lRows.length > 0) return json({ sent: false, reason: 'already' })
      const nm = String(profile.first_name || profile.name || 'دوست عزیز').slice(0, 80)
      const tpl = WELCOME_EMAIL(nm)
      const html = emailShell(tpl.subject, tpl.body)
      const r = await sendResend([email], tpl.subject, html)
      await logEmail(email, tpl.subject, 'welcome', r.ok ? 'sent' : 'failed', r.ok ? null : r.error)
      if (!r.ok) return json({ sent: false, reason: 'send_failed', error: r.error ?? null })
      return json({ sent: true })
    }
    if (action === 'email_order_received' && req.method === 'POST') {
      const body = await req.json().catch(() => ({} as Record<string, unknown>))
      const oid = s(body?.id, 64)
      if (!oid) return json({ error: 'id required' }, 400)
      const sRes = await rest('yehja_settings?id=eq.main&select=data&limit=1')
      const sRows = sRes.ok ? await sRes.json() : []
      if (sRows?.[0]?.data?.orderEmailNotifications === false) return json({ sent: false, reason: 'disabled' })
      const oRes = await rest(`yehja_orders?select=id,order_number,user_id&id=eq.${encodeURIComponent(oid)}&limit=1`)
      const oRows = oRes.ok ? await oRes.json() : []
      const order = oRows?.[0]
      if (!order) return json({ sent: false, reason: 'not_found' })
      const role = String(profile.role ?? 'customer')
      const staff = (role === 'owner' && !!authCtx.ownerPhoneOk) || role === 'admin'
      if (!staff && String(order.user_id) !== String(profile.id)) return json({ error: 'forbidden' }, 403)
      let email: string | null = null
      if (order.user_id) {
        const uRes = await rest(`yehja_users?select=email&id=eq.${encodeURIComponent(String(order.user_id))}&limit=1`)
        const uRows = uRes.ok ? await uRes.json() : []
        email = uRows?.[0]?.email ?? null
      }
      const oe = String(email ?? '').trim().toLowerCase()
      const orderNumber = String(order.order_number ?? order.id)
      const ev = 'order_received:' + orderNumber
      if (!EMAIL_RE.test(oe) || oe.endsWith('@otp.yehja.ir')) { await logEmail(oe || '(none)', '', ev, 'skipped_no_recipient'); return json({ sent: false, reason: 'no_email' }) }
      const lRes = await rest(`yehja_email_logs?select=id&to_addr=eq.${encodeURIComponent(oe)}&event=eq.${encodeURIComponent(ev)}&limit=1`)
      const lRows = lRes.ok ? await lRes.json() : []
      if (lRows.length > 0) return json({ sent: false, reason: 'already' })
      const subject = `سفارش ${orderNumber} دریافت شد`
      const bodyHtml =
        '<p>سفارش شما با شمارهٔ <b>' + esc(orderNumber) + '</b> با موفقیت ثبت شد و در صف پردازش قرار گرفت. منتظر پیامک «آماده‌سازی» باشید.</p>'
        + '<p>جزئیات و پیگیری سفارش: حساب من ← سفارش‌های من. پرداخت هنگام تحویل انجام می‌شود.</p>'
        + '<p>سؤالی دارید؟ ۰۹۹۲۴۹۶۵۲۰۵ — support@yehja.ir (شنبه تا پنجشنبه، تایم اداری)</p>'
      const html = emailShell(subject, bodyHtml)
      const r = await sendResend([oe], subject, html)
      await logEmail(oe, subject, ev, r.ok ? 'sent' : 'failed', r.ok ? null : r.error)
      if (!r.ok) return json({ sent: false, reason: 'send_failed', error: r.error ?? null })
      return json({ sent: true })
    }

    // ---------------- self-service: ثبت دیدگاه و آپلود عکس (هر کاربر واردشده) ----------------
    if (action === 'review_photo_upload' && req.method === 'POST') {
      if (blocked) return json({ error: 'blocked', code: 'FORBIDDEN' }, 403)
      const body = await req.json().catch(() => ({} as Record<string, unknown>))
      const dataUrl = typeof body?.dataUrl === 'string' ? body.dataUrl : ''
      const match = dataUrl.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/)
      if (!match) return json({ error: 'فرمت تصویر پشتیبانی نمی‌شود (jpeg/png/webp).' }, 400)
      const ext = match[1] === 'jpeg' ? 'jpg' : match[1]
      let bytes: Uint8Array
      try { bytes = Uint8Array.from(atob(match[2]), (ch) => ch.charCodeAt(0)) } catch { return json({ error: 'دادهٔ تصویر نامعتبر است.' }, 400) }
      if (bytes.byteLength === 0 || bytes.byteLength > 2_000_000) return json({ error: 'حجم تصویر حداکثر ۲ مگابایت است.' }, 400)
      const key = 'rev-' + crypto.randomUUID() + '.' + ext
      const up = await fetch(`${SUPABASE_URL}/storage/v1/object/review-photos/${key}`, {
        method: 'POST',
        headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'image/' + match[1], 'x-upsert': 'false' },
        body: bytes.buffer as ArrayBuffer,
      })
      if (!up.ok) { console.error('review photo upload failed', up.status, await up.text().catch(() => '')); return json({ error: 'بارگذاری تصویر ناموفق بود.' }, 502) }
      return json({ url: STORAGE_PUBLIC_PREFIX + key })
    }
    if (action === 'review_submit' && req.method === 'POST') {
      if (blocked) return json({ error: 'blocked', code: 'FORBIDDEN' }, 403)
      const body = await req.json().catch(() => ({} as Record<string, unknown>))
      const productId = cleanStr(body?.productId, 120)
      if (!productId) return json({ error: 'productId required' }, 400)
      const rating = Math.floor(Number(body?.rating))
      if (!Number.isFinite(rating) || rating < 1 || rating > 5) return json({ error: 'امتیاز باید بین ۱ تا ۵ باشد.' }, 400)
      const title = cleanStr(body?.title, 140)
      const reviewBody = cleanStr(body?.body, 2000)
      if (!title || !reviewBody) return json({ error: 'عنوان و متن دیدگاه الزامی است.' }, 400)
      const photos = Array.isArray(body?.photos) ? (body.photos as unknown[]).filter((u): u is string => typeof u === 'string' && u.startsWith(STORAGE_PUBLIC_PREFIX)).slice(0, 4) : []
      const pRes = await rest('yehja_products?select=id&id=eq.' + encodeURIComponent(productId) + '&limit=1')
      const pRows = pRes.ok ? await pRes.json() : []
      if (pRows.length !== 1) return json({ error: 'این محصول پیدا نشد.' }, 404)
      // راستی‌آزمایی خرید: فقط «تحویل قطعی» (status=delivered) و فقط سفارش‌های متعلق به «همین user_id».
      // شماره تلفن اثبات مالکیت سفارش نیست و هیچ fallback به phone وجود ندارد؛
      // سفارش pending / processing / shipped / cancelled / refunded خرید تأییدشده نیست.
      let verifiedPurchase = false
      try {
        const oRes = await rest('yehja_orders?select=data&user_id=eq.' + encodeURIComponent(String(profile.id)) + '&status=eq.delivered&order=created_at.desc&limit=50')
        const orders = (oRes.ok ? await oRes.json() : []) as { data: Record<string, unknown> | null }[]
        verifiedPurchase = orders.some((o) => Array.isArray(o?.data?.items) && (o.data!.items as Record<string, unknown>[]).some((it) => String(it?.id ?? '') === productId || String(it?.productId ?? '') === productId))
      } catch (e) { console.error('verified purchase check failed', e) }
      const displayName = maskDisplayName(String(profile.first_name || profile.last_name ? (String(profile.first_name ?? '') + ' ' + String(profile.last_name ?? '')).trim() : String(profile.name ?? '')))
      const row = {
        id: 'rev-' + crypto.randomUUID().slice(0, 10),
        product_id: productId,
        status: 'pending',
        rating,
        data: { title, body: reviewBody, photos, verifiedPurchase, userName: displayName, userId: String(profile.id) },
        created_at: new Date().toISOString(),
      }
      const iRes = await rest('yehja_reviews', { method: 'POST', body: JSON.stringify(row), headers: { Prefer: 'return=minimal' } })
      if (!iRes.ok) throw new Error('review insert failed: ' + iRes.status)
      await audit(profile, 'review_submit', productId, { rating, photos: photos.length, verifiedPurchase })
      return json({ ok: true })
    }

    // ---------------- پشتیبانی: تیکت‌های کاربر (ثبت/خواندن/پاسخ/بستن — احرازشده) ----------------
    const ticketRowToPublic = (r: { id: string; ticket_number?: string | null; user_id?: string | null; subject?: string | null; body?: string | null; status?: string | null; created_at?: string | null; updated_at?: string | null; data?: unknown }) => {
      const d = asObj(r.data) ?? {}
      const replies = Array.isArray(d.replies) ? (d.replies as unknown[]).map((x) => {
        const o = asObj(x) ?? {}
        return {
          from: o.from === 'admin' ? 'admin' as const : 'user' as const,
          body: String(o.body ?? '').slice(0, 5000),
          at: Number(o.at ?? 0) || 0,
        }
      }) : []
      const status = ['open', 'answered', 'closed'].includes(String(r.status)) ? String(r.status) as 'open' | 'answered' | 'closed' : 'open'
      return {
        id: String(r.id),
        ticketNumber: String(r.ticket_number ?? ''),
        userId: String(r.user_id ?? ''),
        userName: String(d.userName ?? '').slice(0, 60),
        subject: String(r.subject ?? '').slice(0, 200),
        body: String(r.body ?? '').slice(0, 5000),
        status,
        createdAt: Date.parse(String(r.created_at ?? '')) || Date.now(),
        updatedAt: Date.parse(String(r.updated_at ?? '')) || Date.now(),
        replies,
      }
    }
    if (action === 'ticket_create' && req.method === 'POST') {
      if (blocked) return json({ error: 'blocked', code: 'FORBIDDEN' }, 403)
      const body = await req.json().catch(() => ({} as Record<string, unknown>))
      const subject = cleanStr(body?.subject, 200)
      const tBody = cleanStr(body?.body, 5000)
      if (!subject || subject.trim().length < 3 || !tBody || tBody.trim().length < 3) {
        return json({ error: 'موضوع و متن تیکت باید حداقل ۳ کاراکتر باشند.' }, 400)
      }
      const displayName = maskDisplayName(String(profile.first_name || profile.last_name ? (String(profile.first_name ?? '') + ' ' + String(profile.last_name ?? '')).trim() : String(profile.name ?? '')))
      for (let attempt = 0; attempt < 3; attempt++) {
        const ticketNumber = 'TK-' + String(Math.floor(100000 + Math.random() * 900000))
        const row = {
          id: 'tk-' + crypto.randomUUID().replace(/-/g, '').slice(0, 12),
          ticket_number: ticketNumber,
          user_id: String(profile.id),
          subject, body: tBody, status: 'open',
          data: { userName: displayName, replies: [] },
        }
        const iRes = await rest('yehja_tickets', { method: 'POST', body: JSON.stringify(row), headers: { Prefer: 'return=representation' } })
        if (iRes.ok) {
          const rows = await iRes.json().catch(() => [])
          const saved = Array.isArray(rows) && rows[0] ? rows[0] : { ...row, created_at: new Date().toISOString(), updated_at: new Date().toISOString() }
          await audit(profile, 'ticket_create', row.id, { ticketNumber })
          return json({ ticket: ticketRowToPublic(saved) }, 201)
        }
        const raw = await iRes.text().catch(() => '')
        const isDup = raw.includes('ticket_number') || raw.includes('duplicate') || raw.includes('23505')
        console.error('ticket insert failed', iRes.status, raw.slice(0, 200))
        if (!isDup) return json({ error: 'ثبت تیکت با خطا روبه‌رو شد؛ دوباره تلاش کنید.' }, 500)
      }
      return json({ error: 'ثبت تیکت با خطا روبه‌رو شد؛ دوباره تلاش کنید.' }, 500)
    }
    if (action === 'tickets_my' && req.method === 'GET') {
      const r = await rest('yehja_tickets?select=id,ticket_number,user_id,subject,body,status,created_at,updated_at,data&user_id=eq.' + encodeURIComponent(String(profile.id)) + '&order=created_at.desc&limit=50')
      if (!r.ok) throw new Error('rest failure: ' + r.status)
      const rows = await r.json()
      return json({ tickets: (Array.isArray(rows) ? rows : []).map(ticketRowToPublic) })
    }
    if (action === 'ticket_reply' && req.method === 'POST') {
      if (blocked) return json({ error: 'blocked', code: 'FORBIDDEN' }, 403)
      const body = await req.json().catch(() => ({} as Record<string, unknown>))
      const id = cleanStr(body?.id, 120)
      const tBody = cleanStr(body?.body, 5000)
      if (!id || !tBody || tBody.trim().length < 1) return json({ error: 'شناسه و متن پاسخ الزامی است.' }, 400)
      const clientRef = (() => { const r = cleanStr(body?.clientRef, 64); return r && /^[A-Za-z0-9_-]{1,64}$/.test(r) ? r : null })()
      // ---------- AUDIT-03: append اتمیک داخل RPC (قفل ردیف + مالکیت + closed-guard + idempotency) ----------
      const rpcRes = await rest('rpc/yehja_ticket_append_reply', { method: 'POST', body: JSON.stringify({ p_ticket_id: id, p_body: tBody, p_actor_user_id: String(profile.id), p_is_admin: false, p_client_ref: clientRef }) })
      if (!rpcRes.ok) {
        const raw = await rpcRes.text().catch(() => '')
        let code = ''
        try { code = String((JSON.parse(raw) as Record<string, unknown>)?.code ?? '') } catch { /* خام */ }
        if (code === 'P0020' || code === 'P0021') return json({ error: 'تیکت پیدا نشد.' }, 404) // عدم افشای وجود تیکت دیگران
        if (code === 'P0022') return json({ error: 'این تیکت بسته شده است و پاسخ‌دادن ممکن نیست.' }, 409)
        if (code === 'P0023' || code === '22023') return json({ error: 'پاسخ ثبت نشد؛ لطفاً دوباره تلاش کنید.' }, 409)
        console.error('ticket_reply rpc failed', rpcRes.status)
        return json({ error: 'پاسخ ثبت نشد؛ دوباره تلاش کنید.' }, 500)
      }
      const out = await rpcRes.json().catch(() => null) as { deduplicated?: boolean } | null
      await audit(profile, 'ticket_reply', id)
      return json({ ok: true, deduplicated: out?.deduplicated === true ? true : undefined })
    }
    if (action === 'ticket_close' && req.method === 'POST') {
      if (blocked) return json({ error: 'blocked', code: 'FORBIDDEN' }, 403)
      const body = await req.json().catch(() => ({} as Record<string, unknown>))
      const id = cleanStr(body?.id, 120)
      if (!id) return json({ error: 'id required' }, 400)
      const res = await rest('yehja_tickets?id=eq.' + encodeURIComponent(id) + '&user_id=eq.' + encodeURIComponent(String(profile.id)) + '&status=neq.closed', {
        method: 'PATCH',
        body: JSON.stringify({ status: 'closed', updated_at: new Date().toISOString() }),
        headers: { Prefer: 'return=representation' },
      })
      if (!res.ok) throw new Error('ticket close failed: ' + res.status)
      const updated = await res.json().catch(() => [])
      if (!Array.isArray(updated) || updated.length !== 1) {
        // یا وجود ندارد یا قبلاً بسته شده — ایندو بی‌خطرند؛ تمایز با یک خواندن ساده
        const chk = await rest('yehja_tickets?select=id,status&id=eq.' + encodeURIComponent(id) + '&user_id=eq.' + encodeURIComponent(String(profile.id)) + '&limit=1')
        const cRows = chk.ok ? await chk.json().catch(() => []) : []
        if (Array.isArray(cRows) && cRows.length === 1) return json({ ok: true, noop: true })
        return json({ error: 'تیکت پیدا نشد.' }, 404)
      }
      await audit(profile, 'ticket_close', id)
      return json({ ok: true })
    }

    // ---------------- self-service: سبد رهاشده (همگام‌سازی/بازیابی) ----------------
    if (action === 'cart_sync' && req.method === 'POST') {
      if (blocked) return json({ error: 'blocked', code: 'FORBIDDEN' }, 403)
      const body = await req.json().catch(() => ({} as Record<string, unknown>))
      const rawItems = Array.isArray(body?.items) ? (body.items as unknown[]) : []
      const qtyById = new Map<string, number>()
      for (const raw of rawItems) {
        const it = asObj(raw)
        const id = cleanStr(it.id, 120)
        const qty = Math.floor(Number(it.qty))
        if (!id || !Number.isFinite(qty) || qty < 1 || qty > 99) continue
        qtyById.set(id, (qtyById.get(id) ?? 0) + qty)
      }
      if (qtyById.size === 0) {
        await rest('yehja_abandoned_carts?user_id=eq.' + encodeURIComponent(String(profile.id)), { method: 'DELETE' }).catch(() => undefined)
        return json({ ok: true, cleared: true })
      }
      const ids = [...qtyById.keys()]
      const pRes = await rest('yehja_products?select=id,title,price,data&id=in.(' + ids.map(encodeURIComponent).join(',') + ')')
      const pRows = (pRes.ok ? await pRes.json() : []) as { id: string; title: string; price: number; data: Record<string, unknown> | null }[]
      const byId = new Map(pRows.map((r) => [r.id, r]))
      let subtotal = 0
      const items: { id: string; title: string; qty: number; unitPrice: number }[] = []
      for (const [id, qty] of qtyById) {
        const p = byId.get(id)
        if (!p) continue
        const d = asObj(p.data)
        const sale = Number(d?.salePrice)
        const priceN = Math.max(0, Math.round(Number(p.price) || 0))
        const unit = Number.isFinite(sale) && sale > 0 && sale < priceN ? Math.round(sale) : priceN
        subtotal += unit * qty
        items.push({ id, title: String(p.title).slice(0, 180), qty, unitPrice: unit })
      }
      const itemCount = items.reduce((a, b) => a + b.qty, 0)
      const fingerprint = items.map((i) => i.id + ':' + i.qty).join(',')
      const exRes = await rest('yehja_abandoned_carts?select=items,notify_count&user_id=eq.' + encodeURIComponent(String(profile.id)) + '&limit=1')
      const exRows = exRes.ok ? await exRes.json() : []
      const existing = exRows?.[0] as { items?: { id?: unknown; qty?: unknown }[] } | undefined
      const exFingerprint = Array.isArray(existing?.items) ? (existing!.items as { id?: unknown; qty?: unknown }[]).map((i) => String(i?.id ?? '') + ':' + Math.max(1, Math.floor(Number(i?.qty) || 1))).join(',') : null
      const changed = exFingerprint !== fingerprint
      const nowIso = new Date().toISOString()
      if (existing) {
        const patch: Record<string, unknown> = { items, item_count: itemCount, subtotal, status: 'active', last_seen_at: nowIso, updated_at: nowIso }
        if (changed) { patch.notify_count = 0; patch.notified_at = null; patch.coupon_code = null }
        const up = await rest('yehja_abandoned_carts?user_id=eq.' + encodeURIComponent(String(profile.id)), {
          method: 'PATCH', body: JSON.stringify(patch), headers: { Prefer: 'return=minimal' },
        })
        if (!up.ok) throw new Error('cart sync failed: ' + up.status)
        return json({ ok: true })
      }
      const row = {
        id: 'cart-' + crypto.randomUUID().slice(0, 10),
        user_id: String(profile.id),
        phone: phone ?? '',
        email: typeof profile?.email === 'string' ? profile.email : null,
        name: String(profile.name ?? '').slice(0, 120),
        items,
        item_count: itemCount,
        subtotal,
        status: 'active',
        last_seen_at: nowIso,
        notify_count: 0,
        notified_at: null,
        coupon_code: null,
        created_at: nowIso,
        updated_at: nowIso,
      }
      const up = await rest('yehja_abandoned_carts', { method: 'POST', body: JSON.stringify(row), headers: { Prefer: 'return=minimal' } })
      if (!up.ok) throw new Error('cart sync failed: ' + up.status)
      return json({ ok: true })
    }
    if (action === 'cart_clear' && req.method === 'POST') {
      await rest('yehja_abandoned_carts?user_id=eq.' + encodeURIComponent(String(profile.id)), { method: 'DELETE' }).catch(() => undefined)
      return json({ ok: true })
    }
    if (action === 'cart_my' && req.method === 'GET') {
      const r = await rest('yehja_abandoned_carts?select=items&user_id=eq.' + encodeURIComponent(String(profile.id)) + '&limit=1')
      const rows = (r.ok ? await r.json() : []) as { items: { id?: unknown; qty?: unknown }[] | null }[]
      const raw = Array.isArray(rows?.[0]?.items) ? rows[0].items! : []
      const items = raw.map((it) => ({ id: String(it?.id ?? ''), qty: Math.max(1, Math.floor(Number(it?.qty) || 1)) })).filter((x) => x.id).slice(0, 30)
      return json({ items })
    }

    // ---------------- self-service profile (any signed-in user) ----------------
    if (action === 'profile_get' && req.method === 'GET') {
      // کاربر ایمیلیِ بدون پروفایل: نمای صریحِ خالی؛ هیچ داده‌ای از حساب خودش یا دیگران افشا نمی‌شود و پروفایلی ساخته نمی‌شود
      if (!profile) return json({ profile: null, phoneVerified })
      if (blocked) return json({ error: 'blocked', code: 'FORBIDDEN' }, 403)
      return json({ profile: pub(profile) })
    }

    if (action === 'profile_update' && req.method === 'POST') {
      if (blocked) return json({ error: 'blocked', code: 'FORBIDDEN' }, 403)
      const body = await req.json().catch(() => ({}))
      const patch: Record<string, unknown> = {}
      const f = s(body?.first_name, 80)
      const l = s(body?.last_name, 80)
      const prov = s(body?.province, 80)
      const city = s(body?.city, 80)
      const addr = s(body?.address, 500)
      if (f !== undefined) patch.first_name = f
      if (l !== undefined) patch.last_name = l
      if (prov !== undefined) patch.province = prov
      if (city !== undefined) patch.city = city
      if (addr !== undefined) patch.address = addr
      if (f !== undefined || l !== undefined) {
        const nf = f ?? String(profile.first_name ?? '')
        const nl = l ?? String(profile.last_name ?? '')
        const full = `${nf} ${nl}`.trim()
        if (full) patch.name = full
      }
      if (body?.email !== undefined) {
        const e = typeof body.email === 'string' ? body.email.trim() : ''
        if (!e) patch.email = null
        else if (!isEmail(e)) return json({ error: 'ایمیل معتبر نیست.' }, 400)
        else patch.email = e
      }
      if (body?.postal_code !== undefined) {
        const p = cleanPostal(body.postal_code)
        if (p === null) return json({ error: 'کدپستی باید ۱۰ رقم باشد.' }, 400)
        patch.postal_code = p ? p : null
      }
      if (Object.keys(patch).length === 0) return json({ error: 'چیزی برای ذخیره نیست.' }, 400)
      const res = await rest(`yehja_users?auth_user_id=eq.${user.id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
        headers: { Prefer: 'return=representation' },
      })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('profile update failed: ' + res.status)
      return json({ profile: pub(rows[0]) })
    }

    if (action === 'profile_sync_phone' && req.method === 'POST') {
      if (blocked) return json({ error: 'blocked', code: 'FORBIDDEN' }, 403)
      // Re-read the live auth user (DB lookup, not JWT claims) — accurate right after a phone change.
      const rfresh = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: ANON_KEY, Authorization: `Bearer ${token}` } })
      const fresh = rfresh.ok ? await rfresh.json() : null
      const freshPhone = normalizePhone(fresh?.phone)
      if (!freshPhone) return json({ error: 'شمارهٔ جدید در حساب Auth ثبت نشد.' }, 400)
      if (freshPhone === profile.phone) return json({ ok: true, phone: freshPhone, profile: pub(profile) })
      const upd = await rest(`yehja_users?auth_user_id=eq.${user.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ phone: freshPhone }),
        headers: { Prefer: 'return=representation' },
      })
      const updRows = upd.ok ? await upd.json() : []
      if (!upd.ok || updRows.length !== 1) return json({ error: 'sync failed' }, 500)
      return json({ ok: true, phone: freshPhone, profile: pub(updRows[0]) })
    }

    // ---------------- self-service: own order tracking (فقط با user_idِ خودِ سشن) ----------------
    // شماره تلفن اثبات مالکیت سفارش نیست؛ سفارش‌های قدیمی بدون user_id هرگز از این مسیر برنمی‌گردند.
    if (action === 'my_orders' && req.method === 'GET') {
      if (blocked) return json({ error: 'blocked', code: 'FORBIDDEN' }, 403)
      const res = await rest('yehja_orders?select=id,order_number,total_amount,status,payment_status,created_at,data&user_id=eq.' + encodeURIComponent(String(profile.id)) + '&order=created_at.desc&limit=5')
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      const rows = (await res.json()) as { id: string; order_number: string | null; total_amount: number | null; status: string | null; payment_status: string | null; created_at: string; data: Record<string, unknown> | null }[]
      const orders = rows.map((o) => ({
        id: o.id,
        order_number: o.order_number ?? '',
        total_amount: Number(o.total_amount ?? 0),
        status: o.status ?? 'pending',
        payment_status: o.payment_status ?? 'pending',
        created_at: o.created_at,
        items: (Array.isArray(o?.data?.items) ? (o.data!.items as unknown[]) : []).slice(0, 20).map((it) => {
          const r = it as Record<string, unknown>
          return { title: String(r?.title ?? '').slice(0, 120), qty: Number(r?.qty ?? 1) || 1 }
        }),
      }))
      return json({ orders })
    }

    // ---------------- self-service: place order (server-validated price/stock/coupon) ----------------
    if (action === 'place_order' && req.method === 'POST') {
      if (blocked) return json({ error: 'blocked', code: 'FORBIDDEN' }, 403)
      const body = await req.json().catch(() => ({} as Record<string, unknown>))
      // idempotency الزامی است: کلید معتبر و احرازشده؛ هیچ مسیر ثبتی بدون کلید باقی نمی‌ماند
      const rawIdem = typeof body?.idempotencyKey === 'string' ? body.idempotencyKey.trim() : ''
      if (rawIdem.length === 0) return json({ error: 'کلید idempotency الزامی است.', code: 'INVALID_IDEMPOTENCY_KEY' }, 400)
      if (rawIdem.length > 80) return json({ error: 'کلید idempotency بیش از حد طولانی است.', code: 'INVALID_IDEMPOTENCY_KEY' }, 400)
      const IDEMPOTENCY_KEY_RE = /^[A-Za-z0-9][A-Za-z0-9_:.-]{7,79}$/
      if (!IDEMPOTENCY_KEY_RE.test(rawIdem)) return json({ error: 'فرمت کلید idempotency نامعتبر است.', code: 'INVALID_IDEMPOTENCY_KEY' }, 400)
      const idem = rawIdem
      const addressLine = cleanStr(body?.addressLine, 500)
      if (!addressLine || addressLine.length < 5) return json({ error: 'نشانی تحویل الزامی است.', code: 'INVALID_ORDER_REQUEST' }, 400)
      const note = cleanStr(body?.note, 500) ?? ''
      const shippingMethodId = cleanStr(body?.shippingMethodId, 80) ?? ''
      const couponCode = cleanStr(body?.couponCode, 32)?.toUpperCase() ?? ''
      const rawItems = Array.isArray(body?.items) ? body.items as unknown[] : []
      if (rawItems.length === 0 || rawItems.length > 30) return json({ error: 'سبد خرید خالی است.', code: 'INVALID_ORDER_REQUEST' }, 400)
      // ادغام آیتم‌های تکراری و اعتبارسنجی اولیه؛ قیمت/موجودی/تخفیف/ارسال فقط داخل تراکنش قطعی می‌شود
      const qtyById = new Map<string, number>()
      for (const raw of rawItems) {
        const it = asObj(raw)
        const id = cleanStr(it.id, 120)
        const qty = typeof it.qty === 'number' ? it.qty : NaN
        if (!id || !Number.isFinite(qty) || !Number.isInteger(qty) || qty < 1 || qty > 99) return json({ error: 'آیتم نامعتبر در سبد خرید.', code: 'INVALID_ORDER_REQUEST' }, 400)
        const merged = (qtyById.get(id) ?? 0) + qty
        if (merged > 99) return json({ error: 'تعداد کل یک قلم بیش از حد مجاز است.', code: 'INVALID_ORDER_REQUEST' }, 400) // سقف مجموع بعد از ادغام — قرارداد ۱ تا ۹۹
        qtyById.set(id, merged)
      }
      const newTracking = () => 't-' + crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      // canonicalِ همین payload — کمی قبل از هر RPC ساخته و تا پایان همین درخواست ثابت می‌ماند
      const currentPayload = canonicalPayload({ items: [...qtyById].map(([id, qty]) => ({ id, qty })), addressLine, note, shippingMethodId, couponCode })
      if (currentPayload === null) {
        const t = newTracking()
        console.error('place_order canonical build failed', t)
        return json({ error: 'بررسی محتوای سفارش ممکن نشد؛ هیچ سفارشی ثبت نشد. (کد پیگیری: ' + t + ')', code: 'ORDER_PRECHECK_FAILED', tracking: t }, 500)
      }
      const mismatchResponse = (tracking: string, status = 409) =>
        json({ error: 'این کلید قبلاً با محتوای متفاوت ثبت شده است؛ سفارش تکراری ساخته نمی‌شود. (کد پیگیری: ' + tracking + ')', code: 'IDEMPOTENCY_KEY_PAYLOAD_MISMATCH', tracking }, status)
      const reportMismatch = async (existingId: string) => {
        const t = newTracking()
        console.error('idempotency key payload mismatch', t, idem, 'existing order', existingId)
        try { await rest('yehja_security_events', { method: 'POST', body: JSON.stringify({ id: 'sec-' + crypto.randomUUID().slice(0, 8), event_type: 'order_idem_key_payload_mismatch', severity: 'high', details: 'account ' + String(profile?.id ?? '') + ' reused key ' + idem + ' with a different payload; existing order ' + existingId + '; tracking=' + t }), headers: { Prefer: 'return=minimal' } }) } catch (_) { /* best effort */ }
        await audit(profile, 'order_idem_key_payload_mismatch', existingId, { tracking: t, idempotencyKey: idem })
        return t
      }
      // ---------- پیش‌بررسی idempotency: همان کلید با محتوای متفاوت ⇒ ۴۰۹؛ یکسان ⇒ همان سفارش بدون RPC ----------
      const preCheckRes = await rest('yehja_orders?select=id,order_number,total_amount,status,payment_status,created_at,data&user_id=eq.' + encodeURIComponent(String(profile.id)) + '&data->>idempotencyKey=eq.' + encodeURIComponent(idem) + '&limit=1')
      if (!preCheckRes.ok) {
        const t = newTracking()
        console.error('place_order idempotency pre-check failed', t, preCheckRes.status)
        return json({ error: 'بررسی امنِ کلید ثبت سفارش ممکن نشد؛ هیچ سفارشی ثبت نشد. دوباره تلاش کنید. (کد پیگیری: ' + t + ')', code: 'ORDER_PRECHECK_FAILED', tracking: t }, 500)
      }
      const preCheckRows = await preCheckRes.json().catch(() => null)
      if (Array.isArray(preCheckRows) && preCheckRows.length >= 1) {
        const existing = preCheckRows[0] as { id: string; order_number?: string | null; total_amount?: number | null; status?: string | null; payment_status?: string | null; created_at?: string | null; data?: unknown }
        const existingCanon = canonicalFromStored(existing)
        if (existingCanon === null) {
          const t = newTracking()
          console.error('place_order idempotency pre-check found unreadable existing order', t, existing.id)
          return json({ error: 'سفارش قبلی با این کلید پیدا شد ولی داده‌اش قابل تطبیق نیست؛ اقدام انسانی لازم است. (کد پیگیری: ' + t + ')', code: 'ORDER_PRIOR_UNREADABLE', tracking: t }, 500)
        }
        if (existingCanon === currentPayload) {
          // عیناً همان درخواست: سفارش قبلی بازگردانده می‌شود — بدون RPC، بدون هیچ Side Effect
          const dedupOrder = placedOrderFromRow(existing)
          if (!dedupOrder) {
            const t = newTracking()
            console.error('place_order dedup found unreadable existing order (invalid stored items)', t, existing.id)
            return json({ error: 'سفارش قبلی با این کلید پیدا شد ولی داده‌اش قابل ارائه نیست؛ اقدام انسانی لازم است. (کد پیگیری: ' + t + ')', code: 'ORDER_PRIOR_UNREADABLE', tracking: t }, 500)
          }
          return json({ ok: true, deduplicated: true, order: dedupOrder })
        }
        const t = await reportMismatch(existing.id)
        return mismatchResponse(t)
      }
      // ---------- ثبت تراکنشی: قفل هم‌زمانی + احراز هویت کلید + کسر موجودی + درج سفارش، همگی در یک تراکنش ----------
      const rpcPayload = {
        p_user_id: String(profile.id),
        p_customer_name: String(profile.name ?? '').slice(0, 120),
        p_customer_phone: phone ?? '',
        p_items: [...qtyById].map(([id, qty]) => ({ id, qty })),
        p_address_line: addressLine,
        p_note: note,
        p_shipping_method_id: shippingMethodId,
        p_coupon_code: couponCode,
        p_idempotency_key: idem,
      }
      let rpcRes: Response
      try {
        rpcRes = await rest('rpc/yehja_place_order_transactional', { method: 'POST', body: JSON.stringify(rpcPayload) })
      } catch (e) {
        const t = newTracking()
        console.error('place_order rpc network failure', t, e)
        return json({ error: 'ثبت سفارش با خطای موقت شبکه روبه‌رو شد؛ نتیجه نامشخص است. کلید تلاش مجدد حفظ شد؛ چند لحظه دیگر دوباره تلاش کنید.', code: 'ORDER_RPC_NETWORK', tracking: t }, 500)
      }
      if (!rpcRes.ok) {
        const raw = await rpcRes.text().catch(() => '')
        let errCode = '', errMsg = ''
        try { const p = JSON.parse(raw) as Record<string, unknown>; errCode = String(p?.code ?? ''); errMsg = String(p?.message ?? '') } catch { /* raw keeps '' */ }
        // خطاهای کنترلی تراکنش → پاسخ ایمن با پیام خودِ تراکنش (بدون دادهٔ حساس)
        if (errCode === 'P0001') return json({ error: errMsg || 'موجودی کافی نیست.', code: 'INSUFFICIENT_STOCK' }, 409)
        if (errCode === 'P0002') return json({ error: errMsg || 'درخواست سفارش نامعتبر است.', code: 'INVALID_ORDER' }, 400)
        if (errCode === 'P0003') return json({ error: 'روش ارسال انتخاب‌شده معتبر یا فعال نیست؛ صفحه را تازه کنید و دوباره انتخاب کنید.', code: 'INVALID_SHIPPING_METHOD' }, 400)
        if (errCode === 'P0004') return json({ error: errMsg || 'برخی کالاها دیگر موجود نیستند.', code: 'ORDER_PRODUCT_UNAVAILABLE' }, 400)
        if (errCode === '22023') return json({ error: 'ورودی سفارش نامعتبر است.', code: 'INVALID_ORDER_REQUEST' }, 400)
        const t = newTracking()
        console.error('place_order rpc failed', t, rpcRes.status, raw.slice(0, 300))
        // پاسخ نامشخص/خطای سرور → کلید برای تلاش مجدد حفظ می‌شود؛ «سفارشی ثبت نشد» هرگز ادعا نمی‌شود
        return json({ error: 'ثبت سفارش با خطای موقت پایگاه‌داده روبه‌رو شد. کلید تلاش مجدد حفظ شد؛ دوباره تلاش کنید.', code: 'ORDER_RPC_FAILED', tracking: t }, 500)
      }
      let rpcParsed: Record<string, unknown> | null = null
      try { rpcParsed = await rpcRes.json() } catch { rpcParsed = null }
      const orderRow = asObj(rpcParsed?.order)
      if (!rpcParsed || typeof rpcParsed.deduplicated !== 'boolean' || !orderRow || typeof orderRow.id !== 'string') {
        const t = newTracking()
        console.error('place_order rpc returned unexpected payload', t)
        return json({ error: 'پاسخ نامشخص از پایگاه‌داده؛ نتیجهٔ سفارش مشخص نیست. کلید تلاش مجدد حفظ شد.', code: 'ORDER_RPC_UNEXPECTED', tracking: t }, 500)
      }
      const placed = placedOrderFromRow(orderRow as { id: string; order_number?: string | null; total_amount?: number | null; status?: string | null; payment_status?: string | null; created_at?: string | null; data?: unknown })
      if (!placed) {
        const t = newTracking()
        console.error('place_order placed order row failed validation', t)
        // سفارش شاید در DB ثبت شده باشد ولی داده‌اش قابل ارائه نیست — نتیجه مشخص نیست؛ هیچ اثر جانبی‌ای اجرا نمی‌شود
        return json({ error: 'پاسخ سفارش از پایگاه‌داده ناقص است؛ نتیجهٔ سفارش مشخص نیست. کلید تلاش مجدد حفظ شد. (کد پیگیری: ' + t + ')', code: 'ORDER_ROW_INVALID', tracking: t }, 500)
      }
      if (rpcParsed.deduplicated === true) {
        // سفارش عیناً تکراری (احتمال race با پیش‌بررسی): قبل از بازگشت، payload دوباره تطبیق داده می‌شود
        const raceCanon = canonicalFromStored(orderRow as { data?: unknown })
        if (raceCanon === null) {
          const t = newTracking()
          console.error('place_order dedup race returned unreadable existing order', t)
          return json({ error: 'سفارش قبلی با این کلید قابل تطبیق نیست؛ اقدام انسانی لازم است. (کد پیگیری: ' + t + ')', code: 'ORDER_PRIOR_UNREADABLE', tracking: t }, 500)
        }
        if (raceCanon !== currentPayload) {
          const t = await reportMismatch(String((orderRow as { id?: unknown }).id ?? ''))
          return mismatchResponse(t)
        }
        // هیچ اثر جانبی‌ای (کسر موجودی/ایمیل/ممیزی) دوباره اجرا نمی‌شود
        return json({ ok: true, deduplicated: true, order: placed })
      }
      const orderId = placed.id
      const code = placed.code

      // کوپن (usedCount / usedByPhones) داخل همان تراکنش ثبت شد؛ اینجا هیچ به‌روزرسانی کوپنی نمی‌ماند
      await audit(profile, 'order_place', orderId, { code, total: placed.total, items: placed.items.length, coupon: couponCode || null })
      try {
        await rest('yehja_abandoned_carts?user_id=eq.' + encodeURIComponent(String(profile.id)), {
          method: 'PATCH',
          body: JSON.stringify({ status: 'ordered', updated_at: new Date().toISOString() }),
          headers: { Prefer: 'return=minimal' },
        })
      } catch { /* best effort */ }
      // کد خوشامدگویی یک‌بارمصرف برای اولین خرید این شماره (۱۰٪، ۱۴ روز، یک‌بارمصرف)
      let welcomeCode: string | null = null
      try {
        const firstRes = await rest('yehja_orders?select=id&customer_phone=eq.' + encodeURIComponent(phone ?? '') + '&status=not.in.(cancelled,refunded)&limit=2')
        const firstRows = firstRes.ok ? await firstRes.json() : []
        if (Array.isArray(firstRows) && firstRows.length === 1) {
          const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
          let wc = 'WELCOME'
          for (let i = 0; i < 6; i++) wc += CODE_ALPHABET.charAt(Math.floor(Math.random() * CODE_ALPHABET.length))
          const expiresAt = new Date(Date.now() + 14 * 86400e3).toISOString()
          const couponRow = {
            id: 'cpn-' + crypto.randomUUID().slice(0, 8),
            code: wc,
            is_active: true,
            data: {
              id: 'cpn-' + wc, code: wc, type: 'percent', value: 10, title: 'هدیه اولین خرید',
              isActive: true, expiresAt, usedCount: 0, usageLimit: 1, minOrderAmount: 0, maxDiscountAmount: 0,
              audience: 'phone', phones: [phone], maxUsesPerPhone: 1, issuedFor: 'first_purchase',
            },
          }
          const cRes = await rest('yehja_coupons', { method: 'POST', body: JSON.stringify(couponRow), headers: { Prefer: 'return=minimal' } })
          if (cRes.ok) {
            welcomeCode = wc
            await audit(profile, 'welcome_coupon_issued', orderId, { code: wc, phone })
            const email = String(profile.email ?? '').trim().toLowerCase()
            if (EMAIL_RE.test(email) && !email.endsWith('@otp.yehja.ir')) {
              const subject = 'هدیه اولین خرید شما از یه جا'
              const bodyHtml =
                '<p>سلام ' + esc(String(profile.first_name || profile.name || 'دوست عزیز')) + '،</p>'
                + '<p>از اولین خریدتان ممنونیم! به‌عنوان هدیه، با کد <b dir="ltr">' + esc(wc) + '</b> از <b>۱۰٪ تخفیف</b> خرید بعدی استفاده کنید (یک‌بارمصرف، تا ۱۴ روز معتبر).</p>'
                + '<p>یه جا — همه‌چیز، یک‌جا</p>'
              const r = await sendResend([email], subject, emailShell(subject, bodyHtml))
              await logEmail(email, subject, 'welcome_coupon', r.ok ? 'sent' : 'failed', r.ok ? null : r.error ?? 'unknown')
            }
            await sendKaveNegar(phone ?? '', 'یه جا: از اولین خریدت ممنونیم! با کد ' + wc + '، ۱۰٪ تخفیف روی خرید بعدی (یک‌بارمصرف، ۱۴ روز معتبر).', 'first_purchase')
          } else {
            console.error('welcome coupon create failed', await cRes.text().catch(() => ''))
          }
        }
      } catch (e) { console.error('welcome coupon failed', e) }
      return json({ ok: true, order: placed, welcomeCode })
    }

    // ---------------- self-service: استعلام کد تخفیف (برای نمایش تخفیف قبل از ثبت سفارش) ----------------
    if (action === 'coupon_check' && req.method === 'POST') {
      if (blocked) return json({ error: 'blocked', code: 'FORBIDDEN' }, 403)
      const body = await req.json().catch(() => ({} as Record<string, unknown>))
      const code = cleanStr(body?.code, 32) ?? ''
      const subtotal = Math.max(0, Math.round(Number(body?.subtotal) || 0))
      if (!code) return json({ error: 'کد تخفیف را وارد کنید.' }, 400)
      // ---------- AUDIT-02: محدودیت نرخ اتمیک مبتنی بر دیتابیس (قبل از هر خوانش کوپن) ----------
      // کلید فقط هویت حساب است (uuid پروفایل) — هیچ شماره تلفن/IP خام در جدول یا لاگ ثبت نمی‌شود.
      // limiter در دیتابیس است (نه حافظهٔ این instance) ⇒ تحت چند instance هم معتبر است؛ همهٔ تلاش‌ها روی یک ردیف سریال می‌شوند.
      const RL_KEY = 'coupon_check:u:' + String(profile?.id ?? 'unknown')
      const RL_LIMIT = 20
      const RL_WINDOW = 600
      const RL_MAX_FAILS = 10
      const RL_LOCKOUT = 600
      const rlRes = await rest('rpc/yehja_rate_check_and_incr', { method: 'POST', body: JSON.stringify({ p_key: RL_KEY, p_limit: RL_LIMIT, p_window_seconds: RL_WINDOW }) })
      if (!rlRes.ok) {
        // fail-closed: بدون limiter هیچ اعتبارسنجی‌ای انجام نمی‌شود و هیچ جزئياتی از کوپن افشا نمی‌شود
        console.error('coupon_check rate limiter unavailable', rlRes.status)
        try { await rest('yehja_security_events', { method: 'POST', body: JSON.stringify({ id: 'sec-' + crypto.randomUUID().slice(0, 8), event_type: 'coupon_check_rate_limiter_unavailable', severity: 'high', details: 'account ' + String(profile?.id ?? '') + ' — limiter RPC failed; fail-closed' }), headers: { Prefer: 'return=minimal' } }) } catch (_) { /* best effort */ }
        return json({ error: 'سرویس در حال حاضر در دسترس نیست؛ لحظه‌ای دیگر دوباره تلاش کنید.' }, 503)
      }
      const rl = await rlRes.json().catch(() => null) as { allowed?: boolean; locked_until?: string | null } | null
      if (!rl || rl.allowed !== true) {
        // پیام یکسان برای «عبور از سقف» و «قفل زمانی» — بدون افشای حالت داخلی
        return json({ error: 'تلاش‌های شما بیش از حد مجاز است؛ چند دقیقه دیگر دوباره تلاش کنید.' }, 429)
      }
      const q = await couponQuote(code, subtotal, phone ?? '')
      // ثبت نتیجه — fail-closed: اگر RPC نتیجه در دسترس نباشد، پاسخ کوپن هرگز افشا نمی‌شود (۵۰۳)
      // (موفقیت و شکست هر دو همین رفتار را دارند ⇒ ۵۰۳ هیچ oracle وجود/اعتبار کد نمی‌سازد)؛
      // rate-check اصلی (بالا) اتمیک و فعال می‌ماند؛ قفلِ ده شکست بدون ثبت outcome فعال نمی‌شد — این مسیر آن را برطرف می‌کند.
      const outRes = await rest('rpc/yehja_rate_outcome', { method: 'POST', body: JSON.stringify({ p_key: RL_KEY, p_success: q.ok === true, p_max_fails: RL_MAX_FAILS, p_lockout_seconds: RL_LOCKOUT }) }).catch(() => null)
      if (!outRes || !outRes.ok) {
        console.error('coupon_check rate outcome unavailable', outRes?.status)
        try { await rest('yehja_security_events', { method: 'POST', body: JSON.stringify({ id: 'sec-' + crypto.randomUUID().slice(0, 8), event_type: 'coupon_check_rate_outcome_unavailable', severity: 'high', details: 'account ' + String(profile?.id ?? '') + ' — outcome RPC failed; fail-closed' }), headers: { Prefer: 'return=minimal' } }) } catch (_) { /* best effort */ }
        return json({ error: 'سرویس در حال حاضر در دسترس نیست؛ لحظه‌ای دیگر دوباره تلاش کنید.' }, 503)
      }
      if (!q.ok) return json({ error: 'کد تخفیف معتبر نیست یا در حال حاضر قابل استفاده نیست.' }, 400) // پیام یکسان برای همهٔ شکست‌ها — بدون افشای وجود/عدم وجود کد
      return json({ ok: true, code: q.code, discount: q.discount })
    }

    // ---------------- management (role-aware) ----------------
    const role = String(profile?.role ?? 'customer')
    const ownerPhoneOk = !!authCtx.ownerPhoneOk
    const isOwner = role === 'owner' && ownerPhoneOk
    if (role === 'owner' && !ownerPhoneOk) {
      // اکانت با نقش owner بدون شمارهٔ مجاز: یا OWNER_PHONE پیکربندی‌نشده (fail-closed) یا شمارهٔ احرازشده مجاز نیست — هر دو ثبت و ۴۰۳
      const why = OWNER_PHONE_NORM === null ? 'owner phone allow-list is NOT configured (fail-closed)' : 'authenticated phone does not match the allow-listed OWNER_PHONE'
      try { await rest('yehja_security_events', { method: 'POST', body: JSON.stringify({ id: 'sec-' + crypto.randomUUID().slice(0, 8), event_type: 'owner_phone_mismatch', severity: 'high', details: 'account ' + String(profile?.id ?? '') + ' role=owner denied: ' + why }), headers: { Prefer: 'return=minimal' } }) } catch (_) { /* best effort */ }
      return json({ error: 'forbidden: owner only' }, 403)
    }
    const isAdmin = isOwner || role === 'admin'
    const isSeller = role === 'seller'
    if (!isOwner && !isAdmin && !isSeller && MANAGEMENT_ACTION_NAMES.has(action)) {
      return json({ error: 'forbidden', code: 'FORBIDDEN_ROLE' }, 403)
    }
    const PERMISSION_KEYS = ['reports', 'orders', 'products', 'products_manage', 'categories', 'coupons', 'reviews', 'content', 'settings', 'email', 'logs'] as const
    const DEFAULT_PERMS: Record<string, string[]> = {
      admin: ['reports', 'orders', 'products', 'products_manage', 'categories', 'coupons', 'reviews', 'content', 'settings', 'email', 'logs'],
      seller: ['orders', 'products'],
      customer: [],
    }
    const permRes = await rest(`yehja_user_permissions?select=permissions&user_id=eq.${encodeURIComponent(String(profile.id))}&limit=1`)
    const permRows = permRes.ok ? await permRes.json() : []
    const permDoc = (permRows?.[0]?.permissions ?? null) as Record<string, unknown> | null
    const can = (key: string) => isOwner || (permDoc ? permDoc[key] === true : (DEFAULT_PERMS[role] ?? []).includes(key))
    const TEAM_ACTIONS = new Set(['team_list', 'team_create', 'team_update', 'team_set_blocked', 'team_set_role', 'team_reset_password', 'team_update_permissions'])
    if (TEAM_ACTIONS.has(action) && !isOwner) return json({ error: 'forbidden: owner only' }, 403)
    const SECRETS_ACTIONS = new Set(['secrets_list', 'secrets_update', 'secrets_clear'])
    if (SECRETS_ACTIONS.has(action) && !isOwner) return json({ error: 'forbidden: owner only' }, 403)
    // Fail-closed ALLOWLIST برای نقش seller: تا وقتی مدل مالکیت واقعی فروشنده وجود ندارد،
    // seller فقط به مسیرهای self-service «همان حساب مشتری» دسترسی دارد؛ هر مسیر مدیریتی/سراسری
    // دیگر — حتی با اعطای دستیِ کلید در yehja_user_permissions — با ۴۰۳ رد می‌شود.
    // owner/admin از این محدودیت مستثنا هستند. طراحی رفع تدریجی: docs/SELLER_SCOPE_SCHEMA_PROPOSAL.md
    if (isSeller) {
      const SELLER_ALLOWED_ACTIONS = new Set([
        // سینک/بازیابی سبد رهاشدهٔ خودش
        'cart_sync', 'cart_clear', 'cart_my',
        // پروفایل حساب خودش
        'profile_get', 'profile_update', 'profile_sync_phone',
        // ایمیل‌های ضروری حساب خودش (idempotent؛ بررسی مالکیت داخل handler)
        'email_welcome', 'email_order_received',
        // ثبت/عکس دیدگاه (در انتظار تأیید؛ خودش صاحب آن است)
        'review_photo_upload', 'review_submit',
        // تیکت‌های پشتیبانیِ خودش
        'tickets_my', 'ticket_create', 'ticket_reply', 'ticket_close',
        // سفارش‌ها و کوپن خودش (فقط خودش؛ بررسیِ مالکیت داخل handler با user_id)
        'my_orders', 'place_order', 'coupon_check',
      ])
      if (!SELLER_ALLOWED_ACTIONS.has(action)) {
        return json({ error: 'forbidden: seller has only customer self-service access until the seller-ownership model ships' }, 403)
      }
    }
    const PERM_ACTIONS: Record<string, string> = {
      misc_get: 'content', misc_set: 'content',
      settings_get: 'settings', settings_patch: 'settings',
      sms_logs_list: 'logs', security_events_list: 'logs',
      email_status: 'email', email_send: 'email', email_broadcast: 'email', email_broadcast_count: 'email', email_logs_list: 'email',
      categories_list: 'categories', category_save: 'categories', category_toggle: 'categories',
      coupons_list: 'coupons', coupon_save: 'coupons', coupon_toggle: 'coupons', coupon_delete: 'coupons',
      reviews_list: 'reviews', review_set_status: 'reviews', review_delete: 'reviews',
      audit_logs_list: 'logs',
      carts_abandoned_list: 'orders', cart_remind: 'orders',
      stats: 'reports', orders: 'orders', update_order: 'orders', update_order_data: 'orders',
      products: 'products', update_product: 'products', product_save: 'products_manage', product_delete: 'products_manage',
    }
    if (action in PERM_ACTIONS && !can(PERM_ACTIONS[action])) return json({ error: 'forbidden: missing permission ' + PERM_ACTIONS[action] }, 403)

    if (req.method === 'GET' && action === 'stats') {
      const [ordersRes, productsRes, pendingRes] = await Promise.all([
        rest('yehja_orders?select=total_amount'),
        rest('yehja_products?select=id'),
        rest('yehja_orders?select=id&status=eq.pending'),
      ])
      if (!ordersRes.ok || !productsRes.ok || !pendingRes.ok) throw new Error('rest failure')
      const orders = (await ordersRes.json()) as { total_amount: number | null }[]
      const products = (await productsRes.json()) as { id: string }[]
      const pending = (await pendingRes.json()) as { id: string }[]
      const revenue = orders.reduce((s2, r) => s2 + Number(r.total_amount ?? 0), 0)
      return json({ orders: orders.length, revenue, products: products.length, pending: pending.length })
    }

    if (req.method === 'GET' && action === 'orders') {
      const limit = Math.min(Number(url.searchParams.get('limit') ?? '100') || 100, 200)
      const status = url.searchParams.get('status')
      let path = 'yehja_orders?select=id,order_number,user_id,customer_name,customer_phone,total_amount,payment_provider,payment_status,status,data,created_at,updated_at&order=created_at.desc&limit=' + limit
      if (status && status !== 'all') path += '&status=eq.' + encodeURIComponent(status)
      const res = await rest(path)
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      return json({ orders: await res.json() })
    }

    if (req.method === 'POST' && action === 'update_order') {
      const body = await req.json().catch(() => ({}))
      // وضعیت «عملیاتی» سفارش: فقط همین‌ها از این مسیر قابل ثبت‌اند.
      // وضعیت مالی سفارش (paid / refunded / payment_status) هرگز از مرورگر یا این endpoint ثبت نمی‌شود:
      //  - «paid» فقط از مسیر تأیید معتبر پرداخت سروری قابل ثبت است (هنوز وجود ندارد ⇒ ممنوع است)؛
      //  - «refunded» فقط پس از تأیید واقعیِ استرداد وجه قابل ثبت است (هنوز وجود ندارد ⇒ ممنوع)؛
      //  - بازگشت به «pending» مجاز نیست.
      const allowed = ['processing', 'shipped', 'delivered', 'cancelled']
      if (!body?.id || !allowed.includes(body?.status)) {
        return json({ error: 'id and a valid operational status are required (processing, shipped, delivered, cancelled). payment status cannot be set here.' }, 400)
      }
      const oid = encodeURIComponent(String(body.id))
      // وضعیت پیشین (عملیاتی + مالی) و «ساختار اقلام» برای گارد لغوِ سفارش‌های قدیمی خوانده می‌شود.
      const prevRes = await rest('yehja_orders?select=status,payment_status,data&id=eq.' + oid + '&limit=1')
      if (!prevRes.ok) throw new Error('rest failure: ' + prevRes.status)
      const prevRows = await prevRes.json()
      const prevStatus = String(prevRows?.[0]?.status ?? '')
      const prevPaymentStatus = String(prevRows?.[0]?.payment_status ?? '')
      if (!prevStatus) return json({ error: 'order not found' }, 404)
      const target = String(body.status)
      if (target === 'cancelled') {
        // سفارش‌های نهایی: برای cancelled بی‌خطر (noop) و برای refunded ممنوع — بدون ورود به RPC و بدون ریسک برگشت موجودی
        if (prevStatus === 'cancelled') return json({ ok: true, noop: true })
        if (prevStatus === 'refunded') return json({ error: 'وضعیت این سفارش نهایی است.' }, 409)
        // گارد وضعیت مالی: اگر «status» یا «payment_status» پرداخت‌شده باشد — حتی اگر دیگری
        // pending باشد — لغو مستقیم ممنوع است و مسیر استرداد وجه لازم است. قبل از هر RPC و قبل
        // از هر تغییر موجودی، پاسخ کنترل‌شده و قابل پیگیری برمی‌گردد.
        if (prevStatus === 'paid' || prevPaymentStatus === 'paid') {
          const t = 't-' + crypto.randomUUID().replace(/-/g, '').slice(0, 12)
          console.error('cancel blocked: order is paid', t, String(body.id), 'status=' + prevStatus, 'payment_status=' + prevPaymentStatus)
          try { await rest('yehja_security_events', { method: 'POST', body: JSON.stringify({ id: 'sec-' + crypto.randomUUID().slice(0, 8), event_type: 'order_cancel_blocked_paid_order', severity: 'high', details: 'account ' + String(profile?.id ?? '') + ' cancel of order ' + String(body.id) + ' blocked: status=' + prevStatus + ' payment_status=' + prevPaymentStatus + '; tracking=' + t }), headers: { Prefer: 'return=minimal' } }) } catch (_) { /* best effort */ }
          await audit(profile, 'order_cancel_blocked_paid_order', String(body.id), { tracking: t, status: prevStatus, payment_status: prevPaymentStatus })
          return json({ error: 'این سفارش پرداخت‌شده است؛ لغو مستقیم ممکن نیست و مسیر استرداد وجه لازم است. (کد پیگیری: ' + t + ')', code: 'ORDER_ALREADY_PAID', tracking: t }, 409)
        }
        // گارد سازگاری ساختار اقلام: RPC لغو (yehja_cancel_order) فقط کلید «id» اقلام را می‌خواند،
        // اما سفارش‌های قدیمی اقلام را با «productId» ذخیره کرده‌اند. هر قلم ناخوانا/قدیمی/مخلوط ⇒
        // هیچ عملیاتی که ممکن است موجودی را نادرست تغییر دهد اجرا نمی‌شود؛ پاسخ کنترل‌شده و قابل پیگیری.
        // (تبدیل امن سفارش‌های قدیمی: docs/LEGACY_ORDER_ITEMS_MIGRATION_PLAN.md — تا آن زمان، دستی اقدام کنید)
        const orderData = prevRows?.[0]?.data
        const itemsRaw = (orderData && typeof orderData === 'object' && !Array.isArray(orderData))
          ? (orderData as Record<string, unknown>).items
          : undefined
        const incompatible = (() => {
          if (orderData === null || orderData === undefined) return true   // بدون داده: ساختار ناخوانا
          if (!Array.isArray(itemsRaw)) return true                        // items ناخوانا/غایب
          if (itemsRaw.length === 0) return true                           // سبد خالی = اقلام خراب/ناقص (fail-closed)
          for (const raw of itemsRaw) {
            const it = asObj(raw)
            const idVal = typeof it.id === 'string' && it.id.trim() ? it.id.trim() : null
            const qtyVal = Number(it.qty)
            // تعداد باید عدد صحیح معتبر بین ۱ و ۹۹ باشد — صفر، منفی، اعشاری و غیرعددی ناسازگارند
            if (!idVal || !Number.isFinite(qtyVal) || !Number.isInteger(qtyVal) || qtyVal < 1 || qtyVal > 99) return true
          }
          return false
        })()
        if (incompatible) {
          const t = 't-' + crypto.randomUUID().replace(/-/g, '').slice(0, 12)
          console.error('cancel blocked: legacy/incompatible order items', t, String(body.id))
          try { await rest('yehja_security_events', { method: 'POST', body: JSON.stringify({ id: 'sec-' + crypto.randomUUID().slice(0, 8), event_type: 'order_cancel_blocked_legacy_items', severity: 'high', details: 'account ' + String(profile?.id ?? '') + ' cancel of order ' + String(body.id) + ' blocked: legacy/mixed/unreadable items; tracking=' + t }), headers: { Prefer: 'return=minimal' } }) } catch (_) { /* best effort */ }
          await audit(profile, 'order_cancel_blocked_legacy_items', String(body.id), { tracking: t })
          return json({ error: 'این سفارش با ساختار قدیمی ثبت شده و برگشت خودکار موجودی برای آن ایمن نیست؛ اقدام انسانی لازم است. (کد پیگیری: ' + t + ')', code: 'ORDER_ITEMS_LEGACY_INCOMPATIBLE', tracking: t }, 409)
        }
        // لغو کاملاً تراکنشی در دیتابیس (yehja_cancel_order): قفل ردیف + بازبینی وضعیت + برگشت موجودی + سپس cancelled
        const rpcRes = await rest('rpc/yehja_cancel_order', { method: 'POST', body: JSON.stringify({ p_order_id: String(body.id) }) })
        if (!rpcRes.ok) {
          const raw = await rpcRes.text().catch(() => '')
          let code = ''
          try { code = String((JSON.parse(raw) as Record<string, unknown>)?.code ?? '') } catch { /* خام */ }
          const t = 't-' + crypto.randomUUID().replace(/-/g, '').slice(0, 12)
          if (code === 'P0006') return json({ error: 'order not found' }, 404)
          if (code === 'P0007') return json({ error: 'این سفارش دیگر قابل لغو نیست.' }, 409)
          if (code === 'P0009') return json({ error: 'این سفارش پرداخت‌شده است؛ لغو مستقیم ممکن نیست و مسیر استرداد وجه لازم است.' }, 409)
          if (code === 'P0004') {
            console.error('cancel order: restock failed', t, raw.slice(0, 200))
            return json({ error: 'برگشت موجودی با خطا روبه‌رو شد؛ هیچ تغییری اعمال نشد. دوباره تلاش کنید.', tracking: t }, 409)
          }
          console.error('cancel order rpc failed', t, rpcRes.status, raw.slice(0, 300))
          return json({ error: 'لغو سفارش با خطای موقت روبه‌رو شد؛ دوباره تلاش کنید.', tracking: t }, 500)
        }
        const parsed = (await rpcRes.json().catch(() => null)) as { deduplicated?: boolean; restocked?: number } | null
        if (!parsed || typeof parsed !== 'object') {
          const t = 't-' + crypto.randomUUID().replace(/-/g, '').slice(0, 12)
          console.error('cancel order rpc returned unexpected payload', t)
          return json({ error: 'پاسخ نامشخص از تراکنش لغو؛ وضعیت سفارش را بررسی کنید.', tracking: t }, 500)
        }
        if (parsed.deduplicated === true) return json({ ok: true, noop: true })
        const restocked = Number(parsed.restocked ?? 0) || 0
        await audit(profile, 'order_restock', String(body.id), { items: restocked, from: prevStatus })
        await audit(profile, 'order_status', String(body.id), { from: prevStatus, to: 'cancelled' })
        await maybeSendOrderEmail(String(body.id), 'cancelled')
        return json({ ok: true, restocked })
      }
      // سایر وضعیت‌ها: مقایسه-و-تنظیم اتمیک؛ سفارش‌های نهایی (cancelled/refunded) قابل تغییر نیستند
      if (['cancelled', 'refunded'].includes(prevStatus)) {
        if (target === prevStatus) return json({ ok: true, noop: true })
        return json({ error: 'وضعیت این سفارش نهایی است.' }, 409)
      }
      // مقایسه-و-تنظیم واقعی: علاوه بر «نهایی نبودن»، دقیقاً همان وضعیتی را شرط می‌کنیم که بالاتر خوانده‌ایم؛
      // هر تغییر هم‌زمان وضعیت ⇒ ۰ ردیف برمی‌گردد ⇒ این درخواست می‌بازد (۴۰۹) و برنده فقط یکی است.
      const res = await rest('yehja_orders?id=eq.' + oid + '&status=eq.' + encodeURIComponent(prevStatus), {
        method: 'PATCH',
        body: JSON.stringify({ status: target, updated_at: new Date().toISOString() }),
        headers: { Prefer: 'return=representation' },
      })
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      const updatedRows = (await res.json().catch(() => [])) as unknown[]
      if (!Array.isArray(updatedRows) || updatedRows.length !== 1) {
        return json({ error: 'وضعیت سفارش هم‌زمان تغییر کرده است؛ دوباره تازه‌سازی کنید.' }, 409)
      }
      await audit(profile, 'order_status', String(body.id), { from: prevStatus, to: target })
      if (prevStatus !== target) await maybeSendOrderEmail(String(body.id), target)
      return json({ ok: true })
    }

    if (req.method === 'POST' && action === 'update_order_data') {
      const body = await req.json().catch(() => ({}))
      if (!body?.id) return json({ error: 'id is required' }, 400)
      const id = encodeURIComponent(String(body.id))
      const readRes = await rest('yehja_orders?select=data&id=eq.' + id)
      if (!readRes.ok) throw new Error('rest failure: ' + readRes.status)
      const rows = (await readRes.json()) as { data: Record<string, unknown> | null }[]
      const merged = { ...(rows[0]?.data ?? {}) }
      if (typeof body.trackingCode === 'string') merged['trackingCode'] = body.trackingCode.trim().slice(0, 64)
      if (typeof body.note === 'string') merged['note_internal'] = body.note.trim().slice(0, 500)
      const res = await rest('yehja_orders?id=eq.' + id, {
        method: 'PATCH',
        body: JSON.stringify({ data: merged, updated_at: new Date().toISOString() }),
        headers: { Prefer: 'return=minimal' },
      })
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      await audit(profile, 'order_update_data', String(body.id), { trackingCode: typeof body.trackingCode === 'string', note: typeof body.note === 'string' })
      return json({ ok: true })
    }

    if (req.method === 'GET' && action === 'products') {
      const q = (url.searchParams.get('q') || '').trim()
      let path = 'yehja_products?select=id,slug,title,price,stock,category_id,is_active,featured,updated_at,data&order=updated_at.desc&limit=500'
      if (q) path += '&title=ilike.*' + encodeURIComponent(q) + '*'
      const res = await rest(path)
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      return json({ products: await res.json() })
    }

    if (req.method === 'POST' && action === 'update_product') {
      const body = await req.json().catch(() => ({}))
      if (!body?.id) return json({ error: 'id is required' }, 400)
      const id = encodeURIComponent(String(body.id))
      const newPrice = body.price !== undefined ? Math.max(0, Math.round(Number(body.price)) || 0) : undefined
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() }
      if (newPrice !== undefined) patch['price'] = newPrice
      if (body.stock !== undefined) patch['stock'] = Math.max(0, Math.round(Number(body.stock)) || 0)
      if (typeof body.title === 'string' && body.title.trim()) patch['title'] = body.title.trim()
      if (typeof body.category_id === 'string' && body.category_id.trim()) patch['category_id'] = body.category_id.trim()
      if (typeof body.is_active === 'boolean') patch['is_active'] = body.is_active
      if (typeof body.featured === 'boolean') patch['featured'] = body.featured
      if (newPrice !== undefined) {
        const readRes = await rest('yehja_products?select=data&id=eq.' + id)
        if (!readRes.ok) throw new Error('rest failure: ' + readRes.status)
        const rows = (await readRes.json()) as { data: Record<string, unknown> | null }[]
        patch['data'] = { ...(rows[0]?.data ?? {}), listPrice: newPrice }
      }
      if (!isAdmin) {
        for (const k of Object.keys(patch)) {
          if (!['price', 'stock', 'is_active', 'updated_at', 'data'].includes(k)) delete patch[k]
        }
      }
      const res = await rest('yehja_products?id=eq.' + id, {
        method: 'PATCH',
        body: JSON.stringify(patch),
        headers: { Prefer: 'return=minimal' },
      })
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      await audit(profile, 'product_update', String(body.id), { keys: Object.keys(patch) })
      return json({ ok: true })
    }

    if (req.method === 'POST' && (action === 'product_save' || action === 'product_delete')) {
      const body = await req.json().catch(() => ({}))
      if (action === 'product_delete') {
        const id = s(body?.id, 120)
        if (!id) return json({ error: 'id required' }, 400)
        const res = await rest('yehja_products?id=eq.' + encodeURIComponent(id), { method: 'DELETE', headers: { Prefer: 'return=representation' } })
        const rows = res.ok ? await res.json() : []
        if (!res.ok || rows.length !== 1) throw new Error('product delete failed: ' + res.status)
        await audit(profile, 'product_delete', id)
        return json({ ok: true })
      }
      const title = s(body?.title, 220)
      if (!title) return json({ error: 'نام محصول لازم است.' }, 400)
      const incomingSlug = s(body?.slug, 160)
      const slugOk = incomingSlug ? /^[a-z0-9][a-z0-9-]{1,150}[a-z0-9]$/.test(incomingSlug) : true
      if (!slugOk) return json({ error: 'slug فقط حروف کوچک انگلیسی، عدد و خط تیره است.' }, 400)
      const id = s(body?.id, 120) || ('prod-' + crypto.randomUUID().slice(0, 8))
      const price = Math.max(0, Math.round(Number(body?.price) || 0))
      if (price < 1000) return json({ error: 'قیمت باید حداقل ۱۰۰۰ تومان باشد.' }, 400)
      const stock = Math.max(0, Math.round(Number(body?.stock) || 0))
      const categoryId = s(body?.category_id, 80) ?? null
      const featured = typeof body?.featured === 'boolean' ? body.featured : false
      const isActive = typeof body?.is_active === 'boolean' ? body.is_active : true
      const existingRes = await rest(`yehja_products?select=data,slug,created_at&id=eq.${encodeURIComponent(id)}&limit=1`)
      const existingRows = existingRes.ok ? await existingRes.json() : []
      const existing = existingRows[0] ?? null
      const dataIn = body?.data && typeof body.data === 'object' && !Array.isArray(body.data) ? body.data as Record<string, unknown> : {}
      const mergedData = { ...(existing?.data ?? {}), ...dataIn, listPrice: price, createdAt: Number((existing?.data ?? {}).createdAt ?? Date.now()) }
      const salePrice = Number(body?.salePrice ?? dataIn?.salePrice ?? 0)
      if (Number.isFinite(salePrice) && salePrice > 0 && salePrice < price) mergedData['salePrice'] = Math.round(salePrice)
      else delete mergedData['salePrice']
      const sku = s(body?.sku, 80) ?? s((dataIn as Record<string, unknown>)?.sku, 80) ?? String(existing?.slug ?? id).toUpperCase()
      mergedData['sku'] = sku
      const row = {
        id,
        slug: incomingSlug || String(existing?.slug ?? '') || id.replace(/[^a-z0-9-]/gi, '-').toLowerCase(),
        title,
        price,
        stock,
        category_id: categoryId,
        is_active: isActive,
        featured,
        data: mergedData,
        updated_at: new Date().toISOString(),
      }
      const res = await rest('yehja_products?on_conflict=id', {
        method: 'POST',
        body: JSON.stringify(row),
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('product save failed: ' + res.status)
      await audit(profile, existing ? 'product_update' : 'product_create', id, { title, price, stock })
      return json({ product: rows[0] })
    }

    // ---------------- team management (owner only) ----------------
    if (action === 'team_list' && req.method === 'GET') {
      const limit = Math.min(Math.max(Number(url.searchParams.get('limit') ?? '200') || 200, 1), 500)
      const res = await rest(`yehja_users?select=${COLS}&order=created_at.desc&limit=${limit}`)
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      const rows = await res.json() as Record<string, unknown>[]
      const permListRes = await rest('yehja_user_permissions?select=user_id,permissions')
      const permRows = permListRes.ok ? await permListRes.json() : []
      const permMap = new Map((permRows as { user_id: string; permissions: Record<string, unknown> }[]).map((x) => [x.user_id, x.permissions ?? {}]))
      const loginPathFor = (r: string) => r === 'admin' ? '/yehja-adm-3n8f6-t2pw' : r === 'seller' ? '/yehja-sel-9m4q8-v6dk' : r === 'owner' ? '/yehja-own-7q9x2-k4vm' : '/account'
      return json({ users: rows.map((r) => ({ ...pub(r), permissions: permMap.get(String(r.id)) ?? { ...Object.fromEntries((DEFAULT_PERMS[String(r.role ?? 'customer')] ?? []).map((k) => [k, true])) }, login_path: loginPathFor(String(r.role ?? 'customer')) })) })
    }

    if (action === 'team_create' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const kind = body?.role === 'admin' || body?.role === 'seller' || body?.role === 'customer' ? String(body.role) : null
      if (!kind) return json({ error: 'role must be admin, seller or customer' }, 400)
      const d = normalizePhone(body?.phone)
      if (!d) return json({ error: 'شمارهٔ موبایل معتبر نیست.' }, 400)
      const fn = s(body?.first_name, 80) ?? ''
      const ln = s(body?.last_name, 80) ?? ''
      const name = (fn + ' ' + ln).trim()
      if (!name) return json({ error: 'نام و نام خانوادگی لازم است.' }, 400)
      const password = typeof body?.password === 'string' ? body.password : ''
      if (password.length < 6) return json({ error: 'رمز باید حداقل ۶ کاراکتر باشد.' }, 400)
      if (password.length > 128) return json({ error: 'رمز خیلی بلند است.' }, 400)
      const aRes = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
        method: 'POST',
        headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '+98' + d.slice(1), password, phone_confirm: true, user_metadata: { first_name: fn, last_name: ln, role: kind } }),
      })
      const aJson = await aRes.json().catch(() => ({}))
      const newId = aJson?.id ? String(aJson.id) : ''
      if (!aRes.ok || !newId) {
        return json({ error: 'ساخت کاربر Auth ناموفق بود: ' + String(aJson?.message ?? aRes.status) }, 400)
      }
      const row = { id: newId, auth_user_id: newId, phone: d, name, first_name: fn, last_name: ln, role: kind, wallet_balance: 0, data: {} }
      const iRes = await rest('yehja_users', { method: 'POST', body: JSON.stringify(row), headers: { Prefer: 'return=representation' } })
      const iRows = iRes.ok ? await iRes.json() : []
      if (!iRes.ok || iRows.length !== 1) {
        await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${newId}`, {
          method: 'DELETE',
          headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
        }).catch(() => undefined)
        return json({ error: 'ثبت پروفایل ناموفق بود؛ عملیات برگشت داده شد.' }, 500)
      }
      const defaultPerm = Object.fromEntries((DEFAULT_PERMS[kind] ?? []).map((k) => [k, true]))
      const pRes = await rest('yehja_user_permissions', { method: 'POST', body: JSON.stringify({ user_id: newId, permissions: defaultPerm }), headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } })
      if (!pRes.ok) {
        await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${newId}`, { method: 'DELETE', headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` } }).catch(() => undefined)
        await rest(`yehja_users?id=eq.${encodeURIComponent(newId)}`, { method: 'DELETE' }).catch(() => undefined)
        return json({ error: 'ثبت دسترسی‌های پیش‌فرض ناموفق بود؛ عملیات برگشت داده شد.' }, 500)
      }
      await audit(profile, 'team_create', newId, { role: kind })
      const loginPath = kind === 'admin' ? '/yehja-adm-3n8f6-t2pw' : kind === 'seller' ? '/yehja-sel-9m4q8-v6dk' : '/account'
      return json({ user: { ...pub(iRows[0]), permissions: defaultPerm, login_path: loginPath } })
    }

    if (action === 'team_update' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const id = s(body?.id, 64)
      if (!id) return json({ error: 'id required' }, 400)
      const readRes = await rest(`yehja_users?select=first_name,last_name&id=eq.${encodeURIComponent(id)}&limit=1`)
      const readRows = readRes.ok ? await readRes.json() : []
      if (readRows.length !== 1) return json({ error: 'user not found' }, 404)
      const fn = s(body?.first_name, 80)
      const ln = s(body?.last_name, 80)
      const patch: Record<string, unknown> = {}
      const nf = fn !== undefined ? fn : String(readRows[0].first_name ?? '')
      const nl = ln !== undefined ? ln : String(readRows[0].last_name ?? '')
      const full = (nf + ' ' + nl).trim()
      if (fn !== undefined) patch.first_name = fn
      if (ln !== undefined) patch.last_name = ln
      if (full) patch.name = full
      if (body?.email !== undefined) {
        const em = typeof body.email === 'string' ? body.email.trim() : ''
        if (!em) patch.email = null
        else if (!isEmail(em)) return json({ error: 'ایمیل معتبر نیست.' }, 400)
        else patch.email = em
      }
      if (Object.keys(patch).length === 0) return json({ error: 'چیزی برای تغییر نیست.' }, 400)
      const res = await rest(`yehja_users?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
        headers: { Prefer: 'return=representation' },
      })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('team update failed: ' + res.status)
      return json({ user: pub(rows[0]) })
    }

    if (action === 'team_set_blocked' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const id = s(body?.id, 64)
      if (!id) return json({ error: 'id required' }, 400)
      if (typeof body?.blocked !== 'boolean') return json({ error: 'blocked must be a boolean' }, 400)
      const readRes = await rest(`yehja_users?select=role&id=eq.${encodeURIComponent(id)}&limit=1`)
      const readRows = readRes.ok ? await readRes.json() : []
      if (readRows.length !== 1) return json({ error: 'user not found' }, 404)
      if (String(readRows[0].role) === 'owner') return json({ error: 'حساب مالک را نمی‌توان مسدود کرد.' }, 400)
      const res = await rest(`yehja_users?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_blocked: body.blocked }),
        headers: { Prefer: 'return=representation' },
      })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('team block failed: ' + res.status)
      await audit(profile, 'team_block', String(body.id), { blocked: body.blocked })
      return json({ user: pub(rows[0]) })
    }

    if (action === 'team_set_role' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const id = s(body?.id, 64)
      if (!id) return json({ error: 'id required' }, 400)
      const kind = ['customer', 'seller', 'admin'].includes(String(body?.role)) ? String(body.role) : null
      if (!kind) return json({ error: 'role must be customer, seller or admin' }, 400)
      const readRes = await rest(`yehja_users?select=role&id=eq.${encodeURIComponent(id)}&limit=1`)
      const readRows = readRes.ok ? await readRes.json() : []
      if (readRows.length !== 1) return json({ error: 'user not found' }, 404)
      if (String(readRows[0].role) === 'owner') return json({ error: 'نقش مالک قابل تغییر نیست.' }, 400)
      const res = await rest(`yehja_users?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ role: kind }),
        headers: { Prefer: 'return=representation' },
      })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('team role failed: ' + res.status)
      await audit(profile, 'team_role', String(body.id), { role: kind })
      return json({ user: pub(rows[0]) })
    }

    if (action === 'team_reset_password' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const id = s(body?.id, 64)
      if (!id) return json({ error: 'id required' }, 400)
      const password = typeof body?.password === 'string' ? body.password : ''
      if (password.length < 6) return json({ error: 'رمز باید حداقل ۶ کاراکتر باشد.' }, 400)
      if (password.length > 128) return json({ error: 'رمز خیلی بلند است.' }, 400)
      const readRes = await rest(`yehja_users?select=auth_user_id,role&id=eq.${encodeURIComponent(id)}&limit=1`)
      const readRows = readRes.ok ? await readRes.json() : []
      if (readRows.length !== 1) return json({ error: 'user not found' }, 404)
      const authId = readRows[0].auth_user_id ? String(readRows[0].auth_user_id) : ''
      if (!authId) return json({ error: 'این کاربر به حساب Auth متصل نیست؛ با رمز وارد شوید قابل استفاده نیست.' }, 400)
      if (String(readRows[0].role) === 'owner') return json({ error: 'رمز مالک از همین‌جا قابل بازنشانی نیست؛ از پروفایل خودتان استفاده کنید.' }, 400)
      const aRes = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${authId}`, {
        method: 'PUT',
        headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      })
      if (!aRes.ok) return json({ error: 'بازنشانی رمز ناموفق بود.' }, 400)
      await audit(profile, 'team_reset_password', String(body.id))
      return json({ ok: true })
    }

    if (action === 'team_update_permissions' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const id = s(body?.id, 64)
      if (!id) return json({ error: 'id required' }, 400)
      const incoming = body?.permissions
      if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) return json({ error: 'permissions object required' }, 400)
      const clean: Record<string, boolean> = {}
      for (const k of PERMISSION_KEYS) clean[k] = !!(incoming as Record<string, unknown>)[k]
      const res = await rest('yehja_user_permissions?on_conflict=user_id', {
        method: 'POST',
        body: JSON.stringify({ user_id: id, permissions: clean, updated_at: new Date().toISOString() }),
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('permissions update failed: ' + res.status)
      await audit(profile, 'team_permissions', String(body.id), { permissions: clean })
      return json({ permissions: rows[0].permissions ?? clean })
    }

    // ---------------- store catalog: categories ----------------
    if (action === 'categories_list' && req.method === 'GET') {
      const res = await rest('yehja_categories?select=id,slug,name,is_active,sort_order,data&order=sort_order.asc,name.asc&limit=500')
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      return json({ categories: await res.json() })
    }
    if (action === 'category_save' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const id = s(body?.id, 80) ?? ('cat-' + crypto.randomUUID().slice(0, 8))
      const name = s(body?.name, 120)
      const slug = s(body?.slug, 120)
      if (!name) return json({ error: 'نام دسته لازم است.' }, 400)
      if (!slug || !/^[a-z0-9-]+$/.test(slug)) return json({ error: 'slug فقط حروف کوچک انگلیسی، عدد و خط تیره است.' }, 400)
      const sortOrder = body?.sort_order !== undefined ? Math.max(0, Math.round(Number(body.sort_order) || 0)) : 0
      const isActive = typeof body?.is_active === 'boolean' ? body.is_active : true
      const existing = await rest(`yehja_categories?select=data&id=eq.${encodeURIComponent(id)}&limit=1`)
      const exRows = existing.ok ? await existing.json() : []
      const data = body?.data && typeof body.data === 'object' && !Array.isArray(body.data) ? body.data : (exRows[0]?.data ?? {})
      const res = await rest('yehja_categories?on_conflict=id', {
        method: 'POST',
        body: JSON.stringify({ id, slug, name, is_active: isActive, sort_order: sortOrder, data }),
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('category save failed: ' + res.status)
      await audit(profile, 'category_save', id, { name, slug })
      return json({ category: rows[0] })
    }
    if (action === 'category_toggle' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const id = s(body?.id, 80)
      if (!id || typeof body?.is_active !== 'boolean') return json({ error: 'id and is_active required' }, 400)
      const res = await rest('yehja_categories?id=eq.' + encodeURIComponent(id), {
        method: 'PATCH', body: JSON.stringify({ is_active: body.is_active }), headers: { Prefer: 'return=representation' },
      })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('category toggle failed: ' + res.status)
      await audit(profile, 'category_toggle', id, { is_active: body.is_active })
      return json({ category: rows[0] })
    }

    // ---------------- store catalog: coupons ----------------
    if (action === 'coupons_list' && req.method === 'GET') {
      const res = await rest('yehja_coupons?select=id,code,is_active,data&order=code.asc&limit=500')
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      return json({ coupons: await res.json() })
    }
    if (action === 'coupon_save' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const id = s(body?.id, 80) ?? ('cpn-' + crypto.randomUUID().slice(0, 8))
      const code = (s(body?.code, 32) ?? '').toUpperCase()
      if (!/^[A-Z0-9_-]{3,32}$/.test(code)) return json({ error: 'کد کوپن معتبر نیست (۳ تا ۳۲ کاراکتر: A-Z، عدد، خط تیره).' }, 400)
      const type = body?.type === 'percent' || body?.type === 'fixed' ? body.type : null
      if (!type) return json({ error: 'نوع کوپن must be percent or fixed' }, 400)
      const value = Number(body?.value)
      if (!Number.isFinite(value) || (type === 'percent' ? value < 1 || value > 100 : value < 1000)) {
        return json({ error: type === 'percent' ? 'درصد باید بین ۱ تا ۱۰۰ باشد.' : 'مبلغ کوپن حداقل ۱٬۰۰۰ تومان است.' }, 400)
      }
      const minOrder = Math.max(0, Math.round(Number(body?.minOrderAmount) || 0))
      const maxDisc = Math.max(0, Math.round(Number(body?.maxDiscountAmount) || 0))
      // قرارداد SQL: usageLimit=0 یعنی «بدون سقف استفاده»؛ ولی صفر فقط وقتی صریح است که واقعاً عدد صحیح ۰ باشد.
      // مقدار ارسال‌نشده/null/رشتهٔ خالی/غیرعددی/اعشاری/منفی/بزرگ‌تر از int4 ⇒ ۴۰۰ (fail-closed) — هرگز صفر فرض نمی‌شود
      const usageLimitRaw: unknown = body?.usageLimit
      if (typeof usageLimitRaw !== 'number' || !Number.isFinite(usageLimitRaw) || !Number.isInteger(usageLimitRaw) || usageLimitRaw < 0 || usageLimitRaw > 2147483647) {
        return json({ error: 'ظرفیت استفاده باید عدد صحیح بین ۰ تا ۲٬۱۴۷٬۴۸۳٬۶۴۷ باشد (۰ یعنی بدون سقف).' }, 400)
      }
      const usageLimit = usageLimitRaw
      const title = s(body?.title, 120) ?? code
      let expiresAt: string | null = null
      if (typeof body?.expiresAt === 'string' && body.expiresAt.trim()) {
        const t = Date.parse(body.expiresAt)
        if (!Number.isFinite(t)) return json({ error: 'تاریخ انقضا معتبر نیست.' }, 400)
        expiresAt = new Date(t).toISOString()
      }
      const isActive = typeof body?.isActive === 'boolean' ? body.isActive : true
      const audience = ['all', 'new', 'phone'].includes(String(body?.audience)) ? String(body?.audience) : 'all'
      const phones = Array.isArray(body?.phones) ? [...new Set((body.phones as unknown[]).map((x) => normalizePhone(String(x))).filter((x): x is string => !!x))].slice(0, 1000) : []
      if (audience === 'phone' && phones.length === 0) return json({ error: 'برای کوپن شمارهٔ خاص، حداقل یک شمارهٔ معتبر وارد کنید.' }, 400)
      const maxUsesPerPhone = Math.max(0, Math.min(100, Math.round(Number(body?.maxUsesPerPhone) || 0)))
      const readRes = await rest(`yehja_coupons?select=data&id=eq.${encodeURIComponent(id)}&limit=1`)
      const exRows = readRes.ok ? await readRes.json() : []
      const exists = exRows.length === 1
      if (exists) {
        // به‌روزرسانی اتمیک در دیتابیس (yehja_admin_update_coupon): قفل ردیف + ادغام فقط فیلدهای مدیریتی؛
        // شمارنده‌های مصرف (usedCount/usedByPhones/usedByPhoneCounts) از ردیف تازه خوانده می‌شوند — هرگز lost update نمی‌شوند.
        const expectedUsedCount = (() => { const n = Number(exRows[0]?.data?.usedCount ?? 0); return Number.isFinite(n) && n >= 0 && n <= 2147483647 ? Math.floor(n) : null })()
        const fields: Record<string, unknown> = { code, title, type, value, isActive, usageLimit, minOrderAmount: minOrder, maxDiscountAmount: maxDisc, audience, phones, maxUsesPerPhone, expiresAt }
        const rpcRes = await rest('rpc/yehja_admin_update_coupon', {
          method: 'POST',
          body: JSON.stringify({ p_id: id, p_expected_used_count: expectedUsedCount, p_fields: fields }),
        })
        if (!rpcRes.ok) {
          const raw = await rpcRes.text().catch(() => '')
          let codeErr = ''
          try { codeErr = String((JSON.parse(raw) as Record<string, unknown>)?.code ?? '') } catch { /* خام */ }
          if (codeErr === 'P0010') return json({ error: 'کوپن پیدا نشد.' }, 404)
          if (codeErr === 'P0011') return json({ error: 'کوپن هم‌زمان توسط مسیر دیگری تغییر کرده است؛ دوباره تازه‌سازی کنید.' }, 409)
          if (codeErr === 'P0012') return json({ error: 'دادهٔ مصرفی کوپن نامعتبر است؛ لطفاً با پشتیبانی تماس بگیرید.' }, 409)
          if (codeErr === 'P0013') return json({ error: 'فیلد کوپن مجاز نیست یا نوع آن نادرست است.' }, 400)
          if (codeErr === 'P0015') return json({ error: 'کد کوپن تکراری است.' }, 409)
          throw new Error('coupon update rpc failed: ' + rpcRes.status + ' ' + raw.slice(0, 200))
        }
        const parsed = (await rpcRes.json().catch(() => null)) as { ok?: boolean; coupon?: Record<string, unknown> } | null
        if (!parsed?.ok || !parsed.coupon) throw new Error('coupon update rpc returned unexpected payload')
        await audit(profile, 'coupon_save', id, { code, type, value })
        return json({ coupon: parsed.coupon })
      }
      // کوپن جدید: شمارنده‌ها صفر صریح می‌شوند؛ INSERT عادی
      const data = { id, code, type, title, value, isActive, expiresAt, usedCount: 0, usageLimit, minOrderAmount: minOrder, maxDiscountAmount: maxDisc, audience, phones, maxUsesPerPhone, usedByPhones: [] as unknown[] }
      const res = await rest('yehja_coupons', {
        method: 'POST',
        body: JSON.stringify({ id, code, is_active: isActive, data }),
        headers: { Prefer: 'return=representation' },
      })
      const rows = res.ok ? await res.json() : []
      if (res.status === 409) return json({ error: 'کوپن با این شناسه از قبل وجود دارد.' }, 409)
      if (!res.ok || rows.length !== 1) throw new Error('coupon create failed: ' + res.status)
      await audit(profile, 'coupon_save', id, { code, type, value })
      return json({ coupon: rows[0] })
    }
    if (action === 'coupon_toggle' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const id = s(body?.id, 80)
      if (!id || typeof body?.is_active !== 'boolean') return json({ error: 'id and is_active required' }, 400)
      // به‌روزرسانی اتمیک در دیتابیس (yehja_admin_update_coupon): قفل ردیف + ادغام isActive روی نسخهٔ تازه؛
      // هیچ فیلد مصرفی از اینجا پذیرفته یا بازنویسی نمی‌شود
      const rpcRes = await rest('rpc/yehja_admin_update_coupon', {
        method: 'POST',
        body: JSON.stringify({ p_id: id, p_fields: { isActive: body.is_active } }),
      })
      if (!rpcRes.ok) {
        const raw = await rpcRes.text().catch(() => '')
        let codeErr = ''
        try { codeErr = String((JSON.parse(raw) as Record<string, unknown>)?.code ?? '') } catch { /* خام */ }
        if (codeErr === 'P0010') return json({ error: 'کوپن پیدا نشد.' }, 404)
        if (codeErr === 'P0012') return json({ error: 'دادهٔ مصرفی کوپن نامعتبر است؛ لطفاً با پشتیبانی تماس بگیرید.' }, 409)
        if (codeErr === 'P0013') return json({ error: 'فیلد کوپن مجاز نیست یا نوع آن نادرست است.' }, 400)
        throw new Error('coupon toggle rpc failed: ' + rpcRes.status + ' ' + raw.slice(0, 200))
      }
      const parsed = (await rpcRes.json().catch(() => null)) as { ok?: boolean; coupon?: Record<string, unknown> } | null
      if (!parsed?.ok || !parsed.coupon) throw new Error('coupon toggle rpc returned unexpected payload')
      await audit(profile, 'coupon_toggle', id, { is_active: body.is_active })
      return json({ coupon: parsed.coupon })
    }
    if (action === 'coupon_delete' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const id = s(body?.id, 80)
      if (!id) return json({ error: 'id required' }, 400)
      const res = await rest('yehja_coupons?id=eq.' + encodeURIComponent(id), { method: 'DELETE', headers: { Prefer: 'return=representation' } })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('coupon delete failed: ' + res.status)
      await audit(profile, 'coupon_delete', id)
      return json({ ok: true })
    }

    // ---------------- store catalog: reviews moderation ----------------
    if (action === 'reviews_list' && req.method === 'GET') {
      const status = url.searchParams.get('status')
      let path = 'yehja_reviews?select=id,product_id,status,rating,data,created_at&order=created_at.desc&limit=200'
      if (status && status !== 'all') path += '&status=eq.' + encodeURIComponent(status)
      const res = await rest(path)
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      return json({ reviews: await res.json() })
    }
    if (action === 'review_set_status' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const id = s(body?.id, 80)
      const status = ['pending', 'approved', 'rejected'].includes(String(body?.status)) ? String(body.status) : null
      if (!id || !status) return json({ error: 'id and a valid status required' }, 400)
      const readRes = await rest(`yehja_reviews?select=data&id=eq.${encodeURIComponent(id)}&limit=1`)
      const exRows = readRes.ok ? await readRes.json() : []
      if (exRows.length !== 1) return json({ error: 'review not found' }, 404)
      const data = { ...(exRows[0].data ?? {}), status }
      const res = await rest('yehja_reviews?id=eq.' + encodeURIComponent(id), {
        method: 'PATCH', body: JSON.stringify({ status, data }), headers: { Prefer: 'return=representation' },
      })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('review update failed: ' + res.status)
      await audit(profile, 'review_status', id, { status })
      return json({ review: rows[0] })
    }
    if (action === 'review_delete' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const id = s(body?.id, 80)
      if (!id) return json({ error: 'id required' }, 400)
      const res = await rest('yehja_reviews?id=eq.' + encodeURIComponent(id), { method: 'DELETE', headers: { Prefer: 'return=representation' } })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('review delete failed: ' + res.status)
      await audit(profile, 'review_delete', id)
      return json({ ok: true })
    }

    // ---------------- site content (misc) — owner only ----------------
    if (action === 'misc_get' && req.method === 'GET') {
      const res = await rest("yehja_misc?key=in.(banners,faqs,pages,shippingMethods)&select=key,data,updated_at")
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      return json({ misc: await res.json() })
    }
    if (action === 'misc_set' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const key = ['banners', 'faqs', 'pages', 'shippingMethods'].includes(String(body?.key)) ? String(body.key) : null
      if (!key) return json({ error: 'key must be banners, faqs, pages or shippingMethods' }, 400)
      if (!Array.isArray(body?.data)) return json({ error: 'data must be an array' }, 400)
      if (JSON.stringify(body.data).length > 200000) return json({ error: 'محتوا خیلی بزرگ است.' }, 400)
      const res = await rest('yehja_misc?on_conflict=key', {
        method: 'POST',
        body: JSON.stringify({ key, data: body.data, updated_at: new Date().toISOString() }),
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('misc set failed: ' + res.status)
      await audit(profile, 'content_set', key, { items: (body.data as unknown[]).length })
      return json({ ok: true, key })
    }

    // ---------------- site settings (curated safe subset) — owner only ----------------
    if (action === 'settings_get' && req.method === 'GET') {
      const res = await rest("yehja_settings?id=eq.main&select=id,data,updated_at&limit=1")
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      const rows = await res.json()
      return json({ settings: rows[0] ?? null })
    }
    if (action === 'settings_patch' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const patch = body?.patch
      if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return json({ error: 'patch required' }, 400)
      const STR_KEYS = ['storeName', 'slogan', 'heroTitle', 'heroSubtitle', 'heroBadge', 'announcementBar', 'supportMobile', 'supportHoursText', 'email', 'phone', 'address', 'deliveryEstimateText', 'storeNameEn', 'analyticsGtmId', 'analyticsGa4Id', 'analyticsMetaPixelId', 'analyticsClarityId']
      const NUM_KEYS: Record<string, [number, number]> = { taxPercent: [0, 100], freeShippingThreshold: [0, 100000000], defaultShippingCost: [0, 100000000] }
      const BOOL_KEYS = ['announcementEnabled', 'orderEmailNotifications', 'welcomeEmailNotifications', 'analyticsConsentRequired']
      const clean: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(patch as Record<string, unknown>)) {
        if (STR_KEYS.includes(k)) {
          if (typeof v !== 'string' && typeof v !== 'number') return json({ error: `field ${k} must be a string` }, 400)
          clean[k] = String(v).slice(0, 500)
        } else if (k in NUM_KEYS) {
          const n = Number(v)
          const [lo, hi] = NUM_KEYS[k]
          if (!Number.isFinite(n) || n < lo || n > hi) return json({ error: `field ${k} out of range` }, 400)
          clean[k] = n
        } else if (BOOL_KEYS.includes(k)) {
          if (typeof v !== 'boolean') return json({ error: `field ${k} must be boolean` }, 400)
          clean[k] = v
        }
      }
      if (Object.keys(clean).length === 0) return json({ error: 'هیچ فیلد قابل‌تغییری ارسال نشد.' }, 400)
      const readRes = await rest("yehja_settings?id=eq.main&select=data&limit=1")
      const readRows = readRes.ok ? await readRes.json() : []
      const merged = { ...(readRows?.[0]?.data ?? {}), ...clean }
      const res = await rest('yehja_settings?id=eq.main', {
        method: 'PATCH', body: JSON.stringify({ data: merged, updated_at: new Date().toISOString() }), headers: { Prefer: 'return=representation' },
      })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('settings patch failed: ' + res.status)
      await audit(profile, 'settings_patch', null, { keys: Object.keys(clean) })
      return json({ settings: rows[0] })
    }

    if (action === 'audit_logs_list' && req.method === 'GET') {
      const res = await rest('yehja_audit_logs?select=id,actor_name,actor_role,action,target,details,created_at&order=created_at.desc&limit=100')
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      return json({ logs: await res.json() })
    }

    // ---------------- مدیریت سبدهای رهاشده (دسترسی orders) ----------------
    if (action === 'carts_abandoned_list' && req.method === 'GET') {
      if (!isOwner && !isAdmin) return json({ error: 'forbidden' }, 403)
      const twoHoursAgo = new Date(Date.now() - 2 * 3600e3).toISOString()
      const weekAgo = new Date(Date.now() - 7 * 86400e3).toISOString()
      const res = await rest('yehja_abandoned_carts?select=id,phone,name,item_count,subtotal,last_seen_at,notified_at,notify_count,coupon_code&status=eq.active&item_count=gt.0&last_seen_at=lt.' + twoHoursAgo + '&or=(notified_at.is.null,notified_at.lt.' + weekAgo + ')&notify_count=lt.3&order=subtotal.desc&limit=100')
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      return json({ carts: await res.json() })
    }
    if (action === 'cart_remind' && req.method === 'POST') {
      if (!isOwner && !isAdmin) return json({ error: 'forbidden' }, 403)
      const body = await req.json().catch(() => ({} as Record<string, unknown>))
      const idsIn = Array.isArray(body?.ids) ? (body.ids as unknown[]).map(String).filter(Boolean).slice(0, 100) : undefined
      const result = await processAbandonedCarts(profile, idsIn)
      return json({ ok: true, ...result })
    }


    // ---------------- Phase 1: owner-only service configuration ----------------
    // Persisted provider metadata + secret-presence only. verification_status is
    // server-derived; no provider network call exists in Phase 1, so a successful
    // provider test can never be reported here.
    if ((action === 'services_list' || action === 'service_patch' || action === 'service_verify') && req.method !== 'GET' && req.method !== 'POST') return json({ error: 'method not allowed' }, 405)
    if (action === 'services_list' && req.method === 'GET') {
      if (!isOwner) return json({ error: 'forbidden: owner only' }, 403)
      const rows = await loadServiceRows()
      const byId = new Map(rows.map((r) => [r.provider_id, r]))
      const services = []
      for (const def of SERVICE_PROVIDERS) {
        services.push(await buildServiceView(byId.get(def.providerId) ?? defaultServiceRow(def), def))
      }
      return json({ ok: true, discovered: true, services })
    }
    if (action === 'service_patch' && req.method === 'POST') {
      if (!isOwner) return json({ error: 'forbidden: owner only' }, 403)
      const body = await req.json().catch(() => ({} as Record<string, unknown>))
      const providerId = cleanStr(body?.providerId, 80) ?? ''
      const def = SERVICE_PROVIDER_MAP.get(providerId)
      if (!def) return json({ error: 'unknown provider' }, 400)
      const modeIn = cleanStr(body?.mode, 20)
      if (modeIn !== undefined && modeIn !== '' && !SERVICE_MODES.has(modeIn)) return json({ error: 'invalid mode' }, 400)
      const enabledIn = body?.enabled
      if (enabledIn !== undefined && typeof enabledIn !== 'boolean') return json({ error: 'invalid enabled' }, 400)
      const commercialIn = cleanStr(body?.commercialStatus, 30)
      if (commercialIn !== undefined && commercialIn !== '' && !SERVICE_COMMERCIAL_VALUES.has(commercialIn)) return json({ error: 'invalid commercialStatus' }, 400)
      const customerVisibleIn = body?.customerVisible
      if (customerVisibleIn !== undefined && typeof customerVisibleIn !== 'boolean') return json({ error: 'invalid customerVisible' }, 400)
      const rows = await loadServiceRows()
      const row = rows.find((r) => r.provider_id === providerId) ?? defaultServiceRow(def)
      const nextMode = modeIn ? modeIn : row.mode
      const nextEnabled = typeof enabledIn === 'boolean' ? enabledIn : row.enabled
      const nextCommercial = commercialIn ? commercialIn : row.commercial_status
      const presence = await serviceSecretPresence(def.secretKeys)
      const configuredNow = serviceConfigured(def, presence)
      let verificationStatus = row.verification_status
      let verificationMode = row.verification_mode
      let lastVerifiedAt = row.last_verified_at
      let lastVerificationResult = row.last_verification_result
      let lastErrorSummary = row.last_error_summary
      // Sandbox/live separation: changing mode always invalidates prior verification.
      if (nextMode !== row.mode) {
        verificationStatus = 'unverified'
        verificationMode = null
        lastVerifiedAt = null
        lastVerificationResult = null
        lastErrorSummary = 'mode_changed_requires_reverification'
      }
      if (!nextEnabled && (verificationStatus === 'sandbox_verified' || verificationStatus === 'live_verified')) {
        verificationStatus = 'config_checked'
        lastErrorSummary = 'provider_paused'
      }
      const wasFailed = verificationStatus === 'failed'
      if ((verificationStatus === 'unverified' || verificationStatus === 'failed') && nextEnabled && configuredNow) {
        verificationStatus = 'config_checked'
        if (wasFailed) lastErrorSummary = null // بازیابی از failed؛ خطای mode_changed در همان درخواست حفظ می‌شود
      }
      if (verificationStatus === 'config_checked' && (!nextEnabled || !configuredNow)) verificationStatus = 'unverified'
      const nextCustomerVisible = typeof customerVisibleIn === 'boolean' ? customerVisibleIn : row.customer_visible === true
      const cleanedConfig = body?.configData !== undefined ? cleanServiceConfigData(def, body.configData) : null
      const contractConfirmedIn = cleanedConfig && typeof cleanedConfig.contractConfirmed === 'boolean' ? cleanedConfig.contractConfirmed : null
      const baseContract = PAYMENT_CONTRACT_BASE[providerId]
      const nextContractStatus = baseContract === 'verified' ? 'verified' : (contractConfirmedIn === true ? 'verified' : (contractConfirmedIn === false ? 'blocked' : (row.contract_status ?? 'pending')))
      const nextContractConfirmedAt = contractConfirmedIn === true ? new Date().toISOString() : (contractConfirmedIn === false ? null : (row.contract_confirmed_at ?? null))
      const nextIpWhitelisted = cleanedConfig && typeof cleanedConfig.ipWhitelisted === 'boolean' ? cleanedConfig.ipWhitelisted : row.ip_whitelisted === true
      const next: Record<string, unknown> = {
        provider_id: providerId, kind: def.kind, mode: nextMode, enabled: nextEnabled,
        customer_visible: nextCustomerVisible, contract_status: nextContractStatus,
        contract_confirmed_at: nextContractConfirmedAt, ip_whitelisted: nextIpWhitelisted,
        commercial_status: nextCommercial, verification_status: verificationStatus,
        verification_mode: verificationMode, last_verified_at: lastVerifiedAt,
        last_verification_result: lastVerificationResult, last_error_summary: lastErrorSummary,
        config_data: cleanedConfig ?? (row.config_data ?? {}),
        updated_by: String(profile?.name ?? profile?.first_name ?? user.id).slice(0, 120),
        updated_at: new Date().toISOString(),
      }
      const res = await upsertServiceConfig(next)
      if (!res.ok) return json({ error: 'service config write failed' }, 502)
      await audit(profile, 'service_patch', providerId, { mode: nextMode, enabled: nextEnabled, commercialStatus: nextCommercial, verificationStatus })
      const savedRows = (await res.json().catch(() => [])) as ServiceConfigRow[]
      const saved = savedRows[0]?.provider_id === providerId ? savedRows[0] : ({ ...row, ...next } as unknown as ServiceConfigRow)
      return json({ ok: true, service: await buildServiceView(saved, def) })
    }
    if (action === 'service_verify' && req.method === 'POST') {
      if (!isOwner) return json({ error: 'forbidden: owner only' }, 403)
      const body = await req.json().catch(() => ({} as Record<string, unknown>))
      const providerId = cleanStr(body?.providerId, 80) ?? ''
      const def = SERVICE_PROVIDER_MAP.get(providerId)
      if (!def) return json({ error: 'unknown provider' }, 400)
      const expectedMode = cleanStr(body?.expectedMode, 20)
      if (!expectedMode || !SERVICE_MODES.has(expectedMode)) return json({ error: 'expectedMode must be sandbox or live' }, 400)
      const rows = await loadServiceRows()
      const existing = rows.find((r) => r.provider_id === providerId)
      if (!existing) return json({ error: 'service not configured yet' }, 409)
      if (existing.mode !== expectedMode) return json({ error: 'mode mismatch: sandbox verification cannot verify live (or vice versa)', code: 'MODE_MISMATCH' }, 409)
      // Operational verification can only be promoted by real settled/verified
      // payment evidence in the same environment — never by configuration alone.
      const evidenceRes = await rest('yehja_payment_transactions?select=id&provider_key=eq.' + encodeURIComponent(providerId) + '&environment=eq.' + encodeURIComponent(expectedMode) + '&status=in.(verified,settled)&verified_at=not.is.null&limit=1').catch(() => null)
      if (evidenceRes?.ok) {
        const evidence = (await evidenceRes.json().catch(() => [])) as unknown[]
        if (Array.isArray(evidence) && evidence.length > 0) {
          const nowIso = new Date().toISOString()
          const res = await upsertServiceConfig({
            provider_id: providerId, kind: def.kind, mode: existing.mode, enabled: existing.enabled,
            commercial_status: existing.commercial_status, customer_visible: existing.customer_visible === true,
            contract_status: existing.contract_status ?? 'pending', contract_confirmed_at: existing.contract_confirmed_at ?? null,
            ip_whitelisted: existing.ip_whitelisted === true,
            verification_status: expectedMode === 'live' ? 'live_verified' : 'sandbox_verified', verification_mode: expectedMode,
            last_verified_at: nowIso, last_verification_result: 'operationally_verified_by_transaction', last_error_summary: null,
            config_data: existing.config_data ?? {}, updated_by: String(profile?.name ?? profile?.first_name ?? user.id).slice(0, 120),
            updated_at: nowIso,
          })
          if (!res.ok) return json({ error: 'service config write failed' }, 502)
          await audit(profile, 'service_verify', providerId, { expectedMode, verificationStatus: expectedMode === 'live' ? 'live_verified' : 'sandbox_verified', evidence: 'settled_transaction' })
          const savedRows = (await res.json().catch(() => [])) as ServiceConfigRow[]
          const saved = savedRows[0]?.provider_id === providerId ? savedRows[0] : ({ ...existing, verification_status: expectedMode === 'live' ? 'live_verified' : 'sandbox_verified', verification_mode: expectedMode, last_verified_at: nowIso, last_verification_result: 'operationally_verified_by_transaction', last_error_summary: null, updated_at: nowIso } as ServiceConfigRow)
          return json({ ok: true, verified: true, service: await buildServiceView(saved, def) })
        }
      }
      const presence = await serviceSecretPresence(def.secretKeys)
      const configured = serviceConfigured(def, presence)
      // Honesty rule (Phase 1/2): this verification never performs a provider call.
      // Without settled/verified transaction evidence in the same environment
      // (checked above) it can only reach 'config_checked' (presence + state).
      const result = configured
        ? (existing.enabled
            ? { verification_status: 'config_checked', verification_mode: null, last_verification_result: 'config_checked_only_no_provider_call', last_error_summary: null as string | null }
            : { verification_status: 'unverified', verification_mode: null, last_verification_result: 'provider_disabled', last_error_summary: 'provider_disabled' as string | null })
        : { verification_status: 'failed', verification_mode: null, last_verification_result: 'config_incomplete', last_error_summary: 'missing_required_secrets' as string | null }
      const nowIso = new Date().toISOString()
      const res = await upsertServiceConfig({
        provider_id: providerId, kind: def.kind, mode: existing.mode, enabled: existing.enabled,
        commercial_status: existing.commercial_status, ...result, last_verified_at: nowIso,
        config_data: existing.config_data ?? {}, updated_by: String(profile?.name ?? profile?.first_name ?? user.id).slice(0, 120),
        updated_at: nowIso,
      })
      if (!res.ok) return json({ error: 'service config write failed' }, 502)
      await audit(profile, 'service_verify', providerId, { expectedMode, verificationStatus: result.verification_status })
      const savedRows = (await res.json().catch(() => [])) as ServiceConfigRow[]
      const saved = savedRows[0]?.provider_id === providerId ? savedRows[0] : ({ ...existing, ...result, last_verified_at: nowIso } as ServiceConfigRow)
      return json({ ok: true, verified: false, service: await buildServiceView(saved, def) })
    }

    // ---------------- Phase 2: payment actions (customer + owner) ----------------
    const PAYMENT_IDEM_RE = /^[A-Za-z0-9][A-Za-z0-9_:.-]{7,79}$/
    if (action === 'payment_create' && req.method === 'POST') {
      if (blocked) return json({ error: 'blocked', code: 'FORBIDDEN' }, 403)
      const body = await req.json().catch(() => ({} as Record<string, unknown>))
      const providerKey = cleanStr(body?.providerId, 40) ?? ''
      if (!PAYMENT_PROVIDER_KEYS.includes(providerKey)) return json({ error: 'ارائه‌دهنده نامعتبر است.', code: 'INVALID_PROVIDER' }, 400)
      const adapter = PAYMENT_ADAPTERS[providerKey]
      const idem = typeof body?.idempotencyKey === 'string' ? body.idempotencyKey.trim() : ''
      if (!PAYMENT_IDEM_RE.test(idem)) return json({ error: 'کلید idempotency پرداخت نامعتبر است.', code: 'INVALID_IDEMPOTENCY_KEY' }, 400)
      const orderId = cleanStr(body?.orderId, 120) ?? ''
      if (!orderId) return json({ error: 'شناسه سفارش الزامی است.', code: 'INVALID_ORDER_REQUEST' }, 400)
      const loaded = await loadProviderConfig(providerKey)
      if (!loaded) return json({ error: 'ارائه‌دهنده یافت نشد.', code: 'INVALID_PROVIDER' }, 400)
      const { row, cfg } = loaded
      // Hard gates before any provider call. Amounts/references always come from the
      // stored order row below — never from the client.
      if (row.enabled !== true) return json({ error: 'این درگاه پرداخت فعلاً فعال نیست.', code: 'PROVIDER_DISABLED' }, 409)
      if (!loaded.contractVerified) return json({ error: 'قرارداد رسمی API این ارائه‌دهنده هنوز تأیید نشده است.', code: 'CONTRACT_NOT_VERIFIED' }, 409)
      if (!loaded.configured) return json({ error: 'پیکربندی این درگاه کامل نیست.', code: 'PROVIDER_NOT_CONFIGURED' }, 409)
      if (!cfg.callbackUrl) return json({ error: 'آدرس بازگشت درگاه در پنل مالک ثبت نشده است.', code: 'CALLBACK_NOT_CONFIGURED' }, 409)
      if (row.mode !== 'live') return json({ error: 'محیط این درگاه Live نیست؛ پرداخت مشتری فقط در محیط واقعی ممکن است.', code: 'ENVIRONMENT_NOT_LIVE' }, 409)
      if (row.commercial_status !== 'active') return json({ error: 'این پرداخت پس از تکمیل قرارداد و تنظیمات ارائه‌دهنده فعال می‌شود.', code: 'COMMERCIAL_NOT_ACTIVE' }, 409)
      if (row.customer_visible !== true) return json({ error: 'این روش پرداخت در تسویه نمایش داده نمی‌شود.', code: 'NOT_CUSTOMER_VISIBLE' }, 409)
      const orderRes = await rest(`yehja_orders?select=id,order_number,total_amount,status,payment_status,data&user_id=eq.${encodeURIComponent(String(profile.id))}&id=eq.${encodeURIComponent(orderId)}&limit=1`)
      const orderRows = orderRes.ok ? (await orderRes.json().catch(() => [])) as Array<Record<string, unknown>> : []
      const orderRow = orderRows[0]
      if (!orderRow) return json({ error: 'سفارش یافت نشد.', code: 'ORDER_NOT_FOUND' }, 404)
      if (String(orderRow.payment_status ?? '') === 'paid') return json({ error: 'این سفارش قبلاً پرداخت شده است.', code: 'ALREADY_PAID' }, 409)
      const placed = placedOrderFromRow(orderRow as { id: string; order_number?: string | null; total_amount?: number | null; status?: string | null; payment_status?: string | null; created_at?: string | null; data?: unknown })
      if (!placed) return json({ error: 'دادهٔ سفارش قابل خواندن نیست؛ پرداخت ساخته نشد.', code: 'ORDER_UNREADABLE' }, 500)
      const amountRial = tomanToRial(placed.total)
      if (amountRial === null || amountRial <= 0) return json({ error: 'مبلغ سفارش معتبر نیست.', code: 'INVALID_AMOUNT' }, 409)
      // N-1/N-4: the reservation row is inserted BEFORE eligibility or any
      // other provider network call. One active attempt per order+provider is
      // enforced by the partial unique indexes in the migration
      // (yehja_payment_tx_order_provider_active_unique), not by this
      // read-before-insert check.
      // Idempotency lookups are scoped to user+order+provider; a key reused
      // with an incompatible scope is a deterministic 409 and another user's
      // transaction is never returned.
      const dedupeTxJson = (tx: PaymentTxRow) => json({ ok: true, deduplicated: true, transactionId: tx.id, redirectUrl: tx.redirect_url, status: tx.status, provider: providerKey })
      const fetchScopedIdemTx = async (): Promise<PaymentTxRow | null> => {
        const res = await rest(`yehja_payment_transactions?select=*&idempotency_key=eq.${encodeURIComponent(idem)}&user_id=eq.${encodeURIComponent(String(profile.id))}&order_id=eq.${encodeURIComponent(orderId)}&provider_key=eq.${encodeURIComponent(providerKey)}&limit=1`).catch(() => null)
        if (!res?.ok) return null
        const rows = (await res.json().catch(() => [])) as PaymentTxRow[]
        return Array.isArray(rows) && rows[0] ? rows[0] : null
      }
      const fetchIdemProbe = async (): Promise<{ user_id?: unknown; order_id?: unknown; provider_key?: unknown } | null> => {
        const res = await rest(`yehja_payment_transactions?select=user_id,order_id,provider_key&idempotency_key=eq.${encodeURIComponent(idem)}&limit=1`).catch(() => null)
        if (!res?.ok) return null
        const rows = (await res.json().catch(() => [])) as Array<{ user_id?: unknown; order_id?: unknown; provider_key?: unknown }>
        return Array.isArray(rows) && rows[0] ? rows[0] : null
      }
      const fetchActiveTx = async (): Promise<PaymentTxRow | null> => {
        const res = await rest(`yehja_payment_transactions?select=*&order_id=eq.${encodeURIComponent(orderId)}&provider_key=eq.${encodeURIComponent(providerKey)}&status=in.(${ACTIVE_TX_STATUSES.join(',')})&order=created_at.desc&limit=1`).catch(() => null)
        if (!res?.ok) return null
        const rows = (await res.json().catch(() => [])) as PaymentTxRow[]
        return Array.isArray(rows) && rows[0] ? rows[0] : null
      }
      const fetchUncertainTx = async (): Promise<PaymentTxRow | null> => {
        // Any uncertain reconciliation (creation/cancel/verify/settle) retains
        // the reservation; the DB partial index enforces the same rule.
        const res = await rest(`yehja_payment_transactions?select=*&order_id=eq.${encodeURIComponent(orderId)}&provider_key=eq.${encodeURIComponent(providerKey)}&status=eq.reconciliation_required&order=created_at.desc&limit=20`).catch(() => null)
        if (!res?.ok) return null
        const rows = (await res.json().catch(() => [])) as PaymentTxRow[]
        return (Array.isArray(rows) ? rows : []).find((r) => String(r.failure_code ?? '').includes('UNCERTAIN')) ?? null
      }
      const caps = adapter.getCapabilities()
      const CREATE_TICKET_LEASE_SECONDS = 120
      // Drives one reserved transaction to a provider ticket. Safe to call on
      // retry after a process interruption: the persisted merchant_reference
      // is reused, and only the current lease owner may call the provider or
      // persist its result — other retries return the existing transaction.
      // Exactly-once provider creation cannot be guaranteed against a crash
      // after the provider processed a request but before we persisted it;
      // that window is handled as uncertain creation under the same
      // merchant_reference, never as a blind second ticket.
      const createTicketForTx = async (initial: PaymentTxRow): Promise<Response> => {
        const tx = (await getPaymentTxById(initial.id).catch(() => null)) ?? initial
        if (tx.provider_payment_token || tx.redirect_url) {
          if (tx.status === 'payment_requested') {
            const toRedirect = await rpcPaymentSetStatus(tx.id, ['payment_requested'], 'redirect_pending', null, null)
            if (toRedirect.ok) {
              await audit(profile, 'payment_created', tx.id, { provider: providerKey, orderId, amountToman: placed.total })
              return json({ ok: true, deduplicated: true, transactionId: tx.id, redirectUrl: tx.redirect_url, status: 'redirect_pending', provider: providerKey })
            }
          }
          return dedupeTxJson(tx)
        }
        if (!['created', 'eligibility_pending', 'eligibility_approved', 'payment_requested'].includes(tx.status)) return dedupeTxJson(tx)
        let cur = tx.status
        if (caps.eligibility) {
          if (cur === 'created') {
            const toEligPending = await rpcPaymentSetStatus(tx.id, ['created'], 'eligibility_pending', null, null)
            if (!toEligPending.ok) return dedupeTxJson(tx)
            cur = 'eligibility_pending'
          }
          if (cur === 'eligibility_pending') {
            const el = await adapter.checkEligibility(cfg, amountRial)
            if (!el.ok) {
              const failTx = await rpcPaymentSetStatus(tx.id, ['eligibility_pending'], 'failed', el.code, el.message.slice(0, 300))
              if (!failTx.ok) { const fresh = await getPaymentTxById(tx.id).catch(() => null); return fresh ? dedupeTxJson(fresh) : dedupeTxJson(tx) }
              return json({ error: el.message, code: el.code, transactionId: tx.id }, el.code === 'BLOCKED_PENDING_OFFICIAL_SPEC' ? 409 : 502)
            }
            if (!el.data.eligible) {
              const failTx = await rpcPaymentSetStatus(tx.id, ['eligibility_pending'], 'failed', 'NOT_ELIGIBLE', 'مبلغ این سفارش برای پرداخت اقساطی این ارائه‌دهنده واجد شرایط نیست.')
              if (!failTx.ok) { const fresh = await getPaymentTxById(tx.id).catch(() => null); return fresh ? dedupeTxJson(fresh) : dedupeTxJson(tx) }
              return json({ error: 'مبلغ این سفارش برای پرداخت اقساطی این ارائه‌دهنده واجد شرایط نیست.', code: 'NOT_ELIGIBLE', transactionId: tx.id }, 409)
            }
            const toEligApproved = await rpcPaymentSetStatus(tx.id, ['eligibility_pending'], 'eligibility_approved', null, null)
            if (!toEligApproved.ok) return dedupeTxJson(tx)
            cur = 'eligibility_approved'
          }
        }
        // A2/F-A2-1: exclusive lease claim (atomic compare-and-set in the
        // database), then a durable provider-call intent recorded under the
        // live lease IMMEDIATELY before any provider network activity (OAuth
        // and ticket creation included). A live lease owned by another
        // worker denies the claim even if that worker is merely paused. An
        // expired lease is reclaimable ONLY if no provider-call intent was
        // recorded; with an intent outstanding the claim is denied P0038 and
        // the transaction is routed to reconciliation — a second external
        // request is never issued. The same persisted merchant_reference is
        // reused across recovery. External exactly-once cannot be guaranteed
        // across a crash after provider success (no provider idempotency
        // contract is claimed here); at-most-one-request plus reconciliation
        // is the durable boundary.
        const claimToken = 'lease-' + crypto.randomUUID()
        const claimExpected = cur === 'payment_requested' ? ['payment_requested'] : caps.eligibility ? ['eligibility_approved'] : ['created']
        const claim = await rpcClaimCreation(tx.id, claimExpected, 'payment_requested', claimToken, CREATE_TICKET_LEASE_SECONDS)
        if (!claim.ok) {
          const fresh = await getPaymentTxById(tx.id).catch(() => null)
          return fresh ? dedupeTxJson(fresh) : dedupeTxJson(tx)
        }
        const intent = await rpcRecordCallIntent(tx.id, claimToken)
        if (!intent.ok) {
          // Lease lost/expired between claim and intent, or another worker's
          // intent already stands: this worker must NOT initiate any provider
          // request. Return the current durable state.
          const fresh = await getPaymentTxById(tx.id).catch(() => null)
          return fresh ? dedupeTxJson(fresh) : json({ error: 'مالکیت ایجاد پرداخت از دست رفت.', code: 'LEASE_LOST', transactionId: tx.id }, 409)
        }
        const createRes = await adapter.createPayment(cfg, {
          amountToman: placed.total,
          merchantReference: tx.merchant_reference,
          cellNumberFa: phone ?? '',
          callbackUrl: buildCallbackUrl(cfg, providerKey, tx.merchant_reference),
          customerName: String(profile.name ?? profile.first_name ?? '').slice(0, 120),
          discountToman: placed.discount,
          items: placed.items.map((it) => ({ code: it.id, title: it.title, qty: it.qty, unitPriceToman: it.unitPrice })),
          address: placed.addressLine,
        })
        if (!createRes.ok) {
          if (createRes.uncertain) {
            const failTx = await rpcSetStatusWithLease(tx.id, ['payment_requested'], 'reconciliation_required', 'PAYMENT_CREATE_UNCERTAIN', 'نتیجهٔ ساخت پرداخت نزد ارائه‌دهنده نامشخص است؛ پرداخت تکراری ساخته نشد.', claimToken)
            if (!failTx.ok) { const fresh = await getPaymentTxById(tx.id).catch(() => null); return fresh ? dedupeTxJson(fresh) : json({ error: 'مالکیت ایجاد پرداخت از دست رفت.', code: 'LEASE_LOST', transactionId: tx.id }, 409) }
            return json({ error: 'نتیجهٔ ساخت پرداخت نامشخص است؛ سفارش پرداخت‌شده تلقی نمی‌شود و نیازمند بررسی است.', code: 'PAYMENT_CREATE_UNCERTAIN', transactionId: tx.id }, 502)
          }
          const failTx = await rpcSetStatusWithLease(tx.id, ['payment_requested'], 'failed', createRes.code, createRes.message.slice(0, 300), claimToken)
          if (!failTx.ok) { const fresh = await getPaymentTxById(tx.id).catch(() => null); return fresh ? dedupeTxJson(fresh) : json({ error: 'مالکیت ایجاد پرداخت از دست رفت.', code: 'LEASE_LOST', transactionId: tx.id }, 409) }
          return json({ error: createRes.message, code: createRes.code, transactionId: tx.id }, createRes.code === 'BLOCKED_PENDING_OFFICIAL_SPEC' ? 409 : 502)
        }
        const persistRes = await rpcPersistTicket(tx.id, claimToken, createRes.data.providerPaymentToken, createRes.data.providerTransactionId, createRes.data.redirectUrl)
        if (!persistRes.ok) {
          if (persistRes.leaseLost) {
            // A newer worker owns (or completed) this creation: never
            // overwrite its persisted ticket or state with our stale result.
            const fresh = await getPaymentTxById(tx.id).catch(() => null)
            return fresh ? dedupeTxJson(fresh) : json({ error: 'مالکیت ایجاد پرداخت از دست رفت.', code: 'LEASE_LOST', transactionId: tx.id }, 409)
          }
          // Ticket may exist at the provider but was not persisted: treat as
          // uncertain creation (the reservation index blocks any second
          // ticket for this order+provider until reconciliation).
          const uncertainTx = await rpcSetStatusWithLease(tx.id, ['payment_requested'], 'reconciliation_required', 'PAYMENT_CREATE_UNCERTAIN', 'ذخیرهٔ نتیجهٔ ساخت پرداخت نزد ارائه‌دهنده ناموفق بود؛ پرداخت تکراری ساخته نشد.', claimToken)
          if (!uncertainTx.ok) { const fresh = await getPaymentTxById(tx.id).catch(() => null); return fresh ? dedupeTxJson(fresh) : json({ error: 'مالکیت ایجاد پرداخت از دست رفت.', code: 'LEASE_LOST', transactionId: tx.id }, 409) }
          return json({ error: 'نتیجهٔ ساخت پرداخت نامشخص است؛ سفارش پرداخت‌شده تلقی نمی‌شود و نیازمند بررسی است.', code: 'PAYMENT_CREATE_UNCERTAIN', transactionId: tx.id }, 502)
        }
        const toRedirect = await rpcSetStatusWithLease(tx.id, ['payment_requested'], 'redirect_pending', null, null, claimToken)
        if (!toRedirect.ok) {
          const fresh = await getPaymentTxById(tx.id).catch(() => null)
          return fresh ? dedupeTxJson(fresh) : json({ error: 'وضعیت تراکنش پرداخت قابل به‌روزرسانی نیست.', code: 'TX_STATE_FAILED', transactionId: tx.id }, 500)
        }
        await audit(profile, 'payment_created', tx.id, { provider: providerKey, orderId, amountToman: placed.total })
        return json({ ok: true, transactionId: tx.id, redirectUrl: createRes.data.redirectUrl, provider: providerKey })
      }
      const scopedHit = await fetchScopedIdemTx()
      if (scopedHit) return createTicketForTx(scopedHit)
      if (await fetchIdemProbe()) return json({ error: 'کلید idempotency قبلاً با مشخصات دیگری استفاده شده است.', code: 'IDEMPOTENCY_KEY_REUSED' }, 409)
      const activeHit = await fetchActiveTx()
      if (activeHit) return createTicketForTx(activeHit)
      const uncertainHit = await fetchUncertainTx()
      if (uncertainHit) return dedupeTxJson(uncertainHit)
      // F-B1: the merchant reference carries a 64-bit cryptographic suffix so it
      // cannot be guessed from the (sequential, often disclosed) order number.
      // It is persisted once on the transaction row before any provider call:
      // same-key retries and the active-transaction dedupe above recover
      // exactly this reference. Per attempt the reference is unique (random +
      // DB UNIQUE backstop). Length stays far below the DigiPay 100-char limit.
      const newMerchantReference = () => {
        const rand = Array.from(crypto.getRandomValues(new Uint8Array(8))).map((b) => b.toString(16).padStart(2, '0')).join('')
        return `yh-${placed.code}-${rand}`.slice(0, 90)
      }
      const txId = 'pay-' + crypto.randomUUID().replace(/-/g, '').slice(0, 20)
      const insertTx = (reference: string) => rest('yehja_payment_transactions', {
        method: 'POST',
        body: JSON.stringify({
          id: txId, order_id: orderId, user_id: String(profile.id), provider_key: providerKey,
          environment: row.mode, status: 'created', amount: placed.total, currency: 'IRT',
          provider_amount: amountRial, provider_currency: 'IRR', merchant_reference: reference,
          idempotency_key: idem,
        }),
        headers: { Prefer: 'return=representation' },
      })
      let merchantReference = newMerchantReference()
      let insRes = await insertTx(merchantReference)
      if (!insRes.ok) {
        // Lost the atomic reservation (partial unique index) or hit another
        // unique constraint: resolve deterministically from scoped re-queries.
        // Another user's row is never returned (N-4).
        const scopedAgain = await fetchScopedIdemTx()
        if (scopedAgain) return dedupeTxJson(scopedAgain)
        if (await fetchIdemProbe()) return json({ error: 'کلید idempotency قبلاً با مشخصات دیگری استفاده شده است.', code: 'IDEMPOTENCY_KEY_REUSED' }, 409)
        const activeAgain = await fetchActiveTx()
        if (activeAgain) return dedupeTxJson(activeAgain)
        const uncertainAgain = await fetchUncertainTx()
        if (uncertainAgain) return dedupeTxJson(uncertainAgain)
        // Random merchant-reference collision: retry exactly once, fresh ref.
        merchantReference = newMerchantReference()
        insRes = await insertTx(merchantReference)
        if (!insRes.ok) {
          const activeFinal = await fetchActiveTx()
          if (activeFinal) return dedupeTxJson(activeFinal)
          const uncertainFinal = await fetchUncertainTx()
          if (uncertainFinal) return dedupeTxJson(uncertainFinal)
          return json({ error: 'ساخت تراکنش پرداخت ناموفق بود.', code: 'TX_CREATE_FAILED' }, 502)
        }
      }
      const insertedRows = (await insRes.json().catch(() => [])) as PaymentTxRow[]
      const insertedTx = (Array.isArray(insertedRows) && insertedRows[0] ? insertedRows[0] : {
        id: txId, order_id: orderId, user_id: String(profile.id), provider_key: providerKey,
        environment: row.mode, status: 'created', amount: placed.total, currency: 'IRT',
        provider_amount: amountRial, provider_currency: 'IRR', merchant_reference: merchantReference,
        idempotency_key: idem, provider_transaction_id: null, provider_payment_token: null,
        provider_reference: null, redirect_url: null, purchase_type: null, callback_received_at: null,
        verified_at: null, settled_at: null, failure_code: null, safe_failure_message: null,
        created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      }) as PaymentTxRow
      return createTicketForTx(insertedTx)
    }
    if (action === 'payment_status_my' && req.method === 'GET') {
      const txId = cleanStr(url.searchParams.get('transactionId'), 120) ?? ''
      if (!txId) return json({ error: 'شناسه تراکنش الزامی است.', code: 'INVALID_REQUEST' }, 400)
      const res = await rest(`yehja_payment_transactions?select=*&id=eq.${encodeURIComponent(txId)}&user_id=eq.${encodeURIComponent(String(profile.id))}&limit=1`)
      const rows = res.ok ? (await res.json().catch(() => [])) as PaymentTxRow[] : []
      if (!rows[0]) return json({ error: 'تراکنش یافت نشد.', code: 'TX_NOT_FOUND' }, 404)
      return json({ ok: true, transaction: txSafeView(rows[0]) })
    }
    if (action === 'payment_transactions_list' && req.method === 'GET') {
      if (!isOwner) return json({ error: 'forbidden: owner only' }, 403)
      const providerIn = cleanStr(url.searchParams.get('provider'), 40) ?? ''
      const statusIn = cleanStr(url.searchParams.get('status'), 40) ?? ''
      let path = 'yehja_payment_transactions?select=*&order=created_at.desc&limit=50'
      if (PAYMENT_PROVIDER_KEYS.includes(providerIn)) path += '&provider_key=eq.' + encodeURIComponent(providerIn)
      if (/^[a-z_]+$/.test(statusIn)) path += '&status=eq.' + encodeURIComponent(statusIn)
      const res = await rest(path)
      const rows = res.ok ? (await res.json().catch(() => [])) as PaymentTxRow[] : []
      const refundsRes = await rest('yehja_payment_refunds?select=*&order=created_at.desc&limit=20').catch(() => null)
      const refundRows = refundsRes?.ok ? (await refundsRes.json().catch(() => [])) as PaymentRefundRow[] : []
      return json({ ok: true, transactions: (Array.isArray(rows) ? rows : []).map(txSafeView), refunds: (Array.isArray(refundRows) ? refundRows : []).map(refundSafeView) })
    }
    if (action === 'payment_reconciliation_list' && req.method === 'GET') {
      if (!isOwner) return json({ error: 'forbidden: owner only' }, 403)
      const res = await rest('yehja_payment_transactions?select=*&status=eq.reconciliation_required&order=created_at.desc&limit=50')
      const rows = res.ok ? (await res.json().catch(() => [])) as PaymentTxRow[] : []
      return json({ ok: true, transactions: (Array.isArray(rows) ? rows : []).map(txSafeView) })
    }
    if (action === 'payment_refund_create' && req.method === 'POST') {
      if (!isOwner) return json({ error: 'forbidden: owner only' }, 403)
      const body = await req.json().catch(() => ({} as Record<string, unknown>))
      const txId = cleanStr(body?.transactionId, 120) ?? ''
      const idem = typeof body?.idempotencyKey === 'string' ? body.idempotencyKey.trim() : ''
      if (!txId || !PAYMENT_IDEM_RE.test(idem)) return json({ error: 'شناسه تراکنش یا کلید idempotency نامعتبر است.', code: 'INVALID_REQUEST' }, 400)
      const tx = await getPaymentTxById(txId)
      if (!tx) return json({ error: 'تراکنش یافت نشد.', code: 'TX_NOT_FOUND' }, 404)
      // Idempotency first: a retry with the same key returns the original refund
      // even though the transaction has since moved to refund_pending.
      const byIdemRes = await rest(`yehja_payment_refunds?select=*&idempotency_key=eq.${encodeURIComponent(idem)}&transaction_id=eq.${encodeURIComponent(txId)}&limit=1`).catch(() => null)
      if (byIdemRes?.ok) {
        const rows = (await byIdemRes.json().catch(() => [])) as PaymentRefundRow[]
        if (rows[0]) {
          if (body?.amountToman !== undefined && Number(rows[0].amount) !== Number(body.amountToman)) {
            return json({ error: 'کلید idempotency قبلاً با مبلغ دیگری استفاده شده است.', code: 'IDEMPOTENCY_KEY_REUSED' }, 409)
          }
          return json({ ok: true, deduplicated: true, refund: refundSafeView(rows[0]) })
        }
      }
      const refundIdemProbeRes = await rest(`yehja_payment_refunds?select=transaction_id&idempotency_key=eq.${encodeURIComponent(idem)}&limit=1`).catch(() => null)
      if (refundIdemProbeRes?.ok) {
        const probeRows = (await refundIdemProbeRes.json().catch(() => [])) as Array<{ transaction_id?: unknown }>
        if (Array.isArray(probeRows) && probeRows[0]) {
          return json({ error: 'کلید idempotency قبلاً برای تراکنش دیگری استفاده شده است.', code: 'IDEMPOTENCY_KEY_REUSED' }, 409)
        }
      }
      if (!['verified', 'settled', 'partially_refunded'].includes(tx.status)) return json({ error: 'این تراکنش قابل عودت نیست (پرداخت نهایی نشده است).', code: 'TX_NOT_REFUNDABLE' }, 409)
      const providerKey = tx.provider_key
      const loaded = await loadProviderConfig(providerKey)
      if (!loaded) return json({ error: 'ارائه‌دهنده یافت نشد.', code: 'INVALID_PROVIDER' }, 400)
      const adapter = PAYMENT_ADAPTERS[providerKey]
      const caps = adapter.getCapabilities()
      const refundsRes = await rest(`yehja_payment_refunds?select=provider_amount,status&transaction_id=eq.${encodeURIComponent(txId)}&limit=50`).catch(() => null)
      const priorRefunds = refundsRes?.ok ? (await refundsRes.json().catch(() => [])) as Array<{ provider_amount: number; status: string }> : []
      const usedRial = (Array.isArray(priorRefunds) ? priorRefunds : []).filter((r) => ['pending', 'processing', 'succeeded', 'reconciliation_required'].includes(r.status)).reduce((sum, r) => sum + Number(r.provider_amount ?? 0), 0) // F-B5: uncertain refunds keep their reservation until an inquiry resolves them
      const remainingRial = Number(tx.provider_amount) - usedRial
      const amountTomanIn = body?.amountToman
      const amountToman = amountTomanIn === undefined ? Math.floor(remainingRial / 10) : (typeof amountTomanIn === 'number' ? amountTomanIn : NaN)
      const amountRial = tomanToRial(amountToman)
      if (amountRial === null || amountRial <= 0) return json({ error: 'مبلغ عودت نامعتبر است.', code: 'INVALID_AMOUNT' }, 400)
      if (amountRial > remainingRial) return json({ error: 'مبلغ عودت از مانده قابل‌عودت بیشتر است.', code: 'REFUND_EXCEEDS_BALANCE' }, 409)
      if (!caps.partialRefund && amountRial !== Number(tx.provider_amount)) {
        return json({ error: 'عودت جزئی برای این ارائه‌دهنده پشتیبانی نمی‌شود؛ فقط عودت کامل ممکن است.', code: 'PARTIAL_REFUND_UNSUPPORTED' }, 409)
      }
      const refundId = 'ref-' + crypto.randomUUID().replace(/-/g, '').slice(0, 20)
      const refundRandom = Array.from(crypto.getRandomValues(new Uint8Array(4))).map((b) => b.toString(16).padStart(2, '0')).join('')
      const refundReference = `${tx.merchant_reference}-rf${refundRandom}`.slice(0, 90)
      const insRes = await rest('yehja_payment_refunds', {
        method: 'POST',
        body: JSON.stringify({
          id: refundId, transaction_id: txId, order_id: tx.order_id, provider_key: providerKey,
          refund_reference: refundReference, idempotency_key: idem, amount: amountToman, currency: 'IRT',
          provider_amount: amountRial, provider_currency: 'IRR', status: 'pending',
        }),
        headers: { Prefer: 'return=representation' },
      })
      if (!insRes.ok) {
        // A4: a concurrent same-key insert may have won the race. Re-query
        // with transaction-scoped criteria instead of a spurious 502.
        const againRes = await rest(`yehja_payment_refunds?select=*&idempotency_key=eq.${encodeURIComponent(idem)}&transaction_id=eq.${encodeURIComponent(txId)}&limit=1`).catch(() => null)
        if (againRes?.ok) {
          const againRows = (await againRes.json().catch(() => [])) as PaymentRefundRow[]
          if (Array.isArray(againRows) && againRows[0]) {
            if (body?.amountToman !== undefined && Number(againRows[0].amount) !== Number(body.amountToman)) {
              return json({ error: 'کلید idempotency قبلاً با مبلغ دیگری استفاده شده است.', code: 'IDEMPOTENCY_KEY_REUSED' }, 409)
            }
            return json({ ok: true, deduplicated: true, refund: refundSafeView(againRows[0]) })
          }
        }
        const againProbeRes = await rest(`yehja_payment_refunds?select=transaction_id&idempotency_key=eq.${encodeURIComponent(idem)}&limit=1`).catch(() => null)
        if (againProbeRes?.ok) {
          const againProbeRows = (await againProbeRes.json().catch(() => [])) as Array<{ transaction_id?: unknown }>
          if (Array.isArray(againProbeRows) && againProbeRows[0]) {
            return json({ error: 'کلید idempotency قبلاً برای تراکنش دیگری استفاده شده است.', code: 'IDEMPOTENCY_KEY_REUSED' }, 409)
          }
        }
        return json({ error: 'ثبت درخواست عودت ناموفق بود.', code: 'REFUND_CREATE_FAILED' }, 502)
      }
      // F-B4: reserve the refundable balance atomically BEFORE any provider call.
      // A concurrent refund — even with a different idempotency key — loses this
      // guarded transition and is rejected without touching the provider, so two
      // in-flight refunds can never spend the same balance twice.
      const reserve = await rpcPaymentSetStatus(txId, ['verified', 'settled', 'partially_refunded'], 'refund_pending', null, null)
      if (!reserve.ok) {
        // A3: the losing refund row MUST NOT stay falsely pending — it would
        // keep counting against the balance and block the parent forever.
        // No provider call was made for this refund. Retry the marking once;
        // if persistence still fails, surface a safe error (the pending row
        // remains visible and inquiry-resolvable; the winner is untouched).
        let loserMarked = false
        for (let attempt = 0; attempt < 2 && !loserMarked; attempt++) {
          const loserPatchRes = await rest(`yehja_payment_refunds?id=eq.${encodeURIComponent(refundId)}`, { method: 'PATCH', body: JSON.stringify({ status: 'failed', safe_failure_message: 'رزرو هم‌زمان عودت با درخواست دیگری تداخل داشت؛ هیچ فراخوانی به ارائه‌دهنده انجام نشد.', updated_at: new Date().toISOString() }), headers: { Prefer: 'return=minimal' } }).catch(() => null)
          loserMarked = loserPatchRes?.ok === true
        }
        if (!loserMarked) return json({ error: 'ثبت نتیجهٔ تداخل رزرو عودت ناموفق بود؛ از بخش تطبیق پیگیری کنید و درخواست جدید نسازید.', code: 'REFUND_PERSIST_FAILED', refundId }, 502)
        return json({ error: 'درخواست عودت دیگری برای این تراکنش در حال انجام است.', code: 'REFUND_RESERVATION_CONFLICT' }, 409)
      }
      const refundRes = await adapter.refundPayment(loaded.cfg, {
        refundReference, amountRial, fullAmountRial: Number(tx.provider_amount),
        merchantReference: tx.merchant_reference, providerTransactionId: tx.provider_transaction_id,
        providerPaymentToken: tx.provider_payment_token, purchaseType: tx.purchase_type,
      })
      if (!refundRes.ok) {
        if (refundRes.uncertain) {
          const uncertainPatchRes = await rest(`yehja_payment_refunds?id=eq.${encodeURIComponent(refundId)}`, { method: 'PATCH', body: JSON.stringify({ status: 'reconciliation_required', safe_failure_message: refundRes.message.slice(0, 300), updated_at: new Date().toISOString() }), headers: { Prefer: 'return=minimal' } }).catch(() => null)
          if (!uncertainPatchRes?.ok) return json({ error: 'ذخیرهٔ نتیجهٔ عودت ناموفق بود؛ تراکنش در حالت رزرو باقی ماند و نیازمند بررسی است.', code: 'REFUND_PERSIST_FAILED', refundId }, 502)
          return json({ error: 'نتیجهٔ ثبت عودت نزد ارائه‌دهنده نامشخص است؛ درخواست جدید نسازید و از بخش تطبیق پیگیری کنید.', code: refundRes.code, refundId }, 502)
        }
        const failedPatchRes = await rest(`yehja_payment_refunds?id=eq.${encodeURIComponent(refundId)}`, { method: 'PATCH', body: JSON.stringify({ status: 'failed', safe_failure_message: refundRes.message.slice(0, 300), updated_at: new Date().toISOString() }), headers: { Prefer: 'return=minimal' } }).catch(() => null)
        if (!failedPatchRes?.ok) return json({ error: 'ذخیرهٔ نتیجهٔ عودت ناموفق بود؛ وضعیت برای بررسی تطبیق باقی ماند.', code: 'REFUND_PERSIST_FAILED', refundId }, 502)
        // Definite failure only (F-A3-2): restore the parent from FRESH
        // persisted refunds via the shared recompute helper (sibling guard,
        // refund_pending-only, result checked). A transient failure here is
        // surfaced as 502 and is retryable: replaying this terminal refund's
        // status inquiry recomputes the parent safely.
        const restoredParent = await restoreRefundParent(txId, refundId)
        if (!restoredParent.ok) return json({ error: 'ذخیرهٔ نتیجهٔ عودت ناموفق بود؛ وضعیت تراکنش والد نیازمند تلاش مجدد است.', code: 'REFUND_PERSIST_FAILED', refundId }, 502)
        return json({ error: refundRes.message, code: refundRes.code, refundId }, refundRes.code === 'BLOCKED_PENDING_OFFICIAL_SPEC' ? 409 : 502)
      }
      const processingPatchRes = await rest(`yehja_payment_refunds?id=eq.${encodeURIComponent(refundId)}`, { method: 'PATCH', body: JSON.stringify({ status: 'processing', provider_reference: refundRes.data.providerReference, updated_at: new Date().toISOString() }), headers: { Prefer: 'return=minimal' } }).catch(() => null)
      if (!processingPatchRes?.ok) return json({ error: 'عودت نزد ارائه‌دهنده ثبت شد اما ذخیرهٔ وضعیت آن ناموفق بود؛ از بخش تطبیق پیگیری کنید و درخواست جدید نسازید.', code: 'REFUND_PERSIST_FAILED', refundId }, 502)
      // The transaction is already in refund_pending (reserved before the call, F-B4).
      await audit(profile, 'payment_refund_created', refundId, { transactionId: txId, provider: providerKey, amountToman })
      const savedRes = await rest(`yehja_payment_refunds?select=*&id=eq.${encodeURIComponent(refundId)}&limit=1`).catch(() => null)
      const saved = savedRes?.ok ? ((await savedRes.json().catch(() => [])) as PaymentRefundRow[])[0] : null
      return json({ ok: true, refund: saved ? refundSafeView(saved) : { id: refundId, status: 'processing' } })
    }
    if (action === 'payment_refund_status' && req.method === 'POST') {
      if (!isOwner) return json({ error: 'forbidden: owner only' }, 403)
      const body = await req.json().catch(() => ({} as Record<string, unknown>))
      const refundId = cleanStr(body?.refundId, 120) ?? ''
      if (!refundId) return json({ error: 'شناسه عودت الزامی است.', code: 'INVALID_REQUEST' }, 400)
      const rfRes = await rest(`yehja_payment_refunds?select=*&id=eq.${encodeURIComponent(refundId)}&limit=1`)
      const rfRows = rfRes.ok ? (await rfRes.json().catch(() => [])) as PaymentRefundRow[] : []
      const refund = rfRows[0]
      if (!refund) return json({ error: 'عودت یافت نشد.', code: 'REFUND_NOT_FOUND' }, 404)
      // N-2: a terminal refund is immutable history. Replaying its inquiry must
      // not call the provider and must never touch the parent transaction —
      // in particular it can never release a newer refund's reservation.
      if (refund.status === 'succeeded' || refund.status === 'failed') {
        // F-A3-2: terminal replay also retries parent recomputation (a prior
        // restore may have failed transiently). The helper only ever moves
        // the parent out of refund_pending and respects sibling reservations,
        // so replaying an old refund can never overwrite a newer refund.
        const restoredParent = await restoreRefundParent(refund.transaction_id, refundId)
        if (!restoredParent.ok) return json({ error: 'به‌روزرسانی وضعیت تراکنش والد ناموفق بود؛ تلاش مجدد کنید.', code: 'REFUND_PERSIST_FAILED', refundId }, 502)
        return json({ ok: true, refundId, status: refund.status, deduplicated: true })
      }
      const tx = await getPaymentTxById(refund.transaction_id)
      if (!tx) return json({ error: 'تراکنش یافت نشد.', code: 'TX_NOT_FOUND' }, 404)
      const loaded = await loadProviderConfig(refund.provider_key)
      if (!loaded) return json({ error: 'ارائه‌دهنده یافت نشد.', code: 'INVALID_PROVIDER' }, 400)
      const st = await PAYMENT_ADAPTERS[refund.provider_key].getRefundStatus(loaded.cfg, {
        refundReference: refund.refund_reference, purchaseType: tx.purchase_type, providerPaymentToken: tx.provider_payment_token,
      })
      if (!st.ok) return json({ error: st.message, code: st.code }, st.code === 'BLOCKED_PENDING_OFFICIAL_SPEC' ? 409 : 502)
      const nextStatus = st.data.status === 'succeeded' ? 'succeeded' : st.data.status === 'failed' ? 'failed' : 'processing'
      const refundPatchRes = await rest(`yehja_payment_refunds?id=eq.${encodeURIComponent(refundId)}`, { method: 'PATCH', body: JSON.stringify({ status: nextStatus, provider_reference: st.data.providerReference ?? refund.provider_reference, updated_at: new Date().toISOString() }), headers: { Prefer: 'return=minimal' } }).catch(() => null)
      if (!refundPatchRes?.ok) return json({ error: 'ذخیرهٔ وضعیت عودت ناموفق بود؛ وضعیت تراکنش والد تغییر نکرد.', code: 'REFUND_PERSIST_FAILED', refundId }, 502)
      if (nextStatus === 'succeeded') {
        // F-A3-2: shared fresh recompute (refund_pending-only, sibling-safe,
        // result checked). The refund row is already terminal-persisted, so a
        // transient failure here is retryable via terminal replay.
        const restoredParent = await restoreRefundParent(tx.id, refundId)
        if (!restoredParent.ok) return json({ error: 'به‌روزرسانی وضعیت تراکنش والد ناموفق بود؛ تلاش مجدد کنید.', code: 'REFUND_PERSIST_FAILED', refundId }, 502)
      }
      if (nextStatus === 'failed') {
        // F-B6/N-2/F-A3-2: a definitively failed refund frees its reservation
        // ONLY if no other non-terminal refund exists. Shared fresh recompute
        // (refund_pending-only, sibling-safe, result checked); transient
        // failures surface as 502 and are retryable via terminal replay.
        const restoredParent = await restoreRefundParent(tx.id, refundId)
        if (!restoredParent.ok) return json({ error: 'به‌روزرسانی وضعیت تراکنش والد ناموفق بود؛ تلاش مجدد کنید.', code: 'REFUND_PERSIST_FAILED', refundId }, 502)
      }
      await audit(profile, 'payment_refund_status', refundId, { status: nextStatus })
      return json({ ok: true, refundId, status: nextStatus })
    }
    if (action === 'payment_refund_recover' && req.method === 'POST') {
      // F-A3-1: owner-only recovery for refunds stuck in pending /
      // reconciliation_required whose reservation persistence failed (or
      // whose handler died before any provider call). Recovery is allowed
      // ONLY when the provider definitively has no such refund
      // (REFUND_NOT_FOUND) AND the row is at least
      // REFUND_RECOVERY_MIN_AGE_MS old (so an in-flight first attempt can
      // never be raced). The row is CAS-marked failed (status=eq.<current>)
      // so a concurrent handler is never clobbered; the parent is then
      // recomputed from fresh rows. Until recovery the amount stays counted
      // in usedRial — uncertainty is never silently released, and no money
      // moves here: the only provider interaction is the read-only inquiry.
      if (!isOwner) return json({ error: 'forbidden: owner only' }, 403)
      const REFUND_RECOVERY_MIN_AGE_MS = 15 * 60 * 1000
      const body = await req.json().catch(() => ({} as Record<string, unknown>))
      const refundId = cleanStr(body?.refundId, 120) ?? ''
      if (!refundId) return json({ error: 'شناسه عودت الزامی است.', code: 'INVALID_REQUEST' }, 400)
      const rfRes = await rest(`yehja_payment_refunds?select=*&id=eq.${encodeURIComponent(refundId)}&limit=1`)
      const rfRows = rfRes.ok ? (await rfRes.json().catch(() => [])) as PaymentRefundRow[] : []
      const refund = rfRows[0]
      if (!refund) return json({ error: 'عودت یافت نشد.', code: 'REFUND_NOT_FOUND' }, 404)
      if (refund.status === 'succeeded' || refund.status === 'failed') {
        const restoredParent = await restoreRefundParent(refund.transaction_id, refundId)
        if (!restoredParent.ok) return json({ error: 'به‌روزرسانی وضعیت تراکنش والد ناموفق بود؛ تلاش مجدد کنید.', code: 'REFUND_PERSIST_FAILED', refundId }, 502)
        return json({ ok: true, refundId, status: refund.status, deduplicated: true, recovered: false })
      }
      if (refund.status !== 'pending' && refund.status !== 'reconciliation_required') {
        return json({ error: 'این عودت در وضعیت processing است؛ از استعلام وضعیت استفاده کنید.', code: 'REFUND_RECOVERY_NOT_APPLICABLE' }, 409)
      }
      const createdMs = Date.parse(String(refund.created_at ?? ''))
      if (!Number.isFinite(createdMs) || Date.now() - createdMs < REFUND_RECOVERY_MIN_AGE_MS) {
        return json({ error: 'این درخواست عودت هنوز ممکن است در جریان باشد؛ بازیابی زودهنگام مجاز نیست.', code: 'RECOVERY_TOO_EARLY' }, 409)
      }
      const tx = await getPaymentTxById(refund.transaction_id)
      if (!tx) return json({ error: 'تراکنش یافت نشد.', code: 'TX_NOT_FOUND' }, 404)
      const loaded = await loadProviderConfig(refund.provider_key)
      if (!loaded) return json({ error: 'ارائه‌دهنده یافت نشد.', code: 'INVALID_PROVIDER' }, 400)
      const st = await PAYMENT_ADAPTERS[refund.provider_key].getRefundStatus(loaded.cfg, {
        refundReference: refund.refund_reference, purchaseType: tx.purchase_type, providerPaymentToken: tx.provider_payment_token,
      })
      if (st.ok) {
        return json({ error: 'عودت نزد ارائه‌دهنده وجود دارد؛ بازیابی دستی مجاز نیست و باید از استعلام وضعیت استفاده شود.', code: 'REFUND_EXISTS_AT_PROVIDER' }, 409)
      }
      if (st.code !== 'REFUND_NOT_FOUND') {
        return json({ error: st.message, code: st.code }, st.code === 'BLOCKED_PENDING_OFFICIAL_SPEC' ? 409 : 502)
      }
      const casRes = await rest(`yehja_payment_refunds?id=eq.${encodeURIComponent(refundId)}&status=eq.${encodeURIComponent(String(refund.status))}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'failed', safe_failure_message: 'بازیابی شد: ارائه‌دهنده هیچ عودتی برای این درخواست ندارد؛ هیچ پرداختی انجام نشده است.', updated_at: new Date().toISOString() }),
        headers: { Prefer: 'return=representation' },
      }).catch(() => null)
      if (!casRes?.ok) return json({ error: 'ذخیرهٔ بازیابی عودت ناموفق بود؛ تلاش مجدد کنید.', code: 'REFUND_PERSIST_FAILED', refundId }, 502)
      const casRows = (await casRes.json().catch(() => [])) as unknown[]
      if (!Array.isArray(casRows) || casRows.length !== 1) {
        return json({ error: 'وضعیت عودت هم‌زمان تغییر کرده است؛ بازیابی انجام نشد.', code: 'RECOVERY_CONFLICT' }, 409)
      }
      const restoredParent = await restoreRefundParent(refund.transaction_id, refundId)
      if (!restoredParent.ok) return json({ error: 'به‌روزرسانی وضعیت تراکنش والد ناموفق بود؛ تلاش مجدد کنید.', code: 'REFUND_PERSIST_FAILED', refundId }, 502)
      await audit(profile, 'payment_refund_recovered', refundId, { transactionId: refund.transaction_id, provider: refund.provider_key })
      return json({ ok: true, refundId, status: 'failed', recovered: true })
    }
    if (action === 'payment_cancel' && req.method === 'POST') {
      if (!isOwner) return json({ error: 'forbidden: owner only' }, 403)
      const body = await req.json().catch(() => ({} as Record<string, unknown>))
      const txId = cleanStr(body?.transactionId, 120) ?? ''
      const tx = txId ? await getPaymentTxById(txId) : null
      if (!tx) return json({ error: 'تراکنش یافت نشد.', code: 'TX_NOT_FOUND' }, 404)
      const loaded = await loadProviderConfig(tx.provider_key)
      if (!loaded) return json({ error: 'ارائه‌دهنده یافت نشد.', code: 'INVALID_PROVIDER' }, 400)
      const adapter = PAYMENT_ADAPTERS[tx.provider_key]
      // N-3: validate the cancellable state BEFORE any provider call, reserve
      // via a guarded transition to cancel_pending, and only then touch the
      // provider. Definite provider failure restores the exact prior status;
      // an uncertain outcome goes to reconciliation_required. A rejected
      // transition is always a 409 — never a false success.
      const PRE_VERIFICATION_CANCELLABLE = ['created', 'eligibility_pending', 'eligibility_approved', 'payment_requested', 'redirect_pending', 'callback_received', 'verification_pending']
      const useRevert = tx.status === 'verified' && typeof adapter.revertPayment === 'function'
      const cancellable = useRevert || (PRE_VERIFICATION_CANCELLABLE.includes(tx.status) && typeof adapter.cancelPayment === 'function')
      if (!cancellable) {
        await audit(profile, 'payment_cancel_conflict', txId, { provider: tx.provider_key, via: useRevert ? 'revert' : 'cancel', fromStatus: tx.status })
        return json({ error: 'وضعیت فعلی تراکنش اجازهٔ لغو نمی‌دهد.', code: 'CANCEL_STATE_CONFLICT', transactionId: txId }, 409)
      }
      const reserveCancel = await rpcPaymentSetStatus(txId, [tx.status], 'cancel_pending', null, null)
      if (!reserveCancel.ok) {
        await audit(profile, 'payment_cancel_conflict', txId, { provider: tx.provider_key, via: useRevert ? 'revert' : 'cancel', fromStatus: tx.status })
        return json({ error: 'وضعیت فعلی تراکنش اجازهٔ لغو نمی‌دهد (ممکن است هم‌زمان تغییر کرده باشد).', code: 'CANCEL_STATE_CONFLICT', transactionId: txId }, 409)
      }
      const res = useRevert && adapter.revertPayment
        ? await adapter.revertPayment(loaded.cfg, { providerPaymentToken: tx.provider_payment_token, merchantReference: tx.merchant_reference })
        : await adapter.cancelPayment(loaded.cfg, { providerPaymentToken: tx.provider_payment_token, merchantReference: tx.merchant_reference })
      if (!res.ok) {
        if (res.uncertain) {
          await rpcPaymentSetStatus(txId, ['cancel_pending'], 'reconciliation_required', 'CANCEL_UNCERTAIN', `${res.code}: ${res.message}`.slice(0, 300))
          return json({ error: res.message, code: res.code, transactionId: txId }, 502)
        }
        const restored = await rpcPaymentSetStatus(txId, ['cancel_pending'], tx.status, null, null)
        if (!restored.ok) {
          await audit(profile, 'payment_cancel_conflict', txId, { provider: tx.provider_key, via: useRevert ? 'revert' : 'cancel' })
          return json({ error: 'وضعیت فعلی تراکنش اجازهٔ لغو نمی‌دهد (ممکن است هم‌زمان تغییر کرده باشد).', code: 'CANCEL_STATE_CONFLICT', transactionId: txId }, 409)
        }
        return json({ error: res.message, code: res.code }, res.code === 'BLOCKED_PENDING_OFFICIAL_SPEC' || res.code === 'UNSUPPORTED' ? 409 : 502)
      }
      const cancelTx = await rpcPaymentSetStatus(txId, ['cancel_pending'], 'cancelled', 'OWNER_CANCELLED', 'تراکنش توسط مالک لغو شد.')
      if (!cancelTx.ok) {
        await audit(profile, 'payment_cancel_conflict', txId, { provider: tx.provider_key, via: useRevert ? 'revert' : 'cancel' })
        return json({ error: 'وضعیت فعلی تراکنش اجازهٔ لغو نمی‌دهد (ممکن است هم‌زمان تغییر کرده باشد).', code: 'CANCEL_STATE_CONFLICT', transactionId: txId }, 409)
      }
      await audit(profile, 'payment_cancelled', txId, { provider: tx.provider_key, via: useRevert ? 'revert' : 'cancel' })
      return json({ ok: true, transactionId: txId, status: 'cancelled' })
    }
    if (action === 'payment_deliver' && req.method === 'POST') {
      if (!isOwner) return json({ error: 'forbidden: owner only' }, 403)
      const body = await req.json().catch(() => ({} as Record<string, unknown>))
      const txId = cleanStr(body?.transactionId, 120) ?? ''
      const tx = txId ? await getPaymentTxById(txId) : null
      if (!tx) return json({ error: 'تراکنش یافت نشد.', code: 'TX_NOT_FOUND' }, 404)
      if (tx.status !== 'verified' && tx.status !== 'settled') return json({ error: 'این تراکنش هنوز پرداخت نهایی نشده است.', code: 'TX_NOT_VERIFIED' }, 409)
      const loaded = await loadProviderConfig(tx.provider_key)
      const adapter: PaymentProvider | undefined = loaded ? PAYMENT_ADAPTERS[tx.provider_key] : undefined
      if (!loaded || !adapter || typeof adapter.deliverPayment !== 'function') {
        return json({ error: 'ثبت تحویل برای این ارائه‌دهنده پشتیبانی نمی‌شود.', code: 'UNSUPPORTED' }, 409)
      }
      const orderRes = await rest(`yehja_orders?select=id,order_number,total_amount,status,payment_status,data&id=eq.${encodeURIComponent(tx.order_id)}&limit=1`).catch(() => null)
      const orderRows = orderRes?.ok ? (await orderRes.json().catch(() => [])) as Array<Record<string, unknown>> : []
      const placed = orderRows[0] ? placedOrderFromRow(orderRows[0] as { id: string; order_number?: string | null; total_amount?: number | null; status?: string | null; payment_status?: string | null; created_at?: string | null; data?: unknown }) : null
      if (!placed || !tx.provider_transaction_id) return json({ error: 'دادهٔ لازم برای ثبت تحویل موجود نیست.', code: 'DELIVERY_DATA_MISSING' }, 409)
      const res = await adapter.deliverPayment(loaded.cfg, {
        providerTransactionId: tx.provider_transaction_id,
        purchaseType: tx.purchase_type,
        invoiceNumber: placed.code,
        products: placed.items.map((it) => it.title),
        deliveryDateMs: Date.now(),
      })
      if (!res.ok) return json({ error: res.message, code: res.code }, res.uncertain ? 502 : 409)
      await recordPaymentEvent(tx.id, tx.provider_key, 'delivery', { invoiceNumber: placed.code, itemCount: placed.items.length })
      await audit(profile, 'payment_delivered', txId, { provider: tx.provider_key })
      return json({ ok: true, transactionId: txId })
    }
    if (action === 'service_test_ticket' && req.method === 'POST') {
      if (!isOwner) return json({ error: 'forbidden: owner only' }, 403)
      const body = await req.json().catch(() => ({} as Record<string, unknown>))
      const providerKey = cleanStr(body?.providerId, 40) ?? ''
      if (!PAYMENT_PROVIDER_KEYS.includes(providerKey)) return json({ error: 'ارائه‌دهنده نامعتبر است.', code: 'INVALID_PROVIDER' }, 400)
      const loaded = await loadProviderConfig(providerKey)
      if (!loaded) return json({ error: 'ارائه‌دهنده یافت نشد.', code: 'INVALID_PROVIDER' }, 400)
      if (loaded.row.mode !== 'sandbox') return json({ error: 'تیکت تست فقط در محیط Sandbox ساخته می‌شود.', code: 'ENVIRONMENT_NOT_SANDBOX' }, 409)
      if (!loaded.contractVerified) return json({ error: 'قرارداد رسمی API این ارائه‌دهنده هنوز تأیید نشده است؛ تستی ساخته نمی‌شود.', code: 'CONTRACT_NOT_VERIFIED' }, 409)
      if (!loaded.configured) return json({ error: 'پیکربندی این درگاه کامل نیست.', code: 'PROVIDER_NOT_CONFIGURED' }, 409)
      if (!loaded.cfg.callbackUrl) return json({ error: 'آدرس بازگشت درگاه ثبت نشده است.', code: 'CALLBACK_NOT_CONFIGURED' }, 409)
      const merchantReference = ('yh-test-' + Date.now().toString(36)).slice(0, 90)
      const res = await PAYMENT_ADAPTERS[providerKey].createPayment(loaded.cfg, {
        amountToman: 1000,
        merchantReference,
        cellNumberFa: phone ?? '',
        callbackUrl: buildCallbackUrl(loaded.cfg, providerKey, merchantReference),
        customerName: String(profile.name ?? profile.first_name ?? '').slice(0, 120),
      })
      if (!res.ok) return json({ error: res.message, code: res.code }, res.code === 'BLOCKED_PENDING_OFFICIAL_SPEC' ? 409 : 502)
      await audit(profile, 'service_test_ticket', providerKey, { sandbox: true })
      return json({ ok: true, sandbox: true, redirectUrl: res.data.redirectUrl, note: 'تیکت تست Sandbox ساخته شد؛ هیچ سفارشی ثبت نشده و مبلغی کسر نمی‌شود مگر اینکه در صفحهٔ ارائه‌دهنده پرداخت انجام شود.' })
    }

    // ---------------- owner only: قیف خرید و نرخ تبدیل (۳۰/۷ روز اخیر) ----------------
    if (action === 'conversion_funnel' && req.method === 'GET') {
      if (!isOwner) return json({ error: 'forbidden: owner only' }, 403)
      const since30 = new Date(Date.now() - 30 * 86400e3).toISOString()
      const since7 = new Date(Date.now() - 7 * 86400e3).toISOString()
      const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0 }
      const [oRes, cRes, pRes] = await Promise.all([
        rest('yehja_orders?select=id,status,total_amount,created_at&created_at=gte.' + encodeURIComponent(since30) + '&limit=1000'),
        rest('yehja_abandoned_carts?select=id,status,item_count,subtotal,created_at&created_at=gte.' + encodeURIComponent(since30) + '&limit=1000'),
        rest('yehja_products?select=id,title,data&is_active=eq.true&limit=500'),
      ])
      const orders = (oRes.ok ? await oRes.json() : []) as { id: string; status: string; total_amount: number | null; created_at: string }[]
      const carts = (cRes.ok ? await cRes.json() : []) as { id: string; status: string; item_count: number; subtotal: number; created_at: string }[]
      const products = (pRes.ok ? await pRes.json() : []) as { id: string; title: string; data: Record<string, unknown> | null }[]
      const bucket = <T extends { created_at: string }>(rows: T[], sinceIso: string): T[] => rows.filter((r) => r.created_at >= sinceIso)
      const agg = (rows: { status: string; total_amount?: number | null }[]) => {
        const active = rows.filter((r) => r.status === 'pending' || r.status === 'paid' || r.status === 'processing' || r.status === 'shipped' || r.status === 'delivered')
        const revenue = active.reduce((s2, r) => s2 + num(r.total_amount), 0)
        return {
          orders: rows.length,
          completed: rows.filter((r) => r.status === 'delivered').length,
          cancelled: rows.filter((r) => r.status === 'cancelled' || r.status === 'refunded').length,
          revenue,
          avgOrder: rows.length > 0 ? Math.round(rows.reduce((s2, r) => s2 + num(r.total_amount), 0) / rows.length) : 0,
        }
      }
      const cartAgg = (rows: { status: string }[]) => ({
        synced: rows.length,
        active: rows.filter((r) => r.status === 'active').length,
        converted: rows.filter((r) => r.status === 'ordered').length,
      })
      const topProducts = products
        .map((pr) => ({ id: pr.id, title: pr.title, sales: num(pr.data?.sales ?? pr.data?.salesCount) }))
        .sort((a, b) => b.sales - a.sales)
        .slice(0, 5)
      const o30 = agg(orders)
      const o7 = agg(bucket(orders, since7))
      const c30 = cartAgg(carts)
      const c7 = cartAgg(bucket(carts, since7))
      const rate = (converted: number, synced: number) => (synced > 0 ? Math.round((converted / synced) * 1000) / 10 : 0)
      return json({
        funnel: {
          d30: { ...o30, carts: c30, cartToOrderRate: rate(c30.converted, c30.synced) },
          d7: { ...o7, carts: c7, cartToOrderRate: rate(c7.converted, c7.synced) },
          topProducts,
        },
      })
    }

    // ---------------- read-only logs — owner only ----------------
    if (action === 'sms_logs_list' && req.method === 'GET') {
      const res = await rest('yehja_sms_logs?select=id,recipient,recipient_role,event,status,message,created_at&order=created_at.desc&limit=50')
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      return json({ logs: await res.json() })
    }
    if (action === 'security_events_list' && req.method === 'GET') {
      const res = await rest('yehja_security_events?select=id,event_type,ip,severity,details,created_at&order=created_at.desc&limit=50')
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      return json({ events: await res.json() })
    }

    // ---------------- email (Resend) — owner only ----------------
    if (action === 'email_status' && req.method === 'GET') {
      const resendKey = await getSecret('RESEND_API_KEY')
      const resendFrom = (await getSecret('RESEND_FROM')) || 'onboarding@resend.dev'
      return json({ configured: !!resendKey, from: resendFrom })
    }
    if (action === 'email_broadcast_count' && req.method === 'GET') {
      const res = await rest('yehja_users?select=email&role=eq.customer&email=not.is.null&limit=1000')
      const rows = res.ok ? await res.json() : []
      const count = (rows as { email: string | null }[]).filter((r) => r.email && EMAIL_RE.test(r.email) && !r.email.endsWith('@otp.yehja.ir')).length
      return json({ count })
    }
    if (action === 'email_logs_list' && req.method === 'GET') {
      const res = await rest('yehja_email_logs?select=id,to_addr,subject,event,status,error,created_at&order=created_at.desc&limit=50')
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      return json({ logs: await res.json() })
    }
    if (action === 'email_send' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const to = String(body?.to ?? '').trim().toLowerCase()
      const subject = cleanSubject(body?.subject)
      const message = String(body?.message ?? '').trim()
      if (!EMAIL_RE.test(to)) return json({ error: 'ایمیل گیرنده نامعتبر است.' }, 400)
      if (!subject) return json({ error: 'موضوع ایمیل الزامی است.' }, 400)
      if (message.length < 2) return json({ error: 'متن ایمیل الزامی است.' }, 400)
      const html = emailShell(subject, '<div>' + msgToHtml(message) + '</div>')
      const r = await sendResend([to], subject, html)
      await audit(profile, 'email_send', to, { subject })
      await logEmail(to, subject, 'manual', r.ok ? 'sent' : 'failed', r.ok ? null : r.error)
      if (!r.ok) return json({ error: 'ارسال ایمیل ناموفق بود: ' + (r.error ?? 'unknown') }, 502)
      return json({ ok: true, id: r.id ?? null })
    }
    if (action === 'email_broadcast' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const subject = cleanSubject(body?.subject)
      const message = String(body?.message ?? '').trim()
      if (!subject) return json({ error: 'موضوع ایمیل الزامی است.' }, 400)
      if (message.length < 2) return json({ error: 'متن ایمیل الزامی است.' }, 400)
      const res = await rest('yehja_users?select=email,first_name,name&role=eq.customer&email=not.is.null&limit=500')
      const rows = (res.ok ? await res.json() : []) as { email: string | null }[]
      const recipients = [...new Set(rows.map((r) => (r.email ?? '').trim().toLowerCase()).filter((e) => EMAIL_RE.test(e) && !e.endsWith('@otp.yehja.ir')))].slice(0, 200)
      if (recipients.length === 0) return json({ sent: 0, failed: 0, skipped: rows.length, note: 'هیچ مشتری با ایمیل معتبر یافت نشد.' })
      await audit(profile, 'email_broadcast', null, { subject, recipients: recipients.length })
      const html = emailShell(subject, '<div>' + msgToHtml(message) + '</div>')
      let sent = 0, failed = 0
      for (let i = 0; i < recipients.length; i += 50) {
        const chunk = recipients.slice(i, i + 50)
        for (const to of chunk) {
          const r = await sendResend([to], subject, html)
          if (r.ok) { sent++; await logEmail(to, subject, 'broadcast', 'sent') } else { failed++; await logEmail(to, subject, 'broadcast', 'failed', r.error) }
        }
      }
      return json({ sent, failed, skipped: rows.length - recipients.length })
    }

    if (action === 'assistant_plan' && req.method === 'POST') {
      if (!isOwner) return json({ error: 'forbidden: owner only' }, 403)
      const body = await req.json().catch(() => ({}))
      const message = typeof body?.message === 'string' ? body.message.trim().slice(0, 1500) : ''
      if (!message) return json({ error: 'پیام خالی است.' }, 400)
      const history = Array.isArray(body?.history) ? (body.history as unknown[]).slice(-8).map((m) => {
        const o = asObj(m)
        const role = o.role === 'assistant' ? 'assistant' : 'user'
        return { role, content: String(o.content ?? '').slice(0, 1500) } as ChatMsg
      }).filter((m) => m.content.trim()) : []
      const messages: ChatMsg[] = [{ role: 'system', content: ASSISTANT_SYSTEM }, ...history, { role: 'user', content: message }]
      let parsed: Record<string, unknown> | null = null
      for (let round = 0; round < 3; round++) {
        try {
          parsed = await chatJson(messages)
        } catch (e) {
          return json({ error: (e as Error).message }, 502)
        }
        if (parsed.mode === 'read' && typeof parsed.tool === 'string') {
          let result: unknown
          try { result = await assistantReadTool(String(parsed.tool), asObj(parsed.args)) } catch (e) { result = { error: (e as Error).message } }
          messages.push({ role: 'assistant', content: JSON.stringify(parsed) })
          messages.push({ role: 'user', content: 'نتیجهٔ ابزار ' + String(parsed.tool) + ':\n' + JSON.stringify(result).slice(0, 12000) + '\nحالا پاسخ نهایی (mode=final) بده یا action پیشنهادی بساز.' })
          continue
        }
        break
      }
      if (!parsed) return json({ error: 'دستیار پاسخی نگرفت.' }, 502)
      const quick = Array.isArray(parsed.quick) ? (parsed.quick as unknown[]).slice(0, 6).map((q) => String(q).slice(0, 60)) : ['خلاصهٔ وضعیت', 'کمک']
      if (parsed.mode === 'propose' || parsed.action) {
        const action = sanitizeAssistantAction(parsed.action)
        if (action) {
          return json({ reply: String(parsed.text ?? 'برای اجرا تأیید کنید.').slice(0, 3000), quick, action })
        }
        return json({ reply: 'این درخواست را بلد هستم ولی اطلاعات لازم را نداشتم؛ لطفاً دقیق‌تر بنویسید.', quick, action: null })
      }
      return json({ reply: String(parsed.text ?? parsed.message ?? 'متوجه شدم.').slice(0, 4000), quick, action: null })
    }

    // ---------------- secrets (owner only; values never returned unless non-sensitive) ----------------
    if (action === 'secrets_list' && req.method === 'GET') {
      return json({ secrets: await secretStatus(String(profile.id)) })
    }
    if (action === 'secrets_update' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const key = s(body?.key, 120)
      if (!key || !SECRET_KEYS.has(key)) return json({ error: 'کلید معتبر نیست.' }, 400)
      if (ENV_ONLY_KEYS.has(key)) return json({ error: 'این کلید فقط از ENV تنظیم می‌شود؛ ذخیرهٔ جدول روی آن اثری ندارد و از پنل قابل تغییر/حذف نیست.' }, 400)
      const value = typeof body?.value === 'string' ? body.value : ''
      if (value.length > 4000) return json({ error: 'مقدار خیلی بلند است.' }, 400)
      const meta = SECRET_REGISTRY.find((x) => x.key === key)!
      const row = { key, value, description: meta.description, category: meta.category, sensitive: meta.sensitive, updated_at: new Date().toISOString(), updated_by: String(profile.id) }
      const res = await rest('yehja_secrets?on_conflict=key', {
        method: 'POST', body: JSON.stringify(row), headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('secret save failed: ' + res.status)
      secretCache.delete(key)
      await audit(profile, 'secret_update', key)
      try { await rest('yehja_security_events', { method: 'POST', body: JSON.stringify({ id: 'sec-' + crypto.randomUUID().slice(0, 8), event_type: 'secret_update', severity: 'medium', details: 'owner updated ' + key }), headers: { Prefer: 'return=minimal' } }) } catch (_) { /* best effort */ }
      const secrets = await secretStatus(String(profile.id))
      return json({ secret: secrets.find((x) => x.key === key), secrets })
    }
    if (action === 'secrets_clear' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const key = s(body?.key, 120)
      if (!key || !SECRET_KEYS.has(key)) return json({ error: 'کلید معتبر نیست.' }, 400)
      if (ENV_ONLY_KEYS.has(key)) return json({ error: 'این کلید فقط از ENV تنظیم می‌شود و از پنل قابل حذف نیست.' }, 400)
      const res = await rest('yehja_secrets?key=eq.' + encodeURIComponent(key), { method: 'DELETE', headers: { Prefer: 'return=representation' } })
      if (!res.ok) throw new Error('secret clear failed: ' + res.status)
      secretCache.delete(key)
      await audit(profile, 'secret_clear', key)
      const secrets = await secretStatus(String(profile.id))
      return json({ secret: secrets.find((x) => x.key === key), secrets })
    }

    // ---------------- پشتیبانی: تیکت‌ها برای کارکنان (فقط owner/admin) ----------------
    const staffTicket = (r: { id: string; ticket_number?: string | null; user_id?: string | null; subject?: string | null; body?: string | null; status?: string | null; created_at?: string | null; updated_at?: string | null; data?: unknown }) => {
      const d = asObj(r.data) ?? {}
      const replies = Array.isArray(d.replies) ? (d.replies as unknown[]).map((x) => {
        const o = asObj(x) ?? {}
        return {
          from: o.from === 'admin' ? 'admin' as const : 'user' as const,
          body: String(o.body ?? '').slice(0, 5000),
          at: Number(o.at ?? 0) || 0,
        }
      }) : []
      const status = ['open', 'answered', 'closed'].includes(String(r.status)) ? String(r.status) as 'open' | 'answered' | 'closed' : 'open'
      return {
        id: String(r.id),
        ticketNumber: String(r.ticket_number ?? ''),
        userId: String(r.user_id ?? ''),
        userName: String(d.userName ?? '').slice(0, 60),
        subject: String(r.subject ?? '').slice(0, 200),
        body: String(r.body ?? '').slice(0, 5000),
        status,
        createdAt: Date.parse(String(r.created_at ?? '')) || Date.now(),
        updatedAt: Date.parse(String(r.updated_at ?? '')) || Date.now(),
        replies,
      }
    }
    if (action === 'tickets_list' && req.method === 'GET') {
      if (!isAdmin) return json({ error: 'forbidden' }, 403)
      const r = await rest('yehja_tickets?select=id,ticket_number,user_id,subject,body,status,created_at,updated_at,data&order=created_at.desc&limit=100')
      if (!r.ok) throw new Error('rest failure: ' + r.status)
      const rows = await r.json()
      return json({ tickets: (Array.isArray(rows) ? rows : []).map(staffTicket) })
    }
    if (action === 'ticket_admin_reply' && req.method === 'POST') {
      if (!isAdmin) return json({ error: 'forbidden' }, 403)
      const body = await req.json().catch(() => ({} as Record<string, unknown>))
      const id = cleanStr(body?.id, 120)
      const tBody = cleanStr(body?.body, 5000)
      if (!id || !tBody) return json({ error: 'شناسه و متن پاسخ الزامی است.' }, 400)
      const clientRef = (() => { const r = cleanStr(body?.clientRef, 64); return r && /^[A-Za-z0-9_-]{1,64}$/.test(r) ? r : null })()
      // ---------- AUDIT-03: append اتمیک داخل RPC (قفل ردیف + closed-guard + idempotency) ----------
      const rpcRes = await rest('rpc/yehja_ticket_append_reply', { method: 'POST', body: JSON.stringify({ p_ticket_id: id, p_body: tBody, p_actor_user_id: String(profile.id), p_is_admin: true, p_client_ref: clientRef }) })
      if (!rpcRes.ok) {
        const raw = await rpcRes.text().catch(() => '')
        let code = ''
        try { code = String((JSON.parse(raw) as Record<string, unknown>)?.code ?? '') } catch { /* خام */ }
        if (code === 'P0020') return json({ error: 'تیکت پیدا نشد.' }, 404)
        if (code === 'P0021') return json({ error: 'forbidden' }, 403) // دفاع در عمق — برای ادمین رخ نمی‌دهد
        if (code === 'P0022') return json({ error: 'این تیکت بسته شده است.' }, 409)
        if (code === 'P0023' || code === '22023') return json({ error: 'پاسخ ثبت نشد؛ دوباره تلاش کنید.' }, 409)
        console.error('ticket_admin_reply rpc failed', rpcRes.status)
        return json({ error: 'پاسخ ثبت نشد؛ دوباره تلاش کنید.' }, 500)
      }
      const out = await rpcRes.json().catch(() => null) as { deduplicated?: boolean } | null
      await audit(profile, 'ticket_admin_reply', id)
      return json({ ok: true, deduplicated: out?.deduplicated === true ? true : undefined })
    }
    if (action === 'ticket_admin_close' && req.method === 'POST') {
      if (!isAdmin) return json({ error: 'forbidden' }, 403)
      const body = await req.json().catch(() => ({} as Record<string, unknown>))
      const id = cleanStr(body?.id, 120)
      if (!id) return json({ error: 'id required' }, 400)
      const res = await rest('yehja_tickets?id=eq.' + encodeURIComponent(id) + '&status=neq.closed', {
        method: 'PATCH',
        body: JSON.stringify({ status: 'closed', updated_at: new Date().toISOString() }),
        headers: { Prefer: 'return=representation' },
      })
      if (!res.ok) throw new Error('ticket admin close failed: ' + res.status)
      const updated = await res.json().catch(() => [])
      if (!Array.isArray(updated) || updated.length !== 1) return json({ ok: true, noop: true }) // قبلاً بسته شده
      await audit(profile, 'ticket_admin_close', id)
      return json({ ok: true })
    }

    return json({ error: 'unknown action' }, 404)
  } catch (err) {
    console.error('admin-api error', err)
    return json({ error: 'internal error' }, 500)
  }
}

Deno.serve(handler)
// export handler for the integration tests (deno test supabase/tests/) — entry remains Deno.serve
// couponQuote نیز export می‌شود تا تست‌های رگرسیون AUDIT-01 همان مسیر واقعی را مستقیم فراخوانی کنند
// (isCanonicalPhone در محل تعریف خود export شده است)
export { handler, couponQuote }
