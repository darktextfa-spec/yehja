import { ScrollText, ShieldCheck, UserRound } from 'lucide-react'
import { useApp } from '../../store/AppContext'
import { cx, toFaDigits, shamsiTime } from '../../lib/format'

export default function UsersLogAdmin() {
  const { users, auditLog } = useApp()
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <section className="overflow-hidden rounded-3xl border border-brand-900/10 bg-white shadow-sm">
        <h1 className="flex items-center gap-2 border-b border-brand-900/10 bg-cream px-5 py-3 text-[12px] font-black text-brand-950"><UserRound size={16} className="text-saffron-600" /> کاربران و نقش‌ها</h1>
        <ul className="divide-y divide-brand-900/5">
          {users.map((u) => (
            <li key={u.id} className="flex items-center gap-3 p-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-900 text-[13px] font-black text-saffron-300">{u.name.charAt(0)}</span>
              <div className="min-w-0 flex-1">
                <p className="text-[11.5px] font-black text-brand-950">{u.name}</p>
                <p className="text-[8.5px] text-brand-800/55" dir="ltr">{u.email}</p>
              </div>
              <span className={cx('flex items-center gap-1 rounded-full px-2.5 py-1 text-[8.5px] font-black', u.role === 'admin' ? 'bg-saffron-400/30 text-saffron-800' : 'bg-brand-100 text-brand-800')}>{u.role === 'admin' && <ShieldCheck size={11} />}{u.role === 'admin' ? 'مدیر' : 'مشتری'}</span>
            </li>
          ))}
        </ul>
        <p className="border-t border-brand-900/8 bg-cream px-5 py-2 text-[8.5px] text-brand-800/55">برای افزودن مدیر جدید، یک حساب با نقش admin از طریق دیتابیس/seed بسازید (در نسخه‌ی واقعی: دعوت مدیر با لینک یک‌بارمصرف).</p>
      </section>

      <section className="overflow-hidden rounded-3xl border border-brand-900/10 bg-white shadow-sm">
        <h1 className="flex items-center gap-2 border-b border-brand-900/10 bg-cream px-5 py-3 text-[12px] font-black text-brand-950"><ScrollText size={16} className="text-saffron-600" /> لاگ فعالیت‌ها (آخرین {toFaDigits(auditLog.length)} رویداد)</h1>
        <ol className="max-h-96 divide-y divide-brand-900/5 overflow-y-auto">
          {auditLog.length === 0 && <li className="p-8 text-center text-[10.5px] text-brand-800/55">رویدادی ثبت نشده است.</li>}
          {auditLog.map((a) => (
            <li key={a.id} className="flex items-start gap-2 px-4 py-2 text-[9.5px]">
              <span className="mt-0.5 shrink-0 font-mono text-brand-800/45" dir="ltr">{shamsiTime(a.at)}</span>
              <span className="min-w-0"><b className="text-brand-950">{a.actor}</b> — {a.action}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
