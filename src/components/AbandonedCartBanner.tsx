import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ShoppingCart, X } from 'lucide-react'
import { useApp } from '../store/AppContext'
import { toFaDigits } from '../lib/format'
import { trackBeginCheckout } from '../lib/analytics'

/**
 * یادآوری سبد رهاشده داخل سایت: برای کاربر واردشده‌ای که سبد باز دارد و هنوز
 * خرید را تکمیل نکرده است. با بستن، تا پایان نشست پنهان می‌شود.
 * بازیابی بیرون از سایت (پیامک/ایمیل + کوپن یک‌بارمصرف) سمت سرور و pg_cron انجام می‌شود.
 */
export default function AbandonedCartBanner() {
  const { cart, currentUser, products } = useApp()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [hidden, setHidden] = useState(() => {
    try { return sessionStorage.getItem('yehja-cart-banner-hidden') === '1' } catch { return false }
  })
  const [ready, setReady] = useState(false)

  const idle = cart.length > 0 && !!currentUser && !/^\/(checkout|login|yehja-)/.test(pathname)

  // چند ثانیه صبر می‌کنیم تا فقط بازدیدکننده‌ای که واقعا در سایت مانده بانر ببیند
  useEffect(() => {
    setReady(false)
    if (!idle || hidden) return
    const t = window.setTimeout(() => setReady(true), 6000)
    return () => window.clearTimeout(t)
  }, [idle, hidden, pathname])

  if (!idle || hidden || !ready) return null
  const count = cart.reduce((sum, l) => sum + l.qty, 0)

  const dismiss = () => {
    setHidden(true)
    try { sessionStorage.setItem('yehja-cart-banner-hidden', '1') } catch { /* ignore */ }
  }

  return (
    <div role="status" aria-live="polite"
      className="fixed inset-x-3 bottom-4 z-30 mx-auto max-w-md animate-[bannerUp_.35s_ease-out] rounded-2xl border border-brand-900/15 bg-brand-950 p-3 shadow-2xl sm:inset-x-auto sm:left-4 sm:right-auto sm:mx-0">
      <style>{'@keyframes bannerUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}'}</style>
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-saffron-400 text-brand-950">
          <ShoppingCart size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-black text-saffron-300">سبد خریدتان منتظرتان است!</p>
          <p className="mt-0.5 text-[10.5px] leading-5 text-cream/90">{toFaDigits(count)} کالا در سبد شما مانده؛ همین حالا تکمیلش کنید.</p>
        </div>
        <button onClick={() => { trackBeginCheckout(cart, products); dismiss(); navigate('/checkout') }}
          className="shrink-0 rounded-xl bg-saffron-400 px-3.5 py-2 text-[11px] font-black text-brand-950 transition hover:bg-saffron-300">
          ادامه خرید
        </button>
        <button onClick={dismiss} aria-label="بستن یادآوری"
          className="shrink-0 rounded-xl p-1.5 text-cream/60 transition hover:bg-white/10 hover:text-white">
          <X size={16} />
        </button>
      </div>
    </div>
  )
}
