import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Search, Star, PackageOpen, Save, RefreshCw, ShieldAlert, Eye, EyeOff, Plus, Trash2, X, Image as ImageIcon, ChevronDown, ChevronUp,
} from 'lucide-react'
import { adminApi, type RemoteProduct } from '../../lib/adminApi'
import { cx, toFaDigits } from '../../lib/format'

interface Draft {
  id?: string
  title: string
  slug: string
  price: number
  salePrice: number
  stock: number
  category_id: string
  sku: string
  short: string
  description: string
  specsText: string
  imageUrl: string
  model: 'watch' | 'backpack'
  hueA: string
  hueB: string
  rating: number
  reviewsCount: number
  sales: number
  bestseller: boolean
  seoTitle: string
  seoDesc: string
  is_active: boolean
  featured: boolean
}

const blankDraft = (): Draft => ({
  title: '', slug: '', price: 1000000, salePrice: 0, stock: 10, category_id: '',
  sku: '', short: '', description: '', specsText: '', imageUrl: '', model: 'watch',
  hueA: '#64748b', hueB: '#1e293b', rating: 4.6, reviewsCount: 0, sales: 0,
  bestseller: false, seoTitle: '', seoDesc: '', is_active: true, featured: false,
})

const fromProduct = (p: RemoteProduct): Draft => {
  const d = p.data ?? {}
  const specs = Array.isArray(d.specs) ? d.specs : []
  const hue = Array.isArray(d.hue) ? d.hue : []
  return {
    id: p.id,
    title: p.title ?? '',
    slug: p.slug ?? '',
    price: Number(p.price ?? 0),
    salePrice: Number(d.salePrice ?? 0),
    stock: Number(p.stock ?? 0),
    category_id: p.category_id ?? '',
    sku: d.sku ?? '',
    short: d.short ?? '',
    description: d.description ?? '',
    specsText: specs.map((x) => `${x.key}: ${x.value}`).join('\n'),
    imageUrl: d.imageUrl ?? '',
    model: d.model === 'backpack' ? 'backpack' : 'watch',
    hueA: hue[0] ?? '#64748b',
    hueB: hue[1] ?? '#1e293b',
    rating: Number(d.rating ?? 4.5),
    reviewsCount: Number(d.reviewsCount ?? 0),
    sales: Number(d.sales ?? 0),
    bestseller: !!d.bestseller,
    seoTitle: d.seoTitle ?? '',
    seoDesc: d.seoDesc ?? '',
    is_active: !!p.is_active,
    featured: !!p.featured,
  }
}

const parseSpecs = (text: string) =>
  text.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
    const i = line.indexOf(':')
    if (i < 0) return { key: line, value: '' }
    return { key: line.slice(0, i).trim(), value: line.slice(i + 1).trim() }
  }).filter((x) => x.key).slice(0, 60)

