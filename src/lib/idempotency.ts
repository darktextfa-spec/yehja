// مدیریت امنِ کلید idempotency ثبت سفارش — ماژول خالص (بدون وابستگی به شبکه/React).
// کلید و اثرانگشتِ مؤثره‌های سفارش فقط در sessionStorage نگهداری می‌شوند؛
// دادهٔ خامِ نشانی/سبد ذخیره نمی‌شود (اثرانگشت = هش روی رشتهٔ سریال‌شده).

export interface IdemStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

const STORAGE_PREFIX = 'yehja-order-idem-v1'

/** هش پایدار و غیربرگشت‌پذیرِ محتوا (cyrb53) — برای اثرانگشت مؤثره‌های سفارش و نِیمس‌پیس هر کاربر. */
export function cyrb53(str: string, seed = 0): string {
  let h1 = 0xdeadbeef ^ seed
  let h2 = 0x41c6ce57 ^ seed
  for (let i = 0, ch; i < str.length; i++) {
    ch = str.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0')
}

/** اثرانگشت سفارش: کاربر + همهٔ مؤثره‌های ثبت سفارش. فقط هش (نه دادهٔ خام) ماندگار می‌شود. */
export function fingerprintOrder(effective: unknown, userId: string | null | undefined): string {
  return cyrb53(JSON.stringify({ u: userId ?? '', e: effective ?? null }))
}

/** هر کاربر اسلات مستقل خودش را دارد (شناسهٔ هش‌شده در کلید ذخیره‌سازی) — دادهٔ کاربران روی هم نوشته نمی‌شود. */
function slotKey(userId: string | null | undefined): string {
  return `${STORAGE_PREFIX}:${cyrb53(userId ?? '')}`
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

interface Persisted { v: 1; fp: string; key: string; at: number }

const isValidKey = (k: unknown): k is string =>
  typeof k === 'string' && /^[A-Za-z0-9][A-Za-z0-9_:.-]{7,79}$/.test(k)

function read(storage: IdemStore | null, slot: string): Persisted | null {
  if (!storage) return null
  try {
    const raw = storage.getItem(slot)
    if (!raw) return null
    const p = JSON.parse(raw) as Partial<Persisted>
    if (p && p.v === 1 && typeof p.fp === 'string' && /^[0-9a-f]{16}$/.test(p.fp) && isValidKey(p.key)) {
      return { v: 1, fp: p.fp, key: p.key, at: Number(p.at) || 0 }
    }
    return null
  } catch {
    return null
  }
}

/** کلید متناظرِ این اثرانگشت را برمی‌گرداند (اگر موجود و سازگار باشد) وگرنه می‌سازد و ماندگار می‌کند. */
export function ensureOrderKey(storage: IdemStore | null, fp: string, userId: string | null | undefined = ''): string {
  const slot = slotKey(userId)
  const cur = read(storage, slot)
  if (cur && cur.fp === fp) return cur.key
  // مؤثره‌ها تغییر کرده‌اند (یا اسلات خالی است): کلید قبلی برای این اسلات دور انداخته می‌شود
  return rotateOrderKey(storage, fp, userId)
}

/** کلید قبلیِ همین کاربر دور انداخته می‌شود؛ کلید تازه ساخته و ماندگار می‌شود. */
export function rotateOrderKey(storage: IdemStore | null, fp: string, userId: string | null | undefined = ''): string {
  const key = genIdempotencyKey()
  if (storage) {
    try { storage.setItem(slotKey(userId), JSON.stringify({ v: 1, fp, key, at: Date.now() } satisfies Persisted)) } catch { /* بی‌خطر: ماندگاری محدود به همین تب */ }
  }
  return key
}

/** پس از موفقیت قطعی: اسلات این کاربر پاک می‌شود تا ثبت سفارش یکسانِ بعدی کلید تازه بگیرد. */
export function clearOrderKey(storage: IdemStore | null, userId: string | null | undefined = ''): void {
  if (!storage) return
  try { storage.removeItem(slotKey(userId)) } catch { /* بی‌خطر */ }
}
