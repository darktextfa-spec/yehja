import { useMemo, useState } from 'react'
import { MessageSquareText, Check, Trash2, Star } from 'lucide-react'
import { useApp } from '../../store/AppContext'
import { cx, toFaDigits, shamsi } from '../../lib/format'

export default function ReviewsAdmin() {
  const { reviews, products, setReviewStatus, deleteReview } = useApp()
  const [filter, setFilter] = useState<'pending' | 'approved'>('pending')

  const filtered = useMemo(() => reviews.filter((r) => r.status === filter).sort((a, b) => b.createdAt - a.createdAt), [reviews, filter])
  const pendingCount = reviews.filter((r) => r.status === 'pending').length

  return (
    <div className="max-w-3xl space-y-3">
      <h1 className="flex items-center gap-2 text-base font-black text-brand-950"><MessageSquareText size={18} className="text-saffron-600" /> مدیریت دیدگاه‌ها</h1>
      <div className="flex gap-1.5">
        <button onClick={() => setFilter('pending')} className={cx('rounded-2xl border px-4 py-2 text-[11px] font-black transition', filter === 'pending' ? 'border-amber-500 bg-amber-400 text-amber-950' : 'border-brand-900/15 bg-white text-brand-900')}>در انتظار تأیید ({toFaDigits(pendingCount)})</button>
        <button onClick={() => setFilter('approved')} className={cx('rounded-2xl border px-4 py-2 text-[11px] font-black transition', filter === 'approved' ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-brand-900/15 bg-white text-brand-900')}>تأیید شده ({toFaDigits(reviews.length - pendingCount)})</button>
      </div>
      <ul className="space-y-2">
        {filtered.length === 0 && <li className="rounded-3xl border border-dashed border-brand-900/20 bg-white p-10 text-center text-[11px] text-brand-800/55">دیدگاهی در این بخش نیست.</li>}
        {filtered.map((r) => {
          const p = products.find((x) => x.id === r.productId)
          return (
            <li key={r.id} className="rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold text-brand-800/60">{p?.title ?? r.productId}</p>
                  <p className="mt-0.5 text-[11.5px] font-black text-brand-950">{r.title}</p>
                </div>
                <span className="flex items-center gap-0.5 text-amber-500">{Array.from({ length: 5 }, (_, i) => <Star key={i} size={13} fill={i < r.rating ? 'currentColor' : 'none'} />)}</span>
              </div>
              <p className="mt-2 text-[11px] leading-6 text-brand-900/85">{r.body}</p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-brand-900/12 pt-2">
                <p className="text-[9px] text-brand-800/55">{r.userName} · {shamsi(r.createdAt)}</p>
                <div className="flex gap-1.5">
                  {r.status === 'pending' && <button onClick={() => setReviewStatus(r.id, 'approved')} className="flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-[9.5px] font-black text-white hover:bg-emerald-500"><Check size={12} /> تأیید و انتشار</button>}
                  {r.status === 'approved' && <button onClick={() => setReviewStatus(r.id, 'pending')} className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-[9.5px] font-bold text-amber-800">بازگرداندن به انتظار</button>}
                  <button onClick={() => deleteReview(r.id)} aria-label="حذف دیدگاه" className="rounded-xl border border-red-200 p-1.5 text-red-600 hover:bg-red-50"><Trash2 size={14} /></button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
