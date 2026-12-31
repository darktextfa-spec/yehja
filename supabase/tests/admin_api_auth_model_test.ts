// G18 — آزمون مدل احراز هویت admin-api: کاربر ایمیلی (بدون شماره) + کاربر تلفنی — fail-closed.
// بدون دیتابیس، بدون شبکهٔ واقعی، بدون secret. اجرا:
//   deno test --allow-env --allow-net supabase/tests/admin_api_auth_model_test.ts
// این فایل عمداً stub مستقل خودش را دارد و بعد از هر تست، fetch قبلی را برمی‌گرداند.

import { assert, assertEquals, assertStringIncludes } from 'jsr:@std/assert'

const jsonRes = (body: unknown, status = 200) =>
  (status === 204 || status === 205 || status === 304)
    ? new Response(null, { status, headers: { 'content-type': 'application/json' } })
    : new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

const profileRow = (over: Record<string, unknown>) => ({
  id: 'prof-x', auth_user_id: 'auth-x', phone: '09121234567', name: 'تست', first_name: 'تست', last_name: 'مدل',
  email: 'x@example.invalid', role: 'customer', wallet_balance: 0, is_blocked: false,
  province: '', city: '', address: '', postal_code: '', data: {}, ...over,
})

// پروفایل‌های تلفنی (شماره در /auth/v1/user برگردانده می‌شود)
const PHONE_PROFILES: Record<string, { authId: string; row: Record<string, unknown> }> = {
  'tok-p1': { authId: 'auth-p1', row: profileRow({ id: 'prof-p1', auth_user_id: 'auth-p1', phone: '09121234567', name: 'مشتری یک', role: 'customer' }) },
  'tok-owner1': { authId: 'auth-o1', row: profileRow({ id: 'prof-o1', auth_user_id: 'auth-o1', phone: '09120000000', name: 'مالک تست', role: 'owner' }) },
  'tok-owner2': { authId: 'auth-o2', row: profileRow({ id: 'prof-o2', auth_user_id: 'auth-o2', phone: '09128888888', name: 'مالک بدون شماره مجاز', role: 'owner' }) },
  'tok-admin1': { authId: 'auth-a1', row: profileRow({ id: 'prof-a1', auth_user_id: 'auth-a1', phone: '09127777777', name: 'ادمین تست', role: 'admin' }) },
  'tok-seller1': { authId: 'auth-s1', row: profileRow({ id: 'prof-s1', auth_user_id: 'auth-s1', phone: '09126666666', name: 'فروشنده تست', role: 'seller' }) },
  'tok-blocked': { authId: 'auth-b1', row: profileRow({ id: 'prof-b1', auth_user_id: 'auth-b1', phone: '09123334444', name: 'کاربر مسدود', role: 'customer', is_blocked: true }) },
}
// کاربران ایمیلی: /auth/v1/user هیچ phone ندارد و هیچ ردیف yehja_users هم ندارند (باید هم نداشته باشند)
const EMAIL_ONLY: Record<string, string> = { 'tok-email1': 'auth-e1', 'tok-email2': 'auth-e2' }

const stub = {
  calls: [] as { method: string; path: string }[],
  writes: [] as string[],          // هر متد غیر GET
  rpcCalls: [] as string[],        // هر فراخوانی rpc/*
  securityEvents: 0,
  auditLogs: 0,
  auditRows: [] as Array<Record<string, unknown>>,
  serviceRows: [] as Array<Record<string, unknown>>,
  secretValues: {} as Record<string, string>,
}

const resetStub = () => { stub.calls = []; stub.writes = []; stub.rpcCalls = []; stub.securityEvents = 0; stub.auditLogs = 0; stub.auditRows = []; stub.serviceRows = []; stub.secretValues = {} }

const myFetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const url = String(input)
  const method = (init?.method ?? 'GET').toUpperCase()
  const u = new URL(url)
  const path = u.pathname
  const qs = u.searchParams
  const bodyText = init?.body ? String(init.body) : ''
  stub.calls.push({ method, path })
  if (method !== 'GET') stub.writes.push(method + ' ' + path)
  if (path.startsWith('/rest/v1/rpc/')) stub.rpcCalls.push(path)

  // --- auth ---
  if (path === '/auth/v1/user') {
    const auth = (init?.headers as Record<string, string> | undefined)?.Authorization ?? ''
    const tok = auth.replace(/^Bearer\s+/i, '')
    if (PHONE_PROFILES[tok]) {
      const p = PHONE_PROFILES[tok]
      return Promise.resolve(jsonRes({ id: p.authId, phone: '+98' + String(p.row.phone).slice(1) }))
    }
    if (EMAIL_ONLY[tok]) {
      // کاربر ایمیلی Supabase: بدون هیچ کلید phone/phone_confirmed_at
      return Promise.resolve(jsonRes({ id: EMAIL_ONLY[tok], email: tok + '@example.invalid', aud: 'authenticated', role: 'authenticated' }))
    }
    return Promise.resolve(jsonRes({ message: 'invalid token' }, 401))
  }

  // --- rest: پروفایل (findProfile — فقط خواندنی) ---
  if (path === '/rest/v1/yehja_users' && method === 'GET') {
    const a = qs.get('auth_user_id') ?? ''
    const m = a.match(/^eq\.(.+)$/)
    const authId = m ? m[1] : ''
    const rows = Object.values(PHONE_PROFILES).map((p) => p.row).filter((r) => r.auth_user_id === authId)
    return Promise.resolve(jsonRes(rows))
  }
  // AUTO-provision هرگز نباید برای کاربر ایمیلی رخ دهد؛ اگر رخ دهد این‌جا ثبت می‌شود
  if (path === '/rest/v1/yehja_users' && method !== 'GET') {
    return Promise.resolve(jsonRes({ message: 'yehja_users write attempted' }, 500))
  }

  if (path === '/rest/v1/yehja_user_permissions' && method === 'GET') {
    return Promise.resolve(jsonRes([])) // هیچ سند دسترسی دستی در تست نیست ⇒ DEFAULT_PERMS نقش
  }
  if (path === '/rest/v1/yehja_user_permissions') return Promise.resolve(jsonRes([]))

  if (path === '/rest/v1/yehja_tickets' && method === 'GET') return Promise.resolve(jsonRes([]))
  if (path === '/rest/v1/yehja_abandoned_carts' && method === 'GET') return Promise.resolve(jsonRes([]))
  if (path === '/rest/v1/yehja_orders' && method === 'GET') return Promise.resolve(jsonRes([]))
  if (path === '/rest/v1/yehja_products' && method === 'GET') return Promise.resolve(jsonRes([]))
  if (path === '/rest/v1/yehja_settings' && method === 'GET') return Promise.resolve(jsonRes([{ data: {} }]))
  if (path === '/rest/v1/yehja_secrets' && method === 'GET') {
    const k = qs.get('key') ?? ''
    const m = k.match(/^eq\.(.+)$/)
    const all = Object.entries(stub.secretValues).map(([key, value]) => ({ key, value }))
    return Promise.resolve(jsonRes(m ? all.filter((r) => r.key === m[1]) : all))
  }
  if (path === '/rest/v1/yehja_security_events') { stub.securityEvents++; return Promise.resolve(jsonRes([{ id: 'sec-stub' }], 201)) }
  if (path === '/rest/v1/yehja_audit_logs') {
    stub.auditLogs++
    try { stub.auditRows.push(JSON.parse(bodyText || '{}') as Record<string, unknown>) } catch { /* ignore */ }
    return Promise.resolve(jsonRes([{ id: 'aud-stub' }], 201))
  }
  if (path === '/rest/v1/yehja_service_configs') {
    if (method === 'GET') return Promise.resolve(jsonRes(stub.serviceRows.map((r) => ({ ...r }))))
    if (method === 'POST') {
      let row: Record<string, unknown> = {}
      try { row = JSON.parse(bodyText || '{}') as Record<string, unknown> } catch { row = {} }
      const idx = stub.serviceRows.findIndex((r) => r.provider_id === row.provider_id)
      if (idx >= 0) stub.serviceRows[idx] = { ...stub.serviceRows[idx], ...row }
      else stub.serviceRows.push({ ...row })
      const saved = stub.serviceRows[idx >= 0 ? idx : stub.serviceRows.length - 1]
      return Promise.resolve(jsonRes([{ ...saved }], 201))
    }
    return Promise.resolve(jsonRes({ message: 'method not allowed' }, 405))
  }
  if (path === '/rest/v1/yehja_email_logs') return Promise.resolve(jsonRes(null, 201))
  if (path === '/rest/v1/yehja_sms_logs') return Promise.resolve(jsonRes(null, 201))

  return Promise.resolve(jsonRes({ message: 'stub: unhandled ' + method + ' ' + path }, 500))
}

const ORIGINAL_FETCH = globalThis.fetch
const call = async (action: string, opts: { method?: string; tok?: string | null; body?: unknown } = {}) => {
  const method = opts.method ?? 'GET'
  const headers: Record<string, string> = {}
  if (opts.tok) headers['Authorization'] = 'Bearer ' + opts.tok
  if (opts.body !== undefined) headers['content-type'] = 'application/json'
  globalThis.fetch = myFetch
  try {
    const res = await handler(new Request('https://stub.invalid/functions/v1/admin-api?action=' + action, {
      method, headers, body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    }))
    const text = await res.text()
    let json: unknown = null
    try { json = JSON.parse(text) } catch { /* body غیر JSON */ }
    return { status: res.status, json: json as Record<string, unknown> | null }
  } finally {
    globalThis.fetch = ORIGINAL_FETCH
  }
}

