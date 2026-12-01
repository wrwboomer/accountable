import { describe, expect, it } from 'vitest'
import type { Card, StageId } from '@/lib/types'
import {
  applyMove,
  boardTotals,
  type Columns,
  columnDropBefore,
  columnTotals,
  dropDestination,
} from './pipelineTotals'

function card(id: number, stage: StageId, value_usd: number, probability_pct: number, is_late = false): Card {
  return {
    id,
    name: `Deal ${id}`,
    stage,
    value_usd,
    probability_pct,
    close_date: '2026-12-15',
    organization_name: 'Bramblewood Air',
    contact_name: null,
    is_late,
  }
}

function board(): Columns {
  return {
    new: [card(1, 'new', 100_000, 10), card(2, 'new', 50_000, 15)],
    qualified: [card(3, 'qualified', 200_000, 25)],
    proposal: [card(4, 'proposal', 125_000, 50, true), card(5, 'proposal', 75_000, 50)],
    negotiation: [],
    won: [card(6, 'won', 175_000, 100)],
    lost: [card(7, 'lost', 105_000, 0)],
  }
}

const ids = (columns: Columns, stage: StageId) => columns[stage].map((c) => c.id)

describe('columnTotals', () => {
  it('sums an open column at value times probability', () => {
    expect(columnTotals('new', board().new)).toEqual({
      count: 2,
      value_usd: 150_000,
      expected_revenue_usd: 17_500,
    })
  })

  it('counts Won at full value and Lost at $0', () => {
    expect(columnTotals('won', board().won)).toEqual({ count: 1, value_usd: 175_000, expected_revenue_usd: 175_000 })
    expect(columnTotals('lost', board().lost)).toEqual({ count: 1, value_usd: 105_000, expected_revenue_usd: 0 })
  })

  it('is zero for an empty column', () => {
    expect(columnTotals('negotiation', [])).toEqual({ count: 0, value_usd: 0, expected_revenue_usd: 0 })
  })

  it('keeps cents until display', () => {
    expect(columnTotals('qualified', [card(9, 'qualified', 33_333, 25)]).expected_revenue_usd).toBe(8_333.25)
  })
})

describe('boardTotals', () => {
  it('counts only the deals still open', () => {
    expect(boardTotals(board())).toEqual({ count: 5, value_usd: 550_000, expected_revenue_usd: 167_500 })
  })

  it('changes as soon as a card moves between open columns', () => {
    const moved = applyMove(board(), 1, 'qualified', null, 25)
    expect(boardTotals(moved)).toEqual({ count: 5, value_usd: 550_000, expected_revenue_usd: 182_500 })
  })

  it('drops a card moved to Won from the open figures', () => {
    const moved = applyMove(board(), 3, 'won', 6, 100)
    expect(boardTotals(moved)).toEqual({ count: 4, value_usd: 350_000, expected_revenue_usd: 117_500 })
    expect(columnTotals('won', moved.won)).toEqual({ count: 2, value_usd: 375_000, expected_revenue_usd: 375_000 })
  })

  it('adds a card moved back from Lost to an open column', () => {
    const moved = applyMove(board(), 7, 'negotiation', null, 75)
    expect(boardTotals(moved)).toEqual({ count: 6, value_usd: 655_000, expected_revenue_usd: 246_250 })
  })
})

