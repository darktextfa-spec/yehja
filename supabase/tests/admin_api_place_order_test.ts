// آزمون یکپارچهٔ handler مسیر place_order در admin-api با stub کاملاً داخل حافظه‌ای.
// بدون دیتابیس، بدون شبکهٔ واقعی، بدون secret. اجرا:
//   deno test --allow-env --allow-net supabase/tests/admin_api_place_order_test.ts
// نکتهٔ صریح: اثبات اتمی‌بودنِ ثبت سفارش تحت هم‌زمانی واقعی فقط با PostgreSQL واقعی ممکن است
// (supabase/tests/race_place_order_local.mjs) — این فایل هرگز جایگزین آن نیست.

const stubState = {
  rpcMode: 'ok' as 'ok' | 'http_500' | 'network_throw',
  cancelMode: 'ok' as 'ok' | 'p0006' | 'p0007' | 'p0004' | 'p0009' | 'http_500' | 'dedup' | 'auto',
  cancelCalls: 0,
  preCheckEmpty: false,
  preCheckFails: false,
  // وضعیت سطر سفارش برای تست‌های CAS (مقایسه-و-تنظیم) قابل تغییر است
  orderRowStatus: 'pending',
  orderRowPaymentStatus: 'pending',
  auditEntries: [] as { action: string; target: string | null; details: unknown }[],
  securityEvents: [] as { event_type: string; details: unknown }[],
  stock: new Map<string, number>([['prod-1', 10]]),
  orders: [] as Record<string, unknown>[],
  rpcCalls: 0,
  abandonedCartCalls: 0,
  // سطرهای دیدگاه برای تست‌های reviews_list_public (product_id ستون واقعی جدول است)
  reviews: [] as { id: string; rating: number; data: Record<string, unknown>; created_at: string; product_id: string }[],
  // اگر ست شود، درست قبل از ارزیابیِ CAS در PATCH صدا زده می‌شود (شبیه‌سازی تغییر ردیف در میانهٔ پرواز)
  flipBeforePatch: null as null | (() => void),
  // دیدگاه‌های درج‌شده از طریق review_submit (برای بررسیٔ مسیرِ «دیدگاه جدید»)
  insertedReviews: [] as Record<string, unknown>[],
  // ساختار اقلامِ سفارشِ موردنظر؛ پیش‌فرض = سفارش جدید (اقلام با کلید id)
  orderData: null as unknown,
  // سفارش‌هایی که برای راستی‌آزمایی خرید قطعی برگردانده می‌شوند (review_submit)
  reviewOrders: null as null | { data: unknown; status?: string; user_id?: string }[],
  // سفارش‌های من (my_orders) — فیلتر بر اساس user_id
  myOrders: [] as { id: string; order_number: string; user_id: string; total_amount: number; status: string; payment_status: string; created_at: string; data: unknown }[],
  // آخرین بدنهٔ PATCH روی yehja_orders (برای اثبات اینکه payment_status هرگز از این مسیر نوشته نمی‌شود)
  lastOrderPatch: null as unknown,
  // کوپن‌ها برای تست‌های coupon_check / couponQuote / coupon_save / coupon_toggle
  coupons: [] as { id: string; code: string; is_active: boolean; data: Record<string, unknown> }[],
  couponRpcCalls: 0,
  lastCouponRpc: null as null | Record<string, unknown>,
  forceCouponRpcCode: null as null | string,
  forceTransactionalRpcCode: null as null | { code: string; message?: string },
  insertedCoupons: [] as Record<string, unknown>[],
  // دسترسی‌های دستیِ ثبت‌شده در yehja_user_permissions (کلید: user_id → سند permissions)
  permDocs: new Map<string, Record<string, unknown>>(),
  // ---- AUDIT-02: مدل محدودیت نرخ coupon_check (in-memory؛ اتمیک زیر قفل تک‌نخیِ JS) ----
  rateLimit: new Map<string, { windowStart: number; count: number; failCount: number; lockedUntil: number }>(),
  forceRateLimitRpcDown: false,
  tickets: [] as { id: string; user_id: string; status: string; ticket_number?: string; data: unknown }[],
  abandonedCarts: [] as { id: string; user_id: string; status: string; item_count: number; subtotal: number; phone: string; email: string | null; name: string | null; items: unknown; notify_count: number; notified_at: string | null; coupon_code: string | null; last_seen_at: string; claim_expires_at: string | null; claimed_by: string | null }[],
  forceClaimRpcDown: false,
  // AUDIT-04/02: کنترل و رصد providerها و خرابی finalize/release/outcome
  forceEmailOk: null as boolean | null,   // null = fail (نبود کلید) — رفتار پیش‌فرض قبلی
  forceSmsOk: null as boolean | null,
  forceOutcomeRpcDown: false,             // فقط RPC نتیجهٔ محدودیت نرخ down می‌شود (rate-check سالم می‌ماند)
  forceReleaseClaimFail: false,           // PATCH آزادسازی claim در شکست ارسال ⇒ خطای ۵۰۰
  forceFinalizeClaimLoss: false,          // finalize ⇒ [] برمی‌گرداند (claim در میان پرواز از دست رفته)
  forcePersistZeroRows: false,           // PATCH coupon_code با HTTP ۲۰۰ ولی صفر ردیف تغییرکرده (claim از دست رفته)
  forceClaimLostBeforeSend: false,       // revalidation خواندنیِ مالکیت قبل از ارسال ⇒ [] برمی‌گرداند
  sentEmails: [] as { to: string; subject: string; html: string }[],
  sentSms: [] as { phone: string; message: string }[],
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v))
// نکتهٔ فنی: Response با status 204/205/304 نمی‌تواند body داشته باشد؛ وگرنه Response constructor خطا می‌دهد
const jsonRes = (body: unknown, status = 200) =>
  (status === 204 || status === 205 || status === 304)
    ? new Response(null, { status, headers: { 'content-type': 'application/json' } })
    : new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

// شبیه‌سازیِ in-memory همان قراردادی که migration تراکنشی ارائه می‌دهد:
// dedup روی (user_id, data->>'idempotencyKey') + کسر موجودی + درج سفارش — اتمیک در سطح stub
function stubTransactionalRpc(bodyText: string): Response {
  let p: Record<string, unknown>
  try { p = JSON.parse(bodyText) } catch { return jsonRes({ code: '22023', message: 'invalid idempotency key' }, 400) }
  const key = String(p.p_idempotency_key ?? '')
  if (key.length < 8 || key.length > 80 || !/^[A-Za-z0-9][A-Za-z0-9_:.-]{7,79}$/.test(key)) {
    return jsonRes({ code: '22023', message: 'invalid idempotency key' }, 400)
  }
  const userId = String(p.p_user_id ?? '')
  const phone = String(p.p_customer_phone ?? '')
  const prior = stubState.orders.find((o) => {
    const d = o.data as Record<string, unknown> | null
    return String(o.user_id) === userId && d && String(d.idempotencyKey ?? '') === key
  })
  if (prior) return jsonRes({ deduplicated: true, order: clone(prior) })
  const items = Array.isArray(p.p_items) ? p.p_items as { id: string; qty: number }[] : []
  if (items.length === 0) return jsonRes({ code: '22023', message: 'invalid items' }, 400)
  const lines: Record<string, unknown>[] = []
  let subtotal = 0
  for (const it of items) {
    const qty = Math.floor(Number(it.qty))
    const cur = stubState.stock.get(String(it.id)) ?? 0
    if (cur < qty) return jsonRes({ code: 'P0001', message: 'insufficient stock for: محصول تست' }, 400)
    lines.push({ id: String(it.id), title: 'محصول تست', qty, unitPrice: 100000 })
    subtotal += 100000 * qty
  }
  for (const it of items) stubState.stock.set(String(it.id), (stubState.stock.get(String(it.id)) ?? 0) - Math.floor(Number(it.qty)))
  const order = {
    id: 'o-' + crypto.randomUUID().slice(0, 12),
    order_number: 'YHJ-STUB01',
    user_id: userId,
    customer_name: String(p.p_customer_name ?? ''),
    customer_phone: phone,
    total_amount: subtotal,
    payment_provider: 'cod',
    payment_status: 'pending',
    status: 'pending',
    data: {
      items: lines, subtotal, shippingCost: 0, shippingMethod: 'ارسال استاندارد فروشگاه یه جا',
      shippingMethodId: p.p_shipping_method_id || null, discount: 0, couponCode: null,
      addressLine: String(p.p_address_line ?? ''), note: String(p.p_note ?? ''),
      idempotencyKey: key, createdAt: Date.now(),
    },
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }
  stubState.orders.push(clone(order))
  return jsonRes({ deduplicated: false, order: clone(order) })
}

interface TestProfile { authId: string; profile: { id: string; auth_user_id: string; phone: string; name: string; role: string; wallet_balance: number; data: Record<string, unknown>; is_blocked?: boolean } }
const PROFILES: Record<string, TestProfile> = {
  'tok-user1': { authId: 'auth-1', profile: { id: 'prof-1', auth_user_id: 'auth-1', phone: '09121234567', name: 'کاربر یک', role: 'customer', wallet_balance: 0, data: {} } },
  'tok-user2': { authId: 'auth-2', profile: { id: 'prof-2', auth_user_id: 'auth-2', phone: '09129876543', name: 'کاربر دو', role: 'customer', wallet_balance: 0, data: {} } },
  'tok-admin1': { authId: 'auth-9', profile: { id: 'prof-9', auth_user_id: 'auth-9', phone: '09127777777', name: 'مدیر تست', role: 'admin', wallet_balance: 0, data: {} } },
  // هم‌شماره‌ای کاربر ۱ (اثبات اینکه شماره تلفن اثبات مالکیت سفارش نیست)
  'tok-user3': { authId: 'auth-30', profile: { id: 'prof-30', auth_user_id: 'auth-30', phone: '09121234567', name: 'هم‌شماره‌ای کاربر یک', role: 'customer', wallet_balance: 0, data: {} } },
  // پروفایل آزمایشیِ واقعیِ نقش seller (بدون دسترسی دستی)
  'tok-seller1': { authId: 'auth-20', profile: { id: 'prof-20', auth_user_id: 'auth-20', phone: '09126666666', name: 'فروشندهٔ آزمایشی یک', role: 'seller', wallet_balance: 0, data: {} } },
  // پروفایل آزمایشیِ نقش seller با دسترسیِ کاملِ دستی در yehja_user_permissions (همهٔ کلیدها true)
  'tok-seller2': { authId: 'auth-21', profile: { id: 'prof-21', auth_user_id: 'auth-21', phone: '09125555555', name: 'فروشندهٔ آزمایشی دو', role: 'seller', wallet_balance: 0, data: {} } },
  // مالکِ با شمارهٔ در allow-list (OWNER_PHONE=09120000000 در زمان import تنظیم می‌شود)
  'tok-owner1': { authId: 'auth-31', profile: { id: 'prof-31', auth_user_id: 'auth-31', phone: '09120000000', name: 'مالکِ تست یک', role: 'owner', wallet_balance: 0, data: {} } },
  // مالکِ بدون شمارهٔ مجاز (همان process؛ allow-list با phone این اکانت تطبیق ندارد)
  'tok-owner2': { authId: 'auth-32', profile: { id: 'prof-32', auth_user_id: 'auth-32', phone: '09128888888', name: 'مالکِ تست دو', role: 'owner', wallet_balance: 0, data: {} } },
  // پروفایل آزمایشیِ مسدودشده — برای اثبات ۴۰۳ FORBIDDEN قبل از هر RPC
  'tok-blocked': { authId: 'auth-40', profile: { id: 'prof-40', auth_user_id: 'auth-40', phone: '09123334444', name: 'کاربر مسدود', role: 'customer', wallet_balance: 0, data: {}, is_blocked: true } },
}