// خاموش‌کردن کش secret و پیکربندی stub — قبل از import تابع
Deno.env.set('YEHJA_DISABLE_SECRET_CACHE', '1')
Deno.env.set('SUPABASE_URL', 'https://stub.invalid')
Deno.env.set('SUPABASE_ANON_KEY', 'stub-anon')
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'stub-service')
Deno.env.set('OWNER_PHONE', '09120000000') // فقط برای allow-list تست؛ نه مقدار واقعی

const { handler } = await import('../functions/admin-api/index.ts')

Deno.test('۰) بدون توکن → ۴۰۱ UNAUTHORIZED (نه ۴۰۳)', async () => {
  resetStub()
  const r = await call('profile_get', { tok: null })
  assertEquals(r.status, 401)
  assertEquals((r.json as Record<string, unknown>)?.code, 'UNAUTHORIZED')
  assertEquals(stub.writes, [])
})

Deno.test('۱) توکن نامعتبر → ۴۰۱ UNAUTHORIZED', async () => {
  resetStub()
  const r = await call('profile_get', { tok: 'tok-nope' })
  assertEquals(r.status, 401)
  assertEquals((r.json as Record<string, unknown>)?.code, 'UNAUTHORIZED')
  assertEquals(stub.writes, [])
})

Deno.test('۲) کاربر ایمیلی روی endpoint امن احرازشده (profile_get) → ۲۰۰ با نمای خالی؛ بدون ساخت پروفایل', async () => {
  resetStub()
  const r = await call('profile_get', { tok: 'tok-email1' })
  assertEquals(r.status, 200)
  assertEquals((r.json as Record<string, unknown>)?.profile, null)
  assertEquals((r.json as Record<string, unknown>)?.phoneVerified, false)
  assertEquals(stub.writes, [])   // هیچ POST/INSERT به yehja_users یا جداول دیگر
  assertEquals(stub.rpcCalls, [])
})

Deno.test('۳) کاربر ایمیلی روی همهٔ endpointهای نیازمند شماره → ۴۰۳ با code=PHONE_REQUIRED', async () => {
  resetStub()
  const phoneRequired: Array<[string, string, unknown?]> = [
    ['place_order', 'POST', { items: [{ id: 'prod-1', qty: 1 }], addressLine: 'تهران، ولیعصر، کوچه بهار، پلاک ۱', idempotencyKey: 'idem-email-0001-aaaa-bbbb-cccc' }],
    ['coupon_check', 'POST', { code: 'ANYCODE1', subtotal: 100000 }],
    ['tickets_my', 'GET'],
    ['my_orders', 'GET'],
    ['profile_update', 'POST', { first_name: 'تست' }],
    ['profile_sync_phone', 'POST', {}],
    ['cart_sync', 'POST', { items: [{ id: 'prod-1', qty: 1 }] }],
    ['cart_clear', 'POST', {}],
    ['cart_my', 'GET'],
    ['ticket_create', 'POST', { subject: 'س', body: 'متن' }],
    ['ticket_reply', 'POST', { id: 't-1', body: 'پاسخ' }],
    ['ticket_close', 'POST', { id: 't-1' }],
    ['review_submit', 'POST', { productId: 'prod-1', rating: 5, title: 'خوب', body: 'توضیح' }],
    ['review_photo_upload', 'POST', { dataUrl: 'data:image/png;base64,iVBORw0KGgo=' }],
    ['email_welcome', 'POST', {}],
    ['email_order_received', 'POST', { id: 'o-1' }],
  ]
  for (const [action, method, body] of phoneRequired) {
    const r = await call(action, { tok: 'tok-email1', method, body })
    assertEquals(r.status, 403, action + ' باید ۴۰۳ باشد')
    assertEquals((r.json as Record<string, unknown>)?.code, 'PHONE_REQUIRED', action)
  }
  // هیچ نوشته/RPC ای نباید رخ داده باشد
  assertEquals(stub.writes, [])
  assertEquals(stub.rpcCalls, [])
  assertEquals(stub.securityEvents, 0)
})

Deno.test('۴) مشتری تلفنی معمولی روی secrets_list → ۴۰۳ (نقش کافی نیست) با code=FORBIDDEN_ROLE', async () => {
  resetStub()
  const r = await call('secrets_list', { tok: 'tok-p1' })
  assertEquals(r.status, 403)
  assertEquals((r.json as Record<string, unknown>)?.code, 'FORBIDDEN_ROLE')
  assertEquals(stub.writes, [])
})

