import { useEffect, useRef, useState } from 'react'
import { Bot, Send, Check, X, AlertTriangle, Sparkles, Loader2 } from 'lucide-react'
import { ownerAnswer, OWNER_QUICK, type OwnerReply, type PendingAction, type ChatHistoryMsg } from '../../lib/assistant/owner'
import { useApp } from '../../store/AppContext'
import { cx } from '../../lib/format'

interface Msg {
  id: string
  role: 'user' | 'bot'
  text: string
  quick?: string[]
  pendingAction?: PendingAction
}
const uid = () => Math.random().toString(36).slice(2, 9)

export default function OwnerAssistant() {
  const { toast } = useApp()
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [executing, setExecuting] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([
    {
      id: uid(),
      role: 'bot',
      text: 'سلام محمدرضا 🌹 من «دستیار فوق‌هوشمند مالک» هستم؛ به دادهٔ زندهٔ فروشگاه وصل‌ام و می‌توانم گزارش بدهم، سفارش‌ها را پیش ببرم، قیمت/موجودی محصولات را عوض کنم، کوپن بسازم، دیدگاه‌ها را تأیید کنم و …',
      quick: OWNER_QUICK,
    },
  ])
  const scrollRef = useRef<HTMLDivElement>(null)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight }) }, [msgs, busy])

  const pushBot = (r: OwnerReply) =>
    setMsgs((m) => [...m, { id: uid(), role: 'bot', text: r.text, quick: r.quick, pendingAction: r.pendingAction }])

  const send = async (raw: string) => {
    const text = raw.trim()
    if (!text || busy || executing) return
    setMsgs((m) => [...m, { id: uid(), role: 'user', text }])
    setInput('')
    setBusy(true)
    try {
      const history: ChatHistoryMsg[] = msgs.slice(-8).map((m) => ({ role: m.role === 'bot' ? 'assistant' as const : 'user' as const, content: m.text }))
      pushBot(await ownerAnswer(text, history))
    } catch (e) {
      setMsgs((m) => [...m, { id: uid(), role: 'bot', text: `خطای غیرمنتظره: ${(e as Error).message}` }])
    } finally {
      setBusy(false)
    }
  }

  const runPending = async (msgId: string, action: PendingAction) => {
    setExecuting(true)
    try {
      const result = await action.apply()
      setMsgs((m) => m.map((x) => (x.id === msgId ? { ...x, pendingAction: undefined } : x)))
      setMsgs((m) => [...m, { id: uid(), role: 'bot', text: result, quick: OWNER_QUICK }])
      toast(result.replace(/^✅\s*/, ''))
    } catch (e) {
      setMsgs((m) => m.map((x) => (x.id === msgId ? { ...x, pendingAction: undefined } : x)))
      setMsgs((m) => [...m, { id: uid(), role: 'bot', text: `❌ عملیات ناموفق بود: ${(e as Error).message}` }])
      toast((e as Error).message, 'warn')
    } finally {
      setExecuting(false)
    }
  }
  const cancelPending = (msgId: string) => {
    setMsgs((m) => m.map((x) => (x.id === msgId ? { ...x, pendingAction: undefined } : x)))
    setMsgs((m) => [...m, { id: uid(), role: 'bot', text: 'لغو شد. کار دیگری؟', quick: OWNER_QUICK }])
  }

  return (
    <div className="mx-auto flex h-[70vh] max-w-4xl flex-col overflow-hidden rounded-3xl border border-brand-900/15 bg-white shadow-sm">
      {/* سربرگ */}
      <div className="flex items-center gap-3 border-b border-brand-900/10 bg-brand-950 px-5 py-3.5">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-saffron-400 text-brand-950"><Bot size={24} /></span>
        <div className="min-w-0">
          <h2 className="flex items-center gap-1.5 text-[13px] font-black text-cream">دستیار فوق‌هوشمند مالک <Sparkles size={13} className="text-saffron-400" /></h2>
          <p className="text-[8.5px] leading-4 text-saffron-300/90">وصل به دادهٔ زندهٔ فروشگاه · همهٔ تغییرات با «تأیید و اجرا» شما انجام می‌شود</p>
        </div>
      </div>

      {/* پیام‌ها */}
      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-cream/60 p-4">
        {msgs.map((m) => (
          <div key={m.id} className={m.role === 'user' ? 'flex justify-end' : 'flex flex-col items-start'}>
            <div className={m.role === 'user'
              ? 'max-w-[85%] whitespace-pre-line rounded-2xl rounded-tl-md bg-brand-900 px-4 py-2.5 text-[11px] leading-6 text-cream'
              : 'max-w-[92%] whitespace-pre-line rounded-2xl rounded-tr-md border border-brand-900/10 bg-white px-4 py-2.5 text-[11px] leading-6 text-brand-950 shadow-sm'}>
              {m.text}
            </div>

            {/* کارت تأیید اقدام */}
            {m.pendingAction && (
              <div className={cx('mt-2 w-full max-w-md rounded-2xl border p-3 shadow-sm', m.pendingAction.danger ? 'border-red-300 bg-red-50' : 'border-amber-300 bg-amber-50')}>
                <p className="flex items-start gap-2 text-[10.5px] font-black leading-5 text-brand-950">
                  <AlertTriangle size={15} className={cx('mt-0.5 shrink-0', m.pendingAction.danger ? 'text-red-600' : 'text-amber-600')} />
                  {m.pendingAction.title}
                </p>
                <p className="mt-1 pr-6 text-[9px] leading-5 text-brand-800/75">{m.pendingAction.detail}</p>
                <div className="mt-2 flex gap-2 pr-6">
                  <button onClick={() => runPending(m.id, m.pendingAction!)} disabled={executing}
                    className={cx('flex h-9 items-center gap-1.5 rounded-xl px-4 text-[10px] font-black text-white transition disabled:opacity-60', m.pendingAction.danger ? 'bg-red-600 hover:bg-red-500' : 'bg-emerald-700 hover:bg-emerald-600')}>
                    {executing ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />} تأیید و اجرا
                  </button>
                  <button onClick={() => cancelPending(m.id)} disabled={executing}
                    className="flex h-9 items-center gap-1.5 rounded-xl border border-brand-900/20 bg-white px-4 text-[10px] font-bold text-brand-900 transition hover:bg-cream disabled:opacity-60">
                    <X size={13} /> انصراف
                  </button>
                </div>
              </div>
            )}

            {m.quick && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {m.quick.map((q) => (
                  <button key={q} onClick={() => send(q)} className="rounded-full border border-brand-900/15 bg-white px-2.5 py-1 text-[8.5px] font-bold text-brand-800 transition hover:border-saffron-400 hover:text-saffron-700">{q}</button>
                ))}
              </div>
            )}
          </div>
        ))}
        {busy && <div className="flex items-center gap-1.5 text-[9px] text-brand-800/55"><span className="h-2 w-2 animate-bounce rounded-full bg-saffron-500" />در حال بررسی…</div>}
        <div ref={endRef} />
      </div>

      {/* ورودی */}
      <form onSubmit={(e) => { e.preventDefault(); void send(input) }} className="flex items-center gap-2 border-t border-brand-900/10 bg-white p-3">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="مثلاً: «سفارش ۲۵۶ را بفرست» یا «قیمت ساعت نگین را ۲ میلیون کن»…"
          aria-label="فرمان به دستیار مالک"
          className="h-11 w-full rounded-2xl border border-brand-900/15 bg-cream px-4 text-[11px] outline-none focus:border-saffron-500"
        />
        <button type="submit" disabled={busy || executing || !input.trim()} aria-label="ارسال" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-950 text-saffron-300 transition hover:bg-brand-800 disabled:opacity-40">
          <Send size={17} />
        </button>
      </form>
    </div>
  )
}
