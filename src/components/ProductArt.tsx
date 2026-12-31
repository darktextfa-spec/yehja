import { useId, useState } from 'react'

/** تصویرسازی SVG محصولات — بدون وابستگی به شبکه، داخل پیش‌نمایش هم نمایش داده می‌شود */
export default function ProductArt({
  model,
  className = '',
  detailed = false,
  imageUrl,
  alt,
}: {
  model: 'watch' | 'backpack'
  className?: string
  detailed?: boolean
  imageUrl?: string
  alt?: string
}) {
  const uid = useId().replace(/:/g, '')
  const [imgFailed, setImgFailed] = useState(false)
  // اگر فایل تصویر در سرور نباشد (/images/products/*.png هنوز آپلود نشده)، به تصویرسازی SVG برمی‌گردیم
  if (imageUrl && !imgFailed) {
    return <img src={imageUrl} alt={alt ?? (model === 'watch' ? 'ساعت هوشمند یه جا' : 'کیف/کوله یه جا')} className={className + ' object-contain'} loading="lazy" decoding="async" onError={() => setImgFailed(true)} />
  }
  if (model === 'watch') {
    return (
      <svg viewBox="0 0 320 320" className={className} role="img" aria-label="ساعت هوشمند نگین X9">
        <defs>
          <linearGradient id={`case-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#3f4c5a" /><stop offset=".45" stopColor="#141b22" /><stop offset="1" stopColor="#060b10" />
          </linearGradient>
          <linearGradient id={`strap-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#1d5b52" /><stop offset="1" stopColor="#123f3a" />
          </linearGradient>
          <radialGradient id={`face-${uid}`} cx=".5" cy=".38" r=".75">
            <stop offset="0" stopColor="#1b2b33" /><stop offset="1" stopColor="#050a0e" />
          </radialGradient>
        </defs>
        {/* بند بالا و پایین */}
        <path d="M118 8h84l10 96H108l10-96z" fill={`url(#strap-${uid})`} />
        <path d="M108 216h104l10 96h-124l10-96z" fill={`url(#strap-${uid})`} />
        <rect x="118" y="92" width="84" height="10" fill="#0c2721" opacity=".6" />
        <rect x="118" y="218" width="84" height="10" fill="#0c2721" opacity=".6" />
        {/* بدنه */}
        <rect x="76" y="96" width="168" height="128" rx="42" fill={`url(#case-${uid})`} stroke="#5b6b7a" strokeOpacity=".55" strokeWidth="2" />
        {/* دکمه و تاج */}
        <rect x="244" y="140" width="14" height="10" rx="3" fill="#7c8b99" />
        <rect x="244" y="164" width="17" height="22" rx="6" fill="#93a3b1" />
        {/* صفحه */}
        <rect x="94" y="112" width="132" height="96" rx="28" fill={`url(#face-${uid})`} />
        {/* محتوای صفحه */}
        <text x="160" y="158" textAnchor="middle" fill="#f5a623" fontSize="34" fontWeight="800" fontFamily="Readex Pro, Tahoma, system-ui">۲۱:۰۵</text>
        <text x="160" y="184" textAnchor="middle" fill="#8dd3c2" fontSize="12.5" fontWeight="600" fontFamily="Readex Pro, Tahoma, system-ui">سه‌شنبه ۱۸ آذر</text>
        {detailed && <>
          <circle cx="160" cy="126" r="2.6" fill="#ff5f56" />
          <text x="160" y="206" textAnchor="middle" fill="#5cb8a6" fontSize="9" fontFamily="Readex Pro, Tahoma, system-ui">NEGIN X9 · 8,432 steps</text>
        </>}
        {/* انعکاس */}
        <path d="M104 116l46-4-60 84-14-6z" fill="#ffffff" opacity=".06" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 320 320" className={className} role="img" aria-label="کوله لپ‌تاپ اروند">
      <defs>
        <linearGradient id={`body-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#54401f" /><stop offset=".5" stopColor="#33240f" /><stop offset="1" stopColor="#241708" />
        </linearGradient>
        <linearGradient id={`pocket-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6b5432" /><stop offset="1" stopColor="#40301a" />
        </linearGradient>
      </defs>
      {/* دسته بالایی */}
      <path d="M132 44c0-14 12-20 28-20s28 6 28 20" fill="none" stroke="#241708" strokeWidth="12" strokeLinecap="round" />
      {/* بندهای شانه */}
      <path d="M96 120c-16 34-16 96 4 132" fill="none" stroke="#1c130a" strokeWidth="17" strokeLinecap="round" opacity=".85" />
      <path d="M224 120c16 34 16 96-4 132" fill="none" stroke="#1c130a" strokeWidth="17" strokeLinecap="round" opacity=".85" />
      {/* بدنه اصلی */}
      <path d="M84 118c0-42 30-66 76-66s76 24 76 66v150c0 14-10 22-24 22H108c-14 0-24-8-24-22V118z" fill={`url(#body-${uid})`} stroke="#6b5432" strokeOpacity=".5" strokeWidth="2" />
      {/* خط زیپ اصلی */}
      <path d="M84 152h152" stroke="#8a6f45" strokeWidth="4" strokeDasharray="7 5" opacity=".85" />
      {/* جیب جلو */}
      <path d="M112 196h96v52c0 10-8 16-16 16h-64c-8 0-16-6-16-16v-52z" fill={`url(#pocket-${uid})`} stroke="#2c2010" strokeWidth="2" />
      <path d="M112 214h96" stroke="#8a6f45" strokeWidth="3" strokeDasharray="6 5" opacity=".9" />
      {/* پورت USB */}
      <rect x="150" y="236" width="20" height="10" rx="2.5" fill="#101010" stroke="#f5a623" strokeWidth="1.6" />
      {/* لوگو */}
      <circle cx="160" cy="120" r="11" fill="#f5a623" />
      <path d="M155.5 120l3.2 3.2 5.6-6" stroke="#241708" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {detailed && <>
        <text x="160" y="300" textAnchor="middle" fill="#f5a623" fontSize="10" fontWeight="700" fontFamily="Readex Pro, Tahoma, system-ui" opacity=".8">ARVAND · 25L · TSA</text>
      </>}
    </svg>
  )
}