Deno.test('۵) secrets_list: کاربر ایمیلی → ۴۰۳ FORBIDDEN_ROLE؛ ادمین → ۴۰۳ (فقط مالک)؛ مالکِ خارج از allow-list → ۴۰۳ و ثبت security event؛ مالکِ مجاز → ۲۰۰ بدون مقدار حساس', async () => {
  resetStub()
  resetStub()
  const email = await call('secrets_list', { tok: 'tok-email1' })
  assertEquals(email.status, 403)
  assertEquals((email.json as Record<string, unknown>)?.code, 'FORBIDDEN_ROLE')

  resetStub()
  const admin = await call('secrets_list', { tok: 'tok-admin1' })
  assertEquals(admin.status, 403)

  resetStub()
  const outsider = await call('secrets_list', { tok: 'tok-owner2' })
  assertEquals(outsider.status, 403)
  assert(stub.securityEvents >= 1, 'owner mismatch باید در security_events ثبت شود')

  resetStub()
  const owner = await call('secrets_list', { tok: 'tok-owner1' })
  assertEquals(owner.status, 200)
  const list = ((owner.json as Record<string, unknown>)?.secrets ?? []) as Array<Record<string, unknown>>
  assert(Array.isArray(list) && list.length > 0)
  for (const item of list) {
    if (item.sensitive === true) assertEquals('value' in item, false, 'مقدار حساس هرگز نباید برگردد: ' + String(item.key))
  }
  assertEquals(stub.writes, []) // secrets_list فقط خواندنی است
})

Deno.test('۶) کاربر ایمیلی هرگز امتیاز owner/admin/seller نمی‌گیرد: stats / team_list / assistant_plan / conversion_funnel / team_set_role همگی ۴۰۳ FORBIDDEN_ROLE', async () => {
  resetStub()
  const cases: Array<[string, string, unknown?]> = [
    ['stats', 'GET'],
    ['orders', 'GET'],
    ['products', 'GET'],
    ['settings_get', 'GET'],
    ['team_list', 'GET'],
    ['team_set_role', 'POST', { phone: '09121111111', role: 'admin' }],
    ['email_broadcast', 'POST', { subject: 's', body: 'b' }],
    ['coupons_list', 'GET'],
    ['categories_list', 'GET'],
    ['audit_logs_list', 'GET'],
    ['conversion_funnel', 'GET'],
    ['assistant_plan', 'POST', { message: 'سلام' }],
    ['tickets_list', 'GET'],
    ['ticket_admin_reply', 'POST', { id: 't-1', body: 'x' }],
  ]
  for (const [action, method, body] of cases) {
    const r = await call(action, { tok: 'tok-email1', method, body })
    assertEquals(r.status, 403, action + ' باید ۴۰۳ باشد')
    assertEquals((r.json as Record<string, unknown>)?.code, 'FORBIDDEN_ROLE', action)
  }
  assertEquals(stub.writes, [])
  assertEquals(stub.rpcCalls, [])
})

Deno.test('۷) اکشن ناشناخته با JWT معتبر (ایمیلی و تلفنی و مالک) → ۴۰۴', async () => {
  resetStub()
  for (const tok of ['tok-email1', 'tok-p1', 'tok-owner1', 'tok-admin1']) {
    const r = await call('definitely_not_a_real_action', { tok, method: 'POST', body: {} })
    assertEquals(r.status, 404, tok)
    assertEquals((r.json as Record<string, unknown>)?.error, 'unknown action')
  }
  // seller: رفتار موجود حفظ شده — اکشن ناشناخته عمداً ۴۰۳ (allowlist فقط self-service)
  const sellerUnknown = await call('definitely_not_a_real_action', { tok: 'tok-seller1', method: 'POST', body: {} })
  assertEquals(sellerUnknown.status, 403)
  assertEquals(stub.writes, [])
})

Deno.test('۸) رفتار مشتری تلفنیِ موجود دست‌نخورده: profile_get ۲۰۰، tickets_my ۲۰۰، کاربر مسدود ۴۰۳ FORBIDDEN', async () => {
  resetStub()
  const pg = await call('profile_get', { tok: 'tok-p1' })
  assertEquals(pg.status, 200)
  assertEquals((pg.json as Record<string, unknown>)?.profile
    ? ((pg.json as { profile: { id: string } }).profile.id)
    : 'missing', 'prof-p1')

  const tm = await call('tickets_my', { tok: 'tok-p1' })
  assertEquals(tm.status, 200)
  assertEquals((tm.json as Record<string, unknown>)?.tickets, [])

  const blockedGet = await call('profile_get', { tok: 'tok-blocked' })
  assertEquals(blockedGet.status, 403)
  assertEquals((blockedGet.json as Record<string, unknown>)?.code, 'FORBIDDEN')

  const blockedOrder = await call('place_order', {
    tok: 'tok-blocked', method: 'POST',
    body: { items: [{ id: 'prod-1', qty: 1 }], addressLine: 'تهران، ولیعصر، کوچه بهار، پلاک ۱۲', idempotencyKey: 'idem-blocked-0001-aaaa-bbbb-cccc' },
  })
  assertEquals(blockedOrder.status, 403)
  assertEquals((blockedOrder.json as Record<string, unknown>)?.code, 'FORBIDDEN')
  assertEquals(stub.rpcCalls, [])
})

