// Phase 2 — payment provider tests (DigiPay / SnappPay / TorobPay).
// All provider HTTP is mocked and explicitly labeled as mock: nothing here is
// a live provider verification. Run:
//   deno test --allow-env --allow-net supabase/tests/payment_providers_test.ts

import { assert, assertEquals, assertStringIncludes } from 'jsr:@std/assert'
import { DigiPayAdapter } from '../functions/admin-api/payments/digipay.ts'
import { SnappPayAdapter } from '../functions/admin-api/payments/snappay.ts'
import { TorobPayAdapter } from '../functions/admin-api/payments/torobpay.ts'
import type { FetchFn, ProviderConfig } from '../functions/admin-api/payments/types.ts'

const jsonRes = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

const digipayCfg = (over: Partial<ProviderConfig> = {}): ProviderConfig => ({
  providerKey: 'digipay', environment: 'live', baseUrl: 'https://digipay.invalid/api',
  callbackUrl: 'https://callback.invalid/pay?provider=digipay', storefrontUrl: 'https://store.invalid',
  contractConfirmedByOwner: false, ipWhitelistedByOwner: false,
  credentials: { DIGIPAY_USERNAME: 'u-test', DIGIPAY_PASSWORD: 'p-test', DIGIPAY_CLIENT_ID: 'cid-test', DIGIPAY_CLIENT_SECRET: 'cs-test' },
  ...over,
})
const cpgCfg = (providerKey: 'snappay' | 'torobpay', confirmed: boolean): ProviderConfig => ({
  providerKey, environment: 'sandbox', baseUrl: 'https://provider.invalid/',
  callbackUrl: 'https://callback.invalid/pay', storefrontUrl: 'https://store.invalid',
  contractConfirmedByOwner: confirmed, ipWhitelistedByOwner: confirmed,
  credentials: {
    SNAPPAY_CLIENT_ID: 'cid', SNAPPAY_CLIENT_SECRET: 'cs', SNAPPAY_USERNAME: 'u', SNAPPAY_PASSWORD: 'p',
    TOROBPAY_CLIENT_ID: 'cid', TOROBPAY_CLIENT_SECRET: 'cs', TOROBPAY_USERNAME: 'u', TOROBPAY_PASSWORD: 'p',
  },
})

Deno.test('mock DigiPay: parseCallback — empty GET is cancel_hint, FAILURE is failure_hint, wallet fields are success_hint', () => {
  const a = new DigiPayAdapter()
  assertEquals(a.parseCallback(new URLSearchParams()).outcome, 'cancel_hint')
  assertEquals(a.parseCallback(new URLSearchParams({ providerId: 'x', trackingCode: 't', result: 'FAILURE', type: '5' })).outcome, 'failure_hint')
  const wallet = a.parseCallback(new URLSearchParams({ providerId: 'x', trackingCode: 't', amount: '5113040' }))
  assertEquals(wallet.outcome, 'success_hint')
  assertEquals(wallet.callbackAmountRial, 5113040)
})

Deno.test('mock DigiPay: sandbox without endpoint is NOT_CONFIGURED (no invented UAT URL)', async () => {
  const a = new DigiPayAdapter(async () => { throw new Error('must not be called') })
  const r = await a.createPayment(digipayCfg({ environment: 'sandbox', baseUrl: '' }), {
    amountToman: 1000, merchantReference: 'yh-test', cellNumberFa: '09120000000', callbackUrl: 'https://cb.invalid/x',
  })
  assertEquals(r.ok, false)
  if (!r.ok) assertStringIncludes(r.message, 'ENDPOINT_SANDBOX_URL')
})

Deno.test('mock DigiPay: ticket creation sends Rial and buyer-switch-safe payload; verify amount mismatch fails closed', async () => {
  const calls: Array<{ url: string; body: string }> = []
  const mockFetch: FetchFn = (input, init) => {
    const url = String(input)
    const body = init?.body ? String(init.body) : ''
    calls.push({ url, body })
    if (url.includes('/oauth/token')) return Promise.resolve(jsonRes({ access_token: 'tok', expires_in: 3600 }))
    if (url.includes('/tickets/business')) return Promise.resolve(jsonRes({ result: { status: 0 }, ticket: 't-1', redirectUrl: 'https://pay.invalid/r' }))
    if (url.includes('/purchases/verify')) {
      const parsed = JSON.parse(body) as Record<string, unknown>
      return Promise.resolve(jsonRes({ result: { status: 0 }, trackingCode: parsed.trackingCode, providerId: parsed.providerId, amount: 999, rrn: 'rrn-1' }))
    }
    return Promise.resolve(jsonRes({}, 404))
  }
  const a = new DigiPayAdapter(mockFetch)
  const created = await a.createPayment(digipayCfg(), {
    amountToman: 250000, merchantReference: 'yh-YHJ-1', cellNumberFa: '09120000000', callbackUrl: 'https://cb.invalid/x',
    items: [{ code: 'p1', title: 'محصول', qty: 2, unitPriceToman: 125000 }],
  })
  assertEquals(created.ok, true)
  const ticketBody = JSON.parse(calls.find((c) => c.url.includes('/tickets/business'))!.body) as Record<string, unknown>
  assertEquals(ticketBody.amount, 2500000) // Toman 250000 -> Rial 2500000 exactly
  assertEquals(ticketBody.providerId, 'yh-YHJ-1')

  const verified = await a.verifyPayment(digipayCfg(), {
    merchantReference: 'yh-YHJ-1', providerTransactionId: 'trk-1', providerPaymentToken: null, purchaseType: '11', expectedAmountRial: 2500000,
  })
  assertEquals(verified.ok, false)
  if (!verified.ok) { assertEquals(verified.code, 'AMOUNT_MISMATCH'); assertEquals(verified.uncertain, true) }
})

Deno.test('mock DigiPay: refund type for CREDIT-CARD purchase maps to official Debit type 0', async () => {
  const urls: string[] = []
  const mockFetch: FetchFn = (input) => {
    const url = String(input)
    urls.push(url)
    if (url.includes('/oauth/token')) return Promise.resolve(jsonRes({ access_token: 'tok', expires_in: 3600 }))
    if (url.includes('/refunds?')) return Promise.resolve(jsonRes({ result: { status: 0 }, trackingCode: 'rf-1' }))
    return Promise.resolve(jsonRes({}, 404))
  }
  const a = new DigiPayAdapter(mockFetch)
  const r = await a.refundPayment(digipayCfg(), {
    refundReference: 'rf-1', amountRial: 1000, fullAmountRial: 1000, merchantReference: 'yh-1', providerTransactionId: 'trk-1', providerPaymentToken: null, purchaseType: '24',
  })
  assertEquals(r.ok, true)
  assert(urls.some((u) => u.includes('/refunds?type=0')), urls.join(' | '))
})

Deno.test('mock SnappPay/TorobPay: BLOCKED gate — no provider call without owner contract confirmation', async () => {
  let called = 0
  const neverFetch: FetchFn = () => { called++; return Promise.reject(new Error('must not be called')) }
  const snappay = new SnappPayAdapter(neverFetch)
  const r1 = await snappay.createPayment(cpgCfg('snappay', false), {
    amountToman: 1000, merchantReference: 'yh-1', cellNumberFa: '09120000000', callbackUrl: 'https://cb.invalid/x', items: [{ code: 'p', title: 'x', qty: 1, unitPriceToman: 1000 }],
  })
  assertEquals(r1.ok, false)
  if (!r1.ok) assertEquals(r1.code, 'BLOCKED_PENDING_OFFICIAL_SPEC')

  const torobpay = new TorobPayAdapter(neverFetch)
  const r2 = await torobpay.verifyPayment(cpgCfg('torobpay', false), {
    merchantReference: 'yh-1', providerTransactionId: null, providerPaymentToken: 'tok', purchaseType: null, expectedAmountRial: 1000,
  })
  assertEquals(r2.ok, false)
  if (!r2.ok) assertEquals(r2.code, 'BLOCKED_PENDING_OFFICIAL_SPEC')
  assertEquals(called, 0)
  assertEquals(snappay.getCapabilities().contractStatus, 'blocked')
  assertEquals(torobpay.getCapabilities().contractStatus, 'blocked')
  assertEquals(new DigiPayAdapter().getCapabilities().contractStatus, 'verified')
})

Deno.test('mock SnappPay (confirmed): eligibility + token mock flow uses Rial and cart rule', async () => {
  const bodies: Array<Record<string, unknown>> = []
  const mockFetch: FetchFn = (input, init) => {
    const url = String(input)
    if (url.includes('/oauth/token')) return Promise.resolve(jsonRes({ access_token: 'tok', expires_in: 3600 }))
    if (url.includes('/eligible')) return Promise.resolve(jsonRes({ successful: true, response: { eligible: true, title_message: 'اسنپ‌پی', description: '۴ قسط' } }))
    if (url.includes('/payment/v1/token')) {
      bodies.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>)
      return Promise.resolve(jsonRes({ successful: true, response: { paymentToken: 'pt-1', paymentPageUrl: 'https://pay.invalid/s' } }))
    }
    return Promise.resolve(jsonRes({}, 404))
  }
  const a = new SnappPayAdapter(mockFetch)
  const cfg = cpgCfg('snappay', true)
  const el = await a.checkEligibility(cfg, 2500000)
  assertEquals(el.ok && el.data.eligible, true)
  const created = await a.createPayment(cfg, {
    amountToman: 250000, merchantReference: 'yh-YHJ-9', cellNumberFa: '09120000000', callbackUrl: 'https://cb.invalid/x',
    discountToman: 10000, items: [{ code: 'p1', title: 'محصول', qty: 2, unitPriceToman: 100000 }],
  })
  assertEquals(created.ok, true)
  // amount = cartTotal(2600000) - discount(100000) ; items 2000000 + shipping 600000
  assertEquals(bodies[0].amount, 2500000)
  assertEquals(bodies[0].discountAmount, 100000)
})

// ───────────────────────── handler integration (mocked PostgREST + provider) ─────────────────────────
type Row = Record<string, unknown>
const stub = {
  secrets: {} as Record<string, string>,
  serviceRows: [] as Row[],
  orders: [] as Row[],
  txs: [] as Row[],
  events: [] as Row[],
  refunds: [] as Row[],
  audit: [] as Row[],
  providerCalls: [] as string[],
  finalizeCalls: 0,
  verifyMode: 'ok' as 'ok' | 'fail' | 'amount_mismatch',
  ticketNetworkError: false,
  refundNetworkError: false,
  refundInquiryStatus: 0,
  txInsertDelayMs: 0,
  ticketDelayMs: 0,
  refundDelayMs: 0,
  refundReadDelayMs: 0,
  refundReserveDelayMs: 0,
  cancelNetworkError: false,
  blockNextPaymentRequestTransition: false,
  txPatchCount: 0,
  failTxPatchAt: 0,
  refundInsertDelayMs: 0,
  cancelDelayMs: 0,
  ticketEntered: false,
  ticketSeq: 0,
  failRefundPatchCount: 0,
  refundDefiniteError: false,
  delayNextClaimMs: 0,
  failParentRestoreCount: 0,
  refundInquiryNotFound: false,
}
const resetAll = () => {
  stub.secrets = {}
  stub.serviceRows = []
  stub.orders = []
  stub.txs = []
  stub.events = []
  stub.refunds = []
  stub.audit = []
  stub.providerCalls = []
  stub.finalizeCalls = 0
  stub.verifyMode = 'ok'
  stub.ticketNetworkError = false
  stub.refundNetworkError = false
  stub.refundInquiryStatus = 0
  stub.txInsertDelayMs = 0
  stub.ticketDelayMs = 0
  stub.refundDelayMs = 0
  stub.refundReadDelayMs = 0
  stub.refundReserveDelayMs = 0
  stub.cancelNetworkError = false
  stub.blockNextPaymentRequestTransition = false
  stub.txPatchCount = 0
  stub.failTxPatchAt = 0
  stub.refundInsertDelayMs = 0
  stub.cancelDelayMs = 0
  stub.ticketEntered = false
  stub.ticketSeq = 0
  stub.failRefundPatchCount = 0
  stub.refundDefiniteError = false
  stub.delayNextClaimMs = 0
  stub.failParentRestoreCount = 0
  stub.refundInquiryNotFound = false
}

const PROFILES: Record<string, { authId: string; row: Row }> = {
  'tok-p1': { authId: 'auth-p1', row: { id: 'prof-p1', auth_user_id: 'auth-p1', phone: '09121234567', name: 'مشتری', first_name: 'مشتری', last_name: 'تست', email: 'c@example.invalid', role: 'customer', wallet_balance: 0, is_blocked: false, data: {} } },
  'tok-p2': { authId: 'auth-p2', row: { id: 'prof-p2', auth_user_id: 'auth-p2', phone: '09122222222', name: 'مشتری۲', first_name: 'مشتری۲', last_name: 'تست', email: 'c2@example.invalid', role: 'customer', wallet_balance: 0, is_blocked: false, data: {} } },
  'tok-owner1': { authId: 'auth-o1', row: { id: 'prof-o1', auth_user_id: 'auth-o1', phone: '09120000000', name: 'مالک', first_name: 'مالک', last_name: 'تست', email: 'o@example.invalid', role: 'owner', wallet_balance: 0, is_blocked: false, data: {} } },
  'tok-admin1': { authId: 'auth-a1', row: { id: 'prof-a1', auth_user_id: 'auth-a1', phone: '09127777777', name: 'ادمین', first_name: 'ادمین', last_name: 'تست', email: 'a@example.invalid', role: 'admin', wallet_balance: 0, is_blocked: false, data: {} } },
}

