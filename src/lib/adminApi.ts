import type { Role } from '../types'
import { supabase } from './supabase'
import { ADMIN_API_URL } from './env'
import { buildRefundRecoverPayload } from './refundRecovery'

// Owner-only admin API (Supabase Edge Function) backed by the service role.
const FN_URL = ADMIN_API_URL

async function accessToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

async function call<T>(action: string, params?: Record<string, string>, body?: unknown): Promise<T> {
  const token = await accessToken()
  if (!token) throw new Error('برای دیدن این بخش، با «رمز عبور» یا «کد پیامک» وارد شوید.')
  const qs = new URLSearchParams({ action, ...(params ?? {}) })
  const controller = new AbortController()
  // مهلت ۲۵ ثانیه‌ای کلِ درخواست را پوشش می‌دهد — از بازشدن اتصال تا پایان خواندن بدنهٔ پاسخ
  const timeoutId = globalThis.setTimeout(() => controller.abort(), 25_000)
  let res: Response
  let text = ''
  try {
    res = await fetch(`${FN_URL}?${qs.toString()}`, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })
    text = await res.text()
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') {
      throw new Error('زمان پاسخ‌گویی سرور به پایان رسید؛ سفارش ممکن است ثبت شده باشد — دوباره همان اقدام را بزنید تا سفارش تکراری ساخته نشود.')
    }
    throw new Error('اتصال به سرور برقرار نشد؛ اینترنت خود را بررسی کنید و دوباره تلاش کنید.')
  } finally {
    globalThis.clearTimeout(timeoutId)
  }
  let data: T & { error?: string; code?: string }
  try { data = JSON.parse(text) as T & { error?: string; code?: string } } catch { data = { error: text } as T & { error?: string; code?: string } }
  if (!res.ok) {
    const code = data?.error || ''
    const fa =
      code === 'missing token' || code === 'invalid token'
        ? 'برای دیدن این بخش، با «رمز عبور» یا «کد پیامک» وارد شوید.'
        : code === 'forbidden: owner only'
          ? 'این بخش فقط برای شمارهٔ مالک فروشگاه است.'
          : code === 'blocked'
            ? 'حساب شما مسدود شده است.'
            : code === 'internal error' || code === 'خطای داخلی سرور رخ داد؛ لحظه‌ای دیگر دوباره تلاش کنید.'
              ? 'خطای داخلی سرور رخ داد؛ لحظه‌ای دیگر دوباره تلاش کنید.'
              : code === 'unknown action'
                ? 'این قابلیت هنوز در سرور فعال نیست؛ با تیم فنی تماس بگیرید.'
                : (code && code.length <= 300 ? code : `خطای سرور (${res.status})`)
    // Preserve the exact server error code/message for callers that need it
    // (e.g. refund recovery conflicts). Existing callers use `.message` only.
    const err = new Error(fa) as Error & { code?: string; serverError?: string }
    if (data?.code) err.code = data.code
    if (data?.error) err.serverError = data.error
    throw err
  }
  return data
}

export interface RemoteOrderItem { productId?: string; title: string; qty: number; unitPrice: number }
export interface RemoteOrder {
  id: string
  order_number: string
  user_id: string
  customer_name: string
  customer_phone: string
  total_amount: number
  payment_provider: string
  payment_status: string
  status: string
  data: {
    items?: RemoteOrderItem[]
    addressLine?: string
    shippingMethod?: string
    discount?: number
    couponCode?: string
    installment?: boolean
    note?: string
    createdAt?: number
    note_local?: string
    trackingCode?: string
    note_internal?: string
  } | null
  created_at: string
  updated_at: string
}

export interface RemoteProduct {
  id: string
  slug?: string
  title: string
  price: number
  stock: number
  category_id: string | null
  is_active: boolean
  featured: boolean
  updated_at: string
  data?: {
    listPrice?: number
    salePrice?: number
    sku?: string
    short?: string
    description?: string
    specs?: { key: string; value: string }[]
    hue?: [string, string]
    model?: 'watch' | 'backpack'
    rating?: number
    reviewsCount?: number
    sales?: number
    bestseller?: boolean
    seoTitle?: string
    seoDesc?: string
    imageUrl?: string
    createdAt?: number
  } | null
}

export interface RemoteStats { orders: number; revenue: number; products: number; pending: number }

