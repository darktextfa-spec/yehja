import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Routes, Route, useLocation, useNavigate, Outlet } from 'react-router-dom'
import { AppProvider, useApp } from './store/AppContext'
import Header from './components/Header'
import Footer from './components/Footer'
import CartDrawer from './components/CartDrawer'
import AbandonedCartBanner from './components/AbandonedCartBanner'
import CookieConsent from './components/CookieConsent'
import { initAnalytics } from './lib/analytics'
import { useStoreInfo } from './lib/useStoreInfo'
import Toasts from './components/Toasts'
import AssistantWidget from './components/AssistantWidget'
import Home from './pages/Home'
import Shop from './pages/Shop'
import Category from './pages/Category'
import ProductDetail from './pages/ProductDetail'
import Checkout from './pages/Checkout'
import PaymentResult from './pages/PaymentResult'
import Login from './pages/Login'
import Account from './pages/Account'
// پنل‌های مدیریت فقط وقتی لازم‌اند دانلود می‌شوند — باندل اصلی فروشگاه سبک می‌ماند
const OwnerPortal = lazy(() => import('./pages/Portals').then((m) => ({ default: m.OwnerPortal })))
const AdminPortal = lazy(() => import('./pages/Portals').then((m) => ({ default: m.AdminPortal })))
const SellerPortal = lazy(() => import('./pages/Portals').then((m) => ({ default: m.SellerPortal })))
import { About, Contact, Terms, NotFound } from './pages/Static'

const BASE_TITLE = 'یه جا | فروشگاه اینترنتی همه‌چیز؛ ساعت هوشمند و بازار کیف'
const BASE_DESC = 'خرید آنلاین ساعت هوشمند و کیف، کوله، ساک و چمدان با قیمت واقعی؛ ارسال مطمئن به سراسر کشور (۵ تا ۷ روز کاری)، ضمانت اصالت، ۷ روز مهلت تست و پرداخت نقدی هنگام تحویل.'
const ROUTE_META: [RegExp, { title: string; desc?: string; noindex?: boolean }][] = [
  [/^\/$/, { title: BASE_TITLE, desc: BASE_DESC }],
  [/^\/shop/, { title: 'فروشگاه | یه جا — همه محصولات', desc: 'همه محصولات فروشگاه «یه جا»: ساعت هوشمند، بازار کیف، کیف و کوله با قیمت واقعی و ارسال سراسری.' }],
  [/^\/about/, { title: 'درباره ما | یه جا', desc: 'آشنایی با فروشگاه اینترنتی «یه جا»: ساعت هوشمند و بازار کیف، تک و عمده با قیمت واقعی و پشتیبانی واقعی.' }],
  [/^\/contact/, { title: 'تماس و پشتیبانی | یه جا', desc: 'تلفن ۰۹۹۲۴۹۶۵۲۰۵ — شنبه تا پنجشنبه در تایم اداری با شما هستیم. ایمیل support@yehja.ir' }],
  [/^\/terms/, { title: 'قوانین و مقررات | یه جا' }],
  [/^\/checkout/, { title: 'تکمیل خرید | یه جا', noindex: true }],
  [/^\/login/, { title: 'ورود | یه جا', noindex: true }],
  [/^\/account/, { title: 'حساب من | یه جا', noindex: true }],
  [/^\/yehja-/, { title: 'پنل | یه جا', noindex: true }],
  [/.*/, { title: 'صفحه پیدا نشد | یه جا', noindex: true }],
]

/** عنوان/متای صفحه را بر اساس مسیر تنظیم می‌کند (صفحات محصول عنوان خودشان را می‌گذارند) */
const SITE = 'https://yehja.ir'

/** متا/canonical صفحه را بر اساس مسیر و دادهٔ کاتالوگ تنظیم می‌کند (صفحات محصول نیز اینجا canonical می‌گیرند) */
function RouteMeta() {
  const { pathname, search } = useLocation()
  const { products, categories } = useApp()
  useEffect(() => {
    const setMeta = (selector: string, content: string, attr = 'content') => {
      const el = document.querySelector(selector)
      if (el) el.setAttribute(attr, content)
    }
    let title = BASE_TITLE, desc = BASE_DESC, ogType = 'website', ogImage = `${SITE}/img/og-yehja.jpg`
    let robots = 'index, follow, max-image-preview:large, max-snippet:-1'
    let canonical = SITE + pathname
    const prodMatch = pathname.match(/^\/product\/([^/]+)$/)
    const catMatch = pathname.match(/^\/category\/([^/]+)$/)
    if (prodMatch) {
      const p = products.find((x) => x.id === decodeURIComponent(prodMatch[1]))
      if (p) {
        title = p.seoTitle || `${p.title} | یه جا`
        desc = (p.seoDesc || p.short || p.description || BASE_DESC).slice(0, 300)
        ogType = 'product'
        canonical = `${SITE}/product/${p.id}`
        const img = p.imageUrl || p.images?.[0]
        if (img) ogImage = img.startsWith('http') ? img : `${SITE}${img}`
      }
    } else if (catMatch) {
      const c = categories.find((x) => x.slug === decodeURIComponent(catMatch[1]))
      const name = c?.name ?? 'دسته‌بندی محصولات'
      title = `${name} | خرید آنلاین از یه جا`
      desc = `خرید ${name} با قیمت واقعی و ارسال سراسری (۵ تا ۷ روز کاری)، ضمانت اصالت، ۷ روز مهلت تست و پرداخت نقدی هنگام تحویل از فروشگاه اینترنتی یه جا.`
      canonical = `${SITE}/category/${encodeURIComponent(decodeURIComponent(catMatch[1]))}`
    } else {
      const hit = ROUTE_META.find(([re]) => re.test(pathname))?.[1] ?? { title: BASE_TITLE }
      title = hit.title
      desc = hit.desc ?? BASE_DESC
      if (hit.noindex) robots = 'noindex, nofollow'
      canonical = SITE + (pathname === '/' ? '/' : pathname.replace(/\/$/, ''))
    }
    document.title = title
    setMeta('meta[name="description"]', desc)
    setMeta('meta[name="robots"]', robots)
    const canon = document.querySelector('link[rel="canonical"]')
    if (canon) canon.setAttribute('href', canonical)
    setMeta('meta[property="og:title"]', title)
    setMeta('meta[property="og:description"]', desc)
    setMeta('meta[property="og:url"]', canonical)
    setMeta('meta[property="og:type"]', ogType)
    setMeta('meta[property="og:image"]', ogImage)
    setMeta('meta[name="twitter:title"]', title)
    setMeta('meta[name="twitter:description"]', desc)
    setMeta('meta[name="twitter:image"]', ogImage)
  }, [pathname, search, products, categories])
  return null
}

