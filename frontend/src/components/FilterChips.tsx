import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { dateRange, dateShort } from '@/lib/format'

export type DealFilters = {
  stage?: string[]
  close_from?: string[]
  close_to?: string[]
  reached?: string[]
  stopped_at?: string[]
}

export type Chip = { key: keyof DealFilters; label: string }

/** The wording of each active Deals filter, such as "Stage: Won", "Close date: Oct 1 to Oct 31,
 * 2026", "Reached Proposal, past 12 months" or "Stopped at Proposal, past 12 months". */
export function filterChips(filters: DealFilters, stageLabel: (id: string) => string): Chip[] {
  const chips: Chip[] = []
  if (filters.stage?.length) {
    chips.push({ key: 'stage', label: `Stage: ${filters.stage.map(stageLabel).join(', ')}` })
  }
  const from = filters.close_from?.[0]
  const to = filters.close_to?.[0]
  if (from && to) chips.push({ key: 'close_from', label: `Close date: ${dateRange(from, to)}` })
  else if (from) chips.push({ key: 'close_from', label: `Close date: from ${dateShort(from)}` })
  else if (to) chips.push({ key: 'close_to', label: `Close date: to ${dateShort(to)}` })
  if (filters.reached?.[0]) {
    chips.push({ key: 'reached', label: `Reached ${stageLabel(filters.reached[0])}, past 12 months` })
  }
  if (filters.stopped_at?.[0]) {
    chips.push({ key: 'stopped_at', label: `Stopped at ${stageLabel(filters.stopped_at[0])}, past 12 months` })
  }
  return chips
}

type Props = {
  filters: DealFilters
  stageLabel: (id: string) => string
  onRemove: (keys: (keyof DealFilters)[]) => void
  onClear: () => void
}

/** Active filters as chips above the table, each with a button to remove it. */
export function FilterChips({ filters, stageLabel, onRemove, onClear }: Props) {
  const chips = filterChips(filters, stageLabel)
  if (!chips.length) return null
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-divider px-5 py-3">
      {chips.map((chip) => (
        <span
          key={chip.key}
          className="inline-flex items-center gap-1 rounded-full bg-cerulean/10 py-1 pr-1 pl-3 text-[12.5px] font-medium text-midnight"
        >
          {chip.label}
          <button
            type="button"
            aria-label={`Remove filter ${chip.label}`}
            onClick={() =>
              onRemove(chip.key === 'close_from' || chip.key === 'close_to' ? ['close_from', 'close_to'] : [chip.key])
            }
            className="grid size-5 place-items-center rounded-full text-muted hover:bg-midnight/10 hover:text-midnight"
          >
            <X size={13} />
          </button>
        </span>
      ))}
      <Button variant="ghost" size="sm" onClick={onClear}>
        Clear filters
      </Button>
    </div>
  )
}
