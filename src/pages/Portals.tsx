import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ShieldCheck, LayoutDashboard, ShoppingCart, Package, Users, LogOut, Plus, Ban,
  CheckCircle2, KeyRound, Pencil, RefreshCw, Loader2, UserRound, Copy, ExternalLink,
  FolderTree, TicketPercent, MessageSquareText, FileText, Settings, ScrollText, Mail, Bot, BellRing, ListChecks, LifeBuoy, ServerCog, Undo2} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { profileApi, teamApi, type RemoteProfile } from '../lib/adminApi'
import { useApp } from '../store/AppContext'
import { cx, toFaDigits } from '../lib/format'
import LogoMark from '../components/LogoMark'
import Dashboard from './admin/Dashboard'
import OrdersAdmin from './admin/OrdersAdmin'
import ProductsAdmin from './admin/ProductsAdmin'
import { CategoriesPanel, CouponsPanel, ReviewsPanel, ContentPanel, SettingsPanel, LogsPanel, EmailPanel, AbandonedCartsPanel, FunnelPanel, TicketsPanel } from './AdminRemote'
import OwnerAssistant from './admin/OwnerAssistant'
import ServiceCommandCenter from './admin/ServiceCommandCenter'
import RefundRecoveryPanel from './admin/RefundRecoveryPanel'
import { canViewRefundRecovery } from '../lib/refundRecovery'

type PortalKind = 'owner' | 'admin' | 'seller'

const META: Record<PortalKind, { title: string; subtitle: string; allow: RemoteProfile['role'][] }> = {
  owner: { title: 'پنل مالک', subtitle: 'دسترسی کامل — تیم، سفارش‌ها، محصولات، دسته‌ها، کوپن‌ها، محتوا و لاگ‌ها', allow: ['owner'] },
  admin: { title: 'پنل مدیریت', subtitle: 'مدیریت سفارش‌ها، محصولات، دسته‌ها، کوپن‌ها و دیدگاه‌ها', allow: ['owner', 'admin'] },
  seller: { title: 'پنل فروشنده', subtitle: 'سفارش‌ها و محصولات (قیمت، موجودی، فعال/غیرفعال)', allow: ['owner', 'seller'] },
}

const FA_EN: Record<string, string> = { '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9', '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' }
const enDigits = (v: string) => [...v].map((ch) => FA_EN[ch] ?? ch).join('')
const normPhone = (v: string) => enDigits(v).replace(/\D/g, '')

export function OwnerPortal() { return <PortalShell kind="owner" /> }
export function AdminPortal() { return <PortalShell kind="admin" /> }
export function SellerPortal() { return <PortalShell kind="seller" /> }

type GateState = 'checking' | 'login' | 'ready' | 'denied'

