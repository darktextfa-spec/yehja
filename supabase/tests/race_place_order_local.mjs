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
const MIGRATION_ADMIN_COUPON = join(here, '..', 'migrations', '20261227120000_coupon_admin_update_transactional.sql')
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

  log('== سناریوی ۰.۵: ایندکس ترکیبی با تعریف اشتباه (نام درست، تعریف غلط) + ایندکس قدیمی موجود ⇒ Migration باید abort شود ==')
  await admin.query(`CREATE INDEX yehja_orders_user_idempotency_key ON public.yehja_orders (user_id)`)
  let driftAbort = false
  try {
    await admin.query(readFileSync(MIGRATION_PLACE, 'utf8'))
    log('  خطا: Migration با ایندکس اشتباه اجرا شد (نباید رخ می‌داد)')
  } catch (e) {
    driftAbort = /failed validation/.test(String(e.message))
    log('  پیام abort:', String(e.message).slice(0, 150))
  }
  check('Migration با ایندکس اشتباه متوقف شد', driftAbort === true)
  const legacyAfterDrift = (await admin.query(`SELECT count(*)::int AS c FROM pg_indexes WHERE indexname='yehja_orders_idempotency_key_idx'`)).rows[0].c
  check('ایندکس قدیمی پس از abort دست‌نخورده ماند', legacyAfterDrift === 1)
  await admin.query(`DROP INDEX IF EXISTS public.yehja_orders_user_idempotency_key`)
  const compositeGone = (await admin.query(`SELECT count(*)::int AS c FROM pg_indexes WHERE indexname='yehja_orders_user_idempotency_key'`)).rows[0].c
  check('ایندکس اشتباه حذف شد (اعمال تمیز Migration ممکن شد)', compositeGone === 0)

  log('== اعمال Migration (place_order + cancel + tickets) روی اسکیمای پاک ==')
  await admin.query(readFileSync(MIGRATION_PLACE, 'utf8'))
  await admin.query(readFileSync(MIGRATION_CANCEL, 'utf8'))
  await admin.query(readFileSync(MIGRATION_TICKETS, 'utf8'))
  await admin.query(readFileSync(MIGRATION_TIGHTEN, 'utf8'))
  await admin.query(readFileSync(MIGRATION_ADMIN_COUPON, 'utf8'))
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
    await admin.query(readFileSync(MIGRATION_ADMIN_COUPON, 'utf8'))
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
  // authenticated هم دقیقاً مثل anon: نه خواندن، نه تغییر
  await admin.query('SET ROLE authenticated')
  const authReadCoupons = await admin.query(`SELECT count(*)::int AS c FROM public.yehja_coupons`).catch(e => ({ err: String(e.message), rows: null }))
  const authReadMisc = await admin.query(`SELECT count(*)::int AS c FROM public.yehja_misc`).catch(e => ({ err: String(e.message), rows: null }))
  const authReadReviews = await admin.query(`SELECT count(*)::int AS c FROM public.yehja_reviews`).catch(e => ({ err: String(e.message), rows: null }))
  const authWriteCoupon = await admin.query(`INSERT INTO public.yehja_coupons (id, code, is_active, data) VALUES ('cpn-auth-x', 'AUTHX', true, '{}')`).then(() => ({ ok: true })).catch(e => ({ ok: false, err: String(e.message) }))
  // روی کلیدِ ناموجود اجرا می‌شود تا حتی در سناریوی تئوریکِ داشتن مجوز هم دادهٔ واقعی دست نخورد؛ انتظار خطای مجوز است
  const authUpdateMisc = await admin.query(`UPDATE public.yehja_misc SET data = '{}'::jsonb WHERE key = 'no-such-key-rls-test'`).then(() => ({ ok: true, rowCount: -1 })).catch(e => ({ ok: false, err: String(e.message) }))
  const authDeleteReview = await admin.query(`DELETE FROM public.yehja_reviews WHERE id = 'rev-anon-x'`).then(() => ({ ok: true })).catch(e => ({ ok: false, err: String(e.message) }))
  await admin.query('RESET ROLE')
  check('authenticated از coupons/misc/reviews هیچ ردیفی نمی‌بیند', hidden(authReadCoupons) && hidden(authReadMisc) && hidden(authReadReviews))
  check('authenticated نمی‌تواند در coupons بنویسد', authWriteCoupon.ok === false)
  check('authenticated نمی‌تواند misc را تغییر دهد', authUpdateMisc.ok === false)
  check('authenticated نمی‌تواند reviews را حذف کند', authDeleteReview.ok === false)
  // service_role همچنان دسترسی کامل دارد (نوشتن + خواندن + حذف دادهٔ موقتی)
  await admin.query('SET ROLE service_role')
  const svcTmp = await admin.query(`INSERT INTO public.yehja_coupons (id, code, is_active, data) VALUES ('cpn-svc-tmp', 'SVCTMP1', true, '{"type":"percent","value":5,"usedByPhones":[]}')`).then(() => ({ ok: true })).catch(e => ({ ok: false, err: String(e.message) }))
  const svcRead = await admin.query(`SELECT count(*)::int AS c FROM public.yehja_coupons WHERE code = 'SVCTMP1'`).catch(e => ({ err: String(e.message) }))
  const svcUpdate = await admin.query(`UPDATE public.yehja_coupons SET data = jsonb_set(data, '{usedCount}', '1') WHERE code = 'SVCTMP1'`).then(() => ({ ok: true })).catch(e => ({ ok: false, err: String(e.message) }))
  const svcReview = await admin.query(`INSERT INTO public.yehja_reviews (id, product_id, status, rating, data) VALUES ('rev-svc-tmp', 'prod-race', 'approved', 5, '{"title":"t","body":"b","userName":"تست"}')`).then(() => ({ ok: true })).catch(e => ({ ok: false, err: String(e.message) }))
  const svcMisc = await admin.query(`INSERT INTO public.yehja_misc (key, data) VALUES ('rls-tmp-check', '{"v":1}')`).then(() => ({ ok: true })).catch(e => ({ ok: false, err: String(e.message) }))
  await admin.query('RESET ROLE')
  const svcCleanup = await admin.query(`DELETE FROM public.yehja_coupons WHERE code = 'SVCTMP1'`).then(() => admin.query(`DELETE FROM public.yehja_reviews WHERE id = 'rev-svc-tmp'`)).then(() => admin.query(`DELETE FROM public.yehja_misc WHERE key = 'rls-tmp-check'`)).then(() => ({ ok: true })).catch(e => ({ ok: false, err: String(e.message) }))
  check('service_role در coupons/misc/reviews می‌نویسد و می‌خواند', svcTmp.ok === true && svcRead?.rows?.[0]?.c === 1 && svcUpdate.ok === true && svcReview.ok === true && svcMisc.ok === true)
  check('دادهٔ موقتی تست RLS پاک شد', svcCleanup.ok === true)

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

  log('== سناریوی ۶.۵: maxUsesPerPhone=2 → دو استفادهٔ متوالی مجاز، سومی رد می‌شود ==')
  const m2p1 = await placeOrder(clients[0], { user: 'user-max2-a', phone: '09129998877', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-max2-0001-aaaa-bbbb-cccc-dddddddddddd', coupon: 'MAX2' })
  const m2p2 = await placeOrder(clients[1], { user: 'user-max2-b', phone: '09129998877', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-max2-0002-aaaa-bbbb-cccc-dddddddddddd', coupon: 'MAX2' })
  let m2p3 = null
  try {
    await placeOrder(clients[2], { user: 'user-max2-c', phone: '09129998877', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-max2-0003-aaaa-bbbb-cccc-dddddddddddd', coupon: 'MAX2' })
  } catch (e) { m2p3 = String(e.message) }
  const max2row = (await admin.query(`SELECT (data->>'usedCount')::int AS u, jsonb_array_length(coalesce(data->'usedByPhones','[]'::jsonb)) AS n, data->'usedByPhones' AS p FROM public.yehja_coupons WHERE code='MAX2'`)).rows[0]
  check('دو استفادهٔ اول با MAX2 موفق شدند', m2p1.deduplicated === false && m2p2.deduplicated === false)
  check('استفادهٔ سوم با MAX2 رد شد (P0002)', !!m2p3 && /P0002|قبلاً برای این شماره/.test(m2p3))
  check('usedByPhones دو occurrence برای این شماره دارد', max2row.n === 2 && JSON.stringify(max2row.p).split('09129998877').length === 3)
  check('usedCount MAX2 دقیقاً ۲ است', max2row.u === 2)

  log('== سناریوی ۶.۶: maxUsesPerPhone=3 → سه استفادهٔ متوالی مجاز، چهارمی رد می‌شود ==')
  let max3ok = 0
  for (let i = 1; i <= 3; i++) {
    const r = await placeOrder(clients[i - 1], { user: 'user-max3-' + i, phone: '09129996655', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-max3-000' + i + '-aaaa-bbbb-cccc-dddddddddddd', coupon: 'MAX3' })
    if (r.deduplicated === false) max3ok++
  }
  let m3p4 = null
  try {
    await placeOrder(clients[3], { user: 'user-max3-4', phone: '09129996655', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-max3-0004-aaaa-bbbb-cccc-dddddddddddd', coupon: 'MAX3' })
  } catch (e) { m3p4 = String(e.message) }
  const max3row = (await admin.query(`SELECT (data->>'usedCount')::int AS u FROM public.yehja_coupons WHERE code='MAX3'`)).rows[0]
  check('سه استفادهٔ اول با MAX3 موفق شدند', max3ok === 3)
  check('استفادهٔ چهارم با MAX3 رد شد (P0002)', !!m3p4 && /P0002|قبلاً برای این شماره/.test(m3p4))
  check('usedCount MAX3 دقیقاً ۳ است', max3row.u === 3)

  log('== سناریوی ۶.۷: eviction تاریخچهٔ قدیمی — شمارندهٔ پایدار حفظ می‌شود ==')
  const persistBase = (await admin.query(`SELECT (data->>'usedCount')::int AS u, jsonb_array_length(data->'usedByPhones') AS n, (data ? 'usedByPhoneCounts') AS has_counts FROM public.yehja_coupons WHERE code='EVICT'`)).rows[0]
  check('کوپن EVICT با ۱۰۰۰ ورود قدیمی، usedCount=۱۰۰۰ و بدون شمارنده seed شد', persistBase.u === 1000 && persistBase.n === 1000 && persistBase.has_counts === false)
  // استفادهٔ دومِ شماره سرشناس — باید مجاز باشد
  const evA = await placeOrder(clients[0], { user: 'user-evict-a', phone: '09120001111', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-evict-a-0001-aaaa-bbbb-cccc-dddddddddddd', coupon: 'EVICT' })
  check('استفادهٔ دوم شماره سرشناس مجاز شد', evA.deduplicated === false)
  const evAfterA = (await admin.query(`SELECT (data->'usedByPhoneCounts'->>'09120001111')::int AS pc, (data->>'usedCount')::int AS u, jsonb_array_length(data->'usedByPhones') AS n FROM public.yehja_coupons WHERE code='EVICT'`)).rows[0]
  check('شمارندهٔ پایدار شماره سرشناس ۲ شد (۱ قدیمی + ۱ جدید)', evAfterA.pc === 2)
  check('usedCount به ۱۰۰۱ رسید', evAfterA.u === 1001)
  check('آرایهٔ قدیمی بریده شد (۱۰۰۰ ورود)', evAfterA.n === 1000)
  // چند استفادهٔ دیگر برای eviction کامل occurrence اولیهٔ شماره سرشناس
  const evB = await placeOrder(clients[1], { user: 'user-evict-b', phone: '09123332211', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-evict-b-0001-aaaa-bbbb-cccc-dddddddddddd', coupon: 'EVICT' })
  check('استفادهٔ شماره غیرسرشناس موفق بود', evB.deduplicated === false)
  const evC = await placeOrder(clients[2], { user: 'user-evict-c', phone: '09120000500', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-evict-c-0001-aaaa-bbbb-cccc-dddddddddddd', coupon: 'EVICT' })
  check('استفادهٔ شماره seed با ۱ occurrence قدیمی مجاز بود', evC.deduplicated === false)
  const evAfterC = (await admin.query(`SELECT (data->'usedByPhoneCounts'->>'09120000500')::int AS pc, (data->>'usedCount')::int AS u FROM public.yehja_coupons WHERE code='EVICT'`)).rows[0]
  check('شمارندهٔ شماره seed از ۱-occurrence قدیمی ۱+۱=۲ شد', evAfterC.pc === 2)
  check('usedCount دقیقاً ۱۰۰۳ است (= ۱۰۰۰ + ۳ استفادهٔ موفق)', evAfterC.u === 1003)
  const evLegacy = (await admin.query(`SELECT count(*)::int AS c FROM jsonb_array_elements_text((SELECT data->'usedByPhones' FROM public.yehja_coupons WHERE code='EVICT')) t(p) WHERE p='09120001111'`)).rows[0].c
  check('occurrence اولیهٔ شماره سرشناس از آرایهٔ قدیمی eviction شد (≤ ۱ occurrence اخیر)', evLegacy <= 1)
  // استفادهٔ سوم شماره سرشناس — باید رد شود، حتی با نبود occurrence قدیمی
  let evD = null
  try {
    await placeOrder(clients[3], { user: 'user-evict-d', phone: '09120001111', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-evict-d-0001-aaaa-bbbb-cccc-dddddddddddd', coupon: 'EVICT' })
  } catch (e) { evD = String(e.message) }
  check('استفادهٔ سوم شماره سرشناس با P0002 رد شد', !!evD && /P0002|قبلاً برای این شماره/.test(evD))
  const evAfterD = (await admin.query(`SELECT (data->'usedByPhoneCounts'->>'09120001111')::int AS pc, (data->>'usedCount')::int AS u FROM public.yehja_coupons WHERE code='EVICT'`)).rows[0]
  check('پس از رد: شمارنده و usedCount تغییر نکردند (۲ و ۱۰۰۳)', evAfterD.pc === 2 && evAfterD.u === 1003)
  // شماره seed هم اکنون در سقف ۲ است
  let evE = null
  try {
    await placeOrder(clients[4], { user: 'user-evict-e', phone: '09120000500', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-evict-e-0001-aaaa-bbbb-cccc-dddddddddddd', coupon: 'EVICT' })
  } catch (e) { evE = String(e.message) }
  check('استفادهٔ سوم شماره seed با P0002 رد شد', !!evE && /P0002|قبلاً برای این شماره/.test(evE))

  log('== سناریوی ۶.۸: ارتقای کوپن legacy (usedByPhones بدون usedByPhoneCounts) ==')
  let ug2 = null
  try {
    await placeOrder(clients[0], { user: 'user-upg-2', phone: '09121234567', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-upg2-0001-aaaa-bbbb-cccc-dddddddddddd', coupon: 'UPGD2' })
  } catch (e) { ug2 = String(e.message) }
  check('کوپن legacy با ۲ occurrence و سقف ۲ ⇒ استفادهٔ جدید رد می‌شود (P0002)', !!ug2 && /P0002|قبلاً برای این شماره/.test(ug2))
  const ug3a = await placeOrder(clients[1], { user: 'user-upg-3a', phone: '09121234567', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-upg3a-0001-aaaa-bbbb-cccc-dddddddddddd', coupon: 'UPGD3' })
  check('کوپن legacy با ۲ occurrence و سقف ۳ ⇒ اولین استفادهٔ جدید مجاز است', ug3a.deduplicated === false)
  const ug3counts = (await admin.query(`SELECT (data->'usedByPhoneCounts'->>'09121234567')::int AS pc, (data->>'usedCount')::int AS u FROM public.yehja_coupons WHERE code='UPGD3'`)).rows[0]
  check('شمارندهٔ ارتقایافته ۳ شد (۲ قدیمی + ۱ جدید) و usedCount=۳', ug3counts.pc === 3 && ug3counts.u === 3)
  let ug3b = null
  try {
    await placeOrder(clients[2], { user: 'user-upg-3b', phone: '09121234567', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-upg3b-0001-aaaa-bbbb-cccc-dddddddddddd', coupon: 'UPGD3' })
  } catch (e) { ug3b = String(e.message) }
  check('کوپن ارتقایافته در سقف ⇒ استفادهٔ بعدی رد می‌شود (P0002)', !!ug3b && /P0002|قبلاً برای این شماره/.test(ug3b))

  log('== سناریوی ۶.۹: شمارنده‌های خراب کوپن ⇒ quote و consume هر دو fail-closed (رد، هرگز صفر تلقی نمی‌شوند) ==')
  const corruptCases = [
    ['NEGCNT', '09121234567'],   // usedByPhoneCounts[key] = -1
    ['FLOATCNT', '09121234567'], // 2.5
    ['STRCNT', '09121234567'],   // "abc"
    ['OVRCNT', '09121234567'],   // 1000001 (خارج از محدوده)
    ['OTHERBAD', '09121234567'], // کلیدِ نامربوطِ خراب (شمارهٔ دیگر) — کل map اعتبارسنجی می‌شود
    ['MAPBAD', '09121234567'],   // usedByPhoneCounts خودش array است نه object
    ['USEDNEG', '09129999991'],  // usedCount = -1
    ['USEDFLOAT', '09129999992'],// usedCount = 1.5
    ['USEDSTR', '09129999993'],  // usedCount = "abc"
    ['USEDOVER', '09129999994'], // usedCount = 2147483649 (overflow)
  ]
  for (const [code, phone] of corruptCases) {
    const q = await admin.query(`SELECT public.yehja_quote_coupon($1, 100000, $2) AS r`, [code, phone])
    const qr = q.rows[0].r
    check(`quote(${code}) رد می‌کند (ok:false)`, qr && qr.ok === false)
    let placeErr = null
    try {
      await placeOrder(clients[0], { user: 'user-corrupt-' + code, phone, items: [{ id: 'prod-big', qty: 1 }], key: 'idem-corrupt-' + code.toLowerCase() + '-0001-aaaa-bbbb-cccc-dddddddddddd', coupon: code })
    } catch (e) { placeErr = String(e.message) }
    check(`سفارش با ${code} با خطای P0002 رد شد`, !!placeErr && /P0002|قابل استفاده نیست/.test(placeErr))
    const left = (await admin.query(`SELECT (data->>'usedCount')::text AS u, (data ? 'usedByPhoneCounts') AS has_counts FROM public.yehja_coupons WHERE code=$1`, [code])).rows[0]
    // usedCount خراب باید دقیقاً همان مقدار خراب بماند (نه صفر)؛ شمارنده‌ها هم
    if (code.startsWith('USE')) {
      check(`usedCount خراب در ${code} پس از رد، دست‌نخورده ماند (نه صفر شد)`, left.u === (code === 'USEDNEG' ? '-1' : code === 'USEDFLOAT' ? '1.5' : code === 'USEDSTR' ? 'abc' : '2147483649'))
    }
  }
  // سناریوی ۶.۹-ب: usedByPhones موجود ولی خراب + شمارندهٔ خراب با maxUsesPerPhone=0 ⇒ quote و consume هر دو fail-closed
  const usedPhonesBad = [
    ['PHNULL', '09121234567'],   // usedByPhones: null
    ['PHSTR', '09121234567'],    // usedByPhones: "corrupted-history"
    ['PHOBJ', '09121234567'],    // usedByPhones: object
    ['PHNSTR', '09121234567'],   // usedByPhones: [123, ...] کلیدِ نادرستِ غیررشته‌ای
    ['ZEROBAD', '09121234567'],  // maxUsesPerPhone=0 + شمارندهٔ منفی در نقشه
    ['ZEROBAD2', '09121234567'], // بدون سقف هر شماره + شمارندهٔ کسری در نقشه
    ['ZEROBAD3', '09121234567'], // maxUsesPerPhone=0 + usedByPhones رشته‌ای
  ]
  for (const [code, phone] of usedPhonesBad) {
    const q = await admin.query(`SELECT public.yehja_quote_coupon($1, 100000, $2) AS r`, [code, phone])
    const qr = q.rows[0].r
    check(`quote(${code}) رد می‌کند (ok:false؛ مستقل از سقف)`, qr && qr.ok === false)
    let placeErr = null
    try {
      await placeOrder(clients[0], { user: 'user-uphones-' + code, phone, items: [{ id: 'prod-big', qty: 1 }], key: 'idem-uphones-' + code.toLowerCase() + '-0001-aaaa-bbbb-cccc-dddddddddddd', coupon: code })
    } catch (e) { placeErr = String(e.message) }
    check(`سفارش با ${code} با خطای P0002 رد شد (رفتار یکسان quote/consume)`, !!placeErr && /P0002|قابل استفاده نیست/.test(placeErr))
  }
  // سناریوی ۶.۹-ج: مرز کران‌ها — quote و consume هم‌راستا رد می‌کنند؛ داده پس از رد byte-identical می‌ماند
  const bndBefore = (await admin.query(`SELECT data FROM public.yehja_coupons WHERE code='BNDCNT'`)).rows[0].data
  const bndQuoteA = await admin.query(`SELECT public.yehja_quote_coupon('BNDCNT', 100000, '09121234567') AS r`)
  check('quote مرزی BNDCNT رد می‌کند (۱٬۰۰۰٬۰۰۰ = سقف فنی؛ رفتار consume)', bndQuoteA.rows[0].r?.ok === false)
  let bndErrA = null
  try {
    await placeOrder(clients[2], { user: 'user-bndcnt', phone: '09121234567', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-bndcnt-0001-aaaa-bbbb-cccc-dddddddddddd', coupon: 'BNDCNT' })
  } catch (e) { bndErrA = String(e.message) }
  check('سفارش با BNDCNT با خطای P0002 رد شد (عبور از ۱٬۰۰۰٬۰۰۰ مجاز نیست)', !!bndErrA && /P0002|قابل استفاده نیست/.test(bndErrA))
  const bndAfter = (await admin.query(`SELECT data FROM public.yehja_coupons WHERE code='BNDCNT'`)).rows[0].data
  check('پس از رد مرزی BNDCNT: کل data دقیقاً مثل قبل است (snapshot برابری)', JSON.stringify(bndAfter) === JSON.stringify(bndBefore))
  // شمارهٔ دیگر با شمارندهٔ کم واقعاً سفارش می‌دهد و شمارندهٔ خودش ساخته می‌شود؛ کلید سقف‌دار دست‌نخورده می‌ماند
  const bndBOrder = await placeOrder(clients[3], { user: 'user-bndcnt-b', phone: '09121111111', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-bndcnt-b-0001-aaaa-bbbb-cccc-dddddddddddd', coupon: 'BNDCNT' })
  check('شمارهٔ دیگر با BNDCNT واقعاً سفارش ثبت کرد', bndBOrder.deduplicated === false)
  const bndRowC = (await admin.query(`SELECT (data->'usedByPhoneCounts'->>'09121111111')::int AS pb, (data->'usedByPhoneCounts'->>'09121234567')::int AS pc, (data->>'usedCount')::int AS u FROM public.yehja_coupons WHERE code='BNDCNT'`)).rows[0]
  check('شمارندهٔ شمارهٔ جدید ۱ و کلید سقف‌دار ۱٬۰۰۰٬۰۰۰ و usedCount ۱٬۰۰۰٬۰۰۰ شد', bndRowC.pb === 1 && bndRowC.pc === 1000000 && bndRowC.u === 1000000)
  const bndFullBefore = (await admin.query(`SELECT data FROM public.yehja_coupons WHERE code='BNDFULL'`)).rows[0].data
  const bndQuoteFull = await admin.query(`SELECT public.yehja_quote_coupon('BNDFULL', 100000, '09121234567') AS r`)
  check('quote مرزی BNDFULL رد می‌کند (int4 max = سقف فنی؛ رفتار consume)', bndQuoteFull.rows[0].r?.ok === false)
  let bndErrB = null
  try {
    await placeOrder(clients[2], { user: 'user-bndfull', phone: '09127770009', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-bndfull-0001-aaaa-bbbb-cccc-dddddddddddd', coupon: 'BNDFULL' })
  } catch (e) { bndErrB = String(e.message) }
  check('سفارش با BNDFULL با خطای P0002 رد شد (overflow مجاز نیست)', !!bndErrB && /P0002|قابل استفاده نیست/.test(bndErrB))
  const bndFullAfter = (await admin.query(`SELECT data FROM public.yehja_coupons WHERE code='BNDFULL'`)).rows[0].data
  check('پس از رد مرزی BNDFULL: کل data دقیقاً مثل قبل است (snapshot برابری)', JSON.stringify(bndFullAfter) === JSON.stringify(bndFullBefore))
  // RPC مدیریتی: usageLimit=۲٬۰۰۰٬۰۰۰ (بالای یک‌میلیون ولی زیر int4) اکنون پذیرفته می‌شود؛ بالای int4 رد می‌شود
  const adminLimitOk = await admin.query(`SELECT public.yehja_admin_update_coupon('cpn-1', NULL, jsonb_build_object('usageLimit', 2000000)) AS r`)
  check('RPC: usageLimit=۲٬۰۰۰٬۰۰۰ پذیرفته شد (int4)', adminLimitOk.rows[0].r?.ok === true)
  const limitRow = (await admin.query(`SELECT (data->>'usageLimit')::bigint AS u FROM public.yehja_coupons WHERE id='cpn-1'`)).rows[0]
  check('usageLimit ثبت‌شده برابر ۲٬۰۰۰٬۰۰۰ است', Number(limitRow.u) === 2000000)
  await admin.query(`SELECT public.yehja_admin_update_coupon('cpn-1', NULL, jsonb_build_object('usageLimit', 100))`)
  let overLimitErr = null
  try {
    await admin.query(`SELECT public.yehja_admin_update_coupon('cpn-1', NULL, jsonb_build_object('usageLimit', 2147483648)) AS r`)
  } catch (e) { overLimitErr = String((e && e.code) || e.message) }
  check('RPC: usageLimit=۲٬۱۴۷٬۴۸۳٬۶۴۸ رد شد (P0013)', !!overLimitErr && /P0013/.test(overLimitErr))
  // toggle روی کوپن با usedByPhones خراب ⇒ P0012 (عدم صفرسازی سابقه)
  let phToggleErr = null
  try {
    await admin.query(`SELECT public.yehja_admin_update_coupon('cpn-phstr', NULL, '{"isActive": false}'::jsonb) AS r`)
  } catch (e) { phToggleErr = String(e.message) }
  check('toggle روی usedByPhones خراب ⇒ خطای P0012', !!phToggleErr && /P0012|corrupt/.test(phToggleErr))
  // ذخیرهٔ کوپن با usedByPhones خراب ⇒ P0012
  let phSaveErr = null
  try {
    await admin.query(`SELECT public.yehja_admin_update_coupon('cpn-phnonstr', NULL, '{"title": "x"}'::jsonb) AS r`)
  } catch (e) { phSaveErr = String((e && e.code) || e.message) }
  check('save روی usedByPhones خراب ⇒ خطای P0012', !!phSaveErr && /P0012|corrupt|non-string/.test(phSaveErr))
  // کوپن legacy سالم با سقف ۰ (بدون maxUsesPerPhone) همچنان کار می‌کند
  await admin.query(`INSERT INTO public.yehja_coupons (id, code, is_active, data) VALUES ('cpn-zerofixed', 'ZEROFIX', true, '{"type":"percent","value":10,"usedCount":0,"minOrderAmount":0,"usedByPhones":["09127770001"]}'::jsonb) ON CONFLICT (id) DO NOTHING`)
  const zerofix = await placeOrder(clients[1], { user: 'user-zerofix', phone: '09127770002', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-zerofix-0001-aaaa-bbbb-cccc-dddddddddddd', coupon: 'ZEROFIX' })
  check('کوپن سالم بدون سقف هر شماره مصرف شد', zerofix.deduplicated === false)
  // سفارش موفق با کوپن سالم GOODC (۱ مصرف قبلی + شمارندهٔ ۱)
  const goodc = await placeOrder(clients[5], { user: 'user-goodc', phone: '09121234567', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-goodc-0001-aaaa-bbbb-cccc-dddddddddddd', coupon: 'GOODC' })
  check('کوپن سالم GOODC مصرف شد (deduplicated=false)', goodc.deduplicated === false)
  const goodcRow = (await admin.query(`SELECT (data->>'usedCount')::int AS u, (data->'usedByPhoneCounts'->>'09121234567')::int AS pc FROM public.yehja_coupons WHERE code='GOODC'`)).rows[0]
  check('GOODC: usedCount از ۱ به ۲ و شمارنده به ۲ رسید', goodcRow.u === 2 && goodcRow.pc === 2)

  log('== سناریوی ۶.۱۰: مسیر مدیریت اتمیک (yehja_admin_update_coupon) در برابر ثبت سفارش هم‌زمان ==')
  // toggle/save با قفل ردیف + ادغام روی نسخهٔ تازه ⇒ هیچ مصرفی از دست نمی‌رود
  const titleSet = (t) => admin.query(`SELECT public.yehja_admin_update_coupon('cpn-conc', NULL, jsonb_build_object('title', $1::text)) AS r`, [t]).then(r => r.rows[0].r)
  const concPhone = (i) => '0912800' + String(i).padStart(4, '0')
  const concClients = []
  for (let i = 0; i < 6; i++) { const c = mkClient(); await c.connect(); concClients.push(c) }
  const orderBurst = []
  const adminBurst = []
  for (let i = 0; i < 6; i++) {
    orderBurst.push(placeOrder(concClients[i], { user: 'user-conc-' + i, phone: concPhone(i), items: [{ id: 'prod-big', qty: 1 }], key: 'idem-conc-' + String(i).padStart(4, '0') + '-aaaa-bbbb-cccc-dddddddddddd', coupon: 'CONCC' }).catch(e => ({ error: String(e.message) })))
  }
  for (let i = 0; i < 4; i++) adminBurst.push(titleSet('عنوان-هم‌زمان-' + i))
  const concResults = await Promise.all([...orderBurst, ...adminBurst])
  for (const c of concClients) await c.end()
  const concErrors = concResults.filter(r => r && r.error)
  const adminResults = concResults.slice(6)
  const adminOk = adminResults.every(r => r && r.ok === true)
  const concRow = (await admin.query(`SELECT (data->>'usedCount')::int AS u FROM public.yehja_coupons WHERE code='CONCC'`)).rows[0]
  const concPhones = (await admin.query(`SELECT count(*)::int AS c FROM public.yehja_coupons c, jsonb_object_keys(coalesce(c.data->'usedByPhoneCounts', '{}'::jsonb)) WHERE c.code='CONCC'`)).rows[0].c
  check('هیچ به‌روزرسانی مدیریتی شکست نخورد (۴/۴ ok)', adminOk)
  check('usedCount نهایی دقیقاً ۶ است (هیچ مصرفی گم نشد)', concRow.u === 6)
  check('همهٔ ۶ شمارنده ثبت شدند', concPhones === 6)
  check('هیچ خطای سفارشی رخ نداد', concErrors.length === 0)
  // شمارنده‌های مصرف همچنان صحیح‌اند و admin هیچ‌کدام را بازنویسی نکرد
  const concCounts = (await admin.query(`SELECT jsonb_typeof(data->'usedByPhoneCounts') AS t, (SELECT coalesce(sum(value::text::int),0) FROM jsonb_each(data->'usedByPhoneCounts')) AS total FROM public.yehja_coupons WHERE code='CONCC'`)).rows[0]
  check('مجموع شمارنده‌ها = ۶ و ساختار object است', concCounts.t === 'object' && Number(concCounts.total) === 6)
  // گارد expected_used_count: تطبیق دقیق موفق؛ عدم تطبیق ⇒ P0011
  const okGuard = await admin.query(`SELECT public.yehja_admin_update_coupon('cpn-conc', $1, jsonb_build_object('maxDiscountAmount', 10000)) AS r`, [concRow.u])
  check('expected_used_count درست ⇒ ok', okGuard.rows[0].r?.ok === true)
  let guardErr = null
  try {
    await admin.query(`SELECT public.yehja_admin_update_coupon('cpn-conc', $1, jsonb_build_object('maxDiscountAmount', 20000)) AS r`, [concRow.u + 999])
  } catch (e) { guardErr = String(e.message) }
  check('expected_used_count اشتباه ⇒ خطای P0011', !!guardErr && /P0011|changed concurrently/.test(guardErr))
  // کلید مصرفی ممنوع ⇒ P0013
  let forbiddenErr = null
  try {
    await admin.query(`SELECT public.yehja_admin_update_coupon('cpn-conc', NULL, '{"usedCount": 0}'::jsonb) AS r`)
  } catch (e) { forbiddenErr = String(e.message) }
  check('ارسال usedCount از طرف فراخواننده ⇒ خطای P0013', !!forbiddenErr && /P0013|must not contain usage-tracking/.test(forbiddenErr))
  // دادهٔ مصرفی خراب موجود ⇒ P0012 (toggle روی کوپن خراب)
  let corruptErr = null
  try {
    await admin.query(`SELECT public.yehja_admin_update_coupon('cpn-negcnt', NULL, '{"isActive": false}'::jsonb) AS r`)
  } catch (e) { corruptErr = String(e.message) }
  check('toggle روی کوپن خراب ⇒ خطای P0012 (نه صفر کردن داده)', !!corruptErr && /out of range|corrupt|P0012/.test(corruptErr))
  // toggle روی کوپن سالم: شمارنده‌ها حفظ می‌شوند
  const togGood = await admin.query(`SELECT public.yehja_admin_update_coupon('cpn-goodc', NULL, '{"isActive": false}'::jsonb) AS r`)
  check('toggle سالم ok شد', togGood.rows[0].r?.ok === true)
  const togRow = (await admin.query(`SELECT is_active, (data->>'usedCount')::int AS u, (data->'usedByPhoneCounts'->>'09121234567')::int AS pc FROM public.yehja_coupons WHERE code='GOODC'`)).rows[0]
  check('toggle: is_active=false و usedCount=۲ و شمارنده=۲ (حفظ شد)', togRow.is_active === false && togRow.u === 2 && togRow.pc === 2)
  await admin.query(`SELECT public.yehja_admin_update_coupon('cpn-goodc', NULL, '{"isActive": true}'::jsonb)`)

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
