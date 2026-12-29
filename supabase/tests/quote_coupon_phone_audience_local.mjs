// AUDIT-01 — رگرسیون fail-closed کوپن مخاطب «phone» روی PostgreSQL واقعی (Embedded) — هرگز نه staging، نه production.
// تست‌های این فایل: (۱) مستقیم yehja_quote_coupon برای همۀ حالت‌های شکسته/سالم؛ (۲) end-to-end از مسیر
// yehja_place_order_transactional (همان مسیر واقعی Edge) — reject ⇒ P0002 و صفر نوشتن؛ accept ⇒ سفارش + کوپن مصرف.
// پیش‌نیاز: PG_TOOL با embedded-postgres و pg نصب‌شده (پیش‌فرض /tmp/pg-tool). اجرا:
//   PG_TOOL=/tmp/pg-tool node supabase/tests/quote_coupon_phone_audience_local.mjs
import { readFileSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { SCHEMA } from './fixture_prod_like.mjs'

const TOOL = process.env.PG_TOOL ?? '/tmp/pg-tool'
const require = createRequire(join(TOOL, 'x.js'))
const EmbeddedPostgres = require(join(TOOL, 'node_modules/embedded-postgres/dist/index.js')).default
const { Client } = require(join(TOOL, 'node_modules/pg/lib/index.js'))
const here = dirname(fileURLToPath(import.meta.url))
const MIGRATION_PLACE = join(here, '..', 'migrations', '20261227081555_place_order_transactional.sql')
const MIGRATION_AUDIT01 = join(here, '..', 'migrations', '20261229110400_quote_coupon_phone_audience_fail_closed.sql')
const DB_DIR = '/tmp/yehja-audit01-pg-data'
const PORT = 55446

const log = (...a) => console.log(...a)
let failures = 0
const check = (name, cond) => { log((cond ? '  ✓' : '  ✗ FAIL') + ' ' + name); if (!cond) failures++ }

// هر کوپن یک کد یکتا؛ ورژن data مثل تولید: اگر audience='phone' باشد phones چه باید باشد؟
const CPNS = [
  ['cpn-a1', 'AUDMISSINGX1', { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], audience: 'phone' }],           // بدون کلید phones
  ['cpn-a2', 'AUDNULLX1',    { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], audience: 'phone', phones: null }],   // JSON null
  ['cpn-a4', 'AUDSTRX1',     { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], audience: 'phone', phones: '09121234567' }], // رشته به‌جای آرایه
  ['cpn-a5', 'AUDOBJX1',     { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], audience: 'phone', phones: { '09121234567': true } }], // object
  ['cpn-a5b','AUDNUM1',      { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], audience: 'phone', phones: 5 }],      // عدد
  ['cpn-a6', 'AUDNOTMEX1',   { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], audience: 'phone', phones: ['09129998877', '09128887766'] }], // بدون شماره کاربر
  ['cpn-a7', 'AUDMEX1',      { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], audience: 'phone', phones: ['09129998877', '09121234567'] }], // با شماره کاربر
  ['cpn-a8a','AUDPALLX1',    { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], audience: 'all' }],                    // عمومی صریح
  ['cpn-a8b','AUDNOAUDI',    { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [] }],                                       // بدون audience
  ['cpn-a9a','AUDNAUDN',     { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], audience: 5 }],                         // audience عدد
  ['cpn-a9b','AUDNAUDP',     { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], audience: 'PHONE' }],                   // حروف بزرگ
  ['cpn-a9c','AUDNAUDS',     { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], audience: 'phone-e' }],                 // رشتهٔ ناشناخته
  ['cpn-a9d','AUDAUDB',      { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], audience: true }],                      // بولین
  ['cpn-a9e','AUDAUDSP',     { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], audience: 'phone ' }],                  // فاصلهٔ اضافی
  ['cpn-a9f','AUDAUDNULL',   { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], audience: null }],                      // JSON null
  ['cpn-a9g','AUDAUDARR',    { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], audience: ['phone'] }],                  // آرایه
  ['cpn-a10a','AUDMEMXNUM',  { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], audience: 'phone', phones: ['09121234567', 123] }],           // عضو عدد
  ['cpn-a10b','AUDMEMXSH',   { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], audience: 'phone', phones: ['09121234567', '0912'] }],          // عضو کوتاه
  ['cpn-a10c','AUDMEMXPL',   { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], audience: 'phone', phones: ['+989121234567'] }],               // عضو غیر canonical
  ['cpn-a12','AUDSPACEX1',   { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], audience: 'phone', phones: ['09121234567 '] }],                // عضو با فاصلهٔ اضافی
  ['cpn-new', 'AUDNEWX1',    { type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], audience: 'new' }],                       // اولین خرید
]

