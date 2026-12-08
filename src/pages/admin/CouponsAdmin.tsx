import { useState } from 'react'
import { TicketPercent, Plus, Trash2, X } from 'lucide-react'
import { useApp } from '../../store/AppContext'
import { cx, formatToman, toFaDigits, uid } from '../../lib/format'
import type { Coupon } from '../../types'

export default function CouponsAdmin() {
  const { coupons, saveCoupon, deleteCoupon, toast } = useApp()
  const [editing, setEditing] = useState<Coupon | null>(null)

  const blank: Coupon = { id: uid('cp'), code: '', type: 'percent', value: 10, min: 0, maxUses: 100, used: 0, active: true, expiresAt: '1405/12/29' }

  const save = () => {
    if (!editing) return
    if (!editing.code.trim() || editing.value <= 0) { toast('کد و مقدار معتبر الزامی است.', 'warn'); return }
    saveCoupon({ ...editing, code: editing.code.trim().toUpperCase() })
    setEditing(null)
  }

  return (
    <div className="max-w-3xl space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="flex items-center gap-2 text-base font-black text-brand-950"><TicketPercent size={18} className="text-saffron-600" /> کوپن‌های تخفیف</h1>
        <button onClick={() => setEditing({ ...blank })} className="flex h-10 items-center gap-1.5 rounded-2xl bg-brand-900 px-4 text-[10.5px] font-black text-saffron-300 hover:bg-brand-800"><Plus size={15} /> کوپن جدید</button>
      </div>
      <div className="overflow-x-auto rounded-3xl border border-brand-900/10 bg-white shadow-sm">
        <table className="w-full min-w-[560px] text-right text-[11px]">
          <thead className="bg-cream text-[9px] uppercase text-brand-800/55"><tr><th className="px-4 py-2.5">کد</th><th className="px-4 py-2.5">نوع و مقدار</th><th className="px-4 py-2.5">حداقل خرید</th><th className="px-4 py-2.5">مصرف</th><th className="px-4 py-2.5">وضعیت</th><th className="px-4 py-2.5"></th></tr></thead>
          <tbody className="divide-y divide-brand-900/5">
            {coupons.map((c) => (
              <tr key={c.id} className="hover:bg-brand-50/40">
                <td className="px-4 py-2.5 font-mono font-black tracking-wider text-brand-950" dir="ltr">{c.code}</td>
                <td className="px-4 py-2.5">{c.type === 'percent' ? `٪${toFaDigits(c.value)} تخفیف` : `${formatToman(c.value)} تخفیف`}</td>
                <td className="px-4 py-2.5">{c.min > 0 ? formatToman(c.min) : '—'}</td>
                <td className="px-4 py-2.5">{toFaDigits(c.used)} / {toFaDigits(c.maxUses)}</td>
                <td className="px-4 py-2.5"><button onClick={() => saveCoupon({ ...c, active: !c.active })} role="switch" aria-checked={c.active} className={cx('h-6 w-11 rounded-full p-0.5 transition', c.active ? 'bg-emerald-600' : 'bg-brand-900/15')}><span className={cx('block h-5 w-5 rounded-full bg-white shadow transition-transform', c.active && '-translate-x-5')} /></button></td>
                <td className="px-4 py-2.5"><div className="flex justify-end gap-1"><button onClick={() => setEditing(c)} className="rounded-xl border border-brand-900/15 px-3 py-1.5 text-[9.5px] font-bold hover:bg-brand-50">ویرایش</button><button onClick={() => deleteCoupon(c.id)} aria-label="حذف کوپن" className="rounded-xl border border-red-200 p-1.5 text-red-600 hover:bg-red-50"><Trash2 size={14} /></button></div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-950/60 backdrop-blur-sm p-4" role="dialog" aria-modal="true" aria-label="کوپن">
          <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between"><h2 className="text-[13px] font-black">{coupons.some((c) => c.id === editing.id) ? 'ویرایش کوپن' : 'کوپن جدید'}</h2><button onClick={() => setEditing(null)} aria-label="بستن" className="rounded-xl p-2 hover:bg-brand-50"><X size={17} /></button></div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <input placeholder="کد (مثلاً YEHJA10) *" dir="ltr" value={editing.code} onChange={(e) => setEditing({ ...editing, code: e.target.value.toUpperCase() })} className={fCls + ' col-span-2 text-left font-mono uppercase'} autoFocus />
              <select value={editing.type} onChange={(e) => setEditing({ ...editing, type: e.target.value as Coupon['type'] })} className={fCls} aria-label="نوع تخفیف"><option value="percent">درصدی (٪)</option><option value="fixed">مبلغ ثابت (تومان)</option></select>
              <label className="text-[9.5px] font-bold text-brand-800/70">مقدار{editing.type === 'percent' ? ' (٪)' : ' (تومان)'}<input type="number" min={1} dir="ltr" value={editing.value} onChange={(e) => setEditing({ ...editing, value: Number(e.target.value) })} className={fCls + ' mt-0.5 text-left font-mono'} /></label>
              <label className="text-[9.5px] font-bold text-brand-800/70">حداقل خرید (تومان)<input type="number" min={0} dir="ltr" value={editing.min} onChange={(e) => setEditing({ ...editing, min: Number(e.target.value) })} className={fCls + ' mt-0.5 text-left font-mono'} /></label>
              <label className="text-[9.5px] font-bold text-brand-800/70">سقف تعداد مصرف<input type="number" min={1} dir="ltr" value={editing.maxUses} onChange={(e) => setEditing({ ...editing, maxUses: Number(e.target.value) })} className={fCls + ' mt-0.5 text-left font-mono'} /></label>
              <input placeholder="انقضا (مثلاً 1405/12/29)" value={editing.expiresAt} onChange={(e) => setEditing({ ...editing, expiresAt: e.target.value })} className={fCls + ' col-span-2'} />
            </div>
            <div className="mt-4 flex gap-2"><button onClick={save} className="flex-1 rounded-2xl bg-brand-950 py-3 text-[12px] font-black text-saffron-300">ذخیره کوپن ✓</button><button onClick={() => setEditing(null)} className="rounded-2xl border border-brand-900/15 px-5 text-[11px] font-bold">انصراف</button></div>
          </div>
        </div>
      )}
    </div>
  )
}

const fCls = 'h-11 w-full rounded-2xl border border-brand-900/15 bg-cream px-3 text-[11px] outline-none focus:border-saffron-500'
