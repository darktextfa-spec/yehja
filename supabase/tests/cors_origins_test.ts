// تست‌های CORS/Origin برای admin-api — گیت Origin در ابتدای handler + allow-list صریح.
// اجرا: deno test --allow-env --allow-net supabase/tests/cors_origins_test.ts
// بدون شبکهٔ واقعی: فقط health/404/OPTIONS صدا زده می‌شوند که به DB/Auth وصل نمی‌شوند.
// نکته: YEHJA_EXTRA_ALLOWED_ORIGINS در هر درخواست خوانده می‌شود؛ تست‌ها آن را ست/پاک می‌کنند.

Deno.env.set('SUPABASE_URL', 'https://example.supabase.co')
Deno.env.set('SUPABASE_ANON_KEY', 'test-anon-key')
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'test-service-role-key')
Deno.env.set('OWNER_PHONE', '09120000000')

const { handler, isOriginAllowed } = await import('../functions/admin-api/index.ts')

const EXTRA = 'YEHJA_EXTRA_ALLOWED_ORIGINS'
const withExtra = async (value: string | undefined, fn: () => Promise<void>) => {
  const prev = Deno.env.get(EXTRA)
  try {
    if (value === undefined) Deno.env.delete(EXTRA)
    else Deno.env.set(EXTRA, value)
    await fn()
  } finally {
    if (prev === undefined) Deno.env.delete(EXTRA)
    else Deno.env.set(EXTRA, prev)
  }
}

const req = (method: string, origin?: string, action = 'health') =>
  new Request('https://example.supabase.co/functions/v1/admin-api?action=' + action, {
    method,
    headers: origin === undefined ? {} : { Origin: origin },
  })

const assert = (cond: boolean, msg: string) => { if (!cond) throw new Error('assert failed: ' + msg) }

Deno.test('CORS-۱) بدون Origin (curl/سرور) — درخواست مجاز است و ACAO ندارد', async () => {
  await withExtra(undefined, async () => {
    const res = await handler(req('GET'))
    assert(res.status === 200, 'status ' + res.status)
    assert(res.headers.get('access-control-allow-origin') === null, 'no ACAO expected without Origin')
    assert(isOriginAllowed(null) === true, 'null origin allowed')
  })
})

Deno.test('CORS-۲) Origin پروداکشن رسمی — ۲۰۰ با ACAO همان Origin', async () => {
  await withExtra(undefined, async () => {
    const res = await handler(req('GET', 'https://yehja.ir'))
    assert(res.status === 200, 'status')
    assert(res.headers.get('access-control-allow-origin') === 'https://yehja.ir', 'ACAO yehja.ir')
    const res2 = await handler(req('GET', 'https://www.yehja.ir'))
    assert(res2.headers.get('access-control-allow-origin') === 'https://www.yehja.ir', 'ACAO www')
  })
})

Deno.test('CORS-۳) Origin ناشناخته — ۴۰۳ بدون ACAO (قبل از هر مسیر، حتی OPTIONS)', async () => {
  await withExtra(undefined, async () => {
    const res = await handler(req('GET', 'https://evil.example.com'))
    assert(res.status === 403, 'status ' + res.status)
    assert(res.headers.get('access-control-allow-origin') === null, 'no ACAO for unknown')
    const body = await res.json()
    assert(body.code === 'ORIGIN_NOT_ALLOWED', 'code')
    const pre = await handler(req('OPTIONS', 'https://evil.example.com'))
    assert(pre.status === 403, 'OPTIONS must be rejected too')
    assert(pre.headers.get('access-control-allow-origin') === null, 'no ACAO on rejected preflight')
  })
})

Deno.test('CORS-۴) preflight معتبر — ۲۰۴ با ACAO و x-cron-secret در allow-headers', async () => {
  await withExtra(undefined, async () => {
    const res = await handler(req('OPTIONS', 'https://yehja.ir'))
    assert(res.status === 204, 'status')
    assert(res.headers.get('access-control-allow-origin') === 'https://yehja.ir', 'ACAO')
    const h = res.headers.get('access-control-allow-headers') ?? ''
    assert(h.includes('authorization') && h.includes('content-type') && h.includes('x-cron-secret'), 'allow-headers: ' + h)
  })
})

