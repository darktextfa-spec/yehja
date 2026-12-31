// قرارداد صریحِ خطا/موفقیت برای place_order — مشترک بین کلاینت (orderApi) و آزمون‌ها.
// فقط کدِ خطای پایدار + وضعیت HTTP مطابق آن «قطعی» تلقی می‌شود؛ هرگز خودِ status کافی نیست.
import { serverOrderProblem, type DedupServerOrder } from './dedupOrder'

/**
 * allowlist کدهای پایدار سرور که فقط آن‌ها (همراه با status دقیقاً مطابقشان) می‌توانند Attempt را خاتمه دهند.
 * هر کدام تضمین می‌کنند که هیچ سفارشی درج نشده است:
 *  - INVALID_IDEMPOTENCY_KEY (400): کلید قبل از RPC رد شد — هیچ درجی رخ نداده.
 *  - INVALID_ORDER_REQUEST (400): ورودی/اعتبارسنجی قبل یا داخل RPC رد شد — تراکنش قبل از درج abort می‌شود (22023/ورودی/سبد/merged>99).
 *  - UNAUTHORIZED (401): احراز هویت قبل از RPC ناموفق بود — هیچ درجی رخ نداده.
 *  - FORBIDDEN (403): درخواست قبل از RPC مسدود/مردود شد — هیچ درجی رخ نداده.
 *  - INSUFFICIENT_STOCK (409): تراکنش با P0001 قبل از درج abort شد.
 *  - INVALID_ORDER (400): تراکنش با P0002 قبل از درج abort شد.
 *  - INVALID_SHIPPING_METHOD (400): تراکنش با P0003 قبل از درج abort شد.
 *  - ORDER_PRODUCT_UNAVAILABLE (400): تراکنش با P0004 قبل از درج abort شد.
 * IDEMPOTENCY_KEY_PAYLOAD_MISMATCH (409) عمداً در این فهرست نیست — mismatch است، نه قطعی.
 * هر کد ناشناخته (حتی با 400/401/403/409) و هر status دیگر = مبهم (Attempt حفظ می‌شود).
 */
export const DEFINITIVE_PLACE_ORDER_CODES: ReadonlyMap<string, number> = new Map([
  ['INVALID_IDEMPOTENCY_KEY', 400],
  ['INVALID_ORDER_REQUEST', 400],
  ['UNAUTHORIZED', 401],
  ['FORBIDDEN', 403],
  ['INSUFFICIENT_STOCK', 409],
  ['INVALID_ORDER', 400],
  ['INVALID_SHIPPING_METHOD', 400],
  ['ORDER_PRODUCT_UNAVAILABLE', 400],
])

/** قطعی فقط وقتی هر دو شرط برقرار باشد: کد شناخته‌شدهٔ allowlist + status دقیقاً مطابق قرارداد */
export function isDefinitivePlaceOrderFailure(status: number, code: string | undefined): boolean {
  if (!code) return false
  const expected = DEFINITIVE_PLACE_ORDER_CODES.get(code)
  return expected === status
}

export interface PlaceOrderFailure {
  ok: false
  ambiguous: boolean
  error: string
  code?: string
  /** وضعیت HTTP اصلی (صفر = خطای شبکه/نبود پاسخ) — برای دفاع عمقی در classifyPlaceOrderOutcome */
  status: number
}

const asObjOrNull = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : null

/** معادل دقیقِ مسیر orderApi برای «پاسخ خطای HTTP»: کد ناشناخته/نبود کد/وضعیت نامناسب ⇒ ambiguous */
export function failureFromHttpResponse(status: number, body: unknown): PlaceOrderFailure {
  const b = asObjOrNull(body)
  const code = typeof b?.code === 'string' ? b.code : undefined
  const msg = typeof b?.error === 'string' && b.error.trim() ? b.error.trim() : `خطای سرور (${status})`
  if (code === 'IDEMPOTENCY_KEY_PAYLOAD_MISMATCH') {
    // Attempt حل‌نشده است — نه قطعی، نه مبهم 5xx؛ کلید هرگز پاک یا عوض نمی‌شود.
    return { ok: false, ambiguous: false, error: msg, code, status }
  }
  const definitive = isDefinitivePlaceOrderFailure(status, code)
  return { ok: false, ambiguous: !definitive, error: msg, code, status }
}

/**
 * خطای محلیِ نبود نشست یا شکستِ getSession — هیچ پاسخ قطعی‌ای از سرور وجود ندارد.
 * status=۰ (روی-سیم نیست) ⇒ حتی اگر کسی status/code جعل کند، allowlist تطبیق نمی‌کند — هرگز قطعی نیست.
 * پیام فارسی کاربر را حفظ می‌کند؛ Attempt حفظ می‌شود (هرگز پاک/عوض نمی‌شود).
 */
export function localAuthFailureOutcome(message: string): PlaceOrderFailure {
  return { ok: false, ambiguous: true, error: message, status: 0 }
}

/** معادل دقیقِ مسیر خطای شبکهٔ orderApi — همیشه ambiguous (کلید حفظ می‌شود) */
export function networkFailureOutcome(): PlaceOrderFailure {
  return {
    ok: false,
    ambiguous: true,
    error: 'اتصال شبکه برقرار نشد؛ نتیجهٔ سفارش نامشخص است. چند لحظه دیگر دوباره تلاش کنید (سفارش تکراری ثبت نمی‌شود).',
    status: 0,
  }
}

const rawNum = (v: unknown): number => (typeof v === 'number' ? v : NaN)

/**
 * گیت «پاسخ موفق سرور» — همان چیزی که orderApi قبل از ok:true به‌کار می‌برد.
 * هر نقص (ok!==true / نبود id / دادهٔ ناقص) ⇒ شرح مشکل (رشته)؛ null یعنی پاسخ قابل اتکا است.
 */
export function placeOrderSuccessProblem(body: unknown): string | null {
  const b = asObjOrNull(body)
  if (!b || b.ok !== true) return 'پاسخ نامشخص از سرور؛ نتیجهٔ سفارش مشخص نیست. دوباره تلاش کنید (سفارش تکراری ثبت نمی‌شود).'
  const rawOrder = asObjOrNull(b.order)
  if (!rawOrder || typeof rawOrder.id !== 'string' || rawOrder.id.length === 0) {
    return 'پاسخ نامشخص از سرور؛ نتیجهٔ سفارش مشخص نیست. دوباره تلاش کنید (سفارش تکراری ثبت نمی‌شود).'
  }
  const itemsIn = Array.isArray(rawOrder.items) ? (rawOrder.items as unknown[]) : null
  if (!itemsIn || itemsIn.length === 0) return 'اقلام سفارش در پاسخ سرور خالی/نامعتبر است.'
  const items = itemsIn.map((it) => {
    const r = asObjOrNull(it)
    return {
      id: typeof r?.id === 'string' ? r.id : '',
      title: typeof r?.title === 'string' ? r.title : '',
      qty: rawNum(r?.qty),
      unitPrice: rawNum(r?.unitPrice),
    }
  })
  const candidate: DedupServerOrder = {
    id: rawOrder.id,
    code: typeof rawOrder.code === 'string' ? rawOrder.code : '',
    subtotal: rawNum(rawOrder.subtotal),
    shippingCost: rawNum(rawOrder.shippingCost),
    shippingMethod: typeof rawOrder.shippingMethod === 'string' ? rawOrder.shippingMethod : '',
    discount: rawNum(rawOrder.discount),
    total: rawNum(rawOrder.total),
    status: typeof rawOrder.status === 'string' ? rawOrder.status : 'pending',
    items,
  }
  return serverOrderProblem(candidate)
}
