// مدیریت امنِ کلید idempotency ثبت سفارش — ماژول خالص (Web Crypto + sessionStorage).
// دادهٔ خام سفارش (نشانی/شمارهٔ تلفن/کوپن) هرگز ذخیره نمی‌شود؛ فقط هش SHA-256 اثرانگشت ماندگار است.
// استثنا: یادداشت کاربر (note) در اسلات attempted برای بازیابی فرم بعد از Refresh نگه‌داری می‌شود
// (sessionStorage، همان تب، حداکثر ۵۰۰ کاراکتر، و هنگام success/قطعی/انصراف پاک می‌شود) —
// بدون آن retry با payload یکسان بعد از Refresh ممکن نیست. جزئیات در
// docs/PRODUCTION_REMEDIATION_DESIGNS.md §۹.
//
// چرخهٔ‌عمر کلید دوحالته است:
//   not_attempted — کلید ساخته شده ولی هنوز درخواست ثبت سفارش ارسال نشده
//   attempted    — درخواست ارسال شده ولی نتیجهٔ قطعی معلوم نیست (شبکه/تایم‌اوت/5xx)
// در وضعیت attempted هیچ کلید تازه‌ای برای همان تلاش ساخته نمی‌شود و ارسال فقط با همان
// fingerprint مجاز است (verifyAttemptedPayload)؛ فرم در UI تا تعیین تکلیف قفل است.
//
// هر عملیاتی که برای ایمنی لازم دارد کلید/attempted ماندگار شود، در صورت شکست ذخیره‌سازی
// خطا می‌دهد (OrderKeyPersistError) — هرگز "بی‌توجه و ادامه" نمی‌شود (fail-closed).

export interface IdemStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export type OrderKeyState = 'not_attempted' | 'attempted'

export interface OrderDraft {
  a: string   // appliedCode (کوپن — دادهٔ شخصی نیست)
  s: string   // shippingMethodId
  d: string   // addressId (فقط ارجاع؛ خودِ نشانی در state پروفایل است)
  n: string   // note — یادداشت کاربر (حداکثر ۵۰۰ کاراکتر)
}

export interface OrderKeyInfo {
  key: string
  state: OrderKeyState
  fingerprint: string
  /** true اگر از sessionStorage بازیابی شده باشد (Refresh), false اگر تازه ساخته شده باشد */
  restored: boolean
  /** در صورت بازیابی از storage، پیش‌نویس مؤثره‌های فرم (برای بازیابی فرم بعد از Refresh) */
  draft?: OrderDraft | null
}

const STORAGE_PREFIX = 'yehja-order-idem-v3'
const FP_RE = /^[0-9a-f]{64}$/

/** هنگامی که Web Crypto در دسترس نباشد پرتاب می‌شود — هش ضعیف هرگز fallback نمی‌شود. */
export class WebCryptoUnavailableError extends Error {
  constructor(message = 'Web Crypto API در این محیط در دسترس نیست؛ ثبت سفارش برای محافظت در برابر سفارش تکراری امکان‌پذیر نیست.') {
    super(message)
    this.name = 'WebCryptoUnavailableError'
  }
}

/** وقتی کلید یا وضعیت تلاش قابل ذخیره/تأیید نباشد پرتاب می‌شود — Checkout ثبت سفارش را مسدود می‌کند. */
export class OrderKeyPersistError extends Error {
  constructor(message = 'ذخیره‌سازی وضعیت سفارش در این مرورگر ممکن نشد؛ ثبت سفارش برای جلوگیری از سفارش تکراری متوقف شد.') {
    super(message)
    this.name = 'OrderKeyPersistError'
  }
}

function subtle(): SubtleCrypto {
  const c = (globalThis as { crypto?: Crypto }).crypto
  if (!c || !c.subtle) throw new WebCryptoUnavailableError()
  return c.subtle
}

function toHex(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  let out = ''
  for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, '0')
  return out
}

/** SHA-256 هلپر (hex کوچک) — تنها پیاده‌سازی هشِ مجاز در این ماژول. */
export async function sha256Hex(input: string): Promise<string> {
  const buf = await subtle().digest('SHA-256', new TextEncoder().encode(input))
  return toHex(buf)
}

