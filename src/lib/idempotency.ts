// مدیریت امنِ کلید idempotency ثبت سفارش — ماژول خالص (بدون وابستگی به شبکه/React).
// کلید و اثرانگشتِ مؤثره‌های سفارش فقط در sessionStorage نگهداری می‌شوند؛
// دادهٔ خامِ نشانی/سبد/یادداشت هرگز ذخیره نمی‌شود (اثرانگشت = SHA-256 روی رشتهٔ سریال‌شده).
//
// چرخهٔ‌عمر کلید دوحالته است:
//   not_attempted — کلید ساخته شده ولی هنوز درخواست ثبت سفارش ارسال نشده
//   attempted    — درخواست ارسال شده ولی نتیجهٔ قطعی معلوم نیست (شبکه/تایم‌اوت/5xx)
// در وضعیت attempted، حتی تغییر fingerprint ناشی از بازنشانیِ اولیهٔ state نباید
// کلید را بچرخاند؛ کلید تا «تعیین تکلیف» تلاش قبلی همان کاربر حفظ می‌شود.

export interface IdemStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export type OrderKeyState = 'not_attempted' | 'attempted'

export interface OrderKeyInfo {
  key: string
  state: OrderKeyState
  fingerprint: string
  /** true اگر از sessionStorage بازیابی شده باشد (Refresh), false اگر تازه ساخته شده باشد */
  restored: boolean
}

const STORAGE_PREFIX = 'yehja-order-idem-v2'
const FP_RE = /^[0-9a-f]{64}$/

