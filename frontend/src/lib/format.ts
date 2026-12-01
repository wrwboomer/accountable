// Money, percentages, counts and dates, in US formats.
import {
  addDays,
  differenceInCalendarDays,
  differenceInMinutes,
  format,
  isSameYear,
  parseISO,
} from 'date-fns'

const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})
const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

/** $125,000. Sums are exact until here, where they're rounded to whole dollars. */
export function usd(value: number): string {
  return dollars.format(Math.round(value))
}

/** Short amounts for chart axes and labels: $0, $95K, $100K, $1.2M. */
export function usdShort(value: number): string {
  const size = Math.abs(value)
  if (size >= 1_000_000) {
    const millions = value / 1_000_000
    return `$${Number.isInteger(millions) ? millions : millions.toFixed(1).replace(/\.0$/, '')}M`
  }
  if (size >= 1_000) return `$${Math.round(value / 1_000)}K`
  return `$${Math.round(value)}`
}

export function pct(value: number): string {
  return `${Math.round(value)}%`
}

export function count(value: number): string {
  return whole.format(value)
}

/** "1 deal", "10 deals", "1,250 deals". */
export function plural(value: number, noun: string): string {
  return `${count(value)} ${noun}${value === 1 ? '' : 's'}`
}

/** A YYYY-MM-DD date as a local date. */
export function day(value: string): Date {
  return parseISO(value)
}

export function toISODate(value: Date): string {
  return format(value, 'yyyy-MM-dd')
}

/** Dec 4, 2026 */
export function dateShort(value: string | Date): string {
  return format(typeof value === 'string' ? day(value) : value, 'MMM d, yyyy')
}

/** November 30, 2026 */
export function dateLong(value: string | Date): string {
  return format(typeof value === 'string' ? day(value) : value, 'MMMM d, yyyy')
}

/** Monday, November 30, 2026 */
export function dateWithWeekday(value: string | Date): string {
  return format(typeof value === 'string' ? day(value) : value, 'EEEE, MMMM d, yyyy')
}

/** Oct, from the first day of a month. */
export function monthShort(value: string): string {
  return format(day(value), 'MMM')
}

/** October 2026, from the first day of a month. */
export function monthLong(value: string): string {
  return format(day(value), 'MMMM yyyy')
}

/** 3:45 PM */
export function time(value: string): string {
  return format(parseISO(value), 'h:mm a')
}

/** "2 hours ago" today, then "Yesterday", then "Nov 24" (with the year if it's another year). */
export function relativeTime(value: string, now: Date): string {
  const at = parseISO(value)
  const days = differenceInCalendarDays(now, at)
  if (days === 0) {
    const minutes = Math.max(0, differenceInMinutes(now, at))
    if (minutes < 1) return 'Just now'
    if (minutes < 60) return minutes === 1 ? '1 minute ago' : `${minutes} minutes ago`
    const hours = Math.floor(minutes / 60)
    return hours === 1 ? '1 hour ago' : `${hours} hours ago`
  }
  if (days === 1) return 'Yesterday'
  return format(at, isSameYear(at, now) ? 'MMM d' : 'MMM d, yyyy')
}

/** When a follow-up is due: "21 days overdue", "Due today", "Due tomorrow", "Due Wed, Dec 2". */
export function dueLabel(followUpDate: string, today: string): string {
  const days = differenceInCalendarDays(day(followUpDate), day(today))
  if (days < 0) return days === -1 ? '1 day overdue' : `${-days} days overdue`
  if (days === 0) return 'Due today'
  if (days === 1) return 'Due tomorrow'
  return `Due ${format(day(followUpDate), 'EEE, MMM d')}`
}

/** Timeline day headings: "Today", "Yesterday", "November 24, 2026". */
export function dayHeading(value: string, today: string): string {
  const days = differenceInCalendarDays(day(today), parseISO(value))
  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'
  return dateLong(parseISO(value))
}

/** Recent activity groups: "Today", the day's name and date in the past week, then "Earlier". */
export function recentHeading(value: string, today: string): string {
  const days = differenceInCalendarDays(day(today), parseISO(value))
  if (days <= 0) return 'Today'
  if (days < 7) return format(parseISO(value), 'EEEE, MMMM d')
  return 'Earlier'
}

/** "Oct 1 to Oct 31, 2026", or with both years when they differ. */
export function dateRange(from: string, to: string): string {
  const start = day(from)
  const end = day(to)
  return isSameYear(start, end)
    ? `${format(start, 'MMM d')} to ${format(end, 'MMM d, yyyy')}`
    : `${dateShort(start)} to ${dateShort(end)}`
}

export function addDaysISO(value: string, days: number): string {
  return toISODate(addDays(day(value), days))
}

/** A website as a link: https:// is added if it's missing. */
export function websiteHref(website: string): string {
  return /^https?:\/\//i.test(website) ? website : `https://${website}`
}
