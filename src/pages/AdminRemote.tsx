import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Save, RefreshCw, ShieldAlert, Eye, EyeOff, Star, Trash2,
  MessageSquareText, TicketPercent, FolderTree, FileText, Settings, ScrollText, Plus, Ban, Check, Mail, Send, Users,
} from 'lucide-react'
import {
  catalogApi, contentApi, settingsApi, logsApi, emailApi,
  type RemoteCategory, type RemoteCoupon, type RemoteReview,
} from '../lib/adminApi'
import { useApp } from '../store/AppContext'
import { cx, formatToman, toFaDigits, shamsiTime } from '../lib/format'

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
const blankCoupon = { code: '', title: '', type: 'percent' as 'percent' | 'fixed', value: 10, minOrderAmount: 0, maxDiscountAmount: 0, usageLimit: 100, expiresAt: '', isActive: true }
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
      const { coupon } = await catalogApi.saveCoupon({ ...form, expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null })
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
          <label className="text-[9px] font-black text-brand-900/70">ظرفیت استفاده<input type="number" min={1} value={form.usageLimit} onChange={(e) => setForm({ ...form, usageLimit: Number(e.target.value) })} className={fieldCls + ' mt-1'} /></label>
          <label className="text-[9px] font-black text-brand-900/70">انقضا (اختیاری)<input type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} className={fieldCls + ' mt-1'} dir="ltr" /></label>
        </div>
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
            <p className="mt-1.5 text-[11px] leading-6 text-brand-900/85">{r.data?.comment ?? '—'}</p>
            <div className="mt-2 flex items-center justify-between gap-2">
              <p className="text-[9px] text-brand-800/55">{r.data?.userName ?? 'ناشناس'} · {shamsiTime(Date.parse(r.created_at))}</p>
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
        <div className="flex gap-1.5">{([['banners', 'بنرها'], ['faqs', 'سؤالات متداول'], ['pages', 'صفحات'], ['shippingMethods', 'روش‌های ارسال']] as const).map(([k, label]) => (
          <button key={k} onClick={() => setKey(k)} className={cx('rounded-2xl border px-4 py-2 text-[10px] font-black', key === k ? 'border-brand-900 bg-brand-900 text-saffron-300' : 'border-brand-900/15 text-brand-900 hover:bg-brand-50')}>{label}</button>
        ))}</div>
      </div>
      <LoadBox state={state} err={err} onRetry={reload} label="محتوا" />
      {state === 'ready' && (
        <div className={cardCls}>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[9px] leading-5 text-brand-800/55">ذخیره‌سازی فقط پس از بررسی JSON انجام می‌شود.</p>
            <button onClick={save} disabled={!dirty || busy} className={cx('flex h-10 shrink-0 items-center gap-1.5 rounded-2xl px-5 text-[10.5px] font-black transition', dirty ? 'bg-brand-950 text-saffron-300 hover:bg-brand-800' : 'cursor-default bg-cream text-brand-800/35')}><Save size={14} /> {busy ? '…' : 'ذخیره'}</button>
          </div>
          <textarea dir="ltr" spellCheck={false} value={raw} onChange={(e) => { setRaw(e.target.value); setDirty(true) }} rows={22} className="mt-2 w-full rounded-2xl border border-brand-900/15 bg-[#0f1420] p-3 font-mono text-[10px] leading-5 text-emerald-200 outline-none focus:border-saffron-500" />
          <p className="mt-2 text-[8.5px] leading-5 text-brand-800/50">این بخش ساختار JSON دارد: آرایه‌ای از آیتم‌ها. قبل از ذخیره، JSON در مرورگر و سمت سرور بررسی می‌شود. برای بنرها فیلدهای متداول: id, badge, title, subtitle, ctaText, ctaLink, isActive, accentColor.</p>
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
  { key: 'taxPercent', label: 'مالیات/ارزش‌افزوده (٪)', kind: 'number' },
  { key: 'freeShippingThreshold', label: 'حد ارسال رایگان (تومان)', kind: 'number' },
  { key: 'defaultShippingCost', label: 'هزینهٔ پیش‌فرض ارسال (تومان)', kind: 'number' },
]
export function SettingsPanel() {
  const { toast } = useApp()
  const { data, setData, state, err, reload } = useLoad(useCallback(() => settingsApi.get(), []), [])
  const [draft, setDraft] = useState<Record<string, unknown>>({})
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (data?.settings) setDraft({ ...(data.settings.data as Record<string, unknown>) }) }, [data])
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
          <p className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2 text-[9px] leading-5 text-amber-900">این صفحه فقط فیلدهای امن را نشان می‌دهد. کلیدهای درگاه‌ها، پیامک، امنیتی و هوش مصنوعی عمداً اینجا نیستند و فقط از پنل Supabase قابل تغییرند.</p>
          <button onClick={save} disabled={busy} className="mt-3 flex h-11 items-center gap-2 rounded-2xl bg-brand-950 px-8 text-[12px] font-black text-saffron-300 hover:bg-brand-800 disabled:opacity-60"><Save size={15} /> {busy ? '…' : 'ذخیرهٔ تنظیمات'}</button>
        </div>
      )}
    </div>
  )
}

/* ---------------- لاگ‌ها و رویدادهای امنیتی (خواندنی) ---------------- */
export function LogsPanel() {
  const sms = useLoad(useCallback(() => logsApi.sms(), []), [])
  const sec = useLoad(useCallback(() => logsApi.security(), []), [])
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
