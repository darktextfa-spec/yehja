import { useCallback, useEffect, useState } from 'react'
import { Check, X, RefreshCw, ShieldAlert, KeyRound, ScrollText, FlaskConical, Save, Loader2, CreditCard, AlertTriangle, RotateCcw, Ban, Truck } from 'lucide-react'
import {
  servicesApi, paymentsAdminApi,
  type ServiceConfigView, type ServiceMode, type ServiceCommercialStatus,
  type PaymentTxView, type PaymentRefundView,
} from '../../lib/adminApi'
import { useApp } from '../../store/AppContext'
import { cx, shamsiTime } from '../../lib/format'
import { verificationLabelFa, commercialLabelFa, servicePrerequisites, paymentCheckoutPrerequisites } from '../../lib/serviceStatus'

const fieldCls = 'h-10 w-full rounded-xl border border-brand-900/15 bg-cream px-3 text-[11px] outline-none focus:border-saffron-500'
const cardCls = 'rounded-3xl border border-brand-900/10 bg-white p-5 shadow-sm'

type FieldDef = { key: string; label: string; type: 'text' | 'number' | 'bool' }
const FIELD_DEFS: Record<string, FieldDef[]> = {
  zibal: [{ key: 'endpoint', label: 'آدرس Endpoint (اختیاری)', type: 'text' }],
  zarinpal: [{ key: 'endpoint', label: 'آدرس Endpoint (اختیاری)', type: 'text' }],
  snappay: [
    { key: 'endpoint', label: 'آدرس پایه API', type: 'text' },
    { key: 'callbackUrl', label: 'آدرس بازگشت (Callback URL)', type: 'text' },
    { key: 'storefrontUrl', label: 'آدرس فروشگاه برای بازگشت مشتری', type: 'text' },
    { key: 'contractConfirmed', label: 'قرارداد رسمی API پرتال را خوانده و تأیید می‌کنم', type: 'bool' },
    { key: 'ipWhitelisted', label: 'IP خروجی سرور توسط اسنپ‌پی whitelist شده است', type: 'bool' },
  ],
  digipay: [
    { key: 'endpoint', label: 'آدرس پایه API (خالی = پیش‌فرض Live رسمی)', type: 'text' },
    { key: 'callbackUrl', label: 'آدرس بازگشت (Callback URL)', type: 'text' },
    { key: 'storefrontUrl', label: 'آدرس فروشگاه برای بازگشت مشتری', type: 'text' },
  ],
  torobpay: [
    { key: 'endpoint', label: 'آدرس پایه API', type: 'text' },
    { key: 'callbackUrl', label: 'آدرس بازگشت (Callback URL)', type: 'text' },
    { key: 'storefrontUrl', label: 'آدرس فروشگاه برای بازگشت مشتری', type: 'text' },
    { key: 'contractConfirmed', label: 'قرارداد رسمی API را دریافت و تأیید می‌کنم', type: 'bool' },
    { key: 'ipWhitelisted', label: 'IP خروجی سرور توسط ترب‌پی whitelist شده است', type: 'bool' },
  ],
  wallet: [{ key: 'maxChargeToman', label: 'حداکثر مبلغ هر شارژ (تومان، خالی = بدون سقف)', type: 'number' }],
  phone_sms: [
    { key: 'template', label: 'قالب پیامک (Template)', type: 'text' },
    { key: 'otpExpirySeconds', label: 'مدت اعتبار کد (ثانیه)', type: 'number' },
    { key: 'otpLength', label: 'طول کد یک‌بارمصرف', type: 'number' },
    { key: 'maxPerWindow', label: 'حداکثر پیامک در بازهٔ زمانی', type: 'number' },
  ],
  email: [
    { key: 'fromName', label: 'نام نمایش فرستنده', type: 'text' },
    { key: 'welcomeEnabled', label: 'ایمیل خوشامد فعال باشد', type: 'bool' },
    { key: 'orderEnabled', label: 'ایمیل سفارش فعال باشد', type: 'bool' },
  ],
  shipping: [{ key: 'methodsNote', label: 'یادداشت روش‌های ارسال (نمایشی)', type: 'text' }],
  merchant_enamad: [
    { key: 'enamadCode', label: 'کد نماد اعتماد', type: 'text' },
    { key: 'enamadLink', label: 'لینک نماد اعتماد', type: 'text' },
    { key: 'licenseText', label: 'متن/شمارهٔ مجوزها', type: 'text' },
  ],
}

