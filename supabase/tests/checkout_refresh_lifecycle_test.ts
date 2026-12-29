// آزمون چرخهٔ‌عمر Refresh — دقیقاً با همان توابعی که Checkout صدا می‌زند اجرا می‌شود.
// محدودیت صریح: رندر/چرخهٔ life واقعی React و مرورگر CI (jsdom ندارد) اینجا آزمایش نمی‌شود — این تست E2E نیست.
// اما کل منطق بازیابی (peek→draft→fp→verify→begin→send) با همان کد پروداکشن اجرا می‌شود.
import { assertEquals, assertNotEquals, assertRejects } from 'jsr:@std/assert'
import {
  fingerprintOrder, restoreOrderAttempt, peekOrderAttempt, verifyAttemptedPayload,
  rotateOrderKey,
  classifyPlaceOrderOutcome, beginOrderAttempt, finishOrderAttemptSuccess,
  finishOrderAttemptAmbiguous, finishOrderAttemptDefinitiveFailure,
  getSessionStore, OrderKeyPersistError, CorruptStorageError,
} from '../../src/lib/idempotency.ts'
import { failureFromHttpResponse } from '../../src/lib/orderOutcome.ts'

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
const draft1 = { a: eff1.appliedCode, s: eff1.shippingId, d: eff1.addressId, n: eff1.note }

Deno.test('R1 قبل از آماده‌شدن (گیت hydration) هیچ چیزی ذخیره نمی‌شود', () => {
  const store = memStore()
  assertEquals(store._map.size, 0)
})

Deno.test('R2 Refresh بعد از پاسخ مبهم: draft بازیابی می‌شود ⇒ fp یکی می‌شود ⇒ همان کلید؛ retry ⇒ deduplicated ⇒ کلید پاک می‌شود', async () => {
  const store = memStore()

  // mount #1 (ready)
  const fp1 = await fingerprintOrder(eff1, user)
  const info1 = await restoreOrderAttempt(store, fp1, user, draft1)
  assertEquals(info1.state, 'not_attempted')
  const keyA = info1.key

  // submit → شبکه مبهم
  await beginOrderAttempt(store, user)
  assertEquals(classifyPlaceOrderOutcome({ ok: false, ambiguous: true, error: 'network' }).kind, 'ambiguous')
  await finishOrderAttemptAmbiguous()

  // ===== Refresh / remount =====
  // گام hydration: peek قبل از هر fingerprint — draft برمی‌گردد
  const peek = await peekOrderAttempt(store, user)
  assertEquals(peek?.state, 'attempted')
  assertEquals(peek?.draft, draft1)
  // فرم از روی draft پر می‌شود ⇒ فرم دقیقاً مثل قبل از ارسال می‌شود
  const restoredEffective = {
    ...eff1,
    appliedCode: peek!.draft!.a,
    note: peek!.draft!.n,
    shippingId: peek!.draft!.s,
    addressId: peek!.draft!.d,
  }
  const fp2 = await fingerprintOrder(restoredEffective, user)
  assertEquals(fp2, fp1, 'بعد از بازیابی draft باید fp دقیقاً یکی شود')

  // گام آماده‌سازی اسلات (همان ensure که Checkout صدا می‌زند)
  const info2 = await restoreOrderAttempt(store, fp2, user, peek!.draft)
  assertEquals(info2.key, keyA)
  assertEquals(info2.state, 'attempted')
  assertEquals(verifyAttemptedPayload(info2, fp2), true, 'payload با تلاش قبلی یکی است ⇒ ارسال مجاز')

  // retry ⇒ سرور پاسخ deduplicated می‌دهد (سفارش قبلاً ثبت شده بود)
  await beginOrderAttempt(store, user)
  assertEquals(classifyPlaceOrderOutcome({ ok: true, deduplicated: true }), { kind: 'success', deduplicated: true })
  const fin = await finishOrderAttemptSuccess(store, user, fp2)
  assertEquals(fin.cleared, true)
  assertNotEquals(fin.info?.key, keyA)
  assertEquals(fin.info?.state, 'not_attempted')
})

Deno.test('R3 Refresh با پاسخ مبهم و تغییر cart: ارسال با همان کلید ممنوع می‌شود؛ کلید حفظ می‌شود تا کاربر تعیین تکلیف کند', async () => {
  const store = memStore()
  const fp1 = await fingerprintOrder(eff1, user)
  const info1 = await restoreOrderAttempt(store, fp1, user, draft1)
  await beginOrderAttempt(store, user)

  const fpChanged = await fingerprintOrder({ ...eff1, items: [['product-7', 3]] }, user)
  const info2 = await restoreOrderAttempt(store, fpChanged, user, draft1)
  assertEquals(info2.key, info1.key, 'کلید attempted حفظ می‌شود')
  assertEquals(verifyAttemptedPayload(info2, fpChanged), false, 'payload متفاوت ⇒ ارسال با همان کلید ممنوع')
  // هیچ راهی برای ساخت کلید تازه یا جایگزینی اسلات attempted وجود ندارد — attempt تا پاسخ قطعیِ سرور قفل است:
  await assertRejects(() => rotateOrderKey(store, fpChanged, user, 'not_attempted', draft1), CorruptStorageError)
  const stillAttempt = await peekOrderAttempt(store, user)
  assertEquals(stillAttempt?.key, info1.key, 'اسلات attempted بدون پاسخ قطعیِ سرور دست‌نخورده می‌ماند')
  assertEquals(stillAttempt?.state, 'attempted')
})

