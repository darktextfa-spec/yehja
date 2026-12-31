// DigiPay UPG adapter — implemented against the official DigiPay merchant
// documentation (https://www.mydigipay.com/developers/docs/upg/, fetched
// 2026-12-08; see docs/payment-providers/digipay-contract.md for the verified
// contract table-by-table). Amounts are Rial (IRR) on the wire.
//
// Verified lifecycle: OAuth password grant -> purchase ticket (type=11 UPG)
// -> callback (trackingCode/providerId/type/amount) -> verify (3-minute
// window, idempotent) -> delivery (CREDIT/BNPL only) -> refund + inquiry.
// No eligibility, settle, status-inquiry or reverse endpoints exist in the
// official UPG contract; those operations return UNSUPPORTED explicitly.

import {
  basicAuthHeader, joinUrl, tomanToRial, toNationalMobile,
  type CreatePaymentData, type CreatePaymentInput, type DeliverPaymentInput,
  type EligibilityData, type FetchFn, type ParsedCallback, type PaymentProvider,
  type PaymentStatusData, type ProviderCapabilities, type ProviderConfig,
  type ProviderOpResult, type RefundPaymentData, type RefundPaymentInput,
  type RefundStatusData, type VerifyPaymentData, type VerifyPaymentInput,
  providerErr, providerOk,
} from './types.ts'
import {
  asFiniteNumber, asRecord, asString, credentialFingerprint, providerFetchJson, ProviderNetworkError,
  tokenCacheDelete, tokenCacheGet, tokenCacheSet,
} from './http.ts'

export const DIGIPAY_LIVE_BASE_URL = 'https://api.mydigipay.com/digipay/api'
const DIGIPAY_VERSION = '2022-02-02'
const PURCHASE_TYPES = new Set(['5', '11', '13', '24']) // CREDIT, WALLET, BNPL, CREDIT-CARD (official table 12)
// Refund types (official table): 0=Debit, 11=Wallet, 5=Credit, 13=BNPL.
const REFUND_TYPE_BY_PURCHASE: Record<string, string> = { '11': '11', '5': '5', '13': '13', '24': '0' }

const DIGIPAY_ERRORS: Record<number, string> = {
  1054: 'ورودی نامعتبر است.',
  1103: 'این قابلیت برای پذیرنده یافت نشد.',
  1121: 'تراکنش یافت نشد.',
  6024: 'تراکنش تکراری است.',
  9000: 'اطلاعات خرید یافت نشد.',
  9001: 'توکن پرداخت معتبر نیست.',
  9003: 'خرید منقضی شده است.',
  9004: 'خرید در حال انجام است.',
  9005: 'خرید قابل پرداخت نیست.',
  9006: 'خطا در ارتباط با درگاه پرداخت.',
  9007: 'خرید با موفقیت انجام نشده است.',
  9008: 'این خرید قبلاً با داده‌های متفاوت ثبت شده است.',
  9009: 'مهلت تأیید تراکنش گذشته است.',
  9010: 'تأیید خرید ناموفق بود.',
  9011: 'نتیجهٔ تأیید خرید نامشخص است.',
  9012: 'وضعیت خرید برای این درخواست صحیح نیست.',
  9022: 'مجموع مبلغ عودت از مبلغ خرید بیشتر است.',
  9030: 'ورود شماره همراه برای کاربران ثبت‌نام‌شده الزامی است.',
  9031: 'اعطای تیکت برای این کاربر امکان‌پذیر نیست.',
  9035: 'این عملیات برای این خرید مجاز نیست.',
  6312: 'عودت برای این نوع درخواست غیرفعال است.',
  6313: 'عودت ناموفق بود؛ پس از بررسی علت دوباره تلاش کنید.',
  9036: 'کاربر مقصد احراز نشده است.',
  10205: 'مبلغ خارج از محدودهٔ مجاز این نوع عودت است.',
}

export class DigiPayAdapter implements PaymentProvider {
  readonly key = 'digipay' as const
  constructor(private readonly fetchFn: FetchFn = (input, init) => fetch(input, init)) {}