const SETUP_HINTS: Record<string, string> = {
  zibal: '۱) قرارداد و پذیرندگی زیبال را فعال کنید. ۲) کد پذیرنده (ZIBAL_MERCHANT) و کال‌بک را فقط در بخش «تنظیمات ← کلیدها» ثبت کنید. ۳) سرویس را فعال، محیط را انتخاب و وضعیت پیکربندی را بررسی کنید. اتصال واقعی پرداخت در مرحلهٔ بعد پیاده‌سازی می‌شود و تا آن زمان پرداخت آنلاین در دسترس مشتری نیست.',
  zarinpal: '۱) قرارداد زرین‌پال را فعال کنید. ۲) Merchant ID را فقط در بخش تنظیمات ← کلیدها ثبت کنید. ۳) سرویس را فعال و محیط را انتخاب کنید. درگاه زرین‌پال در این مرحله زیرساخت پیکربندی است و پرداخت واقعی تا پیاده‌سازی اتصال در دسترس نیست.',
  snappay: 'مستندات رسمی API اسنپ‌پی فقط داخل پرتال پذیرندگان منتشر می‌شود و هنوز تأیید نشده است (BLOCKED_PENDING_OFFICIAL_SPEC). ۱) پس از دریافت و مطالعه مستند رسمی پرتال، گزینهٔ «قرارداد رسمی را تأیید می‌کنم» را روشن کنید. ۲) Client ID/Secret و نام کاربری/رمز را فقط در تنظیمات ← کلیدها ثبت کنید. ۳) IP خروجی سرور باید توسط اسنپ‌پی whitelist شود. تا تأیید قرارداد هیچ فراخوانی انجام نمی‌شود و خرید اقساطی اسنپ‌پی در دسترس مشتری نیست.',
  digipay: 'قرارداد رسمی UPG دیجی‌پی تأیید و کد کامل پیاده‌سازی شده است. ۱) نام کاربری/رمز OAuth و Client ID/Secret را فقط در تنظیمات ← کلیدها ثبت کنید. ۲) Callback URL را این‌جا ثبت کنید (برای Sandbox، Endpoint محیط تست را از دیجی‌پی بگیرید و این‌جا وارد کنید). ۳) پس از قرارداد تجاری: وضعیت تجاری «فعال»، نمایش در تسویه روشن، محیط Live. تیکت تست فقط در Sandbox ساخته می‌شود؛ Verify باید حداکثر تا ۳ دقیقه پس از پرداخت انجام شود.',
  torobpay: 'قرارداد رسمی API ترب‌پی هنوز در دسترس/تأیید نیست (BLOCKED_PENDING_OFFICIAL_SPEC). ۱) مستند رسمی CPG و endpointها (به‌ویژه الزام یا عدم الزام Settle) را از ترب‌پی دریافت و گزینهٔ تأیید قرارداد را روشن کنید. ۲) Client ID/Secret و نام کاربری/رمز را فقط در تنظیمات ← کلیدها ثبت کنید. ۳) IP خروجی سرور باید whitelist شود. تا تأیید قرارداد هیچ فراخوانی انجام نمی‌شود و خرید اقساطی ترب‌پی در دسترس مشتری نیست.',
  wallet: 'کیف پول زیرساخت حساب را دارد؛ دفتر کل تراکنش‌ها در مرحلهٔ بعد اضافه می‌شود. تا آن زمان شارژ/پرداخت با کیف پول در دسترس مشتری نیست.',
  phone_sms: 'کلید API و قالب پیامک (yehja-otp) باید در بخش تنظیمات ← کلیدها موجود و قالب در پنل کاوه‌نگار تأیید شده باشد. این پنل فقط وضعیت پیکربندی را نشان می‌دهد و ارسال واقعی پیامک را آزمایش نمی‌کند.',
  email: 'کلید Resend و آدرس فرستنده باید در بخش تنظیمات ← کلیدها ثبت و دامنه در Resend تأیید شده باشد.',
  shipping: 'روش‌ها، هزینه‌ها و آستانهٔ ارسال رایگان در بخش «تنظیمات» و «محتوا» مدیریت می‌شوند و در خرید با پرداخت در محل به کار می‌روند.',
  merchant_enamad: 'کد و لینک نماد اعتماد را این‌جا ثبت کنید؛ نمایش آن در فوتر پس از تکمیل اتصال انجام می‌شود. اعتبار نماد باید از مرجع رسمی بررسی شود.',
}

const RESULT_FA: Record<string, string> = {
  config_checked_only_no_provider_call: 'فقط کامل‌بودن پیکربندی بررسی شد؛ هیچ اتصالی به ارائه‌دهنده برقرار نشد و پرداخت/ارسال واقعی آزمایش نشده است.',
  provider_disabled: 'ارائه‌دهنده فعال نیست؛ ابتدا آن را فعال کنید.',
  config_incomplete: 'پیکربندی کامل نیست؛ کلیدهای ضروری را در بخش تنظیمات ← کلیدها بررسی کنید.',
  missing_required_secrets: 'یک یا چند کلید ضروری موجود نیست.',
  mode_changed_requires_reverification: 'محیط تغییر کرد؛ تأیید قبلی باطل شد و برای محیط جدید نیازمند تأیید مجدد است.',
  provider_paused: 'سرویس متوقف شده است.',
}

