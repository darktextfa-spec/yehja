const DEV_MODE = import.meta.env.DEV
import type {
  Category, Coupon, GatewaySetting, Order, Product, Review, Ticket, Txn, User, WalletTx,
} from '../types'
import { BAZARKIF_CATEGORIES, BAZARKIF_PRODUCTS } from './bazarkif'

const now = Date.now()
const DAY = 86400000

const BASE_CATEGORIES: Category[] = [
  { id: 'cat-1', name: 'ساعت هوشمند', slug: 'smartwatch', icon: '⌚' },
  { id: 'cat-2', name: 'کیف و کوله', slug: 'bags', icon: '🎒' },
]

export const CATEGORIES: Category[] = [...BASE_CATEGORIES, ...BAZARKIF_CATEGORIES]

const BASE_PRODUCTS: Product[] = [
  {
    id: 'p-watch',
    title: 'ساعت هوشمند نگین X9 پرو',
    categorySlug: 'smartwatch',
    price: 4250000,
    salePrice: 3890000,
    stock: 24,
    sku: 'YHJ-WCH-X9',
    rating: 4.8,
    reviewsCount: 3,
    sales: 1240,
    featured: true,
    bestseller: true,
    model: 'watch',
    hue: ['#123f3a', '#1d5b52'],
    short: 'نمایشگر AMOLED، مکالمه بلوتوث، باتری ۱۴ روزه و بیش از ۱۰۰ حالت ورزشی',
    description:
      'نگین X9 پرو همراهی تمام‌عیار برای زندگی روزمره و ورزش است: نمایشگر AMOLED با روشنایی بالا، بدنه آلومینیومی مقاوم، سنسورهای سلامت (ضربان قلب، اکسیژن خون، خواب و استرس)، مکالمه بلوتوثی با میکروفون و اسپیکر داخلی، GPS داخلی و باتری که تا ۱۴ روز دوام می‌آورد. با اپلیکیشن «یه جا» همه‌ی داده‌های سلامتت یک‌جا و فارسی در اختیارت است.',
    specs: [
      { key: 'نمایشگر', value: 'AMOLED ۱٫۴۳ اینچ، رزولوشن ۴۶۶×۴۶۶' },
      { key: 'بدنه', value: 'آلومینیوم + پشت پلی‌کربنات، ۵۲ گرم' },
      { key: 'مقاومت در برابر آب', value: 'IP68 (مناسب شنا و دوش)' },
      { key: 'باتری', value: '۴۸۰ میلی‌آمپر؛ تا ۱۴ روز استفاده معمولی' },
      { key: 'سنسورها', value: 'ضربان قلب، SpO2، خواب، استرس، گام‌شمار، GPS' },
      { key: 'اتصال', value: 'بلوتوث ۵٫۳ + مکالمه بلوتوثی' },
      { key: 'گارانتی', value: '۱۸ ماه گارانتی شرکتی + ۷ روز مهلت تست' },
    ],
    seoTitle: 'خرید ساعت هوشمند نگین X9 پرو | یه جا',
    seoDesc: 'ساعت هوشمند نگین X9 پرو با نمایشگر AMOLED، مکالمه بلوتوث، باتری ۱۴ روزه و گارانتی ۱۸ ماهه؛ ارسال سریع و پرداخت اقساطی با دیجی‌پی و اسنپ‌پی.',
    createdAt: now - 120 * DAY,
  },
  {
    id: 'p-backpack',
    title: 'کوله لپ‌تاپ اروند ۱۷ اینچی ضدآب',
    categorySlug: 'bags',
    price: 1850000,
    salePrice: 1590000,
    stock: 58,
    sku: 'YHJ-BAG-ARV17',
    rating: 4.7,
    reviewsCount: 2,
    sales: 980,
    featured: true,
    bestseller: true,
    model: 'backpack',
    hue: ['#3a2b17', '#5b4526'],
    short: 'ضدآب، جای لپ‌تاپ ۱۷ اینچی، پورت USB و قفل TSA',
    description:
      'کوله اروند با پارچه پلی‌استر ۹۰۰D ضدآب و ضدخش، جای لپ‌تاپ پددار تا ۱۷ اینچ، پورت USB برای شارژ پاوربانک، قفل TSA، پشتی اِرگونومیک تنفسی و ظرفیت ۲۵ لیتر ساخته شده. همراه هر کوله، کاور باران رایگان هدیه می‌گیری.',
    specs: [
      { key: 'ظرفیت', value: '۲۵ لیتر' },
      { key: 'جای لپ‌تاپ', value: 'تا ۱۷ اینچ، پد ضدضربه' },
      { key: 'جنس', value: 'پلی‌استر ۹۰۰D ضدآب و ضدخش' },
      { key: 'قفل', value: 'قفل TSA + زیپ YKK' },
      { key: 'امکانات', value: 'پورت USB، کاور باران، شیار اتصال به دسته چمدان' },
      { key: 'ابعاد و وزن', value: '۴۵×۳۲×۱۸ سانتی‌متر، ۱٫۱ کیلوگرم' },
      { key: 'گارانتی', value: '۱۲ ماه گارانتی + ۷ روز مهلت تست' },
    ],
    seoTitle: 'خرید کوله لپ‌تاپ اروند ۱۷ ضدآب | یه جا',
    seoDesc: 'کوله لپ‌تاپ اروند ۱۷ اینچی ضدآب با قفل TSA، پورت USB و کاور باران رایگان؛ ارسال سریع سراسری و ۷ روز مهلت تست.',
    createdAt: now - 90 * DAY,
  },
]

