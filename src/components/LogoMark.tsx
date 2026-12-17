export default function LogoMark({ size = 44, className = '' }: { size?: number; className?: string }) {
  // لوگوی برند به‌صورت SVG درون‌خطی — هرگز به فایل استاتیک وابسته نیست
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="یه‌جا" className={className} xmlns="http://www.w3.org/2000/svg">
      <rect width="100" height="100" rx="22" fill="#0e2723" />
      <path d="M18 58c0-8 6-14 14-14h4l6-12c2-4 6-6 10-6h10c4 0 8 2 10 6l6 12h4c8 0 14 6 14 14v6c0 4-3 7-7 7H25c-4 0-7-3-7-7v-6z" fill="#f5a623" />
      <circle cx="50" cy="57" r="10.5" fill="#0e2723" />
      <path d="M45.5 57l3.2 3.2 6-6.4" stroke="#3d9c8c" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
