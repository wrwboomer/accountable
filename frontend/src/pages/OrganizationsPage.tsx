import { Plus } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useNavigate } from 'react-router'
import { DataTable, SearchBox, type TableColumn } from '@/components/DataTable'
import { DeleteDialog, type DeleteTarget } from '@/components/DeleteDialog'
import { EmptyState } from '@/components/EmptyState'
import { OrganizationForm } from '@/components/forms/OrganizationForm'
import { PageHeader } from '@/components/layout/PageHeader'
import { Pagination } from '@/components/Pagination'
import { Button } from '@/components/ui/button'
import { count, usd, websiteHref } from '@/lib/format'
import { useOrganizations } from '@/lib/queries'
import { sortChange, useTableState } from '@/lib/tableState'
import type { OrganizationListItem } from '@/lib/types'

const CONFIG = { defaultSort: 'name', filterKeys: [] }

const COLUMNS: TableColumn<OrganizationListItem>[] = [
  { id: 'name', header: 'Name', cell: (o) => <span className="font-medium">{o.name}</span>, width: '26%' },
  { id: 'industry', header: 'Industry', cell: (o) => o.industry ?? '' },
  {
    id: 'website',
    header: 'Website',
    cell: (o) =>
      o.website && (
        <a
          href={websiteHref(o.website)}
          target="_blank"
          rel="noreferrer"
          onClick={(event) => event.stopPropagation()}
          className="text-cerulean-text hover:underline"
        >
          {o.website.replace(/^https?:\/\/(www\.)?/, '')}
        </a>
      ),
  },
  { id: 'contact_count', header: 'Contacts', align: 'right', cell: (o) => <Mono>{count(o.contact_count)}</Mono> },
  { id: 'open_deal_count', header: 'Open deals', align: 'right', cell: (o) => <Mono>{count(o.open_deal_count)}</Mono> },
  {
    id: 'open_pipeline_usd',
    header: 'Open pipeline (USD)',
    align: 'right',
    cell: (o) => <Mono>{usd(o.open_pipeline_usd)}</Mono>,
  },
]

export function Mono({ children }: { children: ReactNode }) {
  return <span className="font-mono text-[13.5px] font-medium">{children}</span>
}

export function OrganizationsPage() {
  const [state, update] = useTableState(CONFIG)
  const list = useOrganizations({ q: state.q, sort: state.sort, dir: state.dir, page: state.page })
  const navigate = useNavigate()
  const [form, setForm] = useState<{ id?: number } | null>(null)
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)
  const data = list.data

  const addButton = (
    <Button onClick={() => setForm({})}>
      <Plus size={16} /> Add organization
    </Button>
  )
  return (
    <div className="mx-auto max-w-[1440px]">
      <PageHeader
        title="Organizations"
        subtitle={data ? `${count(data.total)} ${data.total === 1 ? 'organization' : 'organizations'}` : ' '}
      />
      <div className="rounded-panel bg-panel">
        {data && data.total === 0 && !state.q ? (
          <EmptyState
            headline="No organizations yet"
            line="Add the companies you do business with."
            action={addButton}
          />
        ) : (
          <>
            <div className="flex items-center gap-3 px-5 py-4">
              <SearchBox value={state.q} placeholder="Search organizations" onSearch={(q) => update({ q })} />
              <div className="ml-auto">{addButton}</div>
            </div>
            {data && data.total === 0 ? (
              <NoMatches noun="organizations" q={state.q} onClear={() => update({ q: '' })} />
            ) : (
              <>
                <div className="border-t border-divider">
                  <DataTable
                    label="Organizations"
                    columns={COLUMNS}
                    rows={data?.items ?? []}
                    loading={list.isLoading}
                    sort={state.sort}
                    dir={state.dir}
                    onSort={(column) => update(sortChange(state, column))}
                    onOpen={(o) => navigate(`/organizations/${o.id}`)}
                    onEdit={(o) => setForm({ id: o.id })}
                    onDelete={(o) => setDeleting({ kind: 'organization', id: o.id, name: o.name })}
                    rowName={(o) => o.name}
                  />
                </div>
                {data && (
                  <Pagination
                    page={data.page}
                    pageSize={data.page_size}
                    total={data.total}
                    noun="organization"
                    onPage={(page) => update({ page })}
                  />
                )}
              </>
            )}
          </>
        )}
      </div>
      <OrganizationForm
        open={form !== null}
        onOpenChange={(open) => !open && setForm(null)}
        organizationId={form?.id}
      />
      <DeleteDialog target={deleting} onClose={() => setDeleting(null)} />
    </div>
  )
}

/** `No organizations match "xyz".` and a Clear search button. */
export function NoMatches({ noun, q, onClear }: { noun: string; q: string; onClear: () => void }) {
  return (
    <div className="border-t border-divider px-5 py-12 text-center">
      <p className="text-[14px]">
        No {noun} match "{q}".
      </p>
      <Button variant="secondary" className="mt-4" onClick={onClear}>
        Clear search
      </Button>
    </div>
  )
}
