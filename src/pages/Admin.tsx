import { useEffect } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import {
  LayoutDashboard, Package, FolderTree, ShoppingCart, Users, TicketPercent, MessageSquareText,
  ArrowLeftRight, Plug, FileText, LifeBuoy, GitCommitHorizontal, ScrollText, Home,
} from 'lucide-react'
import { useApp } from '../store/AppContext'
import { cx } from '../lib/format'
import Dashboard from './admin/Dashboard'
import ProductsAdmin from './admin/ProductsAdmin'
import CategoriesAdmin from './admin/CategoriesAdmin'
import OrdersAdmin from './admin/OrdersAdmin'
import CustomersAdmin from './admin/CustomersAdmin'
import CouponsAdmin from './admin/CouponsAdmin'
import ReviewsAdmin from './admin/ReviewsAdmin'
import TransactionsAdmin from './admin/TransactionsAdmin'
import GatewaysAdmin from './admin/GatewaysAdmin'
import ContentAdmin from './admin/ContentAdmin'
import TicketsAdmin from './admin/TicketsAdmin'
import GitPage from './admin/GitPage'
import UsersLogAdmin from './admin/UsersLogAdmin'

const TABS = [
  { id: 'dashboard', label: 'داشبورد', icon: <LayoutDashboard size={17} /> },
  { id: 'products', label: 'محصولات', icon: <Package size={17} /> },
  { id: 'categories', label: 'دسته‌بندی‌ها', icon: <FolderTree size={17} /> },
  { id: 'orders', label: 'سفارش‌ها', icon: <ShoppingCart size={17} /> },
  { id: 'customers', label: 'مشتریان', icon: <Users size={17} /> },
  { id: 'coupons', label: 'کوپن‌ها', icon: <TicketPercent size={17} /> },
  { id: 'reviews', label: 'دیدگاه‌ها', icon: <MessageSquareText size={17} /> },
  { id: 'transactions', label: 'تراکنش‌ها', icon: <ArrowLeftRight size={17} /> },
  { id: 'gateways', label: 'درگاه‌های پرداخت', icon: <Plug size={17} /> },
  { id: 'content', label: 'محتوای سایت', icon: <FileText size={17} /> },
  { id: 'tickets', label: 'تیکت‌ها', icon: <LifeBuoy size={17} /> },
  { id: 'git', label: 'گیت‌هاب و خودکارسازی', icon: <GitCommitHorizontal size={17} /> },
  { id: 'users', label: 'کاربران و لاگ فعالیت', icon: <ScrollText size={17} /> },
] as const

export default function Admin() {
  const { isAdmin, currentUser } = useApp()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') ?? 'dashboard'
  const isDev = import.meta.env.DEV
  const tabs = isDev ? TABS : TABS.filter((t) => t.id !== 'git')

  useEffect(() => { if (!currentUser) navigate('/login?next=/admin', { replace: true }) }, [currentUser, navigate])

  if (!currentUser) return null
  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md p-16 text-center">
        <p className="text-lg font-black text-brand-950">⛔ دسترسی محدود</p>
        <p className="mt-2 text-[11.5px] text-brand-800/65">این بخش فقط برای مدیر فروشگاه «یه جا» قابل مشاهده است. برای ورود از <code dir="ltr">admin@yehja.ir</code> استفاده کنید.</p>
        <Link to="/" className="mt-4 inline-flex items-center gap-1.5 rounded-2xl bg-brand-900 px-6 py-3 text-[11px] font-black text-saffron-300"><Home size={14} /> بازگشت به فروشگاه</Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-[90rem] px-3 py-4 sm:px-4">
      <div className="flex flex-col gap-4 lg:flex-row">
        {/* ===== سایدبار پنل ===== */}
        <aside className="h-fit shrink-0 overflow-hidden rounded-3xl border border-brand-900/10 bg-brand-950 text-cream lg:sticky lg:top-20 lg:w-60">
          <div className="border-b border-white/10 bg-black/20 px-5 py-4">
            <p className="text-[9px] font-black uppercase tracking-[.2em] text-saffron-400">پنل مدیریت</p>
            <p className="mt-0.5 text-[15px] font-black">یه <span className="text-saffron-400">جا</span> — مدیریت فروشگاه</p>
            <p className="mt-1 text-[9px] text-cream/50" dir="ltr">{currentUser.email}</p>
          </div>
          <nav className="grid max-h-[70vh] grid-cols-3 gap-1 overflow-y-auto p-2 sm:grid-cols-4 lg:grid-cols-1" aria-label="بخش‌های پنل مدیریت">
            {tabs.map((t) => (
              <button key={t.id} onClick={() => setParams({ tab: t.id }, { replace: true })}
                aria-current={tab === t.id ? 'page' : undefined}
                className={cx('flex flex-col items-center gap-1 rounded-2xl px-2 py-2.5 text-[9px] font-bold transition lg:flex-row lg:gap-2.5 lg:px-4 lg:text-[11.5px]',
                  tab === t.id ? 'bg-saffron-400 text-brand-950 shadow' : 'text-cream/80 hover:bg-white/5 hover:text-cream')}>
                {t.icon}{t.label}
              </button>
            ))}
          </nav>
          <Link to="/" className="flex items-center justify-center gap-1.5 border-t border-white/10 px-4 py-3 text-[10px] font-bold text-cream/60 transition hover:text-saffron-300"><Home size={13} /> دیدن فروشگاه ←</Link>
        </aside>

        {/* ===== محتوای تب ===== */}
        <main className="min-w-0 flex-1">
          <p className="mb-2 rounded-2xl border border-brand-900/10 bg-cream px-4 py-2 text-[9px] leading-5 text-brand-800/70">تب‌های «داشبورد، سفارش‌ها و محصولات» مستقیماً از دیتابیس Supabase می‌خوانند و تغییرها روی کل فروشگاه اعمال می‌شود؛ بقیه‌ی تب‌ها نسخه‌ی محلی و آزمایشی‌اند تا اتصال کاملشان انجام شود.</p>
          {tab === 'dashboard' && <Dashboard />}
          {tab === 'products' && <ProductsAdmin />}
          {tab === 'categories' && <CategoriesAdmin />}
          {tab === 'orders' && <OrdersAdmin />}
          {tab === 'customers' && <CustomersAdmin />}
          {tab === 'coupons' && <CouponsAdmin />}
          {tab === 'reviews' && <ReviewsAdmin />}
          {tab === 'transactions' && <TransactionsAdmin />}
          {tab === 'gateways' && <GatewaysAdmin />}
          {tab === 'content' && <ContentAdmin />}
          {tab === 'tickets' && <TicketsAdmin />}
          {isDev && tab === 'git' && <GitPage />}
          {tab === 'users' && <UsersLogAdmin />}
        </main>
      </div>
    </div>
  )
}
