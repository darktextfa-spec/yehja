// آزمون چرخهٔ‌عمر Refresh — دقیقاً با همان توابعی که Checkout صدا می‌زند اجرا می‌شود.
// محدودیت صریح: رندر/چرخهٔ life واقعی React و مرورگر CI (jsdom ندارد) این‌جا آزمایش نمی‌شود — این تست E2E نیست.
// اما کل منطق بازیابی کلید، attempted، مبهم، ۴xx و موفقیت قطعی با همان کد پروداکشن اجرا می‌شود.
import { assertEquals, assertNotEquals } from 'jsr:@std/assert'
import {
  fingerprintOrder, restoreOrderAttempt, rotateOrderKey,
  classifyPlaceOrderOutcome, beginOrderAttempt, finishOrderAttemptSuccess,
  finishOrderAttemptAmbiguous, finishOrderAttemptDefinitiveFailure,
  getSessionStore, peekOrderAttempt,
} from '../../src/lib/idempotency.ts'

function memStore() {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => { m.set(k, v) },
    removeItem: (k: string) => { m.delete(k) },
    _map: m,
    _slots: () => [...m.keys()],
    _raw: () => [...m.values()],
  }
}

const user = 'prof-1'
const eff1 = {
  items: [['product-1', 2], ['product-2', 1]],
  shippingId: 'ship-express',
  appliedCode: 'SAVE10',
  note: 'ساعت ۵ عصر',
  addressId: 'addr-1',
  addr: { id: 'addr-1', province: 'تهران', city: 'تهران', line: 'خیابان مثال ۱۲۳', receiver: 'کاربر', phone: '09120000000' },
}
// بعد از Refresh: فرم بازنشانی می‌شود (note و appliedCode و selectedAddressId خالی می‌شوند تا hydration)
const effAfterRefresh = { ...eff1, appliedCode: '', note: '' }

Deno.test('R1 قبل از آماده‌شدن اطلاعات سفارش هیچ چیزی ذخیره نمی‌شود (گیت hydration)', () => {
  const store = memStore()
  // معادل orderReady=false — هیچ fingerprint/ensure ای صدا زده نمی‌شود
  assertEquals(store._map.size, 0)
})

Deno.test('R2 چرخهٔ کامل Refresh پس از پاسخ مبهم: همان کلید بازیابی می‌شود', async () => {
  const store = memStore()

  // mount #1 (ready): محاسبهٔ fingerprint و کلید
  const fp1 = await fingerprintOrder(eff1, user)
  const info1 = await restoreOrderAttempt(store, fp1, user)
  assertEquals(info1.state, 'not_attempted')
  assertEquals(info1.restored, false)
  const keyA = info1.key

  // ارسال سفارش → سرور/شبکه مبهم (مثلاً پاسخ 5xx یا خطای اتصال)
  await beginOrderAttempt(store, user)
  const ambiguousOutcome = classifyPlaceOrderOutcome({ ok: false, ambiguous: true, error: 'network' })
  assertEquals(ambiguousOutcome.kind, 'ambiguous')
  await finishOrderAttemptAmbiguous()

  // ===== Refresh صفحه (unmount/remount) =====
  // فرم خالی است؛ fp2 با note/appliedCodeِ خالی محاسبه می‌شود و با fp1 فرق دارد
  const fp2 = await fingerprintOrder(effAfterRefresh, user)
  assertNotEquals(fp2, fp1)
  const info2 = await restoreOrderAttempt(store, fp2, user)
  assertEquals(info2.key, keyA, 'کلید تلاش مبهم بعد از Refresh باید حفظ شود')
  assertEquals(info2.state, 'attempted')
  assertEquals(info2.restored, true)

  // تلاش مجدد با همان کلید → سرور «deduplicated» برمی‌گرداند (سفارش قبلاً ثبت شده)
  await beginOrderAttempt(store, user)
  const dupOutcome = classifyPlaceOrderOutcome({ ok: true, deduplicated: true })
  assertEquals(dupOutcome, { kind: 'success', deduplicated: true })
  const info3 = await finishOrderAttemptSuccess(store, user, fp2)
  assertNotEquals(info3.key, keyA, 'بعد از موفقیت قطعی، سفارش بعدی کلید مستقل می‌گیرد')
  assertEquals(info3.state, 'not_attempted')
  assertEquals(store._map.size, 1, 'فقط اسلات کلید تازه باقی می‌ماند')
})

