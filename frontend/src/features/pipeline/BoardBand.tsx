import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { count, usd } from '@/lib/format'
import type { Totals } from './pipelineTotals'

/** The board's figures for the deals still open, on a Midnight band like the dashboard's (SCR-11).
 * They're worked out from the cards on the board, so they change as soon as a card drops. */
export function BoardBand({ totals, onAdd }: { totals: Totals; onAdd: () => void }) {
  const figures = [
    { label: 'Open pipeline', value: usd(totals.value_usd), testId: 'board-value' },
    { label: 'Expected revenue', value: usd(totals.expected_revenue_usd), testId: 'board-expected' },
    { label: 'Open deals', value: count(totals.count), testId: 'board-count' },
  ]
  return (
    <section
      aria-label="Open deals"
      className="mb-5 flex shrink-0 items-center gap-10 rounded-band bg-midnight py-3.5 pr-4 pl-6"
    >
      <dl className="flex gap-10">
        {figures.map((figure) => (
          <div key={figure.label}>
            <dt className="text-[12px] leading-4 text-mist-muted">{figure.label}</dt>
            <dd
              data-testid={figure.testId}
              className="font-mono text-[20px] leading-7 font-medium tracking-[-0.02em] text-white"
            >
              {figure.value}
            </dd>
          </div>
        ))}
      </dl>
      <Button className="ml-auto" onClick={onAdd}>
        <Plus size={16} /> Add deal
      </Button>
    </section>
  )
}