/** اثرانگشت سفارش: کاربر + همهٔ مؤثره‌های ثبت سفارش. فقط هش (نه دادهٔ خام) ماندگار می‌شود. */
export async function fingerprintOrder(effective: unknown, userId: string | null | undefined): Promise<string> {
  return sha256Hex(JSON.stringify({ v: 1, u: String(userId ?? ''), e: effective ?? null }))
}

/** هر کاربر اسلات مستقل خودش را دارد (SHA-256 شناسهٔ کاربر داخل کلید اسلات) — تداخل بین کاربران رخ نمی‌دهد. */
async function slotKey(userId: string | null | undefined): Promise<string> {
  return `${STORAGE_PREFIX}:${(await sha256Hex('slot:' + String(userId ?? ''))).slice(0, 16)}`
}

/** کلید معتبر برای قرارداد سرور (place_order): ‎/^[A-Za-z0-9][A-Za-z0-9_:.-]{7,79}$/‎ */
export function genIdempotencyKey(): string {
  const c = (globalThis as { crypto?: Crypto }).crypto
  if (!c || typeof c.getRandomValues !== 'function') throw new WebCryptoUnavailableError()
  const bytes = new Uint8Array(16)
  c.getRandomValues(bytes)
  const rand = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return `ord_${Date.now().toString(36)}${rand}`
}

export function getSessionStore(): IdemStore | null {
  try {
    if (typeof sessionStorage !== 'undefined') return sessionStorage
  } catch { /* دسترسی ممنوع (حالت خصوصی) */ }
  return null
}

interface Persisted { v: 3; fp: string; key: string; state: OrderKeyState; at: number; draft: OrderDraft | null }

const isValidKey = (k: unknown): k is string =>
  typeof k === 'string' && /^[A-Za-z0-9][A-Za-z0-9_:.-]{7,79}$/.test(k)

const isValidDraft = (d: unknown): d is OrderDraft => {
  if (!d || typeof d !== 'object') return false
  const o = d as Record<string, unknown>
  return typeof o.a === 'string' && o.a.length <= 40
    && typeof o.s === 'string' && o.s.length <= 60
    && typeof o.d === 'string' && o.d.length <= 120
    && typeof o.n === 'string' && o.n.length <= 500
}

async function readSlot(storage: IdemStore, slot: string): Promise<Persisted | null> {
  try {
    const raw = storage.getItem(slot)
    if (!raw) return null
    const p = JSON.parse(raw) as Partial<Persisted>
    if (
      p && p.v === 3 &&
      typeof p.fp === 'string' && FP_RE.test(p.fp) &&
      isValidKey(p.key) &&
      (p.state === 'not_attempted' || p.state === 'attempted') &&
      (p.draft === null || isValidDraft(p.draft))
    ) {
      return { v: 3, fp: p.fp, key: p.key, state: p.state, at: Number(p.at) || 0, draft: p.draft ?? null }
    }
    return null
  } catch {
    return null
  }
}

/** ذخیرهٔ اسلات — در شکست، خطای fail-closed می‌دهد (هرگز بی‌صدا رد نمی‌شود). */
async function writeSlot(storage: IdemStore, slot: string, p: Persisted): Promise<void> {
  try {
    storage.setItem(slot, JSON.stringify(p))
  } catch {
    throw new OrderKeyPersistError()
  }
  // تأیید بازخوانی: ذخیره‌ای که برنمی‌گردد اصلاً ماندگار نشده است
  const back = await readSlot(storage, slot)
  if (!back || back.key !== p.key || back.state !== p.state || back.fp !== p.fp) {
    throw new OrderKeyPersistError()
  }
}

const SAME_DRAFT = (a: OrderDraft | null | undefined, b: OrderDraft | null | undefined): boolean =>
  !!a && !!b && a.a === b.a && a.s === b.s && a.d === b.d && a.n === b.n

function toInfo(p: Persisted, restored: boolean): OrderKeyInfo {
  return { key: p.key, state: p.state, fingerprint: p.fp, restored, draft: p.draft }
}

const cleanDraft = (d?: Partial<OrderDraft> | null): OrderDraft | null => {
  if (!d) return null
  return {
    a: String(d.a ?? '').slice(0, 40),
    s: String(d.s ?? '').slice(0, 60),
    d: String(d.d ?? '').slice(0, 120),
    n: String(d.n ?? '').slice(0, 500),
  }
}

