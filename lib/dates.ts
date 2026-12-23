import type { Period } from './model'
export function local(zone: string, now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  )
  return { day: parts.year + '-' + parts.month + '-' + parts.day, time: parts.hour + ':' + parts.minute }
}
export const asDate = (s: string) => new Date(s + 'T00:00:00Z')
export const iso = (d: Date) => d.toISOString().slice(0, 10)
export function add(s: string, n: number) {
  const d = asDate(s)
  d.setUTCDate(d.getUTCDate() + n)
  return iso(d)
}
export function month(s: string, n = 0) {
  const d = asDate(s)
  d.setUTCDate(1)
  d.setUTCMonth(d.getUTCMonth() + n)
  return iso(d)
}
export const monday = (s: string) => add(s, -((asDate(s).getUTCDay() + 6) % 7))
export const diff = (a: string, b: string) => Math.round((+asDate(b) - +asDate(a)) / 86400000)
export const days = (a: string, b: string) =>
  Array.from({ length: Math.max(0, diff(a, b) + 1) }, (_, i) => add(a, i))
export const fmt = (s: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) =>
  asDate(s).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' })
export const longDate = (s: string) =>
  fmt(s, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
export function span(d: string, p: Period): [string, string] {
  if (p === 'Today') return [d, d]
  if (p === 'Weekly') return [monday(d), add(monday(d), 6)]
  if (p === 'Yearly') return [d.slice(0, 4) + '-01-01', d.slice(0, 4) + '-12-31']
  return [month(d, p === 'Monthly' ? 0 : p === '3 Months' ? -2 : -5), add(month(d, 1), -1)]
}
export const shift = (d: string, p: Period, n: number) =>
  p === 'Today'
    ? add(d, n)
    : p === 'Weekly'
      ? add(d, n * 7)
      : month(d, n * (p === 'Yearly' ? 12 : p === 'Monthly' ? 1 : parseInt(p)))
export const between = (s: string, [a, b]: [string, string]) => s >= a && s <= b