function PortalShell({ kind }: { kind: PortalKind }) {
  const meta = META[kind]
  const { toast } = useApp()
  const [gate, setGate] = useState<GateState>('checking')
  const [profile, setProfile] = useState<RemoteProfile | null>(null)
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [deniedReason, setDeniedReason] = useState('')
  const navigate = useNavigate()

  const check = useCallback(async () => {
    const { data } = await supabase.auth.getSession()
    if (!data.session) { setGate('login'); return }
    try {
      const { profile: p } = await profileApi.get()
      if (p.is_blocked) {
        await supabase.auth.signOut()
        setDeniedReason('حساب شما مسدود شده است.')
        setGate('denied')
        return
      }
      if (!meta.allow.includes(p.role)) { setDeniedReason('این حساب اجازهٔ ورود به این پنل را ندارد.'); setGate('denied'); return }
      setProfile(p)
      setGate('ready')
    } catch {
      setGate('login')
    }
  }, [meta.allow])

  useEffect(() => { void check() }, [check])

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault()
    const d = normPhone(phone).replace(/^98/, '0')
    if (!/^09\d{9}$/.test(d)) { toast('شمارهٔ موبایل معتبر وارد کنید.', 'warn'); return }
    if (password.length < 6) { toast('رمز عبور حداقل ۶ کاراکتر است.', 'warn'); return }
    // هیچ پیش‌بررسی فیلترِ شماره روی کلاینت وجود ندارد؛ نقشِ owner فقط از پروفایل سروری استخراج و همان‌جا اعمال می‌شود
    setBusy(true)
    const { error } = await supabase.auth.signInWithPassword({ phone: '+98' + d.slice(1), password })
    if (error) { setBusy(false); toast('شماره یا رمز اشتباه است.', 'warn'); return }
    await check()
    setBusy(false)
  }

  const signOut = async () => {
    await supabase.auth.signOut()
    setProfile(null)
    setPassword('')
    setGate('login')
  }

  if (gate === 'checking') {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 size={34} className="animate-spin text-saffron-600" />
      </div>
    )
  }

  if (gate === 'denied') {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <p className="text-5xl">⛔</p>
        <h1 className="mt-4 text-xl font-black text-brand-950">دسترسی محدود</h1>
        <p className="mt-2 text-[12px] leading-7 text-brand-800/70">{deniedReason}</p>
        <div className="mt-5 flex justify-center gap-2">
          <button onClick={signOut} className="rounded-2xl border border-brand-900/20 px-5 py-2.5 text-[11px] font-bold text-brand-900 hover:bg-brand-50">خروج</button>
          <button onClick={() => navigate('/')} className="rounded-2xl bg-brand-900 px-5 py-2.5 text-[11px] font-black text-saffron-300 hover:bg-brand-800">بازگشت به فروشگاه</button>
        </div>
      </div>
    )
  }

  const ownerHint = kind === 'owner'
    ? `ورود فقط با شمارهٔ مالک و رمزی که خودتان در «حساب من ← پروفایل» تعریف کرده‌اید.`
    : 'شماره و رمزی را که مالک فروشگاه برایتان ساخته است وارد کنید.'

  if (gate === 'login') {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-4 py-16">
        <span className="rounded-3xl bg-white p-3 shadow-sm"><LogoMark size={56} /></span>
        <h1 className="mt-4 text-2xl font-black text-brand-950">{meta.title}</h1>
        <p className="mt-1 text-[11px] text-brand-800/65">{meta.subtitle}</p>
        <p className="mt-1 max-w-xs text-center text-[9.5px] leading-5 text-brand-800/55">{ownerHint}</p>
        <form onSubmit={signIn} className="mt-6 w-full rounded-3xl border border-brand-900/10 bg-white p-6 shadow-sm">
          <label className="block text-[10.5px] font-black text-brand-900/75">شمارهٔ موبایل
            <input dir="ltr" inputMode="numeric" autoFocus value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0916…" autoComplete="tel"
              className="mt-1 h-12 w-full rounded-2xl border border-brand-900/15 bg-cream px-4 text-left font-mono text-[13px] outline-none focus:border-saffron-500" />
          </label>
          <label className="mt-3 block text-[10.5px] font-black text-brand-900/75">رمز عبور
            <input dir="ltr" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="رمز حساب" autoComplete="current-password"
              className="mt-1 h-12 w-full rounded-2xl border border-brand-900/15 bg-cream px-4 text-left font-mono text-[13px] outline-none focus:border-saffron-500" />
          </label>
          <button type="submit" disabled={busy}
            className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand-950 text-[13px] font-black text-saffron-300 transition hover:bg-brand-800 disabled:opacity-60">
            {busy ? <Loader2 size={17} className="animate-spin" /> : <ShieldCheck size={17} />} ورود امن
          </button>
          <p className="mt-3 text-center text-[9px] leading-5 text-brand-800/50">این بخش فقط برای حساب‌های فروشگاه «یه جا» است.<br />ورود با کد پیامک در این مسیر انجام نمی‌شود.</p>
        </form>
      </div>
    )
  }

  // gate === 'ready'
  return <PortalChrome kind={kind} profile={profile!} onSignOut={signOut} />
}

