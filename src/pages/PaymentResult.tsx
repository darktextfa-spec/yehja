import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, AlertTriangle, Clock3, PackageCheck } from 'lucide-react'

// نتیجهٔ بازگشت از درگاه: این صفحه فقط نتیجهٔ فرایند سمت سرور را نمایش می‌دهد؛
// وضعیت نهایی پرداخت همیشه از سرور (تأیید سروربه‌سرور) می‌آید، نه از پارامترهای URL.
export default function PaymentResult() {
  const [params] = useSearchParams()
  const result = params.get('result') ?? 'pending'
  const provider = params.get('provider') ?? ''

  const view =
    result === 'success'
      ? {
          icon: <CheckCircle2 size={44} className="text-emerald-600" />,
          title: 'پرداخت با موفقیت انجام شد',
          body: 'پرداخت شما سمت سرور تأیید و سفارش نهایی شد. سفارش در بخش سفارش‌های حساب شما قابل مشاهده است.',
        }
      : result === 'failed'
        ? {
            icon: <AlertTriangle size={44} className="text-red-500" />,
            title: 'پرداخت ناموفق بود یا لغو شد',
            body: 'سفارش پرداخت‌شده تلقی نشده است. می‌توانید دوباره تلاش کنید یا پرداخت درب محل را انتخاب کنید؛ در صورت مشاهدهٔ کسر مبلغ، وضعیت سفارش را در حساب کاربری بررسی و با پشتیبانی در میان بگذارید.',
          }
        : {
            icon: <Clock3 size={44} className="text-amber-600" />,
            title: 'نتیجهٔ پرداخت در حال بررسی است',
            body: 'تأیید نهایی پرداخت هنوز ثبت نشده است؛ سفارش پرداخت‌شده تلقی نمی‌شود تا نتیجهٔ سرور مشخص شود. لطفاً چند دقیقه دیگر وضعیت سفارش را در حساب کاربری بررسی کنید و پرداخت تکراری انجام ندهید.',
          }

  return (
    <div className="mx-auto max-w-xl px-3 py-14 text-center">
      <div className="rounded-3xl border border-brand-900/10 bg-white p-8 shadow-card">
        <div className="flex justify-center">{view.icon}</div>
        <h1 className="mt-4 text-[18px] font-black text-brand-950">{view.title}</h1>
        {provider && <p className="mt-1 text-[11px] text-brand-800/60">درگاه: {provider}</p>}
        <p className="mt-3 text-[12px] leading-7 text-brand-800/75">{view.body}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link to="/account?tab=orders" className="flex h-11 items-center gap-2 rounded-2xl bg-brand-950 px-5 text-[12px] font-black text-saffron-300">
            <PackageCheck size={16} /> مشاهدهٔ سفارش‌ها
          </Link>
          <Link to="/" className="flex h-11 items-center rounded-2xl border border-brand-900/15 px-5 text-[12px] font-black">
            بازگشت به فروشگاه
          </Link>
        </div>
      </div>
    </div>
  )
}
