// آزمون رگرسیون — باگ نگاشت category_id → slug در کاتالوگ زندهٔ استیج.
// قبل از اصلاح، «category_id منهای cat-» فرض می‌شد و برای ۱۲ از ۱۳ دستهٔ استیج
// (از جمله cat-clippers→clippers-shavers) slug اشتباه تولید می‌کرد و فیلتر
// دسته در فروشگاه همیشه خالی می‌ماند. خالص و بدون شبکهٔ واقعی.
// اجرا: deno test supabase/tests/catalog_map_test.ts

import { assertEquals } from 'jsr:@std/assert'
import { buildCategoryIdToSlug, mapCategory, mapProduct } from '../../src/lib/catalogMap.ts'
import type { CategoryRow, ProductRow } from '../../src/lib/catalogMap.ts'

// ردیف‌های نمایشی عیناً از اسکیمای استیج (ستون‌های YehJa + jsonb ‏data) — بدون هیچ دادهٔ واقعی مشتری
const categoryRows: CategoryRow[] = [
  { id: 'cat-clippers', slug: 'clippers-shavers', name: 'ماشین اصلاح و ریش‌تراش', sort_order: 1, data: { icon: 'scissors' } },
  { id: 'cat-haircare', slug: 'hair-dryers-stylers', name: 'خشک‌کن و استایلر', sort_order: 2, data: { icon: 'wind' } },
  { id: 'cat-audio', slug: 'wireless-earbuds', name: 'هندزفری بی‌سیم', sort_order: 3, data: null },
  { id: 'cat-oral', slug: 'oral-personal-care', name: 'بهداشت دهان', sort_order: 4, data: null },
  { id: 'cat-smartwatch', slug: 'smartwatch', name: 'ساعت هوشمند', sort_order: 5, data: null },
  { id: 'cat-backpacks', slug: 'backpacks', name: 'کوله پشتی', sort_order: 6, data: null },
]

const categories = categoryRows.map(mapCategory)
const idToSlug = buildCategoryIdToSlug(categories)

Deno.test('نگاشت id→slug برای هر ۶ دستهٔ نمایانگرِ باگ دقیقاً slug دیتابیس را می‌دهد', () => {
  assertEquals(idToSlug.get('cat-clippers'), 'clippers-shavers')
  assertEquals(idToSlug.get('cat-haircare'), 'hair-dryers-stylers')
  assertEquals(idToSlug.get('cat-audio'), 'wireless-earbuds')
  assertEquals(idToSlug.get('cat-oral'), 'oral-personal-care')
  assertEquals(idToSlug.get('cat-smartwatch'), 'smartwatch')
  assertEquals(idToSlug.get('cat-backpacks'), 'backpacks')
})

Deno.test('محصول با category_id برابر cat-clippers دقیقاً slug ‏«clippers-shavers» می‌گیرد (فیلتر دسته فارغ از پیشوند cat-)', () => {
  const row: ProductRow = {
    id: 'prod-vgr-v-140',
    slug: 'vgr-v-140',
    title: 'ماشین اصلاح VGR V-140',
    price: 3490000,
    stock: 18,
    category_id: 'cat-clippers',
    featured: true,
    data: { sku: 'VGR-V140', sales: 10 },
  }
  const p = mapProduct(row, idToSlug)
  assertEquals(p.categorySlug, 'clippers-shavers')
})

Deno.test('category_id ناشناخته بدون کرش به شکل قدیمی برمی‌گردد (سازگاری عقب‌رو)', () => {
  const row: ProductRow = {
    id: 'prod-x', slug: 'x', title: 'کالا', price: 1000, stock: 1,
    category_id: 'cat-mystery', featured: false, data: null,
  }
  const p = mapProduct(row, idToSlug)
  assertEquals(p.categorySlug, 'mystery')
})

Deno.test('زمانی که نگاشت معتبر وجود دارد، هرگز از حدس «منهای پیشوند» استفاده نمی‌شود', () => {
  // حتی اگر «منهای cat-» نتیجه‌ی مبهمی بدهد، نگاشت دیتابیس اولویت مطلق دارد
  const row: ProductRow = {
    id: 'prod-y', slug: 'y', title: 'کالا', price: 1000, stock: 1,
    category_id: 'cat-audio', featured: false, data: null,
  }
  const p = mapProduct(row, idToSlug)
  assertEquals(p.categorySlug, 'wireless-earbuds') // نه «audio»
})

Deno.test('mapCategory با data=null آیکن پیش‌فرض و بدون کرش برمی‌گرداند', () => {
  const c = mapCategory({ id: 'cat-audio', slug: 'wireless-earbuds', name: 'هندزفری', sort_order: 3, data: null })
  assertEquals(c.slug, 'wireless-earbuds')
  assertEquals(c.icon.length > 0, true)
})