const TABS: Record<PortalKind, { id: string; label: string; icon: React.ReactNode }[]> = {
  owner: [
    { id: 'overview', label: 'نمای کلی', icon: <LayoutDashboard size={15} /> },
    { id: 'assistant', label: 'دستیار هوشمند', icon: <Bot size={15} /> },
    { id: 'orders', label: 'سفارش‌ها', icon: <ShoppingCart size={15} /> },
    { id: 'carts', label: 'سبدهای رهاشده', icon: <BellRing size={15} /> },
    { id: 'funnel', label: 'قیف خرید', icon: <ListChecks size={15} /> },
    { id: 'products', label: 'محصولات', icon: <Package size={15} /> },
    { id: 'categories', label: 'دسته‌ها', icon: <FolderTree size={15} /> },
    { id: 'coupons', label: 'کوپن‌ها', icon: <TicketPercent size={15} /> },
    { id: 'reviews', label: 'دیدگاه‌ها', icon: <MessageSquareText size={15} /> },
    { id: 'tickets', label: 'تیکت‌ها', icon: <LifeBuoy size={15} /> },
    { id: 'content', label: 'محتوا', icon: <FileText size={15} /> },
    { id: 'services', label: 'مدیریت خدمات', icon: <ServerCog size={15} /> },
    { id: 'refunds', label: 'بازیابی عودت‌ها', icon: <Undo2 size={15} /> },
    { id: 'settings', label: 'تنظیمات', icon: <Settings size={15} /> },
    { id: 'logs', label: 'لاگ‌ها', icon: <ScrollText size={15} /> },
    { id: 'email', label: 'ایمیل', icon: <Mail size={15} /> },
    { id: 'team', label: 'تیم و کاربران', icon: <Users size={15} /> },
  ],
  admin: [
    { id: 'overview', label: 'نمای کلی', icon: <LayoutDashboard size={15} /> },
    { id: 'orders', label: 'سفارش‌ها', icon: <ShoppingCart size={15} /> },
    { id: 'carts', label: 'سبدهای رهاشده', icon: <BellRing size={15} /> },
    { id: 'products', label: 'محصولات', icon: <Package size={15} /> },
    { id: 'categories', label: 'دسته‌ها', icon: <FolderTree size={15} /> },
    { id: 'coupons', label: 'کوپن‌ها', icon: <TicketPercent size={15} /> },
    { id: 'reviews', label: 'دیدگاه‌ها', icon: <MessageSquareText size={15} /> },
    { id: 'tickets', label: 'تیکت‌ها', icon: <LifeBuoy size={15} /> },
  ],
  seller: [
    { id: 'orders', label: 'سفارش‌ها', icon: <ShoppingCart size={15} /> },
    { id: 'products', label: 'محصولات', icon: <Package size={15} /> },
  ],
}