Deno.test('۹) نقش‌های تلفنی موجود دست‌نخورده: ادمین stats ۲۰۰، فروشنده stats ۴۰۳ ولی tickets_my ۲۰۰، مالک stats ۲۰۰', async () => {
  resetStub()
  const adminStats = await call('stats', { tok: 'tok-admin1' })
  assertEquals(adminStats.status, 200)
  assertEquals((adminStats.json as Record<string, unknown>)?.orders, 0)

  const sellerStats = await call('stats', { tok: 'tok-seller1' })
  assertEquals(sellerStats.status, 403)

  const sellerSelf = await call('tickets_my', { tok: 'tok-seller1' })
  assertEquals(sellerSelf.status, 200)

  const ownerStats = await call('stats', { tok: 'tok-owner1' })
  assertEquals(ownerStats.status, 200)
})

Deno.test('۱۰) هیچ کاربر/پروفایل/سفارش/تیکت/کوپنی در کل این مجموعه ساخته نمی‌شود (writes و rpcCalls خالی)', async () => {
  resetStub()
  // مجموعه‌ای از درخواست‌های بی‌خطر روی هر دو نوع کاربر؛ سپس شمارش کامل اثرها
  await call('profile_get', { tok: 'tok-email1' })
  await call('profile_get', { tok: 'tok-p1' })
  await call('tickets_my', { tok: 'tok-email1' })
  await call('my_orders', { tok: 'tok-email1' })
  await call('place_order', { tok: 'tok-email1', method: 'POST', body: { items: [{ id: 'prod-1', qty: 1 }], addressLine: 'تهران، ولیعصر، کوچه بهار، پلاک ۱۲', idempotencyKey: 'idem-nocreate-0001-aaaa-bbbb' } })
  await call('ticket_create', { tok: 'tok-email1', method: 'POST', body: { subject: 'x', body: 'y' } })
  assertEquals(stub.writes, [])
  assertEquals(stub.rpcCalls, [])
  // فقط auth و findProfile خوانده شده‌اند
  const userWrites = stub.calls.filter((c) => c.path === '/rest/v1/yehja_users' && c.method !== 'GET')
  assertEquals(userWrites, [])
})

Deno.test('۱۱) health عمومی بدون JWT همچنان باز است', async () => {
  resetStub()
  const r = await call('health', { tok: null })
  assertEquals(r.status, 200)
  assertEquals((r.json as Record<string, unknown>)?.ok, true)
})

Deno.test('۱۲) RC ماتریس دسترسی: مشتری تلفنی روی اکشن‌های مدیریتی FORBIDDEN_ROLE؛ اکشن‌های محرمانه فقط مالک؛ اکشن ناشناخته ۴۰۴', async () => {
  resetStub()
  // مشتری تلفنیِ غیر Staff: همهٔ اکشن‌های مدیریتی ۴۰۳ FORBIDDEN_ROLE (بدون هیچ نوشته/RPC)
  const mgmt: Array<[string, string, unknown?]> = [
    ['stats', 'GET'],
    ['orders', 'GET'],
    ['products', 'GET'],
    ['settings_get', 'GET'],
    ['team_list', 'GET'],
    ['team_set_role', 'POST', { phone: '09121111111', role: 'admin' }],
    ['email_broadcast', 'POST', { subject: 's', body: 'b' }],
    ['coupons_list', 'GET'],
    ['categories_list', 'GET'],
    ['audit_logs_list', 'GET'],
    ['conversion_funnel', 'GET'],
    ['assistant_plan', 'POST', { message: 'سلام' }],
    ['tickets_list', 'GET'],
    ['ticket_admin_reply', 'POST', { id: 't-1', body: 'x' }],
  ]
  for (const [action, method, body] of mgmt) {
    const r = await call(action, { tok: 'tok-p1', method, body })
    assertEquals(r.status, 403, action + ' باید ۴۰۳ باشد')
    assertEquals((r.json as Record<string, unknown>)?.code, 'FORBIDDEN_ROLE', action)
  }
  // اکشن‌های محرمانه (secrets) فقط مالکِ مجاز: ادمین و مشتری و کاربر ایمیلی همگی ۴۰۳
  const adminSecret = await call('secrets_update', { tok: 'tok-admin1', method: 'POST', body: { key: 'x', value: 'y' } })
  assertEquals(adminSecret.status, 403)
  const adminSecretClear = await call('secrets_clear', { tok: 'tok-admin1', method: 'POST', body: { key: 'x' } })
  assertEquals(adminSecretClear.status, 403)
  const custSecret = await call('secrets_update', { tok: 'tok-p1', method: 'POST', body: { key: 'x', value: 'y' } })
  assertEquals(custSecret.status, 403)
  assertEquals((custSecret.json as Record<string, unknown>)?.code, 'FORBIDDEN_ROLE')
  const emailSecret = await call('secrets_clear', { tok: 'tok-email1', method: 'POST', body: { key: 'x' } })
  assertEquals(emailSecret.status, 403)
  assertEquals((emailSecret.json as Record<string, unknown>)?.code, 'FORBIDDEN_ROLE')
  // اکشن ناشناخته با JWT معتبر (مشتری تلفنی و کاربر ایمیلی) → ۴۰۴
  for (const tok of ['tok-p1', 'tok-email1']) {
    const r = await call('definitely_not_a_real_action', { tok, method: 'POST', body: {} })
    assertEquals(r.status, 404, tok)
    assertEquals((r.json as Record<string, unknown>)?.error, 'unknown action')
  }
  // کاربر ایمیلی دوم هم profile_get خالی می‌گیرد (بدون ساخت پروفایل)
  const pg = await call('profile_get', { tok: 'tok-email2' })
  assertEquals(pg.status, 200)
  assertEquals((pg.json as Record<string, unknown>)?.profile, null)
  assertEquals((pg.json as Record<string, unknown>)?.phoneVerified, false)
  // هیچ نوشته یا RPCی در کل این ماتریس رخ نداده است
  assertEquals(stub.writes, [])
  assertEquals(stub.rpcCalls, [])
})

