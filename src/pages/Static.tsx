import { useState } from 'react'
import { Phone, Mail, MapPin, Clock, Send, Store, Sparkles } from 'lucide-react'
import { useApp } from '../store/AppContext'
import { toFaDigits } from '../lib/format'

/* ========== درباره ما ========== */
export function About() {
  const { content, products, orders } = useApp()
  const soldCount = products.reduce((s, p) => s + p.sales, 0)
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-saffron-400/20 px-3 py-1 text-[10px] font-black text-saffron-800"><Sparkles size={12} /> درباره یه جا</span>
      <h1 className="mt-3 text-3xl font-black leading-[1.5] text-brand-950">همه‌چیز،<br /><span className="text-saffron-600">یه جا</span></h1>
      <p className="mt-4 max-w-2xl text-[13px] leading-8 text-brand-950/85">{content.aboutText}</p>
      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[{ n: toFaDigits(soldCount) + '+', l: 'سفارش موفق' }, { n: toFaDigits(products.length), l: 'کالکشن فعال (و بیشتر در راه)' }, { n: '۹۸٪', l: 'رضایت مشتریان' }].map((s, i) => (
          <div key={i} className="rounded-3xl border border-brand-900/10 bg-white p-5 text-center shadow-sm"><p className="text-2xl font-black text-brand-950">{s.n}</p><p className="mt-1 text-[10px] font-bold text-brand-800/60">{s.l}</p></div>
        ))}
      </div>
      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        {[{ t: 'اصالت کالا', d: 'همه‌ی کالاها با گارانتی و مهلت تست ۷ روزه تحویل داده می‌شوند.' }, { t: 'قیمت منصفانه', d: 'رصد روزانه بازار و کمترین قیمت واقعی — بدون تخفیف‌های دروغین.' }, { t: 'پشتیبانی واقعی', d: 'تیکت، تلفن و پیام — همیشه یک آدم واقعی پشت خط است.' }].map((v) => (
          <div key={v.t} className="rounded-3xl border border-brand-900/10 bg-white p-5 shadow-sm"><p className="font-black text-brand-950">{v.t}</p><p className="mt-1 text-[11.5px] leading-6 text-brand-900/75">{v.d}</p></div>
        ))}
      </div>
      <p className="mt-6 text-[10px] text-brand-800/50">تعداد سفارش‌های ثبت‌شده در این فروشگاه: {toFaDigits(orders.length)}</p>
    </div>
  )
}

/* ========== تماس ========== */
export function Contact() {
  const { content, currentUser, createTicket, toast } = useApp()
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentUser) { toast('برای ثبت پیام وارد حساب شوید تا بتوانیم پاسخ دهیم.', 'warn'); return }
    createTicket(subject, body); setSubject(''); setBody('')
  }
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-2xl font-black text-brand-950">تماس با <span className="text-saffron-600">یه جا</span></h1>
      <p className="mt-1 text-[12px] text-brand-800/70">سوال داری؟ ما یکی از همین آدم‌ها هستیم؛ پیامت را بفرست یا زنگ بزن.</p>
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        <div className="space-y-3">
          {[
            { icon: <Phone size={19} />, t: 'تلفن پشتیبانی', v: content.contactPhone, dir: 'ltr' as const },
            { icon: <Mail size={19} />, t: 'ایمیل', v: content.contactEmail, dir: 'ltr' as const },
            { icon: <MapPin size={19} />, t: 'نشانی', v: content.contactAddress, dir: 'rtl' as const },
            { icon: <Clock size={19} />, t: 'ساعت پاسخگویی', v: 'شنبه تا پنجشنبه ۹ تا ۱۹ — جمعه‌ها ۱۰ تا ۱۴', dir: 'rtl' as const },
          ].map((c, i) => (
            <div key={i} className="flex items-center gap-3 rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-900 text-saffron-400">{c.icon}</span>
              <span><span className="block text-[10px] font-black text-brand-800/60">{c.t}</span><span className="mt-0.5 block text-[12px] font-bold text-brand-950" dir={c.dir}>{c.v}</span></span>
            </div>
          ))}
          {/* نقشه‌ی شماتیک */}
          <svg viewBox="0 0 400 170" className="w-full rounded-3xl border border-brand-900/10 shadow-sm" role="img" aria-label="نقشه‌ی شماتیک دفتر یه جا">
            <rect width="400" height="170" fill="#eef3ee" />
            <path d="M0 60 H400" stroke="#c9d6c9" strokeWidth="14" /><path d="M120 0 V170" stroke="#c9d6c9" strokeWidth="10" /><path d="M250 0 V170" stroke="#c9d6c9" strokeWidth="6" />
            <text x="30" y="52" fontSize="10" fill="#5b7560" fontFamily="Vazirmatn">ولیعصر</text>
            <circle cx="120" cy="60" r="13" fill="#f5a623" stroke="#0e2723" strokeWidth="3" />
            <text x="120" y="64" fontSize="11" textAnchor="middle" fill="#0e2723" fontWeight="900">ی</text>
            <text x="142" y="42" fontSize="10" fill="#0e2723" fontWeight="800" fontFamily="Vazirmatn">دفتر یه جا — پلاک ۲۱۰</text>
          </svg>
        </div>
        <form onSubmit={submit} className="h-fit rounded-3xl border border-brand-900/10 bg-white p-6 shadow-card">
          <p className="flex items-center gap-2 text-[12px] font-black text-brand-950"><Store size={16} className="text-saffron-600" /> پیام به پشتیبانی {currentUser ? '' : '(ابتدا وارد شوید)'}</p>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} required placeholder="موضوع پیام" className="mt-3 h-12 w-full rounded-2xl border border-brand-900/15 bg-cream px-4 text-[12px] outline-none focus:border-saffron-500" />
          <textarea value={body} onChange={(e) => setBody(e.target.value)} required rows={5} placeholder="متن پیام…" className="mt-2 w-full rounded-2xl border border-brand-900/15 bg-cream p-4 text-[12px] leading-7 outline-none focus:border-saffron-500" />
          <button type="submit" className="mt-3 flex h-12 items-center gap-2 rounded-2xl bg-brand-950 px-8 text-[12px] font-black text-saffron-300 hover:bg-brand-800"><Send size={16} /> ارسال پیام</button>
          <p className="mt-2 text-[9px] text-brand-800/55">پیام شما به‌صورت تیکت در حساب کاربری‌تان ثبت می‌شود.</p>
        </form>
      </div>
    </div>
  )
}

