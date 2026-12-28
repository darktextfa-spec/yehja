// تست بازیابیِ سفارش deduplicated — منطق خالص recoverDeduplicatedOrder/cartMatchesServerItems + گارد ساختاری.
// محدودیت صریح: این تست E2E/رندر React نیست. «عدم وجود اثر جانبی» اینجا با دو روش اثبات می‌شود:
//  ۱) تابع بازیابی هیچ اثر جانبی ندارد (خالص) و سفارش را فقط از دادهٔ سرور می‌سازد؛
//  ۲) گارد ساختاریِ فایل AppContext.tsx: شاخهٔ deduplicated نباید شامل مراجع کسر موجودی/فروش/کوپن/آدیت باشد.
import { assertEquals, assertStringIncludes, assertStrictEquals } from 'jsr:@std/assert'
import { recoverDeduplicatedOrder, cartMatchesServerItems, serverOrderProblem, mergeRecoveredOrder } from '../../src/lib/dedupOrder.ts'
import type { DedupServerOrder } from '../../src/lib/dedupOrder.ts'

const here = new URL('.', import.meta.url).pathname

const baseServer: DedupServerOrder = {
  id: 'ord-123',
  code: 'YHJ-2026-0001',
  subtotal: 500000,
  shippingCost: 50000,
  shippingMethod: 'پیک سریع',
  shippingMethodId: 'ship-express',
  discount: 50000,
  total: 500000,
  status: 'pending',
  paymentStatus: 'pending',
  addressLine: 'تهران، خیابان مثال ۱۲۳',
  note: 'زنگ نزنید',
  couponCode: 'SAVE10',
  createdAtMs: 1730000000000,
  items: [
    { id: 'product-1', title: 'محصول اول', qty: 2, unitPrice: 200000 },
    { id: 'product-2', title: 'محصول دوم', qty: 1, unitPrice: 150000 },
  ],
}

Deno.test('D1 پاسخ کامل سرور ⇒ سفارش از **خودِ سرور** ساخته می‌شود (نه فرم کلاینت)', () => {
  const r = recoverDeduplicatedOrder(baseServer, 'prof-1')
  if (!r.ok) throw new Error('expected ok')
  assertEquals(r.order.id, 'ord-123')
  assertEquals(r.order.code, 'YHJ-2026-0001')
  assertEquals(r.order.items, [
    { productId: 'product-1', title: 'محصول اول', qty: 2, unitPrice: 200000 },
    { productId: 'product-2', title: 'محصول دوم', qty: 1, unitPrice: 150000 },
  ])
  assertEquals(r.order.subtotal, 500000)
  assertEquals(r.order.total, 500000)
  assertEquals(r.order.shippingMethod, 'پیک سریع')
  assertEquals(r.order.addressLine, 'تهران، خیابان مثال ۱۲۳', 'نشانی از سرور است؛ نه از فرم')
  assertEquals(r.order.note, 'زنگ نزنید', 'یادداشت از سرور است؛ نه از فرم')
  assertEquals(r.order.status, 'pending')
  assertEquals(r.order.createdAt, 1730000000000, 'زمان ساخت از سرور است؛ نه Date.now() کلاینت')
})

Deno.test('D2 هر ایراد در دادهٔ سرور ⇒ ORDER_RESPONSE_INCOMPLETE و هیچ سفارشی ساخته نمی‌شود', () => {
  const bad: Array<[string, Partial<DedupServerOrder> | null]> = [
    ['null', null],
    ['id خالی', { id: '' }],
    ['code خالی', { code: '' }],
    ['total NaN', { total: Number.NaN }],
    ['total منفی', { total: -1 }],
    ['subtotal غیرعددی', { subtotal: undefined as unknown as number }],
    ['items خالی', { items: [] }],
    ['qty صفر', { items: [{ ...baseServer.items[0], qty: 0 }] }],
    ['qty غیرصحیح', { items: [{ ...baseServer.items[0], qty: 1.5 }] }],
    ['unitPrice منفی', { items: [{ ...baseServer.items[0], unitPrice: -5 }] }],
    ['title خالی', { items: [{ ...baseServer.items[0], title: '' }] }],
    ['shippingMethod خالی', { shippingMethod: '' }],
  ]
  for (const [label, patch] of bad) {
    const so = patch === null ? null : ({ ...baseServer, ...patch } as DedupServerOrder)
    const r = recoverDeduplicatedOrder(so, 'prof-1')
    assertEquals(r.ok, false, label)
    if (!r.ok) assertStrictEquals(r.code, 'ORDER_RESPONSE_INCOMPLETE')
  }
})

Deno.test('D3 وضعیت ناشناخته از سرور ⇒ pending (بدون ساخت وضعیت جدید)؛ createdAtMs نامعتبر ⇒ Date.now() فقط به‌عنوان fallback نمایشی', () => {
  const r = recoverDeduplicatedOrder({ ...baseServer, status: 'weird-status', createdAtMs: -5 }, 'prof-1')
  if (!r.ok) throw new Error('expected ok')
  assertEquals(r.order.status, 'pending')
  assertEquals(r.order.createdAt > 0, true)
})

Deno.test('D4 cartMatchesServerItems فقط در برابری دقیق سبد/سرور پاک‌سازی را مجاز می‌کند', () => {
  const cart = [{ id: 'product-1', qty: 2 }, { id: 'product-2', qty: 1 }]
  assertEquals(cartMatchesServerItems(cart, baseServer.items), true)
  assertEquals(cartMatchesServerItems([...cart, { id: 'product-3', qty: 1 }], baseServer.items), false)
  assertEquals(cartMatchesServerItems([{ id: 'product-1', qty: 3 }, { id: 'product-2', qty: 1 }], baseServer.items), false)
  assertEquals(cartMatchesServerItems([], baseServer.items), false)
})