function eqVal(qs: URLSearchParams, key: string): string | null {
  const raw = qs.get(key)
  if (!raw) return null
  const m = raw.match(/^eq\.(.*)$/)
  return m ? decodeURIComponent(m[1]) : null
}
function inVal(qs: URLSearchParams, key: string): string[] | null {
  const raw = qs.get(key)
  if (!raw) return null
  const m = raw.match(/^in\.\((.*)\)$/)
  return m ? m[1].split(',') : null
}
function applyTxFilters(rows: Row[], qs: URLSearchParams): Row[] {
  let out = rows
  for (const k of ['id', 'idempotency_key', 'user_id', 'order_id', 'provider_key', 'merchant_reference', 'environment', 'failure_code']) {
    const v = eqVal(qs, k)
    if (v !== null) out = out.filter((r) => String(r[k] ?? '') === v)
  }
  const st = eqVal(qs, 'status')
  if (st !== null) out = out.filter((r) => r.status === st)
  const stIn = inVal(qs, 'status')
  if (stIn) out = out.filter((r) => stIn.includes(String(r.status)))
  return out
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
const myFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const url = String(input)
  const u = new URL(url)
  const path = u.pathname
  const qs = u.searchParams
  const method = (init?.method ?? 'GET').toUpperCase()
  const bodyText = init?.body ? String(init.body) : ''
  const body = (() => { try { return JSON.parse(bodyText || '{}') as Row } catch { return {} } })()

  // --- provider hosts (mock) ---
  if (u.hostname === 'digipay.invalid') {
    stub.providerCalls.push(method + ' ' + path)
    if (path.includes('/oauth/token')) return Promise.resolve(jsonRes({ access_token: 'tok', expires_in: 3600 }))
    if (path.includes('/tickets/business')) {
      stub.ticketEntered = true
      const ticketSeq = ++stub.ticketSeq
      if (stub.ticketDelayMs > 0) await sleep(stub.ticketDelayMs)
      if (stub.ticketNetworkError) throw new Error('simulated network failure')
      const b = body as Record<string, unknown>
      if (b.amount !== 2500000) return Promise.resolve(jsonRes({ result: { status: 1054 } }, 422))
      return Promise.resolve(jsonRes({ result: { status: 0 }, ticket: `ticket-${ticketSeq}`, redirectUrl: 'https://pay.invalid/redirect' }))
    }
    if (path.includes('/purchases/verify')) {
      const b = body as Record<string, unknown>
      if (stub.verifyMode === 'fail') return Promise.resolve(jsonRes({ result: { status: 9010 } }, 422))
      const amount = stub.verifyMode === 'amount_mismatch' ? 2000000 : 2500000
      return Promise.resolve(jsonRes({ result: { status: 0 }, trackingCode: b.trackingCode, providerId: b.providerId, amount, rrn: 'rrn-1' }))
    }
    if (path.endsWith('/refunds') && method === 'POST') { if (stub.refundDelayMs > 0) await sleep(stub.refundDelayMs); if (stub.refundNetworkError) throw new Error('simulated network failure'); if (stub.refundDefiniteError) return Promise.resolve(jsonRes({ result: { status: 9010 } }, 422)); return Promise.resolve(jsonRes({ result: { status: 0 }, trackingCode: 'rf-track-1' })) }
    if (path.includes('/refunds/') && method === 'GET') { if (stub.refundInquiryNotFound) return Promise.resolve(jsonRes({ result: { status: 1121 } })); return Promise.resolve(jsonRes({ result: { status: 0 }, status: stub.refundInquiryStatus, trackingCode: 'rf-track-1', providerId: 'rf-x' })) }
    return Promise.resolve(jsonRes({}, 404))
  }
  if (u.hostname === 'snappay.invalid' || u.hostname === 'torobpay.invalid') {
    stub.providerCalls.push(method + ' ' + path)
    if (path.includes('/oauth/token')) return Promise.resolve(jsonRes({ access_token: 'tok', expires_in: 3600 }))
    if (path.includes('/payment/v1/cancel')) { if (stub.cancelDelayMs > 0) await sleep(stub.cancelDelayMs); if (stub.cancelNetworkError) throw new Error('simulated network failure'); return Promise.resolve(jsonRes({ successful: true, response: { transactionId: 'sn-tx-1' } })) }
    return Promise.resolve(jsonRes({}, 404))
  }

  // --- auth ---
  if (path === '/auth/v1/user') {
    const auth = (init?.headers as Record<string, string> | undefined)?.Authorization ?? ''
    const tok = auth.replace(/^Bearer\s+/i, '')
    const p = PROFILES[tok]
    if (!p) return Promise.resolve(jsonRes({ message: 'invalid token' }, 401))
    return Promise.resolve(jsonRes({ id: p.authId, phone: '+98' + String(p.row.phone).slice(1) }))
  }
  if (path === '/rest/v1/yehja_users' && method === 'GET') {
    const authId = (qs.get('auth_user_id') ?? '').replace(/^eq\./, '')
    return Promise.resolve(jsonRes(Object.values(PROFILES).map((p) => p.row).filter((r) => r.auth_user_id === authId)))
  }
  if (path === '/rest/v1/yehja_user_permissions') return Promise.resolve(jsonRes([]))
  if (path === '/rest/v1/yehja_secrets' && method === 'GET') {
    const k = eqVal(qs, 'key')
    const all = Object.entries(stub.secrets).map(([key, value]) => ({ key, value }))
    return Promise.resolve(jsonRes(k ? all.filter((r) => r.key === k) : all))
  }
  if (path === '/rest/v1/yehja_service_configs') {
    if (method === 'GET') return Promise.resolve(jsonRes(stub.serviceRows.map((r) => ({ ...r }))))
    if (method === 'POST') {
      const idx = stub.serviceRows.findIndex((r) => r.provider_id === body.provider_id)
      if (idx >= 0) stub.serviceRows[idx] = { ...stub.serviceRows[idx], ...body }
      else stub.serviceRows.push({ ...body })
      return Promise.resolve(jsonRes([{ ...stub.serviceRows[idx >= 0 ? idx : stub.serviceRows.length - 1] }], 201))
    }
    return Promise.resolve(jsonRes([], 200))
  }
  if (path === '/rest/v1/yehja_orders' && method === 'GET') {
    let out = stub.orders
    const uid = eqVal(qs, 'user_id'); const oid = eqVal(qs, 'id')
    if (uid) out = out.filter((r) => r.user_id === uid)
    if (oid) out = out.filter((r) => r.id === oid)
    return Promise.resolve(jsonRes(out.map((r) => ({ ...r }))))
  }
  if (path === '/rest/v1/yehja_payment_transactions') {
    if (method === 'GET') return Promise.resolve(jsonRes(applyTxFilters(stub.txs, qs).map((r) => ({ ...r }))))
    if (method === 'POST') {
      if (stub.txInsertDelayMs > 0) await sleep(stub.txInsertDelayMs)
      if (stub.txs.some((r) => r.idempotency_key === body.idempotency_key)) return Promise.resolve(jsonRes({ code: '23505', message: 'duplicate key value violates unique constraint "yehja_payment_transactions_idempotency_key_key"' }, 409))
      if (stub.txs.some((r) => r.provider_key === body.provider_key && r.merchant_reference === body.merchant_reference)) return Promise.resolve(jsonRes({ code: '23505', message: 'duplicate key value violates unique constraint "yehja_payment_tx_merchant_ref_unique"' }, 409))
      // Mirror of the migration partial unique indexes (N-1). The real SQL is
      // verified separately against a disposable PostgreSQL in the mission gate.
      const RESERVED_ON_INSERT = ['created', 'eligibility_pending', 'eligibility_approved', 'payment_requested', 'redirect_pending', 'callback_received', 'verification_pending', 'verified', 'cancel_pending', 'settlement_pending', 'refund_pending']
      const reservationClash = stub.txs.some((r) => r.order_id === body.order_id && r.provider_key === body.provider_key && (RESERVED_ON_INSERT.includes(String(r.status)) || (r.status === 'reconciliation_required' && String(r.failure_code ?? '').includes('UNCERTAIN'))))
      if (reservationClash) return Promise.resolve(jsonRes({ code: '23505', message: 'duplicate key value violates unique constraint "yehja_payment_tx_order_provider_active_unique"' }, 409))
      const row = { redirect_url: null, purchase_type: null, provider_transaction_id: null, provider_payment_token: null, provider_reference: null, callback_received_at: null, verified_at: null, settled_at: null, failure_code: null, safe_failure_message: null, lease_token: null, lease_expires_at: null, provider_call_intent_token: null, provider_call_intended_at: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...body }
      stub.txs.push(row as Row)
      return Promise.resolve(jsonRes([{ ...row }], 201))
    }
    if (method === 'PATCH') {
      stub.txPatchCount++
      if (stub.failTxPatchAt > 0 && stub.txPatchCount === stub.failTxPatchAt) return Promise.resolve(jsonRes({ code: '500', message: 'simulated PATCH persistence failure' }, 500))
      const id = eqVal(qs, 'id') ?? ''
      const row = stub.txs.find((r) => r.id === id)
      if (row) Object.assign(row, body)
      return Promise.resolve(jsonRes([], 200))
    }
  }
  if (path === '/rest/v1/yehja_payment_events') {
    if (method === 'POST') {
      if (stub.events.some((e) => e.transaction_id === body.transaction_id && e.event_type === body.event_type && e.payload_hash === body.payload_hash)) return Promise.resolve(jsonRes({ code: '23505' }, 409))
      stub.events.push({ ...body })
      return Promise.resolve(jsonRes([], 201))
    }
    if (method === 'PATCH') {
      const txid = eqVal(qs, 'transaction_id'); const et = eqVal(qs, 'event_type'); const ph = eqVal(qs, 'payload_hash')
      for (const e of stub.events) if (e.transaction_id === txid && e.event_type === et && e.payload_hash === ph) Object.assign(e, body)
      return Promise.resolve(jsonRes([], 200))
    }
  }
  if (path === '/rest/v1/yehja_payment_refunds') {
    if (method === 'GET') {
      let out = stub.refunds
      const idem = eqVal(qs, 'idempotency_key'); const txid = eqVal(qs, 'transaction_id'); const id = eqVal(qs, 'id')
      if (idem) out = out.filter((r) => r.idempotency_key === idem)
      if (txid) out = out.filter((r) => r.transaction_id === txid)
      if (id) out = out.filter((r) => r.id === id)
      const snapshot = out.map((r) => ({ ...r }))
      if (stub.refundReadDelayMs > 0) await sleep(stub.refundReadDelayMs)
      return Promise.resolve(jsonRes(snapshot))
    }
    if (method === 'POST') {
      if (stub.refundInsertDelayMs > 0) await sleep(stub.refundInsertDelayMs)
      if (stub.refunds.some((r) => r.idempotency_key === body.idempotency_key)) return Promise.resolve(jsonRes({ code: '23505' }, 409))
      const row = { provider_reference: null, safe_failure_message: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...body }
      stub.refunds.push(row as Row)
      return Promise.resolve(jsonRes([{ ...row }], 201))
    }
    if (method === 'PATCH') {
      if (stub.failRefundPatchCount > 0) { stub.failRefundPatchCount--; return Promise.resolve(jsonRes({ code: '500', message: 'simulated refund PATCH failure' }, 500)) }
      const id = eqVal(qs, 'id') ?? ''
      const row = stub.refunds.find((r) => r.id === id)
      const statusFilter = eqVal(qs, 'status')
      const patHeaders = (init?.headers ?? {}) as Record<string, string>
      const wantRepresentation = String(patHeaders.Prefer ?? patHeaders.prefer ?? '').includes('representation')
      if (row && statusFilter !== null && String(row.status) !== statusFilter) return Promise.resolve(jsonRes([], 200))
      if (row) Object.assign(row, body)
      return Promise.resolve(jsonRes(row && wantRepresentation ? [{ ...row }] : [], 200))
    }
  }
  if (path === '/rest/v1/rpc/yehja_payment_record_call_intent' && method === 'POST') {
    const tx = stub.txs.find((r) => r.id === body.p_transaction_id)
    if (!tx) return Promise.resolve(jsonRes({ code: 'P0033' }, 404))
    const token = String(body.p_claim_token ?? '')
    const expiresMs = tx.lease_expires_at ? Date.parse(String(tx.lease_expires_at)) : NaN
    if (tx.status !== 'payment_requested' || !tx.lease_token || String(tx.lease_token) !== token || !Number.isFinite(expiresMs) || expiresMs <= Date.now()) return Promise.resolve(jsonRes({ code: 'P0037' }, 409))
    if (tx.provider_call_intent_token && String(tx.provider_call_intent_token) !== token) return Promise.resolve(jsonRes({ code: 'P0038' }, 409))
    if (!tx.provider_call_intent_token) { tx.provider_call_intent_token = token; tx.provider_call_intended_at = new Date().toISOString() }
    tx.updated_at = new Date().toISOString()
    return Promise.resolve(jsonRes({ transaction_id: tx.id, status: tx.status, intent_recorded: true }))
  }
  if (path === '/rest/v1/rpc/yehja_payment_claim_creation' && method === 'POST') {
    const tx = stub.txs.find((r) => r.id === body.p_transaction_id)
    if (!tx) return Promise.resolve(jsonRes({ code: 'P0033' }, 404))
    if (body.p_new_status === 'payment_requested' && stub.blockNextPaymentRequestTransition) { stub.blockNextPaymentRequestTransition = false; return Promise.resolve(jsonRes({ code: 'P0032' }, 409)) }
    const expected = (body.p_expected_statuses as string[]) ?? []
    if (!expected.includes(String(tx.status))) return Promise.resolve(jsonRes({ code: 'P0032' }, 409))
    const token = String(body.p_claim_token ?? '')
    const expiresMs = tx.lease_expires_at ? Date.parse(String(tx.lease_expires_at)) : NaN
    if (tx.lease_token && String(tx.lease_token) !== token && Number.isFinite(expiresMs) && expiresMs > Date.now()) return Promise.resolve(jsonRes({ code: 'P0036' }, 409))
    if (tx.provider_call_intent_token && String(tx.provider_call_intent_token) !== token) {
      tx.status = 'reconciliation_required'; tx.failure_code = 'PAYMENT_CREATE_UNCERTAIN'; tx.safe_failure_message = 'نتیجهٔ ساخت پرداخت نزد ارائه‌دهنده نامشخص است؛ پرداخت تکراری ساخته نشد.'
      tx.lease_token = null; tx.lease_expires_at = null; tx.provider_call_intent_token = null; tx.provider_call_intended_at = null; tx.updated_at = new Date().toISOString()
      return Promise.resolve(jsonRes({ transaction_id: tx.id, status: 'reconciliation_required', ambiguous: true }))
    }
    tx.status = body.p_new_status
    tx.lease_token = token
    tx.lease_expires_at = new Date(Date.now() + Number(body.p_lease_seconds ?? 120) * 1000).toISOString()
    tx.updated_at = new Date().toISOString()
    if (stub.delayNextClaimMs > 0) { const d = stub.delayNextClaimMs; stub.delayNextClaimMs = 0; await sleep(d) }
    return Promise.resolve(jsonRes({ transaction_id: tx.id, status: tx.status, lease_token: token, lease_expires_at: tx.lease_expires_at }))
  }
  if (path === '/rest/v1/rpc/yehja_payment_set_status_with_lease' && method === 'POST') {
    const tx = stub.txs.find((r) => r.id === body.p_transaction_id)
    if (!tx) return Promise.resolve(jsonRes({ code: 'P0033' }, 404))
    const expected = (body.p_expected_statuses as string[]) ?? []
    if (!expected.includes(String(tx.status))) return Promise.resolve(jsonRes({ code: 'P0032' }, 409))
    const token = String(body.p_claim_token ?? '')
    const expiresMs = tx.lease_expires_at ? Date.parse(String(tx.lease_expires_at)) : NaN
    if (!tx.lease_token || String(tx.lease_token) !== token || !Number.isFinite(expiresMs) || expiresMs <= Date.now()) return Promise.resolve(jsonRes({ code: 'P0037' }, 409))
    tx.status = body.p_new_status
    if (body.p_new_status === 'verified') tx.verified_at = new Date().toISOString()
    if (body.p_new_status === 'settled') tx.settled_at = new Date().toISOString()
    if (['failed', 'reconciliation_required', 'cancelled'].includes(String(body.p_new_status))) {
      tx.failure_code = body.p_failure_code ?? null
      tx.safe_failure_message = body.p_safe_message ?? null
    }
    if (['redirect_pending', 'failed', 'reconciliation_required', 'cancelled'].includes(String(body.p_new_status))) { tx.lease_token = null; tx.lease_expires_at = null; tx.provider_call_intent_token = null; tx.provider_call_intended_at = null }
    tx.updated_at = new Date().toISOString()
    return Promise.resolve(jsonRes({ transaction_id: tx.id, status: tx.status }))
  }
  if (path === '/rest/v1/rpc/yehja_payment_persist_ticket' && method === 'POST') {
    const tx = stub.txs.find((r) => r.id === body.p_transaction_id)
    if (!tx) return Promise.resolve(jsonRes({ code: 'P0033' }, 404))
    const token = String(body.p_claim_token ?? '')
    const expiresMs = tx.lease_expires_at ? Date.parse(String(tx.lease_expires_at)) : NaN
    if (tx.status !== 'payment_requested' || !tx.lease_token || String(tx.lease_token) !== token || !Number.isFinite(expiresMs) || expiresMs <= Date.now()) return Promise.resolve(jsonRes({ code: 'P0037' }, 409))
    tx.provider_payment_token = body.p_provider_payment_token
    tx.provider_transaction_id = body.p_provider_transaction_id
    tx.redirect_url = body.p_redirect_url
    tx.provider_call_intent_token = null; tx.provider_call_intended_at = null
    tx.updated_at = new Date().toISOString()
    return Promise.resolve(jsonRes({ transaction_id: tx.id, status: tx.status }))
  }
  if (path === '/rest/v1/rpc/yehja_payment_set_status' && method === 'POST') {
    const tx = stub.txs.find((r) => r.id === body.p_transaction_id)
    if (!tx) return Promise.resolve(jsonRes({ code: 'P0033' }, 404))
    if (body.p_new_status === 'refund_pending' && stub.refundReserveDelayMs > 0) await sleep(stub.refundReserveDelayMs)
    if (stub.failParentRestoreCount > 0 && body.p_new_status !== 'refund_pending' && ((body.p_expected_statuses as string[]) ?? []).includes('refund_pending')) { stub.failParentRestoreCount--; return Promise.resolve(jsonRes({ code: '500', message: 'simulated parent restore failure' }, 500)) }
    if (body.p_new_status === 'payment_requested' && stub.blockNextPaymentRequestTransition) { stub.blockNextPaymentRequestTransition = false; return Promise.resolve(jsonRes({ code: 'P0032' }, 409)) }
    const expected = (body.p_expected_statuses as string[]) ?? []
    if (!expected.includes(String(tx.status))) return Promise.resolve(jsonRes({ code: 'P0032' }, 409))
    tx.status = body.p_new_status
    if (body.p_new_status === 'verified') tx.verified_at = new Date().toISOString()
    if (body.p_new_status === 'settled') tx.settled_at = new Date().toISOString()
    if (['failed', 'reconciliation_required', 'cancelled'].includes(String(body.p_new_status))) {
      tx.failure_code = body.p_failure_code ?? null
      tx.safe_failure_message = body.p_safe_message ?? null
    }
    tx.updated_at = new Date().toISOString()
    return Promise.resolve(jsonRes({ transaction_id: tx.id, status: tx.status }))
  }
  if (path === '/rest/v1/rpc/yehja_payment_finalize_order' && method === 'POST') {
    const order = stub.orders.find((r) => r.id === body.p_order_id)
    if (!order) return Promise.resolve(jsonRes({ code: 'P0030' }, 404))
    const txRow = stub.txs.find((r) => r.id === body.p_transaction_id)
    if (!txRow) return Promise.resolve(jsonRes({ code: 'P0033' }, 404))
    if (txRow.order_id !== body.p_order_id || txRow.provider_key !== body.p_provider_key) return Promise.resolve(jsonRes({ code: 'P0034' }, 409))
    if (!['verified', 'settlement_pending', 'settled'].includes(String(txRow.status))) return Promise.resolve(jsonRes({ code: 'P0035' }, 409))
    if (order.payment_status === 'paid') return Promise.resolve(jsonRes({ finalized: false, already: true, order_id: order.id }))
    stub.finalizeCalls++
    order.payment_status = 'paid'
    order.payment_provider = body.p_provider_key
    if (order.status === 'pending') order.status = 'paid'
    return Promise.resolve(jsonRes({ finalized: true, already: false, order_id: order.id }))
  }
  if (path === '/rest/v1/yehja_audit_logs') { stub.audit.push(body); return Promise.resolve(jsonRes([{ id: 'aud-1' }], 201)) }
  if (path === '/rest/v1/yehja_security_events') return Promise.resolve(jsonRes([{ id: 'sec-1' }], 201))
  return Promise.resolve(jsonRes({ message: 'stub: unhandled ' + method + ' ' + path }, 500))
}

