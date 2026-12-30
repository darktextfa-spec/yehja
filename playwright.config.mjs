// Playwright config — E2E smoke کاتالوگ/سبد خرید روی بیلد واقعی استیج (preview).
// بدون هیچ سرویس/دیتابیس جدیدی؛ همهٔ درخواست‌ها به Supabase استیج از طریق مرورگر تست‌گر می‌روند
// و هر درخواست غیر GET/HEAD در e2e/*.spec سقط می‌شود (route guard).
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
  ],
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://127.0.0.1:4173',
    locale: 'fa-IR',
    timezoneId: 'Asia/Tehran',
    screenshot: 'on',
    trace: 'on',
  },
  projects: [
    { name: 'desktop-chrome', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile-chrome', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'npm run preview -- --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    timeout: 120_000,
    reuseExistingServer: !process.env.CI,
  },
})
