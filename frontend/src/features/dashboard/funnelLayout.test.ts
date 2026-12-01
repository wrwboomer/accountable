import { describe, expect, it } from 'vitest'
import { type FunnelStage, funnelOutcome, funnelRows, sharePct } from './funnelLayout'

const part = (value_usd: number, count: number) => ({ value_usd, count })

// The sample data's funnel.
const SAMPLE: FunnelStage[] = [
  { stage: 'new', ...part(4_210_000, 35), open_here: part(470_000, 5), lost_here: part(0, 0) },
  { stage: 'qualified', ...part(3_740_000, 30), open_here: part(670_000, 5), lost_here: part(155_000, 3) },
  { stage: 'proposal', ...part(2_915_000, 22), open_here: part(755_000, 5), lost_here: part(225_000, 2) },
  { stage: 'negotiation', ...part(1_935_000, 15), open_here: part(765_000, 4), lost_here: part(90_000, 1) },
  { stage: 'won', ...part(1_080_000, 10), open_here: part(0, 0), lost_here: part(0, 0) },
]

describe('funnelRows', () => {
  it('makes each band as wide as the value that reached it, New the widest', () => {
    const rows = funnelRows(SAMPLE)
    expect(rows[0].widthPct).toBe(100)
    expect(rows[4].widthPct).toBeCloseTo((100 * 1_080_000) / 4_210_000)
    for (let i = 1; i < rows.length; i++) expect(rows[i].widthPct).toBeLessThan(rows[i - 1].widthPct)
  })

  it("makes each band's solid middle as wide as the next band, so the moved-on value flows into it", () => {
    const rows = funnelRows(SAMPLE)
    for (let i = 0; i < rows.length - 1; i++) {
      expect((rows[i].widthPct * rows[i].movedOnWidthPct) / 100).toBeCloseTo(rows[i + 1].widthPct)
    }
    expect(rows[4].movedOnWidthPct).toBe(100)
  })

  it('gives each stage its share of New, and the share and deals that moved on', () => {
    const rows = funnelRows(SAMPLE)
    expect(rows.map((r) => r.shareOfFirstPct)).toEqual([100, 89, 69, 46, 26])
    expect(rows.map((r) => r.movedOnPct)).toEqual([89, 78, 66, 56, null])
    expect(rows[2].movedOn).toEqual(part(1_935_000, 15))
    expect(rows[4].movedOn).toBeNull()
  })

  it('draws an empty funnel with no bands and 0% shares', () => {
    const nothing = part(0, 0)
    const empty = SAMPLE.map((s) => ({ ...s, ...nothing, open_here: nothing, lost_here: nothing }))
    const rows = funnelRows(empty)
    expect(rows.map((r) => r.widthPct)).toEqual([0, 0, 0, 0, 0])
    expect(rows.map((r) => r.movedOnWidthPct)).toEqual([0, 0, 0, 0, 0])
    expect(rows.map((r) => r.shareOfFirstPct)).toEqual([0, 0, 0, 0, 0])
    expect(rows.map((r) => r.movedOnPct)).toEqual([0, 0, 0, 0, null])
  })
})

describe('funnelOutcome', () => {
  it('splits the value that entered into won, still open and lost, which add up', () => {
    const outcome = funnelOutcome(SAMPLE)
    expect(outcome).toEqual({ entered: 4_210_000, won: 1_080_000, open: 2_660_000, lost: 470_000 })
    expect(outcome.won + outcome.open + outcome.lost).toBe(outcome.entered)
  })
})

describe('sharePct', () => {
  it('rounds to a whole percentage, and is 0 of nothing', () => {
    expect(sharePct(1_080_000, 4_210_000)).toBe(26)
    expect(sharePct(5, 0)).toBe(0)
  })
})