export const adminApi = {
  stats: () => call<RemoteStats>('stats'),
  orders: (status?: string) => call<{ orders: RemoteOrder[] }>('orders', { limit: '100', ...(status && status !== 'all' ? { status } : {}) }),
  updateOrder: (id: string, status: string) => call<{ ok: boolean; noop?: boolean }>('update_order', undefined, { id, status }),
  updateOrderData: (id: string, patch: { trackingCode?: string; note?: string }) => call<{ ok: boolean }>('update_order_data', undefined, { id, ...patch }),
  products: (q?: string) => call<{ products: RemoteProduct[] }>('products', q ? { q } : {}),
  updateProduct: (patch: Partial<RemoteProduct> & { id: string }) => call<{ ok: boolean }>('update_product', undefined, patch),
  saveProduct: (patch: Partial<RemoteProduct> & { title: string }) => call<{ product: RemoteProduct }>('product_save', undefined, patch),
  deleteProduct: (id: string) => call<{ ok: boolean }>('product_delete', undefined, { id }),
}

export interface RemoteProfile {
  id: string
  phone: string | null
  name: string
  first_name: string
  last_name: string
  email: string
  role: Role
  wallet_balance: number
  is_blocked: boolean
  province: string
  city: string
  address: string
  postal_code: string
  permissions?: Record<string, boolean> | null
  login_path?: string
}
export interface RemoteProfilePatch {
  first_name?: string
  last_name?: string
  email?: string
  province?: string
  city?: string
  address?: string
  postal_code?: string
}
export const profileApi = {
  get: () => call<{ profile: RemoteProfile }>('profile_get'),
  update: (patch: RemoteProfilePatch) => call<{ profile: RemoteProfile }>('profile_update', undefined, patch),
  syncPhone: () => call<{ ok: boolean; phone: string; profile?: RemoteProfile }>('profile_sync_phone', undefined, {}),
}

export const teamApi = {
  list: () => call<{ users: RemoteProfile[] }>('team_list'),
  create: (body: { phone: string; first_name: string; last_name: string; password: string; role: 'admin' | 'seller' | 'customer' }) =>
    call<{ user: RemoteProfile }>('team_create', undefined, body),
  update: (id: string, patch: { first_name?: string; last_name?: string; email?: string }) =>
    call<{ user: RemoteProfile }>('team_update', undefined, { id, ...patch }),
  setBlocked: (id: string, blocked: boolean) => call<{ user: RemoteProfile }>('team_set_blocked', undefined, { id, blocked }),
  setRole: (id: string, role: 'customer' | 'seller' | 'admin') => call<{ user: RemoteProfile }>('team_set_role', undefined, { id, role }),
  resetPassword: (id: string, password: string) => call<{ ok: boolean }>('team_reset_password', undefined, { id, password }),
  updatePermissions: (id: string, permissions: Record<string, boolean>) => call<{ permissions: Record<string, boolean> }>('team_update_permissions', undefined, { id, permissions }),
}

