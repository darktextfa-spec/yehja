// تست‌های ماژول idempotency ثبت سفارش — SHA-256 + چرخهٔ not_attempted/attempted + fail-closed ذخیره‌سازی.
import { assertEquals, assertNotEquals, assertMatch, assertRejects } from 'jsr:@std/assert'
import {
  sha256Hex, fingerprintOrder, genIdempotencyKey, ensureOrderKey, rotateOrderKey,
  markOrderAttempted, clearOrderKey, peekOrderAttempt, verifyAttemptedPayload,
  classifyPlaceOrderOutcome, beginOrderAttempt, finishOrderAttemptSuccess,
  finishOrderAttemptAmbiguous, finishOrderAttemptDefinitiveFailure, restoreOrderAttempt,
  clearOrderKeyVerified, CorruptStorageError, resolveDefinitiveFailure,
  markOrderClearPending, peekOrderClearPending, clearOrderClearPendingVerified, clearAllAttemptStateVerified,
  WebCryptoUnavailableError, OrderKeyPersistError,
} from '../../src/lib/idempotency.ts'
import { isDefinitivePlaceOrderFailure, DEFINITIVE_PLACE_ORDER_CODES, failureFromHttpResponse, networkFailureOutcome } from '../../src/lib/orderOutcome.ts'

function memStore() {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => { m.set(k, v) },
    removeItem: (k: string) => { m.delete(k) },
    _map: m,
  }
}

/** storage ای که setItem اش خطا می‌دهد */
const failingStore = () => ({
  getItem: () => null,
  setItem: () => { throw new Error('quota exceeded') },
  removeItem: () => { throw new Error('denied') },
})

/** storage ای که setItem اش «می‌پذیرد» ولی بازخوانی مقدار قدیمی برمی‌گرداند (دروغ می‌گوید) */
const lyingStore = () => {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (_k: string, _v: string) => { m.set(_k, 'CORRUPT::not-json') },
    removeItem: (k: string) => { m.delete(k) },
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
const baseDraft = { a: 'SAVE10', s: 'ship-express', d: 'addr-1', n: 'لطفاً زنگ بزنید' }

async function legacySlotFor(userId: string): Promise<string> {
  const h = await sha256Hex('slot:' + userId)
  return 'yehja-order-idem-v2:' + h.slice(0, 16)
}
const V3_SLOT_RE = /^yehja-order-idem-v3:[0-9a-f]{16}$/

const KEY_RE = /^[A-Za-z0-9][A-Za-z0-9_:.-]{7,79}$/
const FP_RE = /^[0-9a-f]{64}$/

Deno.test('S1 تابع sha256Hex با وکتور رسمی SHA-256 (abc و رشتهٔ خالی) سازگار است', async () => {
  assertEquals(await sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  assertEquals(await sha256Hex(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
  assertEquals((await sha256Hex('x')).length, 64)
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

Deno.test('S3 هیچ دادهٔ خام نشانی/شماره/کوپن/یدداشت در storage ذخیره نمی‌شود؛ فقط یادداشت تلاش (note) و کوپن/شناسه‌ها ذخیره می‌شوند', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  await ensureOrderKey(store, fp, 'prof-1') // بدون draft → هیچ دادهٔ خامی
  for (const [k, v] of store._map) {
    assertEquals(k.includes('prof-1'), false, 'کلید اسلات نباید شناسهٔ کاربران را خام داشته باشد')
    assertEquals(v.includes('تهران'), false)
    assertEquals(v.includes('خیابان مثال'), false)
    assertEquals(v.includes('0912'), false)
  }
  // با draft: فقط note و کد کوپن و شناسه‌ها (نه متن نشانی) مجازند
  const store2 = memStore()
  await ensureOrderKey(store2, fp, 'prof-1', baseDraft)
  const raw = [...store2._map.values()].join(' ')
  assertEquals(raw.includes('تهران'), false)
  assertEquals(raw.includes('خیابان مثال'), false)
  assertEquals(raw.includes('لطفاً زنگ بزنید'), true, 'یادداشتِ تلاش برای بازیابی Refresh ذخیره می‌شود (مستند §۹)')
})

Deno.test('S4 namespace کاربران تداخل ندارد؛ attempted کاربر A بعد از دستکاری کاربر B سالم می‌ماند', async () => {
  const store = memStore()
  const fpA = await fingerprintOrder(baseEffective, 'prof-A')
  const fpB = await fingerprintOrder(baseEffective, 'prof-B')
  const kA = (await ensureOrderKey(store, fpA, 'prof-A', baseDraft)).key
  const kB = (await ensureOrderKey(store, fpB, 'prof-B', baseDraft)).key
  assertNotEquals(kA, kB)
  await markOrderAttempted(store, 'prof-A')
  await clearOrderKey(store, 'prof-B')
  assertEquals((await peekOrderAttempt(store, 'prof-A'))?.state, 'attempted')
})

Deno.test('S5 not_attempted roundtrip: کلید ثابت می‌ماند تا fingerprint تغییر کند؛ draft به‌روز می‌شود', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const i1 = await ensureOrderKey(store, fp, 'prof-1', baseDraft)
  assertEquals(i1.state, 'not_attempted')
  const i2 = await ensureOrderKey(store, fp, 'prof-1', baseDraft)
  assertEquals(i2.key, i1.key)
  assertEquals(i2.restored, true)
  const fp2 = await fingerprintOrder({ ...baseEffective, appliedCode: 'OTHER' }, 'prof-1')
  const i3 = await ensureOrderKey(store, fp2, 'prof-1', { ...baseDraft, a: 'OTHER' })
  assertNotEquals(i3.key, i1.key)
})

Deno.test('S6 attempted: بعد از Refresh و بازیابی draft، fp همان attempted است و همان کلید برمی‌گردد', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const i1 = await ensureOrderKey(store, fp, 'prof-1', baseDraft)
  await markOrderAttempted(store, 'prof-1')
  // Refresh: فرم خالی از نو با draft بازیابی می‌شود ⇒ fp یکی می‌شود
  const peek = await peekOrderAttempt(store, 'prof-1')
  assertEquals(peek?.draft?.n, baseDraft.n)
  const restoredEffective = { ...baseEffective, note: peek!.draft!.n, appliedCode: peek!.draft!.a, shippingId: peek!.draft!.s, addressId: peek!.draft!.d }
  const fpRestored = await fingerprintOrder(restoredEffective, 'prof-1')
  assertEquals(fpRestored, fp)
  const i2 = await restoreOrderAttempt(store, fpRestored, 'prof-1', peek!.draft)
  assertEquals(i2.key, i1.key)
  assertEquals(i2.state, 'attempted')
  assertEquals(verifyAttemptedPayload(i2, fpRestored), true)
})

Deno.test('S7 attempted + تغییر مؤثره‌ها (cart/addr/...): کلید حفظ می‌شود ولی verifyAttemptedPayload = false (ارسال با همان کلید ممنوع)', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const i1 = await ensureOrderKey(store, fp, 'prof-1', baseDraft)
  await markOrderAttempted(store, 'prof-1')
  const fpChanged = await fingerprintOrder({ ...baseEffective, items: [['product-9', 5]] }, 'prof-1')
  const i2 = await ensureOrderKey(store, fpChanged, 'prof-1', { ...baseDraft, n: baseDraft.n })
  assertEquals(i2.key, i1.key, 'کلید attempted حفظ می‌شود')
  assertEquals(i2.state, 'attempted')
  assertEquals(verifyAttemptedPayload(i2, fpChanged), false, 'اما ارسال با payload متفاوت ممنوع است')
  assertEquals(verifyAttemptedPayload(i2, fp), true, 'و فقط با fingerprint تلاش قبلی مجاز است')
})

Deno.test('S8 خطای قطعی 4xx: تلاش قبلی خاتمه می‌یابد و کلید تازه not_attempted ساخته می‌شود', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const i1 = await ensureOrderKey(store, fp, 'prof-1', baseDraft)
  await markOrderAttempted(store, 'prof-1')
  const fresh = await finishOrderAttemptDefinitiveFailure(store, 'prof-1', fp)
  assertNotEquals(fresh?.key, i1.key)
  assertEquals(fresh?.state, 'not_attempted')
})

Deno.test('S9 موفقیت قطعی / deduplicated: کلید مصرف‌شده پاک می‌شود؛ سفارش بعدی کلید مستقل می‌گیرد', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const i1 = await ensureOrderKey(store, fp, 'prof-1', baseDraft)
  await markOrderAttempted(store, 'prof-1')
  assertEquals(classifyPlaceOrderOutcome({ ok: true, deduplicated: false }), { kind: 'success', deduplicated: false })
  assertEquals(classifyPlaceOrderOutcome({ ok: true, deduplicated: true }), { kind: 'success', deduplicated: true })
  const fin = await finishOrderAttemptSuccess(store, 'prof-1', fp)
  assertEquals(fin.cleared, true)
  assertNotEquals(fin.info?.key, i1.key)
  assertEquals(fin.info?.state, 'not_attempted')
})

