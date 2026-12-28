// تست‌های ماژول idempotency ثبت سفارش — SHA-256 + چرخهٔ‌عمر not_attempted/attempted.
import { assertEquals, assertNotEquals, assertMatch, assertStringIncludes } from 'jsr:@std/assert'
import {
  sha256Hex, fingerprintOrder, genIdempotencyKey, ensureOrderKey, rotateOrderKey,
  markOrderAttempted, resolveDefinitiveFailure, clearOrderKey, peekOrderAttempt,
  classifyPlaceOrderOutcome, beginOrderAttempt, finishOrderAttemptSuccess,
  finishOrderAttemptAmbiguous, finishOrderAttemptDefinitiveFailure, restoreOrderAttempt,
  WebCryptoUnavailableError,
} from '../../src/lib/idempotency.ts'

function memStore() {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => { m.set(k, v) },
    removeItem: (k: string) => { m.delete(k) },
    _map: m,
  }
}

const baseEffective = {
  items: [['product-1', 2], ['product-2', 1]],
  shippingId: 'ship-express',
  appliedCode: 'SAVE10',
  note: 'لطفاً زنگ بزنید',
  addressId: 'addr-1',
  addr: { id: 'addr-1', city: 'تهران', street: 'خیابان مثال' },
}

const KEY_RE = /^[A-Za-z0-9][A-Za-z0-9_:.-]{7,79}$/
const FP_RE = /^[0-9a-f]{64}$/

Deno.test('S1 تابع sha256Hex با وکتور رسمی SHA-256 (abc) سازگار است', async () => {
  assertEquals(await sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  assertEquals(await sha256Hex(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
  assertEquals((await sha256Hex('')).length, 64)
})

Deno.test('S2 اثرانگشت برای سفارش یکسان ثابت و برای هر تغییرِ مؤثره متفاوت است', async () => {
  const a = await fingerprintOrder(baseEffective, 'prof-1')
  assertMatch(a, FP_RE)
  assertEquals(a, await fingerprintOrder(structuredClone(baseEffective), 'prof-1'))
  assertNotEquals(a, await fingerprintOrder({ ...baseEffective, items: [['product-1', 3], ['product-2', 1]] }, 'prof-1'))
  assertNotEquals(a, await fingerprintOrder({ ...baseEffective, items: [['product-1', 2]] }, 'prof-1'))
  assertNotEquals(a, await fingerprintOrder({ ...baseEffective, addressId: 'addr-2' }, 'prof-1'))
  assertNotEquals(a, await fingerprintOrder({ ...baseEffective, addr: { id: 'addr-2', city: 'شیراز', street: 'x' } }, 'prof-1'))
  assertNotEquals(a, await fingerprintOrder({ ...baseEffective, shippingId: 'ship-regular' }, 'prof-1'))
  assertNotEquals(a, await fingerprintOrder({ ...baseEffective, appliedCode: 'SAVE20' }, 'prof-1'))
  assertNotEquals(a, await fingerprintOrder({ ...baseEffective, note: 'بدون یادداشت' }, 'prof-1'))
  assertNotEquals(a, await fingerprintOrder(baseEffective, 'prof-2'))
  assertNotEquals(a, await fingerprintOrder(baseEffective, null))
})

Deno.test('S3 هیچ دادهٔ خام (آدرس/شماره/یادداشت) در storage ذخیره نمی‌شود', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  await ensureOrderKey(store, fp, 'prof-1')
  for (const [k, v] of store._map) {
    assertEquals(k.includes('prof-1'), false, 'کلید اسلات نباید شناسهٔ کاربران را خام داشته باشد')
    assertEquals(v.includes('تهران'), false)
    assertEquals(v.includes('SAVE10'), false)
    assertEquals(v.includes('زنگ'), false)
  }
})

Deno.test('S4 namespace کاربران تداخل ندارد: همان سفارش برای دو کاربر دو کلید مستقل؛ پاک‌کردن یکی دیگری را نمی‌شکند', async () => {
  const store = memStore()
  const fpA = await fingerprintOrder(baseEffective, 'prof-A')
  const fpB = await fingerprintOrder(baseEffective, 'prof-B')
  const kA = (await ensureOrderKey(store, fpA, 'prof-A')).key
  const kB = (await ensureOrderKey(store, fpB, 'prof-B')).key
  assertNotEquals(kA, kB)
  await markOrderAttempted(store, 'prof-A')
  assertEquals((await peekOrderAttempt(store, 'prof-B'))?.state ?? 'not_attempted', 'not_attempted')
  await clearOrderKey(store, 'prof-B')
  assertEquals((await peekOrderAttempt(store, 'prof-A'))?.state, 'attempted') // attempted کاربر A دست‌نخورده
})

Deno.test('S5 not_attempted roundtrip: کلید ثابت می‌ماند تا fingerprint تغییر کند', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const i1 = await ensureOrderKey(store, fp, 'prof-1')
  assertEquals(i1.state, 'not_attempted')
  assertEquals(i1.restored, false)
  const i2 = await ensureOrderKey(store, fp, 'prof-1')
  assertEquals(i2.key, i1.key)
  assertEquals(i2.restored, true)
  const fp2 = await fingerprintOrder({ ...baseEffective, appliedCode: 'OTHER' }, 'prof-1')
  const i3 = await ensureOrderKey(store, fp2, 'prof-1')
  assertNotEquals(i3.key, i1.key)
})

Deno.test('S6 attempted: بعد از Refresh، keyِ تلاش مبهم حفظ می‌شود — حتی اگر fingerprint تغییر کرده باشد (initialization)', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const i1 = await ensureOrderKey(store, fp, 'prof-1')
  await beginOrderAttempt(store, 'prof-1')
  // refresh با state بازنشانی‌شده: note و appliedCode خالی می‌شوند
  const resetEffective = { ...baseEffective, note: '', appliedCode: '' }
  const fpReset = await fingerprintOrder(resetEffective, 'prof-1')
  const i2 = await restoreOrderAttempt(store, fpReset, 'prof-1')
  assertEquals(i2.key, i1.key)
  assertEquals(i2.state, 'attempted')
  assertEquals(i2.restored, true)
})

