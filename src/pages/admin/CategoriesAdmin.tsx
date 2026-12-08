import { useState } from 'react'
import { FolderTree, Plus, Trash2, Package } from 'lucide-react'
import { useApp } from '../../store/AppContext'
import { cx, toFaDigits, uid } from '../../lib/format'
import type { Category } from '../../types'

export default function CategoriesAdmin() {
  const { categories, products, saveCategory, deleteCategory, toast } = useApp()
  const [form, setForm] = useState<Category | null>(null)

  return (
    <div className="max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="flex items-center gap-2 text-base font-black text-brand-950"><FolderTree size={18} className="text-saffron-600" /> دسته‌بندی‌ها</h1>
        <button onClick={() => setForm({ id: uid('cat'), name: '', slug: '', icon: '📦' })}
          className="flex items-center gap-1.5 rounded-2xl bg-brand-900 px-4 py-2 text-[10.5px] font-black text-saffron-300 hover:bg-brand-800"><Plus size={14} /> دسته جدید</button>
      </div>

      <ul className="space-y-2">
        {categories.map((c) => {
          const count = products.filter((p) => p.categorySlug === c.slug).length
          return (
            <li key={c.id} className="flex items-center gap-3 rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm">
              <span className="text-3xl">{c.icon}</span>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-black text-brand-950">{c.name}</p>
                <p className="font-mono text-[9px] text-brand-800/55" dir="ltr">/shop?category={c.slug}</p>
                <p className="mt-0.5 flex items-center gap-1 text-[9.5px] text-brand-800/65"><Package size={11} /> {toFaDigits(count)} محصول</p>
              </div>
              <button onClick={() => setForm(c)} className="rounded-xl border border-brand-900/15 px-3 py-1.5 text-[10px] font-bold hover:bg-brand-50">ویرایش</button>
              <button onClick={() => deleteCategory(c.id)} aria-label="حذف دسته" className="rounded-xl border border-red-200 p-2 text-red-600 hover:bg-red-50"><Trash2 size={15} /></button>
            </li>
          )
        })}
      </ul>

      {form && (
        <form onSubmit={(e) => {
          e.preventDefault()
          if (!form.name.trim() || !form.slug.trim()) { toast('نام و شناسه (slug) الزامی است.', 'warn'); return }
          saveCategory({ ...form, slug: form.slug.trim().toLowerCase().replace(/\s+/g, '-') })
          setForm(null)
        }} className="grid gap-2 rounded-3xl border border-saffron-500/40 bg-saffron-400/5 p-4 sm:grid-cols-4">
          <input placeholder="آیکون (ایموجی)" value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} className="h-11 rounded-2xl border border-brand-900/15 px-3 text-center text-lg outline-none focus:border-saffron-500" aria-label="آیکون ایموجی" />
          <input placeholder="نام دسته *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-11 rounded-2xl border border-brand-900/15 px-3 text-[12px] outline-none focus:border-saffron-500" />
          <input placeholder="slug انگلیسی مثل bags *" dir="ltr" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="h-11 rounded-2xl border border-brand-900/15 px-3 text-left font-mono text-[12px] outline-none focus:border-saffron-500" />
          <div className="flex gap-1.5">
            <button type="submit" className="flex-1 rounded-2xl bg-brand-900 text-[11px] font-black text-saffron-300">ذخیره</button>
            <button type="button" onClick={() => setForm(null)} className="rounded-2xl border border-brand-900/15 px-4 text-[11px] font-bold">✕</button>
          </div>
        </form>
      )}
      <p className="text-[9.5px] text-brand-800/50">حذف دسته فقط وقتی ممکن است که محصولی در آن نباشد. برای فروشگاه‌های بزرگ می‌توانید slug را سلسله‌مراتبی کنید (مثلاً <code dir="ltr">bags/backpack</code>).</p>
    </div>
  )
}
