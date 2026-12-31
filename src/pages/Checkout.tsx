import { useEffect, useMemo, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  MapPin, Truck, TicketPercent, Wallet, ShieldCheck, CheckCircle2, Plus, Trash2,
  AlertTriangle, PackageCheck, Banknote, ChevronDown,
} from 'lucide-react'
import { useApp } from '../store/AppContext'
import {
  fingerprintOrder, getSessionStore, peekOrderAttempt, verifyAttemptedPayload,
  peekOrderClearPending, clearOrderClearPendingVerified, markOrderClearPending, clearAllAttemptStateVerified,
  WebCryptoUnavailableError, OrderKeyPersistError, CorruptStorageError,
  classifyPlaceOrderOutcome, beginOrderAttempt, finishOrderAttemptSuccess,
  finishOrderAttemptAmbiguous, finishOrderAttemptDefinitiveFailure, restoreOrderAttempt,
  type OrderKeyInfo,
} from '../lib/idempotency'
import { couponCheckRemote, fetchPaymentProvidersPublic, createPaymentRedirect, type PublicPaymentProvider } from '../lib/storefrontApi'
import { useStoreInfo } from '../lib/useStoreInfo'
import { ADMIN_API_URL } from '../lib/env'
import { computeShipping, findShippingMethod, getStoreInfo, parseShippingMethod, type StoreInfo, type ShippingMethodInfo } from '../lib/storeInfo'
import { PROVINCES } from '../data/seed'
import ProductArt from '../components/ProductArt'
import { cx, formatToman, toFaDigits, uid } from '../lib/format'
import type { Address } from '../types'

