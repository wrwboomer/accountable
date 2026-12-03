import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

// With 5,000 of each record, every screen is usable within 1 second of opening it, and search
// results appear within 1 second of the last keystroke, including the 250 ms pause (PF-2).
// Each wait checks the page on every frame, so the times are measured closely.

const LIMIT_MS = 1_000
const FULL_TABLE = '1–25 of 5,000'

test.use({ dataset: 'large' })
// Loading the large data set takes several seconds before the test starts.
test.setTimeout(120_000)

const frames = { polling: 'raf' as const, timeout: 10_000 }

async function timed(page: Page, label: string, action: () => Promise<unknown>, ready: () => Promise<unknown>) {
  const start = Date.now()
  await action()
  await ready()
  const ms = Date.now() - start
  console.log(`${label}: ${ms} ms`)
  expect(ms, `${label} took ${ms} ms`).toBeLessThan(LIMIT_MS)
}

const open = (page: Page, section: string) => () =>
  page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: section }).click()

/** The page's title and the table summary both show the section, with its rows drawn. */
function tableReady(page: Page, title: string) {
  return page.waitForFunction(
    ([title, summary]) =>
      document.querySelector('h1')?.textContent === title &&
      document.querySelector('[data-testid="table-summary"]')?.textContent === summary &&
      document.querySelectorAll('tbody tr').length === 25,
    [title, FULL_TABLE],
    frames,
  )
}

/** The table shows search results: a new summary, and rows that come from the new search. */
function searchReady(page: Page, text: string) {
  return page.waitForFunction(
    ([full, text]) => {
      const summary = document.querySelector('[data-testid="table-summary"]')?.textContent
      const first = document.querySelector('tbody tr')?.textContent ?? ''
      return Boolean(summary) && summary !== full && first.toLowerCase().includes(text.toLowerCase())
    },
    [FULL_TABLE, text],
    frames,
  )
}

/** A record page shows its name and its timeline (entries or the empty note). */
function recordReady(page: Page, name: string) {
  return page.waitForFunction(
    (name) => {
      const main = document.querySelector('main')
      return (
        document.querySelector('h1')?.textContent === name &&
        Boolean(main?.querySelector('ol li') || main?.textContent?.includes('No activity yet.'))
      )
    },
    name,
    frames,
  )
}

/** Types all but the last character of a search, then times from the last keystroke. */
async function timedSearch(page: Page, label: string, text: string) {
  const box = page.getByRole('searchbox')
  await box.click()
  await box.pressSequentially(text.slice(0, -1), { delay: 40 })
  await timed(
    page,
    label,
    () => box.press(text.slice(-1)),
    () => searchReady(page, text),
  )
}

test('every screen opens and every search answers within 1 second', async ({ page }) => {
  // Let the dev server prepare the app's files once, as it would have when someone is using it.
  await page.goto('/')
  await page.locator('a[aria-label^="Reached Won"]').waitFor()

  await timed(
    page,
    'Dashboard, opened in a new tab',
    () => page.reload(),
    () => page.locator('a[aria-label^="Reached Won"]').waitFor(frames),
  )

  await timed(page, 'Organizations', open(page, 'Organizations'), () => tableReady(page, 'Organizations'))
  await timedSearch(page, 'Organizations search', 'Zephyr Jets')
  const organization = (await page.locator('tbody tr td').first().textContent())!.trim()
  await timed(
    page,
    'Organization page',
    () => page.locator('tbody tr').first().click(),
    () => recordReady(page, organization),
  )

  await timed(page, 'Contacts', open(page, 'Contacts'), () => tableReady(page, 'Contacts'))
  await timedSearch(page, 'Contacts search', '4999')
  const contact = (await page.locator('tbody tr td').first().textContent())!.trim()
  await timed(
    page,
    'Contact page',
    () => page.locator('tbody tr').first().click(),
    () => recordReady(page, contact),
  )

  await timed(page, 'Deals', open(page, 'Deals'), () => tableReady(page, 'Deals'))
  await timedSearch(page, 'Deals search', '4321')
  const deal = (await page.locator('tbody tr td').first().textContent())!.trim()
  await timed(
    page,
    'Deal page',
    () => page.locator('tbody tr').first().click(),
    () => recordReady(page, deal),
  )

  await timed(page, 'Pipeline', open(page, 'Pipeline'), () =>
    page.waitForFunction(
      () =>
        document.querySelector('h1')?.textContent === 'Pipeline' &&
        Boolean(document.querySelector('[data-stage="new"] [data-deal-id]')) &&
        Boolean(document.querySelector('[data-stage="lost"] [data-deal-id]')),
      null,
      frames,
    ),
  )

  await timed(page, 'Dashboard', open(page, 'Dashboard'), () =>
    page.locator('a[aria-label^="Reached Won"]').waitFor(frames),
  )

  // A record that doesn't exist says so at once, without waiting to try again.
  await timed(
    page,
    'Missing deal page',
    () =>
      page.evaluate(() => {
        history.pushState({}, '', '/deals/999999')
        dispatchEvent(new PopStateEvent('popstate'))
      }),
    () => page.getByText("This deal doesn't exist. It may have been deleted.").waitFor(frames),
  )
})
