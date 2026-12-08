import React, { useCallback, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Heart, ShoppingCart, Star, CreditCard } from 'lucide-react'
import type { Product } from '../types'
import { useApp } from '../store/AppContext'
import ProductArt from './ProductArt'
import { cx, formatToman, toFaDigits } from '../lib/format'

export default function ProductCard({ product, compact = false }: { product: Product; compact?: boolean }) {
  const { addToCart, toggleFavorite, favorites, currentUser, gateways } = useApp()
  const navigate = useNavigate()
  const ref = useRef<HTMLDivElement>(null)

  const unit = product.salePrice ?? product.price
  const discountPct = product.salePrice ? Math.round((1 - product.salePrice / product.price) * 100) : 0
  const isFav = currentUser ? (favorites[currentUser.id] ?? []).includes(product.id) : false
  const installmentActive = gateways.some((g) => g.active && g.installments)

  // افکت شیب سه‌بعدی (tilt) با ردیابی موس
  const onMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const px = (e.clientX - r.left) / r.width
    const py = (e.clientY - r.top) / r.height
    el.style.setProperty('--mx', `${px * 100}%`)
    el.style.setProperty('--my', `${py * 100}%`)
    el.style.transform = `perspective(900px) rotateY(${(px - 0.5) * 12}deg) rotateX(${(0.5 - py) * 12}deg) translateY(-4px)`
  }, [])
  const onMouseLeave = useCallback(() => {
    const el = ref.current
    if (el) el.style.transform = 'perspective(900px) rotateY(0) rotateX(0) translateY(0)'
  }, [])

  return (
    <div
      ref={ref}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      className="tilt-card card-spot group relative flex flex-col overflow-hidden rounded-3xl border border-brand-900/10 bg-white shadow-card">
      {/* تصویر/گرادیان محصول */}
      <div className="relative h-44 w-full overflow-hidden" style={{ background: `linear-gradient(150deg, ${product.hue[0]}, ${product.hue[1]})` }}>
        <Link to={`/product/${product.id}`} className="absolute inset-0 z-0" aria-label={product.title}>
          <ProductArt model={product.model} className="h-full w-full p-2 drop-shadow-2xl transition-transform duration-500 group-hover:scale-110" />
        </Link>
        {discountPct > 0 && (
          <span className="absolute right-3 top-3 rounded-full bg-red-600 px-2.5 py-1 text-[10px] font-black text-white shadow">٪{toFaDigits(discountPct)} تخفیف</span>
        )}
        {installmentActive && (
          <span className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-brand-950/85 px-2.5 py-1 text-[9.5px] font-black text-saffron-300 backdrop-blur"><CreditCard size={11} /> ۴ قسطه</span>
        )}
        <button
          onClick={() => toggleFavorite(product.id)}
          aria-label="افزودن به علاقه‌مندی‌ها"
          className={cx('absolute bottom-3 right-3 z-10 rounded-full border p-2 backdrop-blur transition',
            isFav ? 'border-red-200 bg-red-500 text-white' : 'border-white/25 bg-black/35 text-white hover:bg-black/55')}>
          <Heart size={15} fill={isFav ? 'currentColor' : 'none'} />
        </button>
      </div>

      {/* اطلاعات */}
      <div className="flex flex-1 flex-col gap-1 p-3">
        <Link to={`/product/${product.id}`} className="line-clamp-1 text-[12.5px] font-extrabold text-brand-950 hover:text-brand-700">{product.title}</Link>
        {!compact && <p className="line-clamp-1 text-[10.5px] text-brand-800/65">{product.short}</p>}
        <div className="flex items-center gap-1 text-[10.5px] text-amber-600">
          <Star size={11} fill="currentColor" /><b>{toFaDigits(product.rating)}</b>
          <span className="text-brand-800/50">({toFaDigits(product.reviewsCount)} دیدگاه)</span>
          <span className="mr-auto text-[9.5px] text-brand-800/45">{toFaDigits(product.sales)}+ فروخته شده</span>
        </div>
        <div className="mt-auto pt-1.5">
          {product.salePrice && (
            <p className="text-[10.5px] text-brand-800/45 line-through decoration-red-400">{formatToman(product.price)}</p>
          )}
          <p className="text-[15px] font-black leading-6 text-brand-950">{formatToman(unit)}</p>
          <button
            onClick={() => addToCart(product.id)}
            disabled={product.stock === 0}
            className={cx('mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-2xl py-2.5 text-[11px] font-black transition',
              product.stock === 0
                ? 'cursor-not-allowed bg-brand-900/10 text-brand-900/40'
                : 'bg-brand-900 text-saffron-300 hover:bg-brand-800 active:scale-[.98]')}>
            <ShoppingCart size={14} /> {product.stock === 0 ? 'ناموجود' : 'افزودن به سبد'}
          </button>
        </div>
      </div>
    </div>
  )
}
