import { supabase } from './supabase'
import { serverOrderProblem } from './dedupOrder'
import { isDefinitivePlaceOrderStatus } from './idempotency'

// ثبت سفارش فقط از طریق Edge Function (action=place_order) — تنها مسیر مجاز ثبت سفارش.
// قیمت، موجودی، تخفیف و هزینهٔ ارسال فقط در سمت سرور (تراکنش yehja_place_order_transactional)
// قطعی می‌شود؛ هیچ مبلغی از کلاینت مبنای حقیقت نیست.
const FN_URL = 'https://mxoklchpsqhkzanaxcxt.supabase.co/functions/v1/admin-api'

export interface ServerOrderItem { id: string; title: string; qty: number; unitPrice: number }

export interface ServerPlacedOrder {
  id: string
  code: string
  subtotal: number
  shippingCost: number
  shippingMethod: string
  shippingMethodId?: string
  discount: number
  total: number
  paymentProvider: string
  status: string
  paymentStatus?: string
  addressLine?: string
  note?: string
  couponCode?: string
  createdAtMs?: number
  items: ServerOrderItem[]
}

export interface PlaceOrderRemoteInput {
  items: { id: string; qty: number }[]
  addressLine: string
  note: string
  shippingMethodId: string
  couponCode: string
  idempotencyKey: string
}

// ambiguous = پاسخ دوپهلو (قطعیِ موفق/ناموفق مشخص نیست). در این حالت کلید idempotency
// هرگز نباید تغییر کند؛ در غیر این صورت تلاش مجدد سفارش تکراری می‌سازد.
// code: کد کنترل‌شدهٔ سمت سرور (مثلاً IDEMPOTENCY_KEY_PAYLOAD_MISMATCH) — هرگز بدون بررسی تلقی نمی‌شود.
export type PlaceOrderOutcome =
  | { ok: true; order: ServerPlacedOrder; deduplicated: boolean; welcomeCode: string | null }
  | { ok: false; error: string; ambiguous: boolean; code?: string }

// کلید idempotency در src/lib/idempotency.ts پیاده‌سازی شده (خالص و تست‌پذیر)؛ اینجا فقط re-export می‌شود.
export { genIdempotencyKey } from './idempotency'

export async function placeOrderRemote(input: PlaceOrderRemoteInput): Promise<PlaceOrderOutcome> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) return { ok: false, ambiguous: false, error: 'برای ثبت سفارش وارد حساب شوید.' }

  let res: Response
  try {
    res = await fetch(`${FN_URL}?action=place_order`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
  } catch {
    return { ok: false, ambiguous: true, error: 'اتصال شبکه برقرار نشد؛ نتیجهٔ سفارش نامشخص است. چند لحظه دیگر دوباره تلاش کنید (سفارش تکراری ثبت نمی‌شود).' }
  }

  let body: Record<string, unknown> = {}
  try { body = (await res.json()) as Record<string, unknown> } catch { /* پاسخ غیر JSON */ }

  if (!res.ok) {
    // فقط خطاهای allowlisted Attempt را خاتمه می‌دهند؛ 408/429/5xx/4xx ناشناخته = ambiguous (Attempt حفظ)
    const ambiguous = !isDefinitivePlaceOrderStatus(res.status)
    const msg = typeof body?.error === 'string' && body.error.trim() ? body.error : `خطای سرور (${res.status})`
    const code = typeof body?.code === 'string' ? String(body.code) : undefined
    // IDEMPOTENCY_KEY_PAYLOAD_MISMATCH: تلاش حل‌نشده است — نه قطعی، نه ۵xx؛ کلید هرگز پاک یا عوض نمی‌شود.
    return { ok: false, error: msg, ambiguous, code }
  }

  const rawOrder = (body?.order ?? null) as Record<string, unknown> | null
  if (body?.ok !== true || !rawOrder || typeof rawOrder.id !== 'string') {
    // پاسخ ۲۰۰ ولی شکل غیرمنتظره: نتیجه نامشخص تلقی می‌شود — کلید حفظ می‌شود.
    return { ok: false, ambiguous: true, error: 'پاسخ نامشخص از سرور؛ نتیجهٔ سفارش مشخص نیست. دوباره تلاش کنید (سفارش تکراری ثبت نمی‌شود).' }
  }
  const items: ServerOrderItem[] = Array.isArray(rawOrder.items)
    ? (rawOrder.items as unknown[]).map((it) => {
        const r = (it ?? {}) as Record<string, unknown>
        return {
          id: String(r.id ?? ''),
          title: String(r.title ?? ''),
          qty: typeof r.qty === 'number' ? r.qty : NaN,
          unitPrice: typeof r.unitPrice === 'number' ? r.unitPrice : NaN,
        }
      })
    : []
  const optStr = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined)
  const createdAtMs = typeof rawOrder.createdAtMs === 'number' && Number.isFinite(rawOrder.createdAtMs) ? rawOrder.createdAtMs
    : typeof rawOrder.created_at === 'string' ? (Date.parse(rawOrder.created_at) || undefined)
    : undefined
  const rawNum = (v: unknown): number => (typeof v === 'number' ? v : NaN)
  const candidate = {
    id: rawOrder.id,
    code: String(rawOrder.code ?? ''),
    subtotal: rawNum(rawOrder.subtotal),
    shippingCost: rawNum(rawOrder.shippingCost),
    shippingMethod: typeof rawOrder.shippingMethod === 'string' ? rawOrder.shippingMethod : '',
    discount: rawNum(rawOrder.discount),
    total: rawNum(rawOrder.total),
    status: String(rawOrder.status ?? 'pending'),
    items,
  }
  // اعتبارسنجی سخت‌گیرانه — هیچ عددی ساختگی/تطهیرشده به کلاینت نمی‌رسد؛ نقص ⇒ نتیجه نامشخص (کلید حفظ می‌شود)
  const problem = serverOrderProblem(candidate)
  if (problem) {
    return { ok: false, ambiguous: true, error: 'پاسخ نامشخص از سرور (دادهٔ سفارش ناقص)؛ نتیجهٔ سفارش مشخص نیست. دوباره تلاش کنید (سفارش تکراری ثبت نمی‌شود).' }
  }

  return {
    ok: true,
    deduplicated: body.deduplicated === true,
    welcomeCode: typeof body.welcomeCode === 'string' ? body.welcomeCode : null,
    order: {
      id: rawOrder.id,
      code: String(rawOrder.code ?? ''),
      subtotal: rawNum(rawOrder.subtotal),
      shippingCost: rawNum(rawOrder.shippingCost),
      shippingMethod: typeof rawOrder.shippingMethod === 'string' ? rawOrder.shippingMethod : '',
      shippingMethodId: optStr(rawOrder.shippingMethodId),
      discount: rawNum(rawOrder.discount),
      total: rawNum(rawOrder.total),
      paymentProvider: String(rawOrder.paymentProvider ?? 'cod'),
      status: String(rawOrder.status ?? 'pending'),
      paymentStatus: optStr(rawOrder.paymentStatus),
      addressLine: optStr(rawOrder.addressLine),
      note: optStr(rawOrder.note),
      couponCode: optStr(rawOrder.couponCode),
      createdAtMs,
      items,
    },
  }
}
