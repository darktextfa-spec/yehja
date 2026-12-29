// آزمون یکپارچهٔ اعتبارسنجی تنظیمات عمومی کلاینت (AUDIT-05) — خالص، بدون شبکه، بدون secret واقعی.
// هر کلید «synthetic» در این فایل عمداً غیرواقعی است؛ هیچ credential واقعی نباید به این فایل وارد شود.
// اجرا: deno test supabase/tests/env_core_test.ts

import { assertEquals, assertStringIncludes } from 'jsr:@std/assert'
import { validatePublishableKey, validatePublicEnv, deriveAdminApiUrl } from '../../src/lib/envCore.ts'

const b64url = (obj: unknown): string => {
  const bytes = new TextEncoder().encode(JSON.stringify(obj))
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
// JWT synthetic (فقط برای آزمون؛ امضای ساختگی — صرفاً ساختار، نقش و انقضا بررسی می‌شوند)
const synthJwt = (payload: Record<string, unknown>): string =>
  b64url({ alg: 'HS256', typ: 'JWT' }) + '.' + b64url(payload) + '.' + b64url({ sig: 'synthetic-not-a-real-signature' })
const futureExp = Math.floor(Date.now() / 1000) + 3600
const pastExp = Math.floor(Date.now() / 1000) - 3600
// عمداً از concat ساخته می‌شود تا الگوی secret-scan در مخزن/diffها تطابق ساختگی ایجاد نکند — این مقدار هرگز یک credential واقعی نیست
const SECRET_VALUE = 'sb_secret_' + 'THISISNOTREAL0123456789ABCDEFGHIJ'
const SERVICE_JWT = synthJwt({ role: 'service_role', iss: 'supabase', exp: futureExp })

Deno.test('env-core ۱) کلید publishable معتبر (sb_publishable_…) پذیرفته می‌شود', () => {
  const key = 'sb_publishable_' + 'x'.repeat(24)
  const v = validatePublishableKey(key)
  assertEquals(v.ok, true)
  if (v.ok) assertEquals(v.value, key)
  const env = validatePublicEnv({ VITE_SUPABASE_URL: 'https://example.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: key })
  assertEquals(env.publishableKey, key)
})

Deno.test('env-core ۲) anon JWT معتبر (role=anon، exp آینده) پذیرفته می‌شود', () => {
  const key = synthJwt({ role: 'anon', iss: 'supabase', exp: futureExp })
  const v = validatePublishableKey(key)
  assertEquals(v.ok, true)
})

Deno.test('env-core ۳) anon JWT بدون exp (بدون انقضا) پذیرفته می‌شود', () => {
  const key = synthJwt({ role: 'anon', iss: 'supabase' })
  assertEquals(validatePublishableKey(key).ok, true)
})

Deno.test('env-core ۴) JWT با role=service_role رد می‌شود و مقدار کلید در خطا ظاهر نمی‌شود', () => {
  const v = validatePublishableKey(SERVICE_JWT)
  assertEquals(v.ok, false)
  if (!v.ok) {
    assertEquals(v.error.includes(SERVICE_JWT), false)
    assertStringIncludes(v.error, 'service_role')
  }
  let msg = ''
  try {
    validatePublicEnv({ VITE_SUPABASE_URL: 'https://example.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: SERVICE_JWT })
  } catch (e) {
    msg = (e as Error).message
  }
  assertEquals(msg.includes(SERVICE_JWT), false) // هیچ کشمی از JWT در خطا نیست
})

Deno.test('env-core ۵) کلید sb_secret_ (پیشوند محرمانه) رد می‌شود و مقدار در خطا ظاهر نمی‌شود', () => {
  const v = validatePublishableKey(SECRET_VALUE)
  assertEquals(v.ok, false)
  if (!v.ok) {
    assertEquals(v.error.includes(SECRET_VALUE), false)
    assertStringIncludes(v.error, 'محرمانه')
  }
  let msg = ''
  try {
    validatePublicEnv({ VITE_SUPABASE_URL: 'https://example.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: SECRET_VALUE })
  } catch (e) {
    msg = (e as Error).message
  }
  assertEquals(msg.includes(SECRET_VALUE), false)
})

Deno.test('env-core ۶) کلید خالی رد می‌شود', () => {
  assertEquals(validatePublishableKey('').ok, false)
  assertEquals(validatePublishableKey('   ').ok, false)
  assertEquals(validatePublishableKey(undefined).ok, false)
})

Deno.test('env-core ۷) JWT مالفورم رد می‌شود (segment/base64/JSON نامعتبر، نقش ناشناخته، exp نامعتبر)', () => {
  const cases = [
    'eyJhbGciOi.not-base64url!!!.sig',                    // نویسه‌های غیرمجاز در segment
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.@@@.sig',       // payload نامعتبر base64url
    b64url({ alg: 'HS256' }) + '.' + btoa('not-json').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') + '.sig', // payload JSON نیست
    b64url({ alg: 'HS256' }) + '.' + b64url([1, 2, 3]) + '.sig',  // payload آرایه است
    synthJwt({ role: 'authenticated', exp: futureExp }),    // نقش مجاز نیست (فقط anon)
    synthJwt({ role: 'service_role' }),                     // service_role بدون exp هم رد می‌شود
    synthJwt({ role: 'anon', exp: 'not-a-number' }),        // exp نامعتبر
  ]
  for (const c of cases) {
    const v = validatePublishableKey(c)
    assertEquals(v.ok, false, 'باید رد می‌شد: ' + c.slice(0, 24))
    if (!v.ok) assertEquals(v.error.includes(c), false)     // مقدار کلید هرگز در خطا نیست
  }
})

Deno.test('env-core ۸) anon JWT منقضی رد می‌شود', () => {
  const key = synthJwt({ role: 'anon', iss: 'supabase', exp: pastExp })
  assertEquals(validatePublishableKey(key).ok, false)
})

Deno.test('env-core ۹) کلید بیش از حد طولانی (>۵۱۲) و کلید با فاصله رد می‌شود', () => {
  assertEquals(validatePublishableKey('sb_publishable_' + 'a'.repeat(600)).ok, false)
  assertEquals(validatePublishableKey('sb_publishable_abc defghijklmnopqrstuvwx').ok, false)
})

Deno.test('env-core ۱۰) کلید sb_ ناشناخته (پیشوند ساختگی) و کلید ناشناسِ فرمت ناشناخته رد می‌شود', () => {
  assertEquals(validatePublishableKey('sb_internal_' + 'x'.repeat(20)).ok, false)
  assertEquals(validatePublishableKey('some-random-opaque-string-1234567890').ok, false)
  assertEquals(validatePublishableKey('sb_publishable_ab').ok, false) // پسوند کوتاه‌تر از حد
})

Deno.test('env-core ۱۱) هیچ خطایی مقدار کلید را چاپ نمی‌کند (همهٔ شاخه‌های خطا)', () => {
  const candidates = [
    SECRET_VALUE,
    SERVICE_JWT,
    'sb_publishable_' + 'a'.repeat(600),
    'eyJhbGciOi.bad.sig',
    'unknown-' + 'k'.repeat(50),
  ]
  for (const c of candidates) {
    const v = validatePublishableKey(c)
    if (!v.ok) assertEquals(v.error.includes(c), false, 'خطا نباید مقدار کلید را داشته باشد: ' + c.slice(0, 8))
    try {
      validatePublicEnv({ VITE_SUPABASE_URL: 'https://example.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: c })
      throw new Error('باید خطا می‌داد')
    } catch (e) {
      assertEquals((e as Error).message.includes(c), false)
    }
  }
})

Deno.test('env-core ۱۲) URL غیر https یا نامعتبر رد می‌شود؛ URL معتبر پذیرفته می‌شود', () => {
  const key = 'sb_publishable_' + 'y'.repeat(24)
  let threw = false
  try { validatePublicEnv({ VITE_SUPABASE_URL: 'http://example.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: key }) } catch { threw = true }
  assertEquals(threw, true)
  threw = false
  try { validatePublicEnv({ VITE_SUPABASE_URL: 'not-a-url', VITE_SUPABASE_PUBLISHABLE_KEY: key }) } catch { threw = true }
  assertEquals(threw, true)
  const env = validatePublicEnv({ VITE_SUPABASE_URL: 'https://example.supabase.co/', VITE_SUPABASE_PUBLISHABLE_KEY: key })
  assertEquals(env.url, 'https://example.supabase.co') // اسلش پایانی پاک می‌شود
})

Deno.test('env-core ۱۳) deriveAdminApiUrl فقط از URL همین محیط می‌سازد (هیچ literal پروژهٔ دیگری نیست)', () => {
  const env = validatePublicEnv({ VITE_SUPABASE_URL: 'https://staging.example.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_' + 'z'.repeat(24) })
  assertEquals(deriveAdminApiUrl(env), 'https://staging.example.supabase.co/functions/v1/admin-api')
})