export const PRODUCTS: Product[] = [...BASE_PRODUCTS, ...BAZARKIF_PRODUCTS]

export const COUPONS: Coupon[] = DEV_MODE ? [
  { id: 'cp-1', code: 'YEHJA10', type: 'percent', value: 10, min: 1000000, maxUses: 500, used: 37, active: true, expiresAt: '1405/12/29' },
  { id: 'cp-2', code: 'NOOR500', type: 'fixed', value: 500000, min: 2000000, maxUses: 200, used: 12, active: true, expiresAt: '1405/09/30' },
  { id: 'cp-3', code: 'ARVAND15', type: 'percent', value: 15, min: 1500000, maxUses: 100, used: 100, active: false, expiresAt: '1404/06/31' },
] : []

export const GATEWAYS: GatewaySetting[] = DEV_MODE ? [
  { id: 'gw-sandbox', name: 'درگاه آزمایشی (Sandbox)', kind: 'sandbox', installments: false, active: true, merchantId: 'TEST-MERCHANT', apiKey: 'sb-xxxx', secret: '', endpoint: 'https://sandbox.local/pay' },
  { id: 'gw-zarinpal', name: 'زرین‌پال', kind: 'zarinpal', installments: false, active: false, merchantId: '', apiKey: '', secret: '', endpoint: 'https://payment.zarinpal.com/pg/v4/payment/request.json' },
  { id: 'gw-snappay', name: 'اسنپ‌پی (خرید اعتباری)', kind: 'snappay', installments: true, active: false, merchantId: '', apiKey: '', secret: '', endpoint: 'https://api.snappay.ir' },
  { id: 'gw-digipay', name: 'دیجی‌پی (۱ و ۴ قسطه)', kind: 'digipay', installments: true, active: false, merchantId: '', apiKey: '', secret: '', endpoint: 'https://sandbox.digipay.ir' },
  { id: 'gw-torobpay', name: 'ترب‌پی (خرید ۴ قسطه)', kind: 'torobpay', installments: true, active: false, merchantId: '', apiKey: '', secret: '', endpoint: 'https://api.torobpay.com' },
] : []

export const SHIPPING_METHODS = [
  { id: 'tipax', name: 'تیپاکس (پس‌کرایه یا پیش‌کرایه)', cost: 55000, time: '۱ تا ۳ روز کاری' },
  { id: 'pishtaz', name: 'پست پیشتاز', cost: 35000, time: '۲ تا ۴ روز کاری' },
  { id: 'tehran', name: 'ارسال همان‌روز تهران', cost: 45000, time: 'امروز، ساعت ۱۸ تا ۲۱' },
]

