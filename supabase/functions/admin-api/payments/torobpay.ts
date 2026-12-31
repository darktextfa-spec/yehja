// TorobPay CPG adapter — independent implementation, BLOCKED until the
// official merchant API contract is supplied/confirmed by the owner.
//
// Findings (2026-12-08): no public official TorobPay CPG API reference was
// found. The official WooCommerce plugin "TorobPay for WooCommerce" v4.9.4
// (Torobpay, wordpress.org SVN trunk, supplementary source only per mission)
// targets https://cpg.torobpay.com/ with the same endpoint family as the
// generic online-credit protocol: OAuth password grant (scope
// online-merchant), eligible, token, verify, settle, status, cancel, update,
// list. Amounts are Iranian Rial. Whether settlement is mandatory for a
// given contract is ambiguous across sources, so this adapter is hard-gated:
// unless the owner confirms the official contract, every network operation
// returns BLOCKED_PENDING_OFFICIAL_SPEC and no provider call is made, and the
// provider can never become customer-available.
// See docs/payment-providers/torobpay-contract.md.

import {
  basicAuthHeader, joinUrl, tomanToRial, toInternationalMobile, toNationalMobile,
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
const BLOCKED_MSG = 'قرارداد رسمی API ترب‌پی هنوز در دسترس/تأیید نیست؛ هیچ فراخوانی به ارائه‌دهنده انجام نمی‌شود.'

export class TorobPayAdapter implements PaymentProvider {
  readonly key = 'torobpay' as const
  constructor(private readonly fetchFn: FetchFn = (input, init) => fetch(input, init)) {}

  getCapabilities(): ProviderCapabilities {
    return {
      providerKey: 'torobpay',
      contractStatus: 'blocked',
      contractSource: 'No public official CPG API reference found; official WooCommerce plugin v4.9.4 used as supplementary source only (wordpress.org SVN)',
      eligibility: true,
      createPayment: true,
      callback: true,
      verify: true,
      settle: true,
      settleRequired: true,
      statusInquiry: true,
      cancel: true,
      revert: false,
      update: true,
      refund: true,
      partialRefund: false,
      delivery: false,
      requiresIpWhitelist: true,
      amountsInRial: true,
      blockedOperations: ['checkEligibility', 'createPayment', 'verifyPayment', 'settlePayment', 'getPaymentStatus', 'cancelPayment', 'updatePayment', 'refundPayment', 'getRefundStatus'],
    }
  }

  private baseUrl(cfg: ProviderConfig): string {
    return (cfg.baseUrl || 'https://cpg.torobpay.com/').replace(/\/?$/, '/')
  }

  validateConfiguration(cfg: ProviderConfig): { valid: boolean; missing: string[] } {
    const missing: string[] = []
    for (const k of ['TOROBPAY_CLIENT_ID', 'TOROBPAY_CLIENT_SECRET', 'TOROBPAY_USERNAME', 'TOROBPAY_PASSWORD']) {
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
    if (!v.valid) return providerErr('NOT_CONFIGURED', 'پیکربندی ترب‌پی کامل نیست: ' + v.missing.join(', '))
    return null
  }

  private async tokenKey(cfg: ProviderConfig): Promise<string> {
    const fp = await credentialFingerprint([
      cfg.credentials.TOROBPAY_CLIENT_ID ?? '', cfg.credentials.TOROBPAY_CLIENT_SECRET ?? '',
      cfg.credentials.TOROBPAY_USERNAME ?? '', cfg.credentials.TOROBPAY_PASSWORD ?? '',
    ])
    return `torobpay:${cfg.environment}:${this.baseUrl(cfg)}:${fp}`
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
      username: cfg.credentials.TOROBPAY_USERNAME ?? '',
      password: cfg.credentials.TOROBPAY_PASSWORD ?? '',
    })
    const r = await providerFetchJson(this.fetchFn, joinUrl(this.baseUrl(cfg), 'api/online/v1/oauth/token'), {
      method: 'POST',
      headers: {
        Authorization: basicAuthHeader(cfg.credentials.TOROBPAY_CLIENT_ID ?? '', cfg.credentials.TOROBPAY_CLIENT_SECRET ?? ''),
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
    const headers: Record<string, string> = { ...(init.headers as Record<string, string> | undefined ?? {}), Authorization: 'Bearer ' + token }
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
    if (r.status === 401) return providerErr('PROVIDER_AUTH', 'احراز هویت ترب‌پی ناموفق بود.')
    if (r.json?.successful === true) return providerOk(asRecord(r.json.response))
    // Some CPG responses may omit the envelope on success in other versions;
    // that ambiguity is one reason this adapter stays blocked until confirmed.
    const e = asRecord(r.json?.errorData)
    const code = asString(e.errorCode) ?? asString(r.json?.code)
    const msg = asString(e.message) ?? asString(r.json?.message)
    return providerErr(code ? `TOROBPAY_${code}` : 'TOROBPAY_ERROR', msg ? msg.slice(0, 180) : 'عملیات ترب‌پی ناموفق بود.', r.status >= 500)
  }

  async checkEligibility(cfg: ProviderConfig, amountRial: number): Promise<ProviderOpResult<EligibilityData>> {
    const blocked = this.assertUsable(cfg)
    if (blocked) return blocked
    try {
      const r = await this.call(cfg, `api/online/offer/v1/eligible?amount=${encodeURIComponent(String(amountRial))}`, { method: 'GET' })
      const u = this.unwrap(r)
      if (!u.ok) return u
      return providerOk({
        eligible: u.data.eligible === true,
        titleFa: asString(u.data.title_message),
        descriptionFa: asString(u.data.description),
      })
    } catch (e) {
      return providerErr('PROVIDER_NETWORK', 'ارتباط با ترب‌پی ناموفق بود.', e instanceof ProviderNetworkError)
    }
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
    if (!input.items || input.items.length === 0) return providerErr('INVALID_CART', 'جزئیات سبد خرید برای ترب‌پی موجود نیست.')
    const { cart, shippingAmount } = this.buildCart(input, amountRial, discountRial)
    if (shippingAmount < 0) return providerErr('INVALID_CART', 'مجموع اقلام با مبلغ سفارش سازگار نیست.')
    const payload: Record<string, unknown> = {
      amount: amountRial,
      paymentMethodTypeDto: 'INSTALLMENT',
      returnURL: input.callbackUrl,
      transactionId: input.merchantReference,
      discountAmount: discountRial,
      cartList: [cart],
      customer_full_name: String(input.customerName ?? '').slice(0, 200),
      province: String(input.province ?? '').slice(0, 120),
      city: String(input.city ?? '').slice(0, 120),
      address: String(input.address ?? '').slice(0, 500),
      postalCode: String(input.postalCode ?? '').slice(0, 20),
    }
    const intl = toInternationalMobile(input.cellNumberFa)
    if (intl) payload.mobile = intl
    const national = toNationalMobile(input.cellNumberFa)
    if (national) payload.registration_phone_number = national
    try {
      const r = await this.call(cfg, 'api/online/payment/v1/token', { method: 'POST', body: JSON.stringify(payload) })
      const u = this.unwrap(r)
      if (!u.ok) return u
      const redirectUrl = asString(u.data.paymentPageUrl) ?? asString(u.data.url)
      if (!redirectUrl) return providerErr('TOROBPAY_BAD_RESPONSE', 'پاسخ ترب‌پی کامل نیست.')
      return providerOk({ redirectUrl, providerPaymentToken: asString(u.data.paymentToken), providerTransactionId: asString(u.data.transactionId) })
    } catch (e) {
      return providerErr('PROVIDER_NETWORK', 'ارتباط با ترب‌پی ناموفق بود.', e instanceof ProviderNetworkError)
    }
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
      purchaseType: null,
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
    try {
      const r = await this.call(cfg, 'api/online/payment/v1/verify', { method: 'POST', body: JSON.stringify({ paymentToken: input.providerPaymentToken }) })
      const u = this.unwrap(r)
      if (!u.ok) return u
      const amount = asFiniteNumber(u.data.amount)
      if (amount !== null && amount !== input.expectedAmountRial) {
        return providerErr('AMOUNT_MISMATCH', 'مبلغ پرداخت با مبلغ ثبت‌شده مطابقت ندارد.', true)
      }
      return providerOk({
        providerTransactionId: asString(u.data.transactionId) ?? input.merchantReference,
        providerReference: asString(u.data.transactionId),
        amountRial: amount,
      })
    } catch (e) {
      return providerErr('VERIFY_UNCERTAIN', 'نتیجهٔ تأیید نامشخص است.', e instanceof ProviderNetworkError)
    }
  }

  async settlePayment(cfg: ProviderConfig, ctx: { providerPaymentToken: string | null; merchantReference: string }): Promise<ProviderOpResult<{ providerReference: string | null }>> {
    const blocked = this.assertUsable(cfg)
    if (blocked) return blocked
    if (!ctx.providerPaymentToken) return providerErr('MISSING_PAYMENT_TOKEN', 'توکن پرداخت موجود نیست.', true)
    try {
      const r = await this.call(cfg, 'api/online/payment/v1/settle', { method: 'POST', body: JSON.stringify({ paymentToken: ctx.providerPaymentToken }) })
      const u = this.unwrap(r)
      if (!u.ok) return providerErr(u.code, u.message, u.uncertain === true || r.status >= 500)
      return providerOk({ providerReference: asString(u.data.transactionId) })
    } catch (e) {
      return providerErr('SETTLE_UNCERTAIN', 'نتیجهٔ تسویه نامشخص است.', e instanceof ProviderNetworkError)
    }
  }

  async getPaymentStatus(cfg: ProviderConfig, ctx: { providerPaymentToken: string | null; merchantReference: string }): Promise<ProviderOpResult<PaymentStatusData>> {
    const blocked = this.assertUsable(cfg)
    if (blocked) return blocked
    if (!ctx.providerPaymentToken) return providerErr('MISSING_PAYMENT_TOKEN', 'توکن پرداخت موجود نیست.', true)
    try {
      const r = await this.call(cfg, `api/online/payment/v1/status?paymentToken=${encodeURIComponent(ctx.providerPaymentToken)}`, { method: 'GET' })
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
    } catch (e) {
      return providerErr('PROVIDER_NETWORK', 'استعلام وضعیت ناموفق بود.', e instanceof ProviderNetworkError)
    }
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
      return providerErr('PARTIAL_REFUND_UNSUPPORTED', 'عودت جزئی ترب‌پی در قرارداد تأییدشده پشتیبانی نمی‌شود؛ فقط عودت کامل ممکن است.')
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
