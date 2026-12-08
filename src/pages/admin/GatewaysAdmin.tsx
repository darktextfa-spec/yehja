import { useState } from 'react'
import { Plug, ShieldCheck, Loader2, CheckCircle2, ExternalLink, Info } from 'lucide-react'
import { useApp } from '../../store/AppContext'
import { cx } from '../../lib/format'
import type { GatewaySetting } from '../../types'

export default function GatewaysAdmin() {
  const { gateways, updateGateway, toast } = useApp()
  const [testing, setTesting] = useState<string | null>(null)

  const testGateway = (g: GatewaySetting) => {
    setTesting(g.id)
    window.setTimeout(() => {
      setTesting(null)
      if (g.active && (g.merchantId.trim() || g.kind === 'sandbox')) {
        toast(`✅ تست «${g.name}» موفق بود؛ اتصال برقرار است (شبیه‌سازی).`)
      } else if (!g.active) {
        toast('این درگاه غیرفعال است؛ ابتدا فعالش کنید.', 'warn')
      } else {
        toast('کلید/شناسه پذیرنده وارد نشده است؛ پرداخت واقعی انجام نمی‌شود.', 'warn')
      }
    }, 1500)
  }

  return (
    <div className="max-w-3xl space-y-3">
      <div className="rounded-3xl border border-blue-200 bg-blue-50 p-4 text-[10.5px] leading-6 text-blue-900">
        <p className="flex items-center gap-1.5 font-black"><Info size={15} /> اتصال واقعی درگاه‌ها چطور انجام می‌شود؟</p>
        <p className="mt-1">برای هر درگاه باید ابتدا در پنل فروشگاه همان ارائه‌دهنده ثبت‌نام کنید و با ارسال مدارک کسب‌وکار (اینماد/سامانه مودیان و کدپیگیری مالیاتی) قرارداد بگیرید تا <b>شناسه پذیرنده (Merchant ID)</b> یا کلید API دریافت کنید. بعد همین‌جا واردش کنید. تا آن روز، همه‌ی پرداخت‌ها با <b>«درگاه آزمایشی Sandbox»</b> شبیه‌سازی می‌شوند.</p>
        <ul className="mt-1.5 list-inside list-disc space-y-0.5">
          <li><b>زرین‌پال:</b> ثبت‌نام در <a className="underline" href="https://www.zarinpal.com" target="_blank" rel="noreferrer">zarinpal.com</a> ← درگاه پرداخت (بدون قرارداد برای مبالغ ریالی عادی)</li>
          <li><b>دیجی‌پی:</b> قرارداد فروشگاهی + کلید Client Credentials از <a className="underline" href="https://www.digipay.ir" target="_blank" rel="noreferrer">digipay.ir</a> (خرید ۱ و ۴ قسطه تا سقف اعتبار مشتری)</li>
          <li><b>اسنپ‌پی:</b> قرارداد پذیرندگی در <a className="underline" href="https://www.snappay.ir" target="_blank" rel="noreferrer">snappay.ir</a> (اعتبار ۲ تا ۵۰ میلیون تومانی کاربران اسنپ)</li>
          <li><b>ترب‌پی:</b> فعال‌سازی «درگاه قسطی» از پنل فروشگاه ترب در <a className="underline" href="https://torobpay.com/account/about-us" target="_blank" rel="noreferrer">torobpay.com<ExternalLink size={9} className="inline" /></a> — قسط اول ۲۵٪ + ۳ قسط بدون کارمزد</li>
        </ul>
      </div>

      {gateways.map((g) => (
        <section key={g.id} className="overflow-hidden rounded-3xl border border-brand-900/10 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-900/8 bg-cream px-5 py-3">
            <div className="flex items-center gap-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-900 text-lg">{g.kind === 'zarinpal' ? '🟡' : g.kind === 'digipay' ? '🔴' : g.kind === 'snappay' ? '🟣' : g.kind === 'torobpay' ? '🔵' : '🧪'}</span>
              <div>
                <p className="text-[12px] font-black text-brand-950">{g.name} {g.installments && <span className="mr-1 rounded-full bg-brand-100 px-2 py-0.5 text-[8px] font-black text-brand-800">پرداخت اقساطی</span>}</p>
                <p className="font-mono text-[8px] text-brand-800/50" dir="ltr">{g.endpoint}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className={cx('text-[9px] font-black', g.active ? 'text-emerald-700' : 'text-brand-800/50')}>{g.active ? 'فعال' : 'غیرفعال'}</span>
              <button onClick={() => updateGateway(g.id, { active: !g.active })} role="switch" aria-checked={g.active} aria-label={`فعال/غیرفعال کردن ${g.name}`} className={cx('h-7 w-13 rounded-full p-1 transition', g.active ? 'bg-emerald-600' : 'bg-brand-900/15')}><span className={cx('block h-5 w-5 rounded-full bg-white shadow transition-transform', g.active && '-translate-x-6')} /></button>
            </div>
          </div>
          <div className="grid gap-2 p-4 sm:grid-cols-2">
            <label className="text-[9px] font-bold text-brand-800/65">شناسه پذیرنده / Merchant ID<input dir="ltr" value={g.merchantId} onChange={(e) => updateGateway(g.id, { merchantId: e.target.value })} placeholder={g.kind === 'zarinpal' ? 'xxxxxxxx-xxxx-xxxx-…' : 'MID-…'} className={fCls + ' mt-0.5 text-left font-mono'} autoComplete="off" /></label>
            <label className="text-[9px] font-bold text-brand-800/65">کلید API / Client ID<input dir="ltr" value={g.apiKey} onChange={(e) => updateGateway(g.id, { apiKey: e.target.value })} placeholder="••••••••" className={fCls + ' mt-0.5 text-left font-mono'} autoComplete="off" /></label>
            <label className="text-[9px] font-bold text-brand-800/65">کلید مخفی / Client Secret<input type="password" dir="ltr" value={g.secret} onChange={(e) => updateGateway(g.id, { secret: e.target.value })} placeholder="••••••••••" className={fCls + ' mt-0.5 text-left font-mono'} autoComplete="new-password" /></label>
            <label className="text-[9px] font-bold text-brand-800/65">Endpooint / آدرس سرویس<input dir="ltr" value={g.endpoint} onChange={(e) => updateGateway(g.id, { endpoint: e.target.value })} className={fCls + ' mt-0.5 text-left font-mono'} /></label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-brand-900/8 px-4 py-2.5">
            <p className="flex items-center gap-1 text-[8.5px] text-brand-800/55"><ShieldCheck size={12} /> کلیدها فقط در مرورگر شما (دемо) نگه‌داری می‌شود؛ در نسخه‌ی واقعی باید در Secret Manager سرور و به‌صورت رمزنگاری‌شده ذخیره شوند.</p>
            <button onClick={() => testGateway(g)} disabled={testing === g.id} className="flex h-9 items-center gap-1.5 rounded-2xl border border-brand-900/20 bg-white px-4 text-[10px] font-black text-brand-900 hover:bg-brand-50 disabled:opacity-60">
              {testing === g.id ? <><Loader2 size={13} className="animate-spin" /> در حال تست…</> : <><Plug size={13} /> تست درگاه</>}
            </button>
          </div>
        </section>
      ))}

      <p className="flex items-start gap-1.5 rounded-2xl bg-saffron-400/10 p-3 text-[9px] leading-6 text-saffron-800"><CheckCircle2 size={13} className="mt-1 shrink-0" /> نکته: وقتی قرارداد واقعی ببندید، همان آدرس callback را که برایشان در پنل ثبت می‌کنید (مثلاً <code dir="ltr">https://yehja.ir/api/pay/callback</code>) باید سمت سرور شما قبل از «تأیید نهایی» تراکنش را server-to-server verify کند؛ هرگز فقط به query params برگشتی از مرورگر اعتماد نکنید.</p>
    </div>
  )
}

const fCls = 'h-10 w-full rounded-xl border border-brand-900/15 bg-cream px-3 text-[10.5px] outline-none focus:border-saffron-500'
