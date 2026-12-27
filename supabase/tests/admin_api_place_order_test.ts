// آزمون یکپارچهٔ handler مسیر place_order در admin-api با stub کاملاً داخل حافظه‌ای.
// بدون دیتابیس، بدون شبکهٔ واقعی، بدون secret. اجرا:
//   deno test --allow-env --allow-net supabase/tests/admin_api_place_order_test.ts
// نکتهٔ صریح: تست هم‌زمانیِ همان کلید جدید (race اتمیک) بدون Migration قابل تضمین نیست و
// با `ignore: true` علامت‌گذاری شده — سبز گزارش نمی‌شود (مانع مستقل نیازمند مجوز مالک).

const stubState = {
  failOrdersQuery: false,
  insertMode: 'ok' as 'ok' | 'error' | 'unique_violation',
  stock: new Map<string, number>([['prod-1', 10]]),
  orders: [] as Record<string, unknown>[],
  decrementCalls: 0,
  incrementCalls: 0,
  insertCalls: 0,
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v))
const jsonRes = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

function makeOrderRow(o: Record<string, unknown>) {
  return {
    id: String(o.id), order_number: String(o.order_number), user_id: String(o.user_id),
    customer_name: String(o.customer_name ?? ''), customer_phone: String(o.customer_phone ?? ''),
    total_amount: Number(o.total_amount ?? 0), payment_provider: 'cod', payment_status: 'pending', status: 'pending',
    data: o.data, created_at: String(o.created_at ?? ''), updated_at: String(o.updated_at ?? ''),
  }
}

interface TestProfile { authId: string; profile: { id: string; auth_user_id: string; phone: string; name: string; role: string; wallet_balance: number; data: Record<string, unknown> } }
const PROFILES: Record<string, TestProfile> = {
  'tok-user1': { authId: 'auth-1', profile: { id: 'prof-1', auth_user_id: 'auth-1', phone: '09121234567', name: 'کاربر یک', role: 'customer', wallet_balance: 0, data: {} } },
  'tok-user2': { authId: 'auth-2', profile: { id: 'prof-2', auth_user_id: 'auth-2', phone: '09129876543', name: 'کاربر دو', role: 'customer', wallet_balance: 0, data: {} } },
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
      const a = qs.get('auth_user_id') // 'eq.auth-1'
      const found = Object.values(PROFILES).map((x) => x.profile).filter((pr) => `eq.${String(pr.auth_user_id)}` === a)
      return Promise.resolve(jsonRes(found))
    }
    if (path === '/rest/v1/yehja_products') {
      const inParam = qs.get('id') ?? ''
      const ids = (inParam.match(/\(([^)]*)\)/)?.[1] ?? '').split(',').map(decodeURIComponent).filter(Boolean)
      return Promise.resolve(jsonRes(ids.map((id) => ({ id, title: 'محصول تست', price: 100000, stock: stubState.stock.get(id) ?? 0, is_active: true, data: {} }))))
    }
    if (path === '/rest/v1/yehja_misc') return Promise.resolve(jsonRes([]))
    if (path === '/rest/v1/yehja_settings') return Promise.resolve(jsonRes([]))
    if (path === '/rest/v1/yehja_abandoned_carts') return Promise.resolve(jsonRes(null, 204))
    if (path === '/rest/v1/yehja_audit_logs') return Promise.resolve(jsonRes(null, 201))
    if (path === '/rest/v1/rpc/yehja_decrement_stock') {
      stubState.decrementCalls++
      try {
        const { p_id, p_qty } = JSON.parse(bodyText) as { p_id: string; p_qty: number }
        const cur = stubState.stock.get(p_id) ?? 0
        if (cur < p_qty) return Promise.resolve(jsonRes(false))
        stubState.stock.set(p_id, cur - p_qty)
        return Promise.resolve(jsonRes(true))
      } catch { return Promise.resolve(jsonRes(false)) }
    }
    if (path === '/rest/v1/rpc/yehja_increment_stock') {
      stubState.incrementCalls++
      try {
        const { p_id, p_qty } = JSON.parse(bodyText) as { p_id: string; p_qty: number }
        stubState.stock.set(p_id, (stubState.stock.get(p_id) ?? 0) + p_qty)
      } catch { /* ignore */ }
      return Promise.resolve(jsonRes(true))
    }
    if (path === '/rest/v1/rpc/yehja_bump_coupon') return Promise.resolve(jsonRes(true))
    if (path === '/rest/v1/yehja_orders') {
      if (method === 'POST') {
        stubState.insertCalls++
        const row = JSON.parse(bodyText) as Record<string, unknown>
        if (stubState.insertMode === 'error') return Promise.resolve(jsonRes({ message: 'db down' }, 500))
        if (stubState.insertMode === 'unique_violation') {
          // رقیب با همان کلید همین لحظه commit کرد (بعد از pre-check ما)
          const competing = makeOrderRow({ ...row, id: 'o-competing', order_number: 'YHJ-COMPETING', user_id: String(row.user_id), customer_phone: String(row.customer_phone ?? '') })
          if (!stubState.orders.some((o) => String(o.id) === 'o-competing')) stubState.orders.push(competing)
          return Promise.resolve(jsonRes({ code: '23505', message: 'duplicate key value violates unique constraint' }, 409))
        }
        const stored = makeOrderRow(row)
        stubState.orders.push(stored)
        return Promise.resolve(jsonRes([stored], 201))
      }
      // GET: حالت اولیهٔ pre-check مسیر customer_phone (کوپن خوشامدگویی) جداست
      if (qs.get('customer_phone')) return Promise.resolve(jsonRes([]))
      if (stubState.failOrdersQuery) return Promise.resolve(jsonRes({ message: 'db down' }, 500))
      const idem = qs.get('data->>idempotencyKey') // 'eq.xxx'
      const userId = qs.get('user_id')
      const key = (idem ?? '').replace(/^eq\./, '')
      const uid_ = (userId ?? '').replace(/^eq\./, '')
      const rows = stubState.orders.filter((o) => {
        const d = o.data as Record<string, unknown> | null
        return String(o.user_id) === uid_ && d && String(d.idempotencyKey ?? '') === key
      })
      return Promise.resolve(jsonRes(clone(rows)))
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
  stubState.failOrdersQuery = false
  stubState.insertMode = 'ok'
  stubState.stock = new Map([['prod-1', 10]])
  stubState.orders = []
  stubState.decrementCalls = 0
  stubState.incrementCalls = 0
  stubState.insertCalls = 0
}
const post = (tok: string, body: unknown) =>
  handler(new Request('https://stub.invalid/functions/v1/admin-api?action=place_order', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + tok, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }))
