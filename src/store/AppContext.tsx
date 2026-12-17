import React, {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
} from 'react'
import type {
  Address, AuditLog, CartLine, Category, Coupon, GatewaySetting, Order, OrderStatus, Product,
  Review, SiteContent, Ticket, Txn, User, WalletTx,
} from '../types'
import {
  CATEGORIES, COUPONS, GATEWAYS, ORDERS, PRODUCTS, REVIEWS, TICKETS, TXNS, USERS, WALLET_TXS,
} from '../data/seed'
import { orderCode, uid } from '../lib/format'
import { supabase, OWNER_PHONE } from '../lib/supabase'
import { profileApi, emailApi } from '../lib/adminApi'
import { fetchRemoteCatalog, pushRemoteOrder } from '../lib/supabaseCatalog'

export interface Toast { id: string; text: string; kind: 'ok' | 'warn' }
export interface GitCommit { id: string; at: number; message: string; author: string }

interface SiteState {
  users: User[]
  products: Product[]
  categories: Category[]
  coupons: Coupon[]
  orders: Order[]
  walletTxs: WalletTx[]
  reviews: Review[]
  tickets: Ticket[]
  txns: Txn[]
  gateways: GatewaySetting[]
  content: SiteContent
  favorites: Record<string, string[]>
  auditLog: AuditLog[]
  gitCommits: GitCommit[]
  autoCommit: boolean
}

const STORAGE_KEY = 'yehja-state-v3' // v3: حذف داده‌های نمایشی (favorites/auditLog/gitCommits) از بیلد تولید

const defaultContent: SiteContent = {
  heroTitle: 'همه‌چیز، یه جا',
  heroSubtitle: 'با ارسال مطمئن به سراسر کشور، ضمانت اصالت و پرداخت اقساطی بدون ضامن',
  heroCta: 'شروع خرید',
  bannerTop: '✨ به فروشگاه «یه جا» خوش آمدید | ارسال به سراسر کشور (۵ تا ۷ روز کاری) | پرداخت ۴ قسطه بدون ضامن',
  aboutText: 'یه جا، فروشگاه اینترنتی «همه‌چیز فروشی» است؛ با تمرکز بر کیفیت، قیمت منصفانه و پشتیبانی واقعی. کالکشن فعال: ساعت هوشمند و کیف، کوله، ساک و چمدان به‌صورت تک و عمده (پخش بازار کیف).',
  contactPhone: '09924965205',
  contactEmail: 'support@yehja.ir',
  contactAddress: 'یزد، بلوار نواب، کوچه حضرت امیر، بن‌بست ۱۶',
  socials: { instagram: '@yehja.ir', telegram: 't.me/yehja_ir', linkedin: 'yehja-ir' },
  seoTitle: 'یه جا | همه‌چیز، یه جا — ساعت هوشمند و کیف و کوله',
  seoDesc: 'خرید آنلاین ساعت هوشمند و کیف و کوله با ارسال مطمئن به سراسر کشور (۵ تا ۷ روز کاری)، ضمانت اصالت و پرداخت اقساطی ۴ مرحله‌ای بدون ضامن.',
  freeShippingMin: 0,
}

const seedGitCommits: GitCommit[] = import.meta.env.DEV ? [
  { id: 'gc-1', at: Date.now() - 14 * 864e5, message: 'feat: راه‌اندازی فروشگاه یه جا', author: 'yehja-bot' },
  { id: 'gc-2', at: Date.now() - 13 * 864e5, message: 'feat: افزودن نمایشگر سه‌بعدی محصول', author: 'yehja-bot' },
  { id: 'gc-3', at: Date.now() - 12 * 864e5, message: 'feat: پنل مدیریت، کیف پول و درگاه‌های پرداخت', author: 'yehja-bot' },
] : []

function seedState(): SiteState {
  return {
    users: structuredClone(USERS),
    products: structuredClone(PRODUCTS),
    categories: structuredClone(CATEGORIES),
    coupons: structuredClone(COUPONS),
    orders: structuredClone(ORDERS),
    walletTxs: structuredClone(WALLET_TXS),
    reviews: structuredClone(REVIEWS),
    tickets: structuredClone(TICKETS),
    txns: structuredClone(TXNS),
    gateways: structuredClone(GATEWAYS),
    content: structuredClone(defaultContent),
    favorites: import.meta.env.DEV ? { 'u-demo': ['p-watch'] } : {},
    auditLog: import.meta.env.DEV
      ? [{ id: uid('al'), at: Date.now() - 2 * 864e5, actor: 'admin@yehja.ir', action: 'ورود به پنل مدیریت' }]
      : [],
    gitCommits: seedGitCommits,
    autoCommit: import.meta.env.DEV,
  }
}

