// تبدیل bazarkif-raw.jsonl به src/data/bazarkif.ts
import fs from 'fs'

const raw = fs.readFileSync('/home/user/yehja/scripts/bazarkif-raw.jsonl', 'utf8').trim().split('\n').map(JSON.parse)
const DAY = 86400000
const now = Date.now()

const CATEGORY_DEFS = [
  { slug: 'backpacks', name: 'کوله پشتی و اسپرت', icon: '🎒' },
  { slug: 'men-bags', name: 'کیف مردانه و اداری', icon: '💼' },
  { slug: 'women-bags', name: 'کیف زنانه', icon: '👜' },
  { slug: 'kids-bags', name: 'بچه‌گانه و مدرسه', icon: '🧒' },
  { slug: 'passport-bags', name: 'کیف پاسپورتی', icon: '🛂' },
  { slug: 'duffle-bags', name: 'ساک، چمدان و مسافرتی', icon: '🧳' },
  { slug: 'wallets', name: 'کیف پول و جاکارتی', icon: '👛' },
]

function categoryOf(t) {
  if (/چمدان/.test(t)) return 'duffle-bags'
  if (/جاکارتی|جا کارتی|کارتی|کیف پول|موبایلی/.test(t)) return 'wallets'
  if (/پاسپورت/.test(t)) return 'passport-bags'
  if (/ساک/.test(t)) return 'duffle-bags'
  if (/کوله/.test(t)) return 'backpacks'
  if (/بچه|بچگانه|مدرسه|تحصیلی|دخترانه|پسرانه|فانتزی/.test(t)) return 'kids-bags'
  if (/زنانه|زنا |هرمس|پاییزی/.test(t)) return 'women-bags'
  if (/مردانه|اداری|دوشی|دستی مردانه/.test(t)) return 'men-bags'
  if (/زنانه/.test(t)) return 'women-bags'
  return 'bags'
}

const hues = [
  ['#123f3a', '#1d5b52'], ['#3a2b17', '#5b4526'], ['#1f2a44', '#31406b'],
  ['#3d1f2d', '#5f3247'], ['#1c3a2a', '#2e5b43'], ['#33241c', '#554031'],
  ['#2b2438', '#463d5c'], ['#123c4e', '#1f5d78'], ['#402222', '#633636'],
]
function hash(s) { let h = 0; for (let i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) | 0 } return Math.abs(h) }
function codeOf(t, i) {
  const m = t.match(/کد\s*([0-9۰-۹]+)/)
  if (m) { let d = m[1].replace(/[۰-۹]/g, (c) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(c)); return d }
  return String(10000 + i)
}
const esc = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
const catName = Object.fromEntries([...CATEGORY_DEFS, { slug: 'bags', name: 'کیف و کوله' }].map(c => [c.slug, c.name]))

const products = raw.map((o, i) => {
  const title = o.t.replace(/\s+/g, ' ').trim()
  const slug = categoryOf(title)
  const code = codeOf(title, i)
  const price = o.p === 0 ? 0 : Math.max(o.p, o.r)
  const salePrice = o.r > o.p && o.p > 0 ? o.p : undefined
  const stock = o.p === 0 ? 0 : 12 + (hash(title) % 40)
  const hue = hues[hash(title) % hues.length]
  const priceTxt = price.toLocaleString('fa-IR')
  return {
    id: 'bk-' + code + '-' + i,
    title,
    categorySlug: slug,
    price,
    ...(salePrice ? { salePrice } : {}),
    stock,
    sku: 'BK-' + code,
    rating: 4.5,
    reviewsCount: 0,
    sales: 0,
    featured: false,
    bestseller: false,
    model: 'backpack',
    hue,
    short: `${title} — کیفیت عمده، ارسال سریع سراسری و ۷ روز مهلت تست`,
    description: `«${title}» از مجموعه کیف و کوله بازار کیف است؛ دوخت مقاوم، زیپ روان و ضمانت اصالت کالا. مناسب مصرف روزمره، مدرسه، دانشگاه و خرید سازمانی و عمده. ارسال سریع سراسری + ۷ روز مهلت تست و پرداخت اقساطی با اسنپ‌پی، دیجی‌پی و ترب‌پی.`,
    specs: [
      { key: 'کد محصول', value: code },
      { key: 'دسته‌بندی', value: catName[slug] || 'کیف و کوله' },
      { key: 'وضعیت', value: o.p === 0 ? 'ناموجود (قیمت ثبت نشده)' : 'موجود — آماده ارسال' },
      { key: 'گارانتی', value: '۷ روز مهلت تست + ضمانت اصالت کالا' },
    ],
    seoTitle: `${title} | خرید با قیمت عمده در یه جا`,
    seoDesc: `خرید ${title} با قیمت ${priceTxt} تومان؛ کیفیت عمده بازار کیف، ارسال سریع سراسری، ۷ روز مهلت تست و پرداخت اقساطی در یه جا.`,
    createdAt: now - (hash(title) % 300) * DAY,
  }
})

const cats = CATEGORY_DEFS.map(c => ({ id: 'cat-' + c.slug, name: c.name, slug: c.slug, icon: c.icon }))
const out = `// این فایل به‌صورت خودکار از bazarkif.org (پخش عمده بازار کیف) تولید شده است.
// منبع: https://bazarkif.org/wp-json/wc/store/v1/products
// بازتولید: node scripts/generate-bazarkif.mjs
import type { Category, Product } from '../types'

export const BAZARKIF_CATEGORIES: Category[] = ${JSON.stringify(cats, null, 2)}

export const BAZARKIF_PRODUCTS: Product[] = ${JSON.stringify(products, null, 2)}
`
fs.writeFileSync('/home/user/yehja/src/data/bazarkif.ts', out)
console.log('products:', products.length, 'categories:', cats.length)
const bySlug = {}
for (const p of products) bySlug[p.categorySlug] = (bySlug[p.categorySlug] || 0) + 1
console.log(bySlug)
