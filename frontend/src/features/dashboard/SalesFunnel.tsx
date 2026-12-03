import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router'
import { plural, usd } from '@/lib/format'
import { useStageInfo } from '@/lib/queries'
import { STAGE_COLORS } from '@/lib/stages'
import type { Dashboard } from '@/lib/types'
import { EmptyNote } from './chartParts'
import { drilldown } from './drilldown'
import { type FunnelPart, type FunnelRow, funnelOutcome, funnelRows, sharePct } from './funnelLayout'
import { ClickTooltip, Panel, PanelHead } from './panel'

/** The three columns: stage name and value, the band, and where the rest stopped. */
const COLUMNS = 'grid grid-cols-[104px_minmax(0,1fr)_128px] gap-x-4'
/** How light a band's ends are, the value that went no further. */
const STOPPED_OPACITY = 0.3
/** How light the flow from one band into the next is. */
const FLOW_OPACITY = 0.14
/** Keeps a small stage's band visible, px. */
const MIN_BAND_PX = 4

/** A band's width: its share of the widest band, but never too thin to see. */
function bandWidth(row: FunnelRow): string {
  return row.value_usd > 0 ? `max(${MIN_BAND_PX}px, ${row.widthPct}%)` : '0'
}

/** The sales funnel (SCR-24, Decision 8): value that reached each stage, read top to bottom. Each
 * band's solid middle moved on to the next stage; its light ends went no further, and the column
 * at the right says how much of that is still open and how much was lost. Each stage opens the
 * deals that reached it, and each open or lost amount opens just those deals. */
export function SalesFunnel({ funnel, className = '' }: { funnel: Dashboard['funnel']; className?: string }) {
  const { stageLabel } = useStageInfo()
  const rows = funnelRows(funnel)
  const outcome = funnelOutcome(funnel)
  const first = stageLabel(funnel[0].stage)

  return (
    <Panel className={`flex flex-col ${className}`} label="Sales funnel">
      <PanelHead
        title="Sales funnel"
        sub="Value that reached each stage, past 12 months. The light ends of each band went no further."
      />
      <div className="relative flex flex-1 flex-col">
        <p className={`${COLUMNS} mb-1.5 text-[12px] leading-[16px] text-muted`}>
          <span className="col-start-3">Stopped here</span>
        </p>
        <div className="flex flex-1 flex-col">
          {rows.map((row, i) => {
            const next = rows[i + 1]
            return (
              <Fragment key={row.stage}>
                <div className={`${COLUMNS} h-10`}>
                  <StageRow row={row} label={stageLabel(row.stage)} first={first} />
                  <Stopped row={row} label={stageLabel(row.stage)} last={!next} />
                </div>
                {next && <Flow row={row} next={next} />}
              </Fragment>
            )
          })}
        </div>
        {outcome.entered === 0 && <EmptyNote>No deals open now or closed in the past 12 months</EmptyNote>}
      </div>
      <p className="mt-4 border-t border-divider pt-3.5 text-[13px] leading-[18px] text-muted">
        {outcome.entered > 0 ? (
          <>
            Of the <Money>{usd(outcome.entered)}</Money> that entered the funnel, <Money>{usd(outcome.won)}</Money> (
            <Money>{sharePct(outcome.won, outcome.entered)}%</Money>) was won, <Money>{usd(outcome.open)}</Money> is
            still open and <Money>{usd(outcome.lost)}</Money> was lost.
          </>
        ) : (
          'No deals have entered the funnel yet.'
        )}
      </p>
    </Panel>
  )
}

