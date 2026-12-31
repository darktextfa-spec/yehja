// E2E smoke — کاتالوگ و سبد خرید Yehja روی Staging (فقط‌خواندنی).
// قانون آهنین این فایل: هیچ درخواست غیر GET/HEAD به *.supabase.co اجازه خروج ندارد (route abort).
// هیچ ورود/ثبت‌نام/سفارش/ticket ایجاد نمی‌شود؛ هیچ credential واقعی استفاده نمی‌شود.
import { test, expect } from '@playwright/test'

const SUPABASE_HOST = 'cmxlepeywtauyvvcksib.supabase.co'
const faToInt = (s) => {
  const FA = '۰۱۲۳۴۵۶۷۸۹'
  const ascii = [...String(s)].map((c) => (FA.indexOf(c) >= 0 ? String(FA.indexOf(c)) : c)).join('')
  const n = parseInt(ascii.replace(/[^0-9]/g, ''), 10)
  return Number.isFinite(n) ? n : NaN
}

function guards(page) {
  const bad = { writes: [], failedResponses: [], couponCalls: 0, consoleErrors: [], pageErrors: [], adminApi404: 0 }
  page.on('console', (m) => {
    if (m.type() !== 'error') return
    const text = m.text()
    // همان 404 شناخته‌شدهٔ استیج: کروم برای هر پاسخ ۴۰۴ خودش هم console.error تولید می‌کند.
    // فقط پیام «Failed to load resource … 404» که location آن دقیقاً همان Edge Function است نادیده گرفته می‌شود.
    let loc = ''
    try { loc = m.location()?.url ?? '' } catch { /* ignore */ }
    if (/^Failed to load resource/i.test(text) && loc.includes('/functions/v1/admin-api')) { bad.adminApi404 += 1; return }
    bad.consoleErrors.push(text)
  })
  page.on('pageerror', (e) => bad.pageErrors.push(String(e?.message ?? e)))
  page.on('response', (res) => {
    try {
      const u = new URL(res.url())
      if (u.hostname !== SUPABASE_HOST || res.status() < 400) return
      const key = `${res.status()} ${u.pathname}`
      // شکاف شناخته‌شدهٔ محیط استیج: Edge Function ‏admin-api در استیج منتشر نشده و صفحه محصول
      // برای reviews_list_public به آن GET می‌زند؛ اپ آن را مدیریت می‌کند. هیچ پاسخ >=400 دیگری مجاز نیست.
      if (key === '404 /functions/v1/admin-api') { bad.adminApi404 += 1; return }
      bad.failedResponses.push(key)
    } catch { /* ignore */ }
  })
  page.on('request', (req) => {
    try {
      const u = new URL(req.url())
      if (u.hostname === SUPABASE_HOST && u.pathname.includes('/rest/v1/yehja_coupons')) bad.couponCalls += 1
    } catch { /* ignore */ }
  })
  return bad
}

async function installWriteBlocker(page) {
  const writes = []
  await page.route(`**://${SUPABASE_HOST}/**`, (route) => {
    const m = route.request().method()
    if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return route.continue()
    writes.push(`${m} ${new URL(route.request().url()).pathname}`)
    return route.abort('blockedbyclient')
  })
  return writes
}

async function assertClean({ writes, bad, extraAssertion }) {
  expect(writes, 'درخواست نوشتنی به Supabase رخ داد').toEqual([])
  expect(bad.failedResponses, 'پاسخ >=400 از Supabase').toEqual([])
  expect(bad.consoleErrors, 'console.error در صفحه').toEqual([])
  expect(bad.pageErrors, 'pageerror (خطای ناگهانی JS)').toEqual([])
  if (bad.adminApi404 > 0) console.log(`[e2e] یادداشت استیج: ${bad.adminApi404}× 404 /functions/v1/admin-api (تابع در استیج منتشر نشده؛ اپ fallback می‌کند)`)
  if (extraAssertion) await extraAssertion()
}

