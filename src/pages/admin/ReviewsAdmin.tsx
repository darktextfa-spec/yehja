import { useCallback, useEffect, useState } from 'react'
import { MessageSquareText, Check, Trash2, Star, RefreshCw, ShieldAlert } from 'lucide-react'
import { useApp } from '../../store/AppContext'
import { cx, toFaDigits, shamsi } from '../../lib/format'
import { adminApi, type RemoteAdminReview } from '../../lib/adminApi'

// دیدگاه‌ها فقط از API مدیریتی می‌آیند؛ شمارنده‌ها و وضعیت از دیتابیس.
type ReviewStatus = 'pending' | 'approved' | 'rejected'
const STATUS_TABS: { key: ReviewStatus; label: string }[] = [
  { key: 'pending', label: 'در انتظار تأیید' },
  { key: 'approved', label: 'تأیید شده' },
  { key: 'rejected', label: 'رد شده' },
]

const num = (v: unknown, f = 0) => (Number.isFinite(Number(v)) ? Number(v) : f)
const str = (v: unknown, f = '') => (typeof v === 'string' ? v : f)

export default function ReviewsAdmin() {
  const { products, toast } = useApp()
  // یک فراخوانی: همهٔ دیدگاه‌ها (تا ۲۰۰ ردیف) و فیلتر/شمارش سمت کلاینت — منبع حقیقت سرور است.
  const [allReviews, setAllReviews] = useState<RemoteAdminReview[]>([])
  const [filter, setFilter] = useState<ReviewStatus>('pending')
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(() => {
    setState('loading'); setError('')
    adminApi.reviews('all')
      .then((r) => { setAllReviews(r.reviews); setState('ready') })
      .catch((e: Error) => { setError(e.message); setState('error') })
  }, [])

  const counts: Record<ReviewStatus, number> = { pending: 0, approved: 0, rejected: 0 }
  for (const r of allReviews) {
    const k = (r.status === 'approved' || r.status === 'rejected' ? r.status : 'pending') as ReviewStatus
    counts[k] += 1
  }
  const reviews = allReviews
    .filter((r) => (r.status === 'approved' || r.status === 'rejected' ? r.status : 'pending') === filter)
    .sort((a, b) => (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0))

  useEffect(() => { load() }, [load])

  const setStatus = async (r: RemoteAdminReview, status: ReviewStatus) => {
    setBusyId(r.id)
    try {
      await adminApi.reviewSetStatus(r.id, status)
      setAllReviews((list) => list.map((x) => (x.id === r.id ? { ...x, status } : x)))
      toast(status === 'approved' ? 'دیدگاه تأیید و منتشر شد.' : status === 'rejected' ? 'دیدگاه رد شد.' : 'دیدگاه به انتظار بازگردانده شد.')
    } catch (e) {
      toast((e as Error).message || 'تغییر وضعیت ناموفق بود.', 'warn')
    } finally {
      setBusyId(null)
    }
  }

  const remove = async (r: RemoteAdminReview) => {
    if (!window.confirm('حذف این دیدگاه؟ این عمل برگشت‌پذیر نیست.')) return
    setBusyId(r.id)
    try {
      await adminApi.reviewDelete(r.id)
      setAllReviews((list) => list.filter((x) => x.id !== r.id))
      toast('دیدگاه حذف شد.')
    } catch (e) {
      toast((e as Error).message || 'حذف دیدگاه ناموفق بود.', 'warn')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="max-w-3xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="flex items-center gap-2 text-base font-black text-brand-950"><MessageSquareText size={18} className="text-saffron-600" /> مدیریت دیدگاه‌ها</h1>
        <button onClick={load} className="flex h-9 items-center gap-1.5 rounded-xl border border-brand-900/15 bg-white px-3 text-[10px] font-black text-brand-900 hover:bg-cream"><RefreshCw size={13} /> رفرش</button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {STATUS_TABS.map(({ key, label }) => (
          <button key={key} onClick={() => setFilter(key)} className={cx('rounded-2xl border px-4 py-2 text-[11px] font-black transition', filter === key
            ? (key === 'pending' ? 'border-amber-500 bg-amber-400 text-amber-950' : key === 'approved' ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-red-500 bg-red-500 text-white')
            : 'border-brand-900/15 bg-white text-brand-900')}>
            {label} ({toFaDigits(counts[key])})
          </button>
        ))}
      </div>

      {state === 'error' && (
        <div className="flex items-start gap-2 rounded-3xl border border-amber-300 bg-amber-50 p-4 text-[11px] leading-7 text-amber-900">
          <ShieldAlert size={18} className="mt-0.5 shrink-0" />
          <div><b>این بخش فقط با ورود پیامکی مدیر باز می‌شود.</b><br />{error}</div>
        </div>
      )}
      {state === 'loading' && <p className="rounded-3xl border border-dashed border-brand-900/20 bg-white p-10 text-center text-[11px] text-brand-800/55">در حال بارگذاری دیدگاه‌ها از دیتابیس…</p>}

      {state === 'ready' && (
        <ul className="space-y-2">
          {reviews.length === 0 && <li className="rounded-3xl border border-dashed border-brand-900/20 bg-white p-10 text-center text-[11px] text-brand-800/55">دیدگاهی در این بخش نیست.</li>}
          {reviews.map((r) => {
            const d = (r.data ?? {}) as Record<string, unknown>
            const p = products.find((x) => x.id === r.product_id)
            const created = Date.parse(r.created_at)
            return (
              <li key={r.id} className="rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-bold text-brand-800/60">{p?.title ?? r.product_id}</p>
                    <p className="mt-0.5 text-[11.5px] font-black text-brand-950">{str(d.title)}</p>
                  </div>
                  <span className="flex items-center gap-0.5 text-amber-500">{Array.from({ length: 5 }, (_, i) => <Star key={i} size={13} fill={i < num(r.rating) ? 'currentColor' : 'none'} />)}</span>
                </div>
                <p className="mt-2 text-[11px] leading-6 text-brand-900/85">{str(d.body ?? d.comment)}</p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-brand-900/12 pt-2">
                  <p className="text-[9px] text-brand-800/55">{str(d.userName, 'کاربر یه جا')} · {Number.isFinite(created) ? shamsi(created) : ''}{d.verifiedPurchase === true && <span className="mr-1 rounded-full bg-emerald-50 px-2 py-0.5 font-black text-emerald-700">خرید تأییدشده</span>}</p>
                  <div className="flex gap-1.5">
                    {r.status !== 'approved' && <button onClick={() => setStatus(r, 'approved')} disabled={busyId === r.id} className="flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-[9.5px] font-black text-white hover:bg-emerald-500 disabled:opacity-50"><Check size={12} /> تأیید و انتشار</button>}
                    {r.status !== 'pending' && <button onClick={() => setStatus(r, 'pending')} disabled={busyId === r.id} className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-[9.5px] font-bold text-amber-800 disabled:opacity-50">بازگرداندن به انتظار</button>}
                    {r.status !== 'rejected' && <button onClick={() => setStatus(r, 'rejected')} disabled={busyId === r.id} className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-[9.5px] font-bold text-red-700 hover:bg-red-100 disabled:opacity-50">رد</button>}
                    <button onClick={() => remove(r)} disabled={busyId === r.id} aria-label="حذف دیدگاه" className="rounded-xl border border-red-200 p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-50"><Trash2 size={14} /></button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
