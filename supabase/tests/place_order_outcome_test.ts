// تست‌های انتها-به-انتهای طبقه‌بندی نتیجهٔ place_order — قرارداد «کد پایدار سرور + status مطابق».
// هیچ status ای (حتی 400/401/403/409) به‌تنهایی قطعی نیست؛ کد ناشناخته/نبود کد همیشه مبهم است.
import { assertEquals } from 'jsr:@std/assert'
import {
  DEFINITIVE_PLACE_ORDER_CODES, failureFromHttpResponse, networkFailureOutcome,
  isDefinitivePlaceOrderFailure, placeOrderSuccessProblem,
} from '../../src/lib/orderOutcome.ts'
import { classifyPlaceOrderOutcome } from '../../src/lib/idempotency.ts'

const definitive = (status: number, body: unknown) =>
  classifyPlaceOrderOutcome(failureFromHttpResponse(status, body as Record<string, unknown>)).kind

Deno.test('C1 allowlist + status دقیقاً مطابق ⇒ definitive (هر ۸ کد)', () => {
  for (const [code, status] of DEFINITIVE_PLACE_ORDER_CODES) {
    assertEquals(isDefinitivePlaceOrderFailure(status, code), true, code + ' + ' + status)
    assertEquals(definitive(status, { error: 'x', code }), 'definitive_failure', code)
  }
})

Deno.test('C2 کدِ شناخته‌شده + status نامنطبق ⇒ مبهم (هیچ‌کدام از ۴۰۰/۴۰۱/۴۰۳/۴۰۹ برای کد دیگر قطعی نیست)', () => {
  const statuses = [400, 401, 403, 409]
  for (const [code, expected] of DEFINITIVE_PLACE_ORDER_CODES) {
    for (const wrong of statuses) {
      if (wrong === expected) continue
      assertEquals(isDefinitivePlaceOrderFailure(wrong, code), false, code + ' با status ' + wrong)
      assertEquals(definitive(wrong, { error: 'x', code }), 'ambiguous', code + ' با status ' + wrong)
    }
  }
})

Deno.test('C3 کد ناشناخته در ۴۰۰/۴۰۱/۴۰۳/۴۰۹ (و هر جای دیگر) ⇒ مبهم — هرگز قطعی', () => {
  for (const s of [400, 401, 403, 409, 404, 422, 418, 500, 502, 503, 504, 408, 429]) {
    assertEquals(isDefinitivePlaceOrderFailure(s, 'ACME_UNKNOWN_XYZ'), false, 'unknown + ' + s)
    assertEquals(definitive(s, { error: 'x', code: 'ACME_UNKNOWN_XYZ' }), 'ambiguous', 'unknown + ' + s)
  }
})

Deno.test('C4 کدِ نبود/نامناسب (عددی/خالی/غیررشته‌ای) در ۴۰۰/۴۰۹ ⇒ مبهم', () => {
  for (const body of [{}, { code: '' }, { code: 12345 }, { code: null }, { code: {} }, { error: 'x' }] as Record<string, unknown>[]) {
    for (const s of [400, 409]) {
      assertEquals(isDefinitivePlaceOrderFailure(s, typeof body.code === 'string' ? body.code : undefined), false)
      assertEquals(definitive(s, body), 'ambiguous')
    }
  }
})

Deno.test('C5 mismatch (IDEMPOTENCY_KEY_PAYLOAD_MISMATCH) ⇒ mismatch — هرگز قطعی و هرگز «مبهم‌ای که پاک کند» نیست', () => {
  for (const s of [400, 401, 403, 409, 500]) {
    const out = failureFromHttpResponse(s, { error: 'این کلید قبلاً با محتوای متفاوت ثبت شده است', code: 'IDEMPOTENCY_KEY_PAYLOAD_MISMATCH' })
    assertEquals(classifyPlaceOrderOutcome(out).kind, 'mismatch', 'status ' + s)
    assertEquals(isDefinitivePlaceOrderFailure(s, 'IDEMPOTENCY_KEY_PAYLOAD_MISMATCH'), false)
  }
})