// ── Phase 1: مدیریت خدمات مالک (services_list / service_patch / service_verify) ──
const svcList = (r: { json: Record<string, unknown> | null }) => ((r.json as Record<string, unknown>)?.services ?? []) as Array<Record<string, unknown>>
const svcOne = (r: { json: Record<string, unknown> | null }) => ((r.json as Record<string, unknown>)?.service ?? {}) as Record<string, unknown>

Deno.test('۱۳) Phase 1 services_list: فقط مالک مجاز؛ ادمین/مشتری/ایمیلی رد می‌شوند و هیچ مقداری از secret برنمی‌گردد', async () => {
  resetStub()
  stub.secretValues = { ZIBAL_MERCHANT: 'TESTONLY-zibal-merchant-value', RESEND_API_KEY: 'TESTONLY-resend-key-value' }
  const owner = await call('services_list', { tok: 'tok-owner1' })
  assertEquals(owner.status, 200)
  const list = svcList(owner)
  assertEquals(list.length, 10)
  const zibal = list.find((x) => x.providerId === 'zibal') as Record<string, unknown>
  assertEquals(zibal.configured, true)
  assertEquals((zibal.secretsPresent as Record<string, unknown>).ZIBAL_MERCHANT, true)
  assertEquals((zibal.secretsPresent as Record<string, unknown>).ZIBAL_CALLBACK_URL, false)
  for (const item of list) {
    assertEquals(item.customerAvailable, false, String(item.providerId))
    assertEquals(item.verificationStatus, 'unverified', String(item.providerId))
    for (const v of Object.values((item.secretsPresent ?? {}) as Record<string, unknown>)) assertEquals(typeof v, 'boolean')
  }
  const raw = JSON.stringify(owner.json)
  assert(!raw.includes('TESTONLY-zibal-merchant-value'), 'مقدار secret نباید در پاسخ باشد')
  assert(!raw.includes('TESTONLY-resend-key-value'), 'مقدار secret نباید در پاسخ باشد')
  assertEquals(stub.writes, []) // services_list فقط خواندنی است

  resetStub()
  const admin = await call('services_list', { tok: 'tok-admin1' })
  assertEquals(admin.status, 403)

  resetStub()
  const cust = await call('services_list', { tok: 'tok-p1' })
  assertEquals(cust.status, 403)

  resetStub()
  const email = await call('services_list', { tok: 'tok-email1' })
  assertEquals(email.status, 403)
  assertEquals((email.json as Record<string, unknown>)?.code, 'FORBIDDEN_ROLE')

  resetStub()
  const seller = await call('services_list', { tok: 'tok-seller1' })
  assertEquals(seller.status, 403)
  assertEquals(stub.writes, [])
})