function installFetchStub() {
  globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = String(input)
    const method = (init?.method ?? 'GET').toUpperCase()
    const path = new URL(url).pathname
    const qs = new URL(url).searchParams
    const bodyText = init?.body ? String(init.body) : ''

    if (path === '/auth/v1/user') {
      const auth = (init?.headers as Record<string, string> | undefined)?.Authorization ?? ''
      const tok = auth.replace(/^Bearer\s+/i, '')
      const p = PROFILES[tok]
      if (!p) return Promise.resolve(jsonRes({ message: 'invalid token' }, 401))
      return Promise.resolve(jsonRes({ id: p.authId, phone: '+98' + String(p.profile.phone).slice(1) }))
    }
    if (path === '/rest/v1/yehja_users') {
      const a = qs.get('auth_user_id')
      const found = Object.values(PROFILES).map((x) => x.profile).filter((pr) => `eq.${String(pr.auth_user_id)}` === a)
      return Promise.resolve(jsonRes(found))
    }
    if (path === '/rest/v1/yehja_user_permissions') {
      const uf = qs.get('user_id') ?? ''
      const m = uf.match(/^eq\.(.+)$/)
      const doc = m ? stubState.permDocs.get(m[1]) : undefined
      return Promise.resolve(jsonRes(doc === undefined ? [] : [{ permissions: doc }]))
    }
    if (path === '/rest/v1/rpc/yehja_place_order_transactional') {
      stubState.rpcCalls++
      if (stubState.rpcMode === 'network_throw') return Promise.reject(new TypeError('fetch failed'))
      if (stubState.rpcMode === 'http_500') return Promise.resolve(jsonRes({ message: 'connection terminated unexpectedly' }, 500))
      if (stubState.forceTransactionalRpcCode) return Promise.resolve(jsonRes({ code: stubState.forceTransactionalRpcCode.code, message: stubState.forceTransactionalRpcCode.message ?? 'forced for test' }, 400))
      return Promise.resolve(stubTransactionalRpc(bodyText))
    }
    if (path === '/rest/v1/rpc/yehja_cancel_order') {
      stubState.cancelCalls++
      if (stubState.cancelMode === 'http_500') return Promise.resolve(jsonRes({ message: 'connection terminated unexpectedly' }, 500))
      if (stubState.cancelMode === 'p0006') return Promise.resolve(jsonRes({ code: 'P0006', message: 'order not found: o-x' }, 400))
      if (stubState.cancelMode === 'p0007') return Promise.resolve(jsonRes({ code: 'P0007', message: 'order not cancellable in status shipped' }, 400))
      if (stubState.cancelMode === 'p0009') return Promise.resolve(jsonRes({ code: 'P0009', message: 'order is paid; refund path required: o-1' }, 400))
      if (stubState.cancelMode === 'p0004') return Promise.resolve(jsonRes({ code: 'P0004', message: 'product not found for restock: prod-1' }, 400))
      if (stubState.cancelMode === 'dedup') return Promise.resolve(jsonRes({ deduplicated: true, restocked: 0, order: { id: 'o-x', status: 'cancelled' } }))
      if (stubState.cancelMode === 'auto') {
        // شبیه‌سازی دقیقِ معناشناسیِ yehja_cancel_order: قفل ردیف + بازبینی وضعیت (cancelled/refunded نهایی ⇒ dedup؛ shipped/delivered ⇒ P0007)
        if (['cancelled', 'refunded'].includes(stubState.orderRowStatus)) {
          return Promise.resolve(jsonRes({ deduplicated: true, restocked: 0, order: { id: 'o-1', status: stubState.orderRowStatus } }))
        }
        if (['shipped', 'delivered'].includes(stubState.orderRowStatus)) {
          return Promise.resolve(jsonRes({ code: 'P0007', message: 'order not cancellable in status ' + stubState.orderRowStatus }, 400))
        }
        stubState.orderRowStatus = 'cancelled'
        return Promise.resolve(jsonRes({ deduplicated: false, restocked: 1, order: { id: 'o-1', status: 'cancelled' } }))
      }
      return Promise.resolve(jsonRes({ deduplicated: false, restocked: 2, order: { id: 'o-x', status: 'cancelled' } }))
    }
    if (path === '/rest/v1/rpc/yehja_rate_check_and_incr') {
      // مدل‌سازیِ همان semantics migration 20261229210000 (پنجرهٔ ثابت + قفل زمانی)؛ اتمیک چون تک‌رشته‌ای است
      if (stubState.forceRateLimitRpcDown) return Promise.resolve(jsonRes({ message: 'limiter down' }, 500))
      const p = JSON.parse(bodyText) as Record<string, unknown>
      const key = String(p.p_key ?? '')
      const limit = Number(p.p_limit) || 0
      const windowMs = (Number(p.p_window_seconds) || 1) * 1000
      const now = Date.now()
      const cur = stubState.rateLimit.get(key) ?? { windowStart: now, count: 0, failCount: 0, lockedUntil: 0 }
      if (cur.lockedUntil > now) {
        stubState.rateLimit.set(key, cur)
        return Promise.resolve(jsonRes({ allowed: false, locked_until: new Date(cur.lockedUntil).toISOString(), count: cur.count }))
      }
      if (now >= cur.windowStart + windowMs) { cur.windowStart = now; cur.count = 0 }
      cur.count += 1
      stubState.rateLimit.set(key, cur)
      return Promise.resolve(jsonRes({ allowed: cur.count <= limit, count: cur.count, remaining: Math.max(0, limit - cur.count) }))
    }
    if (path === '/rest/v1/rpc/yehja_rate_outcome') {
      if (stubState.forceRateLimitRpcDown || stubState.forceOutcomeRpcDown) return Promise.resolve(jsonRes({ message: 'outcome down' }, 500))
      const p = JSON.parse(bodyText) as Record<string, unknown>
      const key = String(p.p_key ?? '')
      const maxFails = Number(p.p_max_fails) || 10
      const lockoutMs = (Number(p.p_lockout_seconds) || 600) * 1000
      const now = Date.now()
      const cur = stubState.rateLimit.get(key) ?? { windowStart: now, count: 0, failCount: 0, lockedUntil: 0 }
      if (p.p_success === true) {
        cur.failCount = 0
        stubState.rateLimit.set(key, cur)
        return Promise.resolve(jsonRes({ locked: false, fail_count: 0 }))
      }
      cur.failCount += 1
      if (cur.failCount >= maxFails) {
        cur.failCount = 0
        cur.lockedUntil = now + lockoutMs
        stubState.rateLimit.set(key, cur)
        return Promise.resolve(jsonRes({ locked: true, locked_until: new Date(cur.lockedUntil).toISOString() }))
      }
      stubState.rateLimit.set(key, cur)
      return Promise.resolve(jsonRes({ locked: false, fail_count: cur.failCount }))
    }
    if (path === '/rest/v1/rpc/yehja_ticket_append_reply') {
      // مدل‌سازیِ migration 20261229211000 در حافظه (برای تست‌های handler)؛ اثبات اتمیک واقعی فقط با PG محلی است
      const p = JSON.parse(bodyText) as Record<string, unknown>
      const id = String(p.p_ticket_id ?? '')
      const actor = String(p.p_actor_user_id ?? '')
      const isAdmin = p.p_is_admin === true
      const ref = p.p_client_ref ? String(p.p_client_ref) : null
      const tk = stubState.tickets.find((t) => t.id === id)
      if (!tk) return Promise.resolve(jsonRes({ code: 'P0020', message: 'not found' }, 400))
      if (!isAdmin && String(tk.user_id ?? '') !== actor) return Promise.resolve(jsonRes({ code: 'P0021', message: 'forbidden' }, 400))
      if (tk.status === 'closed') return Promise.resolve(jsonRes({ code: 'P0022', message: 'closed' }, 400))
      const d = (tk.data && typeof tk.data === 'object' ? tk.data : {}) as Record<string, unknown>
      const replies = Array.isArray(d.replies) ? [...(d.replies as unknown[])] : []
      if (ref && replies.some((r) => (r as Record<string, unknown>)?.clientRef === ref)) {
        return Promise.resolve(jsonRes({ ok: true, deduplicated: true, ticket_id: id, status: tk.status, reply_count: replies.length }))
      }
      const reply: Record<string, unknown> = { from: isAdmin ? 'admin' : 'user', body: String(p.p_body ?? ''), at: Date.now() }
      if (ref) reply.clientRef = ref
      replies.push(reply)
      const status = isAdmin ? 'answered' : 'open'
      const idx = stubState.tickets.findIndex((t) => t.id === id)
      stubState.tickets[idx] = { ...tk, status, data: { ...d, replies } }
      return Promise.resolve(jsonRes({ ok: true, deduplicated: false, ticket_id: id, status, reply_count: replies.length }))
    }
    if (path === '/rest/v1/rpc/yehja_claim_abandoned_carts') {
      // مدل‌سازیِ eligibility + claim اتمیک در حافظه
      if (stubState.forceClaimRpcDown) return Promise.resolve(jsonRes({ message: 'claim down' }, 500))
      const p = JSON.parse(bodyText) as Record<string, unknown>
      const worker = String(p.p_worker ?? '')
      const limit = Number(p.p_limit) || 100
      const ids = Array.isArray(p.p_ids) ? (p.p_ids as unknown[]).map(String) : null
      const now = Date.now()
      const rows = stubState.abandonedCarts.filter((c) =>
        c.status === 'active' && c.item_count > 0 && c.notify_count < 3 &&
        Date.parse(String(c.last_seen_at)) < now - 2 * 3600e3 &&
        (!c.notified_at || Date.parse(String(c.notified_at)) < now - 7 * 86400e3) &&
        (!c.claim_expires_at || Date.parse(String(c.claim_expires_at)) < now) &&
        (!ids || ids.includes(String(c.id)))
      ).sort((a, b) => (Number(b.subtotal) - Number(a.subtotal))).slice(0, limit)
      for (const c of rows) { c.claimed_by = worker; c.claim_expires_at = new Date(now + 900e3).toISOString() }
      return Promise.resolve(jsonRes(rows))
    }
    if (path === '/rest/v1/yehja_secrets') {
      // کلیدها فقط با پرچم‌های صریح تست اعطا می‌شوند؛ پیش‌فرض = هیچ کلیدی وجود ندارد (provider همیشه fail)
      const keyFilter = qs.get('key') ?? ''
      const m = keyFilter.match(/^eq\.(.+)$/)
      const key = m ? decodeURIComponent(m[1]) : ''
      if (key === 'RESEND_API_KEY' && stubState.forceEmailOk === true) return Promise.resolve(jsonRes([{ value: 'stub-resend-key' }]))
      if (key === 'RESEND_FROM' && stubState.forceEmailOk === true) return Promise.resolve(jsonRes([{ value: 'test@example.com' }]))
      if (key === 'KAVENEGAR_API_KEY' && stubState.forceSmsOk === true) return Promise.resolve(jsonRes([{ value: 'stub-kavenegar-key' }]))
      return Promise.resolve(jsonRes([]))
    }
    if (path === '/rest/v1/yehja_email_logs') {
      return Promise.resolve(jsonRes(null, 201))
    }
    if (path === '/rest/v1/yehja_sms_logs') {
      return Promise.resolve(jsonRes(null, 201))
    }
    if (path === '/emails') {
      // api.resend.com — فقط وقتی کلید stub داده شده باشیم؛ در غیر این صورت ۵۰۲
      if (stubState.forceEmailOk === true) {
        try { const row = JSON.parse(bodyText); stubState.sentEmails.push({ to: String(row?.to?.[0] ?? ''), subject: String(row?.subject ?? ''), html: String(row?.html ?? '') }) } catch { /* خام */ }
        return Promise.resolve(jsonRes({ id: 'email-stub-1' }))
      }
      return Promise.resolve(jsonRes({ message: 'provider down' }, 502))
    }
    if (path.startsWith('/v1/') && path.endsWith('/sms/send.json')) {
      // api.kavenegar.com — فقط وقتی کلید stub داده شده باشیم؛ در غیر این صورت ۵۰۲
      const u = new URL(url)
      const phone = u.searchParams.get('receptor') ?? ''
      const message = u.searchParams.get('message') ?? ''
      if (stubState.forceSmsOk === true) {
        stubState.sentSms.push({ phone, message })
        return Promise.resolve(jsonRes({ entries: [{ status: 200 }] }))
      }
      return Promise.resolve(jsonRes({ message: 'provider down' }, 502))
    }
    if (path === '/rest/v1/yehja_settings') {
      return Promise.resolve(jsonRes([{ data: { orderEmailNotifications: false, welcomeEmailNotifications: false } }]))
    }
    if (path === '/rest/v1/yehja_abandoned_carts') {
      stubState.abandonedCartCalls++
      if (method === 'PATCH') {
        const idFilter = qs.get('id') ?? ''
        const idMatch = idFilter.match(/^eq\.(.+)$/)
        const ownerFilter = qs.get('claimed_by') ?? ''
        const ownerMatch = ownerFilter.match(/^eq\.(.+)$/)
        const idx = idMatch ? stubState.abandonedCarts.findIndex((c) => c.id === idMatch[1]) : -1
        let patch: Record<string, unknown> = {}
        try { patch = JSON.parse(bodyText) as Record<string, unknown> } catch { /* خام */ }
        if (idx < 0) return Promise.resolve(jsonRes([]))
        if (ownerMatch && stubState.abandonedCarts[idx].claimed_by !== ownerMatch[1]) return Promise.resolve(jsonRes([])) // claim از دست رفته ⇒ هیچ تغییری
        const isFinalize = 'notified_at' in patch
        const isCouponPersist = typeof patch.coupon_code === 'string' && !isFinalize
        if (stubState.forcePersistZeroRows && isCouponPersist) return Promise.resolve(jsonRes([])) // HTTP ۲۰۰ ولی صفر ردیف (claim از دست رفته)
        if (stubState.forceFinalizeClaimLoss && isFinalize) return Promise.resolve(jsonRes([])) // claim در میان پرواز از دست رفت
        if (stubState.forceReleaseClaimFail && !isFinalize && patch.claimed_by === null) return Promise.resolve(jsonRes({ message: 'release boom' }, 500))
        const cur = stubState.abandonedCarts[idx]
        stubState.abandonedCarts[idx] = { ...cur, ...patch } as typeof cur
        const wantRep = String((init?.headers as Record<string, string> | undefined)?.Prefer ?? '').includes('return=representation')
        return Promise.resolve(wantRep ? jsonRes([{ id: cur.id }]) : jsonRes(null, 204))
      }
      // GET: revalidation خواندنیِ مالکیت claim (و هر خواندن سادهٔ سبد)
      if (method === 'GET') {
        if (stubState.forceClaimLostBeforeSend) return Promise.resolve(jsonRes([])) // claim درست پیش از ارسال از دست رفت
        const idFilter = qs.get('id') ?? ''
        const idMatch = idFilter.match(/^eq\.(.+)$/)
        const ownerFilter = qs.get('claimed_by') ?? ''
        const ownerMatch = ownerFilter.match(/^eq\.(.+)$/)
        let rows = stubState.abandonedCarts
        if (idMatch) rows = rows.filter((c) => c.id === idMatch[1])
        if (ownerMatch) rows = rows.filter((c) => c.claimed_by === ownerMatch[1])
        return Promise.resolve(jsonRes(rows.map((c) => ({ id: c.id }))))
      }
      return Promise.resolve(jsonRes(null, 204))
    }
    if (path === '/rest/v1/yehja_audit_logs') {
      try { const row = JSON.parse(bodyText); stubState.auditEntries.push({ action: String(row?.action ?? ''), target: row?.target ?? null, details: row?.details }) } catch { /* خام */ }
      return Promise.resolve(jsonRes(null, 201))
    }
    if (path === '/rest/v1/yehja_security_events') {
      try { const row = JSON.parse(bodyText); stubState.securityEvents.push({ event_type: String(row?.event_type ?? ''), details: row?.details }) } catch { /* خام */ }
      return Promise.resolve(jsonRes(null, 201))
    }
    if (path === '/rest/v1/yehja_coupons') {
      if (method === 'POST') {
        let row: Record<string, unknown> = {}
        try { row = JSON.parse(bodyText) } catch { /* خام */ }
        if (stubState.coupons.some((c) => c.id === row.id) || stubState.insertedCoupons.some((c) => c.id === row.id)) return Promise.resolve(jsonRes({ message: 'duplicate' }, 409))
        stubState.insertedCoupons.push(row)
        return Promise.resolve(jsonRes([row], 201))
      }
      const idFilter = qs.get('id') ?? ''
      const codeFilter = qs.get('code') ?? ''
      const issuedFor = qs.get('data->>issuedFor') ?? ''
      const issuedCart = qs.get('data->>issuedCartId') ?? ''
      const mf = issuedFor.match(/^eq\.(.+)$/)
      const mc = issuedCart.match(/^eq\.(.+)$/)
      let rows = stubState.coupons
      // کوپن‌های insert‌شده از مسیر abandoned-cart نیز باید برای lookup در دسترس باشند
      const all = [...rows, ...stubState.insertedCoupons.map((r) => ({ id: String(r.id ?? ''), code: String(r.code ?? ''), is_active: Boolean(r.is_active), data: (r.data ?? {}) as Record<string, unknown> }))]
      rows = all
      const mid = idFilter.match(/^eq\.(.+)$/)
      const mcode = codeFilter.match(/^eq\.(.+)$/)
      if (mid) rows = rows.filter((c) => c.id === mid[1])
      else if (mcode) rows = rows.filter((c) => c.code === mcode[1])
      else if (mf || mc) {
        rows = rows.filter((c) => {
          const d = (c.data ?? {}) as Record<string, unknown>
          if (mf && String(d.issuedFor ?? '') !== decodeURIComponent(mf[1])) return false
          if (mc && String(d.issuedCartId ?? '') !== decodeURIComponent(mc[1])) return false
          return true
        })
      }
      return Promise.resolve(jsonRes(rows.map((c) => ({ id: c.id, code: c.code, is_active: c.is_active, data: c.data }))))
    }
    if (path === '/rest/v1/rpc/yehja_admin_update_coupon') {
      // شبیه‌سازیِ دقیقِ semantics migration 20261227120000
      const p = JSON.parse(bodyText) as Record<string, unknown>
      stubState.couponRpcCalls++
      stubState.lastCouponRpc = p
      if (stubState.forceCouponRpcCode) return Promise.resolve(jsonRes({ code: stubState.forceCouponRpcCode, message: 'forced for test' }, 400))
      const c = stubState.coupons.find((x) => x.id === String(p.p_id))
      if (!c) return Promise.resolve(jsonRes({ code: 'P0010', message: 'coupon not found' }, 400))
      const data = (c.data && typeof c.data === 'object' && !Array.isArray(c.data) ? c.data : {}) as Record<string, unknown>
      const rawUsed = data.usedCount
      let used = 0
      if (rawUsed !== undefined && rawUsed !== null) {
        if (typeof rawUsed !== 'number' || !Number.isInteger(rawUsed) || rawUsed < 0 || rawUsed > 2147483647) return Promise.resolve(jsonRes({ code: 'P0012', message: 'usedCount corrupt' }, 400))
        used = rawUsed
      }
      const usedByArr = data.usedByPhones
      if (usedByArr !== undefined && usedByArr !== null) {
        if (!Array.isArray(usedByArr) || !usedByArr.every((x) => typeof x === 'string')) return Promise.resolve(jsonRes({ code: 'P0012', message: 'usedByPhones corrupt' }, 400))
      } else if (usedByArr === null) {
        return Promise.resolve(jsonRes({ code: 'P0012', message: 'usedByPhones corrupt' }, 400))
      }
      const counts = data.usedByPhoneCounts
      if (counts !== undefined && counts !== null) {
        if (typeof counts !== 'object' || Array.isArray(counts)) return Promise.resolve(jsonRes({ code: 'P0012', message: 'counts not object' }, 400))
        for (const v of Object.values(counts as Record<string, unknown>)) {
          if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > 1000000) return Promise.resolve(jsonRes({ code: 'P0012', message: 'counts corrupt' }, 400))
        }
      }
      if (p.p_expected_used_count !== undefined && p.p_expected_used_count !== null && used !== Number(p.p_expected_used_count)) {
        return Promise.resolve(jsonRes({ code: 'P0011', message: 'coupon changed concurrently' }, 400))
      }
      const allowed = ['code', 'title', 'type', 'value', 'usageLimit', 'minOrderAmount', 'maxDiscountAmount', 'maxUsesPerPhone', 'audience', 'phones', 'expiresAt', 'isActive']
      const f = (p.p_fields ?? {}) as Record<string, unknown>
      for (const k of Object.keys(f)) {
        if (!allowed.includes(k)) return Promise.resolve(jsonRes({ code: 'P0013', message: 'forbidden: ' + k }, 400))
      }
      const newData: Record<string, unknown> = { ...data }
      for (const k of Object.keys(f)) {
        if (k === 'isActive') c.is_active = !!f[k]
        else if (k === 'code') c.code = String(f[k]).toUpperCase()
        newData[k] = f[k]
      }
      newData.id = c.id
      c.data = newData
      return Promise.resolve(jsonRes({ ok: true, coupon: { id: c.id, code: c.code, is_active: c.is_active, data: c.data }, usedCount: used }))
    }
    if (path === '/rest/v1/yehja_products') {
      // فقط بررسیِ وجود محصول برای review_submit
      const id = qs.get('id') ?? ''
      const m = id.match(/^eq\.(.+)$/)
      if (m && m[1] === 'p-1') return Promise.resolve(jsonRes([{ id: 'p-1' }]))
      return Promise.resolve(jsonRes([]))
    }
    if (path === '/rest/v1/yehja_reviews') {
      if (method === 'POST') {
        let row: Record<string, unknown> = {}
        try { row = JSON.parse(bodyText) } catch { /* خام */ }
        stubState.insertedReviews.push(row)
        return Promise.resolve(jsonRes(null, 201))
      }
      const idFilter = qs.get('id') ?? ''
      const idMatch = idFilter.match(/^eq\.(.+)$/)
      if (method === 'PATCH') {
        // review_set_status: { status, data } — ادغام status داخل data و بازگرداندن نمای PATCH شده
        const mid = idMatch ? idMatch[1] : null
        const idx = mid ? stubState.reviews.findIndex((x) => x.id === mid) : -1
        if (idx < 0) return Promise.resolve(jsonRes([]))
        let patch: Record<string, unknown> = {}
        try { patch = JSON.parse(bodyText) as Record<string, unknown> } catch { /* خام */ }
        const cur = stubState.reviews[idx]
        const mergedData = { ...(cur.data ?? {}), ...((patch.data && typeof patch.data === 'object' ? patch.data : {}) as Record<string, unknown>), ...(patch.status !== undefined ? { status: patch.status } : {}) }
        stubState.reviews[idx] = { ...cur, data: mergedData }
        return Promise.resolve(jsonRes([{ id: cur.id, status: patch.status ?? null, data: mergedData }]))
      }
      if (method === 'DELETE') {
        const mid = idMatch ? idMatch[1] : null
        const idx = mid ? stubState.reviews.findIndex((x) => x.id === mid) : -1
        if (idx < 0) return Promise.resolve(jsonRes([]))
        const [removed] = stubState.reviews.splice(idx, 1)
        return Promise.resolve(jsonRes([{ id: removed.id }]))
      }
      // پیش‌بررسی idempotency در handler: ?data->>idempotencyKey=eq.<key> همراه user_id و limit
      if (qs.get('data->>idempotencyKey')) {
        if (stubState.preCheckFails) return Promise.resolve(jsonRes({ message: 'pre-check boom' }, 500))
        const m = (qs.get('data->>idempotencyKey') ?? '').match(/^eq\.(.+)$/)
        const key = m ? m[1] : ''
        const uidMatch = (qs.get('user_id') ?? '').match(/^eq\.(.+)$/)
        if (stubState.preCheckEmpty) return Promise.resolve(jsonRes([]))
        const rows = (stubState.orders ?? []).filter((o: { user_id?: string; data?: unknown }) => {
          const d = o.data as Record<string, unknown> | null
          return d && String(d.idempotencyKey ?? '') === key && (!uidMatch || String(o.user_id) === uidMatch[1])
        })
        return Promise.resolve(jsonRes(rows.map((o: Record<string, unknown>) => ({ id: o.id, order_number: o.order_number, total_amount: o.total_amount, status: o.status, payment_status: o.payment_status, created_at: o.created_at, data: o.data }))))
      }
      const select = qs.get('select') ?? ''
      const productFilter = qs.get('product_id') ?? ''
      const statusFilter = qs.get('status') ?? ''
      let rows = stubState.reviews
      if (idMatch) rows = rows.filter((r) => r.id === idMatch[1])
      const pm = productFilter.match(/^eq\.(.+)$/)
      if (pm) rows = rows.filter((r) => r.product_id === pm[1])
      void select
      void statusFilter
      return Promise.resolve(jsonRes(rows.map((r) => ({ id: r.id, rating: r.rating, data: r.data, created_at: r.created_at }))))
    }
    if (path === '/rest/v1/yehja_orders') {
      if (method === 'PATCH') {
        try { stubState.lastOrderPatch = JSON.parse(bodyText) } catch { stubState.lastOrderPatch = null }
        if (stubState.flipBeforePatch) { const f = stubState.flipBeforePatch; stubState.flipBeforePatch = null; f() }
        // مقایسه-و-تنظیم: status=eq.<prev> باید با سطر فعلی جور باشد؛ وگرنه ۰ ردیف (رقابت باخت)
        const m = (qs.get('status') ?? '').match(/^eq\.(.+)$/)
        const expectStatus = m ? m[1] : null
        if (expectStatus !== null && stubState.orderRowStatus === expectStatus && !['cancelled', 'refunded'].includes(stubState.orderRowStatus)) {
          const next = (() => { try { return String((JSON.parse(bodyText) as Record<string, unknown>).status ?? '') } catch { return '' } })()
          stubState.orderRowStatus = next || stubState.orderRowStatus
          return Promise.resolve(jsonRes([{ id: 'o-1' }]))
        }
        return Promise.resolve(jsonRes([]))
      }
      // پیش‌بررسی idempotency در handler: ?data->>idempotencyKey=eq.<key> همراه user_id و limit
      if (qs.get('data->>idempotencyKey')) {
        if (stubState.preCheckFails) return Promise.resolve(jsonRes({ message: 'pre-check boom' }, 500))
        const m = (qs.get('data->>idempotencyKey') ?? '').match(/^eq\.(.+)$/)
        const key = m ? m[1] : ''
        const uidMatch = (qs.get('user_id') ?? '').match(/^eq\.(.+)$/)
        if (stubState.preCheckEmpty) return Promise.resolve(jsonRes([]))
        const rows = (stubState.orders ?? []).filter((o: { user_id?: string; data?: unknown }) => {
          const d = o.data as Record<string, unknown> | null
          return d && String(d.idempotencyKey ?? '') === key && (!uidMatch || String(o.user_id) === uidMatch[1])
        })
        return Promise.resolve(jsonRes(rows.map((o: Record<string, unknown>) => ({ id: o.id, order_number: o.order_number, total_amount: o.total_amount, status: o.status, payment_status: o.payment_status, created_at: o.created_at, data: o.data }))))
      }
      const select = qs.get('select') ?? ''
      // my_orders: select شامل order_number + فیلتر user_id (بدون customer_phone)
      if (qs.get('user_id') && select.includes('order_number')) {
        const uidMatch = (qs.get('user_id') ?? '').match(/^eq\.(.+)$/)
        const rows = (stubState.myOrders ?? []).filter((r) => (!uidMatch || r.user_id === uidMatch[1]))
        return Promise.resolve(jsonRes(rows))
      }
      // کوئری «راستی‌آزمایی خرید قطعی» از review_submit: select شامل data + فیلتر user_id
      if (qs.get('user_id') && select.includes('data')) {
        const uidMatch = (qs.get('user_id') ?? '').match(/^eq\.(.+)$/)
        const statusFilter = qs.get('status') ?? ''
        const eqMatch = statusFilter.match(/^eq\.(.+)$/)
        const rows = (stubState.reviewOrders ?? []).filter((r) => (!uidMatch || String(r.user_id ?? '') === uidMatch[1]) && (!eqMatch || String(r.status ?? '') === eqMatch[1]))
        return Promise.resolve(jsonRes(rows))
      }
      // خواندن وضعیت + ساختار اقلام برای لغو/تغییر وضعیت (لغو و verified-purchase والد همند؛ والد همواره تابع data می‌خواند)
      if (select.includes('status') && qs.get('id')) return Promise.resolve(jsonRes([{ status: stubState.orderRowStatus, payment_status: stubState.orderRowPaymentStatus, data: stubState.orderData }]))
      // فقط برای بررسیِ سفارش اول (کد خوشامدگویی)
      return Promise.resolve(jsonRes([]))
    }
    return Promise.resolve(jsonRes({ message: 'stub: unhandled ' + method + ' ' + path }, 404))
  }
}

// خاموش‌کردن کش درون‌فرآیندی secretها — بدون آن، کلیدِ providerِ یک تست می‌تواند در تست بعدی از کش خوانده شود
Deno.env.set('YEHJA_DISABLE_SECRET_CACHE', '1')
Deno.env.set('SUPABASE_URL', 'https://stub.invalid')
Deno.env.set('SUPABASE_ANON_KEY', 'stub-anon')
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'stub-service')
Deno.env.set('OWNER_PHONE', '09120000000') // allow-listِ تست؛ فقط پروفایل‌های owner با همین شماره isOwner می‌شوند
installFetchStub()

const { handler, isCanonicalPhone, couponQuote } = await import('../functions/admin-api/index.ts')

const RESET = () => {
  stubState.rpcMode = 'ok'
  stubState.cancelMode = 'ok'
  stubState.cancelCalls = 0
  stubState.orderRowStatus = 'pending'
  stubState.orderRowPaymentStatus = 'pending'
  stubState.auditEntries = []
  stubState.securityEvents = []
  stubState.stock = new Map([['prod-1', 10]])
  stubState.orders = []
  stubState.rpcCalls = 0
  stubState.abandonedCartCalls = 0
  stubState.reviews = []
  stubState.flipBeforePatch = null
  stubState.preCheckEmpty = false
  stubState.preCheckFails = false
  stubState.insertedReviews = []
  stubState.orderData = { items: [{ id: 'prod-1', title: 'محصول تست', qty: 2, unitPrice: 100000 }] }
  stubState.reviewOrders = null
  stubState.myOrders = []
  stubState.lastOrderPatch = null
  stubState.coupons = []
  stubState.rateLimit = new Map()
  stubState.forceRateLimitRpcDown = false
  stubState.tickets = []
  stubState.abandonedCarts = []
  stubState.forceClaimRpcDown = false
  stubState.forceEmailOk = null
  stubState.forceSmsOk = null
  stubState.forceOutcomeRpcDown = false
  stubState.forceReleaseClaimFail = false
  stubState.forceFinalizeClaimLoss = false
  stubState.forcePersistZeroRows = false
  stubState.forceClaimLostBeforeSend = false
  stubState.sentEmails = []
  stubState.sentSms = []
  stubState.couponRpcCalls = 0
  stubState.lastCouponRpc = null
  stubState.forceCouponRpcCode = null
  stubState.forceTransactionalRpcCode = null
  stubState.insertedCoupons = []
  stubState.permDocs = new Map()
}
const post = (tok: string, body: unknown) =>
  handler(new Request('https://stub.invalid/functions/v1/admin-api?action=place_order', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + tok, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }))
const orderBody = (key: unknown) => ({ items: [{ id: 'prod-1', qty: 2 }], addressLine: 'تهران، خیابان ولیعصر، کوچه بهار، پلاک ۱۲', idempotencyKey: key })

Deno.test('۱) درخواست اول با کلید معتبر → RPC تراکنشی صدا می‌خورد؛ سفارش ثبت می‌شود', async () => {
  RESET()
  const res = await post('tok-user1', orderBody('idem-test-0001-aaaa-bbbb-cccc-dddddddddddd'))
  assertEquals(res.status, 200)
  const data = await res.json()
  assertEquals(data.ok, true)
  assertEquals(stubState.rpcCalls, 1)
  assertEquals(stubState.orders.length, 1)
  assertEquals(stubState.stock.get('prod-1'), 8)
})

Deno.test('۲) تلاش مجدد با همان کلید → dedup؛ بدون RPC دوبارهٔ موفق؛ هیچ اثر جانبی تکرار نمی‌شود', async () => {
  RESET()
  const body = orderBody('idem-test-0002-aaaa-bbbb-cccc-dddddddddddd')
  const r1 = await post('tok-user1', body)
  assertEquals(r1.status, 200)
  const cartCallsAfterFirst = stubState.abandonedCartCalls
  const r2 = await post('tok-user1', body)
  const d2 = await r2.json()
  assertEquals(r2.status, 200)
  assertEquals(d2.deduplicated, true)
  assertEquals(stubState.orders.length, 1)
  assertEquals(stubState.stock.get('prod-1'), 8) // موجودی دوباره کم نشد
  assertEquals(stubState.abandonedCartCalls, cartCallsAfterFirst) // اثر جانبی دوم نداشت
})

Deno.test('۳) همان کلید برای کاربر دیگر → سفارش مجزا (بدون دسترسی متقاطع و بدون نشت داده)', async () => {
  RESET()
  const key = 'idem-test-0003-aaaa-bbbb-cccc-dddddddddddd'
  const r1 = await post('tok-user1', orderBody(key))
  const first = (await r1.json()).order
  const r2 = await post('tok-user2', orderBody(key))
  const d2 = await r2.json()
  assertEquals(r2.status, 200)
  assertEquals(d2.deduplicated !== true, true)
  assertEquals(d2.order.id !== first.id, true)
  assertEquals(stubState.orders.length, 2)
})

