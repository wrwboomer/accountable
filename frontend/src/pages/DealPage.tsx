import { Check, MessageSquarePlus, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { LateChip, StageChip } from '@/components/chips'
import { DeleteDialog, type DeleteTarget } from '@/components/DeleteDialog'
import { ActivityForm } from '@/components/forms/ActivityForm'
import { DealForm } from '@/components/forms/DealForm'
import { PageLoading } from '@/components/layout/Loading'
import { NotFound } from '@/components/layout/NotFound'
import { Timeline } from '@/components/Timeline'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/lib/api'
import { dateShort, pct, usd } from '@/lib/format'
import { useDeal, useStageInfo } from '@/lib/queries'
import { isOpen, OPEN_STAGES, STAGE_COLORS } from '@/lib/stages'
import type { StageId } from '@/lib/types'
import { Figure, Panel, RecordHeader } from './recordParts'

export function DealPage() {
  const id = Number(useParams().id)
  const deal = useDeal(id)
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [logging, setLogging] = useState(false)
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)

  if (deal.error instanceof ApiError && deal.error.status === 404) {
    return (
      <NotFound
        message="This deal doesn't exist. It may have been deleted."
        backTo="/deals"
        backLabel="Back to Deals"
      />
    )
  }
  if (!deal.data) return <PageLoading />
  const d = deal.data
  const open = isOpen(d.stage)

  return (
    <div className="mx-auto max-w-[1440px]">
      <RecordHeader
        title={d.name}
        chips={
          <>
            <StageChip stage={d.stage} />
            {d.is_late && <LateChip />}
          </>
        }
        subtitle={
          <>
            <Link to={`/organizations/${d.organization.id}`} className="font-medium text-cerulean-text hover:underline">
              {d.organization.name}
            </Link>
            {d.contact ? (
              <Link to={`/contacts/${d.contact.id}`} className="font-medium text-cerulean-text hover:underline">
                {d.contact.name}
              </Link>
            ) : (
              <span className="text-mist-muted">No main contact</span>
            )}
          </>
        }
        actions={
          <>
            <Button onClick={() => setLogging(true)}>
              <MessageSquarePlus size={16} /> Log activity
            </Button>
            <Button variant="secondary" onClick={() => setEditing(true)}>
              <Pencil size={15} /> Edit
            </Button>
            <Button variant="secondary" onClick={() => setDeleting({ kind: 'deal', id: d.id, name: d.name })}>
              <Trash2 size={15} /> Delete
            </Button>
          </>
        }
      />
      <StageTrack stage={d.stage} />
      <div className="mb-6 grid grid-cols-4 gap-6">
        <Figure label="Value" value={usd(d.value_usd)} />
        <Figure label="Probability" value={pct(d.probability_pct)} />
        <Figure label="Expected revenue" value={usd(d.expected_revenue_usd)} />
        <Figure
          label={open ? 'Expected close' : 'Closed'}
          value={
            <span className={`font-sans tabular ${d.is_late ? 'text-raspberry-strong' : ''}`}>
              {dateShort(d.close_date)}
            </span>
          }
        />
      </div>
      <Panel title="Timeline">
        <Timeline scope="deals" id={d.id} onLog={() => setLogging(true)} />
      </Panel>
      <DealForm open={editing} onOpenChange={setEditing} dealId={d.id} />
      <ActivityForm open={logging} onOpenChange={setLogging} record={{ deal_id: d.id }} />
      <DeleteDialog target={deleting} onClose={() => setDeleting(null)} onDeleted={() => navigate('/deals')} />
    </div>
  )
}

/** New, Qualified, Proposal and Negotiation as steps, then Won or Lost. For display only. */
function StageTrack({ stage }: { stage: StageId }) {
  const { stageLabel } = useStageInfo()
  const currentIndex = OPEN_STAGES.indexOf(stage)
  const closed = !isOpen(stage)
  const steps = [
    ...OPEN_STAGES.map((id, index) => ({
      id,
      label: stageLabel(id),
      state: closed || index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'ahead',
    })),
    {
      id: closed ? stage : 'won',
      label: closed ? stageLabel(stage) : 'Won or Lost',
      state: closed ? 'current' : 'ahead',
    },
  ]
  return (
    <ol aria-label="Stage" className="mb-6 grid grid-cols-5 gap-2 rounded-panel bg-panel p-2">
      {steps.map((step) => {
        const swatch = STAGE_COLORS[step.id as StageId]
        const current = step.state === 'current'
        return (
          <li
            key={step.label}
            aria-current={current ? 'step' : undefined}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-control text-[13px] font-medium ${step.state === 'ahead' ? 'bg-page text-mist-muted' : step.state === 'done' ? 'bg-page text-midnight' : ''}`}
            style={current ? { background: swatch.chip, color: swatch.chipText } : undefined}
          >
            {step.state === 'done' && <Check size={14} className="text-sea-green-text" />}
            {step.label}
          </li>
        )
      })}
    </ol>
  )
}
