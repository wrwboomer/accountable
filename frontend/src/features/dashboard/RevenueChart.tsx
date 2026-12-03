import { useState } from 'react'
import { Area, CartesianGrid, ComposedChart, Line, ReferenceDot, ReferenceLine, XAxis, YAxis } from 'recharts'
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
import { slots, valueAxis } from './chartScale'
import { drilldown } from './drilldown'

const HEIGHT_PX = 290
/** At most this many gridlines above $0. */
const MAX_GRIDLINES = 4
/** Room under the plot for the month names, which are part of each month's link. */
const AXIS_LABELS_PX = 26
const MIST_GRID = 'rgb(205 216 219 / 0.12)'
const MIST_BASELINE = 'rgb(205 216 219 / 0.35)'
const MIST_AVERAGE = 'rgb(205 216 219 / 0.5)'

/** Revenue won by month, on the Midnight band (SCR-21). */
export function RevenueChart({ months, wonTotal }: { months: MonthFigures[]; wonTotal: number }) {
  const [geometry, setGeometry] = useState<ChartGeometry | null>(null)
  const [sizeRef, { width }] = useElementSize<HTMLDivElement>()
  const [active, setActive] = useState<number | null>(null)
  const values = months.map((m) => m.won_value_usd)
  const { top, ticks } = valueAxis(Math.max(0, ...values), MAX_GRIDLINES)
  const average = months.length ? wonTotal / months.length : 0
  const activeMonth = active !== null ? months[active] : null
  const slotList = geometry ? slots(geometry.centers, width) : []

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="text-[15px] font-semibold text-white">Revenue won by month</h2>
        <div className="flex gap-4 text-[12px] text-mist-muted">
          <LegendItem swatch={<i className="h-0.5 w-3.5 rounded-full bg-sea-green" />}>Revenue won</LegendItem>
          <LegendItem swatch={<i className="w-3.5 border-t-[1.5px] border-dashed border-mist-muted" />}>
            Monthly average
          </LegendItem>
        </div>
      </div>
      <div className="relative" style={{ height: HEIGHT_PX }} ref={sizeRef}>
        <ComposedChart
          responsive
          style={{ width: '100%', height: '100%' }}
          data={months}
          margin={{ top: 14, right: 16, bottom: 0, left: 0 }}
          accessibilityLayer={false}
        >
          <CartesianGrid vertical={false} horizontalValues={ticks} stroke={MIST_GRID} />
          <XAxis
            dataKey="month"
            tickFormatter={(month: string) => monthShort(`${month}-01`)}
            interval={0}
            axisLine={false}
            tickLine={false}
            tickMargin={10}
            tick={{ fill: COLORS.mistMuted, fontSize: 11 }}
          />
          <YAxis
            domain={[0, top]}
            ticks={ticks}
            tickFormatter={usdShort}
            width={52}
            axisLine={false}
            tickLine={false}
            tickMargin={10}
            tick={{ fill: COLORS.mistMuted, fontSize: 11 }}
          />
          <ReferenceLine y={0} stroke={MIST_BASELINE} />
          <Area
            dataKey="won_value_usd"
            type="linear"
            fill={COLORS.seaGreen}
            fillOpacity={0.1}
            stroke="none"
            activeDot={false}
            isAnimationActive={false}
          />
          {average > 0 && (
            <ReferenceLine
              y={average}
              stroke={MIST_AVERAGE}
              strokeDasharray="4 4"
              label={{
                value: `Monthly average ${usdShort(average)}`,
                position: 'insideTopLeft',
                fill: COLORS.mistMuted,
                fontSize: 11,
              }}
            />
          )}
          {activeMonth && (
            <ReferenceLine
              segment={[
                { x: activeMonth.month, y: 0 },
                { x: activeMonth.month, y: activeMonth.won_value_usd },
              ]}
              stroke={COLORS.seaGreen}
              strokeOpacity={0.5}
            />
          )}
          <Line
            dataKey="won_value_usd"
            type="linear"
            stroke={COLORS.seaGreen}
            strokeWidth={2}
            dot={{ r: 3, fill: COLORS.midnight, stroke: COLORS.seaGreen, strokeWidth: 1.5 }}
            activeDot={false}
            isAnimationActive={false}
          />
          {activeMonth && (
            <ReferenceDot
              x={activeMonth.month}
              y={activeMonth.won_value_usd}
              r={5}
              fill={COLORS.seaGreen}
              stroke="none"
            />
          )}
          <ReportGeometry categories={months.map((m) => m.month)} values={values} onChange={setGeometry} />
        </ComposedChart>
        {wonTotal === 0 && <EmptyNote dark>No deals won in the past 12 months</EmptyNote>}
        {geometry &&
          months.map((m, i) => (
            <ChartTarget
              key={m.month}
              to={m.won_count > 0 ? drilldown.month(m, 'won') : undefined}
              label={`${monthLong(m.start)}: won ${usd(m.won_value_usd)} from ${plural(m.won_count, 'deal')}. Show these deals.`}
              className="hover:bg-white/[0.06] focus-visible:bg-white/[0.06]"
              style={{
                left: slotList[i].left,
                width: slotList[i].width,
                top: geometry.plot.y,
                height: geometry.plot.height + AXIS_LABELS_PX,
              }}
              onActive={(on) => setActive((current) => (on ? i : current === i ? null : current))}
            />
          ))}
        {geometry && activeMonth && active !== null && (
          <ChartTip slot={slotList[active]} top={Math.max(0, Math.min(geometry.ys[active] - 40, HEIGHT_PX - 100))}>
            <p className="text-muted">
              {monthLong(activeMonth.start)}, {plural(activeMonth.won_count, 'deal')}
            </p>
            <p className="font-mono text-[13px] font-semibold">{usd(activeMonth.won_value_usd)}</p>
            {activeMonth.won_count > 0 && <ClickHint />}
          </ChartTip>
        )}
      </div>
    </div>
  )
}
