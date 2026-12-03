import { CalendarDays } from 'lucide-react'
import { useState } from 'react'
import { DayPicker } from 'react-day-picker'
import 'react-day-picker/style.css'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/menu'
import { dateShort, day, toISODate } from '@/lib/format'

type Props = {
  id?: string
  value: string | null
  onChange: (value: string | null) => void
  clearable?: boolean
  invalid?: boolean
  label: string
}

/** A calendar picker, so dates look the same in every browser (SCR-10). */
export function DatePicker({ id, value, onChange, clearable, invalid, label }: Props) {
  const [open, setOpen] = useState(false)
  const selected = value ? day(value) : undefined
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          aria-label={`${label}: ${value ? dateShort(value) : 'not set'}`}
          data-invalid={invalid || undefined}
          aria-describedby={invalid && id ? `${id}-error` : undefined}
          className="flex h-9 w-full items-center justify-between rounded-control border border-input bg-panel px-3 text-left text-[14px] data-[invalid=true]:border-raspberry-strong"
        >
          <span className={value ? 'tabular' : 'text-mist-muted'}>{value ? dateShort(value) : 'Choose a date'}</span>
          <CalendarDays size={16} className="text-muted" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="p-3">
        <DayPicker
          mode="single"
          selected={selected}
          defaultMonth={selected}
          onSelect={(date) => {
            if (date) onChange(toISODate(date))
            setOpen(false)
          }}
          className="accountable-calendar"
        />
        {clearable && value && (
          <button
            type="button"
            onClick={() => {
              onChange(null)
              setOpen(false)
            }}
            className="mt-1 w-full rounded-control py-1.5 text-[13px] font-medium text-muted hover:bg-midnight/5"
          >
            Clear date
          </button>
        )}
      </PopoverContent>
    </Popover>
  )
}