const COMMERCIAL_OPTIONS: Array<{ value: ServiceCommercialStatus; label: string }> = [
  { value: 'not_active', label: 'غیرفعال تجاری' },
  { value: 'pending', label: 'در انتظار قرارداد/تأیید' },
  { value: 'active', label: 'فعال تجاری' },
  { value: 'suspended', label: 'تعلیق‌شده' },
]

const KIND_GROUPS: Array<{ kind: string; label: string }> = [
  { kind: 'online_payment', label: 'درگاه‌های پرداخت آنلاین' },
  { kind: 'installment', label: 'خرید اقساطی (اعتباری)' },
  { kind: 'wallet', label: 'کیف پول' },
  { kind: 'phone_sms', label: 'پیامک و ورود با کد یک‌بارمصرف' },
  { kind: 'email', label: 'ایمیل' },
  { kind: 'shipping', label: 'ارسال' },
  { kind: 'merchant', label: 'نماد اعتماد و مجوزها' },
]

function StatePill({ ok, text }: { ok: boolean; text: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-black', ok ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600')}>
      {ok ? <Check size={11} /> : <X size={11} />} {text}
    </span>
  )
}

function fmtTime(iso: string | null): string {
  if (!iso) return '—'
  const t = Date.parse(iso)
  return Number.isFinite(t) ? shamsiTime(t) : '—'
}