export interface RemoteCategory {
  id: string
  slug: string
  name: string
  is_active: boolean
  sort_order: number
  data: Record<string, unknown>
}
export interface RemoteCoupon {
  id: string
  code: string
  is_active: boolean
  data: {
    id?: string
    type?: 'percent' | 'fixed'
    title?: string
    value?: number
    isActive?: boolean
    expiresAt?: string | null
    usedCount?: number
    usageLimit?: number
    minOrderAmount?: number
    maxDiscountAmount?: number
    audience?: 'all' | 'new' | 'phone'
    phones?: string[]
    maxUsesPerPhone?: number
    usedByPhones?: string[]
    issuedFor?: 'abandoned_cart' | 'first_purchase' | string
  }
}
export interface RemoteReview {
  id: string
  product_id: string
  status: 'pending' | 'approved' | 'rejected'
  rating: number
  data: { title?: string; body?: string; comment?: string; userName?: string; createdAt?: string; productId?: string; photos?: string[]; verifiedPurchase?: boolean }
  created_at: string
}
export const catalogApi = {
  categories: () => call<{ categories: RemoteCategory[] }>('categories_list'),
  saveCategory: (c: { id?: string; name: string; slug: string; sort_order: number; is_active: boolean }) =>
    call<{ category: RemoteCategory }>('category_save', undefined, c),
  toggleCategory: (id: string, is_active: boolean) => call<{ category: RemoteCategory }>('category_toggle', undefined, { id, is_active }),
  coupons: () => call<{ coupons: RemoteCoupon[] }>('coupons_list'),
  saveCoupon: (c: {
    id?: string; code: string; title: string; type: 'percent' | 'fixed'; value: number
    minOrderAmount: number; maxDiscountAmount: number; usageLimit: number; expiresAt: string | null; isActive: boolean
    audience?: 'all' | 'new' | 'phone'; phones?: string[]; maxUsesPerPhone?: number
  }) => call<{ coupon: RemoteCoupon }>('coupon_save', undefined, c),
  toggleCoupon: (id: string, is_active: boolean) => call<{ coupon: RemoteCoupon }>('coupon_toggle', undefined, { id, is_active }),
  deleteCoupon: (id: string) => call<{ ok: boolean }>('coupon_delete', undefined, { id }),
  reviews: (status?: string) => call<{ reviews: RemoteReview[] }>('reviews_list', status && status !== 'all' ? { status } : {}),
  setReviewStatus: (id: string, status: 'pending' | 'approved' | 'rejected') => call<{ review: RemoteReview }>('review_set_status', undefined, { id, status }),
  deleteReview: (id: string) => call<{ ok: boolean }>('review_delete', undefined, { id }),
}
export const contentApi = {
  get: () => call<{ misc: { key: string; data: unknown[]; updated_at: string }[] }>('misc_get'),
  set: (key: 'banners' | 'faqs' | 'pages' | 'shippingMethods', data: unknown[]) => call<{ ok: boolean }>('misc_set', undefined, { key, data }),
}
export const settingsApi = {
  get: () => call<{ settings: { id: string; data: Record<string, unknown>; updated_at: string } | null }>('settings_get'),
  patch: (patch: Record<string, unknown>) => call<{ settings: { id: string; data: Record<string, unknown>; updated_at: string } }>('settings_patch', undefined, { patch }),
}
export interface SmsLogRow { id: string; recipient: string; recipient_role: string; event: string; status: string; message: string; created_at: string }
export interface SecurityEventRow { id: string; event_type: string; ip: string | null; severity: string | null; details: string | null; created_at: string }
export interface AuditLogRow { id: string; actor_name: string | null; actor_role: string | null; action: string; target: string | null; details: Record<string, unknown> | null; created_at: string }
export const logsApi = {
  sms: () => call<{ logs: SmsLogRow[] }>('sms_logs_list'),
  security: () => call<{ events: SecurityEventRow[] }>('security_events_list'),
  audit: () => call<{ logs: AuditLogRow[] }>('audit_logs_list'),
}

export interface EmailLogRow { id: string; to_addr: string; subject: string; event: string; status: string; error: string | null; created_at: string }
export const emailApi = {
  status: () => call<{ configured: boolean; from: string }>('email_status'),
  broadcastCount: () => call<{ count: number }>('email_broadcast_count'),
  send: (to: string, subject: string, message: string) => call<{ ok: boolean }>('email_send', undefined, { to, subject, message }),
  broadcast: (subject: string, message: string) => call<{ sent: number; failed: number; skipped: number; note?: string }>('email_broadcast', undefined, { subject, message }),
  logs: () => call<{ logs: EmailLogRow[] }>('email_logs_list'),
  welcome: () => call<{ sent: boolean; reason?: string }>('email_welcome', undefined, {}),
  orderReceived: (id: string) => call<{ sent: boolean; reason?: string }>('email_order_received', undefined, { id }),
}

