import { useCallback, useEffect, useMemo, useState } from 'react'
import { ShoppingCart, ChevronDown, Truck, StickyNote, RefreshCw, ShieldAlert } from 'lucide-react'
import { adminApi, type RemoteOrder } from '../../lib/adminApi'
import { cx, formatToman, toFaDigits, shamsiTime } from '../../lib/format'

// همهٔ وضعیت‌ها برای نمایش/فیلتر:
const STATUS_OPTS = [
  { value: 'pending', label: 'در انتظار پرداخت' },
  { value: 'paid', label: 'پرداخت شد' },
  { value: 'processing', label: 'در حال آماده‌سازی' },
  { value: 'shipped', label: 'ارسال شد' },
  { value: 'delivered', label: 'تحویل داده شد' },
  { value: 'cancelled', label: 'لغو شد' },
  { value: 'refunded', label: 'استرداد وجه' },
]
// وضعیت‌های «عملیاتی» که از پنل قابل تغییرند — وضعیت مالی (paid/refunded) هرگز از اینجا ثبت نمی‌شود.
const OPERATIONAL_OPTS = STATUS_OPTS.filter((s) => ['processing', 'shipped', 'delivered', 'cancelled'].includes(s.value))
const FINAL_STATUSES = ['cancelled', 'refunded']
const statusLabel = (s: string) => STATUS_OPTS.find((x) => x.value === s)?.label ?? s

