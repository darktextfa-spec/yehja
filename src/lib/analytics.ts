import type { PublicAnalytics } from './adminApi'

/**
 * لایهٔ تحلیل و تبلیغات یه جا.
 * — هیچ تگ/پیکسلی تا وقتی شناسه‌اش در تنظیمات سایت ثبت نشده لود نمی‌شود.
 * — اگر «نیاز به رضایت» روشن باشد (پیش‌فرض)، تا ثبت انتخاب کاربر هیچ چیز لود نمی‌شود.
 * — همهٔ رویدادها وقتی ابزار خاموش/رضایت داده نشده باشد بی‌ضرر نادیده گرفته می‌شوند.
 */

const CONSENT_KEY = 'yehja-consent'
type Consent = 'granted' | 'denied'

let config: PublicAnalytics | null = null
let loaded = false

const dim = (s: string | undefined | null, max = 40) => (typeof s === 'string' ? s.trim().slice(0, max) : '')

export function readConsent(): Consent | null {
  try {
    const v = localStorage.getItem(CONSENT_KEY)
    return v === 'granted' || v === 'denied' ? v : null
  } catch { return null }
}

export function hasAnalyticsId(a?: PublicAnalytics | null): boolean {
  if (!a) return false
  return !!(dim(a.gtmId) || dim(a.ga4Id) || dim(a.metaPixelId) || dim(a.clarityId))
}

export function shouldShowConsent(a?: PublicAnalytics | null): boolean {
  return hasAnalyticsId(a) && (a?.consentRequired !== false) && readConsent() === null
}

export function analyticsReady(): boolean {
  return hasAnalyticsId(config) && (config?.consentRequired === false || readConsent() === 'granted')
}

function injectScript(src: string, attrs: Record<string, string> = {}) {
  const s = document.createElement('script')
  s.async = true
  s.src = src
  for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v)
  document.head.appendChild(s)
}

interface DataLayerWindow extends Window {
  dataLayer?: unknown[]
  gtag?: (...args: unknown[]) => void
  fbq?: ((...args: unknown[]) => void) & { queue?: unknown[]; loaded?: boolean; version?: string; callMethod?: (...args: unknown[]) => void }
  _fbq?: unknown
  clarity?: ((...args: unknown[]) => void) & { q?: unknown[] }
}
const w = (): DataLayerWindow => window as unknown as DataLayerWindow

function loadTools(a: PublicAnalytics) {
  if (loaded) return
  loaded = true
  const win = w()
  if (a.gtmId) {
    win.dataLayer = win.dataLayer || []
    win.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' })
    injectScript('https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(a.gtmId))
  }
  if (a.ga4Id) {
    win.dataLayer = win.dataLayer || []
    win.gtag = function gtag(...args: unknown[]) { (win.dataLayer as unknown[]).push(args) }
    win.gtag('js', new Date())
    win.gtag('config', a.ga4Id)
    injectScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(a.ga4Id))
  }
  if (a.metaPixelId && !win.fbq) {
    const fbq = function (...args: unknown[]) {
      if (fbq.callMethod) fbq.callMethod(...args)
      else (fbq.queue as unknown[]).push(args)
    } as NonNullable<DataLayerWindow['fbq']>
    fbq.queue = []
    fbq.loaded = true
    fbq.version = '2.0'
    win.fbq = fbq
    win._fbq = fbq
    injectScript('https://connect.facebook.net/en_US/fbevents.js')
    fbq('init', a.metaPixelId)
    fbq('track', 'PageView')
  }
  if (a.clarityId) {
    if (!win.clarity) {
      const clarity = function (...args: unknown[]) { (clarity.q = clarity.q || []).push(args) } as NonNullable<DataLayerWindow['clarity']>
      win.clarity = clarity
    }
    injectScript('https://www.clarity.ms/tag/' + encodeURIComponent(a.clarityId))
  }
}

export function initAnalytics(a?: PublicAnalytics | null): void {
  if (!a) return
  config = {
    gtmId: dim(a.gtmId),
    ga4Id: dim(a.ga4Id),
    metaPixelId: dim(a.metaPixelId),
    clarityId: dim(a.clarityId),
    consentRequired: a.consentRequired !== false,
  }
  if (!hasAnalyticsId(config)) return
  if (config.consentRequired && readConsent() !== 'granted') return // منتظر بنر رضایت می‌مانیم
  loadTools(config)
}

export function grantConsent(): void {
  try { localStorage.setItem(CONSENT_KEY, 'granted') } catch { /* ignore */ }
  if (config) loadTools(config)
}

export function denyConsent(): void {
  try { localStorage.setItem(CONSENT_KEY, 'denied') } catch { /* ignore */ }
}

/** سبد را به رویداد begin_checkout تبدیل می‌کند — در سه نقطهٔ شروع پرداخت صدا زده می‌شود */
export function trackBeginCheckout(
  lines: { productId: string; qty: number }[],
  products: { id: string; title: string; price: number; salePrice?: number | null; categorySlug?: string }[],
): void {
  const items: ItemParam[] = []
  let value = 0
  for (const l of lines) {
    const p = products.find((x) => x.id === l.productId)
    if (!p) continue
    const unit = p.salePrice ?? p.price
    value += unit * l.qty
    items.push({ item_id: p.id, item_name: p.title, item_category: p.categorySlug, price: unit, quantity: l.qty })
  }
  if (items.length) track('begin_checkout', { currency: 'IRR', value, items })
}

// رویداد «سفارش ثبت‌شده (پرداخت‌نشده)»: سفارش COD همیشه pending است؛ purchase واقعی فقط پس از تأیید پرداخت رخ می‌دهد
export type AnalyticsEvent = 'view_item' | 'add_to_cart' | 'begin_checkout' | 'order_placed' | 'purchase' | 'login' | 'sign_up' | 'search'

interface ItemParam { item_id?: string; item_name?: string; price?: number; quantity?: number; item_category?: string }

export function track(event: AnalyticsEvent, params: Record<string, unknown> = {}): void {
  if (!config || !hasAnalyticsId(config)) return
  if (config.consentRequired && readConsent() !== 'granted') return
  const win = w()
  const items = Array.isArray(params.items) ? (params.items as ItemParam[]) : undefined
  try {
    if (win.gtag) win.gtag('event', event, params)
    else if (win.dataLayer) win.dataLayer.push({ event, ...params })
    const fbName = ({ view_item: 'ViewContent', add_to_cart: 'AddToCart', begin_checkout: 'InitiateCheckout', purchase: 'Purchase', search: 'Search' } as Partial<Record<AnalyticsEvent, string>>)[event]
    if (fbName && win.fbq) {
      if (event === 'search') win.fbq('track', 'Search', { search_string: typeof params.search_term === 'string' ? params.search_term : undefined })
      else win.fbq('track', fbName, {
        value: typeof params.value === 'number' ? params.value : undefined,
        currency: 'IRR', // مبلغ‌ها به تومان‌اند؛ بازار ایران با IRR گزارش می‌شود
        content_type: 'product',
        content_ids: items?.map((i) => i.item_id).filter(Boolean),
        num_items: items?.reduce((s, i) => s + (i.quantity ?? 1), 0),
      })
    }
  } catch { /* تحلیل هرگز نباید تجربهٔ خرید را بشکند */ }
}
