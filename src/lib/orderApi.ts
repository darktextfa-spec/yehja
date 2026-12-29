import { supabase } from './supabase'
import { failureFromHttpResponse, localAuthFailureOutcome, networkFailureOutcome, placeOrderSuccessProblem } from './orderOutcome'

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
  | { ok: false; error: string; ambiguous: boolean; code?: string; status?: number }

// کلید idempotency در src/lib/idempotency.ts پیاده‌سازی شده (خالص و تست‌پذیر)؛ اینجا فقط re-export می‌شود.
export { genIdempotencyKey } from './idempotency'

export async function placeOrderRemote(input: PlaceOrderRemoteInput): Promise<PlaceOrderOutcome> {
  let token: string | undefined
  try {
    const { data } = await supabase.auth.getSession()
    token = data.session?.access_token
  } catch {
    // شکست getSession: هیچ پاسخ قطعی‌ای از سرور نیست؛ Attempt حفظ می‌شود؛ کاربر باید نشست را بازیابی کند
    return localAuthFailureOutcome('بازیابی نشست کاربری ممکن نشد؛ چند لحظه دیگر دوباره تلاش کنید.')
  }
  if (!token) {
    // نبود نشست: هیچ پاسخی از سرور وجود ندارد؛ Attempt هرگز پاک/عوض نمی‌شود؛ کاربر باید وارد حساب شود
    return localAuthFailureOutcome('برای ثبت سفارش وارد حساب شوید.')
  }

  let res: Response
  try {
    res = await fetch(`${FN_URL}?action=place_order`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
  } catch {
    // خطای شبکه: اتصال ممکن است برقرار نبوده باشد؛ وضعیت پاسخ نامعلوم است؛ Attempt حفظ می‌شود
    return networkFailureOutcome()
  }

  let body: Record<string, unknown> = {}
  try { body = (await res.json()) as Record<string, unknown> } catch { /* پاسخ غیر JSON */ }

  if (!res.ok) {
    // قرارداد صریح: فقط کد پایدارِ allowlist + status مطابق ⇒ Attempt خاتمه؛ هر چیز دیگر ⇒ ambiguous (Attempt حفظ)
    return failureFromHttpResponse(res.status, body)
  }

  const successProblem = placeOrderSuccessProblem(body)
  if (successProblem) {
    // پاسخ ۲۰۰ ولی داده ناقص/نامعتبر ⇒ نتیجه نامشخص — هیچ سفارش ساختگی داده نمی‌شود؛ کلید حفظ می‌شود.
    return { ok: false, ambiguous: true, error: 'پاسخ نامشخص از سرور (دادهٔ سفارش ناقص)؛ نتیجهٔ سفارش مشخص نیست. دوباره تلاش کنید (سفارش تکراری ثبت نمی‌شود).' }
  }
  // گیتِ موفقیت عبور کرده ⇒ id رشتهٔ غیرخالی است
  const rawOrder = (body?.order ?? null) as Record<string, unknown>
  const orderId = rawOrder.id as string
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

  return {
    ok: true,
    deduplicated: body.deduplicated === true,
    welcomeCode: typeof body.welcomeCode === 'string' ? body.welcomeCode : null,
    order: {
      id: orderId,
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