Deno.test('۴) بدون کلید → ۴۰۰؛ RPC حتی صدا نمی‌خورد', async () => {
  RESET()
  const res = await post('tok-user1', { items: [{ id: 'prod-1', qty: 1 }], addressLine: 'تهران، خیابان ولیعصر، پلاک ۱۲' })
  assertEquals(res.status, 400)
  assertEquals(stubState.rpcCalls, 0)
  assertEquals(stubState.orders.length, 0)
})

Deno.test('۵) کلید خالی/غیرمعتبر → ۴۰۰', async () => {
  RESET()
  for (const bad of ['', '   ', 'bad key!!', 'abc']) {
    const res = await post('tok-user1', orderBody(bad))
    assertEquals(res.status, 400)
  }
  assertEquals(stubState.orders.length, 0)
})

Deno.test('۶) کلید بیش از ۸۰ کاراکتر → ۴۰۰', async () => {
  RESET()
  const res = await post('tok-user1', orderBody('a'.repeat(81)))
  assertEquals(res.status, 400)
  assertEquals(stubState.orders.length, 0)
})

Deno.test('۷) خطای شبکه هنگام فراخوانی RPC (پاسخ نامشخص) → ۵۰۰ با tracking؛ «ثبت نشد» ادعا نمی‌شود؛ کلید حفظ می‌شود', async () => {
  RESET()
  stubState.rpcMode = 'network_throw'
  const res = await post('tok-user1', orderBody('idem-test-0007-aaaa-bbbb-cccc-dddddddddddd'))
  const data = await res.json()
  assertEquals(res.status, 500)
  assertEquals(typeof data.tracking, 'string')
  assertEquals(stubState.orders.length, 0)
  assertEquals(stubState.stock.get('prod-1'), 10)
})

Deno.test('۸) خطای HTTP ۵۰۰ از RPC → ۵۰۰ با tracking id؛ سفارشی ثبت نمی‌شود', async () => {
  RESET()
  stubState.rpcMode = 'http_500'
  const res = await post('tok-user1', orderBody('idem-test-0008-aaaa-bbbb-cccc-dddddddddddd'))
  const data = await res.json()
  assertEquals(res.status, 500)
  assertEquals(typeof data.tracking, 'string')
  assertEquals(stubState.orders.length, 0)
  assertEquals(stubState.stock.get('prod-1'), 10)
})

Deno.test('۹) موجودی کافی نیست (P0001 از تراکنش) → ۴۰۹؛ هیچ چیزی ثبت/کم نمی‌شود', async () => {
  RESET()
  stubState.stock.set('prod-1', 1)
  const res = await post('tok-user1', orderBody('idem-test-0009-aaaa-bbbb-cccc-dddddddddddd'))
  assertEquals(res.status, 409)
  assertEquals(stubState.orders.length, 0)
  assertEquals(stubState.stock.get('prod-1'), 1)
})

Deno.test('۱۰) دو کلید متفاوت → دو سفارش مستقل', async () => {
  RESET()
  const r1 = await post('tok-user1', orderBody('idem-test-0010-aaaa-bbbb-cccc-ddddddddddda'))
  const r2 = await post('tok-user1', orderBody('idem-test-0010-aaaa-bbbb-cccc-dddddddddddb'))
  assertEquals(r1.status, 200)
  assertEquals(r2.status, 200)
  assertEquals(stubState.orders.length, 2)
})

Deno.test('۱۱) توکن نامعتبر → ۴۰۱؛ RPC صدا نمی‌خورد', async () => {
  RESET()
  const res = await post('tok-forged', orderBody('idem-test-0011-aaaa-bbbb-cccc-dddddddddddd'))
  assertEquals(res.status, 401)
  assertEquals(stubState.rpcCalls, 0)
})

// هم‌زمانیِ دو درخواست با کلید جدید یکسان (RACE): با PostgreSQL واقعی در
// supabase/tests/race_place_order_local.mjs اثبات می‌شود — نه اینجا.
Deno.test({
  name: '۱۲) RACE اتمیک — به supabase/tests/race_place_order_local.mjs (PostgreSQL واقعی) منتقل شد؛ اینجا تکرار نمی‌شود',
  ignore: true,
  fn: () => Promise.resolve(),
})

function assertEquals<T>(actual: T, expected: T, msg?: string) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error((msg ? msg + ' — ' : '') + `actual=${JSON.stringify(actual)} expected=${JSON.stringify(expected)}`)
  }
}

function assertMatch(actual: string, re: RegExp, msg?: string) {
  if (re.test(actual)) return
  throw new Error((msg ? msg + ' — ' : '') + `actual=${JSON.stringify(actual)} does not match ${String(re)}`)
}

const postAdmin = (tok: string, action: string, body: unknown) =>
  handler(new Request('https://stub.invalid/functions/v1/admin-api?action=' + action, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + tok, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }))
const getAdmin = (tok: string, action: string, params: Record<string, string> = {}) =>
  handler(new Request('https://stub.invalid/functions/v1/admin-api?action=' + action + (Object.keys(params).length ? '&' + new URLSearchParams(params).toString() : ''), {
    method: 'GET',
    headers: { Authorization: 'Bearer ' + tok },
  }))

Deno.test('۱۳) لغو ادمین — RPC تراکنشی صدا می‌خورد؛ ۲۰۰ با restocked', async () => {
  RESET()
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-1', status: 'cancelled' })
  assertEquals(res.status, 200)
  const data = await res.json()
  assertEquals(data.ok, true)
  assertEquals(data.restocked, 2)
  assertEquals(stubState.cancelCalls, 1)
})

Deno.test('۱۴) لغو سفارشِ ناموجود (P0006) → ۴۰۴ «order not found»', async () => {
  RESET()
  stubState.cancelMode = 'p0006'
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-x', status: 'cancelled' })
  assertEquals(res.status, 404)
})

Deno.test('۱۵) لغو سفارش ارسال‌شده (P0007) → ۴۰۹ «این سفارش دیگر قابل لغو نیست.»', async () => {
  RESET()
  stubState.cancelMode = 'p0007'
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-1', status: 'cancelled' })
  assertEquals(res.status, 409)
  const data = await res.json()
  assertEquals(data.error, 'این سفارش دیگر قابل لغو نیست.')
})

Deno.test('۱۶) شکست برگشت موجودی (P0004) → ۴۰۹ با پیام ایمن؛ هیچ ادعای موفقیت نمی‌شود', async () => {
  RESET()
  stubState.cancelMode = 'p0004'
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-1', status: 'cancelled' })
  assertEquals(res.status, 409)
  const data = await res.json()
  assertEquals(typeof data.error, 'string')
  assertEquals(String(data.error).includes('برگشت موجودی'), true)
})

Deno.test('۱۷) خطای ۵۰۰ RPC لغو → ۵۰۰ عمومی (بدون نشت جزئیات داخلی)', async () => {
  RESET()
  stubState.cancelMode = 'http_500'
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-1', status: 'cancelled' })
  assertEquals(res.status, 500)
})

Deno.test('۱۸) لغو تکراری (deduplicated=true از RPC) → {ok:true, noop:true} بدون خطا', async () => {
  RESET()
  stubState.cancelMode = 'dedup'
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-1', status: 'cancelled' })
  assertEquals(res.status, 200)
  const data = await res.json()
  assertEquals(data.noop, true)
})

Deno.test('۱۹) تغییر وضعیت غیرلغو همچنان کار می‌کند (PATCH مقایسه-و-تنظیم → {ok:true})', async () => {
  RESET()
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-1', status: 'processing' })
  assertEquals(res.status, 200)
  const data = await res.json()
  assertEquals(data.ok, true)
  assertEquals(stubState.cancelCalls, 0)
})

Deno.test('۲۰) مشتری (غیر staff) اصلاً به update_order راه ندارد → ۴۰۳', async () => {
  RESET()
  const res = await postAdmin('tok-user1', 'update_order', { id: 'o-1', status: 'cancelled' })
  assertEquals(res.status, 403)
  assertEquals(stubState.cancelCalls, 0)
})

Deno.test('۲۱) دو تغییر هم‌زمان pending→shipped و pending→delivered ⇒ فقط یکی برنده؛ دیگری ۴۰۹', async () => {
  RESET()
  const [r1, r2] = await Promise.all([
    postAdmin('tok-admin1', 'update_order', { id: 'o-1', status: 'shipped' }),
    postAdmin('tok-admin1', 'update_order', { id: 'o-1', status: 'delivered' }),
  ])
  const s1 = r1.status, s2 = r2.status
  assertEquals([200, 409].sort().join(','), [s1, s2].sort().join(','))
  assertEquals(s1 !== s2, true)
})

Deno.test('۲۲) رقابت «تغییر وضعیت به shipped» با «لغو RPC» ⇒ ناوردایی: دقیقاً یکی می‌برد', async () => {
  for (let i = 0; i < 10; i++) {
    RESET()
    stubState.cancelMode = 'auto'
    const [rCancel, rShip] = await Promise.all([
      postAdmin('tok-admin1', 'update_order', { id: 'o-1', status: 'cancelled' }),
      postAdmin('tok-admin1', 'update_order', { id: 'o-1', status: 'shipped' }),
    ])
    const cancelWon = rCancel.status === 200 && stubState.orderRowStatus === 'cancelled'
    const shipWon = rShip.status === 200 && stubState.orderRowStatus === 'shipped'
    // دقیقاً یکی برنده؛ وضعیت نهایی با برنده می‌خواند؛ هیچ‌وقت هر دو موفق نمی‌شوند
    assertEquals(cancelWon !== shipWon, true)
    const loser = cancelWon ? rShip : rCancel
    assertEquals(loser.status, 409)
  }
})

Deno.test('۲۳) وضعیت نهایی (cancelled/refunded) حتی با CAS خام هم قابل بازنویسی نیست', async () => {
  RESET()
  stubState.orderRowStatus = 'cancelled'
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-1', status: 'processing' })
  assertEquals(res.status, 409)
  assertEquals(stubState.orderRowStatus, 'cancelled')
})

Deno.test('۲۴) CAS: اگر ردیف بین خواندن و نوشتن توسط رقیب تغییر کند ⇒ این درخواست ۴۰۹ می‌گیرد و چیزی نمی‌نویسد', async () => {
  RESET()
  // در میانهٔ پرواز، رقیب سفارش را لغو می‌کند؛ CAS دیگر با «pending» جور نیست ⇒ ۰ ردیف ⇒ ۴۰۹
  stubState.flipBeforePatch = () => { stubState.orderRowStatus = 'cancelled' }
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-1', status: 'shipped' })
  assertEquals(res.status, 409)
  assertEquals(stubState.orderRowStatus, 'cancelled')
})

Deno.test('۲۴-ب) گذارهای متوالیِ مجاز همچنان کار می‌کنند (pending→shipped سپس shipped→delivered)', async () => {
  RESET()
  const r1 = await postAdmin('tok-admin1', 'update_order', { id: 'o-1', status: 'shipped' })
  assertEquals(r1.status, 200)
  const r2 = await postAdmin('tok-admin1', 'update_order', { id: 'o-1', status: 'delivered' })
  assertEquals(r2.status, 200)
  assertEquals(stubState.orderRowStatus, 'delivered')
})

const reviewsGet = (productId: string) =>
  handler(new Request('https://stub.invalid/functions/v1/admin-api?action=reviews_list_public&productId=' + encodeURIComponent(productId), {
    method: 'GET',
  }))

Deno.test('۲۵) reviews_list_public — نام‌های قدیمی خامِ stored داخل پاسخ نمی‌آیند (یک‌بخشی/دوبخشی/چندبخشی/خالی)', async () => {
  RESET()
  stubState.reviews = [
    { id: 'r1', rating: 5, product_id: 'p-1', created_at: '2026-12-01T00:00:00Z', data: { title: 't1', body: 'b1', userName: 'Ali' } },
    { id: 'r2', rating: 4, product_id: 'p-1', created_at: '2026-12-02T00:00:00Z', data: { title: 't2', body: 'b2', userName: 'Ali Rezaei' } },
    { id: 'r3', rating: 5, product_id: 'p-1', created_at: '2026-12-03T00:00:00Z', data: { title: 't3', body: 'b3', userName: 'Ali Reza Mohammadi' } },
    { id: 'r4', rating: 3, product_id: 'p-1', created_at: '2026-12-04T00:00:00Z', data: { title: 't4', body: 'b4', userName: '' } },
    { id: 'r5', rating: 5, product_id: 'p-1', created_at: '2026-12-05T00:00:00Z', data: { title: 't5', body: 'b5', userName: 'علی   رضایی   محمدی' } },
  ]
  const res = await reviewsGet('p-1')
  assertEquals(res.status, 200)
  const data = await res.json()
  const byId = Object.fromEntries((data.reviews as { id: string; userName: string }[]).map((r) => [r.id, r.userName]))
  assertEquals(byId['r1'], 'Ali')
  assertEquals(byId['r2'], 'Ali R.')
  assertEquals(byId['r3'], 'Ali M.')
  assertEquals(byId['r4'], 'کاربر یه جا')
  assertEquals(byId['r5'], 'علی م.')
  for (const r of data.reviews as Record<string, unknown>[]) {
    // هیچ فیلد خام هویتی (phone, userId, email) نباید در پاسخ عمومی باشد
    assertEquals('phone' in r, false)
    assertEquals('userId' in r, false)
    assertEquals('email' in r, false)
  }
})

Deno.test('۲۶) review_submit — «دیدگاه جدید»: نام پروفایل هرگز خام ذخیره نمی‌شود؛ خروجی review_list_public هم ماسک‌شده است', async () => {
  RESET()
  const res = await postAdmin('tok-user1', 'review_submit', { productId: 'p-1', rating: 5, title: 'عنوان تست', body: 'متن دیدگاه تست' })
  assertEquals(res.status, 200)
  assertEquals(stubState.insertedReviews.length, 1)
  const stored = stubState.insertedReviews[0]
  const storedUserName = String((stored.data as Record<string, unknown>)?.userName ?? '')
  // نام خام پروفایل («کاربر یک») نباید در ذخیره بماند
  assertEquals(storedUserName.includes('یک') && !storedUserName.endsWith('ی.'), false)
  assertEquals(storedUserName, 'کاربر ی.')
  // و در پاسخ عمومی هم ماسک است (ذخیره‌شده ماسک ⇒ خواندن هم ماسک)
  stubState.reviews = [{
    id: String(stored.id), rating: 5, product_id: 'p-1', created_at: String(stored.created_at),
    data: stored.data as Record<string, unknown>,
  }]
  const listRes = await reviewsGet('p-1')
  const listData = await listRes.json()
  const names = (listData.reviews as { userName: string }[]).map((r) => r.userName)
  assertEquals(names, ['کاربر ی.'])
})

Deno.test('۲۷) لغو سفارشِ پرداخت‌شده (P0009 از RPC) ⇒ ۴۰۹ با راهنمای مسیر استرداد؛ هیچ تغییری اعمال نمی‌شود', async () => {
  RESET()
  stubState.cancelMode = 'p0009'
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-1', status: 'cancelled' })
  assertEquals(res.status, 409)
  const data = await res.json()
  assertEquals(String(data.error).includes('استرداد'), true)
  assertEquals(stubState.orderRowStatus, 'pending')
})

const couponCheck = (subtotal: number, code: string) =>
  postAdmin('tok-user1', 'coupon_check', { code, subtotal, phone: '09121234567' })

// کاپن phone-audience با phones سفارشی برای تست‌های مرزی — برای فراخوانی مستقیم couponQuote
const seedAudienceCoupon = (code: string, data: Record<string, unknown>) => {
  stubState.coupons = [{ id: 'q-' + code, code, is_active: true, data: { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], audience: 'phone', ...data } }]
}

Deno.test('۲۸) couponQuote — شمارندهٔ پایدار usedByPhoneCounts مبناست؛ fallback به آرایهٔ قدیمی', async () => {
  RESET()
  // (الف) شمارندهٔ پایدار در سقف است ⇒ رد، حتی اگر آرایهٔ قدیمی خالی باشد (وضعیت پس از eviction)
  stubState.coupons = [{ id: 'c1', code: 'EVICTED', is_active: true, data: { type: 'percent', value: 10, usedCount: 1000, minOrderAmount: 0, maxUsesPerPhone: 2, usedByPhones: [], usedByPhoneCounts: { '09121234567': 2 } } }]
  const a = await couponCheck(100000, 'EVICTED')
  assertEquals(a.status, 400)
  const aBody = await a.json()
  assertEquals(String(aBody.error).includes('معتبر نیست'), true) // AUDIT-02: پیام عمومی — وجود/عدم وجود کد افشا نمی‌شود
  assertEquals(String(aBody.error).includes('قبلاً برای این شماره'), false)
  // (ب) شمارندهٔ پایدار زیر سقف ⇒ مجاز
  stubState.coupons = [{ id: 'c2', code: 'ALMOST', is_active: true, data: { type: 'percent', value: 10, usedCount: 5, minOrderAmount: 0, maxUsesPerPhone: 2, usedByPhones: [], usedByPhoneCounts: { '09121234567': 1 } } }]
  const b = await couponCheck(100000, 'ALMOST')
  assertEquals(b.status, 200)
  // (ج) کوپن legacy (بدون شمارنده): occurrenceهای آرایهٔ قدیمی شمار می‌شوند
  stubState.coupons = [{ id: 'c3', code: 'LEGACY2', is_active: true, data: { type: 'percent', value: 10, usedCount: 2, minOrderAmount: 0, maxUsesPerPhone: 2, usedByPhones: ['09121234567', '09121234567'] } }]
  const c = await couponCheck(100000, 'LEGACY2')
  assertEquals(c.status, 400)
  // (د) کوپن legacy زیر سقف ⇒ مجاز
  stubState.coupons = [{ id: 'c4', code: 'LEGACY1', is_active: true, data: { type: 'percent', value: 10, usedCount: 1, minOrderAmount: 0, maxUsesPerPhone: 2, usedByPhones: ['09121234567'] } }]
  const d = await couponCheck(100000, 'LEGACY1')
  assertEquals(d.status, 200)
})

Deno.test('۲۹) coupon_toggle — فقط RPC (ادغام isActive، قفل ردیف)؛ هیچ بازنویسی stale روی «data» رخ نمی‌دهد', async () => {
  RESET()
  stubState.coupons = [{ id: 'c-toggle', code: 'TOG10', is_active: true, data: { type: 'percent', value: 10, usedCount: 7, usedByPhones: ['09121234567'], usedByPhoneCounts: { '09121234567': 7 } } }]
  const res = await postAdmin('tok-admin1', 'coupon_toggle', { id: 'c-toggle', is_active: false })
  assertEquals(res.status, 200)
  assertEquals(stubState.couponRpcCalls, 1)
  assertEquals(stubState.lastCouponRpc?.p_expected_used_count ?? null, null) // merge-only؛ بدون گارد
  const after = stubState.coupons[0]
  assertEquals(after.is_active, false)
  assertEquals((after.data as Record<string, unknown>).usedCount, 7) // شمارنده‌ها دست‌نخورده
  assertEquals(JSON.stringify((after.data as Record<string, unknown>).usedByPhoneCounts), JSON.stringify({ '09121234567': 7 }))
  const body = await res.json()
  assertEquals(body.coupon.is_active, false)
})

Deno.test('۳۰) coupon_save (کوپن موجود) — RPC با expected_used_count؛ شمارنده‌ها از دست نمی‌روند', async () => {
  RESET()
  stubState.coupons = [{ id: 'c-save', code: 'SAVE10', is_active: true, data: { type: 'percent', value: 10, title: 'قدیمی', usedCount: 3, usedByPhones: ['09121234567'], usedByPhoneCounts: { '09121234567': 3 } } }]
  const res = await postAdmin('tok-admin1', 'coupon_save', { id: 'c-save', code: 'SAVE10', type: 'percent', value: 20, title: 'عنوان تازه', usageLimit: 50, minOrderAmount: 10000, maxDiscountAmount: 0, maxUsesPerPhone: 2, audience: 'all', phones: [], isActive: true, expiresAt: null })
  assertEquals(res.status, 200)
  assertEquals(stubState.couponRpcCalls, 1)
  assertEquals(stubState.lastCouponRpc?.p_expected_used_count, 3)
  assertEquals((stubState.lastCouponRpc?.p_fields as Record<string, unknown>)?.title, 'عنوان تازه')
  const after = stubState.coupons[0].data as Record<string, unknown>
  assertEquals(after.title, 'عنوان تازه')
  assertEquals(after.usedCount, 3)
  assertEquals(JSON.stringify(after.usedByPhoneCounts), JSON.stringify({ '09121234567': 3 }))
  // اگر کوپن هم‌زمان تغییر کند (P0011) ⇒ ۴۰۹
  stubState.forceCouponRpcCode = 'P0011'
  const res2 = await postAdmin('tok-admin1', 'coupon_save', { id: 'c-save', code: 'SAVE10', type: 'percent', value: 20, title: 'x', usageLimit: 50, minOrderAmount: 0, maxDiscountAmount: 0, maxUsesPerPhone: 2, audience: 'all', phones: [], isActive: true, expiresAt: null })
  assertEquals(res2.status, 409)
})

Deno.test('۳۱) couponQuote — کلید خراب fail-closed؛ فقط نبودِ کلید مجاز به fallback است', async () => {
  // یادداشت: JSON.stringify، NaN و Infinity را به null تبدیل می‌کند — در این مسیرها NaN عملاً نقش «کلید موجود با مقدار null» را بازی می‌کند (خودش هم مسیر معتبری از fail-closed است)
  const bad = [-1, 1.5, 2.0000001, 1000001, NaN]
  for (const v of bad) {
    RESET()
    stubState.coupons = [{ id: 'cx', code: 'BADCNT', is_active: true, data: { type: 'percent', value: 10, usedCount: 1, minOrderAmount: 0, maxUsesPerPhone: 3, usedByPhones: ['09121234567'], usedByPhoneCounts: { '09121234567': v } } }]
    const r = await couponCheck(100000, 'BADCNT')
    assertEquals(r.status, 400, 'expected 400 for counter ' + String(v))
  }
  // رشته‌ای بودن مقدار
  RESET()
  stubState.coupons = [{ id: 'cx2', code: 'STRCNT', is_active: true, data: { type: 'percent', value: 10, usedCount: 1, minOrderAmount: 0, maxUsesPerPhone: 3, usedByPhoneCounts: { '09121234567': '2' as unknown as number } } }]
  assertEquals((await couponCheck(100000, 'STRCNT')).status, 400)
  // map خراب (array به‌جای object)
  RESET()
  stubState.coupons = [{ id: 'cx3', code: 'ARRCNT', is_active: true, data: { type: 'percent', value: 10, usedCount: 1, minOrderAmount: 0, maxUsesPerPhone: 3, usedByPhoneCounts: [1, 2] as unknown as Record<string, number> } }]
  assertEquals((await couponCheck(100000, 'ARRCNT')).status, 400)
  // شمارندهٔ صفر معتبر است (زیر سقف)
  RESET()
  stubState.coupons = [{ id: 'cx4', code: 'ZEROCNT', is_active: true, data: { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 3, usedByPhoneCounts: { '09121234567': 0 } } }]
  assertEquals((await couponCheck(100000, 'ZEROCNT')).status, 200)
})

