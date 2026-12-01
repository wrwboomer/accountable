import { describe, expect, it } from 'vitest'
import { type FunnelStage, funnelLayout, sharePct } from './funnelLayout'

// The sample data's funnel.
const SAMPLE: FunnelStage[] = [
  { stage: 'new', value_usd: 4_210_000, count: 35 },
  { stage: 'qualified', value_usd: 3_740_000, count: 30 },
  { stage: 'proposal', value_usd: 2_915_000, count: 22 },
  { stage: 'negotiation', value_usd: 1_935_000, count: 15 },
  { stage: 'won', value_usd: 1_080_000, count: 10 },
]
const SIZES = { width: 500, height: 300, top: 30, bottom: 50, minBlockHeight: 14, blockShare: 0.56 }

describe('funnelLayout', () => {
  it('makes each block as tall as the value that reached it, New the tallest', () => {
    const { blocks, centerY } = funnelLayout(SAMPLE, SIZES)
    expect(blocks[0].height).toBe(220)
    expect(blocks[4].height).toBeCloseTo((220 * 1_080_000) / 4_210_000)
    expect(centerY).toBe(140)
    for (let i = 1; i < blocks.length; i++) expect(blocks[i].height).toBeLessThan(blocks[i - 1].height)
  })

  it('puts the stages side by side, each block taking part of its slot', () => {
    const { blocks } = funnelLayout(SAMPLE, SIZES)
    expect(blocks.map((b) => b.slotX)).toEqual([0, 100, 200, 300, 400])
    expect(blocks[2]).toMatchObject({ x: 200, slotWidth: 100 })
    expect(blocks[2].width).toBeCloseTo(56)
  })

  it('gives each stage its share of New, and the share that moved on to the next stage', () => {
    const { blocks } = funnelLayout(SAMPLE, SIZES)
    expect(blocks.map((b) => b.shareOfFirstPct)).toEqual([100, 89, 69, 46, 26])
    expect(blocks.map((b) => b.movedOnPct)).toEqual([89, 78, 66, 56, null])
  })

  it('keeps a small stage visible', () => {
    const { blocks } = funnelLayout([SAMPLE[0], { stage: 'won', value_usd: 10_000, count: 1 }], SIZES)
    expect(blocks[1].height).toBe(14)
  })

  it('draws an empty funnel at the smallest height, with 0% shares', () => {
    const empty = SAMPLE.map((s) => ({ ...s, value_usd: 0, count: 0 }))
    const { blocks } = funnelLayout(empty, SIZES)
    expect(blocks.map((b) => b.height)).toEqual([14, 14, 14, 14, 14])
    expect(blocks.map((b) => b.shareOfFirstPct)).toEqual([0, 0, 0, 0, 0])
    expect(blocks.map((b) => b.movedOnPct)).toEqual([0, 0, 0, 0, null])
  })
})

describe('sharePct', () => {
  it('rounds to a whole percentage, and is 0 of nothing', () => {
    expect(sharePct(1_080_000, 4_210_000)).toBe(26)
    expect(sharePct(5, 0)).toBe(0)
  })
})
