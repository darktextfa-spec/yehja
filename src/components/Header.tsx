import React from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { Heart, Search, ShoppingCart, UserRound, ShieldCheck, Package, PhoneCall, LogOut } from 'lucide-react'
import { useApp } from '../store/AppContext'
import { cx, toFaDigits } from '../lib/format'
import LogoMark from './LogoMark'

export default function Header() {
  const { cart, openCart, currentUser, isAdmin, categories, content, logout } = useApp()
  const navigate = useNavigate()
  const location = useLocation()
  const [q, setQ] = React.useState('')
  const cartCount = cart.reduce((s, l) => s + l.qty, 0)

  React.useEffect(() => {
    const params = new URLSearchParams(location.search)
    setQ(params.get('q') ?? '')
  }, [location.search])

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault()
    navigate(q.trim() ? `/shop?q=${encodeURIComponent(q.trim())}` : '/shop')
  }

  return (
    <header className="sticky top-0 z-40">
      {/* نوار بالایی */}
      <div className="bg-brand-950 text-cream/90 text-[11px]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-1.5 sm:px-4">
          <p className="truncate">✨ {content.bannerTop}</p>
          <a href={`tel:${content.contactPhone}`} className="hidden items-center gap-1.5 hover:text-saffron-300 sm:flex" dir="ltr">
            <PhoneCall size={12} /> {toFaDigits(content.contactPhone)}
          </a>
        </div>
      </div>

      {/* ردیف اصلی */}
      <div className="border-b border-brand-900/10 bg-cream/90 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-3 py-2.5 sm:px-4">
          <div className="flex items-center gap-2 sm:gap-4">
            {/* لوگو */}
            <Link to="/" className="flex shrink-0 items-center gap-2">
              <LogoMark size={44} />
              <span className="leading-tight">
                <span className="block text-[26px] font-black tracking-tight text-brand-950">یه<span className="text-saffron-500">جا</span></span>
                <span className="block text-[9.5px] font-medium text-brand-800/80">همه‌چیز، یه جا</span>
              </span>
            </Link>

            {/* جستجو */}
            <form onSubmit={submitSearch} className="relative min-w-0 flex-1">
              <Search size={18} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-brand-800/50" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="جستجوی محصول، برند یا دسته…"
                aria-label="جستجوی محصول"
                className="h-11 w-full rounded-2xl border border-brand-900/15 bg-white pr-11 pl-4 text-sm text-brand-950 outline-none transition focus:border-saffron-500 focus:ring-2 focus:ring-saffron-400/40"
              />
            </form>

            {/* اکشن‌ها */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {currentUser && (
                <Link to="/account?tab=favorites" title="علاقه‌مندی‌ها" aria-label="علاقه‌مندی‌ها"
                  className="hidden h-11 w-11 items-center justify-center rounded-2xl border border-brand-900/10 bg-white text-brand-900 transition hover:border-saffron-500 hover:text-saffron-600 sm:flex">
                  <Heart size={19} />
                </Link>
              )}
              {isAdmin && (
                <Link to="/admin" title="پنل مدیریت"
                  className="hidden h-11 items-center gap-1.5 rounded-2xl border border-brand-800/20 bg-brand-900 px-3 text-xs font-bold text-cream transition hover:bg-brand-800 md:flex">
                  <ShieldCheck size={16} /> پنل مدیریت
                </Link>
              )}
              <Link to={currentUser ? '/account' : '/login'}
                className="flex h-11 items-center gap-1.5 rounded-2xl border border-brand-900/10 bg-white px-2.5 text-xs font-bold text-brand-950 transition hover:border-saffron-500 sm:px-3"
                title={currentUser ? 'حساب من' : 'ورود / ثبت‌نام'}>
                <UserRound size={19} />
                <span className="hidden max-w-20 truncate sm:inline">{currentUser ? currentUser.name.split(' ')[0] : 'ورود | ثبت‌نام'}</span>
              </Link>
              {currentUser && (
                <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); logout() }} title="خروج از حساب" aria-label="خروج از حساب"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-brand-900/10 bg-white text-brand-800 transition hover:border-red-300 hover:bg-red-50 hover:text-red-600">
                  <LogOut size={18} />
                </button>
              )}
              <button onClick={openCart} aria-label="سبد خرید"
                className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-saffron-500 text-brand-950 shadow-glow transition hover:bg-saffron-400">
                <ShoppingCart size={20} strokeWidth={2.2} />
                {cartCount > 0 && (
                  <span className="absolute -left-1.5 -top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-cream bg-brand-950 px-1 text-[10px] font-black text-saffron-300">
                    {toFaDigits(cartCount)}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* ردیف دسته‌بندی‌ها */}
        <nav className="border-t border-brand-900/5 bg-cream/70">
          <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-3 py-1.5 no-scrollbar sm:px-4">
            <Link to="/shop" className={navCls(location.pathname === '/shop' && !location.search)}>همه محصولات</Link>
            {categories.map((c) => (
              <Link key={c.id} to={`/shop?category=${c.slug}`} className={navCls(location.search.includes(c.slug))}>
                <span aria-hidden>{c.icon}</span> {c.name}
              </Link>
            ))}
            <Link to="/shop?onsale=1" className={navCls(location.search.includes('onsale=1')) + ' text-red-700'}>٪ حراج</Link>
            <Link to="/shop?installment=1" className={navCls(location.search.includes('installment=1')) + ' text-brand-800'}>💳 خرید اقساطی</Link>
            <Link to="/about" className={navCls(location.pathname === '/about')}>درباره ما</Link>
            <Link to="/contact" className="mr-auto hidden items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] font-bold text-brand-800 hover:bg-brand-100 md:flex"><Package size={13} /> رهگیری سفارش</Link>
          </div>
        </nav>
      </div>
    </header>
  )
}

const navCls = (active: boolean) =>
  cx(
    'flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-[11.5px] font-bold transition',
    active ? 'bg-brand-900 text-saffron-300' : 'text-brand-950 hover:bg-brand-100',
  )
