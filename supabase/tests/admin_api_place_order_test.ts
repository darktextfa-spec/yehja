// آزمون یکپارچهٔ handler مسیر place_order در admin-api با stub کاملاً داخل حافظه‌ای.
// بدون دیتابیس، بدون شبکهٔ واقعی، بدون secret. اجرا:
//   deno test --allow-env --allow-net supabase/tests/admin_api_place_order_test.ts
// نکتهٔ صریح: اثبات اتمی‌بودنِ ثبت سفارش تحت هم‌زمانی واقعی فقط با PostgreSQL واقعی ممکن است
// (supabase/tests/race_place_order_local.mjs) — این فایل هرگز جایگزین آن نیست.

const stubState = {
  rpcMode: 'ok' as 'ok' | 'http_500' | 'network_throw',
  cancelMode: 'ok' as 'ok' | 'p0006' | 'p0007' | 'p0004' | 'http_500' | 'dedup',
  cancelCalls: 0,
  stock: new Map<string, number>([['prod-1', 10]]),
  orders: [] as Record<string, unknown>[],
  rpcCalls: 0,
  abandonedCartCalls: 0,
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v))
const jsonRes = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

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

interface TestProfile { authId: string; profile: { id: string; auth_user_id: string; phone: string; name: string; role: string; wallet_balance: number; data: Record<string, unknown> } }
const PROFILES: Record<string, TestProfile> = {
  'tok-user1': { authId: 'auth-1', profile: { id: 'prof-1', auth_user_id: 'auth-1', phone: '09121234567', name: 'کاربر یک', role: 'customer', wallet_balance: 0, data: {} } },
  'tok-user2': { authId: 'auth-2', profile: { id: 'prof-2', auth_user_id: 'auth-2', phone: '09129876543', name: 'کاربر دو', role: 'customer', wallet_balance: 0, data: {} } },
  'tok-admin1': { authId: 'auth-9', profile: { id: 'prof-9', auth_user_id: 'auth-9', phone: '09127777777', name: 'مدیر تست', role: 'admin', wallet_balance: 0, data: {} } },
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
    if (path === '/rest/v1/rpc/yehja_place_order_transactional') {
      stubState.rpcCalls++
      if (stubState.rpcMode === 'network_throw') return Promise.reject(new TypeError('fetch failed'))
      if (stubState.rpcMode === 'http_500') return Promise.resolve(jsonRes({ message: 'connection terminated unexpectedly' }, 500))
      return Promise.resolve(stubTransactionalRpc(bodyText))
    }
    if (path === '/rest/v1/rpc/yehja_cancel_order') {
      stubState.cancelCalls++
      if (stubState.cancelMode === 'http_500') return Promise.resolve(jsonRes({ message: 'connection terminated unexpectedly' }, 500))
      if (stubState.cancelMode === 'p0006') return Promise.resolve(jsonRes({ code: 'P0006', message: 'order not found: o-x' }, 400))
      if (stubState.cancelMode === 'p0007') return Promise.resolve(jsonRes({ code: 'P0007', message: 'order not cancellable in status shipped' }, 400))
      if (stubState.cancelMode === 'p0004') return Promise.resolve(jsonRes({ code: 'P0004', message: 'product not found for restock: prod-1' }, 400))
      if (stubState.cancelMode === 'dedup') return Promise.resolve(jsonRes({ deduplicated: true, restocked: 0, order: { id: 'o-x', status: 'cancelled' } }))
      return Promise.resolve(jsonRes({ deduplicated: false, restocked: 2, order: { id: 'o-x', status: 'cancelled' } }))
    }
    if (path === '/rest/v1/yehja_settings') {
      return Promise.resolve(jsonRes([{ data: { orderEmailNotifications: false, welcomeEmailNotifications: false } }]))
    }
    if (path === '/rest/v1/yehja_abandoned_carts') {
      stubState.abandonedCartCalls++
      return Promise.resolve(jsonRes(null, 204))
    }
    if (path === '/rest/v1/yehja_audit_logs') return Promise.resolve(jsonRes(null, 201))
    if (path === '/rest/v1/yehja_orders') {
      if (method === 'PATCH') return Promise.resolve(jsonRes([{ id: 'o-1' }]))
      const select = qs.get('select') ?? ''
      if (select.includes('status') && qs.get('id')) return Promise.resolve(jsonRes([{ status: 'pending' }]))
      // فقط برای بررسیِ سفارش اول (کد خوشامدگویی)
      return Promise.resolve(jsonRes([]))
    }
    return Promise.resolve(jsonRes({ message: 'stub: unhandled ' + method + ' ' + path }, 404))
  }
}

Deno.env.set('SUPABASE_URL', 'https://stub.invalid')
Deno.env.set('SUPABASE_ANON_KEY', 'stub-anon')
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'stub-service')
Deno.env.delete('OWNER_PHONE')
installFetchStub()

const { handler } = await import('../functions/admin-api/index.ts')

const RESET = () => {
  stubState.rpcMode = 'ok'
  stubState.cancelMode = 'ok'
  stubState.cancelCalls = 0
  stubState.stock = new Map([['prod-1', 10]])
  stubState.orders = []
  stubState.rpcCalls = 0
  stubState.abandonedCartCalls = 0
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

const postAdmin = (tok: string, action: string, body: unknown) =>
  handler(new Request('https://stub.invalid/functions/v1/admin-api?action=' + action, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + tok, 'content-type': 'application/json' },
    body: JSON.stringify(body),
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
