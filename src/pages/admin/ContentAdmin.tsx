import { FileText, Save } from 'lucide-react'
import { useApp } from '../../store/AppContext'
import { toFaDigits } from '../../lib/format'

export default function ContentAdmin() {
  const { content, updateContent } = useApp()
  const set = (patch: Partial<typeof content>) => updateContent(patch)

  return (
    <form onSubmit={(e) => { e.preventDefault() }} className="max-w-3xl space-y-4">
      <h1 className="flex items-center gap-2 text-base font-black text-brand-950"><FileText size={18} className="text-saffron-600" /> محتوای سایت و سئو</h1>

      <fieldset className="rounded-3xl border border-brand-900/10 bg-white p-5 shadow-sm">
        <legend className="px-2 text-[11px] font-black text-brand-800/70">بنرها و هیرو</legend>
        <label className="block text-[9.5px] font-bold text-brand-800/65">نوار بالای سایت<input value={content.bannerTop} onChange={(e) => set({ bannerTop: e.target.value })} className={fCls + ' mt-0.5'} /></label>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <label className="text-[9.5px] font-bold text-brand-800/65">تیتر اصلی هیرو<input value={content.heroTitle} onChange={(e) => set({ heroTitle: e.target.value })} className={fCls + ' mt-0.5'} /></label>
          <label className="text-[9.5px] font-bold text-brand-800/65">متن دکمه هیرو<input value={content.heroCta} onChange={(e) => set({ heroCta: e.target.value })} className={fCls + ' mt-0.5'} /></label>
        </div>
        <label className="mt-2 block text-[9.5px] font-bold text-brand-800/65">زیرنویس هیرو<input value={content.heroSubtitle} onChange={(e) => set({ heroSubtitle: e.target.value })} className={fCls + ' mt-0.5'} /></label>
        <label className="mt-2 block text-[9.5px] font-bold text-brand-800/65">حداقل مبلغ سبد برای ارسال رایگان (تومان)<input type="number" dir="ltr" min={0} step={50000} value={content.freeShippingMin} onChange={(e) => set({ freeShippingMin: Number(e.target.value) })} className={fCls + ' mt-0.5 text-left font-mono'} /></label>
      </fieldset>

      <fieldset className="rounded-3xl border border-brand-900/10 bg-white p-5 shadow-sm">
        <legend className="px-2 text-[11px] font-black text-brand-800/70">صفحه «درباره ما» و تماس</legend>
        <label className="block text-[9.5px] font-bold text-brand-800/65">متن درباره ما<textarea rows={3} value={content.aboutText} onChange={(e) => set({ aboutText: e.target.value })} className="mt-0.5 w-full rounded-2xl border border-brand-900/15 bg-cream p-3 text-[11px] leading-6 outline-none focus:border-saffron-500" /></label>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          <label className="text-[9.5px] font-bold text-brand-800/65">تلفن<input dir="ltr" value={content.contactPhone} onChange={(e) => set({ contactPhone: e.target.value })} className={fCls + ' mt-0.5 text-left'} /></label>
          <label className="text-[9.5px] font-bold text-brand-800/65">ایمیل<input dir="ltr" value={content.contactEmail} onChange={(e) => set({ contactEmail: e.target.value })} className={fCls + ' mt-0.5 text-left'} /></label>
          <label className="text-[9.5px] font-bold text-brand-800/65">نشانی<input value={content.contactAddress} onChange={(e) => set({ contactAddress: e.target.value })} className={fCls + ' mt-0.5'} /></label>
        </div>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          <label className="text-[9.5px] font-bold text-brand-800/65">اینستاگرام<input dir="ltr" value={content.socials.instagram} onChange={(e) => set({ socials: { ...content.socials, instagram: e.target.value } })} className={fCls + ' mt-0.5 text-left'} /></label>
          <label className="text-[9.5px] font-bold text-brand-800/65">تلگرام<input dir="ltr" value={content.socials.telegram} onChange={(e) => set({ socials: { ...content.socials, telegram: e.target.value } })} className={fCls + ' mt-0.5 text-left'} /></label>
          <label className="text-[9.5px] font-bold text-brand-800/65">لینکدین<input dir="ltr" value={content.socials.linkedin} onChange={(e) => set({ socials: { ...content.socials, linkedin: e.target.value } })} className={fCls + ' mt-0.5 text-left'} /></label>
        </div>
      </fieldset>

      <fieldset className="rounded-3xl border border-brand-900/10 bg-white p-5 shadow-sm">
        <legend className="px-2 text-[11px] font-black text-brand-800/70">SEO (گوگل)</legend>
        <label className="block text-[9.5px] font-bold text-brand-800/65">عنوان صفحه (title)<input value={content.seoTitle} onChange={(e) => set({ seoTitle: e.target.value })} className={fCls + ' mt-0.5'} /></label>
        <label className="mt-2 block text-[9.5px] font-bold text-brand-800/65">توضیحات متا (description)<textarea rows={2} value={content.seoDesc} onChange={(e) => set({ seoDesc: e.target.value })} className="mt-0.5 w-full rounded-2xl border border-brand-900/15 bg-cream p-3 text-[11px] leading-6 outline-none focus:border-saffron-500" /></label>
      </fieldset>

      <p className="flex items-center gap-1.5 text-[9.5px] text-brand-800/55"><Save size={12} /> هر تغییری همین‌جا خودکار ذخیره و (اگر «کامیت خودکار» در تب گیت‌هاب فعال باشد) یک کامیت هم ثبت می‌شود. ارسال رایگان از {toFaDigits(content.freeShippingMin.toLocaleString('fa-IR'))} تومان اعمال می‌شود.</p>
    </form>
  )
}

const fCls = 'h-10 w-full rounded-xl border border-brand-900/15 bg-cream px-3 text-[11px] outline-none focus:border-saffron-500'
