import { useState, type ReactNode } from 'react'
import { ShieldCheck, Truck, RotateCcw, Lock, Camera, Send as TelegramIcon, Briefcase } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useApp } from '../store/AppContext'
import { useStoreInfo } from '../lib/useStoreInfo'
import { toFaDigits } from '../lib/format'
import LogoMark from './LogoMark'

export default function Footer() {
  const { content } = useApp()
  const store = useStoreInfo()
  const phone = store?.supportMobile ?? content.contactPhone
  const email = store?.email ?? content.contactEmail
  const address = store?.address ?? content.contactAddress
  // لینک‌دهی روابط اجتماعی از همان هندل‌های ثبت‌شده در تنظیمات (نه آدرس‌سازی جدید)
  const social = (raw: string) => {
    const v = raw.trim()
    if (!v) return null
    if (/^https?:\/\//i.test(v)) return v
    if (v.startsWith('t.me/')) return 'https://' + v
    if (v.startsWith('@')) return 'https://instagram.com/' + v.slice(1)
    return 'https://www.linkedin.com/company/' + v
  }
  const socials: { label: string; href: string; icon: ReactNode }[] = [
    content.socials.instagram && { label: 'اینستاگرام', href: social(content.socials.instagram)!, icon: <Camera size={16} /> },
    content.socials.telegram && { label: 'تلگرام', href: social(content.socials.telegram)!, icon: <TelegramIcon size={16} /> },
    content.socials.linkedin && { label: 'لینکدین', href: social(content.socials.linkedin)!, icon: <Briefcase size={16} /> },
  ].filter(Boolean) as { label: string; href: string; icon: ReactNode }[]
  return (
    <footer className="mt-14 bg-brand-950 text-cream/85">
      {/* نوار اعتماد */}
      <div className="border-b border-white/10">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-3 px-4 py-5 text-center sm:grid-cols-4">
          {[
            { icon: <ShieldCheck size={22} className="text-saffron-400" />, t: 'ضمانت اصالت کالا', s: '۷ روز مهلت تست' },
            { icon: <Truck size={22} className="text-saffron-400" />, t: 'ارسال سراسری', s: '۵ تا ۷ روز کاری به سراسر کشور' },
            { icon: <RotateCcw size={22} className="text-saffron-400" />, t: 'بازگشت وجه', s: 'تا ۷ روز پس از تحویل' },
            { icon: <Lock size={22} className="text-saffron-400" />, t: 'پرداخت امن', s: 'نقدی هنگام تحویل + اقساطی بدون ضامن' },
          ].map((x, i) => (
            <div key={i} className="flex flex-col items-center gap-1.5">{x.icon}<p className="text-[11px] font-bold text-cream">{x.t}</p><p className="text-[9.5px] text-cream/55">{x.s}</p></div>
          ))}
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 md:grid-cols-4">
        <div>
          <div className="flex items-center gap-2"><span className="inline-flex rounded-2xl bg-white/95 p-1"><LogoMark size={40} /></span><span className="text-2xl font-black text-cream">یه<span className="text-saffron-400">جا</span></span></div>
          <p className="mt-2 text-[11.5px] leading-6 text-cream/70">{content.aboutText.slice(0, 130)}…</p>
          <div className="mt-3 flex gap-2 text-[11px]" dir="ltr">
            {socials.map((s, i) => (
              <a key={i} href={s.href} target="_blank" rel="noreferrer" aria-label={s.label} title={s.label}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-cream/75 transition hover:border-saffron-400/50 hover:text-saffron-300">{s.icon}</a>
            ))}
          </div>
        </div>
        <nav aria-label="دسترسی سریع">
          <p className="mb-2 text-[11px] font-black uppercase tracking-wider text-saffron-400">دسترسی سریع</p>
          {[['/', 'خانه'], ['/shop', 'فروشگاه'], ['/shop?onsale=1', 'حراج و تخفیف‌ها'], ['/account', 'حساب من'], ['/contact', 'تماس با ما']].map(([to, label]) => (
            <Link key={to} to={to} className="block py-1 text-[12px] text-cream/75 hover:text-saffron-300">{label}</Link>
          ))}
        </nav>
        <nav aria-label="راهنما">
          <p className="mb-2 text-[11px] font-black uppercase tracking-wider text-saffron-400">راهنما</p>
          {[['/about', 'درباره یه جا'], ['/terms', 'قوانین و مقررات'], ['/contact', 'سوالات متداول و پشتیبانی'], ['/account?tab=orders', 'رهگیری سفارش'], ['/account?tab=tickets', 'ثبت تیکت پشتیبانی']].map(([to, label]) => (
            <Link key={to} to={to} className="block py-1 text-[12px] text-cream/75 hover:text-saffron-300">{label}</Link>
          ))}
        </nav>
        <div>
          <p className="mb-2 text-[11px] font-black uppercase tracking-wider text-saffron-400">نمادها و مجوزها</p>
          <div className="flex gap-2">
            <EnamadSeal />
            <div className="flex h-20 w-20 flex-col items-center justify-center rounded-2xl border border-saffron-400/40 bg-white/5 text-center"><Lock size={22} className="text-saffron-400" /><span className="mt-1 text-[8px] leading-3 text-cream/80">درگاه پرداخت<br />امن بانکی</span></div>
            <div className="flex h-20 w-20 flex-col items-center justify-center rounded-2xl border border-saffron-400/40 bg-white/5 text-center"><Truck size={22} className="text-saffron-400" /><span className="mt-1 text-[8px] leading-3 text-cream/80">ارسال<br />سراسری</span></div>
          </div>
          <p className="mt-3 text-[10.5px] leading-5 text-cream/55">{address}</p>
          <a href={`tel:${phone}`} dir="ltr" className="block text-[10.5px] text-cream/65 hover:text-saffron-300">{toFaDigits(phone)}{store?.phone ? ' — ' + toFaDigits(store.phone) : ''}</a>
          <a href={`mailto:${email}`} dir="ltr" className="mt-0.5 block text-[10.5px] text-cream/65 hover:text-saffron-300">{email}</a>
        </div>
      </div>
      <div className="border-t border-white/10 py-3 text-center text-[10px] text-cream/50">© {toFaDigits('1404')} — فروشگاه اینترنتی «یه جا» | تمام حقوق محفوظ است.</div>
    </footer>
  )
}

/** ای‌نماد: اگر تصویر سرور enamad (معمولاً خارج از ایران باز نمی‌شود) لود نشد، جعبهٔ سفید نده — نشان محلی با لینک به صفحهٔ رسمی تأیید اعتبار */
function EnamadSeal() {
  const [failed, setFailed] = useState(false)
  const href = 'https://trustseal.enamad.ir/?id=9203084&Code=e8BNQWoJnn7rK4o1XIqq6DArejh7ZWqe'
  if (failed) {
    return (
      <a referrerPolicy="origin" target="_blank" rel="noreferrer" href={href}
         className="flex h-20 w-20 flex-col items-center justify-center gap-0.5 rounded-2xl border border-saffron-400/40 bg-saffron-400/10 text-center transition hover:border-saffron-400/70"
         aria-label="نماد اعتماد الکترونیکی — تأیید اعتبار در enamad.ir">
        <ShieldCheck size={22} className="text-saffron-400" />
        <span className="text-[10px] font-black leading-4 text-cream/90">ای‌نماد</span>
        <span className="text-[7px] leading-3 text-cream/60">نماد اعتماد<br />الکترونیکی</span>
      </a>
    )
  }
  return (
    <a referrerPolicy="origin" target="_blank" rel="noreferrer" href={href}
       className="flex h-20 w-20 items-center justify-center rounded-2xl border border-saffron-400/40 bg-white/5 transition hover:border-saffron-400/70"
       aria-label="نماد اعتماد الکترونیکی">
      <img referrerPolicy="origin" src="https://trustseal.enamad.ir/logo.aspx?id=9203084&Code=e8BNQWoJnn7rK4o1XIqq6DArejh7ZWqe"
           alt="نماد اعتماد الکترونیکی" width="80" height="80" loading="lazy"
           onError={() => setFailed(true)}
           className="h-[72px] w-[72px] object-contain" />
    </a>
  )
}