describe('applyMove', () => {
  it('puts the card above the chosen card in another column, at the new stage', () => {
    const moved = applyMove(board(), 2, 'proposal', 5, 50)
    expect(ids(moved, 'new')).toEqual([1])
    expect(ids(moved, 'proposal')).toEqual([4, 2, 5])
    expect(moved.proposal[1]).toMatchObject({ stage: 'proposal', probability_pct: 50 })
  })

  it('puts the card at the bottom when there is no card below it', () => {
    expect(ids(applyMove(board(), 1, 'proposal', null, 50), 'proposal')).toEqual([4, 5, 1])
    expect(ids(applyMove(board(), 1, 'negotiation', null, 75), 'negotiation')).toEqual([1])
  })

  it('reorders within a column and keeps the probability', () => {
    const moved = applyMove(board(), 2, 'new', 1, 10)
    expect(ids(moved, 'new')).toEqual([2, 1])
    expect(moved.new[0].probability_pct).toBe(15)
  })

  it('clears late on a card moved to Won or Lost', () => {
    const moved = applyMove(board(), 4, 'lost', null, 0)
    expect(moved.lost[1]).toMatchObject({ id: 4, stage: 'lost', probability_pct: 0, is_late: false })
  })

  it('leaves the board as it was for an unknown card', () => {
    const columns = board()
    expect(applyMove(columns, 99, 'new', null, 10)).toBe(columns)
  })
})

describe('dropDestination', () => {
  const columns = board()

  it('goes above a card when dropped on its top half', () => {
    expect(dropDestination(columns, 1, { stage: 'proposal', overDealId: 5, edge: 'top' })).toEqual({
      stage: 'proposal',
      beforeId: 5,
    })
  })

  it('goes above the next card when dropped on the bottom half', () => {
    expect(dropDestination(columns, 1, { stage: 'proposal', overDealId: 4, edge: 'bottom' })).toEqual({
      stage: 'proposal',
      beforeId: 5,
    })
    expect(dropDestination(columns, 1, { stage: 'proposal', overDealId: 5, edge: 'bottom' })).toEqual({
      stage: 'proposal',
      beforeId: null,
    })
  })

  it('goes to the bottom when dropped on a column outside any card', () => {
    expect(dropDestination(columns, 1, { stage: 'negotiation', overDealId: null, edge: null })).toEqual({
      stage: 'negotiation',
      beforeId: null,
    })
  })

  it('moves nothing when the card lands where it already is', () => {
    expect(dropDestination(columns, 1, { stage: 'new', overDealId: 1, edge: 'top' })).toBeNull()
    expect(dropDestination(columns, 1, { stage: 'new', overDealId: 2, edge: 'top' })).toBeNull()
    expect(dropDestination(columns, 2, { stage: 'new', overDealId: null, edge: null })).toBeNull()
  })

  it('moves a card up within its own column', () => {
    expect(dropDestination(columns, 5, { stage: 'proposal', overDealId: 4, edge: 'top' })).toEqual({
      stage: 'proposal',
      beforeId: 4,
    })
  })
})

describe('columnDropBefore', () => {
  // Three cards 100 px tall with 8 px gaps; the column's cards start at 200 px.
  const drawn = [
    { id: 7, top: 202, bottom: 302 },
    { id: 8, top: 310, bottom: 410 },
    { id: 9, top: 418, bottom: 518 },
  ]

  it('lands in the gap the pointer is in', () => {
    expect(columnDropBefore(306, 200, drawn, 7)).toBe(8)
    expect(columnDropBefore(414, 200, drawn, 7)).toBe(9)
  })

  it('lands by the nearer half of a card when the pointer is beside it, in the padding', () => {
    expect(columnDropBefore(330, 200, drawn, 7)).toBe(8)
    expect(columnDropBefore(390, 200, drawn, 7)).toBe(9)
  })

  it('lands at the top over the header or the padding above the first card', () => {
    expect(columnDropBefore(120, 200, drawn, 7)).toBe(7)
    expect(columnDropBefore(201, 200, drawn, 7)).toBe(7)
  })

  it('uses the first card in the column, even when it is scrolled out of view', () => {
    expect(columnDropBefore(120, 200, drawn, 3)).toBe(3)
  })

  it('lands at the bottom below the last card, and in an empty column', () => {
    expect(columnDropBefore(600, 200, drawn, 7)).toBeNull()
    expect(columnDropBefore(300, 200, [], null)).toBeNull()
    expect(columnDropBefore(120, 200, [], null)).toBeNull()
  })

  it('reads the cards in screen order, whatever order they are drawn in', () => {
    expect(columnDropBefore(306, 200, [...drawn].reverse(), 7)).toBe(8)
  })
})
