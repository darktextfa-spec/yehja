// Admin API for Yehja store — owner-only management + self-service profile API.
// Auth: caller presents a Supabase Auth access_token (phone OTP). Verified via /auth/v1/user.
// Management actions require yehja_users.role === 'owner' (row matched by auth_user_id).
// profile_* actions work for any signed-in user; each can only read/update their own row.
// Written without regex escapes so the JSON payload needs no manual escaping.

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const ALLOWED_ORIGINS = new Set([
  'https://yehja.ir',
  'https://www.yehja.ir',
])

function corsFor(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? ''
  return {
    ...(ALLOWED_ORIGINS.has(origin)
      ? { 'Access-Control-Allow-Origin': origin }
      : {}),
    'Access-Control-Allow-Headers': 'authorization, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    Vary: 'Origin',
  }
}
const jsonWith = (c: Record<string, string>, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...c, 'Content-Type': 'application/json; charset=utf-8' } })

function normalizePhone(p?: string | null): string | null {
  if (!p) return null
  let s = String(p).replace(/[^0-9+]/g, '')
  if (s.startsWith('+98')) s = '0' + s.slice(3)
  else if (s.startsWith('98')) s = '0' + s.slice(2)
  if (s.length === 11 && s.startsWith('09')) return s
  return null
}

function bearerToken(req: Request): string {
  const raw = req.headers.get('authorization') || ''
  if (raw.length > 7 && raw.slice(0, 7).toLowerCase() === 'bearer ') return raw.slice(7).trim()
  return ''
}

const svcHeaders = { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' }

async function rest(path: string, init?: RequestInit): Promise<Response> {
  return fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: { ...svcHeaders, ...(init?.headers ?? {}) } })
}


// ---------- Resend transactional email (owner-only actions + order status hooks) ----------
const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY') ?? ''
const RESEND_FROM = Deno.env.get('RESEND_FROM') ?? 'onboarding@resend.dev'
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const cleanSubject = (s: unknown) => String(s ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, 180)
const msgToHtml = (m: string) => esc(m).slice(0, 5000).replace(/\n/g, '<br>')

function emailShell(title: string, bodyHtml: string): string {
  return '<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;background:#f4efe4;padding:28px 12px">'
    + '<div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e5dcc8">'
    + '<div style="background:#101828;padding:16px 22px;color:#f6c453;font-size:20px;font-weight:800">یه<span style="color:#fda12b">جا</span>'
    + '<span style="display:block;font-size:10px;color:#cbd5e1;font-weight:400;margin-top:2px">فروشگاه اینترنتی یه جا</span></div>'
    + '<div style="padding:22px;color:#1f2937;font-size:13px;line-height:1.9"><h1 style="font-size:16px;margin:0 0 12px;color:#101828">' + esc(title) + '</h1>' + bodyHtml + '</div>'
    + '<div style="border-top:1px solid #eee5d3;padding:12px 22px;font-size:10px;color:#8a7d63">این ایمیل به‌صورت خودکار از طرف yehja.ir ارسال شده است.</div>'
    + '</div></div>'
}

async function sendResend(to: string[], subject: string, html: string): Promise<{ ok: boolean; id?: string; error?: string }> {
  if (!RESEND_API_KEY) return { ok: false, error: 'RESEND_API_KEY تنظیم نشده است' }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + RESEND_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: 'یه جا <' + RESEND_FROM + '>', to, subject, html }),
  })
  const body = await res.json().catch(() => ({} as Record<string, unknown>))
  if (!res.ok) return { ok: false, error: String((body as Record<string, unknown>)?.message ?? (body as Record<string, unknown>)?.error ?? ('resend http ' + res.status)).slice(0, 300) }
  return { ok: true, id: String((body as Record<string, unknown>)?.id ?? '') }
}

async function logEmail(to: string, subject: string, event: string, status: string, error?: string | null) {
  try {
    await rest('yehja_email_logs', {
      method: 'POST',
      body: JSON.stringify({ to_addr: String(to).slice(0, 320), subject: String(subject).slice(0, 200), event, status, error: error ? String(error).slice(0, 500) : null }),
      headers: { Prefer: 'return=minimal' },
    })
  } catch (e) { console.error('email log failed', e) }
}

const STATUS_EMAILS: Record<string, (orderNumber: string) => { subject: string; body: string }> = {
  paid: (n) => ({ subject: `سفارش ${n} با موفقیت ثبت شد`, body: `<p>سفارش شما با شمارهٔ <b>${esc(n)}</b> پرداخت و ثبت شد. به‌زودی پردازش آن آغاز می‌شود.</p>` }),
  processing: (n) => ({ subject: `سفارش ${n} در حال پردازش است`, body: `<p>تیم یه جا در حال آماده‌سازی سفارش شمارهٔ <b>${esc(n)}</b> است.</p>` }),
  shipped: (n) => ({ subject: `سفارش ${n} ارسال شد`, body: `<p>سفارش شمارهٔ <b>${esc(n)}</b> تحویل پست شد. شمارهٔ رهگیری را می‌توانید در صفحهٔ سفارش‌های حساب خود ببینید.</p>` }),
  delivered: (n) => ({ subject: `سفارش ${n} تحویل داده شد`, body: `<p>سفارش شمارهٔ <b>${esc(n)}</b> به شما تحویل داده شد. از خرید شما ممنونیم — نظرتان دربارهٔ محصولات، تجربهٔ دیگر مشتریان را بهتر می‌کند.</p>` }),
}

async function maybeSendOrderEmail(orderId: string, newStatus: string) {
  try {
    const tpl = STATUS_EMAILS[newStatus]
    if (!tpl) return
    const sRes = await rest('yehja_settings?id=eq.main&select=data&limit=1')
    const sRows = sRes.ok ? await sRes.json() : []
    if (sRows?.[0]?.data?.orderEmailNotifications === false) return
    const oRes = await rest('yehja_orders?select=id,order_number,user_id&id=eq.' + encodeURIComponent(orderId) + '&limit=1')
    const oRows = oRes.ok ? await oRes.json() : []
    const order = oRows?.[0]
    if (!order) return
    const orderNumber = String(order.order_number ?? order.id ?? '')
    let email: string | null = null
    if (order.user_id) {
      const uRes = await rest('yehja_users?select=email&id=eq.' + encodeURIComponent(String(order.user_id)) + '&limit=1')
      const uRows = uRes.ok ? await uRes.json() : []
      email = uRows?.[0]?.email ?? null
    }
    if (!email || !EMAIL_RE.test(email) || email.endsWith('@otp.yehja.ir')) {
      await logEmail(email ?? '(none)', '', 'order_' + newStatus, 'skipped_no_recipient')
      return
    }
    const t = tpl(orderNumber)
    const html = emailShell(t.subject, t.body)
    const r = await sendResend([email], t.subject, html)
    await logEmail(email, t.subject, 'order_' + newStatus, r.ok ? 'sent' : 'failed', r.ok ? null : r.error ?? 'unknown')
  } catch (e) {
    console.error('order email failed', e)
  }
}

