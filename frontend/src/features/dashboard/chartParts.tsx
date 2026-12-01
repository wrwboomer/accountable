// Shared pieces for the dashboard charts. Recharts draws the axes, lines and bars. Each clickable
// part is a real link laid over the chart, so it can be reached with Tab, opened with Enter, and
// read by a screen reader (SCR-27); Recharts doesn't do this itself.
import { type CSSProperties, type ReactNode, useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { usePlotArea, useXAxisScale, useYAxisScale } from 'recharts'

export type ChartGeometry = {
  /** Where Recharts draws the data, in pixels from the chart's top left. */
  plot: { x: number; y: number; width: number; height: number }
  /** The middle of each category (month) along the x-axis. */
  centers: number[]
  /** The height of each value, for the line chart's points. */
  ys: number[]
  /** The height of $0. */
  zeroY: number
}

/** Placed inside a Recharts chart: reports where each category and value sits, so the links over
 * the chart line up with what Recharts drew. It draws nothing. */
export function ReportGeometry({
  categories,
  values,
  onChange,
}: {
  categories: string[]
  values: number[]
  onChange: (geometry: ChartGeometry) => void
}) {
  const plot = usePlotArea()
  const xScale = useXAxisScale()
  const yScale = useYAxisScale()
  let key = ''
  if (plot && xScale && yScale) {
    const geometry: ChartGeometry = {
      plot: { x: plot.x, y: plot.y, width: plot.width, height: plot.height },
      centers: categories.map((c) => xScale(c, { position: 'middle' }) ?? 0),
      ys: values.map((v) => yScale(v) ?? 0),
      zeroY: yScale(0) ?? 0,
    }
    key = JSON.stringify(geometry)
  }
  useEffect(() => {
    if (key) onChange(JSON.parse(key))
  }, [key, onChange])
  return null
}

/** The size of an element, kept up to date as the window changes. */
export function useElementSize<T extends HTMLElement>() {
  const [size, setSize] = useState({ width: 0, height: 0 })
  const ref = useCallback((element: T | null) => {
    if (!element) return
    const observer = new ResizeObserver(([entry]) =>
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height }),
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [ref, size] as const
}

type TargetProps = {
  /** The Deals table address; without one the part shows its tooltip but isn't a link. */
  to?: string
  /** What a screen reader says, such as "October 2026: won $175,000 from 2 deals. Show these deals." */
  label: string
  style: CSSProperties
  className?: string
  onActive: (active: boolean) => void
}

/** A clickable chart part: a link over the chart with the pointer and keyboard behavior. */
export function ChartTarget({ to, label, style, className = '', onActive }: TargetProps) {
  const events = {
    onMouseEnter: () => onActive(true),
    onMouseLeave: () => onActive(false),
  }
  if (!to) return <div aria-hidden className="absolute" style={style} {...events} />
  return (
    <Link
      to={to}
      aria-label={label}
      className={`absolute block cursor-pointer rounded-[6px] ${className}`}
      style={style}
      onFocus={() => onActive(true)}
      onBlur={() => onActive(false)}
      {...events}
    />
  )
}

const TIP_WIDTH_PX = 196
const TIP_GAP_PX = 8

/** The chart tooltip: a white panel beside the slot under the pointer, on whichever side has room. */
export function ChartTip({
  slot,
  top,
  children,
}: {
  slot: { left: number; width: number }
  top: number
  children: ReactNode
}) {
  const leftSide = slot.left - TIP_WIDTH_PX - TIP_GAP_PX
  return (
    <div
      role="presentation"
      data-testid="chart-tip"
      className="pointer-events-none absolute z-10 rounded-control bg-panel px-3 py-2.5 text-[12px] leading-[18px] whitespace-nowrap text-midnight shadow-[0_2px_10px_rgb(7_59_76/0.18)]"
      style={{ width: TIP_WIDTH_PX, top, left: leftSide >= 0 ? leftSide : slot.left + slot.width + TIP_GAP_PX }}
    >
      {children}
    </div>
  )
}

/** The last line of a clickable part's tooltip (SCR-27). */
export function ClickHint() {
  return <p className="mt-1 font-semibold text-cerulean-text">Click to see these deals</p>
}

/** A note in the middle of a chart with no data, such as "No deals won in the past 12 months". */
export function EmptyNote({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center">
      <p
        className={`rounded-control px-3 py-1.5 text-[13px] ${dark ? 'bg-midnight text-sea-mist' : 'bg-panel text-muted'}`}
      >
        {children}
      </p>
    </div>
  )
}

/** A legend entry: a swatch and its name, so color is never the only cue (VD-5). */
export function LegendItem({ swatch, children }: { swatch: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {swatch}
      {children}
    </span>
  )
}
