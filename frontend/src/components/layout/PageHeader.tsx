import type { ReactNode } from 'react'

/** The page title, a short line under it, and the main action on the right. */
export function PageHeader({
  title,
  subtitle,
  action,
  aside,
}: {
  title: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  aside?: ReactNode
}) {
  return (
    <div className="mb-6 flex items-end justify-between gap-6">
      <div className="min-w-0">
        <div className="flex items-baseline gap-4">
          <h1 className="truncate text-[28px] leading-tight font-semibold">{title}</h1>
          {aside}
        </div>
        {subtitle && <p className="mt-1 text-[13.5px] text-muted">{subtitle}</p>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  )
}
