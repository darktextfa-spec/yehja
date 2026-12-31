import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Save, RefreshCw, ShieldAlert, Eye, EyeOff, Star, Trash2,
  MessageSquareText, TicketPercent, FolderTree, FileText, Settings, ScrollText, Plus, Ban, Check, Mail, Send, Users, KeyRound, Copy, Eraser, ListChecks, BellRing, LifeBuoy,
} from 'lucide-react'
import {
  catalogApi, contentApi, settingsApi, logsApi, emailApi, secretsApi, abandonedCartsApi, conversionApi, ticketsApi,
  type RemoteCategory, type RemoteCoupon, type RemoteReview, type SecretItem,
} from '../lib/adminApi'
import { useApp } from '../store/AppContext'
import { cx, formatToman, toFaDigits, shamsiTime } from '../lib/format'
import { BadgeCheck } from 'lucide-react'

const fieldCls = 'h-11 w-full rounded-xl border border-brand-900/15 bg-cream px-3 text-[11px] outline-none focus:border-saffron-500'
const cardCls = 'rounded-3xl border border-brand-900/10 bg-white p-5 shadow-sm'

function useLoad<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [err, setErr] = useState('')
  const reload = useCallback(() => {
    setState('loading'); setErr('')
    loader().then((d) => { setData(d); setState('ready') }).catch((e: Error) => { setErr(e.message); setState('error') })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  useEffect(() => { reload() }, [reload])
  return { data, setData, state, err, reload }
}
function LoadBox({ state, err, onRetry, label }: { state: 'loading' | 'ready' | 'error'; err: string; onRetry: () => void; label: string }) {
  if (state === 'loading') return <p className="rounded-3xl border border-dashed border-brand-900/20 bg-white p-10 text-center text-[11px] text-brand-800/55">در حال بارگذاری {label}…</p>
  if (state === 'error') return (
    <div className="flex items-start gap-2 rounded-3xl border border-amber-300 bg-amber-50 p-4 text-[11px] leading-7 text-amber-900">
      <ShieldAlert size={18} className="mt-0.5 shrink-0" />
      <div><b>بارگذاری ناموفق بود.</b><br />{err}<button onClick={onRetry} className="mt-2 block rounded-xl bg-amber-600 px-4 py-1.5 text-[10px] font-black text-white">تلاش دوباره</button></div>
    </div>
  )
  return null
}

/* ---------------- دسته‌بندی‌ها ---------------- */
export function CategoriesPanel() {
  const { toast } = useApp()
  const { data, setData, state, err, reload } = useLoad(useCallback(() => catalogApi.categories(), []), [])
  const [form, setForm] = useState({ id: '', name: '', slug: '', sort_order: 0, is_active: true })
  const [busy, setBusy] = useState(false)
  const list = data?.categories ?? []
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const { category } = await catalogApi.saveCategory({ ...(form.id ? { id: form.id } : {}), name: form.name.trim(), slug: form.slug.trim().toLowerCase(), sort_order: Number(form.sort_order) || 0, is_active: form.is_active })
      setData((d) => d && { categories: d.categories.some((c) => c.id === category.id) ? d.categories.map((c) => (c.id === category.id ? category : c)) : [...d.categories, category].sort((a, b) => a.sort_order - b.sort_order) })
      setForm({ id: '', name: '', slug: '', sort_order: 0, is_active: true })
      toast('دسته ذخیره شد.')
    } catch (e2) { toast((e2 as Error).message, 'warn') } finally { setBusy(false) }
  }
  const toggle = async (c: RemoteCategory) => {
    try { const { category } = await catalogApi.toggleCategory(c.id, !c.is_active); setData((d) => d && { categories: d.categories.map((x) => (x.id === c.id ? category : x)) }) } catch (e) { toast((e as Error).message, 'warn') }
  }
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <form onSubmit={submit} className={cardCls + ' h-fit'}>
        <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><FolderTree size={17} className="text-saffron-600" /> {form.id ? 'ویرایش دسته' : 'دستهٔ جدید'}</h2>
        <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="نام دسته (مثال: ساعت مردانه)" className={fieldCls + ' mt-3'} required />
        <input dir="ltr" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="slug (men-watch)" className={fieldCls + ' mt-2 text-left font-mono'} required />
        <label className="mt-2 block text-[10px] font-black text-brand-900/70">ترتیب نمایش<input type="number" min={0} value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })} className={fieldCls + ' mt-1'} /></label>
        <label className="mt-2 flex items-center gap-2 text-[10.5px] font-bold text-brand-900"><input type="checkbox" className="accent-emerald-700" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> فعال (در فروشگاه نمایش داده شود)</label>
        <div className="mt-3 flex gap-2">
          <button type="submit" disabled={busy} className="flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-brand-950 text-[12px] font-black text-saffron-300 hover:bg-brand-800 disabled:opacity-60"><Save size={15} /> {busy ? '…' : 'ذخیره'}</button>
          {form.id && <button type="button" onClick={() => setForm({ id: '', name: '', slug: '', sort_order: 0, is_active: true })} className="h-11 rounded-2xl border border-brand-900/15 px-4 text-[11px] font-bold">انصراف</button>}
        </div>
      </form>
      <div className="lg:col-span-2">
        <div className="mb-2 flex items-center justify-between"><h2 className="text-[13px] font-black text-brand-950">همهٔ دسته‌ها ({toFaDigits(list.length)})</h2><button onClick={reload} className="flex h-9 items-center gap-1.5 rounded-xl border border-brand-900/15 bg-white px-3 text-[10px] font-black"><RefreshCw size={13} /> رفرش</button></div>
        <LoadBox state={state} err={err} onRetry={reload} label="دسته‌ها" />
        {state === 'ready' && (
          <div className="overflow-hidden rounded-3xl border border-brand-900/10 bg-white shadow-sm">
            <table className="w-full text-right text-[10.5px]">
              <thead className="bg-cream text-[9px] uppercase text-brand-800/55"><tr><th className="px-3 py-2.5">نام</th><th className="px-3 py-2.5">slug</th><th className="px-3 py-2.5">ترتیب</th><th className="px-3 py-2.5">وضعیت</th><th className="px-3 py-2.5"></th></tr></thead>
              <tbody className="divide-y divide-brand-900/5">
                {list.map((c) => (
                  <tr key={c.id} className="hover:bg-brand-50/40">
                    <td className="px-3 py-2"><button onClick={() => setForm({ id: c.id, name: c.name, slug: c.slug, sort_order: c.sort_order, is_active: c.is_active })} className="font-bold text-brand-950 hover:text-saffron-700">{c.name}</button></td>
                    <td className="px-3 py-2 font-mono text-[9px]" dir="ltr">{c.slug}</td>
                    <td className="px-3 py-2">{toFaDigits(c.sort_order)}</td>
                    <td className="px-3 py-2">{c.is_active ? <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[8.5px] font-black text-emerald-700">فعال</span> : <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[8.5px] font-black text-slate-500">غیرفعال</span>}</td>
                    <td className="px-3 py-2"><button onClick={() => toggle(c)} aria-label={c.is_active ? 'غیرفعال' : 'فعال'} className="flex h-8 w-8 items-center justify-center rounded-lg border border-brand-900/15 text-brand-800 hover:bg-cream">{c.is_active ? <EyeOff size={14} /> : <Eye size={14} />}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

/* ---------------- کوپن‌ها ---------------- */
const blankCoupon = { code: '', title: '', type: 'percent' as 'percent' | 'fixed', value: 10, minOrderAmount: 0, maxDiscountAmount: 0, usageLimit: 100 as number | '', expiresAt: '', isActive: true, audience: 'all' as 'all' | 'new' | 'phone', phonesText: '', maxUsesPerPhone: 0 }
const parseCouponPhones = (text: string): string[] => {
  const out = new Set<string>()
  for (const raw of String(text || '').split(/[\n,،;؛]+/)) {
    let d = raw.replace(/\D/g, '')
    if (d.startsWith('98')) d = '0' + d.slice(2)
    if (d.startsWith('9')) d = '0' + d
    if (/^09\d{9}$/.test(d)) out.add(d)
  }
  return [...out].slice(0, 1000)
}
export function CouponsPanel() {
  const { toast } = useApp()
  const { data, setData, state, err, reload } = useLoad(useCallback(() => catalogApi.coupons(), []), [])
  const [form, setForm] = useState(blankCoupon)
  const [busy, setBusy] = useState(false)
  const list = data?.coupons ?? []
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const phones = form.audience === 'phone' ? parseCouponPhones(form.phonesText) : []
      if (form.audience === 'phone' && phones.length === 0) { toast('برای کوپن شمارهٔ خاص، حداقل یک شمارهٔ معتبر وارد کنید.', 'warn'); setBusy(false); return }
      // خالی بودن ورودی با صفر تفاوت دارد؛ قبل از ذخیره باید عدد صحیح ۰..int4 باشد (۰ = بدون سقف)
      const ul = form.usageLimit
      const okLimit = typeof ul === 'number' && Number.isInteger(ul) && ul >= 0 && ul <= 2147483647
      if (!okLimit) { toast('ظرفیت استفاده باید عدد صحیح بین ۰ تا ۲٬۱۴۷٬۴۸۳٬۶۴۷ باشد (۰ = بدون سقف؛ خالی را صفر نکنید).', 'warn'); setBusy(false); return }
      const { coupon } = await catalogApi.saveCoupon({ code: form.code, title: form.title, type: form.type, value: form.value, minOrderAmount: form.minOrderAmount, maxDiscountAmount: form.maxDiscountAmount, usageLimit: ul, isActive: form.isActive, expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null, audience: form.audience, phones, maxUsesPerPhone: form.maxUsesPerPhone })
      setData((d) => d && { coupons: d.coupons.some((c) => c.id === coupon.id) ? d.coupons.map((c) => (c.id === coupon.id ? coupon : c)) : [coupon, ...d.coupons] })
      setForm(blankCoupon)
      toast('کوپن ذخیره شد.')
    } catch (e2) { toast((e2 as Error).message, 'warn') } finally { setBusy(false) }
  }
  const toggle = async (c: RemoteCoupon) => {
    try { const { coupon } = await catalogApi.toggleCoupon(c.id, !c.is_active); setData((d) => d && { coupons: d.coupons.map((x) => (x.id === c.id ? coupon : x)) }) } catch (e) { toast((e as Error).message, 'warn') }
  }
  const del = async (c: RemoteCoupon) => {
    if (!window.confirm(`حذف کوپن «${c.code}»؟ این کار برگشت‌ناپذیر است.`)) return
    try { await catalogApi.deleteCoupon(c.id); setData((d) => d && { coupons: d.coupons.filter((x) => x.id !== c.id) }); toast('کوپن حذف شد.') } catch (e) { toast((e as Error).message, 'warn') }
  }
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <form onSubmit={submit} className={cardCls + ' h-fit'}>
        <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><TicketPercent size={17} className="text-saffron-600" /> کوپن جدید</h2>
        <input dir="ltr" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="CODE10" className={fieldCls + ' mt-3 text-left font-mono uppercase'} required />
        <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="عنوان (۱۰٪ افتتاحیه)" className={fieldCls + ' mt-2'} />
        <div className="mt-2 grid grid-cols-2 gap-2">
          <label className="text-[9px] font-black text-brand-900/70">نوع<select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as 'percent' | 'fixed' })} className={fieldCls + ' mt-1'}><option value="percent">درصدی (٪)</option><option value="fixed">مبلغ ثابت</option></select></label>
          <label className="text-[9px] font-black text-brand-900/70">مقدار {form.type === 'percent' ? '(٪)' : '(تومان)'}<input type="number" min={form.type === 'percent' ? 1 : 1000} value={form.value} onChange={(e) => setForm({ ...form, value: Number(e.target.value) })} className={fieldCls + ' mt-1'} required /></label>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <label className="text-[9px] font-black text-brand-900/70">حداقل خرید<input type="number" min={0} step={10000} value={form.minOrderAmount} onChange={(e) => setForm({ ...form, minOrderAmount: Number(e.target.value) })} className={fieldCls + ' mt-1'} /></label>
          <label className="text-[9px] font-black text-brand-900/70">سقف تخفیف (٪.ثابت)<input type="number" min={0} step={10000} value={form.maxDiscountAmount} onChange={(e) => setForm({ ...form, maxDiscountAmount: Number(e.target.value) })} className={fieldCls + ' mt-1'} /></label>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <label className="text-[9px] font-black text-brand-900/70">ظرفیت استفاده (۰ = بدون سقف)<input type="number" min={0} step={1} value={form.usageLimit} onChange={(e) => setForm({ ...form, usageLimit: e.target.value === '' ? '' : Number(e.target.value) })} className={fieldCls + ' mt-1'} /></label>
          <label className="text-[9px] font-black text-brand-900/70">انقضا (اختیاری)<input type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} className={fieldCls + ' mt-1'} dir="ltr" /></label>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <label className="text-[9px] font-black text-brand-900/70">مخاطب کوپن<select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value as 'all' | 'new' | 'phone' })} className={fieldCls + ' mt-1'}><option value="all">همهٔ مشتریان</option><option value="new">فقط اولین خرید</option><option value="phone">فقط شمارهٔ همراه خاص</option></select></label>
          <label className="text-[9px] font-black text-brand-900/70">حداکثر استفادهٔ هر شماره (۰ = نامحدود)<input type="number" min={0} max={100} value={form.maxUsesPerPhone} onChange={(e) => setForm({ ...form, maxUsesPerPhone: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })} className={fieldCls + ' mt-1'} /></label>
        </div>
        {form.audience === 'phone' && (
          <label className="mt-2 block text-[9px] font-black text-brand-900/70">شماره‌های مجاز (هر خط یک شماره یا با کاما)
            <textarea dir="ltr" value={form.phonesText} onChange={(e) => setForm({ ...form, phonesText: e.target.value })} rows={3} placeholder={'09120000000\n09350000000'} className={fieldCls + ' mt-1 h-auto py-2 text-left font-mono'} />
            <span className="mt-0.5 block text-[8.5px] font-medium text-brand-800/55">{toFaDigits(parseCouponPhones(form.phonesText).length)} شمارهٔ معتبر شناسایی شد</span>
          </label>
        )}
        <p className="mt-2 rounded-xl bg-cream px-3 py-2 text-[8.5px] leading-5 text-brand-800/60">کوپن‌های خودکار سیستم (پیشوند BACK برای بازیابی سبد و WELCOME برای اولین خرید) با همین قوانین مصرف می‌شوند و ۱۰٪ تا ۱۴ روز معتبرند.</p>
        <label className="mt-2 flex items-center gap-2 text-[10.5px] font-bold text-brand-900"><input type="checkbox" className="accent-emerald-700" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> فعال</label>
        <button type="submit" disabled={busy} className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-brand-950 text-[12px] font-black text-saffron-300 hover:bg-brand-800 disabled:opacity-60"><Plus size={15} /> {busy ? '…' : 'ذخیرهٔ کوپن'}</button>
      </form>
      <div className="lg:col-span-2">
        <div className="mb-2 flex items-center justify-between"><h2 className="text-[13px] font-black text-brand-950">کوپن‌ها ({toFaDigits(list.length)})</h2><button onClick={reload} className="flex h-9 items-center gap-1.5 rounded-xl border border-brand-900/15 bg-white px-3 text-[10px] font-black"><RefreshCw size={13} /> رفرش</button></div>
        <LoadBox state={state} err={err} onRetry={reload} label="کوپن‌ها" />
        <div className="space-y-2">
          {state === 'ready' && list.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center gap-3 rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm">
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[12px] font-black text-brand-950" dir="ltr">{c.code} <span className="text-[9px] text-brand-800/55">· {c.data?.title ?? ''}</span></p>
                <p className="mt-0.5 text-[9px] leading-5 text-brand-800/65">
                  {c.data?.type === 'percent' ? `${toFaDigits(c.data?.value ?? 0)}٪ تخفیف` : `${formatToman(c.data?.value ?? 0)} تخفیف ثابت`}
                  {' · '}حداقل خرید {formatToman(c.data?.minOrderAmount ?? 0)}{' · '}ظرفیت {toFaDigits(c.data?.usedCount ?? 0)} از {toFaDigits(c.data?.usageLimit ?? 0)}
                  {c.data?.expiresAt ? <> · انقضا {new Date(c.data.expiresAt).toLocaleDateString('fa-IR')}</> : null}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-1">
                  <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[8px] font-black text-brand-800">{c.data?.audience === 'new' ? 'فقط اولین خرید' : c.data?.audience === 'phone' ? `ویژه ${toFaDigits(c.data?.phones?.length ?? 0)} شماره` : 'همهٔ مشتریان'}</span>
                  {(c.data?.maxUsesPerPhone ?? 0) > 0 && <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[8px] font-black text-brand-800">هر شماره {toFaDigits(c.data?.maxUsesPerPhone ?? 0)} بار</span>}
                  {c.data?.issuedFor === 'abandoned_cart' && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[8px] font-black text-amber-800">خودکار · بازیابی سبد</span>}
                  {c.data?.issuedFor === 'first_purchase' && <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[8px] font-black text-violet-800">خودکار · اولین خرید</span>}
                </p>
              </div>
              <span className={cx('rounded-full px-2.5 py-0.5 text-[8.5px] font-black', c.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500')}>{c.is_active ? 'فعال' : 'غیرفعال'}</span>
              <div className="flex gap-1.5">
                <button onClick={() => toggle(c)} className="flex h-8 w-8 items-center justify-center rounded-lg border border-brand-900/15 text-brand-800 hover:bg-cream" aria-label={c.is_active ? 'غیرفعال' : 'فعال'}>{c.is_active ? <EyeOff size={14} /> : <Eye size={14} />}</button>
                <button onClick={() => del(c)} className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50" aria-label="حذف"><Trash2 size={14} /></button>
              </div>
            </div>
          ))}
          {state === 'ready' && list.length === 0 && <p className="rounded-3xl border border-dashed border-brand-900/20 bg-white p-8 text-center text-[11px] text-brand-800/55">کوپنی ثبت نشده است.</p>}
        </div>
      </div>
    </div>
  )
}

/* ---------------- دیدگاه‌ها ---------------- */
export function ReviewsPanel() {
  const { toast } = useApp()
  const [status, setStatus] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending')
  const { data, setData, state, err, reload } = useLoad(useCallback(() => catalogApi.reviews(status === 'all' ? undefined : status), [status]), [status])
  const list = data?.reviews ?? []
  const setS = async (r: RemoteReview, s: 'approved' | 'rejected' | 'pending') => {
    try { const { review } = await catalogApi.setReviewStatus(r.id, s); setData((d) => d && { reviews: d.reviews.map((x) => (x.id === r.id ? review : x)) }); toast('وضعیت دیدگاه تغییر کرد.') } catch (e) { toast((e as Error).message, 'warn') }
  }
  const del = async (r: RemoteReview) => {
    if (!window.confirm('این دیدگاه برای همیشه حذف شود؟')) return
    try { await catalogApi.deleteReview(r.id); setData((d) => d && { reviews: d.reviews.filter((x) => x.id !== r.id) }); toast('دیدگاه حذف شد.') } catch (e) { toast((e as Error).message, 'warn') }
  }
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><MessageSquareText size={17} className="text-saffron-600" /> دیدگاه‌ها ({toFaDigits(list.length)})</h2>
        <div className="flex gap-1.5">{(['all', 'pending', 'approved', 'rejected'] as const).map((s) => (
          <button key={s} onClick={() => setStatus(s)} className={cx('rounded-2xl border px-4 py-2 text-[10px] font-black', status === s ? 'border-brand-900 bg-brand-900 text-saffron-300' : 'border-brand-900/15 text-brand-900 hover:bg-brand-50')}>{s === 'all' ? 'همه' : s === 'pending' ? 'در انتظار' : s === 'approved' ? 'تأییدشده' : 'ردشده'}</button>
        ))}</div>
      </div>
      <LoadBox state={state} err={err} onRetry={reload} label="دیدگاه‌ها" />
      <div className="space-y-2">
        {state === 'ready' && list.length === 0 && <p className="rounded-3xl border border-dashed border-brand-900/20 bg-white p-8 text-center text-[11px] text-brand-800/55">دیدگاهی در این وضعیت نیست.</p>}
        {state === 'ready' && list.map((r) => (
          <div key={r.id} className="rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-[11px] font-black text-brand-950">{Array.from({ length: 5 }).map((_, i) => <Star key={i} size={13} className={i < r.rating ? 'fill-saffron-400 text-saffron-500' : 'text-slate-200'} />)}<span className="mr-1 font-mono text-[8px] text-brand-800/45" dir="ltr">{r.product_id}</span></p>
              <span className={cx('rounded-full px-2.5 py-0.5 text-[8.5px] font-black', r.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : r.status === 'pending' ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-600')}>{r.status === 'approved' ? 'تأییدشده' : r.status === 'pending' ? 'در انتظار' : 'ردشده'}</span></div>
            {r.data?.title ? <p className="mt-1.5 text-[11px] font-extrabold text-brand-950">{r.data.title}</p> : null}
            <p className="mt-0.5 text-[11px] leading-6 text-brand-900/85">{r.data?.body ?? r.data?.comment ?? '—'}</p>
            {Array.isArray(r.data?.photos) && r.data.photos.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {r.data.photos.slice(0, 4).map((ph, i) => (
                  <a key={i} href={String(ph)} target="_blank" rel="noreferrer" className="block h-16 w-16 overflow-hidden rounded-xl border border-brand-900/15 transition hover:opacity-80">
                    <img src={String(ph)} alt={`تصویر دیدگاه ${i + 1}`} loading="lazy" className="h-full w-full object-cover" />
                  </a>
                ))}
              </div>
            )}
            <div className="mt-2 flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-[9px] text-brand-800/55">{r.data?.userName ?? 'ناشناس'}
                {r.data?.verifiedPurchase && <span className="flex items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 font-black text-emerald-700"><BadgeCheck size={10} /> خرید تأییدشده</span>}
                · {shamsiTime(Date.parse(r.created_at))}</p>
              <div className="flex gap-1.5">
                {r.status !== 'approved' && <button onClick={() => setS(r, 'approved')} title="تأیید" aria-label="تأیید" className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 text-emerald-700 hover:bg-emerald-50"><Check size={15} /></button>}
                {r.status !== 'rejected' && <button onClick={() => setS(r, 'rejected')} title="رد" aria-label="رد" className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-200 text-amber-700 hover:bg-amber-50"><Ban size={15} /></button>}
                <button onClick={() => del(r)} title="حذف" aria-label="حذف" className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50"><Trash2 size={14} /></button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ---------------- محتوا (بنر/FAQ/صفحات/ارسال) ---------------- */
export function ContentPanel() {
  const { toast } = useApp()
  const { data, setData, state, err, reload } = useLoad(useCallback(() => contentApi.get(), []), [])
  const [key, setKey] = useState<'banners' | 'faqs' | 'pages' | 'shippingMethods'>('banners')
  const [view, setView] = useState<'editor' | 'guide'>('editor')
  const [raw, setRaw] = useState('')
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const item = data?.misc.find((m) => m.key === key)
  useEffect(() => { setRaw(item ? JSON.stringify(item.data, null, 2) : '[]'); setDirty(false) }, [item, key])
  const save = async () => {
    let parsed: unknown
    try { parsed = JSON.parse(raw) } catch { toast('JSON نامعتبر است؛ خطای تایپ را اصلاح کنید.', 'warn'); return }
    if (!Array.isArray(parsed)) { toast('ساختار باید یک آرایه باشد.', 'warn'); return }
    setBusy(true)
    try {
      await contentApi.set(key, parsed as unknown[])
      setDirty(false)
      toast('محتوا ذخیره شد و روی فروشگاه اعمال می‌شود.')
      reload()
    } catch (e) { toast((e as Error).message, 'warn') } finally { setBusy(false) }
  }
  const count = useMemo(() => (item && Array.isArray(item.data) ? item.data.length : 0), [item])
  return (
    <div className="max-w-4xl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><FileText size={17} className="text-saffron-600" /> محتوای سایت{item ? ` — ${toFaDigits(count)} آیتم` : ''}</h2>
        <div className="flex flex-wrap gap-1.5">{([['banners', 'بنرها'], ['faqs', 'سؤالات متداول'], ['pages', 'صفحات'], ['shippingMethods', 'روش‌های ارسال']] as const).map(([k, label]) => (
          <button key={k} onClick={() => { setKey(k); setView('editor') }} className={cx('rounded-2xl border px-4 py-2 text-[10px] font-black', view === 'editor' && key === k ? 'border-brand-900 bg-brand-900 text-saffron-300' : 'border-brand-900/15 text-brand-900 hover:bg-brand-50')}>{label}</button>
        ))}<button onClick={() => setView('guide')} className={cx('rounded-2xl border px-4 py-2 text-[10px] font-black', view === 'guide' ? 'border-brand-900 bg-brand-900 text-saffron-300' : 'border-saffron-500/60 bg-saffron-50 text-saffron-800 hover:bg-saffron-100')}>📚 راهنمای ذخیره و بررسی</button></div>
      </div>
      <LoadBox state={state} err={err} onRetry={reload} label="محتوا" />
      {view === 'guide' && (
        <div className={cardCls + ' max-w-4xl'}>
          <h3 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><FileText size={17} className="text-saffron-600" /> راهنمای کامل «ذخیره‌سازی و بررسی» محتوا</h3>
          <ol className="mt-3 list-decimal space-y-2 pr-5 text-[10.5px] leading-7 text-brand-900/85">
            <li><b>انتخاب کلید:</b> یکی از چهار کلید بالا را انتخاب کنید. هر کلید مستقل است و روی همان بخش فروشگاه اثر می‌گذارد: بنرهای صفحه اول، سؤالات متداول، صفحات ایستا و روش‌های ارسال.</li>
            <li><b>ساختار:</b> مقدار باید یک <b>آرایهٔ JSON</b> باشد؛ یعنی با <code dir="ltr">[</code> شروع و با <code dir="ltr">]</code> تمام شود. هر عضو آرایه یک «آیتم» محتوایی است؛ فیلدهای اضافه مشکلی ندارند، فیلدهای لازم هر نوع در پایین آمده‌اند.</li>
            <li><b>بررسی سمت مرورگر:</b> قبل از ارسال، JSON در همین صفحه با <code dir="ltr">JSON.parse</code> بررسی می‌شود؛ اگر ویرگول کم باشد، کوتیشن‌ها فارسی باشند یا آرایه نباشد، ذخیره انجام نمی‌شود و خطا روی همان صفحه/توست نمایش داده می‌شود.</li>
            <li><b>بررسی سمت سرور (اجباری):</b> حتی اگر مرورگر رد نکند، تابع <code dir="ltr">misc_set</code> در admin-api دوباره بررسی می‌کند: کلید باید یکی از <code dir="ltr">banners|faqs|pages|shippingMethods</code> باشد، بدنه باید آرایه باشد و حجم آن حداکثر ۲۰۰٬۰۰۰ بایت باشد؛ در غیر این صورت «ذخیره نشد» برمی‌گرداند.</li>
            <li><b>ذخیره بعد از تأیید:</b> فقط اگر هر دو بررسی پاس شوند، مقدار در جدول <code dir="ltr">yehja_misc</code> به‌صورت upsert با همان کلید ذخیره می‌شود؛ <code dir="ltr">updated_at</code> هم ثبت می‌شود. رفرش بعدی فروشگاه مقدار جدید را می‌خواند — نیازی به دیپلوی یا تغییر کد نیست.</li>
            <li><b>برگشت از خطا:</b> اگر سرور reject کند، مقدار قبلی در دیتابیس دست‌نخورده باقی می‌ماند. هیچ‌وقت نسخهٔ خراب روی فروشگاه اعمال نمی‌شود.</li>
          </ol>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <section className="rounded-2xl border border-brand-900/10 bg-cream p-3">
              <h4 className="text-[10.5px] font-black text-brand-950">banners — بنرهای صفحه اول</h4>
              <pre dir="ltr" className="mt-1 overflow-auto rounded-xl bg-[#0f1420] p-2 text-[8px] leading-5 text-emerald-200">{`[{
  "id": "b-1",
  "badge": "فروش ویژه",
  "title": "تا ۳۰٪ روی ساعت‌های هوشمند",
  "subtitle": "فقط تا پایان هفته",
  "ctaText": "مشاهده",
  "ctaLink": "/shop?category=watch",
  "isActive": true,
  "accentColor": "#f5a623"
}]`}</pre>
              <p className="mt-1 text-[8px] leading-5 text-brand-800/60">برای مخفی کردن بنر، <code dir="ltr">isActive:false</code> بگذارید؛ برای حذف کامل عضو را حذف کنید.</p>
            </section>
            <section className="rounded-2xl border border-brand-900/10 bg-cream p-3">
              <h4 className="text-[10.5px] font-black text-brand-950">faqs — سؤالات متداول</h4>
              <pre dir="ltr" className="mt-1 overflow-auto rounded-xl bg-[#0f1420] p-2 text-[8px] leading-5 text-emerald-200">{`[{
  "id": "faq-1",
  "question": "ارسال چند روزه است؟",
  "answer": "۵ تا ۷ روز کاری",
  "category": "ارسال"
}]`}</pre>
              <p className="mt-1 text-[8px] leading-5 text-brand-800/60">سؤال و جواب را کوتاه و واقعی بنویسید؛ متن‌ها مستقیماً در بخش سؤالات متداول می‌آیند.</p>
            </section>
            <section className="rounded-2xl border border-brand-900/10 bg-cream p-3">
              <h4 className="text-[10.5px] font-black text-brand-950">pages — صفحات ایستا</h4>
              <pre dir="ltr" className="mt-1 overflow-auto rounded-xl bg-[#0f1420] p-2 text-[8px] leading-5 text-emerald-200">{`[{
  "slug": "about",
  "title": "دربارهٔ ما",
  "body": "متن کامل صفحه…",
  "isPublished": true
}]`}</pre>
              <p className="mt-1 text-[8px] leading-5 text-brand-800/60"><code dir="ltr">slug</code> باید لاتین و یکتا باشد؛ عنوان و بدنه فارسی باشند.</p>
            </section>
            <section className="rounded-2xl border border-brand-900/10 bg-cream p-3">
              <h4 className="text-[10.5px] font-black text-brand-950">shippingMethods — روش‌های ارسال</h4>
              <pre dir="ltr" className="mt-1 overflow-auto rounded-xl bg-[#0f1420] p-2 text-[8px] leading-5 text-emerald-200">{`[{
  "id": "post",
  "title": "پست پیشتاز",
  "cost": 65000,
  "estimatedDays": "۵ تا ۷ روز کاری",
  "isActive": true
}]`}</pre>
              <p className="mt-1 text-[8px] leading-5 text-brand-800/60"><code dir="ltr">cost</code> به تومان و عددی است؛ <code dir="ltr">isActive:false</code> روش را از تسویه‌حساب پنهان می‌کند.</p>
            </section>
          </div>
          <p className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2 text-[9px] leading-6 text-amber-900"><b>چک‌لیست قبل از «ذخیره»:</b> ① از یک ویرایشگر Pretty-JSON استفاده کنید یا همین textarea را تغییر دهید؛ ② مطمئن شوید با <code dir="ltr">[</code> شروع و با <code dir="ltr">]</code> تمام شده است؛ ③ هیچ کامای اضافه بعد از آخرین عضو نباشد؛ ④ متن فارسی داخل کوتیشن استاندارد <code dir="ltr">"</code> باشد؛ ⑤ حجم زیر ۲۰۰٬۰۰۰ بایت بماند؛ ⑥ بعد از ذخیره یک بار فروشگاه را رفرش کنید و تغییر را چشم ببینید.</p>
        </div>
      )}
      {view === 'editor' && state === 'ready' && (
        <div className={cardCls}>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[9px] leading-5 text-brand-800/55">ذخیره‌سازی فقط پس از بررسی JSON انجام می‌شود.</p>
            <button onClick={save} disabled={!dirty || busy} className={cx('flex h-10 shrink-0 items-center gap-1.5 rounded-2xl px-5 text-[10.5px] font-black transition', dirty ? 'bg-brand-950 text-saffron-300 hover:bg-brand-800' : 'cursor-default bg-cream text-brand-800/35')}><Save size={14} /> {busy ? '…' : 'ذخیره'}</button>
          </div>
          <textarea dir="ltr" spellCheck={false} value={raw} onChange={(e) => { setRaw(e.target.value); setDirty(true) }} rows={22} className="mt-2 w-full rounded-2xl border border-brand-900/15 bg-[#0f1420] p-3 font-mono text-[10px] leading-5 text-emerald-200 outline-none focus:border-saffron-500" />
          <p className="mt-2 text-[8.5px] leading-5 text-brand-800/50">این بخش ساختار JSON دارد: آرایه‌ای از آیتم‌ها. قبل از ذخیره، JSON در مرورگر و سمت سرور بررسی می‌شود. برای راهنمای کامل و مثال‌ها روی «📚 راهنمای ذخیره و بررسی» بزنید.</p>
        </div>
      )}
    </div>
  )
}

/* ---------------- تنظیمات سایت (امن و منتخب) ---------------- */
const SETTING_FIELDS: { key: string; label: string; kind: 'text' | 'number' | 'bool' }[] = [
  { key: 'storeName', label: 'نام فروشگاه', kind: 'text' },
  { key: 'storeNameEn', label: 'نام انگلیسی', kind: 'text' },
  { key: 'slogan', label: 'شعار', kind: 'text' },
  { key: 'heroTitle', label: 'تیتر هیرو', kind: 'text' },
  { key: 'heroSubtitle', label: 'زیرنویس هیرو', kind: 'text' },
  { key: 'heroBadge', label: 'بج هیرو', kind: 'text' },
  { key: 'announcementBar', label: 'نوار اعلان بالا', kind: 'text' },
  { key: 'announcementEnabled', label: 'نمایش نوار اعلان', kind: 'bool' },
  { key: 'orderEmailNotifications', label: 'ایمیل خودکار وضعیت سفارش', kind: 'bool' },
  { key: 'welcomeEmailNotifications', label: 'ایمیل خوشامدگویی خودکار', kind: 'bool' },
  { key: 'supportMobile', label: 'موبایل پشتیبانی', kind: 'text' },
  { key: 'supportHoursText', label: 'ساعات پاسخگویی', kind: 'text' },
  { key: 'email', label: 'ایمیل فروشگاه', kind: 'text' },
  { key: 'phone', label: 'تلفن ثابت', kind: 'text' },
  { key: 'address', label: 'نشانی', kind: 'text' },
  { key: 'deliveryEstimateText', label: 'متن زمان تحویل', kind: 'text' },
  { key: 'analyticsGtmId', label: 'آنالیتیکس — شناسه GTM (اختیاری، مثال GTM-XXXX)', kind: 'text' },
  { key: 'analyticsGa4Id', label: 'آنالیتیکس — شناسه GA4 (اختیاری، مثال G-XXXXXXXXXX)', kind: 'text' },
  { key: 'analyticsMetaPixelId', label: 'آنالیتیکس — Pixel متا (اختیاری)', kind: 'text' },
  { key: 'analyticsClarityId', label: 'آنالیتیکس — شناسه Clarity (اختیاری)', kind: 'text' },
  { key: 'analyticsConsentRequired', label: 'نیاز به رضایت کاربر پیش از لود پیکسل/تگ‌ها', kind: 'bool' },
  { key: 'taxPercent', label: 'مالیات/ارزش‌افزوده (٪)', kind: 'number' },
  { key: 'freeShippingThreshold', label: 'حد ارسال رایگان (تومان)', kind: 'number' },
  { key: 'defaultShippingCost', label: 'هزینهٔ پیش‌فرض ارسال (تومان)', kind: 'number' },
]
export function SettingsPanel() {
  const { toast } = useApp()
  const { data, setData, state, err, reload } = useLoad(useCallback(() => settingsApi.get(), []), [])
  const [draft, setDraft] = useState<Record<string, unknown>>({})
  const [busy, setBusy] = useState(false)
  const [secrets, setSecrets] = useState<SecretItem[]>([])
  const [secretDraft, setSecretDraft] = useState<Record<string, string>>({})
  const [secretBusy, setSecretBusy] = useState<string | null>(null)
  const [secretErr, setSecretErr] = useState('')
  useEffect(() => { if (data?.settings) setDraft({ ...(data.settings.data as Record<string, unknown>) }) }, [data])
  useEffect(() => {
    secretsApi.list().then((r) => setSecrets(r.secrets)).catch((e: Error) => setSecretErr(e.message))
  }, [])
  const saveSecret = async (item: SecretItem) => {
    const value = (secretDraft[item.key] ?? '').trim()
    if (!value) { toast('مقدار تازه را در فیلد بنویسید؛ برای حذف از دکمهٔ پاک استفاده کنید.', 'warn'); return }
    setSecretBusy(item.key); setSecretErr('')
    try {
      const r = await secretsApi.update(item.key, value)
      setSecrets(r.secrets)
      setSecretDraft((m) => ({ ...m, [item.key]: '' }))
      toast(item.label + ' در Supabase ذخیره شد.')
    } catch (e) { setSecretErr((e as Error).message) } finally { setSecretBusy(null) }
  }
  const clearSecret = async (item: SecretItem) => {
    if (!window.confirm(`مقدار «${item.key}» از دیتابیس پاک شود؟ در صورت وجود، کلید Edge Function جایگزین می‌شود.`)) return
    setSecretBusy(item.key); setSecretErr('')
    try {
      const r = await secretsApi.clear(item.key)
      setSecrets(r.secrets)
      toast(item.label + ' پاک شد.')
    } catch (e) { setSecretErr((e as Error).message) } finally { setSecretBusy(null) }
  }
  const save = async () => {
    setBusy(true)
    try {
      const patch: Record<string, unknown> = {}
      for (const f of SETTING_FIELDS) if (draft[f.key] !== undefined) patch[f.key] = f.kind === 'number' ? Number(draft[f.key]) : draft[f.key]
      const { settings } = await settingsApi.patch(patch)
      setData({ settings })
      toast('تنظیمات ذخیره شد.')
    } catch (e) { toast((e as Error).message, 'warn') } finally { setBusy(false) }
  }
  return (
    <div className="max-w-3xl">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><Settings size={17} className="text-saffron-600" /> تنظیمات سایت</h2>
        {data?.settings?.updated_at && <p className="text-[9px] text-brand-800/55">آخرین به‌روزرسانی: {shamsiTime(Date.parse(data.settings.updated_at))}</p>}
      </div>
      <LoadBox state={state} err={err} onRetry={reload} label="تنظیمات" />
      {state === 'ready' && (
        <div className={cardCls}>
          <div className="grid gap-3 sm:grid-cols-2">
            {SETTING_FIELDS.map((f) => f.kind === 'bool' ? (
              <label key={f.key} className="flex items-center justify-between gap-2 rounded-2xl border border-brand-900/10 bg-cream px-4 py-3 text-[11px] font-bold text-brand-900 sm:col-span-2">{f.label}
                <input type="checkbox" className="h-5 w-5 accent-emerald-700" checked={!!draft[f.key]} onChange={(e) => setDraft({ ...draft, [f.key]: e.target.checked })} /></label>
            ) : f.kind === 'number' ? (
              <label key={f.key} className="text-[10px] font-black text-brand-900/75">{f.label}<input type="number" min={0} value={String(draft[f.key] ?? 0)} onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })} className={fieldCls + ' mt-1'} /></label>
            ) : (
              <label key={f.key} className={cx('text-[10px] font-black text-brand-900/75', (f.key === 'announcementBar' || f.key === 'slogan' || f.key === 'heroSubtitle' || f.key === 'address') && 'sm:col-span-2')}>{f.label}<input value={String(draft[f.key] ?? '')} onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })} className={fieldCls + ' mt-1'} /></label>
            ))}
          </div>
          <p className="mt-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-2 text-[9px] leading-6 text-red-800"><b>کلیدها و سرویس‌ها (فقط مالک):</b> مقدارهای این بخش در جدول سرویس‌رُل «yehja_secrets» داخل همین پروژهٔ Supabase ذخیره می‌شوند و از پنل به هیچ کاربری (حتی مدیر/فروشنده) نمایش داده نمی‌شوند. غیرحساس‌ها (مثل آدرس AI) مقدار فعلی را نشان می‌دهند؛ حساس‌ها فقط وضعیت تنظیم/منبع را نشان می‌دهند. کلید «شمارهٔ مجاز مالک» (OWNER_PHONE) فقط از ENV خوانده می‌شود: فقط وضعیت تنظیم/عدم تنظیم نمایش داده می‌شود و از این پنل قابل تغییر یا حذف نیست. پس از ذخیره، درخواست‌های بعدی (ایمیل/پیامک/هوش مصنوعی) بدون دیپلوی مجدد از همین مقدارها استفاده می‌کنند.</p>
          {secretErr && <p className="mt-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-2 text-[10px] leading-6 text-red-700">{secretErr}</p>}
          <div className="mt-3 space-y-3">
            {(['email', 'sms', 'payment', 'ai', 'security'] as const).map((cat) => {
              const items = secrets.filter((x) => x.category === cat)
              if (!items.length) return null
              const title = cat === 'email' ? 'ایمیل (Resend)' : cat === 'sms' ? 'پیامک (کاوه‌نگار و هوک Supabase)' : cat === 'payment' ? 'درگاه‌های پرداخت' : cat === 'ai' ? 'هوش مصنوعی (چابکان / OpenAI)' : 'امنیت'
              return (
                <details key={cat} open={cat === 'ai' || cat === 'email' || cat === 'sms'} className="rounded-2xl border border-brand-900/10 bg-cream/60">
                  <summary className="flex cursor-pointer items-center justify-between px-4 py-3 text-[11px] font-black text-brand-950"><span className="flex items-center gap-2"><KeyRound size={15} className="text-saffron-600" />{title}</span><span className="text-[8.5px] font-bold text-brand-800/55">{toFaDigits(items.length)} کلید</span></summary>
                  <div className="grid gap-2 border-t border-brand-900/10 p-3 md:grid-cols-2">
                    {items.map((item) => item.env_only ? (
                      <div key={item.key} className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[10px] font-black text-brand-950">{item.label}</p>
                            <p className="mt-0.5 font-mono text-[8px] text-brand-800/55" dir="ltr">{item.key}</p>
                            <p className="mt-1 text-[8.5px] leading-5 text-brand-800/60">{item.description}</p>
                          </div>
                          <span className={cx('shrink-0 rounded-full px-2 py-0.5 text-[8px] font-black', item.is_set ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500')}>{item.is_set ? 'Edge ✓' : 'تنظیم نشده'}</span>
                        </div>
                        <p className="mt-2 rounded-xl border border-amber-200 bg-white/70 px-3 py-2 text-[8.5px] leading-5 text-amber-900">فقط وضعیت نمایش داده می‌شود؛ مقدار از ENV خوانده می‌شود و از این پنل نه قابل نمایش، نه قابل تغییر و نه قابل حذف است.</p>
                      </div>
                    ) : (
                      <div key={item.key} className="rounded-2xl border border-brand-900/10 bg-white p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[10px] font-black text-brand-950">{item.label}</p>
                            <p className="mt-0.5 font-mono text-[8px] text-brand-800/55" dir="ltr">{item.key}</p>
                            <p className="mt-1 text-[8.5px] leading-5 text-brand-800/60">{item.description}</p>
                          </div>
                          <span className={cx('shrink-0 rounded-full px-2 py-0.5 text-[8px] font-black', item.is_set ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500')}>{item.is_set ? (item.source === 'supabase' ? 'Supabase ✓' : 'Edge ✓') : 'تنظیم نشده'}</span>
                        </div>
                        <div className="mt-2 flex gap-1.5">
                          <input type={item.sensitive ? 'password' : 'text'} dir="ltr" autoComplete="off" value={secretDraft[item.key] ?? ''} onChange={(e) => setSecretDraft({ ...secretDraft, [item.key]: e.target.value })} placeholder={item.sensitive ? (item.is_set ? 'برای تغییر، مقدار جدید را وارد کنید' : 'مقدار را وارد کنید') : (item.value || 'مقدار را وارد کنید')} className="h-9 w-full rounded-xl border border-brand-900/15 bg-cream px-3 text-left font-mono text-[9px] outline-none focus:border-saffron-500" />
                          <button onClick={() => saveSecret(item)} disabled={secretBusy === item.key || !(secretDraft[item.key] ?? '').trim()} title="ذخیره در Supabase" aria-label="ذخیره کلید" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-950 text-saffron-300 disabled:opacity-40">{secretBusy === item.key ? '…' : <Check size={15} />}</button>
                          {item.is_set && <button onClick={() => clearSecret(item)} disabled={secretBusy === item.key} title="پاک‌کردن مقدار دیتابیس" aria-label="پاک‌کردن کلید" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-40"><Eraser size={14} /></button>}
                        </div>
                      </div>
                    ))}
                  </div>
                </details>
              )
            })}
          </div>
          <button onClick={save} disabled={busy} className="mt-3 flex h-11 items-center gap-2 rounded-2xl bg-brand-950 px-8 text-[12px] font-black text-saffron-300 hover:bg-brand-800 disabled:opacity-60"><Save size={15} /> {busy ? '…' : 'ذخیرهٔ تنظیمات'}</button>
        </div>
      )}
    </div>
  )
}

/* ---------------- لاگ‌ها و رویدادهای امنیتی (خواندنی) ---------------- */
const AUDIT_ACTION_FA: Record<string, string> = {
  order_place: 'ثبت سفارش', order_status: 'تغییر وضعیت سفارش', order_update_data: 'ویرایش اطلاعات سفارش',
  product_create: 'ساخت محصول', product_update: 'ویرایش محصول', product_delete: 'حذف محصول',
  category_save: 'ذخیرهٔ دسته', category_toggle: 'فعال/غیرفعال دسته',
  coupon_save: 'ذخیرهٔ کوپن', coupon_toggle: 'فعال/غیرفعال کوپن', coupon_delete: 'حذف کوپن',
  review_status: 'وضعیت نظر', review_delete: 'حذف نظر',
  content_set: 'تغییر محتوای سایت', settings_patch: 'تغییر تنظیمات',
  team_create: 'ساخت عضو تیم', team_block: 'مسدود/رفع مسدودی عضو', team_role: 'تغییر نقش عضو', team_reset_password: 'بازنشانی رمز عضو', team_permissions: 'تغییر دسترسی‌های عضو',
  secret_update: 'تغییر کلید سرویس', secret_clear: 'پاک‌کردن کلید سرویس',
  email_send: 'ایمیل تکی', email_broadcast: 'ایمیل همگانی',
}

export function LogsPanel() {
  const sms = useLoad(useCallback(() => logsApi.sms(), []), [])
  const sec = useLoad(useCallback(() => logsApi.security(), []), [])
  const audit = useLoad(useCallback(() => logsApi.audit(), []), [])
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><ScrollText size={17} className="text-saffron-600" /> پیامک‌های اخیر (۵۰)</h2>
          <button onClick={sms.reload} className="flex h-9 items-center gap-1.5 rounded-xl border border-brand-900/15 bg-white px-3 text-[10px] font-black"><RefreshCw size={13} /> رفرش</button>
        </div>
        <LoadBox state={sms.state} err={sms.err} onRetry={sms.reload} label="لاگ پیامک" />
        {sms.state === 'ready' && (
          <div className="overflow-hidden rounded-3xl border border-brand-900/10 bg-white shadow-sm">
            <table className="w-full text-right text-[9.5px]">
              <thead className="bg-cream text-[8px] uppercase text-brand-800/55"><tr><th className="px-3 py-2">زمان</th><th className="px-3 py-2">گیرنده</th><th className="px-3 py-2">وضعیت</th><th className="px-3 py-2">پیام</th></tr></thead>
              <tbody className="divide-y divide-brand-900/5">
                {(sms.data?.logs ?? []).map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap px-3 py-2 text-[8.5px] text-brand-800/60">{shamsiTime(Date.parse(l.created_at))}</td>
                    <td className="px-3 py-2 font-mono" dir="ltr">{toFaDigits(l.recipient)}</td>
                    <td className="px-3 py-2"><span className={cx('rounded-full px-2 py-0.5 text-[8px] font-black', l.status === 'sent' || l.status === 'ping_ok' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600')}>{l.status}</span></td>
                    <td className="max-w-52 truncate px-3 py-2" dir="ltr" title={l.message}>{l.message}</td>
                  </tr>
                ))}
                {(sms.data?.logs ?? []).length === 0 && <tr><td colSpan={4} className="p-5 text-center text-brand-800/55">لاگی ثبت نشده است.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><ShieldAlert size={17} className="text-saffron-600" /> رویدادهای امنیتی (۵۰)</h2>
          <button onClick={sec.reload} className="flex h-9 items-center gap-1.5 rounded-xl border border-brand-900/15 bg-white px-3 text-[10px] font-black"><RefreshCw size={13} /> رفرش</button>
        </div>
        <LoadBox state={sec.state} err={sec.err} onRetry={sec.reload} label="رویدادهای امنیتی" />
        {sec.state === 'ready' && (
          <div className="overflow-hidden rounded-3xl border border-brand-900/10 bg-white shadow-sm">
            <table className="w-full text-right text-[9.5px]">
              <thead className="bg-cream text-[8px] uppercase text-brand-800/55"><tr><th className="px-3 py-2">زمان</th><th className="px-3 py-2">نوع</th><th className="px-3 py-2">شدت</th><th className="px-3 py-2">جزئیات</th></tr></thead>
              <tbody className="divide-y divide-brand-900/5">
                {(sec.data?.events ?? []).map((e) => (
                  <tr key={e.id}>
                    <td className="whitespace-nowrap px-3 py-2 text-[8.5px] text-brand-800/60">{shamsiTime(Date.parse(e.created_at))}</td>
                    <td className="px-3 py-2 font-mono text-[8.5px]" dir="ltr">{e.event_type}</td>
                    <td className="px-3 py-2"><span className={cx('rounded-full px-2 py-0.5 text-[8px] font-black', e.severity === 'high' || e.severity === 'critical' ? 'bg-red-100 text-red-700' : e.severity === 'medium' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600')}>{e.severity ?? '—'}</span></td>
                    <td className="max-w-56 truncate px-3 py-2" title={e.details ?? ''}>{e.details ?? '—'}</td>
                  </tr>
                ))}
                {(sec.data?.events ?? []).length === 0 && <tr><td colSpan={4} className="p-5 text-center text-brand-800/55">رویدادی ثبت نشده است.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="xl:col-span-2">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><ListChecks size={17} className="text-saffron-600" /> ممیزی عملیات پنل (۱۰۰ رکورد اخیر)</h2>
          <button onClick={audit.reload} className="flex h-9 items-center gap-1.5 rounded-xl border border-brand-900/15 bg-white px-3 text-[10px] font-black"><RefreshCw size={13} /> رفرش</button>
        </div>
        <LoadBox state={audit.state} err={audit.err} onRetry={audit.reload} label="لاگ ممیزی" />
        {audit.state === 'ready' && (
          <div className="overflow-x-auto rounded-3xl border border-brand-900/10 bg-white shadow-sm">
            <table className="w-full text-right text-[9.5px]">
              <thead className="bg-cream text-[8px] uppercase text-brand-800/55"><tr><th className="whitespace-nowrap px-3 py-2">زمان</th><th className="px-3 py-2">کاربر</th><th className="px-3 py-2">نقش</th><th className="px-3 py-2">عملیات</th><th className="px-3 py-2">هدف</th><th className="px-3 py-2">جزئیات</th></tr></thead>
              <tbody className="divide-y divide-brand-900/5">
                {(audit.data?.logs ?? []).map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap px-3 py-2 text-[8.5px] text-brand-800/60">{shamsiTime(Date.parse(l.created_at))}</td>
                    <td className="max-w-36 truncate px-3 py-2" title={l.actor_name ?? ''}>{l.actor_name ?? 'ناشناس'}</td>
                    <td className="px-3 py-2 text-[8.5px] text-brand-800/60">{l.actor_role === 'owner' ? 'مالک' : l.actor_role === 'admin' ? 'مدیر' : l.actor_role === 'seller' ? 'فروشنده' : (l.actor_role ?? '—')}</td>
                    <td className="whitespace-nowrap px-3 py-2" title={l.action}>{AUDIT_ACTION_FA[l.action] ?? l.action}</td>
                    <td className="max-w-36 truncate px-3 py-2 font-mono text-[8px]" dir="ltr" title={l.target ?? ''}>{l.target ?? '—'}</td>
                    <td className="max-w-64 truncate px-3 py-2 font-mono text-[8px] text-brand-800/60" dir="ltr" title={l.details ? JSON.stringify(l.details) : ''}>{l.details && Object.keys(l.details).length ? JSON.stringify(l.details) : '—'}</td>
                  </tr>
                ))}
                {(audit.data?.logs ?? []).length === 0 && <tr><td colSpan={6} className="p-5 text-center text-brand-800/55">هنوز عملیاتی ثبت نشده است.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

/* ---------------- ایمیل (Resend) — فقط مالک ---------------- */
export function EmailPanel() {
  const { toast } = useApp()
  const status = useLoad(useCallback(() => emailApi.status(), []), [])
  const count = useLoad(useCallback(() => emailApi.broadcastCount(), []), [])
  const logs = useLoad(useCallback(() => emailApi.logs(), []), [])
  const [auto, setAuto] = useState<boolean | null>(null)
  const [single, setSingle] = useState({ to: '', subject: '', message: '' })
  const [broadcast, setBroadcast] = useState({ subject: '', message: '' })
  const [busy, setBusy] = useState<'single' | 'broadcast' | 'toggle' | null>(null)
  const cfg = status.data
  useEffect(() => {
    // reflect current toggle from curated settings
    settingsApi.get().then((r) => { if (r.settings) setAuto((r.settings.data as Record<string, unknown>)?.orderEmailNotifications !== false) }).catch(() => setAuto(true))
  }, [])
  const saveToggle = async (next: boolean) => {
    setBusy('toggle')
    try { await settingsApi.patch({ orderEmailNotifications: next }); setAuto(next); toast(next ? 'ایمیل خودکار سفارش فعال شد.' : 'ایمیل خودکار سفارش غیرفعال شد.') }
    catch (e) { toast((e as Error).message, 'warn') } finally { setBusy(null) }
  }
  const sendSingle = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy('single')
    try {
      await emailApi.send(single.to.trim(), single.subject.trim(), single.message.trim())
      toast('ایمیل ارسال شد.')
      setSingle({ to: '', subject: '', message: '' })
      logs.reload()
    } catch (e2) { toast((e2 as Error).message, 'warn') } finally { setBusy(null) }
  }
  const sendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault()
    const n = count.data?.count ?? 0
    if (n === 0) { toast('هیچ مشتری با ایمیل معتبر ثبت نشده است.', 'warn'); return }
    if (!window.confirm(`این ایمیل برای ${toFaDigits(n)} مشتری ارسال می‌شود. ادامه می‌دهید؟`)) return
    setBusy('broadcast')
    try {
      const r = await emailApi.broadcast(broadcast.subject.trim(), broadcast.message.trim())
      toast(`ارسال همگانی انجام شد: ${toFaDigits(r.sent)} موفق، ${toFaDigits(r.failed)} ناموفق.`)
      setBroadcast({ subject: '', message: '' })
      logs.reload()
    } catch (e2) { toast((e2 as Error).message, 'warn') } finally { setBusy(null) }
  }
  return (
    <div className="grid max-w-6xl gap-5 lg:grid-cols-5">
      <div className="space-y-4 lg:col-span-2">
        <div className={cardCls}>
          <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><Mail size={17} className="text-saffron-600" /> پیکربندی Resend</h2>
          {status.state === 'loading' && <p className="mt-2 text-[11px] text-brand-800/55">در حال بررسی…</p>}
          {status.state === 'error' && <p className="mt-2 text-[10px] text-red-600">{status.err}</p>}
          {cfg && (
            <div className="mt-3 space-y-2 text-[10.5px] leading-6 text-brand-900">
              <p className="flex items-center justify-between gap-2 rounded-2xl bg-cream px-4 py-2.5">کلید API<span className={cx('rounded-full px-2.5 py-0.5 text-[9px] font-black', cfg.configured ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600')}>{cfg.configured ? 'تنظیم شده' : 'تنظیم نشده'}</span></p>
              <p className="flex items-center justify-between gap-2 rounded-2xl bg-cream px-4 py-2.5">فرستنده<span dir="ltr" className="font-mono text-[10px] font-bold">{cfg.from}</span></p>
              {cfg.from === 'onboarding@resend.dev' && <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-[9px] leading-5 text-amber-900">تا تأیید دامنه در Resend، ایمیل فقط به آدرس حساب Resend شما می‌رسد. پس از افزودن رکوردهای DNS، متغیر RESEND_FROM را به no-reply@yehja.ir تغییر دهید.</p>}
            </div>
          )}
          <label className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-brand-900/10 px-4 py-3 text-[10.5px] font-bold text-brand-900">ایمیل خودکار تغییر وضعیت سفارش
            <input type="checkbox" className="h-5 w-5 accent-emerald-700" disabled={busy === 'toggle' || auto === null} checked={auto ?? true} onChange={(e) => saveToggle(e.target.checked)} /></label>
        </div>
        <form onSubmit={sendSingle} className={cardCls}>
          <h2 className="flex items-center gap-2 text-[12px] font-black text-brand-950"><Send size={16} className="text-saffron-600" /> ارسال تکی</h2>
          <input dir="ltr" type="email" value={single.to} onChange={(e) => setSingle({ ...single, to: e.target.value })} placeholder="customer@example.com" className={fieldCls + ' mt-2 text-left'} required />
          <input value={single.subject} onChange={(e) => setSingle({ ...single, subject: e.target.value })} placeholder="موضوع" className={fieldCls + ' mt-2'} required maxLength={180} />
          <textarea value={single.message} onChange={(e) => setSingle({ ...single, message: e.target.value })} placeholder="متن پیام…" rows={4} className="mt-2 w-full rounded-2xl border border-brand-900/15 bg-cream p-3 text-[11px] leading-6 outline-none focus:border-saffron-500" required />
          <button type="submit" disabled={busy === 'single'} className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-brand-950 text-[11.5px] font-black text-saffron-300 hover:bg-brand-800 disabled:opacity-60"><Send size={15} /> {busy === 'single' ? 'در حال ارسال…' : 'ارسال ایمیل'}</button>
        </form>
        <form onSubmit={sendBroadcast} className={cardCls}>
          <h2 className="flex items-center gap-2 text-[12px] font-black text-brand-950"><Users size={16} className="text-saffron-600" /> ارسال همگانی<span className="mr-auto rounded-full bg-brand-50 px-2.5 py-0.5 text-[9px] font-black text-brand-900">{toFaDigits(count.data?.count ?? 0)} گیرنده</span></h2>
          <p className="mt-1 text-[8.5px] leading-5 text-brand-800/55">فقط به مشتریانی می‌رسد که ایمیل معتبر ثبت کرده‌اند (ایمیل‌های موقت @otp.yehja.ir خودکار حذف می‌شوند).</p>
          <input value={broadcast.subject} onChange={(e) => setBroadcast({ ...broadcast, subject: e.target.value })} placeholder="موضوع (مثال: حراج ویژهٔ یه جا)" className={fieldCls + ' mt-2'} required maxLength={180} />
          <textarea value={broadcast.message} onChange={(e) => setBroadcast({ ...broadcast, message: e.target.value })} placeholder="متن پیام همگانی…" rows={4} className="mt-2 w-full rounded-2xl border border-brand-900/15 bg-cream p-3 text-[11px] leading-6 outline-none focus:border-saffron-500" required />
          <button type="submit" disabled={busy === 'broadcast'} className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-saffron-500 text-[11.5px] font-black text-brand-950 hover:bg-saffron-400 disabled:opacity-60"><Users size={15} /> {busy === 'broadcast' ? 'در حال ارسال…' : 'ارسال به همه'}</button>
        </form>
      </div>
      <section className="lg:col-span-3">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><ScrollText size={17} className="text-saffron-600" /> ایمیل‌های اخیر (۵۰)</h2>
          <button onClick={logs.reload} className="flex h-9 items-center gap-1.5 rounded-xl border border-brand-900/15 bg-white px-3 text-[10px] font-black"><RefreshCw size={13} /> رفرش</button>
        </div>
        <LoadBox state={logs.state} err={logs.err} onRetry={logs.reload} label="لاگ ایمیل" />
        {logs.state === 'ready' && (
          <div className="overflow-hidden rounded-3xl border border-brand-900/10 bg-white shadow-sm">
            <table className="w-full text-right text-[9.5px]">
              <thead className="bg-cream text-[8px] uppercase text-brand-800/55"><tr><th className="px-3 py-2">زمان</th><th className="px-3 py-2">گیرنده</th><th className="px-3 py-2">رویداد</th><th className="px-3 py-2">وضعیت</th><th className="px-3 py-2">موضوع</th></tr></thead>
              <tbody className="divide-y divide-brand-900/5">
                {(logs.data?.logs ?? []).map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap px-3 py-2 text-[8.5px] text-brand-800/60">{shamsiTime(Date.parse(l.created_at))}</td>
                    <td className="px-3 py-2 font-mono text-[8.5px]" dir="ltr">{l.to_addr}</td>
                    <td className="px-3 py-2 font-mono text-[8px] text-brand-800/70" dir="ltr">{l.event}</td>
                    <td className="px-3 py-2"><span title={l.error ?? ''} className={cx('rounded-full px-2 py-0.5 text-[8px] font-black', l.status === 'sent' ? 'bg-emerald-100 text-emerald-700' : l.status.startsWith('skipped') ? 'bg-slate-100 text-slate-500' : 'bg-red-100 text-red-600')}>{l.status}</span></td>
                    <td className="max-w-48 truncate px-3 py-2" title={l.subject}>{l.subject}</td>
                  </tr>
                ))}
                {(logs.data?.logs ?? []).length === 0 && <tr><td colSpan={5} className="p-5 text-center text-brand-800/55">هنوز ایمیلی ارسال نشده است.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
/* ---------------- سبدهای رهاشده ---------------- */
export function AbandonedCartsPanel() {
  const { toast } = useApp()
  const { data, state, err, reload } = useLoad(useCallback(() => abandonedCartsApi.list(), []), [])
  const [busyId, setBusyId] = useState<string | null>(null)
  const [busyAll, setBusyAll] = useState(false)
  const carts = data?.carts ?? []
  const totalValue = carts.reduce((x, c) => x + Number(c.subtotal || 0), 0)
  const remind = async (ids?: string[]) => {
    if (ids) setBusyId(ids[0]); else setBusyAll(true)
    try {
      const r = await abandonedCartsApi.remind(ids)
      toast(`یادآوری ارسال شد: ${toFaDigits(r.sent)} موفق · ${toFaDigits(r.failed)} ناموفق`, r.failed > 0 && r.sent === 0 ? 'warn' : 'ok')
      reload()
    } catch (e) { toast((e as Error).message, 'warn') } finally { setBusyId(null); setBusyAll(false) }
  }
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><BellRing size={17} className="text-saffron-600" /> سبدهای رهاشده ({toFaDigits(carts.length)})</h2>
        <div className="flex items-center gap-2">
          {state === 'ready' && carts.length > 0 && <span className="text-[10px] font-bold text-brand-800/60">ارزش کل: {formatToman(totalValue)}</span>}
          <button onClick={reload} className="flex h-9 items-center gap-1.5 rounded-xl border border-brand-900/15 bg-white px-3 text-[10px] font-black"><RefreshCw size={13} /> رفرش</button>
          {state === 'ready' && carts.length > 0 && (
            <button onClick={() => void remind()} disabled={busyAll} className="flex h-9 items-center gap-1.5 rounded-xl bg-brand-900 px-4 text-[10px] font-black text-saffron-300 hover:bg-brand-800 disabled:opacity-60">
              <Send size={13} /> {busyAll ? 'در حال ارسال…' : `یادآوری به همه (${toFaDigits(carts.length)})`}
            </button>
          )}
        </div>
      </div>
      <p className="mb-2 text-[9.5px] leading-6 text-brand-800/60">سبدهایی که بیش از ۲ ساعت بدون تکمیل خرید مانده‌اند. «ارسال یادآوری» برای مشتری <b>پیامک + ایمیل</b> و یک کد تخفیف یک‌بارمصرف با پیشوند <code dir="ltr" className="font-mono">BACK</code> می‌سازد (۱۰٪، تا ۷ روز). یادآوری خودکار هر ۱۵ دقیقه اجرا می‌شود؛ این دکمه فقط ارسال فوری و دستی است.</p>
      <LoadBox state={state} err={err} onRetry={reload} label="سبدهای رهاشده" />
      <div className="space-y-2">
        {state === 'ready' && carts.length === 0 && <p className="rounded-3xl border border-dashed border-brand-900/20 bg-white p-8 text-center text-[11px] text-brand-800/55">سبد رهاشدهٔ واجد شرایط یادآوری نیست.</p>}
        {state === 'ready' && carts.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center gap-3 rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm">
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 text-[11px] font-black text-brand-950">
                <span dir="ltr" className="font-mono">{c.phone}</span>
                {c.name && <span className="font-bold text-brand-800/70">· {c.name}</span>}
                {c.coupon_code && <code dir="ltr" className="rounded-lg bg-amber-50 px-2 py-0.5 font-mono text-[9px] font-black text-amber-800">{c.coupon_code}</code>}
              </p>
              <p className="mt-1 text-[9.5px] leading-5 text-brand-800/65">
                {toFaDigits(c.item_count)} قلم · {formatToman(Number(c.subtotal || 0))} · آخرین حضور: {shamsiTime(Date.parse(c.last_seen_at))} · تعداد یادآوری‌های قبلی: {toFaDigits(c.notify_count)}
              </p>
            </div>
            <button onClick={() => void remind([c.id])} disabled={busyId === c.id} className="flex h-9 items-center gap-1.5 rounded-xl border border-saffron-500/60 bg-saffron-400/15 px-4 text-[10px] font-black text-saffron-800 hover:bg-saffron-400/25 disabled:opacity-60">
              <Send size={13} /> {busyId === c.id ? 'در حال ارسال…' : 'ارسال یادآوری'}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ---------------- قیف خرید (فقط مالک) ---------------- */
export function FunnelPanel() {
  const { data, state, err, reload } = useLoad(useCallback(() => conversionApi.funnel(), []), [])
  const funnel = data?.funnel
  const fmtRate = (n: number) => `${toFaDigits(n.toLocaleString('en-US', { maximumFractionDigits: 1 }))}٪`
  const block = (title: string, a: { orders: number; completed: number; cancelled: number; revenue: number; avgOrder: number; carts: { synced: number; active: number; converted: number }; cartToOrderRate: number }) => (
    <div className={cardCls}>
      <p className="mb-2 text-[11px] font-black text-brand-950">{title}</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { label: 'ثبت سفارش', value: toFaDigits(a.orders) },
          { label: 'تحویل‌شده', value: toFaDigits(a.completed) },
          { label: 'لغو/بازگشت', value: toFaDigits(a.cancelled) },
          { label: 'درآمد', value: formatToman(a.revenue) },
          { label: 'میانگین سبد', value: formatToman(a.avgOrder) },
          { label: 'سبد همگام‌شده', value: toFaDigits(a.carts.synced) },
          { label: 'سبد فعال', value: toFaDigits(a.carts.active) },
          { label: 'سبد منجر به خرید', value: toFaDigits(a.carts.converted) },
        ].map((x) => (
          <div key={x.label} className="rounded-2xl border border-brand-900/10 bg-cream p-3">
            <p className="text-[8.5px] font-bold text-brand-800/60">{x.label}</p>
            <p className="mt-0.5 truncate text-[12px] font-black text-brand-950" title={x.value}>{x.value}</p>
          </div>
        ))}
      </div>
      <p className="mt-2 flex items-center justify-between rounded-2xl bg-saffron-400/15 px-3 py-2 text-[10px] font-black text-brand-950">
        <span>نرخ تبدیل «سبد همگام‌شده» ← «سفارش ثبت‌شده»</span>
        <span className="text-saffron-800">{fmtRate(a.cartToOrderRate)}</span>
      </p>
    </div>
  )
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><ListChecks size={17} className="text-saffron-600" /> قیف خرید <span className="rounded-full bg-brand-900/5 px-2 py-0.5 text-[8px] font-black text-brand-800/60">۳۰ و ۷ روز اخیر</span></h2>
        <button onClick={reload} className="flex h-9 items-center gap-1.5 rounded-xl border border-brand-900/15 bg-white px-3 text-[10px] font-black"><RefreshCw size={13} /> رفرش</button>
      </div>
      <p className="mb-2 text-[9.5px] leading-6 text-brand-800/60">این گزارش از روی سفارش‌ها و سبدهای همگام‌شدهٔ سرور ساخته می‌شود و نیاز به ابزار تحلیل بیرونی ندارد. «تحویل‌شده» یعنی سفارش با وضعیت delivered؛ «لغو/بازگشت» شامل cancelled و refunded است. درآمد روی سفارش‌های غیرلغو جمع زده می‌شود.</p>
      <LoadBox state={state} err={err} onRetry={reload} label="قیف خرید" />
      {state === 'ready' && funnel && (
        <div className="space-y-3">
          {block('۳۰ روز اخیر', funnel.d30)}
          {block('۷ روز اخیر', funnel.d7)}
          <div className={cardCls}>
            <p className="mb-2 text-[11px] font-black text-brand-950">پرفروش‌ترین کالاها <span className="font-bold text-brand-800/50">(بر اساس تعداد فروش ثبت‌شده)</span></p>
            <ol className="divide-y divide-brand-900/8">
              {funnel.topProducts.map((p, i) => (
                <li key={p.id} className="flex items-center gap-2 py-2 text-[10.5px]">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-brand-900 text-[9px] font-black text-saffron-300">{toFaDigits(i + 1)}</span>
                  <span className="min-w-0 flex-1 truncate font-bold text-brand-950">{p.title}</span>
                  <span className="shrink-0 font-black text-saffron-800">{toFaDigits(p.sales)} فروش</span>
                </li>
              ))}
              {funnel.topProducts.length === 0 && <li className="py-4 text-center text-[10px] text-brand-800/55">هنوز آماری ثبت نشده است.</li>}
            </ol>
          </div>
        </div>
      )}
    </div>
  )
}
/* ---------------- تیکت‌های پشتیبانی (owner/admin) ---------------- */
export function TicketsPanel() {
  const { toast } = useApp()
  const [status, setStatus] = useState<'all' | 'open' | 'answered' | 'closed'>('open')
  const [reply, setReply] = useState<Record<string, string>>({})
  const [busyId, setBusyId] = useState('')
  const { data, setData, state, err, reload } = useLoad(useCallback(() => ticketsApi.list(), []), [])
  const list = (data ?? []).filter((t) => status === 'all' || t.status === status)
  const sendReply = async (id: string) => {
    const body = (reply[id] ?? '').trim()
    if (!body) { toast('متن پاسخ را بنویسید.', 'warn'); return }
    setBusyId(id)
    try {
      await ticketsApi.adminReply(id, body)
      setData((d) => (d ?? []).map((t) => t.id === id ? { ...t, status: 'answered' as const, replies: [...t.replies, { from: 'admin' as const, body, at: Date.now() }] } : t))
      setReply((m) => ({ ...m, [id]: '' }))
      toast('پاسخ ثبت شد.')
    } catch (e) { toast((e as Error).message, 'warn') } finally { setBusyId('') }
  }
  const closeT = async (id: string) => {
    setBusyId(id)
    try {
      await ticketsApi.adminClose(id)
      setData((d) => (d ?? []).map((t) => t.id === id ? { ...t, status: 'closed' as const } : t))
      toast('تیکت بسته شد.')
    } catch (e) { toast((e as Error).message, 'warn') } finally { setBusyId('') }
  }
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><LifeBuoy size={17} className="text-saffron-600" /> تیکت‌های پشتیبانی ({toFaDigits(list.length)})</h2>
        <div className="flex gap-1.5">{(['open', 'answered', 'closed', 'all'] as const).map((s) => (
          <button key={s} onClick={() => setStatus(s)} className={cx('rounded-2xl border px-4 py-2 text-[10px] font-black', status === s ? 'border-brand-900 bg-brand-900 text-saffron-300' : 'border-brand-900/15 text-brand-900 hover:bg-brand-50')}>{s === 'open' ? 'در انتظار' : s === 'answered' ? 'پاسخ داده شد' : s === 'closed' ? 'بسته' : 'همه'}</button>
        ))}</div>
      </div>
      <LoadBox state={state} err={err} onRetry={reload} label="تیکت‌ها" />
      <div className="space-y-2">
        {state === 'ready' && list.length === 0 && <p className="rounded-3xl border border-dashed border-brand-900/20 bg-white p-8 text-center text-[11px] text-brand-800/55">تیکتی در این وضعیت نیست.</p>}
        {state === 'ready' && list.map((t) => (
          <div key={t.id} className="rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11.5px] font-black text-brand-950">{t.subject}<span className="mr-2 font-mono text-[8px] text-brand-800/45" dir="ltr">{t.ticketNumber}</span></p>
              <span className={cx('rounded-full px-2.5 py-0.5 text-[8.5px] font-black', t.status === 'open' ? 'bg-amber-100 text-amber-800' : t.status === 'answered' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600')}>{t.status === 'open' ? 'در انتظار پاسخ' : t.status === 'answered' ? 'پاسخ داده شد' : 'بسته شد'}</span>
            </div>
            <p className="mt-1 text-[9px] text-brand-800/55">{t.userName || 'کاربر'} · {shamsiTime(t.createdAt)}</p>
            <p className="mt-1.5 whitespace-pre-wrap rounded-2xl bg-cream p-3 text-[11px] leading-6 text-brand-900">{t.body}</p>
            {(t.replies ?? []).map((r, i) => (
              <p key={i} className={cx('mt-1.5 whitespace-pre-wrap rounded-2xl p-3 text-[10.5px] leading-6', r.from === 'admin' ? 'border border-brand-100 bg-brand-50' : 'bg-cream')}><b>{r.from === 'admin' ? 'پاسخ پشتیبانی:' : 'کاربر:'}</b> {r.body}</p>
            ))}
            {t.status !== 'closed' && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <input value={reply[t.id] ?? ''} onChange={(e) => setReply((m) => ({ ...m, [t.id]: e.target.value }))} placeholder="پاسخ پشتیبانی…" className={fieldCls + ' min-w-0 flex-1'} onKeyDown={(e) => { if (e.key === 'Enter') void sendReply(t.id) }} />
                <button onClick={() => void sendReply(t.id)} disabled={busyId === t.id} aria-label="ارسال پاسخ" className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-900 text-saffron-300 hover:bg-brand-800 disabled:opacity-50"><Send size={16} /></button>
                <button onClick={() => void closeT(t.id)} disabled={busyId === t.id} className="h-11 rounded-xl border border-brand-900/15 px-4 text-[10px] font-bold text-brand-800 hover:bg-brand-50 disabled:opacity-50">بستن تیکت</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
