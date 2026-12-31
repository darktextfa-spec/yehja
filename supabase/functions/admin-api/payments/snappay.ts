// SnappPay adapter — ARCHITECTURE-ONLY until the official contract is confirmed.
//
// The official SnappPay merchant API documentation is distributed inside the
// merchant portal (portal.snapppay.ir -> Technical Access), not publicly.
// Academy pages (academy.snapppay.ir, official) confirm: base URL
// https://api.snapppay.ir, credentials Client ID / Client Secret / Username /
// Password, and mandatory server-IP whitelisting. Endpoint paths and DTO
// shapes below are corroborated by multiple independent public sources and a
// widely circulated transcription, but they are NOT verified against the
// official portal document. Therefore every network operation is gated:
// unless the owner explicitly confirms the official contract
// (config.contractConfirmedByOwner), operations return
// BLOCKED_PENDING_OFFICIAL_SPEC and no provider call is made.
// See docs/payment-providers/snapppay-contract.md.

import {
  basicAuthHeader, joinUrl, tomanToRial, toInternationalMobile,
  type CreatePaymentData, type CreatePaymentInput, type EligibilityData, type FetchFn,
  type ParsedCallback, type PaymentProvider, type PaymentStatusData, type ProviderCapabilities,
  type ProviderConfig, type ProviderOpResult, type RefundPaymentData, type RefundPaymentInput,
  type RefundStatusData, type VerifyPaymentData, type VerifyPaymentInput,
  providerErr, providerOk,
} from './types.ts'
import {
  asFiniteNumber, asRecord, asString, credentialFingerprint, providerFetchJson, ProviderNetworkError,
  tokenCacheDelete, tokenCacheGet, tokenCacheSet,
} from './http.ts'

const BLOCKED = 'BLOCKED_PENDING_OFFICIAL_SPEC'
const BLOCKED_MSG = 'قرارداد رسمی API اسنپ‌پی هنوز از مستند رسمی پرتال پذیرندگان تأیید نشده است؛ هیچ فراخوانی به ارائه‌دهنده انجام نمی‌شود.'

export class SnappPayAdapter implements PaymentProvider {
  readonly key = 'snappay' as const
  constructor(private readonly fetchFn: FetchFn = (input, init) => fetch(input, init)) {}

  getCapabilities(): ProviderCapabilities {
    return {
      providerKey: 'snappay',
      contractStatus: 'blocked',
      contractSource: 'Official merchant docs are portal-gated (portal.snapppay.ir Technical Access); academy.snapppay.ir confirms base URL/credentials/IP whitelist only',
      eligibility: true,
      createPayment: true,
      callback: true,
      verify: true,
      settle: true,
      settleRequired: true,
      statusInquiry: true,
      cancel: true,
      revert: true,
      update: true,
      refund: true,
      partialRefund: false,
      delivery: false,
      requiresIpWhitelist: true,
      amountsInRial: true,
      blockedOperations: ['checkEligibility', 'createPayment', 'verifyPayment', 'settlePayment', 'getPaymentStatus', 'cancelPayment', 'revertPayment', 'updatePayment', 'refundPayment', 'getRefundStatus'],
    }
  }

  private baseUrl(cfg: ProviderConfig): string {
    return (cfg.baseUrl || 'https://api.snapppay.ir/').replace(/\/?$/, '/')
  }

  validateConfiguration(cfg: ProviderConfig): { valid: boolean; missing: string[] } {
    const missing: string[] = []
    for (const k of ['SNAPPAY_CLIENT_ID', 'SNAPPAY_CLIENT_SECRET', 'SNAPPAY_USERNAME', 'SNAPPAY_PASSWORD']) {
      if (!cfg.credentials[k]) missing.push(k)
    }
    if (!cfg.callbackUrl) missing.push('CALLBACK_URL')
    if (!cfg.contractConfirmedByOwner) missing.push('CONTRACT_NOT_CONFIRMED')
    if (!cfg.ipWhitelistedByOwner) missing.push('IP_NOT_WHITELISTED_CONFIRMED')
    return { valid: missing.length === 0, missing }
  }

  private assertUsable(cfg: ProviderConfig): ProviderOpResult<never> | null {
    if (!cfg.contractConfirmedByOwner) return providerErr(BLOCKED, BLOCKED_MSG)
    const v = this.validateConfiguration(cfg)
    if (!v.valid) return providerErr('NOT_CONFIGURED', 'پیکربندی اسنپ‌پی کامل نیست: ' + v.missing.join(', '))
    return null
  }

