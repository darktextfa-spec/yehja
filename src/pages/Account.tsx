import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import {
  LayoutDashboard, Package, Wallet, MapPin, Heart, LifeBuoy, UserRound, Printer, RotateCcw,
  Ban, CheckCircle2, ChevronDown, Plus, Trash2, Star, Truck, CircleCheck, Circle, Send,
} from 'lucide-react'
import { useApp } from '../store/AppContext'
import ProductCard from '../components/ProductCard'
import { PROVINCES } from '../data/seed'
import { checkoutApi, type CustomerOrderSummary } from '../lib/adminApi'
import { cx, formatToman, formatNumberFa, toFaDigits, shamsi, shamsiTime, uid } from '../lib/format'
import type { Address, Order, OrderStatus } from '../types'

const TABS = [
  { id: 'overview', label: 'نمای کلی', icon: <LayoutDashboard size={16} /> },
  { id: 'orders', label: 'سفارش‌ها', icon: <Package size={16} /> },
  { id: 'wallet', label: 'کیف پول', icon: <Wallet size={16} /> },
  { id: 'addresses', label: 'نشانی‌ها', icon: <MapPin size={16} /> },
  { id: 'favorites', label: 'علاقه‌مندی‌ها', icon: <Heart size={16} /> },
  { id: 'tickets', label: 'پشتیبانی', icon: <LifeBuoy size={16} /> },
  { id: 'profile', label: 'پروفایل', icon: <UserRound size={16} /> },
] as const

const STATUS_META: Record<OrderStatus, { label: string; cls: string; step: number }> = {
  pending: { label: 'ثبت شد — پرداخت هنگام تحویل', cls: 'bg-amber-100 text-amber-800', step: 0 },
  paid: { label: 'پرداخت شد', cls: 'bg-blue-100 text-blue-800', step: 1 },
  processing: { label: 'در حال آماده‌سازی', cls: 'bg-indigo-100 text-indigo-800', step: 2 },
  shipped: { label: 'ارسال شد', cls: 'bg-violet-100 text-violet-800', step: 3 },
  delivered: { label: 'تحویل داده شد', cls: 'bg-emerald-100 text-emerald-800', step: 4 },
  cancelled: { label: 'لغو شد', cls: 'bg-red-100 text-red-700', step: -1 },
  refunded: { label: 'مرجوع شد / وجه برگشت', cls: 'bg-rose-100 text-rose-800', step: -1 },
}
const FLOW = ['ثبت سفارش', 'تأیید فروشگاه', 'آماده‌سازی', 'ارسال', 'تحویل']

