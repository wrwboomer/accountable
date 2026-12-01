import { expect, test } from './fixtures'
import { alert, choose, dialog, expectToast, pick, row } from './helpers'

test('add a lead and a customer, filter by status, search, sort and edit', async ({ page }) => {
  await page.goto('/contacts')
  await expect(page.getByRole('radio', { name: /Customers/ })).toContainText('18')

  await page.getByRole('button', { name: 'Add contact' }).click()
  await expect(dialog(page).getByRole('combobox', { name: 'Status' })).toHaveText('Lead')
  await dialog(page).getByLabel('Name').fill('Nora Lindgren')
  await dialog(page).getByLabel('Email').fill('nora@skylark.example')
  await pick(page, 'Organization', 'Skylark Express')
  await dialog(page).getByRole('button', { name: 'Add contact' }).click()
  await expectToast(page, 'Contact added')

  await page.getByRole('radio', { name: /Customers/ }).click()
  await expect(page).toHaveURL(/status=customer/)
  await page.getByRole('button', { name: 'Add contact' }).click()
  await expect(dialog(page).getByRole('combobox', { name: 'Status' })).toHaveText('Customer')
  await dialog(page).getByLabel('Name').fill('Omar Haddad')
  await dialog(page).getByRole('button', { name: 'Add contact' }).click()
  await expectToast(page, 'Contact added')
  await expect(row(page, 'Omar Haddad')).toContainText('No organization')
  await expect(page.getByRole('radio', { name: /Customers/ })).toContainText('19')
  await expect(row(page, 'Nora Lindgren')).toHaveCount(0)

  await page.getByRole('radio', { name: /Leads/ }).click()
  await expect(row(page, 'Nora Lindgren')).toContainText('Skylark Express')
  await page.reload()
  await expect(page.getByRole('radio', { name: /Leads/ })).toHaveAttribute('aria-checked', 'true')

  await page.getByRole('radio', { name: /All/ }).click()
  await page.getByPlaceholder('Search contacts').fill('skylark')
  await expect(page.getByRole('row')).toHaveCount(4)
  await page.getByPlaceholder('Search contacts').fill('')
  await page.getByRole('button', { name: 'Status' }).click()
  await expect(page.getByRole('row').nth(1)).toContainText('Lead')
  await page.getByRole('button', { name: 'Status' }).click()
  await expect(page.getByRole('row').nth(1)).toContainText('Customer')

  await page.getByPlaceholder('Search contacts').fill('Nora')
  await row(page, 'Nora Lindgren').getByRole('button', { name: 'Edit Nora Lindgren' }).click()
  await dialog(page).getByLabel('Job title').fill('VP Fleet Planning')
  await choose(page, 'Status', 'Qualified')
  await dialog(page).getByRole('button', { name: 'Save changes' }).click()
  await expectToast(page, 'Contact saved')
  await page.reload()
  await expect(row(page, 'Nora Lindgren')).toContainText('VP Fleet Planning')
  await expect(row(page, 'Nora Lindgren')).toContainText('Qualified')
})

test('deleting a contact keeps their deals, with no main contact', async ({ page }) => {
  await page.goto('/contacts?q=Dana')
  await row(page, 'Dana Whitfield').getByRole('button', { name: 'Delete Dana Whitfield' }).click()
  await expect(alert(page)).toContainText(
    "Delete Dana Whitfield?6 activities logged on Dana Whitfield will be deleted. 2 deals will be kept, with no main contact. This can't be undone.",
  )
  await alert(page).getByRole('button', { name: 'Delete contact' }).click()
  await expectToast(page, 'Contact deleted')
  await page.goto('/deals?q=Fleet planning study')
  await expect(row(page, 'Fleet planning study')).toContainText('No main contact')
})

test('the contact page shows the organization, deals and timeline', async ({ page }) => {
  await page.goto('/contacts?q=Dana')
  await row(page, 'Dana Whitfield').getByRole('cell').first().click()
  await expect(page.getByRole('heading', { name: 'Dana Whitfield' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'dana.whitfield@bramblewoodair.example' })).toHaveAttribute(
    'href',
    'mailto:dana.whitfield@bramblewoodair.example',
  )
  await expect(page.getByRole('link', { name: 'Bramblewood Air' }).first()).toBeVisible()
  const deals = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Deals as main contact' }) })
  await expect(deals.getByRole('listitem')).toHaveCount(2)
  const timeline = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Timeline' }) })
  await expect(timeline.getByText('Status changed from Lead to Qualified')).toBeVisible()
})

test('moving a contact to another organization warns, then clears them as main contact', async ({ page }) => {
  await page.goto('/contacts/4')
  await page.getByRole('button', { name: 'Edit' }).click()
  await pick(page, 'Organization', 'Skylark Express')
  await expect(dialog(page)).toContainText(
    'Dana Whitfield is the main contact on 2 deals at Bramblewood Air. Saving clears the main contact on those deals.',
  )
  await dialog(page).getByRole('button', { name: 'Save changes' }).click()
  await expectToast(page, 'Contact saved')
  await expect(page.getByText('Not the main contact on any deal.')).toBeVisible()
  await page.goto('/deals?q=ATR 72')
  await expect(row(page, 'ATR 72 replacement mission analysis')).toContainText('No main contact')
})