Deno.env.set('YEHJA_DISABLE_SECRET_CACHE', '1')
Deno.env.set('SUPABASE_URL', 'https://stub.invalid')
Deno.env.set('SUPABASE_ANON_KEY', 'stub-anon')
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'stub-service')
Deno.env.set('OWNER_PHONE', '09120000000')

const { handler } = await import('../functions/admin-api/index.ts')
const ORIGINAL_FETCH = globalThis.fetch
let inFlightCalls = 0
const call = async (action: string, opts: { method?: string; tok?: string | null; body?: unknown; query?: string } = {}) => {
  const method = opts.method ?? 'GET'
  const headers: Record<string, string> = {}
  if (opts.tok) headers['Authorization'] = 'Bearer ' + opts.tok
  if (opts.body !== undefined) headers['content-type'] = 'application/json'
  globalThis.fetch = myFetch
  inFlightCalls++
  try {
    const res = await handler(new Request('https://stub.invalid/functions/v1/admin-api?action=' + action + (opts.query ?? ''), {
      method, headers, body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    }))
    const text = await res.text()
    let json: unknown = null
    try { json = JSON.parse(text) } catch { /* redirect */ }
    return { status: res.status, json: json as Record<string, unknown> | null, location: res.headers.get('location') }
  } finally {
    inFlightCalls--
    if (inFlightCalls <= 0) { inFlightCalls = 0; globalThis.fetch = ORIGINAL_FETCH }
  }
}
const callback = async (params: Record<string, string>) => {
  globalThis.fetch = myFetch
  inFlightCalls++
  try {
    const res = await handler(new Request('https://stub.invalid/functions/v1/admin-api?action=payment_callback', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(params).toString(),
    }))
    await res.text().catch(() => '')
    return { status: res.status, location: res.headers.get('location') }
  } finally {
    inFlightCalls--
    if (inFlightCalls <= 0) { inFlightCalls = 0; globalThis.fetch = ORIGINAL_FETCH }
  }
}

const refOf = (i = 0) => String(stub.txs[i].merchant_reference)

function seedDigipayLive() {
  stub.secrets = { DIGIPAY_USERNAME: 'u', DIGIPAY_PASSWORD: 'p', DIGIPAY_CLIENT_ID: 'cid', DIGIPAY_CLIENT_SECRET: 'cs' }
  stub.serviceRows = [{
    provider_id: 'digipay', kind: 'installment', mode: 'live', enabled: true,
    commercial_status: 'active', verification_status: 'config_checked', verification_mode: null,
    last_verified_at: null, last_verification_result: null, last_error_summary: null,
    config_data: { endpoint: 'https://digipay.invalid/api', callbackUrl: 'https://callback.invalid/pay', storefrontUrl: 'https://store.invalid' },
    customer_visible: true, contract_status: 'verified', contract_confirmed_at: null, ip_whitelisted: false,
    updated_by: null, created_at: '', updated_at: '',
  }]
  stub.orders = [{
    id: 'ord-1', user_id: 'prof-p1', order_number: 'YHJ-1001', total_amount: 250000,
    status: 'pending', payment_status: 'pending', payment_provider: null,
    data: {
      items: [{ id: 'p1', title: 'محصول تست', qty: 2, unitPrice: 100000 }],
      subtotal: 200000, shippingCost: 50000, discount: 0, addressLine: 'تهران، خیابان تست، پلاک ۱',
      createdAt: 1700000000000,
    },
  }]
}

Deno.test('mock integration: payment_create does NOT mark order paid; callback+verify marks paid exactly once; duplicate callback is a no-op', async () => {
  resetAll()
  seedDigipayLive()
  const created = await call('payment_create', {
    tok: 'tok-p1', method: 'POST',
    body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-0001-aaaa' },
  })
  assertEquals(created.status, 200)
  assertEquals((created.json as Record<string, unknown>)?.redirectUrl, 'https://pay.invalid/redirect')
  assertEquals(stub.orders[0].payment_status, 'pending') // redirect/ticket is NOT payment
  assertEquals(stub.txs.length, 1)
  assertEquals(stub.txs[0].status, 'redirect_pending')
  assertEquals(stub.txs[0].amount, 250000)
  assertEquals(stub.txs[0].provider_amount, 2500000)

  const dupCreate = await call('payment_create', {
    tok: 'tok-p1', method: 'POST',
    body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-0001-aaaa' },
  })
  assertEquals((dupCreate.json as Record<string, unknown>)?.deduplicated, true)
  assertEquals(stub.txs.length, 1) // no second payment request

  const cbParams = { provider: 'digipay', providerId: refOf(), trackingCode: 'trk-1', amount: '2500000', type: '11', result: 'SUCCESS' }
  const cb1 = await callback(cbParams)
  assertEquals(cb1.status, 302)
  assertStringIncludes(cb1.location ?? '', 'result=success')
  assertEquals(stub.orders[0].payment_status, 'paid')
  assertEquals(stub.orders[0].payment_provider, 'digipay')
  assertEquals(stub.finalizeCalls, 1)
  assertEquals(stub.txs[0].status, 'verified')

  const cb2 = await callback(cbParams)
  assertEquals(cb2.status, 302)
  assertEquals(stub.finalizeCalls, 1) // duplicate callback: no second finalize/side effect
  assertEquals(stub.events.filter((e) => e.event_type === 'callback').length, 1)
})

Deno.test('mock integration: callback amount mismatch -> reconciliation_required and order NOT paid; verify failure -> failed and NOT paid; wrong reference -> failed redirect', async () => {
  resetAll()
  seedDigipayLive()
  await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-0002-bbbb' } })
  const cbBad = await callback({ provider: 'digipay', providerId: refOf(), trackingCode: 'trk-9', amount: '2000000', type: '11', result: 'SUCCESS' })
  assertStringIncludes(cbBad.location ?? '', 'result=failed')
  assertEquals(stub.orders[0].payment_status, 'pending')
  assertEquals(stub.txs[0].status, 'reconciliation_required')
  assertEquals(stub.txs[0].failure_code, 'CALLBACK_AMOUNT_MISMATCH')

  resetAll()
  seedDigipayLive()
  stub.verifyMode = 'fail'
  await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-0003-cccc' } })
  await callback({ provider: 'digipay', providerId: refOf(), trackingCode: 'trk-2', amount: '2500000', type: '11', result: 'SUCCESS' })
  assertEquals(stub.txs[0].status, 'failed') // browser SUCCESS hint is not proof; verify failed
  assertEquals(stub.orders[0].payment_status, 'pending')
  assertEquals(stub.finalizeCalls, 0)

  resetAll()
  seedDigipayLive()
  await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-0004-dddd' } })
  const cbWrong = await callback({ provider: 'digipay', providerId: 'yh-WRONG', trackingCode: 'trk-3', amount: '2500000', type: '11', result: 'SUCCESS' })
  assertStringIncludes(cbWrong.location ?? '', 'result=failed')
  assertEquals(stub.orders[0].payment_status, 'pending')
  assertEquals(stub.txs[0].status, 'redirect_pending') // untouched
})

Deno.test('mock integration: SnappPay contract gate blocks payment_create before any provider call; owner refund flow for DigiPay (non-owner denied)', async () => {
  resetAll()
  seedDigipayLive()
  stub.serviceRows.push({
    provider_id: 'snappay', kind: 'installment', mode: 'live', enabled: true,
    commercial_status: 'active', verification_status: 'unverified', verification_mode: null,
    last_verified_at: null, last_verification_result: null, last_error_summary: null,
    config_data: { callbackUrl: 'https://callback.invalid/pay', contractConfirmed: false },
    customer_visible: true, contract_status: 'blocked', contract_confirmed_at: null, ip_whitelisted: false,
    updated_by: null, created_at: '', updated_at: '',
  })
  stub.secrets = { ...stub.secrets, SNAPPAY_CLIENT_ID: 'x', SNAPPAY_CLIENT_SECRET: 'y', SNAPPAY_USERNAME: 'u', SNAPPAY_PASSWORD: 'p' }
  const blockedRes = await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'snappay', orderId: 'ord-1', idempotencyKey: 'payidem-0005-eeee' } })
  assertEquals(blockedRes.status, 409)
  assertEquals((blockedRes.json as Record<string, unknown>)?.code, 'CONTRACT_NOT_VERIFIED')
  assertEquals(stub.providerCalls.some((c) => c.includes('snapppay')), false)
  assertEquals(stub.txs.length, 0)

  // DigiPay full lifecycle + refund authorization
  await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-0006-ffff' } })
  await callback({ provider: 'digipay', providerId: refOf(), trackingCode: 'trk-1', amount: '2500000', type: '11', result: 'SUCCESS' })
  assertEquals(stub.orders[0].payment_status, 'paid')
  const txId = String(stub.txs[0].id)

  const denied = await call('payment_refund_create', { tok: 'tok-admin1', method: 'POST', body: { transactionId: txId, idempotencyKey: 'refidem-0001-aaaa' } })
  assertEquals(denied.status, 403)
  const deniedCust = await call('payment_refund_create', { tok: 'tok-p1', method: 'POST', body: { transactionId: txId, idempotencyKey: 'refidem-0001-aaaa' } })
  assertEquals(deniedCust.status, 403)

  const refund = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: txId, idempotencyKey: 'refidem-0002-bbbb' } })
  assertEquals(refund.status, 200)
  assertEquals(((refund.json as Record<string, unknown>)?.refund as Record<string, unknown>)?.status, 'processing')
  const refundId = String((((refund.json as Record<string, unknown>)?.refund as Record<string, unknown>)?.id))
  assert(stub.refunds[0].provider_amount === 2500000)

  const dupRefund = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: txId, idempotencyKey: 'refidem-0002-bbbb' } })
  assertEquals((dupRefund.json as Record<string, unknown>)?.deduplicated, true)
  assertEquals(stub.refunds.length, 1)

  const status = await call('payment_refund_status', { tok: 'tok-owner1', method: 'POST', body: { refundId } })
  assertEquals(status.status, 200)
  assertEquals((status.json as Record<string, unknown>)?.status, 'succeeded')
  assertEquals(stub.txs[0].status, 'refunded')
  assert(stub.audit.some((a) => a.action === 'payment_refund_created'), 'refund must be audited')

  // over-refund is rejected after full refund
  const over = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: txId, idempotencyKey: 'refidem-0003-cccc', amountToman: 1 } })
  assertEquals(over.status, 409)
})

// ───────────────────────── Phase 2 remediation (F-B1..F-B9, DB hardening) ─────────────────────────

Deno.test('F-B1 mock: merchant reference is unguessable, unique per attempt, and recoverable on retry', async () => {
  resetAll()
  seedDigipayLive()
  stub.verifyMode = 'fail'
  const c1 = await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-fb1a-001' } })
  assertEquals(c1.status, 200)
  const ref1 = refOf()
  assert(/^yh-YHJ-1001-[0-9a-f]{16}$/.test(ref1), 'reference must carry a 64-bit random suffix: ' + ref1)
  // Same-key retry recovers the SAME transaction + reference (no new ticket).
  const retry = await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-fb1a-001' } })
  assertEquals((retry.json as Record<string, unknown>)?.deduplicated, true)
  assertEquals((retry.json as Record<string, unknown>)?.transactionId, String(stub.txs[0].id))
  assertEquals(stub.txs.length, 1)
  assertEquals(stub.providerCalls.filter((c) => c.includes('/tickets/business')).length, 1)
  // Fail the first tx (verify fails), then a NEW attempt gets a NEW unique reference.
  await callback({ provider: 'digipay', providerId: ref1, trackingCode: 'trk-x', amount: '2500000', type: '11', result: 'SUCCESS' })
  assertEquals(stub.txs[0].status, 'failed')
  const c2 = await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-fb1b-002' } })
  assertEquals(c2.status, 200)
  assertEquals(stub.txs.length, 2)
  const ref2 = refOf(1)
  assert(/^yh-YHJ-1001-[0-9a-f]{16}$/.test(ref2), 'second reference format: ' + ref2)
  assert(ref2 !== ref1, 'references must differ per attempt')
  assertEquals(stub.orders[0].payment_status, 'pending') // nothing was ever verified/paid
})

