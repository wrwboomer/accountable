import type { APIRequestContext, Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { dialog, expectToast, pick } from './helpers'

type BoardData = { columns: { stage: string; cards: { id: number; name: string }[] }[] }

async function serverOrder(request: APIRequestContext, stage: string): Promise<number[]> {
  const board: BoardData = await (await request.get('/api/pipeline')).json()
  return board.columns.find((c) => c.stage === stage)!.cards.map((c) => c.id)
}

/** The ids of the cards fully in view in a column, top to bottom. */
async function visibleCards(column: Locator): Promise<number[]> {
  return column.evaluate((element) => {
    const box = element.getBoundingClientRect()
    return [...element.querySelectorAll<HTMLElement>('[data-deal-id]')]
      .map((card) => ({ id: Number(card.dataset.dealId), rect: card.getBoundingClientRect() }))
      .filter(({ rect }) => rect.top >= box.top && rect.bottom <= box.bottom)
      .sort((a, b) => a.rect.top - b.rect.top)
      .map(({ id }) => id)
  })
}

async function scrollColumn(page: Page, column: Locator, cardIndex: number) {
  await column.evaluate((element, top) => element.scrollTo(0, top), cardIndex * 120)
  await page.waitForTimeout(150)
}

test.describe('dragging on long, virtualized columns', () => {
  test.use({ dataset: 'large' })

  test('drops a card above a chosen card deep in a column of over 1,000 cards', async ({ page, request }) => {
    const before = await serverOrder(request, 'new')
    expect(before.length).toBeGreaterThan(1000)
    await page.goto('/pipeline')
    const column = page.getByTestId('column-new')
    await expect(column.locator('[data-deal-id]').first()).toBeVisible()
    await scrollColumn(page, column, 700)

    const inView = await visibleCards(column)
    expect(inView.length).toBeGreaterThanOrEqual(3)
    const [source, target] = [inView[0], inView[inView.length - 1]]
    await page
      .locator(`[data-deal-id="${source}"]`)
      .dragTo(page.locator(`[data-deal-id="${target}"]`), { targetPosition: { x: 40, y: 6 } })

    await expect
      .poll(async () => {
        const order = await serverOrder(request, 'new')
        return order.indexOf(target) - order.indexOf(source)
      })
      .toBe(1)
    const after = await visibleCards(column)
    expect(after.indexOf(target) - after.indexOf(source)).toBe(1)
  })

  test('drops a card below a chosen card deep in another column', async ({ page, request }) => {
    await page.goto('/pipeline')
    const from = page.getByTestId('column-new')
    const to = page.getByTestId('column-qualified')
    await expect(to.locator('[data-deal-id]').first()).toBeVisible()
    await scrollColumn(page, from, 900)
    await scrollColumn(page, to, 300)

    const source = (await visibleCards(from))[1]
    const target = (await visibleCards(to))[1]
    const targetBox = (await page.locator(`[data-deal-id="${target}"]`).boundingBox())!
    await page.locator(`[data-deal-id="${source}"]`).dragTo(page.locator(`[data-deal-id="${target}"]`), {
      targetPosition: { x: 40, y: targetBox.height - 6 },
    })

    await expect
      .poll(async () => {
        const order = await serverOrder(request, 'qualified')
        return order.indexOf(source) - order.indexOf(target)
      })
      .toBe(1)
    expect(await serverOrder(request, 'new')).not.toContain(source)
  })
})

// The rest use the sample data, with today fixed at November 30, 2026.

const column = (page: Page, stage: string) => page.locator(`section[data-stage="${stage}"]`)
const card = (page: Page, name: string) =>
  page.locator('[data-deal-id]').filter({ has: page.getByText(name, { exact: true }) })
const columnNames = (page: Page, stage: string) =>
  column(page, stage).locator('[data-deal-id] > div:first-child').allTextContents()
const moveSaved = (page: Page) => page.waitForResponse((r) => r.url().includes('/move') && r.ok())

/** Drags a card onto the top edge of another card, so it lands just above it. */
async function dragAbove(page: Page, name: string, targetName: string) {
  await card(page, name).dragTo(card(page, targetName), { targetPosition: { x: 40, y: 6 } })
}

async function expectBand(page: Page, value: string, expected: string, count: string) {
  await expect(page.getByTestId('board-value')).toHaveText(value)
  await expect(page.getByTestId('board-expected')).toHaveText(expected)
  await expect(page.getByTestId('board-count')).toHaveText(count)
}

async function expectColumn(page: Page, stage: string, count: string, value: string, expected: string) {
  await expect(column(page, stage).getByTestId('column-count')).toHaveText(count)
  await expect(column(page, stage).getByTestId('column-value')).toHaveText(value)
  await expect(column(page, stage).getByTestId('column-expected')).toHaveText(expected)
}

test('the board shows the open figures, and the totals change as soon as a card drops', async ({ page }) => {
  await page.goto('/pipeline')
  await expect(page.getByText('Drag a card to change its stage or its place in a column.')).toBeVisible()
  await expectBand(page, '$2,660,000', '$1,162,250', '19')
  await expectColumn(page, 'new', '5', '$470,000', '$54,500')
  await expectColumn(page, 'qualified', '5', '$670,000', '$167,500')

  // Hold the save, so the figures can only have changed in the browser.
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/api/deals/*/move', async (route) => {
    await held
    await route.continue()
  })
  await dragAbove(page, 'Cargo network expansion study', 'Slot portfolio valuation')
  await expectBand(page, '$2,660,000', '$1,181,750', '19')
  await expectColumn(page, 'new', '4', '$340,000', '$41,500')
  await expectColumn(page, 'qualified', '6', '$800,000', '$200,000')
  expect((await columnNames(page, 'qualified'))[0]).toBe('Cargo network expansion study')
  await expect(card(page, 'Cargo network expansion study')).toContainText('25%')

  const saved = moveSaved(page)
  release()
  await saved
  await page.goto('/deals?q=Cargo network')
  const row = page.getByRole('row').filter({ hasText: 'Cargo network expansion study' })
  await expect(row).toContainText('Qualified')
  await expect(row).toContainText('25%')
})

test('a card reordered within its column stays there after a refresh', async ({ page }) => {
  await page.goto('/pipeline')
  expect(await columnNames(page, 'proposal')).toEqual([
    'MRO hangar capacity study',
    'Maintenance reserve analysis',
    'ATR 72 replacement mission analysis',
    'Sale-leaseback due diligence',
    'A321neo fleet plan',
  ])
  const saved = moveSaved(page)
  await dragAbove(page, 'ATR 72 replacement mission analysis', 'MRO hangar capacity study')
  await saved
  const reordered = [
    'ATR 72 replacement mission analysis',
    'MRO hangar capacity study',
    'Maintenance reserve analysis',
    'Sale-leaseback due diligence',
    'A321neo fleet plan',
  ]
  expect(await columnNames(page, 'proposal')).toEqual(reordered)
  await expect(card(page, 'ATR 72 replacement mission analysis')).toContainText('50%')

  await page.reload()
  await expect(card(page, 'ATR 72 replacement mission analysis')).toBeVisible()
  expect(await columnNames(page, 'proposal')).toEqual(reordered)
})

test('a card dropped in the gap between two cards lands between them', async ({ page }) => {
  await page.goto('/pipeline')
  // The first card in Qualified, which is in view without scrolling.
  const mover = card(page, 'Slot portfolio valuation')
  await expect(mover).toBeVisible()
  const from = (await mover.boundingBox())!
  // The first gap in the column, well away from its bottom edge, where the column would scroll.
  const above = (await card(page, 'MRO hangar capacity study').boundingBox())!
  const below = (await card(page, 'Maintenance reserve analysis').boundingBox())!
  const gapTop = above.y + above.height
  expect(below.y - gapTop).toBeGreaterThan(4)

  const saved = moveSaved(page)
  await page.mouse.move(from.x + 40, from.y + 20)
  await page.mouse.down()
  await page.mouse.move(from.x + 40, from.y + 40, { steps: 5 })
  await page.mouse.move(above.x + 40, (gapTop + below.y) / 2, { steps: 10 })
  // A browser keeps sending drag events while the pointer rests; Playwright sends one per move,
  // so a 1-pixel move lets the board catch up with where the pointer is.
  await page.mouse.move(above.x + 41, (gapTop + below.y) / 2)
  // The line shows where the card will land, even with the pointer between cards.
  await expect.soft(column(page, 'proposal').getByTestId('drop-line')).toBeVisible()
  await page.mouse.up()
  await saved

  const order = [
    'MRO hangar capacity study',
    'Slot portfolio valuation',
    'Maintenance reserve analysis',
    'ATR 72 replacement mission analysis',
    'Sale-leaseback due diligence',
    'A321neo fleet plan',
  ]
  expect(await columnNames(page, 'proposal')).toEqual(order)
  await page.reload()
  await expect(mover).toBeVisible()
  expect(await columnNames(page, 'proposal')).toEqual(order)
})

test('a card dropped on a column header lands at the top of that column', async ({ page }) => {
  await page.goto('/pipeline')
  const saved = page.waitForResponse((r) => r.url().includes('/move') && r.ok(), { timeout: 5_000 })
  await card(page, 'Cargo network expansion study').dragTo(
    column(page, 'proposal').getByRole('heading', { name: 'Proposal' }),
  )
  await saved
  expect((await columnNames(page, 'proposal'))[0]).toBe('Cargo network expansion study')
  await expect(card(page, 'Cargo network expansion study')).toContainText('50%')
})

test('a deal added in a column starts at that stage, at the top', async ({ page }) => {
  await page.goto('/pipeline')
  await page.getByRole('button', { name: 'Add deal', exact: true }).click()
  await expect(dialog(page).getByRole('combobox', { name: 'Stage' })).toHaveText('New')
  await dialog(page).getByRole('button', { name: 'Cancel' }).click()

  await page.getByRole('button', { name: 'Add deal in Negotiation' }).click()
  await expect(dialog(page).getByRole('heading', { name: 'New deal' })).toBeVisible()
  await expect(dialog(page).getByRole('combobox', { name: 'Stage' })).toHaveText('Negotiation')
  await expect(dialog(page).getByLabel(/Probability/)).toHaveValue('75')
  await dialog(page).getByLabel('Name').fill('Hangar lease review')
  await pick(page, 'Organization', 'Bramblewood Air')
  await dialog(page).getByLabel(/Value/).fill('90000')
  await dialog(page).getByRole('button', { name: 'Add deal' }).click()
  await expectToast(page, 'Deal added.')

  await expect(column(page, 'negotiation').getByTestId('column-count')).toHaveText('5')
  expect((await columnNames(page, 'negotiation'))[0]).toBe('Hangar lease review')
  await expect(card(page, 'Hangar lease review')).toContainText('Dec 30, 2026')
  await expectBand(page, '$2,750,000', '$1,229,750', '20')
})

test('late cards stand out', async ({ page }) => {
  await page.goto('/pipeline')
  const late = card(page, 'A320neo portfolio valuation')
  await expect(late.getByText('Late', { exact: true })).toBeVisible()
  const date = late.getByText('Nov 2, 2026')
  await expect(date).toHaveClass(/text-raspberry-strong/)
  await expect(date).toHaveAttribute('title', 'Expected close')
  await expect(card(page, 'Fleet planning study').getByText('Late', { exact: true })).toHaveCount(0)
})

test('Won sets today as the close date and makes the contact a customer; moving back restores the date', async ({
  page,
}) => {
  await page.goto('/contacts?q=Dana Whitfield')
  await expect(page.getByRole('row').filter({ hasText: 'Dana Whitfield' })).toContainText('Qualified')

  await page.goto('/pipeline')
  await dragAbove(page, 'Fleet planning study', 'Freighter conversion business case')
  await expectToast(page, 'Fleet planning study moved to Won. Dana Whitfield is now a customer.')
  const won = card(page, 'Fleet planning study')
  await expect(won).toContainText('100%')
  await expect(won.getByText('Nov 30, 2026')).toHaveAttribute('title', 'Closed')
  expect((await columnNames(page, 'won'))[0]).toBe('Fleet planning study')
  await expectBand(page, '$2,500,000', '$1,042,250', '18')
  await expectColumn(page, 'won', '5', '$585,000', '$585,000')

  await page.goto('/contacts?q=Dana Whitfield')
  await expect(page.getByRole('row').filter({ hasText: 'Dana Whitfield' })).toContainText('Customer')

  await page.goto('/pipeline')
  const saved = moveSaved(page)
  await dragAbove(page, 'Fleet planning study', 'Terminal expansion demand study')
  await saved
  const reopened = card(page, 'Fleet planning study')
  await expect(reopened).toContainText('75%')
  await expect(reopened.getByText('Dec 14, 2026')).toHaveAttribute('title', 'Expected close')
  expect(await columnNames(page, 'negotiation')).toEqual([
    'A320neo portfolio valuation',
    'Fleet planning study',
    'Terminal expansion demand study',
    'Aircraft finance risk model',
  ])
  await expectBand(page, '$2,660,000', '$1,162,250', '19')

  await page.goto('/deals?q=Fleet planning')
  const row = page.getByRole('row').filter({ hasText: 'Fleet planning study' })
  await expect(row).toContainText('Negotiation')
  await expect(row).toContainText('Dec 14, 2026')
  await page.goto('/contacts?q=Dana Whitfield')
  await expect(page.getByRole('row').filter({ hasText: 'Dana Whitfield' })).toContainText('Customer')
})

test('the Won and Lost columns show only deals closed in the past 90 days', async ({ page }) => {
  await page.goto('/pipeline')
  await expect(column(page, 'won').getByText('Closed in the past 90 days')).toBeVisible()
  await expect(column(page, 'won').getByTestId('column-count')).toHaveText('4')
  expect(await columnNames(page, 'won')).toEqual([
    'Freighter conversion business case',
    'Route network profitability review',
    'Lease rate benchmark',
    'Business jet fleet review',
  ])
  await expect(column(page, 'lost').getByTestId('column-count')).toHaveText('2')
  expect(await columnNames(page, 'lost')).toEqual(['Low-cost base opening study', 'Component repair benchmark'])
  // Closed on August 20 and August 7, 2026: in the Deals table, not on the board.
  await expect(card(page, 'Airport master plan forecast')).toHaveCount(0)
  await expect(card(page, 'Runway capacity study')).toHaveCount(0)
  await page.goto('/deals?q=Airport master plan')
  await expect(page.getByRole('row').filter({ hasText: 'Airport master plan forecast' })).toContainText('Won')
})

test('clicking a card without dragging opens the deal', async ({ page }) => {
  await page.goto('/pipeline')
  await card(page, 'Fleet planning study').click()
  await expect(page).toHaveURL(/\/deals\/\d+$/)
  await expect(page.getByRole('heading', { name: 'Fleet planning study' })).toBeVisible()
})

test('when a move fails to save, the card goes back and an error shows', async ({ page }) => {
  await page.route('**/api/deals/*/move', (route) =>
    route.fulfill({
      status: 409,
      contentType: 'application/json',
      body: JSON.stringify({ detail: 'This deal was changed elsewhere. Refresh and try again.' }),
    }),
  )
  await page.goto('/pipeline')
  const before = await columnNames(page, 'new')
  await dragAbove(page, 'Cargo network expansion study', 'Slot portfolio valuation')
  await expectToast(page, 'This deal was changed elsewhere. Refresh and try again.')
  expect(await columnNames(page, 'new')).toEqual(before)
  await expect(column(page, 'qualified').getByTestId('column-count')).toHaveText('5')
  await expect(card(page, 'Cargo network expansion study')).toContainText('10%')
  await expectBand(page, '$2,660,000', '$1,162,250', '19')
})

test.describe('with no data', () => {
  test.use({ dataset: 'empty' })

  test('asks for an organization first, then shows six empty columns that take a new deal', async ({ page }) => {
    await page.goto('/pipeline')
    await expect(page.getByText('Deals belong to an organization. Add an organization first.')).toBeVisible()
    await page.getByRole('button', { name: 'Add organization' }).click()
    await dialog(page).getByLabel('Name').fill('Bramblewood Air')
    await dialog(page).getByRole('button', { name: 'Add organization' }).click()
    await expectToast(page, 'Organization added')

    await expect(page.getByText('No deals', { exact: true })).toHaveCount(6)
    await expectBand(page, '$0', '$0', '0')
    for (const stage of ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']) {
      await expectColumn(page, stage, '0', '$0', '$0')
    }

    await page.getByRole('button', { name: 'Add deal in Proposal' }).click()
    await dialog(page).getByLabel('Name').fill('Fleet planning study')
    await pick(page, 'Organization', 'Bramblewood Air')
    await dialog(page).getByLabel(/Value/).fill('50000')
    await dialog(page).getByRole('button', { name: 'Add deal' }).click()
    await expectToast(page, 'Deal added.')
    expect(await columnNames(page, 'proposal')).toEqual(['Fleet planning study'])
    await expect(page.getByText('No deals', { exact: true })).toHaveCount(5)
    await expectBand(page, '$50,000', '$25,000', '1')
  })
})
