import { useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { EmptyState } from '@/components/EmptyState'
import { DealForm } from '@/components/forms/DealForm'
import { OrganizationForm } from '@/components/forms/OrganizationForm'
import { PageLoading } from '@/components/layout/Loading'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Board } from '@/features/pipeline/Board'
import { BoardBand } from '@/features/pipeline/BoardBand'
import { applyMove, boardTotals, type Columns } from '@/features/pipeline/pipelineTotals'
import { api, ApiError } from '@/lib/api'
import { keys, useOrganizations, usePipeline, useStageInfo } from '@/lib/queries'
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
  const orgs = useOrganizations({ page_size: 1 })
  const queryClient = useQueryClient()
  const [columns, setColumns] = useState<Columns | null>(null)
  const columnsRef = useRef<Columns | null>(null)
  const [adding, setAdding] = useState<StageId | null>(null)
  const [addingOrg, setAddingOrg] = useState(false)

  const [loaded, setLoaded] = useState<BoardData | null>(null)
  // Follow the board each time it loads. Between loads, moves change the columns on screen.
  if (board.data && board.data !== loaded) {
    setLoaded(board.data)
    setColumns(toColumns(board.data))
  }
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
          queryClient.setQueryData(
            keys.pipeline,
            toBoard(
              updated,
              info.stages.map((s) => s.id),
            ),
          )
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

  if (!columns || !info.ready || !orgs.data) return <PageLoading />

  const header = <PageHeader title="Pipeline" subtitle="Drag a card to change its stage or its place in a column." />
  if (orgs.data.total === 0) {
    return (
      <div className="mx-auto max-w-[1440px]">
        {header}
        <div className="rounded-panel bg-panel">
          <EmptyState
            headline="No deals yet"
            line="Deals belong to an organization. Add an organization first."
            action={
              <Button onClick={() => setAddingOrg(true)}>
                <Plus size={16} /> Add organization
              </Button>
            }
          />
        </div>
        <OrganizationForm open={addingOrg} onOpenChange={setAddingOrg} />
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      {header}
      <BoardBand totals={boardTotals(columns)} onAdd={() => setAdding('new')} />
      <Board columns={columns} onMove={move} onAdd={setAdding} />
      <DealForm
        open={adding !== null}
        onOpenChange={(open) => !open && setAdding(null)}
        initial={{ stage: adding ?? 'new' }}
      />
    </div>
  )
}
