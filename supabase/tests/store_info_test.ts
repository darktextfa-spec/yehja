// تست‌های قرارداد «منبع واحدِ حقیقت ارسال» — src/lib/storeInfo.ts
// هم‌ترازی عمدی با RPC yehja_place_order_transactional (بخش ۷ ارسال) و action=store_info تابع.
// اجرا: deno test --allow-env --allow-net supabase/tests/store_info_test.ts

import {
  parseStoreInfo,
  parseShippingMethod,
  isShippingMethodActive,
  findShippingMethod,
  computeShipping,
  fetchStoreInfo,
  getStoreInfo,
  __resetStoreInfoCacheForTests,
  StoreInfoError,
} from '../../src/lib/storeInfo.ts'

const assert = (cond: boolean, msg: string) => { if (!cond) throw new Error('assert failed: ' + msg) }
const assertEq = (a: unknown, b: unknown, msg: string) => assert(Object.is(a, b), `${msg} — got ${String(a)}, want ${String(b)}`)

const storePayload = (store: Record<string, unknown>) => ({ store })

Deno.test('SI-۱) روش ارسال موجود با هزینهٔ صفر و غیرصفر', () => {
  const free = parseShippingMethod({ id: 'ship-standard', title: 'ارسال استاندارد', cost: 0, isActive: true })
  assert(!!free && free.cost === 0, 'zero cost ok')
  const paid = parseShippingMethod({ id: 'express', title: 'ارسال سریع', cost: 80000, isActive: true })
  assert(!!paid && paid.cost === 80000, 'nonzero cost ok')
})

Deno.test('SI-۲) روش ارسال نامعتبر رد می‌شود — هرگز پیش‌فرض معتبر فرض نمی‌شود', () => {
  assert(parseShippingMethod(null) === null, 'null')
  assert(parseShippingMethod('ship-standard') === null, 'string')
  assert(parseShippingMethod({ title: 'بدون id', cost: 0 }) === null, 'no id')
  assert(parseShippingMethod({ id: '  ', title: 'x', cost: 0 }) === null, 'blank id')
  assert(parseShippingMethod({ id: 'x', cost: 0 }) === null, 'no title')
  assert(parseShippingMethod({ id: 'x', title: 't', cost: -1 }) === null, 'negative cost')
  assert(parseShippingMethod({ id: 'x', title: 't', cost: 'abc' }) === null, 'NaN cost')
})

Deno.test('SI-۳) روش حذف‌شده/غیرفعال — isActive false (بولین یا رشته) پذیرفته نمی‌شود', () => {
  assert(isShippingMethodActive(true) === true, 'true')
  assert(isShippingMethodActive(undefined) === true, 'missing=active (هم‌تراز با سرور)')
  assert(isShippingMethodActive(false) === false, 'bool false')
  assert(isShippingMethodActive('false') === false, "string 'false'")
  assert(parseShippingMethod({ id: 'x', title: 't', cost: 0, isActive: false }) === null, 'disabled method dropped')
  assert(parseShippingMethod({ id: 'x', title: 't', cost: 0, isActive: 'false' }) === null, "string 'false' dropped")
})

Deno.test('SI-۴) انتخابِ روشِ حذف‌شده از فهرست تازهٔ سرور ⇒ invalid_method (بدون fallback بی‌صدا)', () => {
  const info = parseStoreInfo(storePayload({
    freeShippingThreshold: 3000000,
    defaultShippingCost: 250000,
    shippingMethods: [{ id: 'ship-standard', title: 'استاندارد', cost: 0, isActive: true }],
  }))
  assert(findShippingMethod(info.shippingMethods, 'tipax') === null, 'removed/unknown method not found')
  const calc = computeShipping(info, 'tipax', 1000000)
  assert(calc.ok === false && calc.reason === 'invalid_method', 'invalid method blocks order')
})

