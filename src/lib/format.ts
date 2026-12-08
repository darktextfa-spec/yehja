export const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹'

export function toFaDigits(input: string | number): string {
  return String(input).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)])
}

export function formatToman(n: number): string {
  return toFaDigits(Math.round(n).toLocaleString('en-US')) + ' تومان'
}

export function formatNumberFa(n: number): string {
  return toFaDigits(Math.round(n).toLocaleString('en-US'))
}

export function shamsi(ts: number, opts: Intl.DateTimeFormatOptions = { dateStyle: 'long' }): string {
  try {
    return new Intl.DateTimeFormat('fa-IR', opts).format(new Date(ts))
  } catch {
    return new Date(ts).toLocaleDateString()
  }
}

export function shamsiTime(ts: number): string {
  return shamsi(ts, { dateStyle: 'medium', timeStyle: 'short' })
}

export function timeLeft(ts: number): string {
  const diff = ts - Date.now()
  if (diff <= 0) return 'منقضی'
  const days = Math.floor(diff / 86400000)
  const hours = Math.floor((diff % 86400000) / 3600000)
  if (days > 0) return `${toFaDigits(days)} روز و ${toFaDigits(hours)} ساعت`
  return `${toFaDigits(hours)} ساعت`
}

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ')
}

export function uid(prefix = ''): string {
  return prefix + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4)
}

export function orderCode(): string {
  const n = Math.floor(100000 + Math.random() * 900000)
  return 'YHJ-' + n
}