export default function ServiceCommandCenter({ onOpenSecrets, onOpenLogs }: { onOpenSecrets?: () => void; onOpenLogs?: () => void }) {
  const { toast } = useApp()
  const [services, setServices] = useState<ServiceConfigView[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [err, setErr] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<string, Record<string, string>>>({})

  const load = useCallback(async () => {
    setState('loading'); setErr('')
    try {
      const r = await servicesApi.list()
      setServices(r.services)
      const d: Record<string, Record<string, string>> = {}
      for (const s of r.services) {
        d[s.providerId] = {}
        for (const f of FIELD_DEFS[s.providerId] ?? []) {
          const v = s.configData[f.key]
          d[s.providerId][f.key] = v === undefined || v === null ? '' : String(v)
        }
      }
      setDrafts(d)
      setState('ready')
    } catch (e) { setErr((e as Error).message); setState('error') }
  }, [])

  useEffect(() => { void load() }, [load])

  const replaceOne = (svc: ServiceConfigView) => setServices((prev) => prev.map((s) => (s.providerId === svc.providerId ? svc : s)))

  const patch = async (svc: ServiceConfigView, input: { mode?: ServiceMode; enabled?: boolean; customerVisible?: boolean; commercialStatus?: ServiceCommercialStatus; configData?: Record<string, unknown> }, note?: string) => {
    setBusyId(svc.providerId)
    try {
      const r = await servicesApi.patch({ providerId: svc.providerId, ...input })
      replaceOne(r.service)
      toast(note ?? 'تنظیمات خدمت ذخیره شد.')
      return r.service
    } catch (e) { toast((e as Error).message, 'warn'); return null }
    finally { setBusyId(null) }
  }

  const verify = async (svc: ServiceConfigView) => {
    setBusyId(svc.providerId)
    try {
      const r = await servicesApi.verify(svc.providerId, svc.mode)
      replaceOne(r.service)
      const msg = r.service.lastVerificationResult ? (RESULT_FA[r.service.lastVerificationResult] ?? r.service.lastVerificationResult) : 'بررسی انجام شد.'
      toast(msg, r.service.verificationStatus === 'failed' ? 'warn' : undefined)
    } catch (e) { toast((e as Error).message, 'warn') }
    finally { setBusyId(null) }
  }

  const saveFields = async (svc: ServiceConfigView) => {
    const defs = FIELD_DEFS[svc.providerId] ?? []
    const draft = drafts[svc.providerId] ?? {}
    const configData: Record<string, unknown> = {}
    for (const f of defs) {
      const raw = draft[f.key] ?? ''
      if (f.type === 'bool') configData[f.key] = raw === 'true'
      else if (f.type === 'number') { const n = Number(raw); configData[f.key] = raw.trim() === '' || !Number.isFinite(n) ? null : n }
      else configData[f.key] = raw.trim()
    }
    await patch(svc, { configData })
  }

  if (state === 'loading') return <p className="rounded-3xl border border-dashed border-brand-900/20 bg-white p-10 text-center text-[11px] text-brand-800/55">در حال بارگذاری وضعیت خدمات…</p>
  if (state === 'error') return (
    <div className="flex items-start gap-2 rounded-3xl border border-amber-300 bg-amber-50 p-4 text-[11px] leading-7 text-amber-900">
      <ShieldAlert size={18} className="mt-0.5 shrink-0" />
      <div><b>بارگذاری وضعیت خدمات ناموفق بود.</b><br />{err}<button onClick={() => void load()} className="mt-2 block rounded-xl bg-amber-600 px-4 py-1.5 text-[10px] font-black text-white">تلاش دوباره</button></div>
    </div>
  )

  return (
    <div className="grid gap-5">
      <section className={cardCls}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><FlaskConical size={17} className="text-saffron-600" /> مرکز مدیریت خدمات</h2>
          <div className="flex gap-2">
            {onOpenLogs && <button onClick={onOpenLogs} className="flex h-9 items-center gap-1.5 rounded-xl border border-brand-900/15 bg-white px-3 text-[10px] font-black"><ScrollText size={13} /> سابقهٔ اقدامات در لاگ‌ها</button>}
            <button onClick={() => void load()} className="flex h-9 items-center gap-1.5 rounded-xl border border-brand-900/15 bg-white px-3 text-[10px] font-black"><RefreshCw size={13} /> رفرش</button>
          </div>
        </div>
        <p className="mt-2 text-[10.5px] leading-6 text-brand-800/70">
          هر خدمت پنج وضعیت جدا دارد: <b>پیاده‌سازی‌شده</b>، <b>پیکربندی‌شده</b>، <b>تأیید عملیاتی‌شده</b>، <b>فعال تجاری</b> و <b>در دسترس مشتری</b>.
          «در دسترس مشتری» فقط وقتی درست است که محیط <b>Live</b> باشد، سرویس فعال باشد، وضعیت تجاری «فعال» ثبت شده باشد و تأیید عملیاتی Live انجام شده باشد؛ تغییر محیط (Sandbox/Live) تأیید قبلی را باطل می‌کند.
          دکمهٔ بررسی در این مرحله فقط کامل‌بودن پیکربندی و موجودبودن کلیدها را بازبینی می‌کند و هیچ اتصال واقعی به ارائه‌دهنده برقرار نمی‌کند؛ موفقیت پرداخت یا ارسال پیامک هرگز شبیه‌سازی نمی‌شود.
          مقدار کلیدها و رمزها این‌جا نمایش داده نمی‌شود و فقط در سرور نگهداری می‌شود.
        </p>
      </section>

      {KIND_GROUPS.map((g) => {
        const items = services.filter((s) => s.kind === g.kind)
        if (!items.length) return null
        return (
          <section key={g.kind}>
            <h3 className="mb-2 text-[12px] font-black text-brand-950">{g.label}</h3>
            <div className="grid gap-4 xl:grid-cols-2">
              {items.map((svc) => {
                const busy = busyId === svc.providerId
                const draft = drafts[svc.providerId] ?? {}
                const isPayment = svc.providerId === 'digipay' || svc.providerId === 'snappay' || svc.providerId === 'torobpay'
                const prereqs = isPayment ? paymentCheckoutPrerequisites(svc) : servicePrerequisites(svc)
                return (
                  <article key={svc.providerId} className={cardCls}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-[12px] font-black text-brand-950">{svc.titleFa} <span className="font-mono text-[9px] font-bold text-brand-800/50" dir="ltr">{svc.providerId}</span></h4>
                      <StatePill ok={svc.customerAvailable} text={svc.customerAvailable ? 'در دسترس مشتری' : 'در دسترس مشتری نیست'} />
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <StatePill ok={svc.implemented} text={svc.implemented ? 'پیاده‌سازی‌شده' : 'پیاده‌سازی نشده'} />
                      <StatePill ok={svc.configured} text={svc.configured ? 'پیکربندی‌شده' : 'پیکربندی ناقص'} />
                      <StatePill ok={svc.verificationStatus === 'sandbox_verified' || svc.verificationStatus === 'live_verified'} text={verificationLabelFa(svc.verificationStatus)} />
                      <StatePill ok={svc.commercialStatus === 'active'} text={commercialLabelFa(svc.commercialStatus)} />
                      {isPayment && <StatePill ok={svc.contractVerified} text={svc.contractStatus === 'verified' ? 'قرارداد رسمی تأییدشده' : 'قرارداد رسمی تأیید نشده (BLOCKED)'} />}
                      {isPayment && <StatePill ok={svc.customerVisible} text={svc.customerVisible ? 'نمایش در تسویه: روشن' : 'نمایش در تسویه: خاموش'} />}
                    </div>

                    <div className="mt-3 grid gap-2 text-[10.5px] leading-6 text-brand-800/80">
                      <p><b>محیط:</b> {svc.mode === 'live' ? 'Live (واقعی)' : 'Sandbox (آزمایشی)'} · <b>آخرین بررسی:</b> {fmtTime(svc.lastVerifiedAt)}{svc.updatedAt ? ` · آخرین تغییر: ${fmtTime(svc.updatedAt)}` : ''}</p>
                      {svc.lastVerificationResult && <p><b>نتیجهٔ آخرین بررسی:</b> {RESULT_FA[svc.lastVerificationResult] ?? <span className="font-mono" dir="ltr">{svc.lastVerificationResult}</span>}</p>}
                      {svc.lastErrorSummary && <p className="text-red-700"><b>خطای عملیاتی:</b> {RESULT_FA[svc.lastErrorSummary] ?? <span className="font-mono" dir="ltr">{svc.lastErrorSummary}</span>}</p>}
                      {SETUP_HINTS[svc.providerId] && <p className="rounded-xl bg-cream p-3">{SETUP_HINTS[svc.providerId]}</p>}
                    </div>

                    {Object.keys(svc.secretsPresent).length > 0 && (
                      <div className="mt-3 rounded-xl border border-brand-900/10 p-3">
                        <p className="flex items-center gap-1.5 text-[10px] font-black text-brand-950"><KeyRound size={13} /> موجودبودن کلیدهای ضروری (مقدار نمایش داده نمی‌شود)</p>
                        <ul className="mt-2 grid gap-1 text-[10px]">
                          {Object.entries(svc.secretsPresent).map(([k, present]) => (
                            <li key={k} className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[9.5px]" dir="ltr">{k}</span>
                              {present ? <span className="inline-flex items-center gap-1 font-black text-emerald-700"><Check size={12} /> موجود است</span> : <span className="inline-flex items-center gap-1 font-black text-red-600"><X size={12} /> موجود نیست</span>}
                            </li>
                          ))}
                        </ul>
                        {onOpenSecrets && <button onClick={onOpenSecrets} className="mt-2 rounded-lg border border-brand-900/15 px-3 py-1.5 text-[9.5px] font-black">مدیریت کلیدها در تنظیمات ← کلیدها</button>}
                      </div>
                    )}

                    <div className="mt-3 grid gap-2 sm:grid-cols-3">
                      <label className="text-[10px] font-black text-brand-900/70">محیط
                        <select value={svc.mode} disabled={busy} className={fieldCls + ' mt-1'} onChange={(e) => { const m = e.target.value as ServiceMode; void patch(svc, { mode: m }, m !== svc.mode ? 'محیط تغییر کرد؛ تأیید قبلی باطل شد و نیازمند تأیید مجدد است.' : undefined) }}>
                          <option value="sandbox">Sandbox (آزمایشی)</option>
                          <option value="live">Live (واقعی)</option>
                        </select>
                      </label>
                      <label className="text-[10px] font-black text-brand-900/70">وضعیت تجاری
                        <select value={svc.commercialStatus} disabled={busy} className={fieldCls + ' mt-1'} onChange={(e) => void patch(svc, { commercialStatus: e.target.value as ServiceCommercialStatus })}>
                          {COMMERCIAL_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </label>
                      <div className="space-y-2">
                        <label className="flex items-end gap-2 text-[10.5px] font-bold text-brand-900">
                          <input type="checkbox" className="h-4 w-4 accent-emerald-700" checked={svc.enabled} disabled={busy} onChange={(e) => void patch(svc, { enabled: e.target.checked }, e.target.checked ? 'سرویس فعال شد؛ در دسترس مشتری‌شدن منوط به بقیهٔ پیش‌شرط‌هاست.' : 'سرویس متوقف شد و دیگر در دسترس مشتری نیست.')} />
                          سرویس فعال باشد
                        </label>
                        {isPayment && (
                          <label className="flex items-end gap-2 text-[10.5px] font-bold text-brand-900">
                            <input type="checkbox" className="h-4 w-4 accent-emerald-700" checked={svc.customerVisible} disabled={busy} onChange={(e) => void patch(svc, { customerVisible: e.target.checked }, e.target.checked ? 'نمایش در تسویه روشن شد؛ در دسترس مشتری‌شدن منوط به بقیهٔ پیش‌شرط‌هاست.' : 'نمایش در تسویه خاموش شد.')} />
                            نمایش در تسویه مشتری
                          </label>
                        )}
                      </div>
                    </div>

                    {(FIELD_DEFS[svc.providerId] ?? []).length > 0 && (
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        {(FIELD_DEFS[svc.providerId] ?? []).map((f) => f.type === 'bool' ? (
                          <label key={f.key} className="flex items-center gap-2 text-[10.5px] font-bold text-brand-900">
                            <input type="checkbox" className="h-4 w-4 accent-emerald-700" checked={(draft[f.key] ?? '') === 'true'} disabled={busy}
                              onChange={(e) => setDrafts((d) => ({ ...d, [svc.providerId]: { ...(d[svc.providerId] ?? {}), [f.key]: e.target.checked ? 'true' : 'false' } }))} /> {f.label}
                          </label>
                        ) : (
                          <label key={f.key} className="text-[10px] font-black text-brand-900/70">{f.label}
                            <input type={f.type} dir={f.key === 'endpoint' || f.key === 'enamadLink' ? 'ltr' : undefined} value={draft[f.key] ?? ''} disabled={busy} className={fieldCls + ' mt-1'} onChange={(e) => setDrafts((d) => ({ ...d, [svc.providerId]: { ...(d[svc.providerId] ?? {}), [f.key]: e.target.value } }))} />
                          </label>
                        ))}
                        <div className="flex items-end">
                          <button onClick={() => void saveFields(svc)} disabled={busy} className="flex h-10 items-center gap-1.5 rounded-xl bg-brand-950 px-4 text-[10.5px] font-black text-saffron-300 disabled:opacity-60">
                            {busy ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} ذخیرهٔ تنظیمات غیرمحرمانه
                          </button>
                        </div>
                      </div>
                    )}

                    {isPayment && (
                      <div className="mt-3 rounded-xl border border-brand-900/10 p-3">
                        <p className="text-[10px] font-black text-brand-950">وضعیت‌های مستقل پرداخت (هرگز یک نشان «فعال» واحد)</p>
                        <ul className="mt-1.5 grid gap-1 text-[10px]">
                          {([
                            { label: 'کد پیاده‌سازی شده است', ok: svc.implemented },
                            { label: 'قرارداد رسمی API تأیید شده است', ok: svc.contractVerified },
                            { label: 'کلیدهای ضروری پیکربندی شده است', ok: svc.configured },
                            { label: 'پیکربندی اعتبارسنجی شده است', ok: svc.verificationStatus === 'config_checked' || svc.verificationStatus === 'sandbox_verified' || svc.verificationStatus === 'live_verified' },
                            { label: 'تست Sandbox قبول شده است', ok: svc.verificationStatus === 'sandbox_verified' },
                            { label: 'کلیدهای Live پیکربندی شده است (محیط Live + کلید کامل)', ok: svc.mode === 'live' && svc.configured },
                            { label: 'تراکنش Live به‌صورت عملیاتی تأیید شده است', ok: svc.verificationStatus === 'live_verified' },
                            { label: 'فعال‌سازی تجاری/پذیرندگی تأیید شده است', ok: svc.commercialStatus === 'active' },
                            { label: 'تسویه مشتری فعال است', ok: svc.customerAvailable },
                          ]).map((p) => (
                            <li key={p.label} className="flex items-center gap-1.5">{p.ok ? <Check size={12} className="text-emerald-700" /> : <X size={12} className="text-red-500" />}<span className={p.ok ? 'text-brand-950' : 'text-brand-800/60'}>{p.label}</span></li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="mt-3 rounded-xl bg-cream p-3">
                      <p className="text-[10px] font-black text-brand-950">{isPayment ? 'پیش‌شرط‌های فعال‌شدن در تسویه' : 'پیش‌شرط‌های «در دسترس مشتری»'}</p>
                      <ul className="mt-1.5 grid gap-1 text-[10px]">
                        {prereqs.map((p) => (
                          <li key={p.label} className="flex items-center gap-1.5">{p.ok ? <Check size={12} className="text-emerald-700" /> : <X size={12} className="text-red-500" />}<span className={p.ok ? 'text-brand-950' : 'text-brand-800/60'}>{p.label}</span></li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button onClick={() => void verify(svc)} disabled={busy} className="flex h-10 items-center gap-1.5 rounded-xl border border-brand-900/20 bg-white px-4 text-[10.5px] font-black disabled:opacity-60">
                        {busy ? <Loader2 size={13} className="animate-spin" /> : <FlaskConical size={13} />} بررسی وضعیت پیکربندی (بدون اتصال به ارائه‌دهنده)
                      </button>
                      <span className="text-[9px] text-brand-800/55">این بررسی اتصال واقعی پرداخت/پیامک را ثابت نمی‌کند.</span>
                      {isPayment && svc.mode === 'sandbox' && (
                        <button onClick={async () => {
                          setBusyId(svc.providerId)
                          try {
                            const r = await servicesApi.testTicket(svc.providerId)
                            toast(r.note)
                            window.open(r.redirectUrl, '_blank', 'noopener')
                          } catch (e) { toast((e as Error).message, 'warn') }
                          finally { setBusyId(null) }
                        }} disabled={busy} className="flex h-10 items-center gap-1.5 rounded-xl bg-brand-950 px-4 text-[10.5px] font-black text-saffron-300 disabled:opacity-60">
                          {busy ? <Loader2 size={13} className="animate-spin" /> : <CreditCard size={13} />} ساخت تیکت تست Sandbox
                        </button>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        )
      })}

      <PaymentHistorySection />
    </div>
  )
}

const TX_STATUS_FA: Record<string, string> = {
  created: 'ساخته‌شده', eligibility_pending: 'در انتظار بررسی واجد شرایط بودن', eligibility_approved: 'واجد شرایط',
  payment_requested: 'در حال ساخت پرداخت', redirect_pending: 'در انتظار پرداخت مشتری', callback_received: 'بازگشت از درگاه دریافت شد',
  verification_pending: 'در حال تأیید سروربه‌سرور', verified: 'تأییدشده', settlement_pending: 'در انتظار تسویه',
  settled: 'تسویه و نهایی‌شده', failed: 'ناموفق', cancel_pending: 'در انتظار لغو', cancelled: 'لغوشده',
  refund_pending: 'در انتظار عودت', partially_refunded: 'بخشی عودت‌شده', refunded: 'عودت‌شده',
  expired: 'منقضی', reconciliation_required: 'نیازمند تطبیق',
}

function PaymentHistorySection() {
  const { toast } = useApp()
  const [txs, setTxs] = useState<PaymentTxView[]>([])
  const [refunds, setRefunds] = useState<PaymentRefundView[]>([])
  const [recon, setRecon] = useState<PaymentTxView[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setState('loading')
    try {
      const [a, b] = await Promise.all([paymentsAdminApi.transactions(), paymentsAdminApi.reconciliation()])
      setTxs(a.transactions); setRefunds(a.refunds); setRecon(b.transactions)
      setState('ready')
    } catch { setState('error') }
  }, [])
  useEffect(() => { void load() }, [load])

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusyId(key)
    try { await fn() } catch (e) { toast((e as Error).message, 'warn') }
    finally { setBusyId(null); void load() }
  }

  const refundFor = (tx: PaymentTxView) => {
    const raw = window.prompt('مبلغ عودت (تومان) — خالی = کل مبلغ قابل‌عودت:', '')
    const amountToman = raw && raw.trim() ? Number(raw.replace(/[,،\s]/g, '')) : undefined
    if (amountToman !== undefined && (!Number.isFinite(amountToman) || amountToman <= 0)) { toast('مبلغ عودت نامعتبر است.', 'warn'); return }
    void run('refund:' + tx.id, async () => {
      const r = await paymentsAdminApi.refundCreate(tx.id, 'rf-' + tx.id + '-' + Date.now().toString(36), amountToman)
      toast('درخواست عودت ثبت شد (وضعیت: ' + r.refund.status + ')؛ نهایی‌شدن آن با استعلام از ارائه‌دهنده مشخص می‌شود.')
    })
  }

  const txTable = (rows: PaymentTxView[], emptyText: string) => (
    <div className="overflow-x-auto rounded-3xl border border-brand-900/10 bg-white shadow-sm">
      <table className="w-full text-right text-[9.5px]">
        <thead className="bg-cream text-[8px] uppercase text-brand-800/55"><tr><th className="px-3 py-2">زمان</th><th className="px-3 py-2">ارائه‌دهنده</th><th className="px-3 py-2">مرجع پذیرنده</th><th className="px-3 py-2">مبلغ (تومان / ریال)</th><th className="px-3 py-2">وضعیت</th><th className="px-3 py-2">عملیات مالک</th></tr></thead>
        <tbody className="divide-y divide-brand-900/5">
          {rows.map((tx) => (
            <tr key={tx.id}>
              <td className="whitespace-nowrap px-3 py-2 text-[8.5px] text-brand-800/60">{fmtTime(tx.createdAt)}</td>
              <td className="px-3 py-2 font-black">{tx.provider} <span className="font-mono text-[8px] text-brand-800/50" dir="ltr">{tx.environment}</span></td>
              <td className="max-w-44 truncate px-3 py-2 font-mono text-[8.5px]" dir="ltr" title={tx.merchantReference}>{tx.merchantReference}</td>
              <td className="whitespace-nowrap px-3 py-2">{tx.amountToman.toLocaleString('en-US')} / {tx.providerAmountRial.toLocaleString('en-US')}</td>
              <td className="px-3 py-2"><span className="rounded-full bg-cream px-2 py-0.5 text-[8.5px] font-black">{TX_STATUS_FA[tx.status] ?? tx.status}</span>{tx.safeFailureMessage ? <span className="block max-w-52 truncate text-[8px] text-red-600" title={tx.safeFailureMessage}>{tx.safeFailureMessage}</span> : null}</td>
              <td className="whitespace-nowrap px-3 py-2">
                <div className="flex gap-1">
                  {(tx.status === 'verified' || tx.status === 'settled' || tx.status === 'partially_refunded') && (
                    <button disabled={busyId === 'refund:' + tx.id} onClick={() => refundFor(tx)} className="flex items-center gap-1 rounded-lg border border-brand-900/15 px-2 py-1 text-[8.5px] font-black disabled:opacity-60"><RotateCcw size={11} /> عودت</button>
                  )}
                  {tx.provider === 'digipay' && tx.status === 'verified' && (
                    <button disabled={busyId === 'deliver:' + tx.id} onClick={() => void run('deliver:' + tx.id, async () => { await paymentsAdminApi.deliver(tx.id); toast('تحویل خرید به دیجی‌پی اعلام شد.') })} className="flex items-center gap-1 rounded-lg border border-brand-900/15 px-2 py-1 text-[8.5px] font-black disabled:opacity-60"><Truck size={11} /> اعلام تحویل</button>
                  )}
                  {['created', 'payment_requested', 'redirect_pending', 'callback_received', 'verification_pending', 'verified'].includes(tx.status) && (
                    <button disabled={busyId === 'cancel:' + tx.id} onClick={() => void run('cancel:' + tx.id, async () => { await paymentsAdminApi.cancel(tx.id); toast('تراکنش لغو شد.') })} className="flex items-center gap-1 rounded-lg border border-red-200 px-2 py-1 text-[8.5px] font-black text-red-700 disabled:opacity-60"><Ban size={11} /> لغو</button>
                  )}
                </div>
              </td>
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={6} className="p-5 text-center text-brand-800/55">{emptyText}</td></tr>}
        </tbody>
      </table>
    </div>
  )

  return (
    <section className="grid gap-5">
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-[12px] font-black text-brand-950"><AlertTriangle size={15} className="text-amber-600" /> موارد نیازمند تطبیق (Reconciliation)</h3>
          <button onClick={() => void load()} className="flex h-9 items-center gap-1.5 rounded-xl border border-brand-900/15 bg-white px-3 text-[10px] font-black"><RefreshCw size={13} /> رفرش</button>
        </div>
        {state === 'error' ? <p className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-[11px] text-amber-900">بارگذاری تاریخچهٔ پرداخت ناموفق بود.</p> : state === 'loading' ? <p className="rounded-2xl border border-dashed border-brand-900/20 bg-white p-6 text-center text-[11px] text-brand-800/55">در حال بارگذاری…</p> : txTable(recon, 'موردی نیازمند تطبیق نیست.')}
      </div>
      <div>
        <h3 className="mb-2 text-[12px] font-black text-brand-950">تراکنش‌های اخیر پرداخت</h3>
        {state === 'ready' && txTable(txs, 'هنوز تراکنش پرداختی ثبت نشده است.')}
      </div>
      <div>
        <h3 className="mb-2 text-[12px] font-black text-brand-950">عودت‌های اخیر</h3>
        <div className="overflow-x-auto rounded-3xl border border-brand-900/10 bg-white shadow-sm">
          <table className="w-full text-right text-[9.5px]">
            <thead className="bg-cream text-[8px] uppercase text-brand-800/55"><tr><th className="px-3 py-2">زمان</th><th className="px-3 py-2">ارائه‌دهنده</th><th className="px-3 py-2">مبلغ (تومان)</th><th className="px-3 py-2">وضعیت</th><th className="px-3 py-2">عملیات</th></tr></thead>
            <tbody className="divide-y divide-brand-900/5">
              {refunds.map((rf) => (
                <tr key={rf.id}>
                  <td className="whitespace-nowrap px-3 py-2 text-[8.5px] text-brand-800/60">{fmtTime(rf.createdAt)}</td>
                  <td className="px-3 py-2 font-black">{rf.provider}</td>
                  <td className="whitespace-nowrap px-3 py-2">{rf.amountToman.toLocaleString('en-US')}</td>
                  <td className="px-3 py-2"><span className="rounded-full bg-cream px-2 py-0.5 text-[8.5px] font-black">{rf.status}</span>{rf.safeFailureMessage ? <span className="block max-w-52 truncate text-[8px] text-red-600" title={rf.safeFailureMessage}>{rf.safeFailureMessage}</span> : null}</td>
                  <td className="px-3 py-2">
                    {(rf.status === 'processing' || rf.status === 'pending' || rf.status === 'reconciliation_required') && (
                      <button disabled={busyId === 'rf:' + rf.id} onClick={() => void run('rf:' + rf.id, async () => { const r = await paymentsAdminApi.refundStatus(rf.id); toast('وضعیت عودت: ' + r.status) })} className="rounded-lg border border-brand-900/15 px-2 py-1 text-[8.5px] font-black disabled:opacity-60">استعلام از ارائه‌دهنده</button>
                    )}
                  </td>
                </tr>
              ))}
              {refunds.length === 0 && <tr><td colSpan={5} className="p-5 text-center text-brand-800/55">هنوز عودی ثبت نشده است.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
