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

function mapProduct(row: ProductRow, catSlugById?: Map<string, string>): Product {
  const d = row.data ?? {}
  const rawCat = str(row.category_id ?? '')
  // انتخاب slug واقعی دسته از جدول دسته‌ها؛ اگر پیدا نشد همان پسوند cat- حذف‌شده برگردانده می‌شود
  const categorySlug = catSlugById?.get(rawCat) ?? rawCat.replace(/^cat-/, '')
  const currentPrice = num(d.price, row.price) || row.price
  // در دادهٔ واقعی: row.price = قیمت فروش فعلی، compareAtPrice = قیمت قبل از تخفیف (خط‌خورده)
  const compareAt = num(d.compareAtPrice, 0)
  const hasSale = compareAt > currentPrice && currentPrice > 0
  const listPrice = hasSale ? compareAt : currentPrice
  const salePrice = hasSale ? currentPrice : undefined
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
    reviewsCount: Math.max(0, Math.round(num(d.reviewCount, num(d.reviewsCount, 0)))),
    sales: Math.max(0, Math.round(num(d.salesCount, num(d.sales, 0)))),
    featured: !!row.featured,
    bestseller: !!d.bestseller,
    model: d.model === 'watch' ? 'watch' : 'backpack',
    hue,
    imageUrl: str(d.imageUrl) || (Array.isArray(d.images) && typeof d.images[0] === 'string' ? (d.images[0] as string) : undefined),
    images: Array.isArray(d.images) ? (d.images as unknown[]).filter((x): x is string => typeof x === 'string' && x.length > 0) : [],
    short: str(d.shortDesc, str(d.short)),
    description: str(d.description),
    specs,
    seoTitle: str(d.seoTitle, row.title),
    seoDesc: str(d.seoDescription, str(d.seoDesc)),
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
  const categories = (categoryRows ?? []).map(mapCategory)
  const catSlugById = new Map<string, string>((categoryRows ?? []).map((c) => [c.id, c.slug]))
  const products = (productRows ?? []).map((r) => mapProduct(r, catSlugById))
  if (products.length === 0 || categories.length === 0) {
    throw new Error('Supabase catalog returned empty result set')
  }
  return { products, categories }
}
