// مغز دستیار مشتری/مهمان — ساخته‌شده بر پایهٔ داده واقعی فروشگاه (بدون LLM، رایگان و سریع)
import type { Product } from '../../types'
import { myOrdersApi, type MyOrder, type PublicStoreInfo } from '../adminApi'
import { norm, hasAny, matchProduct, parseFaNumber, faNum, formatToman } from './nlu'

export interface AssistantProductCard {
  id: string
  title: string
  price: number
  salePrice?: number
  stock: number
  model: Product['model']
  imageUrl?: string
}
export interface AssistantReply {
  text: string
  products?: AssistantProductCard[]
  quick?: string[]
}

export const QUICK_REPLIES = ['ارزان‌ترین‌ها', 'پرفروش‌ترین‌ها', 'زمان ارسال', 'پیگیری سفارش من', 'پشتیبانی']

const card = (p: Product): AssistantProductCard => ({
  id: p.id,
  title: p.title,
  price: p.price,
  salePrice: p.salePrice,
  stock: p.stock,
  model: p.model,
  imageUrl: p.imageUrl,
})
const priceOf = (p: Product) => (p.salePrice && p.salePrice > 0 ? p.salePrice : p.price)
const effective = (p: Product) => priceOf(p)

export const ORDER_STATUS_FA: Record<string, string> = {
  pending: 'در انتظار پرداخت',
  paid: 'پرداخت‌شده',
  processing: 'در حال آماده‌سازی',
  shipped: 'ارسال‌شده',
  delivered: 'تحویل‌داده‌شده',
  cancelled: 'لغو‌شده',
  refunded: 'مرجوع‌شده',
}

const GREET = ['سلام', 'درود', 'صبح بخیر', 'ظهر بخیر', 'عصر بخیر', 'شب بخیر', 'هلا', 'hi', 'hello']
const HELP = ['کمک', 'راهنما', 'چی کار', 'چه کار', 'توانایی', 'بلدی', 'میتونی', 'میتونی چیکار']
const ORDER_TRACK = ['سفارش من', 'پیگیری سفارش', 'وضعیت سفارش', 'سفارشم', 'رهگیری', 'سفارشمو', 'سفارشم کجاست', 'سفارش من کجاست', 'سفارشم«']

const helpText = () =>
  'من «دستیار هوشمند یه جا» هستم ✨ می‌توانم:\n• محصول پیدا کنم و قیمت و موجودی بگویم («قیمت ساعت سنگون چنده؟»)\n• زیر بودجه پیشنهاد بدهم («زیر ۲ میلیون تومان»)\n• پرفروش‌ها و پیشنهادهای ویژه را نشان دهم\n• زمان ارسال، روش پرداخت (درب محل) و شرایط مرجوعی را توضیح دهم\n• سفارش‌های شما را پیگیری کنم (مخصوص اعضا)\n• سؤالات متداول و راه‌های پشتیبانی را بگویم'

