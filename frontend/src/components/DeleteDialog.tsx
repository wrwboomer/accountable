import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { StageChip } from '@/components/chips'
import { OrganizationPicker } from '@/components/forms/pickers'
import { Button } from '@/components/ui/button'
import { ConfirmCancel, ConfirmDialog } from '@/components/ui/dialog'
import { api, ApiError } from '@/lib/api'
import { dateShort, usd } from '@/lib/format'
import { deleteCheck, useRefreshAfterChange } from '@/lib/queries'
import type { ActivityType, DeleteCheck } from '@/lib/types'
import {
  activityWording,
  contactWording,
  dealRowQuestion,
  dealWording,
  organizationBlockedWording,
  organizationWording,
  type Wording,
} from './deleteWording'

export type DeleteTarget =
  | { kind: 'organization' | 'contact' | 'deal'; id: number; name: string }
  | { kind: 'activity'; id: number; type: ActivityType; occurredAt: string }

const PATHS = { organization: 'organizations', contact: 'contacts', deal: 'deals', activity: 'activities' }
const DONE = {
  organization: 'Organization deleted',
  contact: 'Contact deleted',
  deal: 'Deal deleted',
  activity: 'Activity deleted',
}

type Props = { target: DeleteTarget | null; onClose: () => void; onDeleted?: () => void }
type CheckData = DeleteCheck[keyof DeleteCheck]

/** The confirmation's wording, or null while the delete check loads or an organization has deals. */
function wordingFor(target: DeleteTarget, data: CheckData | undefined): Wording | null {
  if (target.kind === 'activity') return activityWording(target.type, target.occurredAt)
  if (!data) return null
  if (target.kind === 'organization') {
    const org = data as DeleteCheck['organization']
    return org.deals.length === 0 ? organizationWording(target.name, org.contact_count) : null
  }
  if (target.kind === 'contact') {
    const contact = data as DeleteCheck['contact']
    return contactWording(target.name, contact.activity_count, contact.deal_count)
  }
  return dealWording(target.name, (data as DeleteCheck['deal']).activity_count)
}

/** The organization's deals that stop it from being deleted, or null when nothing does. */
function blockingCheck(target: DeleteTarget, data: CheckData | undefined): DeleteCheck['organization'] | null {
  if (target.kind !== 'organization' || !data) return null
  const org = data as DeleteCheck['organization']
  return org.deals.length > 0 ? org : null
}

/** Every delete asks first, worded from what the delete will affect (BR-9). */
export function DeleteDialog({ target, onClose, onDeleted }: Props) {
  const [busy, setBusy] = useState(false)
  const refresh = useRefreshAfterChange()
  const check = useQuery({
    queryKey: ['delete-check', target?.kind, target?.id],
    queryFn: () => deleteCheck(target!.kind as keyof DeleteCheck, target!.id),
    enabled: target !== null && target.kind !== 'activity',
    staleTime: 0,
  })

  if (!target) return null
  const data = check.data as CheckData | undefined
  const wording = wordingFor(target, data)
  const blocked = blockingCheck(target, data)

  async function confirm() {
    setBusy(true)
    try {
      await api.delete(`/api/${PATHS[target!.kind]}/${target!.id}`)
      await refresh()
      toast.success(DONE[target!.kind])
      onClose()
      onDeleted?.()
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={wording?.title ?? (blocked ? `Delete ${'name' in target ? target.name : ''}?` : 'Delete?')}
      footer={
        <>
          <ConfirmCancel asChild>
            <Button variant="secondary">{blocked ? 'Close' : 'Cancel'}</Button>
          </ConfirmCancel>
          {wording && (
            <Button variant="danger" onClick={confirm} disabled={busy}>
              {wording.button}
            </Button>
          )}
        </>
      }
    >
      {blocked && target.kind === 'organization' ? (
        <OrganizationDeals
          name={target.name}
          organizationId={target.id}
          check={blocked}
          onChanged={() => check.refetch()}
        />
      ) : wording ? (
        <p>{wording.sentences.join(' ')}</p>
      ) : (
        <p className="text-muted">Checking what this affects</p>
      )}
    </ConfirmDialog>
  )
}

/** An organization that still has deals: move each deal or delete it, then the organization can
 * go. When the last deal is gone, the dialog turns into the normal confirmation. */
function OrganizationDeals({
  name,
  organizationId,
  check,
  onChanged,
}: {
  name: string
  organizationId: number
  check: DeleteCheck['organization']
  onChanged: () => void
}) {
  const refresh = useRefreshAfterChange()
  const [asking, setAsking] = useState<number | null>(null)

  async function run(action: () => Promise<unknown>, message: string) {
    try {
      await action()
      await refresh()
      onChanged()
      toast.success(message)
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : String(error))
    }
  }

  return (
    <div>
      <p>{organizationBlockedWording(name, check.deals.length)}</p>
      <p className="mt-2 text-[13px] text-muted">Moving a deal clears its main contact.</p>
      <ul className="mt-4 divide-y divide-divider rounded-control border border-divider">
        {check.deals.map((deal) => (
          <li key={deal.id} className="px-3 py-2.5">
            <div className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate font-medium">{deal.name}</span>
              <StageChip stage={deal.stage} />
            </div>
            <div className="mt-0.5 flex gap-3 text-[12.5px] text-muted">
              <span className="font-mono">{usd(deal.value_usd)}</span>
              <span className="tabular">{dateShort(deal.close_date)}</span>
            </div>
            {asking === deal.id ? (
              <div className="mt-2 flex items-center gap-2 text-[13px]">
                <span className="flex-1">{dealRowQuestion(deal.activity_count)}</span>
                <Button size="sm" variant="secondary" onClick={() => setAsking(null)}>
                  Cancel
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => run(() => api.delete(`/api/deals/${deal.id}`), 'Deal deleted')}
                >
                  Delete
                </Button>
              </div>
            ) : (
              <div className="mt-2 flex items-center gap-2">
                <div className="flex-1">
                  <OrganizationPicker
                    label={`Move ${deal.name} to`}
                    emptyText="Move to"
                    value={null}
                    onChange={(org) =>
                      org &&
                      org.id !== organizationId &&
                      run(
                        () => api.patch(`/api/deals/${deal.id}`, { organization_id: org.id }),
                        `Deal moved to ${org.name}`,
                      )
                    }
                  />
                </div>
                <Button size="sm" variant="secondary" onClick={() => setAsking(deal.id)}>
                  Delete
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