async function main() {
  log('== راه‌اندازی کلاستر دورریختنی (Embedded PostgreSQL — فقط محلی) ==')
  try { rmSync(DB_DIR, { recursive: true, force: true }) } catch {}
  const pg = new EmbeddedPostgres({ databaseDir: DB_DIR, user: 'postgres', password: 'postgres', port: PORT, persistent: false, autoRehydrateSymlinks: true })
  await pg.initialise()
  await pg.start()
  const admin = new Client({ host: '127.0.0.1', port: PORT, user: 'postgres', password: 'postgres', database: 'postgres' })
  await admin.connect()
  await admin.query(SCHEMA)

  log('== اعمال migration تراکنشی (ثبت سفارش) ==')
  await admin.query(readFileSync(MIGRATION_PLACE, 'utf8'))
  log('== اعمال migration AUDIT-01 (فقط CREATE OR REPLACE تابع کوپن؛ اجرا روی production انجام نمی‌شود) ==')
  await admin.query(readFileSync(MIGRATION_AUDIT01, 'utf8'))

  // seed کوپن‌ها
  for (const [id, code, data] of CPNS) {
    await admin.query(`INSERT INTO public.yehja_coupons (id, code, is_active, data) VALUES ($1, $2, true, $3::jsonb) ON CONFLICT (code) DO NOTHING`, [id, code, JSON.stringify(data)])
  }
  // آرایهٔ خالی را جدا با jsonb بساز (JSON.stringify([]) خودش درست است، فقط صراحت)
  await admin.query(`INSERT INTO public.yehja_coupons (id, code, is_active, data) VALUES ('cpn-a3', 'AUDEMPTYX1', true, '{"type":"percent","value":10,"usedCount":0,"minOrderAmount":0,"maxUsesPerPhone":0,"usedByPhones":[],"audience":"phone","phones":[]}'::jsonb) ON CONFLICT (code) DO NOTHING`)

  const quote = async (code, subtotal, phone) => (await admin.query(`SELECT public.yehja_quote_coupon($1, $2, $3) AS r`, [code, subtotal, phone])).rows[0].r
  const okOf = (r) => r?.ok === true
  const discOf = (r) => Number(r?.discount ?? -1)
  const phone = '09121234567'
  const subtotal = 100000

  log('== S1..S7: رفتار audience=phone ==')
  check('phones مفقود ⇒ رد', !okOf(await quote('AUDMISSINGX1', subtotal, phone)))
  check('phones = JSON null ⇒ رد', !okOf(await quote('AUDNULLX1', subtotal, phone)))
  check('phones = [] ⇒ رد', !okOf(await quote('AUDEMPTYX1', subtotal, phone)))
  check('phones = رشته ⇒ رد', !okOf(await quote('AUDSTRX1', subtotal, phone)))
  check('phones = object ⇒ رد', !okOf(await quote('AUDOBJX1', subtotal, phone)))
  check('phones = عدد ⇒ رد', !okOf(await quote('AUDNUM1', subtotal, phone)))
  check('phones معتبر بدون شماره کاربر ⇒ رد', !okOf(await quote('AUDNOTMEX1', subtotal, phone)))
  const me = await quote('AUDMEX1', subtotal, phone)
  check('phones معتبر با شماره کاربر ⇒ پذیرش و تخفیف ۱۰۰۰۰', okOf(me) && discOf(me) === 10000)

  log('== S8..S9: کوپن عمومی و مخاطب‌های فاسد ==')
  check('audience=all ⇒ پذیرش', okOf(await quote('AUDPALLX1', subtotal, phone)))
  check('نبودِ کلید audience ⇒ پذیرش (رفتار قبلی)', okOf(await quote('AUDNOAUDI', subtotal, phone)))
  check('audience = ۵ (عدد) ⇒ رد', !okOf(await quote('AUDNAUDN', subtotal, phone)))
  check('audience = PHONE ⇒ رد', !okOf(await quote('AUDNAUDP', subtotal, phone)))
  check('audience = phone-e ⇒ رد', !okOf(await quote('AUDNAUDS', subtotal, phone)))
  check('audience = true (بولین) ⇒ رد', !okOf(await quote('AUDAUDB', subtotal, phone)))
  check('audience = "phone " (فاصلهٔ اضافی) ⇒ رد', !okOf(await quote('AUDAUDSP', subtotal, phone)))
  check('audience = JSON null ⇒ رد', !okOf(await quote('AUDAUDNULL', subtotal, phone)))
  check('audience = ["phone"] (آرایه) ⇒ رد', !okOf(await quote('AUDAUDARR', subtotal, phone)))

  log('== S10..S12: اعضای خراب داخل آرایهٔ «معتبر» ⇒ کل کوپن رد (fail-closed) ==')
  check('عضو عدد داخل آرایه ⇒ رد (حتی با حضور شماره کاربر)', !okOf(await quote('AUDMEMXNUM', subtotal, phone)))
  check('عضو کوتاه داخل آرایه ⇒ رد', !okOf(await quote('AUDMEMXSH', subtotal, phone)))
  check('عضو غیر canonical (+98…) ⇒ رد', !okOf(await quote('AUDMEMXPL', subtotal, phone)))
  check('عضو با فاصلهٔ اضافی ⇒ رد', !okOf(await quote('AUDSPACEX1', subtotal, phone)))

  log('== S13: audience=new رفتار قبلی حفظ می‌شود (بدون سفارش قبلی ⇒ پذیرش) ==')
  check('first-purchase code بدون سابقه ⇒ پذیرش', okOf(await quote('AUDNEWX1', subtotal, phone)))

  log('== S14: مسیر واقعی ثبت سفارش (yehja_place_order_transactional) با کوپن فاسد ⇒ P0002 و صفر نوشته ==')
  const keyReject = 'idem-audit01-0001-aaaa-bbbb-cccc-dddddddddddd'
  let rejected = null
  try {
    await admin.query(`SELECT public.yehja_place_order_transactional('user-audit01', 'مشتری تست', $1, '[{"id":"prod-race","qty":1}]'::jsonb, 'تهران، خیابان ولیعصر، پلاک ۱۲', '', '', 'AUDMISSINGX1', $2)`, [phone, keyReject])
  } catch (e) { rejected = String(e.code ?? '') }
  check('خطای P0002 از مسیر ثبت سفارش بالا آمد', rejected === 'P0002')
  const rejectCount = (await admin.query(`SELECT count(*)::int AS c FROM public.yehja_orders WHERE data->>'idempotencyKey' = $1`, [keyReject])).rows[0].c
  check('هیچ سفارشی با آن کلید ثبت نشد (rollback)', rejectCount === 0)
  const stockAfterReject = Number((await admin.query(`SELECT stock FROM public.yehja_products WHERE id='prod-race'`)).rows[0].stock)
  check('موجودی دست نخورد', stockAfterReject === 10)

  log('== S15: مسیر واقعی ثبت سفارش با کوپن phone معتبر ⇒ ثبت می‌شود و کوپن مصرف می‌شود ==')
  const keyAccept = 'idem-audit01-0002-aaaa-bbbb-cccc-dddddddddddd'
  let placed = null
  try {
    placed = (await admin.query(`SELECT public.yehja_place_order_transactional('user-audit01b', 'مشتری تست', $1, '[{"id":"prod-race","qty":1}]'::jsonb, 'تهران، خیابان ولیعصر، پلاک ۱۲', '', '', 'AUDMEX1', $2) AS r`, [phone, keyAccept])).rows[0].r
  } catch (e) { log('  خطا:', String(e.message)) }
  check('سفارش ثبت شد (deduplicated=false)', placed?.deduplicated === false && !!placed?.order?.id)
  const acceptCount = (await admin.query(`SELECT count(*)::int AS c FROM public.yehja_orders WHERE data->>'idempotencyKey' = $1`, [keyAccept])).rows[0].c
  check('سفارش دقیقاً یک‌بار درج شد', acceptCount === 1)
  const usedNow = Number((await admin.query(`SELECT (data->>'usedCount')::int AS u FROM public.yehja_coupons WHERE code='AUDMEX1'`)).rows[0].u)
  check('usedCount کوپن مصرف‌کننده شد (۰ → ۱)', usedNow === 1)

  log('== S16: audience=new پس از وجود سفارش ⇒ رد؛ بدون سابقه ⇒ پذیرش (رفتار قبلی حفظ شد) ==')
  check('first-purchase code برای شماره با سابقهٔ سفارش ⇒ رد', !okOf(await quote('AUDNEWX1', subtotal, phone)))
  check('first-purchase code برای شماره بدون سابقه ⇒ پذیرش', okOf(await quote('AUDNEWX1', subtotal, '09121112233')))

  log('== S17: EXECUTE تابع کوپن فقط service_role است (anon رد می‌شود) ==')
  const anonClient = new Client({ host: '127.0.0.1', port: PORT, user: 'postgres', password: 'postgres', database: 'postgres' })
  await anonClient.connect()
  await anonClient.query('SET ROLE anon')
  const anonQuote = await anonClient.query(`SELECT public.yehja_quote_coupon('RACE10', 100000, '09120000000')`).then(() => false).catch(e => /permission denied/i.test(String(e.message)))
  check('anon اجازهٔ اجرای yehja_quote_coupon را ندارد', anonQuote === true)
  await anonClient.end()

  log('== S18: p_phone کنترلی/مرزی ⇒ رد (quote مستقیم و مسیر place_order) ==')
  // کوپن phone-audienceِ معتبر، صرفاً با p_phoneِ کثیف — باید fail-closed رد شود
  const dirtyPhones = ['09121234567\n', '09121234567\r', '09121234567\t', '09121234567 ', ' 09121234567', '091212345678', '0912123456', '09121234567\u2028']
  for (const [i, dp] of dirtyPhones.entries()) {
    const r = await admin.query(`SELECT public.yehja_quote_coupon('AUDMEX1', 100000, $1) AS r`, [dp])
    const ok = r.rows[0].r?.ok === true
    check(`p_phone مرزی #${i + 1} (${JSON.stringify(String(dp))}) ⇒ رد`, !ok)
  }
  const validR = await admin.query(`SELECT public.yehja_quote_coupon('AUDMEX1', 100000, $1) AS r`, ['09121234567'])
  check('p_phone دقیق معتبر ⇒ پذیرش', validR.rows[0].r?.ok === true)
  // audience=new با p_phoneِ کثیف ⇒ رد (همین گیت مشترک)
  const newDirty = await admin.query(`SELECT public.yehja_quote_coupon('AUDNEWX1', 100000, $1) AS r`, ['09121234567\n'])
  check('audience=new با p_phoneِ newline ⇒ رد', !(newDirty.rows[0].r?.ok === true))
  // مسیر place_order با p_phoneِ newline ⇒ P0002 و صفر نوشتن
  const keyDirty = 'idem-audit01-0003-aaaa-bbbb-cccc-dddddddddddd'
  let dirtyErr = null
  try {
    await admin.query(`SELECT public.yehja_place_order_transactional('user-audit01c', 'مشتری تست', $1, '[{"id":"prod-race","qty":1}]'::jsonb, 'تهران، خیابان ولیعصر، پلاک ۱۲', '', '', 'AUDMEX1', $2)`, ['09121234567\n', keyDirty])
  } catch (e) { dirtyErr = String(e.code ?? '') }
  check('place_order با p_phoneِ newline ⇒ P0002', dirtyErr === 'P0002')
  const dirtyCount = (await admin.query(`SELECT count(*)::int AS c FROM public.yehja_orders WHERE data->>'idempotencyKey' = $1`, [keyDirty])).rows[0].c
  check('سفارش کثیف هم ساخته نشد (rollback)', dirtyCount === 0)

  log('== S19: اعضای phones کنترلی/مرزی ⇒ رد (حتی با حضور شمارهٔ کاربرِ تمیز) ==')
  const dirtyMembers = [
    ['STRNL01', '09121234567\n'],
    ['STRCR01', '09121234567\r'],
    ['STRTAB01', '09121234567\t'],
    ['STRTSP01', '09121234567 '],
    ['STRLSP01', ' 09121234567'],
    ['STR12C01', '091212345678'],
    ['STR10C01', '0912123456'],
    ['STRPS1', '۰۹۱۲۱۲۳۴۵۶۷'],   // ارقام فارسی (چندبایتی) ⇒ نه string-ASCII و نه ۱۱ بایت
  ]
  for (const [code, member] of dirtyMembers) {
    await admin.query(`INSERT INTO public.yehja_coupons (id, code, is_active, data) VALUES ($1, $1, true, $2::jsonb) ON CONFLICT (code) DO NOTHING`,
      [code, JSON.stringify({ type: 'percent', value: 10, usedCount: 0, minOrderAmount: 0, maxUsesPerPhone: 0, usedByPhones: [], audience: 'phone', phones: ['09121234567', member] })])
    const r = await admin.query(`SELECT public.yehja_quote_coupon($1, 100000, '09121234567') AS r`, [code])
    check(`عضو مرزی (${JSON.stringify(member)}) ⇒ کل کوپن رد`, !(r.rows[0].r?.ok === true))
  }
  // عضو دقیق معتبر ⇒ پذیرش
  const goodMember = await admin.query(`SELECT public.yehja_quote_coupon('AUDMEX1', 100000, '09121234567') AS r`)
  check('عضو دقیق معتبر ⇒ پذیرش', goodMember.rows[0].r?.ok === true)

  await admin.end()
  await pg.stop()
  log(failures === 0 ? '\nAUDIT-01 LOCAL-PG: PASS' : `\nAUDIT-01 LOCAL-PG: FAIL (${failures})`)
  process.exit(failures === 0 ? 0 : 1)
}

main().catch(e => { console.error('fatal:', e); process.exit(1) })