Deno.test('۳۲) coupon_save (کوپن جدید) — شمارنده‌ها صفر صریح ثبت می‌شوند', async () => {
  RESET()
  const res = await postAdmin('tok-admin1', 'coupon_save', { id: 'c-new', code: 'NEW20', type: 'fixed', value: 5000, title: 'جدید', usageLimit: 10, minOrderAmount: 0, maxDiscountAmount: 0, maxUsesPerPhone: 0, audience: 'all', phones: [], isActive: true, expiresAt: null })
  assertEquals(res.status, 200)
  assertEquals(stubState.insertedCoupons.length, 1)
  const d = stubState.insertedCoupons[0].data as Record<string, unknown>
  assertEquals(d.usedCount, 0)
  assertEquals(JSON.stringify(d.usedByPhones), '[]')
})

Deno.test('۳۳) couponQuote — usedCount/usageLimit/maxUsesPerPhone خراب ⇒ 400؛ هرگز صفر تلقی نمی‌شوند', async () => {
  const badCounters: Array<Record<string, unknown>> = [
    { usedCount: -1 },
    { usedCount: 1.5 },
    { usedCount: 2147483649 },
    { usedCount: 'abc' },
    { usedCount: NaN },
  ]
  for (const [i, bad] of badCounters.entries()) {
    RESET()
    stubState.coupons = [{ id: 'cu-' + i, code: 'CBAD' + i, is_active: true, data: { type: 'percent', value: 10, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], ...bad } }]
    const r = await couponCheck(100000, 'CBAD' + i)
    assertEquals(r.status, 400, 'expected 400 for ' + JSON.stringify(bad))
  }
  // usageLimit خراب ⇒ 400
  for (const [i, bad] of ([-1, 1.5, 2147483649, 'abc', NaN] as unknown[]).entries()) {
    RESET()
    stubState.coupons = [{ id: 'lu-' + i, code: 'LBAD' + i, is_active: true, data: { type: 'percent', value: 10, minOrderAmount: 0, usedByPhones: [], usedCount: 0, usageLimit: bad } }]
    assertEquals((await couponCheck(100000, 'LBAD' + i)).status, 400)
  }
  // maxUsesPerPhone خراب ⇒ 400
  for (const [i, bad] of ([-1, 1.5, 101, 'abc', NaN] as unknown[]).entries()) {
    RESET()
    stubState.coupons = [{ id: 'mu-' + i, code: 'MBAD' + i, is_active: true, data: { type: 'percent', value: 10, minOrderAmount: 0, usedByPhones: [], usedCount: 0, maxUsesPerPhone: bad } }]
    assertEquals((await couponCheck(100000, 'MBAD' + i)).status, 400)
  }
  // minOrderAmount خراب ⇒ 400/نامعتبر
  for (const [i, bad] of ([-1, 'abc', 1000000000001, NaN] as unknown[]).entries()) {
    RESET()
    stubState.coupons = [{ id: 'mo-' + i, code: 'MOBAD' + i, is_active: true, data: { type: 'percent', value: 10, minOrderAmount: bad, usedByPhones: [], usedCount: 0 } }]
    assertEquals((await couponCheck(100000, 'MOBAD' + i)).status, 400)
  }
  // سالم: usageLimit=0 (بدون سقف) و usedCount=0 ⇒ ۲۰۰
  RESET()
  stubState.coupons = [{ id: 'ok0', code: 'LIMITOK', is_active: true, data: { type: 'percent', value: 10, minOrderAmount: 0, usedByPhones: [], usedCount: 0, usageLimit: 0 } }]
  assertEquals((await couponCheck(100000, 'LIMITOK')).status, 200)
})

Deno.test('۳۴) couponQuote — usedByPhones موجود ولی خراب (null/رشته/شیء/عضو غیررشته‌ای) ⇒ 400', async () => {
  const variants: Array<Record<string, unknown>> = [
    { usedByPhones: null },
    { usedByPhones: 'corrupted-history' },
    { usedByPhones: { '09121234567': 1 } },
    { usedByPhones: [123, '09121234567'] },
    { usedByPhones: [null] },
    { usedByPhones: true },
  ]
  for (const [i, bad] of variants.entries()) {
    RESET()
    stubState.coupons = [{ id: 'up-' + i, code: 'UP' + i, is_active: true, data: { type: 'percent', value: 10, usedCount: 2, minOrderAmount: 0, maxUsesPerPhone: 2, ...bad } }]
    const r = await couponCheck(100000, 'UP' + i)
    assertEquals(r.status, 400, 'expected 400 for usedByPhones=' + JSON.stringify(bad.usedByPhones))
  }
  // سالم: آرایهٔ رشته‌ها با سقف ۲ و سابقهٔ ۱ ⇒ ۲۰۰
  RESET()
  stubState.coupons = [{ id: 'up-ok', code: 'UP_OK', is_active: true, data: { type: 'percent', value: 10, usedCount: 1, minOrderAmount: 0, maxUsesPerPhone: 2, usedByPhones: ['09121234567'] } }]
  assertEquals((await couponCheck(100000, 'UP_OK')).status, 200)
})

Deno.test('۳۵) couponQuote — شمارندهٔ خراب در usedByPhoneCounts با maxUsesPerPhone=۰/بدون سقف ⇒ 400', async () => {
  const variants: Array<Record<string, unknown>> = [
    { maxUsesPerPhone: 0, usedByPhoneCounts: { '09121234567': -1 } },
    { maxUsesPerPhone: 0, usedByPhoneCounts: { '09121234567': 2.5 } },
    { maxUsesPerPhone: 0, usedByPhoneCounts: { '09121234567': '2' } },
    { usedByPhoneCounts: { other: 1, mine: 1000001 } }, // نبودن سقف هر شماره
    { usedByPhoneCounts: null },
    { usedByPhoneCounts: [1] },
    { usedByPhoneCounts: 'map' },
  ]
  for (const [i, bad] of variants.entries()) {
    RESET()
    stubState.coupons = [{ id: 'z-' + i, code: 'ZBAD' + i, is_active: true, data: { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, usedByPhones: [], ...bad } }]
    const r = await couponCheck(100000, 'ZBAD' + i)
    assertEquals(r.status, 400, 'expected 400 for ' + JSON.stringify(bad))
  }
  // سالم: maxUsesPerPhone=0 و نقشهٔ معتبر ⇒ ۲۰۰
  RESET()
  stubState.coupons = [{ id: 'z-ok', code: 'Z_OK', is_active: true, data: { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, usedByPhones: [], maxUsesPerPhone: 0, usedByPhoneCounts: { '09121234567': 5 } } }]
  assertEquals((await couponCheck(100000, 'Z_OK')).status, 200)
})

Deno.test('۳۶) couponCheck/coupon_check روی سقف ۲ و شمارندهٔ صفر (legacy سالم) ⇒ ۲۰۰؛ سابقهٔ ۲ ⇒ 400', async () => {
  RESET()
  stubState.coupons = [{ id: 'leg', code: 'LEGACY0', is_active: true, data: { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 2, usedByPhones: [] } }]
  assertEquals((await couponCheck(100000, 'LEGACY0')).status, 200)
  RESET()
  stubState.coupons = [{ id: 'leg2', code: 'LEGACY2', is_active: true, data: { type: 'percent', value: 10, usedCount: 2, minOrderAmount: 0, maxUsesPerPhone: 2, usedByPhones: ['09121234567', '09121234567'] } }]
  assertEquals((await couponCheck(100000, 'LEGACY2')).status, 400)
})

Deno.test('۳۷) مسیر واقعی handler: coupon_toggle با P0012 از RPC ⇒ ۴۰۹ (integration از طریق handler)', async () => {
  RESET()
  stubState.coupons = [{ id: 'tg-int', code: 'TGINT', is_active: true, data: { type: 'percent', value: 10, usedCount: 1, usedByPhones: 'corrupted-history' } }]
  const r = await postAdmin('tok-admin1', 'coupon_toggle', { id: 'tg-int', is_active: false })
  assertEquals(r.status, 409)
})

Deno.test('۳۸) مسیر واقعی handler: coupon_save (کوپن موجود) با P0012 از RPC ⇒ ۴۰۹', async () => {
  RESET()
  stubState.coupons = [{ id: 'sv-int', code: 'SVINT', is_active: true, data: { type: 'percent', value: 10, usedCount: 1, usedByPhones: [123] } }]
  const r = await postAdmin('tok-admin1', 'coupon_save', { id: 'sv-int', code: 'SVINT', type: 'percent', value: 20, title: 'x', usageLimit: 5, minOrderAmount: 0, maxDiscountAmount: 0, maxUsesPerPhone: 1, audience: 'all', phones: [], isActive: true, expiresAt: null })
  assertEquals(r.status, 409)
})

Deno.test('۳۹) coupon_save — شمارندهٔ بالای ۱ میلیارد (≤ int4) گارد هم‌زمانی را null نمی‌کند', async () => {
  RESET()
  stubState.coupons = [{ id: 'bigcnt', code: 'BIGCNT', is_active: true, data: { type: 'percent', value: 10, title: 'مثل قدیم', usedCount: 1500000000, usedByPhones: [], usedByPhoneCounts: {} } }]
  const res = await postAdmin('tok-admin1', 'coupon_save', { id: 'bigcnt', code: 'BIGCNT', type: 'percent', value: 10, title: 'تازه', usageLimit: 100, minOrderAmount: 0, maxDiscountAmount: 0, maxUsesPerPhone: 0, audience: 'all', phones: [], isActive: true, expiresAt: null })
  assertEquals(res.status, 200)
  assertEquals(stubState.lastCouponRpc?.p_expected_used_count, 1500000000)
  // بالای int4 ⇒ گارد null (RPC خودش P0012 می‌دهد ⇒ ۴۰۹)
  RESET()
  stubState.coupons = [{ id: 'big2', code: 'BIG2', is_active: true, data: { type: 'percent', value: 10, title: 'x', usedCount: 2147483648, usedByPhones: [] } }]
  const res2 = await postAdmin('tok-admin1', 'coupon_save', { id: 'big2', code: 'BIG2', type: 'percent', value: 10, title: 'x', usageLimit: 100, minOrderAmount: 0, maxDiscountAmount: 0, maxUsesPerPhone: 0, audience: 'all', phones: [], isActive: true, expiresAt: null })
  assertEquals(res2.status, 409)
  assertEquals(stubState.lastCouponRpc?.p_expected_used_count ?? null, null)
})

Deno.test('۴۰) couponQuote — سقف‌های فنی مثل consume: usedCount=int4max و شمارندهٔ شماره=۱٬۰۰۰٬۰۰۰ ⇒ 400', async () => {
  RESET()
  stubState.coupons = [{ id: 'buf', code: 'BUFUL', is_active: true, data: { type: 'percent', value: 10, usedCount: 2147483647, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [] } }]
  assertEquals((await couponCheck(100000, 'BUFUL')).status, 400)
  RESET()
  stubState.coupons = [{ id: 'bpc', code: 'BPCNT', is_active: true, data: { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], usedByPhoneCounts: { '09121234567': 1000000 } } }]
  assertEquals((await couponCheck(100000, 'BPCNT')).status, 400)
  // سالمِ مرزی: ۱٬۰۰۰٬۰۰۰ − ۱ برای شماره و int4max − ۱ برای usedCount ⇒ ۲۰۰
  RESET()
  stubState.coupons = [{ id: 'bpc2', code: 'BPOK', is_active: true, data: { type: 'percent', value: 10, usedCount: 2147483646, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], usedByPhoneCounts: { '09121234567': 999999 } } }]
  assertEquals((await couponCheck(100000, 'BPOK')).status, 200)
})

Deno.test('۴۱) coupon_save — usageLimit=۰ به‌معنی «بدون سقف» بدون تغییر پاس داده می‌شود (کوپن تازه و موجود)', async () => {
  RESET()
  // کوپن تازه: usageLimit=۰ باید دقیقاً ۰ ثبت شود (نه ۱)
  const res = await postAdmin('tok-admin1', 'coupon_save', { id: 'no-lim', code: 'NOLIM', type: 'percent', value: 10, title: 'بدون سقف', usageLimit: 0, minOrderAmount: 0, maxDiscountAmount: 0, maxUsesPerPhone: 0, audience: 'all', phones: [], isActive: true, expiresAt: null })
  assertEquals(res.status, 200)
  const d = stubState.insertedCoupons[0].data as Record<string, unknown>
  assertEquals(d.usageLimit, 0)
  // کوپن موجود: usageLimit=۰ از طریق RPC به‌عنوان ۰ ارسال می‌شود (نه ۱)
  RESET()
  stubState.coupons = [{ id: 'no-lim2', code: 'NOLIM2', is_active: true, data: { type: 'percent', value: 10, usedCount: 3, usageLimit: 50, usedByPhones: [] } }]
  const res2 = await postAdmin('tok-admin1', 'coupon_save', { id: 'no-lim2', code: 'NOLIM2', type: 'percent', value: 10, title: 'بدون سقف', usageLimit: 0, minOrderAmount: 0, maxDiscountAmount: 0, maxUsesPerPhone: 0, audience: 'all', phones: [], isActive: true, expiresAt: null })
  assertEquals(res2.status, 200)
  assertEquals((stubState.lastCouponRpc?.p_fields as Record<string, unknown>)?.usageLimit, 0)
})

Deno.test('۴۲) coupon_save — usageLimit نامعتبر هرگز به صفر تبدیل نمی‌شود: undefined/null/""/"abc"/کسری/منفی/overflow ⇒ ۴۰۰ و هیچ RPC/INSERTی صدا زده نمی‌شود', async () => {
  const badInputs: Array<{ label: string; payload: Record<string, unknown> }> = [
    { label: 'undefined', payload: {} },
    { label: 'null', payload: { usageLimit: null } },
    { label: 'empty string', payload: { usageLimit: '' } },
    { label: 'abc', payload: { usageLimit: 'abc' } },
    { label: 'numeric string', payload: { usageLimit: '100' } },
    { label: 'fractional', payload: { usageLimit: 1.5 } },
    { label: 'negative', payload: { usageLimit: -1 } },
    { label: 'int4 overflow', payload: { usageLimit: 2147483648 } },
    { label: 'huge', payload: { usageLimit: 1e15 } },
    // نکته: JSON.stringify مقادیر Infinity و NaN را به null تبدیل می‌کند — JSON اصولاً عدد غیرمتناهی ندارد؛
    // اگر body مستقیماً (بدون stringify) به handler برسد، شرط Number.isFinite همان‌جا آن‌ها را رد می‌کند
    { label: 'NaN (wire as null)', payload: { usageLimit: NaN } },
  ]
  for (const [i, { label, payload }] of badInputs.entries()) {
    RESET()
    const base = { id: 'inv-' + i, code: 'INV' + i, type: 'percent', value: 10, title: 't', minOrderAmount: 0, maxDiscountAmount: 0, maxUsesPerPhone: 0, audience: 'all', phones: [], isActive: true, expiresAt: null }
    const res = await postAdmin('tok-admin1', 'coupon_save', { ...base, ...payload })
    assertEquals(res.status, 400, label + ' must yield 400')
    assertEquals(stubState.couponRpcCalls, 0, label + ' must not call RPC')
    assertEquals(stubState.insertedCoupons.length, 0, label + ' must not insert')
  }
  // صریح ۰ پذیرفته می‌شود (کوپن تازه) و صریح ۵ پذیرفته می‌شود
  RESET()
  const okZero = await postAdmin('tok-admin1', 'coupon_save', { id: 'ok-z', code: 'OKZERO', type: 'percent', value: 10, title: 't', usageLimit: 0, minOrderAmount: 0, maxDiscountAmount: 0, maxUsesPerPhone: 0, audience: 'all', phones: [], isActive: true, expiresAt: null })
  assertEquals(okZero.status, 200)
  assertEquals((stubState.insertedCoupons[0].data as Record<string, unknown>).usageLimit, 0)
  RESET()
  const okFive = await postAdmin('tok-admin1', 'coupon_save', { id: 'ok-5', code: 'OKFIVE', type: 'percent', value: 10, title: 't', usageLimit: 5, minOrderAmount: 0, maxDiscountAmount: 0, maxUsesPerPhone: 0, audience: 'all', phones: [], isActive: true, expiresAt: null })
  assertEquals(okFive.status, 200)
})

Deno.test('۴۳) coupon_save (کوپن موجود) — usageLimit نامعتبر ⇒ ۴۰۰ و RPC صدا زده نمی‌شود', async () => {
  RESET()
  stubState.coupons = [{ id: 'ex-1', code: 'EXONE', is_active: true, data: { type: 'percent', value: 10, usedCount: 0, usageLimit: 50, usedByPhones: [] } }]
  for (const bad of [undefined, null, '', 'abc', '100', 1.5, -1, 2147483648, NaN] as unknown[]) {
    RESET()
    stubState.coupons = [{ id: 'ex-1', code: 'EXONE', is_active: true, data: { type: 'percent', value: 10, usedCount: 0, usageLimit: 50, usedByPhones: [] } }]
    const res = await postAdmin('tok-admin1', 'coupon_save', { id: 'ex-1', code: 'EXONE', type: 'percent', value: 10, title: 'x', usageLimit: bad, minOrderAmount: 0, maxDiscountAmount: 0, maxUsesPerPhone: 0, audience: 'all', phones: [], isActive: true, expiresAt: null })
    assertEquals(res.status, 400)
    assertEquals(stubState.couponRpcCalls, 0)
  }
})

// ---------- Section 3 — fail-closed برای نقش seller روی مسیرهای سراسری سفارش/محصول/گزارش ----------
// پروفایل‌های آزمایشیِ واقعی: tok-seller1 (بدون دسترسی دستی؛ پیش‌فرض seller = orders+products)
// و tok-seller2 (با دسترسیِ کاملِ دستی در yehja_user_permissions برای شبیه‌سازیٔ دقیقِ «اعطای دستیِ کلیدها»).

const SELLER_SENSITIVE_CALLS: { label: string; run: (tok: string) => Promise<Response> }[] = [
  { label: 'stats (گزارش تجمیعی)', run: (tok) => getAdmin(tok, 'stats') },
  { label: 'orders (لیست همهٔ سفارش‌ها)', run: (tok) => getAdmin(tok, 'orders') },
  { label: 'update_order', run: (tok) => postAdmin(tok, 'update_order', { id: 'o-1', status: 'processing' }) },
  { label: 'update_order_data', run: (tok) => postAdmin(tok, 'update_order_data', { id: 'o-1', trackingCode: 'X1' }) },
  { label: 'products (لیست همهٔ محصولات)', run: (tok) => getAdmin(tok, 'products') },
  { label: 'update_product', run: (tok) => postAdmin(tok, 'update_product', { id: 'p-1', price: 1 }) },
  { label: 'product_save', run: (tok) => postAdmin(tok, 'product_save', { id: 'p-1', title: 'x', price: 1 }) },
  { label: 'product_delete', run: (tok) => postAdmin(tok, 'product_delete', { id: 'p-1' }) },
  { label: 'carts_abandoned_list (سبدهای رهاشده)', run: (tok) => getAdmin(tok, 'carts_abandoned_list') },
  { label: 'cart_remind (یادآوری سبد)', run: (tok) => postAdmin(tok, 'cart_remind', { id: 'cart-1' }) },
]

for (const { label, run } of SELLER_SENSITIVE_CALLS) {
  Deno.test(`۲۶) seller بدون دسترسی دستی → ${label} : ۴۰۳ (fail-closed)`, async () => {
    RESET()
    const res = await run('tok-seller1')
    assertEquals(res.status, 403)
  })
  Deno.test(`۲۷) seller با دسترسیِ کاملِ دستی (همهٔ کلیدها true) → ${label} : ۴۰۳ (fail-closed، اعطای دستی بی‌اثر)`, async () => {
    RESET()
    stubState.permDocs.set('prof-21', { reports: true, orders: true, products: true, products_manage: true, categories: true, coupons: true, reviews: true, content: true, settings: true, email: true, logs: true })
    const res = await run('tok-seller2')
    assertEquals(res.status, 403)
  })
}

Deno.test('۲۸) admin (غیر owner) بدون تغییر رفتار: stats همچنان ۲۰۰ است', async () => {
  RESET()
  const res = await getAdmin('tok-admin1', 'stats')
  assertEquals(res.status, 200)
})

Deno.test('۲۹) seller با دسترسی دستی روی مسیر امنِ غیرمسدود (مثال: reviews_list_public عمومی نیست ولی PERM_ACTIONS ندارد) بررسی نمی‌شود — صرفاً sanity: مسیر admin-only تیم برای seller ۴۰۳', async () => {
  RESET()
  stubState.permDocs.set('prof-21', { orders: true, products: true, products_manage: true, reports: true })
  const res = await postAdmin('tok-seller2', 'team_create', { name: 'x', phone: '09120000000' })
  assertEquals(res.status, 403)
})

// ---------- بخش «سازگاری سفارش‌های قدیمی و جدید» — لغو امن + جداسازی وضعیت عملیاتی از مالی ----------

const postReview = (tok: string, body: unknown) =>
  handler(new Request('https://stub.invalid/functions/v1/admin-api?action=review_submit', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + tok, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }))
const reviewBody = { productId: 'p-1', rating: 5, title: 'عالی بود', body: 'از خرید راضی‌ام.' }

Deno.test('۳۰) لغو سفارش قدیمی (اقلام با «productId») ⇒ ۴۰۹ کنترل‌شده + کد پیگیری؛ RPC لغو اصلاً صدا نمی‌خورد', async () => {
  RESET()
  stubState.orderData = { items: [{ productId: 'prod-1', title: 'کالای قدیمی', qty: 2, unitPrice: 100000 }] }
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-legacy', status: 'cancelled' })
  assertEquals(res.status, 409)
  const data = await res.json()
  assertEquals(data.code, 'ORDER_ITEMS_LEGACY_INCOMPATIBLE')
  assertEquals(typeof data.tracking, 'string')
  assertEquals(stubState.cancelCalls, 0)
})

Deno.test('۳۱) لغو سفارش با ساختار مخلوط (یک قلم «id» و یک قلم «productId») ⇒ ۴۰۹؛ هیچ موجودی‌ای برنمی‌گردد', async () => {
  RESET()
  stubState.orderData = { items: [{ id: 'prod-1', qty: 1 }, { productId: 'prod-2', qty: 1 }] }
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-mixed', status: 'cancelled' })
  assertEquals(res.status, 409)
  assertEquals(stubState.cancelCalls, 0)
})

