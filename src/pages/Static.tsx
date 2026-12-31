import { useState } from 'react'
import { Phone, Mail, MapPin, Clock, Send, Store, Sparkles, LifeBuoy } from 'lucide-react'
import { useApp } from '../store/AppContext'
import { useStoreInfo } from '../lib/useStoreInfo'
import { toFaDigits } from '../lib/format'

/* ========== درباره ما ========== */
export function About() {
  const { content, products } = useApp()
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-saffron-400/20 px-3 py-1 text-[10px] font-black text-saffron-800"><Sparkles size={12} /> درباره یه جا</span>
      <h1 className="mt-3 text-3xl font-black leading-[1.5] text-brand-950">همه‌چیز،<br /><span className="text-saffron-600">یه جا</span></h1>
      <p className="mt-4 max-w-2xl text-[13px] leading-8 text-brand-950/85">{content.aboutText}</p>
      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[{ n: toFaDigits(products.length) + '+', l: 'محصول در کالکشن فعال' }, { n: '۷ روز', l: 'مهلت تست کالا' }, { n: 'سراسری', l: 'ارسال به سراسر کشور' }].map((s, i) => (
          <div key={i} className="rounded-3xl border border-brand-900/10 bg-white p-5 text-center shadow-sm"><p className="text-2xl font-black text-brand-950">{s.n}</p><p className="mt-1 text-[10px] font-bold text-brand-800/60">{s.l}</p></div>
        ))}
      </div>
      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        {[{ t: 'اصالت کالا', d: 'همه‌ی کالاها با گارانتی و مهلت تست ۷ روزه تحویل داده می‌شوند.' }, { t: 'قیمت منصفانه', d: 'رصد روزانه بازار و کمترین قیمت واقعی — بدون تخفیف‌های دروغین.' }, { t: 'پشتیبانی واقعی', d: 'تیکت، تلفن و پیام — همیشه یک آدم واقعی پشت خط است.' }].map((v) => (
          <div key={v.t} className="rounded-3xl border border-brand-900/10 bg-white p-5 shadow-sm"><p className="font-black text-brand-950">{v.t}</p><p className="mt-1 text-[11.5px] leading-6 text-brand-900/75">{v.d}</p></div>
        ))}
      </div>
    </div>
  )
}

