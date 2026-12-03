import { createColumnHelper, tableFeatures, useTable } from '@tanstack/react-table'
import { ArrowDown, ArrowUp, Pencil, Search, Trash2 } from 'lucide-react'
import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { Placeholder } from '@/components/layout/Loading'
import { Tooltip } from '@/components/ui/menu'

export type TableColumn<T> = {
  id: string
  header: string
  cell: (row: T) => ReactNode
  /** Money, percentages, counts and dates are right-aligned. */
  align?: 'left' | 'right'
  sortable?: boolean
  width?: string
}

type ColumnMeta = { align: 'left' | 'right'; sortable: boolean; width?: string }

// Sorting and paging happen in the database, so the table only lays out columns and cells.
const features = tableFeatures({ columnMeta: {} as ColumnMeta })

type Props<T extends { id: number }> = {
  label: string
  columns: TableColumn<T>[]
  rows: T[]
  loading: boolean
  sort: string
  dir: 'asc' | 'desc'
  onSort: (column: string) => void
  onOpen: (row: T) => void
  onEdit: (row: T) => void
  onDelete: (row: T) => void
  rowName: (row: T) => string
}

/** A table whose rows open the record, each ending with Edit and Delete icon buttons. */
export function DataTable<T extends { id: number }>({
  label,
  columns,
  rows,
  loading,
  sort,
  dir,
  onSort,
  onOpen,
  onEdit,
  onDelete,
  rowName,
}: Props<T>) {
  const columnDefs = useMemo(() => {
    const helper = createColumnHelper<typeof features, T>()
    return columns.map((column) =>
      helper.display({
        id: column.id,
        header: column.header,
        cell: ({ row }) => column.cell(row.original),
        meta: { align: column.align ?? 'left', sortable: column.sortable ?? true, width: column.width },
      }),
    )
  }, [columns])

  const table = useTable({ features, columns: columnDefs, data: rows })

  return (
    <table className="w-full table-fixed border-collapse text-[14px]" aria-label={label}>
      <thead>
        {table.getHeaderGroups().map((group) => (
          <tr key={group.id} className="border-b border-divider">
            {group.headers.map((header) => {
              const meta = header.column.columnDef.meta as ColumnMeta
              const active = sort === header.column.id
              return (
                <th
                  key={header.id}
                  scope="col"
                  style={{ width: meta.width }}
                  aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}
                  className={`px-3 py-2.5 text-[12.5px] font-medium text-muted first:pl-5 ${meta.align === 'right' ? 'text-right' : 'text-left'}`}
                >
                  {meta.sortable ? (
                    <button
                      type="button"
                      onClick={() => onSort(header.column.id)}
                      className={`inline-flex items-center gap-1 hover:text-midnight ${active ? 'text-midnight' : ''} ${meta.align === 'right' ? 'flex-row-reverse' : ''}`}
                    >
                      {String(header.column.columnDef.header)}
                      {active &&
                        (dir === 'asc' ? <ArrowUp size={13} aria-hidden /> : <ArrowDown size={13} aria-hidden />)}
                    </button>
                  ) : (
                    String(header.column.columnDef.header)
                  )}
                </th>
              )
            })}
            <th scope="col" className="w-[92px] pr-5">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        ))}
      </thead>
      <tbody>
        {loading && rows.length === 0
          ? Array.from({ length: 8 }, (_, i) => (
              <tr key={i} className="border-b border-divider">
                <td colSpan={columns.length + 1} className="px-5 py-3">
                  <Placeholder className="h-5 w-full" />
                </td>
              </tr>
            ))
          : table.getRowModel().rows.map((row) => (
              <tr
                key={row.original.id}
                onClick={() => onOpen(row.original)}
                className="cursor-pointer border-b border-divider last:border-b-0 hover:bg-page/60"
              >
                {row.getAllCells().map((cell) => {
                  const meta = cell.column.columnDef.meta as ColumnMeta
                  return (
                    <td
                      key={cell.id}
                      className={`truncate px-3 py-2.5 first:pl-5 ${meta.align === 'right' ? 'text-right' : ''}`}
                    >
                      <table.FlexRender cell={cell} />
                    </td>
                  )
                })}
                <td className="pr-4 text-right whitespace-nowrap">
                  <RowButton label={`Edit ${rowName(row.original)}`} tip="Edit" onClick={() => onEdit(row.original)}>
                    <Pencil size={15} />
                  </RowButton>
                  <RowButton
                    label={`Delete ${rowName(row.original)}`}
                    tip="Delete"
                    onClick={() => onDelete(row.original)}
                  >
                    <Trash2 size={15} />
                  </RowButton>
                </td>
              </tr>
            ))}
      </tbody>
    </table>
  )
}

function RowButton({
  label,
  tip,
  onClick,
  children,
}: {
  label: string
  tip: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Tooltip label={tip}>
      <button
        type="button"
        aria-label={label}
        onClick={(event) => {
          event.stopPropagation()
          onClick()
        }}
        className="inline-grid size-8 place-items-center rounded-control text-muted hover:bg-midnight/5 hover:text-midnight"
      >
        {children}
      </button>
    </Tooltip>
  )
}

/** The toolbar's search box: it searches 250 ms after typing stops (SCR-2). */
export function SearchBox({
  value,
  placeholder,
  onSearch,
}: {
  value: string
  placeholder: string
  onSearch: (q: string) => void
}) {
  const [text, setText] = useState(value)
  const [followed, setFollowed] = useState(value)
  // The address holds the search without outer spaces. Keep a space the user has just typed
  // (they may be partway through a second word), and follow the address when it really changes,
  // such as on Back or Clear search.
  if (value !== followed) {
    setFollowed(value)
    if (text.trim() !== value) setText(value)
  }
  useEffect(() => {
    if (text.trim() === value) return
    const timer = setTimeout(() => onSearch(text.trim()), 250)
    return () => clearTimeout(timer)
  }, [text, value, onSearch])
  return (
    <label className="relative block w-72">
      <span className="sr-only">{placeholder}</span>
      <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
      <input
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={placeholder}
        className="h-9 w-full rounded-control border border-input bg-panel pr-3 pl-9 text-[14px] placeholder:text-mist-muted"
      />
    </label>
  )
}