Deno.test('S10 پاسخ مبهم (شبکه/5xx): چیزی پاک نمی‌شود؛ بعد از Refresh همان کلید attempted برمی‌گردد', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const i1 = await ensureOrderKey(store, fp, 'prof-1', baseDraft)
  await markOrderAttempted(store, 'prof-1')
  assertEquals(classifyPlaceOrderOutcome({ ok: false, ambiguous: true, error: 'network' }).kind, 'ambiguous')
  await finishOrderAttemptAmbiguous()
  // نبود کد/status هرگز قطعی نیست — حتی اگر ambiguous:false باشد (ناوردایی جدید Phase 6)
  assertEquals(classifyPlaceOrderOutcome({ ok: false, ambiguous: false, error: 'bad' }).kind, 'ambiguous')
  const i2 = await restoreOrderAttempt(store, fp, 'prof-1', baseDraft)
  assertEquals(i2.key, i1.key)
  assertEquals(i2.state, 'attempted')
})

Deno.test('S11 نبود Web Crypto ⇒ fingerprint خطای صریح می‌دهد و هیچ fallback ضعیفی نیست', async () => {
  const originalDesc = Object.getOwnPropertyDescriptor(globalThis, 'crypto')
  Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true, writable: true })
  try {
    await assertRejects(() => fingerprintOrder(baseEffective, 'prof-1'), WebCryptoUnavailableError)
    await assertRejects(() => ensureOrderKey(memStore(), 'not-a-hash', 'prof-1'), WebCryptoUnavailableError)
    let keyThrew = false
    try { genIdempotencyKey() } catch (e) { keyThrew = e instanceof WebCryptoUnavailableError }
    assertEquals(keyThrew, true)
  } finally {
    if (originalDesc) Object.defineProperty(globalThis, 'crypto', originalDesc)
  }
})

Deno.test('S12 شکست ذخیره‌سازی (setItem) ⇒ ensure/rotate/beginOrderAttempt خطا می‌دهند — fail-closed', async () => {
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  await assertRejects(() => ensureOrderKey(failingStore(), fp, 'prof-1', baseDraft), OrderKeyPersistError)
  await assertRejects(() => rotateOrderKey(failingStore(), fp, 'prof-1', 'not_attempted', baseDraft), OrderKeyPersistError)
  // اسلات صحیح ولی ناقص به view اضافه کن تا beginOrderAttempt بتواند mark کند — اول یک اسلات سالم می‌سازیم
  const store = memStore()
  await ensureOrderKey(store, fp, 'prof-1', baseDraft)
  // حالا storage همین اسلات را خراب کن:
  const broken = { getItem: store.getItem, setItem: () => { throw new Error('denied') }, removeItem: () => {} }
  await assertRejects(() => beginOrderAttempt(broken, 'prof-1'), OrderKeyPersistError)
})

Deno.test('S13 ذخیره‌سازی دروغگو (setItem می‌پذیرد ولی بازخوانی مقدار خراب برمی‌گرداند) ⇒ writeSlot تأیید را رد می‌کند و خطا می‌دهد', async () => {
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  await assertRejects(() => ensureOrderKey(lyingStore(), fp, 'prof-1', baseDraft), OrderKeyPersistError)
})

Deno.test('S14 storage کاملاً غیرقابل دسترسی ⇒ ensure خطا می‌دهد؛ peek برمی‌گردد null؛ clear بی‌خطر است', async () => {
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  await assertRejects(() => ensureOrderKey(null, fp, 'prof-1'), OrderKeyPersistError)
  assertEquals(await peekOrderAttempt(null, 'prof-1'), null)
  await clearOrderKey(null, 'prof-1')
})

Deno.test('S15 مقدار خراب در storage ⇒ fail-closed: هیچ کلید تازه‌ای ساخته نمی‌شود و دادهٔ خراب دست‌نخورده می‌ماند', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  // الف) JSON خرابِ اسلات v3: خطای صریح؛ نه کلید تازه، نه overwrite
  const corruptV3 = '{"v":3,"fp":"broken"}'
  const slot = 'yehja-order-idem-v3:' + (await sha256Hex('slot:prof-1')).slice(0, 16)
  store.setItem(slot, corruptV3)
  await assertRejects(() => ensureOrderKey(store, fp, 'prof-1', baseDraft), CorruptStorageError)
  assertEquals(store.getItem(slot), corruptV3, 'دادهٔ خراب نباید overwrite شود')
  // ب) اسキーمای نامعتبر (fp نامعتبر/state ناشناخته): fail-closed
  const schemaBad = JSON.stringify({ v: 3, fp: 'zz-not-sha256', key: '!!bad!!', state: 'attempted', at: 1, draft: null })
  store.setItem(slot, schemaBad)
  await assertRejects(() => ensureOrderKey(store, fp, 'prof-1', baseDraft), CorruptStorageError)
  assertEquals(store.getItem(slot), schemaBad)
  // ج) JSON خراب با state attempted: هیچ کلیدی ساخته و هیچ overwrite‌ای انجام نمی‌شود
  const attemptedBad = JSON.stringify({ v: 3, fp: 'zz-not-sha256', key: '!!bad!!', state: 'attempted', at: 1, draft: { a: null, s: null, d: null, n: null } })
  store.setItem(slot, attemptedBad)
  await assertRejects(() => ensureOrderKey(store, fp, 'prof-1', baseDraft), CorruptStorageError)
  assertEquals(store.getItem(slot), attemptedBad)
})

Deno.test('S16 genIdempotencyKey اختصاصیِ getRandomValues است؛ بدون آن خطا می‌دهد', () => {
  for (let i = 0; i < 50; i++) assertMatch(genIdempotencyKey(), KEY_RE)
  const originalDesc = Object.getOwnPropertyDescriptor(globalThis, 'crypto')
  const subtleOnly = { subtle: originalDesc ? (globalThis.crypto as Crypto).subtle : undefined }
  Object.defineProperty(globalThis, 'crypto', { value: subtleOnly, configurable: true, writable: true })
  try {
    let threw = false
    try { genIdempotencyKey() } catch (e) { threw = e instanceof WebCryptoUnavailableError }
    assertEquals(threw, true)
  } finally {
    if (originalDesc) Object.defineProperty(globalThis, 'crypto', originalDesc)
  }
})