export default function ProductsAdmin({ restricted }: { restricted?: boolean }) {
  const [products, setProducts] = useState<RemoteProduct[]>([])
  const [q, setQ] = useState('')
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [openId, setOpenId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [newDraft, setNewDraft] = useState<Draft>(blankDraft())
  const [busyId, setBusyId] = useState<string | null>(null)
  const [savedId, setSavedId] = useState<string | null>(null)

  const load = useCallback(() => {
    setState('loading'); setError('')
    adminApi.products(q.trim() || undefined)
      .then((r) => { setProducts(r.products); setDrafts({}); setState('ready') })
      .catch((e: Error) => { setError(e.message); setState('error') })
  }, [q])

  useEffect(() => { load() }, [load])

  const categories = useMemo(() => Array.from(new Set(products.map((p) => (p.category_id ?? '')).filter(Boolean))).sort(), [products])
  const patchDraft = (id: string, patch: Partial<Draft>) => setDrafts((m) => ({ ...m, [id]: { ...m[id], ...patch } }))
  const draftFor = (p: RemoteProduct): Draft => drafts[p.id] ?? fromProduct(p)
  const isDirty = (id: string) => !!drafts[id]

  const saveOne = async (id: string, source: Draft) => {
    const specs = parseSpecs(source.specsText)
    const payload = {
      ...(source.id ? { id: source.id } : {}),
      title: source.title.trim(),
      slug: source.slug.trim() || undefined,
      price: Math.max(0, Math.round(Number(source.price) || 0)),
      salePrice: Math.max(0, Math.round(Number(source.salePrice) || 0)),
      stock: Math.max(0, Math.round(Number(source.stock) || 0)),
      category_id: source.category_id.trim() || null,
      is_active: source.is_active,
      featured: source.featured,
      sku: source.sku.trim() || undefined,
      data: {
        short: source.short.trim(),
        description: source.description.trim(),
        specs,
        imageUrl: source.imageUrl.trim(),
        model: source.model,
        hue: [source.hueA, source.hueB] as [string, string],
        rating: Number(source.rating) || 0,
        reviewsCount: Math.max(0, Math.round(Number(source.reviewsCount) || 0)),
        sales: Math.max(0, Math.round(Number(source.sales) || 0)),
        bestseller: source.bestseller,
        seoTitle: source.seoTitle.trim(),
        seoDesc: source.seoDesc.trim(),
      },
    }
    setBusyId(id); setSavedId(null)
    try {
      const { product } = await adminApi.saveProduct(payload as never)
      setProducts((list) => {
        const exists = list.some((x) => x.id === product.id)
        const merged = { ...product, data: { ...(product.data ?? {}), ...(payload.data ?? {}) } }
        return exists ? list.map((x) => (x.id === product.id ? merged : x)) : [merged, ...list]
      })
      setDrafts((m) => { const n = { ...m }; delete n[id]; return n })
      setSavedId(product.id); window.setTimeout(() => setSavedId(null), 1800)
      return product
    } finally {
      setBusyId(null)
    }
  }

  const saveExisting = async (p: RemoteProduct) => {
    const d = draftFor(p)
    try { await saveOne(p.id, d) } catch (e) { setError((e as Error).message) }
  }

  const create = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newDraft.title.trim()) { setError('نام محصول لازم است.'); return }
    try {
      await saveOne('__new__', { ...newDraft, id: undefined })
      setCreating(false)
      setNewDraft(blankDraft())
      load()
    } catch (err) { setError((err as Error).message) }
  }

  const remove = async (p: RemoteProduct) => {
    if (!window.confirm(`حذف «${p.title}»؟ این کار برگشت‌ناپذیر است.`)) return
    setBusyId(p.id)
    try {
      await adminApi.deleteProduct(p.id)
      setProducts((list) => list.filter((x) => x.id !== p.id))
    } catch (e) { setError((e as Error).message) } finally { setBusyId(null) }
  }

  const renderForm = (d: Draft, onChange: (patch: Partial<Draft>) => void, compact = false) => (
    <div className="grid gap-2">
      <div className="grid gap-2 md:grid-cols-2">
        <label className="text-[9px] font-black text-brand-900/70 md:col-span-2">نام محصول*<input value={d.title} onChange={(e) => onChange({ title: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-brand-900/15 bg-cream px-3 text-[11px] outline-none focus:border-saffron-500" required /></label>
        <label className="text-[9px] font-black text-brand-900/70">slug (لاتین)<input dir="ltr" value={d.slug} onChange={(e) => onChange({ slug: e.target.value })} placeholder="x9-watch" className="mt-1 h-10 w-full rounded-xl border border-brand-900/15 bg-cream px-3 text-left font-mono text-[10px] outline-none focus:border-saffron-500" /></label>
        <label className="text-[9px] font-black text-brand-900/70">دسته (category_id)<input dir="ltr" value={d.category_id} onChange={(e) => onChange({ category_id: e.target.value })} placeholder="cat-watch" className="mt-1 h-10 w-full rounded-xl border border-brand-900/15 bg-cream px-3 text-left font-mono text-[10px] outline-none focus:border-saffron-500" /></label>
        <label className="text-[9px] font-black text-brand-900/70">قیمت (تومان)*<input type="number" min={0} step={10000} value={d.price} onChange={(e) => onChange({ price: Number(e.target.value) })} className="mt-1 h-10 w-full rounded-xl border border-brand-900/15 bg-cream px-3 text-left font-mono text-[10px] outline-none focus:border-saffron-500" /></label>
        <label className="text-[9px] font-black text-brand-900/70">قیمت ویژه (۰ = ندارد)<input type="number" min={0} step={10000} value={d.salePrice} onChange={(e) => onChange({ salePrice: Number(e.target.value) })} className="mt-1 h-10 w-full rounded-xl border border-brand-900/15 bg-cream px-3 text-left font-mono text-[10px] outline-none focus:border-saffron-500" /></label>
        <label className="text-[9px] font-black text-brand-900/70">موجودی<input type="number" min={0} value={d.stock} onChange={(e) => onChange({ stock: Number(e.target.value) })} className="mt-1 h-10 w-full rounded-xl border border-brand-900/15 bg-cream px-3 text-left font-mono text-[10px] outline-none focus:border-saffron-500" /></label>
        <label className="text-[9px] font-black text-brand-900/70">SKU<input dir="ltr" value={d.sku} onChange={(e) => onChange({ sku: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-brand-900/15 bg-cream px-3 text-left font-mono text-[10px] outline-none focus:border-saffron-500" /></label>
      </div>
      <label className="text-[9px] font-black text-brand-900/70">خلاصه<input value={d.short} onChange={(e) => onChange({ short: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-brand-900/15 bg-cream px-3 text-[10.5px] outline-none focus:border-saffron-500" /></label>
      <label className="text-[9px] font-black text-brand-900/70">توضیحات کامل<textarea rows={compact ? 3 : 4} value={d.description} onChange={(e) => onChange({ description: e.target.value })} className="mt-1 w-full rounded-xl border border-brand-900/15 bg-cream p-3 text-[10.5px] leading-6 outline-none focus:border-saffron-500" /></label>
      <div className="grid gap-2 md:grid-cols-2">
        <div>
          <label className="text-[9px] font-black text-brand-900/70">تصویر محصول (URL)<input dir="ltr" value={d.imageUrl} onChange={(e) => onChange({ imageUrl: e.target.value })} placeholder="https://… یا /img/product.jpg" className="mt-1 h-10 w-full rounded-xl border border-brand-900/15 bg-cream px-3 text-left font-mono text-[9px] outline-none focus:border-saffron-500" /></label>
          <div className="mt-2 flex h-32 items-center justify-center overflow-hidden rounded-2xl border border-brand-900/10 bg-brand-950/90">
            {d.imageUrl ? <img src={d.imageUrl} alt={d.title || 'محصول'} className="h-full w-full object-contain" onError={(e) => { (e.currentTarget as HTMLImageElement).style.opacity = '0.25' }} /> : <span className="flex flex-col items-center text-[10px] text-cream/55"><ImageIcon size={26} /> بدون تصویر — طرح SVG نمایش داده می‌شود</span>}
          </div>
        </div>
        <div className="grid gap-2">
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[9px] font-black text-brand-900/70">مدل<select value={d.model} onChange={(e) => onChange({ model: e.target.value as Draft['model'] })} className="mt-1 h-10 w-full rounded-xl border border-brand-900/15 bg-cream px-2 text-[10px] outline-none"><option value="watch">ساعت</option><option value="backpack">کوله/کیف</option></select></label>
            <label className="text-[9px] font-black text-brand-900/70">محبوب/فروش بالا<label className="mt-2 flex h-10 items-center gap-2 rounded-xl border border-brand-900/10 bg-cream px-3"><input type="checkbox" className="h-4 w-4 accent-emerald-700" checked={d.bestseller} onChange={(e) => onChange({ bestseller: e.target.checked })} /> پرفروش</label></label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[9px] font-black text-brand-900/70">رنگ اصلی<input type="color" value={d.hueA} onChange={(e) => onChange({ hueA: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-brand-900/15 bg-cream p-1" /></label>
            <label className="text-[9px] font-black text-brand-900/70">رنگ فریم/تسمه<input type="color" value={d.hueB} onChange={(e) => onChange({ hueB: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-brand-900/15 bg-cream p-1" /></label>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <label className="text-[9px] font-black text-brand-900/70">امتیاز<input type="number" step={0.1} min={0} max={5} value={d.rating} onChange={(e) => onChange({ rating: Number(e.target.value) })} className="mt-1 h-10 w-full rounded-xl border border-brand-900/15 bg-cream px-2 text-left font-mono text-[10px] outline-none" /></label>
            <label className="text-[9px] font-black text-brand-900/70">تعداد دیدگاه<input type="number" min={0} value={d.reviewsCount} onChange={(e) => onChange({ reviewsCount: Number(e.target.value) })} className="mt-1 h-10 w-full rounded-xl border border-brand-900/15 bg-cream px-2 text-left font-mono text-[10px] outline-none" /></label>
            <label className="text-[9px] font-black text-brand-900/70">فروش<input type="number" min={0} value={d.sales} onChange={(e) => onChange({ sales: Number(e.target.value) })} className="mt-1 h-10 w-full rounded-xl border border-brand-900/15 bg-cream px-2 text-left font-mono text-[10px] outline-none" /></label>
          </div>
        </div>
      </div>
      <label className="text-[9px] font-black text-brand-900/70">ویژگی‌ها (هر خط: کلید: مقدار)<textarea dir="auto" rows={compact ? 3 : 5} value={d.specsText} onChange={(e) => onChange({ specsText: e.target.value })} placeholder={'رم: ۸ گیگ\nباتری: ۱۴ روز\nگارانتی: ۱۸ ماه'} className="mt-1 w-full rounded-xl border border-brand-900/15 bg-cream p-3 font-mono text-[10px] leading-6 outline-none focus:border-saffron-500" /></label>
      <div className="grid gap-2 md:grid-cols-2">
        <label className="text-[9px] font-black text-brand-900/70">SEO Title<input value={d.seoTitle} onChange={(e) => onChange({ seoTitle: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-brand-900/15 bg-cream px-3 text-[10px] outline-none focus:border-saffron-500" /></label>
        <label className="text-[9px] font-black text-brand-900/70">SEO Description<input value={d.seoDesc} onChange={(e) => onChange({ seoDesc: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-brand-900/15 bg-cream px-3 text-[10px] outline-none focus:border-saffron-500" /></label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-[10px] font-bold text-brand-900"><input type="checkbox" className="h-5 w-5 accent-emerald-700" checked={d.is_active} onChange={(e) => onChange({ is_active: e.target.checked })} /> فعال (قابل خرید)</label>
        <label className="flex items-center gap-2 text-[10px] font-bold text-brand-900"><input type="checkbox" className="h-5 w-5 accent-saffron-500" checked={d.featured} onChange={(e) => onChange({ featured: e.target.checked })} /> محصول ویژه</label>
      </div>
    </div>
  )

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-base font-black text-brand-950">مدیریت محصولات — دیتابیس ({toFaDigits(products.length)})</h1>
        <div className="flex gap-2">
          {!restricted && <button onClick={() => setCreating((v) => !v)} className="flex h-9 items-center gap-1.5 rounded-xl bg-brand-950 px-4 text-[10px] font-black text-saffron-300 hover:bg-brand-800">{creating ? <X size={14} /> : <Plus size={14} />} {creating ? 'بستن فرم' : 'محصول جدید'}</button>}
          <button onClick={load} className="flex h-9 items-center gap-1.5 rounded-xl border border-brand-900/15 bg-white px-3 text-[10px] font-black text-brand-900 hover:bg-cream"><RefreshCw size={13} /> رفرش</button>
        </div>
      </div>

      <p className="rounded-2xl border border-brand-900/10 bg-cream px-3 py-2 text-[9px] leading-5 text-brand-800/70">
        ویرایش/افزودن/حذف محصول مستقیماً در Supabase ذخیره می‌شود و به‌محض رفرش فروشگاه اعمال می‌شود.
        {restricted ? ' فروشنده فقط قیمت، موجودی و فعال/غیرفعال را می‌تواند تغییر دهد.' : ' عکس از URL خوانده می‌شود؛ اگر خالی باشد همان طرح SVG فروشگاه نمایش داده می‌شود.'}
      </p>

      {error && (
        <div className="flex items-start gap-2 rounded-3xl border border-amber-300 bg-amber-50 p-4 text-[11px] leading-7 text-amber-900">
          <ShieldAlert size={18} className="mt-0.5 shrink-0" />
          <div><b>خطا:</b><br />{error}<button onClick={() => setError('')} className="mt-2 block rounded-xl bg-amber-600 px-4 py-1.5 text-[10px] font-black text-white">بستن</button></div>
        </div>
      )}

      {creating && !restricted && (
        <form onSubmit={create} className="rounded-3xl border border-saffron-400/40 bg-white p-4 shadow-sm">
          <h2 className="mb-2 flex items-center gap-2 text-[12px] font-black text-brand-950"><Plus size={16} className="text-saffron-600" /> محصول جدید</h2>
          {renderForm(newDraft, (patch) => setNewDraft((d) => ({ ...d, ...patch })), true)}
          <button type="submit" className="mt-3 flex h-11 items-center gap-2 rounded-2xl bg-brand-950 px-6 text-[11px] font-black text-saffron-300 hover:bg-brand-800"><Save size={15} /> ثبت محصول</button>
        </form>
      )}

      <label className="flex h-11 min-w-48 w-full max-w-md items-center gap-1.5 rounded-2xl border border-brand-900/15 bg-white px-3">
        <Search size={15} className="text-brand-800/50" />
        <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} placeholder="جستجو در نام محصول… (Enter)" aria-label="جستجوی محصول" className="h-full w-full bg-transparent text-[11px] outline-none" />
      </label>

      {state === 'loading' && <p className="rounded-3xl border border-dashed border-brand-900/20 bg-white p-10 text-center text-[11px] text-brand-800/55">در حال بارگذاری محصولات از دیتابیس…</p>}

      {state === 'ready' && (
        <div className="overflow-hidden rounded-3xl border border-brand-900/10 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-right text-[10.5px]">
              <thead className="bg-cream text-[9px] uppercase text-brand-800/55">
                <tr><th className="px-3 py-2.5">محصول</th><th className="px-3 py-2.5">دسته</th><th className="px-3 py-2.5">قیمت</th><th className="px-3 py-2.5">موجودی</th><th className="px-3 py-2.5">فعال</th><th className="px-3 py-2.5">ویژه</th><th className="px-3 py-2.5"></th></tr>
              </thead>
              <tbody className="divide-y divide-brand-900/5">
                {products.map((p) => {
                  const d = draftFor(p)
                  const dirty = isDirty(p.id)
                  const saving = busyId === p.id
                  const expanded = openId === p.id
                  return [
                    <tr key={p.id} className="hover:bg-brand-50/40">
                      <td className="px-3 py-2">
                        <button onClick={() => setOpenId(expanded ? null : p.id)} className="flex w-full items-center justify-between gap-2 rounded-xl px-1 py-1 text-right hover:bg-cream">
                          <span>
                            <b className="block text-[10.5px] text-brand-950">{d.title}</b>
                            <span className="block font-mono text-[8px] text-brand-800/45" dir="ltr">{p.id}</span>
                          </span>
                          {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                        </button>
                      </td>
                      <td className="px-3 py-2 text-[9px] text-brand-800/70" dir="ltr">{(p.category_id ?? '—').replace(/^cat-/, '')}</td>
                      <td className="px-3 py-2"><input type="number" min={0} step={1000} dir="ltr" value={d.price} onChange={(e) => patchDraft(p.id, { price: Number(e.target.value) })} className="h-9 w-28 rounded-xl border border-brand-900/15 bg-cream px-2 text-left font-mono text-[10.5px] outline-none focus:border-saffron-500" /></td>
                      <td className="px-3 py-2"><input type="number" min={0} dir="ltr" value={d.stock} onChange={(e) => patchDraft(p.id, { stock: Number(e.target.value) })} className="h-9 w-20 rounded-xl border border-brand-900/15 bg-cream px-2 text-left font-mono text-[10.5px] outline-none" /></td>
                      <td className="px-3 py-2"><button onClick={() => patchDraft(p.id, { is_active: !d.is_active })} aria-pressed={d.is_active} className={cx('flex h-8 w-8 items-center justify-center rounded-xl', d.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600')}>{d.is_active ? <Eye size={15} /> : <EyeOff size={15} />}</button></td>
                      <td className="px-3 py-2">{restricted ? <Star size={17} className={d.featured ? 'fill-saffron-400 text-saffron-500' : 'text-slate-200'} /> : <button onClick={() => patchDraft(p.id, { featured: !d.featured })} aria-pressed={d.featured}><Star size={17} className={d.featured ? 'fill-saffron-400 text-saffron-500' : 'text-slate-300'} /></button>}</td>
                      <td className="px-3 py-2">
                        <div className="flex gap-1">
                          <button onClick={() => saveExisting(p)} disabled={!dirty || saving} className={cx('flex h-9 items-center gap-1 rounded-xl px-3 text-[9.5px] font-black', dirty ? 'bg-brand-900 text-saffron-300 hover:bg-brand-800' : 'cursor-default bg-cream text-brand-800/35', savedId === p.id && 'bg-emerald-600 text-white')}><Save size={13} />{saving ? '…' : savedId === p.id ? '✓' : 'ذخیره'}</button>
                          {!restricted && <button onClick={() => remove(p)} disabled={saving} aria-label="حذف محصول" className="flex h-9 w-9 items-center justify-center rounded-xl border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50"><Trash2 size={15} /></button>}
                        </div>
                      </td>
                    </tr>,
                    expanded && !restricted ? (
                      <tr key={p.id + '-edit'} className="bg-brand-50/30">
                        <td colSpan={7} className="p-4">{renderForm(d, (patch) => patchDraft(p.id, patch))}</td>
                      </tr>
                    ) : null,
                  ]
                })}
              </tbody>
            </table>
          </div>
          {products.length === 0 && <p className="flex flex-col items-center gap-2 p-8 text-[11px] text-brand-800/55"><PackageOpen size={30} /> محصولی یافت نشد.</p>}
        </div>
      )}
    </div>
  )
}
