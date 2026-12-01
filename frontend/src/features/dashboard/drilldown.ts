// The Deals table address for each dashboard click (SCR-27, Decision 12). The filters are written in
// the order the Deals table writes them, so the address matches what the table itself would show.
import { OPEN_STAGES } from '@/lib/stages'
import type { MonthFigures, StageId } from '@/lib/types'

/** The dashboard's "past 12 months": the first day of the month 11 months ago to the end of this month. */
export type Window = { start: string; end: string }

type Filters = {
  stage?: StageId[]
  close_from?: string
  close_to?: string
  reached?: StageId
  stopped_at?: StageId
}

function dealsAddress({ stage = [], close_from, close_to, reached, stopped_at }: Filters): string {
  const params = new URLSearchParams()
  for (const s of stage) params.append('stage', s)
  if (close_from) params.set('close_from', close_from)
  if (close_to) params.set('close_to', close_to)
  if (reached) params.set('reached', reached)
  if (stopped_at) params.set('stopped_at', stopped_at)
  return `/deals?${params}`
}

export const drilldown = {
  /** Won deals closed in the past 12 months. */
  revenueWon: (window: Window) => dealsAddress({ stage: ['won'], close_from: window.start, close_to: window.end }),
  /** Open deals: New, Qualified, Proposal and Negotiation. Used by Open pipeline and Expected revenue. */
  openDeals: () => dealsAddress({ stage: OPEN_STAGES }),
  /** Won and Lost deals closed in the past 12 months. */
  winRate: (window: Window) =>
    dealsAddress({ stage: ['won', 'lost'], close_from: window.start, close_to: window.end }),
  /** Won or Lost deals closed in one month. */
  month: (month: Pick<MonthFigures, 'start' | 'end'>, stage: 'won' | 'lost') =>
    dealsAddress({ stage: [stage], close_from: month.start, close_to: month.end }),
  /** One open stage's deals. */
  stage: (stage: StageId) => dealsAddress({ stage: [stage] }),
  /** Deals that reached a stage, among deals open now or closed in the past 12 months. */
  reached: (stage: StageId) => dealsAddress({ reached: stage }),
  /** Deals that reached a stage, went no further and are still open. */
  openHere: (stage: StageId) => dealsAddress({ stage: OPEN_STAGES, stopped_at: stage }),
  /** Deals that reached a stage, went no further and were lost in the past 12 months. */
  lostHere: (stage: StageId) => dealsAddress({ stage: ['lost'], stopped_at: stage }),
}
