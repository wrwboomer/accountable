import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const summary = (page: Page) => page.getByTestId('table-summary')
const chip = (page: Page, label: string) => page.getByRole('button', { name: `Remove filter ${label}` })

/** Clicks a dashboard link, then checks the Deals table: its address, its chips and that it lists
 * the number of deals the dashboard showed. */
async function drill(
  page: Page,
  where: string,
  name: RegExp,
  expected: { url: string; chips: string[]; deals: number },
) {
  await page.goto('/')
  await region(page, where).getByRole('link', { name }).click()
  await expect(page).toHaveURL(expected.url)
  await expect(page.getByRole('heading', { name: 'Deals', level: 1 })).toBeVisible()
  for (const label of expected.chips) await expect(chip(page, label)).toBeVisible()
  await expect(page.getByRole('button', { name: /^Remove filter/ })).toHaveCount(expected.chips.length)
  await expect(summary(page)).toHaveText(matching(expected.deals))
}

/** The Deals table shows 25 deals a page. */
const PAGE_SIZE = 25

/** The table summary on the first page of a filtered list. */
function matching(n: number) {
  return `1–${Math.min(n, PAGE_SIZE)} of ${n} ${n === 1 ? 'deal' : 'deals'} matching these filters`
}

const PAST_12_MONTHS = 'Close date: Dec 1, 2025 to Nov 30, 2026'

test('each band figure opens the deals behind it', async ({ page }) => {
  await drill(page, 'Headline figures', /^Revenue won, past 12 months: \$1,080,000 from 10 deals/, {
    url: '/deals?stage=won&close_from=2025-12-01&close_to=2026-11-30',
    chips: ['Stage: Won', PAST_12_MONTHS],
    deals: 10,
  })
  await drill(page, 'Headline figures', /^Open pipeline: \$2,660,000 from 19 open deals/, {
    url: '/deals?stage=new&stage=qualified&stage=proposal&stage=negotiation',
    chips: ['Stage: New, Qualified, Proposal, Negotiation'],
    deals: 19,
  })
  await drill(page, 'Headline figures', /^Expected revenue/, {
    url: '/deals?stage=new&stage=qualified&stage=proposal&stage=negotiation',
    chips: ['Stage: New, Qualified, Proposal, Negotiation'],
    deals: 19,
  })
  await drill(page, 'Headline figures', /^Win rate: 63%, 10 won and 6 lost/, {
    url: '/deals?stage=won&stage=lost&close_from=2025-12-01&close_to=2026-11-30',
    chips: ['Stage: Won, Lost', PAST_12_MONTHS],
    deals: 16,
  })
})

test('a month on each chart opens the deals closed that month', async ({ page }) => {
  await drill(page, 'Headline figures', /^October 2026: won \$175,000 from 2 deals/, {
    url: '/deals?stage=won&close_from=2026-10-01&close_to=2026-10-31',
    chips: ['Stage: Won', 'Close date: Oct 1 to Oct 31, 2026'],
    deals: 2,
  })
  await drill(page, 'Won and lost by month', /^May 2026: won \$220,000 from 1 deal/, {
    url: '/deals?stage=won&close_from=2026-05-01&close_to=2026-05-31',
    chips: ['Stage: Won', 'Close date: May 1 to May 31, 2026'],
    deals: 1,
  })
  await drill(page, 'Won and lost by month', /^April 2026: lost \$120,000 from 1 deal/, {
    url: '/deals?stage=lost&close_from=2026-04-01&close_to=2026-04-30',
    chips: ['Stage: Lost', 'Close date: Apr 1 to Apr 30, 2026'],
    deals: 1,
  })
})

test('a stage row, a funnel stage and its open and lost parts open their deals', async ({ page }) => {
  await drill(page, 'Open pipeline by stage', /^Proposal: 5 deals/, {
    url: '/deals?stage=proposal',
    chips: ['Stage: Proposal'],
    deals: 5,
  })
  // The funnel and the reached filter share one query, so the counts agree for every stage.
  const funnel = [
    ['New', 'new', 35],
    ['Qualified', 'qualified', 30],
    ['Proposal', 'proposal', 22],
    ['Negotiation', 'negotiation', 15],
    ['Won', 'won', 10],
  ] as const
  for (const [label, stage, deals] of funnel) {
    await drill(page, 'Sales funnel', new RegExp(`^Reached ${label}: .* from ${deals} deals`), {
      url: `/deals?reached=${stage}`,
      chips: [`Reached ${label}, past 12 months`],
      deals,
    })
  }
  // Each stage's open and lost amounts open just those deals.
  await drill(page, 'Sales funnel', /^Proposal, still open: \$755,000 from 5 deals/, {
    url: '/deals?stage=new&stage=qualified&stage=proposal&stage=negotiation&stopped_at=proposal',
    chips: ['Stage: New, Qualified, Proposal, Negotiation', 'Stopped at Proposal, past 12 months'],
    deals: 5,
  })
  await drill(page, 'Sales funnel', /^Lost at Qualified: \$155,000 from 3 deals/, {
    url: '/deals?stage=lost&stopped_at=qualified',
    chips: ['Stage: Lost', 'Stopped at Qualified, past 12 months'],
    deals: 3,
  })
})

test('removing a chip widens the list, and a refresh keeps the filters', async ({ page }) => {
  await drill(page, 'Headline figures', /^October 2026: won/, {
    url: '/deals?stage=won&close_from=2026-10-01&close_to=2026-10-31',
    chips: ['Stage: Won', 'Close date: Oct 1 to Oct 31, 2026'],
    deals: 2,
  })
  await page.reload()
  await expect(chip(page, 'Close date: Oct 1 to Oct 31, 2026')).toBeVisible()
  await expect(summary(page)).toHaveText('1–2 of 2 deals matching these filters')

  await chip(page, 'Close date: Oct 1 to Oct 31, 2026').click()
  await expect(page).toHaveURL('/deals?stage=won')
  await expect(summary(page)).toHaveText('1–10 of 10 deals matching these filters')
  await page.goBack()
  await expect(summary(page)).toHaveText('1–2 of 2 deals matching these filters')
})

test('a chart part can be reached with Tab and opened with Enter', async ({ page }) => {
  await page.goto('/')
  const band = region(page, 'Headline figures')
  await band.getByRole('link', { name: /^Win rate/ }).focus()
  await page.keyboard.press('Tab')
  // December to February had no wins, so the first month that can be opened is March.
  const march = band.getByRole('link', { name: 'March 2026: won $85,000 from 1 deal. Show these deals.' })
  await expect(march).toBeFocused()
  await expect(page.getByTestId('chart-tip')).toContainText('March 2026, 1 deal')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL('/deals?stage=won&close_from=2026-03-01&close_to=2026-03-31')
  await expect(summary(page)).toHaveText(matching(1))
})