Deno.test('S17 اسلات attempted هرگز rotate نمی‌شود (حتی با فراخوانی صریح rotateOrderKey) و یادداشت ۵۰۰ نویسه‌ای می‌ماند', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const a = await rotateOrderKey(store, fp, 'prof-1', 'not_attempted', baseDraft)
  await markOrderAttempted(store, 'prof-1')
  // فراخوانی صریحِ rotate روی اسلات attempted باید fail-closed باشد و داده دست‌نخورده بماند
  await assertRejects(() => rotateOrderKey(store, fp, 'prof-1', 'not_attempted', baseDraft), CorruptStorageError)
  assertEquals((await peekOrderAttempt(store, 'prof-1'))?.key, a.key, 'کلید attempted نباید هرگز جایگزین شود')
  assertEquals((await peekOrderAttempt(store, 'prof-1'))?.state, 'attempted')
  // یادداشت طولانی (که در draft تلاش قبلی ذخیره می‌شود) به ۵۰۰ نویسه بریده می‌شود — در یک اسلات not_attempted
  const longNote = 'ی'.repeat(900)
  const store2 = memStore()
  const b = await rotateOrderKey(store2, fp, 'prof-1', 'not_attempted', { ...baseDraft, n: longNote })
  assertEquals((await peekOrderAttempt(store2, 'prof-1'))?.draft?.n.length, 500)
  assertNotEquals(a.key, b.key)
})

// ===================== افزودهٔ PR #3-remediation (storage failure-model) =====================

Deno.test('S18 storage‌ای که getItem خطا می‌دهد ⇒ هیچ‌وقت EMPTY فرض نمی‌شود؛ خطا/Fail-closed', async () => {
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const throwingRead = {
    getItem: () => { throw new Error('security error') },
    setItem: () => {},
    removeItem: () => {},
  }
  await assertRejects(() => ensureOrderKey(throwingRead, fp, 'prof-1', baseDraft), OrderKeyPersistError)
  await assertRejects(() => peekOrderAttempt(throwingRead, 'prof-1'), OrderKeyPersistError)
})

Deno.test('S19 removeItem بی‌نیت/شکست ⇒ clearOrderKeyVerified=false و اسلات دست‌نخورده می‌ماند', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  await ensureOrderKey(store, fp, 'prof-1', baseDraft)
  const slot = [...store._map.keys()][0]
  const broken = {
    getItem: store.getItem,
    setItem: store.setItem,
    removeItem: () => { throw new Error('denied') },
  }
  assertEquals(await clearOrderKeyVerified(broken, 'prof-1'), false)
  assertEquals(store.getItem(slot) !== null, true, 'اسلات پاک نشده — fail-closed')
})

Deno.test('S20 removeItem «تأییدشدنی» ولی نادرست (بازخوانی بعد از remove هنوز مقدار دارد) ⇒ false؛ اسلات باقی می‌ماند', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  await ensureOrderKey(store, fp, 'prof-1', baseDraft)
  const slot = [...store._map.keys()][0]
  const dishonest = {
    getItem: store.getItem,
    setItem: store.setItem,
    removeItem: (_k: string) => { /* بی‌سروصدا نادیده می‌گیرد */ },
  }
  assertEquals(await clearOrderKeyVerified(dishonest, 'prof-1'), false)
  assertEquals(store.getItem(slot) !== null, true, 'داده هنوز در storage هست — fail-closed')
})

Deno.test('S21 موفقیت deduplicated + شکست clear ⇒ هیچ کلید تازه‌ای ساخته نمی‌شود؛ سفارش بعدی مسدود (cleared=false)', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const i1 = await ensureOrderKey(store, fp, 'prof-1', baseDraft)
  await markOrderAttempted(store, 'prof-1')
  const broken = {
    getItem: store.getItem,
    setItem: store.setItem,
    removeItem: () => { throw new Error('denied') },
  }
  const fin = await finishOrderAttemptSuccess(broken, 'prof-1', fp)
  assertEquals(fin.cleared, false)
  assertEquals(fin.info, null, 'هیچ کلید تازه‌ای ساخته نشد')
  // اسلات هنوز همان attempted قبلی است
  assertEquals((await peekOrderAttempt(store, 'prof-1'))?.key, i1.key)
  assertEquals((await peekOrderAttempt(store, 'prof-1'))?.state, 'attempted')
})

Deno.test('S22 پاک‌سازی بعدی بعد از شکست قبلی به‌درستی کار می‌کند و بعد از پاکِ تأییدشده کلید تازه ساخته می‌شود', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const i1 = await ensureOrderKey(store, fp, 'prof-1', baseDraft)
  await markOrderAttempted(store, 'prof-1')
  const broken = {
    getItem: store.getItem,
    setItem: store.setItem,
    removeItem: () => { throw new Error('denied') },
  }
  assertEquals((await finishOrderAttemptSuccess(broken, 'prof-1', fp)).cleared, false)
  // «تلاش دوباره برای پاک‌سازی»: clearOrderKeyVerified اینجا باید تأییدشده کار کند
  assertEquals(await clearOrderKeyVerified(store, 'prof-1'), true)
  const fin = await finishOrderAttemptSuccess(store, 'prof-1', fp)
  assertEquals(fin.cleared, true)
  assertNotEquals(fin.info?.key, i1.key)
})

// -------------------- v2 → v3 compatibility --------------------

Deno.test('S23 فقط اسلات v2 وجود دارد ⇒ مهاجرت key-preserving با تأیید readback؛ attempt حفظ و کلید یکسان است', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const legacySlot = await legacySlotFor('prof-1')
  const key = 'order-key-legacy-abc123'
  store.setItem(legacySlot, JSON.stringify({ v: 2, fp, key, state: 'attempted', at: 1234, draft: { a: 'SAVE10', s: 'ship-express', d: 'addr-1', n: 'یادداشت قدیم' } }))
  const info = await ensureOrderKey(store, fp, 'prof-1', baseDraft)
  assertEquals(info.key, key, 'کلید قدیمی باید بدون تغییر حفظ و مهاجرت داده شود')
  assertEquals(info.state, 'attempted')
  assertEquals(store.getItem(legacySlot), null, 'اسلات v2 بعد از مهاجرت تأییدشده پاک شد')
  const v3SlotVal = [...store._map.keys()].find((k) => k.startsWith('yehja-order-idem-v3:'))!
  assertEquals(JSON.parse(store.getItem(v3SlotVal)!).key, key)
  assertEquals(JSON.parse(store.getItem(v3SlotVal)!).v, 3)
  const migrated = JSON.parse(store.getItem(v3SlotVal)!)
  assertEquals(migrated.draft, { a: 'SAVE10', s: 'ship-express', d: 'addr-1', n: 'یادداشت قدیم' }, 'draft Attempt باید به v3 مهاجرت کند')
})

Deno.test('S24 هر دو اسلات v2/v3 معتبر با کلید متفاوت ⇒ fail-closed؛ هیچ‌کدام بازنویسی نمی‌شود', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const legacySlot = await legacySlotFor('prof-1')
  const v3Slot = 'yehja-order-idem-v3:' + (await sha256Hex('slot:prof-1')).slice(0, 16)
  store.setItem(legacySlot, JSON.stringify({ v: 2, fp, key: 'legacy-key-aaa', state: 'not_attempted', at: 1, draft: null }))
  store.setItem(v3Slot, JSON.stringify({ v: 3, fp, key: 'current-key-bbb', state: 'not_attempted', at: 2, draft: null }))
  await assertRejects(() => ensureOrderKey(store, fp, 'prof-1', baseDraft), CorruptStorageError)
  assertEquals(JSON.parse(store.getItem(legacySlot)!).key, 'legacy-key-aaa', 'v2 دست‌نخورده')
  assertEquals(JSON.parse(store.getItem(v3Slot)!).key, 'current-key-bbb', 'v3 دست‌نخورده')
})

