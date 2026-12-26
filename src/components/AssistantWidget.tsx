import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Bot, X, Send, ShoppingCart, Sparkles } from 'lucide-react'
import { useApp } from '../store/AppContext'
import { storeInfoApi, type PublicStoreInfo } from '../lib/adminApi'
import { storefrontAnswer, QUICK_REPLIES, type AssistantProductCard } from '../lib/assistant/storefront'
import { faNum, formatToman } from '../lib/assistant/nlu'
import ProductArt from './ProductArt'
import { supabase } from '../lib/supabase'

interface Msg {
  id: string
  role: 'user' | 'bot'
  text: string
  products?: AssistantProductCard[]
  quick?: string[]
}
const uid = () => Math.random().toString(36).slice(2, 9)

export default function AssistantWidget() {
  const { pathname } = useLocation()
  const { products, addToCart, toast } = useApp()
  const [open, setOpen] = useState(false)
  const [info, setInfo] = useState<PublicStoreInfo | null>(null)
  const [signedIn, setSignedIn] = useState(false)
  const [busy, setBusy] = useState(false)
  const [input, setInput] = useState('')
  const [msgs, setMsgs] = useState<Msg[]>([
    { id: uid(), role: 'bot', text: 'سلام! 👋 من دستیار هوشمند یه جا هستم؛ در یافتن محصول، قیمت، ارسال و پیگیری سفارش کمکتان می‌کنم.', quick: QUICK_REPLIES },
  ])
  const scrollRef = useRef<HTMLDivElement>(null)

  const hidden = pathname.startsWith('/yehja-') || pathname === '/admin' || pathname === '/login'

  useEffect(() => {
    storeInfoApi.get().then((r) => setInfo(r.store)).catch(() => undefined)
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session)).catch(() => undefined)
  }, [])
  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight }) }, [msgs, open])

  if (hidden) return null

  const send = async (raw: string) => {
    const text = raw.trim()
    if (!text || busy) return
    setMsgs((m) => [...m, { id: uid(), role: 'user', text }])
    setInput('')
    setBusy(true)
    try {
      const reply = await storefrontAnswer(text, { products, isSignedIn: signedIn, storeInfo: info })
      setMsgs((m) => [...m, { id: uid(), role: 'bot', text: reply.text, products: reply.products, quick: reply.quick }])
    } catch {
      setMsgs((m) => [...m, { id: uid(), role: 'bot', text: 'خطا در پردازش؛ لطفاً دوباره تلاش کنید.' }])
    } finally {
      setBusy(false)
    }
  }
  const addCard = (p: AssistantProductCard) => {
    addToCart(p.id, 1)
    toast(`«${p.title}» به سبد اضافه شد.`)
  }

  return (
    <>
      {/* دکمهٔ شناور */}
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'بستن دستیار هوشمند' : 'باز کردن دستیار هوشمند'}
        className="fixed bottom-5 left-4 z-40 flex h-14 items-center gap-2 rounded-full bg-brand-950 pl-5 pr-4 text-cream shadow-2xl shadow-brand-950/40 ring-2 ring-saffron-400/60 transition hover:scale-105 hover:bg-brand-900 sm:bottom-6 sm:left-6"
      >
        {open ? <X size={22} /> : <Sparkles size={20} className="text-saffron-400" />}
        <span className="text-[11px] font-black leading-4">دستیار<br /><span className="text-saffron-300">هوشمند یه جا</span></span>
      </button>

      {/* پنل چت */}
      {open && (
        <div role="dialog" aria-label="دستیار هوشمند یه جا" className="fixed bottom-24 left-3 z-40 flex h-[72vh] max-h-[560px] w-[min(92vw,380px)] flex-col overflow-hidden rounded-3xl border border-brand-900/20 bg-cream shadow-2xl">
          <div className="flex items-center justify-between gap-2 bg-brand-950 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-saffron-400 text-brand-950"><Bot size={21} /></span>
              <span className="min-w-0">
                <span className="block text-[12px] font-black text-cream">دستیار هوشمند یه جا</span>
                <span className="block text-[8.5px] leading-3 text-saffron-300/90">پاسخ‌گوی ۲۴ساعته — بر پایهٔ اطلاعات واقعی فروشگاه</span>
              </span>
            </div>
            <button onClick={() => setOpen(false)} aria-label="بستن" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-cream/70 hover:bg-white/10"><X size={17} /></button>
          </div>

          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-3">
            {msgs.map((m) => (
              <div key={m.id} className={m.role === 'user' ? 'flex justify-end' : 'flex flex-col items-start'}>
                <div className={m.role === 'user'
                  ? 'max-w-[85%] whitespace-pre-line rounded-2xl rounded-tl-md bg-brand-900 px-3.5 py-2 text-[11px] leading-6 text-cream'
                  : 'max-w-[92%] whitespace-pre-line rounded-2xl rounded-tr-md border border-brand-900/10 bg-white px-3.5 py-2 text-[11px] leading-6 text-brand-950 shadow-sm'}>
                  {m.text}
                </div>
                {m.products && m.products.length > 0 && (
                  <div className="mt-2 grid w-full grid-cols-2 gap-2">
                    {m.products.map((p) => (
                      <div key={p.id} className="flex flex-col overflow-hidden rounded-2xl border border-brand-900/10 bg-white shadow-sm">
                        <Link to={`/product/${p.id}`} className="block h-20 overflow-hidden bg-brand-50" aria-label={p.title}>
                          <ProductArt model={p.model} imageUrl={p.imageUrl} alt={p.title} className="mx-auto h-full w-auto" />
                        </Link>
                        <div className="flex flex-1 flex-col gap-1 p-2">
                          <p className="line-clamp-2 text-[9px] font-bold leading-4 text-brand-950">{p.title}</p>
                          <p className="text-[9px] font-black text-saffron-700">{formatToman(p.salePrice && p.salePrice > 0 ? p.salePrice : p.price)}</p>
                          <button onClick={() => addCard(p)} disabled={p.stock === 0}
                            className="mt-auto flex h-7 items-center justify-center gap-1 rounded-lg bg-brand-950 text-[8.5px] font-black text-saffron-300 transition hover:bg-brand-800 disabled:opacity-40">
                            <ShoppingCart size={11} /> {p.stock === 0 ? 'ناموجود' : 'افزودن به سبد'}
                          </button>
                        </div>
                      </div>
                    ))}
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
            {busy && <div className="flex items-center gap-1.5 text-[9px] text-brand-800/55"><span className="h-2 w-2 animate-bounce rounded-full bg-saffron-500" />در حال فکر کردن…</div>}
          </div>

          <form onSubmit={(e) => { e.preventDefault(); void send(input) }} className="flex items-center gap-2 border-t border-brand-900/10 bg-white p-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="مثلاً: زیر ۲ میلیون تومان چی دارید؟"
              aria-label="پیام به دستیار"
              className="h-11 w-full rounded-2xl border border-brand-900/15 bg-cream px-3 text-[11px] outline-none focus:border-saffron-500"
            />
            <button type="submit" disabled={busy || !input.trim()} aria-label="ارسال" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-950 text-saffron-300 transition hover:bg-brand-800 disabled:opacity-40">
              <Send size={17} />
            </button>
          </form>
        </div>
      )}
    </>
  )
}
