// AUDIT-02 — اعتبارسنجی محدودیت نرخ coupon_check روی PostgreSQL واقعی (Embedded) — هرگز نه staging، نه production.
// اجرا: PG_TOOL=<مسیر embedded-postgres> node supabase/tests/rate_limit_local.mjs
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
const MIGRATION = join(here, '..', 'migrations', '20261229210000_coupon_check_rate_limit.sql')
const DB_DIR = join(os.tmpdir(), 'yehja-ratelimit-pg-data')
const PORT = 55451

const log = (...a) => console.log(...a)
let failures = 0
const check = (name, cond) => { log((cond ? '  ✓' : '  ✗ FAIL') + ' ' + name); if (!cond) failures++ }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function main() {
  log('== راه‌اندازی کلاستر دورریختنی (Embedded PostgreSQL — فقط محلی) ==')
  try { rmSync(DB_DIR, { recursive: true, force: true }) } catch {}
  const pg = new EmbeddedPostgres({ databaseDir: DB_DIR, user: 'postgres', password: 'postgres', port: PORT, persistent: false, autoRehydrateSymlinks: true })
  await pg.initialise()
  await pg.start()
  const a = new Client({ host: '127.0.0.1', port: PORT, user: 'postgres', password: 'postgres', database: 'postgres' })
  await a.connect()
  await a.query("CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;")
  await a.query(readFileSync(MIGRATION, 'utf8'))
  const b = new Client({ host: '127.0.0.1', port: PORT, user: 'postgres', password: 'postgres', database: 'postgres' })
  await b.connect()

  const checkIncr = (client, key, limit, win) => client.query('SELECT public.yehja_rate_check_and_incr($1, $2, $3) AS r', [key, limit, win]).then((r) => r.rows[0].r)
  const outcome = (client, key, success, maxFails, lockout) => client.query('SELECT public.yehja_rate_outcome($1, $2, $3, $4) AS r', [key, success, maxFails, lockout]).then((r) => r.rows[0].r)

  log('== S1: زیر سقف — ۳ تلاش با limit=3 همگی allowed؛ تلاش چهارم rejected ==')
  check('تلاش ۱', (await checkIncr(a, 'k-s1', 3, 60)).allowed === true)
  check('تلاش ۲', (await checkIncr(a, 'k-s1', 3, 60)).allowed === true)
  check('تلاش ۳', (await checkIncr(a, 'k-s1', 3, 60)).allowed === true)
  check('تلاش ۴ rejected', (await checkIncr(a, 'k-s1', 3, 60)).allowed === false)

  log('== S2: پنجرهٔ ثابت — پس از انقضا شمردن صفر می‌شود ==')
  check('۱', (await checkIncr(a, 'k-s2', 2, 1)).allowed === true)
  check('۲', (await checkIncr(a, 'k-s2', 2, 1)).allowed === true)
  check('۳ rejected', (await checkIncr(a, 'k-s2', 2, 1)).allowed === false)
  await sleep(1100)
  check('پس از انقضای پنجره دوباره allowed', (await checkIncr(a, 'k-s2', 2, 1)).allowed === true)

  log('== S3: هم‌زمانی — ۲ اتصال، ۲۰ تلاش موازی با limit=5 ⇒ دقیقاً ۵ عدد allowed ==')
  try { await a.query('TRUNCATE public.yehja_rate_limits') } catch {}
  const calls = []
  for (let i = 0; i < 10; i++) { calls.push(checkIncr(a, 'k-s3', 5, 60)); calls.push(checkIncr(b, 'k-s3', 5, 60)) }
  const res = await Promise.all(calls)
  const allowedCount = res.filter((r) => r.allowed === true).length
  check('دقیقاً ۵ تلاش مجاز شد (نه بیشتر)', allowedCount === 5)

  log('== S4: شکست متوالی ⇒ قفل زمانی؛ قفل، تلاش‌های بعدی را حتی زیر سقف پنجره می‌بندد ==')
  try { await a.query("TRUNCATE public.yehja_rate_limits") } catch {}
  await outcome(a, 'k-s4', false, 3, 600)
  await outcome(a, 'k-s4', false, 3, 600)
  const l1 = await outcome(a, 'k-s4', false, 3, 600)
  check('قفل پس از سومین شکست', l1.locked === true)
  const blocked = await checkIncr(a, 'k-s4', 100, 60)
  check('قفل، درخواست را رد می‌کند', blocked.allowed === false && !!blocked.locked_until)

  log('== S5: موفقیت شمارندهٔ شکست را صفر می‌کند ==')
  try { await a.query("TRUNCATE public.yehja_rate_limits") } catch {}
  await outcome(a, 'k-s5', false, 3, 600)
  await outcome(a, 'k-s5', false, 3, 600)
  await outcome(a, 'k-s5', true, 3, 600)
  const f = await outcome(a, 'k-s5', false, 3, 600)
  check('fail_count پس از success و یک شکست = 1 (قفل نشده)', f.locked === false && Number(f.fail_count) === 1)

  log('== S6: انقضای قفل — پس از TTL، دوباره مجاز ==')
  try { await a.query("TRUNCATE public.yehja_rate_limits") } catch {}
  await outcome(a, 'k-s6', false, 2, 1)
  await outcome(a, 'k-s6', false, 2, 1)
  check('قفل فعال', (await checkIncr(a, 'k-s6', 100, 60)).allowed === false)
  await sleep(1100)
  // قفل منقضی شده؛ پنجره هنوز پر است؟ پنجره ۶۰ ثانیه‌ای هنوز فعال ولی شمارش همه رد شده بودند؟
  // (قفل بدون مصرف پنجره بسته می‌شود، پس شمارش پنجره هنوز 0 است)
  check('پس از TTL قفل باز می‌شود', (await checkIncr(a, 'k-s6', 100, 60)).allowed === true)

  log('== S7: پارامترهای نامعتبر ⇒ خطای 22023 ==')
  let invalidOk = false
  try { await a.query("SELECT public.yehja_rate_check_and_incr('', 3, 60)") } catch (e) { invalidOk = e.code === '22023' }
  check('کلید خالی رد شد (22023)', invalidOk)
  let invalidLimit = false
  try { await a.query("SELECT public.yehja_rate_check_and_incr('k-x', 0, 60)") } catch (e) { invalidLimit = e.code === '22023' }
  check('limit=0 رد شد (22023)', invalidLimit)

  log('== S8: کلیدهای متفاوت مستقل‌اند ==')
  try { await a.query("TRUNCATE public.yehja_rate_limits") } catch {}
  await checkIncr(a, 'k-s8-a', 1, 60)
  check('کلید اول قفل شد', (await checkIncr(a, 'k-s8-a', 1, 60)).allowed === false)
  check('کلید دوم مستقل است', (await checkIncr(a, 'k-s8-b', 1, 60)).allowed === true)

  log('')
  await a.end(); await b.end(); await pg.stop()
  if (failures) { log('RATE-LIMIT: تعداد شکست‌ها = ' + failures); process.exit(1) }
  log('RATE-LIMIT LOCAL-PG: PASS (S1–S8)')
  try { rmSync(DB_DIR, { recursive: true, force: true }) } catch {}
}
main().catch((e) => { console.error('harness error:', e); process.exit(1) })
