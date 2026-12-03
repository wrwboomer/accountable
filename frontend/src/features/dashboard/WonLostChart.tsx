import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, ReferenceArea, ReferenceLine, XAxis, YAxis } from 'recharts'
import { monthLong, monthShort, plural, usd, usdShort } from '@/lib/format'
import { COLORS } from '@/lib/stages'
import type { MonthFigures } from '@/lib/types'
import {
  type ChartGeometry,
  ChartTarget,
  ChartTip,
  ClickHint,
  EmptyNote,
  LegendItem,
  ReportGeometry,
  useElementSize,
} from './chartParts'
import { divergingAxis, slots } from './chartScale'
import { drilldown } from './drilldown'
import { Panel, PanelHead, Totals } from './panel'

/** At most this many gridlines across both sides of the center line. */
const MAX_GRIDLINES = 4
/** Room under the plot for the month names, which are part of each month's lost link. */
const AXIS_LABELS_PX = 26
/** Gridlines on white (VD-5), and the center line in the input border color. */
const GRID_LINE = '#EDF1F2'
const BASELINE = '#7E99A2'
/** The light shade behind the month under the pointer: the page background color. */
const MONTH_SHADE = '#F0F4F5'

type Part = 'won' | 'lost'

/** Won and lost by month: won bars rise above the center line and lost bars hang below it, on one
 * dollar scale (SCR-22). Recharts draws lost values as negative numbers; the axis shows them as
 * positive amounts. */
export function WonLostChart({
  months,
  won,
  lost,
  className = '',
}: {
  months: MonthFigures[]
  won: { value_usd: number; count: number }
  lost: { value_usd: number; count: number }
  className?: string
}) {
  const [geometry, setGeometry] = useState<ChartGeometry | null>(null)
  const [sizeRef, { width }] = useElementSize<HTMLDivElement>()
  const [active, setActive] = useState<{ index: number; part: Part } | null>(null)
  const rows = months.map((m) => ({ month: m.month, won: m.won_value_usd, lost: -m.lost_value_usd }))
  const axis = divergingAxis(
    Math.max(0, ...months.map((m) => m.won_value_usd)),
    Math.max(0, ...months.map((m) => m.lost_value_usd)),
    MAX_GRIDLINES,
  )
  const slotList = geometry ? slots(geometry.centers, width) : []
  const activeMonth = active ? months[active.index] : null

  function target(m: MonthFigures, i: number, part: Part) {
    if (!geometry) return null
    const value = part === 'won' ? m.won_value_usd : m.lost_value_usd
    const n = part === 'won' ? m.won_count : m.lost_count
    const top = part === 'won' ? geometry.plot.y : geometry.zeroY
    const bottom = part === 'won' ? geometry.zeroY : geometry.plot.y + geometry.plot.height + AXIS_LABELS_PX
    return (
      <ChartTarget
        key={`${m.month}-${part}`}
        to={n > 0 ? drilldown.month(m, part) : undefined}
        label={`${monthLong(m.start)}: ${part} ${usd(value)} from ${plural(n, 'deal')}. Show these deals.`}
        style={{ left: slotList[i].left, width: slotList[i].width, top, height: bottom - top }}
        onActive={(on) =>
          setActive((current) =>
            on ? { index: i, part } : current?.index === i && current.part === part ? null : current,
          )
        }
      />
    )
  }

  return (
    <Panel className={`flex flex-col ${className}`} label="Won and lost by month">
      <PanelHead title="Won and lost by month" sub="Value of the deals closed each month" />
      <div className="mb-1.5 flex gap-4 text-[12px] text-muted">
        <LegendItem swatch={<i className="size-2.5 rounded-[2px] bg-sea-green" />}>Won, above the line</LegendItem>
        <LegendItem swatch={<i className="size-2.5 rounded-[2px] bg-lost" />}>Lost, below it</LegendItem>
      </div>
      <div className="relative min-h-[240px] flex-1" ref={sizeRef}>
        <div className="absolute inset-0">
          <BarChart
            responsive
            style={{ width: '100%', height: '100%' }}
            data={rows}
            stackOffset="sign"
            barCategoryGap="21%"
            maxBarSize={16}
            margin={{ top: 10, right: 4, bottom: 0, left: 0 }}
            accessibilityLayer={false}
          >
            <CartesianGrid vertical={false} horizontalValues={axis.ticks} stroke={GRID_LINE} />
            <XAxis
              dataKey="month"
              tickFormatter={(month: string) => monthShort(`${month}-01`)}
              interval={0}
              axisLine={false}
              tickLine={false}
              tickMargin={10}
              tick={{ fill: COLORS.mutedInk, fontSize: 11 }}
            />
            <YAxis
              domain={[-axis.bottom, axis.top]}
              ticks={axis.ticks}
              tickFormatter={(v: number) => usdShort(Math.abs(v))}
              width={50}
              axisLine={false}
              tickLine={false}
              tickMargin={4}
              tick={{ fill: COLORS.mutedInk, fontSize: 11 }}
            />
            {activeMonth && (
              <ReferenceArea x1={activeMonth.month} x2={activeMonth.month} fill={MONTH_SHADE} fillOpacity={1} />
            )}
            <Bar dataKey="won" stackId="month" fill={COLORS.seaGreen} radius={[2, 2, 0, 0]} isAnimationActive={false} />
            <Bar
              dataKey="lost"
              stackId="month"
              fill={COLORS.lostGray}
              radius={[2, 2, 0, 0]}
              isAnimationActive={false}
            />
            <ReferenceLine y={0} stroke={BASELINE} strokeWidth={1.5} />
            <ReportGeometry
              categories={months.map((m) => m.month)}
              values={months.map((m) => m.won_value_usd)}
              onChange={setGeometry}
            />
          </BarChart>
        </div>
        {won.count + lost.count === 0 && <EmptyNote>No deals closed in the past 12 months</EmptyNote>}
        {months.flatMap((m, i) => [target(m, i, 'won'), target(m, i, 'lost')])}
        {geometry && activeMonth && active && (
          <ChartTip slot={slotList[active.index]} top={geometry.plot.y + 4}>
            <p className="text-muted">{monthLong(activeMonth.start)}</p>
            <p>
              Won <span className="font-mono font-semibold">{usd(activeMonth.won_value_usd)}</span>,{' '}
              {plural(activeMonth.won_count, 'deal')}
            </p>
            <p>
              Lost <span className="font-mono font-semibold">{usd(activeMonth.lost_value_usd)}</span>,{' '}
              {plural(activeMonth.lost_count, 'deal')}
            </p>
            {(active.part === 'won' ? activeMonth.won_count : activeMonth.lost_count) > 0 && <ClickHint />}
          </ChartTip>
        )}
      </div>
      <Totals
        left={{ label: `Won, ${plural(won.count, 'deal')}`, value: usd(won.value_usd) }}
        right={{ label: `Lost, ${plural(lost.count, 'deal')}`, value: usd(lost.value_usd) }}
      />
    </Panel>
  )
}
