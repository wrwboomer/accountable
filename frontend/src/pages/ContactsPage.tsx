import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { StatusChip } from '@/components/chips'
import { DataTable, SearchBox, type TableColumn } from '@/components/DataTable'
import { DeleteDialog, type DeleteTarget } from '@/components/DeleteDialog'
import { EmptyState } from '@/components/EmptyState'
import { ContactForm } from '@/components/forms/ContactForm'
import { PageHeader } from '@/components/layout/PageHeader'
import { Pagination } from '@/components/Pagination'
import { Button } from '@/components/ui/button'
import { count } from '@/lib/format'
import { useContacts } from '@/lib/queries'
import { sortChange, type TableState, type UpdateTable, useTableState } from '@/lib/tableState'
import type { ContactListItem, ContactPage, StatusId } from '@/lib/types'
import { NoMatches } from './OrganizationsPage'

const CONFIG = { defaultSort: 'name', filterKeys: ['status'] }
const SEGMENTS: { status: StatusId | null; label: string }[] = [
  { status: null, label: 'All' },
  { status: 'lead', label: 'Leads' },
  { status: 'qualified', label: 'Qualified' },
  { status: 'customer', label: 'Customers' },
]

const COLUMNS: TableColumn<ContactListItem>[] = [
  { id: 'name', header: 'Name', cell: (c) => <span className="font-medium">{c.name}</span>, width: '20%' },
  { id: 'status', header: 'Status', cell: (c) => <StatusChip status={c.status} />, width: '10%' },
  {
    id: 'organization_name',
    header: 'Organization',
    cell: (c) => c.organization_name ?? <span className="text-mist-muted">No organization</span>,
  },
  { id: 'job_title', header: 'Job title', cell: (c) => c.job_title ?? '' },
  { id: 'email', header: 'Email', cell: (c) => c.email ?? '' },
  { id: 'phone', header: 'Phone', cell: (c) => <span className="tabular">{c.phone ?? ''}</span>, width: '13%' },
]

export function ContactsPage() {
  const [state, update] = useTableState(CONFIG)
  const status = (state.filters.status?.[0] as StatusId | undefined) ?? null
  const list = useContacts({
    q: state.q,
    sort: state.sort,
    dir: state.dir,
    page: state.page,
    status: status ?? undefined,
  })
  const [form, setForm] = useState<{ id?: number } | null>(null)
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)
  const data = list.data
  const everyone = data?.status_counts.all ?? 0

  const addButton = (
    <Button onClick={() => setForm({})}>
      <Plus size={16} /> Add contact
    </Button>
  )
  return (
    <div className="mx-auto max-w-[1440px]">
      <PageHeader
        title="Contacts"
        subtitle={data ? `${count(everyone)} ${everyone === 1 ? 'contact' : 'contacts'}` : ' '}
      />
      <div className="rounded-panel bg-panel">
        {data && everyone === 0 && !state.q ? (
          <EmptyState
            headline="No contacts yet"
            line="Add the people you work with at each organization."
            action={addButton}
          />
        ) : (
          <>
            <div className="flex items-center gap-3 px-5 py-4">
              <SearchBox value={state.q} placeholder="Search contacts" onSearch={(q) => update({ q })} />
              <StatusFilter
                status={status}
                counts={data?.status_counts}
                onChange={(next) => update({ filters: next ? { status: [next] } : {} })}
              />
              <div className="ml-auto">{addButton}</div>
            </div>
            <ContactResults
              state={state}
              update={update}
              data={data}
              loading={list.isLoading}
              onEdit={(c) => setForm({ id: c.id })}
              onDelete={(c) => setDeleting({ kind: 'contact', id: c.id, name: c.name })}
            />
          </>
        )}
      </div>
      {/* "Add contact" starts with the filter's status, which is how a new lead or customer is added. */}
      <ContactForm
        open={form !== null}
        onOpenChange={(open) => !open && setForm(null)}
        contactId={form?.id}
        initial={{ status: status ?? 'lead' }}
      />
      <DeleteDialog target={deleting} onClose={() => setDeleting(null)} />
    </div>
  )
}

/** All, Leads, Qualified and Customers, each with its count (SCR-3). */
function StatusFilter({
  status,
  counts,
  onChange,
}: {
  status: StatusId | null
  counts: ContactPage['status_counts'] | undefined
  onChange: (status: StatusId | null) => void
}) {
  return (
    <div role="radiogroup" aria-label="Status" className="flex rounded-control bg-page p-0.5">
      {SEGMENTS.map((segment) => {
        const selected = segment.status === status
        const n = counts ? counts[segment.status ?? 'all'] : null
        return (
          <button
            key={segment.label}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(segment.status)}
            className={`flex h-8 items-center gap-1.5 rounded-[6px] px-3 text-[13px] font-medium ${selected ? 'bg-panel text-midnight shadow-[0_1px_2px_rgb(7_59_76/0.12)]' : 'text-muted hover:text-midnight'}`}
          >
            {segment.label}
            {n !== null && <span className="font-mono text-[12px] text-muted">{count(n)}</span>}
          </button>
        )
      })}
    </div>
  )
}

/** The table with its page numbers, or what to say when nothing matches. */
function ContactResults({
  state,
  update,
  data,
  loading,
  onEdit,
  onDelete,
}: {
  state: TableState
  update: UpdateTable
  data: ContactPage | undefined
  loading: boolean
  onEdit: (contact: ContactListItem) => void
  onDelete: (contact: ContactListItem) => void
}) {
  const navigate = useNavigate()
  if (data && data.total === 0) {
    if (state.q) return <NoMatches noun="contacts" q={state.q} onClear={() => update({ q: '' })} />
    return <p className="border-t border-divider px-5 py-12 text-center text-muted">No contacts with this status.</p>
  }
  return (
    <>
      <div className="border-t border-divider">
        <DataTable
          label="Contacts"
          columns={COLUMNS}
          rows={data?.items ?? []}
          loading={loading}
          sort={state.sort}
          dir={state.dir}
          onSort={(column) => update(sortChange(state, column))}
          onOpen={(c) => navigate(`/contacts/${c.id}`)}
          onEdit={onEdit}
          onDelete={onDelete}
          rowName={(c) => c.name}
        />
      </div>
      {data && (
        <Pagination
          page={data.page}
          pageSize={data.page_size}
          total={data.total}
          noun="contact"
          onPage={(page) => update({ page })}
        />
      )}
    </>
  )
}
