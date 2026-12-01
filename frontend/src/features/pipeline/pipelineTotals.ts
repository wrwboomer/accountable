// The board in memory: moving a card, and the column and board totals worked out from the cards
// on the board, so the figures change as soon as a card drops (SCR-14, SCR-17).
import { isOpen } from '@/lib/stages'
import type { Card, StageId } from '@/lib/types'

export type Columns = Record<StageId, Card[]>

export type Totals = { count: number; value_usd: number; expected_revenue_usd: number }

/** Moves a card above another card, or to the bottom of a column when `beforeId` is null.
 * The card takes the stage's usual probability until the server answers with the saved values. */
export function applyMove(
  columns: Columns,
  dealId: number,
  toStage: StageId,
  beforeId: number | null,
  usualProbability: number,
): Columns {
  let moving: Card | undefined
  const next = {} as Columns
  for (const stage of Object.keys(columns) as StageId[]) {
    next[stage] = columns[stage].filter((card) => {
      if (card.id !== dealId) return true
      moving = card
      return false
    })
  }
  if (!moving) return columns
  const card: Card =
    moving.stage === toStage
      ? moving
      : {
          ...moving,
          stage: toStage,
          probability_pct: usualProbability,
          is_late: isOpen(toStage) ? moving.is_late : false,
        }
  const target = next[toStage]
  const found = beforeId === null ? -1 : target.findIndex((c) => c.id === beforeId)
  const index = found === -1 ? target.length : found
  next[toStage] = [...target.slice(0, index), card, ...target.slice(index)]
  return next
}

/** A column's figures. Won counts at full value and Lost at $0. */
export function columnTotals(stage: StageId, cards: Card[]): Totals {
  const value = cards.reduce((sum, card) => sum + card.value_usd, 0)
  const expected =
    stage === 'won'
      ? value
      : stage === 'lost'
        ? 0
        : cards.reduce((sum, card) => sum + (card.value_usd * card.probability_pct) / 100, 0)
  return { count: cards.length, value_usd: value, expected_revenue_usd: expected }
}

/** The board's figures count the deals still open. */
export function boardTotals(columns: Columns): Totals {
  const open = (Object.keys(columns) as StageId[]).filter(isOpen)
  return open.reduce<Totals>(
    (sum, stage) => {
      const column = columnTotals(stage, columns[stage])
      return {
        count: sum.count + column.count,
        value_usd: sum.value_usd + column.value_usd,
        expected_revenue_usd: sum.expected_revenue_usd + column.expected_revenue_usd,
      }
    },
    { count: 0, value_usd: 0, expected_revenue_usd: 0 },
  )
}

/** Where a drop lands: the card it goes above (null for the bottom), or null when nothing moves.
 * Works from the column's cards in memory, so cards scrolled out of view don't matter. */
export function dropDestination(
  columns: Columns,
  dealId: number,
  target: { stage: StageId; overDealId: number | null; edge: 'top' | 'bottom' | null },
): { stage: StageId; beforeId: number | null } | null {
  if (target.overDealId === dealId) return null
  const others = columns[target.stage].filter((card) => card.id !== dealId)
  let beforeId: number | null = null
  if (target.overDealId !== null) {
    const index = others.findIndex((card) => card.id === target.overDealId)
    if (index === -1) return null
    const insertAt = target.edge === 'bottom' ? index + 1 : index
    beforeId = others[insertAt]?.id ?? null
  }
  const current = columns[target.stage]
  const currentIndex = current.findIndex((card) => card.id === dealId)
  if (currentIndex !== -1 && (current[currentIndex + 1]?.id ?? null) === beforeId) return null
  return { stage: target.stage, beforeId }
}

/** The card a drop on a column, rather than on a card, lands above: the first card whose middle
 * is below the pointer, or null for the bottom when there's none. That covers the gaps between
 * cards and the column's padding. A drop on the column's header (above its cards) lands at the top.
 * `drawn` holds the cards drawn on the page, in screen coordinates. With the pointer in view, they
 * include every card near it. */
export function columnDropBefore(
  pointerY: number,
  cardsTop: number,
  drawn: { id: number; top: number; bottom: number }[],
  firstCardId: number | null,
): number | null {
  if (pointerY < cardsTop) return firstCardId
  const below = drawn
    .filter((card) => (card.top + card.bottom) / 2 > pointerY)
    .sort((a, b) => a.top - b.top)
  return below[0]?.id ?? null
}