Deno.test('C6 ۴۰۸/۴۲۹ ⇒ مبهم (هرگز قطعی)', () => {
  for (const s of [408, 429]) {
    assertEquals(definitive(s, { error: 'x', code: 'INSUFFICIENT_STOCK' }), 'ambiguous', 'کد allowlist با 408/429 قطعی نیست')
    assertEquals(definitive(s, {}), 'ambiguous')
  }
})

Deno.test('C7 ۵۰۰/۵۰۲/۵۰۳/۵۰۴ ⇒ مبهم — حتی با کد allowlist', () => {
  for (const s of [500, 502, 503, 504]) {
    assertEquals(definitive(s, { error: 'x', code: 'INSUFFICIENT_STOCK' }), 'ambiguous')
    assertEquals(definitive(s, { error: 'x', code: 'INVALID_ORDER_REQUEST' }), 'ambiguous')
    assertEquals(definitive(s, {}), 'ambiguous')
  }
})

Deno.test('C8 خطای شبکه (fetch reject) ⇒ مبهم — هیچ اطلاعاتی از نتیجهٔ سفارش وجود ندارد', () => {
  const out = networkFailureOutcome()
  assertEquals(out.ok, false)
  assertEquals(out.ambiguous, true)
  assertEquals(classifyPlaceOrderOutcome(out).kind, 'ambiguous')
})

Deno.test('C9 پاسخ غیر JSON / بدنهٔ خراب (محتوای proxy به‌جای JSON) ⇒ مبهم؛ وضعیت هرچه باشد', () => {
  for (const s of [400, 401, 403, 409, 500, 502]) {
    // همان چیزی که orderApi پس از parse-failure به failureFromHttpResponse می‌دهد: بدنهٔ خالی/نامعتبر
    assertEquals(definitive(s, null), 'ambiguous', 'status ' + s + ' با بدنهٔ نال')
    assertEquals(definitive(s, undefined), 'ambiguous')
    assertEquals(definitive(s, '<html>Bad Gateway</html>'), 'ambiguous')
    assertEquals(definitive(s, 42), 'ambiguous')
  }
})

Deno.test('C10 پاسخ ۲۰۰ با دادهٔ ناقص سفارش ⇒ مشکل‌گیتِ موفقیت آن را رد می‌کند (مبهم؛ کلید حفظ)', () => {
  assertEquals(typeof placeOrderSuccessProblem(null), 'string')
  assertEquals(typeof placeOrderSuccessProblem({}), 'string')
  assertEquals(typeof placeOrderSuccessProblem({ ok: true }), 'string')
  assertEquals(typeof placeOrderSuccessProblem({ ok: true, order: {} }), 'string', 'بدون id')
  assertEquals(typeof placeOrderSuccessProblem({ ok: true, order: { id: 'o-1' } }), 'string', 'بدون code/مبالغ')
  assertEquals(typeof placeOrderSuccessProblem({ ok: true, order: { id: 'o-1', code: 'C1', subtotal: 1, shippingCost: 0, shippingMethod: 'm', discount: 0, total: 1, status: 'pending', items: [] } }), 'string', 'اقلام خالی')
  assertEquals(typeof placeOrderSuccessProblem({ ok: true, order: { id: 'o-1', code: 'C1', subtotal: NaN, shippingCost: 0, shippingMethod: 'm', discount: 0, total: 1, status: 'pending', items: [{ id: 'p', title: 't', qty: 1, unitPrice: 1 }] } }), 'string', 'subtotal NaN')
})

Deno.test('C11 پاسخ ۲۰۰ِ کامل ⇒ مشکل‌گیتِ موفقیت null برمی‌گرداند (قابل اتکا)', () => {
  const body = {
    ok: true,
    deduplicated: false,
    order: {
      id: 'o-1', code: 'ORD-1', subtotal: 100, shippingCost: 10, shippingMethod: 'ارسال استاندارد',
      discount: 0, total: 110, status: 'pending',
      items: [{ id: 'p-1', title: 'محصول', qty: 1, unitPrice: 100 }],
    },
  }
  assertEquals(placeOrderSuccessProblem(body), null)
})

