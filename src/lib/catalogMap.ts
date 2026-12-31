// نگاشت خالص ردیف‌های yehja_products / yehja_categories به انواع Domain — بدون هیچ وابستگی شبکه‌ای.
// جدا از supabaseCatalog.ts تا بتوان در Deno unit-test مستقل از import.meta.env اجراش کرد.
import type { Category, Product } from '../types'

// ردیف‌هایی که از yehja_products / yehja_categories می‌آیند.
// App data در ستون jsonb ‏`data` زندگی می‌کند (نگاه کنید به scripts/build-seed-json.mjs).
export interface ProductRow {
  id: string
  slug: string
  title: string
  price: number
  stock: number
  category_id: string | null
  featured: boolean
  data: Record<string, unknown> | null
}

export interface CategoryRow {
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

export function mapProduct(
  row: ProductRow,
  categoryIdToSlug: Map<string, string>,
): Product {
  const d = row.data ?? {}
  // اتصال واقعی product.category_id → category.id → category.slug؛
  // حدس قبلی «category_id منهای پیشوند cat-» را رها کردیم (باعث ۰ نتیجه برای
  // clippers-shavers / hair-dryers-stylers / wireless-earbuds / oral-personal-care می‌شد).
  const categorySlug =
    categoryIdToSlug.get(row.category_id ?? '') ??
    str(row.category_id ?? '').replace(/^cat-/, '')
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

export function mapCategory(row: CategoryRow): Category {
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

/** نگاشت id دسته → slug از خود دادهٔ همان fetch (نه از جدول جدا) */
export function buildCategoryIdToSlug(categories: Category[]): Map<string, string> {
  return new Map(categories.map((c) => [c.id, c.slug]))
}
