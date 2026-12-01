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

/** What the form fills in when the stage changes to `toStage`. `current` is the stage and close date
 * the form shows before the change. Between two open stages the close date doesn't change (BR-2),
 * so a date the user has just chosen stays. */
export function fillForStage(
  saved: SavedDeal | null,
  toStage: StageId,
  today: string,
  usualProbability: (stage: StageId) => number,
  current?: { stage: StageId; close_date: string },
): { probability_pct: number; close_date: string } {
  const filled = automaticValues(saved, toStage, today, usualProbability)
  if (current && isOpen(current.stage) && isOpen(toStage)) {
    return { ...filled, close_date: current.close_date }
  }
  return filled
}

function automaticValues(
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
