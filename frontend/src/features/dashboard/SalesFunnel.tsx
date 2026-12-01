import { type ReactNode, useState } from 'react'
import { plural, usd } from '@/lib/format'
import { useStageInfo } from '@/lib/queries'
import { STAGE_COLORS } from '@/lib/stages'
import type { Dashboard } from '@/lib/types'
import { ChartTarget, ChartTip, ClickHint, EmptyNote, useElementSize } from './chartParts'
import { drilldown } from './drilldown'
import { blockPath, flowPath, funnelLayout, sharePct } from './funnelLayout'
import { Panel, PanelHead } from './panel'

const SIZES = {
  /** Room above the blocks for the stage names, px. */
  top: 30,
  /** Room below the blocks for the value and share of New, px. */
  bottom: 48,
  /** Keeps a small stage visible (SCR-24), px. */
  minBlockHeight: 14,
  /** The share of each stage's slot taken by its block, as in the mockup; the rest is the curve. */
  blockShare: 0.56,
}
/** Space at the left for the highlight around the first stage, px. */
const INSET_PX = 6
const CORNER_PX = 6
/** How light the curve between stages is. */
const FLOW_OPACITY = 0.26

/** The sales funnel (SCR-24, Decision 8): value that reached each stage, read left to right.
 * Drawn by hand as SVG, since Recharts has no flowing funnel. Each stage opens the deals that
 * reached it. */
export function SalesFunnel({ funnel, className = '' }: { funnel: Dashboard['funnel']; className?: string }) {
  const { stageLabel } = useStageInfo()
  const [sizeRef, { width, height }] = useElementSize<HTMLDivElement>()
  const [active, setActive] = useState<number | null>(null)
  const { blocks, centerY } = funnelLayout(funnel, { ...SIZES, width: Math.max(0, width - INSET_PX), height })
  const entered = funnel[0]
  const won = funnel[funnel.length - 1]
  const activeBlock = active !== null ? blocks[active] : null
  const slotOf = (i: number) => ({ left: blocks[i].slotX, width: blocks[i].slotWidth })

  return (
    <Panel className={`flex flex-col ${className}`} label="Sales funnel">
      <PanelHead
        title="Sales funnel"
        sub="Value that reached each stage, past 12 months. Between stages, the share that moved on."
      />
      <div className="relative min-h-[300px] flex-1" ref={sizeRef}>
        {width > 0 && (
          <svg width={width} height={height} className="absolute inset-0" aria-hidden>
            {activeBlock && (
              <rect x={activeBlock.slotX} y={0} width={activeBlock.slotWidth} height={height} rx={8} className="fill-page" />
            )}
            <g transform={`translate(${INSET_PX},0)`}>
              {blocks.map((b, i) => {
                const color = STAGE_COLORS[b.stage].fill
                const next = blocks[i + 1]
                return (
                  <g key={b.stage}>
                    {next && (
                      <>
                        <path
                          d={flowPath(b.x + b.width, b.height, next.x, next.height, centerY)}
                          fill={color}
                          opacity={FLOW_OPACITY}
                        />
                        {b.value_usd > 0 && (
                          <text
                            x={(b.x + b.width + next.x) / 2}
                            y={centerY + 4}
                            textAnchor="middle"
                            className="fill-midnight font-mono text-[11px] font-semibold"
                          >
                            {b.movedOnPct}%
                          </text>
                        )}
                      </>
                    )}
                    <path
                      d={blockPath(
                        b.x,
                        centerY - b.height / 2,
                        b.width,
                        b.height,
                        i === 0 ? CORNER_PX : 0,
                        next ? 0 : CORNER_PX,
                      )}
                      fill={color}
                    />
                    <rect x={b.x} y={SIZES.top - 22} width={8} height={8} rx={2} fill={color} />
                    <text x={b.x + 13} y={SIZES.top - 14} className="fill-midnight text-[13px] font-semibold">
                      {stageLabel(b.stage)}
                    </text>
                    <text x={b.x} y={height - SIZES.bottom + 24} className="fill-midnight font-mono text-[13px] font-medium">
                      {usd(b.value_usd)}
                    </text>
                    <text x={b.x} y={height - SIZES.bottom + 41} className="fill-muted text-[12px]">
                      {b.shareOfFirstPct}% of {stageLabel(funnel[0].stage)}
                    </text>
                  </g>
                )
              })}
            </g>
          </svg>
        )}
        {entered.value_usd === 0 && <EmptyNote>No deals open now or closed in the past 12 months</EmptyNote>}
        {width > 0 &&
          blocks.map((b, i) => (
            <ChartTarget
              key={b.stage}
              to={b.count > 0 ? drilldown.reached(b.stage) : undefined}
              label={`Reached ${stageLabel(b.stage)}: ${usd(b.value_usd)} from ${plural(b.count, 'deal')}. Show these deals.`}
              style={{ left: b.slotX, width: b.slotWidth, top: 0, height }}
              onActive={(on) => setActive((current) => (on ? i : current === i ? null : current))}
            />
          ))}
        {activeBlock && active !== null && (
          <ChartTip slot={slotOf(active)} top={SIZES.top + 4}>
            <p className="text-muted">
              Reached {stageLabel(activeBlock.stage)}, {plural(activeBlock.count, 'deal')}
            </p>
            <p className="font-mono text-[13px] font-semibold">{usd(activeBlock.value_usd)}</p>
            {activeBlock.count > 0 && <ClickHint />}
          </ChartTip>
        )}
      </div>
      <p className="mt-2 border-t border-divider pt-3.5 text-[13px] leading-[18px] text-muted">
        {entered.value_usd > 0 ? (
          <>
            Of the <Money>{usd(entered.value_usd)}</Money> that entered the funnel, <Money>{usd(won.value_usd)}</Money>{' '}
            (<Money>{sharePct(won.value_usd, entered.value_usd)}%</Money>) was won.
          </>
        ) : (
          'No deals have entered the funnel yet.'
        )}
      </p>
    </Panel>
  )
}

function Money({ children }: { children: ReactNode }) {
  return <b className="font-mono font-medium text-midnight">{children}</b>
}