Deno.test('F-B2 mock: conflicting callback cannot overwrite stored references or re-finalize', async () => {
  resetAll()
  seedDigipayLive()
  await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-fb2a-001' } })
  const ref = refOf()
  await callback({ provider: 'digipay', providerId: ref, trackingCode: 'trk-good', amount: '2500000', type: '11', result: 'SUCCESS' })
  assertEquals(stub.orders[0].payment_status, 'paid')
  assertEquals(stub.txs[0].provider_transaction_id, 'trk-good')
  // Conflicting/forged second callback with a different tracking code: the guarded
  // transition rejects it, so it must not overwrite the stored reference.
  await callback({ provider: 'digipay', providerId: ref, trackingCode: 'trk-evil', amount: '2500000', type: '11', result: 'SUCCESS' })
  assertEquals(stub.txs[0].provider_transaction_id, 'trk-good')
  assertEquals(stub.txs[0].purchase_type, '11')
  assertEquals(stub.finalizeCalls, 1)
  assertEquals(stub.orders[0].payment_status, 'paid')

  // Same protection when the transaction already failed: a forged callback arriving
  // later must not overwrite the stored tracking code nor finalize anything.
  resetAll()
  seedDigipayLive()
  stub.verifyMode = 'fail'
  await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-fb2b-002' } })
  const ref2 = refOf()
  await callback({ provider: 'digipay', providerId: ref2, trackingCode: 'trk-1', amount: '2500000', type: '11', result: 'SUCCESS' })
  assertEquals(stub.txs[0].status, 'failed')
  assertEquals(stub.txs[0].provider_transaction_id, 'trk-1')
  await callback({ provider: 'digipay', providerId: ref2, trackingCode: 'trk-forged', amount: '2500000', type: '11', result: 'SUCCESS' })
  assertEquals(stub.txs[0].provider_transaction_id, 'trk-1')
  assertEquals(stub.orders[0].payment_status, 'pending')
  assertEquals(stub.finalizeCalls, 0)
})

Deno.test('F-B3 mock: uncertain provider creation blocks a second ticket for the same order+provider', async () => {
  resetAll()
  seedDigipayLive()
  stub.ticketNetworkError = true
  const c1 = await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-fb3a-001' } })
  assertEquals(c1.status, 502)
  assertEquals(stub.txs[0].status, 'reconciliation_required')
  assertEquals(stub.txs[0].failure_code, 'PAYMENT_CREATE_UNCERTAIN')
  assertEquals(stub.providerCalls.filter((c) => c.includes('/tickets/business')).length, 1)
  // Network recovered, but the uncertain transaction still blocks any new ticket.
  stub.ticketNetworkError = false
  const c2 = await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-fb3b-002' } })
  assertEquals((c2.json as Record<string, unknown>)?.deduplicated, true)
  assertEquals((c2.json as Record<string, unknown>)?.status, 'reconciliation_required')
  assertEquals(stub.providerCalls.filter((c) => c.includes('/tickets/business')).length, 1)
  assertEquals(stub.txs.length, 1)
  assertEquals(stub.orders[0].payment_status, 'pending')
})

Deno.test('F-B4/F-B5 mock: refund reservation blocks a concurrent second refund; uncertain refund keeps balance reserved', async () => {
  resetAll()
  seedDigipayLive()
  await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-fb4a-000' } })
  await callback({ provider: 'digipay', providerId: refOf(), trackingCode: 'trk-1', amount: '2500000', type: '11', result: 'SUCCESS' })
  assertEquals(stub.orders[0].payment_status, 'paid')
  const txId = String(stub.txs[0].id)
  const refundPosts = () => stub.providerCalls.filter((c) => c.startsWith('POST') && c.endsWith('/api/refunds')).length

  // First refund: provider network error -> uncertain. The reservation must be HELD.
  stub.refundNetworkError = true
  const r1 = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: txId, idempotencyKey: 'refidem-fb4a-001' } })
  assertEquals(r1.status, 502)
  assertEquals(stub.refunds[0].status, 'reconciliation_required')
  assertEquals(stub.txs[0].status, 'refund_pending')
  assertEquals(refundPosts(), 1)

  // Second refund with a DIFFERENT key must not reach the provider or spend the balance.
  stub.refundNetworkError = false
  const r2 = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: txId, idempotencyKey: 'refidem-fb4b-002' } })
  assertEquals(r2.status, 409)
  assertEquals(refundPosts(), 1)
  assertEquals(stub.refunds.length, 1)

  // Inquiry resolves the uncertain refund as succeeded: balance consumed exactly once.
  const st = await call('payment_refund_status', { tok: 'tok-owner1', method: 'POST', body: { refundId: String(stub.refunds[0].id) } })
  assertEquals(st.status, 200)
  assertEquals((st.json as Record<string, unknown>)?.status, 'succeeded')
  assertEquals(stub.txs[0].status, 'refunded')
})

Deno.test('F-B6 mock: definitively failed refund inquiry frees the reservation and allows a fresh refund', async () => {
  resetAll()
  seedDigipayLive()
  await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-fb6a-000' } })
  await callback({ provider: 'digipay', providerId: refOf(), trackingCode: 'trk-1', amount: '2500000', type: '11', result: 'SUCCESS' })
  const txId = String(stub.txs[0].id)
  const refundPosts = () => stub.providerCalls.filter((c) => c.startsWith('POST') && c.endsWith('/api/refunds')).length

  const r1 = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: txId, idempotencyKey: 'refidem-fb6a-001' } })
  assertEquals(r1.status, 200)
  assertEquals(stub.txs[0].status, 'refund_pending')
  const refund1Id = String(stub.refunds[0].id)

  // While reserved, no second refund can be created.
  const blocked = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: txId, idempotencyKey: 'refidem-fb6b-002' } })
  assertEquals(blocked.status, 409)
  assertEquals(refundPosts(), 1)

  // Provider inquiry: refund definitively failed -> reservation freed, tx restored.
  stub.refundInquiryStatus = 1
  const st = await call('payment_refund_status', { tok: 'tok-owner1', method: 'POST', body: { refundId: refund1Id } })
  assertEquals(st.status, 200)
  assertEquals((st.json as Record<string, unknown>)?.status, 'failed')
  assertEquals(stub.refunds[0].status, 'failed')
  assertEquals(stub.txs[0].status, 'verified') // DigiPay tx was never settled -> verified

  // Balance freed exactly once: a fresh refund now succeeds and reaches the provider.
  stub.refundInquiryStatus = 0
  const r2 = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: txId, idempotencyKey: 'refidem-fb6c-003' } })
  assertEquals(r2.status, 200)
  assertEquals(refundPosts(), 2)
  const st2 = await call('payment_refund_status', { tok: 'tok-owner1', method: 'POST', body: { refundId: String(stub.refunds[1].id) } })
  assertEquals((st2.json as Record<string, unknown>)?.status, 'succeeded')
  assertEquals(stub.txs[0].status, 'refunded')
})

Deno.test('F-B7 mock: cancel reports CANCEL_STATE_CONFLICT when the state machine rejects the transition', async () => {
  resetAll()
  seedDigipayLive()
  stub.serviceRows.push({
    provider_id: 'snappay', kind: 'installment', mode: 'live', enabled: true,
    commercial_status: 'active', verification_status: 'unverified', verification_mode: null,
    last_verified_at: null, last_verification_result: null, last_error_summary: null,
    config_data: { endpoint: 'https://snappay.invalid/', callbackUrl: 'https://callback.invalid/pay', storefrontUrl: 'https://store.invalid', contractConfirmed: true, ipWhitelisted: true },
    customer_visible: true, contract_status: 'verified', contract_confirmed_at: null, ip_whitelisted: true,
    updated_by: null, created_at: '', updated_at: '',
  })
  stub.secrets = { ...stub.secrets, SNAPPAY_CLIENT_ID: 'cid', SNAPPAY_CLIENT_SECRET: 'cs', SNAPPAY_USERNAME: 'u', SNAPPAY_PASSWORD: 'p' }
  stub.txs.push({
    id: 'pay-sn-1', order_id: 'ord-1', user_id: 'prof-p1', provider_key: 'snappay', environment: 'live', status: 'settled',
    amount: 250000, currency: 'IRT', provider_amount: 2500000, provider_currency: 'IRR',
    merchant_reference: 'yh-YHJ-1001-snref', idempotency_key: 'payidem-fb7a-001',
    provider_transaction_id: 'sn-trk', provider_payment_token: 'sn-token', provider_reference: null,
    redirect_url: null, purchase_type: null, callback_received_at: null,
    verified_at: '2026-01-01T00:00:00Z', settled_at: '2026-01-01T00:00:00Z',
    failure_code: null, safe_failure_message: null, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
  })
  const res = await call('payment_cancel', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'pay-sn-1' } })
  // Provider cancel succeeded in the mock, but 'settled' is not a cancellable local
  // state: the API must NOT claim success/cancelled.
  assertEquals(res.status, 409)
  assertEquals((res.json as Record<string, unknown>)?.code, 'CANCEL_STATE_CONFLICT')
  assertEquals((res.json as Record<string, unknown>)?.ok, undefined)
  assertEquals(stub.txs[0].status, 'settled')
  assert(stub.audit.some((a) => a.action === 'payment_cancel_conflict'), 'cancel conflict must be audited')
})

Deno.test('F-B9 mock: DigiPay token cache is invalidated when credentials rotate', async () => {
  let oauthCalls = 0
  const mockFetch: FetchFn = (input) => {
    const url = String(input)
    if (url.includes('/oauth/token')) { oauthCalls++; return Promise.resolve(jsonRes({ access_token: 'tok-' + oauthCalls, expires_in: 3600 })) }
    if (url.includes('/tickets/business')) return Promise.resolve(jsonRes({ result: { status: 0 }, ticket: 't-1', redirectUrl: 'https://pay.invalid/r' }))
    return Promise.resolve(jsonRes({}, 404))
  }
  const a = new DigiPayAdapter(mockFetch)
  const input = { amountToman: 1000, merchantReference: 'yh-rotate-1', cellNumberFa: '09120000000', callbackUrl: 'https://cb.invalid/x' }
  const cfg1 = digipayCfg({ baseUrl: 'https://digipay-rotate.invalid/api' })
  assertEquals((await a.createPayment(cfg1, input)).ok, true)
  assertEquals((await a.createPayment(cfg1, input)).ok, true)
  assertEquals(oauthCalls, 1) // cached token reused
  const rotated = digipayCfg({
    baseUrl: 'https://digipay-rotate.invalid/api',
    credentials: { DIGIPAY_USERNAME: 'u-test', DIGIPAY_PASSWORD: 'p-ROTATED', DIGIPAY_CLIENT_ID: 'cid-test', DIGIPAY_CLIENT_SECRET: 'cs-test' },
  })
  assertEquals((await a.createPayment(rotated, input)).ok, true)
  assertEquals(oauthCalls, 2) // rotation produced a new fingerprint -> fresh token
})

Deno.test('DB mock: finalize RPC mirror rejects a transaction/order mismatch (P0034 rule)', async () => {
  resetAll()
  seedDigipayLive()
  stub.txs.push({
    id: 'pay-other-1', order_id: 'ord-OTHER', user_id: 'prof-p1', provider_key: 'digipay', environment: 'live', status: 'verified',
    amount: 250000, currency: 'IRT', provider_amount: 2500000, provider_currency: 'IRR',
    merchant_reference: 'yh-OTHER-ref', idempotency_key: 'payidem-fdb1-001',
    provider_transaction_id: 'trk-other', provider_payment_token: null, provider_reference: null,
    redirect_url: null, purchase_type: '11', callback_received_at: null,
    verified_at: '2026-01-01T00:00:00Z', settled_at: null, failure_code: null, safe_failure_message: null,
    created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
  })
  globalThis.fetch = myFetch
  try {
    const res = await fetch('https://stub.invalid/rest/v1/rpc/yehja_payment_finalize_order', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ p_order_id: 'ord-1', p_provider_key: 'digipay', p_transaction_id: 'pay-other-1', p_provider_ref: null }),
    })
    assertEquals(res.ok, false)
    const j = (await res.json()) as Record<string, unknown>
    assertEquals(j.code, 'P0034')
  } finally {
    globalThis.fetch = ORIGINAL_FETCH
  }
  assertEquals(stub.orders[0].payment_status, 'pending') // mismatch can never finalize
})


// ───────────────────────── Final hardening N-1..N-6 (real overlapping requests) ─────────────────────────

const digiTicketCalls = () => stub.providerCalls.filter((c) => c.includes('/tickets/business')).length
const digiRefundPosts = () => stub.providerCalls.filter((c) => c.startsWith('POST') && c.endsWith('/api/refunds')).length
const digiRefundInquiries = () => stub.providerCalls.filter((c) => c.startsWith('GET') && c.includes('/refunds/')).length
const digiVerifyCalls = () => stub.providerCalls.filter((c) => c.includes('/purchases/verify')).length
const snappCancelCalls = () => stub.providerCalls.filter((c) => c.includes('/payment/v1/cancel')).length

const seedSnappTx = (status: string, over: Row = {}) => {
  resetAll()
  seedDigipayLive()
  stub.serviceRows.push({
    provider_id: 'snappay', kind: 'installment', mode: 'live', enabled: true,
    commercial_status: 'active', verification_status: 'unverified', verification_mode: null,
    last_verified_at: null, last_verification_result: null, last_error_summary: null,
    config_data: { endpoint: 'https://snappay.invalid/', callbackUrl: 'https://callback.invalid/pay', storefrontUrl: 'https://store.invalid', contractConfirmed: true, ipWhitelisted: true },
    customer_visible: true, contract_status: 'verified', contract_confirmed_at: null, ip_whitelisted: true,
    updated_by: null, created_at: '', updated_at: '',
  })
  stub.secrets = { ...stub.secrets, SNAPPAY_CLIENT_ID: 'cid', SNAPPAY_CLIENT_SECRET: 'cs', SNAPPAY_USERNAME: 'u', SNAPPAY_PASSWORD: 'p' }
  const row: Row = {
    id: 'pay-sn-1', order_id: 'ord-1', user_id: 'prof-p1', provider_key: 'snappay', environment: 'live', status,
    amount: 250000, currency: 'IRT', provider_amount: 2500000, provider_currency: 'IRR',
    merchant_reference: 'yh-YHJ-1001-snref', idempotency_key: 'payidem-n3-0001-aaaa',
    provider_transaction_id: 'sn-trk', provider_payment_token: 'sn-token', provider_reference: null,
    redirect_url: 'https://pay.invalid/sn', purchase_type: null, callback_received_at: null,
    verified_at: status === 'verified' || status === 'settled' ? '2026-01-01T00:00:00Z' : null,
    settled_at: status === 'settled' ? '2026-01-01T00:00:00Z' : null,
    failure_code: null, safe_failure_message: null, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
    ...over,
  }
  stub.txs.push(row)
  return row
}

Deno.test('N-1 mock: genuinely overlapping payment_create calls (different keys) produce exactly one reservation and one provider ticket', async () => {
  resetAll()
  seedDigipayLive()
  stub.txInsertDelayMs = 40 // both inserts are in flight together; the partial-unique mirror must reject one
  stub.ticketDelayMs = 80 // winner stays inside the provider call while the loser resolves
  const [a, b] = await Promise.all([
    call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-n1a-0001' } }),
    call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-n1b-0002' } }),
  ])
  assertEquals(a.status, 200)
  assertEquals(b.status, 200)
  assertEquals(String((a.json as Record<string, unknown>)?.transactionId), String((b.json as Record<string, unknown>)?.transactionId))
  assertEquals([a, b].filter((r) => (r.json as Record<string, unknown>)?.deduplicated === true).length, 1)
  assertEquals(stub.txs.length, 1)
  assertEquals(digiTicketCalls(), 1)
  assertEquals(stub.txs[0].status, 'redirect_pending')
})