/* ---------- public (no auth) — guest assistant ---------- */
export interface PublicStoreFaq { id?: string; question?: string; answer?: string; category?: string }
export interface PublicShippingMethod { id?: string; title?: string; cost?: number; description?: string; estimatedDays?: string; isActive?: boolean }
export interface PublicAnalytics {
  gtmId: string
  ga4Id: string
  metaPixelId: string
  clarityId: string
  consentRequired: boolean
}
export interface PublicStoreInfo {
  storeName: string; slogan: string
  supportMobile: string; supportHoursText: string
  email: string; phone: string; address: string
  deliveryEstimateText: string
  announcementBar: string; announcementEnabled: boolean
  freeShippingThreshold: number; defaultShippingCost: number
  analytics?: PublicAnalytics
  faqs: PublicStoreFaq[]
  shippingMethods: PublicShippingMethod[]
}
async function callPublic<T>(action: string, params?: Record<string, string>): Promise<T> {
  const qs = new URLSearchParams({ action, ...(params ?? {}) })
  const res = await fetch(`${FN_URL}?${qs.toString()}`)
  const text = await res.text()
  let data: T & { error?: string }
  try { data = JSON.parse(text) as T & { error?: string } } catch { throw new Error('پاسخ نامعتبر از سرور') }
  if (!res.ok) throw new Error(data?.error || `خطای سرور (${res.status})`)
  return data
}
export const storeInfoApi = {
  get: () => callPublic<{ store: PublicStoreInfo }>('store_info'),
}
export interface PlacedOrder {
  id: string
  code: string
  subtotal: number
  shippingCost: number
  shippingMethod: string
  discount: number
  total: number
  paymentProvider: string
  status: string
  items: { id: string; title: string; qty: number; unitPrice: number }[]
}
export const orderApi = {
  /** ثبت سفارش با اعتبارسنجی سمت سرور (قیمت، موجودی، کوپن، ارسال). مبالغ از کلاینت خوانده نمی‌شود. */
  /** `idempotencyKey` الزامی است (سرور بدون کلید سفارش نمی‌سازد): با همان کلید، ثبت تکراری روی سرور برگردانده می‌شود نه دوباره ساخته می‌شود. */
  place: (body: { items: { id: string; qty: number }[]; addressLine: string; shippingMethodId?: string; shippingMethodName?: string; couponCode?: string; note?: string; idempotencyKey: string }) =>
    call<{ ok: boolean; deduplicated?: boolean; order: PlacedOrder; welcomeCode?: string | null }>('place_order', undefined, body),
}

export interface MyOrderItem { title: string; qty: number }
export interface MyOrder { id: string; order_number: string; total_amount: number; status: string; payment_status: string; created_at: string; items: MyOrderItem[] }
export const myOrdersApi = {
  list: () => call<{ orders: MyOrder[] }>('my_orders'),
}


export interface SecretItem {
  key: string
  label: string
  category: 'email' | 'sms' | 'payment' | 'ai' | 'security' | 'other'
  description: string
  sensitive: boolean
  is_set: boolean
  source: 'supabase' | 'edge' | 'none'
  updated_at: string | null
  updated_by?: string | null
  value?: string
  env_only?: boolean
}
export const secretsApi = {
  list: () => call<{ secrets: SecretItem[] }>('secrets_list'),
  update: (key: string, value: string) => call<{ secret: SecretItem; secrets: SecretItem[] }>('secrets_update', undefined, { key, value }),
  clear: (key: string) => call<{ secret: SecretItem; secrets: SecretItem[] }>('secrets_clear', undefined, { key }),
}

export interface AssistantAction {
  kind: string
  title: string
  detail: string
  danger?: boolean
  args: Record<string, unknown>
}
export interface AssistantPlan {
  reply: string
  quick?: string[]
  action: AssistantAction | null
}
export const assistantApi = {
  plan: (message: string, history?: { role: 'user' | 'assistant'; content: string }[]) =>
    call<AssistantPlan>('assistant_plan', undefined, { message, history }),
}
/* ---------- تیکت‌های پشتیبانی ---------- */
export interface RemoteTicket {
  id: string
  ticketNumber: string
  userId: string
  userName: string
  subject: string
  body: string
  status: 'open' | 'answered' | 'closed'
  createdAt: number
  updatedAt: number
  replies: { from: 'user' | 'admin'; body: string; at: number }[]
}
const mapTicket = (t: RemoteTicket) => ({
  id: t.id, ticketNumber: t.ticketNumber, userId: t.userId, userName: t.userName, subject: t.subject, body: t.body,
  status: t.status, createdAt: t.createdAt, updatedAt: t.updatedAt, replies: t.replies,
})
export const ticketsApi = {
  /** ثبت تیکت — سمت سرور در جدول yehja_tickets ذخیره می‌شود (بدون سیاست عمومی). */
  create: async (subject: string, body: string) => mapTicket((await call<{ ticket: RemoteTicket }>('ticket_create', undefined, { subject, body })).ticket),
  mine: async () => ((await call<{ tickets: RemoteTicket[] }>('tickets_my')).tickets).map(mapTicket),
  reply: (id: string, body: string) => call<{ ok: boolean }>('ticket_reply', undefined, { id, body }),
  close: (id: string) => call<{ ok: boolean }>('ticket_close', undefined, { id }),
  /** فقط owner/admin سمت سرور */
  list: async () => ((await call<{ tickets: RemoteTicket[] }>('tickets_list')).tickets).map(mapTicket),
  adminReply: (id: string, body: string) => call<{ ok: boolean }>('ticket_admin_reply', undefined, { id, body }),
  adminClose: (id: string) => call<{ ok: boolean }>('ticket_admin_close', undefined, { id }),
}