  getCapabilities(): ProviderCapabilities {
    return {
      providerKey: 'digipay',
      contractStatus: 'verified',
      contractSource: 'Official DigiPay UPG merchant documentation https://www.mydigipay.com/developers/docs/upg/ (fetched 2026-12-08)',
      eligibility: false,
      createPayment: true,
      callback: true,
      verify: true,
      settle: false,
      settleRequired: false,
      statusInquiry: false,
      cancel: false,
      revert: false,
      update: false,
      refund: true,
      partialRefund: true,
      delivery: true,
      requiresIpWhitelist: false,
      amountsInRial: true,
      blockedOperations: ['checkEligibility', 'settlePayment', 'getPaymentStatus', 'cancelPayment'],
    }
  }

  private baseUrl(cfg: ProviderConfig): string {
    if (cfg.baseUrl) return cfg.baseUrl.replace(/\/+$/, '')
    return cfg.environment === 'live' ? DIGIPAY_LIVE_BASE_URL : ''
  }

  validateConfiguration(cfg: ProviderConfig): { valid: boolean; missing: string[] } {
    const missing: string[] = []
    for (const k of ['DIGIPAY_USERNAME', 'DIGIPAY_PASSWORD', 'DIGIPAY_CLIENT_ID', 'DIGIPAY_CLIENT_SECRET']) {
      if (!cfg.credentials[k]) missing.push(k)
    }
    if (!this.baseUrl(cfg)) missing.push('ENDPOINT_SANDBOX_URL')
    if (!cfg.callbackUrl) missing.push('CALLBACK_URL')
    return { valid: missing.length === 0, missing }
  }

  private async tokenKey(cfg: ProviderConfig): Promise<string> {
    const fp = await credentialFingerprint([
      cfg.credentials.DIGIPAY_CLIENT_ID ?? '', cfg.credentials.DIGIPAY_CLIENT_SECRET ?? '',
      cfg.credentials.DIGIPAY_USERNAME ?? '', cfg.credentials.DIGIPAY_PASSWORD ?? '',
    ])
    return `digipay:${cfg.environment}:${this.baseUrl(cfg)}:${fp}`
  }

