import logo192 from '../assets/brand-192.png'

export default function LogoMark({ size = 44, className = '' }: { size?: number; className?: string }) {
  // لوگوی واقعی برند — با Vite در باندل /assets/ بسته‌بندی می‌شود (مسیر اثبات‌شدهٔ سرو)
  return (
    <img
      src={logo192}
      width={size}
      height={size}
      alt="یه‌جا"
      className={className}
      decoding="async"
      style={{ width: size, height: size, objectFit: 'contain' }}
    />
  )
}
