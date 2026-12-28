// تست‌های ماژول idempotency ثبت سفارش — SHA-256 + چرخهٔ not_attempted/attempted + fail-closed ذخیره‌سازی.
import { assertEquals, assertNotEquals, assertMatch, assertRejects } from 'jsr:@std/assert'
import {
  sha256Hex, fingerprintOrder, genIdempotencyKey, ensureOrderKey, rotateOrderKey,
  markOrderAttempted, clearOrderKey, peekOrderAttempt, verifyAttemptedPayload,
  classifyPlaceOrderOutcome, beginOrderAttempt, finishOrderAttemptSuccess,
  finishOrderAttemptAmbiguous, finishOrderAttemptDefinitiveFailure, restoreOrderAttempt,
  clearOrderKeyVerified, CorruptStorageError,
  WebCryptoUnavailableError, OrderKeyPersistError,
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
  assertEquals(classifyPlaceOrderOutcome({ ok: false, ambiguous: false, error: 'bad' }).kind, 'definitive_failure')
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