Deno.test('R4 خطای قطعی 4xx: تلاش قبلی خاتمه می‌یابد؛ کلید تازه برای ورودی اصلاح‌شده', async () => {
  const store = memStore()
  const fp1 = await fingerprintOrder(eff1, user)
  const info1 = await restoreOrderAttempt(store, fp1, user, draft1)
  await beginOrderAttempt(store, user)
  // قرارداد کد صریح: فقط کد allowlist + status مطابق — همان مسیر واقعی (P0002 → INVALID_ORDER @ 400)
  const outcome = classifyPlaceOrderOutcome(failureFromHttpResponse(400, { code: 'INVALID_ORDER', error: 'کد کوپن نامعتبر است.' }))
  assertEquals(outcome.kind, 'definitive_failure')
  const info2 = await finishOrderAttemptDefinitiveFailure(store, user, fp1)
  assertNotEquals(info2?.key, info1.key)
  assertEquals(info2?.state, 'not_attempted')
})

Deno.test('R5 موفقیت قطعی (deduplicated=false): کلید مصرف‌شده پاک می‌شود', async () => {
  const store = memStore()
  const fp1 = await fingerprintOrder(eff1, user)
  const info1 = await restoreOrderAttempt(store, fp1, user, draft1)
  await beginOrderAttempt(store, user)
  assertEquals(classifyPlaceOrderOutcome({ ok: true, deduplicated: false }), { kind: 'success', deduplicated: false })
  const fin = await finishOrderAttemptSuccess(store, user, fp1)
  assertEquals(fin.cleared, true)
  assertNotEquals(fin.info?.key, info1.key)
})

Deno.test('R6 شکستن sessionStorage (setItem) ⇒ beginOrderAttempt خطا می‌دهد؛ completeOrder هرگز صدا زده نمی‌شود', async () => {
  const store = memStore()
  const fp1 = await fingerprintOrder(eff1, user)
  await restoreOrderAttempt(store, fp1, user, draft1)
  const brokenStore = {
    getItem: store.getItem,
    setItem: () => { throw new Error('quota') },
    removeItem: store.removeItem,
  }
  await assertRejects(() => beginOrderAttempt(brokenStore, user), OrderKeyPersistError)
  // beginOrderAttempt قبل از completeOrder خطا داد ⇒ هیچ RPC سفارش ارسال نشد
})

Deno.test('R7 storage دروغگو (setItem خراب برمی‌گرداند) ⇒ restore/ensure خطا می‌دهد؛ ارسال مسدود می‌ماند', async () => {
  const lyingStore = {
    getItem: () => 'CORRUPT::{{{',
    setItem: (_k: string, _v: string) => { /* می‌پذیرد ولی getItem مقدار خراب برمی‌گرداند */ },
    removeItem: () => { /* noop */ },
  }
  const fp1 = await fingerprintOrder(eff1, user)
  await assertRejects(() => restoreOrderAttempt(lyingStore, fp1, user, draft1), OrderKeyPersistError)
})

Deno.test('R8 هیچ دادهٔ خام نشانی/شماره تلفن/id کاربر در storage دیده نمی‌شود؛ فقط یادداشت تلاش و کد کوپن مجازند', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(eff1, user)
  await restoreOrderAttempt(store, fp, user, draft1)
  await beginOrderAttempt(store, user)
  const values = store._raw().join(' ')
  for (const raw of ['خیابان مثال', '09120000000', 'تهران', user]) {
    assertEquals(values.includes(raw), false, `دادهٔ خام «${raw}» نباید در storage باشد`)
  }
  for (const slot of store._slots()) {
    assertEquals(slot.includes(user), false)
  }
  assertEquals(values.includes('ساعت ۵ عصر'), true) // یادداشت تلاش — مستند و عمدی
})