Deno.test('S25 اسلات v2 خراب ⇒ fail-closed؛ نه کلید تازه، نه مهاجرت خودکار', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const legacySlot = await legacySlotFor('prof-1')
  store.setItem(legacySlot, '{"v":2,"broken":')
  await assertRejects(() => ensureOrderKey(store, fp, 'prof-1', baseDraft), CorruptStorageError)
  assertEquals(store.getItem(legacySlot), '{"v":2,"broken":')
  assertEquals([...store._map.keys()].filter((k) => k.startsWith('yehja-order-idem-v3:')).length, 0, 'هیچ اسلات v3ای ساخته نشد')
})

Deno.test('S26 v2 attempted با اثرانگشت متفاوت ⇒ همان کلید حفظ و attempted باقی می‌ماند (هیچ ارسال جدیدی ممنوع نیست)', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const legacySlot = await legacySlotFor('prof-1')
  const key = 'order-key-legacy-attempt-1'
  store.setItem(legacySlot, JSON.stringify({ v: 2, fp: 'deadbeef'.repeat(8), key, state: 'attempted', at: 99, draft: null }))
  const info = await ensureOrderKey(store, fp, 'prof-1', baseDraft)
  assertEquals(info.key, key)
  assertEquals(info.state, 'attempted')
  assertEquals(verifyAttemptedPayload(info, fp), false, 'اثرانگشت متفاوت — ارسال با همان کلید ممنوع')
  // و Refresh با محتوای متفاوتی که ادعای «attempt قدیم دقیقاً این بود» را ندارد باز هم attempted می‌ماند
  const peek = await peekOrderAttempt(store, 'prof-1')
  assertEquals(peek?.state, 'attempted')
})

// -------------------- mismatch classification --------------------

Deno.test('S27 طبقه‌بندی پاسخ IDEMPOTENCY_KEY_PAYLOAD_MISMATCH ⇒ mismatch (نه قطعی/نه مبهم)؛ کلید هرگز پاک/جایگزین نمی‌شود', () => {
  assertEquals(classifyPlaceOrderOutcome({ ok: false, code: 'IDEMPOTENCY_KEY_PAYLOAD_MISMATCH', error: 'x' }).kind, 'mismatch')
  assertNotEquals(classifyPlaceOrderOutcome({ ok: false, ambiguous: true, error: 'x' }).kind, 'mismatch')
  assertNotEquals(classifyPlaceOrderOutcome({ ok: false, code: 'SOME_4XX', error: 'x' }).kind, 'mismatch')
})

Deno.test('S28 finishOrderAttemptDefinitiveFailure در صورت شکست پاک‌سازی null برمی‌گرداند ⇒ Checkout مسدود می‌ماند', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  await ensureOrderKey(store, fp, 'prof-1', baseDraft)
  await markOrderAttempted(store, 'prof-1')
  const broken = {
    getItem: store.getItem,
    setItem: store.setItem,
    removeItem: () => { throw new Error('denied') },
  }
  assertEquals(await finishOrderAttemptDefinitiveFailure(broken, 'prof-1', fp), null)
  // داده attempted دست‌نخورده باقی ماند
  assertEquals((await peekOrderAttempt(store, 'prof-1'))?.state, 'attempted')
})

// ===================== افزودهٔ ممیزی مستقل (تعارض v2/v3 + پاک‌سازی + marker) =====================

Deno.test('S29 تعارض کلید یکسان با state متفاوت (v2 attempted ↔ v3 not_attempted) ⇒ fail-closed؛ هیچ‌کدام تغییر نمی‌کنند', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const legacySlot = await legacySlotFor('prof-1')
  const v3Slot = 'yehja-order-idem-v3:' + (await sha256Hex('slot:prof-1')).slice(0, 16)
  const key = 'shared-key-same-123456'
  const legacyRaw = JSON.stringify({ v: 2, fp, key, state: 'attempted', at: 10, draft: null })
  const v3Raw = JSON.stringify({ v: 3, fp, key, state: 'not_attempted', at: 20, draft: null })
  store.setItem(legacySlot, legacyRaw)
  store.setItem(v3Slot, v3Raw)
  await assertRejects(() => ensureOrderKey(store, fp, 'prof-1', baseDraft), CorruptStorageError)
  assertEquals(store.getItem(legacySlot), legacyRaw, 'v2 دست‌نخورده ماند')
  assertEquals(store.getItem(v3Slot), v3Raw, 'v3 دست‌نخورده ماند')
})

Deno.test('S30 کلید و fp یکسان + v2 not_attempted → v3 attempted (v3 جلوتر) ⇒ پذیرفته می‌شود؛ v2 تأییدشده پاک می‌شود', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const legacySlot = await legacySlotFor('prof-1')
  const v3Slot = 'yehja-order-idem-v3:' + (await sha256Hex('slot:prof-1')).slice(0, 16)
  const key = 'shared-key-progressed1'
  store.setItem(legacySlot, JSON.stringify({ v: 2, fp, key, state: 'not_attempted', at: 10, draft: null }))
  store.setItem(v3Slot, JSON.stringify({ v: 3, fp, key, state: 'attempted', at: 20, draft: null }))
  const info = await ensureOrderKey(store, fp, 'prof-1', baseDraft)
  assertEquals(info.key, key)
  assertEquals(info.state, 'attempted')
  assertEquals(store.getItem(legacySlot), null, 'v2 تکراری تأییدشده پاک شد')
})

Deno.test('S31 کلید و fp و state یکسان ولی draft متفاوت ⇒ fail-closed؛ هیچ‌کدام بازنویسی نمی‌شوند', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const legacySlot = await legacySlotFor('prof-1')
  const v3Slot = 'yehja-order-idem-v3:' + (await sha256Hex('slot:prof-1')).slice(0, 16)
  const key = 'shared-key-draft-diff1'
  const legacyRaw = JSON.stringify({ v: 2, fp, key, state: 'attempted', at: 10, draft: { a: 'SAVE10', s: 'x', d: 'y', n: 'یادداشت الف' } })
  const v3Raw = JSON.stringify({ v: 3, fp, key, state: 'attempted', at: 20, draft: { a: 'SAVE10', s: 'x', d: 'y', n: 'یادداشت ب' } })
  store.setItem(legacySlot, legacyRaw)
  store.setItem(v3Slot, v3Raw)
  await assertRejects(() => ensureOrderKey(store, fp, 'prof-1', baseDraft), CorruptStorageError)
  assertEquals(store.getItem(legacySlot), legacyRaw)
  assertEquals(store.getItem(v3Slot), v3Raw)
})

Deno.test('S32 مهاجرت v2→v3: draft (یادداشت/کوپن/روش ارسال/نشانی) به v3 منتقل و با peek قابل بازیابی است', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const legacySlot = await legacySlotFor('prof-1')
  const legacyDraft = { a: 'SAVE10', s: 'ship-express', d: 'addr-1', n: 'یادداشت تلاش' }
  store.setItem(legacySlot, JSON.stringify({ v: 2, fp, key: 'legacy-key-draft-1', state: 'attempted', at: 77, draft: legacyDraft }))
  const info = await ensureOrderKey(store, fp, 'prof-1', null)
  assertEquals(info.draft, legacyDraft)
  const peek = await peekOrderAttempt(store, 'prof-1')
  assertEquals(peek?.draft, legacyDraft, 'بعد از مهاجرت، peek باید draft تلاش را برگرداند')
  assertEquals(peek?.state, 'attempted')
})

