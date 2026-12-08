import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, ArrowLeft, Sparkles, Flame, BadgePercent, Send } from 'lucide-react'
import { useApp, HERO_SLIDES } from '../store/AppContext'
import ProductArt from '../components/ProductArt'
import ProductCard from '../components/ProductCard'
import { BRANDS } from '../data/seed'
import { cx, toFaDigits, formatToman } from '../lib/format'

export default function Home() {
  const { products, categories, content, toast } = useApp()
  const navigate = useNavigate()
  const [slide, setSlide] = useState(0)
  const [email, setEmail] = useState('')
  const [countdown, setCountdown] = useState({ h: 7, m: 59, s: 59 })

  useEffect(() => {
    const t = window.setInterval(() => setSlide((s) => (s + 1) % HERO_SLIDES.length), 6000)
    return () => window.clearInterval(t)
  }, [])

  useEffect(() => {
    const end = new Date(); end.setHours(23, 59, 59, 999)
    const t = window.setInterval(() => {
      let diff = Math.max(0, Math.floor((end.getTime() - Date.now()) / 1000))
      setCountdown({ h: Math.floor(diff / 3600), m: Math.floor((diff % 3600) / 60), s: diff % 60 })
    }, 1000)
    return () => window.clearInterval(t)
  }, [])

  const featured = products.filter((p) => p.featured)
  const bestsellers = [...products].sort((a, b) => b.sales - a.sales).slice(0, 4)
  const onSale = products.filter((p) => p.salePrice)

  const cur = HERO_SLIDES[slide]

  return (
    <div>
      {/* ===== هیرو ===== */}
      <section className="hero-grid-bg relative overflow-hidden bg-brand-950 text-cream">
        <div className="mx-auto grid max-w-7xl items-center gap-4 px-4 py-8 sm:px-6 md:grid-cols-2 md:py-12">
          <div key={cur.id} className="relative z-10 animate-[fadeSlide_.6s_ease]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-saffron-400/40 bg-saffron-400/10 px-3 py-1 text-[10.5px] font-black text-saffron-300"><Sparkles size={12} /> {cur.kicker}</span>
            <h1 className="mt-3 whitespace-pre-line text-3xl font-black leading-[1.35] text-cream sm:text-4xl lg:text-5xl lg:leading-[1.3]">{cur.title}</h1>
            <p className="mt-3 max-w-md text-[12.5px] leading-7 text-cream/75">{cur.subtitle}</p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Link to={cur.to} className="group flex items-center gap-2 rounded-2xl bg-saffron-500 px-6 py-3.5 text-sm font-black text-brand-950 shadow-glow transition hover:bg-saffron-400">
                {cur.cta} <ArrowLeft size={17} className="transition-transform group-hover:-translate-x-1" />
              </Link>
              <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-[10px] text-cream/70">
                <span className="font-black text-saffron-300">٪{toFaDigits(10)}</span> با کد <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-saffron-300">YEHJA10</code>
              </div>
            </div>
            {/* نقطه‌های اسلایدر */}
            <div className="mt-6 flex items-center gap-3">
              <button onClick={() => setSlide((slide + HERO_SLIDES.length - 1) % HERO_SLIDES.length)} className="rounded-full border border-white/15 p-1.5 hover:bg-white/10" aria-label="اسلاید قبلی"><ChevronRight size={16} /></button>
              <div className="flex gap-1.5">{HERO_SLIDES.map((s, i) => (
                <button key={s.id} onClick={() => setSlide(i)} aria-label={`اسلاید ${toFaDigits(i + 1)}`}
                  className={cx('h-1.5 rounded-full transition-all duration-400', i === slide ? 'w-7 bg-saffron-400' : 'w-2.5 bg-white/25 hover:bg-white/40')} />
              ))}</div>
              <button onClick={() => setSlide((slide + 1) % HERO_SLIDES.length)} className="rounded-full border border-white/15 p-1.5 hover:bg-white/10" aria-label="اسلاید بعدی"><ChevronLeft size={16} /></button>
            </div>
          </div>
          {/* مصنوع سه‌بعدی/تصویر شناور */}
          <div className="relative mx-auto flex h-64 w-full max-w-md items-center justify-center sm:h-80 md:h-96">
            <div className="absolute h-52 w-52 animate-pulse-ring rounded-full bg-saffron-500/20 blur-3xl sm:h-64 sm:w-64" />
            <ProductArt model={cur.art} detailed className="animate-floaty relative h-full w-full max-w-72 drop-shadow-[0_30px_40px_rgba(0,0,0,.5)] sm:max-w-80" />
          </div>
        </div>
        <style>{`@keyframes fadeSlide { from { opacity: 0; transform: translateX(-24px); } to { opacity: 1; transform: none; } }`}</style>
      </section>

      {/* ===== نوار برندها ===== */}
      <div className="overflow-hidden border-b border-brand-900/10 bg-white py-2.5">
        <div className="animate-marquee flex w-max items-center gap-10 whitespace-nowrap">
          {[...BRANDS, ...BRANDS].map((b, i) => (
            <span key={i} className="text-sm font-black tracking-wide text-brand-900/35">◆ {b}</span>
          ))}
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-3 sm:px-4">
        {/* ===== دسته‌بندی‌ها ===== */}
        <section className="mt-6">
          <div className="mb-3 flex items-end justify-between">
            <h2 className="text-lg font-black text-brand-950">دسته‌بندی‌ها</h2>
            <Link to="/shop" className="text-[11px] font-bold text-brand-700 hover:text-brand-900">همه محصولات ←</Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {categories.map((c) => (
              <Link key={c.id} to={`/shop?category=${c.slug}`}
                className="group flex flex-col items-center gap-1.5 rounded-3xl border border-brand-900/10 bg-white p-4 text-center shadow-sm transition hover:-translate-y-1 hover:border-saffron-500 hover:shadow-card">
                <span className="text-4xl transition-transform duration-300 group-hover:scale-125">{c.icon}</span>
                <span className="text-[12px] font-extrabold text-brand-950">{c.name}</span>
                <span className="text-[9.5px] text-brand-800/55">{toFaDigits(products.filter((p) => p.categorySlug === c.slug).length)} محصول</span>
              </Link>
            ))}
            {['📱 موبایل و تبلت', '🏠 خانه و آشپزخانه'].map((t) => (
              <div key={t} className="flex flex-col items-center justify-center gap-1.5 rounded-3xl border border-dashed border-brand-900/20 bg-brand-50/40 p-4 text-center opacity-75">
                <span className="text-3xl grayscale">{t.split(' ')[0]}</span>
                <span className="text-[11px] font-bold text-brand-900/60">{t.split(' ').slice(1).join(' ')}</span>
                <span className="rounded-full bg-saffron-400/25 px-2 py-0.5 text-[8.5px] font-black text-saffron-700">به‌زودی</span>
              </div>
            ))}
          </div>
        </section>

        {/* ===== پیشنهاد ویژه + شمارش معکوس ===== */}
        {onSale.length > 0 && (
          <section className="mt-7 overflow-hidden rounded-3xl border border-red-200 bg-gradient-to-l from-red-600 to-rose-700 text-white shadow-card">
            <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div className="flex items-center gap-3">
                <div className="rounded-2xl bg-white/15 p-3"><BadgePercent size={26} /></div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-red-100/90">پیشنهاد ویژه امروز</p>
                  <h3 className="text-lg font-black">تا پایان امشب، با تخفیف حسابی ببر</h3>
                </div>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto" dir="ltr" role="timer" aria-label="زمان باقی‌مانده">
                {[countdown.h, countdown.m, countdown.s].map((v, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <div className="flex h-14 w-14 flex-col items-center justify-center rounded-2xl bg-black/35 font-mono"><span className="text-xl font-black leading-none">{toFaDigits(String(v).padStart(2, '0'))}</span><span className="mt-1 text-[8px] text-red-100/80">{['ساعت', 'دقیقه', 'ثانیه'][i]}</span></div>
                    {i < 2 && <span className="text-xl font-black opacity-70">:</span>}
                  </div>
                ))}
              </div>
            </div>
            <div className="flex gap-3 overflow-x-auto bg-black/15 p-4 no-scrollbar">
              {onSale.map((p) => (
                <Link key={p.id} to={`/product/${p.id}`} className="w-56 shrink-0 rounded-2xl bg-white/10 p-3 backdrop-blur transition hover:bg-white/15">
                  <ProductArt model={p.model} className="mx-auto h-32 drop-shadow-xl" />
                  <p className="mt-1 line-clamp-1 text-[11px] font-bold">{p.title}</p>
                  <p className="text-[12px] font-black text-saffron-300">{formatToman(p.salePrice!)}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* ===== پرفروش‌ترین‌ها ===== */}
        <section className="mt-8">
          <div className="mb-3 flex items-end justify-between">
            <h2 className="flex items-center gap-2 text-lg font-black text-brand-950"><Flame size={19} className="text-saffron-600" /> پرفروش‌ترین‌های یه جا</h2>
            <Link to="/shop?sort=popular" className="text-[11px] font-bold text-brand-700 hover:text-brand-900">مشاهده همه ←</Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {bestsellers.map((p) => <ProductCard key={p.id} product={p} compact />)}
          </div>
        </section>

        {/* ===== منتخب سردبیر ===== */}
        <section className="mt-8">
          <div className="mb-3 flex items-end justify-between">
            <h2 className="text-lg font-black text-brand-950">پیشنهاد <span className="text-saffron-600">یه جا</span></h2>
            <Link to="/shop?sort=rating" className="text-[11px] font-bold text-brand-700 hover:text-brand-900">بر اساس امتیاز ←</Link>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-2">
            {featured.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>

        {/* ===== خبرنامه ===== */}
        <section className="mt-10 flex flex-col items-center gap-3 rounded-3xl border border-brand-900/10 bg-white p-6 text-center shadow-sm sm:flex-row sm:justify-between sm:text-right">
          <div>
            <h3 className="text-base font-black text-brand-950">عضو خبرنامه «یه جا» شو</h3>
            <p className="text-[11px] text-brand-800/70">کد تخفیف ۱۰٪ و زودتر از همه متوجه‌ی حراج‌ها شو.</p>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); if (email.trim()) { toast('عضویت شما در خبرنامه ثبت شد! کد YEHJA10 فعال است.'); setEmail('') } }} className="flex w-full max-w-sm gap-2">
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" dir="ltr" aria-label="ایمیل خبرنامه"
              className="h-11 min-w-0 flex-1 rounded-2xl border border-brand-900/15 px-4 text-left text-sm outline-none focus:border-saffron-500 focus:ring-2 focus:ring-saffron-400/40" />
            <button type="submit" aria-label="عضویت در خبرنامه" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-900 text-saffron-300 transition hover:bg-brand-800"><Send size={18} /></button>
          </form>
        </section>
      </div>
    </div>
  )
}
