import { useEffect, useMemo, useState } from 'react'
import { useSearchParams, Link, useNavigate } from 'react-router-dom'
import { SearchX, SlidersHorizontal, Check } from 'lucide-react'
import { useApp } from '../store/AppContext'
import ProductCard from '../components/ProductCard'
import Pagination from '../components/Pagination'
import { cx, toFaDigits } from '../lib/format'
import { track } from '../lib/analytics'

const SORTS = [
  { id: 'popular', label: 'پرفروش‌ترین' },
  { id: 'newest', label: 'جدیدترین' },
  { id: 'rating', label: 'بهترین امتیاز' },
  { id: 'price_asc', label: 'ارزان‌ترین' },
  { id: 'price_desc', label: 'گران‌ترین' },
] as const

const PRICE_RANGES = [
  { id: 'all', label: 'همه قیمت‌ها' },
  { id: 'lt2', label: 'تا ۲ میلیون' },
  { id: '2to4', label: '۲ تا ۴ میلیون' },
  { id: 'gt4', label: 'بالای ۴ میلیون' },
] as const

const PAGE_SIZE = 24

export default function Shop({ categorySlug }: { categorySlug?: string } = {}) {
  const { products, categories, gateways } = useApp()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const [onlyStock, setOnlyStock] = useState(false)
  const [showFilters, setShowFilters] = useState(false)

  const q = params.get('q') ?? ''
  // مسیر /category/:slug — دسته از مسیر می‌آید و انتخاب‌های فیلتر به مسیر جدید هدایت می‌شوند
  const category = categorySlug ?? params.get('category') ?? 'all'
  const pickCategory = (slug: string | null) => {
    if (categorySlug !== undefined) { navigate(slug ? `/category/${slug}` : '/shop'); setPage(1); return }
    setParam('category', slug)
  }
  const sort = (params.get('sort') ?? 'popular') as (typeof SORTS)[number]['id']
  const price = params.get('price') ?? 'all'
  const onsale = params.get('onsale') === '1'
  const installment = params.get('installment') === '1'

  // production: کل فروشگاه با اعتبار ترب‌پی/اسنپ‌پی/دیجی‌پی (هماهنگی تلفنی) اقساطی است؛ dev: بر اساس گیت‌وی‌ها
  const installmentActive = import.meta.env.DEV
    ? gateways.some((g) => g.active && g.installments)
    : true

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params)
    if (value === null) next.delete(key); else next.set(key, value)
    setParams(next, { replace: true })
    setPage(1)
  }

  const filtered = useMemo(() => {
    let list = [...products]
    if (q.trim()) {
      const needle = q.trim().toLowerCase()
      list = list.filter((p) => [p.title, p.short, p.description, p.sku].join(' ').toLowerCase().includes(needle))
    }
    if (category !== 'all') list = list.filter((p) => p.categorySlug === category)
    if (onsale) list = list.filter((p) => p.salePrice)
    if (installment) list = list.filter((p) => installmentActive) // همه اقلام فروشگاه با اعتبار اسنپ‌پی/دیجی‌پی/ترب‌پی قابل خریدند
    if (onlyStock) list = list.filter((p) => p.stock > 0)
    if (price === 'lt2') list = list.filter((p) => (p.salePrice ?? p.price) < 2_000_000)
    else if (price === '2to4') list = list.filter((p) => { const v = p.salePrice ?? p.price; return v >= 2_000_000 && v <= 4_000_000 })
    else if (price === 'gt4') list = list.filter((p) => (p.salePrice ?? p.price) > 4_000_000)
    switch (sort) {
      case 'price_asc': list.sort((a, b) => (a.salePrice ?? a.price) - (b.salePrice ?? b.price)); break
      case 'price_desc': list.sort((a, b) => (b.salePrice ?? b.price) - (a.salePrice ?? a.price)); break
      case 'rating': list.sort((a, b) => b.rating - a.rating); break
      case 'newest': list.sort((a, b) => b.createdAt - a.createdAt); break
      default: list.sort((a, b) => b.sales - a.sales)
    }
    return list
  }, [products, q, category, sort, price, onsale, installment, onlyStock, installmentActive])

  useEffect(() => {
    if (q.trim()) track('search', { search_term: q.trim() })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  useEffect(() => { if (page > totalPages) setPage(1) }, [totalPages, page])

  const activeFilters = [
    q && { label: `جستجو: ${q}`, clear: () => setParam('q', null) },
    category !== 'all' && { label: categories.find((c) => c.slug === category)?.name ?? category, clear: () => pickCategory(null) },
    onsale && { label: 'فقط حراجی‌ها', clear: () => setParam('onsale', null) },
    installment && { label: 'قابل خرید اقساطی', clear: () => setParam('installment', null) },
    price !== 'all' && { label: PRICE_RANGES.find((r) => r.id === price)?.label ?? '', clear: () => setParam('price', null) },
  ].filter(Boolean) as { label: string; clear: () => void }[]

  const FilterPanel = (
    <aside className="w-full shrink-0 space-y-5 rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm lg:w-60">
      <div>
        <p className="mb-1.5 text-[11px] font-black uppercase tracking-wider text-brand-800/60">دسته‌بندی</p>
        {[{ slug: 'all', name: 'همه', icon: '🛍️' }, ...categories].map((c) => (
          <label key={c.slug} className={cx('flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-[12px] font-bold transition', category === c.slug ? 'bg-brand-900 text-saffron-300' : 'text-brand-950 hover:bg-brand-50')}>
            <input type="radio" name="cat" className="sr-only" checked={category === c.slug} onChange={() => pickCategory(c.slug === 'all' ? null : c.slug)} />
            <span aria-hidden>{c.icon}</span> {c.name}
            {category === c.slug && <Check size={14} className="mr-auto" />}
          </label>
        ))}
      </div>
      <div>
        <p className="mb-1.5 text-[11px] font-black uppercase tracking-wider text-brand-800/60">محدوده قیمت</p>
        {PRICE_RANGES.map((r) => (
          <label key={r.id} className={cx('flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-[12px] font-bold transition', price === r.id ? 'bg-brand-900 text-saffron-300' : 'text-brand-950 hover:bg-brand-50')}>
            <input type="radio" name="price" className="sr-only" checked={price === r.id} onChange={() => setParam('price', r.id === 'all' ? null : r.id)} />
            {r.label}
            {price === r.id && <Check size={14} className="mr-auto" />}
          </label>
        ))}
      </div>
      <label className="flex cursor-pointer items-center justify-between gap-2 rounded-2xl border border-brand-900/10 bg-cream px-3 py-2.5 text-[12px] font-bold text-brand-950">
        فقط کالاهای موجود
        <button role="switch" aria-checked={onlyStock} onClick={(e) => { e.preventDefault(); setOnlyStock(!onlyStock) }}
          className={cx('h-6 w-11 rounded-full p-0.5 transition', onlyStock ? 'bg-brand-600' : 'bg-brand-900/15')}>
          <span className={cx('block h-5 w-5 rounded-full bg-white shadow transition-transform', onlyStock && '-translate-x-5')} />
        </button>
      </label>
      <button onClick={() => {
        if (categorySlug !== undefined) { navigate(`/category/${categorySlug}`); setParams(new URLSearchParams(), { replace: true }) } else setParams(new URLSearchParams(), { replace: true })
        setOnlyStock(false)
      }}
        className="w-full rounded-2xl border border-dashed border-brand-900/25 py-2 text-[11px] font-bold text-brand-800 hover:bg-brand-50">حذف همه‌ی فیلترها</button>
    </aside>
  )

  return (
    <div className="mx-auto max-w-7xl px-3 py-5 sm:px-4">
      {/* سربرگ */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-black text-brand-950">{categorySlug && categorySlug !== 'all' ? (categories.find((c) => c.slug === categorySlug)?.name ?? 'دسته‌بندی') : <>فروشگاه <span className="text-saffron-600">یه جا</span></>}</h1>
          <p className="text-[10.5px] text-brand-800/60">{toFaDigits(filtered.length)} محصول یافت شد{installmentActive && ' · همه‌ی اقلام با اعتبار ترب‌پی/اسنپ‌پی/دیجی‌پی اقساطی قابل خریدند'}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowFilters(!showFilters)} className="flex h-10 items-center gap-1.5 rounded-2xl border border-brand-900/15 bg-white px-3 text-[11px] font-bold text-brand-900 lg:hidden" aria-expanded={showFilters}><SlidersHorizontal size={15} /> فیلترها</button>
          <label className="flex h-10 items-center gap-1.5 rounded-2xl border border-brand-900/15 bg-white px-2 text-[11px] font-bold text-brand-900">
            <span className="hidden sm:inline text-brand-800/60">مرتب‌سازی:</span>
            <select value={sort} onChange={(e) => setParam('sort', e.target.value)} aria-label="مرتب‌سازی"
              className="h-full cursor-pointer bg-transparent text-[11px] font-bold outline-none">
              {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </label>
        </div>
      </div>

      {/* فیلترهای فعال */}
      {activeFilters.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {activeFilters.map((f) => (
            <button key={f.label} onClick={f.clear} className="flex items-center gap-1 rounded-full bg-brand-900 py-1 pl-3 pr-2 text-[10px] font-bold text-saffron-300 hover:bg-brand-800">✕ {f.label}</button>
          ))}
        </div>
      )}

      <div className="mt-4 flex flex-col gap-4 lg:flex-row">
        <div className={cx(showFilters ? 'block' : 'hidden', 'lg:block')}>{FilterPanel}</div>
        <div className="min-w-0 flex-1">
          {pageItems.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-brand-900/20 bg-white p-12 text-center">
              <SearchX size={44} className="text-brand-800/30" />
              <p className="font-black text-brand-950">چیزی پیدا نشد!</p>
              <p className="text-[11px] text-brand-800/60">عبارت دیگری جستجو کنید یا فیلترها را حذف کنید.</p>
              <button onClick={() => setParams(new URLSearchParams(), { replace: true })} className="mt-1 rounded-2xl bg-brand-900 px-5 py-2.5 text-[11px] font-black text-saffron-300 hover:bg-brand-800">پاک کردن فیلترها</button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
                {pageItems.map((p) => <ProductCard key={p.id} product={p} />)}
              </div>
              <Pagination page={page} totalPages={totalPages} onChange={(n) => { setPage(n); window.scrollTo({ top: 0, behavior: 'smooth' }) }} />
            </>
          )}
        </div>
      </div>
      <p className="mt-6 text-center text-[9.5px] text-brand-800/45">همه‌ی قیمت‌ها به تومان است · پرداخت اقساطی با <Link to="/contact" className="underline">دیجی‌پی، اسنپ‌پی و ترب‌پی</Link> (با عقد قرارداد فروشگاهی)</p>
    </div>
  )
}