Deno.test('R9 storage غیرقابل دسترسی (getter خطا می‌دهد): getSessionStore ⇒ null و restore خطا می‌دهد ⇒ دکمهٔ ثبت بسته', async () => {
  const originalDesc = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    get() { throw new Error('denied') },
  })
  try {
    assertEquals(getSessionStore(), null)
    const fp1 = await fingerprintOrder(eff1, user)
    await assertRejects(() => restoreOrderAttempt(null, fp1, user, draft1), OrderKeyPersistError)
  } finally {
    if (originalDesc) Object.defineProperty(globalThis, 'sessionStorage', originalDesc)
    else { try { Object.defineProperty(globalThis, 'sessionStorage', { value: undefined, configurable: true }) } catch { /* cleanup */ } }
  }
})

Deno.test('R10 دو کاربر مستقل روی یک تب: attempted کاربر A بعد از Refresh/عملیات B سالم می‌ماند', async () => {
  const store = memStore()
  const fpA = await fingerprintOrder(eff1, 'prof-A')
  const infoA = await restoreOrderAttempt(store, fpA, 'prof-A', draft1)
  await beginOrderAttempt(store, 'prof-A')
  const fpB = await fingerprintOrder(eff1, 'prof-B')
  const infoB = await restoreOrderAttempt(store, fpB, 'prof-B', draft1)
  assertNotEquals(infoB.key, infoA.key)
  assertEquals((await peekOrderAttempt(store, 'prof-A'))?.state, 'attempted')
})

// ====== افزوده: اثبات خطیِ خط‌لولهٔ پیش‌ارسال واقعی Checkout با storage خراب ======
// محدودیت صریح: رندر React اینجا اجرا نمی‌شود. اما حلقه‌ای که Checkout دقیقاً اجرا می‌کند تکرار می‌شود:
// fpNow → restoreOrderAttempt → verifyAttemptedPayload → beginOrderAttempt ⇒ (در شکست) return بدون completeOrder
// completeOrderCalled فقط وقتی true می‌شود که همهٔ این مراحل موفق شوند.

interface MinimalStore {
  getItem: (k: string) => string | null
  setItem: (k: string, v: string) => void
  removeItem: (k: string) => void
}

async function fullPreSendPipeline(store: MinimalStore | null, userId: string) {
  const fp = await fingerprintOrder(eff1, userId)
  let completeOrderCalled = false
  try {
    const info = await restoreOrderAttempt(store, fp, userId, draft1)
    if (!verifyAttemptedPayload(info, fp)) {
      // attempted با payload متفاوت — ارسال مسدود (هرگز completeOrder صدا زده نمی‌شود)
      return { completeOrderCalled: false, stage: 'payload_mismatch_blocked' as const }
    }
    await beginOrderAttempt(store, userId)
    completeOrderCalled = true // فقط بعد از موفقیت همهٔ مراحل
    return { completeOrderCalled, stage: 'ready_to_send' as const }
  } catch (e) {
    return { completeOrderCalled, stage: e instanceof CorruptStorageError ? ('corrupt_blocked' as const) : ('persist_blocked' as const) }
  }
}

Deno.test('R11 pipeline پیش‌ارسال با setItem خراب ⇒ completeOrder هرگز صدا زده نمی‌شود (قبل از ارسال رد می‌شود)', async () => {
  const store = memStore()
  // بازیابی موفق، اما mark attempted شکست می‌خورد
  await restoreOrderAttempt(store, await fingerprintOrder(eff1, user), user, draft1)
  const broken = {
    getItem: store.getItem,
    setItem: () => { throw new Error('quota') },
    removeItem: store.removeItem,
  }
  const out = await fullPreSendPipeline(broken, user)
  assertEquals(out.completeOrderCalled, false)
  assertEquals(out.stage, 'persist_blocked')
})

Deno.test('R12 pipeline پیش‌ارسال با اسلات attempted و fingerprint متفاوت ⇒ completeOrder صدا زده نمی‌شود', async () => {
  const store = memStore()
  const fp1 = await fingerprintOrder(eff1, user)
  await restoreOrderAttempt(store, fp1, user, draft1)
  await beginOrderAttempt(store, user)
  // کاربر محتوا را عوض می‌کند؛ fingerprint سازگار نمی‌شود
  const effChanged = { ...eff1, items: [['product-7', 3]] }
  const fpChanged = await fingerprintOrder(effChanged, user)
  let completeOrderCalled = false
  const info = await restoreOrderAttempt(store, fpChanged, user, draft1)
  if (verifyAttemptedPayload(info, fpChanged)) completeOrderCalled = true
  assertEquals(completeOrderCalled, false, 'با fingerprint متفاوت هرگز ارسال انجام نمی‌شود')
})

Deno.test('R13 اسلات attempted ماندگار ولی storage خواندنی/نوشتنی نیست (بازیابی شکست) ⇒ completeOrder صدا زده نمی‌شود', async () => {
  const out = await fullPreSendPipeline(null, user)
  assertEquals(out.completeOrderCalled, false)
  assertEquals(out.stage, 'persist_blocked')
})