Deno.test('۱۴) Phase 1 service_patch: مالک ذخیره و persistence؛ تغییر محیط تأیید را باطل می‌کند؛ غیرفعال‌شدن verified را پایین می‌آورد؛ audit ثبت می‌شود', async () => {
  resetStub()
  stub.secretValues = { ZIBAL_MERCHANT: 'TESTONLY-zibal-merchant-value' }

  const p1 = await call('service_patch', { tok: 'tok-owner1', method: 'POST', body: { providerId: 'zibal', mode: 'sandbox', enabled: true, commercialStatus: 'pending', configData: { endpoint: 'https://sandbox.example.invalid/pay', apiKey: 'must-be-dropped' } } })
  assertEquals(p1.status, 200)
  const s1 = svcOne(p1)
  assertEquals(s1.mode, 'sandbox')
  assertEquals(s1.enabled, true)
  assertEquals(s1.commercialStatus, 'pending')
  assertEquals(s1.configured, true)
  assertEquals(s1.verificationStatus, 'config_checked') // server-derived: حاضر بودن کلید + فعال؛ اتصال واقعی نیست
  assertEquals(s1.customerAvailable, false)
  assertEquals((s1.configData as Record<string, unknown>).endpoint, 'https://sandbox.example.invalid/pay')
  assertEquals('apiKey' in (s1.configData as Record<string, unknown>), false) // فیلد غیرمجاز حذف می‌شود
  assertEquals(stub.serviceRows.length, 1)
  assertEquals(stub.serviceRows[0].provider_id, 'zibal')
  assert(stub.auditRows.some((r) => r.action === 'service_patch' && r.target === 'zibal'), 'service_patch باید در audit ثبت شود')

  // تغییر sandbox → live: تأیید قبلی باید باطل شود (فقط config_checked تازه برای live، هرگز live_verified)
  const p2 = await call('service_patch', { tok: 'tok-owner1', method: 'POST', body: { providerId: 'zibal', mode: 'live' } })
  assertEquals(p2.status, 200)
  const s2 = svcOne(p2)
  assertEquals(s2.mode, 'live')
  assertEquals(s2.verificationStatus, 'config_checked')
  assertEquals(s2.verificationMode, null)
  assertEquals(s2.lastErrorSummary, 'mode_changed_requires_reverification')
  assertEquals(s2.customerAvailable, false) // حتی در live با commercial=pending در دسترس مشتری نیست

  // فعال تجاری شدن به‌تنهایی کافی نیست: بدون live_verified هنوز customerAvailable=false
  const p3 = await call('service_patch', { tok: 'tok-owner1', method: 'POST', body: { providerId: 'zibal', commercialStatus: 'active' } })
  assertEquals(svcOne(p3).customerAvailable, false)

  // غیرفعال کردن: وضعیت verified به config_checked/unverified برمی‌گردد و در دسترس نیست
  const p4 = await call('service_patch', { tok: 'tok-owner1', method: 'POST', body: { providerId: 'zibal', enabled: false } })
  const s4 = svcOne(p4)
  assertEquals(s4.enabled, false)
  assertEquals(s4.verificationStatus, 'unverified')
  assertEquals(s4.customerAvailable, false)

  // persistence: خواندن مجدد همان مقادیر ذخیره‌شده را نشان می‌دهد
  const list = await call('services_list', { tok: 'tok-owner1' })
  const zibal = svcList(list).find((x) => x.providerId === 'zibal') as Record<string, unknown>
  assertEquals(zibal.mode, 'live')
  assertEquals(zibal.enabled, false)
  assertEquals(zibal.commercialStatus, 'active')

  // ورودی نامعتبر رد می‌شود و چیزی نوشته نمی‌شود
  const before = stub.serviceRows.length
  const badMode = await call('service_patch', { tok: 'tok-owner1', method: 'POST', body: { providerId: 'zibal', mode: 'prod' } })
  assertEquals(badMode.status, 400)
  const badProvider = await call('service_patch', { tok: 'tok-owner1', method: 'POST', body: { providerId: 'unknown_x', enabled: true } })
  assertEquals(badProvider.status, 400)
  assertEquals(stub.serviceRows.length, before)

  // غیرمالک نمی‌تواند patch کند و ردیف دست‌نخورده می‌ماند
  const denied = await call('service_patch', { tok: 'tok-admin1', method: 'POST', body: { providerId: 'zibal', enabled: true } })
  assertEquals(denied.status, 403)
  assertEquals(stub.serviceRows.find((r) => r.provider_id === 'zibal')?.enabled, false)
})

