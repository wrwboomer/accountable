import { useQuery } from '@tanstack/react-query'
import { Command } from 'cmdk'
import { Check, ChevronDown } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/menu'
import { api, withQuery } from '@/lib/api'
import type { ContactPage, OrganizationListItem, Page, Ref } from '@/lib/types'

const RESULTS = 20
const TYPING_PAUSE_MS = 200

/** Puts the cursor in the search box when the list opens. */
const focusOnMount = (input: HTMLInputElement | null) => input?.focus()

type PickerProps = {
  id?: string
  value: Ref | null
  onChange: (value: Ref | null) => void
  invalid?: boolean
  label: string
}

type RecordPickerProps = PickerProps & {
  queryKey: unknown[]
  search: (q: string) => Promise<Ref[]>
  placeholder: string
  noneLabel?: string
  emptyText?: string
  disabled?: boolean
  disabledText?: string
}

/** A searchable list that asks the backend as you type. */
function RecordPicker({
  id,
  value,
  onChange,
  invalid,
  label,
  queryKey,
  search,
  placeholder,
  noneLabel,
  emptyText,
  disabled,
  disabledText,
}: RecordPickerProps) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), TYPING_PAUSE_MS)
    return () => clearTimeout(timer)
  }, [text])
  const results = useQuery({
    queryKey: ['picker', ...queryKey, q],
    queryFn: () => search(q),
    enabled: open,
  })

  function choose(choice: Ref | null) {
    onChange(choice)
    setOpen(false)
    setText('')
  }

  const shown = disabled ? disabledText : value ? value.name : (noneLabel ?? emptyText ?? placeholder)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          disabled={disabled}
          aria-label={`${label}: ${shown}`}
          data-invalid={invalid || undefined}
          aria-describedby={invalid && id ? `${id}-error` : undefined}
          className="flex h-9 w-full items-center justify-between gap-2 rounded-control border border-input bg-panel px-3 text-left text-[14px] disabled:bg-card disabled:text-muted data-[invalid=true]:border-raspberry-strong"
        >
          <span className={`truncate ${value && !disabled ? '' : 'text-mist-muted'}`}>{shown}</span>
          <ChevronDown size={16} className="shrink-0 text-muted" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0">
        <Command shouldFilter={false} label={label}>
          <Command.Input
            ref={focusOnMount}
            value={text}
            onValueChange={setText}
            placeholder={placeholder}
            className="h-10 w-full border-b border-divider px-3 text-[14px] outline-none placeholder:text-mist-muted"
          />
          <Command.List className="max-h-64 overflow-y-auto p-1">
            {results.isLoading && <Command.Loading>Searching</Command.Loading>}
            {noneLabel && !q && <PickerItem label={noneLabel} selected={!value} onSelect={() => choose(null)} muted />}
            {results.data && <PickerResults items={results.data} selectedId={value?.id} onChoose={choose} />}
          </Command.List>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

function PickerResults({
  items,
  selectedId,
  onChoose,
}: {
  items: Ref[]
  selectedId: number | undefined
  onChoose: (item: Ref) => void
}) {
  if (items.length === 0) return <p className="px-2.5 py-2 text-[13px] text-muted">No matches</p>
  return items.map((item) => (
    <PickerItem key={item.id} label={item.name} selected={selectedId === item.id} onSelect={() => onChoose(item)} />
  ))
}

function PickerItem({
  label,
  selected,
  onSelect,
  muted,
}: {
  label: string
  selected: boolean
  onSelect: () => void
  muted?: boolean
}) {
  return (
    <Command.Item
      value={label}
      onSelect={onSelect}
      className={`flex cursor-pointer items-center justify-between gap-2 rounded-[6px] px-2.5 py-1.5 text-[13.5px] data-[selected=true]:bg-midnight/5 ${muted ? 'text-muted' : ''}`}
    >
      <span className="truncate">{label}</span>
      {selected && <Check size={14} className="shrink-0" />}
    </Command.Item>
  )
}

export function OrganizationPicker({
  allowNone,
  emptyText,
  ...props
}: PickerProps & { allowNone?: boolean; emptyText?: string }) {
  return (
    <RecordPicker
      {...props}
      emptyText={emptyText}
      queryKey={['organizations']}
      placeholder="Search organizations"
      noneLabel={allowNone ? 'No organization' : undefined}
      search={async (q) =>
        (
          await api.get<Page<OrganizationListItem>>(withQuery('/api/organizations', { q, page_size: RESULTS }))
        ).items.map(({ id, name }) => ({ id, name }))
      }
    />
  )
}

/** Lists only the organization's contacts, and asks for an organization first. */
export function ContactPicker({ organizationId, ...props }: PickerProps & { organizationId: number | null }) {
  return (
    <RecordPicker
      {...props}
      queryKey={['contacts', organizationId]}
      placeholder="Search contacts"
      noneLabel="No main contact"
      disabled={organizationId === null}
      disabledText="Choose an organization first"
      search={async (q) =>
        (
          await api.get<ContactPage>(
            withQuery('/api/contacts', { q, organization_id: organizationId, page_size: RESULTS }),
          )
        ).items.map(({ id, name }) => ({ id, name }))
      }
    />
  )
}