const WELCOME_EMAIL = (name: string) => ({
  subject: 'به یه جا خوش آمدید!',
  body:
    '<p>سلام ' + esc(name) + ' عزیز،</p>'
    + '<p>به فروشگاه اینترنتی «یه جا» خوش آمدید. از لحظهٔ ثبت‌نام، همه‌چیز اینجا در اختیارتان است: ساعت هوشمند و بازار کیف (تک و عمده) با قیمت واقعی، ارسال مطمئن به سراسر کشور (۵ تا ۷ روز کاری)، ضمانت اصالت و ۷ روز مهلت تست.</p>'
    + '<p>برای پیگیری سفارش‌ها: حساب من ← سفارش‌های من · برای سؤال و پشتیبانی: تلفن ۰۹۹۲۴۹۶۵۲۰۵ یا ایمیل support@yehja.ir (شنبه تا پنجشنبه، تایم اداری)</p>'
    + '<p><a href="https://yehja.ir" style="color:#b45309;font-weight:bold">مشاهدهٔ فروشگاه ←</a></p>',
})

const COLS = 'id,auth_user_id,phone,name,first_name,last_name,email,role,wallet_balance,is_blocked,province,city,address,postal_code'

// Look up the caller profile by EXACT auth link only. Never rebind by phone:
// management access is granted solely from the row stored with this auth_user_id + owner role.
async function findProfile(userId: string) {
  const r1 = await rest(`yehja_users?select=${COLS}&auth_user_id=eq.${userId}&limit=1`)
  const rows1 = r1.ok ? await r1.json() : []
  return rows1[0] ?? null
}

async function autoProvision(userId: string, phone: string) {
  // self-service signups are always plain customers; staff roles are granted explicitly
  const row: Record<string, unknown> = {
    id: userId,
    auth_user_id: userId,
    phone,
    name: 'کاربر ' + phone.slice(-4),
    role: 'customer',
    wallet_balance: 0,
    data: {},
  }
  const r = await rest('yehja_users', { method: 'POST', body: JSON.stringify(row), headers: { Prefer: 'return=representation' } })
  const rows = r.ok ? await r.json() : []
  if (!r.ok || rows.length !== 1) throw new Error('profile provision failed: ' + r.status)
  return rows[0]
}

async function authenticate(req: Request, c: Record<string, string>) {
  const token = bearerToken(req)
  const json = (b: unknown, st = 200) => jsonWith(c, b, st)
  if (!token) return { error: json({ error: 'missing token' }, 401) as Response }
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: ANON_KEY, Authorization: `Bearer ${token}` } })
  if (!res.ok) return { error: json({ error: 'invalid token' }, 401) }
  const user = await res.json()
  const phone = normalizePhone(user?.phone)
  if (!phone) return { error: json({ error: 'no phone on account' }, 403) }
  let profile = await findProfile(String(user.id))
  if (!profile) profile = await autoProvision(String(user.id), phone)
  return { user, phone, profile, token }
}

const pub = (p: Record<string, unknown>) => ({
  id: p.id,
  phone: p.phone ?? null,
  name: p.name ?? '',
  first_name: p.first_name ?? '',
  last_name: p.last_name ?? '',
  email: p.email ?? '',
  role: p.role ?? 'customer',
  wallet_balance: Number(p.wallet_balance ?? 0),
  is_blocked: !!p.is_blocked,
  province: p.province ?? '',
  city: p.city ?? '',
  address: p.address ?? '',
  postal_code: p.postal_code ?? '',
})

const s = (v: unknown, max: number): string | undefined =>
  typeof v === 'string' ? v.trim().slice(0, max) : undefined

// Normalize Persian and Arabic digits to ASCII.
const FA_D = '۰۱۲۳۴۵۶۷۸۹'
const AR_D = '٠١٢٣٤٥٦٧٨٩'
const toAsciiDigits = (input: string): string =>
  [...input].map((ch) => {
    const fa = FA_D.indexOf(ch)
    if (fa >= 0) return String(fa)
    const ar = AR_D.indexOf(ch)
    if (ar >= 0) return String(ar)
    return ch
  }).join('')

const POSTAL_RE = /^[0-9]{10}$/
// Returns undefined for non-string input, '' to clear, the 10-digit string when valid, null when invalid.
const cleanPostal = (v: unknown): string | null | undefined => {
  if (typeof v !== 'string') return undefined
  const d = toAsciiDigits(v).trim().replace(/-/g, '').replace(/ /g, '')
  if (!d) return ''
  return POSTAL_RE.test(d) ? d : null
}

const isEmail = (e: string): boolean => {
  if (e.length > 254) return false
  const at = e.indexOf('@')
  if (at <= 0 || at !== e.lastIndexOf('@')) return false
  const local = e.slice(0, at)
  const domain = e.slice(at + 1)
  if (!local || !domain) return false
  if (local.includes(' ') || domain.includes(' ')) return false
  const dot = domain.lastIndexOf('.')
  if (dot <= 0 || dot >= domain.length - 2) return false
  for (const label of domain.split('.')) {
    if (!label || label.startsWith('-') || label.endsWith('-')) return false
  }
  return true
}

