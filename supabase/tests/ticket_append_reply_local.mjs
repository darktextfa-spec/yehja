// AUDIT-03 — اتمیک‌بودن yehja_ticket_append_reply روی PostgreSQL واقعی (Embedded) — هرگز نه staging، نه production.
// اجرا: PG_TOOL=<مسیر embedded-postgres> node supabase/tests/ticket_append_reply_local.mjs
import { readFileSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { SCHEMA } from './fixture_prod_like.mjs'

const TOOL = process.env.PG_TOOL ?? '/tmp/pg-tool'
const require = createRequire(join(TOOL, 'x.js'))
const EmbeddedPostgres = require(join(TOOL, 'node_modules/embedded-postgres/dist/index.js')).default
const { Client } = require(join(TOOL, 'node_modules/pg/lib/index.js'))
const here = dirname(fileURLToPath(import.meta.url))
const MIGRATION_TICKETS = join(here, '..', 'migrations', '20261227093000_support_tickets.sql')
const MIGRATION_REPLY = join(here, '..', 'migrations', '20261229211000_ticket_append_reply.sql')
const DB_DIR = join(os.tmpdir(), 'yehja-tickets-pg-data')
const PORT = 55452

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
  await a.query(SCHEMA)
  await a.query(readFileSync(MIGRATION_TICKETS, 'utf8'))
  await a.query(readFileSync(MIGRATION_REPLY, 'utf8'))
  const b = new Client({ host: '127.0.0.1', port: PORT, user: 'postgres', password: 'postgres', database: 'postgres' })
  await b.connect()

  const append = (client, id, body, actor, isAdmin, ref) =>
    client.query('SELECT public.yehja_ticket_append_reply($1, $2, $3, $4, $5) AS r', [id, body, actor, isAdmin, ref ?? null]).then((r) => r.rows[0].r)
  const errCode = async (fn) => { try { await fn(); return null } catch (e) { return e.code } }

  // seed سه تیکت: یکی باز متعلق به کاربر یک، یکی باز متعلق به کاربر دو، یکی بسته
  await a.query(`INSERT INTO public.yehja_tickets (id, ticket_number, user_id, subject, body, status, data) VALUES
    ('tk-a', 'TK-000001', 'prof-1', 'موضوع', 'متن', 'open', '{"userName":"کاربر یک","replies":[]}'::jsonb),
    ('tk-b', 'TK-000002', 'prof-2', 'موضوع', 'متن', 'open', '{"userName":"کاربر دو","replies":[]}'::jsonb),
    ('tk-c', 'TK-000003', 'prof-1', 'موضوع', 'متن', 'closed', '{"userName":"کاربر یک","replies":[{"from":"user","body":"قبلی","at":1}]}'::jsonb)`)

  log('== S1: append عادی کاربر ==')
  const r1 = await append(a, 'tk-a', 'پاسخ من', 'prof-1', false, null)
  check('ok + reply_count=1', r1.ok === true && Number(r1.reply_count) === 1 && r1.deduplicated === false)
  const row = await a.query("SELECT data->'replies' AS replies, status FROM public.yehja_tickets WHERE id='tk-a'")
  check('replies حفظ شد + status=open', row.rows[0].replies.length === 1 && row.rows[0].status === 'open')

  log('== S2: ادمین می‌تواند روی تیکت کاربر دیگر پاسخ دهد + status=answered ==')
  const r2 = await append(b, 'tk-a', 'پاسخ پشتیبانی', 'prof-9', true, null)
  check('ok + status=answered', r2.ok === true && r2.status === 'answered')

  log('== S3: کاربرِ دیگر روی تیکتِ کاربر یک ⇒ P0021 (عدم افشای وجود) ==')
  check('P0021', (await errCode(() => append(a, 'tk-a', 'منم', 'prof-2', false, null))) === 'P0021')

  log('== S4: تیکت ناموجود ⇒ P0020 ==')
  check('P0020', (await errCode(() => append(a, 'tk-nope', 'x', 'prof-1', false, null))) === 'P0020')

  log('== S5: تیکت بسته ⇒ P0022؛ هیچ پاسخی اضافه نمی‌شود ==')
  check('P0022', (await errCode(() => append(a, 'tk-c', 'x', 'prof-1', false, null))) === 'P0022')
  const rowC = await a.query("SELECT jsonb_array_length(data->'replies') AS n FROM public.yehja_tickets WHERE id='tk-c'")
  check('replies بدون تغییر', Number(rowC.rows[0].n) === 1)

  log('== S6: دو پاسخ هم‌زمان روی یک تیکت (دو اتصال) ⇒ هر دو ثبت می‌شوند؛ هیچ‌کدام گم نمی‌شود ==')
  await a.query("DELETE FROM public.yehja_tickets WHERE id='tk-race'")
  await a.query(`INSERT INTO public.yehja_tickets (id, ticket_number, user_id, subject, body, status, data) VALUES ('tk-race', 'TK-000010', 'prof-1', 'موضوع', 'متن', 'open', '{"replies":[]}'::jsonb)`)
  const race = await Promise.all([
    append(a, 'tk-race', 'پاسخ-الف-منحصر', 'prof-1', false, null),
    append(b, 'tk-race', 'پاسخ-ب-منحصر', 'prof-1', false, null),
  ])
  check('هر دو موفق', race.every((r) => r.ok === true))
  const rowR = await a.query("SELECT data->'replies' AS replies FROM public.yehja_tickets WHERE id='tk-race'")
  const bodies = rowR.rows[0].replies.map((r) => r.body)
  check('هر دو پاسخ در آرایه هستند', bodies.includes('پاسخ-الف-منحصر') && bodies.includes('پاسخ-ب-منحصر'))

  log('== S7: چند پاسخ هم‌زمان (۸ پاسخ از ۲ اتصال) ⇒ همگی ثبت، هیچ lost update ==')
  try { await a.query("DELETE FROM public.yehja_tickets WHERE id='tk-race'") } catch {}
  await a.query(`INSERT INTO public.yehja_tickets (id, ticket_number, user_id, subject, body, status, data) VALUES ('tk-race', 'TK-000010', 'prof-1', 'موضوع', 'متن', 'open', '{"replies":[]}'::jsonb)`)
  const many = []
  for (let i = 0; i < 4; i++) {
    many.push(append(a, 'tk-race', 'a-' + i, 'prof-1', false, null))
    many.push(append(b, 'tk-race', 'b-' + i, 'prof-1', false, null))
  }
  await Promise.all(many)
  const rowM = await a.query("SELECT jsonb_array_length(data->'replies') AS n FROM public.yehja_tickets WHERE id='tk-race'")
  check('هر ۸ پاسخ ثبت شدند', Number(rowM.rows[0].n) === 8)

  log('== S8: پاسخ روی دو تیکت متفاوت مستقل‌اند ==')
  const rA = await append(a, 'tk-a', 'x-a', 'prof-1', false, null)
  const rB = await append(b, 'tk-b', 'y-b', 'prof-2', false, null)
  check('هر دو موفق', rA.ok === true && rB.ok === true)

  log('== S9: idempotency با clientRef — retry همان پاسخ ⇒ تکراری ثبت نمی‌شود ==')
  try { await a.query("DELETE FROM public.yehja_tickets WHERE id='tk-idem'") } catch {}
  await a.query(`INSERT INTO public.yehja_tickets (id, ticket_number, user_id, subject, body, status, data) VALUES ('tk-idem', 'TK-000011', 'prof-1', 'موضوع', 'متن', 'open', '{"replies":[]}'::jsonb)`)
  const first = await append(a, 'tk-idem', 'همان متن', 'prof-1', false, 'retry-ref-001')
  const second = await append(a, 'tk-idem', 'همان متن', 'prof-1', false, 'retry-ref-001')
  check('اولی deduplicated=false؛ دومی true', first.deduplicated === false && second.deduplicated === true)
  const rowI = await a.query("SELECT jsonb_array_length(data->'replies') AS n FROM public.yehja_tickets WHERE id='tk-idem'")
  check('فقط یک پاسخ ثبت شد', Number(rowI.rows[0].n) === 1)

  log('== S10: ورودی نامعتبر ⇒ 22023 و هیچ تغییر جزئی‌ای رخ نمی‌دهد ==')
  const before = await a.query("SELECT data FROM public.yehja_tickets WHERE id='tk-a'")
  check('body خالی ⇒ 22023', (await errCode(() => append(a, 'tk-a', '   ', 'prof-1', false, null))) === '22023')
  check('body > 5000 ⇒ 22023', (await errCode(() => append(a, 'tk-a', 'x'.repeat(5001), 'prof-1', false, null))) === '22023')
  check('clientRef نامعتبر ⇒ 22023', (await errCode(() => append(a, 'tk-a', 'x', 'prof-1', false, 'ref with space!!'))) === '22023')
  const after = await a.query("SELECT data FROM public.yehja_tickets WHERE id='tk-a'")
  check('داده دست‌نخورده ماند', JSON.stringify(before.rows[0].data) === JSON.stringify(after.rows[0].data))

  log('== S11: ترتیب پاسخ‌ها حفظ می‌شود (at صعودی زیر قفل) ==')
  try { await a.query("DELETE FROM public.yehja_tickets WHERE id='tk-order'") } catch {}
  await a.query(`INSERT INTO public.yehja_tickets (id, ticket_number, user_id, subject, body, status, data) VALUES ('tk-order', 'TK-000012', 'prof-1', 'موضوع', 'متن', 'open', '{"replies":[]}'::jsonb)`)
  await append(a, 'tk-order', 'اول', 'prof-1', false, null)
  await append(b, 'tk-order', 'دوم', 'prof-1', false, null)
  const rowO = await a.query("SELECT data->'replies' AS replies FROM public.yehja_tickets WHERE id='tk-order'")
  const ats = rowO.rows[0].replies.map((r) => Number(r.at))
  check('timestampها صعودی‌اند', ats[0] <= ats[1] && rowO.rows[0].replies[0].body === 'اول')

  log('')
  await a.end(); await b.end(); await pg.stop()
  if (failures) { log('TICKET-REPLY: تعداد شکست‌ها = ' + failures); process.exit(1) }
  log('TICKET-APPEND-REPLY LOCAL-PG: PASS (S1–S11)')
  try { rmSync(DB_DIR, { recursive: true, force: true }) } catch {}
}
main().catch((e) => { console.error('harness error:', e); process.exit(1) })
