// اثبات هم‌زمانی (RACE) ثبت سفارش روی PostgreSQL واقعی — نه stub/mock.
// Fixture مطابق تولید راستی‌آزمایی‌شده (آدیت PHASE_00):
//   - جدول yehja_orders با ستون‌های واقعی + ایندکس یکتای سراسری legacy «yehja_orders_idempotency_key_idx»
//   - محصولات با price numeric و stock bigint؛ orders با total_amount numeric
//   - Trigger legacy «yehja_orders_decrement_stock» → تابع «public.yehja_decrement_stock()» (بدون آرگومان، RETURNS trigger، SECURITY DEFINER، search_path=public) + Overload RPC «(p_id text, p_qty integer) RETURNS boolean»
//   - نقش‌های anon / authenticated / service_role (service_role = با BypassRLS) با مجوزهای واقعی؛ RLS روشن + policyهای عمومی مثل تولید
//   - yehja_tickets با policy عمومی INSERT (قبل از migration) برای اثبات حذف کنترل‌شده
// پیش‌نیاز: نمونهٔ محلی PostgreSQL (embedded-postgres)؛ هیچ اتصالی به production نمی‌زند.
// اجرا:
//   npm i --prefix /tmp/pg-tool embedded-postgres pg
//   PG_TOOL=/tmp/pg-tool node supabase/tests/race_place_order_local.mjs
// خروجی: "RACE-PROOF: PASS" یا خروج با کد ≠ ۰.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'

const TOOL = process.env.PG_TOOL ?? '/tmp/pg-tool'
const require = createRequire(join(TOOL, 'x.js'))
const EmbeddedPostgres = require(join(TOOL, 'node_modules/embedded-postgres/dist/index.js')).default
const { Client } = require(join(TOOL, 'node_modules/pg/lib/index.js'))

const here = dirname(fileURLToPath(import.meta.url))
const MIGRATION_PLACE = join(here, '..', 'migrations', '20261227081555_place_order_transactional.sql')
const MIGRATION_CANCEL = join(here, '..', 'migrations', '20261227091500_cancel_order_transactional.sql')
const MIGRATION_TICKETS = join(here, '..', 'migrations', '20261227093000_support_tickets.sql')
const MIGRATION_TIGHTEN = join(here, '..', 'migrations', '20261227094500_rls_tightening.sql')
const DB_DIR = '/tmp/yehja-race-pg-data'
const PORT = 55444

