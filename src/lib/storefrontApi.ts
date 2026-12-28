import { supabase } from './supabase'

// فراخوانی‌های self-service فروشگاه (نیازمند ورود کاربر؛ بدون service role).
// قیمت/تخفیف/ثبت هرگز این‌جا تصمیم گرفته نمی‌شوند — فقط درخواست ثبت/استعلام به Edge Function می‌رود.
const FN_URL = 'https://mxoklchpsqhkzanaxcxt.supabase.co/functions/v1/admin-api'

async function call<T>(
  action: string,
  params: Record<string, string> | undefined,
  body: unknown,
  requiresAuth = true,
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (requiresAuth && !token) return { ok: false, error: 'برای این عملیات باید وارد حساب شوید.' }
  const qs = new URLSearchParams({ action, ...(params ?? {}) })
  let res: Response
  try {
    res = await fetch(`${FN_URL}?${qs.toString()}`, {
      method: body ? 'POST' : 'GET',
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    return { ok: false, error: 'اتصال شبکه برقرار نشد؛ دوباره تلاش کنید.' }
  }
  let parsed: Record<string, unknown> = {}
  try { parsed = (await res.json()) as Record<string, unknown> } catch { /* پاسخ غیر JSON */ }
  if (!res.ok) {
    const msg = typeof parsed?.error === 'string' && parsed.error.trim() ? parsed.error : `خطای سرور (${res.status})`
    return { ok: false, error: msg }
  }
  return { ok: true, data: parsed as T }
}

export interface CouponCheckResult { ok: boolean; code?: string; discount?: number }

/** استعلام کوپن (بدون اثر جانبی) — تخفیف نهایی همیشه فقط داخل RPC ثبت سفارش محاسبه می‌شود. */
export async function couponCheckRemote(code: string, subtotal: number): Promise<{ ok: true; discount: number } | { ok: false; error: string }> {
  const res = await call<CouponCheckResult>('coupon_check', undefined, { code, subtotal })
  if (!res.ok) return { ok: false, error: res.error }
  const discount = Math.max(0, Math.round(Number(res.data.discount) || 0))
  return { ok: true, discount }
}

// ---------- دیدگاه‌ها ----------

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

/** دیدگاه‌های تأییدشدهٔ محصول — خروجی عمومی: نام‌ها ماسک‌شده‌اند و هیچ دادهٔ خامی برنمی‌گردد. */
export async function fetchPublicReviews(productId: string): Promise<{ ok: true; reviews: PublicReview[] } | { ok: false; error: string }> {
  const res = await call<{ reviews: PublicReview[] }>('reviews_list_public', { productId }, undefined, false)
  if (!res.ok) return { ok: false, error: res.error }
  return { ok: true, reviews: Array.isArray(res.data.reviews) ? res.data.reviews : [] }
}

/** ثبت دیدگاه (در انتظار تأیید). «خرید تأییدشده» فقط سمت سرور و فقط با delivered قطعی محاسبه می‌شود. */
export async function submitReviewRemote(input: { productId: string; rating: number; title: string; body: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  const res = await call<{ ok: boolean }>('review_submit', undefined, input)
  if (!res.ok) return { ok: false, error: res.error }
  return { ok: true }
}
