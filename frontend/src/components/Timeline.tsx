import { ArrowRight, Mail, MoreHorizontal, Phone, StickyNote, UserCheck } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { ActivityForm, type EditableActivity } from '@/components/forms/ActivityForm'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/menu'
import { api, ApiError } from '@/lib/api'
import { dateShort, dayHeading, time } from '@/lib/format'
import { type TimelineScope, useRefreshAfterChange, useStageInfo, useTimeline } from '@/lib/queries'
import type { ActivityType, TimelineEntry as Entry } from '@/lib/types'
import { DeleteDialog, type DeleteTarget } from './DeleteDialog'

export const ACTIVITY_ICONS = { note: StickyNote, call: Phone, email: Mail }
export const ACTIVITY_TINTS: Record<ActivityType, string> = {
  note: 'bg-marigold/25 text-marigold-text',
  call: 'bg-cerulean/15 text-cerulean-text',
  email: 'bg-sea-green/20 text-sea-green-text',
}

type Props = {
  scope: TimelineScope
  id: number
  /** Shown on an empty timeline that can log activities. */
  onLog?: () => void
}

/** A record's timeline: entries grouped under day headings, newest first, 50 at a time. */
export function Timeline({ scope, id, onLog }: Props) {
  const timeline = useTimeline(scope, id)
  const { today } = useStageInfo()
  const [editing, setEditing] = useState<EditableActivity | null>(null)
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)
  const entries = timeline.data?.pages.flatMap((page) => page.items) ?? []

  if (timeline.isLoading) return <p className="text-[13px] text-muted">Loading</p>
  if (entries.length === 0) {
    return (
      <div className="py-8 text-center">
        <p className="text-[14px] text-muted">No activity yet.</p>
        {onLog && (
          <Button className="mt-4" variant="secondary" onClick={onLog}>
            Log activity
          </Button>
        )}
      </div>
    )
  }

  const groups: { heading: string; entries: Entry[] }[] = []
  for (const entry of entries) {
    const heading = dayHeading(entry.at, today)
    if (groups.at(-1)?.heading !== heading) groups.push({ heading, entries: [] })
    groups.at(-1)!.entries.push(entry)
  }
  const page = { organizations: 'organization', contacts: 'contact', deals: 'deal' }[scope]

  return (
    <div>
      {groups.map((group) => (
        <section key={group.heading} className="mb-5 last:mb-0">
          <h3 className="mb-2 text-[12.5px] font-medium text-muted">{group.heading}</h3>
          <ol className="space-y-3">
            {group.entries.map((entry) => (
              <TimelineEntry
                key={`${entry.kind}-${entry.id}`}
                entry={entry}
                page={page as 'organization' | 'contact' | 'deal'}
                onEdit={setEditing}
                onDelete={setDeleting}
              />
            ))}
          </ol>
        </section>
      ))}
      {timeline.hasNextPage && (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => timeline.fetchNextPage()}
          disabled={timeline.isFetchingNextPage}
        >
          Show older
        </Button>
      )}
      <ActivityForm
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        activity={editing ?? undefined}
      />
      <DeleteDialog target={deleting} onClose={() => setDeleting(null)} />
    </div>
  )
}

function SourceLink({ entry, page }: { entry: Entry; page: string }) {
  // An entry that comes from another record names it as a link.
  if (entry.deal && page !== 'deal') {
    return (
      <Link to={`/deals/${entry.deal.id}`} className="font-medium text-cerulean-text hover:underline">
        {entry.deal.name}
      </Link>
    )
  }
  if (entry.contact && page !== 'contact') {
    return (
      <Link to={`/contacts/${entry.contact.id}`} className="font-medium text-cerulean-text hover:underline">
        {entry.contact.name}
      </Link>
    )
  }
  return null
}

export function TimelineEntry({
  entry,
  page,
  onEdit,
  onDelete,
}: {
  entry: Entry
  page: 'organization' | 'contact' | 'deal'
  onEdit: (activity: EditableActivity) => void
  onDelete: (target: DeleteTarget) => void
}) {
  const { stageLabel, statusLabel } = useStageInfo()
  const refresh = useRefreshAfterChange()

  if (entry.kind !== 'activity') {
    const Icon = entry.kind === 'stage' ? ArrowRight : UserCheck
    const text =
      entry.kind === 'stage'
        ? `Moved from ${stageLabel(entry.from)} to ${stageLabel(entry.to)}`
        : `Status changed from ${statusLabel(entry.from)} to ${statusLabel(entry.to)}`
    return (
      <li className="flex gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-midnight/[0.06] text-muted">
          <Icon size={15} />
        </span>
        <div className="min-w-0 pt-1.5 text-[13.5px]">
          <span>{text}</span>
          <span className="ml-2 text-[12px] text-muted">{time(entry.at)}</span>
          <div className="text-[12.5px]">
            <SourceLink entry={entry} page={page} />
          </div>
        </div>
      </li>
    )
  }

  const { activity } = entry
  const Icon = ACTIVITY_ICONS[activity.type]
  const editable: EditableActivity = {
    id: entry.id,
    type: activity.type,
    description: activity.description,
    occurred_at: entry.at,
    follow_up_date: activity.follow_up_date,
    follow_up_done: activity.follow_up_done,
  }

  async function markDone(done: boolean) {
    try {
      await api.patch(`/api/activities/${entry.id}`, { follow_up_done: done })
      await refresh()
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : String(error))
    }
  }

  const overdue = activity.follow_up_state === 'overdue'
  return (
    <li className="flex gap-3">
      <span className={`grid size-8 shrink-0 place-items-center rounded-full ${ACTIVITY_TINTS[activity.type]}`}>
        <Icon size={15} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-[13px]">
          <span className="font-semibold capitalize">{activity.type}</span>
          <span className="text-[12px] text-muted">{time(entry.at)}</span>
          <span className="truncate text-[12.5px]">
            <SourceLink entry={entry} page={page} />
          </span>
          <Menu>
            <MenuTrigger asChild>
              <button
                type="button"
                aria-label="Activity actions"
                className="ml-auto grid size-7 shrink-0 place-items-center rounded-control text-muted hover:bg-midnight/5"
              >
                <MoreHorizontal size={16} />
              </button>
            </MenuTrigger>
            <MenuContent>
              <MenuItem onSelect={() => onEdit(editable)}>Edit</MenuItem>
              <MenuItem
                danger
                onSelect={() => onDelete({ kind: 'activity', id: entry.id, type: activity.type, occurredAt: entry.at })}
              >
                Delete
              </MenuItem>
            </MenuContent>
          </Menu>
        </div>
        <p className="mt-0.5 text-[14px] leading-relaxed whitespace-pre-line">{activity.description}</p>
        {activity.follow_up_date && (
          <div className="mt-1.5 flex items-center gap-2 text-[12.5px]">
            <Checkbox
              label={`Follow-up done: ${activity.description}`}
              checked={activity.follow_up_done}
              onCheckedChange={markDone}
            />
            <span
              className={
                activity.follow_up_done
                  ? 'text-muted line-through'
                  : overdue
                    ? 'font-medium text-raspberry-strong'
                    : 'text-muted'
              }
            >
              Follow up by {dateShort(activity.follow_up_date)}
            </span>
            {activity.follow_up_done && <span className="text-muted">Done</span>}
          </div>
        )}
      </div>
    </li>
  )
}
