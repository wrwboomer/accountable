// The sales funnel's shape (SCR-24), worked out apart from the drawing so it can be tested.
// Read left to right: each stage is a block as tall as the value that reached it, centered on one
// line, joined to the next stage by a curve that narrows to the next block.
import type { StageId } from '@/lib/types'

export type FunnelStage = { stage: StageId; value_usd: number; count: number }

export type FunnelBlock = FunnelStage & {
  /** The stage's slot: its block, then the curve to the next stage. */
  slotX: number
  slotWidth: number
  /** The solid block. */
  x: number
  width: number
  height: number
  /** Share of the first stage's value that reached this stage, as a whole percentage. */
  shareOfFirstPct: number
  /** Share of this stage's value that moved on to the next stage; null for the last stage. */
  movedOnPct: number | null
}

export type FunnelSizes = {
  width: number
  height: number
  /** Room above the blocks for the stage names, px. */
  top: number
  /** Room below the blocks for the values and shares, px. */
  bottom: number
  /** Keeps a small stage visible, px (SCR-24). */
  minBlockHeight: number
  /** The share of each slot taken by the block; the rest is the curve, as in the mockup. */
  blockShare: number
}

export function sharePct(part: number, whole: number): number {
  return whole > 0 ? Math.round((100 * part) / whole) : 0
}

export function funnelLayout(stages: FunnelStage[], sizes: FunnelSizes) {
  const slotWidth = sizes.width / stages.length
  const tallest = Math.max(0, sizes.height - sizes.top - sizes.bottom)
  const first = stages[0]?.value_usd ?? 0
  const blocks: FunnelBlock[] = stages.map((stage, i) => {
    const next = stages[i + 1]
    return {
      ...stage,
      slotX: i * slotWidth,
      slotWidth,
      x: i * slotWidth,
      width: slotWidth * sizes.blockShare,
      height: Math.max(sizes.minBlockHeight, first > 0 ? (tallest * stage.value_usd) / first : 0),
      shareOfFirstPct: sharePct(stage.value_usd, first),
      movedOnPct: next ? sharePct(next.value_usd, stage.value_usd) : null,
    }
  })
  return { blocks, centerY: sizes.top + tallest / 2 }
}

/** A block with rounded outer corners: left on the first stage, right on the last. */
export function blockPath(x: number, y: number, w: number, h: number, roundLeft: number, roundRight: number) {
  const l = roundLeft
  const r = roundRight
  return [
    `M${x + l},${y}`,
    `H${x + w - r}`,
    `Q${x + w},${y} ${x + w},${y + r}`,
    `V${y + h - r}`,
    `Q${x + w},${y + h} ${x + w - r},${y + h}`,
    `H${x + l}`,
    `Q${x},${y + h} ${x},${y + h - l}`,
    `V${y + l}`,
    `Q${x},${y} ${x + l},${y}`,
    'Z',
  ].join(' ')
}

/** The curve from the right edge of one block to the left edge of the next, both centered on `cy`. */
export function flowPath(fromX: number, fromHeight: number, toX: number, toHeight: number, cy: number) {
  const mid = (fromX + toX) / 2
  const fromTop = cy - fromHeight / 2
  const toTop = cy - toHeight / 2
  const fromBottom = cy + fromHeight / 2
  const toBottom = cy + toHeight / 2
  return [
    `M${fromX},${fromTop}`,
    `C${mid},${fromTop} ${mid},${toTop} ${toX},${toTop}`,
    `V${toBottom}`,
    `C${mid},${toBottom} ${mid},${fromBottom} ${fromX},${fromBottom}`,
    'Z',
  ].join(' ')
}
