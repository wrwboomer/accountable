import { expect, test } from './fixtures'

test('the app shows the date the backend gives as today', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('Today is 2026-11-30')).toBeVisible()
})
