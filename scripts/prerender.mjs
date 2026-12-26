// پیش‌رندر صفحه‌های محصول و دسته‌بندی برای خزنده‌ها — بعد از `vite build` اجرا می‌شود.
// خروجی داخل dist/ نوشته می‌شود؛ nginx با همان SPA fallback، /product/<id>/ و /category/<slug>/ را سرو می‌کند.
// هر صفحه: title/meta/canonical/OG مخصوص + JSON-LD (Product + Offer + BreadcrumbList یا ItemList).
// داده فقط‌خواندنی و با کلید publishable دریافت می‌شود (همان چیزی که در فرانت هست).
// اگر دریافت داده شکست بخورد، اسکریپت با هشدار خارج می‌شود و بیلد خراب نمی‌شود.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const SITE = 'https://yehja.ir'
const SUPABASE_URL = process.env.VITE_SUPABASE_URL ?? 'https://mxoklchpsqhkzanaxcxt.supabase.co'
const ANON = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_csnCl2deJ7IxM1HlTaVMFg_x2JDuN3p'
const headers = { apikey: ANON, Authorization: `Bearer ${ANON}` }

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const distDir = join(root, 'dist')
const templatePath = join(distDir, 'index.html')

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const absUrl = (u) => {
  if (typeof u !== 'string' || !u.trim()) return `${SITE}/img/og-yehja.jpg`
  if (/^https?:\/\//.test(u)) return u
  return SITE + (u.startsWith('/') ? u : '/' + u)
}
const truncate = (s, n = 160) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim()
  return t.length > n ? t.slice(0, n - 1) + '…' : t
}
const jsonLd = (obj) => JSON.stringify(obj).replace(/</g, '\\u003c')

async function rest(path) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers, signal: AbortSignal.timeout(15000) })
  if (!res.ok) throw new Error(`REST ${path} → HTTP ${res.status}`)
  return res.json()
}

/** قالب dist/index.html را با متای اختصاصی صفحه جایگزین می‌کند */
function renderPage(tpl, { title, description, canonical, robots, ogType, ogImage, ogImageAlt, ldjson }) {
  let out = tpl
  const setTag = (re, replacement) => {
    if (!re.test(out)) throw new Error(`prerender: pattern not found in index.html: ${re}`)
    out = out.replace(re, replacement)
  }
  setTag(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
  setTag(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${esc(description)}"`)
  setTag(/<meta name="robots" content="[^"]*"/, `<meta name="robots" content="${esc(robots ?? 'index, follow, max-image-preview:large, max-snippet:-1')}"`)
  setTag(/<link rel="canonical" href="[^"]*"/, `<link rel="canonical" href="${esc(canonical)}"`)
  setTag(/<meta property="og:type" content="[^"]*"/, `<meta property="og:type" content="${esc(ogType)}"`)
  setTag(/<meta property="og:title" content="[^"]*"/, `<meta property="og:title" content="${esc(title)}"`)
  setTag(/<meta property="og:description" content="[^"]*"/, `<meta property="og:description" content="${esc(description)}"`)
  setTag(/<meta property="og:url" content="[^"]*"/, `<meta property="og:url" content="${esc(canonical)}"`)
  setTag(/<meta property="og:image" content="[^"]*"/, `<meta property="og:image" content="${esc(ogImage)}"`)
  setTag(/<meta property="og:image:alt" content="[^"]*"/, `<meta property="og:image:alt" content="${esc(ogImageAlt ?? title)}"`)
  setTag(/<meta name="twitter:title" content="[^"]*"/, `<meta name="twitter:title" content="${esc(title)}"`)
  setTag(/<meta name="twitter:description" content="[^"]*"/, `<meta name="twitter:description" content="${esc(description)}"`)
  setTag(/<meta name="twitter:image" content="[^"]*"/, `<meta name="twitter:image" content="${esc(ogImage)}"`)
  // همهٔ ld+json های صفحه اصلی را برمی‌داریم؛ Organization مشترک را نگه می‌داریم + بلوک‌های اختصاصی صفحه
  const orgMatch = out.match(/<script type="application\/ld\+json">\{"@context": ?"https:\/\/schema\.org", ?"@type": ?"Organization"[\s\S]*?<\/script>/)
  out = out.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/g, '')
  const blocks = (orgMatch ? [orgMatch[0]] : []).concat(ldjson.map((o) => `<script type="application/ld+json">${jsonLd(o)}</script>`))
  out = out.replace('</head>', '    ' + blocks.join('\n    ') + '\n  </head>')
  return out
}

function writePage(relDir, html) {
  const dir = join(distDir, relDir)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'index.html'), html)
}

const breadcrumb = (items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: it.url })),
})

