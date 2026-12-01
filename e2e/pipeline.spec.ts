import type { APIRequestContext, Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'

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

    await expect.poll(async () => {
      const order = await serverOrder(request, 'new')
      return order.indexOf(target) - order.indexOf(source)
    }).toBe(1)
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
    await page
      .locator(`[data-deal-id="${source}"]`)
      .dragTo(page.locator(`[data-deal-id="${target}"]`), {
        targetPosition: { x: 40, y: targetBox.height - 6 },
      })

    await expect.poll(async () => {
      const order = await serverOrder(request, 'qualified')
      return order.indexOf(source) - order.indexOf(target)
    }).toBe(1)
    expect(await serverOrder(request, 'new')).not.toContain(source)
  })
})