const orderBody = (key: unknown) => ({ items: [{ id: 'prod-1', qty: 2 }], addressLine: 'تهران، خیابان ولیعصر، کوچه بهار، پلاک ۱۲', idempotencyKey: key })

Deno.test('۱) درخواست اول با کلید معتبر → سفارش ثبت می‌شود و موجودی کم می‌شود', async () => {
  RESET()
  const res = await post('tok-user1', orderBody('idem-test-0001-aaaa-bbbb-cccc-dddddddddddd'))
  assertEquals(res.status, 200)
  const data = await res.json()
  assertEquals(data.ok, true)
  assertEquals(stubState.orders.length, 1)
  assertEquals(stubState.stock.get('prod-1'), 8)
})

Deno.test('۲) درخواست تکراری با همان کلید و همان کاربر → dedup، بدون کسر دوبارهٔ موجودی، بدون سفارش دوم', async () => {
  RESET()
  const body = orderBody('idem-test-0002-aaaa-bbbb-cccc-dddddddddddd')
  const r1 = await post('tok-user1', body)
  assertEquals(r1.status, 200)
  const decAfterFirst = stubState.decrementCalls
  const r2 = await post('tok-user1', body)
  const d2 = await r2.json()
  assertEquals(r2.status, 200)
  assertEquals(d2.deduplicated, true)
  assertEquals(stubState.decrementCalls, decAfterFirst)
  assertEquals(stubState.insertCalls, 1)
  assertEquals(stubState.orders.length, 1)
})

Deno.test('۳) همان کلید برای کاربر دیگر → سفارش مجزا برای همان کاربر (بدون دسترسی متقاطع و بدون نشت داده)', async () => {
  RESET()
  const key = 'idem-test-0003-aaaa-bbbb-cccc-dddddddddddd'
  const r1 = await post('tok-user1', orderBody(key))
  const first = (await r1.json()).order
  const r2 = await post('tok-user2', orderBody(key))
  const d2 = await r2.json()
  assertEquals(r2.status, 200)
  assertEquals(d2.deduplicated !== true, true) // dedup user دیگر نیست
  assertEquals(d2.order.id !== first.id, true)
  assertEquals(stubState.orders.length, 2)
})