function PortalChrome({ kind, profile, onSignOut }: { kind: PortalKind; profile: RemoteProfile; onSignOut: () => void }) {
  const [tab, setTab] = useState(TABS[kind][0].id)
  const meta = META[kind]
  const roleLabel = profile.role === 'owner' ? 'مالک' : profile.role === 'admin' ? 'مدیر' : profile.role === 'seller' ? 'فروشنده' : 'مشتری'
  return (
    <div className="min-h-screen bg-cream">
      <header className="sticky top-0 z-30 border-b border-saffron-400/25 bg-brand-950 text-cream shadow-lg">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-3 sm:px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="rounded-2xl bg-white/95 p-1.5"><LogoMark size={30} /></span>
            <span className="text-lg font-black leading-5">یه<span className="text-saffron-400">جا</span>
              <span className="mt-0.5 block text-[9px] font-bold text-saffron-300/90">{meta.title}</span>
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-2xl border border-white/10 bg-white/5 py-1.5 pl-3 pr-1.5 text-[10px] font-bold text-cream/85 sm:flex">
              <UserRound size={14} /> {profile.name}
              <span className="rounded-full bg-saffron-400/20 px-2 py-0.5 text-[8px] font-black text-saffron-300">{roleLabel}</span>
            </span>
            <button onClick={onSignOut} title="خروج از پنل" aria-label="خروج از پنل"
              className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-cream/80 transition hover:border-red-400/40 hover:bg-red-500/15 hover:text-red-300">
              <LogOut size={17} />
            </button>
          </div>
        </div>
        <div className="border-t border-white/5 bg-brand-950/95">
          <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 py-2 sm:px-4">
            {TABS[kind].map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)} aria-current={tab === t.id ? 'page' : undefined}
                className={cx('flex shrink-0 items-center gap-1.5 rounded-2xl px-4 py-2 text-[10.5px] font-black transition',
                  tab === t.id ? 'bg-saffron-400 text-brand-950' : 'text-cream/70 hover:bg-white/5 hover:text-cream')}>
                {t.icon}{t.label}
              </button>
            ))}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-3 py-5 sm:px-4">
        {tab === 'overview' && <Dashboard />}
        {tab === 'orders' && (kind === 'seller'
          ? <OrdersAdmin allowedStatuses={['processing', 'shipped', 'delivered']} />
          : <OrdersAdmin />)}
        {tab === 'assistant' && kind === 'owner' && <OwnerAssistant />}
        {tab === 'carts' && kind !== 'seller' && <AbandonedCartsPanel />}
        {tab === 'funnel' && kind === 'owner' && <FunnelPanel />}
        {tab === 'products' && <ProductsAdmin restricted={kind === 'seller'} />}
        {tab === 'categories' && kind !== 'seller' && <CategoriesPanel />}
        {tab === 'coupons' && kind !== 'seller' && <CouponsPanel />}
        {tab === 'reviews' && kind !== 'seller' && <ReviewsPanel />}
        {tab === 'tickets' && kind !== 'seller' && <TicketsPanel />}
        {tab === 'content' && kind === 'owner' && <ContentPanel />}
        {tab === 'settings' && kind === 'owner' && <SettingsPanel />}
        {tab === 'services' && kind === 'owner' && <ServiceCommandCenter onOpenSecrets={() => setTab('settings')} onOpenLogs={() => setTab('logs')} />}
        {tab === 'refunds' && kind === 'owner' && canViewRefundRecovery(kind) && <RefundRecoveryPanel portalKind={kind} />}
        {tab === 'logs' && kind === 'owner' && <LogsPanel />}
        {tab === 'email' && kind === 'owner' && <EmailPanel />}
        {tab === 'team' && kind === 'owner' && <TeamPanel />}
        <p className="mt-8 border-t border-brand-900/10 pt-3 text-center text-[9px] leading-5 text-brand-800/45">
          پنل خصوصی فروشگاه یه جا · همهٔ تغییرها مستقیماً در پایگاه‌دادهٔ yehja.ir ثبت می‌شود ·{' '}
          <span dir="ltr">{toFaDigits(new Date().getFullYear())}</span>
        </p>
      </main>
    </div>
  )
}

const ROLE_META: Record<RemoteProfile['role'], { label: string; cls: string }> = {
  owner: { label: 'مالک', cls: 'bg-saffron-400/25 text-saffron-800' },
  admin: { label: 'مدیر', cls: 'bg-blue-100 text-blue-800' },
  seller: { label: 'فروشنده', cls: 'bg-emerald-100 text-emerald-800' },
  customer: { label: 'مشتری', cls: 'bg-slate-100 text-slate-600' },
}