/** A stage's name, value and band, as one link to the deals that reached it. */
function StageRow({ row, label, first }: { row: FunnelRow; label: string; first: string }) {
  const color = STAGE_COLORS[row.stage].fill
  const endPct = (100 - row.movedOnWidthPct) / 2
  const content = (
    <>
      <span className="flex min-w-0 flex-col justify-center">
        <span className="flex items-center gap-2 text-[13px] leading-[18px] font-semibold">
          <i aria-hidden className="size-2 shrink-0 rounded-[2px]" style={{ background: color }} />
          {label}
        </span>
        <span className="font-mono text-[13px] leading-[18px] font-medium">{usd(row.value_usd)}</span>
      </span>
      <span aria-hidden className="relative">
        <span
          className="absolute inset-y-0 left-1/2 flex -translate-x-1/2 overflow-hidden rounded-[4px]"
          style={{ width: bandWidth(row) }}
        >
          <i style={{ width: `${endPct}%`, background: color, opacity: STOPPED_OPACITY }} />
          <i className="flex-1" style={{ background: color }} />
          <i style={{ width: `${endPct}%`, background: color, opacity: STOPPED_OPACITY }} />
        </span>
      </span>
    </>
  )
  const className = 'col-span-2 -ml-2 grid grid-cols-[104px_minmax(0,1fr)] gap-x-4 rounded-control pl-2'
  if (row.count === 0) return <div className={className}>{content}</div>

  const movedOn = row.movedOn?.count ? `, including the ${row.movedOn.count} that moved on` : ''
  const tip = row.movedOn
    ? `${plural(row.count, 'deal')} reached ${label}${movedOn}`
    : `${plural(row.count, 'deal')} reached ${label}, ${row.shareOfFirstPct}% of ${first}`
  return (
    <ClickTooltip text={tip}>
      <Link
        to={drilldown.reached(row.stage)}
        aria-label={`Reached ${label}: ${usd(row.value_usd)} from ${plural(row.count, 'deal')}. Show these deals.`}
        className={`${className} transition-colors duration-150 hover:bg-midnight/[0.035] focus-visible:bg-midnight/[0.035]`}
      >
        {content}
      </Link>
    </ClickTooltip>
  )
}

/** Of the deals that reached a stage and went no further: how much is still open and how much was
 * lost, each a link to those deals. */
function Stopped({ row, label, last }: { row: FunnelRow; label: string; last: boolean }) {
  if (last) return <span />
  const parts = [
    {
      part: row.open_here,
      word: 'open',
      to: drilldown.openHere(row.stage),
      tip: `Got as far as ${label} and still open`,
      name: `${label}, still open`,
    },
    {
      part: row.lost_here,
      word: 'lost',
      to: drilldown.lostHere(row.stage),
      tip: `Lost at ${label}`,
      name: `Lost at ${label}`,
    },
  ].filter(({ part }) => part.count > 0)
  return (
    <span className="flex flex-col justify-center text-[12.5px] leading-[18px] whitespace-nowrap">
      {parts.map(({ part, word, to, tip, name }) => (
        <PartLink key={word} part={part} to={to} tip={tip} name={name}>
          <span className="font-mono font-medium">{usd(part.value_usd)}</span>{' '}
          <span className="text-muted">{word}</span>
        </PartLink>
      ))}
      {parts.length === 0 && row.count > 0 && <span className="text-muted">None</span>}
    </span>
  )
}

function PartLink({
  part,
  to,
  tip,
  name,
  children,
}: {
  part: FunnelPart
  to: string
  tip: string
  name: string
  children: ReactNode
}) {
  return (
    <ClickTooltip text={`${tip}: ${plural(part.count, 'deal')}`}>
      <Link
        to={to}
        aria-label={`${name}: ${usd(part.value_usd)} from ${plural(part.count, 'deal')}. Show these deals.`}
        className="-mx-1.5 self-start rounded-[4px] px-1.5 hover:bg-midnight/[0.05] focus-visible:bg-midnight/[0.05]"
      >
        {children}
      </Link>
    </ClickTooltip>
  )
}

/** The value that moved on, flowing from one band into the next, with its share of the band. */
function Flow({ row, next }: { row: FunnelRow; next: FunnelRow }) {
  const color = STAGE_COLORS[row.stage].fill
  return (
    <div aria-hidden className={`${COLUMNS} min-h-5 flex-1`}>
      <span className="relative col-start-2">
        <span
          className="absolute inset-y-0 left-1/2 -translate-x-1/2"
          style={{ width: bandWidth(next), background: color, opacity: FLOW_OPACITY }}
        />
        {row.value_usd > 0 && (
          <span className="absolute inset-0 grid place-items-center text-[11.5px] whitespace-nowrap text-midnight">
            <span>
              <b className="font-mono font-semibold">{row.movedOnPct}%</b> moved on
            </span>
          </span>
        )}
      </span>
    </div>
  )
}

function Money({ children }: { children: ReactNode }) {
  return <b className="font-mono font-medium text-midnight">{children}</b>
}
