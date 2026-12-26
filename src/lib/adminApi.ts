import { supabase } from './supabase'

// Owner-only admin API (Supabase Edge Function) backed by the service role.
const FN_URL = 'https://mxoklchpsqhkzanaxcxt.supabase.co/functions/v1/admin-api'

async function accessToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

async function call<T>(action: string, params?: Record<string, string>, body?: unknown): Promise<T> {
  const token = await accessToken()
  if (!token) throw new Error('برای ثبت سفارش واقعی و دیدن تاریخچهٔ سفارش‌ها، با کد یک‌بارمصرف پیامکی وارد حساب شوید.')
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

export const adminApi = {
  stats: () => call<RemoteStats>('stats'),
  orders: (status?: string) => call<{ orders: RemoteOrder[] }>('orders', { limit: '100', ...(status && status !== 'all' ? { status } : {}) }),
  updateOrder: (id: string, status: string) => call<{ ok: boolean }>('update_order', undefined, { id, status }),
  updateOrderData: (id: string, patch: { trackingCode?: string; note?: string }) => call<{ ok: boolean }>('update_order_data', undefined, { id, ...patch }),
  products: (q?: string) => call<{ products: RemoteProduct[] }>('products', q ? { q } : {}),
  updateProduct: (patch: Partial<RemoteProduct> & { id: string }) => call<{ ok: boolean }>('update_product', undefined, patch),
}

export interface CustomerOrderSummary {
  id: string
  order_number: string
  total_amount: number
  status: string
  payment_status: string
  created_at: string
  items: { title: string; qty: number }[]
}

export interface CheckoutOrderItem {
  id: string
  title: string
  qty: number
  unitPrice: number
}

export interface CheckoutOrder {
  id: string
  code: string
  subtotal: number
  shippingCost: number
  shippingMethod: string
  discount: number
  total: number
  paymentProvider: 'cod'
  status: 'pending'
  items: CheckoutOrderItem[]
}

export const checkoutApi = {
  placeOrder: (body: {
    idempotencyKey: string
    addressLine: string
    shippingMethodId: string
    couponCode: string
    note: string
    items: { id: string; qty: number }[]
  }) => call<{ ok: boolean; deduplicated?: boolean; order: CheckoutOrder }>('place_order', undefined, body),
  checkCoupon: (body: { code: string; subtotal: number }) =>
    call<{ ok: boolean; code: string; discount: number }>('coupon_check', undefined, body),
  myOrders: () => call<{ orders: CustomerOrderSummary[] }>('my_orders'),
}
