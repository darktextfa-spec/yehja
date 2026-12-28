import { useEffect, useMemo, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  Star, ShoppingCart, Heart, Truck, ShieldCheck, RotateCcw, Minus, Plus, CreditCard,
  PackageCheck, AlertTriangle, Link2, CheckCircle2,
} from 'lucide-react'
import { useApp } from '../store/AppContext'
import { fetchPublicReviews, submitReviewRemote, type PublicReview } from '../lib/storefrontApi'
import ProductArt from '../components/ProductArt'
import ProductCard from '../components/ProductCard'
import { cx, formatToman, toFaDigits, shamsi } from '../lib/format'

type Tab = 'desc' | 'specs' | 'reviews'

export default function ProductDetail() {
  const { id } = useParams<{ id: string }>()
  const { products, addToCart, toggleFavorite, favorites, currentUser, gateways, toast } = useApp()
  const navigate = useNavigate()
  const product = products.find((p) => p.id === id)

  const [tab, setTab] = useState<Tab>('desc')
  const [qty, setQty] = useState(1)
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', body: '' })
  const [copied, setCopied] = useState(false)
  const [publicReviews, setPublicReviews] = useState<PublicReview[]>([])
  const [reviewsState, setReviewsState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [reviewsError, setReviewsError] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)

  useEffect(() => { setQty(1); setTab('desc') }, [id])

  // دیدگاه‌های تأییدشده فقط از API عمومی خوانده می‌شوند؛ چیزی از local state نمایش داده نمی‌شود.
  useEffect(() => {
    if (!id) return
    let stale = false
    setReviewsState('loading'); setReviewsError('')
    fetchPublicReviews(id).then((res) => {
      if (stale) return
      if (res.ok) { setPublicReviews(res.reviews); setReviewsState('ready') }
      else { setPublicReviews([]); setReviewsError(res.error); setReviewsState('error') }
    })
    return () => { stale = true }
  }, [id])

  const approvedReviews = useMemo(
    () => [...publicReviews].sort((a, b) => (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0)),
    [publicReviews],
  )

  if (!product) {
    return <div className="mx-auto max-w-lg p-16 text-center"><p className="text-lg font-black">این محصول پیدا نشد.</p><Link to="/shop" className="mt-4 inline-block rounded-2xl bg-brand-900 px-6 py-3 text-sm font-black text-saffron-300">بازگشت به فروشگاه</Link></div>
  }

  const unit = product.salePrice ?? product.price
  const discountPct = product.salePrice ? Math.round((1 - product.salePrice / product.price) * 100) : 0
  const isFav = currentUser ? (favorites[currentUser.id] ?? []).includes(product.id) : false
  const installmentActive = gateways.some((g) => g.active && g.installments)
  const activeInstallmentNames = gateways.filter((g) => g.active && g.installments).map((g) => g.name.split(' (')[0]).join('، ')
  const related = products.filter((p) => p.id !== product.id)
  const lowStock = product.stock > 0 && product.stock <= 6

  const share = async () => {
    try { await navigator.clipboard.writeText(window.location.href); setCopied(true); window.setTimeout(() => setCopied(false), 1500) } catch { /* noop */ }
  }

  const buyNow = () => { addToCart(product.id, qty); navigate('/checkout') }

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentUser) { toast('برای ثبت دیدگاه وارد حساب شوید.', 'warn'); return }
    if (!reviewForm.title.trim() || !reviewForm.body.trim() || submittingReview) return
    setSubmittingReview(true)
    const res = await submitReviewRemote({
      productId: product.id,
      rating: reviewForm.rating,
      title: reviewForm.title.trim(),
      body: reviewForm.body.trim(),
    })
    setSubmittingReview(false)
    if (!res.ok) { toast(res.error, 'warn'); return }
    setReviewForm({ rating: 5, title: '', body: '' })
    toast('دیدگاه شما ثبت شد و پس از تأیید مدیر نمایش داده می‌شود.')
  }

  return (
    <div className="mx-auto max-w-7xl px-3 py-5 sm:px-4">
      {/* مسیر صفحه */}
      <nav className="mb-3 text-[10.5px] text-brand-800/60" aria-label="مسیر">
        <Link to="/" className="hover:text-brand-900">خانه</Link> / <Link to="/shop" className="hover:text-brand-900">فروشگاه</Link> / <span className="text-brand-900">{product.title}</span>
      </nav>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* ===== گالری محصول ===== */}
        <div className="overflow-hidden rounded-3xl border border-brand-900/10 shadow-card" style={{ background: `linear-gradient(155deg, ${product.hue[0]}, ${product.hue[1]})` }}>
          <div className="flex items-center justify-between p-3">
            <span className="rounded-2xl bg-black/30 px-3 py-2 text-[10.5px] font-black text-white/85 backdrop-blur">تصویر محصول</span>
            <button onClick={share} aria-label="کپی لینک محصول" className="rounded-2xl bg-black/30 p-2.5 text-white/85 backdrop-blur transition hover:text-white">
              {copied ? <CheckCircle2 size={17} className="text-emerald-400" /> : <Link2 size={17} />}
            </button>
          </div>
          <div className="relative h-72 sm:h-96">
            <ProductArt model={product.model} detailed className="mx-auto h-full max-w-xs p-4 drop-shadow-[0_25px_35px_rgba(0,0,0,.45)]" />
          </div>
        </div>

        {/* ===== جعبه‌ی خرید ===== */}
        <div className="flex flex-col rounded-3xl border border-brand-900/10 bg-white p-5 shadow-card">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-xl font-black leading-8 text-brand-950 sm:text-2xl">{product.title}</h1>
              <p className="mt-1 text-[10px] font-mono text-brand-800/50" dir="ltr">SKU: {product.sku}</p>
            </div>
            <button onClick={() => toggleFavorite(product.id)} aria-label="علاقه‌مندی" aria-pressed={isFav}
              className={cx('shrink-0 rounded-2xl border p-3 transition', isFav ? 'border-red-200 bg-red-50 text-red-500' : 'border-brand-900/10 text-brand-800 hover:border-red-300 hover:text-red-400')}>
              <Heart size={20} fill={isFav ? 'currentColor' : 'none'} />
            </button>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px]">
            <span className="flex items-center gap-1 font-black text-amber-600"><Star size={14} fill="currentColor" /> {toFaDigits(product.rating)}<span className="font-medium text-brand-800/55">({toFaDigits(approvedReviews.length)} دیدگاه)</span></span>
            <span className="text-brand-800/55">{toFaDigits(product.sales)}+ بار فروخته شده</span>
          </div>

          <p className="mt-3 border-r-4 border-saffron-400 pr-3 text-[12px] leading-7 text-brand-900/90">{product.short}</p>

          {/* قیمت */}
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <div>
              {product.salePrice && <p className="text-[12px] text-brand-800/45 line-through decoration-red-400">{formatToman(product.price)}</p>}
              <p className="text-3xl font-black tracking-tight text-brand-950">{formatToman(unit)}</p>
            </div>
            {discountPct > 0 && <span className="mb-1.5 rounded-xl bg-red-600 px-2.5 py-1 text-[11px] font-black text-white">٪{toFaDigits(discountPct)} تخفیف</span>}
          </div>
          {installmentActive && (
            <p className="mt-1.5 flex items-center gap-1.5 text-[10.5px] font-bold text-brand-800"><CreditCard size={13} /> ۴ قسطه‌ی {formatToman(Math.ceil(unit / 4))} با {activeInstallmentNames}</p>
          )}

          {/* موجودی */}
          <div className="mt-3">
            {product.stock === 0
              ? <span className="flex w-fit items-center gap-1.5 rounded-full bg-red-50 px-3 py-1.5 text-[10.5px] font-black text-red-600"><AlertTriangle size={13} /> ناموجود</span>
              : lowStock
                ? <span className="flex w-fit items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-[10.5px] font-black text-amber-700"><AlertTriangle size={13} /> فقط {toFaDigits(product.stock)} عدد باقی مانده!</span>
                : <span className="flex w-fit items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[10.5px] font-black text-emerald-700"><PackageCheck size={13} /> موجود در انبار</span>}
          </div>

          {/* تعداد + دکمه‌ها */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-2xl border border-brand-900/12 bg-cream p-1.5">
              <button onClick={() => setQty(Math.max(1, qty - 1))} className="flex h-9 w-9 items-center justify-center rounded-xl bg-white shadow-sm hover:bg-brand-50" aria-label="کم کردن تعداد"><Minus size={16} /></button>
              <span className="w-8 text-center text-base font-black">{toFaDigits(qty)}</span>
              <button onClick={() => setQty(Math.min(product.stock, qty + 1))} className="flex h-9 w-9 items-center justify-center rounded-xl bg-white shadow-sm hover:bg-brand-50" aria-label="افزودن تعداد"><Plus size={16} /></button>
            </div>
            <button onClick={() => addToCart(product.id, qty)} disabled={product.stock === 0}
              className="flex h-12 min-w-40 flex-1 items-center justify-center gap-2 rounded-2xl bg-saffron-500 text-[13px] font-black text-brand-950 transition hover:bg-saffron-400 disabled:cursor-not-allowed disabled:bg-brand-900/10 disabled:text-brand-900/40">
              <ShoppingCart size={18} /> افزودن به سبد
            </button>
          </div>
          <button onClick={buyNow} disabled={product.stock === 0}
            className="mt-2 h-12 rounded-2xl bg-brand-950 text-[13px] font-black text-saffron-300 transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-40">
            خرید همین حالا ← پرداخت
          </button>

          {/* اعتماد */}
          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-dashed border-brand-900/15 pt-3 text-center">
            {[{ i: <Truck size={16} />, t: 'ارسال سریع', s: 'همان‌روز تهران' }, { i: <ShieldCheck size={16} />, t: 'ضمانت اصالت', s: '۷ روز مهلت تست' }, { i: <RotateCcw size={16} />, t: 'بازگشت وجه', s: 'بدون قید و شرط' }].map((x, i) => (
              <div key={i} className="flex flex-col items-center gap-0.5 text-brand-800"><span className="text-brand-700">{x.i}</span><span className="text-[10px] font-black">{x.t}</span><span className="text-[8.5px] text-brand-800/55">{x.s}</span></div>
            ))}
          </div>
        </div>
      </div>

      {/* ===== تب‌ها ===== */}
      <div className="mt-6 overflow-hidden rounded-3xl border border-brand-900/10 bg-white shadow-sm">
        <div className="flex overflow-x-auto border-b border-brand-900/10 no-scrollbar" role="tablist">
          {([['desc', 'توضیحات'], ['specs', 'مشخصات فنی'], ['reviews', `دیدگاه‌ها (${toFaDigits(approvedReviews.length)})`]] as [Tab, string][]).map(([key, label]) => (
            <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
              className={cx('whitespace-nowrap border-b-2 px-6 py-3.5 text-[12px] font-black transition', tab === key ? 'border-saffron-500 text-brand-950' : 'border-transparent text-brand-800/55 hover:text-brand-900')}>
              {label}
            </button>
          ))}
        </div>
        <div className="p-5">
          {tab === 'desc' && <p className="max-w-3xl text-[13px] leading-8 text-brand-950/90">{product.description}</p>}
          {tab === 'specs' && (
            <dl className="grid max-w-3xl overflow-hidden rounded-2xl border border-brand-900/10 sm:grid-cols-2">
              {product.specs.map((s, i) => (
                <div key={i} className={cx('flex gap-2 border-brand-900/8 p-3 text-[11.5px]', i % 2 === 0 ? 'bg-cream' : 'bg-white', 'border-b')}>
                  <dt className="w-28 shrink-0 font-black text-brand-900/70">{s.key}</dt>
                  <dd className="text-brand-950">{s.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {tab === 'reviews' && (
            <div className="grid gap-6 lg:grid-cols-5">
              <div className="lg:col-span-3">
                <h3 className="text-sm font-black text-brand-950">دیدگاه خریداران</h3>
                {reviewsState === 'loading' && <p className="mt-3 text-[11.5px] text-brand-800/60">در حال بارگذاری دیدگاه‌ها…</p>}
                {reviewsState === 'error' && <p className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[10.5px] font-bold text-amber-800">دیدگاه‌ها بارگذاری نشد: {reviewsError}</p>}
                {reviewsState === 'ready' && approvedReviews.length === 0 && <p className="mt-3 text-[11.5px] text-brand-800/60">هنوز دیدگاهی تأیید نشده است؛ اولین نفر باشید!</p>}
                <ul className="mt-3 space-y-3">
                  {approvedReviews.map((r) => (
                    <li key={r.id} className="rounded-2xl border border-brand-900/10 bg-cream p-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-800 text-[13px] font-black text-saffron-300">{r.userName.charAt(0) || 'ی'}</span>
                          <div>
                            <p className="flex items-center gap-1.5 text-[11.5px] font-black text-brand-950">{r.userName}{r.verifiedPurchase && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[8px] font-black text-emerald-700">خرید تأییدشده</span>}</p>
                            <p className="text-[9px] text-brand-800/55">{shamsi(Date.parse(r.created_at) || Date.now())}</p>
                          </div>
                        </div>
                        <span className="flex items-center gap-0.5 text-[11px] font-black text-amber-600">{Array.from({ length: 5 }, (_, i) => <Star key={i} size={12} fill={i < r.rating ? 'currentColor' : 'none'} strokeWidth={1.5} />)}</span>
                      </div>
                      <p className="mt-2 text-[12px] font-extrabold text-brand-950">{r.title}</p>
                      <p className="mt-0.5 text-[11.5px] leading-6 text-brand-900/85">{r.body}</p>
                    </li>
                  ))}
                </ul>
              </div>
              <form onSubmit={submitReview} className="h-fit rounded-2xl border border-brand-900/10 bg-white p-4 shadow-sm lg:col-span-2">
                <h4 className="text-[12px] font-black text-brand-950">دیدگاه شما {currentUser ? '' : '(ابتدا وارد شوید)'}</h4>
                <div className="mt-2 flex items-center gap-1" role="radiogroup" aria-label="امتیاز شما">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" onClick={() => setReviewForm((f) => ({ ...f, rating: n }))} aria-label={`${n} ستاره`} aria-pressed={reviewForm.rating === n}>
                      <Star size={22} className={n <= reviewForm.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />
                    </button>
                  ))}
                </div>
                <input value={reviewForm.title} onChange={(e) => setReviewForm((f) => ({ ...f, title: e.target.value }))} placeholder="عنوان دیدگاه" aria-label="عنوان دیدگاه"
                  className="mt-2 h-10 w-full rounded-xl border border-brand-900/15 bg-cream px-3 text-[12px] outline-none focus:border-saffron-500" />
                <textarea value={reviewForm.body} onChange={(e) => setReviewForm((f) => ({ ...f, body: e.target.value }))} rows={3} placeholder="تجربه‌تان را بنویسید…" aria-label="متن دیدگاه"
                  className="mt-2 w-full rounded-xl border border-brand-900/15 bg-cream p-3 text-[12px] leading-6 outline-none focus:border-saffron-500" />
                <button type="submit" disabled={submittingReview || !reviewForm.title.trim() || !reviewForm.body.trim()} className="mt-2 w-full rounded-2xl bg-brand-900 py-2.5 text-[11.5px] font-black text-saffron-300 hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50">{submittingReview ? 'در حال ثبت…' : 'ثبت دیدگاه'}</button>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* ===== محصولات مرتبط ===== */}
      <section className="mt-8">
        <h2 className="mb-3 text-base font-black text-brand-950">شاید این‌ها را هم بپسندید</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{related.map((p) => <ProductCard key={p.id} product={p} compact />)}</div>
      </section>
    </div>
  )
}
