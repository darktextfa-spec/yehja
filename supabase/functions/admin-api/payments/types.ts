// Phase 2 payment provider architecture — shared typed contracts.
// Provider-specific DTOs live in each adapter file. No secret value is ever
// part of a result type returned to a browser; credentials stay server-side.

export type PaymentProviderKey = 'digipay' | 'snappay' | 'torobpay'
export type PaymentEnvironment = 'sandbox' | 'live'
export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>

export interface ProviderConfig {
  providerKey: PaymentProviderKey
  environment: PaymentEnvironment
  /** Provider API base URL (owner-configurable; empty = adapter default for live). */
  baseUrl: string
  /** Merchant callback URL sent to the provider (owner-configured, non-secret). */
  callbackUrl: string
  storefrontUrl: string
  /** Owner explicitly confirmed the official API contract (required for blocked providers). */
  contractConfirmedByOwner: boolean
  /** Owner confirmed outbound server IP is whitelisted by the provider. */
  ipWhitelistedByOwner: boolean
  /** Server-side credentials by registry key. Values never leave the server. */
  credentials: Record<string, string>
}

export interface ProviderCapabilities {
  providerKey: PaymentProviderKey
  /** 'verified' = implemented against official public documentation. 'blocked' = BLOCKED_PENDING_OFFICIAL_SPEC. */
  contractStatus: 'verified' | 'blocked'
  contractSource: string
  eligibility: boolean
  createPayment: boolean
  callback: boolean
  verify: boolean
  settle: boolean
  settleRequired: boolean
  statusInquiry: boolean
  cancel: boolean
  revert: boolean
  update: boolean
  refund: boolean
  partialRefund: boolean
  delivery: boolean
  requiresIpWhitelist: boolean
  amountsInRial: true
  /** Operations that return BLOCKED_PENDING_OFFICIAL_SPEC or UNSUPPORTED. */
  blockedOperations: string[]
}

export type ProviderOk<T> = { ok: true; data: T }
export type ProviderErr = { ok: false; code: string; message: string; uncertain?: boolean }
export type ProviderOpResult<T> = ProviderOk<T> | ProviderErr

export const providerOk = <T,>(data: T): ProviderOk<T> => ({ ok: true, data })
export const providerErr = (code: string, message: string, uncertain = false): ProviderErr => ({ ok: false, code, message, uncertain })

export interface PaymentItemInput {
  code: string
  title: string
  qty: number
  unitPriceToman: number
  category?: string
}

export interface CreatePaymentInput {
  /** Authoritative order total in Toman (integer), from the order row — never from the client. */
  amountToman: number
  /** Our merchant reference sent to the provider (providerId / transactionId). */
  merchantReference: string
  /** Customer mobile in national format 09xxxxxxxxx (from the authenticated profile). */
  cellNumberFa: string
  callbackUrl: string
  customerName?: string
  discountToman?: number
  items?: PaymentItemInput[]
  /** TorobPay extra customer fields (sandbox/contract permitting). */
  province?: string
  city?: string
  address?: string
  postalCode?: string
}

export interface CreatePaymentData {
  redirectUrl: string
  providerPaymentToken: string | null
  providerTransactionId: string | null
}

export type CallbackOutcome = 'success_hint' | 'failure_hint' | 'cancel_hint' | 'unknown'

export interface ParsedCallback {
  outcome: CallbackOutcome
  merchantReference: string | null
  providerTransactionId: string | null
  providerPaymentToken: string | null
  callbackAmountRial: number | null
  purchaseType: string | null
  /** Safe, non-secret fields only (amounts/references/state) — stored as event metadata. */
  safeFields: Record<string, unknown>
}

export interface VerifyPaymentInput {
  merchantReference: string
  providerTransactionId: string | null
  providerPaymentToken: string | null
  purchaseType: string | null
  expectedAmountRial: number
}

export interface VerifyPaymentData {
  providerTransactionId: string
  providerReference: string | null
  amountRial: number | null
}

export interface EligibilityData {
  eligible: boolean
  titleFa: string | null
  descriptionFa: string | null
}

export type MappedPaymentStatus = 'pending' | 'verified' | 'settled' | 'failed' | 'cancelled'