/** هنگامی که Web Crypto در دسترس نباشد پرتاب می‌شود — هش ضعیف هرگز fallback نمی‌شود. */
export class WebCryptoUnavailableError extends Error {
  constructor(message = 'Web Crypto API در این محیط در دسترس نیست؛ ثبت سفارش برای محافظت در برابر سفارش تکراری امکان‌پذیر نیست.') {
    super(message)
    this.name = 'WebCryptoUnavailableError'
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
  const uuid =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 14)}`
  return `ord_${uuid}`.replace(/[^A-Za-z0-9_:.-]/g, '_').slice(0, 80)
}

export function getSessionStore(): IdemStore | null {
  try {
    if (typeof sessionStorage !== 'undefined') return sessionStorage
  } catch { /* دسترسی ممنوع (حالت خصوصی) */ }
  return null
}

interface Persisted { v: 2; fp: string; key: string; state: OrderKeyState; at: number }

const isValidKey = (k: unknown): k is string =>
  typeof k === 'string' && /^[A-Za-z0-9][A-Za-z0-9_:.-]{7,79}$/.test(k)

async function readSlot(storage: IdemStore | null, slot: string): Promise<Persisted | null> {
  if (!storage) return null
  try {
    const raw = storage.getItem(slot)
    if (!raw) return null
    const p = JSON.parse(raw) as Partial<Persisted>
    if (
      p && p.v === 2 &&
      typeof p.fp === 'string' && FP_RE.test(p.fp) &&
      isValidKey(p.key) &&
      (p.state === 'not_attempted' || p.state === 'attempted')
    ) {
      return { v: 2, fp: p.fp, key: p.key, state: p.state, at: Number(p.at) || 0 }
    }
    return null
  } catch {
    return null
  }
}

async function writeSlot(storage: IdemStore | null, slot: string, p: Persisted): Promise<boolean> {
  if (!storage) return false
  try { storage.setItem(slot, JSON.stringify(p)); return true } catch { return false }
}

/**
 * کلید سفارش را برمی‌گرداند (می‌سازد یا بازیابی می‌کند):
 * - اگر اسلات attempted باشد: همان کلیدِ تلاش قبلی برگردانده می‌شود — **صرف‌نظر از تغییر fingerprint**
 *   (Refresh state را بازنشانی می‌کند و نباید باعث چرخش کلید تلاش مبهم شود).
 * - اگر اسلات not_attempted باشد و fingerprint یکسان باشد: همان کلید.
 * - در غیر این صورت کلید تازه ساخته و ماندگار می‌شود.
 */
export async function ensureOrderKey(
  storage: IdemStore | null,
  fp: string,
  userId: string | null | undefined = '',
): Promise<OrderKeyInfo> {
  const slot = await slotKey(userId)
  const cur = await readSlot(storage, slot)
  if (cur) {
    if (cur.state === 'attempted') {
      return { key: cur.key, state: 'attempted', fingerprint: cur.fp, restored: true }
    }
    if (cur.fp === fp) {
      return { key: cur.key, state: 'not_attempted', fingerprint: cur.fp, restored: true }
    }
  }
  return rotateOrderKey(storage, fp, userId, 'not_attempted')
}

/** کلید تازه برای همین کاربر می‌سازد و جایگزین می‌کند. */
export async function rotateOrderKey(
  storage: IdemStore | null,
  fp: string,
  userId: string | null | undefined = '',
  state: OrderKeyState = 'not_attempted',
): Promise<OrderKeyInfo> {
  const key = genIdempotencyKey()
  const slot = await slotKey(userId)
  await writeSlot(storage, slot, { v: 2, fp, key, state, at: Date.now() })
  return { key, state, fingerprint: fp, restored: false }
}

/**
 * بلافاصله قبل از ارسالِ درخواست ثبت سفارش صدا زده می‌شود:
 * entry موجود (همان کلیدی که باید برود) به attempted تبدیل می‌شود.
 * اگر entry وجود نداشته باشد (مثلاً storage ممنوع)، از اسلات فعلی می‌سازد — ولی fingerprint نمی‌سازد
 * و چیزی را به هم نمی‌ریزد؛ در نبود session معتبر، برنامه از قبل ارسال را مسدود کرده است.
 */
export async function markOrderAttempted(
  storage: IdemStore | null,
  userId: string | null | undefined = '',
): Promise<OrderKeyInfo | null> {
  const slot = await slotKey(userId)
  const cur = await readSlot(storage, slot)
  if (!cur) return null
  const next: Persisted = { ...cur, state: 'attempted', at: Date.now() }
  await writeSlot(storage, slot, next)
  return { key: cur.key, state: 'attempted', fingerprint: cur.fp, restored: true }
}

/** خطای قطعی 4xx: تلاش قبلی خاتمه‌یافته تلقی می‌شود؛ entry پاک می‌شود تا کلید تازه برای ورودی اصلاح‌شده ساخته شود. */
export async function resolveDefinitiveFailure(
  storage: IdemStore | null,
  userId: string | null | undefined = '',
): Promise<void> {
  await clearOrderKey(storage, userId)
}

/** پس از موفقیت قطعی یا پاسخ deduplicated: کلید مصرف‌شده پاک می‌شود. */
export async function clearOrderKey(
  storage: IdemStore | null,
  userId: string | null | undefined = '',
): Promise<void> {
  if (!storage) return
  try { storage.removeItem(await slotKey(userId)) } catch { /* بی‌خطر */ }
}

/** view فعلی اسلات کاربر (برای بازیابی UI بعد از Refresh بدون ساخت کلید). */
export async function peekOrderAttempt(
  storage: IdemStore | null,
  userId: string | null | undefined = '',
): Promise<OrderKeyInfo | null> {
  const slot = await slotKey(userId)
  const cur = await readSlot(storage, slot)
  if (!cur) return null
  return { key: cur.key, state: cur.state, fingerprint: cur.fp, restored: true }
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

/** قبل از ارسال درخواست: اسلات کاربر attempted می‌شود. */
export async function beginOrderAttempt(store: IdemStore | null, userId: string | null | undefined): Promise<void> {
  await markOrderAttempted(store, userId)
}

/** موفقیت قطعی (یا deduplicated): کلید مصرف‌شده پاک می‌شود و کلید مستقلِ تازهٔ not_attempted برگردانده می‌شود. */
export async function finishOrderAttemptSuccess(
  store: IdemStore | null,
  userId: string | null | undefined,
  nextFingerprint: string,
): Promise<OrderKeyInfo> {
  await clearOrderKey(store, userId)
  return ensureOrderKey(store, nextFingerprint, userId)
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
  return ensureOrderKey(store, fingerprint, userId)
}

/** بازیابی بعد از Refresh: همان keyInfo فعلی (attempted یا not_attempted) بدون ساختن کلید جدید برمی‌گردد. */
export async function restoreOrderAttempt(
  store: IdemStore | null,
  fingerprint: string,
  userId: string | null | undefined,
): Promise<OrderKeyInfo> {
  return ensureOrderKey(store, fingerprint, userId)
}