Deno.test('CORS-۵) Origin تست/CI فقط از طریق YEHJA_EXTRA_ALLOWED_ORIGINS مجاز می‌شود', async () => {
  await withExtra('http://127.0.0.1:4173, http://localhost:4173', async () => {
    for (const origin of ['http://127.0.0.1:4173', 'http://localhost:4173']) {
      const res = await handler(req('GET', origin))
      assert(res.status === 200, 'allowed via env: ' + origin)
      assert(res.headers.get('access-control-allow-origin') === origin, 'ACAO ' + origin)
      const pre = await handler(req('OPTIONS', origin))
      assert(pre.status === 204 && pre.headers.get('access-control-allow-origin') === origin, 'preflight ' + origin)
    }
  })
})

Deno.test('CORS-۶) بدون تنظیم env، Origin لوکال CI هم رد می‌شود', async () => {
  await withExtra(undefined, async () => {
    const res = await handler(req('GET', 'http://127.0.0.1:4173'))
    assert(res.status === 403, 'local origin rejected without env')
  })
})

Deno.test('CORS-۷) wildcard و ورودی‌های نامعتبر در env نادیده گرفته می‌شوند', async () => {
  await withExtra('*, https://ok-example.com, not a url, https://*.evil.com', async () => {
    assert((await handler(req('GET', 'https://ok-example.com'))).status === 200, 'valid extra allowed')
    assert((await handler(req('GET', 'https://anything.evil.com'))).status === 403, 'wildcard entry rejected')
    assert((await handler(req('GET', 'https://evil.com'))).status === 403, 'star-domain not allowed')
  })
})

Deno.test('CORS-۸) http فقط روی localhost/127.0.0.1 پذیرفته می‌شود', async () => {
  await withExtra('http://intranet.local:8080, https://secure-staging.example.com', async () => {
    assert((await handler(req('GET', 'http://intranet.local:8080'))).status === 403, 'plain http rejected')
    assert((await handler(req('GET', 'https://secure-staging.example.com'))).status === 200, 'https extra ok')
  })
})

Deno.test('CORS-۹) سقف ۸ Origin اضافی — ورودی مازاد نادیده گرفته می‌شود', async () => {
  const extras = ['https://a1.example.com', 'https://a2.example.com', 'https://a3.example.com', 'https://a4.example.com', 'https://a5.example.com', 'https://a6.example.com', 'https://a7.example.com', 'https://a8.example.com', 'https://a9.example.com']
  await withExtra(extras.join(','), async () => {
    assert((await handler(req('GET', 'https://a1.example.com'))).status === 200, 'first extra allowed')
    assert((await handler(req('GET', 'https://a8.example.com'))).status === 200, 'eighth extra allowed')
    assert((await handler(req('GET', 'https://a9.example.com'))).status === 403, 'ninth extra capped')
  })
})

Deno.test('CORS-۱۰) اسلش پایانی و حروف بزرگ نرمال می‌شوند', async () => {
  await withExtra('https://Ok-Example.com/', async () => {
    assert((await handler(req('GET', 'https://ok-example.com'))).status === 200, 'normalized match')
  })
})

Deno.test('CORS-۱۱) پاسخ خطا (۴۰۱ مسیر نیازمند احراز) هم برای Origin مجاز ACAO می‌آورد — سازگاری کامل', async () => {
  await withExtra('http://127.0.0.1:4173', async () => {
    // not_an_action با توکنِ خالی ⇒ ۴۰۱ از گیت احراز — پاسخ خطا هم باید ACAO داشته باشد
    const res = await handler(req('POST', 'http://127.0.0.1:4173', 'not_an_action'))
    assert(res.status === 401, 'status ' + res.status)
    assert(res.headers.get('access-control-allow-origin') === 'http://127.0.0.1:4173', 'ACAO on error response')
  })
})

Deno.test('CORS-۱۲) اینتروگراسیون isOriginAllowed برای جدول مرجع', async () => {
  await withExtra('http://127.0.0.1:4173', async () => {
    assert(isOriginAllowed('https://yehja.ir') === true, 'prod 1')
    assert(isOriginAllowed('https://www.yehja.ir') === true, 'prod 2')
    assert(isOriginAllowed('http://127.0.0.1:4173') === true, 'extra')
    assert(isOriginAllowed('https://yehja.ir.evil.com') === false, 'suffix attack rejected')
    assert(isOriginAllowed('https://yehja.ir/') === true, 'trailing slash normalized')
    assert(isOriginAllowed('not-an-origin') === false, 'garbage rejected')
    assert(isOriginAllowed('null') === false, "literal 'null' rejected")
  })
})
