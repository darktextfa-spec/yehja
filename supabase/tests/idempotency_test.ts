// تست‌های ماژول idempotency ثبت سفارش (خالص/محلی — بدون دیتابیس).
import { assertEquals, assertNotEquals, assertMatch } from 'jsr:@std/assert'
import {
  cyrb53, fingerprintOrder, genIdempotencyKey, ensureOrderKey, clearOrderKey, rotateOrderKey,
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

Deno.test('I1 اثرانگشت برای سفارش یکسان ثابت و برای هر تغییرِ مؤثره متفاوت است', () => {
  const a = fingerprintOrder(baseEffective, 'prof-1')
  assertEquals(a, fingerprintOrder(structuredClone(baseEffective), 'prof-1'))
  assertNotEquals(a, fingerprintOrder({ ...baseEffective, items: [['product-1', 3], ['product-2', 1]] }, 'prof-1')) // qty
  assertNotEquals(a, fingerprintOrder({ ...baseEffective, items: [['product-1', 2]] }, 'prof-1'))                    // اقلام
  assertNotEquals(a, fingerprintOrder({ ...baseEffective, addressId: 'addr-2' }, 'prof-1'))                          // نشانی
  assertNotEquals(a, fingerprintOrder({ ...baseEffective, shippingId: 'ship-regular' }, 'prof-1'))                    // روش ارسال
  assertNotEquals(a, fingerprintOrder({ ...baseEffective, appliedCode: 'SAVE20' }, 'prof-1'))                        // کوپن
  assertNotEquals(a, fingerprintOrder({ ...baseEffective, note: 'بدون یادداشت' }, 'prof-1'))                          // یادداشت
  assertNotEquals(a, fingerprintOrder(baseEffective, 'prof-2'))                                                       // کاربر
  assertNotEquals(a, fingerprintOrder(baseEffective, null))                                                           // مهمان
})

Deno.test('I2 اثرانگشت شامل هیچ دادهٔ خام (آدرس/شماره/یادداشت) نیست — فقط هش ۱۶ کاراکتری', () => {
  const fp = fingerprintOrder(baseEffective, 'prof-1')
  assertMatch(fp, /^[0-9a-f]{16}$/)
  assertEquals(fp.includes('تهران'), false)
  assertEquals(fp.includes('SAVE10'), false)
})

Deno.test('I3 refresh صفحه با همان اثرانگشت همان کلید را برمی‌گرداند (بازسازی از sessionStorage)', () => {
  const store = memStore()
  const fp = fingerprintOrder(baseEffective, 'prof-1')
  const k1 = ensureOrderKey(store, fp, 'prof-1')
  const k2 = ensureOrderKey(store, fp, 'prof-1') // صفحهٔ تازهٔ همان تب
  assertEquals(k1, k2)
  assertMatch(k1, KEY_RE)
})

Deno.test('I4 پاسخ نامشخص (خطای شبکه/۵xx): کلید پاک نمی‌شود؛ تلاش مجدد همان کلید را می‌گیرد', () => {
  const store = memStore()
  const fp = fingerprintOrder(baseEffective, 'prof-1')
  const k1 = ensureOrderKey(store, fp, 'prof-1')
  // شبکه مرد و هیچ clearOrderKey ای صدا نخورد (رفتار checkout در مسیر ambiguous)
  const retry = ensureOrderKey(store, fp, 'prof-1')
  assertEquals(retry, k1)
  // اسلات هنوز همهٔ مؤثره‌ها را با هش نگه می‌دارد
  const raw = store.getItem('yehja-order-idem-v1:' + cyrb53('prof-1'))!
  assertEquals(raw.includes('تهران'), false)
})

Deno.test('I5 موفقیت قطعی ⇒ clearOrderKey؛ ثبت سفارش یکسان بعدی کلید تازه می‌گیرد', () => {
  const store = memStore()
  const fp = fingerprintOrder(baseEffective, 'prof-1')
  const k1 = ensureOrderKey(store, fp, 'prof-1')
  clearOrderKey(store, 'prof-1')
  const k2 = ensureOrderKey(store, fp, 'prof-1')
  assertNotEquals(k1, k2)
})

Deno.test('I6 تغییر مؤثره‌های سبد، کلید تازه می‌سازد و کلید قدیمی پاک می‌شود', () => {
  const store = memStore()
  const fp1 = fingerprintOrder(baseEffective, 'prof-1')
  const k1 = ensureOrderKey(store, fp1, 'prof-1')
  const changed = { ...baseEffective, items: [['product-1', 1]] }
  const fp2 = fingerprintOrder(changed, 'prof-1')
  const k2 = ensureOrderKey(store, fp2, 'prof-1')
  assertNotEquals(k1, k2)
  assertEquals(store.getItem('yehja-order-idem-v1:' + cyrb53('prof-1'))!.includes(fp2), true)
})

Deno.test('I7 استقلال کاربران: اسلات‌های جدا؛ کلید کاربر B جای کلید کاربر A را نمی‌گیرد', () => {
  const store = memStore()
  const fpA = fingerprintOrder(baseEffective, 'prof-A')
  const fpB = fingerprintOrder(baseEffective, 'prof-B')
  const kA = ensureOrderKey(store, fpA, 'prof-A')
  const kB = ensureOrderKey(store, fpB, 'prof-B')
  assertNotEquals(kA, kB)
  assertEquals(ensureOrderKey(store, fpA, 'prof-A'), kA) // اسلات A دست‌نخورده
})

Deno.test('I8 مقدار خراب در storage ⇒ کلید تازهٔ معتبر ساخته و رونویسی می‌شود', () => {
  const store = memStore()
  const slot = 'yehja-order-idem-v1:' + cyrb53('prof-1')
  store.setItem(slot, 'not-json{{{')
  const fp = fingerprintOrder(baseEffective, 'prof-1')
  const k = ensureOrderKey(store, fp, 'prof-1')
  assertMatch(k, KEY_RE)
  store.setItem(slot, JSON.stringify({ v: 1, fp, key: '!!bad key!!', at: 1 }))
  const k2 = ensureOrderKey(store, fp, 'prof-1')
  assertMatch(k2, KEY_RE)
  assertNotEquals(k2, '!!bad key!!')
})

Deno.test('I9 genIdempotencyKey همیشه قالب قرارداد سرور را می‌سازد', () => {
  for (let i = 0; i < 50; i++) assertMatch(genIdempotencyKey(), KEY_RE)
})

Deno.test('I10 clearOrderKey روی اسلات خالی/storage خطاکننده بی‌خطر است', () => {
  const store = memStore()
  clearOrderKey(store, 'prof-1') // نبود ورودی — نباید خطا بدهد
  const broken = { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('denied') }, removeItem: () => { throw new Error('denied') } }
  clearOrderKey(broken, 'prof-1') // خطای داخلی بلعیده می‌شود — UI نباید بشکند
  assertEquals(typeof ensureOrderKey(broken, fingerprintOrder(baseEffective, 'prof-1'), 'prof-1'), 'string')
})

Deno.test('I11 rotateOrderKey هر بار کلید متفاوت می‌سازد', () => {
  const store = memStore()
  const fp = fingerprintOrder(baseEffective, 'prof-1')
  assertNotEquals(rotateOrderKey(store, fp, 'prof-1'), rotateOrderKey(store, fp, 'prof-1'))
})
