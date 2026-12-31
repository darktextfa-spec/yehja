import { useParams, Navigate, Link } from 'react-router-dom'
import { useApp } from '../store/AppContext'
import Shop from './Shop'

/** صفحهٔ دسته‌بندی قابل‌ایندکس: /category/<slug> — محتوا همان PLP است با فیلتر دسته از مسیر */
export default function Category() {
  const { slug } = useParams<{ slug: string }>()
  const { categories, catalogState } = useApp()
  if (!slug) return <Navigate to="/shop" replace />
  if (catalogState === 'ready' && categories.length > 0 && !categories.some((c) => c.slug === slug)) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-xl font-black text-brand-950">این دسته‌بندی پیدا نشد</h1>
        <p className="mt-2 text-[12px] text-brand-800/70">احتمالاً جابه‌جا شده است. همهٔ محصولات را در فروشگاه ببینید:</p>
        <Link to="/shop" className="mt-4 inline-flex h-11 items-center rounded-2xl bg-brand-900 px-6 text-[12px] font-black text-saffron-300">همهٔ محصولات ←</Link>
      </div>
    )
  }
  return <Shop categorySlug={slug} />
}