Deno.test('S33 مهاجرت موفق اما پاک‌سازی v2 شکست می‌خورد ⇒ خطا و توقف؛ هیچ عملیاتی ادامه نمی‌یابد؛ با تلاش مجدد بازیابی می‌شود', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const legacySlot = await legacySlotFor('prof-1')
  const key = 'legacy-key-migration-1'
  store.setItem(legacySlot, JSON.stringify({ v: 2, fp, key, state: 'attempted', at: 5, draft: null }))
  // removeItem فقط برای اسلات v2 شکست می‌خورد؛ برای v3 سالم است
  const v2Stubborn = {
    getItem: store.getItem,
    setItem: store.setItem,
    removeItem: (k: string) => { if (k === legacySlot) throw new Error('legacy v2 removal denied'); store.removeItem(k) },
  }
  await assertRejects(() => ensureOrderKey(v2Stubborn, fp, 'prof-1', baseDraft), CorruptStorageError)
  // v3 نوشته شد ولی هیچ تصمیمی ادامه پیدا نکرد؛ v2 دست‌نخورده ماند
  assertEquals(store.getItem(legacySlot) !== null, true, 'v2 حفظ شده')
  // تلاش مجدد با storage سالم: همان کلید، مهاجرت dup-v2 تأییدشده، attempt حفظ
  const info = await ensureOrderKey(store, fp, 'prof-1', baseDraft)
  assertEquals(info.key, key, 'کلید تلاش حفظ می‌شود (هرگز کلید تازه)')
  assertEquals(info.state, 'attempted')
  assertEquals(store.getItem(legacySlot), null, 'v2 تکراری تأییدشده پاک شد')
})

Deno.test('S34 clearOrderKeyVerified هم v3 هم v2 را تأییدشده پاک می‌کند؛ شکست حذف هرکدام ⇒ false', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const info = await ensureOrderKey(store, fp, 'prof-1', baseDraft)
  const legacySlot = await legacySlotFor('prof-1')
  // v2 سازگار با v3: همان کلید و همان fp (مثل میراث مهاجرت ناموفق)
  store.setItem(legacySlot, JSON.stringify({ v: 2, fp, key: info.key, state: 'not_attempted', at: 1, draft: null }))
  const v2Stuck = {
    getItem: store.getItem,
    setItem: store.setItem,
    removeItem: (k: string) => { if (k === legacySlot) throw new Error('denied'); store.removeItem(k) },
  }
  assertEquals(await clearOrderKeyVerified(v2Stuck, 'prof-1'), false, 'v2 ماندگار ⇒ false (fail-closed)')
  assertEquals(await clearOrderKeyVerified(store, 'prof-1'), true, 'حالا هر دو پاک شدند')
  assertEquals(store._map.size, 0)
})

Deno.test('S35 marker پاک‌سازی-ناتمام: mark ⇒ peek (reason/code/orderId) ⇒ clearAllAttemptStateVerified همه‌چیز را تأییدشده پاک می‌کند', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  await ensureOrderKey(store, fp, 'prof-1', baseDraft)
  await markOrderAttempted(store, 'prof-1')
  const okMark = await markOrderClearPending(store, 'prof-1', { reason: 'server-success', orderId: 'ord-xyz', code: 'YHJ-TEST-9' })
  assertEquals(okMark, true)
  const peeked = await peekOrderClearPending(store, 'prof-1')
  assertEquals(peeked?.reason, 'server-success')
  assertEquals(peeked?.orderId, 'ord-xyz')
  assertEquals(peeked?.code, 'YHJ-TEST-9')
  assertEquals(await clearAllAttemptStateVerified(store, 'prof-1'), true)
  assertEquals(await peekOrderClearPending(store, 'prof-1'), null)
  assertEquals(await peekOrderAttempt(store, 'prof-1'), null)
  assertEquals(store._map.size, 0)
})

Deno.test('S36 marker پاک‌سازی-ناتمام با setItem خراب ⇒ mark false و هیچ داده‌ای جعل نمی‌شود', async () => {
  const store = memStore()
  const markerOnlyBroken = {
    getItem: store.getItem,
    setItem: (k: string, v: string) => { if (k.startsWith('yehja-order-clear-pending:')) throw new Error('denied'); store.setItem(k, v) },
    removeItem: store.removeItem,
  }
  assertEquals(await markOrderClearPending(markerOnlyBroken, 'prof-1', { reason: 'definitive-failure' }), false)
  assertEquals([...store._map.keys()].filter((k) => k.startsWith('yehja-order-clear-pending:')).length, 0)
})

// ===================== افزودهٔ ممیزی مستقل #2 (پاک‌سازی کامل + marker guard) =====================

Deno.test('S37 خطای قطعی با Attempt مانده در v2 (v3 خالی): resolveDefinitiveFailure هر دو را پاک می‌کند — Attempt زندهٔ قدیمی مهاجرت دوباره نمی‌شود', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const legacySlot = await legacySlotFor('prof-1')
  // تلاش قدیمیِ مصرف‌نشده در v2؛ v3 خالی است
  store.setItem(legacySlot, JSON.stringify({ v: 2, fp, key: 'legacy-definitive-1', state: 'attempted', at: 3, draft: null }))
  assertEquals(await resolveDefinitiveFailure(store, 'prof-1'), true, 'هر دو اسلات پاک شدند — نه فقط v3')
  assertEquals(store.getItem(legacySlot), null, 'v2 Attempt با خطای قطعی پاک شد')
  // کلید تازه بعد از خطای قطعی باید کلید متفاوت باشد (نه زنده‌کردن Attempt مصرف‌نشدهٔ v2)
  const fresh = await ensureOrderKey(store, fp, 'prof-1', baseDraft)
  assertNotEquals(fresh.key, 'legacy-definitive-1')
  assertEquals(fresh.state, 'not_attempted')
})

Deno.test('S38 clearAllAttemptStateVerified: اگر پاک‌سازی Attempt شکست بخورد، marker هرگز پاک نمی‌شود', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  await ensureOrderKey(store, fp, 'prof-1', baseDraft)
  await markOrderAttempted(store, 'prof-1')
  assertEquals(await markOrderClearPending(store, 'prof-1', { reason: 'server-success', orderId: 'ord-keep', code: 'YHJ-KEEP' }), true)
  // storage ای که removeItem را رد می‌کند
  const broken = {
    getItem: store.getItem,
    setItem: store.setItem,
    removeItem: () => { throw new Error('denied') },
  }
  assertEquals(await clearAllAttemptStateVerified(broken, 'prof-1'), false)
  const marker = await peekOrderClearPending(store, 'prof-1')
  assertEquals(marker?.code, 'YHJ-KEEP', 'marker حفظ شد تا attempt واقعاً پاک نشده')
})

// ===================== افزودهٔ ممیزی مستقل #3 (Peek و Clear fail-closed + allowlist قطعی) =====================