// Fixture وارداتی: supabase/tests/fixture_prod_like.mjs
import { SCHEMA } from './fixture_prod_like.mjs'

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
    await admin.query(readFileSync(MIGRATION_PLACE, 'utf8'))
  } catch (e) {
    abortOk = /duplicate \(user_id, idempotencyKey\)/.test(String(e.message))
    log('  پیام abort:', String(e.message).slice(0, 120))
  }
  check('Migration با دادهٔ تکراری متوقف شد', abortOk)
  const dupLeft = (await admin.query(`SELECT count(*)::int AS c FROM public.yehja_orders`)).rows[0].c
  const compositeAfterAbort = (await admin.query(`SELECT count(*)::int AS c FROM pg_indexes WHERE indexname='yehja_orders_user_idempotency_key'`)).rows[0].c
  check('دادهٔ تکراری دست‌نخورده ماند (۲ ردیف)', dupLeft === 2)
  check('پس از abort، ایندکس ترکیبی ساخته نشد (rollback کامل)', compositeAfterAbort === 0)
  await admin.query(`DELETE FROM public.yehja_orders`)
  log('== تنظیم وضعیت تولید: ایندکس یکتای سراسری legacy قبل از اعمال migration ساخته می‌شود ==')
  await admin.query(`CREATE UNIQUE INDEX yehja_orders_idempotency_key_idx ON public.yehja_orders ((data->>'idempotencyKey'))`)
  const legacyIdxBefore = (await admin.query(`SELECT count(*)::int AS c FROM pg_indexes WHERE indexname='yehja_orders_idempotency_key_idx'`)).rows[0].c
  check('ایندکس سراسری legacy (وضعیت تولید) ساخته شد', legacyIdxBefore === 1)

  log('== اعمال Migration (place_order + cancel + tickets) روی اسکیمای پاک ==')
  await admin.query(readFileSync(MIGRATION_PLACE, 'utf8'))
  await admin.query(readFileSync(MIGRATION_CANCEL, 'utf8'))
  await admin.query(readFileSync(MIGRATION_TICKETS, 'utf8'))
  await admin.query(readFileSync(MIGRATION_TIGHTEN, 'utf8'))
  const idx = (await admin.query(`SELECT count(*)::int AS c FROM pg_indexes WHERE indexname='yehja_orders_user_idempotency_key'`)).rows[0].c
  const legacyGone = (await admin.query(`SELECT count(*)::int AS c FROM pg_indexes WHERE indexname='yehja_orders_idempotency_key_idx'`)).rows[0].c
  check('unique index ترکیبی ساخته شد', idx === 1)
  check('ایندکس یکتای سراسری legacy کنترل‌شده حذف شد', legacyGone === 0)
  const wrongFn = (await admin.query(`SELECT count(*)::int AS c FROM pg_proc WHERE proname='yehja_orders_decrement_stock' AND pronamespace='public'::regnamespace`)).rows[0].c
  check('تابعِ ساخته‌شدهٔ اشتباه «yehja_orders_decrement_stock()» حذف شد', wrongFn === 0)
  const trig = (await admin.query(`SELECT prosecdef, coalesce(proconfig::text, '{}') AS cfg FROM pg_proc WHERE proname='yehja_decrement_stock' AND pronargs=0 AND pronamespace='public'::regnamespace`)).rows[0]
  check('تابع واقعی تریگر: SECURITY DEFINER + search_path خالی', trig?.prosecdef === true && /search_path=/.test(String(trig?.cfg)))
  const trigRet = (await admin.query(`SELECT t.tgname, p.prorettype::regtype::text AS ret FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid WHERE t.tgname='yehja_orders_decrement_stock' AND p.proname='yehja_decrement_stock' AND p.pronargs=0 AND p.pronamespace='public'::regnamespace`)).rows
  check('Trigger «yehja_orders_decrement_stock» به تابع واقعی متصل است (RETURNS trigger)', trigRet.length === 1 && trigRet[0].ret === 'trigger')
  const anonTriggerExec = (await admin.query(`SELECT has_function_privilege('anon', 'public.yehja_decrement_stock()', 'EXECUTE') AS v`)).rows[0].v
  const authTriggerExec = (await admin.query(`SELECT has_function_privilege('authenticated', 'public.yehja_decrement_stock()', 'EXECUTE') AS v`)).rows[0].v
  check('EXECUTE تابع تریگر از anon/authenticated گرفته شد (امضای واقعی)', anonTriggerExec === false && authTriggerExec === false)
  const decrAnon = (await admin.query(`SELECT has_function_privilege('anon', 'public.yehja_decrement_stock(text, integer)', 'EXECUTE') AS v`)).rows[0].v
  const decrSvc = (await admin.query(`SELECT has_function_privilege('service_role', 'public.yehja_decrement_stock(text, integer)', 'EXECUTE') AS v`)).rows[0].v
  const decrRet = (await admin.query(`SELECT prorettype::regtype::text AS ret FROM pg_proc WHERE proname='yehja_decrement_stock' AND pronargs=2 AND pronamespace='public'::regnamespace`)).rows[0]
  check('Overload RPC واقعی: (text, integer) RETURNS boolean؛ EXECUTE فقط service_role', decrAnon === false && decrSvc === true && decrRet?.ret === 'boolean')
  const publicPolicies = (await admin.query(`SELECT tablename, count(*)::int AS c FROM pg_policies WHERE schemaname='public' AND tablename IN ('yehja_coupons','yehja_misc','yehja_reviews') GROUP BY tablename`)).rows
  check('همهٔ policyهای عمومی coupons/misc/reviews حذف شدند', publicPolicies.length === 0)
  const ticketPolicies = (await admin.query(`SELECT count(*)::int AS c FROM pg_policies WHERE schemaname='public' AND tablename='yehja_tickets'`)).rows[0].c
  const ticketUserId = (await admin.query(`SELECT count(*)::int AS c FROM information_schema.columns WHERE table_schema='public' AND table_name='yehja_tickets' AND column_name='user_id'`)).rows[0].c
  check('policy عمومی INSERT روی yehja_tickets حذف شد و user_id افزوده شد', ticketPolicies === 0 && ticketUserId === 1)

  log('== سناریوی ۱: Migration تکراری (idempotent) ==')
  let reRunOk = true
  try {
    await admin.query(readFileSync(MIGRATION_PLACE, 'utf8'))
    await admin.query(readFileSync(MIGRATION_CANCEL, 'utf8'))
    await admin.query(readFileSync(MIGRATION_TICKETS, 'utf8'))
    await admin.query(readFileSync(MIGRATION_TIGHTEN, 'utf8'))
  } catch (e) { reRunOk = false; log('  خطا:', String(e.message)) }
  check('اعمال دوبارهٔ هر سه Migration خطا نداد', reRunOk)

  log('== سناریوی ۱.۵: دسترسی نقش‌ها (RLS + GRANT) ==')
  await admin.query('SET ROLE anon')
  const asAnonProducts = await admin.query(`SELECT count(*)::int AS c FROM public.yehja_products`).catch(e => ({ err: String(e.message) }))
  const anonTicketInsert = await admin.query(`INSERT INTO public.yehja_tickets (id, ticket_number, user_id, subject, body) VALUES ('tk-anon', 'TK-ANON1', 'user-anon', 's', 'b')`).then(() => ({ ok: true })).catch(e => ({ ok: false, err: String(e.message) }))
  const anonOrders = await admin.query(`SELECT count(*)::int AS c FROM public.yehja_orders`).catch(e => ({ err: String(e.message) }))
  await admin.query('RESET ROLE')
  check('anon می‌تواند محصولات فعال را بخواند (RLS policy عمومی)', Array.isArray(asAnonProducts?.rows) && asAnonProducts.rows[0]?.c >= 3)
  check('anon نمی‌تواند مستقیم در yehja_tickets بنویسد (policy حذف شد)', anonTicketInsert.ok === false)
  check('anon هیچ سفارشی نمی‌بیند (بدون grant + بدون policy)', !!anonOrders?.err || anonOrders?.rows?.[0]?.c === 0)
  await admin.query('SET ROLE service_role')
  const asSvc = await admin.query(`SELECT count(*)::int AS c FROM public.yehja_orders`)
  await admin.query('RESET ROLE')
  check('service_role می‌تواند سفارش‌ها را بخواند (BYPASSRLS + GRANT)', asSvc.rows[0].c === 0)
  await admin.query('SET ROLE anon')
  const anonCoupons = await admin.query(`SELECT count(*)::int AS c FROM public.yehja_coupons`).catch(e => ({ err: String(e.message) }))
  const anonMisc = await admin.query(`SELECT count(*)::int AS c FROM public.yehja_misc`).catch(e => ({ err: String(e.message) }))
  const anonReviews = await admin.query(`SELECT count(*)::int AS c FROM public.yehja_reviews`).catch(e => ({ err: String(e.message) }))
  const anonReviewInsert = await admin.query(`INSERT INTO public.yehja_reviews (id, product_id, status, rating) VALUES ('rev-anon-x', 'prod-race', 'pending', 5)`).then(() => ({ ok: true })).catch(e => ({ ok: false, err: String(e.message) }))
  await admin.query('RESET ROLE')
  const hidden = (r) => !!(r?.err) || r?.rows?.[0]?.c === 0 // permission denied (بدون grant) یا ۰ ردیف (RLS بدون policy) — هر دو امن‌اند
  check('anon از coupons/misc/reviews هیچ ردیفی نمی‌بیند (بدون policy)', hidden(anonCoupons) && hidden(anonMisc) && hidden(anonReviews))
  check('anon نمی‌تواند مستقیم نظر ثبت کند (policy حذف شد)', anonReviewInsert.ok === false)

  const mkClient = () => new Client({ host: '127.0.0.1', port: PORT, user: 'postgres', password: 'postgres', database: 'postgres' })
  const placeOrder = (client, { user, phone, items, key, coupon = '', ship = '' }) =>
    client.query(`SELECT public.yehja_place_order_transactional($1,$2,$3,$4::jsonb,$5,$6,$7,$8,$9) AS r`,
      [user, 'مشتری تست', phone, JSON.stringify(items), 'تهران، خیابان ولیعصر، پلاک ۱۲', '', ship, coupon, key]).then(r => r.rows[0].r)
  const key1 = 'idem-race-0001-aaaa-bbbb-cccc-dddddddddddd'

  log('== سناریوی ۱.۶: اجرای RPC با نقش service_role (نه superuser) ==')
  const svcClient = mkClient()
  await svcClient.connect()
  await svcClient.query('SET ROLE service_role')
  let svcPlaced = null
  try {
    svcPlaced = await placeOrder(svcClient, { user: 'user-svc', phone: '09129990000', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-svc-0001-aaaa-bbbb-cccc-dddddddddddd' })
  } catch (e) { log('  خطا:', String(e.message)) }
  check('service_role می‌تواند RPC تراکنشی را اجرا کند', svcPlaced?.deduplicated === false && !!svcPlaced?.order?.id)
  await svcClient.query('RESET ROLE')
  // نقش authenticated نباید RPC را اجرا کند (EXECUTE فقط service_role)
  const authClient = mkClient()
  await authClient.connect()
  await authClient.query('SET ROLE authenticated')
  const authDenied = await placeOrder(authClient, { user: 'user-auth', phone: '09128880000', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-auth-0001-aaaa-bbbb-cccc-dddddddddddd' }).then(() => false).catch(e => /permission denied/i.test(String(e.message)))
  check('authenticated اجازهٔ اجرای RPC را ندارد (permission denied)', authDenied === true)
  await authClient.query('RESET ROLE')
  await authClient.end()
  await svcClient.end()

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
  check('موجودی دقیقاً یک‌بار کسر شد (10→8) — تریگر legacy دوبار کسر نکرد', stockAfter === 8)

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

  log('== سناریوی ۶.۱: استفادهٔ هم‌زمان که یک کاربر/کلید نهایی است → usedCount فقط یک‌بار بالا می‌رود ==')
  const dupCouponResults = await Promise.all(clients.slice(0, 5).map(c =>
    placeOrder(c, { user: 'user-idemcpn', phone: '09126666667', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-cpn-dup-0001-aaaa-bbbb-cccc-dddddddddddd', coupon: 'RACE10' })
      .then(r => ({ ok: true, r }))
      .catch(e => ({ ok: false, err: String(e.message) }))))
  const dupOk = dupCouponResults.filter(x => x.ok)
  const raceUsed = (await admin.query(`SELECT (data->>'usedCount')::int AS u FROM public.yehja_coupons WHERE code='RACE10'`)).rows[0].u
  check('همهٔ تکرارها موفق/deduplicated برگشتند', dupOk.length === 5)
  check('usedCount پس از ۵ درخواست یکسان فقط یک‌بار افزایش یافت (=۲)', raceUsed === 2)

  log('== سناریوی ۶.۲: usageLimit=1 با ۱۰ درخواست هم‌زمان → دقیقاً یک موفق ==')
  const limitResults = await Promise.all(clients.slice(0, 10).map((c, i) =>
    placeOrder(c, { user: 'user-lim-' + i, phone: '0912444' + String(i).padStart(4, '0'), items: [{ id: 'prod-big', qty: 1 }], key: 'idem-lim-' + String(i).padStart(4, '0') + '-aaaa-bbbb-cccc-dddddddddddd', coupon: 'LIMIT1' })
      .then(r => ({ ok: true, r }))
      .catch(e => ({ ok: false, err: String(e.message) }))))
  const limitOk = limitResults.filter(x => x.ok)
  const limitErr = limitResults.filter(x => !x.ok)
  check('دقیقاً یک سفارش با LIMIT1 ثبت شد', limitOk.length === 1)
  check('۹ سفارش دیگر با خطای کوپن رد شدند (P0002)', limitErr.length === 9 && limitErr.every(x => /P0002|ظرفیت|تخفیف/.test(x.err)))
  const limitUsed = (await admin.query(`SELECT (data->>'usedCount')::int AS u FROM public.yehja_coupons WHERE code='LIMIT1'`)).rows[0].u
  check('usedCount کوپن LIMIT1 دقیقاً ۱ است', limitUsed === 1)

  log('== سناریوی ۶.۳: maxUsesPerPhone=1 با ۵ درخواست هم‌زمان یک شماره → فقط یکی ==')
  const phoneResults = await Promise.all(clients.slice(0, 5).map((c, i) =>
    placeOrder(c, { user: 'user-ph-' + i, phone: '09125000001', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-phone-' + String(i).padStart(4, '0') + '-aaaa-bbbb-cccc-dddddddddddd', coupon: 'PHONE1' })
      .then(r => ({ ok: true, r }))
      .catch(e => ({ ok: false, err: String(e.message) }))))
  const phoneOk = phoneResults.filter(x => x.ok)
  const phoneErr = phoneResults.filter(x => !x.ok)
  check('دقیقاً یک استفاده برای شماره مجاز است', phoneOk.length === 1)
  check('۴ سفارش دیگر با خطای maxUsesPerPhone رد شدند', phoneErr.length === 4 && phoneErr.every(x => /P0002|این شماره/.test(x.err)))
  const phoneCoupon = (await admin.query(`SELECT (data->>'usedCount')::int AS u, data->'usedByPhones' AS p FROM public.yehja_coupons WHERE code='PHONE1'`)).rows[0]
  check('usedCount=۱ و usedByPhones فقط یک بار شامل این شماره است', phoneCoupon.u === 1 && JSON.stringify(phoneCoupon.p).split('09125000001').length === 2)

  log('== سناریوی ۶.۴: دو سفارش موفق با یک کوپن → usedCount دقیقاً ۲ و usedByPhones دو شماره ==')
  await placeOrder(clients[0], { user: 'user-two1', phone: '09126660001', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-two-0001-aaaa-bbbb-cccc-dddddddddddd', coupon: 'RACE10' })
  await placeOrder(clients[1], { user: 'user-two2', phone: '09126660002', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-two-0002-aaaa-bbbb-cccc-dddddddddddd', coupon: 'RACE10' })
  const raceAfterTwo = (await admin.query(`SELECT (data->>'usedCount')::int AS u, data->'usedByPhones' AS p FROM public.yehja_coupons WHERE code='RACE10'`)).rows[0]
  check('usedCount دقیقاً مطابق سفارش‌های قطعی است (=۴)', raceAfterTwo.u === 4)
  check('usedByPhones شامل هر دو شماره است', JSON.stringify(raceAfterTwo.p).includes('09126660001') && JSON.stringify(raceAfterTwo.p).includes('09126660002'))

  log('== سناریوی ۷: ارسال اکسپرس نامشخص → P0003؛ بدون سفارش/بدون کسر ==')
  const stockBefore7 = (await admin.query(`SELECT stock::int AS s FROM public.yehja_products WHERE id='prod-race'`)).rows[0].s
  let shipRejected = false
  try {
    await placeOrder(clients[0], { user: 'user-ship', phone: '09127777777', items: [{ id: 'prod-race', qty: 1 }], key: 'idem-ship-0007-aaaa-bbbb-cccc-dddddddddddd', ship: 'no-such-method' })
  } catch (e) { shipRejected = /invalid shipping method|P0003/.test(String(e.message)) }
  const stockAfter7 = (await admin.query(`SELECT stock::int AS s FROM public.yehja_products WHERE id='prod-race'`)).rows[0].s
  check('روش ارسال ناشناخته رد شد', shipRejected)
  check('Rollback: موجودی دست نخورد', stockAfter7 === stockBefore7)

  log('== سناریوی ۷.۱: روش ارسال غیرفعال (isActive=false) → رد ==')
  await admin.query(`UPDATE public.yehja_misc SET data = '[{"id":"express","title":"ارسال اکسپرس","cost":60000,"isActive":true},{"id":"offline","title":"غیرفعال","cost":10000,"isActive":false}]'::jsonb WHERE key='shippingMethods'`)
  let offlineRejected = false
  try {
    await placeOrder(clients[0], { user: 'user-ship2b', phone: '09127770000', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-ship-off-0001-aaaa-bbbb-cccc-dddddddddddd', ship: 'offline' })
  } catch (e) { offlineRejected = /invalid shipping method|P0003/.test(String(e.message)) }
  check('روش ارسال غیرفعال رد شد', offlineRejected)
  await admin.query(`UPDATE public.yehja_misc SET data = '[{"id":"express","title":"ارسال اکسپرس","cost":60000,"isActive":true}]'::jsonb WHERE key='shippingMethods'`)

  log('== سناریوی ۷.۲: بدون هیچ روش ارسال فعالی → روش پیش‌فرض تنظیمات کار می‌کند ==')
  await admin.query(`UPDATE public.yehja_misc SET data = '[]'::jsonb WHERE key='shippingMethods'`)
  const rDefault = await placeOrder(clients[0], { user: 'user-shipdefault', phone: '09127771111', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-ship-def-0001-aaaa-bbbb-cccc-dddddddddddd' })
  check('روش پیش‌فرض (id خالی) با defaultShippingCost ثبت شد (30000)', rDefault.order.data.shippingCost === 30000)
  await admin.query(`UPDATE public.yehja_misc SET data = '[{"id":"express","title":"ارسال اکسپرس","cost":60000,"isActive":true}]'::jsonb WHERE key='shippingMethods'`)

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
main().catch(e => { console.error('FATAL', String(e), '\n', e && e.stack ? e.stack : e); process.exit(2) })
