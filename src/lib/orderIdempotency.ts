// کلید idempotency سفارش — منطق خالص و قابل آزمون (بدون React)
// fingerprint نشان‌دهندهٔ همان «تلاش سفارش» است: کاربر + اقلام (id، تعداد) + نشانی + روش ارسال + کوپن.
// کلید خام در نام کلید ذخیره‌سازی قرار نمی‌گیرد؛ فقط هش cyrb53 آن ذخیره می‌شود (بدون PII خام).

export type IdemItem = { id: string; qty: number }

export interface IdemStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

/** هش قطعی و کوتاه (cyrb53) — فقط برای مشتق‌کردن نام کلید حافظه استفاده می‌شود */
export function cyrb53(str: string, seed = 0): number {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed
  for (let i = 0, ch; i < str.length; i++) {
    ch = str.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507)
  h1 = Math.imul(h1 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507)
  h2 = Math.imul(h2 ^ (h1 >>> 13), 3266489909)
  return 4294967296 * (2097151 & h2) + (h1 >>> 0)
}

/** fingerprint قطعی از اجزای اثرگذار بر سفارش؛ ترتیب اقلام نرمال می‌شود */
export function orderFingerprint(
  userId: string,
  items: IdemItem[],
  addressLine: string,
  shippingMethodId: string,
  couponCode: string,
): string {
  const normalized = [...items]
    .map((i) => [String(i.id), Math.max(0, Math.floor(Number(i.qty)) || 0)] as [string, number])
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]))
  return JSON.stringify([
    String(userId ?? ''),
    normalized,
    String(addressLine ?? ''),
    String(shippingMethodId ?? ''),
    String(couponCode ?? '').trim().toUpperCase(),
  ])
}

export function storageKeyFor(fingerprint: string): string {
  return 'yehja:order-idem:' + cyrb53(fingerprint).toString(16)
}

// نسخهٔ حافظه‌ای برای وقتی که Web Storage در دسترس نیست (حالت خصوصی و…)
const memoryFallback = new Map<string, string>()

function resolveStorage(storage?: IdemStorage): IdemStorage | null {
  if (storage) return storage
  try {
    if (typeof sessionStorage !== 'undefined' && sessionStorage) return sessionStorage as unknown as IdemStorage
  } catch { /* دسترسی به sessionStorage مسدود است */ }
  return null
}

function read(storage: IdemStorage | null, key: string): string | null {
  try { return storage ? storage.getItem(key) : memoryFallback.get(key) ?? null } catch { return memoryFallback.get(key) ?? null }
}

function write(storage: IdemStorage | null, key: string, value: string): void {
  if (storage) { try { storage.setItem(key, value); return } catch { /* ادامه با fallback حافظه‌ای */ } }
  memoryFallback.set(key, value)
}

function erase(storage: IdemStorage | null, key: string): void {
  memoryFallback.delete(key)
  if (storage) { try { storage.removeItem(key) } catch { /* نادیده */ } }
}

/** کلید تلاش این fingerprint را برمی‌گرداند؛ در صورت نبود، کلید تازه می‌سازد و پایدار ذخیره می‌کند (بازیابی پس از Refresh) */
export function loadOrCreateKey(fingerprint: string, storage?: IdemStorage): string {
  const s = resolveStorage(storage)
  const sk = storageKeyFor(fingerprint)
  const cached = read(s, sk)
  if (cached) return cached
  const rand = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  const key = `idem-${rand}`
  write(s, sk, key)
  return key
}

/** پس از تکمیل موفق کلید و ورودی پایدارش را پاک می‌کند؛ خرید مجدد همان سبد کلید تازه می‌گیرد */
export function clearKey(fingerprint: string, storage?: IdemStorage): void {
  erase(resolveStorage(storage), storageKeyFor(fingerprint))
}