async function main() {
  const tpl = readFileSync(templatePath, 'utf8')
  let products = []
  let categories = []
  try {
    ;[products, categories] = await Promise.all([
      rest('yehja_products?select=id,slug,title,price,stock,category_id,is_active,data&is_active=eq.true&limit=1000'),
      rest('yehja_categories?select=id,slug,name,sort_order,data&is_active=eq.true&order=sort_order.asc'),
    ])
    console.log(`[prerender] fetched ${products.length} products, ${categories.length} categories`)
  } catch (e) {
    console.warn('[prerender] data fetch failed — skipping prerender, SPA still works:', e?.message ?? e)
    return
  }

  const catById = new Map(categories.map((c) => [c.id, c]))
  const byCat = new Map()
  for (const p of products) {
    const k = p.category_id ?? ''
    if (!byCat.has(k)) byCat.set(k, [])
    byCat.get(k).push(p)
  }

  let productCount = 0
  for (const row of products) {
    const d = row.data ?? {}
    const cat = row.category_id ? catById.get(row.category_id) : undefined
    const title = typeof d.seoTitle === 'string' && d.seoTitle.trim() ? d.seoTitle.trim() : `${row.title} | یه جا`
    const description = truncate(d.seoDescription || d.shortDesc || d.description || row.title)
    const canonical = `${SITE}/product/${encodeURIComponent(row.id)}`
    const images = Array.isArray(d.images) ? d.images.filter((x) => typeof x === 'string' && x) : []
    const ogImage = images.length ? absUrl(images[0]) : `${SITE}/img/og-yehja.jpg`
    const current = Number(row.price) || 0
    const compareAt = Number(d.compareAtPrice) || 0
    const sellRial = Math.round(current * 10) // تومان → ریال برای schema.org
    const inStock = Number(row.stock) > 0
    const reviewCount = Number(d.reviewCount ?? 0) || 0
    const rating = Number(d.rating) || 0
    const ldjson = [
      breadcrumb([
        { name: 'خانه', url: `${SITE}/` },
        { name: 'فروشگاه', url: `${SITE}/shop` },
        ...(cat ? [{ name: cat.name, url: `${SITE}/category/${encodeURIComponent(cat.slug)}` }] : []),
        { name: row.title, url: canonical },
      ]),
      {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: row.title,
        sku: typeof d.sku === 'string' ? d.sku : row.id,
        mpn: typeof d.model === 'string' ? d.model : undefined,
        brand: { '@type': 'Brand', name: typeof d.brand === 'string' && d.brand.trim() ? d.brand.trim() : 'یه جا' },
        image: images.length ? images.map(absUrl) : [ogImage],
        description,
        ...(reviewCount > 0 && rating > 0
          ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: rating, reviewCount } }
          : {}),
        offers: {
          '@type': 'Offer',
          url: canonical,
          priceCurrency: 'IRR',
          price: sellRial,
          availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
          itemCondition: 'https://schema.org/NewCondition',
          seller: { '@type': 'Organization', name: 'یه جا' },
          ...(compareAt > current ? { priceValidUntil: new Date(Date.now() + 90 * 86400e3).toISOString().slice(0, 10) } : {}),
        },
      },
    ]
    const html = renderPage(tpl, { title, description, canonical, ogType: 'product', ogImage, ldjson })
    writePage(join('product', encodeURIComponent(row.id)), html)
    productCount++
  }

  let categoryCount = 0
  for (const cat of categories) {
    const slug = cat.slug
    const canonical = `${SITE}/category/${encodeURIComponent(slug)}`
    const items = (byCat.get(cat.id) ?? []).slice(0, 24)
    const description = truncate(cat?.data?.description || `خرید ${cat.name} با قیمت واقعی و ارسال سراسری (۵ تا ۷ روز کاری)، ضمانت اصالت، ۷ روز مهلت تست و پرداخت اقساطی بدون ضامن از فروشگاه اینترنتی یه جا.`)
    const title = `${cat.name} | خرید آنلاین از یه جا`
    const ldjson = [
      breadcrumb([
        { name: 'خانه', url: `${SITE}/` },
        { name: cat.name, url: canonical },
      ]),
      {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: cat.name,
        numberOfItems: items.length,
        itemListOrder: 'https://schema.org/ItemListOrderUnordered',
        itemListElement: items.map((p, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: `${SITE}/product/${encodeURIComponent(p.id)}`,
          name: p.title,
        })),
      },
    ]
    const html = renderPage(tpl, { title, description, canonical, ogType: 'website', ogImage: `${SITE}/img/og-yehja.jpg`, ogImageAlt: cat.name, ldjson })
    writePage(join('category', encodeURIComponent(slug)), html)
    categoryCount++
  }

  console.log(`[prerender] wrote ${productCount} product pages, ${categoryCount} category pages`)
}

main().catch((e) => {
  console.warn('[prerender] unexpected error — skipping prerender, SPA still works:', e?.message ?? e)
})
