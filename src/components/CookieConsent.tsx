import { useState } from 'react'
import { Cookie, ShieldCheck } from 'lucide-react'
import { useStoreInfo } from '../lib/useStoreInfo'
import { grantConsent, denyConsent, shouldShowConsent } from '../lib/analytics'

/**
 * بنر رضایت کوکی — فقط وقتی لااقل یک ابزار تحلیل در تنظیمات ثبت شده باشد
 * و «نیاز به رضایت» روشن باشد نمایش داده می‌شود. تا انتخاب کاربر ثبت نشود
 * هیچ تگ/پیکسلی لود نمی‌شود.
 */
export default function CookieConsent() {
  const info = useStoreInfo()
  const [decided, setDecided] = useState(false)
  const a = info?.analytics
  if (decided || !shouldShowConsent(a)) return null

  const accept = () => { grantConsent(); setDecided(true) }
  const decline = () => { denyConsent(); setDecided(true) }

  return (
    <div role="dialog" aria-live="polite" aria-label="رضایت به کوکی‌ها"
      className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-lg rounded-2xl border border-white/10 bg-brand-950/95 p-3 shadow-2xl backdrop-blur">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-saffron-400/20 text-saffron-300"><Cookie size={20} /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-black text-cream">ما برای بهبود فروشگاه از کوکی و ابزارهای تحلیل استفاده می‌کنیم</p>
          <p className="mt-0.5 text-[9.5px] leading-5 text-cream/70">با «موافقم» اجازه می‌دهید آمار بازدید و سبد خرید به‌صورت ناشناس برای تحلیل تجربهٔ خرید ثبت شود. اطلاعات پرداخت هرگز ثبت نمی‌شود.</p>
          <div className="mt-2 flex items-center gap-2">
            <button onClick={accept} className="h-9 rounded-xl bg-saffron-400 px-4 text-[10.5px] font-black text-brand-950 hover:bg-saffron-300">موافقم</button>
            <button onClick={decline} className="h-9 rounded-xl border border-white/15 px-4 text-[10px] font-bold text-cream/80 hover:bg-white/10">فعلاً نه</button>
            <span className="flex items-center gap-1 text-[8px] text-cream/40"><ShieldCheck size={11} /> بدون ثبت دادهٔ شخصی</span>
          </div>
        </div>
      </div>
    </div>
  )
}
