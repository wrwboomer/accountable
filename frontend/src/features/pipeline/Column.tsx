import { dropTargetForElements } from '@atlaskit/pragmatic-drag-and-drop/adapter/element-adapter'
import { combine } from '@atlaskit/pragmatic-drag-and-drop/utils/combine'
import { autoScrollForElements } from '@atlaskit/pragmatic-drag-and-drop-auto-scroll/element'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { usd } from '@/lib/format'
import { isOpen, STAGE_COLORS } from '@/lib/stages'
import type { Card, StageId } from '@/lib/types'
import { DealCard } from './DealCard'
import type { Totals } from './pipelineTotals'
import { type ColumnDropData, isCardData } from './useBoardDragDrop'

const CARD_ESTIMATE_PX = 112
const CARD_GAP_PX = 8

type Props = {
  stage: StageId
  label: string
  cards: Card[]
  totals: Totals
  largestValue: number
  onAdd: (stage: StageId) => void
}

/** One stage's column. It draws only the cards in view, so a thousand cards stay quick (SCR-18). */
export function Column({ stage, label, cards, totals, largestValue, onAdd }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [over, setOver] = useState(false)

  const virtualizer = useVirtualizer({
    count: cards.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => CARD_ESTIMATE_PX,
    getItemKey: (index) => cards[index].id,
    gap: CARD_GAP_PX,
    overscan: 6,
    paddingStart: 2,
    paddingEnd: 12,
  })

  useEffect(() => {
    const element = scrollRef.current
    if (!element) return
    const data: ColumnDropData = { type: 'column', stage }
    return combine(
      dropTargetForElements({
        element,
        canDrop: ({ source }) => isCardData(source.data),
        getData: () => data,
        onDragEnter: () => setOver(true),
        onDragLeave: () => setOver(false),
        onDrop: () => setOver(false),
      }),
      autoScrollForElements({ element, canScroll: ({ source }) => isCardData(source.data) }),
    )
  }, [stage])

  const share = largestValue > 0 ? totals.value_usd / largestValue : 0
  const swatch = STAGE_COLORS[stage]
  return (
    <section
      aria-label={label}
      data-stage={stage}
      className="flex min-h-0 min-w-0 flex-col rounded-panel bg-panel"
    >
      <header className="px-4 pt-4 pb-3">
        <div className="flex items-center gap-2">
          <span aria-hidden className="size-2.5 rounded-[3px]" style={{ background: swatch.fill }} />
          <h2 className="text-[15px] font-semibold">{label}</h2>
          <span className="font-mono text-[12.5px] text-muted" data-testid="column-count">
            {cards.length}
          </span>
          <button
            type="button"
            onClick={() => onAdd(stage)}
            aria-label={`Add deal in ${label}`}
            title={`Add deal in ${label}`}
            className="ml-auto grid size-7 place-items-center rounded-control bg-page text-muted hover:bg-divider hover:text-midnight"
          >
            <Plus size={16} />
          </button>
        </div>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-grid">
          <div
            className="h-full rounded-full"
            style={{ width: `${Math.max(share * 100, totals.value_usd > 0 ? 2 : 0)}%`, background: swatch.fill }}
          />
        </div>
        <dl className="mt-2.5 flex justify-between gap-2 text-[12px] whitespace-nowrap">
          <div>
            <dt className="text-muted">Value</dt>
            <dd className="font-mono text-[13px] font-medium" data-testid="column-value">
              {usd(totals.value_usd)}
            </dd>
          </div>
          <div className="text-right">
            {/* "Expected", as in the mockup, so the label fits a column when the window is 1,280 pixels wide. */}
            <dt className="text-muted" title="Expected revenue">
              Expected<span className="sr-only"> revenue</span>
            </dt>
            <dd className="font-mono text-[13px] font-medium" data-testid="column-expected">
              {usd(totals.expected_revenue_usd)}
            </dd>
          </div>
        </dl>
        {!isOpen(stage) && <p className="mt-2 text-[12px] text-muted">Closed in the past 90 days</p>}
      </header>
      <div
        ref={scrollRef}
        data-testid={`column-${stage}`}
        className={`column-scroll min-h-0 flex-1 overflow-y-auto rounded-b-panel px-2.5 transition-colors duration-150 ${over ? 'bg-cerulean/5' : ''}`}
      >
        {cards.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-muted">No deals</p>
        ) : (
          <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
            {virtualizer.getVirtualItems().map((item) => (
              <div
                key={item.key}
                data-index={item.index}
                ref={virtualizer.measureElement}
                className="absolute top-0 left-0 w-full"
                style={{ transform: `translateY(${item.start}px)` }}
              >
                <DealCard card={cards[item.index]} />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
