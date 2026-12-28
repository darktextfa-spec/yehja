import { supabase } from './supabase'

// Owner-only admin API (Supabase Edge Function) backed by the service role.
const FN_URL = 'https://mxoklchpsqhkzanaxcxt.supabase.co/functions/v1/admin-api'

async function accessToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

async function call<T>(action: string, params?: Record<string, string>, body?: unknown): Promise<T> {
  const token = await accessToken()
  if (!token) throw new Error('برای دیدن سفارش‌های واقعی، با «ورود با کد پیامک» به‌عنوان مدیر وارد شوید.')
  const qs = new URLSearchParams({ action, ...(params ?? {}) })
  const res = await fetch(`${FN_URL}?${qs.toString()}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  let data: T & { error?: string }
  try { data = JSON.parse(text) as T & { error?: string } } catch { data = { error: text } as T & { error?: string } }
  if (!res.ok) {
    const code = data?.error || ''
    const fa =
      code === 'missing token' || code === 'invalid token'
        ? 'برای دیدن این بخش، با «ورود با کد پیامک» به‌عنوان مدیر وارد شوید.'
        : code === 'forbidden: owner only'
          ? 'این بخش فقط برای شماره موبایل مالک فروشگاه است.' : code || `خطای سرور (${res.status})`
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

// ردیف خام کوپن از سرور: ستون‌های جدول + سند jsonb «data». شمارندهٔ مصرف (usedCount) فقط-خواندنی است.
export interface RemoteCoupon {
  id: string
  code: string
  is_active: boolean
  data: Record<string, unknown> | null
}
export interface CouponSaveInput {
  id?: string
  code: string
  title?: string
  type: 'percent' | 'fixed'
  value: number
  minOrderAmount: number
  maxDiscountAmount: number
  usageLimit: number
  maxUsesPerPhone: number
  audience: 'all' | 'new' | 'phone'
  phones: string[]
  isActive: boolean
  expiresAt: string | null
}

// ردیف دیدگاه برای پنل مدیریت (فقط admin/owner با پرمیشن reviews)
export interface RemoteAdminReview {
  id: string
  product_id: string
  status: 'pending' | 'approved' | 'rejected' | string
  rating: number
  data: Record<string, unknown> | null
  created_at: string
}

export const adminApi = {
  stats: () => call<RemoteStats>('stats'),
  orders: (status?: string) => call<{ orders: RemoteOrder[] }>('orders', { limit: '100', ...(status && status !== 'all' ? { status } : {}) }),
  updateOrder: (id: string, status: string) => call<{ ok: boolean; noop?: boolean }>('update_order', undefined, { id, status }),
  updateOrderData: (id: string, patch: { trackingCode?: string; note?: string }) => call<{ ok: boolean }>('update_order_data', undefined, { id, ...patch }),
  products: (q?: string) => call<{ products: RemoteProduct[] }>('products', q ? { q } : {}),
  updateProduct: (patch: Partial<RemoteProduct> & { id: string }) => call<{ ok: boolean }>('update_product', undefined, patch),
  coupons: () => call<{ coupons: RemoteCoupon[] }>('coupons_list'),
  couponSave: (input: CouponSaveInput) => call<{ coupon: RemoteCoupon }>('coupon_save', undefined, input),
  couponToggle: (id: string, is_active: boolean) => call<{ coupon: RemoteCoupon }>('coupon_toggle', undefined, { id, is_active }),
  couponDelete: (id: string) => call<{ ok: boolean }>('coupon_delete', undefined, { id }),
  reviews: (status?: string) => call<{ reviews: RemoteAdminReview[] }>('reviews_list', status && status !== 'all' ? { status } : {}),
  reviewSetStatus: (id: string, status: 'pending' | 'approved' | 'rejected') => call<{ review: RemoteAdminReview }>('review_set_status', undefined, { id, status }),
  reviewDelete: (id: string) => call<{ ok: boolean }>('review_delete', undefined, { id }),
}
