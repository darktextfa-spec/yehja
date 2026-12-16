import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Banknote, ShoppingCart, TriangleAlert, Clock, Package, RefreshCw, ShieldAlert } from 'lucide-react'
import { adminApi, type RemoteOrder, type RemoteProduct, type RemoteStats } from '../../lib/adminApi'
import { cx, formatToman, toFaDigits, shamsi } from '../../lib/format'

const STATUS_FA: Record<string, string> = {
  pending: 'در انتظار پرداخت', paid: 'پرداخت شد', processing: 'آماده‌سازی', shipped: 'ارسال شد',
  delivered: 'تحویل شد', cancelled: 'لغو', refunded: 'استرداد',
}

export default function Dashboard() {
  const [stats, setStats] = useState<RemoteStats | null>(null)
  const [orders, setOrders] = useState<RemoteOrder[]>([])
  const [lowStock, setLowStock] = useState<RemoteProduct[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')

  const load = useCallback(() => {
    setState('loading'); setError('')
    Promise.all([adminApi.stats(), adminApi.orders(), adminApi.products()])
      .then(([s, o, p]) => {
        setStats(s)
        setOrders(o.orders)
        setLowStock(p.products.filter((x) => x.stock <= 6).slice(0, 8))
        setState('ready')
      })
      .catch((e: Error) => { setError(e.message); setState('error') })
  }, [])

  useEffect(() => { load() }, [load])

  const validOrders = useMemo(() => orders.filter((o) => o.status !== 'cancelled' && o.status !== 'refunded'), [orders])

  // چارت میله‌ای ۱۴ روز اخیر (بر اساس تا ۱۰۰ سفارش اخیر دیتابیس)
  const chart = useMemo(() => {
    const days: { label: string; total: number }[] = []
    for (let i = 13; i >= 0; i--) {
      const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i)
      const next = d.getTime() + 86400000
      const total = validOrders.filter((o) => {
        const t = Date.parse(o.created_at)
        return t >= d.getTime() && t < next
      }).reduce((s, o) => s + Number(o.total_amount ?? 0), 0)
      days.push({ label: new Intl.DateTimeFormat('fa-IR', { day: 'numeric', month: 'short' }).format(d), total })
    }
    return days
  }, [validOrders])
  const maxVal = Math.max(...chart.map((d) => d.total), 1)

  if (state === 'error') {
    return (
      <div className="space-y-4">
        <h1 className="text-base font-black text-brand-950">داشبورد <span className="text-saffron-600">یه جا</span></h1>
        <div className="flex items-start gap-3 rounded-3xl border border-amber-300 bg-amber-50 p-6 text-[11px] leading-7 text-amber-900">
          <ShieldAlert size={22} className="mt-1 shrink-0" />
          <div>
            <b>این داشبورد فقط با ورود پیامکی مدیر باز می‌شود.</b><br />
            {error}<br />
            <span className="text-[10px]">از طریق «ورود → ورود با کد پیامک» با شماره‌ی مدیر وارد شوید؛ سپس همین صفحه را رفرش کنید. هیچ عددی جعلی نمایش داده نمی‌شود — همه‌چیز از دیتابیس Supabase خوانده می‌شود.</span>
          </div>
        </div>
      </div>
    )
  }

  const kpis = [
    { icon: <ShoppingCart size={20} />, label: `کل سفارش‌ها (DB)`, value: stats ? toFaDigits(stats.orders) : '…', tone: 'from-brand-600 to-brand-800' },
    { icon: <Banknote size={20} />, label: 'مجموع مبالغ ثبت‌شده', value: stats ? formatToman(stats.revenue) : '…', tone: 'from-emerald-500 to-emerald-700' },
    { icon: <Clock size={20} />, label: 'سفارش‌های در انتظار', value: stats ? toFaDigits(stats.pending) : '…', tone: 'from-amber-500 to-amber-700' },
    { icon: <Package size={20} />, label: 'محصولات دیتابیس', value: stats ? toFaDigits(stats.products) : '…', tone: 'from-violet-500 to-violet-700' },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-base font-black text-brand-950">داشبورد <span className="text-saffron-600">یه جا</span> — نمای واقعی از دیتابیس</h1>
        <button onClick={load} className="flex h-9 items-center gap-1.5 rounded-xl border border-brand-900/15 bg-white px-3 text-[10px] font-black text-brand-900 hover:bg-cream"><RefreshCw size={13} /> رفرش</button>
      </div>

      {/* KPIها */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {kpis.map((k, i) => (
          <div key={i} className={cx('rounded-3xl bg-gradient-to-br p-4 text-white shadow-card', k.tone)}>
            <span className="inline-flex rounded-2xl bg-white/15 p-2">{k.icon}</span>
            <p className="mt-2 text-[9px] font-bold uppercase tracking-wider text-white/80">{k.label}</p>
            <p className="mt-0.5 text-sm font-black leading-6 sm:text-base">{state === 'loading' ? '…' : k.value}</p>
          </div>
        ))}
      </div>
      <p className="text-[9px] text-brand-800/50">سفارش‌های ثبت‌شده در دیتابیس وضعیت «در انتظار پرداخت» دارند تا گیت‌وی پرداخت واقعی (مرحله ۶) متصل شود. مجموع مبالغ شامل سبدهای ثبت‌شده است.</p>

      <div className="grid gap-4 xl:grid-cols-3">
        {/* ===== چارت فروش ۱۴ روز اخیر ===== */}
        <div className="rounded-3xl border border-brand-900/10 bg-white p-5 shadow-sm xl:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-[12px] font-black text-brand-950">فروش ۱۴ روز اخیر (تومان)</h2>
            <span className="text-[9px] font-bold text-brand-800/50">بر اساس تا ۱۰۰ سفارش اخیر دیتابیس</span>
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
            {lowStock.length === 0 && <li className="py-4 text-center text-[10.5px] text-emerald-700">✓ در بین ۲۰۰ محصول اخیر دیتابیس، کالای کم‌موجودی نیست.</li>}
            {lowStock.map((p) => (
              <li key={p.id} className="flex items-center gap-2 py-2">
                <span className="min-w-0 flex-1"><span className="line-clamp-1 text-[10.5px] font-bold">{p.title}</span><span className={cx('text-[9px]', p.stock === 0 ? 'text-red-600' : 'text-amber-700')}>{p.stock === 0 ? 'ناموجود' : `فقط ${toFaDigits(p.stock)} عدد باقی مانده`}</span></span>
                <Link to="/admin?tab=products" className="rounded-xl bg-amber-100 px-2 py-1 text-[9px] font-black text-amber-800 hover:bg-amber-200">شارژ موجودی</Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* ===== آخرین سفارش‌ها ===== */}
      <div className="overflow-hidden rounded-3xl border border-brand-900/10 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-brand-900/10 bg-cream px-5 py-3">
          <h2 className="text-[12px] font-black text-brand-950">آخرین سفارش‌های دیتابیس</h2>
          <Link to="/admin?tab=orders" className="text-[10px] font-bold text-brand-800 hover:underline">همه سفارش‌ها ←</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-right text-[10.5px]">
            <thead className="text-[9px] uppercase text-brand-800/55"><tr><th className="px-4 py-2">شماره سفارش</th><th className="px-4 py-2">تاریخ</th><th className="px-4 py-2">مبلغ</th><th className="px-4 py-2">وضعیت</th></tr></thead>
            <tbody className="divide-y divide-brand-900/5">
              {orders.slice(0, 6).map((o) => (
                <tr key={o.id} className="hover:bg-brand-50/50"><td className="px-4 py-2 font-mono font-bold" dir="ltr">{o.order_number}</td><td className="px-4 py-2">{shamsi(Date.parse(o.created_at))}</td><td className="px-4 py-2 font-bold">{formatToman(o.total_amount)}</td><td className="px-4 py-2"><span className="rounded-full bg-brand-100 px-2 py-0.5 text-[8.5px] font-black text-brand-800">{STATUS_FA[o.status] ?? o.status}</span></td></tr>
              ))}
              {orders.length === 0 && state === 'ready' && <tr><td colSpan={4} className="p-6 text-center text-[10.5px] text-brand-800/55">هنوز سفارشی در دیتابیس ثبت نشده است.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