export default function Account() {
  const {
    currentUser, products, orders, walletTxs, tickets, favorites,
    addToCart, openCart, refundOrder, walletCharge, saveAddresses, updateProfile,
    createTicket, replyTicket, closeTicket, toast,
  } = useApp()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') ?? 'overview'
  const [printOrder, setPrintOrder] = useState<Order | null>(null)
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null)
  const [remoteOrders, setRemoteOrders] = useState<CustomerOrderSummary[]>([])
  const [remoteOrdersLoading, setRemoteOrdersLoading] = useState(false)
  const [remoteOrdersError, setRemoteOrdersError] = useState('')

  useEffect(() => { if (!currentUser) navigate('/login?next=/account', { replace: true }) }, [currentUser, navigate])
  useEffect(() => {
    if (printOrder) { window.setTimeout(() => { window.print(); }, 60) }
  }, [printOrder])

  useEffect(() => {
    let alive = true
    if (!currentUser) {
      setRemoteOrders([])
      return () => { alive = false }
    }
    setRemoteOrdersLoading(true)
    setRemoteOrdersError('')
    checkoutApi.myOrders()
      .then((result) => { if (alive) setRemoteOrders(result.orders ?? []) })
      .catch((error) => { if (alive) setRemoteOrdersError(error instanceof Error ? error.message : 'دریافت سفارش‌ها ناموفق بود.') })
      .finally(() => { if (alive) setRemoteOrdersLoading(false) })
    return () => { alive = false }
  }, [currentUser?.id])

  const myOrders = useMemo(() => (currentUser ? orders.filter((o) => o.userId === currentUser.id) : []), [orders, currentUser])
  const myOrderIds = useMemo(() => new Set(myOrders.map((o) => o.id)), [myOrders])
  const remoteOnlyOrders = useMemo(() => remoteOrders.filter((o) => !myOrderIds.has(o.id)), [remoteOrders, myOrderIds])
  const orderCount = myOrders.length + remoteOnlyOrders.length
  const totalSpent = myOrders.filter((o) => o.status !== 'cancelled' && o.status !== 'refunded').reduce((s, o) => s + o.total, 0)
    + remoteOnlyOrders.filter((o) => o.status !== 'cancelled' && o.status !== 'refunded').reduce((s, o) => s + o.total_amount, 0)
  const myTickets = useMemo(() => (currentUser ? tickets.filter((t) => t.userId === currentUser.id) : []), [tickets, currentUser])
  const myFavorites = useMemo(() => (currentUser ? (favorites[currentUser.id] ?? []).map((id) => products.find((p) => p.id === id)).filter(Boolean) : []), [favorites, currentUser, products])
  if (!currentUser) return null

  return (
    <div className="mx-auto max-w-7xl px-3 py-5 sm:px-4">
      <div className="grid gap-5 lg:grid-cols-4">
        {/* ===== سایدبار ===== */}
        <aside className="h-fit rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm lg:sticky lg:top-24">
          <div className="flex items-center gap-3 border-b border-dashed border-brand-900/15 pb-4">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-900 text-2xl font-black text-saffron-300">{currentUser.name.charAt(0)}</span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-black text-brand-950">{currentUser.name}</p>
              <p className="truncate text-[9.5px] text-brand-800/55" dir="ltr">{currentUser.email}</p>
              <p className="text-[9px] text-brand-800/45">عضویت از {shamsi(currentUser.createdAt, { year: 'numeric', month: 'long' })}</p>
            </div>
          </div>
          <nav className="mt-3 grid grid-cols-3 gap-1 sm:grid-cols-4 lg:grid-cols-1" aria-label="حساب کاربری">
            {TABS.map((t) => (
              <button key={t.id} onClick={() => setParams({ tab: t.id }, { replace: true })}
                className={cx('flex flex-col items-center gap-1 rounded-2xl px-2 py-2.5 text-[10px] font-bold transition lg:flex-row lg:gap-2.5 lg:px-3 lg:text-[11.5px]',
                  tab === t.id ? 'bg-brand-900 text-saffron-300' : 'text-brand-950 hover:bg-brand-50')}
                aria-current={tab === t.id ? 'page' : undefined}>
                {t.icon}{t.label}
              </button>
            ))}
          </nav>
        </aside>

        {/* ===== محتوا ===== */}
        <section className="min-w-0 lg:col-span-3">
          {tab === 'overview' && (
            <Overview
              name={currentUser.name} orderCount={orderCount} totalSpent={totalSpent}
              wallet={currentUser.wallet} favCount={myFavorites.length} lastOrder={myOrders[0]}
              onGoOrders={() => setParams({ tab: 'orders' }, { replace: true })}
              onGoWallet={() => setParams({ tab: 'wallet' }, { replace: true })}
            />
          )}

          {tab === 'orders' && (
            <div className="space-y-3">
              <h1 className="text-base font-black text-brand-950">سفارش‌های من ({toFaDigits(orderCount)})</h1>
              {remoteOrdersLoading && <p className="rounded-2xl bg-brand-50 p-3 text-[10px] font-bold text-brand-800">در حال دریافت سفارش‌های ثبت‌شده از سرور…</p>}
              {remoteOrdersError && <p role="status" className="rounded-2xl bg-amber-50 p-3 text-[10px] font-bold text-amber-800">دریافت تاریخچهٔ سرور ناموفق بود؛ سفارش‌های همین دستگاه همچنان نمایش داده می‌شوند.</p>}
              {!remoteOrdersLoading && myOrders.length === 0 && remoteOnlyOrders.length === 0 && !remoteOrdersError && <EmptyBox text="هنوز سفارشی ثبت نکرده‌اید." action={<Link to="/shop" className="rounded-2xl bg-brand-900 px-6 py-2.5 text-[11px] font-black text-saffron-300">شروع خرید</Link>} />}
              {remoteOnlyOrders.map((o) => {
                const status = (o.status in STATUS_META ? o.status : 'pending') as OrderStatus
                return (
                  <article key={o.id} className="overflow-hidden rounded-3xl border border-brand-900/10 bg-white shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-cream px-4 py-2.5">
                      <div className="text-[10.5px]"><span className="font-mono font-black text-brand-950" dir="ltr">{o.order_number}</span><span className="mx-2 text-brand-800/40">·</span><span className="text-brand-800/70">{shamsi(new Date(o.created_at).getTime())}</span></div>
                      <span className={cx('rounded-full px-3 py-1 text-[9.5px] font-black', STATUS_META[status].cls)}>{STATUS_META[status].label}</span>
                    </div>
                    <div className="p-4">
                      <ul className="space-y-1.5 text-[11px]">
                        {o.items.map((it, i) => <li key={i} className="flex justify-between gap-2"><span>{it.title} × {toFaDigits(it.qty)}</span></li>)}
                      </ul>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-brand-900/15 pt-3">
                        <p className="text-[12px] font-black text-brand-950">مبلغ کل: {formatToman(o.total_amount)}</p>
                        <span className="text-[9.5px] font-bold text-brand-800/60">{o.payment_status === 'pending' ? 'پرداخت هنوز تأیید نشده است' : 'وضعیت پرداخت: ' + o.payment_status}</span>
                      </div>
                    </div>
                  </article>
                )
              })}
              {myOrders.map((o) => (
                <article key={o.id} className="overflow-hidden rounded-3xl border border-brand-900/10 bg-white shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-cream px-4 py-2.5">
                    <div className="text-[10.5px]"><span className="font-mono font-black text-brand-950" dir="ltr">{o.code}</span><span className="mx-2 text-brand-800/40">·</span><span className="text-brand-800/70">{shamsi(o.createdAt)}</span></div>
                    <span className={cx('rounded-full px-3 py-1 text-[9.5px] font-black', STATUS_META[o.status].cls)}>{STATUS_META[o.status].label}</span>
                  </div>
                  <div className="p-4">
                    <ul className="space-y-1.5 text-[11px]">
                      {o.items.map((it, i) => (
                        <li key={i} className="flex justify-between gap-2"><span>{it.title} × {toFaDigits(it.qty)}</span><span className="font-bold">{formatToman(it.unitPrice * it.qty)}</span></li>
                      ))}
                    </ul>
                    {/* تایم‌لاین */}
                    {STATUS_META[o.status].step >= 0 ? (
                      <ol className="mt-3 flex items-center justify-between" dir="ltr">
                        {FLOW.map((label, i) => {
                          const reached = i <= STATUS_META[o.status].step
                          return (
                            <li key={label} className="flex flex-1 flex-col items-center gap-1 text-center">
                              <span className={cx('flex h-6 w-6 items-center justify-center rounded-full border-2 transition', reached ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-brand-900/15 text-transparent')}><CheckCircle2 size={13} /></span>
                              <span className={cx('text-[8px] font-bold', reached ? 'text-emerald-800' : 'text-brand-800/40')}>{label}</span>
                            </li>
                          )
                        })}
                      </ol>
                    ) : (
                      <p className="mt-3 rounded-2xl bg-red-50 px-3 py-2 text-[10px] font-bold text-red-700">این سفارش {STATUS_META[o.status].label} است.</p>
                    )}
                    {o.trackingCode && <p className="mt-2 text-[10px] font-bold text-violet-800">کد رهگیری پستی: <code dir="ltr" className="rounded bg-violet-50 px-2 py-0.5 font-mono">{o.trackingCode}</code></p>}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-brand-900/15 pt-3">
                      <p className="text-[12px] font-black text-brand-950">مبلغ کل: {formatToman(o.total)} <span className="text-[9px] font-bold text-brand-800/50">({o.paymentMethod}{o.installment && ' — اقساطی'})</span></p>
                      <div className="flex flex-wrap gap-1.5">
                        <button onClick={() => setPrintOrder(o)} className="flex items-center gap-1 rounded-xl border border-brand-900/15 px-3 py-1.5 text-[10px] font-bold text-brand-900 hover:bg-brand-50"><Printer size={12} /> فاکتور</button>
                        <button onClick={() => { o.items.forEach((it) => addToCart(it.productId, it.qty)); openCart() }} className="flex items-center gap-1 rounded-xl border border-brand-900/15 px-3 py-1.5 text-[10px] font-bold text-brand-900 hover:bg-brand-50"><RotateCcw size={12} /> خرید مجدد</button>
                        {o.status === 'paid' && <button onClick={() => refundOrder(o.id)} className="flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-[10px] font-bold text-red-700 hover:bg-red-100"><Ban size={12} /> لغو و استرداد</button>}
                        <button onClick={() => setExpandedOrder(expandedOrder === o.id ? null : o.id)} className="flex items-center gap-1 rounded-xl border border-brand-900/15 px-3 py-1.5 text-[10px] font-bold text-brand-900 hover:bg-brand-50">جزئیات <ChevronDown size={12} className={cx('transition', expandedOrder === o.id && 'rotate-180')} /></button>
                      </div>
                    </div>
                    {expandedOrder === o.id && (
                      <div className="mt-2 rounded-2xl bg-cream p-3 text-[10.5px] leading-6 text-brand-900/85">
                        <p><b>نشانی:</b> {o.addressLine}</p>
                        <p><b>ارسال:</b> {o.shippingMethod} — {o.shippingCost === 0 ? 'رایگان' : formatToman(o.shippingCost)}</p>
                        {o.discount > 0 && <p><b>تخفیف:</b> {formatToman(o.discount)}</p>}
                        {o.note && <p><b>یادداشت:</b> {o.note}</p>}
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}

          {tab === 'wallet' && <WalletTab userId={currentUser.id} balance={currentUser.wallet} txs={walletTxs.filter((t) => t.userId === currentUser.id)} onCharge={walletCharge} />}
          {tab === 'addresses' && <AddressesTab userId={currentUser.id} addresses={currentUser.addresses} onSave={saveAddresses} />}
          {tab === 'favorites' && (
            <div>
              <h1 className="mb-3 text-base font-black text-brand-950">علاقه‌مندی‌های من ({toFaDigits(myFavorites.length)})</h1>
              {myFavorites.length === 0
                ? <EmptyBox text="هنوز محصولی نشان‌کردن نکرده‌ای!" action={<Link to="/shop" className="rounded-2xl bg-brand-900 px-6 py-2.5 text-[11px] font-black text-saffron-300">سر بزن به فروشگاه</Link>} />
                : <div className="grid grid-cols-2 gap-3 md:grid-cols-3">{myFavorites.map((p) => p && <ProductCard key={p.id} product={p} compact />)}</div>}
            </div>
          )}
          {tab === 'tickets' && <TicketsTab tickets={myTickets} onCreate={createTicket} onReply={replyTicket} onClose={closeTicket} />}
          {tab === 'profile' && <ProfileTab user={currentUser} onSave={updateProfile} />}
        </section>
      </div>

      {/* ===== فاکتور قابل چاپ ===== */}
      {printOrder && (
        <div className="invoice-print fixed inset-0 z-[60] overflow-auto bg-white p-6 text-right" dir="rtl">
          <div className="mx-auto max-w-2xl border border-slate-300 p-6">
            <div className="flex items-center justify-between border-b-2 border-slate-800 pb-3">
              <div className="flex items-center gap-2"><img src="/favicon.svg" className="h-12 w-12" alt="یه جا" /><div><p className="text-xl font-black">فروشگاه اینترنتی «یه جا»</p><p className="text-[10px] text-slate-500">yehja.ir — 021-91009100</p></div></div>
              <div className="text-left"><p className="text-sm font-black">فاکتور فروش</p><p className="font-mono text-[11px]" dir="ltr">{printOrder.code}</p><p className="text-[10px] text-slate-500">{shamsiTime(printOrder.createdAt)}</p></div>
            </div>
            <table className="mt-4 w-full text-[11px]">
              <thead><tr className="border-b border-slate-400 text-right"><th className="py-1.5">کالا</th><th>تعداد</th><th>فی (تومان)</th><th>جمع</th></tr></thead>
              <tbody>
                {printOrder.items.map((it, i) => (
                  <tr key={i} className="border-b border-slate-200"><td className="py-1.5">{it.title}</td><td>{toFaDigits(it.qty)}</td><td>{formatNumberFa(it.unitPrice)}</td><td>{formatNumberFa(it.unitPrice * it.qty)}</td></tr>
                ))}
              </tbody>
            </table>
            <div className="mt-3 space-y-1 text-[11px]">
              <p>جمع جزء: {formatToman(printOrder.subtotal)}</p>
              <p>ارسال ({printOrder.shippingMethod}): {printOrder.shippingCost === 0 ? 'رایگان' : formatToman(printOrder.shippingCost)}</p>
              {printOrder.discount > 0 && <p>تخفیف: −{formatToman(printOrder.discount)}</p>}
              <p className="border-t border-slate-400 pt-1 text-base font-black">مبلغ کل: {formatToman(printOrder.total)}</p>
              <p>روش پرداخت: {printOrder.paymentMethod}{printOrder.installment ? ' (اقساطی)' : ''}</p>
              <p className="text-slate-600">نشانی: {printOrder.addressLine}</p>
              {printOrder.trackingCode && <p className="text-slate-600">کد رهگیری: {printOrder.trackingCode}</p>}
            </div>
            <p className="mt-4 border-t border-slate-300 pt-2 text-center text-[9px] text-slate-500">از خرید شما سپاسگزاریم — یه جا | همه‌چیز، یه جا</p>
          </div>
          <button onClick={() => setPrintOrder(null)} className="print:hidden mx-auto mt-4 block rounded-2xl bg-slate-800 px-6 py-2.5 text-[12px] font-black text-white">بستن فاکتور ✕</button>
        </div>
      )}
    </div>
  )
}

function Overview({ name, orderCount, totalSpent, wallet, favCount, lastOrder, onGoOrders, onGoWallet }: {
  name: string; orderCount: number; totalSpent: number; wallet: number; favCount: number
  lastOrder?: Order; onGoOrders: () => void; onGoWallet: () => void
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-gradient-to-l from-brand-900 to-brand-950 p-6 text-cream">
        <p className="text-[10px] font-bold uppercase tracking-widest text-saffron-400">خوش آمدید</p>
        <h1 className="mt-1 text-2xl font-black">سلام {name.split(' ')[0]} عزیز 👋</h1>
        <p className="mt-1 text-[11px] text-cream/70">وضعیت حساب و سفارش‌هایت را همینجا ببین.</p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[{ n: toFaDigits(orderCount), l: 'سفارش' }, { n: formatToman(totalSpent).replace(' تومان', ''), l: 'مجموع خرید (تومان)' }, { n: formatToman(wallet).replace(' تومان', ''), l: 'موجودی کیف پول' }, { n: toFaDigits(favCount), l: 'علاقه‌مندی' }].map((s, i) => (
          <div key={i} className="rounded-3xl border border-brand-900/10 bg-white p-4 text-center shadow-sm"><p className="text-lg font-black text-brand-950">{s.n}</p><p className="text-[9px] font-bold text-brand-800/60">{s.l}</p></div>
        ))}
      </div>
      {lastOrder && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm">
          <div className="text-[11px]"><p className="font-black text-brand-950">آخرین سفارش: <code dir="ltr" className="font-mono">{lastOrder.code}</code></p><p className="text-brand-800/65">{shamsiTime(lastOrder.createdAt)} · وضعیت: <b>{STATUS_META[lastOrder.status].label}</b></p></div>
          <div className="flex gap-2"><button onClick={onGoOrders} className="rounded-2xl bg-brand-900 px-4 py-2 text-[10.5px] font-black text-saffron-300 hover:bg-brand-800">همه سفارش‌ها</button><button onClick={onGoWallet} className="rounded-2xl border border-brand-900/15 px-4 py-2 text-[10.5px] font-bold text-brand-900 hover:bg-brand-50">شارژ کیف پول</button></div>
        </div>
      )}
    </div>
  )
}

function WalletTab({ userId, balance, txs, onCharge }: { userId: string; balance: number; txs: { id: string; type: string; amount: number; title: string; createdAt: number }[]; onCharge: (userId: string, amount: number, title: string) => void }) {
  const [amount, setAmount] = useState(250000)
  const typeIcon: Record<string, string> = { charge: '💰', purchase: '🛍️', refund: '↩️', adjust: '🛠' }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-l from-saffron-500 to-saffron-600 p-6 text-brand-950">
        <div><p className="text-[10px] font-black uppercase tracking-widest">موجودی کیف پول</p><p className="mt-1 text-3xl font-black">{formatToman(balance)}</p></div>
        <Wallet size={52} strokeWidth={1.4} className="opacity-70" />
      </div>
      <div className="rounded-3xl border border-brand-900/10 bg-white p-5 shadow-sm">
        <h2 className="text-[12px] font-black text-brand-950">شارژ کیف پول (درگاه آزمایشی)</h2>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[100000, 250000, 500000, 1000000].map((v) => (
            <button key={v} onClick={() => setAmount(v)} className={cx('rounded-2xl border px-4 py-2 text-[10.5px] font-black transition', amount === v ? 'border-brand-900 bg-brand-900 text-saffron-300' : 'border-brand-900/15 text-brand-900 hover:bg-brand-50')}>{formatToman(v)}</button>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          <input type="number" dir="ltr" min={10000} step={10000} value={amount} onChange={(e) => setAmount(Number(e.target.value))} aria-label="مبلغ دلخواه شارژ" className="h-12 min-w-0 flex-1 rounded-2xl border border-brand-900/15 bg-cream px-4 text-left font-mono outline-none focus:border-saffron-500" />
          <button onClick={() => onCharge(userId, amount, 'شارژ کیف پول از درگاه آزمایشی')} className="h-12 shrink-0 rounded-2xl bg-brand-950 px-6 text-[12px] font-black text-saffron-300 hover:bg-brand-800">شارژ ✓</button>
        </div>
      </div>
      <div className="overflow-hidden rounded-3xl border border-brand-900/10 bg-white shadow-sm">
        <h2 className="border-b border-brand-900/10 bg-cream px-5 py-3 text-[12px] font-black text-brand-950">تراکنش‌ها</h2>
        <ul className="divide-y divide-brand-900/5">
          {txs.length === 0 && <li className="p-6 text-center text-[11px] text-brand-800/55">تراکنشی ثبت نشده است.</li>}
          {txs.map((t) => (
            <li key={t.id} className="flex items-center gap-3 px-5 py-3 text-[11px]">
              <span className="text-lg">{typeIcon[t.type] ?? '•'}</span>
              <span className="min-w-0 flex-1"><span className="block font-bold text-brand-950">{t.title}</span><span className="text-[9px] text-brand-800/55">{shamsiTime(t.createdAt)}</span></span>
              <span className={cx('font-mono font-black', t.amount >= 0 ? 'text-emerald-700' : 'text-red-600')} dir="ltr">{t.amount >= 0 ? '+' : ''}{formatNumberFa(Math.abs(t.amount))}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function AddressesTab({ userId, addresses, onSave }: { userId: string; addresses: Address[]; onSave: (userId: string, a: Address[]) => void }) {
  const [form, setForm] = useState<Address | null>(null)
  const { toast } = useApp()
  const blank: Address = { id: uid('ad'), title: '', province: 'تهران', city: 'تهران', line: '', postal: '', receiver: '', phone: '', isDefault: addresses.length === 0 }
  const save = () => {
    if (!form) return
    if (!form.line.trim() || !form.receiver.trim() || !form.phone.trim()) { toast('نشانی، گیرنده و تلفن الزامی است.', 'warn'); return }
    const exists = addresses.some((a) => a.id === form.id)
    let list = exists ? addresses.map((a) => (a.id === form.id ? form : a)) : [...addresses, form]
    if (form.isDefault) list = list.map((a) => ({ ...a, isDefault: a.id === form.id }))
    onSave(userId, list); setForm(null)
  }
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h1 className="text-base font-black text-brand-950">نشانی‌های من ({toFaDigits(addresses.length)})</h1>
        <button onClick={() => setForm(blank)} className="flex items-center gap-1.5 rounded-2xl bg-brand-900 px-4 py-2 text-[10.5px] font-black text-saffron-300 hover:bg-brand-800"><Plus size={14} /> نشانی جدید</button>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {addresses.map((a) => (
          <div key={a.id} className="rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm">
            <p className="flex items-center gap-2 text-[12px] font-black text-brand-950"><MapPin size={14} className="text-saffron-600" />{a.title || 'نشانی'}{a.isDefault && <span className="rounded-full bg-saffron-400/30 px-2 py-0.5 text-[8.5px] font-black text-saffron-800">پیش‌فرض</span>}</p>
            <p className="mt-1.5 text-[10.5px] leading-6 text-brand-900/85">{a.province}، {a.city}، {a.line}<br />{a.receiver} — <span dir="ltr">{toFaDigits(a.phone)}</span>{a.postal && <> · کدپستی {toFaDigits(a.postal)}</>}</p>
            <div className="mt-2 flex gap-1.5">
              <button onClick={() => setForm(a)} className="rounded-xl border border-brand-900/15 px-3 py-1.5 text-[10px] font-bold hover:bg-brand-50">ویرایش</button>
              {!a.isDefault && <button onClick={() => onSave(userId, addresses.map((x) => ({ ...x, isDefault: x.id === a.id })))} className="rounded-xl border border-brand-900/15 px-3 py-1.5 text-[10px] font-bold hover:bg-brand-50">پیش‌فرض کن</button>}
              <button onClick={() => onSave(userId, addresses.filter((x) => x.id !== a.id))} aria-label="حذف نشانی" className="rounded-xl border border-red-200 p-1.5 text-red-600 hover:bg-red-50"><Trash2 size={14} /></button>
            </div>
          </div>
        ))}
        {addresses.length === 0 && <EmptyBox text="نشانی‌ای ثبت نکرده‌اید." />}
      </div>
      {form && (
        <div className="mt-3 grid gap-2 rounded-3xl border border-saffron-500/40 bg-saffron-400/5 p-4 sm:grid-cols-2">
          <input placeholder="عنوان (خانه…)" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={fieldCls} />
          <input placeholder="نام گیرنده *" value={form.receiver} onChange={(e) => setForm({ ...form, receiver: e.target.value })} className={fieldCls} />
          <input placeholder="تلفن *" dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={fieldCls + ' text-left'} />
          <input placeholder="کد پستی" dir="ltr" value={form.postal} onChange={(e) => setForm({ ...form, postal: e.target.value })} className={fieldCls + ' text-left'} />
          <select value={form.province} onChange={(e) => setForm({ ...form, province: e.target.value, city: PROVINCES[e.target.value]?.[0] ?? '' })} className={fieldCls}>{Object.keys(PROVINCES).map((p) => <option key={p}>{p}</option>)}</select>
          <select value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className={fieldCls}>{(PROVINCES[form.province] ?? []).map((c) => <option key={c}>{c}</option>)}</select>
          <input placeholder="نشانی کامل *" value={form.line} onChange={(e) => setForm({ ...form, line: e.target.value })} className={fieldCls + ' sm:col-span-2'} />
          <label className="flex items-center gap-2 text-[11px] font-bold text-brand-900 sm:col-span-2"><input type="checkbox" className="accent-emerald-700" checked={form.isDefault} onChange={(e) => setForm({ ...form, isDefault: e.target.checked })} /> تنظیم به‌عنوان نشانی پیش‌فرض</label>
          <div className="flex gap-2 sm:col-span-2"><button onClick={save} className="rounded-2xl bg-brand-900 px-6 py-2.5 text-[11px] font-black text-saffron-300">ذخیره</button><button onClick={() => setForm(null)} className="rounded-2xl border border-brand-900/15 px-6 py-2.5 text-[11px] font-bold">انصراف</button></div>
        </div>
      )}
    </div>
  )
}

function TicketsTab({ tickets, onCreate, onReply, onClose }: { tickets: import('../types').Ticket[]; onCreate: (s: string, b: string) => void; onReply: (id: string, from: 'user' | 'admin', body: string) => void; onClose: (id: string) => void }) {
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [reply, setReply] = useState('')
  return (
    <div>
      <h1 className="mb-3 text-base font-black text-brand-950">پشتیبانی و تیکت‌ها</h1>
      <form onSubmit={(e) => { e.preventDefault(); if (subject.trim() && body.trim()) { onCreate(subject.trim(), body.trim()); setSubject(''); setBody('') } }} className="rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm">
        <p className="text-[11.5px] font-black text-brand-950">تیکت جدید</p>
        <input value={subject} onChange={(e) => setSubject(e.target.value)} required placeholder="موضوع (مثلاً پیگیری سفارش…)" className={fieldCls + ' mt-2'} />
        <textarea value={body} onChange={(e) => setBody(e.target.value)} required rows={3} placeholder="متن پیام شما…" className="mt-2 w-full rounded-2xl border border-brand-900/15 bg-cream p-3 text-[11.5px] leading-6 outline-none focus:border-saffron-500" />
        <button type="submit" className="mt-2 flex items-center gap-1.5 rounded-2xl bg-brand-900 px-6 py-2.5 text-[11px] font-black text-saffron-300 hover:bg-brand-800"><Send size={14} /> ارسال تیکت</button>
      </form>
      <ul className="mt-4 space-y-2">
        {tickets.length === 0 && <EmptyBox text="هنوز تیکتی ثبت نکرده‌اید." />}
        {tickets.map((t) => (
          <li key={t.id} className="overflow-hidden rounded-3xl border border-brand-900/10 bg-white shadow-sm">
            <button onClick={() => setOpenId(openId === t.id ? null : t.id)} className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-right">
              <span className="text-[11.5px] font-black text-brand-950">{t.subject}</span>
              <span className="flex items-center gap-2"><span className={cx('rounded-full px-2.5 py-0.5 text-[9px] font-black', t.status === 'open' ? 'bg-amber-100 text-amber-800' : t.status === 'answered' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600')}>{t.status === 'open' ? 'در انتظار پاسخ' : t.status === 'answered' ? 'پاسخ داده شد' : 'بسته شد'}</span><ChevronDown size={15} className={cx('transition', openId === t.id && 'rotate-180')} /></span>
            </button>
            {openId === t.id && (
              <div className="border-t border-brand-900/8 p-4">
                <p className="rounded-2xl bg-cream p-3 text-[11px] leading-6"><b>شما:</b> {t.body}</p>
                {t.replies.map((r, i) => (
                  <p key={i} className={cx('mt-2 rounded-2xl p-3 text-[11px] leading-6', r.from === 'admin' ? 'bg-brand-50 border border-brand-100' : 'bg-cream')}><b>{r.from === 'admin' ? 'پشتیبانی یه جا:' : 'شما:'}</b> {r.body}</p>
                ))}
                {t.status !== 'closed' && (
                  <form onSubmit={(e) => { e.preventDefault(); if (reply.trim()) { onReply(t.id, 'user', reply.trim()); setReply('') } }} className="mt-2 flex gap-2">
                    <input value={reply} onChange={(e) => setReply(e.target.value)} placeholder="پاسخ شما…" className={fieldCls + ' flex-1'} />
                    <button type="submit" aria-label="ارسال پاسخ" className="rounded-xl bg-brand-900 px-4 text-saffron-300"><Send size={16} /></button>
                    <button type="button" onClick={() => onClose(t.id)} className="rounded-xl border border-brand-900/15 px-3 text-[10px] font-bold text-brand-800 hover:bg-brand-50">بستن تیکت</button>
                  </form>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

function ProfileTab({ user, onSave }: { user: import('../types').User; onSave: (id: string, patch: Partial<import('../types').User>) => void }) {
  const [name, setName] = useState(user.name)
  const [mobile, setMobile] = useState(user.mobile)
  const [newPass, setNewPass] = useState('')
  const { toast } = useApp()
  return (
    <form onSubmit={(e) => {
      e.preventDefault()
      const patch: Partial<import('../types').User> = { name: name.trim(), mobile: mobile.trim() }
      if (newPass) { if (newPass.length < 6) { toast('رمز جدید حداقل ۶ کاراکتر باشد.', 'warn'); return } patch.password = newPass }
      onSave(user.id, patch); setNewPass('')
    }} className="max-w-lg rounded-3xl border border-brand-900/10 bg-white p-6 shadow-sm">
      <h1 className="text-base font-black text-brand-950">پروفایل من</h1>
      <label className="mt-4 block text-[10.5px] font-black text-brand-900/75">نام و نام خانوادگی<input value={name} onChange={(e) => setName(e.target.value)} className={fieldCls + ' mt-1'} /></label>
      <label className="mt-2 block text-[10.5px] font-black text-brand-900/75">ایمیل<input value={user.email} disabled dir="ltr" className={fieldCls + ' mt-1 text-left opacity-60'} /></label>
      <label className="mt-2 block text-[10.5px] font-black text-brand-900/75">موبایل<input value={mobile} onChange={(e) => setMobile(e.target.value)} dir="ltr" className={fieldCls + ' mt-1 text-left font-mono'} /></label>
      <label className="mt-2 block text-[10.5px] font-black text-brand-900/75">رمز عبور جدید (اختیاری)<input type="password" value={newPass} onChange={(e) => setNewPass(e.target.value)} dir="ltr" placeholder="بدون تغییر بماند خالی بگذارید" className={fieldCls + ' mt-1 text-left font-mono'} /></label>
      <button type="submit" className="mt-4 rounded-2xl bg-brand-950 px-8 py-3 text-[12px] font-black text-saffron-300 hover:bg-brand-800">ذخیره تغییرات</button>
    </form>
  )
}

function EmptyBox({ text, action }: { text: string; action?: React.ReactNode }) {
  return <div className="rounded-3xl border border-dashed border-brand-900/20 bg-white p-10 text-center"><p className="text-[12px] font-bold text-brand-800/65">{text}</p>{action && <div className="mt-3">{action}</div>}</div>
}

const fieldCls = 'h-10 w-full rounded-xl border border-brand-900/15 bg-cream px-3 text-[11px] outline-none focus:border-saffron-500'
