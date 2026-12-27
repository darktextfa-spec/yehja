import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  MapPin, Truck, TicketPercent, Wallet, ShieldCheck, CheckCircle2, Plus, Trash2,
  AlertTriangle, PackageCheck, Banknote, ChevronDown, Copy, Loader2, Clock3,
} from 'lucide-react'
import { useApp } from '../store/AppContext'
import GatewayModal, { type PaymentTarget } from '../components/GatewayModal'
import { PROVINCES } from '../data/seed'
import ProductArt from '../components/ProductArt'
import { cx, formatToman, toFaDigits, uid } from '../lib/format'
import { useStoreInfo } from '../lib/useStoreInfo'
import { couponCheckApi } from '../lib/adminApi'
import type { Address } from '../types'

const isDevCheckout = () => import.meta.env.DEV

export default function Checkout() {
  const {
    currentUser, cart, products, completeOrder, saveAddresses, validateCoupon,
    gateways, content, clearCart, toast,
  } = useApp()
  const navigate = useNavigate()

  const [selectedAddressId, setSelectedAddressId] = useState<string>('')
  const [showNewAddr, setShowNewAddr] = useState(false)
  const [newAddr, setNewAddr] = useState({ title: 'خانه', receiver: '', phone: '', province: 'تهران', city: 'تهران', line: '', postal: '' })
  const storeInfo = useStoreInfo()
  const shippingOptions = (storeInfo?.shippingMethods?.filter((m) => m.isActive !== false) ?? [])
    .map((m, i) => ({ id: m.id ?? `ship-${i}`, name: m.title ?? 'ارسال استاندارد', desc: m.description ?? '', time: m.estimatedDays ?? storeInfo?.deliveryEstimateText ?? '', cost: Number(m.cost ?? 0) }))
  // وقتی هیچ روش ارسال فعالی سمت فروشگاه تعریف نشده، «روش پیش‌فرض فروشگاه» (id خالی) به سرور می‌رود؛
  // سرور در آن حالت از defaultShippingCost خودِ تنظیمات استفاده می‌کند — قیمت ساختگی به سرور فرستاده نمی‌شود.
  const effectiveOptions = shippingOptions.length ? shippingOptions : [{ id: '', name: 'ارسال استاندارد فروشگاه', desc: 'بسته‌بندی ایمن و ارسال مستقیم به نشانی شما', time: storeInfo?.deliveryEstimateText ?? '۵ تا ۷ روز کاری', cost: Number(storeInfo?.defaultShippingCost ?? 0) }]
  const [shippingId, setShippingId] = useState('')
  const [couponCode, setCouponCode] = useState('')
  const [appliedCode, setAppliedCode] = useState('')
  const [discount, setDiscount] = useState(0)
  const [checkingCoupon, setCheckingCoupon] = useState(false)
  const [done, setDone] = useState<{ code: string; welcomeCode?: string | null } | null>(null)
  const [payment, setPayment] = useState<'wallet' | string>('')
  const [modalOpen, setModalOpen] = useState(false)
  const [note, setNote] = useState('')
  const [placing, setPlacing] = useState(false)
  const placingRef = useRef(false) // محافظ هم‌زمانی چندکلیک (مستقل از رندر React)

  const lines = useMemo(() => cart.map((l) => ({ l, p: products.find((x) => x.id === l.productId)! })).filter((x) => x.p), [cart, products])
  const subtotal = lines.reduce((s, { p, l }) => s + (p.salePrice ?? p.price) * l.qty, 0)
  const shipping = effectiveOptions.find((s) => s.id === shippingId) ?? effectiveOptions[0]
  const shippingCost = shipping.cost
  const total = Math.max(0, subtotal + shippingCost - discount)

  const isDev = import.meta.env.DEV
  const activeGateways = gateways.filter((g) => g.active)

  // اگر سبد بعد از اعمال کد تغییر کند، تخفیف دوباره محاسبه/اعتبارسنجی می‌شود
  useEffect(() => {
    if (!appliedCode) { setDiscount(0); return }
    if (isDevCheckout()) {
      const res = validateCoupon(appliedCode, subtotal)
      setDiscount(res.ok ? res.discount : 0)
      return
    }
    let alive = true
    const t = window.setTimeout(() => {
      couponCheckApi.check(appliedCode, subtotal)
        .then((r) => { if (alive) setDiscount(r.discount) })
        .catch((e: Error) => { if (alive) { setDiscount(0); setAppliedCode(''); toast(e.message || 'کد تخفیف دیگر معتبر نیست.', 'warn') } })
    }, 350)
    return () => { alive = false; window.clearTimeout(t) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appliedCode, subtotal])

  useEffect(() => {
    if (currentUser && !selectedAddressId) {
      const def = currentUser.addresses.find((a) => a.isDefault) ?? currentUser.addresses[0]
      setSelectedAddressId(def?.id ?? '')
      setShowNewAddr(currentUser.addresses.length === 0)
    }
    if (!payment) setPayment(isDev ? (activeGateways[0]?.id ?? 'wallet') : 'cod')
  }, [currentUser, selectedAddressId, payment, activeGateways])

  if (!currentUser) {
    return (
      <div className="mx-auto max-w-md p-16 text-center">
        <ShieldCheck size={44} className="mx-auto text-brand-800/40" />
        <h1 className="mt-3 text-lg font-black text-brand-950">برای ثبت سفارش وارد شوید</h1>
        <p className="mt-1 text-[11.5px] text-brand-800/65">ورود با شماره موبایل یا ایمیل — کمتر از یک دقیقه طول می‌کشد.</p>
        <Link to="/login?next=/checkout" className="mt-4 inline-block rounded-2xl bg-brand-900 px-8 py-3 text-sm font-black text-saffron-300 hover:bg-brand-800">ورود / ثبت‌نام ←</Link>
      </div>
    )
  }

  if (done) {
    return (
      <div className="mx-auto max-w-lg p-10 text-center sm:p-16">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 text-amber-600 ring-2 ring-amber-300/60"><Clock3 size={36} strokeWidth={1.6} /></span>
        <h1 className="mt-4 text-2xl font-black text-brand-950">سفارش ثبت شد — در انتظار پرداخت</h1>
        <p className="mt-1 text-[12px] text-brand-800/75">شمارهٔ سفارش: <code className="rounded bg-cream px-2 py-0.5 font-mono font-bold" dir="ltr">{done.code}</code></p>
        <p className="mx-auto mt-2 max-w-sm text-[11px] font-bold leading-6 text-amber-800">وضعیت سفارش: «در انتظار پرداخت» — هنوز پرداختی انجام نشده و سفارش پرداخت‌شده محسوب نمی‌شود.</p>
        <p className="mx-auto mt-1 max-w-sm text-[11px] leading-6 text-brand-800/65">همکاران «یه جا» برای هماهنگی پرداخت هنگام تحویل و زمان ارسال با شما تماس می‌گیرند. جزئیات در «حساب من ← سفارش‌های من» است.</p>
        {done.welcomeCode && (
          <div className="mx-auto mt-5 max-w-sm rounded-3xl border border-saffron-500/50 bg-gradient-to-l from-saffron-400/25 to-saffron-300/10 p-4">
            <p className="flex items-center justify-center gap-1.5 text-[12px] font-black text-brand-950">🎁 هدیه اولین خرید شما</p>
            <p className="mt-1 text-[10px] leading-4 text-brand-800/70">۱۰٪ تخفیف روی خرید بعدی — یک‌بارمصرف، تا ۱۴ روز معتبر</p>
            <div className="mt-2 flex items-center justify-center gap-2">
              <code className="rounded-2xl border border-brand-900/20 bg-white px-4 py-2 font-mono text-base font-black tracking-widest text-brand-950" dir="ltr">{done.welcomeCode}</code>
              <button onClick={() => { void navigator.clipboard?.writeText(done.welcomeCode!); toast('کد در حافظه کپی شد.') }} aria-label="کپی کد"
                className="rounded-2xl border border-brand-900/15 bg-white p-2.5 text-brand-900 transition hover:bg-brand-50"><Copy size={17} /></button>
            </div>
            <p className="mt-2 text-[8.5px] text-brand-800/55">این کد برایتان پیامک و ایمیل هم شد؛ در خرید بعدی آن را در همین صفحه وارد کنید.</p>
          </div>
        )}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <button onClick={() => navigate('/account?tab=orders')} className="rounded-2xl bg-brand-950 px-6 py-3 text-[12px] font-black text-saffron-300 hover:bg-brand-800">مشاهده سفارش‌های من ←</button>
          <button onClick={() => navigate('/')} className="rounded-2xl border border-brand-900/15 px-6 py-3 text-[12px] font-black text-brand-900 hover:bg-brand-50">بازگشت به فروشگاه</button>
        </div>
      </div>
    )
  }

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-md p-16 text-center">
        <PackageCheck size={44} className="mx-auto text-brand-800/40" />
        <h1 className="mt-3 text-lg font-black text-brand-950">سبد شما خالی است</h1>
        <Link to="/shop" className="mt-4 inline-block rounded-2xl bg-brand-900 px-8 py-3 text-sm font-black text-saffron-300 hover:bg-brand-800">رفتن به فروشگاه ←</Link>
      </div>
    )
  }

  const selectedAddress = currentUser.addresses.find((a) => a.id === selectedAddressId) ?? null
  const addressLine = selectedAddress
    ? `${selectedAddress.province}، ${selectedAddress.city}، ${selectedAddress.line} — ${selectedAddress.receiver} — ${selectedAddress.phone}`
    : ''

  useEffect(() => { if (!shippingId && effectiveOptions.length) setShippingId(effectiveOptions[0].id) }, [shippingId, effectiveOptions])

  const saveNewAddress = () => {
    if (!newAddr.receiver.trim() || !newAddr.phone.trim() || !newAddr.line.trim()) { toast('گیرنده، تلفن و نشانی کامل را وارد کنید.', 'warn'); return }
    const addr: Address = {
      id: uid('ad'), title: newAddr.title.trim() || 'نشانی جدید', province: newAddr.province, city: newAddr.city,
      line: newAddr.line.trim(), postal: newAddr.postal.trim(), receiver: newAddr.receiver.trim(), phone: newAddr.phone.trim(),
      isDefault: currentUser.addresses.length === 0,
    }
    saveAddresses(currentUser.id, [...currentUser.addresses, addr])
    setSelectedAddressId(addr.id)
    setShowNewAddr(false)
  }

  const removeAddress = (id: string) => {
    saveAddresses(currentUser.id, currentUser.addresses.filter((a) => a.id !== id))
    if (selectedAddressId === id) setSelectedAddressId('')
  }

  const applyCoupon = async () => {
    const code = couponCode.trim().toUpperCase()
    if (!code) { toast('کد تخفیف را وارد کنید.', 'warn'); return }
    setCheckingCoupon(true)
    try {
      if (isDev) {
        const res = validateCoupon(code, subtotal)
        if (!res.ok) { toast(res.error ?? 'کد نامعتبر است.', 'warn'); return }
        setAppliedCode(code)
        setDiscount(res.discount)
        toast(`کد تخفیف اعمال شد: ${formatToman(res.discount)} تخفیف`)
        return
      }
      const res = await couponCheckApi.check(code, subtotal)
      setAppliedCode(code)
      setDiscount(res.discount)
      toast(`کد تخفیف اعمال شد: ${formatToman(res.discount)} تخفیف`)
    } catch (e) {
      toast((e as Error).message || 'کد تخفیف نامعتبر است.', 'warn')
    } finally {
      setCheckingCoupon(false)
    }
  }

  const submit = () => {
    if (placingRef.current) return
    if (!addressLine) { toast('ابتدا یک نشانی انتخاب یا ثبت کنید.', 'warn'); return }
    if (isDev) {
      if (!payment) { toast('روش پرداخت را انتخاب کنید.', 'warn'); return }
      setModalOpen(true)
      return
    }
    // production: ثبت واقعی سفارش با COD — سفارش در وضعیت pending ثبت می‌شود؛ هنوز پرداختی انجام نشده و درگاه آنلاین فعال نیست
    void placeCodOrder()
  }

  const paymentTarget: PaymentTarget | null = modalOpen && isDev
    ? payment === 'wallet'
      ? { kind: 'wallet' }
      : (() => { const g = gateways.find((x) => x.id === payment); return g ? { kind: 'gateway', gateway: g } : null })()
    : null

  const gatewayName = payment === 'wallet' ? 'کیف پول یه جا' : activeGateways.find((g) => g.id === payment)?.name ?? 'درگاه'

  const placeCodOrder = async () => {
    if (placingRef.current) return // قفل هم‌زمانی: چند کلیک سریع = فقط یک درخواست ثبت سفارش
    placingRef.current = true
    const g = activeGateways.find((x) => x.id === payment)
    const installment = isDev && payment !== 'wallet' && !!g?.installments
    setPlacing(true)
    try {
      const res = await completeOrder({
        addressLine: addressLine + (note.trim() ? ` | یادداشت: ${note.trim()}` : ''),
        shippingMethodId: shipping.id, shippingMethodName: shipping.name,
        couponCode: appliedCode,
        gatewayId: isDev ? payment : 'cod', gatewayName: isDev ? gatewayName : 'پرداخت هنگام تحویل', installment,
      })
      setModalOpen(false)
      if (res.ok && res.order) {
        setDone({ code: res.order.code, welcomeCode: res.welcomeCode ?? null })
      } else {
        toast(res.error ?? 'خطا در ثبت سفارش', 'warn')
      }
    } finally {
      placingRef.current = false
      setPlacing(false)
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-3 py-5 sm:px-4">
      <h1 className="text-xl font-black text-brand-950">تکمیل خرید</h1>
      <p className="text-[10.5px] text-brand-800/60">چند قدم تا سبدت به دستت برسه فاصله داری…</p>

      <div className="mt-4 grid gap-5 lg:grid-cols-5">
        {/* ====== ستون اصلی ====== */}
        <div className="space-y-4 lg:col-span-3">
          {/* ۱. نشانی */}
          <section className="rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm sm:p-5">
            <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><MapPin size={17} className="text-saffron-600" /> ۱. نشانی تحویل</h2>
            <div className="mt-2 space-y-2">
              {currentUser.addresses.map((a) => (
                <label key={a.id} className={cx('flex cursor-pointer items-start gap-2.5 rounded-2xl border p-3 transition', selectedAddressId === a.id && !showNewAddr ? 'border-saffron-500 bg-saffron-400/10 ring-2 ring-saffron-400/40' : 'border-brand-900/12 hover:border-brand-800/30')}>
                  <input type="radio" name="addr" className="mt-1 accent-emerald-700" checked={selectedAddressId === a.id && !showNewAddr} onChange={() => { setSelectedAddressId(a.id); setShowNewAddr(false) }} />
                  <span className="min-w-0 flex-1 text-[11px] leading-6">
                    <span className="flex items-center gap-2 font-black text-brand-950">{a.title} {a.isDefault && <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[8.5px] font-black text-brand-800">پیش‌فرض</span>}</span>
                    {a.province}، {a.city}، {a.line}<br />{a.receiver} — <span dir="ltr">{toFaDigits(a.phone)}</span> {a.postal && <>· کدپستی {toFaDigits(a.postal)}</>}
                  </span>
                  <button onClick={(e) => { e.preventDefault(); removeAddress(a.id) }} aria-label="حذف نشانی" className="rounded-lg p-1.5 text-red-700/70 hover:bg-red-50"><Trash2 size={15} /></button>
                </label>
              ))}
              {currentUser.addresses.length === 0 && <p className="rounded-2xl bg-amber-50 px-3 py-2 text-[10.5px] font-bold text-amber-800">هنوز نشانی ثبت نکرده‌اید؛ فرم زیر را کامل کنید.</p>}

              <button onClick={() => setShowNewAddr(!showNewAddr)}
                className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-brand-900/25 py-2 text-[11px] font-bold text-brand-800 hover:bg-brand-50">
                <Plus size={14} /> {showNewAddr ? 'بستن فرم نشانی' : 'افزودن نشانی جدید'} <ChevronDown size={14} className={cx('transition-transform', showNewAddr && 'rotate-180')} />
              </button>

              {showNewAddr && (
                <div className="grid gap-2 rounded-2xl border border-brand-900/10 bg-cream p-3 sm:grid-cols-2">
                  <input placeholder="عنوان (خانه، محل کار…)" value={newAddr.title} onChange={(e) => setNewAddr({ ...newAddr, title: e.target.value })} className={fieldCls} />
                  <input placeholder="نام گیرنده *" value={newAddr.receiver} onChange={(e) => setNewAddr({ ...newAddr, receiver: e.target.value })} className={fieldCls} />
                  <input placeholder="شماره موبایل گیرنده *" dir="ltr" value={newAddr.phone} onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })} className={fieldCls + ' text-left'} />
                  <input placeholder="کد پستی (اختیاری)" dir="ltr" value={newAddr.postal} onChange={(e) => setNewAddr({ ...newAddr, postal: e.target.value })} className={fieldCls + ' text-left'} />
                  <select value={newAddr.province} onChange={(e) => setNewAddr({ ...newAddr, province: e.target.value, city: PROVINCES[e.target.value]?.[0] ?? '' })} className={fieldCls} aria-label="استان">
                    {Object.keys(PROVINCES).map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                  <select value={newAddr.city} onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })} className={fieldCls} aria-label="شهر">
                    {(PROVINCES[newAddr.province] ?? []).map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <input placeholder="آدرس کامل (خیابان، کوچه، پلاک، واحد) *" value={newAddr.line} onChange={(e) => setNewAddr({ ...newAddr, line: e.target.value })} className={fieldCls + ' sm:col-span-2'} />
                  <button onClick={saveNewAddress} className="rounded-2xl bg-brand-900 py-2.5 text-[11px] font-black text-saffron-300 hover:bg-brand-800 sm:col-span-2">ذخیره نشانی</button>
                </div>
              )}
            </div>
          </section>

          {/* ۲. روش ارسال */}
          <section className="rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm sm:p-5">
            <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><Truck size={17} className="text-saffron-600" /> ۲. روش ارسال</h2>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {effectiveOptions.map((m) => {
                const active = shipping.id === m.id
                return (
                  <label key={m.id} className={cx('flex cursor-pointer flex-col gap-1 rounded-2xl border p-3 transition', active ? 'border-saffron-500 bg-saffron-400/10 ring-2 ring-saffron-400/40' : 'border-brand-900/12 hover:border-brand-800/30')}>
                    <input type="radio" name="ship" className="sr-only" checked={active} onChange={() => setShippingId(m.id)} />
                    <span className="text-[11px] font-black leading-5 text-brand-950">{m.name}</span>
                    {m.time && <span className="text-[9.5px] text-brand-800/60">زمان تحویل: {m.time}</span>}
                    {m.desc && <span className="text-[8.5px] leading-4 text-brand-800/55">{m.desc}</span>}
                    <span className="mt-auto text-[11px] font-black text-saffron-700">{m.cost === 0 ? 'رایگان' : formatToman(m.cost)}</span>
                  </label>
                )
              })}
            </div>
          </section>

          {/* ۳. کد تخفیف — اعتبارسنجی زنده از سرور (هر دو محیط) */}
          <section className="rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm sm:p-5">
            <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><TicketPercent size={17} className="text-saffron-600" /> ۳. کد تخفیف</h2>
            {appliedCode ? (
              <div className="mt-2 flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5">
                <span className="flex items-center gap-2 text-[11.5px] font-black text-emerald-800"><CheckCircle2 size={16} /> کد <code className="rounded bg-white px-2 py-0.5 font-mono">{appliedCode}</code> اعمال شد — {formatToman(discount)} تخفیف</span>
                <button onClick={() => { setAppliedCode(''); setCouponCode(''); setDiscount(0) }} className="text-[10px] font-bold text-red-600 hover:underline">حذف کد</button>
              </div>
            ) : (
              <div className="mt-2 flex gap-2">
                <input value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} placeholder="کد تخفیف" dir="ltr" aria-label="کد تخفیف"
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void applyCoupon() } }}
                  className="h-11 min-w-0 flex-1 rounded-2xl border border-brand-900/15 bg-cream px-4 text-left font-mono text-[12px] font-bold uppercase outline-none focus:border-saffron-500" />
                <button onClick={() => void applyCoupon()} disabled={checkingCoupon} aria-busy={checkingCoupon}
                  className="flex h-11 shrink-0 items-center gap-1.5 rounded-2xl bg-brand-900 px-5 text-[11.5px] font-black text-saffron-300 hover:bg-brand-800 disabled:opacity-60">
                  {checkingCoupon ? <><Loader2 size={15} className="animate-spin" /> بررسی…</> : 'اعمال'}
                </button>
              </div>
            )}
            <p className="mt-1.5 text-[8.5px] text-brand-800/55">کوپن‌های اختصاصی (بازگشت به سبد / اولین خرید / مشتریان ویژه) با همان شماره‌ای که وارد شده‌اید سنجیده می‌شوند.</p>
          </section>

          {/* ۴. روش پرداخت */}
          <section className="rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm sm:p-5">
            <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><Banknote size={17} className="text-saffron-600" /> ۴. روش پرداخت</h2>
            {!isDev ? (
              <div className="mt-2 space-y-2">
                <div className="flex items-center gap-3 rounded-2xl border border-saffron-500/60 bg-saffron-400/10 p-4 ring-1 ring-saffron-400/40">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-900 text-saffron-400"><Banknote size={22} /></span>
                  <span className="flex-1">
                    <span className="block text-[11.5px] font-black text-brand-950">پرداخت نقدی هنگام تحویل / هماهنگی تلفنی</span>
                    <span className="mt-0.5 block text-[9.5px] leading-4 text-brand-800/65">سفارش شما همین حالا ثبت می‌شود؛ همکاران «یه جا» پس از ثبت با شما تماس می‌گیرند تا زمان تحویل و نحوهٔ پرداخت (نقد یا کارت‌به‌کارت) را هماهنگ کنند. درگاه پرداخت آنلاین بانکی به‌زودی فعال می‌شود.</span>
                  </span>
                  <input type="radio" name="pay" checked readOnly className="accent-emerald-700" aria-label="پرداخت نقدی هنگام تحویل" />
                </div>
                <div className="flex items-center gap-3 rounded-2xl border border-brand-900/12 bg-brand-50/60 p-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-100 text-[15px]">💳</span>
                  <span className="flex-1">
                    <span className="block text-[10.5px] font-black text-brand-950">خرید اقساطی ۴ مرحله‌ای بدون ضامن</span>
                    <span className="text-[9px] text-brand-800/60">ترب‌پی / اسنپ‌پی / دیجی‌پی — شرایط و اعتبارسنجی توسط همان سرویس در زمان هماهنگی سفارش انجام می‌شود.</span>
                  </span>
                </div>
              </div>
            ) : (
            <div className="mt-2 space-y-2">
              <label className={cx('flex cursor-pointer items-center gap-3 rounded-2xl border p-3 transition', payment === 'wallet' ? 'border-saffron-500 bg-saffron-400/10 ring-2 ring-saffron-400/40' : 'border-brand-900/12', currentUser.wallet < total && 'opacity-55')}>
                <input type="radio" name="pay" className="accent-emerald-700" checked={payment === 'wallet'} disabled={currentUser.wallet < total} onChange={() => setPayment('wallet')} />
                <Wallet size={22} className="text-brand-800" />
                <span className="flex-1">
                  <span className="block text-[11.5px] font-black text-brand-950">کیف پول یه جا {currentUser.wallet < total && <span className="text-red-500">(موجودی کافی نیست)</span>}</span>
                  <span className="text-[9.5px] text-brand-800/60">موجودی: {formatToman(currentUser.wallet)}</span>
                </span>
              </label>
              {activeGateways.map((g) => (
                <label key={g.id} className={cx('flex cursor-pointer items-center gap-3 rounded-2xl border p-3 transition', payment === g.id ? 'border-saffron-500 bg-saffron-400/10 ring-2 ring-saffron-400/40' : 'border-brand-900/12')}>
                  <input type="radio" name="pay" className="accent-emerald-700" checked={payment === g.id} onChange={() => setPayment(g.id)} />
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-900 text-[15px]">{g.kind === 'zarinpal' ? '🟡' : g.kind === 'digipay' ? '🔴' : g.kind === 'snappay' ? '🟣' : g.kind === 'torobpay' ? '🔵' : '🧪'}</span>
                  <span className="flex-1">
                    <span className="block text-[11.5px] font-black text-brand-950">{g.name}{g.installments && <span className="mr-1 rounded-full bg-brand-100 px-2 py-0.5 text-[8.5px] font-black text-brand-800">۴ قسطه</span>}</span>
                    <span className="text-[9px] text-brand-800/55">{g.merchantId ? `پذیرنده: ${g.merchantId}` : 'حالت آزمایشی — بدون نیاز به قرارداد'}</span>
                  </span>
                </label>
              ))}
              {activeGateways.length === 0 && <p className="rounded-2xl bg-amber-50 p-3 text-[10.5px] font-bold text-amber-800">هیچ درگاهی فعال نیست؛ از پنل مدیریت «درگاه‌های پرداخت» را فعال کنید.</p>}
            </div>
            )}
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="یادداشت برای فروشگاه (اختیاری) — مثلاً ساعت تحویل…"
              className="mt-2 w-full rounded-2xl border border-brand-900/15 bg-cream p-3 text-[11px] leading-6 outline-none focus:border-saffron-500" />
          </section>
        </div>

        {/* ====== خلاصه سفارش ====== */}
        <aside className="h-fit rounded-3xl border border-brand-900/10 bg-white p-5 shadow-card lg:col-span-2 lg:sticky lg:top-24">
          <h2 className="text-[13px] font-black text-brand-950">خلاصه سفارش ({toFaDigits(lines.length)} قلم)</h2>
          <ul className="mt-3 max-h-52 space-y-2 overflow-y-auto">
            {lines.map(({ l, p }) => (
              <li key={l.productId} className="flex items-center gap-2 text-[11px]">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl p-1" style={{ background: `linear-gradient(140deg, ${p.hue[0]}, ${p.hue[1]})` }}><ProductArt model={p.model} imageUrl={p.imageUrl} alt={p.title} className="h-full w-full" /></span>
                <span className="min-w-0 flex-1"><span className="line-clamp-1 font-bold text-brand-950">{p.title}</span><span className="text-brand-800/60">× {toFaDigits(l.qty)}</span></span>
                <span className="font-bold text-brand-950">{formatToman((p.salePrice ?? p.price) * l.qty)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-1.5 border-t border-dashed border-brand-900/15 pt-3 text-[11.5px]">
            <div className="flex justify-between"><dt className="text-brand-800/70">جمع جزء</dt><dd>{formatToman(subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-brand-800/70">ارسال ({shipping.name.split(' (')[0]})</dt><dd>{shippingCost === 0 ? 'رایگان' : formatToman(shippingCost)}</dd></div>
            {discount > 0 && <div className="flex justify-between text-emerald-700"><dt>تخفیف کد {appliedCode}</dt><dd>−{formatToman(discount)}</dd></div>}
            <div className="flex justify-between border-t border-brand-900/10 pt-2 text-[15px] font-black text-brand-950"><dt>مبلغ نهایی</dt><dd>{formatToman(total)}</dd></div>
          </dl>
          <button onClick={submit} disabled={placing} className="mt-4 flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-brand-800 to-brand-950 py-4 text-sm font-black text-saffron-300 shadow-card transition hover:brightness-110 disabled:cursor-wait disabled:opacity-70">
            <ShieldCheck size={19} /> {placing ? 'در حال ثبت سفارش…' : 'ثبت سفارش'}
          </button>
          <p className="mt-2 flex items-center justify-center gap-1 text-center text-[9px] text-brand-800/55"><AlertTriangle size={10} /> سفارش شما ثبت می‌شود؛ همکاران برای هماهنگی پرداخت و تحویل با شما تماس می‌گیرند — فعلاً پرداخت آنلاین انجام نمی‌شود.</p>
        </aside>
      </div>

      {isDev && <GatewayModal open={modalOpen} total={total} target={paymentTarget} onClose={() => setModalOpen(false)} onSuccess={() => void placeCodOrder()} />}
    </div>
  )
}

const fieldCls = 'h-10 rounded-xl border border-brand-900/15 bg-white px-3 text-[11px] outline-none focus:border-saffron-500 w-full'