Deno.test('S39 peekOrderAttempt در هر تعارض v2/v3 (کلید/اثرانگشت/state/draft) خطا می‌دهد — هرگز کورکورانه v3 را انتخاب نمی‌کند', async () => {
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const fpOther = await fingerprintOrder({ ...baseEffective, appliedCode: 'OTHER' }, 'prof-1')
  const legacySlot = await legacySlotFor('prof-1')
  const v3Slot = 'yehja-order-idem-v3:' + (await sha256Hex('slot:prof-1')).slice(0, 16)
  const mk = (v: 2 | 3, over: Record<string, unknown>) => JSON.stringify({ v, fp, key: 'shared-key-peek-1', state: 'attempted', at: 1, draft: null, ...over })
  const cases: Array<[string, string, string]> = [
    ['کلید متفاوت', mk(2, { key: 'other-key-1234567890' }), mk(3, {})],
    ['اثرانگشت متفاوت', mk(2, { fp: fpOther }), mk(3, {})],
    ['عقب‌روی attempted→not_attempted', mk(2, { state: 'attempted' }), mk(3, { state: 'not_attempted' })],
    ['draft متفاوت', mk(2, { draft: { a: 'SAVE10', s: 's1', d: 'd1', n: 'الف' } }), mk(3, { draft: { a: 'SAVE10', s: 's1', d: 'd1', n: 'ب' } })],
  ]
  for (const [label, rawV2, rawV3] of cases) {
    void label
    const store = memStore()
    store.setItem(legacySlot, rawV2)
    store.setItem(v3Slot, rawV3)
    try {
      await peekOrderAttempt(store, 'prof-1')
      throw new Error('باید fail-closed باشد: ' + label)
    } catch (e) {
      assertEquals(e instanceof CorruptStorageError, true, label)
    }
  }
})

Deno.test('S40 clearOrderKeyVerified در تعارض هیچ‌کدام را حذف نمی‌کند؛ در سازگاری هر دو را تأییدشده پاک می‌کند', async () => {
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const legacySlot = await legacySlotFor('prof-1')
  const v3Slot = 'yehja-order-idem-v3:' + (await sha256Hex('slot:prof-1')).slice(0, 16)
  const key = 'shared-key-clear-12'
  // تعارض: کلیدمتفاوت
  let store = memStore()
  store.setItem(legacySlot, JSON.stringify({ v: 2, fp, key: 'other-key-99887766', state: 'attempted', at: 1, draft: null }))
  store.setItem(v3Slot, JSON.stringify({ v: 3, fp, key, state: 'attempted', at: 2, draft: null }))
  assertEquals(await clearOrderKeyVerified(store, 'prof-1'), false)
  assertNotEquals(store.getItem(legacySlot), null, 'v2 حذف نشد')
  assertNotEquals(store.getItem(v3Slot), null, 'v3 حذف نشد')
  // سازگار: کلید و fp یکسان، v3 attempted ⇒ هر دو پاک می‌شوند
  store = memStore()
  store.setItem(legacySlot, JSON.stringify({ v: 2, fp, key, state: 'not_attempted', at: 1, draft: null }))
  store.setItem(v3Slot, JSON.stringify({ v: 3, fp, key, state: 'attempted', at: 2, draft: null }))
  assertEquals(await clearOrderKeyVerified(store, 'prof-1'), true)
  assertEquals(store._map.size, 0)
})

Deno.test('S41 peekOrderAttempt در حالت سازگار (v3 خالی-draft، v2 draft دارد): draft ادغام‌شده بازیابی می‌شود (بدون هیچ نوشتنی)', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const legacySlot = await legacySlotFor('prof-1')
  const v3Slot = 'yehja-order-idem-v3:' + (await sha256Hex('slot:prof-1')).slice(0, 16)
  const key = 'shared-key-merge-drft'
  const legacyDraft = { a: 'SAVE10', s: 'ship-express', d: 'addr-1', n: 'یادداشت تلاش' }
  store.setItem(legacySlot, JSON.stringify({ v: 2, fp, key, state: 'attempted', at: 1, draft: legacyDraft }))
  store.setItem(v3Slot, JSON.stringify({ v: 3, fp, key, state: 'attempted', at: 2, draft: null }))
  const peeked = await peekOrderAttempt(store, 'prof-1')
  assertEquals(peeked?.key, key)
  assertEquals(peeked?.state, 'attempted')
  assertEquals(peeked?.draft, legacyDraft, 'draft v2 در view ادغام می‌شود')
  // هرگز چیزی نمی‌نویسد:
  assertEquals(JSON.parse(store.getItem(v3Slot)!).draft, null, 'peek ننوشت')
})

Deno.test('S42 status به‌تنهایی هرگز قطعی نیست: فقط کد allowlist + status دقیقاً مطابق Attempt را خاتمه می‌دهد', () => {
  // status به‌تنهایی — حتی 400/401/403/409 — بدون کد شناخته‌شده قطعی نیست
  for (const s of [400, 401, 403, 409]) {
    assertEquals(isDefinitivePlaceOrderFailure(s, undefined), false, `بدون کد، status ${s} قطعی نیست`)
  }
  // هر کد allowlist فقط با status دقیقاً مطابقش قطعی است
  for (const [code, status] of DEFINITIVE_PLACE_ORDER_CODES) {
    assertEquals(isDefinitivePlaceOrderFailure(status, code), true, `${code} + ${status} باید قطعی باشد`)
    for (const wrong of [400, 401, 403, 409]) {
      if (wrong !== status) {
        assertEquals(isDefinitivePlaceOrderFailure(wrong, code), false, `${code} + ${wrong} (status نامنطبق) باید مبهم باشد`)
      }
    }
  }
  // کد ناشناخته در هر 4xx/5xx = مبهم
  for (const s of [400, 401, 403, 409, 408, 429, 500, 502, 503, 504, 413, 404, 422, 418, 0, -1]) {
    assertEquals(isDefinitivePlaceOrderFailure(s, 'SOME_UNKNOWN_CODE'), false, `کد ناشناخته + ${s} مبهم است`)
  }
  // mismatch همچنان Attempt را خاتمه نمی‌دهد
  assertEquals(classifyPlaceOrderOutcome({ ok: false, code: 'IDEMPOTENCY_KEY_PAYLOAD_MISMATCH', ambiguous: false }).kind, 'mismatch')
  assertEquals(isDefinitivePlaceOrderFailure(409, 'IDEMPOTENCY_KEY_PAYLOAD_MISMATCH'), false)
  // دفاع عمقی: حتی اگر ambiguous:false باشد، allowlist شرط است — کد ناشناخته ⇒ مبهم
  assertEquals(classifyPlaceOrderOutcome({ ok: false, ambiguous: false, code: 'TOTALLY_UNKNOWN', status: 409, error: 'x' }).kind, 'ambiguous')
  assertEquals(classifyPlaceOrderOutcome({ ok: false, ambiguous: true, code: 'INSUFFICIENT_STOCK', status: 409, error: 'x' }).kind, 'definitive_failure')
  // نبود status یا نبود کد هرگز قطعی نیست — حتی اگر ambiguous:false باشد
  assertEquals(classifyPlaceOrderOutcome({ ok: false, ambiguous: false, error: 'x' }).kind, 'ambiguous')
  assertEquals(classifyPlaceOrderOutcome({ ok: false, ambiguous: false, code: 'INSUFFICIENT_STOCK', error: 'x' }).kind, 'ambiguous')
  assertEquals(classifyPlaceOrderOutcome({ ok: false, ambiguous: false, error: 'x', status: 409 }).kind, 'ambiguous')
  assertEquals(classifyPlaceOrderOutcome({ ok: false, ambiguous: true, error: 'x' }).kind, 'ambiguous')
})

// ---------- S43..S53 رگرسیون‌های قرارداد صریح و Attempt ----------
async function v3SlotFor(userId: string): Promise<string> {
  return 'yehja-order-idem-v3:' + (await sha256Hex('slot:' + userId)).slice(0, 16)
}
async function markerSlotFor(userId: string): Promise<string> {
  return 'yehja-order-clear-pending:' + (await sha256Hex('slot:' + userId)).slice(0, 16)
}
const markerFor = (reason: 'server-success' | 'definitive-failure', orderId: string | null = null, code: string | null = null) =>
  JSON.stringify({ v: 1, reason, orderId, code, at: 1700000000000 })

