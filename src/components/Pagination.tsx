import { ChevronRight, ChevronLeft } from 'lucide-react'
import { cx, toFaDigits } from '../lib/format'

/**
 * صفحه‌بندی حرفه‌ای: پنجرهٔ متحرک + عدد ابتدا/انتها + الipsis
 * در موبایل فقط «قبلی/بعدی» و شمارندهٔ صفحه نمایش داده می‌شود.
 */
function pageWindow(current: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const set = new Set<number>([1, total, current - 1, current, current + 1])
  if (current <= 3) [2, 3, 4].forEach((n) => set.add(n))
  if (current >= total - 2) [total - 1, total - 2, total - 3].forEach((n) => set.add(n))
  const sorted = [...set].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b)
  const out: (number | '…')[] = []
  let prev = 0
  for (const n of sorted) {
    if (prev && n - prev > 1) out.push('…')
    out.push(n)
    prev = n
  }
  return out
}

export default function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (p: number) => void }) {
  if (totalPages <= 1) return null
  const go = (p: number) => {
    const next = Math.min(totalPages, Math.max(1, p))
    if (next !== page) onChange(next)
  }
  const items = pageWindow(page, totalPages)
  return (
    <nav className="mt-6 flex select-none items-center justify-center gap-1.5" aria-label="صفحه‌بندی محصولات">
      <button onClick={() => go(page - 1)} disabled={page === 1} aria-label="صفحهٔ قبل"
        className="flex h-10 items-center gap-1 rounded-xl border border-brand-900/12 bg-white px-3 text-[11px] font-bold text-brand-900 transition enabled:hover:border-saffron-500 enabled:hover:text-saffron-700 disabled:opacity-35">
        <ChevronRight size={14} /> قبلی
      </button>
      <div className="hidden items-center gap-1 sm:flex">
        {items.map((item, i) =>
          item === '…' ? (
            <span key={`e-${i}`} className="px-1 text-[12px] font-bold text-brand-800/40">…</span>
          ) : (
            <button key={item} onClick={() => go(item)} aria-current={item === page ? 'page' : undefined} aria-label={`صفحه ${item}`}
              className={cx(
                'h-10 min-w-10 rounded-xl px-2 text-[13px] font-black transition',
                item === page
                  ? 'bg-brand-950 text-saffron-300 shadow-sm'
                  : 'border border-brand-900/10 bg-white text-brand-900 hover:border-saffron-500 hover:text-saffron-700',
              )}>
              {toFaDigits(item)}
            </button>
          ),
        )}
      </div>
      <span className="px-1 text-[11px] font-bold text-brand-800/60 sm:hidden">{toFaDigits(page)} از {toFaDigits(totalPages)}</span>
      <button onClick={() => go(page + 1)} disabled={page === totalPages} aria-label="صفحهٔ بعد"
        className="flex h-10 items-center gap-1 rounded-xl border border-brand-900/12 bg-white px-3 text-[11px] font-bold text-brand-900 transition enabled:hover:border-saffron-500 enabled:hover:text-saffron-700 disabled:opacity-35">
        بعدی <ChevronLeft size={14} />
      </button>
    </nav>
  )
}