/** /#/shop → /shop : لینک‌های قدیمی هش‌روت را با ۳۰۱ نرم به مسیر واقعی منتقل می‌کند */
function HashRedirect() {
  const navigate = useNavigate()
  const location = useLocation()
  useEffect(() => {
    const h = window.location.hash
    if (h.startsWith('#/')) {
      const path = h.slice(1) || '/'
      navigate(path + window.location.search, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return null
}

/** کاتالوگ فقط از Supabase می‌آید؛ در تولید نبود آن یعنی فروشگاه نباید با دادهٔ قدیمی بچرخد.
 *  بارگذاری: اسپلش · خطا: پیام صریح + تلاش دوباره · آماده: صفحهٔ واقعی */
function CatalogGate() {
  const { catalogState, reloadCatalog } = useApp()
  if (catalogState === 'ready') return <Outlet />
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
      {catalogState === 'loading' ? (
        <>
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-brand-200 border-t-brand-700" aria-hidden />
          <p className="text-sm font-medium text-brand-800">در حال بارگذاری فروشگاه یه جا…</p>
        </>
      ) : (
        <>
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-500" aria-hidden>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 9v4" /><path d="M12 17h.01" /><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /></svg>
          </div>
          <h1 className="text-lg font-bold text-brand-950">ارتباط با سرور برقرار نشد</h1>
          <p className="max-w-md text-sm leading-6 text-brand-800">کاتالوگ فروشگاه به‌صورت آنلاین از سرور بارگذاری می‌شود و در این لحظه پاسخگو نیست. برای نمایش قیمت واقعی، فروشگاه تا برقراری اتصال متوقف می‌ماند. لطفاً اتصال اینترنت خود را بررسی کنید و دوباره تلاش کنید.</p>
          <button type="button" onClick={reloadCatalog} className="rounded-xl bg-brand-700 px-6 py-2.5 text-sm font-bold text-white transition hover:bg-brand-800">تلاش دوباره</button>
        </>
      )}
    </div>
  )
}

/** راه‌اندازی تحلیل — اگر شناسه‌ای در تنظیمات سایت ثبت نشده باشد هیچ چیزی لود نمی‌شود */
function AnalyticsInit() {
  const info = useStoreInfo()
  useEffect(() => { initAnalytics(info?.analytics) }, [info?.analytics])
  return null
}

function ScrollToTop() {
  const { pathname, search } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname, search])
  return null
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <ScrollToTop />
        <AnalyticsInit />
        <RouteMeta />
        <HashRedirect />
        <div className="flex min-h-screen flex-col bg-cream font-vazir text-brand-950">
          <Header />
          <main className="flex-1">
            <Routes>
              <Route element={<CatalogGate />}>
                <Route path="/" element={<Home />} />
                <Route path="/shop" element={<Shop />} />
                <Route path="/category/:slug" element={<Category />} />
                <Route path="/product/:id" element={<ProductDetail />} />
                <Route path="/checkout/payment-result" element={<PaymentResult />} />
                <Route path="/checkout" element={<Checkout />} />
              </Route>
              <Route path="/login" element={<Login />} />
              <Route path="/account" element={<Account />} />
              <Route path="/yehja-own-7q9x2-k4vm" element={<Suspense fallback={<div className="flex min-h-[50vh] items-center justify-center text-brand-800">در حال بارگذاری پنل…</div>}><OwnerPortal /></Suspense>} />
              <Route path="/yehja-adm-3n8f6-t2pw" element={<Suspense fallback={<div className="flex min-h-[50vh] items-center justify-center text-brand-800">در حال بارگذاری پنل…</div>}><AdminPortal /></Suspense>} />
              <Route path="/yehja-sel-9m4q8-v6dk" element={<Suspense fallback={<div className="flex min-h-[50vh] items-center justify-center text-brand-800">در حال بارگذاری پنل…</div>}><SellerPortal /></Suspense>} />
              <Route path="/admin" element={<NotFound />} />
              <Route path="/about" element={<About />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </main>
          <Footer />
        </div>
        <CartDrawer />
        <AbandonedCartBanner />
        <CookieConsent />
        <Toasts />
        <AssistantWidget />
      </BrowserRouter>
    </AppProvider>
  )
}
