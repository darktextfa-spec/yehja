import { Link } from 'react-router-dom'
import { Heart, ShoppingCart, Star, CreditCard } from 'lucide-react'
import type { Product } from '../types'
import { useApp } from '../store/AppContext'
import ProductArt from './ProductArt'
import { cx, formatToman, toFaDigits } from '../lib/format'

export default function ProductCard({ product, compact = false }: { product: Product; compact?: boolean }) {
  const { addToCart, toggleFavorite, favorites, currentUser, gateways } = useApp()

  const unit = product.salePrice ?? product.price
  const discountPct = product.salePrice ? Math.round((1 - product.salePrice / product.price) * 100) : 0
  const isFav = currentUser ? (favorites[currentUser.id] ?? []).includes(product.id) : false
  const installmentActive = import.meta.env.DEV ? gateways.some((g) => g.active && g.installments) : true
  const outOfStock = product.stock === 0

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl border border-brand-900/8 bg-white shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-brand-900/15 hover:shadow-card">
      {/* تصویر */}
      <div className="relative h-40 w-full overflow-hidden sm:h-44" style={{ background: `radial-gradient(120% 120% at 50% 15%, ${product.hue[0]}33 0%, ${product.hue[0]}14 45%, transparent 80%)` }}>
        <Link to={`/product/${product.id}`} className="absolute inset-0 z-0" aria-label={product.title} tabIndex={-1}>
          <ProductArt model={product.model} imageUrl={product.imageUrl} alt={product.title} className="h-full w-full p-3 drop-shadow-xl transition-transform duration-300 group-hover:scale-[1.06]" />
        </Link>
        {discountPct > 0 && (
          <span className="absolute right-2.5 top-2.5 rounded-lg bg-red-600 px-2 py-1 text-[10px] font-black leading-none text-white shadow-sm">٪{toFaDigits(discountPct)}</span>
        )}
        {installmentActive && !outOfStock && (
          <span className="absolute left-2.5 top-2.5 flex items-center gap-1 rounded-lg bg-brand-950/90 px-2 py-1 text-[9px] font-bold leading-none text-saffron-300"><CreditCard size={10} /> اقساطی</span>
        )}
        <button
          onClick={() => toggleFavorite(product.id)}
          aria-label="افزودن به علاقه‌مندی‌ها"
          aria-pressed={isFav}
          className={cx('absolute bottom-2.5 right-2.5 z-10 rounded-full p-2 transition-all',
            isFav ? 'text-red-500' : 'text-brand-900/35 hover:text-red-500')}>
          <Heart size={19} strokeWidth={1.8} fill={isFav ? 'currentColor' : 'none'} />
        </button>
      </div>

      {/* اطلاعات */}
      <div className="flex flex-1 flex-col px-3 pb-3 pt-1">
        <Link to={`/product/${product.id}`} className="line-clamp-2 min-h-[2.5rem] text-[11.5px] font-semibold leading-5 text-brand-950 transition-colors hover:text-brand-700">
          {product.title}
        </Link>
        {!compact && product.short && <p className="mt-0.5 line-clamp-1 text-[10px] leading-4 text-brand-800/55">{product.short}</p>}
        {product.reviewsCount > 0 && (
          <div className="mt-1 flex items-center gap-1 text-[10px] text-brand-800/60">
            <Star size={11} className="text-amber-500" fill="currentColor" />
            <b className="text-brand-950">{toFaDigits(product.rating)}</b>
            <span>({toFaDigits(product.reviewsCount)} دیدگاه)</span>
            {product.sales > 0 && <span className="mr-auto text-brand-800/45">+{toFaDigits(product.sales)} فروش</span>}
          </div>
        )}
        <div className="mt-auto pt-2">
          {product.salePrice && (
            <p className="text-[10px] leading-4 text-brand-800/40 line-through decoration-red-400/70">{formatToman(product.price)}</p>
          )}
          <div className="flex items-baseline justify-between gap-1">
            <p className="text-[14.5px] font-bold leading-7 text-brand-950">{formatToman(unit)}</p>
          </div>
          <button
            onClick={() => addToCart(product.id)}
            disabled={outOfStock}
            className={cx(
              'mt-1.5 flex h-9 w-full items-center justify-center gap-1.5 rounded-xl text-[10.5px] font-bold transition-all',
              outOfStock
                ? 'cursor-not-allowed bg-brand-900/5 text-brand-900/35'
                : 'bg-brand-950 text-saffron-300 hover:bg-brand-800 active:scale-[.98]',
            )}>
            {outOfStock ? 'ناموجود' : <><ShoppingCart size={14} strokeWidth={2} /> افزودن به سبد</>}
          </button>
        </div>
      </div>
    </div>
  )
}
