import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'

// The top bar stays put and only the page under it scrolls. Anything placed outside the
// scrolling area makes the window itself scroll past the end of the page, taking the top bar
// with it and showing blank space below.

const SCREENS: [path: string, ready: (page: Page) => Locator][] = [
  ['/', (page) => page.getByRole('region', { name: 'Recent activity', exact: true }).getByRole('link').first()],
  ['/organizations', (page) => page.getByTestId('table-summary')],
  ['/organizations/2', (page) => page.locator('main ol li').first()],
  ['/contacts', (page) => page.getByTestId('table-summary')],
  ['/contacts/4', (page) => page.locator('main ol li').first()],
  ['/deals', (page) => page.getByTestId('table-summary')],
  ['/deals/16', (page) => page.locator('main ol li').first()],
  ['/pipeline', (page) => page.locator('[data-stage="lost"] [data-deal-id]').first()],
]

test('only the page under the top bar scrolls, on every screen', async ({ page }) => {
  for (const [path, ready] of SCREENS) {
    await page.goto(path)
    await expect(ready(page)).toBeVisible()
    const heights = await page.evaluate(() => ({
      window: window.innerHeight,
      page: document.documentElement.scrollHeight,
    }))
    expect(heights.page, `${path} makes the window scroll`).toBe(heights.window)
  }
})