Deno.test('SI-۵) parseStoreInfo: پاسخ واقعی استیج (ship-standard، cost 0، threshold 3,000,000)', () => {
  const info = parseStoreInfo(storePayload({
    storeName: 'یه جا',
    freeShippingThreshold: 3000000,
    defaultShippingCost: 250000,
    shippingMethods: [{ id: 'ship-standard', title: 'ارسال استاندارد فروشگاه یه جا', isActive: true, cost: 0, estimatedDays: '۵ تا ۷ روز کاری' }],
  }))
  assertEq(info.freeShippingThreshold, 3000000, 'threshold')
  assertEq(info.defaultShippingCost, 250000, 'default cost')
  assertEq(info.shippingMethods.length, 1, 'methods')
  assertEq(info.shippingMethods[0].id, 'ship-standard', 'id')
})

Deno.test('SI-۶) parseStoreInfo: ریشهٔ نامعتبر ⇒ StoreInfoError', () => {
  for (const bad of [null, undefined, 42, 'x', [], {}, { store: [] }, { store: null }, { store: 'x' }] as unknown[]) {
    let threw = false
    try { parseStoreInfo(bad) } catch (e) { threw = e instanceof StoreInfoError }
    assertEq(threw, true, 'bad payload must throw: ' + JSON.stringify(bad))
  }
})

Deno.test('SI-۶-ب) shippingMethods غیرآرایه‌ای ⇒ فهرست خالی (هم‌تراز با نرمال‌سازی RPC)، بدون throw', () => {
  const info = parseStoreInfo(storePayload({ freeShippingThreshold: 0, defaultShippingCost: 0, shippingMethods: 'junk' }))
  assertEq(info.shippingMethods.length, 0, 'non-array methods = empty list')
})

Deno.test('SI-۷) آستانهٔ نامعتبر (منفی/رشتهٔ عجیب) ⇒ throw', () => {
  for (const t of [-1, 'abc', NaN, Infinity]) {
    let threw = false
    try { parseStoreInfo(storePayload({ freeShippingThreshold: t, defaultShippingCost: 0, shippingMethods: [] })) } catch (e) { threw = e instanceof StoreInfoError }
    assertEq(threw, true, 'bad threshold: ' + String(t))
  }
})

Deno.test('SI-۸) هزینهٔ صفر و غیرصفر و آستانهٔ ارسال رایگان (برابری دقیق با آستانه ⇒ رایگان)', () => {
  const info = parseStoreInfo(storePayload({
    freeShippingThreshold: 3000000,
    defaultShippingCost: 250000,
    shippingMethods: [{ id: 'a', title: 'A', cost: 35000, isActive: true }],
  }))
  assertEq((computeShipping(info, 'a', 2999999) as { ok: true; cost: number }).cost, 35000, 'below threshold')
  assertEq((computeShipping(info, 'a', 3000000) as { ok: true; cost: number }).cost, 0, 'equal threshold = free')
  assertEq((computeShipping(info, 'a', 3000001) as { ok: true; cost: number }).cost, 0, 'above threshold = free')
})

Deno.test('SI-۹) آستانهٔ صفر یعنی ارسال رایگان خودکارِ خاموش (هم‌تراز با RPC: فقط > ۰ اعمال می‌شود)', () => {
  const info = parseStoreInfo(storePayload({
    freeShippingThreshold: 0,
    defaultShippingCost: 250000,
    shippingMethods: [{ id: 'a', title: 'A', cost: 50000, isActive: true }],
  }))
  const calc = computeShipping(info, 'a', 10 ** 9) as { ok: true; cost: number }
  assertEq(calc.cost, 50000, 'threshold 0 must never trigger free shipping')
})

Deno.test('SI-۱۰) تخفیف از مبلغ قابل‌حمل کم می‌شود (subtotal − discount) — هم‌تراز با RPC', () => {
  const info = parseStoreInfo(storePayload({
    freeShippingThreshold: 3000000,
    defaultShippingCost: 0,
    shippingMethods: [{ id: 'a', title: 'A', cost: 70000, isActive: true }],
  }))
  const calc = computeShipping(info, 'a', 3200000, 300000) as { ok: true; cost: number }
  assertEq(calc.cost, 70000, 'discount pulls below threshold')
  const calc2 = computeShipping(info, 'a', 3300000, 300000) as { ok: true; cost: number }
  assertEq(calc2.cost, 0, 'subtotal minus discount above threshold')
})

