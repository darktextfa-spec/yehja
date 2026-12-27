import React, {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
} from 'react'
import type {
  Address, AuditLog, CartLine, Category, Coupon, GatewaySetting, Order, OrderStatus, Product,
  Review, SiteContent, Ticket, Txn, User, WalletTx,
} from '../types'
// دادهٔ ثابتِ توسعهٔ محلی (۹۶۵KB) فقط در محیط DEV لود می‌شود و در بیلد تولید حذف می‌شود
import { uid } from '../lib/format'
import { supabase } from '../lib/supabase'
import { profileApi, emailApi, orderApi, cartSyncApi, ticketsApi } from '../lib/adminApi'
import { track } from '../lib/analytics'
import { orderFingerprint, loadOrCreateKey, clearKey } from '../lib/orderIdempotency'
import { fetchRemoteCatalog } from '../lib/supabaseCatalog'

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

const emptySiteState = (): SiteState => ({
  users: [], products: [], categories: [], coupons: [], orders: [], walletTxs: [],
  reviews: [], tickets: [], txns: [], gateways: [],
  content: structuredClone(defaultContent),
  favorites: {},
  auditLog: [],
  gitCommits: seedGitCommits,
  autoCommit: import.meta.env.DEV,
})

/** فقط DEV: فیکسچرهای بسته‌بندی‌شده را به‌صورت async وارد می‌کند (در تولید حذف می‌شود) */
async function devFixtureState(): Promise<Partial<SiteState>> {
  if (!import.meta.env.DEV) return {}
  const m = await import('../data/seed')
  return {
    users: structuredClone(m.USERS),
    products: structuredClone(m.PRODUCTS),
    categories: structuredClone(m.CATEGORIES),
    coupons: structuredClone(m.COUPONS),
    orders: structuredClone(m.ORDERS),
    walletTxs: structuredClone(m.WALLET_TXS),
    reviews: structuredClone(m.REVIEWS),
    tickets: structuredClone(m.TICKETS),
    txns: structuredClone(m.TXNS),
    gateways: structuredClone(m.GATEWAYS),
    favorites: { 'u-demo': ['p-watch'] },
    auditLog: [{ id: uid('al'), at: Date.now() - 2 * 864e5, actor: 'admin@yehja.ir', action: 'ورود به پنل مدیریت' }],
  }
}

function loadState(): SiteState {
  if (import.meta.env.PROD) {
    // بیلد تولید: هیچ وضعیتی از LocalStorage خوانده نمی‌شود (قیمت/کیف پول/سفارش‌ها غیرقابل‌اعتمادند)
    try { localStorage.removeItem(STORAGE_KEY) } catch { /* ignore */ }
    // کاتالوگ مرجع فقط از Supabase می‌آید؛ داده‌های بسته‌بندی‌شده در تولید هرگز نمایش داده نمی‌شوند
    return emptySiteState()
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const st = JSON.parse(raw) as SiteState
      // پاک‌سازی یک‌باره: اگر از نسخه‌های قدیمی رمزی در localStorage مانده، همین‌جا حذف شود
      if (Array.isArray(st?.users)) st.users = st.users.map((u) => { const { password: _drop, ...rest } = u as User & { password?: string }; return rest as User })
      return st
    }
  } catch { /* ignore */ }
  return emptySiteState()
}

export interface PlaceOrderInput {
  addressLine: string
  shippingMethodId: string
  shippingMethodName: string
  couponCode: string
  // فقط در محیط توسعه اثر دارد؛ در بیلد تولید همیشه «پرداخت هنگام تحویل» (COD) ثبت می‌شود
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
  catalogState: 'loading' | 'ready' | 'error'
  reloadCatalog: () => void
  openCart: () => void
  closeCart: () => void
  toast: (text: string, kind?: Toast['kind']) => void
  logout: () => void
  addToCart: (productId: string, qty?: number) => void
  removeFromCart: (productId: string) => void
  setQty: (productId: string, qty: number) => void
  clearCart: () => void
  toggleFavorite: (productId: string) => void
  validateCoupon: (code: string, subtotal: number) => { ok: boolean; error?: string; discount: number }
  completeOrder: (input: PlaceOrderInput) => Promise<{ ok: boolean; order?: Order; error?: string; welcomeCode?: string | null }>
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
  const [catalogState, setCatalogState] = useState<'loading' | 'ready' | 'error'>(import.meta.env.DEV ? 'ready' : 'loading')
  const [toasts, setToasts] = useState<Toast[]>([])
  const toastId = useRef(0)