Deno.serve(async (req: Request) => {
  const cors = corsFor(req)
  const json = (b: unknown, st = 200) => jsonWith(cors, b, st)

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })

  const url = new URL(req.url)
  const action = url.searchParams.get('action') || 'health'
  if (action === 'health') return json({ ok: true, service: 'yehja-admin-api' })

  // Public, read-only storefront facts for the guest assistant. Whitelisted keys only — never secrets.
  if (action === 'store_info' && req.method === 'GET') {
    const [miscRes, setRes] = await Promise.all([
      rest('yehja_misc?key=in.(faqs,shippingMethods)&select=key,data'),
      rest('yehja_settings?id=eq.main&select=data&limit=1'),
    ])
    const miscRows = (miscRes.ok ? await miscRes.json() : []) as { key: string; data: unknown }[]
    const setRows = setRes.ok ? await setRes.json() : []
    const sd = (setRows?.[0]?.data ?? {}) as Record<string, unknown>
    const str = (v: unknown, m: number) => (typeof v === 'string' ? v.slice(0, m) : (typeof v === 'number' ? String(v).slice(0, m) : ''))
    const arr = (k: string, max: number) => { const r = miscRows.find((x) => x.key === k); return Array.isArray(r?.data) ? (r.data as unknown[]).slice(0, max) : [] }
    return json({
      store: {
        storeName: str(sd.storeName, 60), slogan: str(sd.slogan, 120),
        supportMobile: str(sd.supportMobile, 20), supportHoursText: str(sd.supportHoursText, 80),
        email: str(sd.email, 80), phone: str(sd.phone, 20), address: str(sd.address, 200),
        deliveryEstimateText: str(sd.deliveryEstimateText, 120),
        announcementBar: str(sd.announcementBar, 200), announcementEnabled: sd.announcementEnabled !== false,
        freeShippingThreshold: Number(sd.freeShippingThreshold ?? 0) || 0,
        defaultShippingCost: Number(sd.defaultShippingCost ?? 0) || 0,
        faqs: arr('faqs', 40),
        shippingMethods: arr('shippingMethods', 12),
      },
    })
  }

  let authRes: { error?: Response; user?: { id: string }; phone?: string; profile?: Record<string, unknown>; token?: string }
  try {
    authRes = await authenticate(req, cors)
  } catch (err) {
    console.error('authenticate failed', err)
    return json({ error: 'auth failed' }, 500)
  }
  if (authRes.error) return authRes.error
  const { user, phone, profile, token } = authRes as { user: { id: string }; phone: string; profile: Record<string, unknown>; token: string }
  const blocked = !!profile?.is_blocked

  try {
    // ---------------- خودکار: خوشامدگویی و تأیید ثبت سفارش (هر کاربر واردشده؛ idempotent) ----------------
    if (action === 'email_welcome' && req.method === 'POST') {
      const sRes = await rest('yehja_settings?id=eq.main&select=data&limit=1')
      const sRows = sRes.ok ? await sRes.json() : []
      if (sRows?.[0]?.data?.welcomeEmailNotifications === false) return json({ sent: false, reason: 'disabled' })
      const email = String(profile.email ?? '').trim().toLowerCase()
      if (!EMAIL_RE.test(email) || email.endsWith('@otp.yehja.ir')) return json({ sent: false, reason: 'no_email' })
      const lRes = await rest(`yehja_email_logs?select=id&to_addr=eq.${encodeURIComponent(email)}&event=eq.welcome&limit=1`)
      const lRows = lRes.ok ? await lRes.json() : []
      if (lRows.length > 0) return json({ sent: false, reason: 'already' })
      const nm = String(profile.first_name || profile.name || 'دوست عزیز').slice(0, 80)
      const tpl = WELCOME_EMAIL(nm)
      const html = emailShell(tpl.subject, tpl.body)
      const r = await sendResend([email], tpl.subject, html)
      await logEmail(email, tpl.subject, 'welcome', r.ok ? 'sent' : 'failed', r.ok ? null : r.error)
      if (!r.ok) return json({ sent: false, reason: 'send_failed', error: r.error ?? null })
      return json({ sent: true })
    }
    if (action === 'email_order_received' && req.method === 'POST') {
      const body = await req.json().catch(() => ({} as Record<string, unknown>))
      const oid = s(body?.id, 64)
      if (!oid) return json({ error: 'id required' }, 400)
      const sRes = await rest('yehja_settings?id=eq.main&select=data&limit=1')
      const sRows = sRes.ok ? await sRes.json() : []
      if (sRows?.[0]?.data?.orderEmailNotifications === false) return json({ sent: false, reason: 'disabled' })
      const oRes = await rest(`yehja_orders?select=id,order_number,user_id&id=eq.${encodeURIComponent(oid)}&limit=1`)
      const oRows = oRes.ok ? await oRes.json() : []
      const order = oRows?.[0]
      if (!order) return json({ sent: false, reason: 'not_found' })
      const role = String(profile.role ?? 'customer')
      const staff = role === 'owner' || role === 'admin'
      if (!staff && String(order.user_id) !== String(profile.id)) return json({ error: 'forbidden' }, 403)
      let email: string | null = null
      if (order.user_id) {
        const uRes = await rest(`yehja_users?select=email&id=eq.${encodeURIComponent(String(order.user_id))}&limit=1`)
        const uRows = uRes.ok ? await uRes.json() : []
        email = uRows?.[0]?.email ?? null
      }
      const oe = String(email ?? '').trim().toLowerCase()
      const orderNumber = String(order.order_number ?? order.id)
      const ev = 'order_received:' + orderNumber
      if (!EMAIL_RE.test(oe) || oe.endsWith('@otp.yehja.ir')) { await logEmail(oe || '(none)', '', ev, 'skipped_no_recipient'); return json({ sent: false, reason: 'no_email' }) }
      const lRes = await rest(`yehja_email_logs?select=id&to_addr=eq.${encodeURIComponent(oe)}&event=eq.${encodeURIComponent(ev)}&limit=1`)
      const lRows = lRes.ok ? await lRes.json() : []
      if (lRows.length > 0) return json({ sent: false, reason: 'already' })
      const subject = `سفارش ${orderNumber} دریافت شد`
      const bodyHtml =
        '<p>سفارش شما با شمارهٔ <b>' + esc(orderNumber) + '</b> با موفقیت ثبت شد و در صف پردازش قرار گرفت. منتظر پیامک «آماده‌سازی» باشید.</p>'
        + '<p>جزئیات و پیگیری سفارش: حساب من ← سفارش‌های من. پرداخت هنگام تحویل انجام می‌شود.</p>'
        + '<p>سؤالی دارید؟ ۰۹۹۲۴۹۶۵۲۰۵ — support@yehja.ir (شنبه تا پنجشنبه، تایم اداری)</p>'
      const html = emailShell(subject, bodyHtml)
      const r = await sendResend([oe], subject, html)
      await logEmail(oe, subject, ev, r.ok ? 'sent' : 'failed', r.ok ? null : r.error)
      if (!r.ok) return json({ sent: false, reason: 'send_failed', error: r.error ?? null })
      return json({ sent: true })
    }

    // ---------------- self-service profile (any signed-in user) ----------------
    if (action === 'profile_get' && req.method === 'GET') {
      if (blocked) return json({ error: 'blocked' }, 403)
      return json({ profile: pub(profile) })
    }

    if (action === 'profile_update' && req.method === 'POST') {
      if (blocked) return json({ error: 'blocked' }, 403)
      const body = await req.json().catch(() => ({}))
      const patch: Record<string, unknown> = {}
      const f = s(body?.first_name, 80)
      const l = s(body?.last_name, 80)
      const prov = s(body?.province, 80)
      const city = s(body?.city, 80)
      const addr = s(body?.address, 500)
      if (f !== undefined) patch.first_name = f
      if (l !== undefined) patch.last_name = l
      if (prov !== undefined) patch.province = prov
      if (city !== undefined) patch.city = city
      if (addr !== undefined) patch.address = addr
      if (f !== undefined || l !== undefined) {
        const nf = f ?? String(profile.first_name ?? '')
        const nl = l ?? String(profile.last_name ?? '')
        const full = `${nf} ${nl}`.trim()
        if (full) patch.name = full
      }
      if (body?.email !== undefined) {
        const e = typeof body.email === 'string' ? body.email.trim() : ''
        if (!e) patch.email = null
        else if (!isEmail(e)) return json({ error: 'ایمیل معتبر نیست.' }, 400)
        else patch.email = e
      }
      if (body?.postal_code !== undefined) {
        const p = cleanPostal(body.postal_code)
        if (p === null) return json({ error: 'کدپستی باید ۱۰ رقم باشد.' }, 400)
        patch.postal_code = p ? p : null
      }
      if (Object.keys(patch).length === 0) return json({ error: 'چیزی برای ذخیره نیست.' }, 400)
      const res = await rest(`yehja_users?auth_user_id=eq.${user.id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
        headers: { Prefer: 'return=representation' },
      })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('profile update failed: ' + res.status)
      return json({ profile: pub(rows[0]) })
    }

    if (action === 'profile_sync_phone' && req.method === 'POST') {
      if (blocked) return json({ error: 'blocked' }, 403)
      // Re-read the live auth user (DB lookup, not JWT claims) — accurate right after a phone change.
      const rfresh = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: ANON_KEY, Authorization: `Bearer ${token}` } })
      const fresh = rfresh.ok ? await rfresh.json() : null
      const freshPhone = normalizePhone(fresh?.phone)
      if (!freshPhone) return json({ error: 'شمارهٔ جدید در حساب Auth ثبت نشد.' }, 400)
      if (freshPhone === profile.phone) return json({ ok: true, phone: freshPhone, profile: pub(profile) })
      const upd = await rest(`yehja_users?auth_user_id=eq.${user.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ phone: freshPhone }),
        headers: { Prefer: 'return=representation' },
      })
      const updRows = upd.ok ? await upd.json() : []
      if (!upd.ok || updRows.length !== 1) return json({ error: 'sync failed' }, 500)
      return json({ ok: true, phone: freshPhone, profile: pub(updRows[0]) })
    }

    // ---------------- self-service: own order tracking (assistant) ----------------
    if (action === 'my_orders' && req.method === 'GET') {
      if (blocked) return json({ error: 'blocked' }, 403)
      const res = await rest('yehja_orders?select=id,order_number,total_amount,status,payment_status,created_at,data&customer_phone=eq.' + encodeURIComponent(phone) + '&order=created_at.desc&limit=5')
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      const rows = (await res.json()) as { id: string; order_number: string | null; total_amount: number | null; status: string | null; payment_status: string | null; created_at: string; data: Record<string, unknown> | null }[]
      const orders = rows.map((o) => ({
        id: o.id,
        order_number: o.order_number ?? '',
        total_amount: Number(o.total_amount ?? 0),
        status: o.status ?? 'pending',
        payment_status: o.payment_status ?? 'pending',
        created_at: o.created_at,
        items: (Array.isArray(o?.data?.items) ? (o.data!.items as unknown[]) : []).slice(0, 20).map((it) => {
          const r = it as Record<string, unknown>
          return { title: String(r?.title ?? '').slice(0, 120), qty: Number(r?.qty ?? 1) || 1 }
        }),
      }))
      return json({ orders })
    }

    // ---------------- management (role-aware) ----------------
    const role = String(profile?.role ?? 'customer')
    const isOwner = role === 'owner'
    const isAdmin = isOwner || role === 'admin'
    const isSeller = role === 'seller'
    if (!isOwner && !isAdmin && !isSeller) return json({ error: 'forbidden' }, 403)
    const TEAM_ACTIONS = new Set(['team_list', 'team_create', 'team_update', 'team_set_blocked', 'team_set_role', 'team_reset_password'])
    if (TEAM_ACTIONS.has(action) && !isOwner) return json({ error: 'forbidden: owner only' }, 403)
    const OWNER_ONLY = new Set(['misc_get', 'misc_set', 'settings_get', 'settings_patch', 'sms_logs_list', 'security_events_list', 'email_status', 'email_send', 'email_broadcast', 'email_broadcast_count', 'email_logs_list'])
    if (OWNER_ONLY.has(action) && !isOwner) return json({ error: 'forbidden: owner only' }, 403)
    const ADMIN_STORE = new Set(['categories_list', 'category_save', 'category_toggle', 'coupons_list', 'coupon_save', 'coupon_toggle', 'coupon_delete', 'reviews_list', 'review_set_status', 'review_delete'])
    if (ADMIN_STORE.has(action) && !isAdmin) return json({ error: 'forbidden: staff only' }, 403)

    if (req.method === 'GET' && action === 'stats') {
      if (!isAdmin) return json({ error: 'forbidden' }, 403)
      const [ordersRes, productsRes, pendingRes] = await Promise.all([
        rest('yehja_orders?select=total_amount'),
        rest('yehja_products?select=id'),
        rest('yehja_orders?select=id&status=eq.pending'),
      ])
      if (!ordersRes.ok || !productsRes.ok || !pendingRes.ok) throw new Error('rest failure')
      const orders = (await ordersRes.json()) as { total_amount: number | null }[]
      const products = (await productsRes.json()) as { id: string }[]
      const pending = (await pendingRes.json()) as { id: string }[]
      const revenue = orders.reduce((s2, r) => s2 + Number(r.total_amount ?? 0), 0)
      return json({ orders: orders.length, revenue, products: products.length, pending: pending.length })
    }

    if (req.method === 'GET' && action === 'orders') {
      const limit = Math.min(Number(url.searchParams.get('limit') ?? '100') || 100, 200)
      const status = url.searchParams.get('status')
      let path = 'yehja_orders?select=id,order_number,user_id,customer_name,customer_phone,total_amount,payment_provider,payment_status,status,data,created_at,updated_at&order=created_at.desc&limit=' + limit
      if (status && status !== 'all') path += '&status=eq.' + encodeURIComponent(status)
      const res = await rest(path)
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      return json({ orders: await res.json() })
    }

    if (req.method === 'POST' && action === 'update_order') {
      const body = await req.json().catch(() => ({}))
      const allowed = ['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded']
      if (!body?.id || !allowed.includes(body?.status)) return json({ error: 'id and a valid status are required' }, 400)
      if (!isAdmin && !['processing', 'shipped', 'delivered'].includes(String(body.status))) {
        return json({ error: 'forbidden: seller can only set processing, shipped or delivered' }, 403)
      }
      const oid = encodeURIComponent(String(body.id))
      const prevRes = await rest('yehja_orders?select=status&id=eq.' + oid + '&limit=1')
      const prevRows = prevRes.ok ? await prevRes.json() : []
      const prevStatus = String(prevRows?.[0]?.status ?? '')
      const res = await rest('yehja_orders?id=eq.' + oid, {
        method: 'PATCH',
        body: JSON.stringify({ status: body.status, updated_at: new Date().toISOString() }),
        headers: { Prefer: 'return=minimal' },
      })
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      if (prevStatus !== String(body.status)) await maybeSendOrderEmail(String(body.id), String(body.status))
      return json({ ok: true })
    }

    if (req.method === 'POST' && action === 'update_order_data') {
      const body = await req.json().catch(() => ({}))
      if (!body?.id) return json({ error: 'id is required' }, 400)
      const id = encodeURIComponent(String(body.id))
      const readRes = await rest('yehja_orders?select=data&id=eq.' + id)
      if (!readRes.ok) throw new Error('rest failure: ' + readRes.status)
      const rows = (await readRes.json()) as { data: Record<string, unknown> | null }[]
      const merged = { ...(rows[0]?.data ?? {}) }
      if (typeof body.trackingCode === 'string') merged['trackingCode'] = body.trackingCode.trim().slice(0, 64)
      if (typeof body.note === 'string') merged['note_internal'] = body.note.trim().slice(0, 500)
      const res = await rest('yehja_orders?id=eq.' + id, {
        method: 'PATCH',
        body: JSON.stringify({ data: merged, updated_at: new Date().toISOString() }),
        headers: { Prefer: 'return=minimal' },
      })
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      return json({ ok: true })
    }

    if (req.method === 'GET' && action === 'products') {
      const q = (url.searchParams.get('q') || '').trim()
      let path = 'yehja_products?select=id,title,price,stock,category_id,is_active,featured,updated_at&order=updated_at.desc&limit=200'
      if (q) path += '&title=ilike.*' + encodeURIComponent(q) + '*'
      const res = await rest(path)
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      return json({ products: await res.json() })
    }

    if (req.method === 'POST' && action === 'update_product') {
      const body = await req.json().catch(() => ({}))
      if (!body?.id) return json({ error: 'id is required' }, 400)
      const id = encodeURIComponent(String(body.id))
      const newPrice = body.price !== undefined ? Math.max(0, Math.round(Number(body.price)) || 0) : undefined
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() }
      if (newPrice !== undefined) patch['price'] = newPrice
      if (body.stock !== undefined) patch['stock'] = Math.max(0, Math.round(Number(body.stock)) || 0)
      if (typeof body.title === 'string' && body.title.trim()) patch['title'] = body.title.trim()
      if (typeof body.category_id === 'string' && body.category_id.trim()) patch['category_id'] = body.category_id.trim()
      if (typeof body.is_active === 'boolean') patch['is_active'] = body.is_active
      if (typeof body.featured === 'boolean') patch['featured'] = body.featured
      if (newPrice !== undefined) {
        const readRes = await rest('yehja_products?select=data&id=eq.' + id)
        if (!readRes.ok) throw new Error('rest failure: ' + readRes.status)
        const rows = (await readRes.json()) as { data: Record<string, unknown> | null }[]
        patch['data'] = { ...(rows[0]?.data ?? {}), listPrice: newPrice }
      }
      if (!isAdmin) {
        for (const k of Object.keys(patch)) {
          if (!['price', 'stock', 'is_active', 'updated_at', 'data'].includes(k)) delete patch[k]
        }
      }
      const res = await rest('yehja_products?id=eq.' + id, {
        method: 'PATCH',
        body: JSON.stringify(patch),
        headers: { Prefer: 'return=minimal' },
      })
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      return json({ ok: true })
    }

    // ---------------- team management (owner only) ----------------
    if (action === 'team_list' && req.method === 'GET') {
      const limit = Math.min(Math.max(Number(url.searchParams.get('limit') ?? '200') || 200, 1), 500)
      const res = await rest(`yehja_users?select=${COLS}&order=created_at.desc&limit=${limit}`)
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      const rows = await res.json()
      return json({ users: (rows as Record<string, unknown>[]).map(pub) })
    }

    if (action === 'team_create' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const kind = body?.role === 'admin' || body?.role === 'seller' || body?.role === 'customer' ? String(body.role) : null
      if (!kind) return json({ error: 'role must be admin, seller or customer' }, 400)
      const d = normalizePhone(body?.phone)
      if (!d) return json({ error: 'شمارهٔ موبایل معتبر نیست.' }, 400)
      const fn = s(body?.first_name, 80) ?? ''
      const ln = s(body?.last_name, 80) ?? ''
      const name = (fn + ' ' + ln).trim()
      if (!name) return json({ error: 'نام و نام خانوادگی لازم است.' }, 400)
      const password = typeof body?.password === 'string' ? body.password : ''
      if (password.length < 6) return json({ error: 'رمز باید حداقل ۶ کاراکتر باشد.' }, 400)
      if (password.length > 128) return json({ error: 'رمز خیلی بلند است.' }, 400)
      const aRes = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
        method: 'POST',
        headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '+98' + d.slice(1), password, phone_confirm: true, user_metadata: { first_name: fn, last_name: ln, role: kind } }),
      })
      const aJson = await aRes.json().catch(() => ({}))
      const newId = aJson?.id ? String(aJson.id) : ''
      if (!aRes.ok || !newId) {
        return json({ error: 'ساخت کاربر Auth ناموفق بود: ' + String(aJson?.message ?? aRes.status) }, 400)
      }
      const row = { id: newId, auth_user_id: newId, phone: d, name, first_name: fn, last_name: ln, role: kind, wallet_balance: 0, data: {} }
      const iRes = await rest('yehja_users', { method: 'POST', body: JSON.stringify(row), headers: { Prefer: 'return=representation' } })
      const iRows = iRes.ok ? await iRes.json() : []
      if (!iRes.ok || iRows.length !== 1) {
        await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${newId}`, {
          method: 'DELETE',
          headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
        }).catch(() => undefined)
        return json({ error: 'ثبت پروفایل ناموفق بود؛ عملیات برگشت داده شد.' }, 500)
      }
      return json({ user: pub(iRows[0]) })
    }

    if (action === 'team_update' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const id = s(body?.id, 64)
      if (!id) return json({ error: 'id required' }, 400)
      const readRes = await rest(`yehja_users?select=first_name,last_name&id=eq.${encodeURIComponent(id)}&limit=1`)
      const readRows = readRes.ok ? await readRes.json() : []
      if (readRows.length !== 1) return json({ error: 'user not found' }, 404)
      const fn = s(body?.first_name, 80)
      const ln = s(body?.last_name, 80)
      const patch: Record<string, unknown> = {}
      const nf = fn !== undefined ? fn : String(readRows[0].first_name ?? '')
      const nl = ln !== undefined ? ln : String(readRows[0].last_name ?? '')
      const full = (nf + ' ' + nl).trim()
      if (fn !== undefined) patch.first_name = fn
      if (ln !== undefined) patch.last_name = ln
      if (full) patch.name = full
      if (body?.email !== undefined) {
        const em = typeof body.email === 'string' ? body.email.trim() : ''
        if (!em) patch.email = null
        else if (!isEmail(em)) return json({ error: 'ایمیل معتبر نیست.' }, 400)
        else patch.email = em
      }
      if (Object.keys(patch).length === 0) return json({ error: 'چیزی برای تغییر نیست.' }, 400)
      const res = await rest(`yehja_users?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
        headers: { Prefer: 'return=representation' },
      })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('team update failed: ' + res.status)
      return json({ user: pub(rows[0]) })
    }

    if (action === 'team_set_blocked' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const id = s(body?.id, 64)
      if (!id) return json({ error: 'id required' }, 400)
      if (typeof body?.blocked !== 'boolean') return json({ error: 'blocked must be a boolean' }, 400)
      const readRes = await rest(`yehja_users?select=role&id=eq.${encodeURIComponent(id)}&limit=1`)
      const readRows = readRes.ok ? await readRes.json() : []
      if (readRows.length !== 1) return json({ error: 'user not found' }, 404)
      if (String(readRows[0].role) === 'owner') return json({ error: 'حساب مالک را نمی‌توان مسدود کرد.' }, 400)
      const res = await rest(`yehja_users?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_blocked: body.blocked }),
        headers: { Prefer: 'return=representation' },
      })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('team block failed: ' + res.status)
      return json({ user: pub(rows[0]) })
    }

    if (action === 'team_set_role' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const id = s(body?.id, 64)
      if (!id) return json({ error: 'id required' }, 400)
      const kind = ['customer', 'seller', 'admin'].includes(String(body?.role)) ? String(body.role) : null
      if (!kind) return json({ error: 'role must be customer, seller or admin' }, 400)
      const readRes = await rest(`yehja_users?select=role&id=eq.${encodeURIComponent(id)}&limit=1`)
      const readRows = readRes.ok ? await readRes.json() : []
      if (readRows.length !== 1) return json({ error: 'user not found' }, 404)
      if (String(readRows[0].role) === 'owner') return json({ error: 'نقش مالک قابل تغییر نیست.' }, 400)
      const res = await rest(`yehja_users?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ role: kind }),
        headers: { Prefer: 'return=representation' },
      })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('team role failed: ' + res.status)
      return json({ user: pub(rows[0]) })
    }

    if (action === 'team_reset_password' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const id = s(body?.id, 64)
      if (!id) return json({ error: 'id required' }, 400)
      const password = typeof body?.password === 'string' ? body.password : ''
      if (password.length < 6) return json({ error: 'رمز باید حداقل ۶ کاراکتر باشد.' }, 400)
      if (password.length > 128) return json({ error: 'رمز خیلی بلند است.' }, 400)
      const readRes = await rest(`yehja_users?select=auth_user_id,role&id=eq.${encodeURIComponent(id)}&limit=1`)
      const readRows = readRes.ok ? await readRes.json() : []
      if (readRows.length !== 1) return json({ error: 'user not found' }, 404)
      const authId = readRows[0].auth_user_id ? String(readRows[0].auth_user_id) : ''
      if (!authId) return json({ error: 'این کاربر به حساب Auth متصل نیست؛ با رمز وارد شوید قابل استفاده نیست.' }, 400)
      if (String(readRows[0].role) === 'owner') return json({ error: 'رمز مالک از همین‌جا قابل بازنشانی نیست؛ از پروفایل خودتان استفاده کنید.' }, 400)
      const aRes = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${authId}`, {
        method: 'PUT',
        headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      })
      if (!aRes.ok) return json({ error: 'بازنشانی رمز ناموفق بود.' }, 400)
      return json({ ok: true })
    }

    // ---------------- store catalog: categories ----------------
    if (action === 'categories_list' && req.method === 'GET') {
      const res = await rest('yehja_categories?select=id,slug,name,is_active,sort_order,data&order=sort_order.asc,name.asc&limit=500')
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      return json({ categories: await res.json() })
    }
    if (action === 'category_save' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const id = s(body?.id, 80) ?? ('cat-' + crypto.randomUUID().slice(0, 8))
      const name = s(body?.name, 120)
      const slug = s(body?.slug, 120)
      if (!name) return json({ error: 'نام دسته لازم است.' }, 400)
      if (!slug || !/^[a-z0-9-]+$/.test(slug)) return json({ error: 'slug فقط حروف کوچک انگلیسی، عدد و خط تیره است.' }, 400)
      const sortOrder = body?.sort_order !== undefined ? Math.max(0, Math.round(Number(body.sort_order) || 0)) : 0
      const isActive = typeof body?.is_active === 'boolean' ? body.is_active : true
      const existing = await rest(`yehja_categories?select=data&id=eq.${encodeURIComponent(id)}&limit=1`)
      const exRows = existing.ok ? await existing.json() : []
      const data = body?.data && typeof body.data === 'object' && !Array.isArray(body.data) ? body.data : (exRows[0]?.data ?? {})
      const res = await rest('yehja_categories?on_conflict=id', {
        method: 'POST',
        body: JSON.stringify({ id, slug, name, is_active: isActive, sort_order: sortOrder, data }),
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('category save failed: ' + res.status)
      return json({ category: rows[0] })
    }
    if (action === 'category_toggle' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const id = s(body?.id, 80)
      if (!id || typeof body?.is_active !== 'boolean') return json({ error: 'id and is_active required' }, 400)
      const res = await rest('yehja_categories?id=eq.' + encodeURIComponent(id), {
        method: 'PATCH', body: JSON.stringify({ is_active: body.is_active }), headers: { Prefer: 'return=representation' },
      })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('category toggle failed: ' + res.status)
      return json({ category: rows[0] })
    }

    // ---------------- store catalog: coupons ----------------
    if (action === 'coupons_list' && req.method === 'GET') {
      const res = await rest('yehja_coupons?select=id,code,is_active,data&order=code.asc&limit=500')
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      return json({ coupons: await res.json() })
    }
    if (action === 'coupon_save' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const id = s(body?.id, 80) ?? ('cpn-' + crypto.randomUUID().slice(0, 8))
      const code = (s(body?.code, 32) ?? '').toUpperCase()
      if (!/^[A-Z0-9_-]{3,32}$/.test(code)) return json({ error: 'کد کوپن معتبر نیست (۳ تا ۳۲ کاراکتر: A-Z، عدد، خط تیره).' }, 400)
      const type = body?.type === 'percent' || body?.type === 'fixed' ? body.type : null
      if (!type) return json({ error: 'نوع کوپن must be percent or fixed' }, 400)
      const value = Number(body?.value)
      if (!Number.isFinite(value) || (type === 'percent' ? value < 1 || value > 100 : value < 1000)) {
        return json({ error: type === 'percent' ? 'درصد باید بین ۱ تا ۱۰۰ باشد.' : 'مبلغ کوپن حداقل ۱٬۰۰۰ تومان است.' }, 400)
      }
      const minOrder = Math.max(0, Math.round(Number(body?.minOrderAmount) || 0))
      const maxDisc = Math.max(0, Math.round(Number(body?.maxDiscountAmount) || 0))
      const usageLimit = Math.max(1, Math.round(Number(body?.usageLimit) || 1))
      const title = s(body?.title, 120) ?? code
      let expiresAt: string | null = null
      if (typeof body?.expiresAt === 'string' && body.expiresAt.trim()) {
        const t = Date.parse(body.expiresAt)
        if (!Number.isFinite(t)) return json({ error: 'تاریخ انقضا معتبر نیست.' }, 400)
        expiresAt = new Date(t).toISOString()
      }
      const isActive = typeof body?.isActive === 'boolean' ? body.isActive : true
      const readRes = await rest(`yehja_coupons?select=data&id=eq.${encodeURIComponent(id)}&limit=1`)
      const exRows = readRes.ok ? await readRes.json() : []
      const usedCount = Number(exRows?.[0]?.data?.usedCount ?? 0) || 0
      const data = { id, code, type, title, value, isActive, expiresAt, usedCount, usageLimit, minOrderAmount: minOrder, maxDiscountAmount: maxDisc }
      const res = await rest('yehja_coupons?on_conflict=id', {
        method: 'POST',
        body: JSON.stringify({ id, code, is_active: isActive, data }),
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('coupon save failed: ' + res.status)
      return json({ coupon: rows[0] })
    }
    if (action === 'coupon_toggle' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const id = s(body?.id, 80)
      if (!id || typeof body?.is_active !== 'boolean') return json({ error: 'id and is_active required' }, 400)
      const readRes = await rest(`yehja_coupons?select=data&id=eq.${encodeURIComponent(id)}&limit=1`)
      const exRows = readRes.ok ? await readRes.json() : []
      if (exRows.length !== 1) return json({ error: 'coupon not found' }, 404)
      const data = { ...(exRows[0].data ?? {}), isActive: body.is_active }
      const res = await rest('yehja_coupons?id=eq.' + encodeURIComponent(id), {
        method: 'PATCH', body: JSON.stringify({ is_active: body.is_active, data }), headers: { Prefer: 'return=representation' },
      })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('coupon toggle failed: ' + res.status)
      return json({ coupon: rows[0] })
    }
    if (action === 'coupon_delete' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const id = s(body?.id, 80)
      if (!id) return json({ error: 'id required' }, 400)
      const res = await rest('yehja_coupons?id=eq.' + encodeURIComponent(id), { method: 'DELETE', headers: { Prefer: 'return=representation' } })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('coupon delete failed: ' + res.status)
      return json({ ok: true })
    }

    // ---------------- store catalog: reviews moderation ----------------
    if (action === 'reviews_list' && req.method === 'GET') {
      const status = url.searchParams.get('status')
      let path = 'yehja_reviews?select=id,product_id,status,rating,data,created_at&order=created_at.desc&limit=200'
      if (status && status !== 'all') path += '&status=eq.' + encodeURIComponent(status)
      const res = await rest(path)
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      return json({ reviews: await res.json() })
    }
    if (action === 'review_set_status' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const id = s(body?.id, 80)
      const status = ['pending', 'approved', 'rejected'].includes(String(body?.status)) ? String(body.status) : null
      if (!id || !status) return json({ error: 'id and a valid status required' }, 400)
      const readRes = await rest(`yehja_reviews?select=data&id=eq.${encodeURIComponent(id)}&limit=1`)
      const exRows = readRes.ok ? await readRes.json() : []
      if (exRows.length !== 1) return json({ error: 'review not found' }, 404)
      const data = { ...(exRows[0].data ?? {}), status }
      const res = await rest('yehja_reviews?id=eq.' + encodeURIComponent(id), {
        method: 'PATCH', body: JSON.stringify({ status, data }), headers: { Prefer: 'return=representation' },
      })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('review update failed: ' + res.status)
      return json({ review: rows[0] })
    }
    if (action === 'review_delete' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const id = s(body?.id, 80)
      if (!id) return json({ error: 'id required' }, 400)
      const res = await rest('yehja_reviews?id=eq.' + encodeURIComponent(id), { method: 'DELETE', headers: { Prefer: 'return=representation' } })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('review delete failed: ' + res.status)
      return json({ ok: true })
    }

    // ---------------- site content (misc) — owner only ----------------
    if (action === 'misc_get' && req.method === 'GET') {
      const res = await rest("yehja_misc?key=in.(banners,faqs,pages,shippingMethods)&select=key,data,updated_at")
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      return json({ misc: await res.json() })
    }
    if (action === 'misc_set' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const key = ['banners', 'faqs', 'pages', 'shippingMethods'].includes(String(body?.key)) ? String(body.key) : null
      if (!key) return json({ error: 'key must be banners, faqs, pages or shippingMethods' }, 400)
      if (!Array.isArray(body?.data)) return json({ error: 'data must be an array' }, 400)
      if (JSON.stringify(body.data).length > 200000) return json({ error: 'محتوا خیلی بزرگ است.' }, 400)
      const res = await rest('yehja_misc?on_conflict=key', {
        method: 'POST',
        body: JSON.stringify({ key, data: body.data, updated_at: new Date().toISOString() }),
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('misc set failed: ' + res.status)
      return json({ ok: true, key })
    }

    // ---------------- site settings (curated safe subset) — owner only ----------------
    if (action === 'settings_get' && req.method === 'GET') {
      const res = await rest("yehja_settings?id=eq.main&select=id,data,updated_at&limit=1")
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      const rows = await res.json()
      return json({ settings: rows[0] ?? null })
    }
    if (action === 'settings_patch' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const patch = body?.patch
      if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return json({ error: 'patch required' }, 400)
      const STR_KEYS = ['storeName', 'slogan', 'heroTitle', 'heroSubtitle', 'heroBadge', 'announcementBar', 'supportMobile', 'supportHoursText', 'email', 'phone', 'address', 'deliveryEstimateText', 'storeNameEn']
      const NUM_KEYS: Record<string, [number, number]> = { taxPercent: [0, 100], freeShippingThreshold: [0, 100000000], defaultShippingCost: [0, 100000000] }
      const BOOL_KEYS = ['announcementEnabled', 'orderEmailNotifications', 'welcomeEmailNotifications']
      const clean: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(patch as Record<string, unknown>)) {
        if (STR_KEYS.includes(k)) {
          if (typeof v !== 'string' && typeof v !== 'number') return json({ error: `field ${k} must be a string` }, 400)
          clean[k] = String(v).slice(0, 500)
        } else if (k in NUM_KEYS) {
          const n = Number(v)
          const [lo, hi] = NUM_KEYS[k]
          if (!Number.isFinite(n) || n < lo || n > hi) return json({ error: `field ${k} out of range` }, 400)
          clean[k] = n
        } else if (BOOL_KEYS.includes(k)) {
          if (typeof v !== 'boolean') return json({ error: `field ${k} must be boolean` }, 400)
          clean[k] = v
        }
      }
      if (Object.keys(clean).length === 0) return json({ error: 'هیچ فیلد قابل‌تغییری ارسال نشد.' }, 400)
      const readRes = await rest("yehja_settings?id=eq.main&select=data&limit=1")
      const readRows = readRes.ok ? await readRes.json() : []
      const merged = { ...(readRows?.[0]?.data ?? {}), ...clean }
      const res = await rest('yehja_settings?id=eq.main', {
        method: 'PATCH', body: JSON.stringify({ data: merged, updated_at: new Date().toISOString() }), headers: { Prefer: 'return=representation' },
      })
      const rows = res.ok ? await res.json() : []
      if (!res.ok || rows.length !== 1) throw new Error('settings patch failed: ' + res.status)
      return json({ settings: rows[0] })
    }

    // ---------------- read-only logs — owner only ----------------
    if (action === 'sms_logs_list' && req.method === 'GET') {
      const res = await rest('yehja_sms_logs?select=id,recipient,recipient_role,event,status,message,created_at&order=created_at.desc&limit=50')
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      return json({ logs: await res.json() })
    }
    if (action === 'security_events_list' && req.method === 'GET') {
      const res = await rest('yehja_security_events?select=id,event_type,ip,severity,details,created_at&order=created_at.desc&limit=50')
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      return json({ events: await res.json() })
    }

    // ---------------- email (Resend) — owner only ----------------
    if (action === 'email_status' && req.method === 'GET') {
      return json({ configured: !!RESEND_API_KEY, from: RESEND_FROM })
    }
    if (action === 'email_broadcast_count' && req.method === 'GET') {
      const res = await rest('yehja_users?select=email&role=eq.customer&email=not.is.null&limit=1000')
      const rows = res.ok ? await res.json() : []
      const count = (rows as { email: string | null }[]).filter((r) => r.email && EMAIL_RE.test(r.email) && !r.email.endsWith('@otp.yehja.ir')).length
      return json({ count })
    }
    if (action === 'email_logs_list' && req.method === 'GET') {
      const res = await rest('yehja_email_logs?select=id,to_addr,subject,event,status,error,created_at&order=created_at.desc&limit=50')
      if (!res.ok) throw new Error('rest failure: ' + res.status)
      return json({ logs: await res.json() })
    }
    if (action === 'email_send' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const to = String(body?.to ?? '').trim().toLowerCase()
      const subject = cleanSubject(body?.subject)
      const message = String(body?.message ?? '').trim()
      if (!EMAIL_RE.test(to)) return json({ error: 'ایمیل گیرنده نامعتبر است.' }, 400)
      if (!subject) return json({ error: 'موضوع ایمیل الزامی است.' }, 400)
      if (message.length < 2) return json({ error: 'متن ایمیل الزامی است.' }, 400)
      const html = emailShell(subject, '<div>' + msgToHtml(message) + '</div>')
      const r = await sendResend([to], subject, html)
      await logEmail(to, subject, 'manual', r.ok ? 'sent' : 'failed', r.ok ? null : r.error)
      if (!r.ok) return json({ error: 'ارسال ایمیل ناموفق بود: ' + (r.error ?? 'unknown') }, 502)
      return json({ ok: true, id: r.id ?? null })
    }
    if (action === 'email_broadcast' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const subject = cleanSubject(body?.subject)
      const message = String(body?.message ?? '').trim()
      if (!subject) return json({ error: 'موضوع ایمیل الزامی است.' }, 400)
      if (message.length < 2) return json({ error: 'متن ایمیل الزامی است.' }, 400)
      const res = await rest('yehja_users?select=email,first_name,name&role=eq.customer&email=not.is.null&limit=500')
      const rows = (res.ok ? await res.json() : []) as { email: string | null }[]
      const recipients = [...new Set(rows.map((r) => (r.email ?? '').trim().toLowerCase()).filter((e) => EMAIL_RE.test(e) && !e.endsWith('@otp.yehja.ir')))].slice(0, 200)
      if (recipients.length === 0) return json({ sent: 0, failed: 0, skipped: rows.length, note: 'هیچ مشتری با ایمیل معتبر یافت نشد.' })
      const html = emailShell(subject, '<div>' + msgToHtml(message) + '</div>')
      let sent = 0, failed = 0
      for (let i = 0; i < recipients.length; i += 50) {
        const chunk = recipients.slice(i, i + 50)
        for (const to of chunk) {
          const r = await sendResend([to], subject, html)
          if (r.ok) { sent++; await logEmail(to, subject, 'broadcast', 'sent') } else { failed++; await logEmail(to, subject, 'broadcast', 'failed', r.error) }
        }
      }
      return json({ sent, failed, skipped: rows.length - recipients.length })
    }

    return json({ error: 'unknown action' }, 404)
  } catch (err) {
    console.error('admin-api error', err)
    return json({ error: 'internal error' }, 500)
  }
})
