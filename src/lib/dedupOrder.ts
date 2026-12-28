// بازیابیِ سفارش "deduplicated" — منطق خالص و قابل آزمون (بدون اثر جانبی).
// سرور پاسخ deduplicated=true با همان payload کلید قبلی را می‌دهد؛ سفارش اصلی از روی **دادهٔ خودِ سرور**
// بازیابی می‌شود؛ هرگز از روی ورودی‌های فرم کلاینت بازسازی نمی‌شود و هیچ اثر جانبی‌ای (کسر موجودی،
// افزایش فروش، مصرف کوپن، آگهی/audit ثبت سفارش تازه) اعمال نمی‌شود.
// اگر دادهٔ سرور کامل/معتبر نباشد ⇒ ORDER_RESPONSE_INCOMPLETE — هیچ سفارش جعلی ساخته نمی‌شود.
import type { Order, OrderStatus } from '../types'

/** نمایهٔ ساختاریِ پاسخ سرور برای بازیابی deduplicated (بار نشر type-only نیست تا این ماژول خالص بماند) */
export interface DedupServerOrder {
  id: string
  code: string
  subtotal: number
  shippingCost: number
  shippingMethod: string
  shippingMethodId?: string
  discount: number
  total: number
  status: string
  paymentStatus?: string
  addressLine?: string
  note?: string
  couponCode?: string
  createdAtMs?: number
  items: Array<{ id: string; title: string; qty: number; unitPrice: number }>
}

export type RecoverDedupResult =
  | { ok: true; order: Order }
  | { ok: false; code: 'ORDER_RESPONSE_INCOMPLETE'; error: string }

const KNOWN_STATUS: readonly OrderStatus[] = ['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded']

function asNonNegFinite(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0
}

/**
 * اعتبارسنجی دادهٔ «سفارشِ ثبت‌شدهٔ سرور» — همان معیاری که orderApi برای ok:true به‌کار می‌برد.
 * هر نقص ⇒ شرح مشکل (رشته)؛ یعنی پاسخ "موفق" هرگز سفارش جعلی/ناقص باز نمی‌گرداند.
 */
export function serverOrderProblem(so: DedupServerOrder | null | undefined): string | null {
  if (!so || typeof so !== 'object') return 'بدنهٔ سفارش وجود ندارد'
  if (typeof so.id !== 'string' || so.id.length === 0) return 'شناسهٔ سفارش نامعتبر'
  if (typeof so.code !== 'string' || so.code.length === 0) return 'کد سفارش نامعتبر'
  for (const [k, v] of Object.entries({ subtotal: so.subtotal, shippingCost: so.shippingCost, discount: so.discount, total: so.total })) {
    if (!asNonNegFinite(v)) return `مبلغ «${k}» نامعتبر`
  }
  if (!Array.isArray(so.items) || so.items.length === 0) return 'اقلام سفارش خالی/نامعتبر'
  for (const it of so.items) {
    if (!it || typeof it !== 'object') return 'قلم سفارش معتبر نیست'
    if (typeof it.id !== 'string' || it.id.length === 0) return 'شناسهٔ قلم سفارش نامعتبر'
    if (typeof it.title !== 'string' || it.title.length === 0) return 'عنوان قلم سفارش نامعتبر'
    if (typeof it.qty !== 'number' || !Number.isInteger(it.qty) || it.qty < 1) return 'تعداد قلم سفارش نامعتبر'
    if (!asNonNegFinite(it.unitPrice)) return 'قیمت واحد نامعتبر'
  }
  if (typeof so.shippingMethod !== 'string' || so.shippingMethod.length === 0) return 'روش ارسال نامعتبر'
  return null
}

/** ادغام سفارش بازیابی‌شده در فهرست — additive/idempotent؛ هرگز چیزی را بازنویسی نمی‌کند */
export function mergeRecoveredOrder<T extends { id: string }>(orders: T[], order: T): { orders: T[]; added: boolean } {
  if (orders.some((o) => o.id === order.id)) return { orders, added: false }
  return { orders: [order, ...orders], added: true }
}

export function recoverDeduplicatedOrder(so: DedupServerOrder | null | undefined, userId: string): RecoverDedupResult {
  const incomplete = (detail: string): RecoverDedupResult => ({
    ok: false,
    code: 'ORDER_RESPONSE_INCOMPLETE',
    error: `پاسخ سفارشِ تکراری از سرور ناقص است (${detail})؛ هیچ سفارشی ساخته نشد. وضعیت را در «سفارش‌های من» بررسی کنید.`,
  })

  const problem = serverOrderProblem(so)
  if (problem || !so) return incomplete(problem ?? 'بدنهٔ سفارش وجود ندارد')

  const createdAt = Number.isFinite(so.createdAtMs) && (so.createdAtMs as number) > 0 ? (so.createdAtMs as number) : Date.now()
  const status = KNOWN_STATUS.includes(so.status as OrderStatus) ? (so.status as OrderStatus) : 'pending'
  const order: Order = {
    id: so.id,
    code: so.code,
    userId,
    items: so.items.map((it) => ({ productId: it.id, title: it.title, qty: it.qty, unitPrice: it.unitPrice })),
    subtotal: so.subtotal,
    shippingCost: so.shippingCost,
    shippingMethod: so.shippingMethod,
    discount: so.discount,
    total: so.total,
    paymentMethod: 'پرداخت درب محل (نقدی هنگام تحویل)',
    installment: false,
    addressLine: (so.addressLine ?? '').trim(),
    status,
    trackingCode: '',
    note: (so.note ?? '').trim(),
    createdAt,
  }
  return { ok: true, order }
}

/** آیا سبد فعلی دقیقاً همان اقلام سرور را دارد؟ (برای پاک‌سازیِ اختیاریِ cart فقط در حالت برابری دقیق) */
export function cartMatchesServerItems(cartLines: ReadonlyArray<{ id: string; qty: number }>, serverItems: ReadonlyArray<{ id: string; qty: number }>): boolean {
  if (cartLines.length !== serverItems.length) return false
  const serverQty = new Map(serverItems.map((i) => [i.id, i.qty]))
  return cartLines.every((l) => serverQty.get(l.id) === l.qty)
}
