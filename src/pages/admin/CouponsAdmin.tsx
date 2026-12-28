import { useCallback, useEffect, useState } from 'react'
import { TicketPercent, Plus, Trash2, X, RefreshCw, ShieldAlert } from 'lucide-react'
import { useApp } from '../../store/AppContext'
import { cx, formatToman, toFaDigits } from '../../lib/format'
import { adminApi, type RemoteCoupon, type CouponSaveInput } from '../../lib/adminApi'

// نمای یکپارچهٔ کوپن — همهٔ فیلدها از پاسخ سرور می‌آیند؛ شمارندهٔ مصرف (usedCount) فقط-خواندنی است.
interface CouponView {
  id: string
  code: string
  type: 'percent' | 'fixed'
  value: number
  title: string
  minOrderAmount: number
  maxDiscountAmount: number
  usageLimit: number
  maxUsesPerPhone: number
  audience: 'all' | 'new' | 'phone'
  phones: string[]
  isActive: boolean
  usedCount: number
  expiresAt: string | null
}

const num = (v: unknown, fallback = 0): number => {
  const n = Number(v)
  return Number.isFinite(n) ? n : fallback
}
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback)

function fromRemote(r: RemoteCoupon): CouponView {
  const d = (r.data ?? {}) as Record<string, unknown>
  const audience = d.audience === 'phone' || d.audience === 'new' ? d.audience : 'all'
  return {
    id: r.id,
    code: r.code,
    type: d.type === 'fixed' ? 'fixed' : 'percent',
    value: num(d.value),
    title: str(d.title) || r.code,
    minOrderAmount: num(d.minOrderAmount),
    maxDiscountAmount: num(d.maxDiscountAmount),
    usageLimit: num(d.usageLimit),
    maxUsesPerPhone: num(d.maxUsesPerPhone),
    audience,
    phones: Array.isArray(d.phones) ? (d.phones as unknown[]).map(String) : [],
    isActive: r.is_active !== false,
    usedCount: Math.max(0, Math.floor(num(d.usedCount))),
    expiresAt: typeof d.expiresAt === 'string' ? d.expiresAt : null,
  }
}

const blankForm = (): CouponSaveInput & { isNew: boolean; usedCount: number } => ({
  isNew: true,
  usedCount: 0,
  code: '',
  title: '',
  type: 'percent',
  value: 10,
  minOrderAmount: 0,
  maxDiscountAmount: 0,
  usageLimit: 100,
  maxUsesPerPhone: 0,
  audience: 'all',
  phones: [],
  isActive: true,
  expiresAt: null,
})

