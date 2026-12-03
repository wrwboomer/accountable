import { CalendarRange, Check, ChevronDown, Plus } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { type ReactNode, useState } from 'react'
import { useNavigate } from 'react-router'
import { LateChip, StageChip } from '@/components/chips'
import { DataTable, SearchBox, type TableColumn } from '@/components/DataTable'
import { DeleteDialog, type DeleteTarget } from '@/components/DeleteDialog'
import { EmptyState } from '@/components/EmptyState'
import { FilterChips, type DealFilters } from '@/components/FilterChips'
import { DatePicker } from '@/components/forms/DatePicker'
import { DealForm } from '@/components/forms/DealForm'
import { OrganizationForm } from '@/components/forms/OrganizationForm'
import { PageHeader } from '@/components/layout/PageHeader'
import { Pagination } from '@/components/Pagination'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/menu'
import { count, dateShort, pct, usd } from '@/lib/format'
import { useDeals, useOrganizations, useStageInfo } from '@/lib/queries'
import { sortChange, type TableState, type UpdateTable, useTableState } from '@/lib/tableState'
import type { DealListItem, Page } from '@/lib/types'
import { Mono, NoMatches } from './OrganizationsPage'

const CONFIG = { defaultSort: 'name', filterKeys: ['stage', 'close_from', 'close_to', 'reached', 'stopped_at'] }

const COLUMNS: TableColumn<DealListItem>[] = [
  { id: 'name', header: 'Deal', cell: (d) => <span className="font-medium">{d.name}</span>, width: '17%' },
  { id: 'organization_name', header: 'Organization', cell: (d) => d.organization_name, width: '14%' },
  {
    id: 'contact_name',
    header: 'Main contact',
    cell: (d) => d.contact_name ?? <span className="text-mist-muted">No main contact</span>,
    width: '12%',
  },
  { id: 'stage', header: 'Stage', cell: (d) => <StageChip stage={d.stage} />, width: '9%' },
  {
    id: 'value_usd',
    header: 'Value (USD)',
    align: 'right',
    cell: (d) => <Mono>{usd(d.value_usd)}</Mono>,
    width: '10%',
  },
  {
    id: 'probability_pct',
    header: 'Probability',
    align: 'right',
    cell: (d) => <Mono>{pct(d.probability_pct)}</Mono>,
    width: '8%',
  },
  {
    id: 'expected_revenue_usd',
    header: 'Expected revenue (USD)',
    align: 'right',
    cell: (d) => <Mono>{usd(d.expected_revenue_usd)}</Mono>,
    width: '12%',
  },
  {
    id: 'close_date',
    header: 'Close date',
    align: 'right',
    cell: (d) => (
      <span className="inline-flex items-center justify-end gap-2">
        {d.is_late && <LateChip />}
        <span className={`tabular ${d.is_late ? 'font-medium text-raspberry-strong' : ''}`}>
          {dateShort(d.close_date)}
        </span>
      </span>
    ),
    width: '11%',
  },
]

export function DealsPage() {
  const [state, update] = useTableState(CONFIG)
  const filters = state.filters as DealFilters
  const list = useDeals({
    q: state.q,
    sort: state.sort,
    dir: state.dir,
    page: state.page,
    stage: filters.stage,
    close_from: filters.close_from?.[0],
    close_to: filters.close_to?.[0],
    reached: filters.reached?.[0],
    stopped_at: filters.stopped_at?.[0],
  })
  const orgs = useOrganizations({ page_size: 1 })
  const [form, setForm] = useState<{ id?: number } | null>(null)
  const [addingOrg, setAddingOrg] = useState(false)
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)
  const data = list.data
  const filtered = Object.keys(filters).length > 0
  const noOrganizations = orgs.data?.total === 0

  const addButton = (
    <Button onClick={() => setForm({})}>
      <Plus size={16} /> Add deal
    </Button>
  )
  let body
  if (noOrganizations) {
    body = (
      <EmptyState
        headline="No deals yet"
        line="Deals belong to an organization. Add an organization first."
        action={
          <Button onClick={() => setAddingOrg(true)}>
            <Plus size={16} /> Add organization
          </Button>
        }
      />
    )
  } else if (data && data.total === 0 && !state.q && !filtered) {
    body = <EmptyState headline="No deals yet" line="Add the work you're hoping to win." action={addButton} />
  } else {
    body = (
      <>
        <DealsToolbar state={state} update={update} filters={filters} addButton={addButton} />
        <DealResults
          state={state}
          update={update}
          data={data}
          loading={list.isLoading}
          filtered={filtered}
          onEdit={(d) => setForm({ id: d.id })}
          onDelete={(d) => setDeleting({ kind: 'deal', id: d.id, name: d.name })}
        />
      </>
    )
  }

  return (
    <div className="mx-auto max-w-[1440px]">
      <PageHeader title="Deals" subtitle={data ? subtitle(data.total, filtered) : ' '} />
      <div className="rounded-panel bg-panel">{body}</div>
      <DealForm open={form !== null} onOpenChange={(open) => !open && setForm(null)} dealId={form?.id} />
      <OrganizationForm open={addingOrg} onOpenChange={setAddingOrg} />
      <DeleteDialog target={deleting} onClose={() => setDeleting(null)} />
    </div>
  )
}

/** "12 deals", or "4 matching" when filtered. */
function subtitle(total: number, filtered: boolean): string {
  if (filtered) return `${count(total)} matching`
  return `${count(total)} ${total === 1 ? 'deal' : 'deals'}`
}

