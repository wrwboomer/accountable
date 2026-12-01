import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { pct, plural, usd } from '@/lib/format'
import type { Dashboard } from '@/lib/types'
import { drilldown } from './drilldown'
import { ClickTooltip } from './panel'
import { RevenueChart } from './RevenueChart'

/** The dashboard's one bold element: the headline figures on the left and Revenue won by month on
 * the right (SCR-20). Every figure opens the Deals table behind it. */
export function MidnightBand({ data }: { data: Dashboard }) {
  const { revenue_won: won, open_pipeline: open, win_rate: rate } = data
  return (
    <section
      aria-label="Headline figures"
      className="col-span-12 grid grid-cols-[300px_minmax(0,1fr)] gap-12 rounded-band bg-midnight px-8 pt-7 pb-[22px] text-white"
    >
      <div>
        <FigureLink
          to={drilldown.revenueWon(data.window)}
          label={`Revenue won, past 12 months: ${usd(won.value_usd)} from ${plural(won.count, 'deal')}. Show these deals.`}
          hint="Won deals closed in the past 12 months"
          className="py-2"
        >
          <p className="text-[13px] font-medium text-sea-mist">Revenue won, past 12 months</p>
          <p className="mt-1.5 font-mono text-[42px] leading-[50px] font-medium tracking-[-0.04em]">
            {usd(won.value_usd)}
          </p>
          <p className="mt-1 text-[13px] text-mist-muted">
            {won.count > 0 && won.average_usd !== null
              ? `${plural(won.count, 'deal')} won, average ${usd(won.average_usd)}`
              : 'No deals won yet'}
          </p>
        </FigureLink>
        <div className="mt-4">
          <FigureRow
            to={drilldown.openDeals()}
            name="Open pipeline"
            value={usd(open.value_usd)}
            note={plural(open.count, 'open deal')}
            label={`Open pipeline: ${usd(open.value_usd)} from ${plural(open.count, 'open deal')}. Show these deals.`}
            hint="Deals in New, Qualified, Proposal and Negotiation"
          />
          <FigureRow
            to={drilldown.openDeals()}
            name="Expected revenue"
            value={usd(open.expected_revenue_usd)}
            note="Weighted by probability"
            label={`Expected revenue: ${usd(open.expected_revenue_usd)}, each open deal's value times its probability. Show these deals.`}
            hint="Each open deal's value times its probability"
          />
          <FigureRow
            to={drilldown.winRate(data.window)}
            name="Win rate"
            value={rate.pct === null ? 'None' : pct(rate.pct)}
            note={rate.pct === null ? 'No closed deals yet' : `${rate.won} won, ${rate.lost} lost`}
            label={
              rate.pct === null
                ? 'Win rate: no deals closed in the past 12 months. Show these deals.'
                : `Win rate: ${pct(rate.pct)}, ${rate.won} won and ${rate.lost} lost in the past 12 months. Show these deals.`
            }
            hint="Won and Lost deals closed in the past 12 months"
          />
        </div>
      </div>
      <RevenueChart months={data.months} wonTotal={won.value_usd} />
    </section>
  )
}

function FigureLink({
  to,
  label,
  hint,
  className = '',
  children,
}: {
  to: string
  label: string
  hint: string
  className?: string
  children: ReactNode
}) {
  return (
    <ClickTooltip text={hint}>
      <Link
        to={to}
        aria-label={label}
        className={`-mx-3 block rounded-control px-3 transition-colors duration-150 hover:bg-white/[0.06] focus-visible:bg-white/[0.06] ${className}`}
      >
        {children}
      </Link>
    </ClickTooltip>
  )
}

/** A figure row: the label at left, the figure and its note at right, a faint line above. */
function FigureRow({
  name,
  value,
  note,
  ...link
}: {
  to: string
  name: string
  value: string
  note: string
  label: string
  hint: string
}) {
  return (
    <div className="shadow-[inset_0_1px_0_rgb(205_216_219/0.16)]">
      <FigureLink {...link} className="flex items-baseline justify-between py-[13px]">
        <span className="text-[13px] text-sea-mist">{name}</span>
        <span className="text-right">
          <span className="block font-mono text-[18px] leading-6 font-medium tracking-[-0.02em]">{value}</span>
          <span className="block text-[12px] leading-4 text-mist-muted">{note}</span>
        </span>
      </FigureLink>
    </div>
  )
}