/* ---------- سبد رهاشده (کاربر عادی = همگام‌سازی؛ ادمین = فهرست و یادآوری) ---------- */
export const cartSyncApi = {
  /** سبد را روی سرور همگام می‌کند تا بازیابی (پیامک/ایمیل/بنر سایت) کار کند. آرایهٔ خالی = پاک‌سازی. */
  sync: (items: { id: string; qty: number }[]) => call<{ ok: boolean; cleared?: boolean }>('cart_sync', undefined, { items }),
}

export interface AbandonedCartRow {
  id: string
  phone: string
  name: string | null
  item_count: number
  subtotal: number
  last_seen_at: string
  notified_at: string | null
  notify_count: number
  coupon_code: string | null
}
export const abandonedCartsApi = {
  list: () => call<{ carts: AbandonedCartRow[] }>('carts_abandoned_list'),
  /** بدون ids = همهٔ سبدهای واجد شرایط؛ با ids = یادآوری دستی همان سبدها */
  remind: (ids?: string[]) => call<{ ok: boolean; total: number; sent: number; failed: number }>('cart_remind', undefined, ids?.length ? { ids } : {}),
}

/* ---------- دیدگاه تأییدشدهٔ عمومی (بدون لاگین) + ثبت دیدگاه (لاگین‌دار) ---------- */
export interface PublicReview {
  id: string
  rating: number
  title: string
  body: string
  photos: string[]
  userName: string
  verifiedPurchase: boolean
  created_at: string
}
export const reviewsPublicApi = {
  list: (productId: string) => callPublic<{ reviews: PublicReview[] }>('reviews_list_public', { productId }),
}
export const couponCheckApi = {
  /** استعلام زندهٔ کد تخفیف برای نمایش قبل از ثبت سفارش — خطای سمت سرور با متن فارسی پرتاب می‌شود */
  check: (code: string, subtotal: number) => call<{ ok: boolean; code: string; discount: number }>('coupon_check', undefined, { code, subtotal }),
}

export const reviewSubmitApi = {
  /** تصویر را به‌صورت data URL (jpeg/png/webp حداکثر ۲MB) می‌فرستد و URL عمومی می‌گیرد */
  uploadPhoto: (dataUrl: string) => call<{ url: string }>('review_photo_upload', undefined, { dataUrl }),
  submit: (body: { productId: string; rating: number; title: string; body: string; photos: string[] }) =>
    call<{ ok: boolean }>('review_submit', undefined, body),
}
/* ---------- تحلیل قیف خرید (فقط مالک) ---------- */
export interface FunnelAgg {
  orders: number
  completed: number
  cancelled: number
  revenue: number
  avgOrder: number
  carts: { synced: number; active: number; converted: number }
  cartToOrderRate: number
}
export interface FunnelReport {
  d30: FunnelAgg
  d7: FunnelAgg
  topProducts: { id: string; title: string; sales: number }[]
}
export const conversionApi = {
  funnel: () => call<{ funnel: FunnelReport }>('conversion_funnel'),}