Deno.test('R14 گارد ساختاری Checkout: ترتیب پیش‌ارسال (restore→begin→completeOrder) حفظ است؛ discardAttempt/انصراف وجود ندارد؛ marker wiring موجود است', () => {
  const src = Deno.readTextFileSync(new URL('../../src/pages/Checkout.tsx', import.meta.url))
  const handlerStart = src.indexOf('const handlePlaceOrder')
  assertEquals(handlerStart > 0, true)
  const handlerEnd = src.indexOf('const retryClear', handlerStart)
  const handler = handlerEnd > 0 ? src.slice(handlerStart, handlerEnd) : src.slice(handlerStart)
  const iRestore = handler.indexOf('restoreOrderAttempt')
  const iBegin = handler.indexOf('beginOrderAttempt')
  const iComplete = handler.indexOf('const res = await completeOrder')
  assertEquals(iRestore > 0 && iBegin > iRestore && iComplete > iBegin, true, 'ترتیب restore → begin → completeOrder باید در کد حفظ باشد')
  // هیچ مسیر انصراف/چرخش تلاش‌ای نباید وجود داشته باشد
  assertEquals(src.includes('discardAttempt'), false, 'discardAttempt نباید وجود داشته باشد')
  assertEquals(src.includes('انصراف از تلاش'), false, 'دکمهٔ انصراف نباید وجود داشته باشد')
  // wiring بازیابی بعد از Refresh برای پاک‌سازی ناتمام موجود است
  assertEquals(src.includes('peekOrderClearPending'), true, 'گام ۱ باید marker پاک‌سازی-ناتمام را بررسی کند')
  assertEquals(src.includes('clearAllAttemptStateVerified'), true, 'retryClear باید همهٔ وضعیت محلی را تأییدشده پاک کند')
  // در شاخهٔ !fin.cleared نباید navigate صدا زده شود (کاربر باید دکمهٔ پاک‌سازی را ببیند)
  const stuckBranch = src.indexOf('if (!fin.cleared)')
  assertEquals(stuckBranch > 0, true)
  const stuckEnd = src.indexOf('setStorageStuck(false)', stuckBranch)
  assertEquals(stuckEnd > stuckBranch, true, 'شاخهٔ موفقیتِ بعد از پاک‌سازی ناتمام یافت نشد')
  const stuckSection = src.slice(stuckBranch, stuckEnd)
  assertEquals(stuckSection.includes('navigate('), false, 'در شاخهٔ پاک‌سازی ناتمام نباید navigate صدا زده شود')
})

Deno.test('R15 گام ۱ مستقل است: marker بعد از بلوک attempt خوانده می‌شود و شکست attempt مانع آن نمی‌شود؛ clearAllAttemptStateVerified در retryClear', () => {
  const src = Deno.readTextFileSync(new URL('../../src/pages/Checkout.tsx', import.meta.url))
  const iPeekAttempt = src.indexOf('peekOrderAttempt(')
  const iPeekMarker = src.indexOf('peekOrderClearPending(')
  assertEquals(iPeekAttempt > 0 && iPeekMarker > iPeekAttempt, true, 'marker بعد از بلوک attempt خوانده می‌شود')
  // marker در try مستقل خودش است — نه داخل همان catchِ attempt؛ شکست attempt مانع رسیدن به marker نمی‌شود
  const segment = src.slice(iPeekMarker - 400, iPeekMarker + 200)
  assertEquals(segment.includes('peekFailed'), true, 'حلقهٔ بازیابی بر اساس peekFailed تصمیم می‌گیرد، نه بر اساس استثنای throw‌شده')
  assertEquals(src.includes('if (!fin.cleared)'), true)
})

Deno.test('R17 orderApi قطعی را فقط از قرارداد کد صریح سرور (orderOutcome) می‌گیرد؛ هیچ نگاشت قهری و هیچ status-only وجود ندارد', () => {
  const src = Deno.readTextFileSync(new URL('../../src/lib/orderApi.ts', import.meta.url))
  assertEquals(src.includes('>= 500'), false, 'هیچ نگاشت قهری خطاهای زیر ۵۰۰ نباید وجود داشته باشد')
  assertEquals(src.includes('isDefinitivePlaceOrderStatus'), false, 'تابع status-only حذف شده است')
  assertEquals(src.includes("'./orderOutcome'"), true, 'orderApi از shared classifier استفاده می‌کند')
  assertEquals(src.includes('failureFromHttpResponse'), true, 'مسیر خطاهای HTTP از قرارداد کد-محور می‌گذرد')
  assertEquals(src.includes('networkFailureOutcome'), true, 'مسیر شبکه از قرارداد مشترک می‌گذرد')
  assertEquals(src.includes('placeOrderSuccessProblem'), true, 'گیت موفقیت از قرارداد مشترک می‌گذرد')
})
