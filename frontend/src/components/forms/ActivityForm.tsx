import { zodResolver } from '@hookform/resolvers/zod'
import { format, parseISO } from 'date-fns'
import { useEffect } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog } from '@/components/ui/dialog'
import { FocusOnMount } from '@/components/ui/FocusOnMount'
import { Input, Textarea } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { api } from '@/lib/api'
import { useRefreshAfterChange, useStageInfo } from '@/lib/queries'
import type { Activity, ActivityInput, ActivityType } from '@/lib/types'
import { DatePicker } from './DatePicker'
import { Field, FormButtons, showSaveError } from './Field'

const schema = z.object({
  type: z.enum(['note', 'call', 'email']),
  description: z.string().trim().min(1, 'Enter a description').max(10_000, 'Use 10,000 characters or fewer'),
  date: z.string().min(1, 'Enter a date'),
  time: z.string().regex(/^\d{2}:\d{2}$/, 'Enter a time'),
  follow_up_date: z.string().nullable(),
  follow_up_done: z.boolean(),
})
type Values = z.infer<typeof schema>

export type EditableActivity = {
  id: number
  type: ActivityType
  description: string
  occurred_at: string
  follow_up_date: string | null
  follow_up_done: boolean
}

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The record a new activity is logged on. */
  record?: { contact_id: number } | { deal_id: number }
  activity?: EditableActivity
}

/** Type, Description, When (starting at now), Follow-up date, and Done once a date is set. */
export function ActivityForm({ open, onOpenChange, record, activity }: Props) {
  const editing = activity !== undefined
  const { activityTypes } = useStageInfo()
  const refresh = useRefreshAfterChange()
  const form = useForm<Values>({ resolver: zodResolver(schema), mode: 'onTouched' })
  const { register, handleSubmit, formState, reset, setError, control } = form
  const followUp = useWatch({ control, name: 'follow_up_date' })

  useEffect(() => {
    if (!open) return
    const at = activity ? parseISO(activity.occurred_at) : new Date()
    reset({
      type: activity?.type ?? 'call',
      description: activity?.description ?? '',
      date: format(at, 'yyyy-MM-dd'),
      time: format(at, 'HH:mm'),
      follow_up_date: activity?.follow_up_date ?? null,
      follow_up_done: activity?.follow_up_done ?? false,
    })
  }, [open, activity, reset])

  async function save(values: Values) {
    const occurredAt = new Date(`${values.date}T${values.time}:00`).toISOString()
    const body: ActivityInput = {
      type: values.type,
      description: values.description,
      occurred_at: occurredAt,
      follow_up_date: values.follow_up_date,
      follow_up_done: values.follow_up_date ? values.follow_up_done : false,
      ...(editing ? {} : record),
    }
    try {
      if (editing) await api.patch<Activity>(`/api/activities/${activity.id}`, body)
      else await api.post<Activity>('/api/activities', body)
      await refresh()
      onOpenChange(false)
      toast.success(editing ? 'Activity saved' : 'Activity logged')
    } catch (error) {
      showSaveError(
        error,
        (field, message) => setError((field === 'occurred_at' ? 'date' : field) as keyof Values, { message }),
        toast.error,
      )
    }
  }

  const errors = formState.errors
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={editing ? 'Edit activity' : 'Log activity'}>
      <form onSubmit={handleSubmit(save)} noValidate className="grid grid-cols-2 gap-x-4 gap-y-1">
        <FocusOnMount id="activity-description" />
        <Field label="Type" htmlFor="activity-type" required>
          <Controller
            control={control}
            name="type"
            render={({ field }) => (
              <Select
                id="activity-type"
                label="Type"
                value={field.value}
                onValueChange={field.onChange}
                options={activityTypes.map((t) => ({ value: t.id, label: t.label }))}
              />
            )}
          />
        </Field>
        <div />
        <Field
          label="Description"
          htmlFor="activity-description"
          required
          error={errors.description?.message}
          className="col-span-2"
        >
          <Textarea
            id="activity-description"
            rows={5}
            aria-invalid={Boolean(errors.description)}
            {...register('description')}
          />
        </Field>
        <Field label="When" htmlFor="activity-date" required error={errors.date?.message ?? errors.time?.message}>
          <div className="grid grid-cols-[1fr_7.5rem] gap-2">
            <Controller
              control={control}
              name="date"
              render={({ field }) => (
                <DatePicker
                  id="activity-date"
                  label="Date"
                  value={field.value || null}
                  onChange={(v) => field.onChange(v ?? '')}
                />
              )}
            />
            <Input type="time" aria-label="Time" className="tabular" {...register('time')} />
          </div>
        </Field>
        <Field label="Follow-up date" htmlFor="activity-follow-up" hint="Optional">
          <Controller
            control={control}
            name="follow_up_date"
            render={({ field }) => (
              <DatePicker
                id="activity-follow-up"
                label="Follow-up date"
                clearable
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </Field>
        {followUp && (
          <div className="col-span-2 flex items-center gap-2">
            <Controller
              control={control}
              name="follow_up_done"
              render={({ field }) => (
                <Checkbox
                  id="activity-done"
                  label="Follow-up done"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              )}
            />
            <label htmlFor="activity-done" className="text-[13.5px]">
              Done
            </label>
          </div>
        )}
        <div className="col-span-2">
          <FormButtons
            onCancel={() => onOpenChange(false)}
            saving={formState.isSubmitting}
            saveLabel={editing ? 'Save changes' : 'Log activity'}
          />
        </div>
      </form>
    </Dialog>
  )
}