export default function CouponsAdmin() {
  const { toast } = useApp()
  const [coupons, setCoupons] = useState<CouponView[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [editing, setEditing] = useState<(CouponSaveInput & { isNew: boolean; usedCount: number }) | null>(null)
  const [phonesText, setPhonesText] = useState('')

  const load = useCallback(() => {
    setState('loading'); setError('')
    adminApi.coupons()
      .then((r) => { setCoupons(r.coupons.map(fromRemote)); setState('ready') })
      .catch((e: Error) => { setError(e.message); setState('error') })
  }, [])

  useEffect(() => { load() }, [load])

  const openEdit = (c: CouponView | null) => {
    if (!c) { setEditing(blankForm()); setPhonesText(''); return }
    setEditing({
      isNew: false, usedCount: c.usedCount, id: c.id, code: c.code, title: c.title, type: c.type, value: c.value,
      minOrderAmount: c.minOrderAmount, maxDiscountAmount: c.maxDiscountAmount,
      usageLimit: c.usageLimit, maxUsesPerPhone: c.maxUsesPerPhone,
      audience: c.audience, phones: c.phones, isActive: c.isActive,
      expiresAt: c.expiresAt,
    })
    setPhonesText(c.phones.join('\n'))
  }

  const save = async () => {
    if (!editing || saving) return
    const code = editing.code.trim().toUpperCase()
    if (!/^[A-Z0-9_-]{3,32}$/.test(code)) { toast('کد کوپن معتبر نیست (۳ تا ۳۲ کاراکتر: A-Z، عدد، خط تیره).', 'warn'); return }
    if (editing.type === 'percent' ? editing.value < 1 || editing.value > 100 : editing.value < 1000) {
      toast(editing.type === 'percent' ? 'درصد باید بین ۱ تا ۱۰۰ باشد.' : 'مبلغ کوپن حداقل ۱٬۰۰۰ تومان است.', 'warn'); return
    }
    if (!Number.isInteger(editing.usageLimit) || editing.usageLimit < 0) { toast('ظرفیت استفاده باید عدد صحیح ≥ ۰ باشد (۰ = بدون سقف).', 'warn'); return }
    const phones = [...new Set(phonesText.split(/[\n,،]+/).map((x) => x.trim()).filter(Boolean))]
    if (editing.audience === 'phone' && phones.length === 0) { toast('برای کوپن شمارهٔ خاص، حداقل یک شمارهٔ معتبر وارد کنید.', 'warn'); return }
    setSaving(true)
    try {
      const payload: CouponSaveInput = {
        ...(editing.isNew ? {} : { id: editing.id }),
        code,
        title: editing.title?.trim() || code,
        type: editing.type,
        value: Math.round(editing.value),
        minOrderAmount: Math.max(0, Math.round(editing.minOrderAmount) || 0),
        maxDiscountAmount: Math.max(0, Math.round(editing.maxDiscountAmount) || 0),
        usageLimit: editing.usageLimit,
        maxUsesPerPhone: Math.max(0, Math.min(100, Math.round(editing.maxUsesPerPhone) || 0)),
        audience: editing.audience,
        phones: editing.audience === 'phone' ? phones : [],
        isActive: editing.isActive,
        expiresAt: editing.expiresAt ? new Date(editing.expiresAt).toISOString() : null,
      }
      const res = await adminApi.couponSave(payload)
      const view = fromRemote(res.coupon)
      setCoupons((list) => editing.isNew
        ? [view, ...list.filter((c) => c.code !== view.code)]
        : list.map((c) => (c.id === view.id ? view : c)))
      toast(editing.isNew ? `کوپن ${view.code} ایجاد شد.` : `کوپن ${view.code} ذخیره شد.`)
      setEditing(null)
    } catch (e) {
      // پیام سرور (از جمله خطای هم‌زمانی P0011/P0012) مستقیم نمایش داده می‌شود و فهرست تازه‌سازی می‌شود
      toast((e as Error).message || 'ذخیرهٔ کوپن ناموفق بود.', 'warn')
      load()
    } finally {
      setSaving(false)
    }
  }

  const toggle = async (c: CouponView) => {
    setBusyId(c.id)
    try {
      const res = await adminApi.couponToggle(c.id, !c.isActive)
      const view = fromRemote(res.coupon)
      setCoupons((list) => list.map((x) => (x.id === view.id ? view : x)))
      toast(view.isActive ? `کوپن ${view.code} فعال شد.` : `کوپن ${view.code} غیرفعال شد.`)
    } catch (e) {
      toast((e as Error).message || 'تغییر وضعیت ناموفق بود.', 'warn')
    } finally {
      setBusyId(null)
    }
  }

  const remove = async (c: CouponView) => {
    if (!window.confirm(`حذف کوپن ${c.code}؟ این عمل برگشت‌پذیر نیست.`)) return
    setBusyId(c.id)
    try {
      await adminApi.couponDelete(c.id)
      setCoupons((list) => list.filter((x) => x.id !== c.id))
      toast(`کوپن ${c.code} حذف شد.`)
    } catch (e) {
      toast((e as Error).message || 'حذف کوپن ناموفق بود.', 'warn')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="max-w-4xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="flex items-center gap-2 text-base font-black text-brand-950"><TicketPercent size={18} className="text-saffron-600" /> کوپن‌های تخفیف</h1>
        <div className="flex items-center gap-2">
          <button onClick={load} className="flex h-10 items-center gap-1.5 rounded-2xl border border-brand-900/15 bg-white px-3 text-[10.5px] font-black text-brand-900 hover:bg-cream"><RefreshCw size={14} /> رفرش</button>
          <button onClick={() => openEdit(null)} className="flex h-10 items-center gap-1.5 rounded-2xl bg-brand-900 px-4 text-[10.5px] font-black text-saffron-300 hover:bg-brand-800"><Plus size={15} /> کوپن جدید</button>
        </div>
      </div>

      {state === 'error' && (
        <div className="flex items-start gap-2 rounded-3xl border border-amber-300 bg-amber-50 p-4 text-[11px] leading-7 text-amber-900">
          <ShieldAlert size={18} className="mt-0.5 shrink-0" />
          <div><b>این بخش فقط با ورود پیامکی مدیر باز می‌شود.</b><br />{error}</div>
        </div>
      )}
      {state === 'loading' && <p className="rounded-3xl border border-dashed border-brand-900/20 bg-white p-10 text-center text-[11px] text-brand-800/55">در حال بارگذاری کوپن‌ها از دیتابیس…</p>}

      {state === 'ready' && (
        <div className="overflow-x-auto rounded-3xl border border-brand-900/10 bg-white shadow-sm">
          <table className="w-full min-w-[720px] text-right text-[11px]">
            <thead className="bg-cream text-[9px] uppercase text-brand-800/55"><tr><th className="px-4 py-2.5">کد</th><th className="px-4 py-2.5">نوع و مقدار</th><th className="px-4 py-2.5">حداقل خرید</th><th className="px-4 py-2.5">مصرف (سرور)</th><th className="px-4 py-2.5">مخاطب</th><th className="px-4 py-2.5">وضعیت</th><th className="px-4 py-2.5"></th></tr></thead>
            <tbody className="divide-y divide-brand-900/5">
              {coupons.length === 0 && <tr><td className="px-4 py-8 text-center text-brand-800/55" colSpan={7}>هنوز کوپنی در دیتابیس ثبت نشده است.</td></tr>}
              {coupons.map((c) => (
                <tr key={c.id} className="hover:bg-brand-50/40">
                  <td className="px-4 py-2.5 font-mono font-black tracking-wider text-brand-950" dir="ltr">{c.code}</td>
                  <td className="px-4 py-2.5">{c.type === 'percent' ? `٪${toFaDigits(c.value)} تخفیف` : `${formatToman(c.value)} تخفیف`}</td>
                  <td className="px-4 py-2.5">{c.minOrderAmount > 0 ? formatToman(c.minOrderAmount) : '—'}</td>
                  <td className="px-4 py-2.5" dir="ltr">{toFaDigits(c.usedCount)} / {c.usageLimit === 0 ? '∞' : toFaDigits(c.usageLimit)}</td>
                  <td className="px-4 py-2.5">{c.audience === 'all' ? 'همه' : c.audience === 'new' ? 'اولین خرید' : `شماره‌دار (${toFaDigits(c.phones.length)})`}</td>
                  <td className="px-4 py-2.5"><button onClick={() => toggle(c)} disabled={busyId === c.id} role="switch" aria-checked={c.isActive} aria-label="تغییر وضعیت کوپن" className={cx('h-6 w-11 rounded-full p-0.5 transition disabled:opacity-50', c.isActive ? 'bg-emerald-600' : 'bg-brand-900/15')}><span className={cx('block h-5 w-5 rounded-full bg-white shadow transition-transform', c.isActive && '-translate-x-5')} /></button></td>
                  <td className="px-4 py-2.5"><div className="flex justify-end gap-1"><button onClick={() => openEdit(c)} className="rounded-xl border border-brand-900/15 px-3 py-1.5 text-[9.5px] font-bold hover:bg-brand-50">ویرایش</button><button onClick={() => remove(c)} disabled={busyId === c.id} aria-label="حذف کوپن" className="rounded-xl border border-red-200 p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-50"><Trash2 size={14} /></button></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-brand-950/60 backdrop-blur-sm p-4" role="dialog" aria-modal="true" aria-label="کوپن">
          <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between"><h2 className="text-[13px] font-black">{editing.isNew ? 'کوپن جدید' : `ویرایش کوپن ${editing.code}`}</h2><button onClick={() => setEditing(null)} aria-label="بستن" className="rounded-xl p-2 hover:bg-brand-50"><X size={17} /></button></div>
            {!editing.isNew && <p className="mt-1 text-[9.5px] text-brand-800/60">مصرف‌شده تا الان: <b dir="ltr">{toFaDigits(editing.usedCount)}</b> (فقط-خواندنی؛ از سرور می‌آید)</p>}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <input placeholder="کد (مثلاً YEHJA10) *" dir="ltr" value={editing.code} onChange={(e) => setEditing({ ...editing, code: e.target.value.toUpperCase() })} className={fCls + ' col-span-2 text-left font-mono uppercase'} autoFocus />
              <input placeholder="عنوان (اختیاری)" value={editing.title ?? ''} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className={fCls + ' col-span-2'} />
              <select value={editing.type} onChange={(e) => setEditing({ ...editing, type: e.target.value as 'percent' | 'fixed' })} className={fCls} aria-label="نوع تخفیف"><option value="percent">درصدی (٪)</option><option value="fixed">مبلغ ثابت (تومان)</option></select>
              <label className="text-[9.5px] font-bold text-brand-800/70">مقدار{editing.type === 'percent' ? ' (٪)' : ' (تومان)'}<input type="number" min={1} dir="ltr" value={editing.value} onChange={(e) => setEditing({ ...editing, value: Number(e.target.value) })} className={fCls + ' mt-0.5 text-left font-mono'} /></label>
              <label className="text-[9.5px] font-bold text-brand-800/70">حداقل خرید (تومان)<input type="number" min={0} dir="ltr" value={editing.minOrderAmount} onChange={(e) => setEditing({ ...editing, minOrderAmount: Number(e.target.value) })} className={fCls + ' mt-0.5 text-left font-mono'} /></label>
              <label className="text-[9.5px] font-bold text-brand-800/70">سقف تخفیف (تومان؛ ۰ = بدون سقف)<input type="number" min={0} dir="ltr" value={editing.maxDiscountAmount} onChange={(e) => setEditing({ ...editing, maxDiscountAmount: Number(e.target.value) })} className={fCls + ' mt-0.5 text-left font-mono'} /></label>
              <label className="text-[9.5px] font-bold text-brand-800/70">سقف تعداد مصرف (۰ = بدون سقف)<input type="number" min={0} dir="ltr" value={editing.usageLimit} onChange={(e) => setEditing({ ...editing, usageLimit: Math.floor(Number(e.target.value)) })} className={fCls + ' mt-0.5 text-left font-mono'} /></label>
              <label className="text-[9.5px] font-bold text-brand-800/70">سقف مصرف برای هر شماره (۰ = بدون محدودیت)<input type="number" min={0} max={100} dir="ltr" value={editing.maxUsesPerPhone} onChange={(e) => setEditing({ ...editing, maxUsesPerPhone: Math.floor(Number(e.target.value)) })} className={fCls + ' mt-0.5 text-left font-mono'} /></label>
              <label className="text-[9.5px] font-bold text-brand-800/70">مخاطب<select value={editing.audience} onChange={(e) => setEditing({ ...editing, audience: e.target.value as 'all' | 'new' | 'phone' })} className={fCls + ' mt-0.5'}><option value="all">همه</option><option value="new">فقط اولین خرید</option><option value="phone">فقط شماره‌های مشخص</option></select></label>
              <label className="text-[9.5px] font-bold text-brand-800/70">انقضا<input type="date" dir="ltr" value={editing.expiresAt ? editing.expiresAt.slice(0, 10) : ''} onChange={(e) => setEditing({ ...editing, expiresAt: e.target.value ? new Date(e.target.value).toISOString() : null })} className={fCls + ' mt-0.5 text-left font-mono'} /></label>
              {editing.audience === 'phone' && (
                <label className="col-span-2 text-[9.5px] font-bold text-brand-800/70">شماره‌های مجاز (هر خط یک شماره)<textarea value={phonesText} onChange={(e) => setPhonesText(e.target.value)} rows={3} dir="ltr" placeholder={'09121234567\n09129876543'} className={fCls + ' mt-0.5 h-auto py-2 text-left font-mono leading-6'} /></label>
              )}
            </div>
            <label className="mt-3 flex items-center gap-2 text-[10.5px] font-bold text-brand-900"><input type="checkbox" checked={editing.isActive} onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })} className="accent-emerald-700" /> فعال (قابل استفاده توسط مشتری)</label>
            <div className="mt-4 flex gap-2"><button onClick={save} disabled={saving} className="flex-1 rounded-2xl bg-brand-950 py-3 text-[12px] font-black text-saffron-300 disabled:opacity-60">{saving ? 'در حال ذخیره…' : 'ذخیره کوپن ✓'}</button><button onClick={() => setEditing(null)} className="rounded-2xl border border-brand-900/15 px-5 text-[11px] font-bold">انصراف</button></div>
          </div>
        </div>
      )}
    </div>
  )
}

const fCls = 'h-11 w-full rounded-2xl border border-brand-900/15 bg-cream px-3 text-[11px] outline-none focus:border-saffron-500'