Deno.test('N-1 mock: overlapping creates with unknown provider outcome leave exactly one uncertain reservation and block a later ticket', async () => {
  resetAll()
  seedDigipayLive()
  stub.ticketNetworkError = true
  stub.txInsertDelayMs = 30
  const [a, b] = await Promise.all([
    call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-n1u-0001' } }),
    call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-n1u-0002' } }),
  ])
  assertEquals([a.status, b.status].filter((s) => s === 502).length, 1)
  assertEquals(stub.txs.length, 1)
  assertEquals(digiTicketCalls(), 1)
  assertEquals(stub.txs[0].status, 'reconciliation_required')
  assertEquals(stub.txs[0].failure_code, 'PAYMENT_CREATE_UNCERTAIN')
  stub.ticketNetworkError = false
  const c = await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-n1u-0003' } })
  assertEquals((c.json as Record<string, unknown>)?.deduplicated, true)
  assertEquals((c.json as Record<string, unknown>)?.status, 'reconciliation_required')
  assertEquals(digiTicketCalls(), 1)
  assertEquals(stub.txs.length, 1)
})

Deno.test('N-1 mock: process interruption right after reservation is recoverable by same-key retry (no second reservation/ticket)', async () => {
  resetAll()
  seedDigipayLive()
  stub.blockNextPaymentRequestTransition = true // simulate crash: claim into payment_requested fails once, before any provider call
  const first = await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-n1r-0001' } })
  assertEquals((first.json as Record<string, unknown>)?.deduplicated, true)
  assertEquals(stub.txs.length, 1)
  assertEquals(stub.txs[0].status, 'created')
  assertEquals(digiTicketCalls(), 0)
  const refBefore = refOf()
  const retry = await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-n1r-0001' } })
  assertEquals(retry.status, 200)
  assertEquals((retry.json as Record<string, unknown>)?.redirectUrl, 'https://pay.invalid/redirect')
  assertEquals(refOf(), refBefore) // persisted merchant reference reused
  assertEquals(stub.txs.length, 1)
  assertEquals(digiTicketCalls(), 1)
  assertEquals(stub.txs[0].status, 'redirect_pending')
})

Deno.test('N-1 mock: stale payment_requested reservation (interrupted before ticket persisted) is claimable by same-key retry', async () => {
  resetAll()
  seedDigipayLive()
  const hourAgo = new Date(Date.now() - 3600_000).toISOString()
  stub.txs.push({
    id: 'pay-stale-1', order_id: 'ord-1', user_id: 'prof-p1', provider_key: 'digipay', environment: 'live', status: 'payment_requested',
    amount: 250000, currency: 'IRT', provider_amount: 2500000, provider_currency: 'IRR',
    merchant_reference: 'yh-YHJ-1001-staleref1', idempotency_key: 'payidem-n1s-0001',
    provider_transaction_id: null, provider_payment_token: null, provider_reference: null,
    redirect_url: null, purchase_type: null, callback_received_at: null, verified_at: null, settled_at: null,
    failure_code: null, safe_failure_message: null, created_at: hourAgo, updated_at: hourAgo,
  })
  const r = await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-n1s-0001' } })
  assertEquals(r.status, 200)
  assertEquals((r.json as Record<string, unknown>)?.redirectUrl, 'https://pay.invalid/redirect')
  assertEquals(digiTicketCalls(), 1)
  assertEquals(stub.txs.length, 1)
  assertEquals(stub.txs[0].status, 'redirect_pending')
  assertEquals(stub.txs[0].merchant_reference, 'yh-YHJ-1001-staleref1')
})

Deno.test('N-2/N-6 mock: genuinely overlapping refund creates exercise the real reservation-conflict branch (exactly one provider refund)', async () => {
  resetAll()
  seedDigipayLive()
  await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-n2r-0000' } })
  await callback({ provider: 'digipay', providerId: refOf(), trackingCode: 'trk-1', amount: '2500000', type: '11', result: 'SUCCESS' })
  assertEquals(stub.orders[0].payment_status, 'paid')
  const txId = String(stub.txs[0].id)
  stub.refundReadDelayMs = 50 // both prior-refund snapshots are taken while empty
  stub.refundReserveDelayMs = 40 // both guarded reserve transitions are in flight together
  stub.refundDelayMs = 80 // winner stays inside the provider refund call
  const [r1, r2] = await Promise.all([
    call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: txId, idempotencyKey: 'refidem-n2r-0001' } }),
    call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: txId, idempotencyKey: 'refidem-n2r-0002' } }),
  ])
  assertEquals([r1.status, r2.status].sort(), [200, 409])
  const conflict = [r1, r2].find((r) => r.status === 409)
  assertEquals((conflict?.json as Record<string, unknown>)?.code, 'REFUND_RESERVATION_CONFLICT')
  assertEquals(digiRefundPosts(), 1)
  assertEquals(stub.txs[0].status, 'refund_pending')
  assertEquals(stub.refunds.filter((r) => r.status === 'processing').length, 1)
  assertEquals(stub.refunds.filter((r) => r.status === 'failed').length, 1)
})

Deno.test('N-2 mock: replaying a terminal (failed) refund inquiry never releases a newer refund reservation and never calls the provider', async () => {
  resetAll()
  seedDigipayLive()
  await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-n2p-0000' } })
  await callback({ provider: 'digipay', providerId: refOf(), trackingCode: 'trk-1', amount: '2500000', type: '11', result: 'SUCCESS' })
  const txId = String(stub.txs[0].id)
  const rA = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: txId, idempotencyKey: 'refidem-n2p-0001' } })
  assertEquals(rA.status, 200)
  const refundAId = String(stub.refunds[0].id)
  stub.refundInquiryStatus = 1 // provider: refund definitively failed
  const stA = await call('payment_refund_status', { tok: 'tok-owner1', method: 'POST', body: { refundId: refundAId } })
  assertEquals((stA.json as Record<string, unknown>)?.status, 'failed')
  assertEquals(stub.txs[0].status, 'verified') // reservation released exactly once
  const rB = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: txId, idempotencyKey: 'refidem-n2p-0002' } })
  assertEquals(rB.status, 200)
  assertEquals(stub.txs[0].status, 'refund_pending') // B owns the reservation now
  const inquiriesBefore = digiRefundInquiries()
  const replay = await call('payment_refund_status', { tok: 'tok-owner1', method: 'POST', body: { refundId: refundAId } })
  assertEquals(replay.status, 200)
  assertEquals((replay.json as Record<string, unknown>)?.status, 'failed')
  assertEquals((replay.json as Record<string, unknown>)?.deduplicated, true)
  assertEquals(digiRefundInquiries(), inquiriesBefore) // no provider inquiry for terminal A
  assertEquals(stub.txs[0].status, 'refund_pending') // B reservation untouched
  assertEquals(stub.refunds[1].status, 'processing')
  stub.refundInquiryStatus = 0 // provider: B succeeded
  const stB = await call('payment_refund_status', { tok: 'tok-owner1', method: 'POST', body: { refundId: String(stub.refunds[1].id) } })
  assertEquals((stB.json as Record<string, unknown>)?.status, 'succeeded')
  assertEquals(stub.txs[0].status, 'refunded')
})

Deno.test('N-3 mock: cancel validates state BEFORE any provider call (settled/cancelled untouched, pending succeeds, unknown goes to reconciliation)', async () => {
  // settled: no provider call, local state unchanged, audited conflict
  seedSnappTx('settled')
  const settledRes = await call('payment_cancel', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'pay-sn-1' } })
  assertEquals(settledRes.status, 409)
  assertEquals((settledRes.json as Record<string, unknown>)?.code, 'CANCEL_STATE_CONFLICT')
  assertEquals(snappCancelCalls(), 0)
  assertEquals(stub.txs[0].status, 'settled')
  assert(stub.audit.some((a) => a.action === 'payment_cancel_conflict'), 'settled cancel conflict must be audited')

  // already cancelled: no provider call, no false success
  seedSnappTx('cancelled')
  const cancelledRes = await call('payment_cancel', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'pay-sn-1' } })
  assertEquals(cancelledRes.status, 409)
  assertEquals(snappCancelCalls(), 0)
  assertEquals(stub.txs[0].status, 'cancelled')

  // pending (redirect_pending): reserve -> provider cancel -> cancelled
  seedSnappTx('redirect_pending')
  const pendingRes = await call('payment_cancel', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'pay-sn-1' } })
  assertEquals(pendingRes.status, 200)
  assertEquals((pendingRes.json as Record<string, unknown>)?.status, 'cancelled')
  assertEquals(snappCancelCalls(), 1)
  assertEquals(stub.txs[0].status, 'cancelled')
  assertEquals(stub.txs[0].failure_code, 'OWNER_CANCELLED')

  // unknown outcome: stays in reconciliation, never reported cancelled
  seedSnappTx('redirect_pending')
  stub.cancelNetworkError = true
  const unknownRes = await call('payment_cancel', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'pay-sn-1' } })
  assertEquals(unknownRes.status, 502)
  assertEquals((unknownRes.json as Record<string, unknown>)?.code, 'CANCEL_UNCERTAIN')
  assertEquals(snappCancelCalls(), 1)
  assertEquals(stub.txs[0].status, 'reconciliation_required')
  assertEquals(stub.txs[0].failure_code, 'CANCEL_UNCERTAIN')
})

Deno.test('N-3 mock: DigiPay unsupported cancel restores the exact prior state (no false success)', async () => {
  resetAll()
  seedDigipayLive()
  await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-n3d-0001' } })
  assertEquals(stub.txs[0].status, 'redirect_pending')
  const res = await call('payment_cancel', { tok: 'tok-owner1', method: 'POST', body: { transactionId: String(stub.txs[0].id) } })
  assertEquals(res.status, 409)
  assertEquals((res.json as Record<string, unknown>)?.code, 'UNSUPPORTED')
  assertEquals(stub.txs[0].status, 'redirect_pending') // cancel_pending reservation restored
})

Deno.test('N-4 mock: payment idempotency is scoped by user+order+provider (cross-order and cross-user reuse are deterministic 409, never another user\'s transaction)', async () => {
  resetAll()
  seedDigipayLive()
  stub.orders.push({ ...stub.orders[0], id: 'ord-2', user_id: 'prof-p2', order_number: 'YHJ-1002' })
  stub.orders.push({ ...stub.orders[0], id: 'ord-3', user_id: 'prof-p1', order_number: 'YHJ-1003' })
  const first = await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-n4-0001' } })
  assertEquals(first.status, 200)
  const firstTxId = String((first.json as Record<string, unknown>)?.transactionId)
  // same user, different order, same key
  const crossOrder = await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-3', idempotencyKey: 'payidem-n4-0001' } })
  assertEquals(crossOrder.status, 409)
  assertEquals((crossOrder.json as Record<string, unknown>)?.code, 'IDEMPOTENCY_KEY_REUSED')
  assertEquals(stub.txs.length, 1)
  // different user, own order, same key: must not leak/return the first transaction
  const crossUser = await call('payment_create', { tok: 'tok-p2', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-2', idempotencyKey: 'payidem-n4-0001' } })
  assertEquals(crossUser.status, 409)
  assertEquals((crossUser.json as Record<string, unknown>)?.code, 'IDEMPOTENCY_KEY_REUSED')
  assertEquals((crossUser.json as Record<string, unknown>)?.transactionId, undefined)
  assertEquals((crossUser.json as Record<string, unknown>)?.redirectUrl, undefined)
  assertEquals(stub.txs.length, 1)
  // legitimate fresh key for the other order still works
  const legit = await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-3', idempotencyKey: 'payidem-n4-0002' } })
  assertEquals(legit.status, 200)
  assertEquals(stub.txs.length, 2)
  assert(firstTxId.length > 0)
})

Deno.test('N-4 mock: refund idempotency is scoped by transaction and amount (cross-transaction / cross-amount reuse is 409)', async () => {
  resetAll()
  seedDigipayLive()
  await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-n4r-0000' } })
  await callback({ provider: 'digipay', providerId: refOf(), trackingCode: 'trk-1', amount: '2500000', type: '11', result: 'SUCCESS' })
  const tx1 = String(stub.txs[0].id)
  const r1 = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: tx1, idempotencyKey: 'refidem-n4-0001' } })
  assertEquals(r1.status, 200)
  // same key + same transaction, different amount -> 409
  const wrongAmount = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: tx1, idempotencyKey: 'refidem-n4-0001', amountToman: 1000 } })
  assertEquals(wrongAmount.status, 409)
  assertEquals((wrongAmount.json as Record<string, unknown>)?.code, 'IDEMPOTENCY_KEY_REUSED')
  // same key on a different transaction -> 409, no provider call
  stub.txs.push({
    id: 'pay-other-9', order_id: 'ord-1', user_id: 'prof-p1', provider_key: 'digipay', environment: 'live', status: 'verified',
    amount: 250000, currency: 'IRT', provider_amount: 2500000, provider_currency: 'IRR',
    merchant_reference: 'yh-YHJ-1001-other9', idempotency_key: 'payidem-n4-other9',
    provider_transaction_id: 'trk-other', provider_payment_token: null, provider_reference: null,
    redirect_url: null, purchase_type: '11', callback_received_at: null,
    verified_at: '2026-01-01T00:00:00Z', settled_at: null, failure_code: null, safe_failure_message: null,
    created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
  })
  const crossTx = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'pay-other-9', idempotencyKey: 'refidem-n4-0001' } })
  assertEquals(crossTx.status, 409)
  assertEquals((crossTx.json as Record<string, unknown>)?.code, 'IDEMPOTENCY_KEY_REUSED')
  assertEquals(stub.refunds.length, 1)
  assertEquals(digiRefundPosts(), 1)
})

Deno.test('N-5 mock: failure hint during refund_pending cannot rewrite protected state', async () => {
  resetAll()
  seedDigipayLive()
  await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-n5-0000' } })
  await callback({ provider: 'digipay', providerId: refOf(), trackingCode: 'trk-1', amount: '2500000', type: '11', result: 'SUCCESS' })
  const txId = String(stub.txs[0].id)
  const r1 = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: txId, idempotencyKey: 'refidem-n5-0001' } })
  assertEquals(r1.status, 200)
  assertEquals(stub.txs[0].status, 'refund_pending')
  const cb = await callback({ provider: 'digipay', providerId: refOf(), trackingCode: 'trk-forged', amount: '2500000', type: '11', result: 'FAILURE' })
  assertStringIncludes(cb.location ?? '', 'result=pending')
  assertEquals(stub.txs[0].status, 'refund_pending')
  assertEquals(stub.orders[0].payment_status, 'paid')
  assertEquals(stub.refunds[0].status, 'processing')
})

Deno.test('N-5 mock: persistence failure of callback identifiers routes to reconciliation and never finalizes', async () => {
  resetAll()
  seedDigipayLive()
  await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-n5p-0001' } })
  stub.txPatchCount = 0
  stub.failTxPatchAt = 1 // first identifier PATCH inside the callback fails
  const cb = await callback({ provider: 'digipay', providerId: refOf(), trackingCode: 'trk-1', amount: '2500000', type: '11', result: 'SUCCESS' })
  assertStringIncludes(cb.location ?? '', 'result=pending')
  assertEquals(stub.txs[0].status, 'reconciliation_required')
  assertEquals(stub.txs[0].failure_code, 'CALLBACK_PERSIST_FAILED')
  assertEquals(stub.orders[0].payment_status, 'pending')
  assertEquals(stub.finalizeCalls, 0)
})