/* ========== قوانین ========== */
export function Terms() {
  const sections = [
    { t: '۱) ضمانت اصالت و مهلت تست', d: 'همه‌ی کالاها با ضمانت اصالت و ۷ روز مهلت تست تحویل داده می‌شوند. در این مهلت می‌توانید کالا را بدون قید و شرط مرجوع کنید و کل مبلغ (شامل هزینه ارسال) به کیف پول شما بازگردانده می‌شود.' },
    { t: '۲) ارسال سفارش‌ها', d: 'ارسال تیر-پیک همان‌روز داخل تهران (سفارش‌های ثبت‌شده تا ساعت ۱۶)، پست پیشتاز و تیپاکس برای سراسر کشور ۱ تا ۴ روز کاری. برای سفارش‌های بالای ۳.۰۰۰.۰۰۰ تومان هزینه ارسال رایگان است.' },
    { t: '۳) پرداخت و درگاه‌ها', d: 'پرداخت از طریق زرین‌پال، دیجی‌پی، اسنپ‌پی، ترب‌پی (خرید ۴ قسطه) یا کیف پول یه جا انجام می‌شود. تراکنش‌ها server-to-server تأیید می‌شوند و هیچ اطلاعات کارتی در سرورهای یه جا ذخیره نمی‌شود.' },
    { t: '۴) بازگشت وجه', d: 'تا ۷ روز پس از تحویل، با تیکت «درخواست مرجوعی» مبلغ کامل به کیف پول بازگردانده می‌شود؛ یا در صورت پرداخت با درگاه، استرداد به کارت بانکی طی ۷۲ ساعت کاری انجام می‌شود.' },
    { t: '۵) حریم خصوصی', d: 'نام، موبایل، ایمیل و نشانی شما فقط برای پردازش سفارش استفاده می‌شود. هیچ داده‌ای به شخص ثالث فروخته نمی‌شود. حذف حساب و داده‌ها با یک تیکت «حذف حساب» انجام می‌شود.' },
    { t: '۶) خرید اقساطی', d: 'اعتبار اقساطی (اسنپ‌پی/دیجی‌پی/ترب‌پی) توسط ارائه‌دهنده‌ی همان سرویس اعطا می‌شود؛ یه جا در ارزیابی اعتبار شما دخالتی ندارد. شرایط اقساط در صفحه‌ی پرداخت نمایش داده می‌شود.' },
  ]
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-black text-brand-950">قوانین و مقررات «یه جا»</h1>
      <p className="mt-1 text-[11px] text-brand-800/60">آخرین به‌روزرسانی: آذر {toFaDigits('1404')}</p>
      <div className="mt-6 space-y-3">
        {sections.map((s) => (
          <section key={s.t} className="rounded-3xl border border-brand-900/10 bg-white p-5 shadow-sm">
            <h2 className="text-[13px] font-black text-brand-950">{s.t}</h2>
            <p className="mt-1.5 text-[11.5px] leading-7 text-brand-900/85">{s.d}</p>
          </section>
        ))}
      </div>
    </div>
  )
}

/* ========== ۴۰۴ ========== */
export function NotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <p className="text-7xl font-black text-brand-900/15">{toFaDigits(404)}</p>
      <p className="mt-2 text-lg font-black text-brand-950">این صفحه یه جا نیست!</p>
      <p className="mt-1 text-[11px] text-brand-800/60">شاید آدرس را اشتباه نوشته‌اید؛ برگرد و از فروشگاه دیدن کن.</p>
      <a href="#/" className="mt-5 inline-block rounded-2xl bg-brand-900 px-8 py-3 text-[12px] font-black text-saffron-300 hover:bg-brand-800">بازگشت به خانه ←</a>
    </div>
  )
}