  private async tokenKey(cfg: ProviderConfig): Promise<string> {
    const fp = await credentialFingerprint([
      cfg.credentials.SNAPPAY_CLIENT_ID ?? '', cfg.credentials.SNAPPAY_CLIENT_SECRET ?? '',
      cfg.credentials.SNAPPAY_USERNAME ?? '', cfg.credentials.SNAPPAY_PASSWORD ?? '',
    ])
    return `snappay:${cfg.environment}:${this.baseUrl(cfg)}:${fp}`
  }

  private async bearerToken(cfg: ProviderConfig, forceRefresh = false): Promise<string | null> {
    const key = await this.tokenKey(cfg)
    if (!forceRefresh) {
      const cached = tokenCacheGet(key)
      if (cached) return cached
    } else tokenCacheDelete(key)
    const body = new URLSearchParams({
      grant_type: 'password',
      scope: 'online-merchant',
      username: cfg.credentials.SNAPPAY_USERNAME ?? '',
      password: cfg.credentials.SNAPPAY_PASSWORD ?? '',
    })
    const r = await providerFetchJson(this.fetchFn, joinUrl(this.baseUrl(cfg), 'api/online/v1/oauth/token'), {
      method: 'POST',
      headers: {
        Authorization: basicAuthHeader(cfg.credentials.SNAPPAY_CLIENT_ID ?? '', cfg.credentials.SNAPPAY_CLIENT_SECRET ?? ''),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    })
    if (r.status !== 200 || !r.json) return null
    const token = asString(r.json.access_token)
    if (!token) return null
    tokenCacheSet(key, token, asFiniteNumber(r.json.expires_in) ?? 3600)
    return token
  }

  private async call(cfg: ProviderConfig, path: string, init: RequestInit, retry401 = true): Promise<{ status: number; json: Record<string, unknown> | null }> {
    const token = await this.bearerToken(cfg)
    if (!token) return { status: 401, json: null }
    const headers: Record<string, string> = {
      ...(init.headers as Record<string, string> | undefined ?? {}),
      Authorization: 'Bearer ' + token,
      'User-Agent': 'SnappPay, ' + (cfg.credentials.SNAPPAY_CLIENT_ID ?? ''),
    }
    if (init.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json'
    const r = await providerFetchJson(this.fetchFn, joinUrl(this.baseUrl(cfg), path), { ...init, headers })
    if (r.status === 401 && retry401) {
      const fresh = await this.bearerToken(cfg, true)
      if (fresh) {
        headers.Authorization = 'Bearer ' + fresh
        return providerFetchJson(this.fetchFn, joinUrl(this.baseUrl(cfg), path), { ...init, headers })
      }
    }
    return r
  }

  private unwrap(r: { status: number; json: Record<string, unknown> | null }): ProviderOpResult<Record<string, unknown>> {
    if (r.status === 401) return providerErr('PROVIDER_AUTH', 'احراز هویت اسنپ‌پی ناموفق بود.')
    const successful = r.json?.successful === true
    if (r.status !== 200 || !successful) {
      const e = asRecord(r.json?.errorData)
      const msg = asString(e.message)
      const code = asString(e.errorCode)
      return providerErr(code ? `SNAPPAY_${code}` : 'SNAPPAY_ERROR', msg ? msg.slice(0, 180) : 'عملیات اسنپ‌پی ناموفق بود.')
    }
    return providerOk(asRecord(r.json?.response))
  }

  async checkEligibility(cfg: ProviderConfig, amountRial: number): Promise<ProviderOpResult<EligibilityData>> {
    const blocked = this.assertUsable(cfg)
    if (blocked) return blocked
    let r: { status: number; json: Record<string, unknown> | null }
    try {
      r = await this.call(cfg, `api/online/offer/v1/eligible?amount=${encodeURIComponent(String(amountRial))}`, { method: 'GET' })
    } catch (e) {
      return providerErr('PROVIDER_NETWORK', 'ارتباط با اسنپ‌پی ناموفق بود.', e instanceof ProviderNetworkError)
    }
    const u = this.unwrap(r)
    if (!u.ok) return u
    return providerOk({
      eligible: u.data.eligible === true,
      titleFa: asString(u.data.title_message),
      descriptionFa: asString(u.data.description),
    })
  }

  private buildCart(input: CreatePaymentInput, amountRial: number, discountRial: number) {
    const items = (input.items ?? []).slice(0, 200).map((it) => ({
      id: String(it.code).slice(0, 120),
      name: String(it.title).slice(0, 300),
      count: Math.max(1, Math.min(9999, Math.floor(it.qty))),
      amount: tomanToRial(it.unitPriceToman) ?? 0,
      category: String(it.category ?? '').slice(0, 200),
    }))
    const itemsSum = items.reduce((s, it) => s + it.amount * it.count, 0)
    // amount = cartTotal - discount; cartTotal includes shipping (tax assumed 0).
    const shippingAmount = amountRial + discountRial - itemsSum
    return {
      cart: {
        cartId: input.merchantReference,
        totalAmount: amountRial + discountRial,
        cartItems: items,
        taxAmount: 0,
        shippingAmount,
        isShipmentIncluded: true,
        isTaxIncluded: false,
      },
      shippingAmount,
    }
  }

  async createPayment(cfg: ProviderConfig, input: CreatePaymentInput): Promise<ProviderOpResult<CreatePaymentData>> {
    const blocked = this.assertUsable(cfg)
    if (blocked) return blocked
    const amountRial = tomanToRial(input.amountToman)
    const discountRial = tomanToRial(input.discountToman ?? 0)
    if (amountRial === null || amountRial <= 0 || discountRial === null) return providerErr('INVALID_AMOUNT', 'مبلغ نامعتبر است.')
    if (!input.items || input.items.length === 0) return providerErr('INVALID_CART', 'جزئیات سبد خرید برای اسنپ‌پی موجود نیست.')
    const { cart, shippingAmount } = this.buildCart(input, amountRial, discountRial)
    if (shippingAmount < 0) return providerErr('INVALID_CART', 'مجموع اقلام با مبلغ سفارش سازگار نیست.')
    const payload: Record<string, unknown> = {
      amount: amountRial,
      paymentMethodTypeDto: 'INSTALLMENT',
      returnURL: input.callbackUrl,
      transactionId: input.merchantReference,
      discountAmount: discountRial,
      cartList: [cart],
    }
    const mobile = toInternationalMobile(input.cellNumberFa)
    if (mobile) payload.mobile = mobile
    let r: { status: number; json: Record<string, unknown> | null }
    try {
      r = await this.call(cfg, 'api/online/payment/v1/token', { method: 'POST', body: JSON.stringify(payload) })
    } catch (e) {
      return providerErr('PROVIDER_NETWORK', 'ارتباط با اسنپ‌پی ناموفق بود.', e instanceof ProviderNetworkError)
    }
    const u = this.unwrap(r)
    if (!u.ok) return u
    const redirectUrl = asString(u.data.paymentPageUrl)
    if (!redirectUrl) return providerErr('SNAPPAY_BAD_RESPONSE', 'پاسخ اسنپ‌پی کامل نیست.')
    return providerOk({ redirectUrl, providerPaymentToken: asString(u.data.paymentToken), providerTransactionId: asString(u.data.transactionId) })
  }

  parseCallback(params: URLSearchParams): ParsedCallback {
    const state = params.get('state')
    const merchantReference = params.get('merchantReference')
    const transactionId = params.get('transactionId')
    let outcome: ParsedCallback['outcome'] = 'unknown'
    if (state === 'OK') outcome = 'success_hint'
    else if (state) outcome = 'failure_hint'
    else if (!merchantReference && !transactionId) outcome = 'cancel_hint'
    return {
      outcome,
      merchantReference,
      providerTransactionId: transactionId,
      providerPaymentToken: params.get('paymentToken'),
      callbackAmountRial: asFiniteNumber(params.get('amount')),
      purchaseType: params.get('paymentMethodTypeDto') ?? params.get('paymentMethodType'),
      safeFields: {
        state,
        transactionId,
        merchantReference,
        amount: asFiniteNumber(params.get('amount')),
      },
    }
  }

  async verifyPayment(cfg: ProviderConfig, input: VerifyPaymentInput): Promise<ProviderOpResult<VerifyPaymentData>> {
    const blocked = this.assertUsable(cfg)
    if (blocked) return blocked
    if (!input.providerPaymentToken) return providerErr('MISSING_PAYMENT_TOKEN', 'توکن پرداخت موجود نیست.', true)
    let r: { status: number; json: Record<string, unknown> | null }
    try {
      r = await this.call(cfg, 'api/online/payment/v1/verify', { method: 'POST', body: JSON.stringify({ paymentToken: input.providerPaymentToken }) })
    } catch (e) {
      return providerErr('VERIFY_UNCERTAIN', 'نتیجهٔ تأیید نامشخص است؛ وضعیت پرداخت بررسی شود.', e instanceof ProviderNetworkError)
    }
    const u = this.unwrap(r)
    if (!u.ok) return u
    // Cross-check the amount through Status when available (verify may be single-execution).
    const st = await this.getPaymentStatus(cfg, { providerPaymentToken: input.providerPaymentToken, merchantReference: input.merchantReference })
    if (st.ok && st.data.amountRial !== null && st.data.amountRial !== input.expectedAmountRial) {
      return providerErr('AMOUNT_MISMATCH', 'مبلغ پرداخت با مبلغ ثبت‌شده مطابقت ندارد.', true)
    }
    return providerOk({
      providerTransactionId: asString(u.data.transactionId) ?? input.merchantReference,
      providerReference: asString(u.data.transactionId),
      amountRial: st.ok ? st.data.amountRial : null,
    })
  }

  async settlePayment(cfg: ProviderConfig, ctx: { providerPaymentToken: string | null; merchantReference: string }): Promise<ProviderOpResult<{ providerReference: string | null }>> {
    const blocked = this.assertUsable(cfg)
    if (blocked) return blocked
    if (!ctx.providerPaymentToken) return providerErr('MISSING_PAYMENT_TOKEN', 'توکن پرداخت موجود نیست.', true)
    const once = async () => this.call(cfg, 'api/online/payment/v1/settle', { method: 'POST', body: JSON.stringify({ paymentToken: ctx.providerPaymentToken }) })
    try {
      const r = await once()
      const u = this.unwrap(r)
      if (u.ok) return providerOk({ providerReference: asString(u.data.transactionId) })
      // Uncertain settle: consult Status before any retry (official resilience pattern).
      const st = await this.getPaymentStatus(cfg, ctx)
      if (st.ok && st.data.mapped === 'settled') return providerOk({ providerReference: st.data.providerTransactionId })
      if (st.ok && st.data.mapped === 'verified') {
        const r2 = await once()
        const u2 = this.unwrap(r2)
        if (u2.ok) return providerOk({ providerReference: asString(u2.data.transactionId) })
      }
      return providerErr('SETTLE_UNCERTAIN', 'نتیجهٔ تسویه نامشخص است و نیازمند بررسی است.', true)
    } catch (e) {
      return providerErr('SETTLE_UNCERTAIN', 'نتیجهٔ تسویه نامشخص است و نیازمند بررسی است.', e instanceof ProviderNetworkError)
    }
  }

  async getPaymentStatus(cfg: ProviderConfig, ctx: { providerPaymentToken: string | null; merchantReference: string }): Promise<ProviderOpResult<PaymentStatusData>> {
    const blocked = this.assertUsable(cfg)
    if (blocked) return blocked
    if (!ctx.providerPaymentToken) return providerErr('MISSING_PAYMENT_TOKEN', 'توکن پرداخت موجود نیست.', true)
    let r: { status: number; json: Record<string, unknown> | null }
    try {
      r = await this.call(cfg, `api/online/payment/v1/status?paymentToken=${encodeURIComponent(ctx.providerPaymentToken)}`, { method: 'GET' })
    } catch (e) {
      return providerErr('PROVIDER_NETWORK', 'استعلام وضعیت ناموفق بود.', e instanceof ProviderNetworkError)
    }
    const u = this.unwrap(r)
    if (!u.ok) return u
    const raw = String(u.data.status ?? '')
    const mapped: PaymentStatusData['mapped'] =
      raw === 'SETTLE' ? 'settled' : raw === 'VERIFY' ? 'verified' : raw === 'REVERT' || raw === 'CANCEL' ? 'cancelled' : raw === 'FAILED' ? 'failed' : 'pending'
    return providerOk({
      rawStatus: raw,
      mapped,
      amountRial: asFiniteNumber(u.data.amount),
      providerTransactionId: asString(u.data.transactionId),
    })
  }

  async cancelPayment(cfg: ProviderConfig, ctx: { providerPaymentToken: string | null; merchantReference: string }): Promise<ProviderOpResult<{ providerReference: string | null }>> {
    const blocked = this.assertUsable(cfg)
    if (blocked) return blocked
    if (!ctx.providerPaymentToken) return providerErr('MISSING_PAYMENT_TOKEN', 'توکن پرداخت موجود نیست.', true)
    try {
      const r = await this.call(cfg, 'api/online/payment/v1/cancel', { method: 'POST', body: JSON.stringify({ paymentToken: ctx.providerPaymentToken }) })
      const u = this.unwrap(r)
      if (!u.ok) return u
      return providerOk({ providerReference: asString(u.data.transactionId) })
    } catch (e) {
      return providerErr('CANCEL_UNCERTAIN', 'نتیجهٔ لغو نامشخص است.', e instanceof ProviderNetworkError)
    }
  }

  async revertPayment(cfg: ProviderConfig, ctx: { providerPaymentToken: string | null; merchantReference: string }): Promise<ProviderOpResult<{ providerReference: string | null }>> {
    const blocked = this.assertUsable(cfg)
    if (blocked) return blocked
    if (!ctx.providerPaymentToken) return providerErr('MISSING_PAYMENT_TOKEN', 'توکن پرداخت موجود نیست.', true)
    try {
      const r = await this.call(cfg, 'api/online/payment/v1/revert', { method: 'POST', body: JSON.stringify({ paymentToken: ctx.providerPaymentToken }) })
      const u = this.unwrap(r)
      if (!u.ok) return u
      return providerOk({ providerReference: asString(u.data.transactionId) })
    } catch (e) {
      return providerErr('REVERT_UNCERTAIN', 'نتیجهٔ بازگشت نامشخص است.', e instanceof ProviderNetworkError)
    }
  }

  async updatePayment(cfg: ProviderConfig, input: CreatePaymentInput & { providerPaymentToken: string }): Promise<ProviderOpResult<{ providerReference: string | null }>> {
    const blocked = this.assertUsable(cfg)
    if (blocked) return blocked
    const amountRial = tomanToRial(input.amountToman)
    const discountRial = tomanToRial(input.discountToman ?? 0)
    if (amountRial === null || discountRial === null) return providerErr('INVALID_AMOUNT', 'مبلغ نامعتبر است.')
    const { cart, shippingAmount } = this.buildCart(input, amountRial, discountRial)
    if (shippingAmount < 0) return providerErr('INVALID_CART', 'مجموع اقلام با مبلغ سفارش سازگار نیست.')
    try {
      const r = await this.call(cfg, 'api/online/payment/v1/update', {
        method: 'POST',
        body: JSON.stringify({ amount: amountRial, paymentMethodTypeDto: 'INSTALLMENT', paymentToken: input.providerPaymentToken, discountAmount: discountRial, cartList: [cart] }),
      })
      const u = this.unwrap(r)
      if (!u.ok) return u
      return providerOk({ providerReference: asString(u.data.transactionId) })
    } catch (e) {
      return providerErr('PROVIDER_NETWORK', 'به‌روزرسانی سفارش ناموفق بود.', e instanceof ProviderNetworkError)
    }
  }

  async refundPayment(cfg: ProviderConfig, input: RefundPaymentInput): Promise<ProviderOpResult<RefundPaymentData>> {
    const blocked = this.assertUsable(cfg)
    if (blocked) return blocked
    if (input.amountRial !== input.fullAmountRial) {
      return providerErr('PARTIAL_REFUND_UNSUPPORTED', 'عودت جزئی اسنپ‌پی در قرارداد تأییدشده پشتیبانی نمی‌شود؛ فقط عودت کامل ممکن است.')
    }
    const c = await this.cancelPayment(cfg, { providerPaymentToken: input.providerPaymentToken, merchantReference: input.merchantReference })
    if (!c.ok) return c
    return providerOk({ providerReference: c.data.providerReference, registered: true })
  }

  async getRefundStatus(cfg: ProviderConfig, ctx: { refundReference: string; purchaseType: string | null; providerPaymentToken: string | null }): Promise<ProviderOpResult<RefundStatusData>> {
    const blocked = this.assertUsable(cfg)
    if (blocked) return blocked
    const st = await this.getPaymentStatus(cfg, { providerPaymentToken: ctx.providerPaymentToken, merchantReference: '' })
    if (!st.ok) return st
    if (st.data.mapped === 'cancelled') return providerOk({ status: 'succeeded', providerReference: st.data.providerTransactionId })
    if (st.data.mapped === 'settled') return providerOk({ status: 'processing', providerReference: st.data.providerTransactionId })
    return providerOk({ status: 'failed', providerReference: st.data.providerTransactionId })
  }
}