Deno.test('N-5 mock: persistence failure of verified identifiers routes to reconciliation and never finalizes', async () => {
  resetAll()
  seedDigipayLive()
  await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-n5p-0002' } })
  stub.txPatchCount = 0
  stub.failTxPatchAt = 2 // identifier PATCH succeeds; verified-identifier PATCH fails
  const cb = await callback({ provider: 'digipay', providerId: refOf(), trackingCode: 'trk-1', amount: '2500000', type: '11', result: 'SUCCESS' })
  assertStringIncludes(cb.location ?? '', 'result=pending')
  assertEquals(stub.txs[0].status, 'reconciliation_required')
  assertEquals(stub.txs[0].failure_code, 'VERIFY_PERSIST_FAILED')
  assertEquals(stub.orders[0].payment_status, 'pending')
  assertEquals(stub.finalizeCalls, 0)
})

Deno.test('N-5 mock: genuinely overlapping conflicting callbacks finalize exactly once with exactly one provider verification', async () => {
  resetAll()
  seedDigipayLive()
  await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-n5c-0001' } })
  const ref = refOf()
  const [c1, c2] = await Promise.all([
    callback({ provider: 'digipay', providerId: ref, trackingCode: 'trk-A', amount: '2500000', type: '11', result: 'SUCCESS' }),
    callback({ provider: 'digipay', providerId: ref, trackingCode: 'trk-B', amount: '2500000', type: '11', result: 'SUCCESS' }),
  ])
  assertEquals(stub.finalizeCalls, 1)
  assertEquals(digiVerifyCalls(), 1)
  assertEquals(stub.orders[0].payment_status, 'paid')
  assert(['trk-A', 'trk-B'].includes(String(stub.txs[0].provider_transaction_id)))
  const locations = [c1.location ?? '', c2.location ?? '']
  assertEquals(locations.filter((l) => l.includes('result=success')).length, 1)
})

// ───────────────────────── A1-A4 remediation (cancel_pending reservation, lease, refund races) ─────────────────────────

Deno.test('A1 mock: payment_create during cancel_pending cannot create a second transaction or ticket', async () => {
  resetAll()
  seedDigipayLive()
  stub.txs.push({
    id: 'pay-cx-1', order_id: 'ord-1', user_id: 'prof-p1', provider_key: 'digipay', environment: 'live', status: 'cancel_pending',
    amount: 250000, currency: 'IRT', provider_amount: 2500000, provider_currency: 'IRR',
    merchant_reference: 'yh-YHJ-1001-cancelp1', idempotency_key: 'payidem-a1-0001',
    provider_transaction_id: 'trk-cx', provider_payment_token: 'ticket-1', provider_reference: null,
    redirect_url: 'https://pay.invalid/redirect', purchase_type: null, callback_received_at: null,
    verified_at: null, settled_at: null, failure_code: null, safe_failure_message: null,
    lease_token: null, lease_expires_at: null, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
  })
  const r = await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-a1-0002' } })
  assertEquals(r.status, 200)
  assertEquals((r.json as Record<string, unknown>)?.deduplicated, true)
  assertEquals((r.json as Record<string, unknown>)?.transactionId, 'pay-cx-1')
  assertEquals((r.json as Record<string, unknown>)?.status, 'cancel_pending')
  assertEquals(stub.txs.length, 1)
  assertEquals(digiTicketCalls(), 0)
})

Deno.test('A1 mock: concurrent owner cancel and customer create keep exactly one transaction/reservation', async () => {
  seedSnappTx('redirect_pending')
  stub.cancelDelayMs = 300 // provider cancel in flight while status is cancel_pending
  const cancelP = call('payment_cancel', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'pay-sn-1' } })
  for (let i = 0; i < 200 && stub.txs[0].status !== 'cancel_pending'; i++) await sleep(5)
  assertEquals(stub.txs[0].status, 'cancel_pending')
  const createRes = await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'snappay', orderId: 'ord-1', idempotencyKey: 'payidem-a1c-0001' } })
  const cancelRes = await cancelP
  assertEquals(createRes.status, 200)
  assertEquals((createRes.json as Record<string, unknown>)?.transactionId, 'pay-sn-1')
  assertEquals((createRes.json as Record<string, unknown>)?.status, 'cancel_pending')
  assertEquals(cancelRes.status, 200)
  assertEquals(stub.txs.length, 1)
  assertEquals(stub.providerCalls.filter((c) => c.includes('/payment/v1/token')).length, 0)
  assertEquals(stub.txs[0].status, 'cancelled')
})

Deno.test('A1 mock: uncertain cancellation keeps the reservation (reconciliation_required blocks a new ticket)', async () => {
  seedSnappTx('redirect_pending')
  stub.cancelNetworkError = true
  const cancelRes = await call('payment_cancel', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'pay-sn-1' } })
  assertEquals(cancelRes.status, 502)
  assertEquals(stub.txs[0].status, 'reconciliation_required')
  assertEquals(stub.txs[0].failure_code, 'CANCEL_UNCERTAIN')
  const createRes = await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'snappay', orderId: 'ord-1', idempotencyKey: 'payidem-a1u-0001' } })
  assertEquals(createRes.status, 200)
  assertEquals((createRes.json as Record<string, unknown>)?.deduplicated, true)
  assertEquals((createRes.json as Record<string, unknown>)?.transactionId, 'pay-sn-1')
  assertEquals((createRes.json as Record<string, unknown>)?.status, 'reconciliation_required')
  assertEquals(stub.txs.length, 1)
  assertEquals(stub.providerCalls.filter((c) => c.includes('/payment/v1/token')).length, 0)
})

Deno.test('A1/N-5 mock: callback arriving during cancellation cannot mutate cancel_pending', async () => {
  resetAll()
  seedDigipayLive()
  stub.txs.push({
    id: 'pay-cx-9', order_id: 'ord-1', user_id: 'prof-p1', provider_key: 'digipay', environment: 'live', status: 'cancel_pending',
    amount: 250000, currency: 'IRT', provider_amount: 2500000, provider_currency: 'IRR',
    merchant_reference: 'yh-YHJ-1001-cbref001', idempotency_key: 'payidem-a1cb-001',
    provider_transaction_id: 'trk-orig', provider_payment_token: 'ticket-1', provider_reference: null,
    redirect_url: 'https://pay.invalid/redirect', purchase_type: null, callback_received_at: null,
    verified_at: null, settled_at: null, failure_code: null, safe_failure_message: null,
    lease_token: null, lease_expires_at: null, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
  })
  const cb = await callback({ provider: 'digipay', providerId: 'yh-YHJ-1001-cbref001', trackingCode: 'trk-new', amount: '2500000', type: '11', result: 'SUCCESS' })
  assertStringIncludes(cb.location ?? '', 'result=pending')
  assertEquals(stub.txs[0].status, 'cancel_pending')
  assertEquals(stub.txs[0].provider_transaction_id, 'trk-orig')
  assertEquals(stub.finalizeCalls, 0)
})

Deno.test('A2/F-A2-1 mock: lease test — paused owner (intent recorded) denied to others, reclaim after expiry routes to reconciliation, stale owner cannot persist or overwrite', async () => {
  resetAll()
  seedDigipayLive()
  stub.ticketDelayMs = 400 // worker A pauses inside the provider ticket call (>> any handler step)
  const aP = call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-a2-0001' } })
  for (let i = 0; i < 400 && !stub.ticketEntered; i++) await sleep(5)
  assertEquals(stub.ticketEntered, true)
  assertEquals(stub.txs[0].status, 'payment_requested')
  const leaseA = String(stub.txs[0].lease_token ?? '')
  assert(leaseA.length > 0, 'worker A must hold a lease token')
  // B attempts before expiry: denied claim, dedupe, no second provider entry
  const bDenied = await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-a2-0002' } })
  assertEquals(bDenied.status, 200)
  assertEquals((bDenied.json as Record<string, unknown>)?.deduplicated, true)
  assertEquals((bDenied.json as Record<string, unknown>)?.status, 'payment_requested')
  assertEquals(digiTicketCalls(), 1)
  // Lease expires (simulated passage of time on the persisted expiry). A has
  // already recorded provider-call intent, so B's reclaim is denied P0038 and
  // the transaction is routed to reconciliation — B makes NO provider call.
  stub.txs[0].lease_expires_at = new Date(Date.now() - 1000).toISOString()
  stub.ticketDelayMs = 50
  const bP = call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-a2-0002' } })
  const [aRes, bRes] = await Promise.all([aP, bP])
  assertEquals(bRes.status, 200)
  assertEquals((bRes.json as Record<string, unknown>)?.deduplicated, true)
  assertEquals((bRes.json as Record<string, unknown>)?.status, 'reconciliation_required')
  // A resumes with its result: persist rejected (status moved to reconciliation), deduped.
  assertEquals(aRes.status, 200)
  assertEquals((aRes.json as Record<string, unknown>)?.deduplicated, true)
  assertEquals((aRes.json as Record<string, unknown>)?.status, 'reconciliation_required')
  assertEquals(stub.txs.length, 1)
  assertEquals(digiTicketCalls(), 1) // exactly ONE external attempt ever (A's); B never called
  assertEquals(stub.txs[0].provider_payment_token, null) // stale ticket never persisted
  assertEquals(stub.txs[0].status, 'reconciliation_required')
  assertEquals(stub.txs[0].failure_code, 'PAYMENT_CREATE_UNCERTAIN')
  assertEquals(stub.txs[0].lease_token, null) // lease cleared by the P0038 routing
  assertEquals(stub.txs[0].provider_call_intent_token, null)
})

Deno.test('A2 mock: lease RPC renewal by same token, denial to others, stale token rejection on persist/transition', async () => {
  resetAll()
  seedDigipayLive()
  stub.txs.push({
    id: 'pay-lease-1', order_id: 'ord-1', user_id: 'prof-p1', provider_key: 'digipay', environment: 'live', status: 'created',
    amount: 250000, currency: 'IRT', provider_amount: 2500000, provider_currency: 'IRR',
    merchant_reference: 'yh-YHJ-1001-lease001', idempotency_key: 'payidem-a2rpc-01',
    provider_transaction_id: null, provider_payment_token: null, provider_reference: null,
    redirect_url: null, purchase_type: null, callback_received_at: null, verified_at: null, settled_at: null,
    failure_code: null, safe_failure_message: null, lease_token: null, lease_expires_at: null,
    created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
  })
  globalThis.fetch = myFetch
  try {
    const rpc = async (name: string, body: Row) => {
      const res = await fetch('https://stub.invalid/rest/v1/rpc/' + name, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      return { ok: res.ok, status: res.status, json: (await res.json().catch(() => ({}))) as Row }
    }
    const c1 = await rpc('yehja_payment_claim_creation', { p_transaction_id: 'pay-lease-1', p_expected_statuses: ['created'], p_new_status: 'payment_requested', p_claim_token: 'tok-A', p_lease_seconds: 120 })
    assertEquals(c1.ok, true)
    const exp1 = Date.parse(String(stub.txs[0].lease_expires_at))
    const renew = await rpc('yehja_payment_claim_creation', { p_transaction_id: 'pay-lease-1', p_expected_statuses: ['payment_requested'], p_new_status: 'payment_requested', p_claim_token: 'tok-A', p_lease_seconds: 120 })
    assertEquals(renew.ok, true)
    assert(Date.parse(String(stub.txs[0].lease_expires_at)) >= exp1, 'same-token claim must renew')
    const denied = await rpc('yehja_payment_claim_creation', { p_transaction_id: 'pay-lease-1', p_expected_statuses: ['payment_requested'], p_new_status: 'payment_requested', p_claim_token: 'tok-B', p_lease_seconds: 120 })
    assertEquals(denied.ok, false)
    assertEquals(denied.json.code, 'P0036')
    stub.txs[0].lease_expires_at = new Date(Date.now() - 1000).toISOString()
    const reclaim = await rpc('yehja_payment_claim_creation', { p_transaction_id: 'pay-lease-1', p_expected_statuses: ['payment_requested'], p_new_status: 'payment_requested', p_claim_token: 'tok-B', p_lease_seconds: 120 })
    assertEquals(reclaim.ok, true)
    const stalePersist = await rpc('yehja_payment_persist_ticket', { p_transaction_id: 'pay-lease-1', p_claim_token: 'tok-A', p_provider_payment_token: 'ticket-stale', p_provider_transaction_id: 'trk-stale', p_redirect_url: 'https://pay.invalid/stale' })
    assertEquals(stalePersist.ok, false)
    assertEquals(stalePersist.json.code, 'P0037')
    assertEquals(stub.txs[0].provider_payment_token, null)
    const okPersist = await rpc('yehja_payment_persist_ticket', { p_transaction_id: 'pay-lease-1', p_claim_token: 'tok-B', p_provider_payment_token: 'ticket-B', p_provider_transaction_id: 'trk-B', p_redirect_url: 'https://pay.invalid/redirect' })
    assertEquals(okPersist.ok, true)
    assertEquals(stub.txs[0].provider_payment_token, 'ticket-B')
    const staleTransition = await rpc('yehja_payment_set_status_with_lease', { p_transaction_id: 'pay-lease-1', p_expected_statuses: ['payment_requested'], p_new_status: 'redirect_pending', p_failure_code: null, p_safe_message: null, p_claim_token: 'tok-A' })
    assertEquals(staleTransition.ok, false)
    assertEquals(stub.txs[0].status, 'payment_requested')
    const okTransition = await rpc('yehja_payment_set_status_with_lease', { p_transaction_id: 'pay-lease-1', p_expected_statuses: ['payment_requested'], p_new_status: 'redirect_pending', p_failure_code: null, p_safe_message: null, p_claim_token: 'tok-B' })
    assertEquals(okTransition.ok, true)
    assertEquals(stub.txs[0].status, 'redirect_pending')
    assertEquals(stub.txs[0].lease_token, null)
  } finally {
    globalThis.fetch = ORIGINAL_FETCH
  }
})

const seedDigipayVerifiedTx = (id = 'pay-dp-1', status = 'verified', over: Row = {}) => {
  const row: Row = {
    id, order_id: 'ord-1', user_id: 'prof-p1', provider_key: 'digipay', environment: 'live', status,
    amount: 250000, currency: 'IRT', provider_amount: 2500000, provider_currency: 'IRR',
    merchant_reference: 'yh-YHJ-1001-dpref001', idempotency_key: 'payidem-dpseed-001',
    provider_transaction_id: 'trk-1', provider_payment_token: null, provider_reference: null,
    redirect_url: 'https://pay.invalid/redirect', purchase_type: '11',
    callback_received_at: '2026-01-01T00:00:00Z', verified_at: '2026-01-01T00:00:00Z', settled_at: null,
    failure_code: null, safe_failure_message: null, lease_token: null, lease_expires_at: null,
    created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', ...over,
  }
  stub.txs.push(row)
  return row
}

const seedRefundRow = (over: Row) => {
  const row: Row = {
    order_id: 'ord-1', provider_key: 'digipay', currency: 'IRT', provider_currency: 'IRR',
    provider_reference: null, safe_failure_message: null,
    created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', ...over,
  }
  stub.refunds.push(row)
  return row
}

Deno.test('A3 mock: loser reservation PATCH is checked with retry — no provider call for loser, no falsely pending loser row', async () => {
  resetAll()
  seedDigipayLive()
  seedDigipayVerifiedTx()
  stub.refundReadDelayMs = 50 // both prior-refund snapshots are taken while empty
  stub.refundReserveDelayMs = 40 // both guarded reserve transitions are in flight together
  stub.refundDelayMs = 300 // winner stays inside the provider call while the loser is resolved
  stub.failRefundPatchCount = 1 // the loser's first marking PATCH fails; its retry must succeed
  const [r1, r2] = await Promise.all([
    call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'pay-dp-1', amountToman: 50000, idempotencyKey: 'rfkey-a3patch-001' } }),
    call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'pay-dp-1', amountToman: 50000, idempotencyKey: 'rfkey-a3patch-002' } }),
  ])
  assertEquals([r1.status, r2.status].sort(), [200, 409])
  const loserRes = [r1, r2].find((r) => r.status === 409)!
  assertEquals((loserRes.json as Record<string, unknown>)?.code, 'REFUND_RESERVATION_CONFLICT')
  const winnerRes = [r1, r2].find((r) => r.status === 200)!
  const winnerId = String(((winnerRes.json as Record<string, unknown>)?.refund as Row)?.id)
  assertEquals(digiRefundPosts(), 1) // exactly ONE provider call (winner only; loser never reached the provider)
  const failedRows = stub.refunds.filter((r) => r.status === 'failed')
  assertEquals(failedRows.length, 1) // loser is marked failed — never left falsely pending
  assert(failedRows[0].id !== winnerId, 'the failed row must be the loser, not the winner')
  assertEquals(stub.refunds.filter((r) => r.status === 'processing').length, 1)
  assertEquals(stub.refunds.filter((r) => r.status === 'pending').length, 0)
  assertEquals(stub.txs[0].status, 'refund_pending') // winner's reservation is held
})