export default function Checkout() {
  const {
    currentUser, cart, products, completeOrder, saveAddresses,
    toast,
  } = useApp()
  const [payProvider, setPayProvider] = useState<string>('cod')
  const [publicProviders, setPublicProviders] = useState<PublicPaymentProvider[] | null>(null)
  useEffect(() => {
    let alive = true
    void fetchPaymentProvidersPublic().then((r) => { if (alive && r.ok) setPublicProviders(r.providers) })
    return () => { alive = false }
  }, [])
  const navigate = useNavigate()

  const [selectedAddressId, setSelectedAddressId] = useState<string>('')
  const [showNewAddr, setShowNewAddr] = useState(false)
  const [newAddr, setNewAddr] = useState({ title: 'خانه', receiver: '', phone: '', province: 'تهران', city: 'تهران', line: '', postal: '' })
  const [shippingId, setShippingId] = useState('')
  const publicStoreInfo = useStoreInfo() // شکل عمومی فروشگاه (PublicStoreInfo|null) — Header/Home نیز همین hook را می‌خوانند
  // اقتباس fail-closed برای تسویه‌حساب: روش‌های ارسال فقط اگر همان اعتبارسنجیِ هم‌تراز با RPC را پاس کنند پذیرفته می‌شوند
  const siInfo: StoreInfo | null = useMemo(() => {
    if (!publicStoreInfo) return null
    const shippingMethods = (publicStoreInfo.shippingMethods ?? [])
      .map((m) => parseShippingMethod(m))
      .filter((m): m is ShippingMethodInfo => m !== null)
    const free = Number(publicStoreInfo.freeShippingThreshold)
    const cost = Number(publicStoreInfo.defaultShippingCost)
    return {
      storeName: publicStoreInfo.storeName ?? 'یه جا',
      shippingMethods,
      freeShippingThreshold: Number.isFinite(free) && free >= 0 ? Math.round(free) : 0,
      defaultShippingCost: Number.isFinite(cost) && cost >= 0 ? Math.round(cost) : 0,
    }
  }, [publicStoreInfo])
  // تا پاسخ معتبر نرسد «در حال بارگذاری» است و ثبت سفارش مسدود می‌ماند (fail-closed)
  const storeInfo = {
    status: siInfo ? ('ready' as const) : ('loading' as const),
    error: null as string | null,
    retry: () => window.location.reload(),
  }
  const [couponCode, setCouponCode] = useState('')
  const [appliedCode, setAppliedCode] = useState('')
  const [couponInfo, setCouponInfo] = useState<{ code: string; discount: number } | null>(null)
  const [couponBusy, setCouponBusy] = useState(false)
  const [placing, setPlacing] = useState(false)
  const [note, setNote] = useState('')

  // کلید idempotency + اثرانگشت SHA-256 در sessionStorage ماندگار می‌شوند:
  // Refresh کلید را از بین نمی‌برد؛ اگر تلاش قبلی در وضعیت attempted/مبهم بود همان کلید حفظ می‌شود؛
  // هیچ دادهٔ خام نشانی/شمارهٔ تلفن/کوپن در storage نیست؛ فقط هش‌ها + یادداشتِ تلاش (note، حداکثر ۵۰۰ کاراکتر).
  const userId = currentUser?.id ?? null
  const selectedAddress = currentUser?.addresses.find((a) => a.id === selectedAddressId) ?? null
  const effectiveOrder = {
    items: cart.map((l) => [l.productId, l.qty]),
    shippingId,
    appliedCode,
    note: note.trim(),
    addressId: selectedAddressId,
    addr: selectedAddress,
  }
  const effectiveOrderJson = JSON.stringify(effectiveOrder)
  const draftPayload = () => ({ a: appliedCode, s: shippingId, d: selectedAddressId, n: note.trim() })
  // آماده‌بودن: کاربر مشخص باشد، پیش‌نویسِ Refresh بازیابی شده باشد و (در صورت وجود نشانی) نشانیِ پیش‌فرض تعیین شده باشد.
  // قبل از آماده‌شدن، fingerprint محاسبه/ذخیره نمی‌شود و دکمهٔ ثبت فعال نمی‌شود.
  const addressesKnown = !!currentUser && (currentUser.addresses.length === 0 || selectedAddressId !== '')
  const [draftLoaded, setDraftLoaded] = useState(false)
  const orderReady = !!currentUser && draftLoaded && addressesKnown
  const [keyInfo, setKeyInfo] = useState<OrderKeyInfo | null>(null)
  const [fingerprintHex, setFingerprintHex] = useState<string | null>(null)
  const [idemUnavailable, setIdemUnavailable] = useState<string | null>(null)
  const [awaitingAttempt, setAwaitingAttempt] = useState(false)
  // سفارش در سرور ثبت شد ولی پاک‌سازی تأییدشدهٔ Storage شکست خورد:
  // موفقیت اعلام می‌شود؛ ثبت سفارش بعدی مسدود می‌ماند؛ فقط «تلاش دوباره برای پاک‌سازی» مجاز است.
  const [storageStuck, setStorageStuck] = useState(false)
  // کد سفارشی که در سرور ثبت شد ولی پاک‌سازی محلی ناتمام ماند (برای نمایش در بنر) — null یعنی «پاک‌سازی ناتمام بدون سفارش تازه»
  const [stuckOrderCode, setStuckOrderCode] = useState<string | null>(null)

  // گام ۱) قبل از هر fingerprint: پیش‌نویس اسلات (در صورت وجود) به فرم بازگردانده می‌شود تا با
  // محتوای attempted یکی شود. بدون این گام، fp محاسبه‌شده از فرمِ بازنشانی‌شده ≠ fp تلاش قبلی می‌شود.
  useEffect(() => {
    let alive = true
    const run = async () => {
      // گام ۱-الف) اسلات attempt (v3 + legacy v2) — مستقل خوانده می‌شود
      let peek: import('../lib/idempotency').OrderKeyInfo | null = null
      let peekFailed = false
      try {
        peek = await peekOrderAttempt(getSessionStore(), userId)
        if (alive && peek?.draft) {
          setNote(peek.draft.n)
          setAppliedCode(peek.draft.a)
          setCouponCode(peek.draft.a)
          if (peek.draft.s) setShippingId(peek.draft.s)
          // نشانی فقط اگر هنوز در پروفایل وجود داشته باشد بازیابی می‌شود؛ وگرنه mismatch ساختهٔ واقعی است و ثبت با همان کلید ممنوع می‌شود
          const draftAddr = (currentUser?.addresses ?? []).find((a) => a.id === peek?.draft?.d)
          if (draftAddr) setSelectedAddressId(draftAddr.id)
        }
        if (alive) setAwaitingAttempt(peek?.state === 'attempted')
      } catch (e) {
        peekFailed = true
        if (e instanceof CorruptStorageError) {
          if (alive) setIdemUnavailable(e.message)
        } else if (alive) {
          // سایر خطاها: بازیابی draft اختیاری است؛ گیت باز می‌شود (نوشتن کلید بعداً خودش fail-closed را اعمال می‌کند)
        }
      }
      if (!alive) return
      // گام ۱-ب) marker «پاک‌سازی ناتمام» — مستقل از موفقیت/شکست گام ۱-الف خوانده می‌شود
      try {
        const marker = await peekOrderClearPending(getSessionStore(), userId)
        if (!alive) return
        if (marker) {
          if (!peekFailed && peek?.state !== 'attempted') {
            // attempt قبلاً پاک شده؛ marker مانده است — تأییدشده برمی‌داریم (مسیر عادی)
            try { await clearOrderClearPendingVerified(getSessionStore(), userId) } catch { /* best effort */ }
          } else {
            // attempted باقی مانده یا attempt خواندنی نیست ⇒ fail-closed: مسدود کامل + بنر + دکمهٔ تلاش دوباره
            setStuckOrderCode(marker.code)
            setStorageStuck(true)
            setAwaitingAttempt(true)
          }
        }
      } catch {
        // marker خراب/غیرقابل‌خواندن ⇒ fail-closed: مسدود کامل بمان
        if (!alive) return
        setStuckOrderCode(null)
        setStorageStuck(true)
        setAwaitingAttempt(true)
      }
      if (alive) setDraftLoaded(true)
    }
    void run()
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])

  // گام ۲) فقط وقتی فرم بازیابی شد، fingerprint و اسلات مدیریت می‌شوند.
  useEffect(() => {
    if (!orderReady) return
    let alive = true
    const run = async () => {
      try {
        const fp = await fingerprintOrder(JSON.parse(effectiveOrderJson), userId)
        const info = await restoreOrderAttempt(getSessionStore(), fp, userId, draftPayload())
        if (!alive) return
        setFingerprintHex(fp)
        setKeyInfo(info)
        setAwaitingAttempt(info.state === 'attempted')
        setIdemUnavailable(null)
      } catch (e) {
        if (!alive) return
        setKeyInfo(null)
        setFingerprintHex(null)
        setIdemUnavailable(e instanceof WebCryptoUnavailableError || e instanceof OrderKeyPersistError
          ? e.message
          : 'آماده‌سازی کلید ثبت سفارش ناموفق بود؛ ثبت سفارش تا رفع این مشکل در دسترس نیست.')
      }
    }
    void run()
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderReady, effectiveOrderJson, userId])

  useEffect(() => {
    if (!siInfo) return
    if (!siInfo.shippingMethods.some((m) => m.id === shippingId)) {
      setShippingId(siInfo.shippingMethods[0]?.id ?? '')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siInfo])

  const lines = useMemo(() => cart.map((l) => ({ l, p: products.find((x) => x.id === l.productId)! })).filter((x) => x.p), [cart, products])
  const subtotal = lines.reduce((s, { p, l }) => s + (p.salePrice ?? p.price) * l.qty, 0)
  // «couponInfo» همیشه از پاسخِ coupon_check سرور می‌آید؛ با تغییر سبد/جمع، دوباره استعلام می‌شود.
  // تخفیف قطعی فقط داخل RPC ثبت سفارش محاسبه می‌شود.
  const discount = couponInfo?.discount ?? 0
  const freeThreshold = siInfo?.freeShippingThreshold ?? 0
  const selectedMethod = siInfo ? findShippingMethod(siInfo.shippingMethods, shippingId) : null
  const shipCalc = siInfo ? computeShipping(siInfo, shippingId, subtotal, discount) : null
  const freeShip = !!shipCalc && shipCalc.ok && shipCalc.free
  const shippingCost = shipCalc && shipCalc.ok ? shipCalc.cost : 0
  // هیچ روش ارسالی هرگز «به‌صورت پیش‌فرض معتبر» تلقی نمی‌شود: نبودِ روش یا حذف‌شدن آن ثبت سفارش را مسدود می‌کند.
  const shippingProblem: string | null = !siInfo
    ? null
    : siInfo.shippingMethods.length === 0
      ? 'هیچ روش ارسال فعالی تعریف نشده است؛ با پشتیبانی تماس بگیرید.'
      : !selectedMethod
        ? 'روش ارسال انتخاب‌شده دیگر در دسترس نیست؛ دوباره انتخاب کنید.'
        : null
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
        <p className="mt-1 text-[11.5px] text-brand-800/65">ورود با شماره موبایل و رمز عبور — کمتر از یک دقیقه طول می‌کشد.</p>
        <Link to="/login?next=/checkout" className="mt-4 inline-block rounded-2xl bg-brand-900 px-8 py-3 text-sm font-black text-saffron-300 hover:bg-brand-800">ورود ←</Link>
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
    if (!currentUser) { toast('برای ثبت سفارش وارد حساب شوید.', 'warn'); return }
    if (storeInfo.status !== 'ready') { toast('اطلاعات ارسال هنوز آماده نیست؛ چند لحظه دیگر تلاش کنید.', 'warn'); return }
    if (idemUnavailable || !keyInfo) { toast(idemUnavailable ?? 'در حال آماده‌سازی کلید ثبت سفارش… چند لحظه دیگر تلاش کنید.', 'warn'); return }
    if (!addressLine) { toast('ابتدا یک نشانی انتخاب یا ثبت کنید.', 'warn'); return }
    // تطبیق نهایی روش ارسال با دادهٔ تازهٔ فروشگاه (نه کش قدیمی و نه مقدار محلی)
    const fresh = await getStoreInfo(ADMIN_API_URL, { forceRefresh: true }).catch(() => null)
    if (!fresh) { toast('بررسی روش‌های ارسال ممکن نشد؛ درگاه ارسال پاسخ نداد. دوباره تلاش کنید.', 'warn'); return }
    const freshMethod = findShippingMethod(fresh.shippingMethods, shippingId)
    if (!freshMethod) {
      toast('روش ارسال انتخاب‌شده دیگر در دسترس نیست؛ دوباره انتخاب کنید.', 'warn')
      setShippingId(fresh.shippingMethods[0]?.id ?? '')
      return
    }
    setPlacing(true)
    const store = getSessionStore()
    try {
      // ۰) گارد تطبیق نهایی (پیش از هر ارسال): اثرانگشتِ payload همین لحظه را با اسلات هم‌دست می‌کنیم.
      // - اگر اسلات attempted باشد و fingerprint فرق کند ⇒ همان کلید هرگز با payload جدید ارسال نمی‌شود.
      // - اگر اسلات not_attempted باشد ⇒ کلید هم‌پوشان با همین payload برگردانده می‌شود.
      const fpNow = await fingerprintOrder(JSON.parse(effectiveOrderJson), userId)
      let sendKey: string
      try {
        const info = await restoreOrderAttempt(store, fpNow, userId, draftPayload())
        if (!verifyAttemptedPayload(info, fpNow)) {
          // attempted با payload متفاوت — ارسال را کاملاً مسدود کن (نه کلید جدید، نه payload جدید)
          setKeyInfo(info)
          setFingerprintHex(info.fingerprint)
          setAwaitingAttempt(true)
          toast('محتوای سفارش با تلاش قبلیِ ثبت‌نشده یکی نیست؛ همان سفارش قبلی (یا محتوای دقیقاً برابر) را دوباره ارسال کنید. هیچ سفارش تازه‌ای با این کلید ثبت نمی‌شود.', 'warn')
          return
        }
        setKeyInfo(info)
        setFingerprintHex(fpNow)
        sendKey = info.key
      } catch (e) {
        setIdemUnavailable(e instanceof WebCryptoUnavailableError || e instanceof OrderKeyPersistError ? e.message : 'آماده‌سازی کلید ثبت سفارش ناموفق بود؛ ثبت سفارش انجام نشد.')
        toast('ثبت سفارش امکان‌پذیر نیست (کلید/وضعیت قابل ذخیره نیست).', 'warn')
        return
      }
      // ۱) قبل از هر ارسال، اسلات attempted ماندگار می‌شود و این موضوع تأیید می‌شود؛
      // در شکست ذخیره‌سازی، درخواست اصلاً ارسال نمی‌شود (fail-closed).
      try {
        await beginOrderAttempt(store, userId)
      } catch (e) {
        setIdemUnavailable(e instanceof OrderKeyPersistError
          ? e.message
          : 'ذخیره‌سازی وضعیت سفارش ممکن نشد؛ ثبت سفارش برای جلوگیری از سفارش تکراری انجام نشد.')
        toast('ثبت سفارش امکان‌پذیر نیست (وضعیت سفارش قابل ذخیره نیست).', 'warn')
        return
      }
      setAwaitingAttempt(true)
      const res = await completeOrder({
        addressLine,
        note: note.trim() || undefined,
        shippingMethodId: freshMethod.id,
        couponCode: appliedCode || undefined,
        idempotencyKey: sendKey,
      })
      const cls = classifyPlaceOrderOutcome(res)
      if (cls.kind === 'success' && res.order) {
        // موفقیت قطعی (یا deduplicated): کلید مصرف‌شده پاک و تأیید می‌شود.
        const fp = await fingerprintOrder(JSON.parse(effectiveOrderJson), userId)
        const fin = await finishOrderAttemptSuccess(store, userId, fp)
        setAppliedCode(''); setCouponInfo(null); setCouponCode('')
        if (!fin.cleared) {
          // سفارش ثبت شد، ولی پاک‌سازی تأیید نشد: marker می‌گذاریم تا بعد از Refresh/بازگشت هم بازیابی شود؛
          // موفقیت اعلام می‌شود؛ ثبت سفارش بعدی مسدود می‌ماند و دکمهٔ «تلاش دوباره برای پاک‌سازی» درست همین‌جا در دسترس است.
          await markOrderClearPending(store, userId, { reason: 'server-success', orderId: res.order.id, code: res.order.code })
          setStuckOrderCode(res.order.code)
          setStorageStuck(true)
          setAwaitingAttempt(true)
          toast(`سفارش ${res.order.code} در سرور ثبت شد، اما وضعیت محلی سفارش پاک نشد؛ برای امنیت، ثبت سفارش بعدی در این تب مجاز نیست تا پاک‌سازی تأییدشده انجام شود.`, 'warn')
          return
        }
        setStorageStuck(false)
        setAwaitingAttempt(false)
        if (fin.info) setKeyInfo(fin.info)
        if (cls.deduplicated) {
          toast(`این سفارش پیش‌تر ثبت شده بود (کد ${res.order.code})؛ سفارش تکراری ثبت نشد.`)
        } else if (payProvider === 'cod') {
          toast(`سفارش ${res.order.code} ثبت شد؛ مبلغ نهایی ${formatToman(res.order.total)} — پرداخت درب محل هنگام تحویل.`)
        }
        if (payProvider !== 'cod') {
          // سفارش قطعی ثبت شده؛ حالا پرداخت امن سروربه‌سرور ساخته و مشتری به درگاه هدایت می‌شود.
          // شکست این مرحله سفارش را پرداخت‌شده نمی‌کند؛ سفارش unpaid می‌ماند و قابل پیگیری است.
          try {
            const pay = await createPaymentRedirect({ providerId: payProvider, orderId: res.order.id, idempotencyKey: 'pay-' + crypto.randomUUID() })
            if (pay.ok && pay.redirectUrl) {
              window.location.assign(pay.redirectUrl)
              return
            }
            toast(pay.ok ? 'سفارش ثبت شد اما لینک پرداخت دریافت نشد؛ از بخش سفارش‌های حساب پیگیری کنید.' : pay.error, 'warn')
          } catch {
            toast('سفارش ثبت شد اما اتصال به درگاه ناموفق بود؛ سفارش پرداخت‌نشده باقی ماند.', 'warn')
          }
        }
        navigate('/account?tab=orders')
        return
      }
      if (cls.kind === 'ambiguous') {
        // پاسخ دوپهلو (شبکه/تایم‌اوت/5xx/JSON ناقص): کلید حفظ می‌شود؛ با Refresh هم همان attempted بازیابی می‌شود.
        await finishOrderAttemptAmbiguous()
        setAwaitingAttempt(true)
        toast(res.error ?? 'نتیجهٔ ثبت سفارش نامشخص است؛ چند لحظه دیگر دوباره تلاش کنید (سفارش تکراری ثبت نمی‌شود).', 'warn')
        return
      }
      if (cls.kind === 'mismatch') {
        // کلید قبلاً با محتوای متفاوت مصرف شده: Attempt حل‌نشده است؛ نه کلید پاک می‌شود و نه تازه ساخته می‌شود.
        setAwaitingAttempt(true)
        toast(res.error ?? 'این کلید قبلاً با محتوای متفاوت ثبت شده است؛ سفارش جدیدی ساخته نمی‌شود.', 'warn')
        return
      }
      // خطای قطعی 4xx (عدم ثبت سفارش واقعاً اثبات شده): تلاش قبلی خاتمه می‌یابد — پاک‌سازی تأییدشده لازم است.
      const fp = await fingerprintOrder(JSON.parse(effectiveOrderJson), userId)
      const fresh = await finishOrderAttemptDefinitiveFailure(store, userId, fp)
      if (!fresh) {
        // خطای قطعی (عدم ثبت) ثابت شد ولی پاک‌سازی محلی شکست خورد؛ marker برای بازیابی بعد از Refresh
        await markOrderClearPending(store, userId, { reason: 'definitive-failure' })
        setStuckOrderCode(null)
        setStorageStuck(true)
        setAwaitingAttempt(true)
        toast('خطا در ثبت سفارش و همچنین پاک‌سازی وضعیت محلی شکست خورد؛ ثبت سفارش بعدی تا پاک‌سازی تأییدشده مسدود می‌ماند.', 'warn')
        return
      }
      setStorageStuck(false)
      setKeyInfo(fresh)
      setAwaitingAttempt(false)
      toast(res.error ?? 'خطا در ثبت سفارش', 'warn')
    } finally {
      setPlacing(false)
    }
  }


  // پاک‌سازی مجدد به‌صورت امن و قابل تأیید — تنها عملیات مجاز در وضعیت storageStuck
  const retryClear = async () => {
    const ok = await clearAllAttemptStateVerified(getSessionStore(), userId)
    if (!ok) { toast('پاک‌سازی دوباره ناموفق بود؛ چند لحظه دیگر تلاش کنید.', 'warn'); return }
    setStuckOrderCode(null)
    setStorageStuck(false)
    setAwaitingAttempt(false)
    try {
      const fp = await fingerprintOrder(JSON.parse(effectiveOrderJson), userId)
      setFingerprintHex(fp)
      setKeyInfo(await restoreOrderAttempt(getSessionStore(), fp, userId, draftPayload()))
      setIdemUnavailable(null)
      toast('وضعیت محلی سفارش پاک شد.')
    } catch (e) {
      setKeyInfo(null)
      setFingerprintHex(null)
      setIdemUnavailable(e instanceof OrderKeyPersistError ? e.message : 'ساخت کلید تازه ناموفق بود؛ ثبت سفارش همچنان مسدود است.')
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
                  <input type="radio" name="addr" disabled={awaitingAttempt} className="mt-1 accent-emerald-700 disabled:opacity-50" checked={selectedAddressId === a.id && !showNewAddr} onChange={() => { setSelectedAddressId(a.id); setShowNewAddr(false) }} />
                  <span className="min-w-0 flex-1 text-[11px] leading-6">
                    <span className="flex items-center gap-2 font-black text-brand-950">{a.title} {a.isDefault && <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[8.5px] font-black text-brand-800">پیش‌فرض</span>}</span>
                    {a.province}، {a.city}، {a.line}<br />{a.receiver} — <span dir="ltr">{toFaDigits(a.phone)}</span> {a.postal && <>· کدپستی {toFaDigits(a.postal)}</>}
                  </span>
                  <button onClick={(e) => { e.preventDefault(); removeAddress(a.id) }} disabled={awaitingAttempt} aria-label="حذف نشانی" className="rounded-lg p-1.5 text-red-700/70 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"><Trash2 size={15} /></button>
                </label>
              ))}
              {currentUser.addresses.length === 0 && <p className="rounded-2xl bg-amber-50 px-3 py-2 text-[10.5px] font-bold text-amber-800">هنوز نشانی ثبت نکرده‌اید؛ فرم زیر را کامل کنید.</p>}

              <button onClick={() => setShowNewAddr(!showNewAddr)} disabled={awaitingAttempt}
                className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-brand-900/25 py-2 text-[11px] font-bold text-brand-800 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-40">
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
                  <button onClick={saveNewAddress} disabled={awaitingAttempt} className="rounded-2xl bg-brand-900 py-2.5 text-[11px] font-black text-saffron-300 hover:bg-brand-800 sm:col-span-2 disabled:cursor-not-allowed disabled:opacity-40">ذخیره نشانی</button>
                </div>
              )}
            </div>
          </section>

          {/* ۲. روش ارسال */}
          <section className="rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm sm:p-5">
            <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><Truck size={17} className="text-saffron-600" /> ۲. روش ارسال</h2>
            {storeInfo.status === 'loading' && (
              <div className="mt-3 rounded-2xl border border-brand-900/10 bg-cream p-4 text-center text-[11px] font-bold text-brand-800/70">
                در حال بارگذاری روش‌های ارسال فروشگاه…
                <button onClick={() => storeInfo.retry()} className="mt-2 rounded-xl border border-brand-900/15 bg-white px-4 py-1.5 text-[10px] font-black text-brand-800 hover:bg-brand-50">تلاش دوباره</button>
              </div>
            )}
            {siInfo && siInfo.shippingMethods.length === 0 && (
              <div role="alert" className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-[11px] font-bold text-amber-900">هیچ روش ارسال فعالی تعریف نشده است؛ ثبت سفارش تا تعریف روش ارسال در فروشگاه ممکن نیست. با پشتیبانی تماس بگیرید.</div>
            )}
            {siInfo && siInfo.shippingMethods.length > 0 && (
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {siInfo.shippingMethods.map((s) => {
                  const free = freeShip
                  const active = shippingId === s.id
                  return (
                    <label key={s.id} className={cx('flex cursor-pointer flex-col gap-1 rounded-2xl border p-3 transition', active ? 'border-saffron-500 bg-saffron-400/10 ring-2 ring-saffron-400/40' : 'border-brand-900/12 hover:border-brand-800/30')}>
                      <input type="radio" name="ship" disabled={awaitingAttempt} className="sr-only" checked={active} onChange={() => setShippingId(s.id)} />
                      <span className="text-[11px] font-black leading-5 text-brand-950">{s.title}</span>
                      <span className="text-[9.5px] text-brand-800/60">{s.estimatedDays ?? 'زمان ارسال نامشخص'}</span>
                      <span className="mt-auto text-[11px] font-black text-saffron-700">{free || s.cost === 0 ? 'رایگان 🎉' : formatToman(s.cost)}</span>
                    </label>
                  )
                })}
              </div>
            )}
            {freeShip && siInfo && <p className="mt-2 text-[10px] font-bold text-emerald-700">🎉 چون سبدت بالای {formatToman(freeThreshold)} است، ارسال رایگان شد.</p>}
            {shippingProblem && (
              <p role="alert" className="mt-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] font-bold leading-5 text-rose-900">{shippingProblem}</p>
            )}
          </section>

          {/* ۳. کد تخفیف */}
          <section className="rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm sm:p-5">
            <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><TicketPercent size={17} className="text-saffron-600" /> ۳. کد تخفیف</h2>
            {appliedCode ? (
              <div className="mt-2 flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5">
                <span className="flex items-center gap-2 text-[11.5px] font-black text-emerald-800"><CheckCircle2 size={16} /> کد <code className="rounded bg-white px-2 py-0.5 font-mono">{appliedCode}</code> اعمال شد — {formatToman(discount)} تخفیف</span>
                <button onClick={() => { setAppliedCode(''); setCouponCode(''); setCouponInfo(null) }} disabled={awaitingAttempt} className="text-[10px] font-bold text-red-600 hover:underline disabled:cursor-not-allowed disabled:opacity-40">حذف کد</button>
              </div>
            ) : (
              <div className="mt-2 flex gap-2">
                <input value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} disabled={awaitingAttempt} placeholder="مثلاً YEHJA10" dir="ltr" aria-label="کد تخفیف"
                  className="h-11 min-w-0 flex-1 rounded-2xl border border-brand-900/15 bg-cream px-4 text-left font-mono text-[12px] font-bold uppercase outline-none focus:border-saffron-500 disabled:opacity-50" />
                <button onClick={applyCoupon} disabled={couponBusy || awaitingAttempt} className="h-11 shrink-0 rounded-2xl bg-brand-900 px-5 text-[11.5px] font-black text-saffron-300 hover:bg-brand-800 disabled:opacity-60">{couponBusy ? '…' : 'اعمال'}</button>
              </div>
            )}
          </section>

          {/* ۴. روش پرداخت */}
          <section className="rounded-3xl border border-brand-900/10 bg-white p-4 shadow-sm sm:p-5">
            <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><Banknote size={17} className="text-saffron-600" /> ۴. روش پرداخت</h2>
            <div className="mt-2 space-y-2">
              {/* تنها روش پرداختِ فعال: درب محل. پرداخت آنلاین و کیف پول تا اتصال و راست‌آزمایی واقعیِ درگاه غیرفعال‌اند. */}
              <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-saffron-500 bg-saffron-400/10 p-3 ring-2 ring-saffron-400/40 transition">
                <input type="radio" name="pay" className="accent-emerald-700" checked={payProvider === 'cod'} onChange={() => setPayProvider('cod')} />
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
              {(publicProviders ?? [
                { providerId: 'digipay', titleFa: 'دیجی‌پی', kind: 'installment', implemented: false, contractStatus: 'blocked', customerAvailable: false },
                { providerId: 'snappay', titleFa: 'اسنپ‌پی', kind: 'installment', implemented: false, contractStatus: 'blocked', customerAvailable: false },
                { providerId: 'torobpay', titleFa: 'ترب‌پی', kind: 'installment', implemented: false, contractStatus: 'blocked', customerAvailable: false },
                { providerId: 'zibal', titleFa: 'زیبال', kind: 'online_payment', implemented: false, contractStatus: 'blocked', customerAvailable: false },
                { providerId: 'zarinpal', titleFa: 'زرین‌پال', kind: 'online_payment', implemented: false, contractStatus: 'blocked', customerAvailable: false },
              ]).map((g) => {
                const emoji = g.providerId === 'digipay' ? '🔴' : g.providerId === 'snappay' ? '🟣' : g.providerId === 'torobpay' ? '🔵' : g.providerId === 'zarinpal' ? '🟡' : '🟢'
                const condCopy = g.kind === 'installment' && g.providerId !== 'digipay'
                  ? 'فعال‌سازی خرید اقساطی پس از تکمیل قرارداد و تنظیمات ارائه‌دهنده.'
                  : 'اتصال درگاه پرداخت پس از تکمیل تنظیمات فعال می‌شود.'
                if (g.customerAvailable) {
                  return (
                    <label key={g.providerId} className={payProvider === g.providerId ? 'flex cursor-pointer items-center gap-3 rounded-2xl border border-saffron-500 bg-saffron-400/10 p-3 ring-2 ring-saffron-400/40 transition' : 'flex cursor-pointer items-center gap-3 rounded-2xl border border-brand-900/12 bg-white p-3 transition hover:border-saffron-500/60'}>
                      <input type="radio" name="pay" className="accent-emerald-700" checked={payProvider === g.providerId} onChange={() => setPayProvider(g.providerId)} />
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-900 text-[15px]">{emoji}</span>
                      <span className="flex-1">
                        <span className="block text-[11.5px] font-black text-brand-950">{g.titleFa}</span>
                        <span className="text-[9.5px] text-brand-800/60">پرداخت امن از طریق درگاه {g.titleFa}؛ نتیجه پس از بازگشت از درگاه و تأیید سرور ثبت می‌شود.</span>
                      </span>
                    </label>
                  )
                }
                return (
                  <label key={g.providerId} className="flex cursor-not-allowed items-center gap-3 rounded-2xl border border-brand-900/12 p-3 opacity-60" aria-disabled="true">
                    <input type="radio" name="pay" className="accent-emerald-700" checked={false} disabled />
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-900 text-[15px]">{emoji}</span>
                    <span className="flex-1">
                      <span className="block text-[11.5px] font-black text-brand-950">{g.titleFa} <span className="mr-1 rounded-full bg-brand-100 px-2 py-0.5 text-[8.5px] font-black text-brand-800">فعلاً در دسترس نیست</span></span>
                      <span className="text-[9px] text-brand-800/55">{condCopy}</span>
                    </span>
                  </label>
                )
              })}
            </div>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} disabled={awaitingAttempt} rows={2} placeholder="یادداشت برای فروشگاه (اختیاری) — مثلاً ساعت تحویل…"
              className="mt-2 w-full rounded-2xl border border-brand-900/15 bg-cream p-3 text-[11px] leading-6 outline-none focus:border-saffron-500 disabled:opacity-50" />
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
            <div className="flex justify-between"><dt className="text-brand-800/70">ارسال{selectedMethod ? ` (${selectedMethod.title})` : ''}</dt><dd>{shippingCost === 0 ? 'رایگان' : formatToman(shippingCost)}</dd></div>
            {discount > 0 && <div className="flex justify-between text-emerald-700"><dt>تخفیف کد {appliedCode}</dt><dd>−{formatToman(discount)}</dd></div>}
            <div className="flex justify-between border-t border-brand-900/10 pt-2 text-[15px] font-black text-brand-950"><dt>جمع تقریبی</dt><dd>{formatToman(total)}</dd></div>
          </dl>
          <p className="mt-1.5 text-[9px] leading-4 text-brand-800/55">ارقام بالا صرفاً برآورد هستند؛ قیمت، موجودی، تخفیف، هزینهٔ ارسال و مبلغ نهایی در زمان ثبت، روی سرور محاسبه و قطعی می‌شود.</p>
          {idemUnavailable && (
            <div role="alert" className="mt-3 rounded-2xl border border-red-300 bg-red-50 p-3 text-[10.5px] leading-6 text-red-800">
              <p className="font-black">ثبت سفارش در این مرورگر در دسترس نیست</p>
              <p>{idemUnavailable}</p>
            </div>
          )}
          {storageStuck && (
            <div role="alert" className="mt-3 rounded-2xl border border-red-300 bg-red-50 p-3 text-[10px] leading-6 text-red-900">
              <p className="font-black">{stuckOrderCode ? `سفارش ${stuckOrderCode} ثبت شد، اما وضعیت محلی پاک نشد.` : 'وضعیت محلی تلاش قبلی پاک‌سازی نشد.'}</p>
              <p className="mt-0.5">ثبت سفارش بعدی در این تب مسدود است تا پاک‌سازی تأییدشده انجام شود. می‌توانید «تلاش دوباره برای پاک‌سازی» را بزنید؛ سپس سفارش تازه می‌توانید ثبت کنید.</p>
              <button onClick={retryClear} className="mt-1.5 rounded-xl border border-red-400 bg-white px-3 py-1.5 font-black text-red-800 hover:bg-red-100">تلاش دوباره برای پاک‌سازی</button>
            </div>
          )}
          {awaitingAttempt && !idemUnavailable && !storageStuck && (
            <div role="alert" className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-[10px] leading-6 text-amber-900">
              <p className="font-black">نتیجهٔ تلاش قبلی برای ثبت سفارش نامشخص است.</p>
              <p className="mt-0.5">فرم تا تعیین تکلیف تلاش قبلی <b>قفل</b> است. با «تلاش دوباره» همان کلید امن با همان محتوا فرستاده می‌شود و سفارش تکراری ساخته نمی‌شود — حتی بعد از تازه‌کردن صفحه. اگر تلاش قبلی با محتوای متفاوت ثبت شده باشد، پاسخ «تعارض محتوا» برمی‌گردد و هیچ سفارش جدیدی ساخته نمی‌شود؛ در این صورت پشتیبانی وضعیت را بررسی می‌کند.</p>
            </div>
          )}
          <button onClick={handlePlaceOrder} disabled={placing || !!idemUnavailable || !keyInfo || storageStuck || !siInfo || !!shippingProblem} className="mt-3 flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-brand-800 to-brand-950 py-4 text-sm font-black text-saffron-300 shadow-card transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70">
            <ShieldCheck size={19} /> {placing ? 'در حال ثبت سفارش…' : 'ثبت سفارش — پرداخت درب محل'}
          </button>
          <p className="mt-2 flex items-center justify-center gap-1 text-center text-[9px] text-brand-800/55"><AlertTriangle size={10} /> پرداخت درب محل؛ مبلغ هنگام تحویل گرفته می‌شود و سفارش تا آن زمان «در انتظار» می‌ماند.</p>
        </aside>
      </div>
    </div>
  )
}

const fieldCls = 'h-10 rounded-xl border border-brand-900/15 bg-white px-3 text-[11px] outline-none focus:border-saffron-500 w-full'
