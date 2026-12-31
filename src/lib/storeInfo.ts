// منبع واحدِ حقیقتِ دادهٔ عمومی فروشگاه (action=store_info در Admin API).
// این ماژول خالص است (بدون React/env) تا در تست‌های Deno هم قابل وارد کردن باشد.
// هیچ مقداری از کلاینت مبنای حقیقت نیست؛ این‌جا فقط برای نمایش و انتخاب روش ارسال است؛
// قیمت/آستانهٔ ارسال همیشه و فقط داخل RPC yehja_place_order_transactional قطعی می‌شود.
// خودِ RPC دقیقاً همین قرارداد را اعمال می‌کند (همان کلیدها، همان isActive، همان آستانه).

export interface ShippingMethodInfo {
  id: string
  title: string
  cost: number
  estimatedDays?: string
  description?: string
}

export interface StoreInfo {
  storeName: string
  shippingMethods: ShippingMethodInfo[]
  freeShippingThreshold: number
  defaultShippingCost: number
}

export class StoreInfoError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'StoreInfoError'
  }
}

const clampStr = (v: unknown, max: number): string => {
  if (typeof v === 'string') return v.trim().slice(0, max)
  if (typeof v === 'number' && Number.isFinite(v)) return String(v).slice(0, max)
  return ''
}

/** عدد غیرمنفی صحیح؛ ورودی نامعتبر ⇒ null (هرگز صفر فرض نمی‌شود). */
const toNonNegInt = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  if (!Number.isFinite(n) || n < 0 || n > Number.MAX_SAFE_INTEGER) return null
  return Math.round(n)
}

/** نمایش هزینهٔ ارسال پیش‌فرض: فقط عدد صریحِ معتبرِ سرور (۰ = رایگان صریح)؛ نبود/null/نامعتبر ⇒ unknown (هرگز رایگان فرض نمی‌شود). */
export type DefaultShippingDisplay =
  | { kind: 'free' }
  | { kind: 'amount'; cost: number }
  | { kind: 'unknown' }

export function describeDefaultShippingCost(value: unknown): DefaultShippingDisplay {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return { kind: 'unknown' }
  const cost = Math.round(value)
  return cost === 0 ? { kind: 'free' } : { kind: 'amount', cost }
}

/** آستانهٔ ارسال رایگان فقط وقتی صریحاً معتبر و بزرگ‌تر از صفر باشد؛ در غیر این‌صورت null (بدون ادعای رایگان). */
export function validFreeShippingThreshold(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null
  return Math.round(value)
}

// هم‌تراز با RPC: فقط isActive === false (بولین یا رشتهٔ «false») روش را غیرفعال می‌کند؛
// غیبت یا هر مقدار دیگر مثل دقیقاً همان رفتار سرور فعال فرض می‌شود.
export function isShippingMethodActive(v: unknown): boolean {
  return !(v === false || v === 'false')
}

export function parseShippingMethod(v: unknown): ShippingMethodInfo | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const o = v as Record<string, unknown>
  const id = clampStr(o.id, 80)
  if (!id) return null
  if (!isShippingMethodActive(o.isActive)) return null
  const cost = toNonNegInt(o.cost ?? 0)
  if (cost === null) return null
  const title = clampStr(o.title, 120)
  if (!title) return null
  const estimatedDays = clampStr(o.estimatedDays, 40)
  const description = clampStr(o.description, 200)
  const out: ShippingMethodInfo = { id, title, cost }
  if (estimatedDays) out.estimatedDays = estimatedDays
  if (description) out.description = description
  return out
}

