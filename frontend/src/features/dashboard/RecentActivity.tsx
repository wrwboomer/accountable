import { ArrowRight, UserCheck } from 'lucide-react'
import { Link } from 'react-router'
import { ACTIVITY_ICONS } from '@/components/Timeline'
import { recentHeading, relativeTime } from '@/lib/format'
import { useStageInfo } from '@/lib/queries'
import type { TimelineEntry } from '@/lib/types'
import { Panel, PanelHead } from './panel'

/** The 10 newest timeline entries from across the app, grouped by day (SCR-26). */
export function RecentActivity({
  entries,
  today,
  className = '',
}: {
  entries: TimelineEntry[]
  today: string
  className?: string
}) {
  const { stageLabel, statusLabel } = useStageInfo()
  const now = new Date()
  const groups: { heading: string; entries: TimelineEntry[] }[] = []
  for (const entry of entries) {
    const heading = recentHeading(entry.at, today)
    if (groups.at(-1)?.heading !== heading) groups.push({ heading, entries: [] })
    groups.at(-1)!.entries.push(entry)
  }

  function describe(entry: TimelineEntry) {
    if (entry.kind === 'activity') {
      const type = entry.activity.type
      return {
        Icon: ACTIVITY_ICONS[type],
        kind: type[0].toUpperCase() + type.slice(1),
        text: entry.activity.description,
      }
    }
    if (entry.kind === 'stage') {
      return {
        Icon: ArrowRight,
        kind: 'Stage change',
        text: `Moved from ${stageLabel(entry.from)} to ${stageLabel(entry.to)}`,
      }
    }
    return {
      Icon: UserCheck,
      kind: 'Status change',
      text: `Status changed from ${statusLabel(entry.from)} to ${statusLabel(entry.to)}`,
    }
  }

  return (
    <Panel className={className} label="Recent activity">
      <PanelHead title="Recent activity" />
      {entries.length === 0 ? (
        <p className="py-6 text-[14px] text-muted">Nothing yet.</p>
      ) : (
        groups.map((group) => (
          <section key={group.heading} aria-label={group.heading}>
            <h3 className="pt-3 pb-1 text-[12px] font-semibold text-muted first:pt-0">{group.heading}</h3>
            <ul>
              {group.entries.map((entry) => {
                const { Icon, kind, text } = describe(entry)
                const record = entry.deal
                  ? { to: `/deals/${entry.deal.id}`, name: entry.deal.name }
                  : entry.contact
                    ? { to: `/contacts/${entry.contact.id}`, name: entry.contact.name }
                    : null
                return (
                  <li
                    key={`${entry.kind}-${entry.id}`}
                    className="grid grid-cols-[18px_minmax(0,1fr)_minmax(0,230px)_76px] items-center gap-3.5 border-t border-divider py-2 first:border-t-0"
                  >
                    <Icon size={15} aria-hidden className="text-muted" />
                    <p className="truncate" title={text}>
                      <span className="sr-only">{kind}: </span>
                      {text}
                    </p>
                    <span className="truncate text-right text-[13px]">
                      {record && (
                        <Link to={record.to} className="font-medium text-cerulean-text hover:underline">
                          {record.name}
                        </Link>
                      )}
                    </span>
                    <span className="text-right text-[13px] whitespace-nowrap text-muted">
                      {relativeTime(entry.at, now)}
                    </span>
                  </li>
                )
              })}
            </ul>
          </section>
        ))
      )}
    </Panel>
  )
}
