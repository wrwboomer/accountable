import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Checkbox } from '@/components/ui/checkbox'
import { api, ApiError } from '@/lib/api'
import { count, dueLabel } from '@/lib/format'
import { useRefreshAfterChange } from '@/lib/queries'
import type { FollowUpItem } from '@/lib/types'
import { Panel, PanelHead } from './panel'

/** How many items each group shows before "Show all" (SCR-25). */
const SHOWN = 3

/** Follow-ups due (SCR-25, BR-7): overdue oldest first, then the next 7 days soonest first. */
export function FollowUps({
  followUps,
  today,
  className = '',
}: {
  followUps: { overdue: FollowUpItem[]; upcoming: FollowUpItem[] }
  today: string
  className?: string
}) {
  const total = followUps.overdue.length + followUps.upcoming.length
  return (
    <Panel className={className} label="Follow-ups">
      <PanelHead
        title="Follow-ups"
        aside={total > 0 && <span className="text-[13px] text-muted">{count(total)} open</span>}
      />
      {total === 0 ? (
        <p className="py-6 text-[14px] text-muted">
          No follow-ups due. Log an activity on a contact or deal and give it a follow-up date.
        </p>
      ) : (
        <>
          <Group
            title="Overdue"
            items={followUps.overdue}
            today={today}
            overdue
            none="Nothing overdue."
            showAll={(n) => `Show all ${n} overdue`}
          />
          <Group
            title="Next 7 days"
            items={followUps.upcoming}
            today={today}
            none="Nothing due in the next 7 days."
            showAll={(n) => `Show all ${n}`}
          />
        </>
      )}
    </Panel>
  )
}

function Group({
  title,
  items,
  today,
  overdue = false,
  none,
  showAll,
}: {
  title: string
  items: FollowUpItem[]
  today: string
  overdue?: boolean
  none: string
  showAll: (n: number) => string
}) {
  const [expanded, setExpanded] = useState(false)
  const shown = expanded ? items : items.slice(0, SHOWN)
  return (
    <section aria-label={title} className="mb-4 last:mb-0">
      <h3 className="flex items-center gap-2 pb-1.5 text-[13px] font-semibold">
        {title}
        <span
          className={`min-w-5 rounded-full px-1.5 text-center font-mono text-[11px] leading-[18px] font-semibold ${
            overdue && items.length > 0 ? 'bg-raspberry-strong text-white' : 'bg-[#E2E9EC] text-midnight'
          }`}
        >
          {count(items.length)}
        </span>
      </h3>
      {items.length === 0 ? (
        <p className="py-2 text-[13px] text-muted">{none}</p>
      ) : (
        <ul>
          {shown.map((item) => (
            <Item key={item.id} item={item} today={today} overdue={overdue} />
          ))}
        </ul>
      )}
      {items.length > SHOWN && (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="mt-1 ml-[30px] text-[13px] font-semibold text-cerulean-text hover:underline"
        >
          {expanded ? 'Show fewer' : showAll(items.length)}
        </button>
      )}
    </section>
  )
}

function Item({ item, today, overdue }: { item: FollowUpItem; today: string; overdue: boolean }) {
  const refresh = useRefreshAfterChange()
  const [done, setDone] = useState(false)
  const record = item.deal
    ? { to: `/deals/${item.deal.id}`, name: item.deal.name }
    : item.contact
      ? { to: `/contacts/${item.contact.id}`, name: item.contact.name }
      : null

  async function markDone() {
    setDone(true)
    try {
      await api.patch(`/api/activities/${item.id}`, { follow_up_done: true })
      await refresh()
    } catch (error) {
      setDone(false)
      toast.error(error instanceof ApiError ? error.message : String(error))
    }
  }

  return (
    <li className="grid grid-cols-[18px_minmax(0,1fr)_auto] items-start gap-3 border-t border-divider py-[9px] first:border-t-0">
      <span className="pt-px">
        <Checkbox label={`Mark done: ${item.description}`} checked={done} disabled={done} onCheckedChange={markDone} />
      </span>
      <div className="min-w-0">
        <p className="truncate font-medium" title={item.description}>
          {item.description}
        </p>
        {record && (
          <Link
            to={record.to}
            className="block truncate text-[13px] leading-[18px] font-medium text-cerulean-text hover:underline"
          >
            {record.name}
          </Link>
        )}
      </div>
      <span
        className={`text-[13px] whitespace-nowrap ${overdue ? 'font-semibold text-raspberry-strong' : 'text-muted'}`}
      >
        {dueLabel(item.follow_up_date, today)}
      </span>
    </li>
  )
}
