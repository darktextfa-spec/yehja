// آزمون واحد منطق idempotency سفارش (client) — بدون React، بدون شبکه
// اجرا: node --test scripts/order-idempotency.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  cyrb53,
  orderFingerprint,
  storageKeyFor,
  loadOrCreateKey,
  clearKey,
} from './.test-dist/orderIdempotency.mjs'

const mem = () => {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    _map: m,
  }
}
const ITEMS = [{ id: 'prod-a', qty: 2 }, { id: 'prod-b', qty: 1 }]

test('fingerprint قطعی و مستقل از ترتیب اقلام هم‌ارز است', () => {
  const f1 = orderFingerprint('u1', ITEMS, 'addr', 'ship-1', 'CODE')
  const f2 = orderFingerprint('u1', [...ITEMS].reverse(), 'addr', 'ship-1', 'code')
  assert.equal(f1, f2)
})

test('تغییر کاربر، سبد، نشانی، روش ارسال یا کوپن fingerprint را عوض می‌کند', () => {
  const base = orderFingerprint('u1', ITEMS, 'addr', 'ship-1', 'CODE')
  assert.notEqual(orderFingerprint('u2', ITEMS, 'addr', 'ship-1', 'CODE'), base)
  assert.notEqual(orderFingerprint('u1', [{ id: 'prod-a', qty: 3 }, { id: 'prod-b', qty: 1 }], 'addr', 'ship-1', 'CODE'), base)
  assert.notEqual(orderFingerprint('u1', [...ITEMS, { id: 'prod-c', qty: 1 }], 'addr', 'ship-1', 'CODE'), base)
  assert.notEqual(orderFingerprint('u1', ITEMS, 'addr-2', 'ship-1', 'CODE'), base)
  assert.notEqual(orderFingerprint('u1', ITEMS, 'addr', 'ship-2', 'CODE'), base)
  assert.notEqual(orderFingerprint('u1', ITEMS, 'addr', 'ship-1', 'OTHER'), base)
})

test('کلید ذخیره‌سازی بدون اطلاعات شخصی خام است (فقط هش)', () => {
  const fp = orderFingerprint('u1-phone-09121234567', ITEMS, 'خیابان ولیعصر، پلاک ۱۲، تهران', 'ship-1', 'MYSECRETCODE')
  const sk = storageKeyFor(fp)
  assert.match(sk, /^yehja:order-idem:[0-9a-f]+$/)
  assert.doesNotMatch(sk, /09121234567|ولیعصر|پلاک|MYSECRETCODE/i)
})

test('کلید تولیدی با الگوی مجاز سرور سازگار است (8..80 کاراکتر، charset امن)', () => {
  const s = mem()
  const key = loadOrCreateKey(orderFingerprint('u1', ITEMS, 'a', 's', ''), s)
  assert.match(key, /^[A-Za-z0-9][A-Za-z0-9_:.-]{7,79}$/)
  assert.ok(key.length <= 80)
})

test('بازیابی پس از Refresh: همان کلید برگردانده می‌شود (بدون سفارش دوم)', () => {
  const s = mem()
  const fp = orderFingerprint('u1', ITEMS, 'addr', 'ship-1', '')
  const k1 = loadOrCreateKey(fp, s)
  const k2 = loadOrCreateKey(fp, s) // تلاش دوم همان درخواست (مثلاً پس از رفرش)
  assert.equal(k1, k2)
})

test('کلید پس از ناموفق/نامشخص بودن پاسخ سرور حفظ می‌شود (Retry = همان کلید)', () => {
  const s = mem()
  const fp = orderFingerprint('u1', ITEMS, 'addr', 'ship-1', '')
  const k1 = loadOrCreateKey(fp, s)
  // پاسخ نامشخص: هیچ clearKey صدا زده نمی‌شود
  const k2 = loadOrCreateKey(fp, s)
  assert.equal(k1, k2)
})

test('پس از ثبت موفق، خرید مجدد همان سبد کلید تازه می‌گیرد', () => {
  const s = mem()
  const fp = orderFingerprint('u1', ITEMS, 'addr', 'ship-1', '')
  const k1 = loadOrCreateKey(fp, s)
  clearKey(fp, s) // پس از تکمیل موفق (هم‌زمان با به‌روزرسانی سبد) انجام می‌شود
  const k2 = loadOrCreateKey(fp, s)
  assert.notEqual(k1, k2)
})

