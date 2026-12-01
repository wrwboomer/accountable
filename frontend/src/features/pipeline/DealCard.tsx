import {
  draggable,
  dropTargetForElements,
} from '@atlaskit/pragmatic-drag-and-drop/adapter/element-adapter'
import { combine } from '@atlaskit/pragmatic-drag-and-drop/utils/combine'
import { attachClosestEdge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge/attach-closest-edge'
import { extractClosestEdge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge/extract-closest-edge'
import { memo, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { LateChip } from '@/components/chips'
import { dateShort, pct, usd } from '@/lib/format'
import { isOpen } from '@/lib/stages'
import type { Card } from '@/lib/types'
import { type CardDragData, isCardData } from './useBoardDragDrop'

/** A pipeline card. The whole card is the drag handle; a click without dragging opens the deal. */
export const DealCard = memo(function DealCard({ card }: { card: Card }) {
  const ref = useRef<HTMLAnchorElement>(null)
  const [dragging, setDragging] = useState(false)
  const [edge, setEdge] = useState<'top' | 'bottom' | null>(null)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    const data: CardDragData = { type: 'card', dealId: card.id, stage: card.stage }
    return combine(
      draggable({
        element,
        getInitialData: () => data,
        onDragStart: () => setDragging(true),
        onDrop: () => setDragging(false),
      }),
      dropTargetForElements({
        element,
        canDrop: ({ source }) => isCardData(source.data),
        getData: ({ input }) =>
          attachClosestEdge(data, { element, input, allowedEdges: ['top', 'bottom'] }),
        onDrag: ({ self, source }) => {
          const closest = extractClosestEdge(self.data)
          const same = isCardData(source.data) && source.data.dealId === card.id
          setEdge(same || (closest !== 'top' && closest !== 'bottom') ? null : closest)
        },
        onDragLeave: () => setEdge(null),
        onDrop: () => setEdge(null),
      }),
    )
  }, [card.id, card.stage])

  const closed = !isOpen(card.stage)
  return (
    <div className="relative">
      {edge && (
        <div
          aria-hidden
          className={`absolute right-0 left-0 z-10 h-0.5 rounded-full bg-cerulean ${edge === 'top' ? '-top-[5px]' : '-bottom-[5px]'}`}
        />
      )}
      <Link
        ref={ref}
        to={`/deals/${card.id}`}
        data-deal-id={card.id}
        className={`block rounded-card bg-card px-3 py-2.5 transition-[background-color,box-shadow] duration-150 hover:bg-panel hover:shadow-card-hover hover:ring-1 hover:ring-cerulean ${dragging ? 'opacity-40' : ''}`}
      >
        <div className="line-clamp-2 text-[13.5px] leading-snug font-semibold text-midnight">
          {card.name}
        </div>
        <div className="mt-0.5 truncate text-[12.5px] text-muted">{card.organization_name}</div>
        <div className="mt-2 flex items-center gap-2">
          <span className="font-mono text-[13px] font-medium text-midnight">{usd(card.value_usd)}</span>
          <span className="font-mono text-[12px] text-muted">{pct(card.probability_pct)}</span>
          {card.is_late && <LateChip className="ml-auto" />}
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-2 text-[12px]">
          <span className={`truncate ${card.contact_name ? 'text-muted' : 'text-mist-muted'}`}>
            {card.contact_name ?? 'No main contact'}
          </span>
          <span
            title={closed ? 'Closed' : 'Expected close'}
            className={`tabular shrink-0 ${card.is_late ? 'font-medium text-raspberry-strong' : 'text-muted'}`}
          >
            {dateShort(card.close_date)}
          </span>
        </div>
      </Link>
    </div>
  )
})