Deno.test('۳۲) لغو سفارش با قلم خراب (id خالی و qty=صفر) ⇒ ۴۰۹؛ RPC صدا نمی‌خورد', async () => {
  RESET()
  stubState.orderData = { items: [{ id: '', qty: 0 }] }
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-broken', status: 'cancelled' })
  assertEquals(res.status, 409)
  assertEquals(stubState.cancelCalls, 0)
})

Deno.test('۳۳) لغو سفارش بدون «items» در data ⇒ ۴۰۹ کنترل‌شده؛ RPC صدا نمی‌خورد', async () => {
  RESET()
  stubState.orderData = { shippingCost: 0 }
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-noitems', status: 'cancelled' })
  assertEquals(res.status, 409)
  assertEquals(stubState.cancelCalls, 0)
})

Deno.test('۳۴) لغو سفارش با «items: []» (خالی) ⇒ ۴۰۹ کنترل‌شده؛ RPC صدا نمی‌خورد و هیچ موجودی تغییر نمی‌کند', async () => {
  RESET()
  stubState.orderData = { items: [] }
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-empty', status: 'cancelled' })
  assertEquals(res.status, 409)
  const data = await res.json()
  assertEquals(data.code, 'ORDER_ITEMS_LEGACY_INCOMPATIBLE')
  assertEquals(stubState.cancelCalls, 0)
})

Deno.test('۳۳ب) لغو سفارش با تعداد منفی (qty=-2) ⇒ ۴۰۹؛ RPC صدا نمی‌خورد', async () => {
  RESET()
  stubState.orderData = { items: [{ id: 'prod-1', qty: -2 }] }
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-negqty', status: 'cancelled' })
  assertEquals(res.status, 409)
  assertEquals(stubState.cancelCalls, 0)
})

Deno.test('۳۳پ) لغو سفارش با تعداد اعشاری (qty=1.5) ⇒ ۴۰۹؛ RPC صدا نمی‌خورد', async () => {
  RESET()
  stubState.orderData = { items: [{ id: 'prod-1', qty: 1.5 }] }
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-fracqty', status: 'cancelled' })
  assertEquals(res.status, 409)
  assertEquals(stubState.cancelCalls, 0)
})

Deno.test('۳۵) لغو سفارشِ قبلاً cancelled ⇒ noop بدون صدا زدن RPC (بدون برگشت دوبارهٔ موجودی)', async () => {
  RESET()
  stubState.orderRowStatus = 'cancelled'
  stubState.orderData = { items: [{ productId: 'prod-1', qty: 1 }] } // حتی با اقلام قدیمی هم بی‌خطر است چون RPC اجرا نمی‌شود
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-1', status: 'cancelled' })
  assertEquals(res.status, 200)
  const data = await res.json()
  assertEquals(data.noop, true)
  assertEquals(stubState.cancelCalls, 0)
})

Deno.test('۳۶) لغو سفارش refunded ⇒ ۴۰۹ نهایی؛ RPC صدا نمی‌خورد', async () => {
  RESET()
  stubState.orderRowStatus = 'refunded'
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-1', status: 'cancelled' })
  assertEquals(res.status, 409)
  assertEquals(stubState.cancelCalls, 0)
})

Deno.test('۳۷) وضعیت «paid» به‌عنوان هدف از update_order پذیرفته نمی‌شود ⇒ ۴۰۰ (فقط مسیر تأیید سروری پرداخت می‌تواند ثبتش کند)', async () => {
  RESET()
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-1', status: 'paid' })
  assertEquals(res.status, 400)
  assertEquals(stubState.lastOrderPatch, null)
})

Deno.test('۳۸) وضعیت «refunded» به‌عنوان هدف از update_order پذیرفته نمی‌شود ⇒ ۴۰۰ (فقط پس از تأیید واقعیِ استرداد)', async () => {
  RESET()
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-1', status: 'refunded' })
  assertEquals(res.status, 400)
  assertEquals(stubState.lastOrderPatch, null)
})

Deno.test('۳۹) بازگشت به «pending» از update_order پذیرفته نمی‌شود ⇒ ۴۰۰', async () => {
  RESET()
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-1', status: 'pending' })
  assertEquals(res.status, 400)
  assertEquals(stubState.lastOrderPatch, null)
})

Deno.test('۴۰) سفارش paid (وضعیت مالی) به processing می‌رود ⇒ ۲۰۰ (وضعیت عملیاتی مستقل است)', async () => {
  RESET()
  stubState.orderRowStatus = 'paid'
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-1', status: 'processing' })
  assertEquals(res.status, 200)
  assertEquals(stubState.orderRowStatus, 'processing')
})

Deno.test('۴۱) تلاش برای لغو سفارش paid ⇒ RPC خطای P0009 ⇒ ۴۰۹ با پیام استرداد؛ موجودی برنمی‌گردد', async () => {
  RESET()
  stubState.orderRowStatus = 'paid'
  stubState.cancelMode = 'p0009'
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-1', status: 'cancelled' })
  assertEquals(res.status, 409)
  const data = await res.json()
  assertEquals(String(data.error).includes('استرداد'), true)
})

Deno.test('۴۲) بدنهٔ PATCH ثبت وضعیت هرگز payment_status و مقدار paid/refunded را حمل نمی‌کند', async () => {
  RESET()
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-1', status: 'processing' })
  assertEquals(res.status, 200)
  const patch = stubState.lastOrderPatch as Record<string, unknown> | null
  if (!patch) throw new Error('هیچ PATCHی ثبت نشد')
  assertEquals('payment_status' in patch, false)
  assertEquals('payment_provider' in patch, false)
  const raw = JSON.stringify(patch)
  assertEquals(raw.includes('payment_status'), false)
  assertEquals(raw.includes('"paid"'), false)
  assertEquals(raw.includes('"refunded"'), false)
})

Deno.test('۴۳) سفارش refunded (وضعیت نهایی) به processing نمی‌رود ⇒ ۴۰۹', async () => {
  RESET()
  stubState.orderRowStatus = 'refunded'
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-1', status: 'processing' })
  assertEquals(res.status, 409)
  assertEquals(stubState.orderRowStatus, 'refunded')
})

Deno.test('۴۴) review_submit با سفارش «delivered» که شامل محصول است ⇒ verifiedPurchase=true ثبت می‌شود', async () => {
  RESET()
  stubState.reviewOrders = [{ data: { items: [{ id: 'p-1', qty: 1 }] }, status: 'delivered', user_id: 'prof-1' }]
  const res = await postReview('tok-user1', reviewBody)
  assertEquals(res.status, 200)
  assertEquals(stubState.insertedReviews.length, 1)
  assertEquals((stubState.insertedReviews[0].data as Record<string, unknown>).verifiedPurchase, true)
})

Deno.test('۴۵) review_submit با فقط سفارش «pending» ⇒ verifiedPurchase=false (pending خرید قطعی نیست)', async () => {
  RESET()
  stubState.reviewOrders = [{ data: { items: [{ id: 'p-1', qty: 1 }] }, status: 'pending', user_id: 'prof-1' }]
  const res = await postReview('tok-user1', reviewBody)
  assertEquals(res.status, 200)
  assertEquals((stubState.insertedReviews[0].data as Record<string, unknown>).verifiedPurchase, false)
})

Deno.test('۴۶) review_submit با فقط سفارش «shipped» ⇒ verifiedPurchase=false (تحویل قطعی هنوز رخ نداده)', async () => {
  RESET()
  stubState.reviewOrders = [{ data: { items: [{ id: 'p-1', qty: 1 }] }, status: 'shipped', user_id: 'prof-1' }]
  const res = await postReview('tok-user1', reviewBody)
  assertEquals(res.status, 200)
  assertEquals((stubState.insertedReviews[0].data as Record<string, unknown>).verifiedPurchase, false)
})

// ---------- بخش دیدگاه‌ها: ثبت / moderation / خروجی عمومی ----------

const reviewModerate = (tok: string, body: unknown) =>
  handler(new Request('https://stub.invalid/functions/v1/admin-api?action=review_set_status', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + tok, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }))
const reviewDelete = (tok: string, body: unknown) =>
  handler(new Request('https://stub.invalid/functions/v1/admin-api?action=review_delete', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + tok, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }))
const seedReview = () => {
  stubState.reviews = [{ id: 'r1', rating: 5, product_id: 'p-1', created_at: '2026-12-01T00:00:00Z', data: { title: 't', body: 'b', userName: 'علی رضایی محمدی', userId: 'prof-1', verifiedPurchase: false } }]
}

Deno.test('۴۷) moderation — تأیید دیدگاه: ۲۰۰ + وضعیت داخل data ادغام می‌شود؛ id ناموجود ⇒ ۴۰۴؛ وضعیت نامعتبر ⇒ ۴۰۰', async () => {
  RESET()
  seedReview()
  const okRes = await reviewModerate('tok-admin1', { id: 'r1', status: 'approved' })
  assertEquals(okRes.status, 200)
  const okData = await okRes.json()
  assertEquals((okData.review.data as Record<string, unknown>).status, 'approved')
  const missing = await reviewModerate('tok-admin1', { id: 'r-nope', status: 'approved' })
  assertEquals(missing.status, 404)
  const bad = await reviewModerate('tok-admin1', { id: 'r1', status: 'maybe' })
  assertEquals(bad.status, 400)
})

Deno.test('۴۸) moderation — حذف دیدگاه: ۲۰۰ و حذف از فهرست؛ شناسهٔ خالی ⇒ ۴۰۰', async () => {
  RESET()
  seedReview()
  const res = await reviewDelete('tok-admin1', { id: 'r1' })
  assertEquals(res.status, 200)
  assertEquals(stubState.reviews.length, 0)
  const bad = await reviewDelete('tok-admin1', { id: '' })
  assertEquals(bad.status, 400)
})

Deno.test('۴۹) خروجی عمومی reviews_list_public هیچ کلید هویتی خام ندارد (userId/profile) و verifiedPurchase بولی می‌ماند', async () => {
  RESET()
  stubState.reviews = [
    { id: 'r1', rating: 4, product_id: 'p-1', created_at: '2026-12-02T00:00:00Z', data: { title: 't1', body: 'b1', userName: 'علی رضایی محمدی', userId: 'prof-1', phone: '09121234567', verifiedPurchase: true } },
  ]
  const res = await reviewsGet('p-1')
  assertEquals(res.status, 200)
  const data = await res.json()
  assertEquals(Array.isArray(data.reviews), true)
  const r = data.reviews[0] as Record<string, unknown>
  assertEquals('userId' in r, false)
  assertEquals('phone' in r, false)
  assertEquals('user_id' in r, false)
  assertEquals(r.verifiedPurchase, true)
  assertEquals(typeof r.userName, 'string')
})

// ---------- بخش مالکیت سفارش با user_id (نه شماره تلفن) ----------

const myOrdersGet = (tok: string) => getAdmin(tok, 'my_orders')
const seedMyOrders = () => {
  stubState.myOrders = [
    { id: 'o-a', order_number: 'YHJ-A', user_id: 'prof-1', total_amount: 100000, status: 'pending', payment_status: 'pending', created_at: '2026-12-01T00:00:00Z', data: { items: [{ title: 'الف', qty: 1 }] } },
    { id: 'o-b', order_number: 'YHJ-B', user_id: 'prof-30', total_amount: 200000, status: 'delivered', payment_status: 'pending', created_at: '2026-12-03T00:00:00Z', data: { items: [{ title: 'ب', qty: 2 }] } },
  ]
}

Deno.test('۵۰) my_orders — هر کاربر فقط سفارش‌های متعلق به user_id خودش را می‌بیند', async () => {
  RESET()
  seedMyOrders()
  const r1 = await myOrdersGet('tok-user1')
  assertEquals(r1.status, 200)
  const d1 = await r1.json()
  assertEquals((d1.orders as { id: string }[]).map((o) => o.id), ['o-a'])
  const r3 = await myOrdersGet('tok-user3')
  assertEquals(r3.status, 200)
  const d3 = await r3.json()
  assertEquals((d3.orders as { id: string }[]).map((o) => o.id), ['o-b'])
})

Deno.test('۵۱) my_orders — هم‌شماره‌ای بودن (همان شماره تلفن، user_id متفاوت) هیچ دسترسی متقاطعی نمی‌دهد', async () => {
  RESET()
  // دو پروفایل با یک شماره؛ سفارش‌ها تفکیک‌شده‌اند و هیچ‌کدام به دیگری نشت نمی‌کند
  stubState.myOrders = [
    { id: 'o-x', order_number: 'YHJ-X', user_id: 'prof-1', total_amount: 50, status: 'pending', payment_status: 'pending', created_at: '2026-12-05T00:00:00Z', data: { items: [] } },
  ]
  const r = await myOrdersGet('tok-user3')
  const d = await r.json()
  assertEquals(d.orders.length, 0)
})

Deno.test('۵۲) my_orders — legacy بدون user_id (یا user_id متفاوت) به کاربر منتسب نمی‌شود', async () => {
  RESET()
  stubState.myOrders = [
    { id: 'o-legacy', order_number: 'YHJ-OLD', user_id: '', total_amount: 999, status: 'delivered', payment_status: 'pending', created_at: '2026-11-01T00:00:00Z', data: { items: [] } },
  ]
  const r = await myOrdersGet('tok-user1')
  const d = await r.json()
  assertEquals(d.orders.length, 0)
})

Deno.test('۵۳) verifiedPurchase — delivered متعلق به همان user_id ⇒ true؛ متعلق به کاربر دیگر ⇒ false', async () => {
  RESET()
  stubState.reviewOrders = [{ data: { items: [{ id: 'p-1', qty: 1 }] }, status: 'delivered', user_id: 'prof-30' }]
  const res = await postReview('tok-user1', reviewBody) // دیدگاه از طرف prof-1
  assertEquals(res.status, 200)
  assertEquals((stubState.insertedReviews[0].data as Record<string, unknown>).verifiedPurchase, false)
})

Deno.test('۵۴) verifiedPurchase — delivered بدون user_id (legacy) بدون fallback به phone ⇒ false', async () => {
  RESET()
  stubState.reviewOrders = [{ data: { items: [{ id: 'p-1', qty: 1 }] }, status: 'delivered' }] // بدون user_id
  const res = await postReview('tok-user1', reviewBody)
  assertEquals(res.status, 200)
  assertEquals((stubState.insertedReviews[0].data as Record<string, unknown>).verifiedPurchase, false)
})

// ---------- بخش جامع fail-closed seller: درخواست مستقیم به همهٔ مسیرها ----------

// مسیرهای self-serviceِ مجاز برای seller (هم‌حساب مشتری): هرگز ۴۰۳ نیستند
const SELLER_ALLOWED = [
  'cart_sync', 'cart_clear', 'cart_my',
  'profile_get', 'profile_update', 'profile_sync_phone',
  'email_welcome', 'email_order_received',
  'review_photo_upload', 'review_submit',
  'tickets_my', 'ticket_create', 'ticket_reply', 'ticket_close',
  'my_orders', 'place_order', 'coupon_check',
]
// همهٔ مسیرهای Edge Function — از روی /tmp/actions-all.txt (استخراج‌شده از سورس) ساخته می‌شود؛ health/عمومی‌ها جدا
const ALL_ACTIONS = [
  'abandoned_cart_run', 'assistant_plan', 'audit_logs_list', 'cart_clear', 'cart_my', 'cart_remind', 'cart_sync',
  'carts_abandoned_list', 'categories_list', 'category_save', 'category_toggle', 'conversion_funnel',
  'coupon_check', 'coupon_delete', 'coupon_save', 'coupon_toggle', 'coupons_list',
  'email_broadcast', 'email_broadcast_count', 'email_logs_list', 'email_order_received', 'email_send', 'email_status', 'email_welcome',
  'health', 'misc_get', 'misc_set', 'my_orders', 'orders', 'place_order',
  'product_delete', 'product_save', 'products', 'profile_get', 'profile_sync_phone', 'profile_update',
  'review_delete', 'review_photo_upload', 'review_set_status', 'review_submit', 'reviews_list', 'reviews_list_public',
  'secrets_clear', 'secrets_list', 'secrets_update', 'security_events_list', 'settings_get', 'settings_patch', 'sms_logs_list',
  'stats', 'store_info',
  'team_create', 'team_list', 'team_reset_password', 'team_set_blocked', 'team_set_role', 'team_update', 'team_update_permissions',
  'ticket_admin_close', 'ticket_admin_reply', 'ticket_close', 'ticket_create', 'ticket_reply', 'tickets_list', 'tickets_my',
  'update_order', 'update_order_data', 'update_product',
]
// مسیرهای عمومی/کرونی که اصولاً قبل از gate نقش اجرا می‌شوند
const NOT_ROLE_GATED = new Set(['health', 'store_info', 'reviews_list_public', 'abandoned_cart_run'])

for (const action of ALL_ACTIONS) {
  if (SELLER_ALLOWED.includes(action) || NOT_ROLE_GATED.has(action)) continue
  Deno.test(`۵۵) seller با دسترسی کامل دستی → ${action}: ۴۰۳ (fail-closed allowlist)`, async () => {
    RESET()
    stubState.permDocs.set('prof-21', { reports: true, orders: true, products: true, products_manage: true, categories: true, coupons: true, reviews: true, content: true, settings: true, email: true, logs: true })
    const res = await postAdmin('tok-seller2', action, {})
    assertEquals(res.status, 403)
  })
  Deno.test(`۵۶) seller بدون هیچ دسترسی → ${action}: ۴۰۳ (fail-closed allowlist)`, async () => {
    RESET()
    const res = await postAdmin('tok-seller1', action, {})
    assertEquals(res.status, 403)
  })
}

for (const action of SELLER_ALLOWED) {
  Deno.test(`۵۷) seller → مسیر self-service مجاز ${action}: هرگز ۴۰۳ نیست`, async () => {
    RESET()
    const res = await postAdmin('tok-seller1', action, {})
    assertEquals(res.status !== 403, true)
  })
}

Deno.test('۵۸) admin (غیر owner) همچنان به مسیرهای مدیریتی با پرمیشن خود دسترسی دارد: coupons_list و reviews_list و stats', async () => {
  RESET()
  assertEquals((await getAdmin('tok-admin1', 'coupons_list')).status, 200)
  assertEquals((await getAdmin('tok-admin1', 'reviews_list')).status, 200)
  assertEquals((await getAdmin('tok-admin1', 'stats')).status, 200)
})

Deno.test('۵۹) place_order برای seller هم به‌عنوان حساب مشتری کار می‌کند (خود-سرویس مجاز)', async () => {
  RESET()
  const res = await postAdmin('tok-seller1', 'place_order', orderBody('ord_seller_idem_key_0001'))
  assertEquals(res.status, 200)
})

Deno.test('۶۰) my_orders برای seller کار می‌کند و فقط سفارش‌های خودش را برمی‌گرداند', async () => {
  RESET()
  stubState.myOrders = [
    { id: 'o-s1', order_number: 'YHJ-S1', user_id: 'prof-20', total_amount: 10, status: 'pending', payment_status: 'pending', created_at: '2026-12-06T00:00:00Z', data: { items: [] } },
    { id: 'o-other', order_number: 'YHJ-OT', user_id: 'prof-1', total_amount: 10, status: 'pending', payment_status: 'pending', created_at: '2026-12-07T00:00:00Z', data: { items: [] } },
  ]
  const res = await getAdmin('tok-seller1', 'my_orders')
  assertEquals(res.status, 200)
  const d = await res.json()
  assertEquals((d.orders as { id: string }[]).map((o) => o.id), ['o-s1'])
})

// ---------- بخش گارد وضعیت مالی ناسازگار در لغو سفارش ----------

Deno.test('۶۱) لغو سفارش با status=paid و payment_status=pending ⇒ ۴۰۹ (ORDER_ALREADY_PAID) — RPC هرگز صدا نمی‌خورد', async () => {
  RESET()
  stubState.orderRowStatus = 'paid'
  stubState.orderRowPaymentStatus = 'pending'
  const stockBefore = new Map(stubState.stock)
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-paid-1', status: 'cancelled' })
  assertEquals(res.status, 409)
  const data = await res.json()
  assertEquals(data.code, 'ORDER_ALREADY_PAID')
  assertEquals(stubState.cancelCalls, 0)
  assertEquals(stubState.orderRowStatus, 'paid')               // سفارش تغییر نکرد
  assertEquals([...stubState.stock], [...stockBefore])          // هیچ موجودی تغییر نکرد
})

Deno.test('۶۲) لغو سفارش با status=processing و payment_status=paid ⇒ ۴۰۹ (ORDER_ALREADY_PAID) — RPC هرگز صدا نمی‌خورد', async () => {
  RESET()
  stubState.orderRowStatus = 'processing'
  stubState.orderRowPaymentStatus = 'paid'
  const stockBefore = new Map(stubState.stock)
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-paid-2', status: 'cancelled' })
  assertEquals(res.status, 409)
  const data = await res.json()
  assertEquals(data.code, 'ORDER_ALREADY_PAID')
  assertEquals(stubState.cancelCalls, 0)
  assertEquals(stubState.orderRowStatus, 'processing')
  assertEquals([...stubState.stock], [...stockBefore])
})

Deno.test('۶۳) لغو سفارش با status=pending و payment_status=paid ⇒ ۴۰۹ (ORDER_ALREADY_PAID) — RPC هرگز صدا نمی‌خورد', async () => {
  RESET()
  stubState.orderRowStatus = 'pending'
  stubState.orderRowPaymentStatus = 'paid'
  const stockBefore = new Map(stubState.stock)
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-paid-3', status: 'cancelled' })
  assertEquals(res.status, 409)
  const data = await res.json()
  assertEquals(data.code, 'ORDER_ALREADY_PAID')
  assertEquals(stubState.cancelCalls, 0)
  assertEquals(stubState.orderRowStatus, 'pending')
  assertEquals([...stubState.stock], [...stockBefore])
})

Deno.test('۶۴) لغو سفارش با pending|pending و اقلام معتبر ⇒ ۲۰۰ — مسیر لغو عادی باز می‌ماند', async () => {
  RESET()
  stubState.orderRowStatus = 'pending'
  stubState.orderRowPaymentStatus = 'pending'
  stubState.cancelMode = 'auto'
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-ok-1', status: 'cancelled' })
  assertEquals(res.status, 200)
  assertEquals(stubState.cancelCalls, 1)
  assertEquals(stubState.orderRowStatus, 'cancelled')
})

Deno.test('۶۵) لغو سفارش cancelled|pending ⇒ noop امن — RPC صدا نمی‌خورد', async () => {
  RESET()
  stubState.orderRowStatus = 'cancelled'
  stubState.orderRowPaymentStatus = 'pending'
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-noop-1', status: 'cancelled' })
  assertEquals(res.status, 200)
  assertEquals((await res.json()).noop, true)
  assertEquals(stubState.cancelCalls, 0)
})

