import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom'
import { AppProvider } from './store/AppContext'
import Header from './components/Header'
import Footer from './components/Footer'
import CartDrawer from './components/CartDrawer'
import Toasts from './components/Toasts'
import AssistantWidget from './components/AssistantWidget'
import Home from './pages/Home'
import Shop from './pages/Shop'
import ProductDetail from './pages/ProductDetail'
import Checkout from './pages/Checkout'
import Login from './pages/Login'
import Account from './pages/Account'
import { OwnerPortal, AdminPortal, SellerPortal } from './pages/Portals'
import { About, Contact, Terms, NotFound } from './pages/Static'

const BASE_TITLE = 'یه جا | فروشگاه اینترنتی همه‌چیز؛ ساعت هوشمند و بازار کیف'
const BASE_DESC = 'خرید آنلاین ساعت هوشمند و کیف، کوله، ساک و چمدان با قیمت واقعی؛ ارسال مطمئن به سراسر کشور (۵ تا ۷ روز کاری)، ضمانت اصالت، ۷ روز مهلت تست و پرداخت اقساطی بدون ضامن.'
const ROUTE_META: [RegExp, { title: string; desc?: string; noindex?: boolean }][] = [
  [/^\/$/, { title: BASE_TITLE, desc: BASE_DESC }],
  [/^\/shop/, { title: 'فروشگاه | یه جا — همه محصولات', desc: 'همه محصولات فروشگاه «یه جا»: ساعت هوشمند، بازار کیف، کیف و کوله با قیمت واقعی و ارسال سراسری.' }],
  [/^\/about/, { title: 'درباره ما | یه جا', desc: 'آشنایی با فروشگاه اینترنتی «یه جا»: ساعت هوشمند و بازار کیف، تک و عمده با قیمت واقعی و پشتیبانی واقعی.' }],
  [/^\/contact/, { title: 'تماس و پشتیبانی | یه جا', desc: 'تلفن ۰۹۹۲۴۹۶۵۲۰۵ — شنبه تا پنجشنبه در تایم اداری با شما هستیم. ایمیل support@yehja.ir' }],
  [/^\/terms/, { title: 'قوانین و مقررات | یه جا' }],
  [/^\/checkout/, { title: 'تکمیل خرید | یه جا', noindex: true }],
  [/^\/login/, { title: 'ورود / ثبت‌نام | یه جا', noindex: true }],
  [/^\/account/, { title: 'حساب من | یه جا', noindex: true }],
  [/^\/yehja-/, { title: 'پنل | یه جا', noindex: true }],
  [/.*/, { title: 'صفحه پیدا نشد | یه جا', noindex: true }],
]

/** عنوان/متای صفحه را بر اساس مسیر تنظیم می‌کند (صفحات محصول عنوان خودشان را می‌گذارند) */
function RouteMeta() {
  const { pathname, search } = useLocation()
  useEffect(() => {
    if (/^\/product\//.test(pathname)) return // ProductDetail عنوان را set می‌کند
    const hit = ROUTE_META.find(([re]) => re.test(pathname))?.[1] ?? { title: BASE_TITLE }
    document.title = hit.title
    const desc = document.querySelector('meta[name="description"]')
    if (desc) desc.setAttribute('content', hit.desc ?? BASE_DESC)
    const robots = document.querySelector('meta[name="robots"]')
    if (robots) robots.setAttribute('content', hit.noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1')
  }, [pathname, search])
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
        <RouteMeta />
        <HashRedirect />
        <div className="flex min-h-screen flex-col bg-cream font-vazir text-brand-950">
          <Header />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/shop" element={<Shop />} />
              <Route path="/product/:id" element={<ProductDetail />} />
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/login" element={<Login />} />
              <Route path="/account" element={<Account />} />
              <Route path="/yehja-own-7q9x2-k4vm" element={<OwnerPortal />} />
              <Route path="/yehja-adm-3n8f6-t2pw" element={<AdminPortal />} />
              <Route path="/yehja-sel-9m4q8-v6dk" element={<SellerPortal />} />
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
        <Toasts />
        <AssistantWidget />
      </BrowserRouter>
    </AppProvider>
  )
}
