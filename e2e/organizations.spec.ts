import { expect, test } from './fixtures'
import { alert, dialog, expectToast, pick, row } from './helpers'

test('add, search, sort, edit and delete an organization, each change kept after a refresh', async ({ page }) => {
  await page.goto('/organizations')
  await expect(page.getByText('15 organizations')).toBeVisible()

  await page.getByRole('button', { name: 'Add organization' }).click()
  await dialog(page).getByLabel('Name').fill('Zephyr Regional Airlines')
  await dialog(page).getByLabel('Website').fill('zephyr.example')
  await dialog(page).getByLabel('Industry').fill('Airline')
  await dialog(page).getByRole('button', { name: 'Add organization' }).click()
  await expectToast(page, 'Organization added')
  await page.reload()
  await expect(row(page, 'Zephyr Regional Airlines')).toBeVisible()
  await expect(row(page, 'Zephyr Regional Airlines').getByRole('link', { name: 'zephyr.example' })).toHaveAttribute(
    'href',
    'https://zephyr.example',
  )

  await page.getByPlaceholder('Search organizations').fill('ZEPHYR')
  await expect(page.getByRole('row')).toHaveCount(2)
  await page.getByPlaceholder('Search organizations').fill('no such org')
  await expect(page.getByText('No organizations match "no such org".')).toBeVisible()
  await page.getByRole('button', { name: 'Clear search' }).click()

  const names = page.getByRole('row').nth(1).getByRole('cell').first()
  await expect(names).toHaveText('Ashby Regional Airport')
  await page.getByRole('button', { name: 'Name' }).click()
  await expect(names).toHaveText('Zephyr Regional Airlines')
  await page.getByRole('button', { name: 'Open pipeline (USD)' }).click()
  await page.getByRole('button', { name: 'Open pipeline (USD)' }).click()
  await expect(names).toHaveText('Kestrel Aviation Capital')
  await page.reload()
  await expect(names).toHaveText('Kestrel Aviation Capital')

  await row(page, 'Zephyr Regional Airlines').getByRole('button', { name: 'Edit Zephyr Regional Airlines' }).click()
  await dialog(page).getByLabel('Industry').fill('Regional airline')
  await dialog(page).getByRole('button', { name: 'Save changes' }).click()
  await expectToast(page, 'Organization saved')
  await page.reload()
  await expect(row(page, 'Zephyr Regional Airlines')).toContainText('Regional airline')

  await row(page, 'Zephyr Regional Airlines').getByRole('button', { name: 'Delete Zephyr Regional Airlines' }).click()
  await expect(alert(page)).toContainText("Delete Zephyr Regional Airlines?This can't be undone.")
  await alert(page).getByRole('button', { name: 'Delete organization' }).click()
  await expectToast(page, 'Organization deleted')
  await page.reload()
  await expect(row(page, 'Zephyr Regional Airlines')).toHaveCount(0)
})

test('a name already in use is refused', async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Add organization' }).click()
  await dialog(page).getByLabel('Name').fill('  bramblewood air ')
  await dialog(page).getByRole('button', { name: 'Add organization' }).click()
  await expect(dialog(page).getByText('An organization with this name already exists.')).toBeVisible()
  await dialog(page).getByLabel('Name').fill('')
  await dialog(page).getByLabel('Name').blur()
  await expect(dialog(page).getByText('Enter a name')).toBeVisible()
})

test('pages of 25', async ({ page, request }) => {
  for (let i = 1; i <= 15; i++) {
    await request.post('/api/organizations', { data: { name: `Paging Test ${String(i).padStart(2, '0')}` } })
  }
  await page.goto('/organizations')
  await expect(page.getByTestId('table-summary')).toHaveText('1–25 of 30')
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByTestId('table-summary')).toHaveText('26–30 of 30')
  await expect(page).toHaveURL(/page=2/)
  await page.reload()
  await expect(page.getByTestId('table-summary')).toHaveText('26–30 of 30')
})

test('an organization with deals: move one deal, delete another, then delete the organization', async ({ page }) => {
  await page.goto('/organizations')
  await row(page, 'Bramblewood Air').getByRole('button', { name: 'Delete Bramblewood Air' }).click()
  await expect(alert(page)).toContainText(
    'Bramblewood Air still has 3 deals. Move each one to another organization or delete it, then you can delete Bramblewood Air.',
  )
  await expect(alert(page)).toContainText('Moving a deal clears its main contact.')

  const deals = alert(page).getByRole('listitem')
  await expect(deals).toHaveCount(3)
  await pick(page, 'Move ATR 72 replacement mission analysis to', 'Halcyon Airways')
  await expectToast(page, 'Deal moved to Halcyon Airways')
  await expect(deals).toHaveCount(2)

  await deals.filter({ hasText: 'Fleet planning study' }).getByRole('button', { name: 'Delete' }).click()
  await expect(alert(page)).toContainText('Delete this deal and its 5 activities?')
  await deals.filter({ hasText: 'Fleet planning study' }).getByRole('button', { name: 'Delete' }).click()
  await expectToast(page, 'Deal deleted')
  await expect(deals).toHaveCount(1)
  await pick(page, 'Move Route network profitability review to', 'Skylark Express')

  await expect(alert(page)).toContainText(
    "Delete Bramblewood Air?Its 4 contacts will be kept, with no organization. This can't be undone.",
  )
  await alert(page).getByRole('button', { name: 'Delete organization' }).click()
  await expectToast(page, 'Organization deleted')

  await page.goto('/contacts?q=Dana')
  await expect(row(page, 'Dana Whitfield')).toContainText('No organization')
  await page.goto('/deals?q=ATR 72')
  await expect(row(page, 'ATR 72 replacement mission analysis')).toContainText('Halcyon Airways')
  await expect(row(page, 'ATR 72 replacement mission analysis')).toContainText('No main contact')
})

test('the organization page shows its figures, contacts, deals and combined timeline', async ({ page }) => {
  await page.goto('/organizations')
  await row(page, 'Bramblewood Air').getByRole('cell').first().click()
  await expect(page).toHaveURL(/\/organizations\/2$/)
  await expect(page.getByRole('heading', { name: 'Bramblewood Air' })).toBeVisible()
  await expect(page.getByText('Open pipeline$285,000')).toBeVisible()
  await expect(page.getByText('Revenue won to date$75,000')).toBeVisible()

  const contacts = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Contacts' }) })
  await expect(contacts.getByRole('listitem')).toHaveCount(4)
  const deals = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Deals' }) })
  await expect(deals.getByRole('listitem')).toHaveCount(3)

  const timeline = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Timeline' }) })
  await expect(timeline.getByText('Moved from Proposal to Negotiation').first()).toBeVisible()
  await expect(timeline.getByRole('link', { name: 'Dana Whitfield' }).first()).toBeVisible()
  await expect(timeline.getByText('Activities are logged on contacts and deals.', { exact: false })).toBeVisible()

  await contacts.getByRole('button', { name: 'Add contact' }).click()
  await expect(dialog(page).getByRole('button', { name: 'Organization: Bramblewood Air' })).toBeVisible()
})

test('a missing organization', async ({ page }) => {
  await page.goto('/organizations/999')
  await expect(page.getByText("This organization doesn't exist. It may have been deleted.")).toBeVisible()
  await page.getByRole('link', { name: 'Back to Organizations' }).click()
  await expect(page).toHaveURL(/\/organizations$/)
})