  useEffect(() => {
    if (import.meta.env.PROD) return // فقط سبد و نشست در مرورگر نگه داشته می‌شود؛ بقیه سمت سرور است
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)) } catch { /* quota */ }
  }, [state])
  useEffect(() => {
    try { localStorage.setItem('yehja-cart', JSON.stringify(cart)) } catch { /* ignore */ }
  }, [cart])

  // همگام‌سازی سبد با سرور برای کاربر واردشده (برای بازیابی سبد رهاشده؛ debounce و بی‌صدا در صورت خطا)
  const cartSyncTimer = useRef<number | null>(null)
  const cartRef = useRef(cart)
  cartRef.current = cart
  useEffect(() => {
    if (!sessionId) return
    if (cartSyncTimer.current) window.clearTimeout(cartSyncTimer.current)
    cartSyncTimer.current = window.setTimeout(() => {
      cartSyncApi.sync(cartRef.current.map((l) => ({ id: l.productId, qty: l.qty }))).catch(() => undefined)
    }, 1500)
    return () => { if (cartSyncTimer.current) window.clearTimeout(cartSyncTimer.current) }
  }, [cart, sessionId])
  useEffect(() => {
    if (sessionId) localStorage.setItem('yehja-session', sessionId)
    else localStorage.removeItem('yehja-session')
  }, [sessionId])

  // کاتالوگ: مرجع یکتای محصولات و دسته‌ها فقط Supabase است.
  // در تولید اگر ارتباط برقرار نشود، به‌جای نمایش داده‌های قدیمیِ بسته‌بندی‌شده، فروشگاه با خطای صریح متوقف می‌شود (fail-closed).
  const applyRemoteCatalog = useCallback((products: Product[], categories: Category[]) => {
    setState((s) => ({ ...s, products, categories }))
    setCatalogState('ready')
  }, [])
  const applyCatalogFailure = useCallback((e: unknown) => {
    if (import.meta.env.DEV) {
      console.warn('[yehja] remote catalog unavailable, using bundled data (DEV only):', (e as Error)?.message ?? e)
      void devFixtureState().then((fx) => setState((s) => ({ ...s, products: fx.products ?? [], categories: fx.categories ?? [] })))
      setCatalogState('ready')
      return
    }
    console.error('[yehja] remote catalog unavailable — storefront halted (production):', (e as Error)?.message ?? e)
    setState((s) => ({ ...s, products: [], categories: [] }))
    setCatalogState('error')
  }, [])
  const reloadCatalog = useCallback(() => {
    if (import.meta.env.PROD) setCatalogState('loading')
    fetchRemoteCatalog().then(({ products, categories }) => applyRemoteCatalog(products, categories)).catch(applyCatalogFailure)
  }, [applyRemoteCatalog, applyCatalogFailure])

  // DEV: فیکسچرهای محلی (کاربران/سفارش‌های نمونه) را یک‌بار وارد می‌کند؛ در تولید حذف می‌شود
  useEffect(() => {
    if (!import.meta.env.DEV) return
    void devFixtureState().then((fx) => setState((s) => (s.users.length > 0 ? s : { ...s, ...fx })))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    let alive = true
    fetchRemoteCatalog()
      .then(({ products, categories }) => { if (alive) applyRemoteCatalog(products, categories) })
      .catch((e) => { if (alive) applyCatalogFailure(e) })
    return () => { alive = false }
  }, [applyRemoteCatalog, applyCatalogFailure])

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
            mobile: localMobile, wallet: 0, blocked: profile.is_blocked,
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
      } else {
        setSessionId(authUid)
      }
    } catch { /* آفلاین یا توکن نامعتبر — پروفایل محلی بماند */ }
  }, [toast])

  // نشست Supabase: اگر توکن دیگر معتبر نیست یا کاربر از همه‌جا signOut شد، نشانهٔ محلی هم پاک شود
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) { void syncRemoteProfile(); return }
      // اگر خود Supabase نشستی ندارد، نشانهٔ محلی هم باید پاک شود (بدون شرط ایمیل)
      if (localStorage.getItem('yehja-session')) setSessionId(null)
    }).catch(() => undefined)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // بارگذاری تیکت‌های سرور برای کاربر واردشده (فقط تولید)
  useEffect(() => {
    if (!import.meta.env.PROD || !sessionId) return
    let alive = true
    ticketsApi.mine()
      .then((tickets) => { if (alive) setState((s) => ({ ...s, tickets })) })
      .catch(() => undefined) // تیکت‌ها اختیاری‌اند؛ خطا نباید سایت را ببندد
    return () => { alive = false }
  }, [sessionId])

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event !== 'SIGNED_OUT') return
      // هر خروجی واقعی Supabase باید نشانهٔ محلی نشست را هم پاک کند (بدون شرط ایمیل)
      setSessionId(null)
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
      track('login', { method: 'otp' })
      return { ok: true }
    }
    const u: User = {
      id: data.session?.user.id ?? uid('u'), role: 'customer',
      name: `کاربر ${digits.slice(-4)}`, email: `${digits}@otp.yehja.ir`, mobile: digits,
      wallet: 0, blocked: false, createdAt: Date.now(), addresses: [],
    }
    setState((s) => ({ ...s, users: [...s.users, u] }))
    setSessionId(u.id)
    toast('ورود با موفقیت انجام شد.')
    void syncRemoteProfile()
    void emailApi.welcome().catch(() => undefined)
    track('sign_up', { method: 'otp' })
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
    track('login', { method: 'password' })
    return { ok: true }
  }

  const logout = () => { supabase.auth.signOut().catch(() => undefined); setSessionId(null); toast('از حساب خارج شدید.') }

  const addToCart = (productId: string, qty = 1) => {
    try {
      const p = state.products.find((x) => x.id === productId)
      if (p) track('add_to_cart', {
        currency: 'IRR', value: (p.salePrice ?? p.price) * qty,
        items: [{ item_id: p.id, item_name: p.title, item_category: p.categorySlug, price: p.salePrice ?? p.price, quantity: qty }],
      })
    } catch { /* noop */ }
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

  const completeOrder: AppContextValue['completeOrder'] = async (input) => {
    const u = currentUser
    if (!u) return { ok: false, error: 'برای ثبت سفارش وارد حساب شوید.' }
    const lines = cart.map((l) => ({ line: l, product: state.products.find((p) => p.id === l.productId)! })).filter((x) => x.product)
    if (lines.length === 0) return { ok: false, error: 'سبد خرید خالی است.' }
    // پیش‌بررسی سریع برای UX؛ قیمت/موجودی/کوپن/ارسال قطعیِ سمت سرور است
    for (const { product, line } of lines) {
      if (product.stock < line.qty) return { ok: false, error: `موجودی «${product.title}» کافی نیست.` }
    }
    const isDev = import.meta.env.DEV
    const gatewayId = isDev ? input.gatewayId : 'cod'
    const gatewayName = isDev ? input.gatewayName : 'پرداخت هنگام تحویل'
    if (isDev && gatewayId === 'wallet') {
      const roughTotal = lines.reduce((sum, { product, line }) => sum + (product.salePrice ?? product.price) * line.qty, 0)
      if (u.wallet < roughTotal) return { ok: false, error: 'موجودی کیف پول کافی نیست.' }
    }
    // کلید idempotency: تلاشِ دوباره با همان کاربر/سبد/نشانی/روش ارسال/کوپن همان کلید را می‌فرستد تا سرور سفارش تکراری نسازد.
    // کلید در sessionStorage پایدار می‌ماند تا رفرش/بستن تب، همان تلاش را بازیابی کند؛ پس از خطا کلید حفظ می‌شود تا Retry سفارش دوم نسازد.
    const fingerprint = orderFingerprint(
      u.id,
      lines.map(({ line }) => ({ id: line.productId, qty: line.qty })),
      input.addressLine,
      input.shippingMethodId ?? '',
      input.couponCode ?? '',
    )
    const idempotencyKey = loadOrCreateKey(fingerprint)
    let placed: Awaited<ReturnType<typeof orderApi.place>>['order']
    let welcomeCode: string | null | undefined = null
    let deduplicated = false
    try {
      const res = await orderApi.place({
        items: lines.map(({ line }) => ({ id: line.productId, qty: line.qty })),
        addressLine: input.addressLine,
        shippingMethodId: input.shippingMethodId,
        shippingMethodName: input.shippingMethodName,
        couponCode: input.couponCode || undefined,
        idempotencyKey,
      })
      placed = res.order
      welcomeCode = res.welcomeCode ?? null
      // در پاسخ dedup‌شده، هیچ اثر جانبی جدیدی (analytics/کیف پول/کسر موجودی محلی) تکرار نمی‌شود
      deduplicated = res.deduplicated === true
    } catch (e) {
      // پاسخ ناموفق/نامشخص = حفظ کلید؛ Retry با همان کلید به سرور می‌رسد و سرور dedup می‌کند
      return { ok: false, error: (e as Error).message }
    }
    const orderId = placed.id
    const code = placed.code
    const order: Order = {
      id: orderId, code, userId: u.id,
      items: placed.items.map((i) => ({ productId: i.id, title: i.title, qty: i.qty, unitPrice: i.unitPrice })),
      subtotal: placed.subtotal, shippingCost: placed.shippingCost, shippingMethod: placed.shippingMethod,
      discount: placed.discount, total: placed.total, paymentMethod: gatewayName, installment: input.installment,
      addressLine: input.addressLine, status: 'pending', trackingCode: '', note: '', createdAt: Date.now(),
    }
    const refId = isDev ? (gatewayId === 'wallet' ? 'WALLET-' + Date.now().toString().slice(-8) : `${gatewayId.slice(3).toUpperCase()}-${Math.floor(1e8 + Math.random() * 9e8)}`) : `COD-${Date.now().toString().slice(-8)}`
    if (!deduplicated) void emailApi.orderReceived(order.id).catch(() => undefined)
    setState((s) => {
      // پاسخ dedup‌شده: سفارش قبلاً با همین کلید ثبت شده — اثرهای جانبی تکرار نمی‌شوند و لیست سفارش محلی دوباره شلوغ نمی‌شود
      if (deduplicated && s.orders.some((o) => o.id === order.id)) return s
      const sideEffects = !deduplicated
      const products = sideEffects ? s.products.map((p) => {
        const line = cart.find((l) => l.productId === p.id)
        return line ? { ...p, stock: Math.max(0, p.stock - line.qty), sales: p.sales + line.qty } : p
      }) : s.products
      const users = (sideEffects && gatewayId === 'wallet') ? s.users.map((x) =>
        x.id === u.id ? { ...x, wallet: Math.max(0, x.wallet - placed.total) } : x,
      ) : s.users
      const coupons = sideEffects ? s.coupons.map((c) =>
        input.couponCode && c.code.toUpperCase() === input.couponCode.toUpperCase() ? { ...c, used: c.used + 1 } : c,
      ) : s.coupons
      const walletTxs: WalletTx[] = (sideEffects && gatewayId === 'wallet')
        ? [{ id: uid('wt'), userId: u.id, type: 'purchase' as const, amount: -placed.total, title: `خرید سفارش ${code}`, createdAt: Date.now() }, ...s.walletTxs]
        : s.walletTxs
      const txns: Txn[] = (sideEffects && isDev) ? [{
        id: uid('t'), orderId, orderCode: code, gateway: gatewayName, amount: placed.total, refId,
        status: 'pending' as const, createdAt: Date.now(), // DEV فقط: رسیدگیِ شبیه‌سازی؛ در واقع pending
      }, ...s.txns] : s.txns
      const auditLog = sideEffects
        ? [{ id: uid('al'), at: Date.now(), actor: u.email, action: `ثبت سفارش ${code} (${gatewayName})` }, ...s.auditLog]
        : s.auditLog
      return maybeAutoCommit({
        ...s, products, users, coupons, orders: [order, ...s.orders], walletTxs, txns, auditLog,
      }, `feat: سفارش ${code}`)
    })
    setCart([])
    // پاک‌سازی کلید فقط پس از ثبت قطعی + هم‌زمان با به‌روزرسانی سبد انجام می‌شود (نه قبل از setCart)
    clearKey(fingerprint)
    if (!deduplicated) {
      try {
        track('order_placed', {
          transaction_id: code, currency: 'IRR', value: placed.total, shipping: placed.shippingCost,
          payment_status: 'pending',
          items: placed.items.map((i) => ({ item_id: i.id, item_name: i.title, price: i.unitPrice, quantity: i.qty })),
        })
      } catch { /* noop */ }
    }
    return { ok: true, order, welcomeCode }
  }

  const walletCharge: AppContextValue['walletCharge'] = (userId, amount, title) => {
    // تا زمان اتصال درگاه واقعی با تأیید سروری، شارژ کیف پول فقط در حالت توسعهٔ محلی ممکن است
    if (!import.meta.env.DEV) { toast('شارژ کیف پول پس از اتصال درگاه بانکی فعال می‌شود.', 'warn'); return }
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

  // تیکت پشتیبانی: در تولید از سرور (yehja_tickets با RLS بدون policy عمومی، فقط service_role) می‌آید؛
  // در توسعهٔ محلی رفتار نمایشی قبلی حفظ می‌شود.
  const createTicket: AppContextValue['createTicket'] = (subject, body) => {
    if (!currentUser) { toast('وارد حساب شوید.', 'warn'); return }
    if (import.meta.env.PROD) {
      ticketsApi.create(subject, body)
        .then((ticket) => {
          setState((s) => ({ ...s, tickets: [ticket, ...s.tickets] }))
          toast('تیکت شما ثبت شد؛ به‌زودی پاسخ می‌دهیم.')
        })
        .catch((e) => toast((e as Error).message || 'ثبت تیکت با خطا روبه‌رو شد.', 'warn'))
      return
    }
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
    if (import.meta.env.PROD) {
      if (from !== 'user') { toast('پاسخ کارکنان فقط از «پنل مدیریت» انجام می‌شود.', 'warn'); return }
      ticketsApi.reply(id, body)
        .then(() => setState((s) => ({
          ...s,
          tickets: s.tickets.map((t) => (t.id === id ? { ...t, status: 'open' as const, replies: [...t.replies, { from: 'user' as const, body, at: Date.now() }] } : t)),
        })))
        .catch((e) => toast((e as Error).message || 'ثبت پاسخ با خطا روبه‌رو شد.', 'warn'))
      return
    }
    setState((s) => maybeAutoCommit({
      ...s,
      tickets: s.tickets.map((t) => (t.id === id ? { ...t, status: from === 'admin' ? 'answered' : 'open', replies: [...t.replies, { from, body, at: Date.now() }] } : t)),
    }, 'feat: پاسخ تیکت'))
  }

  const closeTicket: AppContextValue['closeTicket'] = (id) => {
    if (import.meta.env.PROD) {
      ticketsApi.close(id)
        .then(() => {
          setState((s) => ({ ...s, tickets: s.tickets.map((t) => (t.id === id ? { ...t, status: 'closed' as const } : t)) }))
          toast('تیکت بسته شد.')
        })
        .catch((e) => toast((e as Error).message || 'بستن تیکت با خطا روبه‌رو شد.', 'warn'))
      return
    }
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
    cart, currentUser, cartOpen, toasts, isAdmin, catalogState, reloadCatalog,
    openCart: () => setCartOpen(true),
    closeCart: () => setCartOpen(false),
    toast, logout, loginOtpSend, loginOtpVerify, loginPassword,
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

