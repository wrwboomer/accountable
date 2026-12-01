import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { alert, dialog, expectToast, pick, row } from './helpers'

const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const nav = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name }).click()

async function openStartFresh(page: Page) {
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('menuitem', { name: 'Start fresh' }).click()
  await expect(alert(page)).toContainText('Start fresh?')
  await expect(alert(page)).toContainText(
    "This deletes every organization, contact, deal and activity, including the sample data. This can't be undone.",
  )
}

test('Start fresh asks first, then every screen shows its empty state and takes the first records', async ({
  page,
}) => {
  // Cancel changes nothing.
  await page.goto('/organizations')
  await openStartFresh(page)
  await alert(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(alert(page)).toHaveCount(0)
  await expect(page.getByTestId('table-summary')).toHaveText('1–15 of 15')

  // Delete everything empties the app and lands on the empty dashboard.
  await openStartFresh(page)
  await alert(page).getByRole('button', { name: 'Delete everything' }).click()
  await expectToast(page, 'All data deleted')
  await expect(page).toHaveURL('/')
  await expect(region(page, 'Get started')).toBeVisible()
  await expect(region(page, 'Headline figures').getByRole('link', { name: /^Revenue won/ })).toContainText('$0')
  await expect(region(page, 'Recent activity').getByText('Nothing yet.')).toBeVisible()

  // Every screen with no data.
  await nav(page, 'Organizations')
  await expect(page.getByText('No organizations yet')).toBeVisible()
  await expect(page.getByText('Add the companies you do business with.')).toBeVisible()
  await nav(page, 'Contacts')
  await expect(page.getByText('No contacts yet')).toBeVisible()
  await nav(page, 'Deals')
  await expect(page.getByText('Deals belong to an organization. Add an organization first.')).toBeVisible()
  await nav(page, 'Pipeline')
  await expect(page.getByText('Deals belong to an organization. Add an organization first.')).toBeVisible()
  await page.goto('/deals/1')
  await expect(page.getByText("This deal doesn't exist. It may have been deleted.")).toBeVisible()

  // The first organization, from the Organizations empty state.
  await nav(page, 'Organizations')
  await page.getByRole('button', { name: 'Add organization' }).click()
  await dialog(page).getByLabel('Name').fill('Bramblewood Air')
  await dialog(page).getByRole('button', { name: 'Add organization' }).click()
  await expectToast(page, 'Organization added')
  await row(page, 'Bramblewood Air').click()
  await expect(page.getByRole('heading', { name: 'Bramblewood Air', level: 1 })).toBeVisible()
  await expect(page.getByText('No contacts yet.')).toBeVisible()
  await expect(page.getByText('No deals yet.')).toBeVisible()
  await expect(page.getByText('No activity yet.')).toBeVisible()

  // Then the Pipeline shows six empty columns with $0 totals.
  await nav(page, 'Pipeline')
  await expect(page.getByText('No deals', { exact: true })).toHaveCount(6)
  await expect(page.getByTestId('board-value')).toHaveText('$0')
  await expect(page.getByTestId('column-value')).toHaveText(['$0', '$0', '$0', '$0', '$0', '$0'])

  // The first contact, from the Contacts empty state.
  await nav(page, 'Contacts')
  await page.getByRole('button', { name: 'Add contact' }).click()
  await dialog(page).getByLabel('Name').fill('Dana Whitfield')
  await pick(page, 'Organization', 'Bramblewood Air')
  await dialog(page).getByRole('button', { name: 'Add contact' }).click()
  await expectToast(page, 'Contact added')
  await row(page, 'Dana Whitfield').click()
  await expect(page.getByText('No activity yet.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Log activity' }).first()).toBeVisible()

  // The first deal, from a pipeline column.
  await nav(page, 'Pipeline')
  await page.getByRole('button', { name: 'Add deal in New' }).click()
  await dialog(page).getByLabel('Name').fill('Fleet planning study')
  await pick(page, 'Organization', 'Bramblewood Air')
  await pick(page, 'Main contact', 'Dana Whitfield')
  await dialog(page).getByLabel(/Value/).fill('160000')
  await dialog(page).getByRole('button', { name: 'Add deal' }).click()
  await expectToast(page, 'Deal added.')
  await expect(page.locator('[data-stage="new"] [data-deal-id]')).toHaveText(/Fleet planning study/)
  await expect(page.getByTestId('board-value')).toHaveText('$160,000')

  // With one of each, the dashboard drops Get started and shows the deal.
  await nav(page, 'Dashboard')
  await expect(region(page, 'Get started')).toHaveCount(0)
  await expect(region(page, 'Headline figures').getByRole('link', { name: /^Open pipeline/ })).toContainText(
    '$160,000',
  )
  await expect(region(page, 'Headline figures').getByRole('link', { name: /^Open pipeline/ })).toContainText(
    '1 open deal',
  )
})
