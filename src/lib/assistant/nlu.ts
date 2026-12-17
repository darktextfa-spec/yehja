// ابزارهای مشترک زبان فارسی برای دستیارها (بدون وابستگی به شبکه یا LLM)
const FA_D = '۰۱۲۳۴۵۶۷۸۹'
const AR_D = '٠١٢٣٤٥٦٧٨٩'

export const toAsciiDigits = (input: string): string =>
  [...String(input)].map((ch) => {
    const fa = FA_D.indexOf(ch)
    if (fa >= 0) return String(fa)
    const ar = AR_D.indexOf(ch)
    if (ar >= 0) return String(ar)
    return ch
  }).join('')

/** نرمال‌سازی فارسی برای تطبیق: ارقام ASCII، یکسان‌سازی ی/ک، حذف نیم‌فاصله */
export const norm = (input: string): string =>
  toAsciiDigits(String(input).toLowerCase())
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/[\u200c\u200d\u2060]/g, ' ')
    .replace(/[!؟،,.:;()«»"']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

export const faNum = (input: string | number): string =>
  String(input).replace(/\d/g, (d) => FA_D[Number(d)])

/** قیمت را خوانا می‌کند: «۲٬۵۰۰٬۰۰۰ تومان» */
export const formatToman = (n: number): string => `${faNum(Math.round(n).toLocaleString('en-US'))} تومان`

const NUM = /(\d+(?:[.,]\d+)*)/

/** عدد فارسی به لاتین با پشتیبانی از «میلیون» و «هزار» */
export function parseFaNumber(text: string): number | null {
  const t = norm(text)
  if (!t) return null
  const m = t.match(NUM)
  if (!m) return null
  let raw = m[1]
  let value: number
  if (raw.includes('.')) {
    // نقطه اعشاری فارسی «۱.۵» — کاما هزارگان حذف می‌شود
    value = Number(raw.replace(/,/g, ''))
  } else {
    // کاما به‌عنوان جداکنندهٔ هزارگان
    value = Number(raw.replace(/,/g, ''))
  }
  if (!Number.isFinite(value)) return null
  const unit = t.slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 24)
  if (/میلیون/.test(unit)) value *= 1_000_000
  else if (/هزار/.test(unit)) value *= 1_000
  return Math.round(value)
}

/** استخراج همهٔ اعداد متن */
export const allNumbers = (text: string): number[] => {
  const t = norm(text)
  return (t.match(/\d+(?:[.,]\d+)*/g) ?? []).map((x) => Number(x.replace(/,/g, ''))).filter((n) => Number.isFinite(n))
}

export const hasAny = (t: string, words: string[]): boolean => words.some((w) => t.includes(w))

const STOP = new Set([
  'از', 'و', 'با', 'به', 'برای', 'یک', 'لطفاً', 'لطفا', 'میخوام', 'میخوام ', 'می', 'خوام', 'قیمت', 'چنده', 'قیمتش', 'موجود', 'دارید',
  'هست', 'است', 'کنید', 'کن', 'رو', 'من', 'را', 'که', 'این', 'اون', 'آن', 'توی', 'در', 'یه', 'لطفاًً', 'محصول', 'کالا', 'چند',
])

/** کلمات کلیدی محصول از پیام (حذف کلمات توقف) */
export const productTokens = (text: string): string[] =>
  norm(text).split(' ').filter((w) => w.length > 1 && !STOP.has(w))

/** امتیاز تطبیق تقریبی عنوان محصول با پرسش */
export const matchProduct = <T extends { title: string; categorySlug?: string; sku?: string }>(items: T[], query: string): T[] => {
  const tokens = productTokens(query)
  if (tokens.length === 0) return []
  const scored = items
    .map((p) => {
      const title = norm(p.title)
      const hay = `${title} ${norm(p.categorySlug ?? '')} ${norm(p.sku ?? '')}`
      let score = 0
      for (const tok of tokens) {
        if (hay.includes(tok)) score += tok.length > 3 ? 3 : 2
      }
      return { p, score }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
  return scored.map((x) => x.p)
}
