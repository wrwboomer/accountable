import { closeDateLabel, fillForStage, type SavedDeal } from './dealFormRules'

const TODAY = '2026-11-30'
const usual = (stage: string) =>
  ({ new: 10, qualified: 25, proposal: 50, negotiation: 75, won: 100, lost: 0 })[stage] ?? 0

const open: SavedDeal = {
  stage: 'proposal',
  probability_pct: 40,
  close_date: '2026-12-20',
  saved_expected_close_date: null,
}
const won: SavedDeal = {
  stage: 'won',
  probability_pct: 100,
  close_date: '2026-10-05',
  saved_expected_close_date: '2027-01-15',
}

test('a new deal: the usual probability, and 30 days out or today', () => {
  expect(fillForStage(null, 'new', TODAY, usual)).toEqual({ probability_pct: 10, close_date: '2026-12-30' })
  expect(fillForStage(null, 'won', TODAY, usual)).toEqual({ probability_pct: 100, close_date: TODAY })
  expect(fillForStage(null, 'lost', TODAY, usual)).toEqual({ probability_pct: 0, close_date: TODAY })
})

test('matches the backend rules for each kind of change', () => {
  expect(fillForStage(open, 'negotiation', TODAY, usual)).toEqual({ probability_pct: 75, close_date: '2026-12-20' })
  expect(fillForStage(open, 'won', TODAY, usual)).toEqual({ probability_pct: 100, close_date: TODAY })
  expect(fillForStage(open, 'lost', TODAY, usual)).toEqual({ probability_pct: 0, close_date: TODAY })
  expect(fillForStage(won, 'lost', TODAY, usual)).toEqual({ probability_pct: 0, close_date: TODAY })
  expect(fillForStage(won, 'negotiation', TODAY, usual)).toEqual({ probability_pct: 75, close_date: '2027-01-15' })
  expect(fillForStage({ ...won, saved_expected_close_date: null }, 'proposal', TODAY, usual)).toEqual({
    probability_pct: 50,
    close_date: '2026-10-05',
  })
})

test('between two open stages, the close date in the form stays as the user set it', () => {
  const chosen = { stage: 'proposal' as const, close_date: '2027-01-15' }
  expect(fillForStage(open, 'negotiation', TODAY, usual, chosen)).toEqual({
    probability_pct: 75,
    close_date: '2027-01-15',
  })
  expect(fillForStage(open, 'proposal', TODAY, usual, { stage: 'negotiation', close_date: '2027-01-15' })).toEqual({
    probability_pct: 40,
    close_date: '2027-01-15',
  })
  expect(fillForStage(null, 'qualified', TODAY, usual, { stage: 'new', close_date: '2027-02-01' })).toEqual({
    probability_pct: 25,
    close_date: '2027-02-01',
  })
})

test('moving into or out of Won and Lost still fills in the close date', () => {
  expect(fillForStage(open, 'won', TODAY, usual, { stage: 'proposal', close_date: '2027-01-15' })).toEqual({
    probability_pct: 100,
    close_date: TODAY,
  })
  expect(fillForStage(won, 'negotiation', TODAY, usual, { stage: 'won', close_date: '2026-10-05' })).toEqual({
    probability_pct: 75,
    close_date: '2027-01-15',
  })
  expect(fillForStage(null, 'new', TODAY, usual, { stage: 'won', close_date: TODAY })).toEqual({
    probability_pct: 10,
    close_date: '2026-12-30',
  })
})

test('going back to the saved stage restores the saved values', () => {
  expect(fillForStage(open, 'proposal', TODAY, usual)).toEqual({ probability_pct: 40, close_date: '2026-12-20' })
})

test('the close date label', () => {
  expect(closeDateLabel('negotiation')).toBe('Expected close date')
  expect(closeDateLabel('won')).toBe('Close date')
})