/** The search box, the filters, the add button and the active filters' chips (SCR-5). */
function DealsToolbar({
  state,
  update,
  filters,
  addButton,
}: {
  state: TableState
  update: UpdateTable
  filters: DealFilters
  addButton: ReactNode
}) {
  const info = useStageInfo()

  function setFilter(key: keyof DealFilters, values: string[]) {
    const next = { ...filters, [key]: values }
    if (!values.length) delete next[key]
    update({ filters: next as Record<string, string[]> })
  }

  return (
    <>
      <div className="flex items-center gap-3 px-5 py-4">
        <SearchBox value={state.q} placeholder="Search deals" onSearch={(q) => update({ q })} />
        <StageMenu
          selected={filters.stage ?? []}
          options={info.stages.map((s) => ({ id: s.id, label: s.label }))}
          onChange={(stages) => setFilter('stage', stages)}
        />
        <CloseDateRange
          from={filters.close_from?.[0] ?? null}
          to={filters.close_to?.[0] ?? null}
          onChange={(from, to) => {
            const next = { ...filters }
            delete next.close_from
            delete next.close_to
            if (from) next.close_from = [from]
            if (to) next.close_to = [to]
            update({ filters: next as Record<string, string[]> })
          }}
        />
        <div className="ml-auto">{addButton}</div>
      </div>
      <FilterChips
        filters={filters}
        stageLabel={info.stageLabel}
        onRemove={(keys) => {
          const next = { ...filters }
          for (const key of keys) delete next[key]
          update({ filters: next as Record<string, string[]> })
        }}
        onClear={() => update({ filters: {} })}
      />
    </>
  )
}

/** The table with its page numbers, or what to say when nothing matches. */
function DealResults({
  state,
  update,
  data,
  loading,
  filtered,
  onEdit,
  onDelete,
}: {
  state: TableState
  update: UpdateTable
  data: Page<DealListItem> | undefined
  loading: boolean
  filtered: boolean
  onEdit: (deal: DealListItem) => void
  onDelete: (deal: DealListItem) => void
}) {
  const navigate = useNavigate()
  return (
    <>
      {data && data.total === 0 ? (
        filtered ? (
          <div className="border-t border-divider px-5 py-12 text-center">
            <p>No deals match these filters.</p>
            <Button variant="secondary" className="mt-4" onClick={() => update({ filters: {} })}>
              Clear filters
            </Button>
          </div>
        ) : (
          <NoMatches noun="deals" q={state.q} onClear={() => update({ q: '' })} />
        )
      ) : (
        <>
          <div className="border-t border-divider">
            <DataTable
              label="Deals"
              columns={COLUMNS}
              rows={data?.items ?? []}
              loading={loading}
              sort={state.sort}
              dir={state.dir}
              onSort={(column) => update(sortChange(state, column))}
              onOpen={(d) => navigate(`/deals/${d.id}`)}
              onEdit={onEdit}
              onDelete={onDelete}
              rowName={(d) => d.name}
            />
          </div>
          {data && (
            <Pagination
              page={data.page}
              pageSize={data.page_size}
              total={data.total}
              noun="deal"
              filtered={filtered}
              onPage={(page) => update({ page })}
            />
          )}
        </>
      )}
    </>
  )
}

/** The toolbar's Stage menu: any mix of the six stages. */
function StageMenu({
  selected,
  options,
  onChange,
}: {
  selected: string[]
  options: { id: string; label: string }[]
  onChange: (stages: string[]) => void
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button variant="secondary">
          Stage{selected.length > 0 && <span className="font-mono text-[12px]">{selected.length}</span>}
          <ChevronDown size={15} />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={6}
          className="z-50 min-w-44 rounded-control bg-panel p-1 shadow-[0_8px_24px_rgb(7_59_76/0.16)]"
        >
          {options.map((option) => {
            const checked = selected.includes(option.id)
            return (
              <DropdownMenu.CheckboxItem
                key={option.id}
                checked={checked}
                onSelect={(event) => event.preventDefault()}
                onCheckedChange={(value) =>
                  onChange(options.map((o) => o.id).filter((id) => (id === option.id ? value : selected.includes(id))))
                }
                className="flex cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-[13.5px] outline-none data-[highlighted]:bg-midnight/5"
              >
                <span
                  className={`grid size-4 place-items-center rounded-[4px] border ${checked ? 'border-sea-green-text bg-sea-green-text text-white' : 'border-input'}`}
                >
                  {checked && <Check size={11} strokeWidth={3} />}
                </span>
                {option.label}
              </DropdownMenu.CheckboxItem>
            )
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

/** The toolbar's Close date range: from and to, both included. */
function CloseDateRange({
  from,
  to,
  onChange,
}: {
  from: string | null
  to: string | null
  onChange: (from: string | null, to: string | null) => void
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="secondary">
          <CalendarRange size={15} /> Close date <ChevronDown size={15} />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 space-y-3 p-4">
        <div className="space-y-1.5">
          <span className="text-[13px] font-medium">From</span>
          <DatePicker label="Close date from" value={from} clearable onChange={(value) => onChange(value, to)} />
        </div>
        <div className="space-y-1.5">
          <span className="text-[13px] font-medium">To</span>
          <DatePicker label="Close date to" value={to} clearable onChange={(value) => onChange(from, value)} />
        </div>
      </PopoverContent>
    </Popover>
  )
}