const PERMISSION_FIELDS: { key: string; label: string; hint: string }[] = [
  { key: 'reports', label: 'گزارش‌ها', hint: 'آمار و خلاصه' },
  { key: 'orders', label: 'سفارش‌ها', hint: 'دیدن/پیش بردن سفارش' },
  { key: 'products', label: 'محصولات (محدود)', hint: 'قیمت، موجودی، فعال/غیرفعال' },
  { key: 'products_manage', label: 'محصولات (کامل)', hint: 'افزودن/حذف/ویرایش همهٔ فیلدها' },
  { key: 'categories', label: 'دسته‌بندی‌ها', hint: 'افزودن/ویرایش/فعال‌سازی' },
  { key: 'coupons', label: 'کوپن‌ها', hint: 'ساخت/ویرایش/حذف' },
  { key: 'reviews', label: 'دیدگاه‌ها', hint: 'تأیید/رد/حذف' },
  { key: 'content', label: 'محتوا', hint: 'بنر/FAQ/صفحات/ارسال' },
  { key: 'settings', label: 'تنظیمات عمومی', hint: 'تنظیمات غیرحساس سایت' },
  { key: 'email', label: 'ایمیل', hint: 'ارسال/لاگ/پیکربندی Resend' },
  { key: 'logs', label: 'لاگ‌ها', hint: 'پیامک و رویدادهای امنیتی' },
]
const loginUrl = (p: { login_path?: string } | null | undefined) =>
  (p?.login_path ?? '/login').startsWith('http') ? (p?.login_path as string) : `https://yehja.ir${p?.login_path ?? '/login'}`

