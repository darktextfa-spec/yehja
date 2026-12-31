// اجرای آزمون‌های واحد idempotency سفارش:
//   1) باندل‌کردن src/lib/orderIdempotency.ts با esbuild
//   2) اجرای node --test روی scripts/order-idempotency.test.mjs
import { spawnSync } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const distDir = join(root, 'scripts', '.test-dist')
rmSync(distDir, { recursive: true, force: true })
mkdirSync(distDir, { recursive: true })

const esbuild = join(root, 'node_modules', 'esbuild', 'bin', 'esbuild')
const b = spawnSync(esbuild, [join(root, 'src/lib/orderIdempotency.ts'), '--bundle', '--format=esm', `--outfile=${join(distDir, 'orderIdempotency.mjs')}`, '--log-level=error'], { stdio: 'inherit' })
if (b.status !== 0) process.exit(b.status ?? 1)

const t = spawnSync(process.execPath, ['--test', join(root, 'scripts/order-idempotency.test.mjs')], { stdio: 'inherit' })
process.exit(t.status ?? 1)