Deno.test('SI-۱۱) فهرست خالی روش ارسال ⇒ no_active_methods (نه «ارسال مجانی خاموش»)', () => {
  const info = parseStoreInfo(storePayload({ freeShippingThreshold: 3000000, defaultShippingCost: 0, shippingMethods: [] }))
  const calc = computeShipping(info, 'a', 100)
  assert(calc.ok === false && calc.reason === 'no_active_methods', 'empty methods block shipping')
})

Deno.test('SI-۱۲) فقط روش‌های isActive مصرف می‌شوند؛ id تکراری اولی برنده است (هم‌تراز با jsonb_array_elements)', () => {
  const info = parseStoreInfo(storePayload({
    freeShippingThreshold: 0,
    defaultShippingCost: 250000,
    shippingMethods: [
      { id: 'x', title: 'اولین', cost: 11111, isActive: true },
      { id: 'x', title: 'دومی', cost: 99999, isActive: true },
      { id: 'y', title: 'غیرفعال', cost: 0, isActive: false },
    ],
  }))
  assertEq(info.shippingMethods.length, 1, 'disabled dropped, dup counted once')
  assertEq(info.shippingMethods[0].cost, 11111, 'first wins')
})

Deno.test('SI-۱۳) سقف ۱۲ روش از سرور رعایت می‌شود', () => {
  const methods = Array.from({ length: 15 }, (_, i) => ({ id: 'm' + i, title: 'm' + i, cost: i, isActive: true }))
  const info = parseStoreInfo(storePayload({ freeShippingThreshold: 0, defaultShippingCost: 0, shippingMethods: methods }))
  assertEq(info.shippingMethods.length, 12, 'capped at 12')
})

Deno.test('SI-۱۴) fetchStoreInfo: ۲۰۰ با بدنهٔ معتبر', async () => {
  const fakeFetch = async () => new Response(JSON.stringify(storePayload({
    storeName: 'تست', freeShippingThreshold: 1000, defaultShippingCost: 100,
    shippingMethods: [{ id: 'x', title: 'x', cost: 5, isActive: true }],
  })), { status: 200, headers: { 'content-type': 'application/json' } })
  const info = await fetchStoreInfo('https://example.supabase.co/functions/v1/admin-api', { fetchImpl: fakeFetch })
  assertEq(info.storeName, 'تست', 'parsed')
})

Deno.test('SI-۱۵) fetchStoreInfo: HTTP 500 ⇒ StoreInfoError؛ JSON خراب ⇒ StoreInfoError', async () => {
  const fake500 = async () => new Response('oops', { status: 500 })
  let threw = false
  try { await fetchStoreInfo('https://x/f', { fetchImpl: fake500 }) } catch (e) { threw = e instanceof StoreInfoError }
  assertEq(threw, true, '500 throws')
  const fakeBadJson = async () => new Response('not-json{', { status: 200 })
  threw = false
  try { await fetchStoreInfo('https://x/f', { fetchImpl: fakeBadJson }) } catch (e) { threw = e instanceof StoreInfoError }
  assertEq(threw, true, 'bad json throws')
})

Deno.test('SI-۱۶) کش getStoreInfo: دومین فراخوانی بدون forceRefresh دوباره fetch نمی‌کند', async () => {
  __resetStoreInfoCacheForTests()
  let calls = 0
  const fakeFetch = async () => { calls++; return new Response(JSON.stringify(storePayload({ freeShippingThreshold: 0, defaultShippingCost: 0, shippingMethods: [] })), { status: 200 }) }
  const a = await getStoreInfo('https://x/admin-api', { fetchImpl: fakeFetch })
  const b = await getStoreInfo('https://x/admin-api', { fetchImpl: fakeFetch })
  assertEq(calls, 1, 'cache hit')
  assert(a === b, 'same object from cache')
  const c = await getStoreInfo('https://x/admin-api', { fetchImpl: fakeFetch, forceRefresh: true })
  assertEq(calls, 2, 'force refresh refetches')
  assert(c !== undefined, 'refreshed')
  __resetStoreInfoCacheForTests()
})