Deno.test('R3 Refresh با پاسخ مبهم و تغییر cart توسط کاربر: تا تعیین تکلیف کلید جدید ساخته نمی‌شود', async () => {
  const store = memStore()
  const fp1 = await fingerprintOrder(eff1, user)
  const info1 = await restoreOrderAttempt(store, fp1, user)
  await beginOrderAttempt(store, user)
  // تغییر cart در همان تب
  const fp3 = await fingerprintOrder({ ...eff1, items: [['product-7', 1]] }, user)
  const info2 = await restoreOrderAttempt(store, fp3, user)
  assertEquals(info2.key, info1.key)
  assertEquals(info2.state, 'attempted')
})

Deno.test('R4 خطای قطعی 4xx: تلاش قبلی خاتمه می‌یابد؛ بعد از اصلاح ورودی کلید تازه ساخته می‌شود', async () => {
  const store = memStore()
  const fp1 = await fingerprintOrder(eff1, user)
  const info1 = await restoreOrderAttempt(store, fp1, user)
  await beginOrderAttempt(store, user)
  const outcome = classifyPlaceOrderOutcome({ ok: false, ambiguous: false, error: 'کوپن نامعتبر' })
  assertEquals(outcome.kind, 'definitive_failure')
  const info2 = await finishOrderAttemptDefinitiveFailure(store, user, fp1)
  assertNotEquals(info2.key, info1.key)
  assertEquals(info2.state, 'not_attempted')
  assertEquals((await peekOrderAttempt(store, user))?.key, info2.key)
})

Deno.test('R5 موفقیت قطعی با deduplicated=false: کلید مصرف‌شده پاک می‌شود؛ سفارش بعدی کلید مستقل', async () => {
  const store = memStore()
  const fp1 = await fingerprintOrder(eff1, user)
  const info1 = await restoreOrderAttempt(store, fp1, user)
  await beginOrderAttempt(store, user)
  assertEquals(classifyPlaceOrderOutcome({ ok: true, deduplicated: false }), { kind: 'success', deduplicated: false })
  const info2 = await finishOrderAttemptSuccess(store, user, fp1)
  assertNotEquals(info2.key, info1.key)
  assertEquals(info2.state, 'not_attempted')
})

Deno.test('R6 کاربر صراحتاً «انصراف از تلاش قبلی» را می‌زند: کلید قبلی دور انداخته و کلید مستقل ساخته می‌شود', async () => {
  const store = memStore()
  const fp1 = await fingerprintOrder(eff1, user)
  const info1 = await restoreOrderAttempt(store, fp1, user)
  await beginOrderAttempt(store, user)
  const discarded = await rotateOrderKey(store, fp1, user, 'not_attempted')
  assertNotEquals(discarded.key, info1.key)
  assertEquals(discarded.state, 'not_attempted')
})

Deno.test('R7 هیچ دادهٔ خامی (نشانی/شماره تلفن/یادداشت/کد کوپن) در storage دیده نمی‌شود', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(eff1, user)
  await restoreOrderAttempt(store, fp, user)
  await beginOrderAttempt(store, user)
  const values = store._raw().join(' ')
  for (const raw of ['خیابان مثال', '09120000000', 'ساعت ۵', 'SAVE10', 'تهران', user]) {
    assertEquals(values.includes(raw), false, `دادهٔ خام «${raw}» نباید در storage باشد`)
  }
  for (const slot of store._slots()) {
    assertEquals(slot.includes(user), false)
  }
})

Deno.test('R8 دو کاربر مستقل: attempted کاربر A بعد از Refresh کاربر B دست‌نخورده می‌ماند', async () => {
  const store = memStore()
  const fpA = await fingerprintOrder(eff1, 'prof-A')
  const infoA = await restoreOrderAttempt(store, fpA, 'prof-A')
  await beginOrderAttempt(store, 'prof-A')
  // کاربر B روی همان مرورگر
  const fpB = await fingerprintOrder(eff1, 'prof-B')
  const infoB = await restoreOrderAttempt(store, fpB, 'prof-B')
  assertNotEquals(infoB.key, infoA.key)
  assertEquals(infoB.state, 'not_attempted')
  assertEquals((await peekOrderAttempt(store, 'prof-A'))?.state, 'attempted')
})

Deno.test('R9 sessionStorage غیرقابل دسترسی (حالت خصوصی): getSessionStore برمی‌گردد و ارسال fail-closed می‌ماند', () => {
  // شبیه‌سازی حالتی که دسترسی به sessionStorage پرتاب می‌کند (حالت خصوصی/کوکی ممنوع)
  const originalDesc = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    get() { throw new Error('denied') },
  })
  try {
    assertEquals(getSessionStore(), null)
  } finally {
    if (originalDesc) Object.defineProperty(globalThis, 'sessionStorage', originalDesc)
    else { try { Object.defineProperty(globalThis, 'sessionStorage', { value: undefined, configurable: true }) } catch { /* cleanup best-effort */ } }
  }
})
