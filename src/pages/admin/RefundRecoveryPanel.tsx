import { useCallback, useEffect, useRef, useState } from 'react'
import { Undo2, RefreshCw, Loader2, AlertTriangle, CheckCircle2, Search, X } from 'lucide-react'
import {
  paymentsAdminApi,
  type PaymentRefundView, type PaymentTxView,
} from '../../lib/adminApi'
import {
  RefundRecoveryRunner, canViewRefundRecovery,
  extractErrorCode, extractErrorMessage, isRecoverableRefundStatus, isTerminalRefundStatus,
  refundRecoveryErrorFa, refundStatusLabelFa, refundListScopeNoteFa,
} from '../../lib/refundRecovery'
import { useApp } from '../../store/AppContext'
import { cx, formatToman, shamsiTime } from '../../lib/format'

const RECOVERY_MIN_AGE_MS = 15 * 60 * 1000

type Outcome =
  | { kind: 'ok'; title: string; exact?: string }
  | { kind: 'err'; title: string; exact?: string }

function fmtTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const t = Date.parse(iso)
  return Number.isFinite(t) ? shamsiTime(t) : '—'
}

function ageMs(iso: string | null | undefined): number | null {
  if (!iso) return null
  const t = Date.parse(iso)
  return Number.isFinite(t) ? Date.now() - t : null
}

function IdCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <span className="block text-[8.5px] font-bold text-brand-800/50">{label}</span>
      <span dir="ltr" title={value} className="block max-w-44 truncate text-left font-mono text-[9px] font-bold text-brand-950">{value}</span>
    </div>
  )
}

/**
 * Owner-only refund recovery panel.
 *
 * Recovery NEVER issues a refund: it asks the server (`payment_refund_recover`,
 * owner-only) to first make a read-only provider inquiry and to free the stuck
 * reservation only if the provider confirms REFUND_NOT_FOUND (and the row is
 * at least 15 minutes old). Client-side grouping only decides which rows are
 * offered recovery; the server re-checks everything. Terminal rows never get
 * a recovery button — they only get the existing status-inquiry replay, which
 * safely recomputes a pending parent restoration from fresh rows.
 */