Deno.test('۱۵) Phase 1 service_verify: ناهمخوانی محیط ۴۰۹؛ هرگز verified واقعی اعلام نمی‌شود؛ کلید ناقص ⇒ failed؛ audit ثبت می‌شود', async () => {
  resetStub()
  // بدون secret: فعال کردن زرین‌پال config_checked نمی‌شود
  const p0 = await call('service_patch', { tok: 'tok-owner1', method: 'POST', body: { providerId: 'zarinpal', enabled: true } })
  assertEquals(svcOne(p0).configured, false)
  assertEquals(svcOne(p0).verificationStatus, 'unverified')

  // محیط ذخیره sandbox است؛ درخواست live ⇒ ۴۰۹ MODE_MISMATCH و هیچ تغییری در وضعیت تأیید
  const mismatch = await call('service_verify', { tok: 'tok-owner1', method: 'POST', body: { providerId: 'zarinpal', expectedMode: 'live' } })
  assertEquals(mismatch.status, 409)
  assertEquals((mismatch.json as Record<string, unknown>)?.code, 'MODE_MISMATCH')

  // بررسی با کلید ناقص ⇒ failed و verified=false (هرگز sandbox_verified/live_verified)
  const v1 = await call('service_verify', { tok: 'tok-owner1', method: 'POST', body: { providerId: 'zarinpal', expectedMode: 'sandbox' } })
  assertEquals(v1.status, 200)
  assertEquals((v1.json as Record<string, unknown>)?.verified, false)
  const sv1 = svcOne(v1)
  assertEquals(sv1.verificationStatus, 'failed')
  assertEquals(sv1.lastVerificationResult, 'config_incomplete')
  assertEquals(sv1.customerAvailable, false)
  assert(stub.auditRows.some((r) => r.action === 'service_verify' && r.target === 'zarinpal'), 'service_verify باید در audit ثبت شود')

  // کلید موجود و سرویس فعال ⇒ فقط config_checked؛ هنوز هیچ تأیید عملیاتی‌ای ادعا نمی‌شود
  stub.secretValues = { ZARINPAL_MERCHANT_ID: 'TESTONLY-zarinpal-merchant-value' }
  const p1 = await call('service_patch', { tok: 'tok-owner1', method: 'POST', body: { providerId: 'zarinpal', enabled: true } })
  assertEquals(svcOne(p1).verificationStatus, 'config_checked')
  const v2 = await call('service_verify', { tok: 'tok-owner1', method: 'POST', body: { providerId: 'zarinpal', expectedMode: 'sandbox' } })
  assertEquals((v2.json as Record<string, unknown>)?.verified, false)
  const sv2 = svcOne(v2)
  assertEquals(sv2.verificationStatus, 'config_checked')
  assertEquals(sv2.lastVerificationResult, 'config_checked_only_no_provider_call')
  assertEquals(sv2.customerAvailable, false)
  assert(!JSON.stringify(v2.json).includes('TESTONLY-zarinpal-merchant-value'))

  // ارائه‌دهندهٔ ناشناخته و حالت نامعتبر ⇒ ۴۰۰؛ غیرمالک ⇒ ۴۰۳
  const bad = await call('service_verify', { tok: 'tok-owner1', method: 'POST', body: { providerId: 'nope', expectedMode: 'sandbox' } })
  assertEquals(bad.status, 400)
  const badMode = await call('service_verify', { tok: 'tok-owner1', method: 'POST', body: { providerId: 'zarinpal', expectedMode: 'prod' } })
  assertEquals(badMode.status, 400)
  const denied = await call('service_verify', { tok: 'tok-admin1', method: 'POST', body: { providerId: 'zarinpal', expectedMode: 'sandbox' } })
  assertEquals(denied.status, 403)
  const deniedCust = await call('service_verify', { tok: 'tok-p1', method: 'POST', body: { providerId: 'zarinpal', expectedMode: 'sandbox' } })
  assertEquals(deniedCust.status, 403)
})

Deno.test('۱۶) Phase 1: هیچ مقدار secret در هیچ پاسخ خدماتی برنمی‌گردد (list/patch/verify) و secretsPresent فقط boolean است', async () => {
  resetStub()
  const marker = 'TESTONLY-marker-secret-12345'
  stub.secretValues = {
    ZIBAL_MERCHANT: marker, SNAPPAY_CLIENT_ID: marker, SNAPPAY_CLIENT_SECRET: marker,
    SNAPPAY_USERNAME: marker, SNAPPAY_PASSWORD: marker,
    DIGIPAY_CLIENT_ID: marker, DIGIPAY_CLIENT_SECRET: marker, DIGIPAY_USERNAME: marker, DIGIPAY_PASSWORD: marker,
    TOROBPAY_API_KEY: marker, TOROBPAY_CLIENT_ID: marker, TOROBPAY_CLIENT_SECRET: marker, TOROBPAY_USERNAME: marker, TOROBPAY_PASSWORD: marker,
    KAVENEGAR_API_KEY: marker, KAVENEGAR_TEMPLATE: 'yehja-otp', RESEND_API_KEY: marker,
  }
  const responses: Array<Record<string, unknown> | null> = []
  responses.push((await call('services_list', { tok: 'tok-owner1' })).json)
  responses.push((await call('service_patch', { tok: 'tok-owner1', method: 'POST', body: { providerId: 'snappay', enabled: true, configData: { endpoint: 'https://x.invalid' } } })).json)
  responses.push((await call('service_verify', { tok: 'tok-owner1', method: 'POST', body: { providerId: 'snappay', expectedMode: 'sandbox' } })).json)
  for (const r of responses) {
    const raw = JSON.stringify(r)
    assert(!raw.includes(marker), 'مقدار secret هرگز نباید در پاسخ خدمات باشد')
  }
  const list = svcList({ json: responses[0] })
  for (const item of list) {
    for (const v of Object.values((item.secretsPresent ?? {}) as Record<string, unknown>)) assertEquals(typeof v, 'boolean')
  }
  const snappay = list.find((x) => x.providerId === 'snappay') as Record<string, unknown>
  assertEquals(snappay.configured, true)
  // ردیف ذخیره‌شده هم نباید هیچ secret ی داشته باشد
  const stored = stub.serviceRows.find((r) => r.provider_id === 'snappay') as Record<string, unknown>
  assert(!JSON.stringify(stored).includes(marker), 'secret هرگز نباید در yehja_service_configs ذخیره شود')
})
