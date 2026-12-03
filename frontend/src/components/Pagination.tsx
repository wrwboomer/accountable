import { ChevronLeft, ChevronRight } from 'lucide-react'
import { count, plural } from '@/lib/format'

/** Up to seven page numbers, with gaps shown as an ellipsis. */
export function pageNumbers(page: number, pages: number): (number | 'gap')[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1)
  const middle = [page - 1, page, page + 1].filter((p) => p > 1 && p < pages)
  const result: (number | 'gap')[] = [1]
  if (middle[0] > 2) result.push('gap')
  result.push(...middle)
  if (middle[middle.length - 1] < pages - 1) result.push('gap')
  result.push(pages)
  return result
}

type Props = {
  page: number
  pageSize: number
  total: number
  /** One record, such as "deal". The summary adds an s for any other number. */
  noun: string
  filtered?: boolean
  onPage: (page: number) => void
}

/** "1–25 of 312" with Previous, page numbers and Next. */
export function Pagination({ page, pageSize, total, noun, filtered, onPage }: Props) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1
  const last = Math.min(total, page * pageSize)
  const summary = filtered
    ? `${count(first)}–${count(last)} of ${plural(total, noun)} matching these filters`
    : `${count(first)}–${count(last)} of ${count(total)}`
  const step =
    'inline-flex h-8 items-center gap-1 rounded-control px-2.5 text-[13px] font-medium text-midnight hover:bg-midnight/5 disabled:text-mist-muted disabled:hover:bg-transparent'
  return (
    <nav aria-label="Pages" className="flex items-center justify-between border-t border-divider px-5 py-3">
      <p className="tabular text-[13px] text-muted" data-testid="table-summary">
        {summary}
      </p>
      {pages > 1 && (
        <div className="flex items-center gap-1">
          <button type="button" className={step} disabled={page <= 1} onClick={() => onPage(page - 1)}>
            <ChevronLeft size={15} /> Previous
          </button>
          {pageNumbers(page, pages).map((p, i) =>
            p === 'gap' ? (
              <span key={`gap-${i}`} className="px-1 text-muted">
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                aria-current={p === page ? 'page' : undefined}
                aria-label={`Page ${p}`}
                onClick={() => onPage(p)}
                className={`tabular h-8 min-w-8 rounded-control px-2 text-[13px] font-medium ${p === page ? 'bg-midnight text-white' : 'text-midnight hover:bg-midnight/5'}`}
              >
                {p}
              </button>
            ),
          )}
          <button type="button" className={step} disabled={page >= pages} onClick={() => onPage(page + 1)}>
            Next <ChevronRight size={15} />
          </button>
        </div>
      )}
    </nav>
  )
}
