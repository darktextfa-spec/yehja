// مغز «دستیار فوق‌هوشمند مالک» — همهٔ عملیات پنل مالک از طریق چت، با تأیید صریح برای تغییرات
import {
  adminApi, teamApi, catalogApi, settingsApi, logsApi, emailApi,
  type RemoteOrder, type RemoteProduct, type RemoteProfile, type RemoteReview, type RemoteCoupon,
} from '../adminApi'
import { norm, hasAny, matchProduct, parseFaNumber, faNum, formatToman, allNumbers, productTokens } from './nlu'
import { ORDER_STATUS_FA } from './storefront'

export interface PendingAction {
  id: string
  title: string
  detail: string
  danger?: boolean
  apply(): Promise<string>
}
export interface OwnerReply {
  text: string
  quick?: string[]
  pendingAction?: PendingAction
}

export const OWNER_QUICK = ['خلاصهٔ وضعیت', 'سفارش‌های در انتظار', 'آخرین دیدگاه‌ها', 'کوپن‌ها', 'کمک']
const uid = () => Math.random().toString(36).slice(2, 9)
const reply = (text: string, quick?: string[]): OwnerReply => ({ text, quick })
const confirm = (title: string, detail: string, apply: () => Promise<string>, danger = false): OwnerReply => ({
  text: `برای اجرا، تأیید کنید:\n${title}`,
  pendingAction: { id: uid(), title, detail, danger, apply },
})

const helpText = () =>
  'من می‌توانم تقریباً همهٔ پنل مالک را اداره کنم 🤖\n\n' +
  '• گزارش: «خلاصهٔ وضعیت»، «امروز چند سفارش داشتیم»\n' +
  '• سفارش: «سفارش‌های در انتظار»، «سفارش ۱۰۲۳ را بفرست»، «سفارش ۱۰۲۳ را تحویل بده»\n' +
  '• محصول: «قیمت ساعت X را ۲ میلیون کن»، «موجودی X را ۵۰»، «X را غیرفعال کن»\n' +
  '• تیم: «تیم رو نشون بده»، «شماره 0912… را بلاک کن»، «آنبلاک …»\n' +
  '• دیدگاه: «دیدگاه‌های در انتظار»، «تأیید دیدگاه آخر»، «رد دیدگاه آخر»\n' +
  '• کوپن: «لیست کوپن‌ها»، «کوپن YALDA با ۲۰ درصد بساز»، «کوپن YALDA را حذف کن»\n' +
  '• تنظیمات: «نوار اعلان را … بذار»، «ایمیل خودکار سفارش را خاموش/روشن کن»\n' +
  '• ایمیل: «ایمیل همگانی موضوع … متن …» (ارسال با تأیید شما)\n' +
  '• لاگ: «آخرین پیامک‌ها»، «رویدادهای امنیتی»\n\n' +
  '⚠️ هیچ تغییری بدون دکمهٔ «تأیید و اجرا» انجام نمی‌شود؛ عملیات خطرناک با هشدار مشخص می‌شوند.'

const findRemoteOrder = (orders: RemoteOrder[], t: string): RemoteOrder | undefined => {
  const digits = allNumbers(t).filter((n) => n >= 100)
  for (const d of digits) {
    const hit = orders.find((o) => (o.order_number ?? '').replace(/\D/g, '').includes(String(d)))
    if (hit) return hit
  }
  return undefined
}
const findProductByText = (products: RemoteProduct[], t: string) => matchProduct(products, t)
const findTeamByText = (users: RemoteProfile[], t: string): RemoteProfile | undefined => {
  const tokens = norm(t).split(' ').filter((w) => w.length > 2)
  const digits = allNumbers(t).join('')
  return users.find((u) => {
    const name = norm(`${u.name} ${u.first_name ?? ''} ${u.last_name ?? ''}`)
    const phone = String(u.phone ?? '')
    if (digits && phone.includes(digits)) return true
    return tokens.some((tok) => name.includes(tok))
  })
}