/** بدنهٔ {store: {...}} (همان خروجی store_info) → StoreInfo اعتبارسنجی‌شده؛ در صورت ناسازگاری throw. */
export function parseStoreInfo(payload: unknown): StoreInfo {
  const root = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload as Record<string, unknown> : null
  const store = root && root.store && typeof root.store === 'object' && !Array.isArray(root.store) ? root.store as Record<string, unknown> : null
  if (!store) throw new StoreInfoError('پاسخ store_info نامعتبر است (کلید store موجود نیست).')
  const freeShippingThreshold = toNonNegInt(store.freeShippingThreshold ?? 0)
  const defaultShippingCost = toNonNegInt(store.defaultShippingCost ?? 0)
  if (freeShippingThreshold === null || defaultShippingCost === null) {
    throw new StoreInfoError('آستانهٔ ارسال رایگان یا هزینهٔ پیش‌فرض ارسال در پاسخ سرور نامعتبر است.')
  }
  const rawMethods = Array.isArray(store.shippingMethods) ? (store.shippingMethods as unknown[]).slice(0, 12) : []
  const seen = new Set<string>()
  const shippingMethods: ShippingMethodInfo[] = []
  for (const raw of rawMethods) {
    const m = parseShippingMethod(raw)
    if (m && !seen.has(m.id)) { seen.add(m.id); shippingMethods.push(m) }
  }
  return { storeName: clampStr(store.storeName, 60), shippingMethods, freeShippingThreshold, defaultShippingCost }
}

/** انتخاب روش ارسال — دقیقاً همان معنای RPC: id نامتناظر/غیرفعال ⇒ null (هرگز جایگزین پیش‌فرض نمی‌شود). */
export function findShippingMethod(methods: readonly ShippingMethodInfo[], id: string | null | undefined): ShippingMethodInfo | null {
  if (!id) return null
  return methods.find((m) => m.id === id) ?? null
}

export type ShippingCompute =
  | { ok: true; cost: number; free: boolean }
  | { ok: false; reason: 'no_active_methods' | 'invalid_method' }

/** تکرارِ عمدیِ منطق RPC (۷): آستانه فقط وقتی > ۰ و (subtotal − discount) ≥ آستانه ⇒ هزینهٔ صفر. */
export function computeShipping(
  info: Pick<StoreInfo, 'shippingMethods' | 'freeShippingThreshold'>,
  methodId: string | null | undefined,
  subtotal: number,
  discount = 0,
): ShippingCompute {
  if (!Array.isArray(info.shippingMethods) || info.shippingMethods.length === 0) {
    return { ok: false, reason: 'no_active_methods' }
  }
  const m = findShippingMethod(info.shippingMethods, methodId)
  if (!m) return { ok: false, reason: 'invalid_method' }
  const base = Math.max(0, Math.round(subtotal) || 0) - Math.max(0, Math.round(discount) || 0)
  const free = info.freeShippingThreshold > 0 && base >= info.freeShippingThreshold
  return { ok: true, cost: free ? 0 : m.cost, free }
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

export async function fetchStoreInfo(
  adminApiUrl: string,
  opts: { timeoutMs?: number; fetchImpl?: FetchLike } = {},
): Promise<StoreInfo> {
  const url = adminApiUrl.replace(/\/+$/, '') + '?action=store_info'
  const timeoutMs = opts.timeoutMs ?? 8000
  const doFetch: FetchLike = opts.fetchImpl ?? ((fetch as unknown) as FetchLike)
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null
  try {
    const res = await doFetch(url, ctrl ? { signal: ctrl.signal, headers: { accept: 'application/json' } } : { headers: { accept: 'application/json' } })
    if (!res.ok) throw new StoreInfoError(`بارگذاری اطلاعات فروشگاه ممکن نشد (HTTP ${res.status}).`)
    let body: unknown
    try { body = await res.json() } catch { throw new StoreInfoError('پاسخ store_info قابل خواندن نیست (JSON نامعتبر).') }
    return parseStoreInfo(body)
  } finally {
    if (timer) clearTimeout(timer)
  }
}

// تماس‌گر/کش ساده در سطح ماژول — بدون service role؛ فقط GET عمومی.
let cache: { at: number; info: StoreInfo } | null = null
let inflight: Promise<StoreInfo> | null = null
const TTL_MS = 60_000

export async function getStoreInfo(
  adminApiUrl: string,
  opts: { forceRefresh?: boolean; fetchImpl?: FetchLike } = {},
): Promise<StoreInfo> {
  if (!opts.forceRefresh && cache && Date.now() - cache.at < TTL_MS) return cache.info
  if (inflight) return inflight
  inflight = fetchStoreInfo(adminApiUrl, opts)
    .then((info) => { cache = { at: Date.now(), info }; return info })
    .finally(() => { inflight = null })
  return inflight
}

/** فقط برای تست‌ها — کش ماژول را پاک می‌کند. */
export function __resetStoreInfoCacheForTests(): void {
  cache = null
  inflight = null
}
