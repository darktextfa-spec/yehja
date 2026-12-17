import type { Category, Product } from '../types'
import { supabase } from './supabase'

// Rows coming back from yehja_products / yehja_categories.
// App data lives in the `data` jsonb column (see scripts/build-seed-json.mjs).
interface ProductRow {
  id: string
  slug: string
  title: string
  price: number
  stock: number
  category_id: string | null
  featured: boolean
  data: Record<string, unknown> | null
}

interface CategoryRow {
  id: string
  slug: string
  name: string
  sort_order: number
  data: { icon?: string; parentId?: string | null; productIds?: string[] } | null
}

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback)
const num = (v: unknown, fallback = 0): number => {
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? n : fallback
}

function mapProduct(row: ProductRow): Product {
  const d = row.data ?? {}
  const categorySlug = str(row.category_id ?? '').replace(/^cat-/, '')
  const listPrice = num(d.listPrice, row.price)
  const sale = num(d.salePrice, 0)
  const salePrice = sale > 0 && sale < listPrice ? sale : undefined
  const specs = Array.isArray(d.specs) ? (d.specs as { key: string; value: string }[]) : []
  const hueRaw = Array.isArray(d.hue) ? (d.hue as unknown[]) : []
  const hue: [string, string] = [
    str(hueRaw[0], '#64748b'),
    str(hueRaw[1], '#1e293b'),
  ]
  return {
    id: row.id,
    title: row.title,
    categorySlug,
    price: listPrice,
    salePrice,
    stock: Math.max(0, Math.round(row.stock)),
    sku: str(d.sku, row.slug.toUpperCase()),
    rating: num(d.rating, 4.5),
    reviewsCount: Math.max(0, Math.round(num(d.reviewsCount, 0))),
    sales: Math.max(0, Math.round(num(d.sales, 0))),
    featured: !!row.featured,
    bestseller: !!d.bestseller,
    model: d.model === 'watch' ? 'watch' : 'backpack',
    hue,
    short: str(d.short),
    description: str(d.description),
    specs,
    seoTitle: str(d.seoTitle, row.title),
    seoDesc: str(d.seoDesc),
    createdAt: num(d.createdAt, Date.now()),
  }
}

const ICON_EMOJI: Record<string, string> = {
  scissors: '✂️', wind: '💨', headphones: '🎧', sparkles: '✨',
  watch: '⌚', shirt: '👕', phone: '📱', home: '🏠', bag: '🎒', audio: '🎧',
}

function iconEmoji(icon: unknown): string {
  const s = str(icon).trim()
  if (!s) return '📦'
  // emoji or short symbol → keep as-is; lucide component names → mapped emoji
  if (s.length <= 3 && /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}✂🎧⌚]/u.test(s)) return s
  return ICON_EMOJI[s.toLowerCase()] ?? '📦'
}

function mapCategory(row: CategoryRow): Category {
  const d = row.data ?? {}
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    icon: iconEmoji(d.icon),
    parentId: d.parentId ?? undefined,
    productIds: Array.isArray(d.productIds) ? d.productIds : undefined,
  }
}

/** Fetch the catalog from Supabase. Throws on error — callers should fall back to bundled data. */
export async function fetchRemoteCatalog(): Promise<{ products: Product[]; categories: Category[] }> {
  const { data: productRows, error: pErr } = await supabase
    .from('yehja_products')
    .select('id,slug,title,price,stock,category_id,featured,data')
    .eq('is_active', true)
  if (pErr) throw pErr
  const { data: categoryRows, error: cErr } = await supabase
    .from('yehja_categories')
    .select('id,slug,name,sort_order,data')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
  if (cErr) throw cErr
  const products = (productRows ?? []).map(mapProduct)
  const categories = (categoryRows ?? []).map(mapCategory)
  if (products.length === 0 || categories.length === 0) {
    throw new Error('Supabase catalog returned empty result set')
  }
  return { products, categories }
}

export interface RemoteOrderInput {
  id: string
  code: string
  userId: string
  customerName: string
  customerPhone: string
  total: number
  paymentProvider: string
  payload: Record<string, unknown>
}

/** Best-effort insert of an order into yehja_orders (guest checkout). Never throws. */
export async function pushRemoteOrder(input: RemoteOrderInput): Promise<boolean> {
  try {
    const now = new Date().toISOString()
    const { error } = await supabase.from('yehja_orders').insert({
      id: input.id,
      order_number: input.code,
      user_id: input.userId,
      customer_name: input.customerName,
      customer_phone: input.customerPhone,
      total_amount: Math.max(0, Math.round(input.total)),
      payment_provider: input.paymentProvider,
      payment_status: 'pending',
      status: 'pending',
      data: input.payload,
      created_at: now,
      updated_at: now,
    })
    if (error) { console.warn('[yehja] order insert failed:', error.message); return false }
    return true
  } catch (e) {
    console.warn('[yehja] order insert error:', e)
    return false
  }
}
