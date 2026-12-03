import type { ReactNode } from 'react'

/** A record page's header: name, chips, a line under it, and the actions on the right. */
export function RecordHeader({
  title,
  chips,
  subtitle,
  actions,
}: {
  title: string
  chips?: ReactNode
  subtitle?: ReactNode
  actions: ReactNode
}) {
  return (
    <div className="mb-6 flex items-end justify-between gap-6">
      <div className="min-w-0">
        <div className="flex items-center gap-3">
          <h1 className="truncate text-[28px] leading-tight font-semibold">{title}</h1>
          {chips}
        </div>
        {subtitle && (
          <div className="mt-1 flex flex-wrap items-center gap-x-3 text-[13.5px] text-muted">{subtitle}</div>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">{actions}</div>
    </div>
  )
}

/** A white, rounded panel with a title and an optional action at the right. */
export function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-panel bg-panel p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

/** A figure in a white panel: label above, the value in JetBrains Mono. */
export function Figure({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-panel bg-panel px-6 py-5">
      <div className="text-[12.5px] text-muted">{label}</div>
      <div className="mt-1 font-mono text-[20px] font-medium">{value}</div>
    </div>
  )
}
