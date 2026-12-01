import { Tooltip as TooltipPrimitive } from 'radix-ui'
import type { ReactElement, ReactNode } from 'react'
import { ClickHint } from './chartParts'

/** A white dashboard panel, named for screen readers. */
export function Panel({ label, className = '', children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <section aria-label={label} className={`rounded-panel bg-panel p-6 ${className}`}>
      {children}
    </section>
  )
}

/** A panel's title, a short line under it, and anything at the right, such as a link. */
export function PanelHead({ title, sub, aside }: { title: string; sub?: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-[15px] leading-[22px] font-semibold">{title}</h2>
        {sub && <p className="text-[13px] leading-[18px] text-pretty text-muted">{sub}</p>}
      </div>
      {aside}
    </div>
  )
}

type Figure = { label: string; value: string }

/** The two totals at the foot of a panel. */
export function Totals({ left, right }: { left: Figure; right: Figure }) {
  return (
    <dl className="mt-auto flex justify-between border-t border-divider pt-3.5">
      {[left, right].map((figure, i) => (
        <div key={figure.label} className={i === 1 ? 'text-right' : ''}>
          <dt className="text-[12px] text-muted">{figure.label}</dt>
          <dd className="font-mono text-[16px] leading-[22px] font-medium">{figure.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** The tooltip for a clickable figure or row: what it counts, then "Click to see these deals". */
export function ClickTooltip({ text, children }: { text: string; children: ReactElement }) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side="top"
          align="start"
          sideOffset={6}
          className="z-50 rounded-control bg-panel px-3 py-2.5 text-[12px] leading-[18px] text-midnight shadow-[0_2px_10px_rgb(7_59_76/0.18)]"
        >
          <p className="text-muted">{text}</p>
          <ClickHint />
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  )
}