Deno.test('C12 mismatch هرگز قطعی نیست ولی deduplicated/success فقط وقتی ok است پذیرفته می‌شود', () => {
  const out = failureFromHttpResponse(409, { code: 'IDEMPOTENCY_KEY_PAYLOAD_MISMATCH', error: 'x' })
  assertEquals(out.ambiguous, false, 'mismatch با «مبهم» یکی نیست — دستهٔ جداست')
  assertEquals(classifyPlaceOrderOutcome({ ok: true, deduplicated: true }).kind, 'success')
  assertEquals(classifyPlaceOrderOutcome({ ok: true, deduplicated: false }).kind, 'success')
})

Deno.test('C13 allowlist دقیقاً ۸ کد است (هیچ کد جدیدی بدون بازنگری افزوده نمی‌شود)', () => {
  assertEquals(DEFINITIVE_PLACE_ORDER_CODES.size, 8)
  assertEquals([...DEFINITIVE_PLACE_ORDER_CODES.keys()].sort().join(','), [
    'FORBIDDEN', 'INSUFFICIENT_STOCK', 'INVALID_IDEMPOTENCY_KEY', 'INVALID_ORDER',
    'INVALID_ORDER_REQUEST', 'INVALID_SHIPPING_METHOD', 'ORDER_PRODUCT_UNAVAILABLE', 'UNAUTHORIZED',
  ].sort().join(','))
  assertEquals(DEFINITIVE_PLACE_ORDER_CODES.has('IDEMPOTENCY_KEY_PAYLOAD_MISMATCH'), false)
  assertEquals(DEFINITIVE_PLACE_ORDER_CODES.has('ORDER_PRECHECK_FAILED'), false, 'خطای پیش‌بررسی مبهم است')
  assertEquals(DEFINITIVE_PLACE_ORDER_CODES.has('ORDER_RPC_FAILED'), false, 'خطای RPC ناشناخته مبهم است')
  assertEquals(DEFINITIVE_PLACE_ORDER_CODES.has('ORDER_RPC_UNEXPECTED'), false)
  assertEquals(DEFINITIVE_PLACE_ORDER_CODES.has('ORDER_ROW_INVALID'), false)
  assertEquals(DEFINITIVE_PLACE_ORDER_CODES.has('ORDER_PRIOR_UNREADABLE'), false)
})

Deno.test('C14 قطعی فقط با پاک‌سازیِ تأییدشده قابل اتکا است (قرارداد با finishOrderAttemptDefinitiveFailure سازگار است)', async () => {
  // طبقه‌بندی قطعی برای کد شناخته‌شده؛ پاک‌سازی واقعی فقط از طریق مسیر تأییدشده انجام می‌شود
  const out = failureFromHttpResponse(409, { code: 'INSUFFICIENT_STOCK', error: 'موجودی کافی نیست.' })
  assertEquals(out.status, 409)
  assertEquals(out.code, 'INSUFFICIENT_STOCK')
  assertEquals(classifyPlaceOrderOutcome(out).kind, 'definitive_failure')
  // و کدهای پایلوبان/نامشخصِ ۵۰۰ اصلاً طبقهٔ definitive نمی‌سازند:
  assertEquals(classifyPlaceOrderOutcome(failureFromHttpResponse(500, { code: 'ORDER_RPC_FAILED' })).kind, 'ambiguous')
  assertEquals(classifyPlaceOrderOutcome(failureFromHttpResponse(500, { code: 'ORDER_PRECHECK_FAILED' })).kind, 'ambiguous')
})

// ---------- C15..C20 رگرسیون‌های Phase 6 — خطای محلی نشست و ناوردایی سختگیر classifier ----------

