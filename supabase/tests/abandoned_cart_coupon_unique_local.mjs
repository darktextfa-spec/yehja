// AUDIT-04 — یکتاییِ صدور کوپن سبد رهاشده روی PostgreSQL واقعی (Embedded) — هرگز نه staging، نه production.
// اجرا: PG_TOOL=<مسیر embedded-postgres> node supabase/tests/abandoned_cart_coupon_unique_local.mjs
// نکته: schema جدول yehja_coupons تولیدی در این ریپو نیست؛ این harness یک schema مینیمال و سازگار
// (id text PK + code + is_active + data jsonb) می‌سازد و فقط partial UNIQUE INDEX را می‌سنجد.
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
const MIGRATION = join(here, '..', 'migrations', '20261230100000_abandoned_cart_coupon_issue_unique.sql')
const DB_DIR = join(os.tmpdir(), 'yehja-coupon-unique-pg-data')
const PORT = 55454

const log = (...a) => console.log(...a)
let failures = 0
const check = (name, cond) => { log((cond ? '  ✓' : '  ✗ FAIL') + ' ' + name); if (!cond) failures++ }
const coupon = (id, cartId, issuedFor = 'abandoned_cart') => [
  id, 'CODE' + id.slice(-4), true,
  JSON.stringify(cartId == null
    ? { issuedFor, type: 'percent', value: 10 }
    : { issuedFor, issuedCartId: cartId, type: 'percent', value: 10 }),
]

async function main() {
  log('== راه‌اندازی کلاستر دورریختنی (Embedded PostgreSQL — فقط محلی) ==')
  try { rmSync(DB_DIR, { recursive: true, force: true }) } catch {}
  const pg = new EmbeddedPostgres({ databaseDir: DB_DIR, user: 'postgres', password: 'postgres', port: PORT, persistent: false, autoRehydrateSymlinks: true })
  await pg.initialise()
  await pg.start()
  const a = new Client({ host: '127.0.0.1', port: PORT, user: 'postgres', password: 'postgres', database: 'postgres' })
  await a.connect()
  await a.query("CREATE TABLE public.yehja_coupons (id text PRIMARY KEY, code text NOT NULL, is_active boolean NOT NULL DEFAULT true, data jsonb NOT NULL DEFAULT '{}'::jsonb)")
  await a.query(readFileSync(MIGRATION, 'utf8'))
  log('migration اعمال شد (IF NOT EXISTS)')

  log('== S1: یک کوپن abandoned_cart برای cart-1 ⇒ موفق ==')
  const r1 = await a.query("INSERT INTO public.yehja_coupons (id, code, is_active, data) VALUES ($1, $2, $3, $4::jsonb)", coupon('cpn-ac-cart-1-aaaa1111', 'cart-1'))
  check('INSERT اول پذیرفته شد', r1.rowCount === 1)

  log('== S2: کوپن دوم برای همان cart-1 (شناسهٔ قطعی متفاوت) ⇒ unique violation ==')
  let dup = false
  try {
    await a.query("INSERT INTO public.yehja_coupons (id, code, is_active, data) VALUES ($1, $2, $3, $4::jsonb)", coupon('cpn-ac-cart-1-bbbb2222', 'cart-1'))
  } catch (e) { dup = e && e.code === '23505' }
  check('INSERT تکراری رد شد (23505)', dup)

  log('== S3: کوپن برای cart-2 ⇒ موفق ==')
  const r3 = await a.query("INSERT INTO public.yehja_coupons (id, code, is_active, data) VALUES ($1, $2, $3, $4::jsonb)", coupon('cpn-ac-cart-2-cccc3333', 'cart-2'))
  check('INSERT برای cart دیگر پذیرفته شد', r3.rowCount === 1)

  log('== S4: کوپن‌های abandoned_cart قدیمی بدون issuedCartId (legacy) ⇒ چندتا مجاز ==')
  const r4 = await a.query("INSERT INTO public.yehja_coupons (id, code, is_active, data) VALUES ($1, $2, $3, $4::jsonb)", coupon('cpn-ac-legacy0001', null))
  const r5 = await a.query("INSERT INTO public.yehja_coupons (id, code, is_active, data) VALUES ($1, $2, $3, $4::jsonb)", coupon('cpn-ac-legacy0002', null))
  check('دو کوپن legacy هر دو پذیرفته شدند', r4.rowCount === 1 && r5.rowCount === 1)

  log('== S5: کوپن non-abandoned_cart با همان issuedCartId ⇒ ایندکس اعمال نمی‌شود (مجاز) ==')
  const r6 = await a.query("INSERT INTO public.yehja_coupons (id, code, is_active, data) VALUES ($1, $2, $3, $4::jsonb)", coupon('cpn-other000001', 'cart-1', 'launch_promo'))
  check('کوپن نوع دیگر با همان issuedCartId پذیرفته شد', r6.rowCount === 1)

  log('== S6: اعمال دوبارهٔ migration ⇒ بدون خطا (IF NOT EXISTS) ==')
  let reOk = true
  try { await a.query(readFileSync(MIGRATION, 'utf8')) } catch { reOk = false }
  check('اجرای مجدد migration موفق است', reOk)

  log('== S7: rollback (DROP INDEX) ⇒ صدور تکراری دوباره ممکن می‌شود (بدون تغییر داده) ==')
  await a.query('DROP INDEX IF EXISTS public.yehja_coupons_abandoned_cart_issue_unique')
  const r7 = await a.query("INSERT INTO public.yehja_coupons (id, code, is_active, data) VALUES ($1, $2, $3, $4::jsonb)", coupon('cpn-ac-cart-1-dddd4444', 'cart-1'))
  check('پس از rollback، INSERT تکراری پذیرفته می‌شود', r7.rowCount === 1)
  const cnt = await a.query("SELECT count(*)::int AS n FROM public.yehja_coupons WHERE data->>'issuedCartId' = 'cart-1'")
  check('دادهٔ قبلی دست‌نخورده است (۳ ردیف برای cart-1)', cnt.rows[0].n === 3)

  await a.end()
  await pg.stop()
  log(failures === 0 ? 'ABANDONED-CART-COUPON-UNIQUE LOCAL-PG: PASS (S1–S7)' : 'ABANDONED-CART-COUPON-UNIQUE LOCAL-PG: ' + failures + ' FAILURES')
  process.exit(failures === 0 ? 0 : 1)
}

main().catch((e) => { console.error('harness error', e); process.exit(1) })