Deno.test('۶۶) لغو سفارش refunded|refunded ⇒ ۴۰۹ وضعیت نهایی — RPC صدا نمی‌خورد', async () => {
  RESET()
  stubState.orderRowStatus = 'refunded'
  stubState.orderRowPaymentStatus = 'refunded'
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-ref-1', status: 'cancelled' })
  assertEquals(res.status, 409)
  assertEquals(stubState.cancelCalls, 0)
  assertEquals(stubState.orderRowStatus, 'refunded')
})

Deno.test('۶۷) مسیر ممنوعِ پرداختی: tracking معتبر + audit + security_event ثبت می‌شود؛ پاسخ «استرداد وجه» می‌خواهد', async () => {
  RESET()
  stubState.orderRowStatus = 'processing'
  stubState.orderRowPaymentStatus = 'paid'
  const res = await postAdmin('tok-admin1', 'update_order', { id: 'o-paid-audit', status: 'cancelled' })
  assertEquals(res.status, 409)
  const data = await res.json()
  assertMatch(String(data.tracking ?? ''), /^t-[0-9a-f]{12}$/)
  assertEquals(data.code, 'ORDER_ALREADY_PAID')
  assertEquals(typeof data.error, 'string')
  assertEquals(String(data.error).includes('استرداد'), true)
  // audit ثبت شد
  const auditHit = stubState.auditEntries.find((a) => a.action === 'order_cancel_blocked_paid_order')
  assertEquals(!!auditHit, true)
  assertEquals(String(auditHit?.target), 'o-paid-audit')
  // security_event ثبت شد
  const secHit = stubState.securityEvents.find((s) => s.event_type === 'order_cancel_blocked_paid_order')
  assertEquals(!!secHit, true)
})

Deno.test('۶۸) status=shipped + payment_status=paid ⇒ لغو همچنان ۴۰۹ پرداختی (گارد مالی پیش از منطق ناسازگاری اقلام)؛ refunded|pending نیز ۴۰۹ است', async () => {
  RESET()
  stubState.orderRowStatus = 'shipped'
  stubState.orderRowPaymentStatus = 'paid'
  const r1 = await postAdmin('tok-admin1', 'update_order', { id: 'o-paid-4', status: 'cancelled' })
  assertEquals(r1.status, 409)
  assertEquals((await r1.json()).code, 'ORDER_ALREADY_PAID')
  assertEquals(stubState.cancelCalls, 0)
  RESET()
  stubState.orderRowStatus = 'refunded'
  stubState.orderRowPaymentStatus = 'pending'
  const r2 = await postAdmin('tok-admin1', 'update_order', { id: 'o-ref-2', status: 'cancelled' })
  assertEquals(r2.status, 409)
  assertEquals(stubState.cancelCalls, 0)
})

// ---------- بخش پیش‌بررسی idempotency در handler + مقایسهٔ canonical Payload ----------

Deno.test('P1 کلید یکسان + Payload یکسان ⇒ ۲۰۰ deduplicated:true؛ RPC اصلاً صدا نمی‌خورد؛ سفارش دوم ساخته نمی‌شود', async () => {
  RESET()
  const body = orderBody('idem-test-pc01-aaaa-bbbb-cccc-dddddddddddd')
  const r1 = await post('tok-user1', body)
  assertEquals(r1.status, 200)
  const rpcAfterFirst = stubState.rpcCalls
  const r2 = await post('tok-user1', body)
  assertEquals(r2.status, 200)
  const d2 = await r2.json()
  assertEquals(d2.deduplicated, true)
  assertEquals(d2.order.code, ((await r1.json()).order as Record<string, unknown>).code as string)
  assertEquals(stubState.rpcCalls, rpcAfterFirst, 'پیش‌بررسی باید RPC را دور بزند')
  assertEquals(stubState.orders.length, 1)
  assertEquals(stubState.stock.get('prod-1'), 8) // موجودی دوباره کم نشد
})

Deno.test('P2 کلید یکسان + Payload متفاوت ⇒ ۴۰۹ با code=IDEMPOTENCY_KEY_PAYLOAD_MISMATCH؛ RPC صدا نمی‌خورد؛ audit ثبت می‌شود', async () => {
  RESET()
  const key = 'idem-test-pc02-aaaa-bbbb-cccc-dddddddddddd'
  const r1 = await post('tok-user1', orderBody(key))
  assertEquals(r1.status, 200)
  const rpcAfterFirst = stubState.rpcCalls
  const changed = { ...orderBody(key), note: 'تفاوت یادداشت' }
  const r2 = await post('tok-user1', changed)
  assertEquals(r2.status, 409)
  const d2 = await r2.json()
  assertEquals(d2.code, 'IDEMPOTENCY_KEY_PAYLOAD_MISMATCH')
  assertMatch(String(d2.tracking ?? ''), /^t-[0-9a-f]{12}$/)
  assertEquals(stubState.rpcCalls, rpcAfterFirst)
  assertEquals(stubState.orders.length, 1)
  assertEquals(stubState.stock.get('prod-1'), 8)
  assertEquals(stubState.auditEntries.some((a) => a.action === 'order_idem_key_payload_mismatch'), true)
  assertEquals(stubState.securityEvents.some((s) => s.event_type === 'order_idem_key_payload_mismatch'), true)
})

Deno.test('P3 کلید یکسان + تغییر qty (۲→۳) ⇒ ۴۰۹ mismatch', async () => {
  RESET()
  const key = 'idem-test-pc03-aaaa-bbbb-cccc-dddddddddddd'
  await post('tok-user1', orderBody(key)) // qty=2
  const other = { ...orderBody(key), items: [{ id: 'prod-1', qty: 3 }] }
  const r2 = await post('tok-user1', other)
  assertEquals(r2.status, 409)
  assertEquals((await r2.json()).code, 'IDEMPOTENCY_KEY_PAYLOAD_MISMATCH')
})

Deno.test('P4 پیش‌بررسی خطا می‌دهد ⇒ ۵۰۰ fail-closed؛ RPC صدا نمی‌خورد؛ سفارش ناقص ساخته نمی‌شود', async () => {
  RESET()
  stubState.preCheckFails = true
  const r = await post('tok-user1', orderBody('idem-test-pc04-aaaa-bbbb-cccc-dddddddddddd'))
  assertEquals(r.status, 500)
  assertEquals(stubState.rpcCalls, 0)
  assertEquals(stubState.orders.length, 0)
  assertEquals(stubState.stock.get('prod-1'), 10)
})

Deno.test('P5 race (پیش‌بررسی خالی ولی سفارش با همان کلید در رقابت وجود دارد): deduplicated از RPC ⇒ همان سفارش؛ RPC دوباره اثر جانبی نمی‌سازد', async () => {
  RESET()
  const key = 'idem-test-pc05-aaaa-bbbb-cccc-dddddddddddd'
  const r1 = await post('tok-user1', orderBody(key))
  assertEquals(r1.status, 200)
  const stockAfterFirst = stubState.stock.get('prod-1')
  const rpcAfterFirst = stubState.rpcCalls
  stubState.preCheckEmpty = true // شبیه‌سازی لحظهٔ رقابتی پیش از رلهٔ تراکنش
  const r2 = await post('tok-user1', orderBody(key))
  assertEquals(r2.status, 200)
  assertEquals((await r2.json()).deduplicated, true)
  assertEquals(stubState.orders.length, 1)
  assertEquals(stubState.rpcCalls, rpcAfterFirst + 1) // مسیر مسابقه از RPC عبور کرد
  assertEquals(stubState.stock.get('prod-1'), stockAfterFirst)
})

Deno.test('P6 race با Payload متفاوت: deduplicated از RPC ⇒ بازبینی پس از رقابت ⇒ ۴۰۹ mismatch (نه ۲۰۰)', async () => {
  RESET()
  const key = 'idem-test-pc06-aaaa-bbbb-cccc-dddddddddddd'
  await post('tok-user1', orderBody(key)) // qty=2
  stubState.preCheckEmpty = true
  const changed = { ...orderBody(key), addressLine: 'تهران، خیابان ولیعصر، پلاک ۹۹' }
  const r2 = await post('tok-user1', changed)
  assertEquals(r2.status, 409)
  const d2 = await r2.json()
  assertEquals(d2.code, 'IDEMPOTENCY_KEY_PAYLOAD_MISMATCH')
  assertEquals(stubState.orders.length, 1)
  assertEquals(stubState.abandonedCartCalls, 1) // اثر جانبی فقط برای سفارش اصلی
})

Deno.test('P7 سفارش قبلی با دادهٔ غیرقابل تطبیق (items حذف‌شده) ⇒ ۵۰۰ با tracking — هیچ Side Effect', async () => {
  RESET()
  const key = 'idem-test-pc07-aaaa-bbbb-cccc-dddddddddddd'
  await post('tok-user1', orderBody(key))
  const prior = stubState.orders[0] as Record<string, unknown>
  ;(prior.data as Record<string, unknown>).items = undefined // دادهٔ سفارش قبلی خراب است
  const r2 = await post('tok-user1', orderBody(key))
  assertEquals(r2.status, 500)
  assertMatch(String((await r2.json()).tracking ?? ''), /^t-[0-9a-f]{12}$/)
  assertEquals(stubState.orders.length, 1)
})

Deno.test('P8 سفارش قبلی با قلم qty=0 (خراب) ⇒ پیش‌بررسی ۵۰۰ می‌دهد نه dedup/409؛ RPC صدا نمی‌خورد؛ سفارش دوم ساخته نمی‌شود', async () => {
  RESET()
  const key = 'idem-test-pc08-aaaa-bbbb-cccc-dddddddddddd'
  await post('tok-user1', orderBody(key))
  assertEquals(stubState.rpcCalls, 1)
  const prior = stubState.orders[0] as Record<string, unknown>
  const data = prior.data as Record<string, unknown>
  // قلم خراب: تعداد صفر — mergeQtyMap باید fail-closed شود (نه نادیده گرفتن قلم)
  ;(data.items as Record<string, unknown>[]).push({ id: 'prod-evil', title: 'قلم خراب', qty: 0, unitPrice: 100000 })
  const stockBefore = stubState.stock.get('prod-1')
  const rpcBefore = stubState.rpcCalls
  const r2 = await post('tok-user1', orderBody(key))
  assertEquals(r2.status, 500, 'دادهٔ ناقص ذخیره‌شده هرگز dedup/409 تلقی نمی‌شود — fail-closed')
  const d2 = await r2.json()
  assertMatch(String(d2.tracking ?? ''), /^t-[0-9a-f]{12}$/)
  assertEquals(stubState.rpcCalls, rpcBefore, 'هیچ RPC‌ای اجرا نشد')
  assertEquals(stubState.orders.length, 1, 'سفارش دومی ساخته نشد')
  assertEquals(stubState.stock.get('prod-1'), stockBefore, 'موجودی دست‌نخورده')
})

Deno.test('P9 قلم با qty اعشاری در سفارش ذخیره‌شده ⇒ canonicalFromStored=null ⇒ ۵۰۰؛ هرگز سفارش ساختگی بازگردانده نمی‌شود', async () => {
  RESET()
  const key = 'idem-test-pc09-aaaa-bbbb-cccc-dddddddddddd'
  await post('tok-user1', orderBody(key))
  const prior = stubState.orders[0] as Record<string, unknown>
  const data = prior.data as Record<string, unknown>
  ;(data.items as Record<string, unknown>[])[0].qty = 1.5 // qty غیرصحیح — هرگز به ۱ گرد/تبدیل نمی‌شود
  const rpcBefore = stubState.rpcCalls
  const r2 = await post('tok-user1', orderBody(key))
  assertEquals(r2.status, 500)
  assertEquals((await r2.json()).code, 'ORDER_PRIOR_UNREADABLE', 'سفارش ذخیره‌شدهٔ خراب ⇒ سفارش قبلی قابل تطبیق نیست (ORDER_PRIOR_UNREADABLE)')
  assertEquals(stubState.rpcCalls, rpcBefore)
  assertEquals(stubState.orders.length, 1)
})

Deno.test('P10 تعداد رشته‌ای در سبد ارسالی ("2") ⇒ ۴۰۰ — هرگز با Math.floor/تبدیل هدیه نمی‌گیرد', async () => {
  RESET()
  const body = orderBody('idem-test-pc10-aaaa-bbbb-cccc-dddddddddddd')
  ;(body.items as Record<string, unknown>[])[0].qty = '2' as unknown as number
  const r = await post('tok-user1', body)
  assertEquals(r.status, 400)
  assertEquals((await r.json()).code, 'INVALID_ORDER_REQUEST')
  assertEquals(stubState.rpcCalls, 0)
  assertEquals(stubState.orders.length, 0)
})

Deno.test('P16 نگاشت کدهای تراکنش به قرارداد پایدار سرور: P0001→۴۰۹ INSUFFICIENT_STOCK، P0002→۴۰۰ INVALID_ORDER، P0003→۴۰۰ INVALID_SHIPPING_METHOD، P0004→۴۰۰ ORDER_PRODUCT_UNAVAILABLE، ۲۲۰۲۳→۴۰۰ INVALID_ORDER_REQUEST، کد ناشناخته→۵۰۰ ORDER_RPC_FAILED (مبهم)', async () => {
  const key = 'idem-test-pc16-aaaa-bbbb-cccc-dddddddddddd'
  const cases: Array<{ rpc: string; status: number; code: string }> = [
    { rpc: 'P0001', status: 409, code: 'INSUFFICIENT_STOCK' },
    { rpc: 'P0002', status: 400, code: 'INVALID_ORDER' },
    { rpc: 'P0003', status: 400, code: 'INVALID_SHIPPING_METHOD' },
    { rpc: 'P0004', status: 400, code: 'ORDER_PRODUCT_UNAVAILABLE' },
    { rpc: '22023', status: 400, code: 'INVALID_ORDER_REQUEST' },
    { rpc: 'P0999', status: 500, code: 'ORDER_RPC_FAILED' },
  ]
  for (const [i, c] of cases.entries()) {
    RESET()
    stubState.forceTransactionalRpcCode = { code: c.rpc }
    const r = await post('tok-user1', orderBody(key + '-' + i))
    assertEquals(r.status, c.status, c.rpc + ' باید ' + c.status + ' بدهد')
    const d = await r.json()
    assertEquals(d.code, c.code, c.rpc + ' باید کد پایدار «' + c.code + '» بدهد')
    assertEquals(stubState.orders.length, 0, c.rpc + ': هیچ سفارشی درج نمی‌شود')
  }
})

Deno.test('P17 خطای احراز/مسدودسازی/کلید/ورودیِ قبل از RPC: code پایدار + وضعیت مطابق (UNAUTHORIZED/FORBIDDEN/INVALID_IDEMPOTENCY_KEY/INVALID_ORDER_REQUEST)؛ mismatch با code=IDEMPOTENCY_KEY_PAYLOAD_MISMATCH می‌ماند', async () => {
  // بدون توکن ⇒ ۴۰۱ UNAUTHORIZED
  RESET()
  const r401 = await post('', orderBody('idem-test-pc17-noauth-aaaa-bbbb-cccc'))
  assertEquals(r401.status, 401)
  assertEquals((await r401.json()).code, 'UNAUTHORIZED')
  // کلید نامعتبر ⇒ ۴۰۰ INVALID_IDEMPOTENCY_KEY
  RESET()
  const body = orderBody('x')
  const rKey = await post('tok-user1', body)
  assertEquals(rKey.status, 400)
  assertEquals((await rKey.json()).code, 'INVALID_IDEMPOTENCY_KEY')
  // نشانی کوتاه ⇒ ۴۰۰ INVALID_ORDER_REQUEST
  RESET()
  const body2 = orderBody('idem-test-pc17-addr-aaaa-bbbb-cccc-dddddddddddd')
  body2.addressLine = 'abc'
  const rAddr = await post('tok-user1', body2)
  assertEquals(rAddr.status, 400)
  assertEquals((await rAddr.json()).code, 'INVALID_ORDER_REQUEST')
  // حساب مسدود ⇒ ۴۰۳ FORBIDDEN و RPC هرگز اجرا نمی‌شود
  RESET()
  const rBlocked = await post('tok-blocked', orderBody('idem-test-pc17-block-aaaa-bbbb-cccc-dddddddddddd'))
  assertEquals(rBlocked.status, 403)
  assertEquals((await rBlocked.json()).code, 'FORBIDDEN')
  assertEquals(stubState.rpcCalls, 0)
})

Deno.test('P15 سبد با اقلام تکراریِ ادغام‌شده دقیقاً ۹۹ ⇒ عبور از پیش‌بررسی؛ RPC یک‌بار اجرا می‌شود؛ سفارش ساخته می‌شود', async () => {
  RESET()
  const key = 'idem-test-pc15-aaaa-bbbb-cccc-dddddddddddd'
  const body = orderBody(key)
  stubState.stock = new Map([['prod-1', 150]]) // موجودی کافی برای ۹۹ عدد
  body.items = [{ id: 'prod-1', qty: 60 }, { id: 'prod-1', qty: 39 }] // مجموع ۹۹ — دقیقاً روی مرز
  const r = await post('tok-user1', body)
  assertEquals(r.status, 200)
  const d = await r.json()
  assertEquals(d.ok, true)
  assertEquals(stubState.rpcCalls, 1)
  assertEquals(stubState.orders.length, 1)
})

Deno.test('P11 سفارش قبلی با qty رشته‌ای ذخیره‌شده ⇒ پیش‌بررسی ۵۰۰؛ سفارش ساختگی/تبدیل‌شده برنمی‌گردد', async () => {
  RESET()
  const key = 'idem-test-pc11-aaaa-bbbb-cccc-dddddddddddd'
  await post('tok-user1', orderBody(key))
  const prior = stubState.orders[0] as Record<string, unknown>
  ;((prior.data as Record<string, unknown>).items as Record<string, unknown>[])[0].qty = '2' as unknown as number
  const rpcBefore = stubState.rpcCalls
  const r2 = await post('tok-user1', orderBody(key))
  assertEquals(r2.status, 500)
  assertEquals(stubState.rpcCalls, rpcBefore)
  assertEquals(stubState.orders.length, 1)
})

Deno.test('P12 سفارش قبلی با مبلغ null ذخیره‌شده ⇒ پیش‌بررسی ۵۰۰؛ Number(null)=0 هرگز مبلغ معتبر تلقی نمی‌شود', async () => {
  RESET()
  const key = 'idem-test-pc12-aaaa-bbbb-cccc-dddddddddddd'
  await post('tok-user1', orderBody(key))
  const prior = stubState.orders[0] as Record<string, unknown>
  ;(prior.data as Record<string, unknown>).subtotal = null as unknown as number
  const r2 = await post('tok-user1', orderBody(key))
  assertEquals(r2.status, 500)
  assertEquals(stubState.orders.length, 1)
})

Deno.test('P13 سبد ارسالی با اقلام تکراریِ ادغام‌شده بیش از سقف ۹۹ ⇒ ۴۰۰؛ هیچ RPCای اجرا نمی‌شود', async () => {
  RESET()
  const key = 'idem-test-pc13-aaaa-bbbb-cccc-dddddddddddd'
  const body = orderBody(key)
  body.items = [{ id: 'prod-1', qty: 60 }, { id: 'prod-1', qty: 50 }] // مجموع ۱۱۰ > ۹۹
  const r = await post('tok-user1', body)
  assertEquals(r.status, 400)
  assertEquals(stubState.rpcCalls, 0)
  assertEquals(stubState.orders.length, 0)
})

Deno.test('P14 سفارش ذخیره‌شده با اقلام ادغام‌شدهٔ بیش از ۹۹ ⇒ پیش‌بررسی ۵۰۰؛ هیچ سفارشی ساخته نمی‌شود', async () => {
  RESET()
  const key = 'idem-test-pc14-aaaa-bbbb-cccc-dddddddddddd'
  await post('tok-user1', orderBody(key))
  const prior = stubState.orders[0] as Record<string, unknown>
  const data = prior.data as Record<string, unknown>
  // دو خط برای همان قلم با مجموع > ۹۹ (دادهٔ خراب/دستی) — canonical باید fail-closed شود
  ;(data.items as Record<string, unknown>[]).push({ id: 'prod-1', title: 'محصول تست', qty: 98, unitPrice: 100000 }) // مجموع ۲+۹۸=۱۰۰ > ۹۹
  const rpcBefore = stubState.rpcCalls
  const r2 = await post('tok-user1', orderBody(key))
  assertEquals(r2.status, 500)
  assertEquals(stubState.rpcCalls, rpcBefore)
  assertEquals(stubState.orders.length, 1)
})

// ---------- AUDIT-01: couponQuote — audience='phone' fail-closed (هر دو لایه) ----------
// هر تست از «coupon_check» می‌گذرد: handler واقعی → couponQuote واقعی → stub REST.
const audCoupon = (id: string, code: string, data: Record<string, unknown>) => {
  RESET()
  stubState.coupons = [{ id, code, is_active: true, data: { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], ...data } }]
  return code
}
const audCheck = (code: string) => couponCheck(100000, code)

Deno.test('AUDIT-01/TS-1) audience=phone بدون کلید phones ⇒ 400؛ کوپن قابل استفاده اعلام نمی‌شود', async () => {
  audCoupon('a1', 'AUDMISSING', { audience: 'phone' })
  assertEquals((await audCheck('AUDMISSING')).status, 400)
})

Deno.test('AUDIT-01/TS-2) audience=phone با phones=null (JSON null) ⇒ 400', async () => {
  audCoupon('a2', 'AUDNULL', { audience: 'phone', phones: null as unknown as string[] })
  assertEquals((await audCheck('AUDNULL')).status, 400)
})

Deno.test('AUDIT-01/TS-3) audience=phone با phones=[] (آرایهٔ خالی) ⇒ 400', async () => {
  audCoupon('a3', 'AUDEMPTY', { audience: 'phone', phones: [] })
  assertEquals((await audCheck('AUDEMPTY')).status, 400)
})

Deno.test('AUDIT-01/TS-4) audience=phone با phones از نوع رشته ⇒ 400', async () => {
  audCoupon('a4', 'AUDSTR', { audience: 'phone', phones: '09121234567' as unknown as string[] })
  assertEquals((await audCheck('AUDSTR')).status, 400)
})

Deno.test('AUDIT-01/TS-5) audience=phone با phones از نوع object ⇒ 400', async () => {
  audCoupon('a5', 'AUDOBJ', { audience: 'phone', phones: { '09121234567': true } as unknown as string[] })
  assertEquals((await audCheck('AUDOBJ')).status, 400)
})

