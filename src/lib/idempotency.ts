import { isDefinitivePlaceOrderFailure } from './orderOutcome'

// مدیریت امنِ کلید idempotency ثبت سفارش — ماژول خالص (Web Crypto + sessionStorage).
// دادهٔ خام سفارش (نشانی/شمارهٔ تلفن) هرگز ذخیره نمی‌شود؛ فقط هش SHA-256 اثرانگشت ماندگار است.
// استثنای مستند (§۹): یادداشت تلاش (n ≤۵۰۰ کاراکتر) و کد کوپن (a) برای بازیابی فرم بعد از Refresh ذخیره می‌شوند.
//
// وضعیت Storage برای هر اسلات دقیقاً یکی از سه حالت است — هرگز با هم مخلوط نمی‌شوند:
//   EMPTY   — هیچ ورودی وجود ندارد (getItem → null)
//   VALID   — ورودی وجود دارد و Schema آن معتبر است
//   CORRUPT — getItem خطا داد، JSON خراب است، یا Schema نامعتبر است (هرگز EMPTY تلقی نمی‌شود)
// در حالت CORRUPT: هیچ کلید تازه‌ای ساخته نمی‌شود، هیچ Attempt قبلی پاک یا overwrite نمی‌شود،
// و Checkout fail-closed می‌ماند (submit بسته می‌شود).
//
// سازگاری: اسلات legacy v2 پیش از هر ساخت v3 بررسی می‌شود؛ Attempt قدیمی نامشخص حفظ و با تأیید
// read-back به v3 مهاجرت داده می‌شود؛ تضاد v2/v3 ⇒ fail-closed (هیچ‌کدام خودسرانه overwrite نمی‌شود).

export interface IdemStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export type OrderKeyState = 'not_attempted' | 'attempted'
export type StorageStatus = 'EMPTY' | 'VALID' | 'CORRUPT'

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
  restored: boolean
  draft?: OrderDraft | null
}

const STORAGE_PREFIX = 'yehja-order-idem-v3'
const LEGACY_STORAGE_PREFIX = 'yehja-order-idem-v2'
const FP_RE = /^[0-9a-f]{64}$/

/** Web Crypto در دسترس نباشد — هش ضعیف هرگز fallback نمی‌شود. */
export class WebCryptoUnavailableError extends Error {
  constructor(message = 'Web Crypto API در این محیط در دسترس نیست؛ ثبت سفارش برای محافظت در برابر سفارش تکراری امکان‌پذیر نیست.') {
    super(message)
    this.name = 'WebCryptoUnavailableError'
  }
}

/** خطاهای ذخیره‌سازی/تأیید (set/remove/read-back ناموفق). */
export class OrderKeyPersistError extends Error {
  constructor(message = 'ذخیره‌سازی وضعیت سفارش در این مرورگر ممکن نشد؛ ثبت سفارش برای جلوگیری از سفارش تکراری متوقف شد.') {
    super(message)
    this.name = 'OrderKeyPersistError'
  }
}

