// آزمون واحد بازیابی عودت مالک (منطق کلاینت) — بدون React، بدون شبکه
// اجرا: node --test scripts/refund-recovery.test.mjs  (باندل را runner می‌سازد)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  REFUND_RECOVERABLE_STATUSES,
  RefundRecoveryRunner,
  buildRefundRecoverPayload,
  canViewRefundRecovery,
  extractErrorCode,
  isRecoverableRefundStatus,
  isTerminalRefundStatus,
  refundListScopeNoteFa,
  refundRecoveryErrorFa,
} from './.test-dist/refundRecovery.mjs'

const codedError = (code, message = 'سرور خطا داد') => {
  const e = new Error(message)
  e.code = code
  return e
}

test('قابلیت مشاهده فقط برای kind مالک است (نه admin/seller/customer)', () => {
  assert.equal(canViewRefundRecovery('owner'), true)
  assert.equal(canViewRefundRecovery('admin'), false)
  assert.equal(canViewRefundRecovery('seller'), false)
  assert.equal(canViewRefundRecovery('customer'), false)
  assert.equal(canViewRefundRecovery(''), false)
  assert.equal(canViewRefundRecovery('OWNER'), false)
})

test('فقط pending و reconciliation_required قابل بازیابی‌اند؛ نهایی‌ها هرگز', () => {
  assert.deepEqual([...REFUND_RECOVERABLE_STATUSES], ['pending', 'reconciliation_required'])
  assert.equal(isRecoverableRefundStatus('pending'), true)
  assert.equal(isRecoverableRefundStatus('reconciliation_required'), true)
  assert.equal(isRecoverableRefundStatus('processing'), false)
  assert.equal(isTerminalRefundStatus('succeeded'), true)
  assert.equal(isTerminalRefundStatus('failed'), true)
  assert.equal(isRecoverableRefundStatus('succeeded'), false)
  assert.equal(isRecoverableRefundStatus('failed'), false)
  assert.equal(isTerminalRefundStatus('pending'), false)
  assert.equal(isRecoverableRefundStatus('unknown_status'), false)
})

test('payload دقیقاً {refundId} با trim است و ورودی خالی رد می‌شود', () => {
  assert.deepEqual(buildRefundRecoverPayload('ref-123'), { refundId: 'ref-123' })
  assert.deepEqual(buildRefundRecoverPayload('  ref-123  '), { refundId: 'ref-123' })
  assert.deepEqual(Object.keys(buildRefundRecoverPayload('ref-123')), ['refundId'])
  assert.throws(() => buildRefundRecoverPayload(''), /معتبر نیست/)
  assert.throws(() => buildRefundRecoverPayload('   '), /معتبر نیست/)
})

test('REFUND_NOT_FOUND: پاسخ موفق بازیابی برگردانده می‌شود و refresh بعد از موفقیت اجرا می‌شود', async () => {
  const order = []
  const api = {
    refundRecover: async (refundId) => {
      order.push('api:' + refundId)
      // سرور پس از استعلام فقط‌خواندنی، REFUND_NOT_FOUND گرفته و ردیف را بازیابی کرده است
      return { ok: true, refundId, status: 'failed', recovered: true }
    },
  }
  const runner = new RefundRecoveryRunner()
  const result = await runner.recover(api, 'ref-ok', async () => { order.push('refresh') })
  assert.deepEqual(result, { ok: true, refundId: 'ref-ok', status: 'failed', recovered: true })
  assert.deepEqual(order, ['api:ref-ok', 'refresh'])
  assert.equal(runner.isRunning('ref-ok'), false)
})

test('جلوگیری از کلیک تکراری: دو فراخوانی هم‌زمان برای یک عودت فقط یک درخواست سرور می‌فرستد', async () => {
  let calls = 0
  let release
  const gate = new Promise((res) => { release = res })
  const api = {
    refundRecover: async (refundId) => {
      calls++
      await gate
      return { ok: true, refundId, status: 'failed', recovered: true }
    },
  }
  const runner = new RefundRecoveryRunner()
  let refreshes = 0
  const refresh = async () => { refreshes++ }
  const p1 = runner.recover(api, 'ref-dup', refresh)
  const p2 = runner.recover(api, 'ref-dup', refresh)
  assert.equal(p1, p2) // همان Promise در حال پرواز برگردانده می‌شود
  assert.equal(runner.isRunning('ref-dup'), true)
  release()
  const [r1, r2] = await Promise.all([p1, p2])
  assert.equal(calls, 1)
  assert.equal(refreshes, 1)
  assert.deepEqual(r1, r2)
  assert.equal(runner.isRunning('ref-dup'), false)
})

