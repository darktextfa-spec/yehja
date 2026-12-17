import { useState } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { LogIn, UserPlus, Eye, EyeOff, KeyRound, UserRound, Store, Smartphone, ShieldCheck } from 'lucide-react'
import { useApp } from '../store/AppContext'
import { cx, toFaDigits } from '../lib/format'
import LogoMark from '../components/LogoMark'

export default function Login() {
  const { login, register, toast, loginOtpSend, loginOtpVerify, loginPassword } = useApp()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = params.get('next') ?? '/account'

  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [identifier, setIdentifier] = useState('')
  const [mobile, setMobile] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [error, setError] = useState('')
  const [otpPhone, setOtpPhone] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [otpStep, setOtpStep] = useState<'phone' | 'code'>('phone')
  const [authTab, setAuthTab] = useState<'password' | 'otp'>('password')
  const [pwdPhone, setPwdPhone] = useState('')
  const [pwd, setPwd] = useState('')
  const [pwdError, setPwdError] = useState('')
  const [pwdBusy, setPwdBusy] = useState(false)
  const [otpLoading, setOtpLoading] = useState(false)
  const [otpError, setOtpError] = useState('')
  const isDev = import.meta.env.DEV

  const sendOtp = async () => {
    setOtpError('')
    setOtpLoading(true)
    try {
      const r = await loginOtpSend(otpPhone)
      if (!r.ok) { setOtpError(r.error ?? 'ارسال کد ناموفق بود.'); toast(r.error ?? 'ارسال کد ناموفق بود.', 'warn'); return }
      setOtpStep('code')
    } finally {
      setOtpLoading(false)
    }
  }
  const submitPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPwdError('')
    setPwdBusy(true)
    try {
      const r = await loginPassword(pwdPhone, pwd)
      if (!r.ok) { setPwdError(r.error ?? 'ورود ناموفق بود.'); toast(r.error ?? 'ورود ناموفق بود.', 'warn'); return }
      navigate(next, { replace: true })
    } finally {
      setPwdBusy(false)
    }
  }

  const verifyOtp = async () => {
    setOtpError('')
    setOtpLoading(true)
    try {
      const r = await loginOtpVerify(otpPhone, otpCode)
      if (!r.ok) { setOtpError(r.error ?? 'تأیید ناموفق بود.'); toast(r.error ?? 'تأیید ناموفق بود.', 'warn'); return }
      navigate(next, { replace: true })
    } finally {
      setOtpLoading(false)
    }
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (mode === 'login') {
      const res = login(identifier, password)
      if (!res.ok) { setError(res.error ?? 'خطا در ورود'); return }
      navigate(next, { replace: true })
    } else {
      if (!/^09\d{9}$/.test(mobile.trim())) { setError('شماره موبایل معتبر وارد کنید (مثلاً 09121234567).'); return }
      if (password.length < 6) { setError('رمز عبور حداقل ۶ کاراکتر باشد.'); return }
      const emailGuess = `${mobile.trim()}@yehja.ir`
      const res = register(name || 'کاربر جدید', identifier.trim() || emailGuess, mobile.trim(), password)
      if (!res.ok) { setError(res.error ?? 'خطا در ثبت‌نام'); return }
      navigate(next, { replace: true })
    }
  }

  const fillDemo = (kind: 'user' | 'admin') => {
    setMode('login')
    setIdentifier(kind === 'user' ? 'user@yehja.ir' : 'admin@yehja.ir')
    setPassword(kind === 'user' ? 'user1234' : 'admin1234')
    setError('')
    toast(kind === 'user' ? 'حساب مشتری آزمایشی پر شد — فقط «ورود» را بزنید.' : 'حساب مدیریت پر شد — فقط «ورود» را بزنید.')
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-6 px-4 py-10 md:grid-cols-2">
      {/* پنل برند */}
      <div className="relative hidden flex-col justify-between overflow-hidden rounded-3xl bg-brand-950 p-6 text-cream md:flex">
        <div className="relative">
          <LogoMark size={56} />
          <h1 className="mt-4 text-2xl font-black leading-9">به <span className="text-saffron-400">یه جا</span> خوش آمدید؛<br />همه‌چیز، یه جا</h1>
          <p className="mt-2 text-[11.5px] leading-7 text-cream/75">با حساب کاربری «یه جا» از امکانات زیر استفاده کنید:</p>
          <ul className="mt-3 space-y-2 text-[11px] text-cream/85">
            {['رهگیری سفارش و فاکتور قابل چاپ', 'پرداخت نقدی هنگام تحویل — بدون اینترنتی', 'خرید اقساطی ۴ مرحله‌ای بدون ضامن', 'علاقه‌مندی‌ها، دیدگاه‌ها و پشتیبانی مستقیم'].map((t) => (
              <li key={t} className="flex items-center gap-2"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-saffron-400/20 text-[10px] text-saffron-300">✓</span>{t}</li>
            ))}
          </ul>
        </div>
        {isDev && (
          <div className="relative rounded-2xl border border-white/10 bg-white/5 p-4 text-[9.5px] leading-6 text-cream/60">
            <p className="font-black text-saffron-300">حساب‌های نمایشی (فقط توسعه):</p>
            <p>مشتری ← <code dir="ltr">user@yehja.ir / user1234</code></p>
            <p>مدیر ← <code dir="ltr">admin@yehja.ir / admin1234</code></p>
          </div>
        )}
      </div>

      {/* فرم */}
      <div className="rounded-3xl border border-brand-900/10 bg-white p-6 shadow-card">
        {!isDev && (
          <div className="mb-1">
            <h1 className="flex items-center gap-2 text-base font-black text-brand-950"><Smartphone size={18} className="text-saffron-600" /> ورود / ثبت‌نام با شمارهٔ موبایل</h1>
            <p className="mt-1 text-[10.5px] leading-6 text-brand-800/65">اگر قبلاً ثبت‌نام کرده‌اید با «رمز عبور» وارد شوید؛ عضویت جدید فقط با کد یک‌بارمصرف پیامک انجام می‌شود و بعد از اولین ورود می‌توانید از پروفایل خود رمز بسازید.</p>
            <div className="mt-3 flex rounded-2xl bg-cream p-1" role="tablist" aria-label="روش ورود">
              <button role="tab" aria-selected={authTab === 'password'} onClick={() => setAuthTab('password')}
                className={cx('flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl text-[11.5px] font-black transition', authTab === 'password' ? 'bg-white text-brand-950 shadow-sm' : 'text-brand-800/60')}><KeyRound size={15} /> ورود با رمز</button>
              <button role="tab" aria-selected={authTab === 'otp'} onClick={() => setAuthTab('otp')}
                className={cx('flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl text-[11.5px] font-black transition', authTab === 'otp' ? 'bg-white text-brand-950 shadow-sm' : 'text-brand-800/60')}><Smartphone size={15} /> کد پیامک</button>
            </div>
            {authTab === 'password' ? (
              <form onSubmit={submitPassword} className="mt-4 space-y-3">
                <Field label="شمارهٔ موبایل" icon={<Smartphone size={16} />}>
                  <input value={pwdPhone} onChange={(e) => setPwdPhone(e.target.value)} required inputMode="numeric" maxLength={11} dir="ltr" placeholder="09…" autoComplete="tel" className={inputCls + ' text-left font-mono'} />
                </Field>
                <Field label="رمز عبور" icon={<KeyRound size={16} />}>
                  <div className="relative">
                    <input type={showPass ? 'text' : 'password'} value={pwd} onChange={(e) => setPwd(e.target.value)} required autoComplete="current-password" placeholder="رمز عبور شما" dir="ltr" className={inputCls + ' pl-11 text-left font-mono'} />
                    <button type="button" onClick={() => setShowPass(!showPass)} aria-label={showPass ? 'پنهان کردن رمز' : 'نمایش رمز'} className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-800/50 hover:text-brand-900">{showPass ? <EyeOff size={17} /> : <Eye size={17} />}</button>
                  </div>
                </Field>
                {pwdError && <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-[11px] font-bold text-red-700">{pwdError}</p>}
                <button type="submit" disabled={pwdBusy} className="h-12 w-full rounded-2xl bg-brand-950 text-sm font-black text-saffron-300 transition hover:bg-brand-800 disabled:opacity-60">{pwdBusy ? 'در حال ورود…' : 'ورود به یه جا'}</button>
                <p className="text-center text-[9px] leading-5 text-brand-800/55">هنوز رمزی نساخته‌اید؟ یک‌بار با «کد پیامک» وارد شوید و از پروفایل حساب خود رمز تعریف کنید؛ از دفعه‌های بعد اینجا وارد شوید.</p>
              </form>
            ) : (
              <div className="mt-4">
                {otpStep === 'phone' ? (
                  <div className="flex gap-2">
                    <input value={otpPhone} onChange={(e) => setOtpPhone(e.target.value)} inputMode="numeric" maxLength={11} placeholder="09…" dir="ltr" aria-label="شماره موبایل"
                      className="h-11 flex-1 rounded-2xl border border-brand-900/15 bg-cream px-3 text-left font-mono text-[12px] outline-none focus:border-brand-800" />
                    <button onClick={sendOtp} disabled={otpLoading}
                      className="h-11 rounded-2xl bg-brand-950 px-4 text-[11px] font-black text-saffron-300 transition hover:bg-brand-800 disabled:opacity-60">
                      {otpLoading ? '…' : 'ارسال کد'}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <input value={otpCode} onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" placeholder="کد ۶ رقمی" dir="ltr" autoComplete="one-time-code" aria-label="کد یک‌بارمصرف"
                      className="h-12 w-full rounded-2xl border border-brand-900/15 bg-cream px-3 text-center font-mono text-[15px] tracking-[0.5em] outline-none focus:border-brand-800" />
                    <button onClick={verifyOtp} disabled={otpLoading || otpCode.length < 4}
                      className="flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl bg-brand-950 text-[11.5px] font-black text-saffron-300 transition hover:bg-brand-800 disabled:opacity-60">
                      <ShieldCheck size={15} /> {otpLoading ? '…' : 'تأیید و ورود'}
                    </button>
                    <button onClick={() => { setOtpStep('phone'); setOtpCode(''); setOtpError('') }} className="w-full text-center text-[9.5px] font-bold text-brand-800/55 hover:text-brand-900">تغییر شماره موبایل</button>
                  </div>
                )}
                {otpError && <p role="alert" className="mt-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-2 text-[10px] font-bold text-red-700">{otpError}</p>}
                <p className="mt-2 text-center text-[9px] leading-5 text-brand-800/55">اگر کد نرسید، چند لحظه صبر کنید و دوباره «ارسال کد» را بزنید.</p>
              </div>
            )}
          </div>
        )}
        {isDev && (
        <div className="flex rounded-2xl bg-cream p-1" role="tablist" aria-label="ورود یا ثبت‌نام">
          <button role="tab" aria-selected={mode === 'login'} onClick={() => setMode('login')}
            className={cx('flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl text-[12px] font-black transition', mode === 'login' ? 'bg-white text-brand-950 shadow-sm' : 'text-brand-800/60')}><LogIn size={16} /> ورود</button>
          <button role="tab" aria-selected={mode === 'register'} onClick={() => setMode('register')}
            className={cx('flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl text-[12px] font-black transition', mode === 'register' ? 'bg-white text-brand-950 shadow-sm' : 'text-brand-800/60')}><UserPlus size={16} /> ثبت‌نام</button>
        </div>

        )}
        {isDev && (
        <form onSubmit={submit} className="mt-5 space-y-3">
          {mode === 'register' && (
            <Field label="نام و نام خانوادگی" icon={<UserRound size={16} />}>
              <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="مثلاً سارا محمدی" className={inputCls} />
            </Field>
          )}
          <Field label={mode === 'login' ? 'ایمیل یا شماره موبایل' : 'ایمیل (اختیاری)'} icon={<KeyRound size={16} />}>
            <input value={identifier} onChange={(e) => setIdentifier(e.target.value)} required={mode === 'login'} placeholder={mode === 'login' ? 'ایمیل یا شماره موبایل' : 'you@example.com'} dir="ltr" className={inputCls + ' text-left font-mono'} />
          </Field>
          {mode === 'register' && (
            <Field label="شماره موبایل *" icon={<span className="text-[13px]">📱</span>}>
              <input value={mobile} onChange={(e) => setMobile(e.target.value)} required placeholder="09121234567" dir="ltr" inputMode="numeric" maxLength={11} className={inputCls + ' text-left font-mono'} />
            </Field>
          )}
          <Field label="رمز عبور" icon={<KeyRound size={16} />}>
            <div className="relative">
              <input type={showPass ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="حداقل ۶ کاراکتر" dir="ltr" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} className={inputCls + ' pl-11 text-left font-mono'} />
              <button type="button" onClick={() => setShowPass(!showPass)} aria-label={showPass ? 'پنهان کردن رمز' : 'نمایش رمز'} className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-800/50 hover:text-brand-900">{showPass ? <EyeOff size={17} /> : <Eye size={17} />}</button>
            </div>
          </Field>

          {error && <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-[11px] font-bold text-red-700">{error}</p>}

          <button type="submit" className="h-12 w-full rounded-2xl bg-brand-950 text-sm font-black text-saffron-300 transition hover:bg-brand-800">
            {mode === 'login' ? 'ورود به یه جا' : 'ساخت حساب کاربری'}
          </button>
        </form>
        )}

        {isDev && (
        <div className="mt-4 border-t border-dashed border-brand-900/15 pt-4">
          <p className="mb-2 flex items-center justify-center gap-1.5 text-center text-[10px] font-bold text-brand-800/60"><Smartphone size={13} /> ورود با کد پیامک (واقعی)</p>
          {otpStep === 'phone' ? (
            <div className="flex gap-2">
              <input value={otpPhone} onChange={(e) => setOtpPhone(e.target.value)} inputMode="numeric" maxLength={11} placeholder="09121234567" dir="ltr" aria-label="شماره موبایل"
                className="h-11 flex-1 rounded-2xl border border-brand-900/15 bg-cream px-3 text-left font-mono text-[12px] outline-none focus:border-brand-800" />
              <button onClick={sendOtp} disabled={otpLoading}
                className="h-11 rounded-2xl bg-brand-950 px-4 text-[11px] font-black text-saffron-300 transition hover:bg-brand-800 disabled:opacity-60">
                {otpLoading ? '…' : 'ارسال کد'}
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <input value={otpCode} onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" placeholder="کد ۶ رقمی" dir="ltr" autoComplete="one-time-code" aria-label="کد یک‌بارمصرف"
                className="h-12 w-full rounded-2xl border border-brand-900/15 bg-cream px-3 text-center font-mono text-[15px] tracking-[0.5em] outline-none focus:border-brand-800" />
              <button onClick={verifyOtp} disabled={otpLoading || otpCode.length < 4}
                className="flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl bg-brand-950 text-[11.5px] font-black text-saffron-300 transition hover:bg-brand-800 disabled:opacity-60">
                <ShieldCheck size={15} /> {otpLoading ? '…' : 'تأیید و ورود'}
              </button>
              <button onClick={() => { setOtpStep('phone'); setOtpCode(''); setOtpError('') }} className="w-full text-center text-[9.5px] font-bold text-brand-800/55 hover:text-brand-900">تغییر شماره موبایل</button>
            </div>
          )}
          {otpError && <p role="alert" className="mt-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-2 text-[10px] font-bold text-red-700">{otpError}</p>}
        </div>
        )}

        {isDev && (
        <div className="mt-4 border-t border-dashed border-brand-900/15 pt-4">
          <p className="mb-2 text-center text-[10px] font-bold text-brand-800/60">ورود سریع با حساب آزمایشی (فقط توسعه):</p>
          <div className="flex gap-2">
            <button onClick={() => fillDemo('user')} className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-brand-800/20 bg-brand-50 py-2.5 text-[10.5px] font-black text-brand-900 transition hover:bg-brand-100"><UserRound size={15} /> حساب مشتری</button>
            <button onClick={() => fillDemo('admin')} className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-saffron-600/30 bg-saffron-400/15 py-2.5 text-[10.5px] font-black text-saffron-700 transition hover:bg-saffron-400/25"><Store size={15} /> حساب مدیر</button>
          </div>
        </div>
        )}
        <p className="mt-4 text-center text-[9px] leading-5 text-brand-800/50">با ورود شما، <Link to="/terms" className="underline">قوانین و مقررات یه جا</Link> را می‌پذیرید. {toFaDigits('۱۴۰۴')}</p>
      </div>
    </div>
  )
}

const inputCls = 'h-12 w-full rounded-2xl border border-brand-900/15 bg-cream px-4 text-[13px] outline-none transition focus:border-saffron-500 focus:ring-2 focus:ring-saffron-400/40'

function Field({ label, icon, children }: { label: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 flex items-center gap-1.5 text-[10.5px] font-black text-brand-900/80">{icon}{label}</span>
      {children}
    </label>
  )
}
