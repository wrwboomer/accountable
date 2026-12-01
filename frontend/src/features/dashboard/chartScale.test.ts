import { describe, expect, it } from 'vitest'
import { axisEnd, divergingAxis, niceStep, slots, valueAxis } from './chartScale'

describe('niceStep', () => {
  it('rounds up to 1, 2, 2.5 or 5 times a power of ten', () => {
    expect(niceStep(85_000)).toBe(100_000)
    expect(niceStep(55_000)).toBe(100_000)
    expect(niceStep(44_000)).toBe(50_000)
    expect(niceStep(21_000)).toBe(25_000)
    expect(niceStep(1_500)).toBe(2_000)
    expect(niceStep(100_000)).toBe(100_000)
  })

  it('uses $100K when there is nothing to show', () => {
    expect(niceStep(0)).toBe(100_000)
  })
})

describe('axisEnd', () => {
  it('leaves room above the largest value', () => {
    expect(axisEnd(220_000, 100_000)).toBe(250_000)
    expect(axisEnd(200_000, 100_000)).toBe(250_000)
    expect(axisEnd(120_000, 100_000)).toBe(150_000)
  })

  it('is at least one step, so an empty side still has a gridline', () => {
    expect(axisEnd(0, 100_000)).toBe(100_000)
    expect(axisEnd(30_000, 100_000)).toBe(100_000)
  })
})

describe('valueAxis', () => {
  it('fits the sample revenue: $0 to $250K with lines at each $100K', () => {
    expect(valueAxis(220_000, 4)).toEqual({ top: 250_000, ticks: [0, 100_000, 200_000] })
  })

  it('keeps an axis with no revenue', () => {
    expect(valueAxis(0, 4)).toEqual({ top: 100_000, ticks: [0, 100_000] })
  })

  it('scales to millions', () => {
    expect(valueAxis(3_400_000, 4)).toEqual({ top: 3_500_000, ticks: [0, 1_000_000, 2_000_000, 3_000_000] })
  })
})

describe('divergingAxis', () => {
  it('fits the sample won and lost values on one $100K scale', () => {
    expect(divergingAxis(220_000, 120_000, 4)).toEqual({
      top: 250_000,
      bottom: 150_000,
      ticks: [-100_000, 100_000, 200_000],
    })
  })

  it('keeps both sides with nothing lost or nothing at all', () => {
    expect(divergingAxis(150_000, 0, 4)).toEqual({
      top: 175_000,
      bottom: 50_000,
      ticks: [-50_000, 50_000, 100_000, 150_000],
    })
    expect(divergingAxis(0, 0, 4)).toEqual({ top: 100_000, bottom: 100_000, ticks: [-100_000, 100_000] })
  })
})

describe('slots', () => {
  it('splits a bar chart into equal slots, one per month', () => {
    expect(slots([20, 60, 100], 120)).toEqual([
      { left: 0, width: 40 },
      { left: 40, width: 40 },
      { left: 80, width: 40 },
    ])
  })

  it('centers a slot on each point of a line chart, reaching past the ends within the chart', () => {
    expect(slots([50, 90, 130], 140)).toEqual([
      { left: 30, width: 40 },
      { left: 70, width: 40 },
      { left: 110, width: 30 },
    ])
  })
})
