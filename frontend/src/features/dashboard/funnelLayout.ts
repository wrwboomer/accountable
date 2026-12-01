// The sales funnel's shape (SCR-24), worked out apart from the drawing so it can be tested.
// Read top to bottom: each stage is a centered band as wide as the value that reached it. The
// band's solid middle is the value that moved on to the next stage, so it sits right above the next
// band; its light ends are the value that went no further, still open there or lost there.
import type { StageId } from '@/lib/types'

export type FunnelPart = { value_usd: number; count: number }

/** One stage as the dashboard sends it: what reached it, and of the deals that went no further,
 * those still open and those lost. */
export type FunnelStage = FunnelPart & { stage: StageId; open_here: FunnelPart; lost_here: FunnelPart }

export type FunnelRow = FunnelStage & {
  /** The band's width, as a percentage of the first stage's band. */
  widthPct: number
  /** The solid middle, as a percentage of the band's own width; the light ends share the rest. */
  movedOnWidthPct: number
  /** Share of the first stage's value that reached this stage, as a whole percentage. */
  shareOfFirstPct: number
  /** Share of this stage's value that moved on to the next stage; null for the last stage. */
  movedOnPct: number | null
  /** The deals that moved on to the next stage; null for the last stage. */
  movedOn: FunnelPart | null
}

export function sharePct(part: number, whole: number): number {
  return whole > 0 ? Math.round((100 * part) / whole) : 0
}

export function funnelRows(stages: FunnelStage[]): FunnelRow[] {
  const first = stages[0]?.value_usd ?? 0
  return stages.map((stage, i) => {
    const next = stages[i + 1]
    const stopped = stage.open_here.value_usd + stage.lost_here.value_usd
    return {
      ...stage,
      widthPct: first > 0 ? (100 * stage.value_usd) / first : 0,
      movedOnWidthPct: stage.value_usd > 0 ? 100 - (100 * stopped) / stage.value_usd : 0,
      shareOfFirstPct: sharePct(stage.value_usd, first),
      movedOnPct: next ? sharePct(next.value_usd, stage.value_usd) : null,
      movedOn: next ? { value_usd: next.value_usd, count: next.count } : null,
    }
  })
}

/** Where the value that entered the funnel ended up: won, still open, or lost. */
export function funnelOutcome(stages: FunnelStage[]) {
  const sum = (part: 'open_here' | 'lost_here') => stages.reduce((total, s) => total + s[part].value_usd, 0)
  return {
    entered: stages[0]?.value_usd ?? 0,
    won: stages[stages.length - 1]?.value_usd ?? 0,
    open: sum('open_here'),
    lost: sum('lost_here'),
  }
}
