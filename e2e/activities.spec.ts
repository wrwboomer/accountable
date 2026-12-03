import { expect, test } from './fixtures'
import { alert, choose, dialog, expectToast } from './helpers'

const timeline = (page: import('@playwright/test').Page) =>
  page.locator('section').filter({ has: page.getByRole('heading', { name: 'Timeline' }) })

test('log a call on a contact, newest first', async ({ page }) => {
  await page.goto('/contacts/4')
  await page.getByRole('button', { name: 'Log activity' }).click()
  await choose(page, 'Type', 'Call')
  await dialog(page)
    .getByLabel('Description')
    .fill('Called Dana about the board timeline.\nShe wants a draft by Friday.')
  await dialog(page).getByRole('button', { name: 'Log activity' }).click()
  await expectToast(page, 'Activity logged')

  const first = timeline(page).getByRole('listitem').first()
  await expect(first).toContainText('Called Dana about the board timeline.')
  await expect(timeline(page).getByRole('heading', { name: 'Today' })).toBeVisible()
})

test('a note with a follow-up on a deal shows on the contact and organization timelines', async ({ page }) => {
  await page.goto('/deals/16')
  await page.getByRole('button', { name: 'Log activity' }).click()
  await choose(page, 'Type', 'Note')
  await dialog(page).getByLabel('Description').fill('Agreed the fleet plan scope.')
  await dialog(page)
    .getByRole('button', { name: /^Follow-up date:/ })
    .click()
  await page.getByRole('button', { name: 'Go to the Next Month' }).click()
  await page.getByRole('button', { name: /December 4th, 2026/ }).click()
  await dialog(page).getByRole('button', { name: 'Log activity' }).click()
  await expectToast(page, 'Activity logged')
  await expect(timeline(page).getByText('Follow up by Dec 4, 2026')).toBeVisible()

  await page.goto('/contacts/4')
  const onContact = timeline(page).getByRole('listitem').filter({ hasText: 'Agreed the fleet plan scope.' })
  await expect(onContact.getByRole('link', { name: 'Fleet planning study' })).toBeVisible()
  await page.goto('/organizations/2')
  await expect(timeline(page).getByText('Agreed the fleet plan scope.')).toBeVisible()
})

test('stage and status changes appear in timelines', async ({ page, request }) => {
  await request.post('/api/deals/11/move', { data: { stage: 'negotiation', before_deal_id: null } })
  await request.patch('/api/contacts/6', { data: { status: 'qualified' } })
  await page.goto('/deals/11')
  await expect(timeline(page).getByText('Moved from Proposal to Negotiation')).toBeVisible()
  await page.goto('/contacts/6')
  await expect(timeline(page).getByText('Status changed from Lead to Qualified')).toBeVisible()
})

test('mark a follow-up done, then edit and delete the activity', async ({ page }) => {
  await page.goto('/deals/16')
  await page.getByRole('button', { name: 'Log activity' }).click()
  await dialog(page).getByLabel('Description').fill('Send the revised scope.')
  await dialog(page)
    .getByRole('button', { name: /^Follow-up date:/ })
    .click()
  await page.getByRole('button', { name: 'Go to the Next Month' }).click()
  await page.getByRole('button', { name: /December 2nd, 2026/ }).click()
  await dialog(page).getByRole('button', { name: 'Log activity' }).click()
  await expectToast(page, 'Activity logged')

  const entry = timeline(page).getByRole('listitem').filter({ hasText: 'Send the revised scope.' })
  await entry.getByRole('checkbox').click()
  await expect(entry.getByText('Done', { exact: true })).toBeVisible()
  await expect(entry.getByText('Follow up by Dec 2, 2026')).toHaveClass(/line-through/)

  await entry.getByRole('button', { name: 'Activity actions' }).click()
  await page.getByRole('menuitem', { name: 'Edit' }).click()
  await dialog(page).getByLabel('Description').fill('Sent the revised scope.')
  await dialog(page).getByRole('button', { name: 'Save changes' }).click()
  await expectToast(page, 'Activity saved')
  const edited = timeline(page).getByRole('listitem').filter({ hasText: 'Sent the revised scope.' })

  await edited.getByRole('button', { name: 'Activity actions' }).click()
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  await expect(alert(page)).toContainText(/Delete this call from November \d+, 2026\?/)
  await alert(page).getByRole('button', { name: 'Delete' }).click()
  await expectToast(page, 'Activity deleted')
  await expect(edited).toHaveCount(0)
})
