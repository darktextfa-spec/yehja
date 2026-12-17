import type { Role } from '../types'
import { supabase } from './supabase'

// Owner-only admin API (Supabase Edge Function) backed by the service role.
const FN_URL = 'https://mxoklchpsqhkzanaxcxt.supabase.co/functions/v1/admin-api'

async function accessToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

async function call<T>(action: string, params?: Record<string, string>, body?: unknown): Promise<T> {
  const token = await accessToken()
  if (!token) throw new Error('برای دیدن این بخش، با «رمز عبور» یا «کد پیامک» وارد شوید.')
  const qs = new URLSearchParams({ action, ...(params ?? {}) })
  let res: Response
  try {
    res = await fetch(`${FN_URL}?${qs.toString()}`, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error('اتصال به سرور برقرار نشد؛ اینترنت خود را بررسی کنید و دوباره تلاش کنید.')
  }
  const text = await res.text().catch(() => '')
  let data: T & { error?: string }
  try { data = JSON.parse(text) as T & { error?: string } } catch { data = { error: text } as T & { error?: string } }
  if (!res.ok) {
    const code = data?.error || ''
    const fa =
      code === 'missing token' || code === 'invalid token'
        ? 'برای دیدن این بخش، با «رمز عبور» یا «کد پیامک» وارد شوید.'
        : code === 'forbidden: owner only'
          ? 'این بخش فقط برای شمارهٔ مالک فروشگاه است.'
          : code === 'blocked'
            ? 'حساب شما مسدود شده است.'
            : code === 'internal error'
              ? 'خطای داخلی سرور رخ داد؛ لحظه‌ای دیگر دوباره تلاش کنید.'
              : code === 'unknown action'
                ? 'این قابلیت هنوز در سرور فعال نیست؛ با تیم فنی تماس بگیرید.'
                : code || `خطای سرور (${res.status})`
    throw new Error(fa)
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
  title: string
  price: number
  stock: number
  category_id: string | null
  is_active: boolean
  featured: boolean
  updated_at: string
}

export interface RemoteStats { orders: number; revenue: number; products: number; pending: number }

export const adminApi = {
  stats: () => call<RemoteStats>('stats'),
  orders: (status?: string) => call<{ orders: RemoteOrder[] }>('orders', { limit: '100', ...(status && status !== 'all' ? { status } : {}) }),
  updateOrder: (id: string, status: string) => call<{ ok: boolean }>('update_order', undefined, { id, status }),
  updateOrderData: (id: string, patch: { trackingCode?: string; note?: string }) => call<{ ok: boolean }>('update_order_data', undefined, { id, ...patch }),
  products: (q?: string) => call<{ products: RemoteProduct[] }>('products', q ? { q } : {}),
  updateProduct: (patch: Partial<RemoteProduct> & { id: string }) => call<{ ok: boolean }>('update_product', undefined, patch),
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
  }
}
export interface RemoteReview {
  id: string
  product_id: string
  status: 'pending' | 'approved' | 'rejected'
  rating: number
  data: { comment?: string; userName?: string; createdAt?: string; productId?: string }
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
export const logsApi = {
  sms: () => call<{ logs: SmsLogRow[] }>('sms_logs_list'),
  security: () => call<{ events: SecurityEventRow[] }>('security_events_list'),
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
export interface PublicStoreInfo {
  storeName: string; slogan: string
  supportMobile: string; supportHoursText: string
  email: string; phone: string; address: string
  deliveryEstimateText: string
  announcementBar: string; announcementEnabled: boolean
  freeShippingThreshold: number; defaultShippingCost: number
  faqs: PublicStoreFaq[]
  shippingMethods: PublicShippingMethod[]
}
async function callPublic<T>(action: string): Promise<T> {
  const res = await fetch(`${FN_URL}?action=${encodeURIComponent(action)}`)
  const text = await res.text()
  let data: T & { error?: string }
  try { data = JSON.parse(text) as T & { error?: string } } catch { throw new Error('پاسخ نامعتبر از سرور') }
  if (!res.ok) throw new Error(data?.error || `خطای سرور (${res.status})`)
  return data
}
export const storeInfoApi = {
  get: () => callPublic<{ store: PublicStoreInfo }>('store_info'),
}
export interface MyOrderItem { title: string; qty: number }
export interface MyOrder { id: string; order_number: string; total_amount: number; status: string; payment_status: string; created_at: string; items: MyOrderItem[] }
export const myOrdersApi = {
  list: () => call<{ orders: MyOrder[] }>('my_orders'),
}
