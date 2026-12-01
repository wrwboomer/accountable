import { Link } from 'react-router'
import { plural, usd } from '@/lib/format'
import { useStageInfo } from '@/lib/queries'
import { STAGE_COLORS } from '@/lib/stages'
import type { Dashboard } from '@/lib/types'
import { drilldown } from './drilldown'
import { ClickTooltip, Panel, PanelHead, Totals } from './panel'

/** How light the full-value part of each bar is; the solid part is the expected revenue. */
const VALUE_TINT_OPACITY = 0.3

/** Open pipeline by stage (SCR-23): each open stage's value, with its expected revenue as the
 * darker part of the bar. Each row opens that stage's deals. */
export function PipelineByStage({
  stages,
  open,
  className = '',
}: {
  stages: Dashboard['by_stage']
  open: Dashboard['open_pipeline']
  className?: string
}) {
  const { stageLabel } = useStageInfo()
  const largest = Math.max(0, ...stages.map((s) => s.value_usd))
  const widthPct = (value: number) => (largest > 0 ? (100 * value) / largest : 0)

  return (
    <Panel className={`flex flex-col ${className}`} label="Open pipeline by stage">
      <PanelHead
        title="Open pipeline by stage"
        sub="The darker part is the expected revenue"
        aside={
          <Link to="/pipeline" className="text-[13px] font-medium whitespace-nowrap text-cerulean-text hover:underline">
            Open the pipeline
          </Link>
        }
      />
      <ul className="mb-4">
        {stages.map((s) => {
          const label = stageLabel(s.stage)
          const color = STAGE_COLORS[s.stage].fill
          return (
            <li key={s.stage} className="border-t border-divider first:border-t-0">
              <ClickTooltip text={`${label} deals`}>
                <Link
                  to={drilldown.stage(s.stage)}
                  aria-label={`${label}: ${plural(s.count, 'deal')}, ${usd(s.value_usd)}, expected revenue ${usd(s.expected_revenue_usd)}. Show these deals.`}
                  className="-mx-3 block rounded-control px-3 py-[11px] transition-colors duration-150 hover:bg-midnight/[0.035] focus-visible:bg-midnight/[0.035]"
                >
                  <span className="mb-2 flex items-baseline justify-between">
                    <span className="flex items-center gap-2 font-medium">
                      <i aria-hidden className="size-2 shrink-0 rounded-[2px]" style={{ background: color }} />
                      {label}
                      <span className="text-[13px] font-normal text-muted">{plural(s.count, 'deal')}</span>
                    </span>
                    <span className="font-mono text-[14px] font-medium">{usd(s.value_usd)}</span>
                  </span>
                  <span aria-hidden className="relative block h-2.5 overflow-hidden rounded-[3px] bg-page">
                    <i
                      className="absolute inset-y-0 left-0 rounded-[3px]"
                      style={{ width: `${widthPct(s.value_usd)}%`, background: color, opacity: VALUE_TINT_OPACITY }}
                    />
                    <i
                      className="absolute inset-y-0 left-0 rounded-[3px]"
                      style={{ width: `${widthPct(s.expected_revenue_usd)}%`, background: color }}
                    />
                  </span>
                  <span className="mt-1.5 flex justify-between text-[12px] text-muted">
                    <span>Expected revenue</span>
                    <span className="font-mono">{usd(s.expected_revenue_usd)}</span>
                  </span>
                </Link>
              </ClickTooltip>
            </li>
          )
        })}
      </ul>
      <Totals
        left={{ label: 'Open pipeline', value: usd(open.value_usd) }}
        right={{ label: 'Expected revenue', value: usd(open.expected_revenue_usd) }}
      />
    </Panel>
  )
}
