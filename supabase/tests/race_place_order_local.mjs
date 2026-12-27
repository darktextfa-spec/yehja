// اثبات هم‌زمانی (RACE) ثبت سفارش روی PostgreSQL واقعی — نه stub/mock.
//
// پیش‌نیاز: یک نمونهٔ محلی PostgreSQL (مثلاً با بستهٔ embedded-postgres یا هر سروری).
// این اسکریپت خودش یک کلاستر دورریختنی در /tmp می‌سازد؛ هیچ اتصالی به production نمی‌زند.
// اجرا (نمونه):
//   npm i --prefix /tmp/pg-tool embedded-postgres pg
//   PG_TOOL=/tmp/pg-tool node supabase/tests/race_place_order_local.mjs
//
// خروجی: چاپ نتیجهٔ هر سناریو و در پایان "RACE-PROOF: PASS" یا خروج با کد ≠ ۰.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'

const TOOL = process.env.PG_TOOL ?? '/tmp/pg-tool'
const require = createRequire(join(TOOL, 'x.js'))
const EmbeddedPostgres = require(join(TOOL, 'node_modules/embedded-postgres/dist/index.js')).default
const { Client } = require(join(TOOL, 'node_modules/pg/lib/index.js'))

const here = dirname(fileURLToPath(import.meta.url))
const MIGRATION = join(here, '..', 'migrations', '20261227081555_place_order_transactional.sql')
const DB_DIR = '/tmp/yehja-race-pg-data'
const PORT = 55444

const SCHEMA = `
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN;
CREATE TABLE public.yehja_products (
  id text PRIMARY KEY, title text, price numeric, stock bigint, is_active boolean DEFAULT true,
  category_id text, data jsonb DEFAULT '{}'::jsonb, updated_at timestamptz DEFAULT now()
);
CREATE TABLE public.yehja_orders (
  id text PRIMARY KEY, order_number text UNIQUE, user_id text, customer_name text,
  customer_phone text, total_amount numeric, payment_provider text, payment_status text,
  status text, data jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
);
CREATE TABLE public.yehja_coupons (
  id text PRIMARY KEY, code text UNIQUE, is_active boolean DEFAULT true, data jsonb DEFAULT '{}'::jsonb
);
CREATE TABLE public.yehja_settings (id text PRIMARY KEY, data jsonb DEFAULT '{}'::jsonb);
CREATE TABLE public.yehja_misc (key text PRIMARY KEY, data jsonb DEFAULT '{}'::jsonb);
INSERT INTO public.yehja_products (id, title, price, stock, is_active, data) VALUES
  ('prod-race', 'محصول رقابت هم‌زمان', 100000, 10, true, '{}'::jsonb),
  ('prod-low', 'محصول کم‌موجودی', 50000, 1, true, '{"salePrice": 40000}'::jsonb);
INSERT INTO public.yehja_settings (id, data) VALUES ('main', '{"defaultShippingCost": 30000, "freeShippingThreshold": 250000}'::jsonb);
INSERT INTO public.yehja_misc (key, data) VALUES ('shippingMethods', '[{"id":"express","title":"ارسال اکسپرس","cost":60000,"isActive":true}]'::jsonb);
INSERT INTO public.yehja_coupons (id, code, is_active, data) VALUES
  ('cpn-1', 'RACE10', true, '{"type":"percent","value":10,"usedCount":0,"usageLimit":100,"minOrderAmount":0}'::jsonb),
  ('cpn-2', 'TOOHIGH', true, '{"type":"percent","value":10,"usedCount":0,"usageLimit":100,"minOrderAmount":999999999}'::jsonb);
`
const SEED_ORD = (k) => `INSERT INTO public.yehja_orders (id, order_number, user_id, customer_name, customer_phone, total_amount, payment_provider, payment_status, status, data)
  VALUES ('o-dup-${k}', 'YHJ-DUP0${k}', 'user-dup', 'x', '09120000000', 1, 'cod', 'pending', 'pending', '{"idempotencyKey":"idem-dup-0001"}'::jsonb)`

const log = (...a) => console.log(...a)
let failures = 0
const check = (name, cond) => { log((cond ? '  ✓' : '  ✗ FAIL') + ' ' + name); if (!cond) failures++ }
const sleep = (ms) => new Promise(r => setTimeout(r, ms))