Deno.test('S43 v2 attempted + v3 not_attempted + marker موجود ⇒ peek خطا می‌دهد (هرگز کورکورانه انتخاب نمی‌کند)؛ اسلات‌ها و marker دست‌نخورده می‌مانند', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const legacySlot = await legacySlotFor('prof-1')
  const v3Slot = await v3SlotFor('prof-1')
  const markerSlot = await markerSlotFor('prof-1')
  const key = 'idem-s43-shared-key-123456'
  store.setItem(legacySlot, JSON.stringify({ v: 2, fp, key, state: 'attempted', at: 10, draft: null }))
  store.setItem(v3Slot, JSON.stringify({ v: 3, fp, key, state: 'not_attempted', at: 20, draft: null }))
  store.setItem(markerSlot, markerFor('definitive-failure', 'o-1', 'INSUFFICIENT_STOCK'))
  await assertRejects(() => peekOrderAttempt(store, 'prof-1'), CorruptStorageError)
  assertEquals(store.getItem(legacySlot), JSON.stringify({ v: 2, fp, key, state: 'attempted', at: 10, draft: null }), 'v2 دست‌نخورده ماند')
  assertEquals(store.getItem(v3Slot), JSON.stringify({ v: 3, fp, key, state: 'not_attempted', at: 20, draft: null }), 'v3 دست‌نخورده ماند')
  const m = await peekOrderClearPending(store, 'prof-1')
  assertEquals(m?.reason, 'definitive-failure', 'marker دست‌نخورده ماند')
  assertEquals(m?.code, 'INSUFFICIENT_STOCK')
})

Deno.test('S44 peek در تعارض کلیدیِ v2/v3 (کلید متفاوت) و marker موجود ⇒ خطا؛ marker پاک نمی‌شود؛ هیچ اسلات تغییر نمی‌کند', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const legacySlot = await legacySlotFor('prof-1')
  const v3Slot = await v3SlotFor('prof-1')
  const markerSlot = await markerSlotFor('prof-1')
  store.setItem(legacySlot, JSON.stringify({ v: 2, fp, key: 'idem-s44-legacy-key-0001', state: 'attempted', at: 10, draft: null }))
  store.setItem(v3Slot, JSON.stringify({ v: 3, fp, key: 'idem-s44-v3-key-00000002', state: 'attempted', at: 20, draft: null }))
  store.setItem(markerSlot, markerFor('server-success', 'o-9'))
  await assertRejects(() => peekOrderAttempt(store, 'prof-1'), CorruptStorageError)
  assertEquals(JSON.parse(store.getItem(v3Slot)!).key, 'idem-s44-v3-key-00000002', 'v3 دست‌نخورده ماند')
  assertEquals(JSON.parse(store.getItem(legacySlot)!).key, 'idem-s44-legacy-key-0001', 'v2 دست‌نخورده ماند')
  const m = await peekOrderClearPending(store, 'prof-1')
  assertEquals(m?.reason, 'server-success', 'marker پاک نشد')
})

Deno.test('S45 cleanup در تعارض v2/v3: هیچ‌کدام حذف نمی‌شوند (هر دو حفظ)؛ true برنمی‌گردد', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const legacySlot = await legacySlotFor('prof-1')
  const v3Slot = await v3SlotFor('prof-1')
  store.setItem(legacySlot, JSON.stringify({ v: 2, fp, key: 'idem-s45-legacy-key-0001', state: 'attempted', at: 10, draft: null }))
  store.setItem(v3Slot, JSON.stringify({ v: 3, fp: '1'.repeat(64), key: 'idem-s45-v3-key-00000002', state: 'attempted', at: 20, draft: null }))
  const ok = await clearOrderKeyVerified(store, 'prof-1')
  assertEquals(ok, false)
  assertEquals(JSON.parse(store.getItem(legacySlot)!).key, 'idem-s45-legacy-key-0001', 'v2 حفظ شد')
  assertEquals(JSON.parse(store.getItem(v3Slot)!).key, 'idem-s45-v3-key-00000002', 'v3 حفظ شد')
})

Deno.test('S46 یک اسلات پاک می‌شود ولی دیگری fail ⇒ clearOrderKeyVerified=false؛ اسلات باقی‌مانده دست‌نخورده؛ clearAllAttemptStateVerified marker را هرگز پاک نمی‌کند', async () => {
  const base = memStore()
  const markerSlot = await markerSlotFor('prof-1')
  const failingLegacyStore = {
    getItem: (k: string) => base.getItem(k),
    setItem: (k: string, v: string) => { base.setItem(k, v) },
    removeItem: (k: string) => {
      if (k.startsWith('yehja-order-idem-v2:')) throw new Error('denied')
      base.removeItem(k)
    },
  }
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const legacySlot = await legacySlotFor('prof-1')
  const v3Slot = await v3SlotFor('prof-1')
  const key = 'idem-s46-shared-key-123456'
  base.setItem(legacySlot, JSON.stringify({ v: 2, fp, key, state: 'attempted', at: 10, draft: null }))
  base.setItem(v3Slot, JSON.stringify({ v: 3, fp, key, state: 'attempted', at: 20, draft: null }))
  base.setItem(markerSlot, markerFor('definitive-failure', 'o-3', 'INSUFFICIENT_STOCK'))
  const ok = await clearOrderKeyVerified(failingLegacyStore, 'prof-1')
  assertEquals(ok, false)
  assertEquals(JSON.parse(base.getItem(legacySlot)!).key, key, 'اسلات v2 باقی ماند')
  assertEquals(base.getItem(v3Slot), null, 'اسلات v3 حذف شد')
  const all = await clearAllAttemptStateVerified(failingLegacyStore, 'prof-1')
  assertEquals(all, false)
  const m = await peekOrderClearPending(base, 'prof-1')
  assertEquals(m?.reason, 'definitive-failure', 'marker همچنان مانده است')
})

Deno.test('S47 marker قابل نوشتن نیست ⇒ false و هیچ markerی جعل نمی‌شود', async () => {
  const failing = {
    getItem: () => null as string | null,
    setItem: () => { throw new Error('quota exceeded') },
    removeItem: () => {},
  }
  const ok = await markOrderClearPending(failing, 'prof-1', { reason: 'definitive-failure', code: 'INSUFFICIENT_STOCK' })
  assertEquals(ok, false)
})

Deno.test('S48 marker قابل حذف نیست ⇒ clearOrderClearPendingVerified=false؛ peek همچنان marker را نشان می‌دهد', async () => {
  const base = memStore()
  const markerSlot = await markerSlotFor('prof-1')
  base.setItem(markerSlot, markerFor('server-success', 'o-7', null))
  const failingRemove = {
    getItem: (k: string) => base.getItem(k),
    setItem: (k: string, v: string) => { base.setItem(k, v) },
    removeItem: (k: string) => { if (k === markerSlot) throw new Error('denied'); base.removeItem(k) },
  }
  const ok = await clearOrderClearPendingVerified(failingRemove, 'prof-1')
  assertEquals(ok, false)
  const m = await peekOrderClearPending(base, 'prof-1')
  assertEquals(m?.orderId, 'o-7', 'marker حذف نشد')
})

Deno.test('S49 خطای قطعی با Attempt باقی‌مانده در v2 (حذف v2 شکست می‌خورد) ⇒ null؛ Checkout fail-closed می‌ماند؛ Attempt باقی‌مانده حفظ می‌شود', async () => {
  const base = memStore()
  const legacySlot = await legacySlotFor('prof-1')
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const key = 'idem-s49-shared-key-123456'
  base.setItem(legacySlot, JSON.stringify({ v: 2, fp, key, state: 'attempted', at: 10, draft: null }))
  const failingLegacyRemove = {
    getItem: (k: string) => base.getItem(k),
    setItem: (k: string, v: string) => { base.setItem(k, v) },
    removeItem: (k: string) => { if (k.startsWith('yehja-order-idem-v2:')) throw new Error('denied'); base.removeItem(k) },
  }
  const info = await finishOrderAttemptDefinitiveFailure(failingLegacyRemove, 'prof-1', fp)
  assertEquals(info, null, 'پاک‌سازی تأیید نشد ⇒ null (fail-closed)')
  assertEquals(JSON.parse(base.getItem(legacySlot)!).key, key, 'Attempt v2 حفظ شد')
})

