import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { choose, dialog, expectToast } from './helpers'

const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const band = (page: Page) => region(page, 'Headline figures')
const followUps = (page: Page) => region(page, 'Follow-ups')
const group = (page: Page, name: string) => followUps(page).getByRole('region', { name, exact: true })
const tip = (page: Page) => page.getByTestId('chart-tip')

/** A band figure, by the start of its screen-reader label, checked for the text it shows. */
async function expectFigure(page: Page, label: RegExp, ...texts: string[]) {
  const figure = band(page).getByRole('link', { name: label })
  for (const text of texts) await expect(figure).toContainText(text)
}

test('opens on the dashboard, with every section showing the sample data', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()
  await expect(page.getByText('Monday, November 30, 2026')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Get started' })).toHaveCount(0)

  // The Midnight band.
  await expectFigure(page, /^Revenue won, past 12 months/, '$1,080,000', '10 deals won, average $108,000')
  await expectFigure(page, /^Open pipeline/, '$2,660,000', '19 open deals')
  await expectFigure(page, /^Expected revenue/, '$1,162,250', 'Weighted by probability')
  await expectFigure(page, /^Win rate/, '63%', '10 won, 6 lost')
  await expect(band(page).getByText('Monthly average $90K')).toBeVisible()
  await band(page)
    .getByRole('link', { name: /^October 2026: won/ })
    .hover()
  await expect(tip(page)).toContainText('October 2026, 2 deals')
  await expect(tip(page)).toContainText('$175,000')
  await expect(tip(page)).toContainText('Click to see these deals')

  // Follow-ups: the heading and first items show without scrolling at 1440 × 900.
  await expect(followUps(page).getByRole('heading', { name: 'Follow-ups' })).toBeInViewport()
  await expect(followUps(page).getByText('13 open')).toBeVisible()
  const overdue = group(page, 'Overdue')
  await expect(overdue.getByRole('listitem')).toHaveCount(3)
  const oldest = overdue.getByRole('listitem').first()
  await expect(oldest).toBeInViewport()
  await expect(oldest).toContainText('Lunch with Peter. They rate our cost models highly.')
  await expect(oldest).toContainText('21 days overdue')
  await expect(oldest.getByRole('link', { name: 'Peter Lindqvist' })).toBeVisible()
  await overdue.getByRole('button', { name: 'Show all 6 overdue' }).click()
  await expect(overdue.getByRole('listitem')).toHaveCount(6)
  const upcoming = group(page, 'Next 7 days')
  await expect(upcoming.getByRole('listitem').nth(0)).toContainText('Due today')
  await expect(upcoming.getByRole('listitem').nth(1)).toContainText('Due tomorrow')
  await expect(upcoming.getByRole('listitem').nth(2)).toContainText('Due Wed, Dec 2')
  await expect(upcoming.getByRole('button', { name: 'Show all 7' })).toBeVisible()

  // Open pipeline by stage.
  const stages = region(page, 'Open pipeline by stage')
  await expect(stages.getByRole('link', { name: /^New: 5 deals, \$470,000, expected revenue \$54,500/ })).toBeVisible()
  await expect(
    stages.getByRole('link', { name: /^Negotiation: 4 deals, \$765,000, expected revenue \$580,250/ }),
  ).toBeVisible()
  await expect(stages.getByRole('link', { name: 'Open the pipeline' })).toHaveAttribute('href', '/pipeline')

  // Won and lost by month.
  const wonLost = region(page, 'Won and lost by month')
  await expect(wonLost).toContainText('Won, 10 deals$1,080,000')
  await expect(wonLost).toContainText('Lost, 6 deals$470,000')
  await wonLost.getByRole('link', { name: /^November 2026: lost/ }).hover()
  await expect(tip(page)).toContainText('November 2026')
  await expect(tip(page)).toContainText('Won $175,000, 1 deal')
  await expect(tip(page)).toContainText('Lost $105,000, 1 deal')

  // Sales funnel.
  const funnel = region(page, 'Sales funnel')
  await expect(funnel).toContainText(
    'Of the $4,210,000 that entered the funnel, $1,080,000 (26%) was won, $2,660,000 is still open and $470,000 was lost.',
  )
  await expect(funnel.getByRole('link', { name: /^Reached Proposal: \$2,915,000 from 22 deals/ })).toBeVisible()
  await expect(funnel.getByRole('link', { name: /^Proposal, still open: \$755,000 from 5 deals/ })).toBeVisible()
  await expect(funnel.getByRole('link', { name: /^Lost at Proposal: \$225,000 from 2 deals/ })).toBeVisible()
  await expect(funnel.getByText('66% moved on')).toBeVisible()
  // The tooltip says a stage's deals include those that moved on.
  await funnel.getByRole('link', { name: /^Reached Proposal/ }).hover()
  await expect(page.getByRole('tooltip')).toContainText('22 deals reached Proposal, including the 15 that moved on')

  // Recent activity: the 10 newest entries, grouped by day.
  const recent = region(page, 'Recent activity')
  await expect(recent.getByRole('listitem')).toHaveCount(10)
  await expect(recent.getByRole('heading', { name: 'Today' })).toBeVisible()
  await expect(recent.getByRole('heading', { name: 'Sunday, November 29' })).toBeVisible()
  await expect(recent.getByRole('link', { name: 'Lease return condition review' })).toBeVisible()
})