export async function storefrontAnswer(
  raw: string,
  ctx: { products: Product[]; isSignedIn: boolean; storeInfo: PublicStoreInfo | null },
): Promise<AssistantReply> {
  const t = norm(raw)
  const products = ctx.products.filter((p) => p.stock > 0 || true)
  const info = ctx.storeInfo
  const supportLine = `📞 پشتیبانی: ${info?.supportMobile || '09924965205'} (${info?.supportHoursText || 'تایم اداری'})\n✉️ ایمیل: ${info?.email || 'support@yehja.ir'}`

  // ۱) سلام و احوال
  if (!t || GREET.some((g) => t === norm(g) || t.startsWith(norm(g) + ' '))) {
    return {
      text: 'سلام و وقت بخیر 🌟 خوش آمدید! در انتخاب محصول، قیمت و پیگیری سفارش کمکتان می‌کنم. چه چیزی برایتان پیدا کنم؟',
      quick: QUICK_REPLIES,
    }
  }

  // ۲) راهنما
  if (hasAny(t, HELP)) return { text: helpText(), quick: QUICK_REPLIES }

  // ۳) پیگیری سفارش
  if (hasAny(t, ORDER_TRACK) || (t.includes('سفارش') && hasAny(t, ['من', 'وضعیت', 'پیگیری', 'رهگیری', 'کجا', 'آخرین']))) {
    if (!ctx.isSignedIn) {
      return { text: 'برای پیگیری سفارش باید وارد حساب خود شوید. پس از ورود، «وضعیت سفارشم» را بپرسید.', quick: ['زمان ارسال', 'پشتیبانی'] }
    }
    try {
      const { orders } = await myOrdersApi.list()
      if (orders.length === 0) return { text: 'هنوز سفارشی با شماره‌موبایل شما ثبت نشده است. 🛒', quick: ['پرفروش‌ترین‌ها', 'پشتیبانی'] }
      const lines = orders.slice(0, 3).map((o: MyOrder) => {
        const d = new Date(o.created_at).toLocaleDateString('fa-IR')
        return `• سفارش ${faNum(o.order_number)} — ${ORDER_STATUS_FA[o.status] ?? o.status} — ${formatToman(o.total_amount)} — ${d}`
      })
      return { text: `آخرین سفارش‌های شما:\n${lines.join('\n')}\n\nجزئیات کامل در «حساب کاربری ← سفارش‌های من».`, quick: ['زمان ارسال', 'پشتیبانی'] }
    } catch {
      return { text: 'در حال حاضر امکان استعلام سفارش نیست؛ دقایقی دیگر تلاش کنید یا با پشتیبانی تماس بگیرید.\n' + supportLine }
    }
  }

  // ۴) ارسال و زمان تحویل
  if (hasAny(t, ['ارسال', 'تحویل', 'پست', 'برسه', 'برسد', 'میرسه', 'میرسد', 'زمان رسیدن', 'لجیستیک', 'تیپاکس', 'باربری'])) {
    const d = info?.deliveryEstimateText || '۵ تا ۷ روز کاری'
    const methods = (info?.shippingMethods ?? []).filter((m) => m.isActive !== false)
    const mLines = methods.length
      ? methods.map((m) => `• ${m.title ?? 'ارسال'}: ${m.estimatedDays ?? d}${typeof m.cost === 'number' && Number.isFinite(m.cost) && m.cost === 0 ? ' — رایگان' : typeof m.cost === 'number' && Number.isFinite(m.cost) && m.cost > 0 ? ` — ${formatToman(m.cost)}` : ''}`).join('\n')
      : `• ارسال استاندارد فروشگاه — ${d}`
    const free = info && typeof info.freeShippingThreshold === 'number' && info.freeShippingThreshold > 0 ? `ارسال بالای ${formatToman(info.freeShippingThreshold)} رایگان است.` : ''
    return { text: `زمان تحویل سفارش‌ها: ${d}\n${mLines}${free ? '\n' + free : ''}`, quick: ['پیگیری سفارش من', 'شرایط مرجوعی'] }
  }

  // ۵) پرداخت و اقساط
  if (hasAny(t, ['پرداخت', 'اقساط', 'قسط', 'درگاه', 'پول', 'تربای', 'ترب', 'اسنپ', 'دیجی', 'شنـاسامه', 'شناسه'])) {
    return {
      text: 'روش پرداخت یه جا:\n• پرداخت نقدی هنگام تحویل (یا هماهنگی تلفنی پس از ثبت سفارش) — فعلاً پرداخت آنلاین فعال نیست.\n• سفارش همین حالا ثبت می‌شود و همکاران برای هماهنگی پرداخت و زمان تحویل با شما تماس می‌گیرند.\nپرداخت اقساطی و آنلاین پس از اتصال و راست‌آزمایی درگاه بانکی فعال می‌شود؛ تا آن زمان هیچ مبلغی به‌صورت آنلاین از حساب شما کسر نمی‌گردد.',
      quick: ['زمان ارسال', 'شرایط مرجوعی', 'پشتیبانی'],
    }
  }

  // ۶) مرجوعی و گارانتی
  if (hasAny(t, ['مرجوعی', 'برگشت', 'استرداد', 'گارانتی', 'اصالت', 'خراب', 'معیوب', 'تعویض'])) {
    return {
      text: 'ضمانت اصالت و مرجوعی: همهٔ محصولات با ضمانت اصالت عرضه می‌شوند. تا ۷ روز پس از تحویل، در صورت مغایرت یا آسیب فیزیکی می‌توانید از طریق «تیکت پشتیبانی» در حساب کاربری درخواست تعویض یا بازگشت وجه ثبت کنید.',
      quick: ['پشتیبانی', 'زمان ارسال'],
    }
  }

  // ۷) کد تخفیف
  if (hasAny(t, ['تخفیف', 'کوپن', 'کد تخفیف', 'پروموشن', 'جایزه'])) {
    return {
      text: 'کدهای تخفیف در جشنواره‌ها و مناسبت‌ها اعلام می‌شوند. عضویت در خبرنامه (پایین صفحهٔ اصلی) و دنبال‌کردن شبکه‌های اجتماعی یه جا بهترین راه باخبرشدن از آن‌هاست. 🎁',
      quick: ['پرفروش‌ترین‌ها', 'پشتیبانی'],
    }
  }

  // ۸) پشتیبانی و تماس
  if (hasAny(t, ['پشتیبانی', 'تماس', 'تلفن', 'شماره', 'ایمیل', 'ساعت پاسخگویی', 'پاسخگو', 'شکایت', 'کارمند', 'آدرس'])) {
    return {
      text: `راه‌های ارتباط با ما:\n${supportLine}${info?.address ? `\n📍 ${info.address}` : ''}\nیا تیکت پشتیبانی داخل «حساب کاربری» — پاسخ در همان تایم اداری.`,
      quick: ['زمان ارسال', 'پیگیری سفارش من'],
    }
  }

  // ۹) بودجهٔ محدود («زیر ۲ میلیون»)
  const budgetMatch = t.match(/(زیر|کمتر از|حداکثر|زیر قیمت|تا سقف|نهایت)\s*(\d+(?:[.,]\d+)*)/)
  if (budgetMatch) {
    const amount = parseFaNumber(t.slice(budgetMatch.index ?? 0))
    if (amount && amount > 1000) {
      const hits = products
        .filter((p) => effective(p) <= amount)
        .sort((a, b) => effective(a) - effective(b))
        .slice(0, 4)
      if (hits.length) return { text: `بهترین گزینه‌ها زیر ${formatToman(amount)}:`, products: hits.map(card), quick: QUICK_REPLIES }
      return { text: `متأسفانه موردی زیر ${formatToman(amount)} پیدا نکردم. بالاترین بودجه را امتحان کنید یا «پرفروش‌ترین‌ها» را ببینید.`, quick: ['پرفروش‌ترین‌ها'] }
    }
  }

  // ۱۰) ارزان‌ترین‌ها
  if (hasAny(t, ['ارزان', 'مقرون', 'کم‌قیمت'])) {
    const hits = [...products].sort((a, b) => effective(a) - effective(b)).slice(0, 4)
    return { text: 'اقتصادی‌ترین محصولات:', products: hits.map(card), quick: QUICK_REPLIES }
  }

  // ۱۱) پرفروش‌ها
  if (hasAny(t, ['پرفروش', 'محبوب', 'پرطرفدار', 'بهترین', 'ترند'])) {
    const hits = [...products].sort((a, b) => b.sales - a.sales).slice(0, 4)
    return { text: 'پرفروش‌ترین‌های یه جا:', products: hits.map(card), quick: QUICK_REPLIES }
  }

  // ۱۲) پیشنهاد ویژه / هدیه
  if (hasAny(t, ['پیشنهاد', 'هدیه', 'کادو', 'ویژه', 'پیشنهاد شگفت', 'شگفت'])) {
    const hits = products.filter((p) => p.featured || p.bestseller).sort((a, b) => b.sales - a.sales).slice(0, 4)
    return { text: 'پیشنهاد ویژهٔ امروز:', products: (hits.length ? hits : [...products].sort((a, b) => b.sales - a.sales).slice(0, 4)).map(card), quick: QUICK_REPLIES }
  }

  // ۱۳) موجودی / قیمت / جستجوی محصول
  const wantsStock = hasAny(t, ['موجود', 'موجودی', 'دارید', 'داریم', 'هست'])
  const wantsPrice = hasAny(t, ['قیمت', 'چنده', 'چقدره', 'هزینه'])
  const hits = matchProduct(products, raw)
  if (wantsStock || wantsPrice || hits.length > 0) {
    if (hits.length === 0) {
      return { text: 'همچین محصولی پیدا نکردم. نام دقیق‌تر یا دسته‌اش را بنویسید (مثلاً «ساعت اسمارت نگین»).', quick: ['پرفروش‌ترین‌ها', 'ارزان‌ترین‌ها'] }
    }
    const top = hits.slice(0, 3)
    if (wantsStock && !wantsPrice) {
      const lines = top.map((p) => `• ${p.title} — ${p.stock > 0 ? `موجود (${faNum(p.stock)} عدد)` : 'ناموجود'}`)
      return { text: lines.join('\n'), products: top.map(card), quick: QUICK_REPLIES }
    }
    const lines = top.map((p) => `• ${p.title} — ${p.salePrice && p.salePrice > 0 ? `${formatToman(p.salePrice)} (به‌جای ${formatToman(p.price)})` : formatToman(p.price)} — ${p.stock > 0 ? 'موجود' : 'ناموجود'}`)
    return { text: lines.join('\n'), products: top.map(card), quick: QUICK_REPLIES }
  }

  // ۱۴) سوالات متداول (RAG ساده روی FAQ دیتابیس)
  const faqs = info?.faqs ?? []
  if (faqs.length && t.length > 8) {
    const tokens = t.split(' ').filter((w) => w.length > 2)
    let best: { score: number; answer?: string; question?: string } | null = null
    for (const f of faqs) {
      const blob = norm(`${f.question ?? ''} ${f.category ?? ''}`)
      let score = 0
      for (const tok of tokens) if (blob.includes(tok)) score += tok.length > 4 ? 2 : 1
      if (!best || score > best.score) best = { score, answer: f.answer, question: f.question }
    }
    if (best && best.score >= 3 && best.answer) return { text: best.answer, quick: QUICK_REPLIES }
  }

  // ۱۵) پیش‌فرض — صادقانه نمی‌دانیم + راه‌حل
  return {
    text: `صادقانه بگویم، جواب دقیق این سؤال را بلد نیستم — ولی می‌توانم محصول‌ها را پیدا کنم، قیمت و موجودی بگویم و سفارشتان را پیگیری کنم.\n${supportLine}`,
    quick: QUICK_REPLIES,
  }
}
