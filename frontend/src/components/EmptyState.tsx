import type { ReactNode } from 'react'

/** A headline in Instrument Serif, one line on what goes here, and the add button. */
export function EmptyState({
  headline,
  line,
  action,
}: {
  headline: string
  line: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <p className="font-serif text-[22px] text-midnight">{headline}</p>
      <p className="mt-1.5 max-w-md text-[14px] text-muted">{line}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