export const PROVINCES: Record<string, string[]> = {
  'تهران': ['تهران', 'ری', 'شمیرانات', 'اسلام‌شهر', 'شهریار', 'ملارد', 'پردیس', 'ورامین'],
  'اصفهان': ['اصفهان', 'کاشان', 'نجف‌آباد', 'خمینی‌شهر', 'شاهین‌شهر'],
  'خراسان رضوی': ['مشهد', 'نیشابور', 'سبزوار', 'تربت‌جام'],
  'فارس': ['شیراز', 'مرودشت', 'فسا', 'جهرم'],
  'خوزستان': ['اهواز', 'آبادان', 'خرمشهر', 'دزفول'],
  'آذربایجان شرقی': ['تبریز', 'مراغه', 'مرند'],
  'مازندران': ['ساری', 'بابل', 'آمل', 'قائم‌شهر'],
  'البرز': ['کرج', 'فردیس', 'نظرآباد', 'ساوجبلاغ'],
  'گیلان': ['رشت', 'لاهیجان', 'انزلی'],
  'کرمان': ['کرمان', 'رفسنجان', 'سیرجان'],
  'سیستان و بلوچستان': ['زاهدان', 'زابل'],
  'آذربایجان غربی': ['ارومیه', 'خوی'],
}

export const USERS: User[] = DEV_MODE ? [
  {
    id: 'u-admin', role: 'admin', name: 'مدیر فروشگاه', email: 'admin@yehja.ir', mobile: '09120000001',
    password: DEV_MODE ? 'admin1234' : '', wallet: 0, blocked: false, createdAt: now - 400 * DAY, addresses: [],
  },
  {
    id: 'u-demo', role: 'customer', name: 'سارا محمدی', email: 'user@yehja.ir', mobile: '09121234567',
    password: DEV_MODE ? 'user1234' : '', wallet: 500000, blocked: false, createdAt: now - 200 * DAY,
    addresses: [
      { id: 'ad-1', title: 'خانه', province: 'تهران', city: 'تهران', line: 'خیابان ولیعصر، کوچه بهار، پلاک ۱۲، واحد ۳', postal: '1433714161', receiver: 'سارا محمدی', phone: '09121234567', isDefault: true },
    ],
  },
] : []

export const ORDERS: Order[] = DEV_MODE ? [
  {
    id: 'o-1001', code: 'YHJ-248173', userId: 'u-demo',
    items: [{ productId: 'p-watch', title: 'ساعت هوشمند نگین X9 پرو', qty: 1, unitPrice: 3890000 }],
    subtotal: 3890000, shippingCost: 0, shippingMethod: 'پست پیشتاز', discount: 0, total: 3890000,
    paymentMethod: 'زرین‌پال', installment: false,
    addressLine: 'تهران، خیابان ولیعصر، کوچه بهار، پلاک ۱۲، واحد ۳ — سارا محمدی — 09121234567',
    status: 'delivered', trackingCode: '18955214008', note: '', createdAt: now - 21 * DAY,
  },
  {
    id: 'o-1002', code: 'YHJ-259931', userId: 'u-demo',
    items: [{ productId: 'p-backpack', title: 'کوله لپ‌تاپ اروند ۱۷ اینچی ضدآب', qty: 1, unitPrice: 1590000 }],
    subtotal: 1590000, shippingCost: 35000, shippingMethod: 'پست پیشتاز', discount: 159000, total: 1466000,
    paymentMethod: 'دیجی‌پی (۴ قسطه)', installment: true,
    addressLine: 'تهران، خیابان ولیعصر، کوچه بهار، پلاک ۱۲، واحد ۳ — سارا محمدی — 09121234567',
    status: 'shipped', trackingCode: '19033441027', note: 'لطفاً قبل از ساعت ۱۰ صبح تحویل داده شود.', createdAt: now - 3 * DAY,
  },
] : []

export const WALLET_TXS: WalletTx[] = DEV_MODE ? [
  { id: 'wt-1', userId: 'u-demo', type: 'charge', amount: 500000, title: 'شارژ کیف پول از درگاه آزمایشی', createdAt: now - 30 * DAY },
  { id: 'wt-2', userId: 'u-demo', type: 'purchase', amount: -3890000, title: 'خرید سفارش YHJ-248173', createdAt: now - 21 * DAY },
  { id: 'wt-3', userId: 'u-demo', type: 'refund', amount: 3890000, title: 'بازگشت وجه سفارش YHJ-248173 (اصلاح سفارش)', createdAt: now - 20 * DAY },
  { id: 'wt-4', userId: 'u-demo', type: 'purchase', amount: -3890000, title: 'خرید مجدد سفارش YHJ-248173', createdAt: now - 19 * DAY },
] : []