// دکمهٔ اصلی CTA در صفحهٔ جزئیات محصول قبل از گرید «محصولات مرتبط» در DOM می‌آید؛
// کارت‌های مرتبط هم دقیقاً همین accessible name را دارند، پس .first() دکمهٔ اصلی را انتخاب می‌کند.
const mainAddToCart = (page) => page.getByRole('button', { name: 'افزودن به سبد', exact: true }).first()

test.beforeEach(async ({ page }) => {
  // هر تست با localStorage پاک شروع می‌شود (سبد خالی)
  await page.goto('/')
  await page.evaluate(() => { try { localStorage.clear() } catch { /* ignore */ } })
})

test('01 صفحه اصلی باز می‌شود؛ برند و نوار بالایی نمایش داده می‌شود', async ({ page }) => {
  const writes = await installWriteBlocker(page)
  const bad = guards(page)
  await page.goto('/')
  await expect(page).toHaveTitle(/یه جا/)
  await expect(page.getByRole('link', { name: /یه‌?جا/ }).first()).toBeVisible()
  await expect(page.locator('text=ارسال رایگان').first()).toBeVisible()
  await assertClean({ writes, bad })
})

test('02 کاتالوگ زندهٔ استیج بارگذاری می‌شود (۵۹۰ محصول فعال)', async ({ page }) => {
  const writes = await installWriteBlocker(page)
  const bad = guards(page)
  await page.goto('/#/shop')
  // seed هم ۵۹۰ کالا دارد، پس این عدد به‌تنهایی ثابت نمی‌کند داده زنده است؛
  // «زنده بودن» داده را تست‌های ۰۳/۰۴/۰۸ (کالاهای فقط-استیج) اثبات می‌کنند.
  await expect(page.getByText(/۵۹۰ محصول یافت شد/)).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('heading', { name: /فروشگاه/ })).toBeVisible()
  await assertClean({ writes, bad })
})

test('03 دسته‌بندی‌های زنده رندر می‌شوند و فیلتر دسته کار می‌کند', async ({ page }) => {
  const writes = await installWriteBlocker(page)
  const bad = guards(page)
  await page.goto('/#/shop')
  // گرید ابتدا با seed رندر می‌شود؛ منتظر می‌مانیم تا کاتالوگ زندهٔ استیج سوار شود
  await expect(page.getByText(/محصول یافت شد/).first()).toBeVisible({ timeout: 20_000 })
  // این دسته در seed وجود ندارد؛ فقط از کاتالوگ زندهٔ استیج می‌آید
  // در ویوپورت موبایل، پنل فیلتر پشت دکمهٔ «فیلترها» پنهان است؛ اول بازش می‌کنیم
  const filtersToggle = page.getByRole('button', { name: /فیلترها/ })
  if (await filtersToggle.isVisible().catch(() => false)) await filtersToggle.click()
  const clippers = page.locator('label', { hasText: 'ماشین اصلاح و ریش‌تراش' }).first()
  await expect(clippers).toBeVisible({ timeout: 20_000 })
  await clippers.click()
  await expect(page).toHaveURL(/category=clippers-shavers/)
  await expect(page.locator('[aria-label="افزودن به علاقه‌مندی‌ها"]').first()).toBeVisible()
  await assertClean({ writes, bad })
})

test('04 جست‌وجو کالای واقعی استیج را پیدا می‌کند؛ عبارت نامعتبر «چیزی پیدا نشد» می‌دهد', async ({ page }) => {
  const writes = await installWriteBlocker(page)
  const bad = guards(page)
  await page.goto('/#/shop')
  const search = page.getByLabel('جستجوی محصول')
  await search.fill('VGR V-140')
  await search.press('Enter')
  await expect(page).toHaveURL(/q=VGR(%20|\+)V-140/)
  await expect(page.getByRole('link', { name: /VGR V-140/ }).first()).toBeVisible({ timeout: 20_000 })
  await search.fill('zzz-nonsense-987')
  await search.press('Enter')
  await expect(page.getByText('چیزی پیدا نشد!')).toBeVisible()
  await assertClean({ writes, bad })
})

