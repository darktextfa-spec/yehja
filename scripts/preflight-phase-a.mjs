#!/usr/bin/env node
/**
 * Preflight gate برای Phase A artifact — کاملاً محلی، بدون شبکه/DB/git.
 *
 * چه می‌کند:
 *  1) وجود artifact root و ساختار دقیق آن (بدون فایل اضافه/گم‌شده)
 *  2) SHA256 همهٔ فایل‌های داخل SHA256SUMS
 *  3) دقیقاً ۸ migration مورد انتظار در phase-a/migrations (اسم کامل و ترتیب)
 *  4) نبود #4 (20261227094500) در phase-a و نبود #10 (20261230100000) در کل artifact
 *  5) سازگاری نام فایل با فرمت نسخهٔ YYYYMMDDHHMMSS
 *  6) هشدار اگر migrationها غیر از دو فاز شناخته‌شده وجود داشته باشد
 *
 * استفاده:
 *   node scripts/preflight-phase-a.mjs                 # artifact پیش‌فرض در repo
 *   node scripts/preflight-phase-a.mjs --root <dir>    # ریشهٔ دیگر (مثلاً worktree disposable)
 *
 * خروج: 0 = PASS · 1 = FAIL · 2 = خطای ابزار/مسیر
 *
 * این اسکریپت هیچ اتصالی برقرار نمی‌کند و هیچ فایلی را تغییر نمی‌دهد.
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const EXPECTED_PHASE_A = [
  '20261227081555_place_order_transactional.sql',
  '20261227091500_cancel_order_transactional.sql',
  '20261227093000_support_tickets.sql',
  '20261227120000_coupon_admin_update_transactional.sql',
  '20261229110400_quote_coupon_phone_audience_fail_closed.sql',
  '20261229210000_coupon_check_rate_limit.sql',
  '20261229211000_ticket_append_reply.sql',
  '20261229212000_abandoned_cart_claim.sql',
]
const EXPECTED_PHASE_B = ['20261227094500_rls_tightening.sql']
const EXPECTED_META = ['MANIFEST.json', 'README.md', 'SHA256SUMS', 'verify-artifact.py']
const FORBIDDEN_VERSION = '20261230100000'
const PHASE_B_VERSION = '20261227094500'

const args = process.argv.slice(2)
let rootArg = null
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--root') rootArg = args[++i]
  else if (args[i] === '--help' || args[i] === '-h') {
    console.log('usage: node scripts/preflight-phase-a.mjs [--root <artifact-dir>]')
    process.exit(0)
  } else {
    console.error(`[preflight] آرگومان ناشناخته: ${args[i]}`)
    process.exit(2)
  }
}
const repoRoot = process.cwd()
const root = path.resolve(rootArg ?? path.join(repoRoot, 'artifacts', 'staging-migrations-1-9-2026-12-30'))

const failures = []
const notes = []
const fail = (msg) => failures.push(msg)
const ok = (msg) => notes.push(msg)

function sha256File(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex')
}

function walk(dir) {
  const out = []
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...walk(full))
    else out.push(path.relative(root, full).split(path.sep).join('/'))
  }
  return out
}

if (!existsSync(root) || !statSync(root).isDirectory()) {
  console.error(`[preflight] artifact root یافت نشد: ${root}`)
  process.exit(2)
}
console.log(`[preflight] artifact root: ${root}`)

// --- ۶) ساختار دقیق: هیچ فایل اضافه‌ای مجاز نیست ---
const allowed = new Set([...EXPECTED_META, ...EXPECTED_PHASE_A.map((f) => `phase-a/migrations/${f}`), ...EXPECTED_PHASE_B.map((f) => `phase-b/migrations/${f}`)])
let allFiles = []
try {
  allFiles = walk(root)
} catch (e) {
  console.error(`[preflight] خواندن ساختار artifact ناموفق: ${e.message}`)
  process.exit(2)
}
for (const f of allFiles) {
  if (!allowed.has(f)) fail(`فایل غیرمنتظره در artifact: ${f}`)
}
for (const f of allowed) {
  if (!allFiles.includes(f)) fail(`فایل مورد انتظار موجود نیست: ${f}`)
}
if (failures.length === 0) ok(`ساختار artifact دقیق است (${allFiles.length} فایل)`)

// --- ۱) phase-a دقیقاً ۸ migration مورد انتظار ---
const phaseADir = path.join(root, 'phase-a', 'migrations')
const phaseAFiles = existsSync(phaseADir) ? readdirSync(phaseADir).filter((f) => f.endsWith('.sql')).sort() : []
const expectedSorted = [...EXPECTED_PHASE_A].sort()
if (JSON.stringify(phaseAFiles) !== JSON.stringify(expectedSorted)) {
  fail(`لیست phase-a مطابق انتظار نیست.\n  موجود:   ${JSON.stringify(phaseAFiles)}\n  موردانتظار: ${JSON.stringify(expectedSorted)}`)
} else {
  ok(`phase-a دقیقاً شامل ${EXPECTED_PHASE_A.length} migration مورد انتظار است`)
}

// --- ۲) نبود #4 در phase-a و نبود #10 در کل artifact ---
for (const f of phaseAFiles) {
  if (f.startsWith(PHASE_B_VERSION) || f.includes('rls_tightening')) fail(`migration #4 (${f}) در phase-a است`)
  if (f.startsWith(FORBIDDEN_VERSION) || f.includes('abandoned_cart_coupon_issue_unique')) fail(`migration #10 (${f}) در phase-a است`)
}
for (const f of allFiles) {
  if (f.includes(FORBIDDEN_VERSION) && !f.endsWith('SHA256SUMS')) {
    // فقط README/MANIFEST/verifier اجازهٔ اشاره به #10 را به‌عنوان «ممنوعه» دارند؛ نه هیچ فایل .sql
    if (f.endsWith('.sql')) fail(`migration #10 در artifact موجود است: ${f}`)
  }
  if (/\.(dump|gpg|key|pem|env|p12|jks)$/i.test(f)) fail(`فایل حساس در artifact: ${f}`)
}
const phaseBDir = path.join(root, 'phase-b', 'migrations')
const phaseBFiles = existsSync(phaseBDir) ? readdirSync(phaseBDir).filter((f) => f.endsWith('.sql')) : []
if (phaseBFiles.length !== 1 || phaseBFiles[0] !== EXPECTED_PHASE_B[0]) {
  fail(`phase-b باید دقیقاً شامل #4 باشد؛ موجود: ${JSON.stringify(phaseBFiles)}`)
} else {
  ok('#4 فقط در phase-b نگه داشته شده')
}

// --- ۵) فرمت نام فایل ---
for (const f of allFiles.filter((f) => f.endsWith('.sql'))) {
  const base = path.basename(f)
  if (!/^\d{14}_[a-z0-9_]+\.sql$/.test(base)) fail(`نام فایل migration نامعتبر: ${base}`)
}

// --- ۲) SHA256SUMS ---
const sumsPath = path.join(root, 'SHA256SUMS')
if (!existsSync(sumsPath)) {
  fail('SHA256SUMS موجود نیست')
} else {
  let checked = 0
  for (const rawLine of readFileSync(sumsPath, 'utf8').split('\n')) {
    const line = rawLine.trim()
    if (!line) continue
    const m = line.match(/^([0-9a-f]{64})\s+\*?(.+)$/)
    if (!m) { fail(`خط SHA256SUMS نامعتبر: ${rawLine}`); continue }
    const [, expectedHash, rel] = m
    const full = path.join(root, rel)
    if (!existsSync(full)) { fail(`فایل در SHA256SUMS موجود نیست: ${rel}`); continue }
    const actual = sha256File(full)
    if (actual !== expectedHash) fail(`checksum نامنطبق: ${rel}`)
    checked++
  }
  if (checked > 0 && !failures.some((f) => f.startsWith('checksum'))) ok(`SHA256 چک‌سام ${checked} فایل تأیید شد`)
}

// --- خروجی ---
console.log('[preflight] artifact path (برای ثبت در هر فرمان بعدی):')
console.log(`  ${root}`)
console.log('[preflight] ترتیب اعمال Phase A (همان ترتیبی که artifact اعلام می‌کند):')
for (const [i, f] of EXPECTED_PHASE_A.entries()) console.log(`  ${i + 1}. ${f}`)
console.log('[preflight] #4 (20261227094500_rls_tightening) فقط در phase-b — هرگز در این مسیر؛ #10 (20261230100000) ممنوع است.')
for (const n of notes) console.log(`[preflight] OK: ${n}`)
if (failures.length) {
  for (const f of failures) console.error(`[preflight] FAIL: ${f}`)
  console.error(`[preflight] نتیجه: FAIL (${failures.length} خطا) — هیچ فرمانی اجرا نشود.`)
  process.exit(1)
}
console.log('[preflight] نتیجه: PASS — artifact سالم است؛ این فقط گیت ورودی است و جای dry-run/backup نیست.')