test('fingerprintهای متفاوت keyهای مستقل می‌سازند (کاربر/سبد/نشانی تغییر یافته)', () => {
  const s = mem()
  const a = loadOrCreateKey(orderFingerprint('u1', ITEMS, 'addr', 'ship-1', ''), s)
  const b = loadOrCreateKey(orderFingerprint('u2', ITEMS, 'addr', 'ship-1', ''), s)
  const c = loadOrCreateKey(orderFingerprint('u1', ITEMS, 'addr-2', 'ship-1', ''), s)
  assert.notEqual(a, b)
  assert.notEqual(a, c)
  assert.notEqual(b, c)
})

test('بدون Web Storage (حالت خصوصی) نیز از fallback حافظه‌ای کار می‌کند', () => {
  // storage با setItem پرتابی → fallback حافظه‌ای
  const throwing = { getItem() { throw new Error('denied') }, setItem() { throw new Error('denied') }, removeItem() { throw new Error('denied') } }
  const fp = orderFingerprint('u9', ITEMS, 'addr', 'ship-1', '')
  const k1 = loadOrCreateKey(fp, throwing)
  const k2 = loadOrCreateKey(fp, throwing)
  assert.equal(k1, k2)
  clearKey(fp, throwing)
  const k3 = loadOrCreateKey(fp, throwing)
  assert.notEqual(k1, k3)
})

test('cyrb53 قطعی و نسبت به تغییرات حساس است', () => {
  assert.equal(cyrb53('abc'), cyrb53('abc'))
  assert.notEqual(cyrb53('abc'), cyrb53('abd'))
})

test('ورودی ذخیره‌شدهٔ جعلی (fp متفاوت) رد می‌شود؛ کلید تازه ساخته می‌شود؛ هرگز کلیدِ تلاشِ دیگری برنمی‌گردد', () => {
  const s = mem()
  const fpA = orderFingerprint('u1', ITEMS, 'addr', 'ship-1', '')
  const keyA = loadOrCreateKey(fpA, s)
  const storageKey = storageKeyFor(fpA)
  // جعل: مقدار ذخیره‌شده را با هضم fingerprint دیگر بازنویسی می‌کنیم (شبیه‌سازی برخورد/دستکاری)
  const tampered = JSON.stringify({ v: 1, key: 'idem-THIRD-PARTY-KEY-xxxxxxxx', fp: 'deadbeef0badc0de' })
  s._map.set(storageKey, tampered)
  const keyB = loadOrCreateKey(fpA, s)
  assert.notEqual(keyB, 'idem-THIRD-PARTY-KEY-xxxxxxxx')
  assert.notEqual(keyB, keyA)
  // پس از بازنگارش، مقدار ذخیره‌شدهٔ جدید معتبر است و همان کلید تازه برمی‌گردد
  const keyC = loadOrCreateKey(fpA, s)
  assert.equal(keyC, keyB)
  // مقادیر legacy خام «idem-…» همچنان سازگار بازیابی می‌شوند
  s._map.set(storageKey, 'idem-legacy-raw-key-12345678')
  const keyD = loadOrCreateKey(fpA, s)
  assert.equal(keyD, 'idem-legacy-raw-key-12345678')
})

test('هضم دوگانهٔ storageKeyFor عرض بیشتری از cyrb53 تکی دارد و بدون PII خام است', () => {
  const fp = orderFingerprint('u1-phone-09121234567', ITEMS, 'خیابان ولیعصر، پلاک ۱۲، تهران', 'ship-1', 'MYSECRETCODE')
  const sk = storageKeyFor(fp)
  // فرمت: yehja:order-idem:<هگزدسیمال (دو هضم الحاقی)>
  assert.match(sk, /^yehja:order-idem:[0-9a-f]{14,30}$/)
  assert.equal(sk.includes('09121234567'), false)
  assert.equal(sk.includes('ولیعصر'), false)
  assert.equal(sk.includes('MYSECRETCODE'), false)
})
