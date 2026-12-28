import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  MapPin, Truck, TicketPercent, Wallet, ShieldCheck, CheckCircle2, Plus, Trash2,
  AlertTriangle, PackageCheck, Banknote, ChevronDown,
} from 'lucide-react'
import { useApp } from '../store/AppContext'
import { genIdempotencyKey } from '../lib/orderApi'
import { ensureOrderKey, clearOrderKey, fingerprintOrder, getSessionStore } from '../lib/idempotency'
import { couponCheckRemote } from '../lib/storefrontApi'
import { SHIPPING_METHODS, PROVINCES } from '../data/seed'
import ProductArt from '../components/ProductArt'
import { cx, formatToman, toFaDigits, uid } from '../lib/format'
import type { Address } from '../types'

export default function Checkout() {
  const {
    currentUser, cart, products, completeOrder, saveAddresses,
    gateways, content, toast,
  } = useApp()
  const navigate = useNavigate()

  const [selectedAddressId, setSelectedAddressId] = useState<string>('')
  const [showNewAddr, setShowNewAddr] = useState(false)
  const [newAddr, setNewAddr] = useState({ title: 'خانه', receiver: '', phone: '', province: 'تهران', city: 'تهران', line: '', postal: '' })
  const [shippingId, setShippingId] = useState(SHIPPING_METHODS[1].id)
  const [couponCode, setCouponCode] = useState('')
  const [appliedCode, setAppliedCode] = useState('')
  const [couponInfo, setCouponInfo] = useState<{ code: string; discount: number } | null>(null)
  const [couponBusy, setCouponBusy] = useState(false)
  const [placing, setPlacing] = useState(false)
  const [note, setNote] = useState('')

  // کلید idempotency + اثرانگشت مؤثره‌ها در sessionStorage ماندگار می‌شوند:
  // Refresh صفحه کلید را از بین نمی‌برد و retry پس از پاسخ نامشخص، سفارش تکراری نمی‌سازد.
  // دادهٔ خامِ نشانی/سبد ذخیره نمی‌شود؛ فقط هشِ اثرانگشت ماندگار است (fingerprintOrder).
  const effectiveOrder = {
    items: cart.map((l) => [l.productId, l.qty]),
    shippingId,
    appliedCode,
    note: note.trim(),
    addressId: selectedAddressId,
    addr: currentUser?.addresses.find((a) => a.id === selectedAddressId) ?? null,
  }
  const fingerprint = fingerprintOrder(effectiveOrder, currentUser?.id ?? null)
  const [idemKey, setIdemKey] = useState(() => ensureOrderKey(getSessionStore(), fingerprint, currentUser?.id ?? null))
  const fingerprintRef = useRef(fingerprint)
  useEffect(() => {
    if (fingerprintRef.current === fingerprint) return
    fingerprintRef.current = fingerprint
    // مؤثره‌ها تغییر کرده‌اند (یا sessionStorage خالی شده): کلید قبلی دور انداخته می‌شود و
    // برای این مؤثره‌های جدید کلید مستقل ساخته/بازیابی می‌شود.
    setIdemKey(ensureOrderKey(getSessionStore(), fingerprint, currentUser?.id ?? null))
  }, [fingerprint])

  const lines = useMemo(() => cart.map((l) => ({ l, p: products.find((x) => x.id === l.productId)! })).filter((x) => x.p), [cart, products])
  const subtotal = lines.reduce((s, { p, l }) => s + (p.salePrice ?? p.price) * l.qty, 0)
  const freeShip = subtotal >= content.freeShippingMin
  const shipping = SHIPPING_METHODS.find((s) => s.id === shippingId)!
  const shippingCost = freeShip ? 0 : shipping.cost
  // «couponInfo» همیشه از پاسخِ coupon_check سرور می‌آید؛ با تغییر سبد/جمع، دوباره استعلام می‌شود.
  // تخفیف قطعی فقط داخل RPC ثبت سفارش محاسبه می‌شود.
  const discount = couponInfo?.discount ?? 0
  const total = Math.max(0, subtotal + shippingCost - discount)

  useEffect(() => {
    if (!appliedCode) { setCouponInfo(null); return }
    let stale = false
    couponCheckRemote(appliedCode, subtotal).then((res) => {
      if (stale) return
      if (res.ok) {
        setCouponInfo({ code: appliedCode, discount: res.discount })
      } else {
        setAppliedCode('')
        setCouponInfo(null)
        toast(res.error || 'این کد تخفیف دیگر معتبر نیست و حذف شد.', 'warn')
      }
    })
    return () => { stale = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appliedCode, subtotal])

  useEffect(() => {
    if (currentUser && !selectedAddressId) {
      const def = currentUser.addresses.find((a) => a.isDefault) ?? currentUser.addresses[0]
      setSelectedAddressId(def?.id ?? '')
      setShowNewAddr(currentUser.addresses.length === 0)
    }
  }, [currentUser, selectedAddressId])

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
    if (!code || couponBusy) return
    setCouponBusy(true)
    const res = await couponCheckRemote(code, subtotal)
    setCouponBusy(false)
    if (!res.ok) { toast(res.error, 'warn'); return }
    setAppliedCode(code)
    setCouponInfo({ code, discount: res.discount })
    toast(`کد تخفیف اعمال شد: ${formatToman(res.discount)} تخفیف (قطعی هنگام ثبت سفارش)`)
  }

  const handlePlaceOrder = async () => {
    if (placing) return
    if (!addressLine) { toast('ابتدا یک نشانی انتخاب یا ثبت کنید.', 'warn'); return }
    setPlacing(true)
    try {
      const res = await completeOrder({
        addressLine,
        note: note.trim() || undefined,
        shippingMethodId: shipping.id,
        couponCode: appliedCode || undefined,
        idempotencyKey: idemKey,
      })
      if (res.ok && res.order) {
        // موفقیت قطعی: کلید مصرف‌شده دور انداخته می‌شود (هم در حافظه و هم در sessionStorage)
        clearOrderKey(getSessionStore(), currentUser?.id ?? null)
        setIdemKey(genIdempotencyKey())
        setAppliedCode(''); setCouponInfo(null); setCouponCode('')
        toast(`سفارش ${res.order.code} ثبت شد؛ مبلغ نهایی ${formatToman(res.order.total)} — پرداخت درب محل هنگام تحویل.`)
        navigate('/account?tab=orders')
        return
      }
      // در پاسخ نامشخص (قطعی‌خطای سرور) یا خطای شبکه، کلید idempotency عمداً حفظ می‌شود
      // تا تلاش مجدد سفارش تکراری نسازد. پیام خطا از سمت سرور می‌آید.
      toast(res.error ?? 'خطا در ثبت سفارش؛ دوباره تلاش کنید.', 'warn')
    } finally {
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
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {SHIPPING_METHODS.map((s) => {
                const free = freeShip
                const active = shippingId === s.id
                return (
                  <label key={s.id} className={cx('flex cursor-pointer flex-col gap-1 rounded-2xl border p-3 transition', active ? 'border-saffron-500 bg-saffron-400/10 ring-2 ring-saffron-400/40' : 'border-brand-900/12 hover:border-brand-800/30')}>
                    <input type="radio" name="ship" className="sr-only" checked={active} onChange={() => setShippingId(s.id)} />
                    <span className="text-[11px] font-black leading-5 text-brand-950">{s.name}</span>
                    <span className="text-[9.5px] text-brand-800/60">{s.time}</span>
                    <span className="mt-auto text-[11px] font-black text-saffron-700">{free ? 'رایگان 🎉' : formatToman(s.cost)}</span>
                  </label>
                )
              })}
            </div>
            {freeShip && <p className="mt-2 text-[10px] font-bold text-emerald-700">🎉 چون سبدت بالای {formatToman(content.freeShippingMin)} است، ارسال رایگان شد.</p>}
          </section>

          {/* ۳. کد تخفیف */}
          <section className="rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm sm:p-5">
            <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><TicketPercent size={17} className="text-saffron-600" /> ۳. کد تخفیف</h2>
            {appliedCode ? (
              <div className="mt-2 flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5">
                <span className="flex items-center gap-2 text-[11.5px] font-black text-emerald-800"><CheckCircle2 size={16} /> کد <code className="rounded bg-white px-2 py-0.5 font-mono">{appliedCode}</code> اعمال شد — {formatToman(discount)} تخفیف</span>
                <button onClick={() => { setAppliedCode(''); setCouponCode(''); setCouponInfo(null) }} className="text-[10px] font-bold text-red-600 hover:underline">حذف کد</button>
              </div>
            ) : (
              <div className="mt-2 flex gap-2">
                <input value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} placeholder="مثلاً YEHJA10" dir="ltr" aria-label="کد تخفیف"
                  className="h-11 min-w-0 flex-1 rounded-2xl border border-brand-900/15 bg-cream px-4 text-left font-mono text-[12px] font-bold uppercase outline-none focus:border-saffron-500" />
                <button onClick={applyCoupon} disabled={couponBusy} className="h-11 shrink-0 rounded-2xl bg-brand-900 px-5 text-[11.5px] font-black text-saffron-300 hover:bg-brand-800 disabled:opacity-60">{couponBusy ? '…' : 'اعمال'}</button>
              </div>
            )}
          </section>

          {/* ۴. روش پرداخت */}
          <section className="rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm sm:p-5">
            <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><Banknote size={17} className="text-saffron-600" /> ۴. روش پرداخت</h2>
            <div className="mt-2 space-y-2">
              {/* تنها روش پرداختِ فعال: درب محل. پرداخت آنلاین و کیف پول تا اتصال و راست‌آزمایی واقعیِ درگاه غیرفعال‌اند. */}
              <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-saffron-500 bg-saffron-400/10 p-3 ring-2 ring-saffron-400/40 transition">
                <input type="radio" name="pay" className="accent-emerald-700" checked readOnly />
                <Banknote size={22} className="text-brand-800" />
                <span className="flex-1">
                  <span className="block text-[11.5px] font-black text-brand-950">پرداخت درب محل (نقدی هنگام تحویل)</span>
                  <span className="text-[9.5px] text-brand-800/60">مبلغ سفارش هنگام تحویل گرفته می‌شود؛ سفارش تا زمان تسویه «در انتظار پرداخت» می‌ماند.</span>
                </span>
              </label>
              <label className="flex cursor-not-allowed items-center gap-3 rounded-2xl border border-brand-900/12 p-3 opacity-60" aria-disabled="true">
                <input type="radio" name="pay" className="accent-emerald-700" checked={false} disabled />
                <Wallet size={22} className="text-brand-800" />
                <span className="flex-1">
                  <span className="block text-[11.5px] font-black text-brand-950">کیف پول یه جا <span className="mr-1 rounded-full bg-brand-100 px-2 py-0.5 text-[8.5px] font-black text-brand-800">فعلاً در دسترس نیست</span></span>
                  <span className="text-[9.5px] text-brand-800/60">راست‌آزمایی پرداخت کیف پول هنوز سمت سرور پیاده نشده است.</span>
                </span>
              </label>
              {gateways.map((g) => (
                <label key={g.id} className="flex cursor-not-allowed items-center gap-3 rounded-2xl border border-brand-900/12 p-3 opacity-60" aria-disabled="true">
                  <input type="radio" name="pay" className="accent-emerald-700" checked={false} disabled />
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-900 text-[15px]">{g.kind === 'zarinpal' ? '🟡' : g.kind === 'digipay' ? '🔴' : g.kind === 'snappay' ? '🟣' : g.kind === 'torobpay' ? '🔵' : '🧪'}</span>
                  <span className="flex-1">
                    <span className="block text-[11.5px] font-black text-brand-950">{g.name} <span className="mr-1 rounded-full bg-brand-100 px-2 py-0.5 text-[8.5px] font-black text-brand-800">فعلاً در دسترس نیست</span></span>
                    <span className="text-[9px] text-brand-800/55">پرداخت آنلاین تا راه‌اندازی و راست‌آزماییِ واقعیِ درگاه غیرفعال است.</span>
                  </span>
                </label>
              ))}
            </div>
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
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl p-1" style={{ background: `linear-gradient(140deg, ${p.hue[0]}, ${p.hue[1]})` }}><ProductArt model={p.model} className="h-full w-full" /></span>
                <span className="min-w-0 flex-1"><span className="line-clamp-1 font-bold text-brand-950">{p.title}</span><span className="text-brand-800/60">× {toFaDigits(l.qty)}</span></span>
                <span className="font-bold text-brand-950">{formatToman((p.salePrice ?? p.price) * l.qty)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-1.5 border-t border-dashed border-brand-900/15 pt-3 text-[11.5px]">
            <div className="flex justify-between"><dt className="text-brand-800/70">جمع جزء</dt><dd>{formatToman(subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-brand-800/70">ارسال ({shipping.name.split(' (')[0]})</dt><dd>{shippingCost === 0 ? 'رایگان' : formatToman(shippingCost)}</dd></div>
            {discount > 0 && <div className="flex justify-between text-emerald-700"><dt>تخفیف کد {appliedCode}</dt><dd>−{formatToman(discount)}</dd></div>}
            <div className="flex justify-between border-t border-brand-900/10 pt-2 text-[15px] font-black text-brand-950"><dt>جمع تقریبی</dt><dd>{formatToman(total)}</dd></div>
          </dl>
          <p className="mt-1.5 text-[9px] leading-4 text-brand-800/55">ارقام بالا صرفاً برآورد هستند؛ قیمت، موجودی، تخفیف، هزینهٔ ارسال و مبلغ نهایی در زمان ثبت، روی سرور محاسبه و قطعی می‌شود.</p>
          <button onClick={handlePlaceOrder} disabled={placing} className="mt-3 flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-brand-800 to-brand-950 py-4 text-sm font-black text-saffron-300 shadow-card transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70">
            <ShieldCheck size={19} /> {placing ? 'در حال ثبت سفارش…' : 'ثبت سفارش — پرداخت درب محل'}
          </button>
          <p className="mt-2 flex items-center justify-center gap-1 text-center text-[9px] text-brand-800/55"><AlertTriangle size={10} /> پرداخت درب محل؛ مبلغ هنگام تحویل گرفته می‌شود و سفارش تا آن زمان «در انتظار» می‌ماند.</p>
        </aside>
      </div>
    </div>
  )
}

const fieldCls = 'h-10 rounded-xl border border-brand-900/15 bg-white px-3 text-[11px] outline-none focus:border-saffron-500 w-full'