  private async bearerToken(cfg: ProviderConfig, forceRefresh = false): Promise<string | null> {
    const key = await this.tokenKey(cfg)
    if (!forceRefresh) {
      const cached = tokenCacheGet(key)
      if (cached) return cached
    } else {
      tokenCacheDelete(key)
    }
    const body = new FormData()
    body.append('username', cfg.credentials.DIGIPAY_USERNAME ?? '')
    body.append('password', cfg.credentials.DIGIPAY_PASSWORD ?? '')
    body.append('grant_type', 'password')
    const r = await providerFetchJson(this.fetchFn, joinUrl(this.baseUrl(cfg), 'oauth/token'), {
      method: 'POST',
      headers: { Authorization: basicAuthHeader(cfg.credentials.DIGIPAY_CLIENT_ID ?? '', cfg.credentials.DIGIPAY_CLIENT_SECRET ?? '') },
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
      'Digipay-Version': DIGIPAY_VERSION,
      Agent: 'WEB',
    }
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

  private errFrom(json: Record<string, unknown> | null, fallback: string) {
    const result = asRecord(json?.result)
    const status = asFiniteNumber(result.status)
    const code = status !== null ? `DIGIPAY_${status}` : 'DIGIPAY_ERROR'
    return providerErr(code, (status !== null && DIGIPAY_ERRORS[status]) || safeMessage(result.message) || fallback)
  }

  async checkEligibility(_cfg: ProviderConfig, _amountRial: number): Promise<ProviderOpResult<EligibilityData>> {
    return providerErr('UNSUPPORTED', 'دیجی‌پی endpoint بررسی واجد شرایط بودن ندارد؛ تصمیم نهایی هنگام ساخت تیکت خرید گرفته می‌شود.')
  }

  async createPayment(cfg: ProviderConfig, input: CreatePaymentInput): Promise<ProviderOpResult<CreatePaymentData>> {
    const v = this.validateConfiguration(cfg)
    if (!v.valid) return providerErr('NOT_CONFIGURED', 'پیکربندی دیجی‌پی کامل نیست: ' + v.missing.join(', '))
    const amountRial = tomanToRial(input.amountToman)
    const cell = toNationalMobile(input.cellNumberFa)
    if (amountRial === null || amountRial <= 0) return providerErr('INVALID_AMOUNT', 'مبلغ نامعتبر است.')
    if (!cell) return providerErr('INVALID_MOBILE', 'شمارهٔ همراه مشتری معتبر نیست.')
    if (!input.merchantReference || input.merchantReference.length > 100) return providerErr('INVALID_REFERENCE', 'شناسهٔ ارجاع معتبر نیست.')
    const payload: Record<string, unknown> = {
      amount: amountRial,
      cellNumber: cell,
      providerId: input.merchantReference,
      callbackUrl: input.callbackUrl,
    }
    if (input.items && input.items.length > 0) {
      payload.basketDetailsDto = {
        basketId: input.merchantReference.slice(0, 30),
        items: input.items.slice(0, 100).map((it) => ({
          productCode: String(it.code).slice(0, 100),
          brand: '',
          productType: 1,
          count: Math.max(1, Math.min(999, Math.floor(it.qty))),
        })),
      }
    }
    let r: { status: number; json: Record<string, unknown> | null }
    try {
      r = await this.call(cfg, 'tickets/business?type=11', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=UTF-8' },
        body: JSON.stringify(payload),
      })
    } catch (e) {
      return providerErr('PROVIDER_NETWORK', 'ارتباط با دیجی‌پی ناموفق بود.', e instanceof ProviderNetworkError)
    }
    const result = asRecord(r.json?.result)
    const st = asFiniteNumber(result.status)
    if (r.status !== 200 || st !== 0) return this.errFrom(r.json, 'ساخت تیکت خرید دیجی‌پی ناموفق بود.')
    const redirectUrl = asString(r.json?.redirectUrl)
    if (!redirectUrl) return providerErr('DIGIPAY_BAD_RESPONSE', 'پاسخ دیجی‌پی کامل نیست.')
    return providerOk({ redirectUrl, providerPaymentToken: asString(r.json?.ticket), providerTransactionId: null })
  }

  parseCallback(params: URLSearchParams): ParsedCallback {
    const get = (k: string) => params.get(k)
    const amount = asFiniteNumber(get('amount'))
    const providerId = get('providerId')
    const trackingCode = get('trackingCode')
    const result = get('result')
    const type = get('type')
    const safeFields: Record<string, unknown> = {
      providerId: providerId ?? null,
      trackingCode: trackingCode ?? null,
      amount: amount,
      result: result ?? null,
      type: type ?? null,
      isCredit: get('isCredit'),
      creditProvider: get('creditProvider'),
      repaymentOption: asFiniteNumber(get('repaymentOption')),
      rrn: get('rrn'),
      psp: asFiniteNumber(get('psp')),
    }
    let outcome: ParsedCallback['outcome'] = 'unknown'
    if (!providerId && !trackingCode && !result) outcome = 'cancel_hint' // empty GET return after cancellation (official doc)
    else if (result === 'FAILURE') outcome = 'failure_hint'
    else if (trackingCode) outcome = 'success_hint'
    return {
      outcome,
      merchantReference: providerId,
      providerTransactionId: trackingCode,
      providerPaymentToken: null,
      callbackAmountRial: amount,
      purchaseType: type,
      safeFields,
    }
  }

  async verifyPayment(cfg: ProviderConfig, input: VerifyPaymentInput): Promise<ProviderOpResult<VerifyPaymentData>> {
    const v = this.validateConfiguration(cfg)
    if (!v.valid) return providerErr('NOT_CONFIGURED', 'پیکربندی دیجی‌پی کامل نیست: ' + v.missing.join(', '))
    const type = input.purchaseType ?? ''
    if (!PURCHASE_TYPES.has(type)) return providerErr('INVALID_PURCHASE_TYPE', 'نوع خرید در callback معتبر نیست.', true)
    if (!input.providerTransactionId) return providerErr('MISSING_TRACKING_CODE', 'کد پیگیری خرید در callback موجود نیست.', true)
    let r: { status: number; json: Record<string, unknown> | null }
    try {
      r = await this.call(cfg, `purchases/verify?type=${encodeURIComponent(type)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trackingCode: input.providerTransactionId, providerId: input.merchantReference }),
      })
    } catch (e) {
      return providerErr('VERIFY_UNCERTAIN', 'نتیجهٔ تأیید نامشخص است؛ نیازمند بررسی است.', e instanceof ProviderNetworkError)
    }
    const result = asRecord(r.json?.result)
    const st = asFiniteNumber(result.status)
    // HTTP 200 with result.status=0 is the only success. Re-verify is idempotent per official doc.
    if (r.status !== 200 || st !== 0) {
      if (st === 9011) return providerErr('DIGIPAY_9011', DIGIPAY_ERRORS[9011], true)
      return this.errFrom(r.json, 'تأیید پرداخت دیجی‌پی ناموفق بود.')
    }
    const amount = asFiniteNumber(r.json?.amount)
    if (amount !== null && amount !== input.expectedAmountRial) {
      return providerErr('AMOUNT_MISMATCH', 'مبلغ پاسخ تأیید با مبلغ ثبت‌شده مطابقت ندارد.', true)
    }
    if (asString(r.json?.providerId) !== input.merchantReference) {
      return providerErr('REFERENCE_MISMATCH', 'شناسهٔ ارجاع پاسخ تأیید مطابقت ندارد.', true)
    }
    if (asString(r.json?.trackingCode) !== input.providerTransactionId) {
      return providerErr('TRACKING_MISMATCH', 'کد پیگیری پاسخ تأیید مطابقت ندارد.', true)
    }
    return providerOk({
      providerTransactionId: input.providerTransactionId,
      providerReference: asString(r.json?.rrn),
      amountRial: amount,
    })
  }

  async settlePayment(_cfg: ProviderConfig, _ctx: { providerPaymentToken: string | null; merchantReference: string }): Promise<ProviderOpResult<{ providerReference: string | null }>> {
    return providerErr('UNSUPPORTED', 'دیجی‌پی تسویهٔ جداگانه ندارد؛ Verify نهایی‌سازی است.')
  }

  async getPaymentStatus(_cfg: ProviderConfig, _ctx: { providerPaymentToken: string | null; merchantReference: string }): Promise<ProviderOpResult<PaymentStatusData>> {
    return providerErr('UNSUPPORTED', 'دیجی‌پی endpoint استعلام وضعیت خرید ندارد.')
  }

  async cancelPayment(_cfg: ProviderConfig, _ctx: { providerPaymentToken: string | null; merchantReference: string }): Promise<ProviderOpResult<{ providerReference: string | null }>> {
    return providerErr('UNSUPPORTED', 'در مستند رسمی UPG سرویس بازگشت/لغو دستی وجود ندارد؛ پس از مهلت تأیید، Auto Reverse انجام می‌شود.')
  }

  async refundPayment(cfg: ProviderConfig, input: RefundPaymentInput): Promise<ProviderOpResult<RefundPaymentData>> {
    const v = this.validateConfiguration(cfg)
    if (!v.valid) return providerErr('NOT_CONFIGURED', 'پیکربندی دیجی‌پی کامل نیست: ' + v.missing.join(', '))
    const refundType = REFUND_TYPE_BY_PURCHASE[input.purchaseType ?? '']
    if (!refundType) return providerErr('BLOCKED_PENDING_OFFICIAL_SPEC', 'نوع عودت این خرید در جدول رسمی عودت نیست و باید با پشتیبانی دیجی‌پی هماهنگ شود.')
    if (!input.providerTransactionId) return providerErr('MISSING_TRACKING_CODE', 'کد پیگیری خرید برای عودت موجود نیست.', true)
    if (input.amountRial > input.fullAmountRial) return providerErr('REFUND_EXCEEDS_BALANCE', 'مبلغ عودت از مبلغ خرید بیشتر است.')
    let r: { status: number; json: Record<string, unknown> | null }
    try {
      r = await this.call(cfg, `refunds?type=${refundType}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId: input.refundReference,
          amount: input.amountRial,
          saleTrackingCode: input.providerTransactionId,
        }),
      })
    } catch (e) {
      return providerErr('REFUND_UNCERTAIN', 'نتیجهٔ ثبت عودت نامشخص است؛ با Inquiry پیگیری کنید و درخواست جدید نسازید.', e instanceof ProviderNetworkError)
    }
    const result = asRecord(r.json?.result)
    const st = asFiniteNumber(result.status)
    if (r.status !== 200 || st !== 0) return this.errFrom(r.json, 'ثبت عودت دیجی‌پی ناموفق بود.')
    // HTTP 200 only means the refund was registered; final state comes from Inquiry.
    return providerOk({ providerReference: asString(r.json?.trackingCode), registered: true })
  }

  async getRefundStatus(cfg: ProviderConfig, ctx: { refundReference: string; purchaseType: string | null; providerPaymentToken: string | null }): Promise<ProviderOpResult<RefundStatusData>> {
    const v = this.validateConfiguration(cfg)
    if (!v.valid) return providerErr('NOT_CONFIGURED', 'پیکربندی دیجی‌پی کامل نیست: ' + v.missing.join(', '))
    const refundType = REFUND_TYPE_BY_PURCHASE[ctx.purchaseType ?? '']
    if (!refundType) return providerErr('BLOCKED_PENDING_OFFICIAL_SPEC', 'نوع عودت این خرید مشخص نیست.')
    let r: { status: number; json: Record<string, unknown> | null }
    try {
      r = await this.call(cfg, `refunds/${encodeURIComponent(ctx.refundReference)}?type=${refundType}`, { method: 'GET' })
    } catch (e) {
      return providerErr('REFUND_UNCERTAIN', 'استعلام عودت ناموفق بود؛ دوباره تلاش کنید.', e instanceof ProviderNetworkError)
    }
    const result = asRecord(r.json?.result)
    const rst = asFiniteNumber(result.status)
    if (rst === 1121) return providerErr('REFUND_NOT_FOUND', 'عودت یافت نشد.')
    if (r.status !== 200 || rst !== 0) return this.errFrom(r.json, 'استعلام عودت دیجی‌پی ناموفق بود.')
    const status = asFiniteNumber(r.json?.status)
    if (status === 0) return providerOk({ status: 'succeeded' as const, providerReference: asString(r.json?.trackingCode) })
    if (status === 1) return providerOk({ status: 'failed' as const, providerReference: asString(r.json?.trackingCode) })
    return providerOk({ status: 'processing' as const, providerReference: asString(r.json?.trackingCode) })
  }

  async deliverPayment(cfg: ProviderConfig, input: DeliverPaymentInput): Promise<ProviderOpResult<{ providerReference: string | null }>> {
    if (input.purchaseType !== '5' && input.purchaseType !== '13') {
      return providerErr('UNSUPPORTED', 'تحویل خرید فقط برای پرداخت‌های اعتباری (CREDIT/BNPL) الزامی است.')
    }
    const v = this.validateConfiguration(cfg)
    if (!v.valid) return providerErr('NOT_CONFIGURED', 'پیکربندی دیجی‌پی کامل نیست: ' + v.missing.join(', '))
    let r: { status: number; json: Record<string, unknown> | null }
    try {
      r = await this.call(cfg, `purchases/deliver?type=${encodeURIComponent(input.purchaseType)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deliveryDate: input.deliveryDateMs,
          invoiceNumber: input.invoiceNumber,
          trackingCode: input.providerTransactionId,
          products: input.products.slice(0, 100),
        }),
      })
    } catch (e) {
      return providerErr('DELIVERY_UNCERTAIN', 'نتیجهٔ ثبت تحویل نامشخص است.', e instanceof ProviderNetworkError)
    }
    const st = asFiniteNumber(asRecord(r.json?.result).status)
    if (r.status !== 200 || st !== 0) return this.errFrom(r.json, 'ثبت تحویل خرید ناموفق بود.')
    return providerOk({ providerReference: null })
  }
}

function safeMessage(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const s = v.replace(/\s+/g, ' ').trim().slice(0, 180)
  return s.length > 0 ? s : null
}
