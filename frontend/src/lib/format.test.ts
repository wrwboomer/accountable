import {
  count,
  dateLong,
  dateRange,
  dateShort,
  dateWithWeekday,
  dayHeading,
  dueLabel,
  monthLong,
  monthShort,
  pct,
  plural,
  recentHeading,
  relativeTime,
  usd,
  usdShort,
  websiteHref,
} from './format'

test('money in whole US dollars', () => {
  expect(usd(125_000)).toBe('$125,000')
  expect(usd(0)).toBe('$0')
  expect(usd(4_073.85)).toBe('$4,074')
  expect(usd(1_162_250)).toBe('$1,162,250')
})

test('short money for charts', () => {
  expect(usdShort(0)).toBe('$0')
  expect(usdShort(90_000)).toBe('$90K')
  expect(usdShort(100_000)).toBe('$100K')
  expect(usdShort(1_200_000)).toBe('$1.2M')
  expect(usdShort(2_000_000)).toBe('$2M')
  expect(usdShort(-470_000)).toBe('$-470K')
})

test('percentages and counts', () => {
  expect(pct(50)).toBe('50%')
  expect(pct(62.5)).toBe('63%')
  expect(count(5000)).toBe('5,000')
  expect(plural(1, 'deal')).toBe('1 deal')
  expect(plural(0, 'deal')).toBe('0 deals')
  expect(plural(1250, 'deal')).toBe('1,250 deals')
})

test('months', () => {
  expect(monthShort('2026-10-01')).toBe('Oct')
  expect(monthLong('2026-10-01')).toBe('October 2026')
  expect(monthLong('2025-12-01')).toBe('December 2025')
})

test('dates', () => {
  expect(dateShort('2026-12-04')).toBe('Dec 4, 2026')
  expect(dateLong('2026-11-30')).toBe('November 30, 2026')
  expect(dateWithWeekday('2026-11-30')).toBe('Monday, November 30, 2026')
  expect(dateRange('2026-10-01', '2026-10-31')).toBe('Oct 1 to Oct 31, 2026')
  expect(dateRange('2025-12-01', '2026-11-30')).toBe('Dec 1, 2025 to Nov 30, 2026')
})

test('relative times', () => {
  const now = new Date(2026, 10, 30, 15, 0)
  const at = (d: Date) => d.toISOString()
  expect(relativeTime(at(new Date(2026, 10, 30, 13, 0)), now)).toBe('2 hours ago')
  expect(relativeTime(at(new Date(2026, 10, 30, 14, 59)), now)).toBe('1 minute ago')
  expect(relativeTime(at(new Date(2026, 10, 30, 15, 0)), now)).toBe('Just now')
  expect(relativeTime(at(new Date(2026, 10, 29, 9, 0)), now)).toBe('Yesterday')
  expect(relativeTime(at(new Date(2026, 10, 24, 9, 0)), now)).toBe('Nov 24')
  expect(relativeTime(at(new Date(2025, 10, 24, 9, 0)), now)).toBe('Nov 24, 2025')
})

test('follow-up due labels', () => {
  expect(dueLabel('2026-11-09', '2026-11-30')).toBe('21 days overdue')
  expect(dueLabel('2026-11-29', '2026-11-30')).toBe('1 day overdue')
  expect(dueLabel('2026-11-30', '2026-11-30')).toBe('Due today')
  expect(dueLabel('2026-12-01', '2026-11-30')).toBe('Due tomorrow')
  expect(dueLabel('2026-12-02', '2026-11-30')).toBe('Due Wed, Dec 2')
})

test('day headings', () => {
  const at = (d: Date) => d.toISOString()
  expect(dayHeading(at(new Date(2026, 10, 30, 9)), '2026-11-30')).toBe('Today')
  expect(dayHeading(at(new Date(2026, 10, 29, 9)), '2026-11-30')).toBe('Yesterday')
  expect(dayHeading(at(new Date(2026, 10, 24, 9)), '2026-11-30')).toBe('November 24, 2026')
  expect(recentHeading(at(new Date(2026, 10, 27, 9)), '2026-11-30')).toBe('Friday, November 27')
  expect(recentHeading(at(new Date(2026, 10, 20, 9)), '2026-11-30')).toBe('Earlier')
})

test('websites get https:// when it is missing', () => {
  expect(websiteHref('www.example.com')).toBe('https://www.example.com')
  expect(websiteHref('http://example.com')).toBe('http://example.com')
})
