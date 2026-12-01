// Stage and status colors: the one place for Decision 1. Stage and status names, their order and
// usual probabilities come from /api/meta, so the backend stays the only source for those.
import type { StageId, StatusId } from './types'

export const COLORS = {
  midnight: '#073B4C',
  seaMist: '#CDD8DB',
  mistMuted: '#9FB6BD',
  mutedInk: '#4C727E',
  seaGreen: '#06D6A0',
  seaGreenText: '#047D5E',
  marigold: '#FFC145',
  marigoldText: '#8A6825',
  coral: '#F78C6B',
  coralText: '#A15B46',
  cerulean: '#118AB2',
  ceruleanStrong: '#107EA3',
  ceruleanText: '#0F7799',
  raspberry: '#EF476F',
  raspberryStrong: '#C43A5B',
  lostGray: '#A8BAC0',
  white: '#FFFFFF',
} as const

type Swatch = {
  /** Bars, squares and chart fills. */
  fill: string
  /** A solid chip: its background and the brand's paired text color. */
  chip: string
  chipText: string
}

export const STAGE_COLORS: Record<StageId, Swatch> = {
  new: { fill: COLORS.cerulean, chip: COLORS.ceruleanStrong, chipText: COLORS.white },
  qualified: { fill: COLORS.marigold, chip: COLORS.marigold, chipText: COLORS.midnight },
  proposal: { fill: COLORS.coral, chip: COLORS.coral, chipText: COLORS.midnight },
  negotiation: { fill: COLORS.midnight, chip: COLORS.midnight, chipText: COLORS.white },
  won: { fill: COLORS.seaGreen, chip: COLORS.seaGreen, chipText: COLORS.midnight },
  lost: { fill: COLORS.lostGray, chip: COLORS.seaMist, chipText: COLORS.midnight },
}

export const STATUS_COLORS: Record<StatusId, Swatch> = {
  lead: STAGE_COLORS.new,
  qualified: STAGE_COLORS.qualified,
  customer: STAGE_COLORS.won,
}

export const OPEN_STAGES: StageId[] = ['new', 'qualified', 'proposal', 'negotiation']

export function isOpen(stage: StageId): boolean {
  return OPEN_STAGES.includes(stage)
}
