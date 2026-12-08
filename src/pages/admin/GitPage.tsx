import { useState } from 'react'
import { GitCommitHorizontal, GitBranch, Rocket, Trash2, TerminalSquare, Info } from 'lucide-react'
import { useApp } from '../../store/AppContext'
import { cx, toFaDigits, shamsiTime } from '../../lib/format'

export default function GitPage() {
  const { gitCommits, autoCommit, toggleAutoCommit, commitNow, resetDemo } = useApp()
  const [message, setMessage] = useState('')

  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="flex items-center gap-2 text-base font-black text-brand-950"><GitCommitHorizontal size={18} className="text-saffron-600" /> گیت‌هاب و خودکارسازی کامیت</h1>

      {/* وضعیت و تاگل */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-brand-900/10 bg-white p-5 shadow-sm">
        <div>
          <p className="text-[12px] font-black text-brand-950">کامیت خودکار بعد از هر تغییر</p>
          <p className="text-[9.5px] text-brand-800/60">هر ذخیره در پنل (محصول، کوپن، محتوا، سفارش…) یک کامیت با پیام توصیفی می‌سازد.</p>
        </div>
        <button onClick={toggleAutoCommit} role="switch" aria-checked={autoCommit} aria-label="کامیت خودکار" className={cx('flex h-8 w-16 items-center rounded-full p-1 transition', autoCommit ? 'justify-end bg-emerald-600' : 'justify-start bg-brand-900/15')}><span className="h-6 w-6 rounded-full bg-white shadow" /></button>
      </div>

      {/* کامیت دستی */}
      <form onSubmit={(e) => { e.preventDefault(); commitNow(message); setMessage('') }} className="rounded-3xl border border-brand-900/10 bg-white p-5 shadow-sm">
        <label className="text-[10.5px] font-black text-brand-900/80" htmlFor="commit-msg">پیام کامیت دستی</label>
        <div className="mt-1.5 flex gap-2">
          <input id="commit-msg" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="مثلاً: feat: اضافه شدن درگاه ترب‌پی" className="h-12 min-w-0 flex-1 rounded-2xl border border-brand-900/15 bg-cream px-4 text-[11px] font-mono outline-none focus:border-saffron-500" dir="ltr" />
          <button type="submit" className="flex h-12 shrink-0 items-center gap-1.5 rounded-2xl bg-brand-950 px-5 text-[11px] font-black text-saffron-300 hover:bg-brand-800"><GitBranch size={16} /> Commit &amp; Push</button>
        </div>
      </form>

      {/* تاریخچه */}
      <div className="overflow-hidden rounded-3xl border border-brand-900/10 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-brand-900/10 bg-cream px-5 py-3"><p className="text-[11px] font-black text-brand-950">تاریخچه کامیت‌ها ({toFaDigits(gitCommits.length)})</p><span className="rounded-full bg-brand-900 px-2.5 py-0.5 font-mono text-[8.5px] text-saffron-300" dir="ltr">main</span></div>
        <ol className="max-h-72 divide-y divide-brand-900/5 overflow-y-auto">
          {gitCommits.map((c) => (
            <li key={c.id} className="flex items-start gap-3 px-5 py-2.5">
              <GitCommitHorizontal size={16} className="mt-0.5 shrink-0 text-brand-700" />
              <div className="min-w-0 flex-1"><p className="font-mono text-[10px] leading-5 text-brand-950" dir="ltr">{c.message}</p><p className="text-[8.5px] text-brand-800/50">{c.author} · {shamsiTime(c.at)}</p></div>
            </li>
          ))}
        </ol>
      </div>

      {/* راهنمای واقعی */}
      <div className="rounded-3xl border border-slate-700 bg-slate-900 p-5 text-slate-200">
        <p className="flex items-center gap-2 text-[11px] font-black text-saffron-400"><TerminalSquare size={15} /> اتصال واقعی به گیت‌هاب (روی سیستم خودتان)</p>
        <pre dir="ltr" className="mt-2 overflow-x-auto rounded-2xl bg-black/40 p-3 text-[9.5px] leading-6 text-emerald-300">{`git init
git add -A
git commit -m "feat: راه‌اندازی فروشگاه یه جا"
git branch -M main
git remote add origin https://github.com/<username>/yehja-store.git
git push -u origin main
# برای لاگین بدون رمز: gh auth login  (نیازمند نصب GitHub CLI)`}</pre>
        <p className="mt-2 flex items-start gap-1.5 text-[9px] leading-5 text-slate-400"><Info size={12} className="mt-0.5 shrink-0" /> در این نسخه‌ی نمایشی، دکمه‌ی Commit &amp; Push فقط تاریخچه‌ی محلی را ثبت می‌کند و چیزی به اینترنت پوش نمی‌شود. اتصال واقعی یعنی همان دستورات بالا؛ اگر خواستید، من می‌توانم در همین محیط workspace پروژه را با git کامیت کنم تا فایل zip تحویل بگیرید و خودتان پوش کنید.</p>
      </div>

      {/* دیپلوی */}
      <div className="rounded-3xl border border-brand-900/10 bg-white p-5 shadow-sm">
        <p className="flex items-center gap-2 text-[11px] font-black text-brand-950"><Rocket size={15} className="text-saffron-600" /> انتشار (رایگان) پس از اتصال گیت‌هاب</p>
        <ol className="mt-2 list-inside list-decimal space-y-1 text-[10px] leading-6 text-brand-900/85">
          <li>مخزن را روی <b>Vercel</b> (vercel.com) یا <b>Netlify</b> (app.netlify.com) ایمپورت کنید — رایگان، با SSL خودکار.</li>
          <li>هر پوش به <code dir="ltr">main</code> به‌صورت خودکار دیپلوی جدید می‌سازد (CI/CD آماده است).</li>
          <li>دامنه‌ی <code dir="ltr">yehja.ir</code> را از پنل DNS به همان سرویس وصل کنید.</li>
        </ol>
      </div>

      <div className="rounded-3xl border border-red-200 bg-red-50 p-4">
        <p className="text-[10.5px] font-black text-red-800">خطر: بازنشانی داده‌های نمایشی</p>
        <p className="mt-0.5 text-[9px] text-red-700/80">همه‌ی تغییرات (سفارش‌های آزمایشی، کوپن‌ها، محصولات ویرایش‌شده…) پاک و به حالت اولیه برمی‌گردد.</p>
        <button onClick={() => { if (window.confirm('همه‌ی داده‌های نمایشی پاک شود؟')) resetDemo() }} className="mt-2 flex items-center gap-1.5 rounded-2xl border border-red-300 bg-white px-4 py-2 text-[10px] font-black text-red-700 hover:bg-red-100"><Trash2 size={13} /> بازنشانی کامل دمو</button>
      </div>
    </div>
  )
}