Deno.test('S7 attempted: حتی با تغییر کاملِ cart هم کلید حفظ می‌شود تا تعیین تکلیف تلاش قبلی', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const i1 = await ensureOrderKey(store, fp, 'prof-1')
  await beginOrderAttempt(store, 'prof-1')
  const fpOther = await fingerprintOrder({ ...baseEffective, items: [['product-9', 5]] }, 'prof-1')
  const i2 = await ensureOrderKey(store, fpOther, 'prof-1')
  assertEquals(i2.key, i1.key)
  assertEquals(i2.state, 'attempted')
})

Deno.test('S8 خطای قطعی 4xx: تلاش قبلی خاتمه می‌یابد و کلید تازه not_attempted برای ورودی اصلاح‌شده ساخته می‌شود', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const i1 = await ensureOrderKey(store, fp, 'prof-1')
  await beginOrderAttempt(store, 'prof-1')
  const fresh = await finishOrderAttemptDefinitiveFailure(store, 'prof-1', fp)
  assertNotEquals(fresh.key, i1.key)
  assertEquals(fresh.state, 'not_attempted')
  assertEquals((await peekOrderAttempt(store, 'prof-1'))?.key, fresh.key)
})

Deno.test('S9 موفقیت قطعی / پاسخ deduplicated: کلید مصرف‌شده پاک می‌شود و سفارش بعدی کلید مستقل می‌گیرد', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const i1 = await ensureOrderKey(store, fp, 'prof-1')
  await beginOrderAttempt(store, 'prof-1')
  assertEquals(classifyPlaceOrderOutcome({ ok: true, deduplicated: false }), { kind: 'success', deduplicated: false })
  assertEquals(classifyPlaceOrderOutcome({ ok: true, deduplicated: true }), { kind: 'success', deduplicated: true })
  const fresh = await finishOrderAttemptSuccess(store, 'prof-1', fp)
  assertNotEquals(fresh.key, i1.key)
  assertEquals(fresh.state, 'not_attempted')
})

