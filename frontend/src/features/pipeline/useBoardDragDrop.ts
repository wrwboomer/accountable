// Pragmatic drag and drop for the board: turns a drop into a move. Cards and columns register
// themselves as drop targets; this hook watches every drag and works out where the card landed.
import { monitorForElements } from '@atlaskit/pragmatic-drag-and-drop/adapter/element-adapter'
import { extractClosestEdge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge/extract-closest-edge'
import { useEffect, useRef } from 'react'
import type { StageId } from '@/lib/types'
import { type Columns, dropDestination } from './pipelineTotals'

export type CardDragData = { type: 'card'; dealId: number; stage: StageId }
/** A drop on a column outside any card: `beforeId` is the card it lands above, or null for the
 * bottom (see `columnDropBefore`). */
export type ColumnDropData = { type: 'column'; stage: StageId; beforeId: number | null }

export function isCardData(data: Record<string | symbol, unknown>): data is CardDragData {
  return data.type === 'card'
}

export function useBoardDragDrop(
  columns: Columns,
  onMove: (dealId: number, stage: StageId, beforeId: number | null) => void,
) {
  // The monitor stays registered for the board's lifetime and reads the latest cards and handler.
  const latest = useRef({ columns, onMove })
  useEffect(() => {
    latest.current = { columns, onMove }
  })

  useEffect(
    () =>
      monitorForElements({
        canMonitor: ({ source }) => isCardData(source.data),
        onDrop: ({ source, location }) => {
          const target = location.current.dropTargets[0]
          if (!target || !isCardData(source.data)) return
          const { columns: current, onMove: move } = latest.current
          const data = target.data
          const column = data as ColumnDropData
          const over = isCardData(data)
            ? { stage: data.stage, overDealId: data.dealId, edge: extractClosestEdge(data) }
            : column.type === 'column'
              ? { stage: column.stage, overDealId: column.beforeId, edge: 'top' as const }
              : null
          if (!over) return
          const edge = over.edge === 'top' || over.edge === 'bottom' ? over.edge : null
          const destination = dropDestination(current, source.data.dealId, { ...over, edge })
          if (destination) move(source.data.dealId, destination.stage, destination.beforeId)
        },
      }),
    [],
  )
}
