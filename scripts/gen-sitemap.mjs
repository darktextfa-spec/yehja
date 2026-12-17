// تولید sitemap.xml از محصولات فعال — قبل از بیلد اجرا می‌شود.
// دسترسی فقط‌خواندنی با کلید publishable (همان کلیدی که فرانت دارد) صورت می‌گیرد.
import { writeFileSync } from 'node:fs'

const SITE = 'https://yehja.ir'
const SUPABASE_URL = process.env.VITE_SUPABASE_URL ?? 'https://mxoklchpsqhkzanaxcxt.supabase.co'
const ANON = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_csnCl2deJ7IxM1HlTaVMFg_x2JDuN3p'
const TODAY = new Date().toISOString().slice(0, 10)

const urls = [
  { loc: '/', priority: '1.0', changefreq: 'daily' },
  { loc: '/shop', priority: '0.9', changefreq: 'daily' },
  { loc: '/about', priority: '0.5', changefreq: 'monthly' },
  { loc: '/contact', priority: '0.6', changefreq: 'monthly' },
  { loc: '/terms', priority: '0.3', changefreq: 'yearly' },
]

try {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/yehja_products?select=id&is_active=eq.true`, {
    headers: { apikey: ANON, Authorization: `Bearer ${ANON}` },
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const rows = await res.json()
  for (const r of rows) {
    if (r?.id) urls.push({ loc: `/product/${encodeURIComponent(r.id)}`, priority: '0.8', changefreq: 'weekly' })
  }
  console.log(`[sitemap] ${rows.length} product urls`)
} catch (e) {
  console.warn('[sitemap] product fetch failed, static-only sitemap:', e?.message ?? e)
}

const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE}${u.loc}</loc><lastmod>${TODAY}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`).join('\n')}
</urlset>
`
writeFileSync(new URL('../public/sitemap.xml', import.meta.url), body)
console.log('[sitemap] public/sitemap.xml written with', urls.length, 'urls')
