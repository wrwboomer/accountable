import { nextTableState, readTableState, sortChange, writeTableState } from './tableState'

const config = { defaultSort: 'name', filterKeys: ['stage', 'close_from', 'close_to', 'reached'] }

test('search, sort, page and filters survive a round trip through the address', () => {
  const state = {
    q: 'fleet',
    sort: 'value_usd',
    dir: 'desc' as const,
    page: 3,
    filters: { stage: ['won', 'lost'], close_from: ['2026-10-01'], close_to: ['2026-10-31'] },
  }
  const params = writeTableState(state, config)
  expect(params.toString()).toBe(
    'q=fleet&stage=won&stage=lost&close_from=2026-10-01&close_to=2026-10-31&sort=value_usd&dir=desc&page=3',
  )
  expect(readTableState(new URLSearchParams(params.toString()), config)).toEqual(state)
})

test('a plain table has a plain address', () => {
  const plain = readTableState(new URLSearchParams(''), config)
  expect(plain).toEqual({ q: '', sort: 'name', dir: 'asc', page: 1, filters: {} })
  expect(writeTableState(plain, config).toString()).toBe('')
})

test('bad values fall back to the defaults', () => {
  const state = readTableState(new URLSearchParams('page=-2&dir=up&stage='), config)
  expect(state).toMatchObject({ page: 1, dir: 'asc', filters: {} })
})

test('a new search, sort or filter goes back to page 1', () => {
  const state = readTableState(new URLSearchParams('page=4'), config)
  expect(nextTableState(state, { q: 'x' }).page).toBe(1)
  expect(nextTableState(state, { filters: { stage: ['won'] } }).page).toBe(1)
  expect(nextTableState(state, { page: 5 }).page).toBe(5)
})

test('clicking a heading sorts by it, and clicking again reverses', () => {
  const state = readTableState(new URLSearchParams(''), config)
  expect(sortChange(state, 'name')).toEqual({ dir: 'desc' })
  expect(sortChange(state, 'value_usd')).toEqual({ sort: 'value_usd', dir: 'asc' })
})
