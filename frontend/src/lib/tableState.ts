// A table's search, sort, page and filters live in the address, so a refresh or the Back button
// keeps them, and a link from the dashboard opens the Deals table already filtered.
import { useCallback } from 'react'
import { useSearchParams } from 'react-router'

export type TableState = {
  q: string
  sort: string
  dir: 'asc' | 'desc'
  page: number
  filters: Record<string, string[]>
}

export type TableConfig = { defaultSort: string; filterKeys: string[] }

export function readTableState(params: URLSearchParams, config: TableConfig): TableState {
  const page = Number(params.get('page'))
  const filters: Record<string, string[]> = {}
  for (const key of config.filterKeys) {
    const values = params.getAll(key).filter(Boolean)
    if (values.length) filters[key] = values
  }
  return {
    q: params.get('q') ?? '',
    sort: params.get('sort') || config.defaultSort,
    dir: params.get('dir') === 'desc' ? 'desc' : 'asc',
    page: Number.isInteger(page) && page > 1 ? page : 1,
    filters,
  }
}

/** Writes only what differs from the defaults, so a plain table has a plain address. */
export function writeTableState(state: TableState, config: TableConfig): URLSearchParams {
  const params = new URLSearchParams()
  if (state.q) params.set('q', state.q)
  for (const key of config.filterKeys) {
    for (const value of state.filters[key] ?? []) params.append(key, value)
  }
  if (state.sort !== config.defaultSort) params.set('sort', state.sort)
  if (state.dir === 'desc') params.set('dir', 'desc')
  if (state.page > 1) params.set('page', String(state.page))
  return params
}

/** The next state after a change. A new search, sort or filter goes back to page 1. */
export function nextTableState(state: TableState, change: Partial<TableState>): TableState {
  const backToFirstPage = 'q' in change || 'sort' in change || 'dir' in change || 'filters' in change
  return { ...state, ...change, page: change.page ?? (backToFirstPage ? 1 : state.page) }
}

/** Clicking a column heading sorts by it; clicking again reverses. */
export function sortChange(state: TableState, column: string): Partial<TableState> {
  if (state.sort === column) return { dir: state.dir === 'asc' ? 'desc' : 'asc' }
  return { sort: column, dir: 'asc' }
}

/** Changes part of a table's state, in the address. */
export type UpdateTable = (change: Partial<TableState>, options?: { replace?: boolean }) => void

export function useTableState(config: TableConfig) {
  const [params, setParams] = useSearchParams()
  const state = readTableState(params, config)
  const update = useCallback(
    (change: Partial<TableState>, options: { replace?: boolean } = {}) => {
      setParams((current) => writeTableState(nextTableState(readTableState(current, config), change), config), {
        replace: options.replace,
      })
    },
    // The config is a constant for each table, so it never changes.
    [setParams, config],
  )
  return [state, update] as const
}