/** دادهٔ ذخیره‌شده خراب/نامنطبق است — هیچ کلیدی ساخته نمی‌شود و Attempt قبلی حفظ می‌شود. */
export class CorruptStorageError extends OrderKeyPersistError {
  constructor(message = 'دادهٔ نگهداری‌شدهٔ سفارش در این مرورگر خراب است؛ ثبت سفارش تا بررسی دستی متوقف می‌شود. هیچ سفارش قبلی پاک یا بازنویسی نمی‌شود.') {
    super(message)
    this.name = 'CorruptStorageError'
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

/** اثرانگشت سفارش: کاربر + همهٔ مؤثره‌های ثبت سفارش. فقط هش ماندگار می‌شود. */
export async function fingerprintOrder(effective: unknown, userId: string | null | undefined): Promise<string> {
  return sha256Hex(JSON.stringify({ v: 1, u: String(userId ?? ''), e: effective ?? null }))
}

async function slotKeyWithPrefix(prefix: string, userId: string | null | undefined): Promise<string> {
  return `${prefix}:${(await sha256Hex('slot:' + String(userId ?? ''))).slice(0, 16)}`
}
const slotKey = (userId: string | null | undefined) => slotKeyWithPrefix(STORAGE_PREFIX, userId)
const legacySlotKey = (userId: string | null | undefined) => slotKeyWithPrefix(LEGACY_STORAGE_PREFIX, userId)

/** کلید معتبر برای قرارداد سرور: ‎/^[A-Za-z0-9][A-Za-z0-9_:.-]{7,79}$/‎ */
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

interface Persisted {
  v: 2 | 3
  fp: string
  key: string
  state: OrderKeyState
  at: number
  draft: OrderDraft | null
  src?: 'v2'
}

type SlotRead =
  | { status: 'EMPTY' }
  | { status: 'CORRUPT'; reason: string }
  | { status: 'VALID'; entry: Persisted }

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

const isValidState = (s: unknown): s is OrderKeyState => s === 'not_attempted' || s === 'attempted'

/** خواندن خام اسلات — سه‌حالته؛ هرگز خطا را EMPTY تلقی نمی‌کند */
async function readSlot(storage: IdemStore, slot: string, allowedVersions: (2 | 3)[]): Promise<SlotRead> {
  let raw: string | null
  try {
    raw = storage.getItem(slot)
  } catch {
    return { status: 'CORRUPT', reason: 'getItem threw' }
  }
  if (raw === null || raw === undefined) return { status: 'EMPTY' }
  try {
    const p = JSON.parse(raw) as Partial<Persisted>
    if (
      p && (p.v === 2 || p.v === 3) && allowedVersions.includes(p.v) &&
      typeof p.fp === 'string' && FP_RE.test(p.fp) &&
      isValidKey(p.key) &&
      isValidState(p.state) &&
      (p.draft === null || p.draft === undefined || isValidDraft(p.draft))
    ) {
      return { status: 'VALID', entry: { v: p.v, fp: p.fp, key: p.key, state: p.state, at: Number(p.at) || 0, draft: p.draft ?? null, src: p.src === 'v2' ? 'v2' : undefined } }
    }
    return { status: 'CORRUPT', reason: 'schema invalid' }
  } catch {
    return { status: 'CORRUPT', reason: 'json invalid' }
  }
}

const readV3 = (storage: IdemStore, slot: string) => readSlot(storage, slot, [3])
const readV2 = (storage: IdemStore, slot: string) => readSlot(storage, slot, [2])

/** setItem + تأیید بازخوانی کامل؛ در شکست، OrderKeyPersistError (و هرگز تولید کلید نامشخص) */
async function writeSlotVerified(storage: IdemStore, slot: string, p: Persisted): Promise<void> {
  try {
    storage.setItem(slot, JSON.stringify(p))
  } catch {
    throw new OrderKeyPersistError()
  }
  const back = await readV3(storage, slot)
  if (back.status !== 'VALID') {
    // پاک‌سازیِ best-effort: دادهٔ غیرقابل‌تأیید نباید ماندگار بماند
    try { storage.removeItem(slot) } catch { /* best-effort cleanup */ }
    if (back.status === 'CORRUPT') throw new CorruptStorageError('storage بعد از نوشتن مقدار خراب برگرداند؛ ثبت سفارش متوقف شد.')
    throw new OrderKeyPersistError('ذخیرهٔ سفارش در این مرورگر تأیید نشد؛ ثبت سفارش متوقف شد.')
  }
  if (back.entry.key !== p.key || back.entry.fp !== p.fp || back.entry.state !== p.state || back.entry.v !== p.v) {
    try { storage.removeItem(slot) } catch { /* best-effort cleanup */ }
    throw new OrderKeyPersistError('ذخیرهٔ سفارش با آنچه نوشته شد برابر نیست؛ ثبت سفارش متوقف شد.')
  }
}

/** removeItem + تأیید بازخوانی؛ false یعنی پاک‌سازی تأیید نشد (هرگز سفارش یا attempted قبلی را دست‌کاری نمی‌کند) */
async function removeSlotVerified(storage: IdemStore, slot: string): Promise<boolean> {
  try {
    storage.removeItem(slot)
  } catch {
    return false
  }
  let after: string | null = null
  try {
    after = storage.getItem(slot)
  } catch {
    return false // بازخوانی خطا داد ⇒ پاک‌سازی تأیید نشد
  }
  return after === null
}

/** نتیجهٔ بازرسیٔ read-only دو اسلات — هرگز چیزی نمی‌نویسد/حذف نمی‌کند */
type InspectOutcome =
  | { kind: 'empty' }
  | { kind: 'compatible'; entry: Persisted }
  | { kind: 'conflict'; reason: string }

/**
 * تطبیق read-only بین v2 و v3 — همان قوانین reconcile ولی بدون هیچ نوشتنی:
 *  - هر CORRUPT ⇒ conflict
 *  - فقط یکی معتبر ⇒ compatible با آن همان (همان view مؤثر)
 *  - هر دو VALID: کلید یکسان + fp یکسان + state بدون عقب‌روی + draft سازگار ⇒ compatible (v3 مرجع، با draft ادغام‌شده)؛ وگرنه conflict
 */
async function inspectV2V3(storage: IdemStore, slot: string, legacySlot: string): Promise<InspectOutcome> {
  const [legacyRead, v3Read] = await Promise.all([readV2(storage, legacySlot), readV3(storage, slot)])
  if (legacyRead.status === 'CORRUPT' || v3Read.status === 'CORRUPT') return { kind: 'conflict', reason: 'corrupt slot' }
  if (legacyRead.status === 'EMPTY') return v3Read.status === 'VALID' ? { kind: 'compatible', entry: v3Read.entry } : { kind: 'empty' }
  if (v3Read.status === 'EMPTY') return { kind: 'compatible', entry: legacyRead.entry }
  const le = legacyRead.entry, cu = v3Read.entry
  if (le.key !== cu.key) return { kind: 'conflict', reason: 'key mismatch' }
  if (le.fp !== cu.fp) return { kind: 'conflict', reason: 'fingerprint mismatch' }
  if (STATE_RANK[cu.state] < STATE_RANK[le.state]) return { kind: 'conflict', reason: 'attempted downgraded' }
  let draft: OrderDraft | null
  try {
    draft = mergeV2V3Draft(le.draft, cu.draft)
  } catch {
    return { kind: 'conflict', reason: 'draft mismatch' }
  }
  return { kind: 'compatible', entry: { ...cu, draft } }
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

const STATE_RANK: Record<OrderKeyState, number> = { not_attempted: 0, attempted: 1 }

const DRAFTS_SAME = (a: OrderDraft | null, b: OrderDraft | null): boolean =>
  (!a && !b) || (!!a && !!b && SAME_DRAFT(a, b))

/**
 * draftهای دو نسخه را ادغام می‌کند؛ ناسازگاری ⇒ CorruptStorageError — هیچ‌کدام بازنویسی نمی‌شوند.
 * قانون: هیچ draftی (یادداشت/کوپن/روش ارسال/نشانی) هرگز در مهاجرت گم نمی‌شود.
 */
function mergeV2V3Draft(legacy: OrderDraft | null, current: OrderDraft | null): OrderDraft | null {
  if (!legacy) return current
  if (!current) return cleanDraft(legacy) // مهاجرت payload تلاش (ممیزی: High — draft هرگز drop نمی‌شود)
  if (SAME_DRAFT(legacy, current)) return current
  throw new CorruptStorageError('دو نسخه از وضعیت سفارش (v2/v3) با یادداشت/کوپن/روش ارسال/نشانی متفاوت وجود دارند؛ هیچ‌کدام بازنویسی نشدند. بررسی دستی لازم است.')
}

/**
 * سازگاری v2/v3 — اسلات «مؤثر» را برمی‌گرداند یا خطای fail-closed می‌دهد:
 *  - EMPTY هر دو ⇒ { cur: null }
 *  - v2 VALID + v3 EMPTY ⇒ مهاجرت با حفظ کلید **و draft** (تأیید read-back)؛ پاک‌سازی v2 حتماً تأیید می‌شود؛ شکست هرکدام ⇒ خطا و ادامه ممنوع
 *  - v2 VALID + v3 VALID:
 *      · کلید متفاوت ⇒ CorruptStorageError — هیچ‌کدام تغییر نمی‌کند
 *      · اثرانگشت (fingerprint) متفاوت ⇒ CorruptStorageError — Attempt قبلی ممکن است هنوز مصرف‌نشده باشد؛ هیچ‌کدام تغییر نمی‌کنند
 *      · v3.state از v2.state عقب‌روتر باشد (attempted v2 → not_attempted v3) ⇒ CorruptStorageError — Attempt قبلی حفظ می‌شود
 *      · v3 مساوی یا جلوتر + draftها سازگار ⇒ v2 تکراری است: draft ادغام/مهاجرت می‌شود (تأییدشده)، سپس v2 پاک و **حتماً** تأیید می‌شود؛ شکست پاک‌سازی ⇒ CorruptStorageError (هیچ عملیاتی ادامه نمی‌یابد)
 *  - v2 VALID + v3 CORRUPT ⇒ CorruptStorageError — هیچ‌کدام بازنویسی نمی‌شوند
 *  - هر CORRUPT ⇒ CorruptStorageError — هیچ اسلات جدیدی ساخته نمی‌شود
 */
async function reconcileV2AndV3(
  storage: IdemStore,
  legacyRead: SlotRead,
  v3Read: SlotRead,
  slot: string,
  legacySlot: string,
): Promise<{ cur: Persisted | null }> {
  if (legacyRead.status === 'VALID') {
    if (v3Read.status === 'EMPTY') {
      const p: Persisted = {
        v: 3,
        fp: legacyRead.entry.fp,
        key: legacyRead.entry.key,
        state: legacyRead.entry.state,
        at: legacyRead.entry.at,
        draft: cleanDraft(legacyRead.entry.draft), // payload تلاش حفظ می‌شود
        src: 'v2',
      }
      await writeSlotVerified(storage, slot, p) // خطا ⇒ throw؛ v2 دست‌نخورده
      const removed = await removeSlotVerified(storage, legacySlot)
      if (!removed) {
        // Attempt هنوز در v2 هست ولی v3 هم نوشته شد؛ ادامه ممنوع — هر دو تلاش حفظ می‌شوند تا بررسی انسانی.
        throw new CorruptStorageError('مهاجرت به v3 انجام شد ولی پاک‌سازیِ تأییدشدهٔ اسلات v2 شکست خورد؛ هیچ عملیاتی ادامه نمی‌یابد. بررسی دستی لازم است.')
      }
      return { cur: p }
    }
    if (v3Read.status === 'VALID') {
      if (legacyRead.entry.key !== v3Read.entry.key) {
        throw new CorruptStorageError('دو نسخه از وضعیت تلاش سفارش (v2/v3) با کلیدهای متفاوت وجود دارد؛ هیچ‌کدام بازنویسی نشد. بررسی دستی لازم است.')
      }
      if (legacyRead.entry.fp !== v3Read.entry.fp) {
        throw new CorruptStorageError('اثرانگشت تلاش در v2 و v3 متفاوت است؛ Attempt قبلی ممکن است هنوز مصرف‌نشده باشد — هیچ‌کدام بازنویسی نشدند. بررسی دستی لازم است.')
      }
      if (STATE_RANK[v3Read.entry.state] < STATE_RANK[legacyRead.entry.state]) {
        throw new CorruptStorageError('وضعیت Attempt در v3 از نسخهٔ v2 قدیمی‌تر است (attempted عقب‌روی کرده)؛ Attempt قبلی حفظ می‌شود و هیچ‌کدام بازنویسی نمی‌شوند. بررسی دستی لازم است.')
      }
      const mergedDraft = mergeV2V3Draft(legacyRead.entry.draft, v3Read.entry.draft)
      let cur = v3Read.entry
      if (!DRAFTS_SAME(v3Read.entry.draft, mergedDraft)) {
        cur = { ...v3Read.entry, draft: mergedDraft, at: Date.now() }
        await writeSlotVerified(storage, slot, cur) // تأییدشده؛ v2 دست‌نخورده می‌ماند
      }
      const removed = await removeSlotVerified(storage, legacySlot)
      if (!removed) {
        throw new CorruptStorageError('دو نسخه با کلید و محتوای یکسان تأیید شدند ولی پاک‌سازیِ اسلات v2 شکست خورد؛ هیچ عملیاتی ادامه نمی‌یابد تا بررسی دستی انجام شود.')
      }
      return { cur }
    }
    // v3Read === 'CORRUPT'
    throw new CorruptStorageError('اسلات v3 خراب است در حالی که Attempt قدیمی v2 موجود است؛ هیچ‌کدام بازنویسی نشد.')
  }
  // legacy EMPTY
  return { cur: v3Read.status === 'VALID' ? v3Read.entry : null }
}

/**
 * کلید سفارش را برمی‌گرداند (می‌سازد یا بازیابی می‌کند).
 * - CORRUPT (v2 یا v3) ⇒ CorruptStorageError — هیچ کلید تازه‌ای ساخته نمی‌شود.
 * - اسلات attempted ⇒ همان کلیدِ تلاش قبلی، صرف‌نظر از fingerprint (بازیابی Refresh).
 * - اسلات not_attempted و fingerprint یکسان ⇒ همان کلید (draft به‌روز می‌شود اگر changed باشد).
 * - در غیر این صورت کلید تازه ساخته و (با تأیید) ماندگار می‌شود.
 */
export async function ensureOrderKey(
  storage: IdemStore | null,
  fp: string,
  userId: string | null | undefined = '',
  draft?: OrderDraft | null,
): Promise<OrderKeyInfo> {
  if (!storage) throw new OrderKeyPersistError('sessionStorage در دسترس نیست؛ ثبت سفارش امکان‌پذیر نیست.')
  const slot = await slotKey(userId)
  const legacySlot = await legacySlotKey(userId)

  const [legacyRead, v3Read] = await Promise.all([readV2(storage, legacySlot), readV3(storage, slot)])
  if (legacyRead.status === 'CORRUPT') throw new CorruptStorageError('دادهٔ Attempt قدیمی (v2) خراب است؛ هیچ کلیدی ساخته نشد.')
  if (v3Read.status === 'CORRUPT' && legacyRead.status !== 'VALID') throw new CorruptStorageError('دادهٔ Attempt فعلی (v3) خراب است؛ هیچ کلیدی ساخته نشد و Attempt قبلی حفظ شد.')

  const { cur } = await reconcileV2AndV3(storage, legacyRead, v3Read, slot, legacySlot)
  if (cur) {
    if (cur.state === 'attempted') return toInfo(cur, true) // هرگز بچرخد و هرگز overwrite نشود
    if (cur.fp === fp) {
      const nextDraft = cleanDraft(draft)
      if (nextDraft && !SAME_DRAFT(cur.draft, nextDraft)) {
        await writeSlotVerified(storage, slot, { ...cur, at: Date.now(), draft: nextDraft })
        return { key: cur.key, state: 'not_attempted', fingerprint: fp, restored: true, draft: nextDraft }
      }
      return toInfo(cur, true)
    }
  }
  return rotateOrderKey(storage, fp, userId, 'not_attempted', draft)
}

/** کلید تازه برای اسلات خالی/not_attempted می‌سازد و با تأیید ذخیره می‌کند. هرگز attempted را overwrite نمی‌کند. */
export async function rotateOrderKey(
  storage: IdemStore | null,
  fp: string,
  userId: string | null | undefined = '',
  state: OrderKeyState = 'not_attempted',
  draft?: OrderDraft | null,
): Promise<OrderKeyInfo> {
  if (!storage) throw new OrderKeyPersistError('sessionStorage در دسترس نیست؛ ثبت سفارش امکان‌پذیر نیست.')
  const slot = await slotKey(userId)
  // هیچ Attempt مبهمی نباید جایگزین شود — حتی اگر caller اشتباه صدا بزند
  const legacyRead = await readV2(storage, await legacySlotKey(userId))
  if (legacyRead.status === 'CORRUPT') throw new CorruptStorageError('دادهٔ Attempt قدیمی (v2) خراب است؛ کلید ساخته نشد.')
  const cur = await readV3(storage, slot)
  if (cur.status === 'CORRUPT') throw new CorruptStorageError('دادهٔ Attempt فعلی (v3) خراب است؛ کلید ساخته نشد.')
  if (cur.status === 'VALID' && cur.entry.state === 'attempted') {
    throw new CorruptStorageError('Attempt در حال انجام است؛ ساخت کلید تازه خودسرانه مجاز نیست.')
  }
  const key = genIdempotencyKey()
  const p: Persisted = { v: 3, fp, key, state, at: Date.now(), draft: cleanDraft(draft) }
  await writeSlotVerified(storage, slot, p)
  return toInfo(p, false)
}

/**
 * بلافاصله قبل از ارسال درخواست: اسلات must-attempted شده و تأیید می‌شود.
 * هر شکست ⇒ خطا؛ Checkout درخواست را ارسال نمی‌کند.
 */
export async function markOrderAttempted(
  storage: IdemStore | null,
  userId: string | null | undefined = '',
): Promise<OrderKeyInfo> {
  if (!storage) throw new OrderKeyPersistError('sessionStorage در دسترس نیست؛ ثبت سفارش امکان‌پذیر نیست.')
  const slot = await slotKey(userId)
  const read = await readV3(storage, slot)
  if (read.status === 'CORRUPT') throw new CorruptStorageError('دادهٔ Attempt فعلی (v3) خراب است؛ ارسال لغو شد.')
  if (read.status !== 'VALID') throw new OrderKeyPersistError('کلید ثبت سفارش یافت نشد (session storage نامعتبر است)؛ صفحه را تازه کنید.')
  if (read.entry.state === 'attempted') return toInfo(read.entry, true) // idempotent و تأییدشده
  const next: Persisted = { ...read.entry, state: 'attempted', at: Date.now() }
  await writeSlotVerified(storage, slot, next)
  return { key: next.key, state: 'attempted', fingerprint: next.fp, restored: true, draft: next.draft }
}

/**
 * پاک‌سازیِ attempted با تأیید read-back — **هم اسلات v3 هم اسلات legacy v2**؛ true فقط اگر هر دو واقعاً پاک شده باشند.
 * هرگز کلیدی نمی‌سازد؛ در شکست هرکدام ⇒ false (Checkout fail-closed می‌ماند و دوباره تلاش می‌کند).
 */
export async function clearOrderKeyVerified(
  storage: IdemStore | null,
  userId: string | null | undefined = '',
): Promise<boolean> {
  if (!storage) return false
  const slot = await slotKey(userId)
  const legacySlot = await legacySlotKey(userId)
  // قبل از هر حذف: هر دو اسلات خوانده و تطبیق داده می‌شوند؛ در تعارض هیچ‌کدام حذف نمی‌شوند
  const outcome = await inspectV2V3(storage, slot, legacySlot)
  if (outcome.kind === 'conflict') return false
  const [v2ok, v3ok] = await Promise.all([
    removeSlotVerified(storage, legacySlot),
    removeSlotVerified(storage, slot),
  ])
  return v2ok && v3ok
}

/** خطای قطعی 4xx: تلاش قبلی خاتمه‌یافته تلقی می‌شود؛ پاک‌سازی تأییدشده؛ در شکست ⇒ false. */
export async function resolveDefinitiveFailure(
  storage: IdemStore | null,
  userId: string | null | undefined = '',
): Promise<boolean> {
  if (!storage) return false
  // هر دو اسلات (v3 و legacy v2) — وگرنه تلاش ثبت‌نشدهٔ قدیمی در v2 زنده می‌ماند و مهاجرت دوباره آن را به عنوان Attempt حل‌نشده برمی‌گرداند
  return clearOrderKeyVerified(storage, userId)
}

/** پس از موفقیت قطعی (یا deduplicated): کلید مصرف‌شده پاک و تأیید می‌شود. */
export async function clearOrderKey(
  storage: IdemStore | null,
  userId: string | null | undefined = '',
): Promise<boolean> {
  return clearOrderKeyVerified(storage, userId)
}

/** view هر دو اسلات کاربر (v3 و legacy v2) بدون ساخت کلید و بدون هیچ نوشتنی؛ CORRUPT ⇒ خطا (fail-closed) */
export async function peekOrderAttempt(
  storage: IdemStore | null,
  userId: string | null | undefined = '',
): Promise<OrderKeyInfo | null> {
  if (!storage) return null
  const slot = await slotKey(userId)
  const legacySlot = await legacySlotKey(userId)
  const outcome = await inspectV2V3(storage, slot, legacySlot)
  if (outcome.kind === 'conflict') {
    // هرگز v3 را کورکورانه انتخاب نمی‌کند — هر تعارضی fail-closed است
    throw new CorruptStorageError('تعارض بین نسخه‌های v2/v3 اسلات تلاش سفارش؛ بررسی دستی لازم است.')
  }
  return outcome.kind === 'compatible' ? toInfo(outcome.entry, true) : null
}

/** آیا payload فعلی با fingerprintِ کلید attempted یکی است؟ */
export function verifyAttemptedPayload(info: OrderKeyInfo | null, currentFingerprint: string | null | undefined): boolean {
  if (!info || !currentFingerprint) return false
  return info.fingerprint === currentFingerprint
}

// ---------- تصمیمات چرخهٔ‌عمر تلاش ثبت سفارش (همان کد اجراییِ رابط) ----------

export type OrderAttemptClassification =
  | { kind: 'success'; deduplicated: boolean }
  | { kind: 'ambiguous' }
  | { kind: 'definitive_failure' }
  | { kind: 'mismatch' }

/**
 * نتیجهٔ place_order سرور را به طبقهٔ تصمیم تبدیل می‌کند.
 * ناوردایی سختگیر: «definitive_failure» فقط وقتی ممکن است که outcome **سه شرط** را داشته باشد:
 *   ۱) کد خطای پایدار شناخته‌شدهٔ سرور (allowlist در orderOutcome)؛
 *   ۲) status دقیقاً مطابق نگاشت همان کد؛
 *   ۳) از مسیر parse پاسخ HTTP آمده باشد (status روی outcome ثبت شده باشد — خودِ status=۰ یعنی روی-سیم نیست).
 * هر چیز دیگر (بدون status، بدون کد، کد ناشناخته، status نامنطبق) = ambiguous.
 * پرچمِ ambiguous روی outcome هرگز مدرک قطعی بودن نیست.
 * mismatch با هر status دستهٔ جداست و Attempt را خاتمه نمی‌دهد.
 */
export function classifyPlaceOrderOutcome(res: { ok: boolean; ambiguous?: boolean; deduplicated?: boolean; error?: string; code?: string; status?: number }): OrderAttemptClassification {
  if (res.ok) return { kind: 'success', deduplicated: res.deduplicated === true }
  if (res.code === 'IDEMPOTENCY_KEY_PAYLOAD_MISMATCH') return { kind: 'mismatch' }
  if (typeof res.status === 'number' && isDefinitivePlaceOrderFailure(res.status, res.code)) {
    return { kind: 'definitive_failure' }
  }
  return { kind: 'ambiguous' }
}

/** قبل از ارسال درخواست: اسلات attempted می‌شود و این تأیید می‌شود (در شکست، خطا). */
export async function beginOrderAttempt(store: IdemStore | null, userId: string | null | undefined): Promise<OrderKeyInfo> {
  return markOrderAttempted(store, userId)
}

/**
 * موفقیت قطعی (یا deduplicated):
 * ۱) پاک‌سازی تأییدشده انجام می‌شود؛
 * ۲) فقط اگر پاک‌سازی تأیید شد، کلید تازهٔ not_attempted ساخته می‌شود؛
 * ۳) اگر پاک‌سازی شکست خورد، NOTHING ساخته نمی‌شود و null + cleared=false برمی‌گردد —
 *    ثبت سفارش بعدی توسط Checkout مسدود می‌ماند (fail-closed) تا پاک‌سازی مجدد تأییدشده انجام شود.
 */
export async function finishOrderAttemptSuccess(
  store: IdemStore | null,
  userId: string | null | undefined,
  nextFingerprint: string,
): Promise<{ cleared: boolean; info: OrderKeyInfo | null }> {
  const cleared = await clearOrderKeyVerified(store, userId)
  if (!cleared) return { cleared: false, info: null }
  try {
    const info = await ensureOrderKey(store, nextFingerprint, userId, null)
    return { cleared: true, info }
  } catch {
    return { cleared: true, info: null } // پاک شد ولی ساخت کلید تازه اختیاری است؛ دفعه بعد ساخته می‌شود
  }
}

/** پاسخ نامشخص (شبکه/تایم‌اوت/5xx/JSON ناقص): کلید حفظ می‌شود. */
export async function finishOrderAttemptAmbiguous(): Promise<void> {
  // هیچ چیزی پاک نمی‌شود.
}

/** خطای قطعی 4xx: تلاش قبلی خاتمه می‌یابد؛ پاک‌سازی تأییدشده؛ در شکست ⇒ null (Checkout fail-closed). */
export async function finishOrderAttemptDefinitiveFailure(
  store: IdemStore | null,
  userId: string | null | undefined,
  fingerprint: string,
): Promise<OrderKeyInfo | null> {
  const cleared = await resolveDefinitiveFailure(store, userId)
  if (!cleared) return null
  return ensureOrderKey(store, fingerprint, userId, null)
}

/** بازیابی بعد از Refresh: همان keyInfo؛ CORRUPT ⇒ خطا. */
export async function restoreOrderAttempt(
  store: IdemStore | null,
  fingerprint: string,
  userId: string | null | undefined,
  draft?: OrderDraft | null,
): Promise<OrderKeyInfo> {
  return ensureOrderKey(store, fingerprint, userId, draft)
}
// ---------- پاک‌سازیِ ناتمام (clear-pending marker) ----------
const CLEAR_PENDING_PREFIX = 'yehja-order-clear-pending'
const clearPendingSlot = (userId: string | null | undefined) => slotKeyWithPrefix(CLEAR_PENDING_PREFIX, userId)

export interface ClearPendingInfo {
  /** دلیل marker: سفارش در سرور ثبت شد ولی پاک‌سازی محلی ناتمام ماند، یا خطای قطعی خورد و پاک‌سازی شکست خورد — هر دو «ایمن برای پاک‌سازی مجدد» هستند */
  reason: 'server-success' | 'definitive-failure'
  orderId: string | null
  code: string | null
  at: number
}

/** marker را تأییدشده می‌نویسد؛ false ⇒ هیچ تضمینی نیست و Checkout روی همین mount باقی می‌ماند (fail-closed) */
export async function markOrderClearPending(
  store: IdemStore | null,
  userId: string | null | undefined,
  info: { reason: 'server-success' | 'definitive-failure'; orderId?: string | null; code?: string | null },
): Promise<boolean> {
  if (!store) return false
  const p = {
    v: 1 as const,
    reason: info.reason,
    orderId: info.orderId ? String(info.orderId).slice(0, 64) : null,
    code: info.code ? String(info.code).slice(0, 40) : null,
    at: Date.now(),
  }
  const slot = await clearPendingSlot(userId)
  try { store.setItem(slot, JSON.stringify(p)) } catch { return false }
  let back: string | null = null
  try { back = store.getItem(slot) } catch { return false }
  if (!back) return false
  try {
    const b = JSON.parse(back) as Record<string, unknown> | null
    return !!b && b.v === 1 && b.reason === p.reason && b.orderId === p.orderId && b.code === p.code
  } catch { return false }
}

/** marker را می‌خواند؛ خرابی ⇒ CorruptStorageError (Checkout fail-closed می‌شود) */
export async function peekOrderClearPending(
  store: IdemStore | null,
  userId: string | null | undefined,
): Promise<ClearPendingInfo | null> {
  if (!store) return null
  const slot = await clearPendingSlot(userId)
  let raw: string | null = null
  try { raw = store.getItem(slot) } catch { throw new CorruptStorageError('خواندن وضعیت «پاک‌سازی ناتمام» ممکن نشد؛ ثبت سفارش بعدی مسدود می‌ماند.') }
  if (!raw) return null
  try {
    const p = JSON.parse(raw) as Record<string, unknown> | null
    if (p && (p.reason === 'server-success' || p.reason === 'definitive-failure') && Number.isFinite(Number(p.at))) {
      return {
        reason: p.reason,
        orderId: typeof p.orderId === 'string' ? p.orderId : null,
        code: typeof p.code === 'string' ? p.code : null,
        at: Number(p.at),
      }
    }
  } catch { /* fall through */ }
  throw new CorruptStorageError('وضعیت «پاک‌سازی ناتمام» ذخیره‌شده خراب است؛ ثبت سفارش بعدی مسدود می‌ماند.')
}

/** پاک‌سازیِ تأییدشدهٔ marker؛ false ⇒ marker ممکن است مانده باشد */
export async function clearOrderClearPendingVerified(
  store: IdemStore | null,
  userId: string | null | undefined,
): Promise<boolean> {
  if (!store) return false
  return removeSlotVerified(store, await clearPendingSlot(userId))
}

/** پاک‌سازیِ کامل و تأییدشده: attempt (v3+v2) + marker — فقط وقتی همه تأیید شوند true */
export async function clearAllAttemptStateVerified(
  store: IdemStore | null,
  userId: string | null | undefined,
): Promise<boolean> {
  const slots = await clearOrderKeyVerified(store, userId)
  if (!slots) return false // marker هرگز پاک نمی‌شود تا attempt واقعاً و تأییدشده پاک نشده باشد
  return clearOrderClearPendingVerified(store, userId)
}