export async function ownerAnswer(raw: string): Promise<OwnerReply> {
  const t = norm(raw)
  if (!t) return reply(helpText(), OWNER_QUICK)

  // ---------- راهنما ----------
  if (hasAny(t, ['کمک', 'راهنما', 'چیکار', 'چه کاری', 'توانایی', 'بلد'])) return reply(helpText(), OWNER_QUICK)
  if (hasAny(t, ['سلام', 'درود']) && t.length < 20) return reply('سلام مالک عزیز 🌹 در خدمتم — «کمک» را بنویسید تا فهرست کارها را ببینید.', OWNER_QUICK)

  // ---------- گزارش و خلاصهٔ وضعیت ----------
  if (hasAny(t, ['آمار', 'خلاصه', 'گزارش', 'وضعیت کلی', 'دیشب', 'چند سفارش']) || (t.includes('امروز') && t.includes('سفارش'))) {
    try {
      const [stats, ordersRes] = await Promise.all([adminApi.stats(), adminApi.orders()])
      const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0)
      const todays = ordersRes.orders.filter((o) => Date.parse(o.created_at) >= todayStart.getTime())
      const todayRevenue = todays.reduce((s2, o) => s2 + Number(o.total_amount ?? 0), 0)
      return reply(
        `📊 خلاصهٔ وضعیت فروشگاه:\n` +
        `• سفارش کل: ${faNum(stats.orders)} عدد (امروز: ${faNum(todays.length)} — ${formatToman(todayRevenue)})\n` +
        `• درآمد کل ثبت‌شده: ${formatToman(stats.revenue)}\n` +
        `• سفارش‌های در انتظار: ${faNum(stats.pending)}\n` +
        `• محصولات ثبت‌شده: ${faNum(stats.products)}\n\n` +
        `«سفارش‌های در انتظار» را بنویسید تا لیستش را ببینید.`,
        ['سفارش‌های در انتظار', 'آخرین دیدگاه‌ها', 'کوپن‌ها'],
      )
    } catch (e) { return reply(`بارگذاری آمار ناموفق بود: ${(e as Error).message}`) }
  }

  // ---------- فهرست سفارش‌ها ----------
  if (hasAny(t, ['سفارش ها', 'سفارشهای', 'سفارش های', 'لیست سفارش', 'سفارش در انتظار']) || (t.includes('در انتظار') && !allNumbers(t).length)) {
    try {
      const pendingOnly = t.includes('انتظار')
      const { orders } = await adminApi.orders(pendingOnly ? 'pending' : 'all')
      const list = orders.slice(0, 5)
      if (!list.length) return reply(pendingOnly ? 'سفارشی در انتظار نیست ✅' : 'هنوز سفارشی ثبت نشده است.', OWNER_QUICK)
      const lines = list.map((o) => `• ${o.order_number} — ${o.customer_name || 'مشتری'} — ${ORDER_STATUS_FA[o.status] ?? o.status} — ${formatToman(Number(o.total_amount ?? 0))}`)
      return reply(`${pendingOnly ? 'سفارش‌های در انتظار' : 'آخرین سفارش‌ها'}:\n${lines.join('\n')}\n\nبرای تغییر وضعیت بنویسید: «سفارش <شماره> را بفرست»`, ['خلاصهٔ وضعیت'])
    } catch (e) { return reply(`بارگذاری سفارش‌ها ناموفق بود: ${(e as Error).message}`) }
  }

  // ---------- تغییر وضعیت سفارش ----------
  if (t.includes('سفارش') && allNumbers(t).length) {
    const statusWord: [string[], string][] = [
      [['پردازش'], 'processing'],
      [['بفرست', 'بفرسته', 'ارسال', 'پست شد', 'تحویل پست'], 'shipped'],
      [['تحویل'], 'delivered'],
      [['کنسل', 'لغو'], 'cancelled'],
      [['مرجوع', 'عودت'], 'refunded'],
      [['پرداخت'], 'paid'],
      [['انتظار'], 'pending'],
    ]
    for (const [words, status] of statusWord) {
      if (!hasAny(t, words)) continue
      try {
        const { orders } = await adminApi.orders()
        const order = findRemoteOrder(orders, t)
        if (!order) return reply('سفارشی با این شماره پیدا نکردم. شماره را دقیق‌تر بنویسید (مثلاً «سفارش ۲۵۶ را بفرست»).')
        return confirm(
          `سفارش ${order.order_number} ← «${ORDER_STATUS_FA[status] ?? status}»`,
          `مشتری: ${order.customer_name || '—'} · مبلغ ${formatToman(Number(order.total_amount ?? 0))} · وضعیت فعلی: ${ORDER_STATUS_FA[order.status] ?? order.status}`,
          async () => { await adminApi.updateOrder(order.id, status); return `✅ وضعیت سفارش ${order.order_number} به «${ORDER_STATUS_FA[status] ?? status}» تغییر کرد.` },
        )
      } catch (e) { return reply(`خطا در واکشی سفارش‌ها: ${(e as Error).message}`) }
    }
  }

  // ---------- تیم / کاربران ----------
  if (hasAny(t, ['تیم', 'کاربر', 'اعضا', 'ادمین', 'فروشنده', 'مدیر'])) {
    try {
      const { users } = await teamApi.list()
      if (hasAny(t, ['بلاک', 'مسدود']) && !hasAny(t, ['آنبلاک', 'رفع'])) {
        const target = findTeamByText(users, t)
        if (!target) return reply('این کاربر پیدا نشد؛ نام یا شماره را دقیق‌تر بنویسید.')
        if (target.role === 'owner') return reply('حساب مالک قابل مسدودسازی نیست.')
        return confirm(`مسدودسازی «${target.name}» (${faNum(target.phone ?? '')})`, 'این کاربر دیگر وارد پنل/سایت نمی‌شود؛ هر زمان «آنبلاک» کنید برمی‌گردد.', async () => { await teamApi.setBlocked(target.id, true); return `🚫 ${target.name} مسدود شد.` }, true)
      }
      if (hasAny(t, ['آنبلاک', 'رفع مسدود', 'رفع‌مسدود'])) {
        const target = findTeamByText(users, t)
        if (!target) return reply('این کاربر پیدا نشد.')
        return confirm(`رفع مسدودیت «${target.name}»`, 'دسترسی این کاربر دوباره فعال می‌شود.', async () => { await teamApi.setBlocked(target.id, false); return `✅ ${target.name} دوباره فعال شد.` })
      }
      const staff = users.filter((u) => u.role !== 'customer').slice(0, 10)
      const lines = (staff.length ? staff : users.slice(0, 10)).map((u) => `• ${u.name} — ${u.role === 'owner' ? 'مالک' : u.role === 'admin' ? 'مدیر' : u.role === 'seller' ? 'فروشنده' : 'مشتری'} — ${faNum(u.phone ?? '—')}${u.is_blocked ? ' — 🚫مسدود' : ''}`)
      return reply(`👥 اعضای تیم:\n${lines.join('\n')}`, ['خلاصهٔ وضعیت'])
    } catch (e) { return reply(`خطا در واکشی تیم: ${(e as Error).message}`) }
  }

  // ---------- دیدگاه‌ها ----------
  if (hasAny(t, ['دیدگاه', 'نظر', 'کامنت'])) {
    try {
      if (hasAny(t, ['تأیید آخر', 'تایید آخر', 'تأیید آخرین', 'آخر را تأیید', 'تأیید کن']) || (t.includes('تأیید') && t.includes('آخر')) || (t.includes('تایید') && t.includes('آخر'))) {
        const { reviews } = await catalogApi.reviews('pending')
        const last = reviews[0]
        if (!last) return reply('دیدگاه در انتظاری نیست ✅')
        return confirm(`تأیید دیدگاه ${faNum(last.id.slice(0, 6))}… (${faNum(last.rating)} ستاره)`, (last.data?.comment ?? '').slice(0, 140) || 'بدون متن', async () => { await catalogApi.setReviewStatus(last.id, 'approved'); return '✅ دیدگاه تأیید و منتشر شد.' })
      }
      if (t.includes('رد')) {
        const { reviews } = await catalogApi.reviews('pending')
        const last = reviews[0]
        if (!last) return reply('دیدگاه در انتظاری نیست ✅')
        return confirm(`رد دیدگاه ${faNum(last.id.slice(0, 6))}…`, (last.data?.comment ?? '').slice(0, 140) || 'بدون متن', async () => { await catalogApi.setReviewStatus(last.id, 'rejected'); return '🗑 دیدگاه رد شد.' }, true)
      }
      const { reviews } = await catalogApi.reviews('pending')
      if (!reviews.length) return reply('دیدگاه در انتظاری ندارید ✅', OWNER_QUICK)
      const lines = reviews.slice(0, 5).map((r: RemoteReview) => `• ${faNum(r.rating)}⭐ ${(r.data?.comment ?? '').slice(0, 60)} — ${r.data?.userName ?? 'ناشناس'}`)
      return reply(`💬 دیدگاه‌های در انتظار:\n${lines.join('\n')}\n\nبرای تأیید بنویسید: «تأیید دیدگاه آخر»`, ['تأیید دیدگاه آخر', 'رد دیدگاه آخر'])
    } catch (e) { return reply(`خطا در واکشی دیدگاه‌ها: ${(e as Error).message}`) }
  }

  // ---------- کوپن‌ها ----------
  if (t.includes('کوپن')) {
    try {
      const codeMatch = t.match(/[a-z0-9_-]{3,32}/i)
      const code = codeMatch ? codeMatch[0].toUpperCase() : null
      const { coupons } = await catalogApi.coupons()
      if (hasAny(t, ['حذف']) && code) {
        const c = coupons.find((x) => x.code.toUpperCase() === code)
        if (!c) return reply(`کوپنی با کد ${code} پیدا نشد.`)
        return confirm(`حذف کوپن ${c.code}`, `${c.data?.type === 'percent' ? `${faNum(c.data?.value ?? 0)}٪` : formatToman(c.data?.value ?? 0)} — غیرقابل بازگشت`, async () => { await catalogApi.deleteCoupon(c.id); return `🗑 کوپن ${c.code} حذف شد.` }, true)
      }
      if ((hasAny(t, ['غیرفعال']) || hasAny(t, ['فعال'])) && code) {
        const c = coupons.find((x) => x.code.toUpperCase() === code)
        if (!c) return reply(`کوپنی با کد ${code} پیدا نشد.`)
        const next = !hasAny(t, ['غیرفعال'])
        return confirm(`${next ? 'فعال' : 'غیرفعال'}‌سازی کوپن ${c.code}`, `وضعیت فعلی: ${c.is_active ? 'فعال' : 'غیرفعال'}`, async () => { await catalogApi.toggleCoupon(c.id, next); return `✅ کوپن ${c.code} ${next ? 'فعال' : 'غیرفعال'} شد.` })
      }
      if (hasAny(t, ['بساز', 'ایجاد', 'اضافه', 'جدید']) && code) {
        const isPercent = t.includes('درصد') || t.includes('٪')
        const value = parseFaNumber(t)
        if (!value) return reply('مقدار تخفیف را بنویسید؛ مثلاً «کوپن YALDA با ۲۰ درصد بساز» یا «کوپن OFF500 با ۵۰۰ هزار تومان بساز».')
        return confirm(`ساخت کوپن ${code}`, `${isPercent ? `${faNum(value)}٪ تخفیف` : formatToman(value) + ' تخفیف ثابت'} · ظرفیت ۱۰۰ · فعال بلافاصله`, async () => {
          await catalogApi.saveCoupon({ code, title: code, type: isPercent ? 'percent' : 'fixed', value, minOrderAmount: 0, maxDiscountAmount: 0, usageLimit: 100, expiresAt: null, isActive: true })
          return `🎟 کوپن ${code} ساخته و فعال شد.`
        })
      }
      if (!coupons.length) return reply('کوپنی ثبت نشده است.', OWNER_QUICK)
      const lines = coupons.slice(0, 10).map((c: RemoteCoupon) => `• ${c.code} — ${c.data?.type === 'percent' ? `${faNum(c.data?.value ?? 0)}٪` : formatToman(c.data?.value ?? 0)} — ${c.is_active ? 'فعال' : 'غیرفعال'} — استفاده: ${faNum(c.data?.usedCount ?? 0)}/${faNum(c.data?.usageLimit ?? 0)}`)
      return reply(`🎟 کوپن‌ها:\n${lines.join('\n')}`, ['خلاصهٔ وضعیت'])
    } catch (e) { return reply(`خطا در واکشی کوپن‌ها: ${(e as Error).message}`) }
  }

  // ---------- تنظیمات فروشگاه ----------
  if (t.includes('نوار اعلان') || t.includes('ایمیل خودکار') || t.includes('ایمیل خوشامدگویی') || t.includes('ایمیل خوش‌آمدگویی')) {
    if (t.includes('ایمیل خوشامدگویی') || t.includes('ایمیل خوش‌آمدگویی')) {
      const enable = !(t.includes('خاموش') || t.includes('غیرفعال'))
      return confirm(`${enable ? 'روشن' : 'خاموش'} کردن ایمیل خوشامدگویی`, `ایمیل خوشامدگویی به مشتریان تازه‌ثبت‌شده ${enable ? 'ارسال می‌شود' : 'ارسال نمی‌شود'}.`, async () => { await settingsApi.patch({ welcomeEmailNotifications: enable }); return `✅ ایمیل خوشامدگویی ${enable ? 'روشن' : 'خاموش'} شد.` })
    }
    if (t.includes('ایمیل خودکار')) {
      const enable = !(t.includes('خاموش') || t.includes('غیرفعال'))
      return confirm(`${enable ? 'روشن' : 'خاموش'} کردن ایمیل خودکار سفارش`, `ایمیل‌های paid/processing/shipped/delivered به مشتری ${enable ? 'ارسال می‌شوند' : 'ارسال نمی‌شوند'}.`, async () => { await settingsApi.patch({ orderEmailNotifications: enable }); return `✅ ایمیل خودکار سفارش ${enable ? 'روشن' : 'خاموش'} شد.` })
    }
    if (hasAny(t, ['خاموش', 'غیرفعال', 'بردار'])) {
      return confirm('خاموش کردن نوار اعلان', 'نوار بالای سایت نمایش داده نمی‌شود.', async () => { await settingsApi.patch({ announcementEnabled: false }); return '✅ نوار اعلان خاموش شد.' })
    }
    if (hasAny(t, ['روشن', 'فعال'])) {
      return confirm('روشن کردن نوار اعلان', 'نوار بالای سایت دوباره نمایش داده می‌شود.', async () => { await settingsApi.patch({ announcementEnabled: true }); return '✅ نوار اعلان روشن شد.' })
    }
    const m = raw.match(/(?:بذار|بکن|تغییر بده|بنویس)\s*(?:به\s*)?[:\s]*(.+)/)
    const text = (m?.[1] ?? '').trim().slice(0, 200)
    if (text.length >= 2) {
      return confirm('تغییر متن نوار اعلان', `متن جدید: «${text}»`, async () => { await settingsApi.patch({ announcementBar: text, announcementEnabled: true }); return '✅ متن نوار اعلان به‌روز شد و روشن است.' })
    }
    return reply('متن جدید را بنویسید؛ مثلاً «نوار اعلان را حراج ویژه تا پایان هفته بذار»')
  }

  // ---------- ایمیل همگانی / تکی ----------
  if (t.includes('ایمیل') && (t.includes('همگانی') || t.includes('به همه') || t.includes('همگانی'))) {
    const m = raw.match(/موضوع\s*[:؛]?\s*(.+?)(?:\s+متن\s*[:؛]?\s*([\s\S]+))?$/i)
    const subject = (m?.[1] ?? '').trim().slice(0, 180)
    const message = (m?.[2] ?? '').trim()
    if (!subject || message.length < 2) return reply('فرمت: «ایمیل همگانی موضوع حراج ویژه متن توضیح…»')
    try {
      const { count } = await emailApi.broadcastCount()
      return confirm(`ارسال همگانی به ${faNum(count)} مشتری`, `موضوع: «${subject}»`, async () => { const r = await emailApi.broadcast(subject, message); return `📧 ارسال شد: ${faNum(r.sent)} موفق، ${faNum(r.failed)} ناموفق.` }, true)
    } catch (e) { return reply(`خطا: ${(e as Error).message}`) }
  }
  const mailMatch = raw.match(/([\w.+-]+@[\w-]+(?:\.[\w-]+)+)/)
  if (mailMatch && t.includes('ایمیل')) {
    const to = mailMatch[1]
    const m = raw.match(/موضوع\s*[:؛]?\s*(.+?)(?:\s+متن\s*[:؛]?\s*([\s\S]+))?$/i)
    const subject = (m?.[1] ?? '').trim().slice(0, 180)
    const message = (m?.[2] ?? '').trim()
    if (!subject || message.length < 2) return reply('فرمت: «به admin@example.com ایمیل بفرست موضوع … متن …»')
    return confirm(`ارسال ایمیل به ${to}`, `موضوع: «${subject}»`, async () => { await emailApi.send(to, subject, message); return `📧 ایمیل به ${to} ارسال شد.` }, true)
  }

  // ---------- لاگ‌ها ----------
  if (hasAny(t, ['پیامک', 'sms'])) {
    try {
      const { logs } = await logsApi.sms()
      const lines = logs.slice(0, 5).map((l) => `• ${new Date(l.created_at).toLocaleTimeString('fa-IR')} — ${faNum(l.recipient)} — ${l.status}`)
      return reply(`📨 آخرین پیامک‌ها:\n${lines.join('\n') || 'لاگی ثبت نشده است.'}`)
    } catch (e) { return reply(`خطا در واکشی لاگ پیامک: ${(e as Error).message}`) }
  }
  if (hasAny(t, ['امنیت', 'مشکوک', 'ورود مشکوک', 'نفوذ'])) {
    try {
      const { events } = await logsApi.security()
      const lines = events.slice(0, 5).map((e) => `• ${new Date(e.created_at).toLocaleTimeString('fa-IR')} — ${e.event_type} — ${e.severity ?? '—'}`)
      return reply(`🛡 آخرین رویدادهای امنیتی:\n${lines.join('\n') || 'رویدادی ثبت نشده است.'}`)
    } catch (e) { return reply(`خطا در واکشی رویدادهای امنیتی: ${(e as Error).message}`) }
  }

  // ---------- محصولات: تغییر و استعلام ----------
  try {
    const wantsPrice = hasAny(t, ['قیمت', 'قیمتش']) && hasAny(t, ['کن', 'بذار', 'تغییر', 'تنظیم', 'بکن']) && allNumbers(t).length > 0
    const wantsStock = t.includes('موجودی') && allNumbers(t).length > 0 && hasAny(t, ['کن', 'بذار', 'تغییر', 'بکن'])
    const wantsToggle = hasAny(t, ['غیرفعال']) || (t.includes('فعال') && hasAny(t, ['کن', 'بکن', 'بذار']))
    if (wantsPrice || wantsStock || wantsToggle) {
      const { products } = await adminApi.products()
      const hits = findProductByText(products, raw)
      if (hits.length === 0) return reply('محصولی با این مشخصات پیدا نکردم. بخشی از نام دقیق را بنویسید.')
      if (hits.length > 1) return reply(`چند محصول شبیه پیدا شد؛ دقیق‌تر بنویسید:\n${hits.slice(0, 5).map((p) => `• ${p.title}`).join('\n')}`)
      const p = hits[0]
      if (wantsPrice) {
        const price = parseFaNumber(t)
        if (!price || price < 1000) return reply('قیمت را بنویسید؛ مثلاً «قیمت ساعت نگین را ۲ میلیون کن»')
        return confirm(`قیمت «${p.title}» ← ${formatToman(price)}`, `قیمت فعلی: ${formatToman(p.price)}`, async () => { await adminApi.updateProduct({ id: p.id, price }); return `✅ قیمت «${p.title}» به ${formatToman(price)} تغییر کرد.` })
      }
      if (wantsStock) {
        const stock = allNumbers(t)[0] ?? 0
        return confirm(`موجودی «${p.title}» ← ${faNum(stock)}`, `موجودی فعلی: ${faNum(p.stock)}`, async () => { await adminApi.updateProduct({ id: p.id, stock }); return `✅ موجودی «${p.title}» به ${faNum(stock)} عدد تغییر کرد.` })
      }
      const next = !t.includes('غیرفعال')
      return confirm(`${next ? 'فعال' : 'غیرفعال'} کردن «${p.title}»`, 'محصول در فروشگاه ' + (next ? 'قابل خرید می‌شود' : 'از فروشگاه مخفی می‌شود') + '.', async () => { await adminApi.updateProduct({ id: p.id, is_active: next }); return `✅ «${p.title}» ${next ? 'فعال' : 'غیرفعال'} شد.` })
    }
    const wantsInfo = hasAny(t, ['قیمت', 'چنده', 'موجودی', 'موجود'])
    const kw = productTokens(raw)
    if (wantsInfo && kw.length) {
      const { products } = await adminApi.products()
      const hits = matchProduct(products, raw).slice(0, 3)
      if (!hits.length) return reply('محصولی با این نام پیدا نکردم.')
      const lines = hits.map((p) => `• ${p.title} — ${formatToman(p.price)} — ${p.stock > 0 ? `${faNum(p.stock)} عدد موجود` : 'ناموجود'}`)
      return reply(lines.join('\n'))
    }
  } catch (e) { return reply(`خطا در واکشی محصولات: ${(e as Error).message}`) }

  // ---------- پیش‌فرض ----------
  return reply('صادقانه بگویم این را بلد نیستم 🙏 ولی فهرست کامل کارهایم را با «کمک» ببینید.', OWNER_QUICK)
}