Deno.test('S10 پاسخ مبهم (شبکه/5xx): finishOrderAttemptAmbiguous چیزی پاک نمی‌کند؛ بعد از Refresh همان کلید attempted برمی‌گردد', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const i1 = await ensureOrderKey(store, fp, 'prof-1')
  await beginOrderAttempt(store, 'prof-1')
  assertEquals(classifyPlaceOrderOutcome({ ok: false, ambiguous: true, error: 'network' }).kind, 'ambiguous')
  await finishOrderAttemptAmbiguous()
  const i2 = await restoreOrderAttempt(store, fp, 'prof-1')
  assertEquals(i2.key, i1.key)
  assertEquals(i2.state, 'attempted')
})

Deno.test('S11 classifyPlaceOrderOutcome: 4xx قطعی را از مبهم جدا می‌کند', () => {
  assertEquals(classifyPlaceOrderOutcome({ ok: false, ambiguous: false, error: 'bad' }).kind, 'definitive_failure')
  assertEquals(classifyPlaceOrderOutcome({ ok: false, ambiguous: true, error: 'x' }).kind, 'ambiguous')
})

Deno.test('S12 نبود Web Crypto ⇒ fingerprint خطای صریح می‌دهد و هیچ fallback ضعیفی نیست', async () => {
  const originalDesc = Object.getOwnPropertyDescriptor(globalThis, 'crypto')
  Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true, writable: true })
  try {
    let threw = false
    try {
      await fingerprintOrder(baseEffective, 'prof-1')
    } catch (e) {
      threw = e instanceof WebCryptoUnavailableError
    }
    assertEquals(threw, true)
    let threw2 = false
    try {
      await ensureOrderKey(memStore(), 'not-a-hash', 'prof-1')
    } catch (e) {
      threw2 = e instanceof WebCryptoUnavailableError
    }
    assertEquals(threw2, true)
  } finally {
    if (originalDesc) Object.defineProperty(globalThis, 'crypto', originalDesc)
  }
})

Deno.test('S13 مقدار خراب در storage ⇒ کلید تازهٔ معتبر؛ کلید نامعتبر سرور هرگز برنمی‌گردد', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  // ذخیرهٔ با fingerprint جعلی/غیر SHA-256
  store.setItem('yehja-order-idem-v2:' + 'x'.repeat(16), 'not-json{{{')
  const i1 = await ensureOrderKey(store, fp, 'prof-1')
  assertMatch(i1.key, KEY_RE)
  // یافتن اسلات واقعی کاربر و نوشتن دادهٔ خراب
  const slot = [...store._map.keys()].find((k) => k !== 'yehja-order-idem-v2:' + 'x'.repeat(16))!
  store.setItem(slot, JSON.stringify({ v: 2, fp: 'zz-not-sha256', key: '!!bad!!', state: 'attempted', at: 1 }))
  const i2 = await ensureOrderKey(store, fp, 'prof-1')
  assertMatch(i2.key, KEY_RE)
  assertNotEquals(i2.key, '!!bad!!')
  assertEquals(i2.state, 'not_attempted')
})

Deno.test('S14 genIdempotencyKey همیشه قالب قرارداد سرور را می‌سازد', () => {
  for (let i = 0; i < 50; i++) assertMatch(genIdempotencyKey(), KEY_RE)
})

Deno.test('S15 rotateOrderKey در حالت attempted هر بار کلید متفاوت می‌سازد و attempted می‌نویسد', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const a = await rotateOrderKey(store, fp, 'prof-1', 'attempted')
  const b = await rotateOrderKey(store, fp, 'prof-1', 'attempted')
  assertNotEquals(a.key, b.key)
  assertEquals((await peekOrderAttempt(store, 'prof-1'))?.state, 'attempted')
})

Deno.test('S16 clearOrderKey بی‌خطر است روی اسلات خالی و storage خطاکننده', async () => {
  const store = memStore()
  await clearOrderKey(store, 'prof-1')
  const broken = { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('denied') }, removeItem: () => { throw new Error('denied') } }
  await clearOrderKey(broken, 'prof-1')
})