export default function OrdersAdmin({ allowedStatuses }: { allowedStatuses?: string[] }) {
  const opts = allowedStatuses ? STATUS_OPTS.filter((o) => allowedStatuses.includes(o.value)) : STATUS_OPTS
  const [orders, setOrders] = useState<RemoteOrder[]>([])
  const [filter, setFilter] = useState<string>('all')
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [tracking, setTracking] = useState('')
  const [note, setNote] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(() => {
    setState('loading'); setError('')
    adminApi.orders(filter)
      .then((r) => { setOrders(r.orders); setState('ready') })
      .catch((e: Error) => { setError(e.message); setState('error') })
  }, [filter])

  useEffect(() => { load() }, [load])

  const counts = useMemo(() => {
    const m = new Map<string, number>()
    orders.forEach((o) => m.set(o.status, (m.get(o.status) ?? 0) + 1))
    return m
  }, [orders])

  const changeStatus = async (o: RemoteOrder, status: string) => {
    setBusyId(o.id)
    try {
      await adminApi.updateOrder(o.id, status)
      setOrders((list) => list.map((x) => (x.id === o.id ? { ...x, status } : x)))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusyId(null)
    }
  }

  const saveTracking = async (o: RemoteOrder) => {
    setBusyId(o.id)
    try {
      await adminApi.updateOrderData(o.id, { trackingCode: tracking.trim() })
      setOrders((list) => list.map((x) => (x.id === o.id ? { ...x, data: { ...(x.data ?? {}), trackingCode: tracking.trim() } } : x)))
    } catch (e) { setError((e as Error).message) } finally { setBusyId(null) }
  }

  const saveNote = async (o: RemoteOrder) => {
    setBusyId(o.id)
    try {
      await adminApi.updateOrderData(o.id, { note: note.trim() })
      setOrders((list) => list.map((x) => (x.id === o.id ? { ...x, data: { ...(x.data ?? {}), note_internal: note.trim() } } : x)))
    } catch (e) { setError((e as Error).message) } finally { setBusyId(null) }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="flex items-center gap-2 text-base font-black text-brand-950"><ShoppingCart size={18} className="text-saffron-600" /> مدیریت سفارش‌ها ({toFaDigits(orders.length)})</h1>
        <button onClick={load} className="flex h-9 items-center gap-1.5 rounded-xl border border-brand-900/15 bg-white px-3 text-[10px] font-black text-brand-900 hover:bg-cream"><RefreshCw size={13} /> رفرش</button>
      </div>

      {state === 'error' && (
        <div className="flex items-start gap-2 rounded-3xl border border-amber-300 bg-amber-50 p-4 text-[11px] leading-7 text-amber-900">
          <ShieldAlert size={18} className="mt-0.5 shrink-0" />
          <div><b>این بخش فقط برای حساب‌های مجاز باز می‌شود.</b><br />{error}</div>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        <button onClick={() => setFilter('all')} className={chipCls(filter === 'all')}>همه</button>
        {opts.map((s) => (
          <button key={s.value} onClick={() => setFilter(s.value)} className={chipCls(filter === s.value)}>{s.label}{filter === 'all' && (counts.get(s.value) ?? 0) > 0 ? ` (${toFaDigits(counts.get(s.value) ?? 0)})` : ''}</button>
        ))}
      </div>

      {state === 'loading' && <p className="rounded-3xl border border-dashed border-brand-900/20 bg-white p-10 text-center text-[11px] text-brand-800/55">در حال بارگذاری سفارش‌ها از دیتابیس…</p>}

      <div className="space-y-2">
        {state === 'ready' && orders.length === 0 && <div className="rounded-3xl border border-dashed border-brand-900/20 bg-white p-10 text-center text-[11px] text-brand-800/55">سفارشی با این وضعیت در دیتابیس ثبت نشده است.</div>}
        {orders.map((o) => (
          <div key={o.id} className="overflow-hidden rounded-3xl border border-brand-900/10 bg-white shadow-sm">
            <button onClick={() => { setOpenId(openId === o.id ? null : o.id); setTracking(o.data?.trackingCode ?? ''); setNote(o.data?.note_internal ?? '') }}
              className="flex w-full flex-wrap items-center justify-between gap-2 bg-cream px-4 py-2.5 text-right">
              <span className="text-[11px] font-black" dir="ltr">{o.order_number}</span>
              <span className="hidden text-[9.5px] text-brand-800/60 md:inline">{shamsiTime(Date.parse(o.created_at))}</span>
              <span className="hidden text-[9.5px] font-bold text-brand-900/70 sm:inline">{o.customer_name} · <span dir="ltr">{o.customer_phone}</span></span>
              <span className="text-[11px] font-black">{formatToman(o.total_amount)}</span>
              <span className="flex items-center gap-2"><span className="rounded-full bg-brand-900 px-2.5 py-0.5 text-[8.5px] font-black text-saffron-300">{statusLabel(o.status)}</span><ChevronDown size={15} className={cx('transition', openId === o.id && 'rotate-180')} /></span>
            </button>
            {openId === o.id && (
              <div className="grid gap-3 p-4 md:grid-cols-2">
                <div className="text-[10.5px] leading-6">
                  <p className="font-black text-brand-950">اقلام سفارش:</p>
                  <ul className="mt-1 space-y-0.5">
                    {(o.data?.items ?? []).map((it, i) => <li key={i} className="flex justify-between gap-2"><span>{it.title} × {toFaDigits(it.qty)}</span><span className="font-bold">{formatToman((it.unitPrice ?? 0) * (it.qty ?? 1))}</span></li>)}
                    {(o.data?.items ?? []).length === 0 && <li className="text-brand-800/55">جزئیات اقلام در دیتابیس ثبت نشده است.</li>}
                  </ul>
                  <p className="mt-2"><b>نشانی:</b> {o.data?.addressLine ?? '—'}</p>
                  <p><b>پرداخت:</b> {o.payment_provider} · وضعیت پرداخت: {o.payment_status}</p>
                  <p><b>ارسال:</b> {o.data?.shippingMethod ?? '—'}</p>
                  {o.data?.note && <p><b>یادداشت مشتری:</b> {o.data.note}</p>}
                </div>
                <div className="space-y-2">
                  <label className="block text-[9.5px] font-black text-brand-800/70">تغییر وضعیت عملیاتی
                    <select value={o.status} disabled={busyId === o.id || FINAL_STATUSES.includes(o.status)} onChange={(e) => changeStatus(o, e.target.value)} className="mt-0.5 h-10 w-full rounded-xl border border-brand-900/15 bg-cream px-2 text-[11px] outline-none focus:border-saffron-500 disabled:opacity-50">
                      {!OPERATIONAL_OPTS.some((s) => s.value === o.status) && <option value={o.status} disabled>{statusLabel(o.status)} (وضعیت فعلی)</option>}
                      {OPERATIONAL_OPTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                    </select>
                    <span className="mt-1 block text-[8.5px] font-medium leading-4 text-brand-800/55">وضعیت پرداخت فقط از مسیر تأیید سروری ثبت می‌شود و از این فرم قابل تغییر نیست. لغو سفارش تراکنشی است و برای سفارش‌های پرداخت‌شده ممکن نیست.</span>
                  </label>
                  <label className="block text-[9.5px] font-black text-brand-800/70"><Truck size={11} className="inline" /> کد رهگیری پستی
                    <div className="mt-0.5 flex gap-1.5">
                      <input dir="ltr" value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="مثلاً 19033441027" className="h-10 min-w-0 flex-1 rounded-xl border border-brand-900/15 bg-cream px-3 text-left font-mono text-[11px] outline-none focus:border-saffron-500" />
                      <button onClick={() => saveTracking(o)} disabled={busyId === o.id} className="rounded-xl bg-brand-900 px-3 text-[10px] font-black text-saffron-300">ثبت</button>
                    </div>
                  </label>
                  <label className="block text-[9.5px] font-black text-brand-800/70"><StickyNote size={11} className="inline" /> یادداشت داخلی
                    <div className="mt-0.5 flex gap-1.5">
                      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="فقط برای تیم داخلی…" className="h-10 min-w-0 flex-1 rounded-xl border border-brand-900/15 bg-cream px-3 text-[11px] outline-none focus:border-saffron-500" />
                      <button onClick={() => saveNote(o)} disabled={busyId === o.id} className="rounded-xl border border-brand-900/15 px-3 text-[10px] font-bold">ذخیره</button>
                    </div>
                  </label>
                  <p className="rounded-2xl border border-brand-900/10 bg-cream px-3 py-2 text-[9px] leading-5 text-brand-800/70">استرداد وجه آنلاین پس از اتصال درگاه پرداخت واقعی (مرحله ۶) فعال می‌شود.</p>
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
