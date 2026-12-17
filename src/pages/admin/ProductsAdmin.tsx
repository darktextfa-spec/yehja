import { useCallback, useEffect, useState } from 'react'
import { Search, Star, PackageOpen, Save, RefreshCw, ShieldAlert, Eye, EyeOff } from 'lucide-react'
import { adminApi, type RemoteProduct } from '../../lib/adminApi'
import { cx, formatToman, toFaDigits } from '../../lib/format'

interface Draft {
  title?: string
  price?: number
  stock?: number
  is_active?: boolean
  featured?: boolean
}

export default function ProductsAdmin({ restricted }: { restricted?: boolean }) {
  const [products, setProducts] = useState<RemoteProduct[]>([])
  const [q, setQ] = useState('')
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [busyId, setBusyId] = useState<string | null>(null)
  const [savedId, setSavedId] = useState<string | null>(null)

  const load = useCallback(() => {
    setState('loading'); setError('')
    adminApi.products(q.trim() || undefined)
      .then((r) => { setProducts(r.products); setDrafts({}); setState('ready') })
      .catch((e: Error) => { setError(e.message); setState('error') })
  }, [q])

  useEffect(() => { load() }, [load])

  const patchDraft = (id: string, patch: Draft) => setDrafts((m) => ({ ...m, [id]: { ...m[id], ...patch } }))

  const merged = (p: RemoteProduct) => ({ ...p, ...(drafts[p.id] ?? {}) })

  const save = async (p: RemoteProduct) => {
    const d = drafts[p.id]
    if (!d) return
    setBusyId(p.id); setSavedId(null)
    try {
      await adminApi.updateProduct({ id: p.id, ...d })
      setProducts((list) => list.map((x) => (x.id === p.id ? { ...x, ...d } : x)))
      setDrafts((m) => { const n = { ...m }; delete n[p.id]; return n })
      setSavedId(p.id); window.setTimeout(() => setSavedId(null), 1600)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusyId(null)
    }
  }

  const isDirty = (id: string) => !!drafts[id] && Object.keys(drafts[id]).length > 0

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-base font-black text-brand-950">مدیریت محصولات — دیتابیس ({toFaDigits(products.length)})</h1>
        <button onClick={load} className="flex h-9 items-center gap-1.5 rounded-xl border border-brand-900/15 bg-white px-3 text-[10px] font-black text-brand-900 hover:bg-cream"><RefreshCw size={13} /> رفرش</button>
      </div>

      <p className="rounded-2xl border border-brand-900/10 bg-cream px-3 py-2 text-[9px] leading-5 text-brand-800/70">
        ویرایش‌های این صفحه مستقیماً در Supabase ذخیره می‌شود و به‌محض رفرش فروشگاه (yehja.ir) برای همه اعمال می‌شود.
        افزودن/حذف محصول از پنل هنوز فعال نیست؛ این بخش فقط ویرایش قیمت، موجودی، عنوان، وضعیت و «ویژه» را پوشش می‌دهد. حداکثر ۲۰۰ محصول اخیر نمایش داده می‌شود؛ برای یافتن بقیه جستجو کنید.
      </p>

      {state === 'error' && (
        <div className="flex items-start gap-2 rounded-3xl border border-amber-300 bg-amber-50 p-4 text-[11px] leading-7 text-amber-900">
          <ShieldAlert size={18} className="mt-0.5 shrink-0" />
          <div><b>این بخش فقط برای حساب‌های مجاز باز می‌شود.</b><br />{error}</div>
        </div>
      )}

      <label className="flex h-11 min-w-48 w-full max-w-md items-center gap-1.5 rounded-2xl border border-brand-900/15 bg-white px-3">
        <Search size={15} className="text-brand-800/50" />
        <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} placeholder="جستجو در نام محصول… (Enter)" aria-label="جستجوی محصول" className="h-full w-full bg-transparent text-[11px] outline-none" autoFocus />
      </label>

      {state === 'loading' && <p className="rounded-3xl border border-dashed border-brand-900/20 bg-white p-10 text-center text-[11px] text-brand-800/55">در حال بارگذاری محصولات از دیتابیس…</p>}

      {state === 'ready' && (
        <div className="overflow-x-auto rounded-3xl border border-brand-900/10 bg-white shadow-sm">
          <table className="w-full min-w-[760px] text-right text-[10.5px]">
            <thead className="bg-cream text-[9px] uppercase text-brand-800/55">
              <tr>
                <th className="px-3 py-2.5">محصول</th>
                <th className="px-3 py-2.5">دسته</th>
                <th className="px-3 py-2.5">قیمت (تومان)</th>
                <th className="px-3 py-2.5">موجودی</th>
                <th className="px-3 py-2.5">فعال</th>
                <th className="px-3 py-2.5">ویژه</th>
                <th className="px-3 py-2.5"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-900/5">
              {products.map((p) => {
                const m = merged(p)
                const dirty = isDirty(p.id)
                const saving = busyId === p.id
                return (
                  <tr key={p.id} className="hover:bg-brand-50/40">
                    <td className="px-3 py-2">
                      {restricted
                        ? <span className="block h-9 w-56 px-2 pt-2 text-[10px] font-bold leading-6">{m.title}</span>
                        : <input value={m.title} onChange={(e) => patchDraft(p.id, { title: e.target.value })} aria-label="عنوان محصول"
                        className="h-9 w-56 rounded-xl border border-transparent bg-transparent px-2 text-[10px] font-bold outline-none transition hover:border-brand-900/15 focus:border-saffron-500 focus:bg-cream" />}
                      <span className="block px-2 font-mono text-[8.5px] text-brand-800/45" dir="ltr">{p.id}</span>
                    </td>
                    <td className="px-3 py-2 text-[9px] text-brand-800/70" dir="ltr">{(p.category_id ?? '—').replace(/^cat-/, '')}</td>
                    <td className="px-3 py-2"><input type="number" min={0} step={1000} dir="ltr" value={m.price} onChange={(e) => patchDraft(p.id, { price: Number(e.target.value) })} aria-label="قیمت"
                      className="h-9 w-28 rounded-xl border border-brand-900/15 bg-cream px-2 text-left font-mono text-[10.5px] outline-none focus:border-saffron-500" /></td>
                    <td className="px-3 py-2"><input type="number" min={0} dir="ltr" value={m.stock} onChange={(e) => patchDraft(p.id, { stock: Number(e.target.value) })} aria-label="موجودی"
                      className={cx('h-9 w-20 rounded-xl border px-2 text-left font-mono text-[10.5px] outline-none focus:border-saffron-500', m.stock === 0 ? 'border-red-300 bg-red-50' : m.stock <= 6 ? 'border-amber-300 bg-amber-50' : 'border-brand-900/15 bg-cream')} /></td>
                    <td className="px-3 py-2">
                      <button onClick={() => patchDraft(p.id, { is_active: !m.is_active })} aria-label={m.is_active ? 'غیرفعال کن' : 'فعال کن'} aria-pressed={m.is_active}
                        className={cx('flex h-8 w-8 items-center justify-center rounded-xl transition', m.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600')}>
                        {m.is_active ? <Eye size={15} /> : <EyeOff size={15} />}
                      </button>
                    </td>
                    <td className="px-3 py-2">
                      {restricted
                        ? <Star size={17} className={m.featured ? 'fill-saffron-400 text-saffron-500' : 'text-slate-200'} />
                        : <button onClick={() => patchDraft(p.id, { featured: !m.featured })} aria-label="تغییر وضعیت ویژه" aria-pressed={m.featured}>
                        <Star size={17} className={m.featured ? 'fill-saffron-400 text-saffron-500' : 'text-slate-300'} />
                      </button>}
                    </td>
                    <td className="px-3 py-2">
                      <button onClick={() => save(p)} disabled={!dirty || saving} aria-label="ذخیره"
                        className={cx('flex h-9 items-center gap-1 rounded-xl px-3 text-[9.5px] font-black transition', dirty ? 'bg-brand-900 text-saffron-300 hover:bg-brand-800' : 'cursor-default bg-cream text-brand-800/35', savedId === p.id && 'bg-emerald-600 text-white')}>
                        <Save size={13} /> {saving ? '…' : savedId === p.id ? 'ذخیره شد ✓' : 'ذخیره'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {products.length === 0 && <p className="flex flex-col items-center gap-2 p-8 text-[11px] text-brand-800/55"><PackageOpen size={30} /> محصولی یافت نشد.</p>}
        </div>
      )}
    </div>
  )
}