test('05 ورود به صفحه جزئیات محصول', async ({ page }) => {
  const writes = await installWriteBlocker(page)
  const bad = guards(page)
  await page.goto('/#/shop?q=VGR%20V-140')
  await page.getByRole('link', { name: /VGR V-140/ }).first().click()
  await expect(page).toHaveURL(/#\/product\/prod-vgr-v-140/)
  await expect(page.getByRole('heading', { name: /VGR V-140/ })).toBeVisible()
  await expect(mainAddToCart(page)).toBeVisible()
  await assertClean({ writes, bad })
})

test('06 افزودن محصول به سبد + نشان شمارندهٔ هدر', async ({ page }) => {
  const writes = await installWriteBlocker(page)
  const bad = guards(page)
  await page.goto('/#/product/prod-vgr-v-140')
  await mainAddToCart(page).click() // افزودن → سبد خودبه‌خود باز می‌شود
  await expect(page.getByRole('button', { name: 'سبد خرید' }).locator('text=۱')).toBeVisible()
  const cart = await page.evaluate(() => JSON.parse(localStorage.getItem('yehja-cart') || '[]'))
  expect(cart).toEqual([{ productId: 'prod-vgr-v-140', qty: 1 }])
  await assertClean({ writes, bad })
})

test('07 افزایش/کاهش تعداد؛ «کم کردن» تا صفر کالا را حذف می‌کند', async ({ page }) => {
  const writes = await installWriteBlocker(page)
  const bad = guards(page)
  await page.goto('/#/product/prod-vgr-v-140')
  await mainAddToCart(page).click() // افزودن → سبد خودبه‌خود باز می‌شود
  const drawer = page.getByRole('complementary', { name: 'سبد خرید' })
  await expect(drawer).toBeVisible()
  await drawer.getByRole('button', { name: 'افزودن', exact: true }).click()
  let cart = await page.evaluate(() => JSON.parse(localStorage.getItem('yehja-cart')))
  expect(cart[0].qty).toBe(2)
  await drawer.getByRole('button', { name: 'کم کردن' }).click()
  cart = await page.evaluate(() => JSON.parse(localStorage.getItem('yehja-cart')))
  expect(cart[0].qty).toBe(1)
  await drawer.getByRole('button', { name: 'کم کردن' }).click()
  await expect(drawer.getByText('سبد خریدت خالیه!')).toBeVisible()
  cart = await page.evaluate(() => JSON.parse(localStorage.getItem('yehja-cart')))
  expect(cart).toEqual([])
  await assertClean({ writes, bad })
})

test('08 افزودن دو کالای واقعی و تطبیق مبلغ قابل پرداخت', async ({ page }) => {
  const writes = await installWriteBlocker(page)
  const bad = guards(page)
  await page.goto('/#/shop?q=VGR%20V-140')
  await expect(page.getByRole('link', { name: /VGR V-140/ }).first()).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: /افزودن به سبد/ }).first().click() // افزودن → سبد باز می‌شود
  // پیش از ناوبری، سبدِ باز را می‌بندیم تا روی دکمهٔ افزودن کارت دوم نیفتد
  const drawer = page.getByRole('complementary', { name: 'سبد خرید' })
  await expect(drawer).toBeVisible()
  await page.getByRole('button', { name: 'بستن سبد' }).click()
  await page.goto('/#/shop?q=Kemei%20KM-2299')
  await expect(page.getByRole('link', { name: /Kemei KM-2299/ }).first()).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: /افزودن به سبد/ }).first().click() // سبد دوباره خودبه‌خود باز می‌شود
  // قیمت‌های زنده: VGR V-140 = 3,490,000 و Kemei KM-2299 = 2,160,000 تومان
  const expected = (3490000 + 2160000).toLocaleString('en-US') // "5,650,000"
  const fa = [...expected].map((c) => (/[0-9]/.test(c) ? '۰۱۲۳۴۵۶۷۸۹'[Number(c)] : c)).join('')
  await expect(drawer.getByText(`${fa} تومان`).first()).toBeVisible()
  // توجه (پس از BL-02): نوار «ارسال شما رایگان شد» فقط وقتی آستانه از store_info سرور می‌آید نمایش داده می‌شود.
  // Edge Function admin-api هنوز روی استیج منتشر نشده (دادهٔ ۴۰۴ شناخته‌شدهٔ همین فایل)، پس انتظار این نوار
  // در این job نادرست است و عمداً حذف شد. پس از G-01 (deploy تابع) + اعمال Phase A، با STAGING_STORE_INFO_READY=1 دوباره فعالش کنید.
  if (process.env.STAGING_STORE_INFO_READY === '1') {
    await expect(drawer.getByText(/ارسال شما رایگان شد/)).toBeVisible()
  }
  // جمع جزء و مبلغ قابل پرداخت، هر دو باید دقیقاً «۵,۶۵۰,۰۰۰ تومان» باشند (دو خط prices واحد متفاوت‌اند)
  const matches = await drawer.getByText(`${fa} تومان`).count()
  expect(matches).toBe(2)
  await assertClean({ writes, bad })
})