async function main() {
  log('== راه‌اندازی کلاستر PostgreSQL دورریختنی ==')
  const { rmSync } = await import('node:fs')
  try { rmSync(DB_DIR, { recursive: true, force: true }) } catch {}
  const pg = new EmbeddedPostgres({ databaseDir: DB_DIR, user: 'postgres', password: 'postgres', port: PORT, persistent: false, autoRehydrateSymlinks: true })
  await pg.initialise()
  await pg.start()
  const admin = new Client({ host: '127.0.0.1', port: PORT, user: 'postgres', password: 'postgres', database: 'postgres' })
  await admin.connect()
  await admin.query(SCHEMA)
  log('== سناریوی ۰: Migration روی داده‌های دارای تکرارِ کلید باید abort شود (بدون هیچ تغییری) ==')
  await admin.query(SEED_ORD(1))
  await admin.query(SEED_ORD(2))
  let abortOk = false
  try {
    await admin.query(readFileSync(MIGRATION, 'utf8'))
  } catch (e) {
    abortOk = /duplicate \(user_id, idempotencyKey\)/.test(String(e.message))
    log('  پیام abort:', String(e.message).slice(0, 120))
  }
  check('Migration با دادهٔ تکراری متوقف شد', abortOk)
  const dupCount = (await admin.query(`SELECT count(*)::int AS c FROM public.yehja_orders`)).rows[0].c
  check('دادهٔ تکراری دست‌نخورده ماند (۲ ردیف)', dupCount === 2)
  await admin.query(`DELETE FROM public.yehja_orders`)

  log('== اعمال Migration روی اسکیمای پاک ==')
  await admin.query(readFileSync(MIGRATION, 'utf8'))
  const idx = (await admin.query(`SELECT count(*)::int AS c FROM pg_indexes WHERE indexname='yehja_orders_user_idempotency_key'`)).rows[0].c
  check('unique index ساخته شد', idx === 1)

  log('== سناریوی ۱: Migration تکراری (idempotent) ==')
  let reRunOk = true
  try { await admin.query(readFileSync(MIGRATION, 'utf8')) } catch (e) { reRunOk = false; log('  خطا:', String(e.message)) }
  check('اعمال دوبارهٔ Migration خطا نداد', reRunOk)

  const mkClient = () => new Client({ host: '127.0.0.1', port: PORT, user: 'postgres', password: 'postgres', database: 'postgres' })
  const placeOrder = (client, { user, phone, items, key, coupon = '', ship = '' }) =>
    client.query(`SELECT public.yehja_place_order_transactional($1,$2,$3,$4::jsonb,$5,$6,$7,$8,$9) AS r`,
      [user, 'مشتری تست', phone, JSON.stringify(items), 'تهران، خیابان ولیعصر، پلاک ۱۲', '', ship, coupon, key]).then(r => r.rows[0].r)
  const key1 = 'idem-race-0001-aaaa-bbbb-cccc-dddddddddddd'

  log('== سناریوی ۲: ۲۰ درخواست هم‌زمان با همان کلید و همان کاربر ==')
  const clients = []
  for (let i = 0; i < 20; i++) { const c = mkClient(); await c.connect(); clients.push(c) }
  const results = await Promise.all(clients.map(c =>
    placeOrder(c, { user: 'user-race', phone: '09121111111', items: [{ id: 'prod-race', qty: 2 }], key: key1 })
      .then(r => ({ ok: true, r }))
      .catch(e => ({ ok: false, err: String(e.message) }))))
  const okResults = results.filter(x => x.ok)
  const fresh = okResults.filter(x => x.r.deduplicated === false)
  const dedups = okResults.filter(x => x.r.deduplicated === true)
  const ids = new Set(okResults.map(x => x.r.order.id))
  check('همهٔ ۲۰ درخواست پاسخ موفق گرفتند', okResults.length === 20)
  check('دقیقاً ۱ سفارش تازه ساخته شد', fresh.length === 1)
  check('۱۹ درخواست deduplicated برگشت', dedups.length === 19)
  check('همهٔ پاسخ‌ها به همان یک سفارش اشاره می‌کنند', ids.size === 1)
  const raceRows = (await admin.query(`SELECT count(*)::int AS c FROM public.yehja_orders WHERE user_id='user-race'`)).rows[0].c
  check('فقط یک ردیف سفارش در دیتابیس است', raceRows === 1)
  const stockAfter = (await admin.query(`SELECT stock::int AS s FROM public.yehja_products WHERE id='prod-race'`)).rows[0].s
  check('موجودی دقیقاً یک‌بار کسر شد (10→8)', stockAfter === 8)

  log('== سناریوی ۳: همان کلید برای کاربر دیگر → سفارش مجزا ==')
  const rOther = await placeOrder(clients[0], { user: 'user-other', phone: '09122222222', items: [{ id: 'prod-race', qty: 1 }], key: key1 })
  check('سفارش مجزا برای کاربر دیگر ثبت شد', rOther.deduplicated === false)

  log('== سناریوی ۴: ۱۰ سفارش هم‌زمان روی محصول کم‌موجودی (۱ قلم) ==')
  const keyBase = 'idem-low-'
  const lowResults = await Promise.all(clients.slice(0, 10).map((c, i) =>
    placeOrder(c, { user: 'user-low-' + i, phone: '0912333' + String(i).padStart(4, '0'), items: [{ id: 'prod-low', qty: 1 }], key: keyBase + String(i).padStart(4, '0') + '-aaaa-bbbb-cccc-dddddddddddd' })
      .then(r => ({ ok: true, r }))
      .catch(e => ({ ok: false, err: String(e.message) }))))
  const lowOk = lowResults.filter(x => x.ok)
  const lowErr = lowResults.filter(x => !x.ok)
  check('فقط یک سفارش موفق شد (موجودی ۱ بود)', lowOk.length === 1)
  check('نتیجهٔ ۹ سفارش خطای موجودی کافی (P0001) بود', lowErr.every(x => /P0001|insufficient stock/.test(x.err)))
  const lowStock = (await admin.query(`SELECT stock::int AS s FROM public.yehja_products WHERE id='prod-low'`)).rows[0].s
  check('موجودی منفی نشد (=۰)', lowStock === 0)

  log('== سناریوی ۵: خطای کوپن پس از کسر موجودی → Rollback کامل ==')
  const stockBefore5 = (await admin.query(`SELECT stock::int AS s FROM public.yehja_products WHERE id='prod-race'`)).rows[0].s
  let couponFailed = false
  try {
    await placeOrder(clients[0], { user: 'user-rb', phone: '09125555555', items: [{ id: 'prod-race', qty: 3 }], key: 'idem-rb-0005-aaaa-bbbb-cccc-dddddddddddd', coupon: 'TOOHIGH' })
  } catch (e) { couponFailed = /TOOHIGH|minOrderAmount|حداقل/.test(String(e.message)) || /P0002/.test(String(e.message)) }
  const stockAfter5 = (await admin.query(`SELECT stock::int AS s FROM public.yehja_products WHERE id='prod-race'`)).rows[0].s
  const rbOrders = (await admin.query(`SELECT count(*)::int AS c FROM public.yehja_orders WHERE user_id='user-rb'`)).rows[0].c
  check('سفارش با کوپن نامعتبر رد شد', couponFailed)
  check('Rollback کامل: موجودی برگردانده شد', stockAfter5 === stockBefore5)
  check('Rollback کامل: هیچ سفارشی ثبت نشد', rbOrders === 0)

  log('== سناریوی ۶: کوپن معتبر داخل تراکنش اعمال و ثبت می‌شود ==')
  const r6 = await placeOrder(clients[0], { user: 'user-cpn', phone: '09126666666', items: [{ id: 'prod-race', qty: 2 }], key: 'idem-cpn-0006-aaaa-bbbb-cccc-dddddddddddd', coupon: 'RACE10' })
  // subtotal 200,000 − ۱۰٪ = ۱۸۰,۰۰۰ + ارسال ۳۰,۰۰۰ = ۲۱۰,۰۰۰
  check('تخفیف ۱۰٪ اعمال شد (discount=20000)', r6.order.data.discount === 20000)
  check('مبلغ کل درست است (210000)', Number(r6.order.total_amount) === 210000)
  const cpn = (await admin.query(`SELECT (data->>'usedCount')::int AS u, data->'usedByPhones' AS p FROM public.yehja_coupons WHERE code='RACE10'`)).rows[0]
  check('usedCount کوپن اتمی شد (=۱)', cpn.u === 1)
  check('usedByPhones شامل همین شماره است', JSON.stringify(cpn.p).includes('09126666666'))

  log('== سناریوی ۷: ارسال اکسپرس نامشخص → P0003؛ بدون سفارش/بدون کسر ==')
  const stockBefore7 = (await admin.query(`SELECT stock::int AS s FROM public.yehja_products WHERE id='prod-race'`)).rows[0].s
  let shipRejected = false
  try {
    await placeOrder(clients[0], { user: 'user-ship', phone: '09127777777', items: [{ id: 'prod-race', qty: 1 }], key: 'idem-ship-0007-aaaa-bbbb-cccc-dddddddddddd', ship: 'no-such-method' })
  } catch (e) { shipRejected = /invalid shipping method|P0003/.test(String(e.message)) }
  const stockAfter7 = (await admin.query(`SELECT stock::int AS s FROM public.yehja_products WHERE id='prod-race'`)).rows[0].s
  check('روش ارسال ناشناخته رد شد', shipRejected)
  check('Rollback: موجودی دست نخورد', stockAfter7 === stockBefore7)

  log('== سناریوی ۸: ارسال اکسپرس معتبر → هزینه ۶۰٫۰۰۰ اعمال می‌شود ==')
  const r8 = await placeOrder(clients[0], { user: 'user-ship2', phone: '09128888888', items: [{ id: 'prod-race', qty: 1 }], key: 'idem-ship-0008-aaaa-bbbb-cccc-dddddddddddd', ship: 'express' })
  check('هزینهٔ اکسپرس اعمال شد (shippingCost=60000)', r8.order.data.shippingCost === 60000)

  for (const c of clients) await c.end()
  await admin.end()
  await pg.stop()
  log('')
  if (failures > 0) { log(`RACE-PROOF: FAIL (${failures} چک ناکام)`); process.exit(1) }
  log('RACE-PROOF: PASS')
}
main().catch(e => { console.error('FATAL', e); process.exit(2) })
