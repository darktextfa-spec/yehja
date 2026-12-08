import { useState } from 'react'
import { Users, Ban, CheckCircle2, Wallet, X } from 'lucide-react'
import { useApp } from '../../store/AppContext'
import { cx, formatToman, toFaDigits, shamsi } from '../../lib/format'

export default function CustomersAdmin() {
  const { users, orders, toggleBlockUser, adjustWallet, toast } = useApp()
  const [walletFor, setWalletFor] = useState<string | null>(null)
  const [amount, setAmount] = useState('')
  const [title, setTitle] = useState('')

  const customers = users.filter((u) => u.role === 'customer')
  const target = walletFor ? users.find((u) => u.id === walletFor) : null

  const submitAdjust = () => {
    const v = Number(amount)
    if (!walletFor || Number.isNaN(v) || v === 0) { toast('مبلغ معتبر وارد کنید (مثبت یا منفی).', 'warn'); return }
    adjustWallet(walletFor, v, title.trim() || 'اصلاح دستی کیف پول (مدیریت)')
    setWalletFor(null); setAmount(''); setTitle('')
  }

  return (
    <div className="space-y-3">
      <h1 className="flex items-center gap-2 text-base font-black text-brand-950"><Users size={18} className="text-saffron-600" /> مشتریان ({toFaDigits(customers.length)})</h1>
      <div className="overflow-x-auto rounded-3xl border border-brand-900/10 bg-white shadow-sm">
        <table className="w-full min-w-[680px] text-right text-[10.5px]">
          <thead className="bg-cream text-[9px] uppercase text-brand-800/55"><tr><th className="px-4 py-2.5">مشتری</th><th className="px-4 py-2.5">موبایل</th><th className="px-4 py-2.5">عضویت</th><th className="px-4 py-2.5">سفارش</th><th className="px-4 py-2.5">کیف پول</th><th className="px-4 py-2.5">وضعیت</th><th className="px-4 py-2.5"></th></tr></thead>
          <tbody className="divide-y divide-brand-900/5">
            {customers.map((u) => {
              const orderCount = orders.filter((o) => o.userId === u.id).length
              return (
                <tr key={u.id} className={cx('hover:bg-brand-50/40', u.blocked && 'bg-red-50/40')}>
                  <td className="px-4 py-2.5"><div className="flex items-center gap-2"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-800 text-[12px] font-black text-saffron-300">{u.name.charAt(0)}</span><span><span className="block font-black text-brand-950">{u.name}</span><span className="text-[8.5px] text-brand-800/55" dir="ltr">{u.email}</span></span></div></td>
                  <td className="px-4 py-2.5 font-mono" dir="ltr">{toFaDigits(u.mobile)}</td>
                  <td className="px-4 py-2.5">{shamsi(u.createdAt, { year: 'numeric', month: 'short' })}</td>
                  <td className="px-4 py-2.5">{toFaDigits(orderCount)}</td>
                  <td className="px-4 py-2.5 font-bold">{formatToman(u.wallet)}</td>
                  <td className="px-4 py-2.5">{u.blocked ? <span className="rounded-full bg-red-100 px-2 py-0.5 text-[8.5px] font-black text-red-700">مسدود</span> : <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[8.5px] font-black text-emerald-800">فعال</span>}</td>
                  <td className="px-4 py-2.5">
                    <div className="flex justify-end gap-1">
                      <button onClick={() => { setWalletFor(u.id); setAmount(''); setTitle('') }} className="flex items-center gap-1 rounded-xl border border-brand-900/15 px-2.5 py-1.5 text-[9.5px] font-bold hover:bg-brand-50"><Wallet size={12} /> کیف پول</button>
                      <button onClick={() => toggleBlockUser(u.id)} className={cx('flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[9.5px] font-bold', u.blocked ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-700')}>{u.blocked ? <><CheckCircle2 size={12} /> رفع مسدودی</> : <><Ban size={12} /> مسدودسازی</>}</button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* مودال اصلاح کیف پول */}
      {target && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-950/60 backdrop-blur-sm p-4" role="dialog" aria-modal="true" aria-label="اصلاح کیف پول">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between"><h2 className="text-[13px] font-black">اصلاح کیف پول — {target.name}</h2><button onClick={() => setWalletFor(null)} aria-label="بستن" className="rounded-xl p-2 hover:bg-brand-50"><X size={17} /></button></div>
            <p className="mt-1 text-[10px] text-brand-800/60">موجودی فعلی: {formatToman(target.wallet)} — برای کسر، عدد منفی وارد کنید.</p>
            <input type="number" dir="ltr" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="مثلاً 500000 یا -100000" autoFocus className="mt-3 h-12 w-full rounded-2xl border border-brand-900/15 bg-cream px-4 text-left font-mono outline-none focus:border-saffron-500" />
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="شرح (اختیاری)" className="mt-2 h-11 w-full rounded-2xl border border-brand-900/15 bg-cream px-4 text-[11px] outline-none focus:border-saffron-500" />
            <div className="mt-3 flex gap-2"><button onClick={submitAdjust} className="flex-1 rounded-2xl bg-brand-950 py-3 text-[12px] font-black text-saffron-300">اعمال اصلاح</button><button onClick={() => setWalletFor(null)} className="rounded-2xl border border-brand-900/15 px-5 text-[11px] font-bold">انصراف</button></div>
          </div>
        </div>
      )}
    </div>
  )
}
