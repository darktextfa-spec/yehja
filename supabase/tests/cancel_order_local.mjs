// اثبات تراکنشی‌بودن لغو سفارش روی PostgreSQL واقعی — نه stub/mock.
// Fixture: supabase/tests/fixture_prod_like.mjs (مطابق دقیق Production: Trigger → public.yehja_decrement_stock() بدون آرگومان؛ Overload (p_id text, p_qty integer) RETURNS boolean)؛ اتصال به production ندارد.
// اجرا:
//   PG_TOOL=/tmp/pg-tool node supabase/tests/cancel_order_local.mjs
// خروجی: "CANCEL-PROOF: PASS" یا خروج با کد ≠ ۰.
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
const DB_DIR = '/tmp/yehja-cancel-pg-data'
const PORT = 55446

const log = (...a) => console.log(...a)
let failures = 0
const check = (name, cond) => { log((cond ? '  ✓' : '  ✗ FAIL') + ' ' + name); if (!cond) failures++ }

async function main() {
  log('== راه‌اندازی کلاستر PostgreSQL دورریختنی ==')
  const { rmSync } = await import('node:fs')
  try { rmSync(DB_DIR, { recursive: true, force: true }) } catch {}
  const pg = new EmbeddedPostgres({ databaseDir: DB_DIR, user: 'postgres', password: 'postgres', port: PORT, persistent: false, autoRehydrateSymlinks: true })
  await pg.initialise()
  await pg.start()
  const admin = new Client({ host: '127.0.0.1', port: PORT, user: 'postgres', password: 'postgres', database: 'postgres' })
  await admin.connect()
  const { SCHEMA } = await import('./fixture_prod_like.mjs')
  await admin.query(SCHEMA)
  // وضعیت تولید: ایندکس سراسری legacy قبل از migration
  await admin.query(`CREATE UNIQUE INDEX yehja_orders_idempotency_key_idx ON public.yehja_orders ((data->>'idempotencyKey'))`)
  await admin.query(readFileSync(MIGRATION_PLACE, 'utf8'))
  await admin.query(readFileSync(MIGRATION_CANCEL, 'utf8'))
  await admin.query(readFileSync(MIGRATION_TICKETS, 'utf8'))
  await admin.query(readFileSync(MIGRATION_TIGHTEN, 'utf8'))
  log('== Migrationها اعمال شدند (place + cancel + tickets + rls) ==')

  const mkClient = () => new Client({ host: '127.0.0.1', port: PORT, user: 'postgres', password: 'postgres', database: 'postgres' })
  const placeOrder = (client, { user, phone, items, key }) =>
    client.query(`SELECT public.yehja_place_order_transactional($1,$2,$3,$4::jsonb,$5,$6,$7,$8,$9) AS r`,
      [user, 'مشتری تست', phone, JSON.stringify(items), 'تهران، ولیعصر، پلاک ۱۲', '', '', '', key]).then(r => r.rows[0].r)
  const cancelOrder = (client, id) =>
    client.query(`SELECT public.yehja_cancel_order($1) AS r`, [id]).then(r => r.rows[0].r)
  const svc = mkClient(); await svc.connect(); await svc.query('SET ROLE service_role')
  const svcPlace = (a) => placeOrder(svc, a)
  const svcCancel = (id) => cancelOrder(svc, id)
  const superCancel = (id) => cancelOrder(admin, id)

  log('== سناریوی ۱: لغو سفارش پردازش‌نشده → موجودی برمی‌گردد و status=cancelled ==')
  const p1 = await svcPlace({ user: 'c-user-1', phone: '09120000001', items: [{ id: 'prod-big', qty: 1 }, { id: 'prod-race', qty: 2 }], key: 'idem-cancel-0001-aaaa-bbbb-cccc-dddddddddddd' })
  const o1 = p1.order.id
  const st1Before = (await admin.query(`SELECT stock::int AS s FROM public.yehja_products WHERE id='prod-race'`)).rows[0].s
  const c1 = await svcCancel(o1)
  check('لغو با restocked=۲ برگشت', c1.deduplicated === false && c1.restocked === 2)
  const o1Row = (await admin.query(`SELECT status FROM public.yehja_orders WHERE id=$1`, [o1])).rows[0]
  const st1After = (await admin.query(`SELECT stock::int AS s FROM public.yehja_products WHERE id='prod-race'`)).rows[0].s
  check('وضعیت سفارش cancelled شد', o1Row.status === 'cancelled')
  check('موجودی هر دو قلم برگردانده شد (prod-race +۲)', st1After === st1Before + 2)

  log('== سناریوی ۲: لغو تکراری → بدون برگشت مجدد موجودی ==')
  const c2 = await svcCancel(o1)
  check('لغو تکراری deduplicated=true و restocked=۰ برگشت', c2.deduplicated === true && c2.restocked === 0)
  const st2After = (await admin.query(`SELECT stock::int AS s FROM public.yehja_products WHERE id='prod-race'`)).rows[0].s
  check('موجودی دوباره برنگشت', st2After === st1After)

  log('== سناریوی ۳: دو لغو هم‌زمان → دقیقاً یکی موجودی را برمی‌گرداند ==')
  const p3 = await svcPlace({ user: 'c-user-3', phone: '09120000003', items: [{ id: 'prod-big', qty: 4 }], key: 'idem-cancel-0003-aaaa-bbbb-cccc-dddddddddddd' })
  const o3 = p3.order.id
  const st3Before = (await admin.query(`SELECT stock::int AS s FROM public.yehja_products WHERE id='prod-big'`)).rows[0].s
  const c3a = mkClient(); const c3b = mkClient(); await c3a.connect(); await c3b.connect()
  await c3a.query('SET ROLE service_role'); await c3b.query('SET ROLE service_role')
  const [r3a, r3b] = await Promise.all([
    cancelOrder(c3a, o3).then(r => ({ ok: true, r })).catch(e => ({ ok: false, err: String(e.message) })),
    cancelOrder(c3b, o3).then(r => ({ ok: true, r })).catch(e => ({ ok: false, err: String(e.message) })),
  ])
  const st3After = (await admin.query(`SELECT stock::int AS s FROM public.yehja_products WHERE id='prod-big'`)).rows[0].s
  const winners3 = [r3a, r3b].filter(x => x.ok && x.r.deduplicated === false)
  const dedups3 = [r3a, r3b].filter(x => x.ok && x.r.deduplicated === true)
  check('دقیقاً یک لغو «برنده» بود', winners3.length === 1)
  check('دیگری deduplicated=true گرفت', dedups3.length === 1)
  check('موجودی دقیقاً یک‌بار برگشت (+۴)', st3After === st3Before + 4)
  await c3a.end(); await c3b.end()

  log('== سناریوی ۴: لغو سفارش shipped → P0007؛ موجودی برنمی‌گردد ==')
  const p4 = await svcPlace({ user: 'c-user-4', phone: '09120000004', items: [{ id: 'prod-big', qty: 3 }], key: 'idem-cancel-0004-aaaa-bbbb-cccc-dddddddddddd' })
  const o4 = p4.order.id
  await admin.query(`UPDATE public.yehja_orders SET status='shipped', updated_at=now() WHERE id=$1`, [o4])
  const st4Before = (await admin.query(`SELECT stock::int AS s FROM public.yehja_products WHERE id='prod-big'`)).rows[0].s
  const c4 = await svcCancel(o4).then(() => ({ ok: true })).catch(e => ({ ok: false, err: String(e.message) }))
  const st4After = (await admin.query(`SELECT stock::int AS s FROM public.yehja_products WHERE id='prod-big'`)).rows[0].s
  const o4Row = (await admin.query(`SELECT status FROM public.yehja_orders WHERE id=$1`, [o4])).rows[0]
  check('لغو shipped با P0007 رد شد', c4.ok === false && /not cancellable|P0007|قابل لغو/.test(c4.err))
  check('موجودی سفارش shipped برنگشت', st4After === st4Before)
  check('وضعیت shipped دست‌نخورد', o4Row.status === 'shipped')

  log('== سناریوی ۴-ب: لغو سفارشِ پرداخت‌شده (payment_status=paid) → P0009؛ موجودی و وضعیت دست نمی‌خورند ==')
  const p4b = await svcPlace({ user: 'c-user-4b', phone: '09120000041', items: [{ id: 'prod-big', qty: 2 }], key: 'idem-cancel-0041-aaaa-bbbb-cccc-dddddddddddd' })
  const o4b = p4b.order.id
  await admin.query(`UPDATE public.yehja_orders SET payment_status='paid', status='processing', updated_at=now() WHERE id=$1`, [o4b])
  const st4bBefore = (await admin.query(`SELECT stock::int AS s FROM public.yehja_products WHERE id='prod-big'`)).rows[0].s
  const c4b = await svcCancel(o4b).then(() => ({ ok: true })).catch(e => ({ ok: false, err: String(e.message) }))
  const o4bRow = (await admin.query(`SELECT status, payment_status FROM public.yehja_orders WHERE id=$1`, [o4b])).rows[0]
  const st4bAfter = (await admin.query(`SELECT stock::int AS s FROM public.yehja_products WHERE id='prod-big'`)).rows[0].s
  check('لغو سفارش paid با P0009 رد شد', c4b.ok === false && /P0009|refund/.test(c4b.err))
  check('موجودی سفارش paid برنگشت', st4bAfter === st4bBefore)
  check('وضعیت و payment_status دست نخوردند', o4bRow.status === 'processing' && o4bRow.payment_status === 'paid')

  log('== سناریوی ۵: لغو سفارش delivered → P0007 ==')
  const p5 = await svcPlace({ user: 'c-user-5', phone: '09120000005', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-cancel-0005-aaaa-bbbb-cccc-dddddddddddd' })
  const o5 = p5.order.id
  await admin.query(`UPDATE public.yehja_orders SET status='delivered', updated_at=now() WHERE id=$1`, [o5])
  const c5 = await svcCancel(o5).then(() => ({ ok: true })).catch(e => ({ ok: false, err: String(e.message) }))
  const o5Row = (await admin.query(`SELECT status FROM public.yehja_orders WHERE id=$1`, [o5])).rows[0]
  check('لغو delivered با P0007 رد شد', c5.ok === false && /not cancellable|P0007|قابل لغو/.test(c5.err))
  check('وضعیت delivered دست‌نخورد', o5Row.status === 'delivered')

  log('== سناریوی ۶: شکست برگشت موجودی (محصول حذف شده) → Rollback کامل ==')
  const p6 = await svcPlace({ user: 'c-user-6', phone: '09120000006', items: [{ id: 'prod-race', qty: 1 }, { id: 'prod-big', qty: 1 }], key: 'idem-cancel-0006-aaaa-bbbb-cccc-dddddddddddd' })
  const o6 = p6.order.id
  const st6BigBefore = (await admin.query(`SELECT stock::int AS s FROM public.yehja_products WHERE id='prod-big'`)).rows[0].s
  await admin.query(`DELETE FROM public.yehja_products WHERE id='prod-race'`)
  const c6 = await svcCancel(o6).then(() => ({ ok: true })).catch(e => ({ ok: false, err: String(e.message) }))
  const o6Row = (await admin.query(`SELECT status FROM public.yehja_orders WHERE id=$1`, [o6])).rows[0]
  const st6BigAfter = (await admin.query(`SELECT stock::int AS s FROM public.yehja_products WHERE id='prod-big'`)).rows[0].s
  check('لغو با P0004 شکست خورد', c6.ok === false && /not found|P0004/.test(c6.err))
  check('Rollback: وضعیت سفارش pending ماند', o6Row.status === 'pending')
  check('Rollback: موجودی محصول دیگر برنگشت', st6BigAfter === st6BigBefore)
  // بازگردانی fixture محصول برای سناریوهای بعدی لازم نیست (ترتیب ID قفل‌ها رعایت شده)

  log('== سناریوی ۷: شکست مرحلهٔ update سفارش → Rollback کامل (موجودی برنمی‌گردد) ==')
  const p7 = await svcPlace({ user: 'c-user-7', phone: '09120000007', items: [{ id: 'prod-big', qty: 2 }], key: 'idem-cancel-0007-aaaa-bbbb-cccc-dddddddddddd' })
  const o7 = p7.order.id
  const st7Before = (await admin.query(`SELECT stock::int AS s FROM public.yehja_products WHERE id='prod-big'`)).rows[0].s
  // یک CHECK موقت که status='cancelled' را ممنوع می‌کند → UPDATE داخل RPC باید شکست بخورد
  await admin.query(`ALTER TABLE public.yehja_orders ADD CONSTRAINT tmp_no_cancel CHECK (status <> 'cancelled') NOT VALID`)
  const c7 = await svcCancel(o7).then(() => ({ ok: true })).catch(e => ({ ok: false, err: String(e.message) }))
  await admin.query(`ALTER TABLE public.yehja_orders DROP CONSTRAINT tmp_no_cancel`)
  const o7Row = (await admin.query(`SELECT status FROM public.yehja_orders WHERE id=$1`, [o7])).rows[0]
  const st7After = (await admin.query(`SELECT stock::int AS s FROM public.yehja_products WHERE id='prod-big'`)).rows[0].s
  check('لغو به‌دلیل شکست update سفارش rollback شد', c7.ok === false)
  check('Rollback: وضعیت سفارش تغییر نکرد (pending)', o7Row.status === 'pending')
  check('Rollback: موجودی برنگشت', st7After === st7Before)

  log('== سناریوی ۸: رقابت لغو و «ارسال سفارش» → یکی می‌برد؛ هیچ‌وقت ناسازگاری رخ نمی‌دهد ==')
  const outcomes = []
  for (let i = 0; i < 3; i++) {
    const p8 = await svcPlace({ user: 'c-user-8-' + i, phone: '0912000008' + i, items: [{ id: 'prod-big', qty: 1 }], key: 'idem-cancel-0008-' + i + '-aaaa-bbbb-cccc-dddddddddddd' })
    const o8 = p8.order.id
    const st8Before = (await admin.query(`SELECT stock::int AS s FROM public.yehja_products WHERE id='prod-big'`)).rows[0].s
    const cr = mkClient(); const sh = mkClient(); await cr.connect(); await sh.connect()
    await cr.query('SET ROLE service_role'); await sh.query('SET ROLE service_role')
    const [rCancel, rShip] = await Promise.all([
      cancelOrder(cr, o8).then(r => ({ ok: true, r })).catch(e => ({ ok: false, err: String(e.message) })),
      sh.query(`UPDATE public.yehja_orders SET status='shipped', updated_at=now() WHERE id=$1 AND status='pending' RETURNING id`, [o8]).then(r => ({ ok: true, rows: r.rows.length })).catch(e => ({ ok: false, err: String(e.message) })),
    ])
    const st8After = (await admin.query(`SELECT stock::int AS s FROM public.yehja_products WHERE id='prod-big'`)).rows[0].s
    const o8Row = (await admin.query(`SELECT status FROM public.yehja_orders WHERE id=$1`, [o8])).rows[0]
    const cancelWon = rCancel.ok && rCancel.r.deduplicated === false
    const shipWon = rShip.ok && rShip.rows === 1
    // ناوردایی: یا لغو برنده شد (موجودی برگشت و status=cancelled) یا ارسال برنده شد (موجودی برنگشت و status=shipped)
    const consistent = (cancelWon && !shipWon && o8Row.status === 'cancelled' && st8After === st8Before + 1)
      || (shipWon && !cancelWon && o8Row.status === 'shipped' && st8After === st8Before)
    log(`  دور ${i + 1}: cancelWon=${cancelWon} shipWon=${shipWon} status=${o8Row.status} consistent=${consistent}`)
    outcomes.push(consistent)
    await cr.end(); await sh.end()
  }
  check('هر سه رقابت در حالت سازگار پایان یافتند', outcomes.every(Boolean))

  log('== سناریوی ۹: anon اجازهٔ لغو ندارد ==')
  const p9 = await svcPlace({ user: 'c-user-9', phone: '09120000009', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-cancel-0009-aaaa-bbbb-cccc-dddddddddddd' })
  const an = mkClient(); await an.connect(); await an.query('SET ROLE anon')
  const c9 = await cancelOrder(an, p9.order.id).then(() => ({ ok: true })).catch(e => ({ ok: false, err: String(e.message) }))
  check('anon با permission denied مواجه شد', c9.ok === false && /permission denied/i.test(c9.err))
  await an.query('RESET ROLE'); await an.end()

  log('== سناریوی ۱۰: سفارش refunded نهایی → لغو تکراری بی‌اثر ==')
  const p10 = await svcPlace({ user: 'c-user-10', phone: '09120000010', items: [{ id: 'prod-big', qty: 1 }], key: 'idem-cancel-0010-aaaa-bbbb-cccc-dddddddddddd' })
  const o10 = p10.order.id
  await admin.query(`UPDATE public.yehja_orders SET status='refunded', updated_at=now() WHERE id=$1`, [o10])
  const st10Before = (await admin.query(`SELECT stock::int AS s FROM public.yehja_products WHERE id='prod-big'`)).rows[0].s
  const c10 = await svcCancel(o10)
  const st10After = (await admin.query(`SELECT stock::int AS s FROM public.yehja_products WHERE id='prod-big'`)).rows[0].s
  check('لغو سفارش refunded deduplicated=true برگشت', c10.deduplicated === true)
  check('موجودی برای refunded سفارش برنگشت', st10After === st10Before)

  await svc.end(); await admin.end(); await pg.stop()
  log('')
  if (failures > 0) { log(`CANCEL-PROOF: FAIL (${failures} چک ناکام)`); process.exit(1) }
  log('CANCEL-PROOF: PASS')
}
main().catch(e => { console.error('FATAL', String(e), '\n', e && e.stack ? e.stack : e); process.exit(2) })
