import { useState } from 'react'
import { LifeBuoy, Send, ChevronDown, CheckCircle2 } from 'lucide-react'
import { useApp } from '../../store/AppContext'
import { cx, toFaDigits, shamsiTime } from '../../lib/format'

export default function TicketsAdmin() {
  const { tickets, replyTicket, closeTicket } = useApp()
  const [openId, setOpenId] = useState<string | null>(tickets.find((t) => t.status === 'open')?.id ?? null)
  const [reply, setReply] = useState('')
  const sorted = [...tickets].sort((a, b) => (a.status === 'open' ? -1 : 1) - (b.status === 'open' ? -1 : 1) || b.createdAt - a.createdAt)

  return (
    <div className="max-w-3xl space-y-3">
      <h1 className="flex items-center gap-2 text-base font-black text-brand-950"><LifeBuoy size={18} className="text-saffron-600" /> تیکت‌های پشتیبانی ({toFaDigits(tickets.length)})</h1>
      <ul className="space-y-2">
        {sorted.length === 0 && <li className="rounded-3xl border border-dashed border-brand-900/20 bg-white p-10 text-center text-[11px] text-brand-800/55">تیکتی ثبت نشده است.</li>}
        {sorted.map((t) => (
          <li key={t.id} className="overflow-hidden rounded-3xl border border-brand-900/10 bg-white shadow-sm">
            <button onClick={() => setOpenId(openId === t.id ? null : t.id)} className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-right hover:bg-brand-50/40">
              <span className="min-w-0"><span className="block text-[11.5px] font-black text-brand-950">{t.subject}</span><span className="text-[8.5px] text-brand-800/55">{t.userName} · {shamsiTime(t.createdAt)}</span></span>
              <span className="flex items-center gap-2"><span className={cx('rounded-full px-2.5 py-0.5 text-[8.5px] font-black', t.status === 'open' ? 'bg-amber-100 text-amber-800' : t.status === 'answered' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600')}>{t.status === 'open' ? 'در انتظار پاسخ' : t.status === 'answered' ? 'پاسخ داده شد' : 'بسته'}</span><ChevronDown size={15} className={cx('transition', openId === t.id && 'rotate-180')} /></span>
            </button>
            {openId === t.id && (
              <div className="border-t border-brand-900/8 p-4">
                <p className="rounded-2xl bg-cream p-3 text-[11px] leading-6"><b>{t.userName}:</b> {t.body}</p>
                {t.replies.map((r, i) => (
                  <p key={i} className={cx('mt-2 rounded-2xl p-3 text-[11px] leading-6', r.from === 'admin' ? 'border border-brand-100 bg-brand-50' : 'bg-cream')}><b>{r.from === 'admin' ? 'پشتیبانی (شما):' : t.userName + ':'}</b> {r.body}</p>
                ))}
                {t.status !== 'closed' ? (
                  <form onSubmit={(e) => { e.preventDefault(); if (reply.trim()) { replyTicket(t.id, 'admin', reply.trim()); setReply('') } }} className="mt-2 flex gap-2">
                    <input value={reply} onChange={(e) => setReply(e.target.value)} placeholder="پاسخ پشتیبانی…" className="h-11 min-w-0 flex-1 rounded-2xl border border-brand-900/15 bg-cream px-4 text-[11px] outline-none focus:border-saffron-500" />
                    <button type="submit" aria-label="ارسال پاسخ" className="rounded-2xl bg-brand-900 px-4 text-saffron-300"><Send size={17} /></button>
                    <button type="button" onClick={() => closeTicket(t.id)} className="rounded-2xl border border-brand-900/15 px-3 text-[10px] font-bold text-brand-800 hover:bg-brand-50"><CheckCircle2 size={14} className="inline" /> بستن</button>
                  </form>
                ) : <p className="mt-2 text-center text-[9.5px] font-bold text-slate-400">این تیکت بسته شده است.</p>}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
