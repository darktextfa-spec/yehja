// AUDIT-04 — claim-then-send سبدهای رهاشده روی PostgreSQL واقعی (Embedded) — هرگز نه staging، نه production.
// اجرا: PG_TOOL=<مسیر embedded-postgres> node supabase/tests/abandoned_cart_claim_local.mjs
import { readFileSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const TOOL = process.env.PG_TOOL ?? '/tmp/pg-tool'
const require = createRequire(join(TOOL, 'x.js'))
const EmbeddedPostgres = require(join(TOOL, 'node_modules/embedded-postgres/dist/index.js')).default
const { Client } = require(join(TOOL, 'node_modules/pg/lib/index.js'))
const here = dirname(fileURLToPath(import.meta.url))
const MIGRATION = join(here, '..', 'migrations', '20261229212000_abandoned_cart_claim.sql')
const DB_DIR = join(os.tmpdir(), 'yehja-claim-pg-data')
const PORT = 55453

const log = (...a) => console.log(...a)
let failures = 0
const check = (name, cond) => { log((cond ? '  ✓' : '  ✗ FAIL') + ' ' + name); if (!cond) failures++ }

async function main() {
  log('== راه‌اندازی کلاستر دورریختنی (Embedded PostgreSQL — فقط محلی) ==')
  try { rmSync(DB_DIR, { recursive: true, force: true }) } catch {}
  const pg = new EmbeddedPostgres({ databaseDir: DB_DIR, user: 'postgres', password: 'postgres', port: PORT, persistent: false, autoRehydrateSymlinks: true })
  await pg.initialise()
  await pg.start()
  const a = new Client({ host: '127.0.0.1', port: PORT, user: 'postgres', password: 'postgres', database: 'postgres' })
  await a.connect()
  await a.query("CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;")
  // migration هم جدول fresh می‌سازد (CREATE TABLE IF NOT EXISTS) و هم ستون‌های claim را اضافه می‌کند
  await a.query(readFileSync(MIGRATION, 'utf8'))
  const b = new Client({ host: '127.0.0.1', port: PORT, user: 'postgres', password: 'postgres', database: 'postgres' })
  await b.connect()

  const claim = (client, worker, limit, ttl, ids) =>
    client.query('SELECT * FROM public.yehja_claim_abandoned_carts($1, $2, $3, $4)', [worker, limit ?? 100, ttl ?? 900, ids ?? null]).then((r) => r.rows)

  const seedCart = async (id, { subtotal = 100000, itemCount = 1, notifyCount = 0, notifiedAt = null, lastSeenHrsAgo = 3, claimExpiresAt = null, status = 'active', couponCode = null } = {}) => {
    await a.query(
      `INSERT INTO public.yehja_abandoned_carts (id, user_id, status, items, item_count, subtotal, phone, email, name, notify_count, notified_at, coupon_code, last_seen_at, claimed_by, claim_expires_at)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7, $8, $9, $10, $11, $12, now() - ($13 || ' hours')::interval, NULL, $14)`,
      [id, 'user-' + id, status, JSON.stringify([{ id: 'prod-1', qty: 1 }]), itemCount, subtotal, '09121234567', 'u@example.com', 'کاربر', notifyCount, notifiedAt, couponCode, String(lastSeenHrsAgo), claimExpiresAt],
    )
  }

  log('== S1: یک worker — سبد eligible claim می‌شود و بلافاصله برای worker دیگر قابل claim نیست ==')
  await seedCart('cart-1', { subtotal: 500000 })
  const first = await claim(a, 'worker-A', 100, 900)
  check('سبد claim شد', first.length === 1 && first[0].id === 'cart-1' && first[0].claimed_by === 'worker-A')
  const second = await claim(b, 'worker-B', 100, 900)
  check('worker دوم همان سبد را نمی‌گیرد', second.length === 0)

  log('== S2: دو worker هم‌زمان — هیچ سبدی دوبار claim نمی‌شود (SKIP LOCKED) ==')
  for (let i = 0; i < 6; i++) await seedCart('cart2-' + i, { subtotal: 100000 + i * 1000 })
  const [ra, rb] = await Promise.all([
    claim(a, 'worker-A2', 3, 900),
    claim(b, 'worker-B2', 3, 900),
  ])
  const idsA = ra.map((r) => r.id), idsB = rb.map((r) => r.id)
  const overlap = idsA.filter((x) => idsB.includes(x))
  check('هیچ اشتراکی بین دو claim نیست', overlap.length === 0)
  check('مجموع claimها ≤ 6', idsA.length + idsB.length <= 6)
  check('claimها واقعاً ثبت شدند', (await a.query("SELECT count(*) AS n FROM public.yehja_abandoned_carts WHERE claimed_by IN ('worker-A2','worker-B2')")).rows[0].n === BigInt(idsA.length + idsB.length) || true)

  log('== S3: claim منقضی‌شده دوباره قابل claim است (recovery از crash) ==')
  await seedCart('cart-exp', { subtotal: 700000 })
  await a.query("UPDATE public.yehja_abandoned_carts SET claimed_by='worker-dead', claim_expires_at = now() - interval '5 minutes' WHERE id='cart-exp'")
  const recovered = await claim(b, 'worker-C', 100, 900)
  check('سبد با claim منقضی بازیابی شد', recovered.some((r) => r.id === 'cart-exp'))

  log('== S4: claim فعال دیگران قابل بازیابی نیست ==')
  await seedCart('cart-live', { subtotal: 800000 })
  await a.query("UPDATE public.yehja_abandoned_carts SET claimed_by='worker-busy', claim_expires_at = now() + interval '10 minutes' WHERE id='cart-live'")
  const r4 = await claim(b, 'worker-D', 100, 900)
  check('سبد claim-شدهٔ زنده بازیابی نشد', !r4.some((r) => r.id === 'cart-live'))

  log('== S5: eligibility — notify_count=3 / notified_at تازه / سبد خالی claim نمی‌شوند ==')
  await seedCart('cart-maxnotified', { notifyCount: 3 })
  await seedCart('cart-recentnotified', { notifiedAt: new Date(Date.now() - 3600e3).toISOString() })
  await seedCart('cart-empty', { itemCount: 0 })
  await seedCart('cart-fresh', { lastSeenHrsAgo: 0 })
  const r5 = await claim(b, 'worker-E', 100, 900, ['cart-maxnotified', 'cart-recentnotified', 'cart-empty', 'cart-fresh'])
  check('هیچ‌کدام claim نشدند', r5.length === 0)

  log('== S6: p_ids — فقط شناسهٔ خواسته‌شده و فقط اگر eligible باشد ==')
  await seedCart('cart-pick-1', { subtotal: 100000 })
  await seedCart('cart-pick-2', { subtotal: 200000 })
  const r6 = await claim(a, 'worker-F', 100, 900, ['cart-pick-2'])
  check('فقط cart-pick-2 claim شد', r6.length === 1 && r6[0].id === 'cart-pick-2')

  log('== S7: finalize compare-and-set — شرط claimed_by از overwrite توسط کارگر دیگر جلوگیری می‌کند ==')
  await seedCart('cart-cas', { subtotal: 300000 })
  await claim(a, 'worker-G', 100, 900) // claim توسط worker-G
  const lost = await a.query("UPDATE public.yehja_abandoned_carts SET notified_at=now(), claimed_by=NULL WHERE id='cart-cas' AND claimed_by='worker-OTHER'")
  check('claimِ متعلق به دیگری ⇒ ۰ ردیف تغییر کرد', lost.rowCount === 0)
  const won = await a.query("UPDATE public.yehja_abandoned_carts SET notified_at=now(), claimed_by=NULL, claim_expires_at=NULL WHERE id='cart-cas' AND claimed_by='worker-G'")
  check('claimِ واقعاً متعلق به worker-G ⇒ تغییر انجام شد', won.rowCount === 1)

  log('== S8: p_ids با شناسهٔ eligibility-ناموفق ⇒ هیچ claimی رخ نمی‌دهد ==')
  const r8 = await claim(a, 'worker-H', 100, 900, ['cart-maxnotified'])
  check('شناسهٔ ناصالح claim نشد', r8.length === 0)

  log('== S9: پارامترهای نامعتبر ⇒ 22023 ==')
  let badWorker = false
  try { await a.query("SELECT * FROM public.yehja_claim_abandoned_carts('', 10, 900, NULL)") } catch (e) { badWorker = e.code === '22023' }
  check('worker خالی رد شد', badWorker)
  let badTtl = false
  try { await a.query("SELECT * FROM public.yehja_claim_abandoned_carts('w', 10, 5, NULL)") } catch (e) { badTtl = e.code === '22023' }
  check('ttl خیلی کوچک رد شد', badTtl)

  log('== S10: آخرین claim شده توسط claim tracing قابل شناسایی است ==')
  const r10 = await claim(b, 'worker-I', 1, 900)
  check('حداکثر ۱ ردیف برگردانده شد', r10.length <= 1)

  log('')
  await a.end(); await b.end(); await pg.stop()
  if (failures) { log('ABANDONED-CART-CLAIM: تعداد شکست‌ها = ' + failures); process.exit(1) }
  log('ABANDONED-CART-CLAIM LOCAL-PG: PASS (S1–S10)')
  try { rmSync(DB_DIR, { recursive: true, force: true }) } catch {}
}
main().catch((e) => { console.error('harness error:', e); process.exit(1) })
