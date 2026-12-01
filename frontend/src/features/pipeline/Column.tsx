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
import { columnDropBefore, type Totals } from './pipelineTotals'
import { type ColumnDropData, isCardData } from './useBoardDragDrop'

const CARD_ESTIMATE_PX = 112
const CARD_GAP_PX = 8
// The drop line is 2 px tall and sits in the middle of the gap between cards, where DealCard
// draws its own line, so the line doesn't jump when the pointer moves off a card into a gap.
const LINE_HEIGHT_PX = 2
const LINE_ABOVE_CARD_PX = CARD_GAP_PX / 2 + LINE_HEIGHT_PX / 2
const LINE_BELOW_CARD_PX = CARD_GAP_PX / 2 - LINE_HEIGHT_PX / 2

/** The cards drawn in a column, in screen coordinates. */
function drawnCards(scroll: HTMLElement) {
  return [...scroll.querySelectorAll<HTMLElement>('[data-deal-id]')].map((element) => {
    const rect = element.getBoundingClientRect()
    return { id: Number(element.dataset.dealId), top: rect.top, bottom: rect.bottom }
  })
}

/** Where the drop line goes for a drop outside any card, in the card list's coordinates, or null
 * when the place it marks isn't drawn or the card wouldn't move. */
function dropLineTop(scroll: HTMLElement, list: HTMLElement, beforeId: number | null, draggedId: number) {
  if (beforeId === draggedId) return null
  const listTop = list.getBoundingClientRect().top
  const drawn = drawnCards(scroll)
  if (beforeId !== null) {
    const card = drawn.find((c) => c.id === beforeId)
    return card ? Math.max(0, card.top - listTop - LINE_ABOVE_CARD_PX) : null
  }
  const last = drawn.sort((a, b) => b.bottom - a.bottom)[0]
  return last ? last.bottom - listTop + LINE_BELOW_CARD_PX : null
}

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
  const sectionRef = useRef<HTMLElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const [over, setOver] = useState(false)
  const [lineTop, setLineTop] = useState<number | null>(null)
  // The drop target reads the latest cards, without registering again each time they change.
  const firstCardId = useRef<number | null>(null)
  useEffect(() => {
    firstCardId.current = cards[0]?.id ?? null
  })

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

  // The whole column, header included, takes a drop (SCR-13). A drop outside any card lands by the
  // pointer's height: between the cards around it, at the top over the header, or at the bottom.
  useEffect(() => {
    const element = sectionRef.current
    const scroll = scrollRef.current
    if (!element || !scroll) return
    return combine(
      dropTargetForElements({
        element,
        canDrop: ({ source }) => isCardData(source.data),
        getData: ({ input }): ColumnDropData => ({
          type: 'column',
          stage,
          beforeId: columnDropBefore(
            input.clientY,
            scroll.getBoundingClientRect().top,
            drawnCards(scroll),
            firstCardId.current,
          ),
        }),
        onDragEnter: () => setOver(true),
        onDrag: ({ self, location, source }) => {
          // A card under the pointer draws its own line; the column draws one only between cards.
          const outsideCards = location.current.dropTargets[0]?.element === element
          const list = listRef.current
          setLineTop(
            outsideCards && list && isCardData(source.data)
              ? dropLineTop(scroll, list, (self.data as ColumnDropData).beforeId, source.data.dealId)
              : null,
          )
        },
        onDragLeave: () => {
          setOver(false)
          setLineTop(null)
        },
        onDrop: () => {
          setOver(false)
          setLineTop(null)
        },
      }),
      autoScrollForElements({ element: scroll, canScroll: ({ source }) => isCardData(source.data) }),
    )
  }, [stage])

  const share = largestValue > 0 ? totals.value_usd / largestValue : 0
  const swatch = STAGE_COLORS[stage]
  return (
    <section
      ref={sectionRef}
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
          <div ref={listRef} className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
            {lineTop !== null && (
              <div
                aria-hidden
                data-testid="drop-line"
                className="pointer-events-none absolute right-0 left-0 z-10 h-0.5 rounded-full bg-cerulean"
                style={{ top: lineTop }}
              />
            )}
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
