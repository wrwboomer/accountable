/** Gray placeholder shapes in the layout of the content while data loads. */
export function Placeholder({ className = '' }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-control bg-midnight/[0.06] ${className}`} />
}

export function PageLoading() {
  return (
    <div role="status" aria-label="Loading" className="space-y-6">
      <Placeholder className="h-9 w-64" />
      <div className="rounded-panel bg-panel p-6">
        {Array.from({ length: 8 }, (_, i) => (
          <Placeholder key={i} className="mb-3 h-7 w-full" />
        ))}
      </div>
    </div>
  )
}