Deno.test('۴) بدون کلید → ۴۰۰، بدون ثبت و بدون کسر موجودی', async () => {
  RESET()
  const res = await post('tok-user1', { items: [{ id: 'prod-1', qty: 1 }], addressLine: 'تهران، خیابان ولیعصر، پلاک ۱۲' })
  assertEquals(res.status, 400)
  assertEquals(stubState.orders.length, 0)
  assertEquals(stubState.decrementCalls, 0)
})

Deno.test('۵) کلید خالی و کلید نامعتبر → ۴۰۰', async () => {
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

Deno.test('۷) خطای دیتابیس در استعلام اولیه (fail-closed) → ۵۰۰؛ موجودی کم نمی‌شود، سفارشی درج نمی‌شود', async () => {
  RESET()
  stubState.failOrdersQuery = true
  const res = await post('tok-user1', orderBody('idem-test-0007-aaaa-bbbb-cccc-dddddddddddd'))
  assertEquals(res.status, 500)
  assertEquals(stubState.decrementCalls, 0)
  assertEquals(stubState.insertCalls, 0)
  assertEquals(stubState.stock.get('prod-1'), 10)
})

Deno.test('۸) خطای دیتابیس هنگام درج سفارش → ۵۰۰؛ موجودی به‌طور کامل جبران می‌شود؛ سفارش موفق گزارش نمی‌شود', async () => {
  RESET()
  stubState.insertMode = 'error'
  const res = await post('tok-user1', orderBody('idem-test-0008-aaaa-bbbb-cccc-dddddddddddd'))
  assertEquals(res.status, 500)
  assertEquals(stubState.decrementCalls, stubState.incrementCalls) // هر کاهش دقیقاً یک‌بار برگردانده شد
  assertEquals(stubState.stock.get('prod-1'), 10)
  assertEquals(stubState.orders.length, 0)
})

Deno.test('۹) تضاد یکتایی هنگام درج (رقیب commit کرده) → همان سفارش قبلیِ همین کاربر برگردانده می‌شود؛ موجودی ما جبران می‌شود', async () => {
  RESET()
  stubState.insertMode = 'unique_violation'
  const res = await post('tok-user1', orderBody('idem-test-0009-aaaa-bbbb-cccc-dddddddddddd'))
  const data = await res.json()
  assertEquals(res.status, 200)
  assertEquals(data.deduplicated, true)
  assertEquals(data.order.id, 'o-competing')
  assertEquals(stubState.incrementCalls, stubState.decrementCalls) // جبران کامل
  assertEquals(stubState.orders.length, 1) // فقط سفارش رقیب — سفارش دومی ساخته نشد
})

Deno.test('۱۰) دو درخواست با کلیدهای متفاوت → دو سفارش مستقل', async () => {
  RESET()
  const r1 = await post('tok-user1', orderBody('idem-test-0010-aaaa-bbbb-cccc-ddddddddddda'))
  const r2 = await post('tok-user1', orderBody('idem-test-0010-aaaa-bbbb-cccc-dddddddddddb'))
  assertEquals(r1.status, 200)
  assertEquals(r2.status, 200)
  assertEquals(stubState.orders.length, 2)
})

Deno.test('۱۱) توکن نامعتبر → ۴۰۱؛ هیچ سفارشی ثبت نمی‌شود', async () => {
  RESET()
  const res = await post('tok-forged', orderBody('idem-test-0011-aaaa-bbbb-cccc-dddddddddddd'))
  assertEquals(res.status, 401)
  assertEquals(stubState.orders.length, 0)
})

// هم‌زمانیِ دو درخواست با کلید جدید یکسان: بدون قید یکتای دیتابیس قابل تضمین نیست.
// تست عمداً نادیده گرفته شده؛ نتیجهٔ آن هرگز سبز گزارش نمی‌شود.
Deno.test({
  name: '۱۲) دو درخواست هم‌زمان با کلید جدید یکسان (RACE) — KNOWN LIMITATION: نیازمند Migration ایندکس یکتا؛ بدون Migration تضمینی وجود ندارد',
  ignore: true,
  fn: async () => {
    RESET()
    const body = orderBody('idem-race-0012-aaaa-bbbb-cccc-dddddddddddd')
    const [r1, r2] = await Promise.all([post('tok-user1', body), post('tok-user1', body)])
    assertEquals([r1.status, r2.status], [200, 200])
    assertEquals(stubState.orders.length, 1) // بدون Migration ضمانتی نیست → این assert ممکن است fail شود
  },
})

function assertEquals<T>(actual: T, expected: T, msg?: string) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error((msg ? msg + ' — ' : '') + `actual=${JSON.stringify(actual)} expected=${JSON.stringify(expected)}`)
  }
}