/* ---------- Phase 1: مدیریت خدمات/ارائه‌دهندگان (فقط مالک؛ سرور-محور) ---------- */
export type ServiceMode = 'sandbox' | 'live'
export type ServiceCommercialStatus = 'not_active' | 'pending' | 'active' | 'suspended'
export type ServiceVerificationStatus = 'unverified' | 'config_checked' | 'sandbox_verified' | 'live_verified' | 'failed'
export interface ServiceConfigView {
  providerId: string
  kind: string
  titleFa: string
  mode: ServiceMode
  enabled: boolean
  commercialStatus: ServiceCommercialStatus
  verificationStatus: ServiceVerificationStatus
  verificationMode: 'sandbox' | 'live' | null
  lastVerifiedAt: string | null
  lastVerificationResult: string | null
  lastErrorSummary: string | null
  configData: Record<string, unknown>
  configured: boolean
  secretsPresent: Record<string, boolean>
  customerVisible: boolean
  contractStatus: 'verified' | 'blocked' | 'pending'
  contractVerified: boolean
  ipWhitelisted: boolean
  customerAvailable: boolean
  implemented: boolean
  updatedBy: string | null
  updatedAt: string
  createdAt: string
}
export interface ServicePatchInput {
  providerId: string
  mode?: ServiceMode
  enabled?: boolean
  customerVisible?: boolean
  commercialStatus?: ServiceCommercialStatus
  configData?: Record<string, unknown>
}
export const servicesApi = {
  list: () => call<{ ok: boolean; discovered: boolean; services: ServiceConfigView[] }>('services_list'),
  patch: (input: ServicePatchInput) => call<{ ok: boolean; service: ServiceConfigView }>('service_patch', undefined, input),
  /** بررسی فقط وضعیت پیکربندی را بازبینی می‌کند؛ موفقیت اتصال ارائه‌دهنده هرگز شبیه‌سازی نمی‌شود. */
  verify: (providerId: string, expectedMode: ServiceMode) => call<{ ok: boolean; verified: boolean; service: ServiceConfigView }>('service_verify', undefined, { providerId, expectedMode }),
  /** تیکت تست Sandbox (فقط مالک و فقط محیط sandbox؛ هیچ سفارشی ساخته نمی‌شود) */
  testTicket: (providerId: string) => call<{ ok: boolean; sandbox: boolean; redirectUrl: string; note: string }>('service_test_ticket', undefined, { providerId }),
}

/* ---------- Phase 2: پرداخت (فقط مالک؛ وضعیت مالی هرگز از مرورگر نمی‌آید) ---------- */
export interface PaymentTxView {
  id: string; orderId: string; provider: string; environment: string; status: string
  amountToman: number; providerAmountRial: number; merchantReference: string
  providerTransactionId: string | null; providerReference: string | null
  failureCode: string | null; safeFailureMessage: string | null
  callbackReceivedAt: string | null; verifiedAt: string | null; settledAt: string | null
  createdAt: string; updatedAt: string
}
export interface PaymentRefundView {
  id: string; transactionId: string; orderId: string; provider: string; status: string
  amountToman: number; providerAmountRial: number; refundReference: string
  providerReference: string | null; safeFailureMessage: string | null
  createdAt: string; updatedAt: string
}
/** پاسخ `payment_refund_recover`: در موفقیتِ بازیابی، status='failed' و recovered=true؛
 *  برای ردیف نهاییِ ازپیش‌ثبت‌شده، deduplicated=true و recovered=false. */
export interface RefundRecoverResponse {
  ok: boolean
  refundId: string
  status: string
  recovered?: boolean
  deduplicated?: boolean
}
export const paymentsAdminApi = {
  transactions: () => call<{ ok: boolean; transactions: PaymentTxView[]; refunds: PaymentRefundView[] }>('payment_transactions_list'),
  reconciliation: () => call<{ ok: boolean; transactions: PaymentTxView[] }>('payment_reconciliation_list'),
  refundCreate: (transactionId: string, idempotencyKey: string, amountToman?: number) =>
    call<{ ok: boolean; refund: PaymentRefundView }>('payment_refund_create', undefined, { transactionId, idempotencyKey, ...(amountToman !== undefined ? { amountToman } : {}) }),
  refundStatus: (refundId: string) => call<{ ok: boolean; refundId: string; status: string }>('payment_refund_status', undefined, { refundId }),
  /**
   * بازیابی مالک‌محور ردیف عودت گیرکرده (فقط owner سمت سرور؛ 403 برای غیرمالک).
   * این عملیات عودت جدیدی صادر نمی‌کند: ابتدا فقط یک استعلام فقط‌خواندنی از ارائه‌دهنده انجام می‌شود
   * و فقط اگر ارائه‌دهنده REFUND_NOT_FOUND بدهد (و حداقل ۱۵ دقیقه از ساخت ردیف گذشته باشد) سرور آن را بازیابی می‌کند.
   */
  refundRecover: (refundId: string) => call<RefundRecoverResponse>('payment_refund_recover', undefined, buildRefundRecoverPayload(refundId)),
  cancel: (transactionId: string) => call<{ ok: boolean; transactionId: string; status: string }>('payment_cancel', undefined, { transactionId }),
  deliver: (transactionId: string) => call<{ ok: boolean; transactionId: string }>('payment_deliver', undefined, { transactionId }),
}

