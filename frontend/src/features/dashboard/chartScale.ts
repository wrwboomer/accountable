// Dollar axes for the dashboard charts: round gridline steps, and a top with room above the tallest
// point so it doesn't touch the edge.

/** The step used when a chart has no data, so it still shows an axis. */
const EMPTY_STEP_USD = 100_000

/** Gridline steps are 1, 2, 2.5 or 5 times a power of ten, such as $50K or $100K. */
const NICE_MULTIPLES = [1, 2, 2.5, 5, 10]

/** The smallest round step that is at least `rough`. */
export function niceStep(rough: number): number {
  if (!(rough > 0)) return EMPTY_STEP_USD
  const power = 10 ** Math.floor(Math.log10(rough))
  return NICE_MULTIPLES.map((m) => m * power).find((step) => step >= rough)!
}

/** The next half step above the largest value, and at least one full step. */
export function axisEnd(largest: number, step: number): number {
  const half = step / 2
  return Math.max(step, (Math.floor(largest / half) + 1) * half)
}

/** One side of an axis: from 0 up to `end`, a gridline at each step (0 left out). */
function gridlines(end: number, step: number): number[] {
  const lines: number[] = []
  for (let v = step; v <= end; v += step) lines.push(v)
  return lines
}

/** An axis from $0 for a line chart: at most `maxSteps` gridlines above $0. */
export function valueAxis(largest: number, maxSteps: number): { top: number; ticks: number[] } {
  const step = niceStep(largest / maxSteps)
  const top = axisEnd(largest, step)
  return { top, ticks: [0, ...gridlines(top, step)] }
}

/** An axis with values above and below a center line, on one scale: won above, lost below.
 * The gridlines are shared by both sides; the center line itself is drawn on its own. */
export function divergingAxis(
  largestAbove: number,
  largestBelow: number,
  maxSteps: number,
): { top: number; bottom: number; ticks: number[] } {
  const step = niceStep((largestAbove + largestBelow) / maxSteps)
  const top = axisEnd(largestAbove, step)
  const bottom = axisEnd(largestBelow, step)
  return {
    top,
    bottom,
    ticks: [
      ...gridlines(bottom, step)
        .map((v) => -v)
        .reverse(),
      ...gridlines(top, step),
    ],
  }
}

export type Slot = { left: number; width: number }

/** Each category's slot across a chart, from the middle of each category: halfway to the one
 * before and halfway to the one after. The first and last slots reach as far out on their open
 * side, but stay within the chart. */
export function slots(centers: number[], chartWidth: number): Slot[] {
  return centers.map((center, i) => {
    const before = centers[i - 1]
    const after = centers[i + 1]
    const gap = after !== undefined ? after - center : before !== undefined ? center - before : 2 * center
    const left = Math.max(0, center - (before !== undefined ? (center - before) / 2 : gap / 2))
    const right = Math.min(chartWidth, center + (after !== undefined ? (after - center) / 2 : gap / 2))
    return { left, width: right - left }
  })
}
