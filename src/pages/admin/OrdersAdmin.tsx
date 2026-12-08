import { useMemo, useState } from 'react'
import { ShoppingCart, ChevronDown, Truck, RotateCcw, StickyNote } from 'lucide-react'
import { useApp } from '../../store/AppContext'
import { cx, formatToman, toFaDigits, shamsiTime } from '../../lib/format'
import type { OrderStatus } from '../../types'

const STATUS_OPTS: { value: OrderStatus; label: string }[] = [
  { value: 'pending', label: 'در انتظار پرداخت' }, { value: 'paid', label: 'پرداخت شد' },
  { value: 'processing', label: 'در حال آماده‌سازی' }, { value: 'shipped', label: 'ارسال شد' },
  { value: 'delivered', label: 'تحویل داده شد' }, { value: 'cancelled', label: 'لغو شد' }, { value: 'refunded', label: 'استرداد وجه' },
]

export default function OrdersAdmin() {
  const { orders, updateOrder, refundOrder, toast } = useApp()
  const [filter, setFilter] = useState<OrderStatus | 'all'>('all')
  const [openId, setOpenId] = useState<string | null>(null)
  const [tracking, setTracking] = useState('')
  const [note, setNote] = useState('')

  const filtered = useMemo(() => (filter === 'all' ? orders : orders.filter((o) => o.status === filter)), [orders, filter])
  const counts = useMemo(() => {
    const m = new Map<string, number>()
    orders.forEach((o) => m.set(o.status, (m.get(o.status) ?? 0) + 1))
    return m
  }, [orders])

  return (
    <div className="space-y-3">
      <h1 className="flex items-center gap-2 text-base font-black text-brand-950"><ShoppingCart size={18} className="text-saffron-600" /> مدیریت سفارش‌ها ({toFaDigits(orders.length)})</h1>

      <div className="flex flex-wrap gap-1.5">
        <button onClick={() => setFilter('all')} className={chipCls(filter === 'all')}>همه ({toFaDigits(orders.length)})</button>
        {STATUS_OPTS.map((s) => (
          <button key={s.value} onClick={() => setFilter(s.value)} className={chipCls(filter === s.value)}>{s.label} ({toFaDigits(counts.get(s.value) ?? 0)})</button>
        ))}
      </div>

      <div className="space-y-2">
        {filtered.length === 0 && <div className="rounded-3xl border border-dashed border-brand-900/20 bg-white p-10 text-center text-[11px] text-brand-800/55">سفارشی با این وضعیت نیست.</div>}
        {filtered.map((o) => (
          <div key={o.id} className="overflow-hidden rounded-3xl border border-brand-900/10 bg-white shadow-sm">
            <button onClick={() => { setOpenId(openId === o.id ? null : o.id); setTracking(o.trackingCode); setNote(o.note) }}
              className="flex w-full flex-wrap items-center justify-between gap-2 bg-cream px-4 py-2.5 text-right">
              <span className="text-[11px] font-black" dir="ltr">{o.code}</span>
              <span className="hidden text-[9.5px] text-brand-800/60 sm:inline">{shamsiTime(o.createdAt)}</span>
              <span className="text-[11px] font-black">{formatToman(o.total)}</span>
              <span className="flex items-center gap-2"><span className="rounded-full bg-brand-900 px-2.5 py-0.5 text-[8.5px] font-black text-saffron-300">{STATUS_OPTS.find((s) => s.value === o.status)?.label}</span><ChevronDown size={15} className={cx('transition', openId === o.id && 'rotate-180')} /></span>
            </button>
            {openId === o.id && (
              <div className="grid gap-3 p-4 md:grid-cols-2">
                <div className="text-[10.5px] leading-6">
                  <p className="font-black text-brand-950">اقلام سفارش:</p>
                  <ul className="mt-1 space-y-0.5">{o.items.map((it, i) => <li key={i} className="flex justify-between gap-2"><span>{it.title} × {toFaDigits(it.qty)}</span><span className="font-bold">{formatToman(it.unitPrice * it.qty)}</span></li>)}</ul>
                  <p className="mt-2"><b>نشانی:</b> {o.addressLine}</p>
                  <p><b>پرداخت:</b> {o.paymentMethod}{o.installment ? ' (اقساطی)' : ''}</p>
                  <p><b>ارسال:</b> {o.shippingMethod}</p>
                </div>
                <div className="space-y-2">
                  <label className="block text-[9.5px] font-black text-brand-800/70">تغییر وضعیت
                    <select value={o.status} onChange={(e) => updateOrder(o.id, { status: e.target.value as OrderStatus })} className="mt-0.5 h-10 w-full rounded-xl border border-brand-900/15 bg-cream px-2 text-[11px] outline-none focus:border-saffron-500">
                      {STATUS_OPTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                    </select>
                  </label>
                  <label className="block text-[9.5px] font-black text-brand-800/70"><Truck size={11} className="inline" /> کد رهگیری پستی
                    <div className="mt-0.5 flex gap-1.5">
                      <input dir="ltr" value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="مثلاً 19033441027" className="h-10 min-w-0 flex-1 rounded-xl border border-brand-900/15 bg-cream px-3 text-left font-mono text-[11px] outline-none focus:border-saffron-500" />
                      <button onClick={() => { updateOrder(o.id, { trackingCode: tracking.trim() }); }} className="rounded-xl bg-brand-900 px-3 text-[10px] font-black text-saffron-300">ثبت</button>
                    </div>
                  </label>
                  <label className="block text-[9.5px] font-black text-brand-800/70"><StickyNote size={11} className="inline" /> یادداشت داخلی
                    <div className="mt-0.5 flex gap-1.5">
                      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="فقط برای تیم داخلی…" className="h-10 min-w-0 flex-1 rounded-xl border border-brand-900/15 bg-cream px-3 text-[11px] outline-none focus:border-saffron-500" />
                      <button onClick={() => updateOrder(o.id, { note: note.trim() })} className="rounded-xl border border-brand-900/15 px-3 text-[10px] font-bold">ذخیره</button>
                    </div>
                  </label>
                  {(o.status === 'paid' || o.status === 'processing' || o.status === 'shipped') && (
                    <button onClick={() => { if (window.confirm('مبلغ کامل به کیف پول مشتری برگردانده شود؟')) refundOrder(o.id) }}
                      className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-red-200 bg-red-50 py-2.5 text-[10.5px] font-black text-red-700 hover:bg-red-100"><RotateCcw size={14} /> استرداد وجه (برگشت به کیف پول مشتری)</button>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

const chipCls = (active: boolean) => cx('rounded-full border px-3 py-1.5 text-[9.5px] font-black transition', active ? 'border-brand-900 bg-brand-900 text-saffron-300' : 'border-brand-900/15 bg-white text-brand-900 hover:bg-brand-50')