Deno.test('A3 mock: loser marking PATCH failing twice surfaces REFUND_PERSIST_FAILED (502) instead of a false conflict success', async () => {
  resetAll()
  seedDigipayLive()
  seedDigipayVerifiedTx()
  stub.refundReadDelayMs = 50
  stub.refundReserveDelayMs = 40
  stub.refundDelayMs = 300
  stub.failRefundPatchCount = 2 // both loser PATCH attempts fail
  const [r1, r2] = await Promise.all([
    call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'pay-dp-1', amountToman: 50000, idempotencyKey: 'rfkey-a3pfail-001' } }),
    call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'pay-dp-1', amountToman: 50000, idempotencyKey: 'rfkey-a3pfail-002' } }),
  ])
  assertEquals([r1.status, r2.status].sort(), [200, 502])
  const loserRes = [r1, r2].find((r) => r.status === 502)!
  assertEquals((loserRes.json as Record<string, unknown>)?.code, 'REFUND_PERSIST_FAILED')
  const loserId = String((loserRes.json as Record<string, unknown>)?.refundId)
  assertEquals(digiRefundPosts(), 1) // loser made no provider call even though its marking failed
  const loserRow = stub.refunds.find((r) => r.id === loserId)!
  assert(loserRow, 'loser row must be identifiable from the 502 refundId')
  // Residual (documented): with persistence itself failing, the row stays
  // pending and visible for reconciliation — it is surfaced, never hidden
  // behind a false success. The winner is untouched.
  assertEquals(loserRow.status, 'pending')
  assertEquals(stub.refunds.filter((r) => r.status === 'processing').length, 1)
  assertEquals(stub.txs[0].status, 'refund_pending')
})

Deno.test('A3 mock: definite provider failure restores parent from fresh state (partially_refunded, never verified)', async () => {
  resetAll()
  seedDigipayLive()
  seedDigipayVerifiedTx('pay-dp-1', 'partially_refunded')
  seedRefundRow({ id: 'rf-done', transaction_id: 'pay-dp-1', refund_reference: 'yh-rf-done', amount: 100000, provider_amount: 1000000, status: 'succeeded', idempotency_key: 'rfkey-done-00000001', provider_reference: 'rf-track-1' })
  stub.refundDefiniteError = true
  const r = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'pay-dp-1', amountToman: 50000, idempotencyKey: 'rfkey-a3restore01' } })
  assertEquals(r.status, 502)
  assertEquals(digiRefundPosts(), 1)
  const failed = stub.refunds.find((r) => r.idempotency_key === 'rfkey-a3restore01')!
  assertEquals(failed.status, 'failed')
  assertEquals(stub.txs[0].status, 'partially_refunded') // correct fresh state from the succeeded refund — NOT verified
})

Deno.test('A3 mock: definite failure restore never overwrites a newer sibling refund reservation', async () => {
  resetAll()
  seedDigipayLive()
  seedDigipayVerifiedTx('pay-dp-1', 'verified')
  stub.refundDefiniteError = true
  stub.refundDelayMs = 300 // first refund stays inside the provider call
  const firstP = call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'pay-dp-1', amountToman: 50000, idempotencyKey: 'rfkey-a3sibling01' } })
  for (let i = 0; i < 400 && !(stub.txs[0].status === 'refund_pending' && digiRefundPosts() === 1); i++) await sleep(5)
  assertEquals(stub.txs[0].status, 'refund_pending')
  assertEquals(digiRefundPosts(), 1)
  // A concurrent worker's refund row lands while the first is in flight: the
  // first refund's definite-failure restore must see it and leave the parent
  // reserved (refund_pending) instead of restoring verified/partially_refunded.
  seedRefundRow({ id: 'rf-sibling-live', transaction_id: 'pay-dp-1', refund_reference: 'yh-rf-sib', amount: 40000, provider_amount: 400000, status: 'pending', idempotency_key: 'rfkey-a3sibling02' })
  const first = await firstP
  assertEquals(first.status, 502)
  const firstRow = stub.refunds.find((r) => r.idempotency_key === 'rfkey-a3sibling01')!
  assertEquals(firstRow.status, 'failed')
  assertEquals(stub.txs[0].status, 'refund_pending') // sibling reservation NOT overwritten
  assertEquals(stub.refunds.find((r) => r.id === 'rf-sibling-live')!.status, 'pending')
})

Deno.test('A4 mock: overlapping same-key refund_create calls return the same refund, one provider call; a distinct key then works normally', async () => {
  resetAll()
  seedDigipayLive()
  seedDigipayVerifiedTx()
  stub.refundInsertDelayMs = 200 // both pass the idempotency pre-check before either insert lands
  const body = { transactionId: 'pay-dp-1', amountToman: 50000, idempotencyKey: 'rfkey-a4overlap01' }
  const [r1, r2] = await Promise.all([
    call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body }),
    call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body }),
  ])
  assertEquals(r1.status, 200) // deterministic dedupe — never a spurious 502
  assertEquals(r2.status, 200)
  const j1 = r1.json as Record<string, unknown>
  const j2 = r2.json as Record<string, unknown>
  const id1 = String((j1.refund as Row)?.id)
  const id2 = String((j2.refund as Row)?.id)
  assertEquals(id1, id2)
  assertEquals([j1.deduplicated === true, j2.deduplicated === true].filter(Boolean).length, 1)
  assertEquals(digiRefundPosts(), 1) // exactly one provider refund
  assertEquals(stub.refunds.filter((r) => r.idempotency_key === 'rfkey-a4overlap01').length, 1)
  assertEquals(stub.refunds[0].status, 'processing')
  // Resolve via inquiry -> partially_refunded (500k of 2500k Rial succeeded).
  const st = await call('payment_refund_status', { tok: 'tok-owner1', method: 'POST', body: { refundId: id1 } })
  assertEquals(st.status, 200)
  assertEquals((st.json as Record<string, unknown>)?.status, 'succeeded')
  assertEquals(stub.txs[0].status, 'partially_refunded')
  // A different key still works normally afterwards (refund of the remainder).
  const r3 = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'pay-dp-1', amountToman: 200000, idempotencyKey: 'rfkey-a4overlap02' } })
  assertEquals(r3.status, 200)
  assertEquals(digiRefundPosts(), 2)
  const id3 = String(((r3.json as Record<string, unknown>)?.refund as Row)?.id)
  const st3 = await call('payment_refund_status', { tok: 'tok-owner1', method: 'POST', body: { refundId: id3 } })
  assertEquals((st3.json as Record<string, unknown>)?.status, 'succeeded')
  assertEquals(stub.txs[0].status, 'refunded')
})

Deno.test('A4 mock: same key against another transaction or with a different amount is 409 and never leaks the other record', async () => {
  resetAll()
  seedDigipayLive()
  seedDigipayVerifiedTx('pay-dp-1', 'verified')
  seedDigipayVerifiedTx('another-tx', 'verified', { merchant_reference: 'yh-YHJ-1002-other1', order_id: 'ord-2', idempotency_key: 'payidem-dpseed-002' })
  const ok = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'pay-dp-1', amountToman: 50000, idempotencyKey: 'rfkey-a4scope-001' } })
  assertEquals(ok.status, 200)
  const origId = String(((ok.json as Record<string, unknown>)?.refund as Row)?.id)
  // Same key, different transaction => 409; the other transaction's refund is not returned.
  const cross = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'another-tx', amountToman: 50000, idempotencyKey: 'rfkey-a4scope-001' } })
  assertEquals(cross.status, 409)
  assertEquals((cross.json as Record<string, unknown>)?.code, 'IDEMPOTENCY_KEY_REUSED')
  assertEquals((cross.json as Record<string, unknown>)?.refund, undefined)
  assert(String(JSON.stringify(cross.json)).indexOf(origId) === -1, 'cross-transaction replay must not leak the existing refund')
  // Same key, same transaction, different amount => 409.
  const amt = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'pay-dp-1', amountToman: 60000, idempotencyKey: 'rfkey-a4scope-001' } })
  assertEquals(amt.status, 409)
  assertEquals((amt.json as Record<string, unknown>)?.code, 'IDEMPOTENCY_KEY_REUSED')
  assertEquals(digiRefundPosts(), 1) // still only the original provider call
  assertEquals(stub.refunds.length, 1)
})

Deno.test('A4 mock: sequential same-key replay returns the original refund without a second provider call (N-4 regression)', async () => {
  resetAll()
  seedDigipayLive()
  seedDigipayVerifiedTx()
  const first = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'pay-dp-1', amountToman: 50000, idempotencyKey: 'rfkey-a4iso-00001' } })
  assertEquals(first.status, 200)
  const replay = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'pay-dp-1', amountToman: 50000, idempotencyKey: 'rfkey-a4iso-00001' } })
  assertEquals(replay.status, 200)
  assertEquals((replay.json as Record<string, unknown>)?.deduplicated, true)
  assertEquals(String(((replay.json as Record<string, unknown>)?.refund as Row)?.id), String(((first.json as Record<string, unknown>)?.refund as Row)?.id))
  assertEquals(digiRefundPosts(), 1)
  assertEquals(stub.refunds.length, 1)
})

// ─────────────────── Final hardening: F-A2-1 intent boundary, F-A3-1 recovery, F-A3-2 restore retry ───────────────────

Deno.test('F-A2-1 mock: intent recorded — reclaim after expiry is denied P0038 to reconciliation, exactly one provider request total', async () => {
  resetAll()
  seedDigipayLive()
  stub.ticketDelayMs = 500 // worker A is inside the provider ticket call (intent already recorded)
  const aP = call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-fa1a-001' } })
  for (let i = 0; i < 400 && !stub.ticketEntered; i++) await sleep(5)
  assertEquals(stub.ticketEntered, true)
  assertEquals(stub.txs[0].status, 'payment_requested')
  assert(String(stub.txs[0].provider_call_intent_token ?? '').length > 0, 'A must have durably recorded intent before the provider call')
  // A's lease expires while it is paused inside the provider call.
  stub.txs[0].lease_expires_at = new Date(Date.now() - 1000).toISOString()
  // B attempts recovery with a different key: must NOT issue a second provider
  // request; the transaction is routed to reconciliation (P0038).
  const bRes = await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-fa1b-002' } })
  assertEquals(bRes.status, 200)
  assertEquals((bRes.json as Record<string, unknown>)?.deduplicated, true)
  assertEquals((bRes.json as Record<string, unknown>)?.status, 'reconciliation_required')
  assertEquals(digiTicketCalls(), 1) // B made NO provider call
  assertEquals(stub.txs[0].status, 'reconciliation_required')
  assertEquals(stub.txs[0].failure_code, 'PAYMENT_CREATE_UNCERTAIN')
  assertEquals(stub.txs[0].lease_token, null)
  assertEquals(stub.txs[0].provider_call_intent_token, null)
  // A resumes with its (single) provider result: persist is rejected, state intact.
  const aRes = await aP
  assertEquals(aRes.status, 200)
  assertEquals((aRes.json as Record<string, unknown>)?.deduplicated, true)
  assertEquals((aRes.json as Record<string, unknown>)?.status, 'reconciliation_required')
  assertEquals(digiTicketCalls(), 1) // exactly ONE external create request ever
  assertEquals(stub.txs[0].provider_payment_token, null) // stale ticket never persisted
  assertEquals(stub.txs.length, 1)
})

Deno.test('F-A2-1 mock: worker paused after claim but before intent never reaches the provider after losing ownership', async () => {
  resetAll()
  seedDigipayLive()
  stub.delayNextClaimMs = 700 // A's claim is granted but its handler is suspended before recording intent
  const aP = call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-fa2a-001' } })
  for (let i = 0; i < 400 && !String(stub.txs[0]?.lease_token ?? ''); i++) await sleep(5)
  assert(String(stub.txs[0].lease_token ?? '').length > 0, 'A claim must be granted during the pause')
  assertEquals(stub.txs[0].provider_call_intent_token ?? null, null) // A has NOT recorded intent yet
  // Lease expires during A's pause; B reclaims (no intent outstanding), records
  // its own intent, calls the provider once and completes.
  stub.txs[0].lease_expires_at = new Date(Date.now() - 1000).toISOString()
  const bRes = await call('payment_create', { tok: 'tok-p1', method: 'POST', body: { providerId: 'digipay', orderId: 'ord-1', idempotencyKey: 'payidem-fa2b-002' } })
  assertEquals(bRes.status, 200)
  assertEquals((bRes.json as Record<string, unknown>)?.redirectUrl, 'https://pay.invalid/redirect')
  assertEquals(digiTicketCalls(), 1)
  assertEquals(stub.txs[0].provider_payment_token, 'ticket-1')
  // A resumes: intent recording must fail (lease lost / state completed) and A
  // must NEVER initiate a provider request.
  const aRes = await aP
  assertEquals(aRes.status, 200)
  assertEquals((aRes.json as Record<string, unknown>)?.deduplicated, true)
  assertEquals((aRes.json as Record<string, unknown>)?.status, 'redirect_pending')
  assertEquals(digiTicketCalls(), 1) // still exactly one — A never called the provider
  assertEquals(stub.txs[0].provider_payment_token, 'ticket-1') // B's ticket intact
  assertEquals(stub.txs[0].status, 'redirect_pending')
})