function TeamPanel() {
  const { toast } = useApp()
  const [users, setUsers] = useState<RemoteProfile[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [err, setErr] = useState('')
  const [f, setF] = useState({ first_name: '', last_name: '', phone: '', password: '', role: 'seller' as 'admin' | 'seller' | 'customer' })
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState<RemoteProfile | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [permBusy, setPermBusy] = useState<string | null>(null)

  const load = useCallback(() => {
    setState('loading'); setErr('')
    teamApi.list().then((r) => { setUsers(r.users); setState('ready') }).catch((e: Error) => { setErr(e.message); setState('error') })
  }, [])
  useEffect(() => { load() }, [load])

  const create = async (e: React.FormEvent) => {
    e.preventDefault()
    const phone = normPhone(f.phone).replace(/^98/, '0')
    if (!/^09\d{9}$/.test(phone)) { toast('شمارهٔ موبایل معتبر نیست.', 'warn'); return }
    if (!f.first_name.trim() && !f.last_name.trim()) { toast('نام یا نام خانوادگی را وارد کنید.', 'warn'); return }
    if (f.password.length < 6) { toast('رمز حداقل ۶ کاراکتر باشد.', 'warn'); return }
    setBusy(true)
    try {
      const { user } = await teamApi.create({ phone, first_name: f.first_name.trim(), last_name: f.last_name.trim(), password: f.password, role: f.role })
      setUsers((l) => [user, ...l])
      setCreated(user)
      setExpandedId(user.id)
      setF({ first_name: '', last_name: '', phone: '', password: '', role: 'seller' })
      toast(`حساب «${user.name}» ساخته شد. لینک ورود و دسترسی‌ها را پایین‌تر ببینید.`)
    } catch (e2) {
      toast((e2 as Error).message, 'warn')
    } finally {
      setBusy(false)
    }
  }

  const setPermission = async (u: RemoteProfile, key: string, value: boolean) => {
    if (u.role === 'owner') return
    const next = { ...(u.permissions ?? {}), [key]: value }
    setPermBusy(u.id + ':' + key)
    try {
      const { permissions } = await teamApi.updatePermissions(u.id, next)
      setUsers((l) => l.map((x) => (x.id === u.id ? { ...x, permissions } : x)))
    } catch (e) {
      toast((e as Error).message, 'warn')
    } finally {
      setPermBusy(null)
    }
  }
  const copyLogin = async (u: RemoteProfile) => {
    const url = loginUrl(u)
    try { await navigator.clipboard.writeText(url); toast('لینک ورود کپی شد.') } catch { toast('کپی نشد؛ لینک را دستی انتخاب کنید.', 'warn') }
  }

  const toggleBlock = async (u: RemoteProfile) => {
    try {
      const { user } = await teamApi.setBlocked(u.id, !u.is_blocked)
      setUsers((l) => l.map((x) => (x.id === u.id ? user : x)))
      toast(user.is_blocked ? `حساب ${user.name} مسدود شد.` : `حساب ${user.name} فعال شد.`)
    } catch (e) { toast((e as Error).message, 'warn') }
  }

  const changeRole = async (u: RemoteProfile, role: 'customer' | 'seller' | 'admin') => {
    try {
      const { user } = await teamApi.setRole(u.id, role)
      setUsers((l) => l.map((x) => (x.id === u.id ? user : x)))
      toast(`نقش ${user.name} به «${ROLE_META[user.role].label}» تغییر کرد.`)
    } catch (e) { toast((e as Error).message, 'warn') }
  }

  const resetPassword = async (u: RemoteProfile) => {
    const p = window.prompt(`رمز جدید برای «${u.name}» (حداقل ۶ کاراکتر):`)
    if (!p) return
    if (p.length < 6) { toast('رمز حداقل ۶ کاراکتر باشد.', 'warn'); return }
    try {
      await teamApi.resetPassword(u.id, p)
      toast('رمز بازنشانی شد.')
    } catch (e) { toast((e as Error).message, 'warn') }
  }

  const rename = async (u: RemoteProfile) => {
    const name = window.prompt('نام و نام خانوادگی جدید:', u.name)?.trim()
    if (!name) return
    const parts = name.split(/\s+/)
    const patch = parts.length > 1 ? { first_name: parts.slice(0, -1).join(' '), last_name: parts[parts.length - 1] } : { first_name: name }
    try {
      const { user } = await teamApi.update(u.id, patch)
      setUsers((l) => l.map((x) => (x.id === u.id ? user : x)))
      toast('نام به‌روزرسانی شد.')
    } catch (e) { toast((e as Error).message, 'warn') }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <form onSubmit={create} className="h-fit rounded-3xl border border-brand-900/10 bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><Plus size={17} className="text-saffron-600" /> ساخت حساب جدید (مدیر / فروشنده)</h2>
        <p className="mt-1 text-[9.5px] leading-5 text-brand-800/60">ورود با شماره و رمز در همان مسیر پنل مربوطه انجام می‌شود؛ کد پیامک لازم نیست.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <input value={f.first_name} onChange={(e) => setF({ ...f, first_name: e.target.value })} placeholder="نام *" className={fieldCls} />
          <input value={f.last_name} onChange={(e) => setF({ ...f, last_name: e.target.value })} placeholder="نام خانوادگی *" className={fieldCls} />
        </div>
        <input dir="ltr" inputMode="numeric" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="0916…" className={fieldCls + ' mt-2 text-left font-mono'} />
        <input dir="ltr" type="text" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} placeholder="رمز عبور (حداقل ۶ کاراکتر)" autoComplete="new-password" className={fieldCls + ' mt-2 text-left font-mono'} />
        <label className="mt-2 block text-[10px] font-black text-brand-900/70">نقش
          <select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as typeof f.role })} className={fieldCls + ' mt-1'}>
            <option value="seller">فروشنده</option>
            <option value="admin">مدیر</option>
            <option value="customer">مشتری (عادی)</option>
          </select>
        </label>
        <button type="submit" disabled={busy} className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-brand-950 text-[12px] font-black text-saffron-300 hover:bg-brand-800 disabled:opacity-60">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} ساخت حساب
        </button>
      </form>

      <div className="lg:col-span-2">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-[13px] font-black text-brand-950"><Users size={17} className="text-saffron-600" /> همهٔ کاربران ({toFaDigits(users.length)})</h2>
          <button onClick={load} className="flex h-9 items-center gap-1.5 rounded-xl border border-brand-900/15 bg-white px-3 text-[10px] font-black text-brand-900 hover:bg-cream"><RefreshCw size={13} /> رفرش</button>
        </div>
        {created && (
          <div className="mb-3 rounded-3xl border border-emerald-300 bg-emerald-50 p-4 text-[10px] leading-6 text-emerald-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><b>✅ حساب «{created.name}» ساخته شد.</b><br />نقش: {ROLE_META[created.role]?.label ?? created.role} · شماره: <span dir="ltr" className="font-mono">{toFaDigits(created.phone ?? '')}</span></div>
              <button onClick={() => setCreated(null)} className="h-8 rounded-xl border border-emerald-300 bg-white px-3 text-[9px] font-black">بستن</button>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <a href={loginUrl(created)} target="_blank" rel="noreferrer" className="flex h-10 min-w-0 flex-1 items-center gap-2 overflow-hidden rounded-xl border border-emerald-300 bg-white px-3 font-mono text-[9px] text-emerald-900 underline" dir="ltr"><ExternalLink size={13} className="shrink-0" />{loginUrl(created)}</a>
              <button onClick={() => copyLogin(created)} className="flex h-10 items-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-[10px] font-black text-white"><Copy size={13} /> کپی لینک</button>
            </div>
            <p className="mt-1 text-[9px]">کاربر با همین شماره و رمزی که ساختید وارد می‌شود؛ نیازی به کد پیامک نیست. دسترسی‌ها را همین‌جا و هر وقت لازم شد تیک بزنید.</p>
          </div>
        )}
        {state === 'error' && <p className="rounded-2xl border border-red-200 bg-red-50 p-4 text-[11px] leading-7 text-red-700">{err}</p>}
        {state === 'loading' && <p className="rounded-3xl border border-dashed border-brand-900/20 bg-white p-10 text-center text-[11px] text-brand-800/55">در حال بارگذاری…</p>}
        <div className="overflow-x-auto rounded-3xl border border-brand-900/10 bg-white shadow-sm">
          <table className="w-full min-w-[620px] text-right text-[10px]">
            <thead className="bg-cream text-[9px] uppercase text-brand-800/55">
              <tr><th className="px-3 py-2.5">کاربر</th><th className="px-3 py-2.5">شماره</th><th className="px-3 py-2.5">نقش</th><th className="px-3 py-2.5">وضعیت</th><th className="px-3 py-2.5"></th></tr>
            </thead>
            <tbody className="divide-y divide-brand-900/5">
              {users.flatMap((u) => ([
                <tr key={u.id} className="hover:bg-brand-50/40">
                  <td className="px-3 py-2"><div className="flex items-center justify-between gap-2"><button onClick={() => rename(u)} className="flex items-center gap-1 font-bold text-brand-950 hover:text-saffron-700" title="تغییر نام"><Pencil size={11} />{u.name}</button>{u.role !== 'owner' && <button onClick={() => setExpandedId(expandedId === u.id ? null : u.id)} className="rounded-full border border-brand-900/15 px-2 py-0.5 text-[8px] font-black hover:bg-cream">{expandedId === u.id ? 'بستن دسترسی' : 'دسترسی‌ها'}</button>}</div>
                    <span className="block font-mono text-[8px] text-brand-800/40" dir="ltr">{u.id.slice(0, 8)}</span></td>
                  <td className="px-3 py-2 font-mono" dir="ltr">{toFaDigits(u.phone ?? '')}</td>
                  <td className="px-3 py-2">
                    {u.role === 'owner'
                      ? <span className={cx('rounded-full px-2 py-0.5 text-[8.5px] font-black', ROLE_META.owner.cls)}>مالک</span>
                      : <select value={u.role} onChange={(e) => changeRole(u, e.target.value as 'customer' | 'seller' | 'admin')} aria-label="تغییر نقش"
                          className="h-8 rounded-lg border border-brand-900/15 bg-cream px-1.5 text-[9px] font-bold outline-none">
                          <option value="customer">مشتری</option>
                          <option value="seller">فروشنده</option>
                          <option value="admin">مدیر</option>
                        </select>}
                  </td>
                  <td className="px-3 py-2">{u.is_blocked
                    ? <span className="rounded-full bg-red-100 px-2 py-0.5 text-[8.5px] font-black text-red-700">مسدود</span>
                    : <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[8.5px] font-black text-emerald-700">فعال</span>}</td>
                  <td className="px-3 py-2">
                    {u.role !== 'owner' && (
                      <div className="flex gap-1">
                        <button onClick={() => resetPassword(u)} title="بازنشانی رمز" aria-label="بازنشانی رمز"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-brand-900/15 text-brand-800 hover:bg-cream"><KeyRound size={13} /></button>
                        <button onClick={() => toggleBlock(u)} title={u.is_blocked ? 'فعال‌سازی' : 'مسدودسازی'} aria-label={u.is_blocked ? 'فعال‌سازی' : 'مسدودسازی'}
                          className={cx('flex h-8 w-8 items-center justify-center rounded-lg border transition', u.is_blocked ? 'border-emerald-200 text-emerald-700 hover:bg-emerald-50' : 'border-red-200 text-red-600 hover:bg-red-50')}>
                          {u.is_blocked ? <CheckCircle2 size={13} /> : <Ban size={13} />}</button>
                      </div>
                    )}
                  </td>
                </tr>,
                expandedId === u.id && u.role !== 'owner' ? (
                  <tr key={u.id + '-perms'} className="bg-saffron-50/40">
                    <td colSpan={5} className="p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0 text-[9.5px] leading-5 text-brand-900"><b>دسترسی‌های {u.name}</b><br /><span className="text-brand-800/60">مالک هر زمان می‌تواند تیک‌ها را تغییر دهد؛ ذخیره بلافاصله روی سرور اعمال می‌شود.</span></div>
                        <a href={loginUrl(u)} target="_blank" rel="noreferrer" className="flex h-9 max-w-full items-center gap-1.5 overflow-hidden rounded-xl border border-brand-900/15 bg-white px-3 font-mono text-[8.5px] text-brand-900 underline" dir="ltr"><ExternalLink size={12} className="shrink-0" />{loginUrl(u)}</a>
                      </div>
                      <div className="mt-2 grid gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
                        {PERMISSION_FIELDS.map((perm) => {
                          const checked = u.permissions ? !!u.permissions[perm.key] : false
                          const busy = permBusy === u.id + ':' + perm.key
                          return (
                            <label key={perm.key} className="flex items-start gap-2 rounded-2xl border border-brand-900/10 bg-white px-3 py-2 text-[9px] leading-5">
                              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-emerald-700" checked={checked} disabled={!!permBusy} onChange={(e) => setPermission(u, perm.key, e.target.checked)} />
                              <span><b className="block text-brand-950">{perm.label}</b><span className="text-brand-800/60">{perm.hint}</span>{busy && <span className="mr-1 text-brand-800/45">…</span>}</span>
                            </label>
                          )
                        })}
                      </div>
                    </td>
                  </tr>
                ) : null,
              ]))}
              {state === 'ready' && users.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-[10.5px] text-brand-800/55">کاربری ثبت نشده است.</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[8.5px] leading-5 text-brand-800/45">تب «تیم و کاربران» فقط برای مالک است. بلاک کردن بلافاصله اثر می‌گذارد؛ حساب مسدود نه پروفایل می‌بیند نه هیچ عملیاتی انجام می‌دهد.</p>
      </div>
    </div>
  )
}

const fieldCls = 'h-11 w-full rounded-xl border border-brand-900/15 bg-cream px-3 text-[11px] outline-none focus:border-saffron-500'