test('winning a deal changes the dashboard', async ({ page }) => {
  await page.goto('/deals/16')
  await page.getByRole('button', { name: 'Edit' }).click()
  await choose(page, 'Stage', 'Won')
  await dialog(page).getByRole('button', { name: 'Save changes' }).click()
  await expectToast(page, 'Deal saved. Dana Whitfield is now a customer.')

  // Opening the dashboard loads fresh figures (SCR-28).
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Dashboard' }).click()
  await expectFigure(page, /^Revenue won, past 12 months/, '$1,240,000', '11 deals won, average $112,727')
  await expectFigure(page, /^Open pipeline/, '$2,500,000', '18 open deals')
  await expectFigure(page, /^Expected revenue/, '$1,042,250')
  await expectFigure(page, /^Win rate/, '65%', '11 won, 6 lost')
  await expect(band(page).getByText('Monthly average $103K')).toBeVisible()
  await expect(
    region(page, 'Won and lost by month').getByRole('link', { name: /^November 2026: won \$335,000 from 2 deals/ }),
  ).toBeVisible()
  await expect(
    region(page, 'Open pipeline by stage').getByRole('link', { name: /^Negotiation: 3 deals, \$605,000/ }),
  ).toBeVisible()
  await expect(region(page, 'Sales funnel')).toContainText(
    '$1,240,000 (29%) was won, $2,500,000 is still open and $470,000 was lost.',
  )

  const today = region(page, 'Recent activity').getByRole('region', { name: 'Today' })
  await expect(today.getByRole('listitem').filter({ hasText: 'Moved from Negotiation to Won' })).toContainText(
    'Fleet planning study',
  )
  await expect(
    today.getByRole('listitem').filter({ hasText: 'Status changed from Qualified to Customer' }),
  ).toContainText('Dana Whitfield')
})

test('a new follow-up shows on the dashboard, and marking one done removes it', async ({ page }) => {
  await page.goto('/contacts/4')
  await page.getByRole('button', { name: 'Log activity' }).click()
  await dialog(page).getByLabel('Description').fill('Send Dana the draft fleet plan.')
  await dialog(page)
    .getByRole('button', { name: /^Follow-up date:/ })
    .click()
  await page.getByRole('button', { name: /November 30th, 2026/ }).click()
  await dialog(page).getByRole('button', { name: 'Log activity' }).click()
  await expectToast(page, 'Activity logged')

  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Dashboard' }).click()
  await expect(followUps(page).getByText('14 open')).toBeVisible()
  const added = group(page, 'Next 7 days').getByRole('listitem').nth(1)
  await expect(added).toContainText('Send Dana the draft fleet plan.')
  await expect(added).toContainText('Due today')
  await expect(added.getByRole('link', { name: 'Dana Whitfield' })).toBeVisible()
  await expect(group(page, 'Next 7 days').getByRole('button', { name: 'Show all 8' })).toBeVisible()
  await expect(region(page, 'Recent activity').getByRole('listitem').first()).toContainText(
    'Send Dana the draft fleet plan.',
  )

  await followUps(page)
    .getByRole('checkbox', { name: 'Mark done: Lunch with Peter. They rate our cost models highly.' })
    .click()
  await expect(followUps(page).getByText('Lunch with Peter.')).toHaveCount(0)
  await expect(followUps(page).getByText('13 open')).toBeVisible()
  await expect(group(page, 'Overdue').getByRole('button', { name: 'Show all 5 overdue' })).toBeVisible()
  await page.reload()
  await expect(followUps(page).getByText('Lunch with Peter.')).toHaveCount(0)
  await expect(group(page, 'Overdue').getByRole('listitem').first()).toContainText('Quick call with Priya.')
})

test.describe('with no data', () => {
  test.use({ dataset: 'empty' })

  test('shows Get started, $0 figures and empty charts, and adds the first records from it', async ({ page }) => {
    await page.goto('/')
    const start = page.getByRole('region', { name: 'Get started' })
    await expect(start).toBeVisible()
    await expect(start.getByRole('button', { name: 'Add deal' })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Add deal' }).first()).toBeDisabled()

    await expectFigure(page, /^Revenue won, past 12 months/, '$0', 'No deals won yet')
    await expectFigure(page, /^Open pipeline/, '$0', '0 open deals')
    await expectFigure(page, /^Win rate/, 'None', 'No closed deals yet')
    await expect(band(page).getByText('No deals won in the past 12 months')).toBeVisible()
    await expect(region(page, 'Won and lost by month').getByText('No deals closed in the past 12 months')).toBeVisible()
    await expect(region(page, 'Sales funnel').getByText('No deals have entered the funnel yet.')).toBeVisible()
    await expect(
      followUps(page).getByText(
        'No follow-ups due. Log an activity on a contact or deal and give it a follow-up date.',
      ),
    ).toBeVisible()
    await expect(region(page, 'Recent activity').getByText('Nothing yet.')).toBeVisible()
    // With nothing to show, no chart part is a link.
    await expect(band(page).getByRole('link', { name: /^\w+ 20\d\d: won/ })).toHaveCount(0)

    await start.getByRole('button', { name: 'Add organization' }).click()
    await dialog(page).getByLabel('Name').fill('Bramblewood Air')
    await dialog(page).getByRole('button', { name: 'Add organization' }).click()
    await expectToast(page, 'Organization added')
    await expect(start.getByText('Done')).toHaveCount(1)
    await expect(start.getByRole('button', { name: 'Add deal' })).toBeEnabled()

    await start.getByRole('button', { name: 'Add contact' }).click()
    await dialog(page).getByLabel('Name').fill('Dana Whitfield')
    await dialog(page).getByRole('button', { name: 'Add contact' }).click()
    await expectToast(page, 'Contact added')
    await expect(start.getByText('Done')).toHaveCount(2)
  })
})