export interface PaymentStatusData {
  rawStatus: string
  mapped: MappedPaymentStatus
  amountRial: number | null
  providerTransactionId: string | null
}

export interface RefundPaymentInput {
  /** Unique refund reference we send to the provider (refund providerId). */
  refundReference: string
  amountRial: number
  /** Full provider amount of the purchase (for partial-refund capability checks). */
  fullAmountRial: number
  merchantReference: string
  providerTransactionId: string | null
  providerPaymentToken: string | null
  purchaseType: string | null
}

export interface RefundPaymentData {
  providerReference: string | null
  registered: boolean
}

export interface RefundStatusData {
  status: 'succeeded' | 'failed' | 'processing'
  providerReference: string | null
}

export interface DeliverPaymentInput {
  providerTransactionId: string
  purchaseType: string | null
  invoiceNumber: string
  products: string[]
  deliveryDateMs: number
}

export interface PaymentProvider {
  readonly key: PaymentProviderKey
  getCapabilities(): ProviderCapabilities
  validateConfiguration(cfg: ProviderConfig): { valid: boolean; missing: string[] }
  checkEligibility(cfg: ProviderConfig, amountRial: number): Promise<ProviderOpResult<EligibilityData>>
  createPayment(cfg: ProviderConfig, input: CreatePaymentInput): Promise<ProviderOpResult<CreatePaymentData>>
  parseCallback(params: URLSearchParams): ParsedCallback
  verifyPayment(cfg: ProviderConfig, input: VerifyPaymentInput): Promise<ProviderOpResult<VerifyPaymentData>>
  settlePayment(cfg: ProviderConfig, ctx: { providerPaymentToken: string | null; merchantReference: string }): Promise<ProviderOpResult<{ providerReference: string | null }>>
  getPaymentStatus(cfg: ProviderConfig, ctx: { providerPaymentToken: string | null; merchantReference: string }): Promise<ProviderOpResult<PaymentStatusData>>
  cancelPayment(cfg: ProviderConfig, ctx: { providerPaymentToken: string | null; merchantReference: string }): Promise<ProviderOpResult<{ providerReference: string | null }>>
  refundPayment(cfg: ProviderConfig, input: RefundPaymentInput): Promise<ProviderOpResult<RefundPaymentData>>
  getRefundStatus(cfg: ProviderConfig, ctx: { refundReference: string; purchaseType: string | null; providerPaymentToken: string | null }): Promise<ProviderOpResult<RefundStatusData>>
  deliverPayment?(cfg: ProviderConfig, input: DeliverPaymentInput): Promise<ProviderOpResult<{ providerReference: string | null }>>
  revertPayment?(cfg: ProviderConfig, ctx: { providerPaymentToken: string | null; merchantReference: string }): Promise<ProviderOpResult<{ providerReference: string | null }>>
  updatePayment?(cfg: ProviderConfig, input: CreatePaymentInput & { providerPaymentToken: string }): Promise<ProviderOpResult<{ providerReference: string | null }>>
}

/** Exact Toman -> Rial conversion. Both are integers; anything else fails closed. */
export function tomanToRial(amountToman: number): number | null {
  if (!Number.isFinite(amountToman) || !Number.isInteger(amountToman) || amountToman < 0) return null
  const rial = amountToman * 10
  return Number.isSafeInteger(rial) ? rial : null
}

export function toNationalMobile(phone: string): string | null {
  const digits = String(phone ?? '').replace(/\D/g, '')
  if (/^09\d{9}$/.test(digits)) return digits
  if (/^989\d{9}$/.test(digits)) return '0' + digits.slice(2)
  if (/^9\d{9}$/.test(digits)) return '0' + digits
  return null
}

export function toInternationalMobile(phone: string): string | null {
  const national = toNationalMobile(phone)
  return national ? '+98' + national.slice(1) : null
}

export function basicAuthHeader(clientId: string, clientSecret: string): string {
  return 'Basic ' + btoa(clientId + ':' + clientSecret)
}

/** Join a base URL and path with exactly one slash. */
export function joinUrl(base: string, path: string): string {
  const b = String(base).replace(/\/+$/, '')
  const p = String(path).replace(/^\/+/, '')
  return b + '/' + p
}