test('09 سبد پس از Refresh حفظ می‌شود (localStorage)', async ({ page }) => {
  const writes = await installWriteBlocker(page)
  const bad = guards(page)
  await page.goto('/#/product/prod-vgr-v-140')
  await mainAddToCart(page).click()
  await expect(page.getByRole('button', { name: 'سبد خرید' }).locator('text=۱')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: 'سبد خرید' }).locator('text=۱')).toBeVisible()
  await page.getByRole('button', { name: 'سبد خرید' }).click()
  await expect(page.getByRole('complementary', { name: 'سبد خرید' }).getByRole('link', { name: /VGR V-140/ })).toBeVisible()
  await assertClean({ writes, bad })
})

test('10 صفحات عمومی هیچ درخواستی به yehja_coupons نمی‌زنند و کدهای seed دیده نمی‌شوند', async ({ page }) => {
  const writes = await installWriteBlocker(page)
  const bad = guards(page)
  await page.goto('/')
  await page.goto('/#/shop')
  await page.getByText(/۵۹۰ محصول یافت شد/).waitFor({ timeout: 20_000 })
  await expect(page.getByText('YEHJA10')).toHaveCount(0)
  await expect(page.getByText('NOOR500')).toHaveCount(0)
  await expect(page.getByText('ARVAND15')).toHaveCount(0)
  expect(bad.couponCalls, 'درخواست به yehja_coupons در صفحات عمومی').toBe(0)
  await assertClean({ writes, bad })
})

test('11 موبایل: هدر، جستجوی فعال و گرید دو ستونهٔ محصولات', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'این تست فقط در پروژهٔ موبایل معنا دارد')
  const writes = await installWriteBlocker(page)
  const bad = guards(page)
  await page.goto('/#/shop')
  await expect(page.getByText(/۵۹۰ محصول یافت شد/)).toBeVisible({ timeout: 20_000 })
  const card = page.locator('.tilt-card').first()
  const box = await card.boundingBox()
  expect(box?.width).toBeLessThan(230) // گرید دو ستونهٔ ۲xl در ویوپورت ۳۷۵px
  // رگرسیون: فروشگاه نباید اسکرول افقی ناخواسته داشته باشد (باگ ۹۹ دکمهٔ صفحه‌بندی)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow, 'اسکرول افقی ناخواسته در گرید فروشگاه').toBeLessThanOrEqual(1)
  const search = page.getByLabel('جستجوی محصول')
  await search.fill('کوله')
  await search.press('Enter')
  await expect(page).toHaveURL(/q=/)
  await expect(page.locator('.tilt-card').first()).toBeVisible()
  await assertClean({ writes, bad })
})