function loadState(): SiteState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as SiteState
      // مهاجرت: محصولات/دسته‌بندی‌های جدید «بازار کیف» را بدون دست‌زدن به ویرایش‌های کاربر اضافه کن
      const haveIds = new Set(parsed.products.map((p) => p.id))
      const missingProducts = PRODUCTS.filter((p) => !haveIds.has(p.id))
      if (missingProducts.length) parsed.products = [...parsed.products, ...missingProducts]
      const haveSlugs = new Set(parsed.categories.map((c) => c.slug))
      const missingCategories = CATEGORIES.filter((c) => !haveSlugs.has(c.slug))
      if (missingCategories.length) parsed.categories = [...parsed.categories, ...missingCategories]
      return parsed
    }
  } catch { /* ignore */ }
  return seedState()
}

export interface PlaceOrderInput {
  addressLine: string
  shippingMethodId: string
  shippingMethodName: string
  shippingCost: number
  discount: number
  couponCode: string
  gatewayId: string // 'wallet' یا id یکی از درگاه‌ها
  gatewayName: string
  installment: boolean
}

interface AppContextValue extends SiteState {
  cart: CartLine[]
  currentUser: User | null
  cartOpen: boolean
  toasts: Toast[]
  isAdmin: boolean
  openCart: () => void
  closeCart: () => void
  toast: (text: string, kind?: Toast['kind']) => void
  login: (identifier: string, password: string) => { ok: boolean; error?: string }
  register: (name: string, email: string, mobile: string, password: string) => { ok: boolean; error?: string }
  logout: () => void
  addToCart: (productId: string, qty?: number) => void
  removeFromCart: (productId: string) => void
  setQty: (productId: string, qty: number) => void
  clearCart: () => void
  toggleFavorite: (productId: string) => void
  validateCoupon: (code: string, subtotal: number) => { ok: boolean; error?: string; discount: number }
  completeOrder: (input: PlaceOrderInput) => { ok: boolean; order?: Order; error?: string }
  walletCharge: (userId: string, amount: number, title: string) => void
  // ادمین
  saveCategory: (c: Category) => void
  deleteCategory: (id: string) => void
  saveProduct: (p: Product) => void
  deleteProduct: (id: string) => void
  updateOrder: (id: string, patch: Partial<Order>) => void
  refundOrder: (id: string) => void
  saveCoupon: (c: Coupon) => void
  deleteCoupon: (id: string) => void
  toggleBlockUser: (id: string) => void
  adjustWallet: (id: string, amount: number, title: string) => void
  setReviewStatus: (id: string, status: Review['status']) => void
  deleteReview: (id: string) => void
  addReview: (r: Review) => void
  createTicket: (subject: string, body: string) => void
  replyTicket: (id: string, from: 'user' | 'admin', body: string) => void
  closeTicket: (id: string) => void
  updateGateway: (id: string, patch: Partial<GatewaySetting>) => void
  updateContent: (patch: Partial<SiteContent>) => void
  saveAddresses: (userId: string, addresses: Address[]) => void
  updateProfile: (userId: string, patch: Partial<User>) => void
  loginOtpSend: (phone: string) => Promise<{ ok: boolean; error?: string }>
  loginOtpVerify: (phone: string, token: string) => Promise<{ ok: boolean; error?: string }>
  loginPassword: (phone: string, password: string) => Promise<{ ok: boolean; error?: string }>
  commitNow: (message: string) => void
  toggleAutoCommit: () => void
  resetDemo: () => void
  log: (action: string) => void
}

