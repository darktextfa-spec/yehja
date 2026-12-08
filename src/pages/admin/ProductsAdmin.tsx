import { useMemo, useState } from 'react'
import { Plus, Search, Trash2, Star, X, PackageOpen } from 'lucide-react'
import { useApp } from '../../store/AppContext'
import { cx, formatToman, toFaDigits, uid } from '../../lib/format'
import type { ModelKind, Product } from '../../types'
import ProductArt from '../../components/ProductArt'

const emptyProduct = (categorySlug: string): Product => ({
  id: uid('p'), title: '', categorySlug, price: 0, salePrice: undefined, stock: 1,
  sku: 'YHJ-' + Math.floor(1e5 + Math.random() * 9e5), rating: 4.5, reviewsCount: 0, sales: 0,
  featured: false, bestseller: false, model: 'watch', hue: ['#123f3a', '#1d5b52'],
  short: '', description: '', specs: [], seoTitle: '', seoDesc: '', createdAt: Date.now(),
})

export default function ProductsAdmin() {
  const { products, categories, saveProduct, deleteProduct, toast } = useApp()
  const [q, setQ] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [editing, setEditing] = useState<Product | null>(null)
  const [specsText, setSpecsText] = useState('')

  const filtered = useMemo(
    () => products.filter((p) => (q.trim() ? [p.title, p.sku, p.short].join(' ').toLowerCase().includes(q.trim().toLowerCase()) : true)),
    [products, q],
  )

  const openEditor = (p: Product | null) => {
    const target = p ?? emptyProduct(categories[0]?.slug ?? '')
    setEditing({ ...target })
    setSpecsText((target.specs ?? []).map((s) => `${s.key}: ${s.value}`).join('\n'))
  }

  const save = () => {
    if (!editing) return
    if (!editing.title.trim() || editing.price <= 0) { toast('عنوان و قیمت معتبر الزامی است.', 'warn'); return }
    const specs = specsText.split('\n').map((line) => {
      const idx = line.indexOf(':')
      return idx > 0 ? { key: line.slice(0, idx).trim(), value: line.slice(idx + 1).trim() } : null
    }).filter(Boolean) as Product['specs']
    saveProduct({ ...editing, specs, seoTitle: editing.seoTitle || editing.title, seoDesc: editing.seoDesc || editing.short })
    setEditing(null)
  }

  const toggleAll = () => setSelected(selected.length === filtered.length ? [] : filtered.map((p) => p.id))
  const bulkDelete = () => {
    if (selected.length === 0) return
    if (!window.confirm(`${toFaDigits(selected.length)} محصول حذف شود؟ این عمل قابل بازگشت نیست.`)) return
    selected.forEach((id) => deleteProduct(id)); setSelected([])
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-base font-black text-brand-950">مدیریت محصولات ({toFaDigits(products.length)})</h1>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex h-10 min-w-48 items-center gap-1.5 rounded-2xl border border-brand-900/15 bg-white px-3">
            <Search size={15} className="text-brand-800/50" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="جستجو در محصولات…" aria-label="جستجوی محصول" className="h-full w-full bg-transparent text-[11px] outline-none" />
          </label>
          {selected.length > 0 && <button onClick={bulkDelete} className="flex h-10 items-center gap-1 rounded-2xl border border-red-200 bg-red-50 px-3 text-[10.5px] font-black text-red-700 hover:bg-red-100"><Trash2 size={14} /> حذف {toFaDigits(selected.length)} مورد</button>}
          <button onClick={() => openEditor(null)} className="flex h-10 items-center gap-1.5 rounded-2xl bg-brand-900 px-4 text-[10.5px] font-black text-saffron-300 hover:bg-brand-800"><Plus size={15} /> محصول جدید</button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-3xl border border-brand-900/10 bg-white shadow-sm">
        <table className="w-full min-w-[640px] text-right text-[10.5px]">
          <thead className="bg-cream text-[9px] uppercase text-brand-800/55">
            <tr>
              <th className="px-3 py-2.5"><input type="checkbox" className="accent-emerald-700" checked={filtered.length > 0 && selected.length === filtered.length} onChange={toggleAll} aria-label="انتخاب همه" /></th>
              <th className="px-3 py-2.5">محصول</th><th className="px-3 py-2.5">دسته</th><th className="px-3 py-2.5">قیمت</th><th className="px-3 py-2.5">موجودی</th><th className="px-3 py-2.5">فروش</th><th className="px-3 py-2.5">ویژه</th><th className="px-3 py-2.5"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-900/5">
            {filtered.map((p) => (
              <tr key={p.id} className="hover:bg-brand-50/40">
                <td className="px-3 py-2"><input type="checkbox" className="accent-emerald-700" checked={selected.includes(p.id)} onChange={() => setSelected(selected.includes(p.id) ? selected.filter((x) => x !== p.id) : [...selected, p.id])} aria-label={`انتخاب ${p.title}`} /></td>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl p-1" style={{ background: `linear-gradient(140deg, ${p.hue[0]}, ${p.hue[1]})` }}><ProductArt model={p.model} className="h-full w-full" /></span>
                    <span className="min-w-0"><span className="line-clamp-1 font-black text-brand-950">{p.title}</span><span className="font-mono text-[8.5px] text-brand-800/50" dir="ltr">{p.sku}</span></span>
                  </div>
                </td>
                <td className="px-3 py-2">{categories.find((c) => c.slug === p.categorySlug)?.name ?? p.categorySlug}</td>
                <td className="px-3 py-2"><span className="font-black">{formatToman(p.salePrice ?? p.price)}</span>{p.salePrice && <span className="block text-[8.5px] text-brand-800/45 line-through">{formatToman(p.price)}</span>}</td>
                <td className="px-3 py-2"><span className={cx('rounded-full px-2 py-0.5 text-[8.5px] font-black', p.stock === 0 ? 'bg-red-100 text-red-700' : p.stock <= 6 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800')}>{p.stock === 0 ? 'ناموجود' : `${toFaDigits(p.stock)} عدد`}</span></td>
                <td className="px-3 py-2">{toFaDigits(p.sales)}</td>
                <td className="px-3 py-2"><button onClick={() => saveProduct({ ...p, featured: !p.featured })} aria-label="تغییر وضعیت ویژه" aria-pressed={p.featured}><Star size={17} className={p.featured ? 'fill-saffron-400 text-saffron-500' : 'text-slate-300'} /></button></td>
                <td className="px-3 py-2"><div className="flex justify-end gap-1"><button onClick={() => openEditor(p)} className="rounded-xl border border-brand-900/15 px-3 py-1.5 text-[9.5px] font-bold hover:bg-brand-50">ویرایش</button><button onClick={() => window.confirm('حذف شود؟') && deleteProduct(p.id)} aria-label="حذف محصول" className="rounded-xl border border-red-200 p-1.5 text-red-600 hover:bg-red-50"><Trash2 size={14} /></button></div></td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && <p className="flex flex-col items-center gap-2 p-8 text-[11px] text-brand-800/55"><PackageOpen size={30} /> محصولی یافت نشد.</p>}
      </div>

      {/* ===== مودال ویرایش/افزودن ===== */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-brand-950/60 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="ویرایش محصول">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-brand-900/10 pb-3">
              <h2 className="text-[13px] font-black text-brand-950">{editing.createdAt && products.some((p) => p.id === editing.id) ? 'ویرایش محصول' : 'محصول جدید'}</h2>
              <button onClick={() => setEditing(null)} aria-label="بستن" className="rounded-xl p-2 hover:bg-brand-50"><X size={18} /></button>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <input placeholder="نام محصول *" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className={fCls + ' sm:col-span-2'} autoFocus />
              <select value={editing.categorySlug} onChange={(e) => setEditing({ ...editing, categorySlug: e.target.value })} className={fCls} aria-label="دسته‌بندی">{categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select>
              <select value={editing.model} onChange={(e) => setEditing({ ...editing, model: e.target.value as ModelKind })} className={fCls} aria-label="مدل سه‌بعدی"><option value="watch">⌚ مدل سه‌بعدی: ساعت</option><option value="backpack">🎒 مدل سه‌بعدی: کوله</option></select>
              <label className="text-[9.5px] font-bold text-brand-800/70">قیمت (تومان) *<input type="number" min={0} dir="ltr" value={editing.price} onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })} className={fCls + ' mt-0.5 text-left font-mono'} /></label>
              <label className="text-[9.5px] font-bold text-brand-800/70">قیمت با تخفیف (اختیاری)<input type="number" min={0} dir="ltr" value={editing.salePrice ?? ''} onChange={(e) => setEditing({ ...editing, salePrice: e.target.value === '' ? undefined : Number(e.target.value) })} className={fCls + ' mt-0.5 text-left font-mono'} /></label>
              <label className="text-[9.5px] font-bold text-brand-800/70">موجودی<input type="number" min={0} dir="ltr" value={editing.stock} onChange={(e) => setEditing({ ...editing, stock: Number(e.target.value) })} className={fCls + ' mt-0.5 text-left font-mono'} /></label>
              <label className="text-[9.5px] font-bold text-brand-800/70">SKU<input dir="ltr" value={editing.sku} onChange={(e) => setEditing({ ...editing, sku: e.target.value })} className={fCls + ' mt-0.5 text-left font-mono'} /></label>
              <input placeholder="توضیح کوتاه (یک خط)" value={editing.short} onChange={(e) => setEditing({ ...editing, short: e.target.value })} className={fCls + ' sm:col-span-2'} />
              <textarea placeholder="توضیحات کامل…" rows={3} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="sm:col-span-2 rounded-2xl border border-brand-900/15 bg-cream p-3 text-[11px] leading-6 outline-none focus:border-saffron-500" />
              <textarea placeholder={'مشخصات فنی — هر خط: کلید: مقدار\nنمایشگر: AMOLED…'} rows={4} dir="rtl" value={specsText} onChange={(e) => setSpecsText(e.target.value)} className="sm:col-span-2 rounded-2xl border border-brand-900/15 bg-cream p-3 font-mono text-[10px] leading-6 outline-none focus:border-saffron-500" />
              <input placeholder="عنوان سئو (اختیاری)" value={editing.seoTitle} onChange={(e) => setEditing({ ...editing, seoTitle: e.target.value })} className={fCls} />
              <input placeholder="توضیحات سئو (اختیاری)" value={editing.seoDesc} onChange={(e) => setEditing({ ...editing, seoDesc: e.target.value })} className={fCls} />
              <div className="flex gap-4 sm:col-span-2">
                <label className="flex items-center gap-2 text-[11px] font-bold"><input type="checkbox" className="accent-emerald-700" checked={editing.featured} onChange={(e) => setEditing({ ...editing, featured: e.target.checked })} /> محصول ویژه</label>
                <label className="flex items-center gap-2 text-[11px] font-bold"><input type="checkbox" className="accent-emerald-700" checked={editing.bestseller} onChange={(e) => setEditing({ ...editing, bestseller: e.target.checked })} /> پرفروش</label>
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <button onClick={save} className="flex-1 rounded-2xl bg-brand-950 py-3 text-[12px] font-black text-saffron-300 hover:bg-brand-800">ذخیره محصول ✓</button>
              <button onClick={() => setEditing(null)} className="rounded-2xl border border-brand-900/15 px-6 text-[11px] font-bold">انصراف</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const fCls = 'h-11 w-full rounded-2xl border border-brand-900/15 bg-cream px-3 text-[11px] outline-none focus:border-saffron-500'
