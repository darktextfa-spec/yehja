import { useEffect, useState } from 'react'
import { Lock, ShieldCheck, X, Loader2, CheckCircle2, XCircle } from 'lucide-react'
import type { GatewaySetting } from '../types'
import { formatToman, cx } from '../lib/format'

export type PaymentTarget = { kind: 'wallet' } | { kind: 'gateway'; gateway: GatewaySetting }

/**
 * شبیه‌سازی درگاه پرداخت ایرانی: صفحه‌ی هدایت به درگاه → تأیید → بازگشت با refId.
 * در نسخه‌ی واقعی، این صفحه توسط درگاه بانک (زرین‌پال/دیجی‌پی/…) میزبانی می‌شود.
 */
export default function GatewayModal({
  open, total, target, onClose, onSuccess,
}: {
  open: boolean
  total: number
  target: PaymentTarget | null
  onClose: () => void
  onSuccess: (refId: string, gatewayName: string) => void
}) {
  const [phase, setPhase] = useState<'pay' | 'processing' | 'done' | 'failed'>('pay')

  useEffect(() => { if (open) setPhase('pay') }, [open])
  // بستن با Escape
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape' && phase !== 'processing') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose, phase])

  if (!open || !target) return null
  const isWallet = target.kind === 'wallet'
  const name = isWallet ? 'کیف پول یه جا' : target.gateway.name
  const installment = !isWallet && target.gateway.installments

  const pay = () => {
    setPhase('processing')
    window.setTimeout(() => {
      // در نسخه‌ی نمایشی همیشه موفق است؛ برای شکست آزمایشی، مبلغ را صفر کنید؛ در تولید، تأیید قطعی از سمت سرور (verify) انجام می‌شود نه این مودال
      if (total <= 0) { setPhase('failed'); return }
      setPhase('done')
      const ref = isWallet
        ? `WALLET-${Date.now().toString().slice(-8)}`
        : `${target.gateway.kind.slice(0, 2).toUpperCase()}-${Math.floor(1e8 + Math.random() * 9e8)}`
      window.setTimeout(() => onSuccess(ref, name), 1100)
    }, 1600)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-brand-950/60 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="درگاه پرداخت">
      <div className="w-full max-w-md overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        {/* نوار آدرس جعلیِ درگاه */}
        <div className="flex items-center gap-2 bg-slate-800 px-4 py-2 text-[10px] text-emerald-300" dir="ltr">
          <Lock size={11} />
          <span className="truncate font-mono">{isWallet ? 'yehja.ir/pay/wallet' : `https://${target.gateway.kind}.example.ir/payment/secure`}</span>
          {phase !== 'processing' && <button onClick={onClose} className="mr-auto rounded-lg p-1 text-slate-300 hover:text-white" aria-label="بستن"><X size={16} /></button>}
        </div>

        <div className="p-5">
          <div className="flex items-center gap-3">
            <div className={cx('flex h-12 w-12 items-center justify-center rounded-2xl', isWallet ? 'bg-saffron-100 bg-saffron-400/30' : 'bg-brand-900')}>
              {isWallet ? <span className="text-xl">👛</span> : <ShieldCheck size={24} className="text-saffron-400" />}
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{installment ? 'درگاه خرید اعتباری / اقساطی' : 'درگاه پرداخت امن'}</p>
              <h3 className="text-base font-black text-slate-800">{name}</h3>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between text-[11px] text-slate-500"><span>پذیرنده</span><b className="text-slate-700">فروشگاه اینترنتی یه جا</b></div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500"><span>شماره سفارش</span><b className="font-mono text-slate-700">YHJ-NEW</b></div>
            {installment && (
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500"><span>نوع پرداخت</span><b className="text-brand-800">۴ قسط × {formatToman(Math.ceil(total / 4))}</b></div>
            )}
            <div className="mt-3 border-t border-dashed border-slate-300 pt-3 text-center">
              <p className="text-[10px] text-slate-500">مبلغ قابل پرداخت</p>
              <p className="mt-0.5 text-2xl font-black tracking-tight text-slate-900">{formatToman(total)}</p>
            </div>
          </div>

          {phase === 'pay' && (
            <>
              <label className="mt-3 block text-[10.5px] font-bold text-slate-600">شماره کارت (نمایشی)
              <input defaultValue="6037-****-****-2481" disabled dir="ltr" className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-100 px-3 text-center font-mono text-slate-600 outline-none" />
              </label>
              <div className="mt-3 flex gap-2">
                <button onClick={pay} className="flex-1 rounded-2xl bg-emerald-600 py-3 text-sm font-black text-white transition hover:bg-emerald-500">پرداخت امن ✓</button>
                <button onClick={onClose} className="rounded-2xl border border-slate-200 px-4 text-xs font-bold text-slate-500 hover:bg-slate-50">انصراف</button>
              </div>
              <p className="mt-2 text-center text-[9px] text-slate-400">این یک درگاه آزمایشی (Sandbox) است؛ هیچ مبلغ واقعی کسر نمی‌شود.</p>
            </>
          )}
          {phase === 'processing' && (
            <div className="flex flex-col items-center gap-2 py-6 text-slate-600"><Loader2 size={30} className="animate-spin text-emerald-600" /><p className="text-xs font-bold">در حال اتصال به بانک و تأیید تراکنش…</p></div>
          )}
          {phase === 'done' && (
            <div className="flex flex-col items-center gap-2 py-6 text-emerald-600"><CheckCircle2 size={44} /><p className="text-sm font-black">شبیه‌سازی موفق — هیچ پولی جابه‌جا نشد</p></div>
          )}
          {phase === 'failed' && (
            <div className="flex flex-col items-center gap-2 py-6 text-red-500"><XCircle size={44} /><p className="text-sm font-black">پرداخت ناموفق بود؛ دوباره تلاش کنید.</p><button onClick={() => setPhase('pay')} className="mt-1 rounded-xl bg-red-50 px-4 py-2 text-xs font-bold text-red-600">تلاش مجدد</button></div>
          )}
        </div>
      </div>
    </div>
  )
}