const Ctx = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<SiteState>(loadState)
  const [cart, setCart] = useState<CartLine[]>(() => {
    try { return JSON.parse(localStorage.getItem('yehja-cart') || '[]') } catch { return [] }
  })
  const [sessionId, setSessionId] = useState<string | null>(() => localStorage.getItem('yehja-session'))
  const [cartOpen, setCartOpen] = useState(false)
  const [toasts, setToasts] = useState<Toast[]>([])
  const toastId = useRef(0)

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)) } catch { /* quota */ }
  }, [state])
  useEffect(() => {
    try { localStorage.setItem('yehja-cart', JSON.stringify(cart)) } catch { /* ignore */ }
  }, [cart])
  useEffect(() => {
    if (sessionId) localStorage.setItem('yehja-session', sessionId)
    else localStorage.removeItem('yehja-session')
  }, [sessionId])

  // همگام‌سازی کاتالوگ با Supabase (در نبود آن، داده‌های داخل بستهٔ سایت استفاده می‌شود)
  useEffect(() => {
    let alive = true
    fetchRemoteCatalog()
      .then(({ products, categories }) => {
        if (!alive) return
        setState((s) => ({ ...s, products, categories }))
      })
      .catch((e) => console.warn('[yehja] remote catalog unavailable, using bundled data:', (e as Error)?.message ?? e))
    return () => { alive = false }
  }, [])

  const toast = useCallback((text: string, kind: Toast['kind'] = 'ok') => {
    const id = `t-${++toastId.current}`
    setToasts((ts) => [...ts, { id, text, kind }])
    window.setTimeout(() => setToasts((ts) => ts.filter((t) => t.id !== id)), 4200)
  }, [])

  // ادغام پروفایل سروری (yehja_users از طریق admin-api) در وضعیت محلی — منبع حقیقت برای هویت/نقش کاربر OTP
  const syncRemoteProfile = useCallback(async () => {
    try {
      const { data } = await supabase.auth.getSession()
      if (!data.session) return
      const authUid = data.session.user.id
      const { profile } = await profileApi.get()
      const remoteRole: User['role'] =
        profile.role === 'owner' ? 'owner' : profile.role === 'admin' ? 'admin' : profile.role === 'seller' ? 'seller' : 'customer'
      const localMobile = profile.phone ?? ''
      setState((s) => {
        const idx = s.users.findIndex((u) => u.id === authUid || (!!localMobile && u.mobile === localMobile))
        if (idx === -1) {
          // اولین بازدید روی این مرورگر: کاربر محلی را از پروفایل سروری بساز
          const u: User = {
            id: authUid, role: remoteRole,
            name: profile.name || `کاربر ${localMobile.slice(-4) || ''}`.trim(),
            firstName: profile.first_name, lastName: profile.last_name,
            email: profile.email || `${localMobile || authUid.slice(0, 8)}@otp.yehja.ir`,
            mobile: localMobile, password: '', wallet: 0, blocked: profile.is_blocked,
            createdAt: Date.now(), addresses: [],
            province: profile.province, city: profile.city, address: profile.address, postalCode: profile.postal_code,
          }
          return { ...s, users: [...s.users, u] }
        }
        return {
          ...s,
          users: s.users.map((u, i) => (i !== idx ? u : {
            ...u,
            name: profile.name || u.name,
            firstName: profile.first_name, lastName: profile.last_name,
            email: profile.email || u.email,
            mobile: profile.phone ?? u.mobile,
            role: remoteRole,
            blocked: profile.is_blocked,
            province: profile.province, city: profile.city,
            address: profile.address, postalCode: profile.postal_code,
          })),
        }
      })
      if (profile.is_blocked) {
        await supabase.auth.signOut().catch(() => undefined)
        setSessionId(null)
        toast('حساب شما مسدود شده است.', 'warn')
      }
    } catch { /* آفلاین یا توکن نامعتبر — پروفایل محلی بماند */ }
  }, [toast])

  // نشست پیامکی: اگر توکن Supabase دیگر معتبر نیست یا کاربر از همه‌جا signOut شد، نشست محلی هم پاک شود
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) { void syncRemoteProfile(); return }
      const sid = localStorage.getItem('yehja-session')
      if (!sid) return
      try {
        const raw = localStorage.getItem(STORAGE_KEY)
        const st = raw ? (JSON.parse(raw) as { users?: { id: string; email?: string }[] }) : null
        const u = st?.users?.find((x) => x.id === sid)
        if (u && (u.email ?? '').endsWith('@otp.yehja.ir')) setSessionId(null)
      } catch { /* ignore */ }
    }).catch(() => undefined)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event !== 'SIGNED_OUT') return
      const sid = localStorage.getItem('yehja-session')
      try {
        const raw = localStorage.getItem(STORAGE_KEY)
        const st = raw ? (JSON.parse(raw) as { users?: { id: string; email?: string }[] }) : null
        const u = st?.users?.find((x) => x.id === sid)
        if (u && (u.email ?? '').endsWith('@otp.yehja.ir')) setSessionId(null)
      } catch { /* ignore */ }
    })
    return () => sub.subscription.unsubscribe()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === sessionId) ?? null,
    [state.users, sessionId],
  )
  const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'owner'

  const log = useCallback((action: string) => {
    setState((s) => ({
      ...s,
      auditLog: [{ id: uid('al'), at: Date.now(), actor: currentUser?.email ?? 'guest', action }, ...s.auditLog].slice(0, 200),
    }))
  }, [currentUser?.email])

  const maybeAutoCommit = useCallback((s: SiteState, message: string): SiteState => {
    if (!s.autoCommit) return s
    return {
      ...s,
      gitCommits: [{ id: uid('gc'), at: Date.now(), message, author: 'yehja-bot' }, ...s.gitCommits].slice(0, 100),
    }
  }, [])

  const login: AppContextValue['login'] = (identifier, password) => {
    const id = identifier.trim()
    const u = state.users.find((x) => x.email === id || x.mobile === id)
    if (!u) return { ok: false, error: 'کاربری با این ایمیل/موبایل پیدا نشد.' }
    if (u.blocked) return { ok: false, error: 'این حساب مسدود شده است. با پشتیبانی تماس بگیرید.' }
    if (u.password !== password) return { ok: false, error: 'رمز عبور اشتباه است.' }
    setSessionId(u.id)
    toast(`خوش آمدید، ${u.name}`)
    return { ok: true }
  }

  const register: AppContextValue['register'] = (name, email, mobile, password) => {
    if (state.users.some((u) => u.email === email.trim())) return { ok: false, error: 'این ایمیل قبلاً ثبت شده است.' }
    if (state.users.some((u) => u.mobile === mobile.trim())) return { ok: false, error: 'این شماره موبایل قبلاً ثبت شده است.' }
    const u: User = {
      id: uid('u'), role: 'customer', name: name.trim(), email: email.trim(), mobile: mobile.trim(),
      password, wallet: 0, blocked: false, createdAt: Date.now(), addresses: [],
    }
    setState((s) => maybeAutoCommit({ ...s, users: [...s.users, u] }, `feat: ثبت‌نام کاربر ${u.name}`))
    setSessionId(u.id)
    toast('حساب شما ساخته شد. خوش آمدید!')
    return { ok: true }
  }

  const loginOtpSend: AppContextValue['loginOtpSend'] = async (phone) => {
    const digits = phone.trim().replace(/\D/g, '')
    if (!/^09\d{9}$/.test(digits)) return { ok: false, error: 'شمارهٔ موبایل معتبر وارد کنید (مثل ۰۹۱۲۱۲۳۴۵۶۷).' }
    const { error } = await supabase.auth.signInWithOtp({ phone: '+98' + digits.slice(1), options: { shouldCreateUser: true } })
    if (error) return { ok: false, error: error.message }
    toast('کد یک‌بارمصرف ارسال شد؛ چند لحظه صبر کنید.')
    return { ok: true }
  }

  const loginOtpVerify: AppContextValue['loginOtpVerify'] = async (phone, token) => {
    const digits = phone.trim().replace(/\D/g, '')
    if (!/^09\d{9}$/.test(digits)) return { ok: false, error: 'شمارهٔ موبایل معتبر نیست.' }
    if (!/^\d{4,8}$/.test(token.trim())) return { ok: false, error: 'کد را کامل وارد کنید.' }
    const { data, error } = await supabase.auth.verifyOtp({ phone: '+98' + digits.slice(1), token: token.trim(), type: 'sms' })
    if (error) return { ok: false, error: 'کد نادرست یا منقضی است. دوباره تلاش کنید.' }
    const existing = state.users.find((u) => u.mobile === digits)
    if (existing) {
      if (existing.blocked) return { ok: false, error: 'این حساب مسدود شده است.' }
      setSessionId(existing.id)
      toast(`خوش آمدید، ${existing.name}`)
      void syncRemoteProfile()
      void emailApi.welcome().catch(() => undefined)
      return { ok: true }
    }
    const u: User = {
      id: data.session?.user.id ?? uid('u'), role: digits === OWNER_PHONE ? 'admin' : 'customer',
      name: `کاربر ${digits.slice(-4)}`, email: `${digits}@otp.yehja.ir`, mobile: digits,
      password: '', wallet: 0, blocked: false, createdAt: Date.now(), addresses: [],
    }
    setState((s) => ({ ...s, users: [...s.users, u] }))
    setSessionId(u.id)
    toast('ورود با موفقیت انجام شد.')
    void syncRemoteProfile()
    void emailApi.welcome().catch(() => undefined)
    return { ok: true }
  }

  const loginPassword: AppContextValue['loginPassword'] = async (phone, password) => {
    const digits = phone.trim().replace(/\D/g, '')
    if (!/^09\d{9}$/.test(digits)) return { ok: false, error: 'شمارهٔ موبایل معتبر وارد کنید.' }
    if (password.length < 6) return { ok: false, error: 'رمز عبور حداقل ۶ کاراکتر است.' }
    const { data, error } = await supabase.auth.signInWithPassword({ phone: '+98' + digits.slice(1), password })
    if (error) return { ok: false, error: 'شماره یا رمز اشتباه است. اگر هنوز رمزی نساخته‌اید، یک‌بار با کد پیامک وارد شوید و از پروفایل رمز بسازید.' }
    const authUid = data.session?.user.id ?? ''
    const existing = state.users.find((u) => u.id === authUid || u.mobile === digits)
    if (existing) {
      if (existing.blocked) { await supabase.auth.signOut().catch(() => undefined); return { ok: false, error: 'این حساب مسدود شده است.' } }
      setSessionId(existing.id)
      toast(`خوش آمدید، ${existing.name}`)
    } else {
      setSessionId(authUid)
      toast('خوش آمدید!')
    }
    void syncRemoteProfile()
    void emailApi.welcome().catch(() => undefined)
    return { ok: true }
  }

  const logout = () => { supabase.auth.signOut().catch(() => undefined); setSessionId(null); toast('از حساب خارج شدید.') }

  const addToCart = (productId: string, qty = 1) => {
    setCart((c) => {
      const line = c.find((l) => l.productId === productId)
      if (line) return c.map((l) => (l.productId === productId ? { ...l, qty: Math.min(l.qty + qty, 99) } : l))
      return [...c, { productId, qty }]
    })
    setCartOpen(true)
  }
  const removeFromCart = (productId: string) => setCart((c) => c.filter((l) => l.productId !== productId))
  const setQty = (productId: string, qty: number) =>
    setCart((c) => (qty <= 0 ? c.filter((l) => l.productId !== productId) : c.map((l) => (l.productId === productId ? { ...l, qty } : l))))
  const clearCart = () => setCart([])

  const toggleFavorite = (productId: string) => {
    if (!currentUser) { toast('برای افزودن به علاقه‌مندی‌ها وارد شوید.', 'warn'); return }
    setState((s) => {
      const list = s.favorites[currentUser.id] ?? []
      const next = list.includes(productId) ? list.filter((x) => x !== productId) : [...list, productId]
      return { ...s, favorites: { ...s.favorites, [currentUser.id]: next } }
    })
  }

  const validateCoupon: AppContextValue['validateCoupon'] = (code, subtotal) => {
    if (!import.meta.env.DEV) return { ok: false, error: 'کدهای تخفیف فعلاً فعال نیستند.', discount: 0 }
    const c = state.coupons.find((x) => x.code.toUpperCase() === code.trim().toUpperCase())
    if (!c) return { ok: false, error: 'کد تخفیف نامعتبر است.', discount: 0 }
    if (!c.active) return { ok: false, error: 'این کد تخفیف غیرفعال شده است.', discount: 0 }
    if (c.used >= c.maxUses) return { ok: false, error: 'ظرفیت این کد تخفیف تکمیل شده است.', discount: 0 }
    if (subtotal < c.min) return { ok: false, error: `حداقل خرید برای این کد ${c.min.toLocaleString('fa-IR')} تومان است.`, discount: 0 }
    const discount = c.type === 'percent' ? Math.round((subtotal * c.value) / 100) : c.value
    return { ok: true, discount: Math.min(discount, subtotal) }
  }

  const completeOrder: AppContextValue['completeOrder'] = (input) => {
    const u = currentUser
    if (!u) return { ok: false, error: 'برای ثبت سفارش وارد حساب شوید.' }
    const lines = cart.map((l) => ({ line: l, product: state.products.find((p) => p.id === l.productId)! })).filter((x) => x.product)
    if (lines.length === 0) return { ok: false, error: 'سبد خرید خالی است.' }
    for (const { product, line } of lines) {
      if (product.stock < line.qty) return { ok: false, error: `موجودی «${product.title}» کافی نیست.` }
    }
    const subtotal = lines.reduce((sum, { product, line }) => sum + (product.salePrice ?? product.price) * line.qty, 0)
    const total = Math.max(0, subtotal + input.shippingCost - input.discount)
    if (input.gatewayId === 'wallet' && u.wallet < total) {
      return { ok: false, error: 'موجودی کیف پول کافی نیست.' }
    }
    const orderId = uid('o')
    const code = orderCode()
    const order: Order = {
      id: orderId, code, userId: u.id,
      items: lines.map(({ product, line }) => ({ productId: product.id, title: product.title, qty: line.qty, unitPrice: product.salePrice ?? product.price })),
      subtotal, shippingCost: input.shippingCost, shippingMethod: input.shippingMethodName,
      discount: input.discount, total, paymentMethod: input.gatewayName, installment: input.installment,
      addressLine: input.addressLine, status: 'pending', trackingCode: '', note: '', createdAt: Date.now(),
    }
    const refId = input.gatewayId === 'wallet' ? 'WALLET-' + Date.now().toString().slice(-8) : `${input.gatewayId.slice(3).toUpperCase()}-${Math.floor(1e8 + Math.random() * 9e8)}`
    void pushRemoteOrder({
      id: order.id, code, userId: u.id, customerName: u.name, customerPhone: u.mobile,
      total, paymentProvider: input.gatewayName,
      payload: {
        items: order.items, subtotal, shippingCost: input.shippingCost, shippingMethod: input.shippingMethodName,
        discount: input.discount, couponCode: input.couponCode, installment: input.installment,
        addressLine: input.addressLine, trackingCode: order.trackingCode, note: order.note, createdAt: order.createdAt,
        note_local: 'وضعیت در دیتابیس: pending (گیت‌وی پرداخت واقعی هنوز وصل نشده است)',
      },
    }).then((ok) => { if (ok) void emailApi.orderReceived(order.id).catch(() => undefined) })
    setState((s) => {
      const products = s.products.map((p) => {
        const line = cart.find((l) => l.productId === p.id)
        return line ? { ...p, stock: Math.max(0, p.stock - line.qty), sales: p.sales + line.qty } : p
      })
      const users = s.users.map((x) =>
        input.gatewayId === 'wallet' && x.id === u.id ? { ...x, wallet: x.wallet - total } : x,
      )
      const coupons = s.coupons.map((c) =>
        input.couponCode && c.code.toUpperCase() === input.couponCode.toUpperCase() ? { ...c, used: c.used + 1 } : c,
      )
      const walletTxs: WalletTx[] = input.gatewayId === 'wallet'
        ? [{ id: uid('wt'), userId: u.id, type: 'purchase' as const, amount: -total, title: `خرید سفارش ${code}`, createdAt: Date.now() }, ...s.walletTxs]
        : s.walletTxs
      const txns: Txn[] = import.meta.env.DEV ? [{
        id: uid('t'), orderId, orderCode: code, gateway: input.gatewayName, amount: total, refId,
        status: 'success' as const, createdAt: Date.now(),
      }, ...s.txns] : s.txns
      return maybeAutoCommit({
        ...s, products, users, coupons, orders: [order, ...s.orders], walletTxs, txns,
        auditLog: [{ id: uid('al'), at: Date.now(), actor: u.email, action: `ثبت سفارش ${code} (${input.gatewayName})` }, ...s.auditLog],
      }, `feat: سفارش ${code}`)
    })
    setCart([])
    return { ok: true, order }
  }

  const walletCharge: AppContextValue['walletCharge'] = (userId, amount, title) => {
    if (amount <= 0) return
    setState((s) => maybeAutoCommit({
      ...s,
      users: s.users.map((u) => (u.id === userId ? { ...u, wallet: u.wallet + amount } : u)),
      walletTxs: [{ id: uid('wt'), userId, type: 'charge' as const, amount, title, createdAt: Date.now() }, ...s.walletTxs],
    }, `feat: شارژ کیف پول`))
    toast('کیف پول با موفقیت شارژ شد.')
  }

  const saveCategory: AppContextValue['saveCategory'] = (c) => {
    setState((s) => {
      const exists = s.categories.some((x) => x.id === c.id)
      const categories = exists ? s.categories.map((x) => (x.id === c.id ? c : x)) : [...s.categories, c]
      return maybeAutoCommit({ ...s, categories }, exists ? `feat: ویرایش دسته ${c.name}` : `feat: افزودن دسته ${c.name}`)
    })
    toast('دسته‌بندی ذخیره شد.')
  }

  const deleteCategory: AppContextValue['deleteCategory'] = (id) => {
    setState((s) => {
      const cat = s.categories.find((c) => c.id === id)
      if (cat && s.products.some((p) => p.categorySlug === cat.slug)) {
        toast('این دسته محصول دارد و حذف نمی‌شود.', 'warn')
        return s
      }
      return maybeAutoCommit({ ...s, categories: s.categories.filter((c) => c.id !== id) }, 'chore: حذف دسته')
    })
  }

  const saveProduct: AppContextValue['saveProduct'] = (p) => {
    setState((s) => {
      const exists = s.products.some((x) => x.id === p.id)
      const products = exists ? s.products.map((x) => (x.id === p.id ? p : x)) : [{ ...p, createdAt: Date.now() }, ...s.products]
      return maybeAutoCommit(
        { ...s, products, auditLog: [{ id: uid('al'), at: Date.now(), actor: currentUser?.email ?? 'admin', action: exists ? `ویرایش محصول ${p.title}` : `افزودن محصول ${p.title}` }, ...s.auditLog] },
        exists ? `feat: ویرایش محصول ${p.title}` : `feat: افزودن محصول ${p.title}`,
      )
    })
    toast('محصول ذخیره شد.')
  }

  const deleteProduct: AppContextValue['deleteProduct'] = (id) => {
    setState((s) => maybeAutoCommit({
      ...s,
      products: s.products.filter((p) => p.id !== id),
      auditLog: [{ id: uid('al'), at: Date.now(), actor: currentUser?.email ?? 'admin', action: 'حذف محصول' }, ...s.auditLog],
    }, 'chore: حذف محصول'))
    toast('محصول حذف شد.')
  }

  const updateOrder: AppContextValue['updateOrder'] = (id, patch) => {
    setState((s) => {
      const orders = s.orders.map((o) => (o.id === id ? { ...o, ...patch } : o))
      const target = s.orders.find((o) => o.id === id)
      return maybeAutoCommit(
        {
          ...s, orders,
          auditLog: [{ id: uid('al'), at: Date.now(), actor: currentUser?.email ?? 'admin', action: `تغییر وضعیت سفارش ${target?.code ?? ''}` }, ...s.auditLog],
        },
        `feat: به‌روزرسانی سفارش ${target?.code ?? id}`,
      )
    })
    toast('سفارش به‌روزرسانی شد.')
  }

  const refundOrder: AppContextValue['refundOrder'] = (id) => {
    setState((s) => {
      const order = s.orders.find((o) => o.id === id)
      if (!order || order.status === 'refunded') return s
      const orders = s.orders.map((o) => (o.id === id ? { ...o, status: 'refunded' as OrderStatus } : o))
      const users = s.users.map((u) => (u.id === order.userId ? { ...u, wallet: u.wallet + order.total } : u))
      const walletTxs: WalletTx[] = [{ id: uid('wt'), userId: order.userId, type: 'refund' as const, amount: order.total, title: `استرداد وجه سفارش ${order.code}`, createdAt: Date.now() }, ...s.walletTxs]
      const txns: Txn[] = s.txns.map((t) => (t.orderId === id ? { ...t, status: 'refunded' as const } : t))
      return maybeAutoCommit(
        { ...s, orders, users, walletTxs, txns, auditLog: [{ id: uid('al'), at: Date.now(), actor: currentUser?.email ?? 'admin', action: `استرداد وجه سفارش ${order.code}` }, ...s.auditLog] },
        `feat: استرداد سفارش ${order.code}`,
      )
    })
    toast('مبلغ سفارش به کیف پول مشتری برگردانده شد.')
  }

  const saveCoupon: AppContextValue['saveCoupon'] = (c) => {
    setState((s) => {
      const exists = s.coupons.some((x) => x.id === c.id)
      const coupons = exists ? s.coupons.map((x) => (x.id === c.id ? c : x)) : [c, ...s.coupons]
      return maybeAutoCommit({ ...s, coupons }, exists ? `feat: ویرایش کوپن ${c.code}` : `feat: افزودن کوپن ${c.code}`)
    })
    toast('کوپن ذخیره شد.')
  }

  const deleteCoupon: AppContextValue['deleteCoupon'] = (id) => {
    setState((s) => maybeAutoCommit({ ...s, coupons: s.coupons.filter((c) => c.id !== id) }, 'chore: حذف کوپن'))
    toast('کوپن حذف شد.')
  }

  const toggleBlockUser: AppContextValue['toggleBlockUser'] = (id) => {
    setState((s) => maybeAutoCommit({
      ...s, users: s.users.map((u) => (u.id === id ? { ...u, blocked: !u.blocked } : u)),
    }, 'feat: تغییر وضعیت مسدودی کاربر'))
    toast('وضعیت کاربر تغییر کرد.')
  }

  const adjustWallet: AppContextValue['adjustWallet'] = (id, amount, title) => {
    setState((s) => maybeAutoCommit({
      ...s,
      users: s.users.map((u) => (u.id === id ? { ...u, wallet: Math.max(0, u.wallet + amount) } : u)),
      walletTxs: [{ id: uid('wt'), userId: id, type: 'adjust' as const, amount, title: title || 'اصلاح دستی کیف پول (مدیریت)', createdAt: Date.now() }, ...s.walletTxs],
    }, 'feat: اصلاح کیف پول مشتری'))
    toast('کیف پول اصلاح شد.')
  }

  const setReviewStatus: AppContextValue['setReviewStatus'] = (id, status) => {
    setState((s) => maybeAutoCommit({ ...s, reviews: s.reviews.map((r) => (r.id === id ? { ...r, status } : r)) }, 'feat: تغییر وضعیت دیدگاه'))
    toast('دیدگاه به‌روزرسانی شد.')
  }

  const deleteReview: AppContextValue['deleteReview'] = (id) => {
    setState((s) => maybeAutoCommit({ ...s, reviews: s.reviews.filter((r) => r.id !== id) }, 'chore: حذف دیدگاه'))
    toast('دیدگاه حذف شد.')
  }

  const addReview: AppContextValue['addReview'] = (r) => {
    setState((s) => ({ ...s, reviews: [r, ...s.reviews] }))
  }

  const createTicket: AppContextValue['createTicket'] = (subject, body) => {
    if (!currentUser) { toast('وارد حساب شوید.', 'warn'); return }
    setState((s) => ({
      ...s,
      tickets: [{
        id: uid('tk'), userId: currentUser.id, userName: currentUser.name, subject, body,
        status: 'open' as const, createdAt: Date.now(), replies: [],
      }, ...s.tickets],
    }))
    toast('تیکت شما ثبت شد؛ به‌زودی پاسخ می‌دهیم.')
  }

  const replyTicket: AppContextValue['replyTicket'] = (id, from, body) => {
    setState((s) => maybeAutoCommit({
      ...s,
      tickets: s.tickets.map((t) => (t.id === id ? { ...t, status: from === 'admin' ? 'answered' : 'open', replies: [...t.replies, { from, body, at: Date.now() }] } : t)),
    }, 'feat: پاسخ تیکت'))
  }

  const closeTicket: AppContextValue['closeTicket'] = (id) => {
    setState((s) => ({ ...s, tickets: s.tickets.map((t) => (t.id === id ? { ...t, status: 'closed' as const } : t)) }))
    toast('تیکت بسته شد.')
  }

  const updateGateway: AppContextValue['updateGateway'] = (id, patch) => {
    setState((s) => maybeAutoCommit({ ...s, gateways: s.gateways.map((g) => (g.id === id ? { ...g, ...patch } : g)) }, 'feat: تنظیمات درگاه پرداخت'))
    toast('تنظیمات درگاه ذخیره شد.')
  }

  const updateContent: AppContextValue['updateContent'] = (patch) => {
    setState((s) => maybeAutoCommit({ ...s, content: { ...s.content, ...patch } }, 'feat: بروزرسانی محتوای سایت'))
    toast('محتوا ذخیره شد.')
  }

  const saveAddresses: AppContextValue['saveAddresses'] = (userId, addresses) => {
    setState((s) => ({ ...s, users: s.users.map((u) => (u.id === userId ? { ...u, addresses } : u)) }))
    toast('نشانی‌ها ذخیره شد.')
  }

  const updateProfile: AppContextValue['updateProfile'] = (userId, patch) => {
    setState((s) => ({ ...s, users: s.users.map((u) => (u.id === userId ? { ...u, ...patch } : u)) }))
    void (async () => {
      try {
        const { data } = await supabase.auth.getSession()
        if (!data.session) { toast('پروفایل ذخیره شد.'); return }
        const remote: import('../lib/adminApi').RemoteProfilePatch = {}
        if (patch.firstName !== undefined) remote.first_name = patch.firstName
        if (patch.lastName !== undefined) remote.last_name = patch.lastName
        if (patch.email !== undefined) remote.email = patch.email
        if (patch.province !== undefined) remote.province = patch.province
        if (patch.city !== undefined) remote.city = patch.city
        if (patch.address !== undefined) remote.address = patch.address
        if (patch.postalCode !== undefined) remote.postal_code = patch.postalCode
        if (Object.keys(remote).length > 0) {
          const { profile } = await profileApi.update(remote)
          setState((s) => ({ ...s, users: s.users.map((u) => (u.id === userId ? { ...u, name: profile.name || u.name } : u)) }))
          // اگر ایمیل تازه اضافه شد و هنوز خوشامدگویی نرفته، همین‌جا ارسال می‌شود (دیداپ در خود بک‌اند)
          if (patch.email) void emailApi.welcome().catch(() => undefined)
        }
        toast('پروفایل ذخیره شد.')
      } catch (e) {
        toast('ذخیره روی سرور انجام نشد: ' + ((e as Error)?.message ?? 'خطای نامشخص') , 'warn')
      }
    })()
  }

  const commitNow: AppContextValue['commitNow'] = (message) => {
    const msg = message.trim() || `chore: ذخیره‌ی تغییرات ${new Date().toLocaleString('fa-IR')}`
    setState((s) => ({ ...s, gitCommits: [{ id: uid('gc'), at: Date.now(), message: msg, author: 'yehja-bot' }, ...s.gitCommits] }))
    toast('کامیت ثبت شد (و در حالت اتصال گیت‌هاب، پوش هم انجام می‌شود).')
  }

  const toggleAutoCommit = () => setState((s) => ({ ...s, autoCommit: !s.autoCommit }))

  const resetDemo = () => {
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem('yehja-cart')
    localStorage.removeItem('yehja-session')
    window.location.reload()
  }

  const value: AppContextValue = {
    ...state,
    cart, currentUser, cartOpen, toasts, isAdmin,
    openCart: () => setCartOpen(true),
    closeCart: () => setCartOpen(false),
    toast, login, register, logout, loginOtpSend, loginOtpVerify, loginPassword,
    addToCart, removeFromCart, setQty, clearCart, toggleFavorite,
    validateCoupon, completeOrder, walletCharge,
    saveProduct, deleteProduct, updateOrder, refundOrder, saveCoupon, deleteCoupon,
    toggleBlockUser, adjustWallet, setReviewStatus, deleteReview,
    createTicket, replyTicket, closeTicket,
    updateGateway, updateContent, saveAddresses, updateProfile,
    commitNow, toggleAutoCommit, resetDemo, log, addReview, saveCategory, deleteCategory,
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useApp(): AppContextValue {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}