/**
 * کلید سفارش را برمی‌گرداند (می‌سازد یا بازیابی می‌کند):
 * - اسلات attempted ⇒ همان کلیدِ تلاش قبلی، صرف‌نظر از تغییر fingerprint (Refresh state را بازنشانی می‌کند).
 * - اسلات not_attempted و fingerprint یکسان ⇒ همان کلید (draft آن به‌روز می‌شود اگر changed باشد).
 * - در غیر این صورت کلید تازه ساخته و ماندگار می‌شود.
 * در شکست ذخیره‌سازی خطا می‌دهد.
 */
export async function ensureOrderKey(
  storage: IdemStore | null,
  fp: string,
  userId: string | null | undefined = '',
  draft?: OrderDraft | null,
): Promise<OrderKeyInfo> {
  if (!storage) throw new OrderKeyPersistError()
  const slot = await slotKey(userId)
  const cur = await readSlot(storage, slot)
  if (cur) {
    if (cur.state === 'attempted') return toInfo(cur, true)
    if (cur.fp === fp) {
      const nextDraft = cleanDraft(draft)
      if (nextDraft && !SAME_DRAFT(cur.draft, nextDraft)) {
        await writeSlot(storage, slot, { ...cur, at: Date.now(), draft: nextDraft })
        return { key: cur.key, state: 'not_attempted', fingerprint: fp, restored: true, draft: nextDraft }
      }
      return toInfo(cur, true)
    }
  }
  return rotateOrderKey(storage, fp, userId, 'not_attempted', draft)
}

/** کلید تازه برای همین کاربر می‌سازد و جایگزین می‌کند. در شکست ذخیره‌سازی خطا می‌دهد. */
export async function rotateOrderKey(
  storage: IdemStore | null,
  fp: string,
  userId: string | null | undefined = '',
  state: OrderKeyState = 'not_attempted',
  draft?: OrderDraft | null,
): Promise<OrderKeyInfo> {
  if (!storage) throw new OrderKeyPersistError()
  const key = genIdempotencyKey()
  const slot = await slotKey(userId)
  const p: Persisted = { v: 3, fp, key, state, at: Date.now(), draft: cleanDraft(draft) }
  await writeSlot(storage, slot, p)
  return toInfo(p, false)
}

/**
 * بلافاصله قبل از ارسال درخواست ثبت سفارش صدا زده می‌شود:
 * اسلات باید attempted شود و این موضوع **تأیید** شود — در غیر این صورت خطا می‌دهد
 * و Checkout درخواست را ارسال نمی‌کند.
 */
export async function markOrderAttempted(
  storage: IdemStore | null,
  userId: string | null | undefined = '',
): Promise<OrderKeyInfo> {
  if (!storage) throw new OrderKeyPersistError()
  const slot = await slotKey(userId)
  const cur = await readSlot(storage, slot)
  if (!cur) throw new OrderKeyPersistError('کلید ثبت سفارش یافت نشد (session storage پاک شده است)؛ صفحه را تازه کنید.')
  if (cur.state === 'attempted') return toInfo(cur, true) // idempotent
  const next: Persisted = { ...cur, state: 'attempted', at: Date.now() }
  await writeSlot(storage, slot, next)
  return { key: cur.key, state: 'attempted', fingerprint: cur.fp, restored: true, draft: cur.draft }
}

/** خطای قطعی 4xx: تلاش قبلی خاتمه‌یافته تلقی می‌شود؛ entry پاک می‌شود تا کلید تازه ساخته شود. */
export async function resolveDefinitiveFailure(
  storage: IdemStore | null,
  userId: string | null | undefined = '',
): Promise<void> {
  if (!storage) return // پاک‌کردن اختیاری است؛ نبودِ آن مانع تلاش تازه با کلید قبلی نمی‌شود چون ensure خطا می‌دهد
  try {
    storage.removeItem(await slotKey(userId))
  } catch { /* best-effort */ }
}

/** پس از موفقیت قطعی یا پاسخ deduplicated: کلید مصرف‌شده پاک می‌شود (best-effort). */
export async function clearOrderKey(
  storage: IdemStore | null,
  userId: string | null | undefined = '',
): Promise<void> {
  if (!storage) return
  try { storage.removeItem(await slotKey(userId)) } catch { /* best-effort */ }
}

