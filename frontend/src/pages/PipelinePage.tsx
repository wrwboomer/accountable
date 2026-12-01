import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { PageLoading } from '@/components/layout/Loading'
import { Board } from '@/features/pipeline/Board'
import { applyMove, type Columns } from '@/features/pipeline/pipelineTotals'
import { api, ApiError } from '@/lib/api'
import { keys, usePipeline, useStageInfo } from '@/lib/queries'
import type { Board as BoardData, DealWriteResult, StageId } from '@/lib/types'

function toColumns(board: BoardData): Columns {
  return Object.fromEntries(board.columns.map((c) => [c.stage, c.cards])) as Columns
}

function toBoard(columns: Columns, stages: StageId[]): BoardData {
  return { columns: stages.map((stage) => ({ stage, cards: columns[stage] ?? [] })) }
}

export function PipelinePage() {
  const board = usePipeline()
  const info = useStageInfo()
  const queryClient = useQueryClient()
  const [columns, setColumns] = useState<Columns | null>(null)
  const columnsRef = useRef<Columns | null>(null)

  useEffect(() => {
    if (board.data) setColumns(toColumns(board.data))
  }, [board.data])
  useEffect(() => {
    columnsRef.current = columns
  }, [columns])

  const move = useCallback(
    async (dealId: number, stage: StageId, beforeId: number | null) => {
      const before = columnsRef.current
      if (!before) return
      const moved = applyMove(before, dealId, stage, beforeId, info.usualProbability(stage))
      setColumns(moved)
      try {
        const deal = await api.post<DealWriteResult>(`/api/deals/${dealId}/move`, {
          stage,
          before_deal_id: beforeId,
        })
        setColumns((current) => {
          if (!current) return current
          const updated = {
            ...current,
            [stage]: current[stage].map((card) =>
              card.id === dealId
                ? {
                    ...card,
                    probability_pct: deal.probability_pct,
                    close_date: deal.close_date,
                    is_late: deal.is_late,
                  }
                : card,
            ),
          }
          queryClient.setQueryData(keys.pipeline, toBoard(updated, info.stages.map((s) => s.id)))
          return updated
        })
        queryClient.invalidateQueries({
          predicate: (query) => !['meta', 'pipeline'].includes(String(query.queryKey[0])),
        })
        if (stage === 'won' && before[stage].every((card) => card.id !== dealId)) {
          const customer = deal.became_customer ? ` ${deal.became_customer.name} is now a customer.` : ''
          toast.success(`${deal.name} moved to Won.${customer}`)
        }
      } catch (error) {
        setColumns(before)
        toast.error(error instanceof ApiError ? error.message : "Couldn't move the deal.")
      }
    },
    [info, queryClient],
  )

  if (!columns || !info.ready) return <PageLoading />
  return (
    <div className="flex h-full flex-col">
      <h1 className="mb-4 text-[28px] font-semibold">Pipeline</h1>
      <Board columns={columns} onMove={move} onAdd={() => {}} />
    </div>
  )
}