Deno.test('F-A2-1 mock: intent RPC semantics — owner-only, idempotent for owner, expired/stale denied', async () => {
  resetAll()
  seedDigipayLive()
  stub.txs.push({
    id: 'pay-intent-1', order_id: 'ord-1', user_id: 'prof-p1', provider_key: 'digipay', environment: 'live', status: 'created',
    amount: 250000, currency: 'IRT', provider_amount: 2500000, provider_currency: 'IRR',
    merchant_reference: 'yh-YHJ-1001-intent001', idempotency_key: 'payidem-fa2rpc-01',
    provider_transaction_id: null, provider_payment_token: null, provider_reference: null,
    redirect_url: null, purchase_type: null, callback_received_at: null, verified_at: null, settled_at: null,
    failure_code: null, safe_failure_message: null, lease_token: null, lease_expires_at: null,
    provider_call_intent_token: null, provider_call_intended_at: null,
    created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
  })
  globalThis.fetch = myFetch
  try {
    const rpc = async (name: string, body: Row) => {
      const res = await fetch('https://stub.invalid/rest/v1/rpc/' + name, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      return { ok: res.ok, status: res.status, json: (await res.json().catch(() => ({}))) as Row }
    }
    // Intent before claim must fail (no live lease).
    const early = await rpc('yehja_payment_record_call_intent', { p_transaction_id: 'pay-intent-1', p_claim_token: 'tok-A' })
    assertEquals(early.ok, false)
    assertEquals(early.json.code, 'P0037')
    const claimA = await rpc('yehja_payment_claim_creation', { p_transaction_id: 'pay-intent-1', p_expected_statuses: ['created'], p_new_status: 'payment_requested', p_claim_token: 'tok-A', p_lease_seconds: 120 })
    assertEquals(claimA.ok, true)
    const intentA = await rpc('yehja_payment_record_call_intent', { p_transaction_id: 'pay-intent-1', p_claim_token: 'tok-A' })
    assertEquals(intentA.ok, true)
    const intendedAt = String(stub.txs[0].provider_call_intended_at)
    const intentAgain = await rpc('yehja_payment_record_call_intent', { p_transaction_id: 'pay-intent-1', p_claim_token: 'tok-A' })
    assertEquals(intentAgain.ok, true) // same-token idempotent
    assertEquals(String(stub.txs[0].provider_call_intended_at), intendedAt) // first intent retained
    const intentB = await rpc('yehja_payment_record_call_intent', { p_transaction_id: 'pay-intent-1', p_claim_token: 'tok-B' })
    assertEquals(intentB.ok, false) // non-owner denied while lease live
    assertEquals(intentB.json.code, 'P0037')
    // Lease expires: owner intent now denied; B claim denied P0038 → reconciliation.
    stub.txs[0].lease_expires_at = new Date(Date.now() - 1000).toISOString()
    const intentExpired = await rpc('yehja_payment_record_call_intent', { p_transaction_id: 'pay-intent-1', p_claim_token: 'tok-A' })
    assertEquals(intentExpired.ok, false)
    assertEquals(intentExpired.json.code, 'P0037')
    const claimB = await rpc('yehja_payment_claim_creation', { p_transaction_id: 'pay-intent-1', p_expected_statuses: ['payment_requested'], p_new_status: 'payment_requested', p_claim_token: 'tok-B', p_lease_seconds: 120 })
    assertEquals(claimB.ok, true) // ambiguous routing returns a result, not an error
    assertEquals(claimB.json.ambiguous, true)
    assertEquals(claimB.json.status, 'reconciliation_required')
    assertEquals(stub.txs[0].status, 'reconciliation_required')
    assertEquals(stub.txs[0].failure_code, 'PAYMENT_CREATE_UNCERTAIN')
    assertEquals(stub.txs[0].lease_token, null)
    assertEquals(stub.txs[0].provider_call_intent_token, null)
    const stalePersist = await rpc('yehja_payment_persist_ticket', { p_transaction_id: 'pay-intent-1', p_claim_token: 'tok-A', p_provider_payment_token: 'ticket-stale', p_provider_transaction_id: 'trk-stale', p_redirect_url: 'https://pay.invalid/stale' })
    assertEquals(stalePersist.ok, false)
    assertEquals(stub.txs[0].provider_payment_token, null)
  } finally {
    globalThis.fetch = ORIGINAL_FETCH
  }
})

Deno.test('F-A3-1 mock: owner recovery resolves a stuck pending loser (provider NOT_FOUND), CAS-safe, replay + same-key rules hold', async () => {
  resetAll()
  seedDigipayLive()
  seedDigipayVerifiedTx()
  stub.txs[0].status = 'refund_pending' // winner owns the reservation
  seedRefundRow({ id: 'rf-win', transaction_id: 'pay-dp-1', refund_reference: 'yh-rf-win', amount: 50000, provider_amount: 500000, status: 'processing', idempotency_key: 'rfkey-fa3win-0001', provider_reference: 'rf-track-1' })
  seedRefundRow({ id: 'rf-lose', transaction_id: 'pay-dp-1', refund_reference: 'yh-rf-lose', amount: 50000, provider_amount: 500000, status: 'pending', idempotency_key: 'rfkey-fa3lose001' })
  stub.refundInquiryNotFound = true // provider definitively has no such refund
  const rec = await call('payment_refund_recover', { tok: 'tok-owner1', method: 'POST', body: { refundId: 'rf-lose' } })
  assertEquals(rec.status, 200)
  assertEquals((rec.json as Record<string, unknown>)?.recovered, true)
  assertEquals((rec.json as Record<string, unknown>)?.status, 'failed')
  assertEquals(stub.refunds.find((r) => r.id === 'rf-lose')!.status, 'failed')
  assertEquals(stub.txs[0].status, 'refund_pending') // winner sibling still owns reservation
  assertEquals(digiRefundInquiries(), 1) // exactly one read-only inquiry
  assertEquals(digiRefundPosts(), 0) // recovery never moves money / never calls refund POST
  // Idempotent replay of recovery on the now-terminal row: no provider call.
  const rec2 = await call('payment_refund_recover', { tok: 'tok-owner1', method: 'POST', body: { refundId: 'rf-lose' } })
  assertEquals(rec2.status, 200)
  assertEquals((rec2.json as Record<string, unknown>)?.deduplicated, true)
  assertEquals((rec2.json as Record<string, unknown>)?.recovered, false)
  assertEquals(digiRefundInquiries(), 1)
  // Winner resolves via normal inquiry → partially_refunded (500k of 2500k succeeded).
  stub.refundInquiryNotFound = false
  const stWin = await call('payment_refund_status', { tok: 'tok-owner1', method: 'POST', body: { refundId: 'rf-win' } })
  assertEquals(stWin.status, 200)
  assertEquals(stub.txs[0].status, 'partially_refunded')
  // Same-key replay returns the recovered terminal refund without a provider call.
  const replay = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'pay-dp-1', amountToman: 50000, idempotencyKey: 'rfkey-fa3lose001' } })
  assertEquals(replay.status, 200)
  assertEquals((replay.json as Record<string, unknown>)?.deduplicated, true)
  assertEquals(String(((replay.json as Record<string, unknown>)?.refund as Row)?.id), 'rf-lose')
  assertEquals(digiRefundPosts(), 0)
  // Same key with a different amount stays a deterministic 409.
  const mismatch = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'pay-dp-1', amountToman: 60000, idempotencyKey: 'rfkey-fa3lose001' } })
  assertEquals(mismatch.status, 409)
  assertEquals((mismatch.json as Record<string, unknown>)?.code, 'IDEMPOTENCY_KEY_REUSED')
  // A fresh key can refund the remaining balance exactly once (loser amount freed by recovery).
  const fresh = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'pay-dp-1', amountToman: 200000, idempotencyKey: 'rfkey-fa3fresh01' } })
  assertEquals(fresh.status, 200)
  assertEquals(digiRefundPosts(), 1)
})

Deno.test('F-A3-1 mock: recovery refuses too-early rows, provider-existing refunds, processing rows, and non-owners', async () => {
  resetAll()
  seedDigipayLive()
  seedDigipayVerifiedTx()
  stub.txs[0].status = 'refund_pending'
  seedRefundRow({ id: 'rf-recent', transaction_id: 'pay-dp-1', refund_reference: 'yh-rf-recent', amount: 50000, provider_amount: 500000, status: 'pending', idempotency_key: 'rfkey-fa3recent1', created_at: new Date().toISOString() })
  stub.refundInquiryNotFound = true
  const tooEarly = await call('payment_refund_recover', { tok: 'tok-owner1', method: 'POST', body: { refundId: 'rf-recent' } })
  assertEquals(tooEarly.status, 409)
  assertEquals((tooEarly.json as Record<string, unknown>)?.code, 'RECOVERY_TOO_EARLY')
  assertEquals(digiRefundInquiries(), 0) // age gate runs before any provider interaction
  assertEquals(stub.refunds.find((r) => r.id === 'rf-recent')!.status, 'pending')
  // Age the row, but now the provider DOES have the refund -> recovery refused.
  stub.refunds.find((r) => r.id === 'rf-recent')!.created_at = '2026-01-01T00:00:00Z'
  stub.refundInquiryNotFound = false
  const exists = await call('payment_refund_recover', { tok: 'tok-owner1', method: 'POST', body: { refundId: 'rf-recent' } })
  assertEquals(exists.status, 409)
  assertEquals((exists.json as Record<string, unknown>)?.code, 'REFUND_EXISTS_AT_PROVIDER')
  assertEquals(stub.refunds.find((r) => r.id === 'rf-recent')!.status, 'pending')
  // Non-owner is forbidden outright.
  const forbidden = await call('payment_refund_recover', { tok: 'tok-p1', method: 'POST', body: { refundId: 'rf-recent' } })
  assertEquals(forbidden.status, 403)
  // Processing rows are out of scope (normal inquiry owns them).
  seedRefundRow({ id: 'rf-proc', transaction_id: 'pay-dp-1', refund_reference: 'yh-rf-proc', amount: 50000, provider_amount: 500000, status: 'processing', idempotency_key: 'rfkey-fa3proc-001', provider_reference: 'rf-track-1' })
  const notApplicable = await call('payment_refund_recover', { tok: 'tok-owner1', method: 'POST', body: { refundId: 'rf-proc' } })
  assertEquals(notApplicable.status, 409)
  assertEquals((notApplicable.json as Record<string, unknown>)?.code, 'REFUND_RECOVERY_NOT_APPLICABLE')
})

Deno.test('F-A3-1 mock: recovery restores the parent when no sibling refund owns the reservation', async () => {
  resetAll()
  seedDigipayLive()
  seedDigipayVerifiedTx()
  stub.txs[0].status = 'refund_pending'
  seedRefundRow({ id: 'rf-solo', transaction_id: 'pay-dp-1', refund_reference: 'yh-rf-solo', amount: 50000, provider_amount: 500000, status: 'pending', idempotency_key: 'rfkey-fa3solo-001' })
  stub.refundInquiryNotFound = true
  const rec = await call('payment_refund_recover', { tok: 'tok-owner1', method: 'POST', body: { refundId: 'rf-solo' } })
  assertEquals(rec.status, 200)
  assertEquals((rec.json as Record<string, unknown>)?.recovered, true)
  assertEquals(stub.refunds.find((r) => r.id === 'rf-solo')!.status, 'failed')
  assertEquals(stub.txs[0].status, 'verified') // fresh recompute: nothing succeeded, tx never settled
})

Deno.test('F-A3-2 mock: transient parent-restore failure in inquiry surfaces 502 and terminal replay retries to success', async () => {
  resetAll()
  seedDigipayLive()
  seedDigipayVerifiedTx()
  stub.txs[0].status = 'refund_pending'
  seedRefundRow({ id: 'rf-a', transaction_id: 'pay-dp-1', refund_reference: 'yh-rf-a', amount: 250000, provider_amount: 2500000, status: 'processing', idempotency_key: 'rfkey-fa32a-00001', provider_reference: 'rf-track-1' })
  stub.refundInquiryStatus = 1 // provider: definitively failed
  stub.failParentRestoreCount = 1 // first parent transition fails transiently
  const st1 = await call('payment_refund_status', { tok: 'tok-owner1', method: 'POST', body: { refundId: 'rf-a' } })
  assertEquals(st1.status, 502)
  assertEquals((st1.json as Record<string, unknown>)?.code, 'REFUND_PERSIST_FAILED')
  assertEquals(stub.refunds.find((r) => r.id === 'rf-a')!.status, 'failed') // refund terminal-persisted
  assertEquals(stub.txs[0].status, 'refund_pending') // parent strictly NOT restored on failure
  // Replay of the terminal refund retries recomputation and succeeds — no provider call.
  const inquiriesBefore = digiRefundInquiries()
  const st2 = await call('payment_refund_status', { tok: 'tok-owner1', method: 'POST', body: { refundId: 'rf-a' } })
  assertEquals(st2.status, 200)
  assertEquals((st2.json as Record<string, unknown>)?.deduplicated, true)
  assertEquals((st2.json as Record<string, unknown>)?.status, 'failed')
  assertEquals(stub.txs[0].status, 'verified')
  assertEquals(digiRefundInquiries(), inquiriesBefore)
})

Deno.test('F-A3-2 mock: definite-failure restore failure in refund_create surfaces REFUND_PERSIST_FAILED, status replay then restores parent', async () => {
  resetAll()
  seedDigipayLive()
  seedDigipayVerifiedTx()
  stub.refundDefiniteError = true
  stub.failParentRestoreCount = 1
  const r = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'pay-dp-1', amountToman: 50000, idempotencyKey: 'rfkey-fa32b-0001' } })
  assertEquals(r.status, 502)
  assertEquals((r.json as Record<string, unknown>)?.code, 'REFUND_PERSIST_FAILED')
  const refundId = String((r.json as Record<string, unknown>)?.refundId)
  assertEquals(digiRefundPosts(), 1)
  assertEquals(stub.refunds.find((x) => x.id === refundId)!.status, 'failed')
  assertEquals(stub.txs[0].status, 'refund_pending') // not silently restored, not falsely verified
  stub.refundDefiniteError = false
  const replay = await call('payment_refund_status', { tok: 'tok-owner1', method: 'POST', body: { refundId } })
  assertEquals(replay.status, 200)
  assertEquals((replay.json as Record<string, unknown>)?.deduplicated, true)
  assertEquals(stub.txs[0].status, 'verified')
})

Deno.test('F-A3-2 mock: replaying an old terminal refund never overwrites a newer refund reservation', async () => {
  resetAll()
  seedDigipayLive()
  seedDigipayVerifiedTx()
  const rA = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'pay-dp-1', idempotencyKey: 'rfkey-fa32c-a001' } })
  assertEquals(rA.status, 200)
  const refundAId = String(((rA.json as Record<string, unknown>)?.refund as Row)?.id)
  stub.refundInquiryStatus = 1 // A definitively failed at provider
  const stA = await call('payment_refund_status', { tok: 'tok-owner1', method: 'POST', body: { refundId: refundAId } })
  assertEquals((stA.json as Record<string, unknown>)?.status, 'failed')
  assertEquals(stub.txs[0].status, 'verified') // reservation released exactly once
  stub.refundInquiryStatus = 0
  const rB = await call('payment_refund_create', { tok: 'tok-owner1', method: 'POST', body: { transactionId: 'pay-dp-1', idempotencyKey: 'rfkey-fa32c-b002' } })
  assertEquals(rB.status, 200)
  const refundBId = String(((rB.json as Record<string, unknown>)?.refund as Row)?.id)
  assertEquals(stub.txs[0].status, 'refund_pending') // B owns the reservation now
  const postsBefore = digiRefundPosts()
  const replayA = await call('payment_refund_status', { tok: 'tok-owner1', method: 'POST', body: { refundId: refundAId } })
  assertEquals(replayA.status, 200)
  assertEquals((replayA.json as Record<string, unknown>)?.deduplicated, true)
  assertEquals(stub.txs[0].status, 'refund_pending') // B reservation untouched by old replay recompute
  assertEquals(stub.refunds.find((x) => x.id === refundBId)!.status, 'processing')
  assertEquals(digiRefundPosts(), postsBefore)
  const stB = await call('payment_refund_status', { tok: 'tok-owner1', method: 'POST', body: { refundId: refundBId } })
  assertEquals((stB.json as Record<string, unknown>)?.status, 'succeeded')
  assertEquals(stub.txs[0].status, 'refunded')
})