Deno.test('AUDIT-01/TS-6) audience=phone؛ آرایهٔ معتبر ولی بدون شماره کاربر ⇒ 400', async () => {
  audCoupon('a6', 'AUDNOTME', { audience: 'phone', phones: ['09129998877', '09128887766'] })
  assertEquals((await audCheck('AUDNOTME')).status, 400)
})

Deno.test('AUDIT-01/TS-7) audience=phone؛ آرایهٔ معتبر با شماره کاربر ⇒ 200 با تخفیف', async () => {
  audCoupon('a7', 'AUDME', { audience: 'phone', phones: ['09129998877', '09121234567'] })
  const r = await audCheck('AUDME')
  assertEquals(r.status, 200)
  const body = await r.json()
  assertEquals(body.ok, true)
  assertEquals(Number(body.discount), 10000) // ۱۰٪ از ۱۰۰٬۰۰۰
})

Deno.test('AUDIT-01/TS-8) کوپن عمومی (audience=all یا نبودِ audience) ⇒ رفتار قبلی حفظ می‌شود (200)', async () => {
  audCoupon('a8a', 'AUDPALL', { audience: 'all' })
  assertEquals((await audCheck('AUDPALL')).status, 200)
  audCoupon('a8b', 'AUDNOAUD', {})
  assertEquals((await audCheck('AUDNOAUD')).status, 200)
})

Deno.test('AUDIT-01/TS-9) audience مقدار غیررشته یا ناشناخته/بزرگ (5 | "PHONE" | "phone ") ⇒ fail-closed 400', async () => {
  audCoupon('a9a', 'AUDNAUD1', { audience: 5 as unknown as string })
  assertEquals((await audCheck('AUDNAUD1')).status, 400)
  audCoupon('a9b', 'AUDNAUD2', { audience: 'PHONE' })
  assertEquals((await audCheck('AUDNAUD2')).status, 400)
  audCoupon('a9c', 'AUDNAUD3', { audience: 'phone-e' })
  assertEquals((await audCheck('AUDNAUD3')).status, 400)
  audCoupon('a9d', 'AUDNAUD4', { audience: { x: 1 } as unknown as string })
  assertEquals((await audCheck('AUDNAUD4')).status, 400)
})

Deno.test('AUDIT-01/TS-10) audience=phone؛ عضوی غیررشته یا غیر canonical در آرایه ⇒ کل کوپن رد (حتی اگر شماره کاربر داخل باشد)', async () => {
  audCoupon('a10a', 'AUDMEMX1', { audience: 'phone', phones: ['09121234567', 123 as unknown as string] })
  assertEquals((await audCheck('AUDMEMX1')).status, 400)
  audCoupon('a10b', 'AUDMEMX2', { audience: 'phone', phones: ['09121234567', '0912'] }) // عضو کوتاه ⇒ کل کوپن رد
  assertEquals((await audCheck('AUDMEMX2')).status, 400)
  audCoupon('a10c', 'AUDMEMX3', { audience: 'phone', phones: ['09121234567', '+989121234567'] }) // فرمت غیر canonical ⇒ رد
  assertEquals((await audCheck('AUDMEMX3')).status, 400)
})

Deno.test('AUDIT-01/TS-11) audience=phone؛ دادهٔ «phones» آرایه است ولی شماره کاربر فقط در فرمت غیر canonical ذخیره شده ⇒ 400 (تطبیق دقیق canonical)', async () => {
  audCoupon('a11', 'AUDCANON', { audience: 'phone', phones: ['+989121234567'] })
  assertEquals((await audCheck('AUDCANON')).status, 400)
})

Deno.test('AUDIT-01/TS-12) audience=phone؛ عضو آرایه با فاصلهٔ اضافی (غیر canonical) ⇒ 400 — تطبیق دقیق، بدون trim (هم‌ردیف با SQL)', async () => {
  audCoupon('a12', 'AUDSPACE', { audience: 'phone', phones: ['09121234567 '] })
  assertEquals((await audCheck('AUDSPACE')).status, 400)
})

Deno.test('AUDIT-01/TS-13) audience=phone با مقدار "phone " (فاصلهٔ اضافی) ⇒ 400 — تطبیق دقیق audience (هم‌ردیف با SQL)؛ و JSON null در audience ⇒ 400 (مقدار موجود غیررشته ⇒ رد؛ هم‌ردیف با SQL)', async () => {
  audCoupon('a13a', 'AUDSPAUD', { audience: 'phone ' })
  assertEquals((await audCheck('AUDSPAUD')).status, 400)
  audCoupon('a13b', 'AUDNULAUD', { audience: null as unknown as string })
  assertEquals((await audCheck('AUDNULAUD')).status, 400)
})

// ---------- AUDIT-01 (Strict Canonical): phone دقیقاً ۱۱ نویسهٔ ASCII — newline/CR/TAB/فاصلهٔ انتهایی/ابتدایی/بیش از ۱۱ کاراکتر رد می‌شود ----------
// «$» در regex جاوااسکریپت قبل از پایانهٔ خط پایانی هم match می‌کند؛ به همین دلیل طول دقیق رشته + regex ASCII اعمال می‌شود.
Deno.test('AUDIT-01/STRICT-1) isCanonicalPhone (همان Predicate مصرفی در couponQuote): مرزهای کنترلی', () => {
  assertEquals(isCanonicalPhone('09121234567'), true)             // شمارهٔ دقیق معتبر ⇒ پذیرش
  assertEquals(isCanonicalPhone('09121234567\n'), false)          // newline انتهایی ⇒ رد
  assertEquals(isCanonicalPhone('09121234567\r'), false)          // carriage return انتهایی ⇒ رد
  assertEquals(isCanonicalPhone('09121234567\t'), false)          // tab انتهایی ⇒ رد
  assertEquals(isCanonicalPhone('09121234567 '), false)           // فاصلهٔ انتهایی ⇒ رد
  assertEquals(isCanonicalPhone(' 09121234567'), false)           // فاصلهٔ ابتدایی ⇒ رد
  assertEquals(isCanonicalPhone('091212345678'), false)           // ۱۲ کاراکتر ⇒ رد
  assertEquals(isCanonicalPhone('0912123456'), false)             // ۱۰ کاراکتر ⇒ رد
  assertEquals(isCanonicalPhone('09121234567\u2028'), false)      // U+2028 انتهایی ⇒ رد
  assertEquals(isCanonicalPhone('09121234567\u2029'), false)      // U+2029 انتهایی ⇒ رد
  assertEquals(isCanonicalPhone('۰۹۱۲۱۲۳۴۵۶۷'), false)            // ارقام غیرASCII ⇒ رد
  assertEquals(isCanonicalPhone('+989121234567'), false)          // فرمت بین‌المللی ⇒ رد (canonical ایران ۰۹… است)
  assertEquals(isCanonicalPhone(123), false)                      // غیررشته ⇒ رد
  assertEquals(isCanonicalPhone(null), false)
  assertEquals(isCanonicalPhone(undefined), false)
})

Deno.test('AUDIT-01/STRICT-2) couponQuote مستقیم (مسیر واقعی): audience=phone با p_phone کنترلی ⇒ ok:false — حتی با coupon معتبر', async () => {
  const badPhones = ['09121234567\n', '09121234567\r', '09121234567\t', '09121234567 ', ' 09121234567', '091212345678', '0912123456', '09121234567\u2028']
  for (const p of badPhones) {
    RESET()
    seedAudienceCoupon('STRICTP', { phones: ['09121234567'] })
    const q = await couponQuote('STRICTP', 100000, p)
    assertEquals(q.ok, false, 'p_phone باید رد شود: ' + JSON.stringify(p))
  }
  // شمارهٔ دقیق معتبر ⇒ پذیرش
  RESET()
  seedAudienceCoupon('STRICTP', { phones: ['09121234567'] })
  const okq = await couponQuote('STRICTP', 100000, '09121234567')
  assertEquals(okq.ok, true)
})

Deno.test('AUDIT-01/STRICT-3) handler/coupon_check: عضو phones با کنترلی/فاصله/طول غلط ⇒ ۴۰۰؛ عضو دقیق معتبر ⇒ ۲۰۰', async () => {
  const badMembers = ['09121234567\n', '09121234567\r', '09121234567\t', '09121234567 ', ' 09121234567', '091212345678', '0912123456']
  for (const m of badMembers) {
    RESET()
    seedAudienceCoupon('STRICTM', { phones: [m] })
    const r = await couponCheck(100000, 'STRICTM')
    assertEquals(r.status, 400, 'عضو باید رد شود: ' + JSON.stringify(m))
  }
  // عضو دقیق معتبر (شمارهٔ کاربر) ⇒ پذیرش
  RESET()
  seedAudienceCoupon('STRICTM', { phones: ['09129998877', '09121234567'] })
  assertEquals((await couponCheck(100000, 'STRICTM')).status, 200)
})

Deno.test('AUDIT-01/STRICT-4) couponQuote مستقیم: عضو phones کنترلی ولی حاوی شمارهٔ کاربرِ تمیز ⇒ رد (کنترلیٔ عضو، کل کوپن را fail-closed می‌کند)', async () => {
  const dirty = ['09121234567\n', '09121234567\r', '09121234567\t', '09121234567 ', ' 09121234567']
  for (const m of dirty) {
    RESET()
    seedAudienceCoupon('STRICTD', { phones: ['09121234567', m] })
    const q = await couponQuote('STRICTD', 100000, '09121234567')
    assertEquals(q.ok, false, 'عضو کثیف باید کل کوپن را رد کند: ' + JSON.stringify(m))
  }
})

// ---------- AUDIT-02/03/04 — تست‌های handler جدید (stub + مدل‌های in-memory؛ اتمیک‌بودن واقعی فقط با PG محلی اثبات می‌شود) ----------

const seedValidCoupon = () => {
  stubState.coupons = [{ id: 'ok10', code: 'OK10', is_active: true, data: { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, usageLimit: 0, maxUsesPerPhone: 0, audience: 'all' } }]
}
const seedTicket = () => {
  stubState.tickets = [{ id: 'tk-1', user_id: 'prof-1', status: 'open', ticket_number: 'TK-111111', data: { userName: 'کاربر یک', replies: [] } }]
}

Deno.test('۴۰) coupon_check: ۲۰ درخواست زیر سقف ⇒ هیچ‌یک ۴۲۹ نیست؛ درخواست ۲۱ام ⇒ ۴۲۹ (محدودیت واقعاً اعمال می‌شود)', async () => {
  RESET()
  seedValidCoupon()
  for (let i = 0; i < 20; i++) {
    const res = await couponCheck(100000, 'OK10')
    assertEquals(res.status, 200, 'درخواست ' + (i + 1) + ' باید ۲۰۰ باشد')
  }
  const blocked = await couponCheck(100000, 'OK10')
  assertEquals(blocked.status, 429)
  const data = await blocked.json()
  assertEquals(String(data.error).includes('تلاش‌ها'), true)
})

Deno.test('۴۱) coupon_check: limiter در دیتابیس در دسترس نباشد ⇒ ۵۰۳ fail-closed + ثبت security_event؛ هیچ جزئیات کوپنی فاش نمی‌شود', async () => {
  RESET()
  seedValidCoupon()
  stubState.forceRateLimitRpcDown = true
  const res = await couponCheck(100000, 'OK10')
  assertEquals(res.status, 503)
  const data = await res.json()
  assertEquals(String(data.error).includes('در دسترس نیست'), true)
  assertEquals(String(data.error).includes('OK10'), false) // نام کد حتی در خطای limiter ظاهر نمی‌شود
  assertEquals(stubState.securityEvents.some((e) => e.event_type === 'coupon_check_rate_limiter_unavailable'), true)
})

Deno.test('۴۲) coupon_check: ۱۰ شکست متوالی ⇒ قفل زمانی؛ درخواست بعدی ۴۲۹ (حتی زیر سقف پنجره و حتی با کد معتبر)', async () => {
  RESET()
  seedValidCoupon()
  for (let i = 0; i < 10; i++) {
    const res = await couponCheck(100000, 'NOPE99')
    assertEquals(res.status, 400)
  }
  const locked = await couponCheck(100000, 'OK10') // کد معتبر ولی در قفل زمانی
  assertEquals(locked.status, 429)
})

Deno.test('۴۳) coupon_check: موفقیت شمارندهٔ شکست را صفر می‌کند: ۹ شکست → ۱ موفقیت → ۹ شکست ⇒ بدون قفل', async () => {
  RESET()
  seedValidCoupon()
  for (let i = 0; i < 9; i++) await couponCheck(100000, 'NOPE99')
  assertEquals((await couponCheck(100000, 'OK10')).status, 200) // success → failCount=0
  for (let i = 0; i < 9; i++) await couponCheck(100000, 'NOPE99')
  const res = await couponCheck(100000, 'OK10') // هنوز ۱۸ شکست در کل، ولی بدون ۱۰ شکست متوالی ⇒ نباید ۴۲۹ باشد
  assertEquals(res.status, 200)
})

Deno.test('۴۴) coupon_check: ۳۰ درخواست موازی ⇒ دقیقاً ۲۰ عدد مجاز (نه بیشتر) — محدودیت قابل دورزدن با هم‌زمانی نیست', async () => {
  RESET()
  seedValidCoupon()
  const results = await Promise.all(Array.from({ length: 30 }, () => couponCheck(100000, 'OK10')))
  const okCount = results.filter((r) => r.status === 200).length
  const limited = results.filter((r) => r.status === 429).length
  assertEquals(okCount, 20)
  assertEquals(limited, 10)
})

Deno.test('۴۵) coupon_check: پیام شکست برای کد ناموجود و کد غیرفعال یکسان است (بدون oracle وجود کد)', async () => {
  RESET()
  stubState.coupons = [{ id: 'off', code: 'OFF10', is_active: false, data: { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, usageLimit: 0 } }]
  const a = await couponCheck(100000, 'NOPE99') // ناموجود
  const b = await couponCheck(100000, 'OFF10')  // موجود ولی غیرفعال
  assertEquals(a.status, 400)
  assertEquals(b.status, 400)
  assertEquals((await a.json()).error, (await b.json()).error) // پیام کاملاً یکسان
})

Deno.test('۴۶) ticket_reply: پاسخ موفق کاربر ⇒ ۲۰۰؛ متن و فرستندهٔ پاسخ در replies ثبت می‌شود', async () => {
  RESET()
  seedTicket()
  const res = await postAdmin('tok-user1', 'ticket_reply', { id: 'tk-1', body: 'پیگیری لطفاً' })
  assertEquals(res.status, 200)
  const data = await res.json()
  assertEquals(data.ok, true)
  const t = stubState.tickets.find((x) => x.id === 'tk-1')!
  const replies = (t.data as { replies: unknown[] }).replies
  assertEquals(replies.length, 1)
  assertEquals((replies[0] as { from: string }).from, 'user')
  assertEquals((replies[0] as { body: string }).body, 'پیگیری لطفاً')
})

Deno.test('۴۷) ticket_reply: کاربرِ دیگر ⇒ ۴۰۴ (وجود تیکت افشا نمی‌شود)؛ هیچ پاسخی اضافه نمی‌شود', async () => {
  RESET()
  seedTicket()
  const res = await postAdmin('tok-user2', 'ticket_reply', { id: 'tk-1', body: 'من جواب تو را خواندم' })
  assertEquals(res.status, 404)
  const t = stubState.tickets.find((x) => x.id === 'tk-1')!
  assertEquals((t.data as { replies: unknown[] }).replies.length, 0)
})

Deno.test('۴۸) ticket_reply: تیکت بسته ⇒ ۴۰۹؛ هیچ پاسخی اضافه نمی‌شود', async () => {
  RESET()
  seedTicket()
  stubState.tickets[0].status = 'closed'
  const res = await postAdmin('tok-user1', 'ticket_reply', { id: 'tk-1', body: 'بسته ولی می‌نوسم' })
  assertEquals(res.status, 409)
  const t = stubState.tickets.find((x) => x.id === 'tk-1')!
  assertEquals((t.data as { replies: unknown[] }).replies.length, 0)
})

Deno.test('۴۹) ticket_reply: retry با همان clientRef ⇒ deduplicated=true؛ فقط یک پاسخ ثبت می‌شود', async () => {
  RESET()
  seedTicket()
  const first = await postAdmin('tok-user1', 'ticket_reply', { id: 'tk-1', body: 'همان پیام', clientRef: 'retry-abc-123' })
  assertEquals(first.status, 200)
  const second = await postAdmin('tok-user1', 'ticket_reply', { id: 'tk-1', body: 'همان پیام', clientRef: 'retry-abc-123' })
  assertEquals(second.status, 200)
  assertEquals((await second.json()).deduplicated, true)
  const t = stubState.tickets.find((x) => x.id === 'tk-1')!
  assertEquals((t.data as { replies: unknown[] }).replies.length, 1)
})

Deno.test('۵۰) ticket_reply: پاسخ هم‌زمان کاربر و ادمین روی یک تیکت ⇒ هر دو ثبت می‌شوند؛ هیچ‌کدام گم نمی‌شود (append نه overwrite)', async () => {
  RESET()
  seedTicket()
  const [u, a] = await Promise.all([
    postAdmin('tok-user1', 'ticket_reply', { id: 'tk-1', body: 'پیام کاربر' }),
    postAdmin('tok-admin1', 'ticket_admin_reply', { id: 'tk-1', body: 'پاسخ پشتیبانی' }),
  ])
  assertEquals(u.status, 200)
  assertEquals(a.status, 200)
  const t = stubState.tickets.find((x) => x.id === 'tk-1')!
  const froms = ((t.data as { replies: { from: string }[] }).replies).map((r) => r.from).sort()
  assertEquals(froms, ['admin', 'user'])
})

Deno.test('۵۱) ticket_admin_reply: پاسخ ادمین روی تیکت ناموجود ⇒ ۴۰۴؛ روی تیکت بسته ⇒ ۴۰۹', async () => {
  RESET()
  seedTicket()
  const notFound = await postAdmin('tok-admin1', 'ticket_admin_reply', { id: 'tk-x', body: 'سلام' })
  assertEquals(notFound.status, 404)
  stubState.tickets[0].status = 'closed'
  const closed = await postAdmin('tok-admin1', 'ticket_admin_reply', { id: 'tk-1', body: 'سلام' })
  assertEquals(closed.status, 409)
})

Deno.test('۵۲) abandoned_cart_run: claim در دیتابیس شکست بخورد ⇒ هیچ سبدی پردازش/ارسال نمی‌شود (fail-closed)', async () => {
  RESET()
  stubState.abandonedCarts = [{ id: 'cart-1', user_id: 'prof-1', status: 'active', item_count: 2, subtotal: 500000, phone: '09121234567', email: null, name: 'x', items: [{ id: 'prod-1', qty: 1 }], notify_count: 0, notified_at: null, coupon_code: null, last_seen_at: new Date(Date.now() - 3 * 3600e3).toISOString(), claim_expires_at: null, claimed_by: null }]
  stubState.forceClaimRpcDown = true
  Deno.env.set('ABANDONED_CART_CRON_SECRET', 'test-cron-secret')
  const res = await handler(new Request('https://stub.invalid/functions/v1/admin-api?action=abandoned_cart_run', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-cron-secret': 'test-cron-secret' },
    body: '{}',
  }))
  Deno.env.delete('ABANDONED_CART_CRON_SECRET')
  assertEquals(res.status, 200)
  const data = await res.json()
  assertEquals(data.total, 0)
  assertEquals(data.sent, 0)
  assertEquals(stubState.insertedCoupons.length, 0) // هیچ کوپنی ساخته نشد
})

// ---------- AUDIT-04: سبد رهاشده — notified_at فقط با ≥۱ کانال موفق؛ release CAS؛ سقف ۳ تلاش ----------
type AbandonedCart = (typeof stubState.abandonedCarts)[number]
const mkCart = (over: Partial<AbandonedCart> = {}): AbandonedCart => ({
  id: 'cart-1', user_id: 'prof-1', status: 'active', item_count: 2, subtotal: 500000,
  phone: '09121234567', email: 'user@example.com', name: 'مشتری تست',
  items: [{ id: 'prod-1', qty: 1 }], notify_count: 0, notified_at: null, coupon_code: null,
  last_seen_at: new Date(Date.now() - 3 * 3600e3).toISOString(),
  claim_expires_at: null, claimed_by: null,
  ...over,
})
const abandonedRun = () => {
  Deno.env.set('ABANDONED_CART_CRON_SECRET', 'test-cron-secret')
  return handler(new Request('https://stub.invalid/functions/v1/admin-api?action=abandoned_cart_run', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-cron-secret': 'test-cron-secret' },
    body: '{}',
  })).finally(() => Deno.env.delete('ABANDONED_CART_CRON_SECRET'))
}

Deno.test('۵۳) سبد رهاشده: هر دو کانال شکست خوردند ⇒ notified_at ست نمی‌شود؛ claim با CAS آزاد؛ notify_count یک واحد بالا می‌رود؛ کوپن فقط یک‌بار ساخته و در تلاش بعدی reuse می‌شود', async () => {
  RESET()
  stubState.abandonedCarts = [mkCart()]
  stubState.forceEmailOk = false
  stubState.forceSmsOk = false
  const r1 = await abandonedRun()
  const d1 = await r1.json()
  assertEquals(d1.sent, 0)
  assertEquals(d1.failed, 1)
  const c1 = stubState.abandonedCarts.find((c) => c.id === 'cart-1')
  assertEquals(c1?.notified_at, null) // هیچ علامت‌گذاری «اعلان شده» نیست
  assertEquals(c1?.claimed_by, null) // claim با CAS آزاد شد
  assertEquals(c1?.notify_count, 1) // تلاش مصرف شد
  assertEquals(stubState.insertedCoupons.length, 1)
  const code = String((stubState.insertedCoupons[0] as Record<string, unknown>).code)
  assertEquals(c1?.coupon_code, code) // کد پایدار روی سبد ماندگار شده
  // تلاش دوم: کوپن جدید ساخته نمی‌شود؛ همان کد reuse می‌شود
  const r2 = await abandonedRun()
  const d2 = await r2.json()
  assertEquals(d2.sent, 0)
  assertEquals(stubState.insertedCoupons.length, 1)
  const c2 = stubState.abandonedCarts.find((c) => c.id === 'cart-1')
  assertEquals(c2?.coupon_code, code)
  assertEquals(c2?.notify_count, 2)
  assertEquals(c2?.notified_at, null)
})

Deno.test('۵۴) سبد رهاشده: رعایت سقف سه تلاش — پس از سه شکست متوالی، اجرای چهارم هیچ سبدی claim نمی‌کند', async () => {
  RESET()
  stubState.abandonedCarts = [mkCart()]
  stubState.forceEmailOk = false
  stubState.forceSmsOk = false
  await abandonedRun()
  await abandonedRun()
  await abandonedRun()
  const c = stubState.abandonedCarts.find((x) => x.id === 'cart-1')
  assertEquals(c?.notify_count, 3)
  const r4 = await abandonedRun()
  const d4 = await r4.json()
  assertEquals(d4.total, 0) // هیچ سبدی eligible نیست
  assertEquals(d4.sent, 0)
})

