import { COLORS, isOpen, STAGE_COLORS, STATUS_COLORS } from './stages'

test('every stage has its color from Decision 1', () => {
  expect(STAGE_COLORS.new.fill).toBe(COLORS.cerulean)
  expect(STAGE_COLORS.qualified.fill).toBe(COLORS.marigold)
  expect(STAGE_COLORS.proposal.fill).toBe(COLORS.coral)
  expect(STAGE_COLORS.negotiation.fill).toBe(COLORS.midnight)
  expect(STAGE_COLORS.won.fill).toBe(COLORS.seaGreen)
  expect(STAGE_COLORS.lost.chip).toBe(COLORS.seaMist)
})

test('chips pair each color with readable text', () => {
  expect(STAGE_COLORS.new).toMatchObject({ chip: COLORS.ceruleanStrong, chipText: COLORS.white })
  expect(STAGE_COLORS.negotiation.chipText).toBe(COLORS.white)
  for (const stage of ['qualified', 'proposal', 'won', 'lost'] as const) {
    expect(STAGE_COLORS[stage].chipText).toBe(COLORS.midnight)
  }
})

test('statuses match the stages, and Raspberry is kept for alerts', () => {
  expect(STATUS_COLORS.lead).toBe(STAGE_COLORS.new)
  expect(STATUS_COLORS.qualified).toBe(STAGE_COLORS.qualified)
  expect(STATUS_COLORS.customer).toBe(STAGE_COLORS.won)
  const used = [...Object.values(STAGE_COLORS), ...Object.values(STATUS_COLORS)].flatMap((s) => [s.fill, s.chip])
  expect(used).not.toContain(COLORS.raspberry)
})

test('open and closed stages', () => {
  expect(isOpen('negotiation')).toBe(true)
  expect(isOpen('won')).toBe(false)
  expect(isOpen('lost')).toBe(false)
})
