import { autoScrollForElements } from '@atlaskit/pragmatic-drag-and-drop-auto-scroll/element'
import { useEffect, useRef } from 'react'
import { useStageInfo } from '@/lib/queries'
import type { StageId } from '@/lib/types'
import { Column } from './Column'
import { type Columns, columnTotals } from './pipelineTotals'
import { isCardData, useBoardDragDrop } from './useBoardDragDrop'

type Props = {
  columns: Columns
  onMove: (dealId: number, stage: StageId, beforeId: number | null) => void
  onAdd: (stage: StageId) => void
}

/** Six columns side by side, filling the width. The board scrolls sideways near its edges. */
export function Board({ columns, onMove, onAdd }: Props) {
  const boardRef = useRef<HTMLDivElement>(null)
  const { stages } = useStageInfo()
  useBoardDragDrop(columns, onMove)

  useEffect(() => {
    const element = boardRef.current
    if (!element) return
    return autoScrollForElements({ element, canScroll: ({ source }) => isCardData(source.data) })
  }, [])

  const totals = Object.fromEntries(
    stages.map((s) => [s.id, columnTotals(s.id, columns[s.id] ?? [])]),
  ) as Record<StageId, ReturnType<typeof columnTotals>>
  const largest = Math.max(0, ...Object.values(totals).map((t) => t.value_usd))

  return (
    <div
      ref={boardRef}
      className="grid min-h-0 flex-1 grid-cols-[repeat(6,minmax(0,1fr))] gap-3 overflow-x-auto"
    >
      {stages.map((stage) => (
        <Column
          key={stage.id}
          stage={stage.id}
          label={stage.label}
          cards={columns[stage.id] ?? []}
          totals={totals[stage.id]}
          largestValue={largest}
          onAdd={onAdd}
        />
      ))}
    </div>
  )
}