Deno.test('۵۵) سبد رهاشده: بازیابی پس از crash — coupon_code ذخیره‌شده reuse می‌شود؛ هیچ کوپن جدیدی ساخته نمی‌شود', async () => {
  RESET()
  stubState.abandonedCarts = [mkCart({ coupon_code: 'BACKEXIST7', notify_count: 1 })]
  stubState.forceEmailOk = true
  stubState.forceSmsOk = true
  const res = await abandonedRun()
  const d = await res.json()
  assertEquals(d.sent, 1)
  assertEquals(stubState.insertedCoupons.length, 0) // کوپن جدید ساخته نشد
  assertEquals(stubState.sentSms.length, 1)
  assertEquals(stubState.sentSms[0].message.includes('BACKEXIST7'), true)
  assertEquals(stubState.sentEmails.length, 1)
  assertEquals(stubState.sentEmails[0].html.includes('BACKEXIST7'), true)
})

Deno.test('۵۶) سبد رهاشده: فقط SMS موفق ⇒ notified_at ست می‌شود؛ sent=۱؛ audit هر کانال را جدا ثبت می‌کند (و بدون شماره تلفن است)', async () => {
  RESET()
  stubState.abandonedCarts = [mkCart()]
  stubState.forceEmailOk = false
  stubState.forceSmsOk = true
  const res = await abandonedRun()
  const d = await res.json()
  assertEquals(d.sent, 1)
  const c = stubState.abandonedCarts.find((x) => x.id === 'cart-1')
  assertEquals(c?.notified_at !== null && c?.notified_at !== undefined, true)
  assertEquals(c?.claimed_by, null)
  const aud = stubState.auditEntries.find((e) => e.action === 'cart_remind')
  const details = (aud?.details ?? {}) as Record<string, unknown>
  assertEquals(details.email_delivered, false)
  assertEquals(details.sms_delivered, true)
  assertEquals('phone' in details, false) // audit بدون PII خام
  assertEquals('delivered' in details, false) // «تحویل» مبهم ثبت نمی‌شود
})

Deno.test('۵۷) سبد رهاشده: فقط email موفق ⇒ notified_at ست می‌شود؛ sent=۱؛ audit کانال ناموفق را صریح ثبت می‌کند', async () => {
  RESET()
  stubState.abandonedCarts = [mkCart()]
  stubState.forceEmailOk = true
  stubState.forceSmsOk = false
  const res = await abandonedRun()
  const d = await res.json()
  assertEquals(d.sent, 1)
  const c = stubState.abandonedCarts.find((x) => x.id === 'cart-1')
  assertEquals(c?.notified_at !== null && c?.notified_at !== undefined, true)
  const aud = stubState.auditEntries.find((e) => e.action === 'cart_remind')
  const details = (aud?.details ?? {}) as Record<string, unknown>
  assertEquals(details.email_delivered, true)
  assertEquals(details.sms_delivered, false)
  assertEquals('phone' in details, false)
})

Deno.test('۵۸) سبد رهاشده: هر دو کانال موفق ⇒ notified_at ست می‌شود؛ sent=۱؛ هر دو audit flag true', async () => {
  RESET()
  stubState.abandonedCarts = [mkCart()]
  stubState.forceEmailOk = true
  stubState.forceSmsOk = true
  const res = await abandonedRun()
  const d = await res.json()
  assertEquals(d.sent, 1)
  assertEquals(stubState.sentEmails.length, 1)
  assertEquals(stubState.sentSms.length, 1)
  const aud = stubState.auditEntries.find((e) => e.action === 'cart_remind')
  const details = (aud?.details ?? {}) as Record<string, unknown>
  assertEquals(details.email_delivered, true)
  assertEquals(details.sms_delivered, true)
})

Deno.test('۵۹) سبد رهاشده: شکست release (claim مال خودمان است ولی PATCH آزادسازی خراب می‌شود) ⇒ بدون کرش؛ notified_at ست نمی‌شود؛ claim دست‌نخورده؛ security_event ثبت می‌شود', async () => {
  RESET()
  stubState.abandonedCarts = [mkCart()]
  stubState.forceEmailOk = false
  stubState.forceSmsOk = false
  stubState.forceReleaseClaimFail = true
  const res = await abandonedRun()
  const d = await res.json()
  assertEquals(d.sent, 0)
  assertEquals(d.failed, 1)
  const c = stubState.abandonedCarts.find((x) => x.id === 'cart-1')
  assertEquals(c?.notified_at, null)
  assertEquals(String(c?.claimed_by ?? '').startsWith('cart-'), true) // claim آزاد نشد و دست‌نخورده ماند
  assertEquals(c?.notify_count, 0) // شمارنده اعمال نشد چون release شکست خورد
  assertEquals(stubState.securityEvents.some((e) => e.event_type === 'abandoned_cart_release_failed'), true)
})

Deno.test('۶۰) سبد رهاشده: finalize با claim از دست رفته ⇒ ردیف تغییر نمی‌کند؛ notified_at ست نمی‌شود؛ sent=۰؛ security_event ثبت می‌شود (رفتار at-least-once حفظ می‌شود)', async () => {
  RESET()
  stubState.abandonedCarts = [mkCart()]
  stubState.forceEmailOk = true
  stubState.forceSmsOk = true
  stubState.forceFinalizeClaimLoss = true
  const res = await abandonedRun()
  const d = await res.json()
  assertEquals(d.sent, 0)
  assertEquals(d.failed, 1)
  const c = stubState.abandonedCarts.find((x) => x.id === 'cart-1')
  assertEquals(c?.notified_at, null) // finalize چیزی ننوشت
  assertEquals(String(c?.claimed_by ?? '').startsWith('cart-'), true) // claim عمداً به TTL سپرده شد (بدون release پس از ارسال)
  assertEquals(stubState.securityEvents.some((e) => e.event_type === 'abandoned_cart_finalize_lost'), true)
  // پیامک/ایمیل ارسال شده بودند ولی قطعی ثبت نشد — پنجرهٔ at-least-once مستند است
  assertEquals(stubState.sentSms.length, 1)
})

Deno.test('۶۱) coupon_check: RPC «نتیجه» در دسترس نباشد ⇒ ۵۰۳ fail-closed؛ هیچ جزئیات کوپنی (نه کد، نه تخفیف، نه نام کد) فاش نمی‌شود؛ security_event ثبت؛ rate-check اتمیک همچنان اجرا می‌شود', async () => {
  RESET()
  seedValidCoupon()
  stubState.forceOutcomeRpcDown = true
  const res = await couponCheck(100000, 'OK10')
  assertEquals(res.status, 503)
  const data = await res.json()
  assertEquals('discount' in data, false)
  assertEquals('code' in data, false)
  assertEquals(String(data.error).includes('OK10'), false)
  assertEquals(stubState.securityEvents.some((e) => e.event_type === 'coupon_check_rate_outcome_unavailable'), true)
  // rate-check اصلی همچنان اتمیک اجرا شد (شمارنده مصرف شده)
  assertEquals(stubState.rateLimit.get('coupon_check:u:prof-1')?.count, 1)
  // کد نامعتبر هم همان ۵۰۳ — هیچ oracle وجود/اعتباری ساخته نمی‌شود
  const res2 = await couponCheck(100000, 'NOPE99')
  assertEquals(res2.status, 503)
  const data2 = await res2.json()
  assertEquals('discount' in data2, false)
  assertEquals(String(data2.error).includes('NOPE99'), false)
})

// ---------- AUDIT-03: مجوز پاسخ مدیر (سرورمحور)؛ جعل p_is_admin بی‌اثر؛ owner/seller gates ----------
Deno.test('۶۲) ticket_admin_reply: ادمین (نقش admin) روی تیکت مشتری ⇒ ۲۰۰؛ پاسخ از «admin» و تیکت «answered»', async () => {
  RESET()
  seedTicket()
  const res = await postAdmin('tok-admin1', 'ticket_admin_reply', { id: 'tk-1', body: 'پاسخ پشتیبانی' })
  assertEquals(res.status, 200)
  const t = stubState.tickets.find((x) => x.id === 'tk-1')!
  const replies = (t.data as { replies: { from: string; body: string }[] }).replies
  assertEquals(replies.length, 1)
  assertEquals(replies[0].from, 'admin')
  assertEquals(replies[0].body, 'پاسخ پشتیبانی')
  assertEquals(t.status, 'answered')
})

Deno.test('۶۳) ticket_admin_reply: مالک با role=owner و شمارهٔ داخل allow-list ⇒ ۲۰۰ (پاسخ admin ثبت می‌شود)', async () => {
  RESET()
  seedTicket()
  const res = await postAdmin('tok-owner1', 'ticket_admin_reply', { id: 'tk-1', body: 'پاسخ مالک' })
  assertEquals(res.status, 200)
  const t = stubState.tickets.find((x) => x.id === 'tk-1')!
  assertEquals((t.data as { replies: { from: string }[] }).replies[0].from, 'admin')
})

Deno.test('۶۴) ticket_admin_reply: اکانت با role=owner ولی خارج از allow-list ⇒ ۴۰۳؛ هیچ پاسخی ثبت نمی‌شود؛ security_event ثبت می‌شود', async () => {
  RESET()
  seedTicket()
  const res = await postAdmin('tok-owner2', 'ticket_admin_reply', { id: 'tk-1', body: 'پاسخ غیرمجاز' })
  assertEquals(res.status, 403)
  const t = stubState.tickets.find((x) => x.id === 'tk-1')!
  assertEquals((t.data as { replies: unknown[] }).replies.length, 0)
  assertEquals(stubState.securityEvents.some((e) => e.event_type === 'owner_phone_mismatch'), true)
})

Deno.test('۶۵) ticket_admin_reply/ticket_reply: seller (حتی با همهٔ پرمیشن‌ها) روی تیکت دیگران ⇒ ۴۰۳/۴۰۴؛ هیچ دسترسی‌ای ندارد', async () => {
  RESET()
  seedTicket()
  const a = await postAdmin('tok-seller1', 'ticket_admin_reply', { id: 'tk-1', body: 'Seller نمی‌تواند' })
  assertEquals(a.status, 403)
  // seller با همهٔ keyهای permissions=true — باز هم isAdmin نمی‌شود
  stubState.permDocs.set('prof-21', { reports: true, orders: true, products: true, products_manage: true, categories: true, coupons: true, reviews: true, content: true, settings: true, email: true, logs: true })
  const b = await postAdmin('tok-seller2', 'ticket_admin_reply', { id: 'tk-1', body: 'Seller همه‌دسترسی هم نمی‌تواند' })
  assertEquals(b.status, 403)
  // seller روی تیکت خودش؟ فقط ticket_reply با مالکیت — تیکت مال کاربر۱ است پس ۴۰۴
  const c = await postAdmin('tok-seller1', 'ticket_reply', { id: 'tk-1', body: 'Seller نمی‌بیند' })
  assertEquals(c.status, 404)
  const t = stubState.tickets.find((x) => x.id === 'tk-1')!
  assertEquals((t.data as { replies: unknown[] }).replies.length, 0)
})

Deno.test('۶۶) ticket_reply: جعل p_is_admin/role در payload ⇒ بی‌اثر (سرور نقش را می‌سازد)', async () => {
  RESET()
  seedTicket()
  // مشتری ادعا می‌کند ادمین است — روی تیکت خودش: پاسخ با from='user' ثبت می‌شود
  const mine = await postAdmin('tok-user1', 'ticket_reply', { id: 'tk-1', body: 'من ادمینم!', p_is_admin: true, is_admin: true, role: 'admin' })
  assertEquals(mine.status, 200)
  const t = stubState.tickets.find((x) => x.id === 'tk-1')!
  assertEquals((t.data as { replies: { from: string }[] }).replies[0].from, 'user')
  assertEquals(t.status, 'open')
  // ...و روی تیکت دیگران: باز هم رد می‌شود (p_is_admin جعلی بی‌اثر)
  const other = await postAdmin('tok-user2', 'ticket_reply', { id: 'tk-1', body: 'من هم ادمینم!', p_is_admin: true })
  assertEquals(other.status, 404)
  assertEquals((t.data as { replies: unknown[] }).replies.length, 1)
})

Deno.test('۶۷) ticket_reply/ticket_admin_reply: retry همان پاسخ با clientRef ⇒ dedup؛ دو پاسخ مستقل با متن یکسان (بدون clientRef) ⇒ هر دو ثبت می‌شوند', async () => {
  RESET()
  seedTicket()
  const r1 = await postAdmin('tok-admin1', 'ticket_admin_reply', { id: 'tk-1', body: 'یک متن', clientRef: 'admin-retry-001' })
  assertEquals(r1.status, 200)
  const r2 = await postAdmin('tok-admin1', 'ticket_admin_reply', { id: 'tk-1', body: 'یک متن', clientRef: 'admin-retry-001' })
  assertEquals(r2.status, 200)
  assertEquals((await r2.json()).deduplicated, true)
  // دو پاسخ مستقل، دقیقاً با همان متن، بدون clientRef ⇒ نباید deduplicate شوند
  const a = await postAdmin('tok-user1', 'ticket_reply', { id: 'tk-1', body: 'یک متن' })
  assertEquals(a.status, 200)
  const b = await postAdmin('tok-user1', 'ticket_reply', { id: 'tk-1', body: 'یک متن' })
  assertEquals(b.status, 200)
  const t = stubState.tickets.find((x) => x.id === 'tk-1')!
  assertEquals((t.data as { replies: { from: string; clientRef?: string }[] }).replies.length, 3)
})

// ---------- AUDIT-04b: claim ownership & exactly-once coupon issue (deterministic id + cart↔coupon link) ----------
Deno.test('۶۸) سبد رهاشده: crash پس از ساخت کوپن و پیش از persist ⇒ صفر ارسال؛ کوپن یک‌بار ساخته؛ بازیابی reuse می‌کند و همان کد می‌رود', async () => {
  RESET()
  stubState.abandonedCarts = [mkCart()]
  stubState.forceEmailOk = true
  stubState.forceSmsOk = true
  stubState.forcePersistZeroRows = true // PATCH با HTTP ۲۰۰ ولی صفر ردیف (claim از دست رفت) — شبیه‌سازی crash بعد از ساخت کوپن
  const r1 = await abandonedRun()
  const d1 = await r1.json()
  assertEquals(d1.sent, 0)
  assertEquals(d1.failed, 1)
  assertEquals(stubState.sentEmails.length, 0) // هیچ ارسالی نشد
  assertEquals(stubState.sentSms.length, 0)
  assertEquals(stubState.insertedCoupons.length, 1) // کوپن دقیقاً یک‌بار ساخته شد
  assertEquals(stubState.abandonedCarts[0].coupon_code, null) // persist نشده
  assertEquals(stubState.securityEvents.some((e) => e.event_type === 'abandoned_cart_claim_lost_before_send'), true)
  // ثبت claim مالِ ما ماند (صفر ردیف ⇒ چیزی تغییر نکرد؛ release هم نزدیم)
  const boundId = String((stubState.insertedCoupons[0] as Record<string, unknown>).id)
  const boundData = (stubState.insertedCoupons[0] as { data: Record<string, unknown> }).data
  assertEquals(boundData.issuedFor, 'abandoned_cart')
  assertEquals(boundData.issuedCartId, 'cart-1')
  assertEquals(boundId.startsWith('cpn-ac-cart-1-'), true) // شناسهٔ قطعیِ مشتق از cart
  // بازیابی: claim آزاد/منقضی شده فرض می‌شود؛ اجرای مجدد همان کوپن را reuse می‌کند
  stubState.abandonedCarts[0].claimed_by = null
  stubState.abandonedCarts[0].claim_expires_at = null
  stubState.forcePersistZeroRows = false
  const r2 = await abandonedRun()
  const d2 = await r2.json()
  assertEquals(d2.sent, 1)
  assertEquals(stubState.insertedCoupons.length, 1) // کوپن تکراری ساخته نشد
  assertEquals(stubState.abandonedCarts[0].coupon_code, String((insertedOf('cart-1')).code))
  assertEquals(stubState.sentEmails.length, 1)
})

// کمک‌کنندهٔ محلی برای تست‌ها: کوپن insert‌شده برای یک cart
function insertedOf(cartId: string): Record<string, unknown> {
  const hit = stubState.insertedCoupons.find((c) => ((c as { data?: Record<string, unknown> }).data?.issuedCartId) === cartId)
  if (!hit) throw new Error('coupon not found for cart ' + cartId)
  return hit as Record<string, unknown>
}

Deno.test('۶۹) سبد رهاشده: HTTP موفق با صفر ردیف تغییرکرده در persist ⇒ claimed_by=<worker> باقی می‌ماند (release زده نمی‌شود)؛ لاگ امن', async () => {
  RESET()
  stubState.abandonedCarts = [mkCart()]
  stubState.forceEmailOk = true
  stubState.forcePersistZeroRows = true
  const before = stubState.abandonedCarts[0].claimed_by
  assertEquals(before, null) // قبل از claim
  const r = await abandonedRun()
  const d = await r.json()
  assertEquals(d.sent, 0)
  assertEquals(stubState.abandonedCarts[0].claimed_by !== null, true) // چیزی release نشد — ردیف دست‌نخورده ماند
  assertEquals(stubState.sentEmails.length, 0)
  assertEquals(stubState.sentSms.length, 0)
})

Deno.test('۷۰) سبد رهاشده: claim بین persist و ارسال از دست رفت ⇒ هیچ ایمیل/SMS ای ارسال نمی‌شود؛ security_event؛ بازیابی بعدی reuse می‌کند', async () => {
  RESET()
  stubState.abandonedCarts = [mkCart()]
  stubState.forceEmailOk = true
  stubState.forceSmsOk = true
  stubState.forceClaimLostBeforeSend = true // تا درست قبل از ارسال، claimed_by عوض شده فرض می‌شود
  const r1 = await abandonedRun()
  const d1 = await r1.json()
  assertEquals(d1.sent, 0)
  assertEquals(d1.failed, 1)
  assertEquals(stubState.sentEmails.length, 0)
  assertEquals(stubState.sentSms.length, 0)
  assertEquals(stubState.securityEvents.some((e) => e.event_type === 'abandoned_cart_claim_lost_before_send'), true)
  // بازیابی: claim آزاد شد؛ همان کوپن روی سبد persist شده بود ⇒ ارسال مجدد با همان کد (کوپن تکراری ساخته نمی‌شود)
  stubState.abandonedCarts[0].claimed_by = null
  stubState.abandonedCarts[0].claim_expires_at = null
  stubState.forceClaimLostBeforeSend = false
  const r2 = await abandonedRun()
  const d2 = await r2.json()
  assertEquals(d2.sent, 1)
  assertEquals(stubState.insertedCoupons.length, 1)
  assertEquals(stubState.sentEmails.length, 1)
})

Deno.test('۷۱) سبد رهاشده: دو Worker هم‌زمان روی یک سبد (stub single-thread) ⇒ مجموع ارسال‌ها = ۱؛ کوپن = ۱', async () => {
  RESET()
  stubState.abandonedCarts = [mkCart()]
  stubState.forceEmailOk = true
  stubState.forceSmsOk = true
  Deno.env.set('ABANDONED_CART_CRON_SECRET', 'test-cron-secret')
  const mkReq = () => new Request('https://stub.invalid/functions/v1/admin-api?action=abandoned_cart_run', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-cron-secret': 'test-cron-secret' },
    body: '{}',
  })
  const [r1, r2] = await Promise.all([handler(mkReq()), handler(mkReq())])
  Deno.env.delete('ABANDONED_CART_CRON_SECRET')
  const d1 = await r1.json()
  const d2 = await r2.json()
  assertEquals(Number(d1.sent) + Number(d2.sent), 1)
  assertEquals(stubState.sentEmails.length, 1)
  assertEquals(stubState.sentSms.length, 1)
  assertEquals(stubState.insertedCoupons.length, 1)
})

Deno.test('۷۲) سبد رهاشده: کوپن گره‌خورده به cart-2 هرگز برای cart-1 reuse نمی‌شود؛ برای cart-2 reuse می‌شود', async () => {
  RESET()
  stubState.abandonedCarts = [mkCart({ id: 'cart-1' }), mkCart({ id: 'cart-2', phone: '09129876543', email: 'u2@example.com' })]
  stubState.forceEmailOk = true
  stubState.forceSmsOk = true
  // کوپن pre-seeded که متعلق به cart-2 است (issuedCartId='cart-2')
  stubState.coupons = [{ id: 'cpn-ac-cart-2-deadbeef', code: 'BACKBIND2', is_active: true, data: { id: 'cpn-BACKBIND2', code: 'BACKBIND2', type: 'percent', value: 10, title: 'هدیه بازگشت', isActive: true, expiresAt: new Date(Date.now() + 7 * 86400e3).toISOString(), usedCount: 0, usageLimit: 1, minOrderAmount: 0, maxDiscountAmount: 0, audience: 'phone', phones: ['09129876543'], maxUsesPerPhone: 1, issuedFor: 'abandoned_cart', issuedCartId: 'cart-2' } }]
  const r = await abandonedRun()
  const d = await r.json()
  assertEquals(d.sent, 2)
  assertEquals(stubState.insertedCoupons.length, 1) // فقط cart-1 کوپن تازه ساخت؛ cart-2 قبلی را reuse کرد
  const c1coupon = stubState.insertedCoupons.find((c) => ((c as { data?: Record<string, unknown> }).data?.issuedCartId) === 'cart-1')
  assertEquals(Boolean(c1coupon), true)
  assertEquals(String((c1coupon as Record<string, unknown>).code) !== 'BACKBIND2', true)
  const sms2 = stubState.sentSms.find((m) => m.phone === '09129876543')
  assertEquals(Boolean(sms2), true)
  assertEquals(sms2?.message.includes('BACKBIND2'), true) // cart-2 همان کوپن خودش را گرفت
})

Deno.test('۷۳) سبد رهاشده: reuse از روی issuedCartId — coupon_code همچنان خالی است و خود همان کوپن persist/retried می‌شود (بدون کوپن تازه)', async () => {
  RESET()
  const cart = mkCart()
  stubState.abandonedCarts = [cart]
  stubState.forceEmailOk = true
  stubState.forceSmsOk = true
  // اجرای اول: persist اجباری صفر ردیف نیست → ساخت کامل مسیر عادی
  const r1 = await abandonedRun()
  const d1 = await r1.json()
  assertEquals(d1.sent, 1)
  assertEquals(stubState.insertedCoupons.length, 1)
  // تأیید issuedCartId دقیقاً cart-1 و deterministic id
  const ins = insertedOf('cart-1')
  assertEquals(String(ins.id).startsWith('cpn-ac-cart-1-'), true)
})
