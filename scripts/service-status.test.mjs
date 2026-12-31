// آزمون واحد Phase 1: مشتق‌ات نمایشی وضعیت خدمات (بدون React، بدون شبکه)
// اجرا: node --test scripts/service-status.test.mjs  (باندل را runner می‌سازد)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  isCustomerAvailable,
  verificationLabelFa,
  commercialLabelFa,
  servicePrerequisites,
  paymentCheckoutAvailable,
  paymentCheckoutPrerequisites,
} from './.test-dist/serviceStatus.mjs'

const base = { mode: 'sandbox', enabled: false, commercialStatus: 'not_active', verificationStatus: 'unverified' }

test('customerAvailable فقط با هر چهار پیش‌شرط درست است', () => {
  assert.equal(isCustomerAvailable(base), false)
  assert.equal(isCustomerAvailable({ mode: 'live', enabled: true, commercialStatus: 'active', verificationStatus: 'live_verified' }), true)
})

test('جداسازی Sandbox/Live: تأیید Sandbox در محیط Live کافی نیست', () => {
  assert.equal(isCustomerAvailable({ mode: 'live', enabled: true, commercialStatus: 'active', verificationStatus: 'sandbox_verified' }), false)
  assert.equal(isCustomerAvailable({ mode: 'sandbox', enabled: true, commercialStatus: 'active', verificationStatus: 'live_verified' }), false)
})

test('سرویس غیرفعال یا تجاری غیرفعال هرگز در دسترس مشتری نیست', () => {
  const all = { mode: 'live', enabled: true, commercialStatus: 'active', verificationStatus: 'live_verified' }
  assert.equal(isCustomerAvailable({ ...all, enabled: false }), false)
  assert.equal(isCustomerAvailable({ ...all, commercialStatus: 'pending' }), false)
  assert.equal(isCustomerAvailable({ ...all, commercialStatus: 'suspended' }), false)
  assert.equal(isCustomerAvailable({ ...all, verificationStatus: 'config_checked' }), false)
})

test('برچسب تأیید، config_checked را اتصال واقعی نشان نمی‌دهد', () => {
  assert.match(verificationLabelFa('config_checked'), /تأیید نشده/)
  assert.match(verificationLabelFa('live_verified'), /Live/)
  assert.match(verificationLabelFa('sandbox_verified'), /Sandbox/)
  assert.equal(verificationLabelFa('unknown_value'), 'تأیید نشده')
})

test('برچسب تجاری برای چهار وضعیت شناخته‌شده درست است', () => {
  assert.equal(commercialLabelFa('active'), 'فعال تجاری')
  assert.equal(commercialLabelFa('pending'), 'در انتظار قرارداد/تأیید')
  assert.equal(commercialLabelFa('suspended'), 'تعلیق‌شده')
  assert.equal(commercialLabelFa('not_active'), 'غیرفعال تجاری')
})

test('پیش‌شرط‌ها دقیقاً همان چهار شرط server-side هستند', () => {
  const pre = servicePrerequisites(base)
  assert.equal(pre.length, 4)
  assert.deepEqual(pre.map((p) => p.ok), [false, false, false, false])
  const ready = servicePrerequisites({ mode: 'live', enabled: true, commercialStatus: 'active', verificationStatus: 'live_verified' })
  assert.deepEqual(ready.map((p) => p.ok), [true, true, true, true])
  assert.deepEqual(ready.map((p) => p.key), ['live_mode', 'enabled', 'commercial_active', 'live_verified'])
})

test('Phase 2: پرداخت فقط با هر شش پیش‌شرط (قرارداد، کلید، Live، فعال، تجاری، نمایش) در دسترس است', () => {
  const ready = { mode: 'live', enabled: true, commercialStatus: 'active', verificationStatus: 'unverified', customerVisible: true, contractVerified: true, configured: true }
  assert.equal(paymentCheckoutAvailable(ready), true) // نخستین تراکنش Live خودش مدرک تأیید عملیاتی است
  assert.equal(paymentCheckoutAvailable({ ...ready, contractVerified: false }), false)
  assert.equal(paymentCheckoutAvailable({ ...ready, configured: false }), false)
  assert.equal(paymentCheckoutAvailable({ ...ready, customerVisible: false }), false)
  assert.equal(paymentCheckoutAvailable({ ...ready, mode: 'sandbox' }), false)
  assert.equal(paymentCheckoutAvailable({ ...ready, commercialStatus: 'pending' }), false)
  const pre = paymentCheckoutPrerequisites(ready)
  assert.deepEqual(pre.map((p) => p.ok), [true, true, true, true, true, true])
})