Deno.test('D5 گارد ساختاری AppContext: شاخهٔ deduplicated هیچ اثر جانبیِ سفارش تازه ندارد و سفارش را از فرم بازسازی نمی‌کند', () => {
  const src = Deno.readTextFileSync(here + '../../src/store/AppContext.tsx')
  const marker = 'if (deduplicated) {'
  const start = src.indexOf(marker)
  assertEquals(start > 0, true, 'شاخهٔ deduplicated یافت نشد')
  const rest = src.slice(start)
  // یافتن پایان شاخه: تا «// ---------- مسیر سفارش تازه»
  const endMarker = '// ---------- مسیر سفارش تازه'
  const end = rest.indexOf(endMarker)
  const branch = end > 0 ? rest.slice(0, end) : rest
  // شاخهٔ deduplicated نباید اینها را داشته باشد:
  for (const forbidden of ['stock:', 'sales:', 'maybeAutoCommit', 'auditLog', 'used: c.used', 'usedCode']) {
    assertEquals(branch.includes(forbidden), false, `شاخهٔ deduplicated نباید «${forbidden}» داشته باشد`)
  }
  // باید از recoverDeduplicatedOrder استفاده کند و فرم را مبنای سفارش نگیرد:
  assertStringIncludes(branch, 'recoverDeduplicatedOrder')
  assertStringIncludes(branch, 'cartMatchesServerItems')
  assertEquals(branch.includes("note: (input.note"), false, 'یادداشت از فرم ساخته نمی‌شود')
  assertEquals(branch.includes('Date.now()\n    const order'), false, 'createdAt کورکورانه از کلاینت نیست')
})

// ===================== افزودهٔ ممیزی مستقل: validator مشترک + merge runtime =====================

Deno.test('D6 mergeRecoveredOrder در runtime: سفارش جدید اضافه می‌شود؛ موارد تکراری دوباره اضافه نمی‌شوند؛ آرایهٔ ورودی بازنویسی نمی‌شود', () => {
  const existing = [{ id: 'ord-old-1', code: 'OLD' }]
  const merged = mergeRecoveredOrder(existing, { id: 'ord-new-9', code: 'NEW' })
  assertEquals(merged.added, true)
  assertEquals(merged.orders.length, 2)
  assertEquals(merged.orders[0].id, 'ord-new-9')
  // تکراری: همان آرایه بازگردانده می‌شود، added=false
  const merged2 = mergeRecoveredOrder(merged.orders, { id: 'ord-new-9', code: 'NEW' })
  assertEquals(merged2.added, false)
  assertEquals(merged2.orders, merged.orders)
  // آرایهٔ اصلی mutate نشده
  assertEquals(existing.length, 1)
})

Deno.test('D7 serverOrderProblem: پاسخ صحیح ⇒ null؛ هر گونهٔ خرابی ⇒ شرح مشکل (همان معیاری که orderApi قبل از ok:true به‌کار می‌برد)', () => {
  assertEquals(serverOrderProblem(baseServer), null)
  const bad: Array<[string, Partial<DedupServerOrder> | null]> = [
    ['null', null],
    ['qty صفر', { items: [{ ...baseServer.items[0], qty: 0 }] }],
    ['qty اعشاری', { items: [{ ...baseServer.items[0], qty: 1.5 }] }],
    ['qty NaN', { items: [{ ...baseServer.items[0], qty: Number.NaN }] }],
    ['unitPrice NaN', { items: [{ ...baseServer.items[0], unitPrice: Number.NaN }] }],
    ['total NaN', { total: Number.NaN }],
    ['subtotal منفی', { subtotal: -1 }],
    ['code خالی', { code: '' }],
    ['shippingMethod خالی', { shippingMethod: '' }],
  ]
  for (const [label, patch] of bad) {
    const so = patch === null ? null : ({ ...baseServer, ...patch } as DedupServerOrder)
    assertEquals(typeof serverOrderProblem(so), 'string', label)
  }
})

Deno.test('D8 اعتبارسنجی نوع‌محور: رشته/بولین به‌جای number هرگز به مقدار معتبر تبدیل نمی‌شود', () => {
  const strQty = structuredClone(baseServer) as unknown as Record<string, unknown>
  ;((strQty.items as Record<string, unknown>[])[0]).qty = '2' // رشتهٔ «معتبر» — نباید پذیرفته شود
  assertEquals(typeof serverOrderProblem(strQty as unknown as DedupServerOrder), 'string')
  const boolQty = structuredClone(baseServer) as unknown as Record<string, unknown>
  ;((boolQty.items as Record<string, unknown>[])[0]).qty = true
  assertEquals(typeof serverOrderProblem(boolQty as unknown as DedupServerOrder), 'string')
  const nullTotal = structuredClone(baseServer) as unknown as Record<string, unknown>
  nullTotal.total = null // Number(null)=0 — نباید به‌عنوان مبلغ صفر پذیرفته شود
  assertEquals(typeof serverOrderProblem(nullTotal as unknown as DedupServerOrder), 'string')
  const strPrice = structuredClone(baseServer) as unknown as Record<string, unknown>
  ;((strPrice.items as Record<string, unknown>[])[0]).unitPrice = '100000'
  assertEquals(typeof serverOrderProblem(strPrice as unknown as DedupServerOrder), 'string')
  // JSON واقعی (typeof number) همچنان پذیرفته می‌شود
  assertEquals(serverOrderProblem(baseServer), null)
})