test('عودت‌های متفاوت مستقل اجرا می‌شوند (single-flight به ازای هر ردیف است)', async () => {
  const seen = []
  const api = {
    refundRecover: async (refundId) => {
      seen.push(refundId)
      return { ok: true, refundId, status: 'failed', recovered: true }
    },
  }
  const runner = new RefundRecoveryRunner()
  await Promise.all([
    runner.recover(api, 'ref-a', async () => {}),
    runner.recover(api, 'ref-b', async () => {}),
  ])
  assert.deepEqual(seen.sort(), ['ref-a', 'ref-b'])
})

for (const [code, needle] of [
  ['REFUND_EXISTS_AT_PROVIDER', /وجود دارد/],
  ['RECOVERY_TOO_EARLY', /۱۵ دقیقه/],
  ['RECOVERY_CONFLICT', /هم‌زمان تغییر/],
  ['REFUND_PERSIST_FAILED', /ناموفق بود/],
]) {
  test(`خطای ${code}: کد سرور حفظ می‌شود، موفقیت جعل نمی‌شود و تلاش مجدد ممکن است`, async () => {
    let calls = 0
    let failFirst = true
    const api = {
      refundRecover: async (refundId) => {
        calls++
        if (failFirst) { failFirst = false; throw codedError(code, 'پیام دقیق سرور') }
        return { ok: true, refundId, status: 'failed', recovered: true }
      },
    }
    const runner = new RefundRecoveryRunner()
    let refreshes = 0
    await assert.rejects(
      runner.recover(api, 'ref-err', async () => { refreshes++ }),
      (e) => {
        assert.equal(extractErrorCode(e), code)
        assert.equal(e.message, 'پیام دقیق سرور')
        return true
      },
    )
    assert.equal(refreshes, 1) // داده‌ها پس از خطا هم از سرور تازه خوانده می‌شوند
    assert.equal(runner.isRunning('ref-err'), false)
    // نگاشت متن فارسی مالک برای هر کد مشخص و متفاوت است
    const fa = refundRecoveryErrorFa(code, 'پیام دقیق سرور')
    assert.match(fa, needle)
    assert.notEqual(fa, 'پیام دقیق سرور')
    // تلاش مجدد پس از رفع خطا همان Runner را دوباره قابل استفاده می‌کند
    const ok = await runner.recover(api, 'ref-err', async () => {})
    assert.equal(ok.recovered, true)
    assert.equal(calls, 2)
  })
}

test('کد ناشناخته: متن دقیق سرور بدون تغییر به مالک نشان داده می‌شود', () => {
  assert.equal(refundRecoveryErrorFa('SOME_NEW_CODE', 'پیام دقیق سرور'), 'پیام دقیق سرور')
  assert.equal(refundRecoveryErrorFa(undefined, 'پیام دقیق سرور'), 'پیام دقیق سرور')
  assert.equal(extractErrorCode(new Error('x')), undefined)
  assert.equal(extractErrorCode(codedError('REFUND_NOT_FOUND')), 'REFUND_NOT_FOUND')
})

test('یادداشت دامنهٔ فهرست: نما فقط اخیرترین‌ها را نشان می‌دهد، نه همهٔ تاریخچه', () => {
  const note = refundListScopeNoteFa()
  assert.match(note, /جدیدترین ردیف‌های اخیرِ برگشتی از سرور/)
  assert.match(note, /لزوماً همهٔ ردیف‌های تاریخی/)
  assert.doesNotMatch(note, /همهٔ ردیف‌ها نشان داده می‌شوند/)
})

test('پاسخ تکراریِ ردیف نهایی (deduplicated) موفقیت بازیابی محسوب نمی‌شود', async () => {
  const api = {
    refundRecover: async (refundId) => ({ ok: true, refundId, status: 'succeeded', deduplicated: true, recovered: false }),
  }
  const runner = new RefundRecoveryRunner()
  const r = await runner.recover(api, 'ref-term', async () => {})
  assert.equal(r.deduplicated, true)
  assert.equal(r.recovered, false)
  assert.equal(r.status, 'succeeded')
})