Deno.test('S50 کد ناشناخته/نبود کد با status 400 یا 409 ⇒ ambiguous (Attempt حفظ می‌شود)؛ finishOrderAttemptAmbiguous هیچ تغییری نمی‌دهد', async () => {
  for (const status of [400, 409]) {
    for (const body of [{}, { code: 'TOTALLY_UNKNOWN_CODE' }, { code: 12345 }, { error: 'خطای سرور' }] as Record<string, unknown>[]) {
      const out = failureFromHttpResponse(status, body)
      assertEquals(out.ambiguous, true, `status ${status} + ${JSON.stringify(body)} باید مبهم باشد`)
      assertEquals(classifyPlaceOrderOutcome(out).kind, 'ambiguous')
    }
  }
  // و Attempt واقعاً دست‌نخورده می‌ماند
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const info = await ensureOrderKey(store, fp, 'prof-1', baseDraft)
  await markOrderAttempted(store, 'prof-1')
  await finishOrderAttemptAmbiguous() // no-op
  const peeked = await peekOrderAttempt(store, 'prof-1')
  assertEquals(peeked?.state, 'attempted')
  assertEquals(peeked?.key, info.key)
})

Deno.test('S51 کد تراکنشی شناخته‌شده با پاک‌سازی تأییدشده ⇒ definitive؛ کلید attempted آزاد می‌شود و attempt تازه و مستقل ساخته می‌شود', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const before = await ensureOrderKey(store, fp, 'prof-1', baseDraft)
  await markOrderAttempted(store, 'prof-1')
  const out = failureFromHttpResponse(409, { code: 'INSUFFICIENT_STOCK', error: 'موجودی کافی نیست.' })
  assertEquals(out.ambiguous, false)
  assertEquals(classifyPlaceOrderOutcome(out).kind, 'definitive_failure')
  const rotated = await finishOrderAttemptDefinitiveFailure(store, 'prof-1', fp)
  if (rotated === null) throw new Error('پاک‌سازی تأیید نشد')
  assertEquals(rotated.state, 'not_attempted')
  assertEquals(rotated.key === before.key, false, 'کلید attempted دوباره استفاده نمی‌شود')
  // و mismatch هرگز پاک نمی‌کند
  const store2 = memStore()
  const info2 = await ensureOrderKey(store2, fp, 'prof-1', baseDraft)
  await markOrderAttempted(store2, 'prof-1')
  const mismatch = failureFromHttpResponse(409, { code: 'IDEMPOTENCY_KEY_PAYLOAD_MISMATCH' })
  assertEquals(mismatch.ambiguous, false)
  assertEquals(classifyPlaceOrderOutcome(mismatch).kind, 'mismatch')
  const peeked = await peekOrderAttempt(store2, 'prof-1')
  assertEquals(peeked?.key, info2.key, 'mismatch هیچ‌چیز پاک/عوض نکرد')
  assertEquals(peeked?.state, 'attempted')
})

Deno.test('S52 خطای محلی نبود نشست / شکست getSession ⇒ ambiguous؛ Attempt پاک/عوض نمی‌شود (هرگز قطعی نیست)', async () => {
  const { localAuthFailureOutcome } = await import('../../src/lib/orderOutcome.ts')
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const info1 = await ensureOrderKey(store, fp, 'prof-1', baseDraft)
  await markOrderAttempted(store, 'prof-1')
  // همان shapes ای که orderApi برمی‌گرداند (توکن نیست / getSession رد می‌شود)
  for (const msg of ['برای ثبت سفارش وارد حساب شوید.', 'بازیابی نشست کاربری ممکن نشد؛ چند لحظه دیگر دوباره تلاش کنید.']) {
    const outcome = localAuthFailureOutcome(msg)
    assertEquals(outcome.ok, false)
    assertEquals(outcome.ambiguous, true)
    assertEquals(outcome.status, 0)
    assertEquals(classifyPlaceOrderOutcome(outcome).kind, 'ambiguous')
    assertEquals(isDefinitivePlaceOrderFailure(outcome.status ?? -1, (outcome as { code?: string }).code), false)
  }
  await finishOrderAttemptAmbiguous() // no-op در مقابل مبهم
  const peeked = await peekOrderAttempt(store, 'prof-1')
  assertEquals(peeked?.key, info1.key, 'Attempt عمداً دست‌نخورده ماند')
  assertEquals(peeked?.state, 'attempted')
})

Deno.test('S53 قطعی با شکست پاک‌سازی تأییدشده ⇒ fail-closed؛ هیچ کلید جایگزینی ساخته نمی‌شود؛ Attempt حفظ می‌شود', async () => {
  const base = memStore()
  const v3Slot = await v3SlotFor('prof-1')
  const failingRemove = {
    getItem: (k: string) => base.getItem(k),
    setItem: (k: string, v: string) => { base.setItem(k, v) },
    removeItem: (k: string) => { if (k === v3Slot) throw new Error('denied'); base.removeItem(k) },
  }
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const info1 = await ensureOrderKey(base, fp, 'prof-1', baseDraft)
  await markOrderAttempted(base, 'prof-1')
  const outcome = failureFromHttpResponse(409, { code: 'INSUFFICIENT_STOCK', error: 'موجودی کافی نیست.' })
  assertEquals(classifyPlaceOrderOutcome(outcome).kind, 'definitive_failure')
  const res = await finishOrderAttemptDefinitiveFailure(failingRemove, 'prof-1', fp)
  assertEquals(res, null, 'پاک‌سازی تأیید نشد ⇒ null (fail-closed)؛ Checkout سفارش تازه را بلاک می‌کند')
  const peeked = await peekOrderAttempt(base, 'prof-1')
  assertEquals(peeked?.key, info1.key, 'کلید attempted هنوز همان است')
  assertEquals(peeked?.state, 'attempted')
  assertEquals([...base._map.keys()].filter((k) => k.startsWith('yehja-order-idem-v3:')).length, 1, 'هیچ کلید تازه‌ای ساخته نشد')
})

Deno.test('S54 قطعی با پاک‌سازی سالم ⇒ Attempt قبلی پاک + کلید تازهٔ not_attempted ساخته می‌شود (همان مسیر تأییدشده)', async () => {
  const store = memStore()
  const fp = await fingerprintOrder(baseEffective, 'prof-1')
  const info1 = await ensureOrderKey(store, fp, 'prof-1', baseDraft)
  await markOrderAttempted(store, 'prof-1')
  const outcome = failureFromHttpResponse(409, { code: 'INSUFFICIENT_STOCK', error: 'موجودی کافی نیست.' })
  assertEquals(classifyPlaceOrderOutcome(outcome).kind, 'definitive_failure')
  const info2 = await finishOrderAttemptDefinitiveFailure(store, 'prof-1', fp)
  if (info2 === null) throw new Error('پاک‌سازی تأیید نشد')
  assertNotEquals(info2.key, info1.key)
  assertEquals(info2.state, 'not_attempted')
  const peeked = await peekOrderAttempt(store, 'prof-1')
  assertEquals(peeked?.key, info2.key)
  assertEquals(peeked?.state, 'not_attempted')
})