Deno.test('C15 نبود نشست محلی / شکست getSession ⇒ ambiguous و status=۰؛ هرگز قطعی (مسیر محلی هیچ پاسخ HTTP ندارد)', async () => {
  const { localAuthFailureOutcome } = await import('../../src/lib/orderOutcome.ts')
  for (const msg of ['برای ثبت سفارش وارد حساب شوید.', 'بازیابی نشست کاربری ممکن نشد؛ چند لحظه دیگر دوباره تلاش کنید.']) {
    const out = localAuthFailureOutcome(msg)
    assertEquals(out.ok, false)
    assertEquals(out.ambiguous, true)
    assertEquals(out.status, 0)
    assertEquals(out.code, undefined)
    assertEquals(out.error, msg)
    assertEquals(classifyPlaceOrderOutcome(out).kind, 'ambiguous')
  }
})

Deno.test('C16 نبود status (با یا بدون کد) ⇒ ambiguous؛ پرچمِ ambiguous:false دیگر مدرک قطعی بودن نیست', () => {
  assertEquals(classifyPlaceOrderOutcome({ ok: false, error: 'x' }).kind, 'ambiguous')
  assertEquals(classifyPlaceOrderOutcome({ ok: false, error: 'x', ambiguous: false }).kind, 'ambiguous')
  assertEquals(classifyPlaceOrderOutcome({ ok: false, error: 'x', ambiguous: false, code: 'INSUFFICIENT_STOCK' }).kind, 'ambiguous', 'کد درست بدون status کافی نیست')
  assertEquals(classifyPlaceOrderOutcome({ ok: false, error: 'x', ambiguous: false, status: 409 }).kind, 'ambiguous', 'status بدون کد کافی نیست')
})

Deno.test('C17 کد ناشناخته + status مطابق allowlist ⇒ ambiguous (حتی 400/401/403/409)', () => {
  for (const s of [400, 401, 403, 409]) {
    assertEquals(classifyPlaceOrderOutcome(failureFromHttpResponse(s, { error: 'x', code: 'CLIENT_INVENTED_CODE' })).kind, 'ambiguous')
  }
})

Deno.test('C18 کد شناخته‌شده + status دقیقاً مطابق ⇒ definitive (همهٔ ۸ کد از مسیر HTTP واقعی)', () => {
  for (const [code, status] of DEFINITIVE_PLACE_ORDER_CODES) {
    assertEquals(classifyPlaceOrderOutcome(failureFromHttpResponse(status, { error: 'x', code })).kind, 'definitive_failure', code)
  }
})

Deno.test('C19 mismatch با/بدون status و با هر status ⇒ mismatch (هرگز definitive و هرگز ambiguous-پاک‌کننده)', () => {
  assertEquals(classifyPlaceOrderOutcome({ ok: false, error: 'x', code: 'IDEMPOTENCY_KEY_PAYLOAD_MISMATCH' }).kind, 'mismatch')
  for (const s of [400, 401, 403, 409, 500, 0]) {
    const out = failureFromHttpResponse(s, { error: 'x', code: 'IDEMPOTENCY_KEY_PAYLOAD_MISMATCH' })
    assertEquals(classifyPlaceOrderOutcome(out).kind, 'mismatch', 'status ' + s)
    assertEquals(isDefinitivePlaceOrderFailure(s, 'IDEMPOTENCY_KEY_PAYLOAD_MISMATCH'), false)
  }
})

Deno.test('C20 outcome بدون status هرگز definitive نمی‌شود — دفاع classifier مستقل از پرچمِ ambiguous (فاز ۶)', () => {
  const out = failureFromHttpResponse(409, { error: 'موجودی کافی نیست.', code: 'INSUFFICIENT_STOCK' })
  // حذف دستی status شبیه‌سازیِ «نباید از مسیر HTTP آمده باشد» است:
  const noStatus = { ...out, status: undefined } as unknown as Parameters<typeof classifyPlaceOrderOutcome>[0]
  assertEquals(classifyPlaceOrderOutcome(noStatus).kind, 'ambiguous')
  const zeroStatus = { ...out, status: 0 }
  assertEquals(classifyPlaceOrderOutcome(zeroStatus).kind, 'ambiguous', 'status=۰ (روی-سیم نیست) قطعی نیست')
})
