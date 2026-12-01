// What the deal form fills in when the stage changes (Decision 9). It matches the backend's stage
// rules, so what the form shows is what gets saved. The user can change the values before saving.
import { addDaysISO } from '@/lib/format'
import { isOpen } from '@/lib/stages'
import type { StageId } from '@/lib/types'

/** A new open deal is expected to close 30 days out (spec BR-3). */
export const NEW_DEAL_DAYS_TO_CLOSE = 30

export type SavedDeal = {
  stage: StageId
  probability_pct: number
  close_date: string
  saved_expected_close_date: string | null
}

export function fillForStage(
  saved: SavedDeal | null,
  toStage: StageId,
  today: string,
  usualProbability: (stage: StageId) => number,
): { probability_pct: number; close_date: string } {
  if (saved === null) {
    return {
      probability_pct: usualProbability(toStage),
      close_date: isOpen(toStage) ? addDaysISO(today, NEW_DEAL_DAYS_TO_CLOSE) : today,
    }
  }
  if (toStage === saved.stage) {
    return { probability_pct: saved.probability_pct, close_date: saved.close_date }
  }
  let closeDate = saved.close_date
  if (!isOpen(toStage)) closeDate = today
  else if (!isOpen(saved.stage)) closeDate = saved.saved_expected_close_date ?? saved.close_date
  return { probability_pct: usualProbability(toStage), close_date: closeDate }
}

/** The close date's label: "Expected close date" while open, "Close date" once Won or Lost. */
export function closeDateLabel(stage: StageId): string {
  return isOpen(stage) ? 'Expected close date' : 'Close date'
}
