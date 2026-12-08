import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Banknote, ShoppingCart, Users, TriangleAlert, Star, PackageCheck } from 'lucide-react'
import { useApp } from '../../store/AppContext'
import { cx, formatToman, formatNumberFa, toFaDigits, shamsi } from '../../lib/format'
import type { OrderStatus } from '../../types'
import ProductArt from '../../components/ProductArt'

const STATUS_FA: Record<OrderStatus, string> = {
  pending: 'در انتظار پرداخت', paid: 'پرداخت شد', processing: 'آماده‌سازی', shipped: 'ارسال شد',
  delivered: 'تحویل شد', cancelled: 'لغو', refunded: 'استرداد',
}

export default function Dashboard() {
  const { orders, products, users, txns } = useApp()

  const validOrders = orders.filter((o) => o.status !== 'cancelled' && o.status !== 'refunded')
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const todaySales = validOrders.filter((o) => o.createdAt >= today.getTime()).reduce((s, o) => s + o.total, 0)
  const totalSales = validOrders.reduce((s, o) => s + o.total, 0)
  const avgOrder = validOrders.length ? Math.round(totalSales / validOrders.length) : 0
  const lowStock = products.filter((p) => p.stock <= 6)

  // چارت میله‌ای ۱۴ روز اخیر
  const chart = useMemo(() => {
    const days: { label: string; total: number }[] = []
    for (let i = 13; i >= 0; i--) {
      const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i)
      const next = d.getTime() + 86400000
      const total = validOrders.filter((o) => o.createdAt >= d.getTime() && o.createdAt < next).reduce((s, o) => s + o.total, 0)
      days.push({ label: new Intl.DateTimeFormat('fa-IR', { day: 'numeric', month: 'short' }).format(d), total })
    }
    return days
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders])
  const maxVal = Math.max(...chart.map((d) => d.total), 1)

  const kpis = [
    { icon: <Banknote size={20} />, label: 'فروش امروز', value: formatToman(todaySales), tone: 'from-emerald-500 to-emerald-700' },
    { icon: <ShoppingCart size={20} />, label: `کل فروش (${toFaDigits(validOrders.length)} سفارش)`, value: formatToman(totalSales), tone: 'from-brand-600 to-brand-800' },
    { icon: <PackageCheck size={20} />, label: 'میانگین سبد خرید', value: formatToman(avgOrder), tone: 'from-violet-500 to-violet-700' },
    { icon: <Users size={20} />, label: 'مشتریان ثبت‌شده', value: toFaDigits(users.filter((u) => u.role === 'customer').length), tone: 'from-saffron-500 to-saffron-700' },
  ]

  return (
    <div className="space-y-4">
      <h1 className="text-base font-black text-brand-950">داشبورد <span className="text-saffron-600">یه جا</span> — نمای کلی</h1>

      {/* KPIها */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {kpis.map((k, i) => (
          <div key={i} className={cx('rounded-3xl bg-gradient-to-br p-4 text-white shadow-card', k.tone)}>
            <span className="inline-flex rounded-2xl bg-white/15 p-2">{k.icon}</span>
            <p className="mt-2 text-[9px] font-bold uppercase tracking-wider text-white/80">{k.label}</p>
            <p className="mt-0.5 text-sm font-black leading-6 sm:text-base">{k.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        {/* ===== چارت فروش ۱۴ روز اخیر ===== */}
        <div className="rounded-3xl border border-brand-900/10 bg-white p-5 shadow-sm xl:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-[12px] font-black text-brand-950">فروش ۱۴ روز اخیر (تومان)</h2>
            <span className="text-[9px] font-bold text-brand-800/50">تراکنش‌های موفق: {toFaDigits(txns.filter((t) => t.status === 'success').length)}</span>
          </div>
          <div className="mt-4 flex h-48 items-end gap-1.5" dir="ltr" role="img" aria-label="نمودار میله‌ای فروش ۱۴ روز اخیر">
            {chart.map((d, i) => (
              <div key={i} className="group relative flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="pointer-events-none absolute -top-1 z-10 whitespace-nowrap rounded-lg bg-brand-950 px-2 py-1 text-[9px] font-bold text-saffron-300 opacity-0 transition group-hover:opacity-100">{d.total > 0 ? formatToman(d.total) : 'بدون فروش'}</span>
                <div className="w-full rounded-t-lg bg-gradient-to-t from-brand-700 to-saffron-400 transition-all duration-500 group-hover:opacity-80" style={{ height: `${Math.max((d.total / maxVal) * 100, d.total > 0 ? 6 : 2)}%` }} />
                <span className="text-[8px] font-bold text-brand-800/55">{d.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* ===== هشدار موجودی ===== */}
        <div className="rounded-3xl border border-brand-900/10 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-1.5 text-[12px] font-black text-brand-950"><TriangleAlert size={15} className="text-amber-600" /> هشدار موجودی</h2>
          <ul className="mt-2 divide-y divide-brand-900/5">
            {lowStock.length === 0 && <li className="py-4 text-center text-[10.5px] text-emerald-700">✓ همه‌ی کالاها موجودی کافی دارند.</li>}
            {lowStock.map((p) => (
              <li key={p.id} className="flex items-center gap-2 py-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl p-1" style={{ background: `linear-gradient(140deg, ${p.hue[0]}, ${p.hue[1]})` }}><ProductArt model={p.model} className="h-full w-full" /></span>
                <span className="min-w-0 flex-1"><span className="line-clamp-1 text-[10.5px] font-bold">{p.title}</span><span className="text-[9px] text-red-600">فقط {toFaDigits(p.stock)} عدد باقی مانده</span></span>
                <Link to="/admin?tab=products" className="rounded-xl bg-amber-100 px-2 py-1 text-[9px] font-black text-amber-800 hover:bg-amber-200">شارژ موجودی</Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* ===== آخرین سفارش‌ها ===== */}
      <div className="overflow-hidden rounded-3xl border border-brand-900/10 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-brand-900/10 bg-cream px-5 py-3">
          <h2 className="text-[12px] font-black text-brand-950">آخرین سفارش‌ها</h2>
          <Link to="/admin?tab=orders" className="text-[10px] font-bold text-brand-800 hover:underline">همه سفارش‌ها ←</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-right text-[10.5px]">
            <thead className="text-[9px] uppercase text-brand-800/55"><tr><th className="px-4 py-2">کد سفارش</th><th className="px-4 py-2">تاریخ</th><th className="px-4 py-2">مبلغ</th><th className="px-4 py-2">وضعیت</th></tr></thead>
            <tbody className="divide-y divide-brand-900/5">
              {orders.slice(0, 6).map((o) => (
                <tr key={o.id} className="hover:bg-brand-50/50"><td className="px-4 py-2 font-mono font-bold" dir="ltr">{o.code}</td><td className="px-4 py-2">{shamsi(o.createdAt)}</td><td className="px-4 py-2 font-bold">{formatToman(o.total)}</td><td className="px-4 py-2"><span className="rounded-full bg-brand-100 px-2 py-0.5 text-[8.5px] font-black text-brand-800">{STATUS_FA[o.status]}</span></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ===== محصولات برتر ===== */}
      <div className="rounded-3xl border border-brand-900/10 bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-1.5 text-[12px] font-black text-brand-950"><Star size={15} className="text-saffron-600" /> محصولات پرفروش</h2>
        <ol className="mt-2 grid gap-2 sm:grid-cols-2">
          {[...products].sort((a, b) => b.sales - a.sales).slice(0, 4).map((p, i) => (
            <li key={p.id} className="flex items-center gap-2 rounded-2xl border border-brand-900/8 bg-cream p-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-900 text-[11px] font-black text-saffron-300">{toFaDigits(i + 1)}</span>
              <span className="line-clamp-1 flex-1 text-[10.5px] font-bold">{p.title}</span>
              <span className="text-[9.5px] font-black text-brand-800/70">{formatNumberFa(p.sales)} فروش</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
