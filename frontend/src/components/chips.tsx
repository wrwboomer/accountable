import { useStageInfo } from '@/lib/queries'
import { STAGE_COLORS, STATUS_COLORS } from '@/lib/stages'
import type { StageId, StatusId } from '@/lib/types'

const PILL = 'inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11.5px] leading-4 font-medium'

/** A solid pill in the stage's color with the brand's paired text color. */
export function StageChip({ stage }: { stage: StageId }) {
  const { stageLabel } = useStageInfo()
  const swatch = STAGE_COLORS[stage]
  return (
    <span className={PILL} style={{ background: swatch.chip, color: swatch.chipText }}>
      {stageLabel(stage)}
    </span>
  )
}

export function StatusChip({ status }: { status: StatusId }) {
  const { statusLabel } = useStageInfo()
  const swatch = STATUS_COLORS[status]
  return (
    <span className={PILL} style={{ background: swatch.chip, color: swatch.chipText }}>
      {statusLabel(status)}
    </span>
  )
}

export function LateChip({ className = '' }: { className?: string }) {
  return <span className={`${PILL} bg-raspberry-strong text-white ${className}`}>Late</span>
}
