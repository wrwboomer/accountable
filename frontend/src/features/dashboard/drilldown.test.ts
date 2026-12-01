import { describe, expect, it } from 'vitest'
import { readTableState, writeTableState } from '@/lib/tableState'
import { drilldown } from './drilldown'

const window = { start: '2025-12-01', end: '2026-11-30' }
const october = { start: '2026-10-01', end: '2026-10-31' }
// The Deals table's own settings, so these tests also prove the table reads each address.
const DEALS = { defaultSort: 'name', filterKeys: ['stage', 'close_from', 'close_to', 'reached', 'stopped_at'] }

function filtersOf(address: string) {
  const [path, query] = address.split('?')
  expect(path).toBe('/deals')
  return readTableState(new URLSearchParams(query), DEALS).filters
}

describe('drilldown', () => {
  it('Revenue won: Won deals closed in the past 12 months', () => {
    expect(drilldown.revenueWon(window)).toBe('/deals?stage=won&close_from=2025-12-01&close_to=2026-11-30')
    expect(filtersOf(drilldown.revenueWon(window))).toEqual({
      stage: ['won'],
      close_from: ['2025-12-01'],
      close_to: ['2026-11-30'],
    })
  })

  it('Open pipeline and Expected revenue: the four open stages', () => {
    expect(drilldown.openDeals()).toBe('/deals?stage=new&stage=qualified&stage=proposal&stage=negotiation')
    expect(filtersOf(drilldown.openDeals())).toEqual({ stage: ['new', 'qualified', 'proposal', 'negotiation'] })
  })

  it('Win rate: Won and Lost deals closed in the past 12 months', () => {
    expect(drilldown.winRate(window)).toBe(
      '/deals?stage=won&stage=lost&close_from=2025-12-01&close_to=2026-11-30',
    )
  })

  it('A month: Won deals, or Lost deals, closed that month', () => {
    expect(drilldown.month(october, 'won')).toBe('/deals?stage=won&close_from=2026-10-01&close_to=2026-10-31')
    expect(drilldown.month(october, 'lost')).toBe('/deals?stage=lost&close_from=2026-10-01&close_to=2026-10-31')
  })

  it('A stage row: that stage', () => {
    expect(drilldown.stage('proposal')).toBe('/deals?stage=proposal')
  })

  it('A funnel stage: deals that reached it', () => {
    expect(drilldown.reached('negotiation')).toBe('/deals?reached=negotiation')
    expect(filtersOf(drilldown.reached('negotiation'))).toEqual({ reached: ['negotiation'] })
  })

  it("A funnel stage's open or lost part: deals that went no further, still open or lost", () => {
    expect(drilldown.openHere('proposal')).toBe(
      '/deals?stage=new&stage=qualified&stage=proposal&stage=negotiation&stopped_at=proposal',
    )
    expect(filtersOf(drilldown.openHere('proposal'))).toEqual({
      stage: ['new', 'qualified', 'proposal', 'negotiation'],
      stopped_at: ['proposal'],
    })
    expect(drilldown.lostHere('proposal')).toBe('/deals?stage=lost&stopped_at=proposal')
    expect(filtersOf(drilldown.lostHere('proposal'))).toEqual({ stage: ['lost'], stopped_at: ['proposal'] })
  })

  it('writes each address the way the Deals table itself would', () => {
    const addresses = [
      drilldown.revenueWon(window),
      drilldown.openDeals(),
      drilldown.winRate(window),
      drilldown.month(october, 'lost'),
      drilldown.stage('new'),
      drilldown.reached('won'),
      drilldown.openHere('new'),
      drilldown.lostHere('negotiation'),
    ]
    for (const address of addresses) {
      const query = address.split('?')[1]
      expect(String(writeTableState(readTableState(new URLSearchParams(query), DEALS), DEALS))).toBe(query)
    }
  })
})
