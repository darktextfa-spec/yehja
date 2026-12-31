import { ArrowLeftRight, RotateCcw } from 'lucide-react'
import { useApp } from '../../store/AppContext'
import { cx, formatToman, toFaDigits, shamsiTime } from '../../lib/format'

export default function TransactionsAdmin() {
  const { txns, orders, refundOrder, toast } = useApp()
  const totalSuccess = txns.filter((t) => t.status === 'success').reduce((s, t) => s + t.amount, 0)

  return (
    <div className="space-y-3">
      <h1 className="flex items-center gap-2 text-base font-black text-brand-950"><ArrowLeftRight size={18} className="text-saffron-600" /> تراکنش‌های پرداخت</h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[{ l: 'مجموع تراکنش‌های موفق', v: formatToman(totalSuccess) }, { l: 'تعداد کل تراکنش‌ها', v: toFaDigits(txns.length) }, { l: 'در انتظار (pending)', v: toFaDigits(txns.filter((t) => t.status === 'pending').length) }, { l: 'بازگشت‌خورده (refunded)', v: toFaDigits(txns.filter((t) => t.status === 'refunded').length) }].map((s, i) => (
          <div key={i} className="rounded-3xl border border-brand-900/10 bg-white p-4 text-center shadow-sm"><p className="text-sm font-black text-brand-950">{s.v}</p><p className="mt-1 text-[8.5px] font-bold text-brand-800/60">{s.l}</p></div>
        ))}
      </div>
      <div className="overflow-x-auto rounded-3xl border border-brand-900/10 bg-white shadow-sm">
        <table className="w-full min-w-[640px] text-right text-[10.5px]">
          <thead className="bg-cream text-[9px] uppercase text-brand-800/55"><tr><th className="px-4 py-2.5">شناسه تراکنش</th><th className="px-4 py-2.5">سفارش</th><th className="px-4 py-2.5">درگاه</th><th className="px-4 py-2.5">تاریخ</th><th className="px-4 py-2.5">مبلغ</th><th className="px-4 py-2.5">وضعیت</th><th className="px-4 py-2.5"></th></tr></thead>
          <tbody className="divide-y divide-brand-900/5">
            {txns.map((t) => {
              const order = orders.find((o) => o.id === t.orderId)
              return (
                <tr key={t.id} className="hover:bg-brand-50/40">
                  <td className="px-4 py-2.5 font-mono text-[9.5px]" dir="ltr">{t.refId}</td>
                  <td className="px-4 py-2.5 font-mono text-[9.5px]" dir="ltr">{t.orderCode}</td>
                  <td className="px-4 py-2.5">{t.gateway}</td>
                  <td className="px-4 py-2.5">{shamsiTime(t.createdAt)}</td>
                  <td className="px-4 py-2.5 font-bold">{formatToman(t.amount)}</td>
                  <td className="px-4 py-2.5"><span className={cx('rounded-full px-2 py-0.5 text-[8.5px] font-black', t.status === 'success' ? 'bg-emerald-100 text-emerald-800' : t.status === 'refunded' ? 'bg-rose-100 text-rose-800' : t.status === 'pending' ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-700')}>{t.status === 'success' ? 'موفق' : t.status === 'refunded' ? 'استرداد شد' : t.status === 'pending' ? 'در انتظار' : 'ناموفق'}</span></td>
                  <td className="px-4 py-2.5">{t.status === 'success' && order && (<button onClick={() => { if (window.confirm('این تراکنش استرداد شود؟ مبلغ به کیف پول مشتری برمی‌گردد.')) refundOrder(order.id) }} className="flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-2.5 py-1.5 text-[9px] font-bold text-red-700 hover:bg-red-100"><RotateCcw size={12} /> استرداد</button>)}</td>
                </tr>
              )
            })}
            {txns.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-[11px] text-brand-800/55">تراکنشی ثبت نشده است.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="text-[9px] text-brand-800/50">در درگاه واقعی، وضعیت تراکنش از طریق callback سمت سرور و «تأیید نهایی» (verify) از بانک درج می‌شود؛ این جدول همان جایی است که تطبیق (reconciliation) روزانه انجام می‌دهید.</p>
    </div>
  )
}
