import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  Star, ShoppingCart, Heart, Truck, ShieldCheck, RotateCcw, Minus, Plus, CreditCard,
  PackageCheck, AlertTriangle, Link2, CheckCircle2, BadgeCheck, Camera, X, Loader2, Sparkles, Check,
} from 'lucide-react'
import { useApp } from '../store/AppContext'
import ProductArt from '../components/ProductArt'
import ProductCard from '../components/ProductCard'
import { cx, formatToman, toFaDigits, shamsi } from '../lib/format'
import { useStoreInfo } from '../lib/useStoreInfo'
import { describeDefaultShippingCost, validFreeShippingThreshold } from '../lib/storeInfo'
import { reviewsPublicApi, reviewSubmitApi, type PublicReview } from '../lib/adminApi'
import { track, trackBeginCheckout } from '../lib/analytics'

type Tab = 'desc' | 'specs' | 'reviews'

export default function ProductDetail() {
  const { id } = useParams<{ id: string }>()
  const { products, addToCart, toggleFavorite, favorites, currentUser, gateways, reviews, toast, cart } = useApp()
  const storeInfo = useStoreInfo()
  const isDev = import.meta.env.DEV
  const navigate = useNavigate()
  const product = products.find((p) => p.id === id)

  const [tab, setTab] = useState<Tab>('desc')
  const [qty, setQty] = useState(1)
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', body: '' })
  const [uploads, setUploads] = useState<{ id: string; url: string; uploading: boolean }[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [copied, setCopied] = useState(false)
  const [remoteReviews, setRemoteReviews] = useState<PublicReview[] | null>(null)
  const [lightbox, setLightbox] = useState<string | null>(null)
  const [imgIdx, setImgIdx] = useState(0)
  const [crossSel, setCrossSel] = useState<Set<string>>(new Set())
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!product) return
    track('view_item', {
      currency: 'IRR', value: product.salePrice ?? product.price,
      items: [{ item_id: product.id, item_name: product.title, item_category: product.categorySlug, price: product.salePrice ?? product.price, quantity: 1 }],
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])
  useEffect(() => { setQty(1); setTab('desc'); setUploads([]); setReviewForm({ rating: 5, title: '', body: '' }); setImgIdx(0) }, [id])
  const seoTitle = product?.seoTitle ?? product?.title
  useEffect(() => {
    if (!seoTitle) return
    const prev = document.title
    document.title = seoTitle.includes('یه جا') ? seoTitle : `${seoTitle} | یه جا`
    return () => { document.title = prev }
  }, [seoTitle])

  // دیدگاه‌های تأییدشدهٔ این محصول — از سرور (عمومی، بدون نیاز به لاگین)
  const productId = product?.id
  useEffect(() => {
    if (!productId) return
    let alive = true
    setRemoteReviews(null)
    reviewsPublicApi.list(productId)
      .then((r) => { if (alive) setRemoteReviews(r.reviews) })
      .catch(() => { if (alive) setRemoteReviews([]) })
    return () => { alive = false }
  }, [productId])

  const approvedReviews = useMemo<PublicReview[]>(() => {
    if (remoteReviews) return remoteReviews
    // تا رسیدن پاسخ سرور، دیدگاه‌های محلیِ تأییدشده (فقط توسعه) نمایش داده می‌شوند
    return reviews
      .filter((r) => r.productId === product?.id && r.status === 'approved')
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((r) => ({ id: r.id, rating: r.rating, title: r.title, body: r.body, photos: [], userName: r.userName, verifiedPurchase: false, created_at: new Date(r.createdAt).toISOString() }))
  }, [remoteReviews, reviews, product?.id])

  const ratingAvg = approvedReviews.length > 0
    ? approvedReviews.reduce((s, r) => s + r.rating, 0) / approvedReviews.length
    : product?.rating ?? 0

  // محصولات مشابه: همان دسته اول (بر اساس فروش × امتیاز)، بعد بقیهٔ پرفروش‌ها
  const related = useMemo(() => {
    if (!product) return []
    const score = (p: { sales: number; rating: number; bestseller: boolean }) => p.sales * 0.6 + p.rating * 40 + (p.bestseller ? 500 : 0)
    const others = products.filter((p) => p.id !== product.id)
    const same = others.filter((p) => p.categorySlug === product.categorySlug).sort((a, b) => score(b) - score(a))
    const rest = others.filter((p) => p.categorySlug !== product.categorySlug).sort((a, b) => score(b) - score(a))
    return [...same, ...rest].slice(0, 8)
  }, [products, product])

  // پیشنهاد مکمل: پرفروش‌ترین‌های دسته‌های دیگر — با انتخاب چندتایی و افزودن یک‌جای به سبد
  const crossSell = useMemo(() => {
    if (!product) return []
    const score = (p: { sales: number; rating: number }) => p.rating * Math.log10(p.sales + 10)
    return products
      .filter((p) => p.id !== product.id && p.categorySlug !== product.categorySlug && p.stock > 0)
      .sort((a, b) => score(b) - score(a))
      .slice(0, 4)
  }, [products, product])
  useEffect(() => { setCrossSel(new Set(crossSell.slice(0, 2).map((p) => p.id))) }, [crossSell])
  const crossTotal = crossSell.filter((p) => crossSel.has(p.id)).reduce((s, p) => s + (p.salePrice ?? p.price), 0)
  const addCrossSell = () => {
    crossSel.forEach((cid) => addToCart(cid, 1))
  }

  if (!product) {
    return <div className="mx-auto max-w-lg p-16 text-center"><p className="text-lg font-black">این محصول پیدا نشد.</p><Link to="/shop" className="mt-4 inline-block rounded-2xl bg-brand-900 px-6 py-3 text-sm font-black text-saffron-300">بازگشت به فروشگاه</Link></div>
  }

  const unit = product.salePrice ?? product.price
  const discountPct = product.salePrice ? Math.round((1 - product.salePrice / product.price) * 100) : 0
  const isFav = currentUser ? (favorites[currentUser.id] ?? []).includes(product.id) : false
  const activeInstallmentGateways = gateways.filter((g) => g.active && g.installments)
  const installmentActive = activeInstallmentGateways.length > 0
  const activeInstallmentNames = activeInstallmentGateways.map((g) => g.name.split(' (')[0]).join('، ')
  const lowStock = product.stock > 0 && product.stock <= 6
  const etaText = storeInfo?.deliveryEstimateText?.trim() || '۵ تا ۷ روز کاری'
  const shipDisplay = describeDefaultShippingCost(storeInfo?.defaultShippingCost)
  const freeThreshold = validFreeShippingThreshold(storeInfo?.freeShippingThreshold)

  const share = async () => {
    try { await navigator.clipboard.writeText(window.location.href); setCopied(true); window.setTimeout(() => setCopied(false), 1500) } catch { /* noop */ }
  }

  const buyNow = () => {
    const merged = [...cart.filter((l) => l.productId !== product.id), { productId: product.id, qty }]
    trackBeginCheckout(merged, products)
    addToCart(product.id, qty)
    navigate('/checkout')
  }

  const onPickPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    for (const f of files) {
      if (uploads.length >= 4) { toast('حداکثر ۴ تصویر می‌توانید اضافه کنید.', 'warn'); return }
      if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { toast('فرمت تصویر باید jpeg، png یا webp باشد.', 'warn'); continue }
      if (f.size > 2_000_000) { toast('حجم هر تصویر حداکثر ۲ مگابایت است.', 'warn'); continue }
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const r = new FileReader()
        r.onload = () => resolve(String(r.result))
        r.onerror = () => reject(new Error('read failed'))
        r.readAsDataURL(f)
      }).catch(() => null)
      if (!dataUrl) { toast('خواندن تصویر ناموفق بود.', 'warn'); continue }
      const tempId = 'u-' + Math.random().toString(36).slice(2)
      setUploads((p) => [...p, { id: tempId, url: '', uploading: true }])
      try {
        const { url } = await reviewSubmitApi.uploadPhoto(dataUrl)
        setUploads((p) => p.map((x) => (x.id === tempId ? { ...x, url, uploading: false } : x)))
      } catch (err) {
        setUploads((p) => p.filter((x) => x.id !== tempId))
        toast((err as Error).message || 'بارگذاری تصویر ناموفق بود.', 'warn')
      }
    }
  }

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentUser) { toast('برای ثبت دیدگاه وارد حساب شوید.', 'warn'); return }
    if (!reviewForm.title.trim() || !reviewForm.body.trim()) { toast('عنوان و متن دیدگاه را بنویسید.', 'warn'); return }
    if (uploads.some((u) => u.uploading)) { toast('صبر کنید بارگذاری تصویرها تمام شود.', 'warn'); return }
    setSubmitting(true)
    try {
      await reviewSubmitApi.submit({
        productId: product.id,
        rating: reviewForm.rating,
        title: reviewForm.title.trim(),
        body: reviewForm.body.trim(),
        photos: uploads.filter((u) => u.url).map((u) => u.url),
      })
      setReviewForm({ rating: 5, title: '', body: '' })
      setUploads([])
      toast('دیدگاه شما ثبت شد و پس از تأیید مدیر نمایش داده می‌شود.')
    } catch (err) {
      toast((err as Error).message || 'ثبت دیدگاه ناموفق بود؛ دوباره تلاش کنید.', 'warn')
    } finally {
      setSubmitting(false)
    }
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
            <ProductArt model={product.model} detailed imageUrl={product.images?.[imgIdx] ?? product.imageUrl} alt={product.title} className="mx-auto h-full max-w-xs p-4 drop-shadow-[0_25px_35px_rgba(0,0,0,.45)]" />
          </div>
          {(product.images?.length ?? 0) > 1 && (
            <div className="flex gap-2 overflow-x-auto border-t border-white/10 bg-black/20 p-2" role="tablist" aria-label="تصاویر محصول">
              {(product.images ?? []).slice(0, 6).map((src, i) => (
                <button key={i} role="tab" aria-selected={imgIdx === i} aria-label={`تصویر ${i + 1}`}
                  onClick={() => setImgIdx(i)}
                  className={cx('h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 bg-white/90 transition', imgIdx === i ? 'border-saffron-400' : 'border-transparent opacity-70 hover:opacity-100')}>
                  <img src={src} alt={`${product.title} — تصویر ${i + 1}`} loading="lazy" decoding="async" className="h-full w-full object-contain" onError={(e) => { (e.currentTarget as HTMLImageElement).style.visibility = 'hidden' }} />
                </button>
              ))}
            </div>
          )}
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
            <span className="flex items-center gap-1 font-black text-amber-600"><Star size={14} fill="currentColor" /> {toFaDigits(ratingAvg.toFixed(1))}<span className="font-medium text-brand-800/55">({toFaDigits(approvedReviews.length)} دیدگاه)</span></span>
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

          {/* هزینه و زمان ارسال — شفاف، از تنظیمات فروشگاه */}
          <div className="mt-3 rounded-2xl border border-brand-900/10 bg-cream p-3">
            <p className="flex items-center gap-1.5 text-[10.5px] font-black text-brand-900"><Truck size={13} /> ارسال و تحویل شفاف</p>
            <ul className="mt-1.5 space-y-1 text-[10.5px] leading-5 text-brand-800/85">
              <li className="flex items-center gap-1.5"><span className="h-1 w-1 rounded-full bg-saffron-600" /> زمان تقریبی تحویل: <b>{etaText}</b></li>
              <li className="flex items-center gap-1.5"><span className="h-1 w-1 rounded-full bg-saffron-600" /> هزینه ارسال: <b>{shipDisplay.kind === 'free' ? 'رایگان' : shipDisplay.kind === 'amount' ? formatToman(shipDisplay.cost) : 'در تسویه‌حساب محاسبه می‌شود'}</b>{freeThreshold !== null && <span> — برای خرید بالای {formatToman(freeThreshold)} <b>رایگان</b></span>}</li>
              <li className="flex items-center gap-1.5"><span className="h-1 w-1 rounded-full bg-saffron-600" /> رهگیری مرسوله از «حساب من ← سفارش‌های من»</li>
            </ul>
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
            {[{ i: <Truck size={16} />, t: 'ارسال مطمئن', s: etaText }, { i: <ShieldCheck size={16} />, t: 'ضمانت اصالت', s: '۷ روز مهلت تست' }, { i: <RotateCcw size={16} />, t: 'بازگشت وجه', s: 'بدون قید و شرط' }].map((x, i) => (
              <div key={i} className="flex flex-col items-center gap-0.5 text-brand-800"><span className="text-brand-700">{x.i}</span><span className="text-[10px] font-black">{x.t}</span><span className="text-[8.5px] text-brand-800/55">{x.s}</span></div>
            ))}
          </div>
        </div>
      </div>

      {/* ===== پیشنهاد مکمل (cross-sell) ===== */}
      {crossSell.length > 0 && (
        <section className="mt-5 rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm" aria-label="پیشنهاد مکمل">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-[13px] font-black text-brand-950"><Sparkles size={15} className="text-saffron-600" /> با این محصول بخرید <span className="font-medium text-brand-800/55">(پیشنهاد مکمل)</span></h2>
            <button onClick={addCrossSell} disabled={crossSel.size === 0}
              className="rounded-2xl bg-brand-900 px-4 py-2 text-[10.5px] font-black text-saffron-300 transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-40">
              افزودن {toFaDigits(crossSel.size)} کالا به سبد · {formatToman(crossTotal)}
            </button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {crossSell.map((p) => {
              const checked = crossSel.has(p.id)
              const u = p.salePrice ?? p.price
              return (
                <button key={p.id} onClick={() => setCrossSel((s) => { const n = new Set(s); if (n.has(p.id)) n.delete(p.id); else n.add(p.id); return n })}
                  aria-pressed={checked}
                  className={cx('relative rounded-2xl border p-2 text-right transition', checked ? 'border-saffron-500 bg-saffron-400/10 ring-2 ring-saffron-500/40' : 'border-brand-900/10 hover:border-brand-900/25')}>
                  <span className={cx('absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-lg border transition', checked ? 'border-saffron-600 bg-saffron-500 text-brand-950' : 'border-brand-900/25 bg-white text-transparent')}><Check size={14} strokeWidth={3} /></span>
                  <div className="flex h-20 items-center justify-center rounded-xl" style={{ background: `linear-gradient(140deg, ${p.hue[0]}, ${p.hue[1]})` }}>
                    <ProductArt model={p.model} imageUrl={p.imageUrl} alt={p.title} className="h-full w-16 drop-shadow" />
                  </div>
                  <span className="mt-1.5 line-clamp-1 block text-[10.5px] font-extrabold text-brand-950">{p.title}</span>
                  <span className="mt-0.5 block text-[10.5px] font-black text-saffron-700">{formatToman(u)}</span>
                </button>
              )
            })}
          </div>
        </section>
      )}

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
                {remoteReviews === null && <p className="mt-3 text-[11.5px] text-brand-800/60">در حال بارگذاری دیدگاه‌ها…</p>}
                {remoteReviews !== null && approvedReviews.length === 0 && <p className="mt-3 text-[11.5px] text-brand-800/60">هنوز دیدگاهی تأیید نشده است؛ اولین نفر باشید!</p>}
                <ul className="mt-3 space-y-3">
                  {approvedReviews.map((r) => (
                    <li key={r.id} className="rounded-2xl border border-brand-900/10 bg-cream p-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-800 text-[13px] font-black text-saffron-300">{r.userName.charAt(0)}</span>
                          <div>
                            <p className="flex items-center gap-1.5 text-[11.5px] font-black text-brand-950">{r.userName}
                              {r.verifiedPurchase && <span className="flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-black text-emerald-700"><BadgeCheck size={11} /> خرید تأییدشده</span>}
                            </p>
                            <p className="text-[9px] text-brand-800/55">{shamsi(Date.parse(r.created_at) || Date.now())}</p>
                          </div>
                        </div>
                        <span className="flex items-center gap-0.5 text-[11px] font-black text-amber-600">{Array.from({ length: 5 }, (_, i) => <Star key={i} size={12} fill={i < r.rating ? 'currentColor' : 'none'} strokeWidth={1.5} />)}</span>
                      </div>
                      <p className="mt-2 text-[12px] font-extrabold text-brand-950">{r.title}</p>
                      <p className="mt-0.5 text-[11.5px] leading-6 text-brand-900/85">{r.body}</p>
                      {r.photos.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {r.photos.map((ph, i) => (
                            <button key={i} onClick={() => setLightbox(ph)} aria-label="نمایش تصویر دیدگاه" className="h-16 w-16 overflow-hidden rounded-xl border border-brand-900/15 transition hover:opacity-80">
                              <img src={ph} alt={`تصویر دیدگاه ${i + 1}`} loading="lazy" className="h-full w-full object-cover" />
                            </button>
                          ))}
                        </div>
                      )}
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
                <input value={reviewForm.title} onChange={(e) => setReviewForm((f) => ({ ...f, title: e.target.value }))} placeholder="عنوان دیدگاه" aria-label="عنوان دیدگاه" maxLength={140}
                  className="mt-2 h-10 w-full rounded-xl border border-brand-900/15 bg-cream px-3 text-[12px] outline-none focus:border-saffron-500" />
                <textarea value={reviewForm.body} onChange={(e) => setReviewForm((f) => ({ ...f, body: e.target.value }))} rows={3} placeholder="تجربه‌تان را بنویسید…" aria-label="متن دیدگاه" maxLength={2000}
                  className="mt-2 w-full rounded-xl border border-brand-900/15 bg-cream p-3 text-[12px] leading-6 outline-none focus:border-saffron-500" />
                {/* تصاویر واقعی مشتری (اختیاری، حداکثر ۴) */}
                <div className="mt-2">
                  <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={onPickPhotos} className="hidden" aria-hidden="true" />
                  <div className="flex flex-wrap items-center gap-1.5">
                    {uploads.map((u) => (
                      <div key={u.id} className="relative h-16 w-16 overflow-hidden rounded-xl border border-brand-900/15">
                        {u.url
                          ? <img src={u.url} alt="پیش‌نمایش تصویر دیدگاه" className="h-full w-full object-cover" />
                          : <span className="flex h-full w-full items-center justify-center bg-cream"><Loader2 size={18} className="animate-spin text-brand-800" /></span>}
                        <button type="button" onClick={() => setUploads((p) => p.filter((x) => x.id !== u.id))} aria-label="حذف تصویر"
                          className="absolute left-0.5 top-0.5 rounded-md bg-black/55 p-0.5 text-white hover:bg-black/80"><X size={12} /></button>
                      </div>
                    ))}
                    {uploads.length < 4 && (
                      <button type="button" onClick={() => fileInputRef.current?.click()} aria-label="افزودن تصویر واقعی"
                        className="flex h-16 w-16 flex-col items-center justify-center gap-0.5 rounded-xl border border-dashed border-brand-900/25 bg-cream text-brand-800 transition hover:border-saffron-500 hover:text-saffron-700">
                        <Camera size={17} /><span className="text-[8.5px] font-bold">افزودن عکس</span>
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-[8.5px] text-brand-800/55">عکس واقعی از محصول — jpeg/png/webp، حداکثر ۲ مگابایت، تا ۴ تصویر</p>
                </div>
                <button type="submit" disabled={submitting}
                  className="mt-2 flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl bg-brand-900 text-[11.5px] font-black text-saffron-300 hover:bg-brand-800 disabled:opacity-60">
                  {submitting ? <><Loader2 size={15} className="animate-spin" /> در حال ثبت…</> : 'ثبت دیدگاه'}
                </button>
                <p className="mt-1 text-center text-[8.5px] text-brand-800/55">اگر این محصول را از یه جا خریده باشید، روی دیدگاهتان برچسب «خرید تأییدشده» می‌خورد.</p>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* ===== محصولات مشابه ===== */}
      <section className="mt-8">
        <h2 className="mb-3 text-base font-black text-brand-950">محصولات مشابه</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{related.map((p) => <ProductCard key={p.id} product={p} compact />)}</div>
      </section>

      {/* لایت‌باکس تصویر دیدگاه */}
      {lightbox && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6" onClick={() => setLightbox(null)} role="dialog" aria-label="تصویر دیدگاه">
          <img src={lightbox} alt="تصویر دیدگاه مشتری" className="max-h-[85vh] max-w-full rounded-2xl object-contain" onClick={(e) => e.stopPropagation()} />
          <button onClick={() => setLightbox(null)} aria-label="بستن" className="absolute left-4 top-4 rounded-2xl bg-white/10 p-2 text-white hover:bg-white/20"><X size={22} /></button>
        </div>
      )}
    </div>
  )
}
