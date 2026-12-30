// بارگذاری کاتالوگ از Supabase (فقط‌خواندنی). خطا پرتاب می‌شود — caller باید به دادهٔ bundled برگردد.
import { supabase } from './supabase'
import { buildCategoryIdToSlug, mapCategory, mapProduct } from './catalogMap'
import type { CategoryRow, ProductRow } from './catalogMap'
import type { Category, Product } from '../types'

export type { CategoryRow, ProductRow }
export { mapCategory, mapProduct, buildCategoryIdToSlug }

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
  const categories = ((categoryRows ?? []) as CategoryRow[]).map(mapCategory)
  const categoryIdToSlug = buildCategoryIdToSlug(categories)
  const products = ((productRows ?? []) as ProductRow[]).map((row) => mapProduct(row, categoryIdToSlug))
  if (products.length === 0 || categories.length === 0) {
    throw new Error('Supabase catalog returned empty result set')
  }
  return { products, categories }
}