/** view فعلی اسلات کاربر بدون ساخت کلید — برای بازیابی فرم بعد از Refresh. */
export async function peekOrderAttempt(
  storage: IdemStore | null,
  userId: string | null | undefined = '',
): Promise<OrderKeyInfo | null> {
  if (!storage) return null
  const slot = await slotKey(userId)
  const cur = await readSlot(storage, slot)
  return cur ? toInfo(cur, true) : null
}

/** آیا payload فعلی با fingerprintِ کلید attempted یکی است؟ اگر نه، ارسال همان کلید ممنوع است. */
export function verifyAttemptedPayload(info: OrderKeyInfo | null, currentFingerprint: string | null | undefined): boolean {
  if (!info || !currentFingerprint) return false
  return info.fingerprint === currentFingerprint
}

// ---------- تصمیمات چرخهٔ‌عمر تلاش ثبت سفارش (همان کد اجراییِ رابط) ----------

export type OrderAttemptClassification =
  | { kind: 'success'; deduplicated: boolean }
  | { kind: 'ambiguous' }
  | { kind: 'definitive_failure' }

/** نتیجهٔ place_order سرور را به طبقهٔ تصمیم تبدیل می‌کند. */
export function classifyPlaceOrderOutcome(res: { ok: boolean; ambiguous?: boolean; deduplicated?: boolean; error?: string }): OrderAttemptClassification {
  if (res.ok) return { kind: 'success', deduplicated: res.deduplicated === true }
  return res.ambiguous ? { kind: 'ambiguous' } : { kind: 'definitive_failure' }
}

/**
 * قبل از ارسال درخواست: اسلات کاربر attempted می‌شود و این تأیید می‌شود.
 * در هر شکست ذخیره‌سازی OrderKeyPersistError می‌دهد — Checkout درخواست را ارسال نمی‌کند.
 */
export async function beginOrderAttempt(store: IdemStore | null, userId: string | null | undefined): Promise<OrderKeyInfo> {
  return markOrderAttempted(store, userId)
}

/**
 * موفقیت قطعی (یا deduplicated): کلید مصرف‌شده پاک می‌شود.
 * ساخت کلید تازه اختیاری است؛ در شکست آن، null برمی‌گرداند (سفارش ثبت شده و ثبت نشدنی نیست).
 */
export async function finishOrderAttemptSuccess(
  store: IdemStore | null,
  userId: string | null | undefined,
  nextFingerprint: string,
): Promise<OrderKeyInfo | null> {
  await clearOrderKey(store, userId)
  try {
    return await ensureOrderKey(store, nextFingerprint, userId, null)
  } catch {
    return null // ثبت سفارش انجام شد؛ ساخت کلید تازه اختیاری است و شکستش بحرانی نیست
  }
}

/** پاسخ نامشخص (شبکه/تایم‌اوت/5xx): کلید حفظ می‌شود؛ بعد از Refresh همان attempted برمی‌گردد. */
export async function finishOrderAttemptAmbiguous(): Promise<void> {
  // هیچ چیزی پاک نمی‌شود — کلید عمداً حفظ می‌شود تا retry، سفارش تکراری نسازد.
}

/** خطای قطعی 4xx: تلاش قبلی خاتمه می‌یابد؛ کلید تازه برای ورودی اصلاح‌شده برگردانده می‌شود. */
export async function finishOrderAttemptDefinitiveFailure(
  store: IdemStore | null,
  userId: string | null | undefined,
  fingerprint: string,
): Promise<OrderKeyInfo> {
  await resolveDefinitiveFailure(store, userId)
  return ensureOrderKey(store, fingerprint, userId, null)
}

/** بازیابی بعد از Refresh: همان keyInfo فعلی (attempted یا not_attempted) بدون ساختن کلید جدید برمی‌گردد (در شکست ذخیره‌سازی خطا می‌دهد). */
export async function restoreOrderAttempt(
  store: IdemStore | null,
  fingerprint: string,
  userId: string | null | undefined,
  draft?: OrderDraft | null,
): Promise<OrderKeyInfo> {
  return ensureOrderKey(store, fingerprint, userId, draft)
}