/* ========== تماس ========== */
export function Contact() {
  const { content, toast } = useApp()
  const store = useStoreInfo()
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const phone = store?.supportMobile ?? content.contactPhone
  const email = store?.email ?? content.contactEmail
  const address = store?.address ?? content.contactAddress
  const hours = store?.supportHoursText
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    // ارسال واقعی و مطمئن: ایمیل کاربر با متن آماده به پشتیبانی — بدون وابستگی به سرویس می‌انی
    const href = `mailto:${email}?subject=${encodeURIComponent('پیام از سایت یه جا: ' + subject.trim())}&body=${encodeURIComponent(body.trim())}`
    window.location.href = href
    toast('برنامهٔ ایمیل شما با پیام آماده باز شد؛ ارسال را در آن تأیید کنید.')
  }
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-2xl font-black text-brand-950">تماس با <span className="text-saffron-600">یه جا</span></h1>
      <p className="mt-1 text-[12px] text-brand-800/70">سوال داری؟ ما یکی از همین آدم‌ها هستیم؛ پیامت را بفرست یا زنگ بزن.</p>
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        <div className="space-y-3">
          <a href={`tel:${phone}`} className="flex items-center gap-3 rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm transition hover:border-saffron-500">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-900 text-saffron-400"><Phone size={19} /></span>
            <span><span className="block text-[10px] font-black text-brand-800/60">موبایل پشتیبانی (پاسخگویی مستقیم)</span><span className="mt-0.5 block text-[13px] font-black text-brand-950" dir="ltr">{toFaDigits(phone)}{store?.phone ? <span className="text-brand-800/60"> — {toFaDigits(store.phone)}</span> : null}</span></span>
          </a>
          <a href={`mailto:${email}`} className="flex items-center gap-3 rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm transition hover:border-saffron-500">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-900 text-saffron-400"><Mail size={19} /></span>
            <span><span className="block text-[10px] font-black text-brand-800/60">ایمیل پشتیبانی</span><span className="mt-0.5 block text-[12.5px] font-black text-brand-950" dir="ltr">{email}</span></span>
          </a>
          <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm transition hover:border-saffron-500">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-900 text-saffron-400"><MapPin size={19} /></span>
            <span><span className="block text-[10px] font-black text-brand-800/60">نشانی فروشگاه (مسیریابی گوگل‌مپ)</span><span className="mt-0.5 block text-[11.5px] font-bold leading-5 text-brand-950">{address}</span></span>
          </a>
          {hours && (
            <div className="flex items-center gap-3 rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-900 text-saffron-400"><Clock size={19} /></span>
              <span><span className="block text-[10px] font-black text-brand-800/60">ساعت پاسخگویی</span><span className="mt-0.5 block text-[11px] font-bold leading-5 text-brand-950">{hours}</span></span>
            </div>
          )}

        </div>
        <form onSubmit={submit} className="h-fit rounded-3xl border border-brand-900/10 bg-white p-6 shadow-card">
          <p className="flex items-center gap-2 text-[12px] font-black text-brand-950"><Store size={16} className="text-saffron-600" /> پیام به پشتیبانی</p>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} required placeholder="موضوع پیام" className="mt-3 h-12 w-full rounded-2xl border border-brand-900/15 bg-cream px-4 text-[12px] outline-none focus:border-saffron-500" />
          <textarea value={body} onChange={(e) => setBody(e.target.value)} required rows={5} placeholder="متن پیام…" className="mt-2 w-full rounded-2xl border border-brand-900/15 bg-cream p-4 text-[12px] leading-7 outline-none focus:border-saffron-500" />
          <button type="submit" className="mt-3 flex h-12 items-center gap-2 rounded-2xl bg-brand-950 px-8 text-[12px] font-black text-saffron-300 hover:bg-brand-800"><Send size={16} /> ارسال با ایمیل</button>
          <p className="mt-2 text-[9px] leading-4 text-brand-800/55">با زدن «ارسال»، برنامهٔ ایمیل شما با پیام آماده باز می‌شود (گیرنده: {email}). همچنین می‌توانید مستقیم با <a href={`tel:${phone}`} className="font-bold text-brand-900 underline">{toFaDigits(phone)}</a> تماس بگیرید.</p>
        </form>
      </div>
      {store?.faqs && store.faqs.length > 0 && (
        <div className="mt-8">
          <h2 className="flex items-center gap-2 text-base font-black text-brand-950"><LifeBuoy size={18} className="text-saffron-600" /> سوالات متداول</h2>
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            {store.faqs.map((f, i) => (
              <details key={f.id ?? i} className="group rounded-2xl border border-brand-900/10 bg-white p-4 shadow-sm open:border-saffron-500/50">
                <summary className="cursor-pointer text-[11.5px] font-black leading-6 text-brand-950">{f.question}</summary>
                <p className="mt-2 text-[10.5px] leading-6 text-brand-900/80">{f.answer}</p>
              </details>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/* ========== قوانین ========== */
export function Terms() {
  const sections = [
    { t: '۱) ضمانت اصالت و مهلت تست', d: 'همه‌ی کالاها با ضمانت اصالت و ۷ روز مهلت تست تحویل داده می‌شوند. در این مهلت می‌توانید کالا را بدون قید و شرط مرجوع کنید و پس از تأیید مرجوعی، کل مبلغ (شامل هزینه ارسال) طبق هماهنگی پشتیبانی بازگردانده می‌شود.' },
    { t: '۲) ارسال سفارش‌ها', d: 'ارسال استاندارد فروشگاه یه جا به سراسر کشور در ۵ تا ۷ روز کاری انجام می‌شود. هزینهٔ ارسال در زمان ثبت سفارش، قبل از پرداخت نهایی به شما اعلام می‌شود.' },
    { t: '۳) پرداخت', d: 'پرداخت نقدی هنگام تحویل کالا (کارت‌خوان یا واریز/کارت‌به‌کارت طبق هماهنگی) انجام می‌شود. درگاه پرداخت آنلاین بانکی به‌زودی فعال می‌شود؛ تا آن زمان هیچ مبلغی به‌صورت آنلاین از حساب شما کسر نمی‌گردد.' },
    { t: '۴) بازگشت وجه', d: 'تا ۷ روز پس از تحویل، با تیکت «درخواست مرجوعی» درخواست شما بررسی می‌شود و پس از تأیید، مبلغ طبق روش پرداخت و هماهنگی پشتیبانی بازگردانده می‌شود. کیف پول فروشگاه در حال حاضر برای شارژ یا بازپرداخت فعال نیست.' },
    { t: '۵) حریم خصوصی', d: 'نام، موبایل، ایمیل و نشانی شما فقط برای پردازش سفارش استفاده می‌شود. هیچ داده‌ای به شخص ثالث فروخته نمی‌شود. حذف حساب و داده‌ها با یک تیکت «حذف حساب» انجام می‌شود.' },
    { t: '۶) پرداخت اقساطی', d: 'در حال حاضر پرداخت اقساطی در تسویه‌حساب فعال نیست و اسنپ‌پی، دیجی‌پی یا ترب‌پی به‌عنوان روش پرداخت آنلاین ارائه نمی‌شوند. روش پرداخت فعال، نقدی هنگام تحویل است. برای پرسش دربارهٔ امکان هماهنگی پرداخت پیش از ثبت سفارش می‌توانید با فروشگاه تماس بگیرید؛ این تماس تعهدی نسبت به پذیرش پرداخت اقساطی ایجاد نمی‌کند.' },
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