export default function RefundRecoveryPanel({ portalKind }: { portalKind: string }) {
  const { toast } = useApp()
  const runnerRef = useRef(new RefundRecoveryRunner())
  const [refunds, setRefunds] = useState<PaymentRefundView[]>([])
  const [txById, setTxById] = useState<Record<string, PaymentTxView>>({})
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [confirmFor, setConfirmFor] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({})

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setState('loading')
    try {
      const r = await paymentsAdminApi.transactions()
      setRefunds(r.refunds)
      const map: Record<string, PaymentTxView> = {}
      for (const tx of r.transactions) map[tx.id] = tx
      setTxById(map)
      setState('ready')
    } catch (e) {
      if (!quiet) { setState('error'); return }
      toast(extractErrorMessage(e), 'warn')
    }
  }, [toast])

  useEffect(() => { void load() }, [load])

  const setOutcome = (id: string, outcome: Outcome) =>
    setOutcomes((prev) => ({ ...prev, [id]: outcome }))

  const doRecover = async (rf: PaymentRefundView) => {
    if (!isRecoverableRefundStatus(rf.status) || busyId === rf.id) return
    setBusyId(rf.id)
    setConfirmFor(null)
    try {
      const r = await runnerRef.current.recover(paymentsAdminApi, rf.id, () => load(true))
      if (r.recovered) {
        setOutcome(rf.id, {
          kind: 'ok',
          title: 'بازیابی انجام شد: ارائه‌دهنده هیچ عودتی برای این درخواست ندارد (REFUND_NOT_FOUND)؛ ردیف «ناموفق» ثبت شد و مبلغ رزرو آزاد می‌شود. هیچ پولی در این عملیات جابه‌جا نشده است.',
          exact: `refundId=${r.refundId} · status=${r.status} · recovered=true`,
        })
        toast('عودت گیرکرده پس از استعلام از ارائه‌دهنده بازیابی شد؛ پولی جابه‌جا نشده است.')
      } else {
        setOutcome(rf.id, {
          kind: 'ok',
          title: `این ردیف از قبل نهایی بود و فقط وضعیت تراکنش والد دوباره محاسبه شد (وضعیت: ${r.status}). هیچ بازیابی جدیدی انجام نشد.`,
          exact: `refundId=${r.refundId} · status=${r.status} · deduplicated=true`,
        })
        toast('وضعیت نهایی عودت بازپخش شد و تراکنش والد به‌روز شد.')
      }
    } catch (e) {
      const code = extractErrorCode(e)
      const message = extractErrorMessage(e)
      setOutcome(rf.id, {
        kind: 'err',
        title: refundRecoveryErrorFa(code, message),
        exact: [code ? `code=${code}` : null, message !== refundRecoveryErrorFa(code, message) ? message : null].filter(Boolean).join(' · ') || undefined,
      })
      toast(refundRecoveryErrorFa(code, message), 'warn')
    } finally {
      setBusyId(null)
    }
  }

  const doStatus = async (rf: PaymentRefundView) => {
    if (busyId === rf.id) return
    setBusyId(rf.id)
    try {
      const r = await paymentsAdminApi.refundStatus(rf.id)
      setOutcome(rf.id, {
        kind: 'ok',
        title: isTerminalRefundStatus(rf.status)
          ? `بازپخش استعلام برای ردیف نهایی انجام شد؛ وضعیت تراکنش والد از روی ردیف‌های تازه دوباره محاسبه شد (وضعیت عودت: ${r.status}).`
          : `نتیجهٔ استعلام از ارائه‌دهنده: ${r.status}`,
        exact: `refundId=${r.refundId} · status=${r.status}`,
      })
      toast('وضعیت عودت: ' + r.status)
      await load(true)
    } catch (e) {
      const code = extractErrorCode(e)
      const message = extractErrorMessage(e)
      setOutcome(rf.id, {
        kind: 'err',
        title: refundRecoveryErrorFa(code, message),
        exact: [code ? `code=${code}` : null, message !== refundRecoveryErrorFa(code, message) ? message : null].filter(Boolean).join(' · ') || undefined,
      })
      toast(message, 'warn')
    } finally {
      setBusyId(null)
    }
  }

  const outcomeBox = (rf: PaymentRefundView) => {
    const o = outcomes[rf.id]
    if (!o) return null
    return (
      <div className={cx('mt-2 rounded-xl p-3 text-[9.5px] leading-5',
        o.kind === 'ok' ? 'border border-emerald-300 bg-emerald-50 text-emerald-900' : 'border border-red-200 bg-red-50 text-red-800')}>
        <span className="font-bold">{o.title}</span>
        {o.exact && <span dir="ltr" className="mt-1 block text-left font-mono text-[8.5px] opacity-75">{o.exact}</span>}
      </div>
    )
  }

  const refundCard = (rf: PaymentRefundView, mode: 'recoverable' | 'other') => {
    const busy = busyId === rf.id
    const confirmOpen = confirmFor === rf.id
    const parent = txById[rf.transactionId]
    const parentPendingRestore = isTerminalRefundStatus(rf.status) && parent?.status === 'refund_pending'
    const tooYoung = (() => { const a = ageMs(rf.createdAt); return a !== null && a < RECOVERY_MIN_AGE_MS })()
    return (
      <article key={rf.id} className="rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={cx('rounded-full px-2 py-0.5 text-[9px] font-black',
              rf.status === 'succeeded' ? 'bg-emerald-100 text-emerald-700'
              : rf.status === 'failed' ? 'bg-red-100 text-red-700'
              : rf.status === 'reconciliation_required' ? 'bg-amber-100 text-amber-800'
              : 'bg-cream text-brand-900')}>
              {refundStatusLabelFa(rf.status)}
            </span>
            <span dir="ltr" className="font-mono text-[8px] font-bold text-brand-800/45">{rf.status}</span>
          </div>
          <span className="font-black text-brand-950">{formatToman(rf.amountToman)}</span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3">
          <IdCell label="شناسهٔ عودت (Refund ID)" value={rf.id} />
          <IdCell label="شناسهٔ تراکنش (Transaction ID)" value={rf.transactionId} />
          <IdCell label="شناسهٔ سفارش (Order ID)" value={rf.orderId} />
          <div>
            <span className="block text-[8.5px] font-bold text-brand-800/50">ارائه‌دهنده</span>
            <span className="font-mono text-[10px] font-bold text-brand-950" dir="ltr">{rf.provider}</span>
          </div>
          <div>
            <span className="block text-[8.5px] font-bold text-brand-800/50">ساخته‌شده</span>
            <span className="text-[10px] font-bold text-brand-950">{fmtTime(rf.createdAt)}</span>
          </div>
          <div>
            <span className="block text-[8.5px] font-bold text-brand-800/50">آخرین به‌روزرسانی</span>
            <span className="text-[10px] font-bold text-brand-950">{fmtTime(rf.updatedAt)}</span>
          </div>
        </div>

        {rf.safeFailureMessage && (
          <p className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-[9.5px] leading-5 text-red-700">
            <b>پیام خطای امن سرور:</b> {rf.safeFailureMessage}
          </p>
        )}
        {mode === 'recoverable' && tooYoung && (
          <p className="mt-2 text-[9px] leading-5 text-amber-700">
            کمتر از ۱۵ دقیقه از ساخت این ردیف گذشته است؛ سرور ممکن است فعلاً بازیابی را رد کند (گیت ۱۵ دقیقه‌ای سمت سرور).
          </p>
        )}
        {parentPendingRestore && (
          <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-[9.5px] leading-5 text-amber-800">
            وضعیت تراکنش والد هنوز «در انتظار عودت» است. این ردیف نهایی است و بازیابی برای آن وجود ندارد؛
            بازپخش استعلام وضعیت، وضعیت والد را از روی ردیف‌های تازه و با احترام به رزرو عودت‌های جدیدتر دوباره محاسبه می‌کند.
          </p>
        )}

        {outcomeBox(rf)}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {mode === 'recoverable' && !confirmOpen && (
            <button disabled={busy} onClick={() => setConfirmFor(rf.id)}
              className="flex h-10 items-center gap-1.5 rounded-xl bg-brand-950 px-4 text-[10.5px] font-black text-saffron-300 transition hover:bg-brand-800 disabled:opacity-60">
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Undo2 size={14} />} بازیابی پس از استعلام ارائه‌دهنده
            </button>
          )}
          {mode === 'other' && (
            <button disabled={busy} onClick={() => void doStatus(rf)}
              className="flex h-10 items-center gap-1.5 rounded-xl border border-brand-900/15 bg-white px-4 text-[10.5px] font-black text-brand-900 disabled:opacity-60">
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
              {isTerminalRefundStatus(rf.status) ? 'بازپخش استعلام وضعیت' : 'استعلام وضعیت از ارائه‌دهنده'}
            </button>
          )}
          <span className="text-[8.5px] leading-4 text-brand-800/50">
            {mode === 'recoverable'
              ? 'بدون صدور عودت جدید؛ فقط پس از تأیید REFUND_NOT_FOUND توسط ارائه‌دهنده.'
              : 'ردیف‌های نهایی یا در حال پردازش قابل بازیابی نیستند.'}
          </span>
        </div>

        {mode === 'recoverable' && confirmOpen && (
          <div className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-[10px] leading-6 text-amber-900">
            <p className="flex items-start gap-1.5">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" />
              <span>
                <b>پیش از اجرا بدانید:</b> این عملیات <b>عودت جدیدی صادر نمی‌کند</b> و هیچ پولی جابه‌جا نمی‌شود.
                سرور ابتدا فقط یک <b>استعلام فقط‌خواندنی</b> از ارائه‌دهنده انجام می‌دهد و فقط اگر ارائه‌دهنده تأیید کند که
                هیچ عودتی برای این درخواست وجود ندارد (<span dir="ltr" className="font-mono font-bold">REFUND_NOT_FOUND</span>)
                و دست‌کم ۱۵ دقیقه از ساخت ردیف گذشته باشد، ردیف گیرکرده بازیابی می‌شود. اگر عودت نزد ارائه‌دهنده وجود داشته باشد،
                بازیابی انجام نمی‌شود و باید از استعلام وضعیت استفاده کنید.
              </span>
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button disabled={busy} onClick={() => void doRecover(rf)}
                className="flex h-10 items-center gap-1.5 rounded-xl bg-brand-950 px-4 text-[10.5px] font-black text-saffron-300 disabled:opacity-60">
                {busy ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />} بله، ابتدا استعلام از ارائه‌دهنده بگیر و بعد بازیابی کن
              </button>
              <button disabled={busy} onClick={() => setConfirmFor(null)}
                className="flex h-10 items-center gap-1.5 rounded-xl border border-brand-900/20 bg-white px-4 text-[10.5px] font-black text-brand-900 disabled:opacity-60">
                <X size={14} /> انصراف
              </button>
            </div>
          </div>
        )}
      </article>
    )
  }

  if (!canViewRefundRecovery(portalKind)) return null // دفاع نمایشی؛ گارد اصلی تب در Portals است و مجوز واقعی سمت سرور

  const recoverable = refunds.filter((r) => isRecoverableRefundStatus(r.status))
  const others = refunds.filter((r) => !isRecoverableRefundStatus(r.status))

  return (
    <div className="grid gap-5">
      <section className="rounded-3xl border border-brand-900/10 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950">
            <Undo2 size={17} className="text-saffron-600" /> بازیابی عودت‌های گیرکرده (فقط مالک)
          </h2>
          <button onClick={() => void load(true)} className="flex h-9 items-center gap-1.5 rounded-xl border border-brand-900/15 bg-white px-3 text-[10px] font-black text-brand-900 hover:bg-cream">
            <RefreshCw size={13} /> رفرش
          </button>
        </div>
        <p className="mt-2 text-[10.5px] leading-6 text-brand-800/70">
          این بخش فقط ردیف‌های عودتی را نشان می‌دهد که در وضعیت «در انتظار» یا «نیازمند تطبیق» گیر کرده‌اند و مبلغشان هنوز رزرو است.
          «بازیابی» به معنی صدور عودت نیست: سرور ابتدا فقط از ارائه‌دهنده استعلام می‌گیرد و فقط در صورت تأیید قطعی
          <span dir="ltr" className="mx-1 font-mono font-bold">REFUND_NOT_FOUND</span>
          (و پس از دست‌کم ۱۵ دقیقه از ساخت ردیف) رزرو را آزاد می‌کند؛ اگر عودت نزد ارائه‌دهنده وجود داشته باشد، هیچ بازیابی‌ای انجام نمی‌شود.
          مجوز مالک، گیت ۱۵ دقیقه‌ای و همهٔ بررسی‌ها سمت سرور اعمال می‌شوند و این پنل هیچ مبلغ یا وضعیتی را تغییر نمی‌دهد.
        </p>
      </section>

      {state === 'loading' && (
        <p className="rounded-3xl border border-dashed border-brand-900/20 bg-white p-10 text-center text-[11px] text-brand-800/55">در حال بارگذاری ردیف‌های عودت…</p>
      )}
      {state === 'error' && (
        <div className="flex items-start gap-2 rounded-3xl border border-amber-300 bg-amber-50 p-4 text-[11px] leading-7 text-amber-900">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <div>
            <b>بارگذاری ردیف‌های عودت ناموفق بود.</b>
            <button onClick={() => void load()} className="mt-2 block rounded-xl bg-amber-600 px-4 py-1.5 text-[10px] font-black text-white">تلاش دوباره</button>
          </div>
        </div>
      )}

      {state === 'ready' && (
        <>
          <section>
            <h3 className="mb-2 text-[12px] font-black text-brand-950">قابل بازیابی ({recoverable.length})</h3>
            {recoverable.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-brand-900/20 bg-white p-5 text-center text-[10.5px] text-brand-800/55">
                در فهرست اخیرِ دریافت‌شده از سرور، ردیف عودی در وضعیت «در انتظار» یا «نیازمند تطبیق» وجود ندارد. {refundListScopeNoteFa()}
              </p>
            ) : (
              <div className="grid gap-3">{recoverable.map((rf) => refundCard(rf, 'recoverable'))}</div>
            )}
          </section>

          <section>
            <h3 className="mb-2 text-[12px] font-black text-brand-950">سایر ردیف‌های عودت ({others.length})</h3>
            <p className="mb-2 text-[9.5px] leading-5 text-brand-800/60">
              ردیف‌های نهایی (موفق/ناموفق) قابل بازیابی نیستند؛ برای آن‌ها فقط بازپخش استعلام وضعیت از مسیر موجود در دسترس است تا در صورت نیاز، وضعیت تراکنش والد دوباره محاسبه شود.
            </p>
            {others.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-brand-900/20 bg-white p-5 text-center text-[10.5px] text-brand-800/55">در فهرست اخیرِ دریافت‌شده از سرور، ردیف عودی دیگری دیده نمی‌شود. {refundListScopeNoteFa()}</p>
            ) : (
              <div className="grid gap-3">{others.map((rf) => refundCard(rf, 'other'))}</div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
