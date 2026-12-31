// AUDIT-05 — دروازهٔ ساخت (build gate): بدون env معتبر، bundle هرگز ساخته نمی‌شود.
//
// هدف: یک کلید محرمانه (sb_secret_…، JWT با role=service_role و …) **هرگز** وارد bundle نشود.
// این دروازه فقط وقتی کلید تنظیم شده باشد سخت‌گیرانه رد می‌کند؛ اگر هیچ envِ کلاینتی تنظیم نشده باشد،
// build ادامه پیدا می‌کند (bundle در آن صورت هیچ کلیدی حمل نمی‌کند و برنامه در لحظهٔ اجرا fail-fast می‌شود).
//
// یک منبع حقیقت دارد: src/lib/envCore.ts (همان validator خالصی که runtime هم از آن استفاده می‌کند).
// این اسکریپت envCore.ts را موقتاً با tsc محلی کامپایل می‌کند و validator واقعی را اجرا می‌کند — هرگز یک پیاده‌سازی موازی.
// پیام‌ها عمداً مقدار کلید را چاپ نمی‌کنند.
//
// اولویت بارگذاری env (هم‌خوان با vite build — mode=production):
//   .env  <  .env.local  <  .env.production  <  .env.production.local
// فقط متغیرهای VITE_* که کلیدهای عمومی کلاینت را تغذیه می‌کنند خوانده و بررسی می‌شوند؛ هیچ secretی چاپ نمی‌شود.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = path.join(root, 'node_modules', '.cache', 'yehja-env-check')
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx'

// --- بارگذاری هم‌خوان با vite (later files override earlier) ---
const loadedFiles = []
const loadOrder = ['.env', '.env.local', '.env.production', '.env.production.local']
const env = {}
for (const file of loadOrder) {
  const full = path.join(root, file)
  if (!existsSync(full)) continue
  try {
    process.loadEnvFile(full) // Node ≥ 20.12
    loadedFiles.push(file)
  } catch (e) {
    console.error('[check-public-env] خواندن ' + file + ' ناموفق بود:', (e && e.message) || e)
    process.exit(1)
  }
}
// مقادیر مؤثر: process.env برنده است (مثل vite که متغیرهای واقعی محیط را بر فایل‌های env مقدم می‌داند)
const KEYS = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY', 'VITE_OWNER_PHONE']
for (const k of KEYS) env[k] = process.env[k]

const anySet = KEYS.some((k) => typeof env[k] === 'string' && env[k].trim().length > 0)
if (!anySet) {
  console.log('[check-public-env] هیچ VITE_SUPABASE_* تنظیم نشده — build ادامه می‌یابد؛ bundle فاقد کلید خواهد بود و برنامه در اجرا fail-fast می‌شود (رجوع: docs/ENVIRONMENT.md).')
  process.exit(0)
}

// --- کامپایل یک‌بارهٔ envCore.ts (یک منبع حقیقت) ---
try { rmSync(outDir, { recursive: true, force: true }) } catch {}
mkdirSync(outDir, { recursive: true })
try {
  execFileSync(npx, ['tsc', 'src/lib/envCore.ts', '--outDir', outDir, '--module', 'commonjs', '--target', 'es2020', '--skipLibCheck', '--strict'], { cwd: root, stdio: 'inherit' })
} catch {
  console.error('[check-public-env] کامپایل envCore.ts ناموفق بود — build متوقف شد (fail-closed).')
  process.exit(1)
}

let validatePublicEnv
try {
  const mod = await import(pathToFileURL(path.join(outDir, 'envCore.js')).href)
  validatePublicEnv = mod.validatePublicEnv
} catch {
  console.error('[check-public-env] بارگذاری validator ناموفق بود — build متوقف شد (fail-closed).')
  process.exit(1)
}

try {
  validatePublicEnv(env)
  console.log('[check-public-env] تنظیمات عمومی معتبر است؛ bundle فقط کلید عمومی مجاز حمل می‌کند (فایل‌های بارگذاری‌شده: ' + (loadedFiles.join(', ') || '—') + ').')
} catch (e) {
  // پیام validator عمداً مقدار کلید را ندارد؛ آن را عیناً چاپ می‌کنیم
  console.error('[check-public-env] build متوقف شد:', (e && e.message) || 'env نامعتبر')
  process.exit(1)
}
