import { useMemo } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { X, Trash2, ShoppingBag, Truck } from 'lucide-react'
import { useApp } from '../store/AppContext'
import { useStoreInfo } from '../lib/useStoreInfo'
import ProductArt from './ProductArt'
import { cx, formatToman, toFaDigits } from '../lib/format'
import { trackBeginCheckout } from '../lib/analytics'

export default function CartDrawer() {
  const { cart, cartOpen, closeCart, products, setQty, removeFromCart, content } = useApp()
  const storeInfo = useStoreInfo()
  const navigate = useNavigate()

  const { subtotal, count } = useMemo(() => {
    let s = 0, n = 0
    for (const l of cart) {
      const p = products.find((x) => x.id === l.productId)
      if (p) { s += (p.salePrice ?? p.price) * l.qty; n += l.qty }
    }
    return { subtotal: s, count: n }
  }, [cart, products])

  // آستانهٔ ارسال رایگان فقط از سرور (store_info) یا تنظیمات سایت خوانده می‌شود؛ در نبودش ادعای «رایگان» ساخته نمی‌شود.
  const serverFreeMin = storeInfo?.freeShippingThreshold ?? 0
  const freeMin = serverFreeMin > 0 ? serverFreeMin : (content?.freeShippingMin ?? 0)
  const shipCost = storeInfo?.defaultShippingCost // undefined = سرور نرخی اعلام نکرده
  const etaText = storeInfo?.deliveryEstimateText?.trim() || '۵ تا ۷ روز کاری'
  const remaining = freeMin > 0 ? Math.max(0, freeMin - subtotal) : 0
  const progress = freeMin > 0 ? Math.min(100, (subtotal / freeMin) * 100) : 0
  // برچسب هزینهٔ ارسال: فقط وقتی سرور نرخ/آستانه اعلام کرده چیزی ادعا می‌شود؛ در غیر این‌صورت به محاسبهٔ سرور در تسویه‌حساب ارجاع می‌دهد.
  const shipNote = freeMin > 0 && remaining <= 0
    ? 'رایگان'
    : shipCost != null && shipCost > 0
      ? formatToman(shipCost)
      : 'محاسبهٔ نهایی در تسویه‌حساب'

  return (
    <>
      {/* پس‌زمینه */}
      <div onClick={closeCart}
        className={cx('fixed inset-0 z-40 bg-brand-950/55 backdrop-blur-[2px] transition-opacity duration-300',
          cartOpen ? 'opacity-100' : 'pointer-events-none opacity-0')} />
      {/* کشو */}
      <aside
        className={cx('fixed inset-y-0 left-0 z-50 flex w-full max-w-md flex-col bg-cream shadow-2xl transition-transform duration-300 ease-out',
          cartOpen ? 'translate-x-0' : '-translate-x-full')}
        aria-hidden={!cartOpen} aria-label="سبد خرید">
        <div className="flex items-center justify-between border-b border-brand-900/10 bg-brand-950 px-5 py-4">
          <h2 className="flex items-center gap-2 text-base font-black text-cream"><ShoppingBag size={19} className="text-saffron-400" /> سبد خرید شما <span className="text-saffron-400">({toFaDigits(count)})</span></h2>
          <button onClick={closeCart} aria-label="بستن سبد" className="rounded-xl p-2 text-cream/80 transition hover:bg-white/10 hover:text-white"><X size={20} /></button>
        </div>

        {/* نوار ارسال رایگان — آستانه فقط از سرور/تنظیمات سایت؛ در نبودِ داده، هزینهٔ ارسال ادعا نمی‌شود (مبلغ قطعی در تسویه‌حساب و روی سرور تعیین می‌شود) */}
        <div className="border-b border-brand-900/10 bg-saffron-400/15 px-5 py-2.5">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-brand-950">
            <Truck size={13} />
            {freeMin > 0
              ? remaining > 0
                ? <>تا <b className="text-saffron-700">ارسال رایگان</b> فقط <b>{formatToman(remaining)}</b> مانده!</>
                : <span className="text-brand-800">🎉 تبریک! ارسال شما رایگان شد.</span>
              : shipCost != null && shipCost > 0
                ? <span className="text-brand-800">ارسال استاندارد «یه جا» — {formatToman(shipCost)}، {etaText}</span>
                : <span className="text-brand-800">زمان تقریبی ارسال: {etaText} — هزینهٔ قطعی ارسال در تسویه‌حساب روی سرور محاسبه می‌شود.</span>}
          </p>
          {freeMin > 0 && (
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-brand-900/10">
              <div className="h-full rounded-full bg-gradient-to-l from-saffron-600 to-saffron-400 transition-all duration-500" style={{ width: `${progress}%` }} />
            </div>
          )}
        </div>

        {/* اقلام */}
        <div className="flex-1 overflow-y-auto p-4">
          {cart.length === 0 && (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
              <div className="rounded-3xl bg-brand-100 p-6"><ShoppingBag size={44} className="text-brand-700" /></div>
              <p className="font-black text-brand-950">سبد خریدت خالیه!</p>
              <p className="max-w-56 text-xs text-brand-800/70">یه سر به فروشگاه بزن؛ از ساعت هوشمند تا کوله، همه‌چیز اونجاست.</p>
              <button onClick={() => { closeCart(); navigate('/shop') }} className="mt-1 rounded-2xl bg-brand-900 px-6 py-2.5 text-xs font-black text-saffron-300 transition hover:bg-brand-800">رفتن به فروشگاه ←</button>
            </div>
          )}
          <ul className="space-y-3">
            {cart.map((l) => {
              const p = products.find((x) => x.id === l.productId)
              if (!p) return null
              const unit = p.salePrice ?? p.price
              return (
                <li key={l.productId} className="flex gap-3 rounded-2xl border border-brand-900/10 bg-white p-2.5 shadow-sm">
                  <Link to={`/product/${p.id}`} onClick={closeCart} className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl p-1" style={{ background: `linear-gradient(140deg, ${p.hue[0]}, ${p.hue[1]})` }}>
                    <ProductArt model={p.model} imageUrl={p.imageUrl} alt={p.title} className="h-full w-full drop-shadow" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link to={`/product/${p.id}`} onClick={closeCart} className="line-clamp-1 text-[12.5px] font-extrabold text-brand-950 hover:text-brand-700">{p.title}</Link>
                    <p className="mt-0.5 text-[11px] font-black text-saffron-700">{formatToman(unit)}</p>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 rounded-xl border border-brand-900/10 bg-cream px-1.5 py-1">
                        <button onClick={() => setQty(l.productId, l.qty - 1)} className="h-6 w-6 rounded-lg bg-white text-sm font-black text-brand-900 shadow-sm hover:bg-brand-50" aria-label="کم کردن">−</button>
                        <span className="w-5 text-center text-[12px] font-black">{toFaDigits(l.qty)}</span>
                        <button onClick={() => setQty(l.productId, Math.min(l.qty + 1, p.stock))} className="h-6 w-6 rounded-lg bg-white text-sm font-black text-brand-900 shadow-sm hover:bg-brand-50" aria-label="افزودن">+</button>
                      </div>
                      <button onClick={() => removeFromCart(l.productId)} aria-label="حذف از سبد" className="rounded-xl p-2 text-red-700/80 transition hover:bg-red-50 hover:text-red-700"><Trash2 size={16} /></button>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>

        {cart.length > 0 && (
          <div className="border-t border-brand-900/10 bg-white p-4">
            <div className="mb-1.5 flex items-center justify-between text-[12px] text-brand-900"><span>جمع جزء</span><span>{formatToman(subtotal)}</span></div>
            <div className="mb-1 flex items-center justify-between text-[12px] text-brand-800/70"><span>هزینه ارسال</span><span>{shipNote}</span></div>
            <div className="mb-2 flex items-center justify-between text-[10px] text-brand-800/60"><span>زمان تقریبی تحویل</span><span>{etaText}</span></div>
            <div className="mb-3 flex items-center justify-between border-t border-dashed border-brand-900/15 pt-2">
              <span className="text-sm font-black text-brand-950">مبلغ قابل پرداخت</span>
              <span className="text-base font-black text-brand-950">{formatToman(subtotal)}</span>
            </div>
            <button onClick={() => { trackBeginCheckout(cart, products); closeCart(); navigate('/checkout') }}
              className="w-full rounded-2xl bg-gradient-to-l from-brand-800 to-brand-950 py-3.5 text-sm font-black text-saffron-300 shadow-card transition hover:brightness-110">
              تکمیل خرید و پرداخت ←
            </button>
            <p className="mt-2 text-center text-[10px] text-brand-800/60">ضمانت اصالت کالا · ۷ روز مهلت تست · پرداخت امن</p>
          </div>
        )}
      </aside>
    </>
  )
}