export const REVIEWS: Review[] = DEV_MODE ? [
  { id: 'r-1', productId: 'p-watch', userId: 'u-demo', userName: 'سارا محمدی', rating: 5, title: 'عالیه، واقعاً راضی‌ام', body: 'عمر باتریش همون ۱۴ روز نیست ولی با استفاده‌ی زیاد حدود ۱۰ روز می‌رسه؛ از این نظر ادعاش به واقعیت نزدیکه. نمایشگرش زیر آفتاب هم واضحه.', status: 'approved', createdAt: now - 18 * DAY },
  { id: 'r-2', productId: 'p-watch', userId: 'u-x1', userName: 'رضا کریمی', rating: 5, title: 'بهترین ساعت هوشمند این رنج قیمت', body: 'مکالمه بلوتوثیش عالیه و اسپیکرش صدای بلندی داره. وزن سبکش باعث می‌شه یادم بره دستمه.', status: 'approved', createdAt: now - 12 * DAY },
  { id: 'r-3', productId: 'p-watch', userId: 'u-x2', userName: 'مریم احمدی', rating: 4, title: 'خوبه ولی اپلیکیشن فارسیش کامل نیست', body: 'خود ساعت کیفیت عالی داره؛ فقط ترجمه‌ی بعضی منوهای اپلیکیشن جای کار داره.', status: 'pending', createdAt: now - 2 * DAY },
  { id: 'r-4', productId: 'p-backpack', userId: 'u-x3', userName: 'علی رضایی', rating: 5, title: 'کوله‌ی جانانه', body: 'لپ‌تاپ ۱۷ اینچیم به‌راحتی جا می‌شه و پورت USB خیلی به دردم خورده. ضدآبیش توی بارون امتحان شد، عالی بود.', status: 'approved', createdAt: now - 9 * DAY },
  { id: 'r-5', productId: 'p-backpack', userId: 'u-x4', userName: 'نگار صادقی', rating: 4, title: 'کیفیت خوب، زیپ‌ها روان', body: 'فقط کاور بارانش کمی سفته درآوردنش؛ غیر از این هیچ ایرادی نداره.', status: 'approved', createdAt: now - 5 * DAY },
] : []

export const TXNS: Txn[] = DEV_MODE ? [
  { id: 't-1', orderId: 'o-1001', orderCode: 'YHJ-248173', gateway: 'زرین‌پال', amount: 3890000, refId: 'ZP-88412210', status: 'success', createdAt: now - 21 * DAY },
  { id: 't-2', orderId: 'o-1002', orderCode: 'YHJ-259931', gateway: 'دیجی‌پی (۴ قسطه)', amount: 1466000, refId: 'DP-55219873', status: 'success', createdAt: now - 3 * DAY },
] : []

export const TICKETS: Ticket[] = DEV_MODE ? [
  {
    id: 'tk-1', userId: 'u-demo', userName: 'سارا محمدی', subject: 'پیگیری مرسوله YHJ-259931',
    body: 'سلام؛ سفارشم هنوز به دستم نرسیده. کد رهگیری‌اش 19033441027 است.',
    status: 'answered', createdAt: now - 1 * DAY,
    replies: [
      { from: 'admin', body: 'سلام سارا خانم؛ مرسوله امروز از هاب تهران خارج شده و فردا تحویل داده می‌شود.', at: now - 20 * 3600000 },
    ],
  },
] : []

export const HERO_SLIDES = [
  {
    id: 'hero-1',
    kicker: 'کالکشن جدید',
    title: 'همه‌چیز، یه جا؛\nبا قیمت و ضمانت واقعی',
    subtitle: 'از گجت تا پوشاک — با ارسال سریع سراسری، ۷ روز مهلت تست و پرداخت اقساطی',
    cta: 'شروع خرید',
    to: '/shop',
    art: 'watch' as const,
  },
  {
    id: 'hero-2',
    kicker: 'بازار کیف',
    title: 'قیمت همکاری؛\nفروش تک و عمده',
    subtitle: 'کوله، ساک و چمدان با نازل‌ترین قیمت مصرفی — ارسال مطمئن به سراسر کشور',
    cta: 'مشاهده بازار کیف',
    to: '/shop',
    art: 'backpack' as const,
  },
]

export const BRANDS = ['نگین‌تک', 'اروند', 'پارس‌دیجیتال', 'آذران', 'کیانا', 'هوم‌لند']
