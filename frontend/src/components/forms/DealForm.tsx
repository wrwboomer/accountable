import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { type Control, Controller, type FieldErrors, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Placeholder } from '@/components/layout/Loading'
import { Dialog } from '@/components/ui/dialog'
import { FocusOnMount } from '@/components/ui/FocusOnMount'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { api } from '@/lib/api'
import { pct } from '@/lib/format'
import { useDeal, useRefreshAfterChange, useStageInfo } from '@/lib/queries'
import type { DealInput, DealWriteResult, Ref, StageId } from '@/lib/types'
import { DatePicker } from './DatePicker'
import { closeDateLabel, fillForStage, type SavedDeal } from './dealFormRules'
import { Field, FormButtons, showSaveError } from './Field'
import { ContactPicker, OrganizationPicker } from './pickers'

const ref = z.object({ id: z.number(), name: z.string() })
const wholeNumber = (message: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, message)
    .regex(/^\d+$/, 'Enter a whole number')
    .refine((value) => Number(value) <= max, message)

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(200, 'Use 200 characters or fewer'),
  organization: ref.nullable().refine((value): boolean => value !== null, 'Choose an organization'),
  contact: ref.nullable(),
  stage: z.enum(['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']),
  value_usd: wholeNumber('Enter a value from $0 to $1,000,000,000', 1_000_000_000),
  probability_pct: wholeNumber('Enter a probability from 0 to 100', 100),
  close_date: z.string().min(1, 'Enter a date'),
})
type Values = z.infer<typeof schema>

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  dealId?: number
  /** For a new deal: the stage (from a pipeline column) and organization to start with. */
  initial?: { stage?: StageId; organization?: Ref | null }
  onSaved?: (deal: DealWriteResult) => void
}

/** The deal form. Choosing a stage fills in the probability and close date (Decision 9). */
export function DealForm({ open, onOpenChange, dealId, initial, onSaved }: Props) {
  const editing = dealId !== undefined
  const existing = useDeal(dealId)
  const info = useStageInfo()
  const refresh = useRefreshAfterChange()
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: {
      name: '',
      organization: null,
      contact: null,
      stage: 'new',
      value_usd: '',
      probability_pct: '',
      close_date: '',
    },
  })
  const { register, handleSubmit, formState, reset, setError, control, setValue } = form
  const stage = useWatch({ control, name: 'stage' })
  const saved: SavedDeal | null = editing && existing.data ? existing.data : null

  useEffect(() => {
    if (!open || !info.ready) return
    const deal = editing ? existing.data : undefined
    if (deal) {
      reset({
        name: deal.name,
        organization: deal.organization,
        contact: deal.contact,
        stage: deal.stage,
        value_usd: String(deal.value_usd),
        probability_pct: String(deal.probability_pct),
        close_date: deal.close_date,
      })
    } else if (!editing) {
      const stage = initial?.stage ?? 'new'
      const filled = fillForStage(null, stage, info.today, info.usualProbability)
      reset({
        name: '',
        organization: initial?.organization ?? null,
        contact: null,
        stage,
        value_usd: '',
        probability_pct: String(filled.probability_pct),
        close_date: filled.close_date,
      })
    }
  }, [
    open,
    editing,
    existing.data,
    initial?.stage,
    initial?.organization,
    info.ready,
    info.today,
    info.usualProbability,
    reset,
  ])

  function changeStage(next: StageId) {
    const current = { stage: form.getValues('stage'), close_date: form.getValues('close_date') }
    setValue('stage', next)
    const filled = fillForStage(saved, next, info.today, info.usualProbability, current)
    setValue('probability_pct', String(filled.probability_pct), { shouldValidate: true })
    setValue('close_date', filled.close_date, { shouldValidate: true })
  }

  async function save(values: Values) {
    const body: DealInput = {
      name: values.name,
      organization_id: values.organization!.id,
      contact_id: values.contact?.id ?? null,
      stage: values.stage,
      value_usd: Number(values.value_usd),
      probability_pct: Number(values.probability_pct),
      close_date: values.close_date,
    }
    try {
      const result = editing
        ? await api.patch<DealWriteResult>(`/api/deals/${dealId}`, body)
        : await api.post<DealWriteResult>('/api/deals', body)
      await refresh()
      onOpenChange(false)
      const customer = result.became_customer ? ` ${result.became_customer.name} is now a customer.` : ''
      toast.success(`${editing ? 'Deal saved.' : 'Deal added.'}${customer}`)
      onSaved?.(result)
    } catch (error) {
      const fields: Record<string, keyof Values> = { organization_id: 'organization', contact_id: 'contact' }
      showSaveError(
        error,
        (field, message) => setError(fields[field] ?? (field as keyof Values), { message }),
        toast.error,
      )
    }
  }

  const errors = formState.errors
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={editing ? 'Edit deal' : 'New deal'}>
      {(editing && !existing.data) || !info.ready ? (
        <Placeholder className="h-96" />
      ) : (
        <form onSubmit={handleSubmit(save)} noValidate className="grid grid-cols-2 gap-x-4 gap-y-1">
          <FocusOnMount id="deal-name" />
          <Field label="Name" htmlFor="deal-name" required error={errors.name?.message} className="col-span-2">
            <Input id="deal-name" aria-invalid={Boolean(errors.name)} {...register('name')} />
          </Field>
          <OrganizationAndContact control={control} errors={errors} clearContact={() => setValue('contact', null)} />
          <Field label="Stage" htmlFor="deal-stage" required>
            <Select
              id="deal-stage"
              label="Stage"
              value={stage}
              onValueChange={(value) => changeStage(value as StageId)}
              options={info.stages.map((s) => ({ value: s.id, label: s.label }))}
            />
          </Field>
          <Field label="Value (USD)" htmlFor="deal-value" required error={errors.value_usd?.message}>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-[13px] text-muted">
                $
              </span>
              <Input
                id="deal-value"
                inputMode="numeric"
                className="pl-6 font-mono"
                aria-invalid={Boolean(errors.value_usd)}
                {...register('value_usd')}
              />
            </div>
          </Field>
          <Field
            label="Probability (%)"
            htmlFor="deal-probability"
            required
            error={errors.probability_pct?.message}
            hint={`Usual for ${info.stageLabel(stage)}: ${pct(info.usualProbability(stage))}`}
          >
            <Input
              id="deal-probability"
              inputMode="numeric"
              className="font-mono"
              aria-invalid={Boolean(errors.probability_pct)}
              {...register('probability_pct')}
            />
          </Field>
          <Field label={closeDateLabel(stage)} htmlFor="deal-close" required error={errors.close_date?.message}>
            <Controller
              control={control}
              name="close_date"
              render={({ field }) => (
                <DatePicker
                  id="deal-close"
                  label={closeDateLabel(stage)}
                  value={field.value || null}
                  invalid={Boolean(errors.close_date)}
                  onChange={(value) => field.onChange(value ?? '')}
                />
              )}
            />
          </Field>
          <div className="col-span-2">
            <FormButtons
              onCancel={() => onOpenChange(false)}
              saving={formState.isSubmitting}
              saveLabel={editing ? 'Save changes' : 'Add deal'}
            />
          </div>
        </form>
      )}
    </Dialog>
  )
}

/** The Organization and Main contact fields. Changing the organization clears the main contact. */
function OrganizationAndContact({
  control,
  errors,
  clearContact,
}: {
  control: Control<Values>
  errors: FieldErrors<Values>
  clearContact: () => void
}) {
  const organization = useWatch({ control, name: 'organization' })
  return (
    <>
      <Field label="Organization" htmlFor="deal-org" required error={errors.organization?.message}>
        <Controller
          control={control}
          name="organization"
          render={({ field }) => (
            <OrganizationPicker
              id="deal-org"
              label="Organization"
              value={field.value}
              invalid={Boolean(errors.organization)}
              onChange={(value) => {
                if (value?.id !== field.value?.id) clearContact()
                field.onChange(value)
                field.onBlur()
              }}
            />
          )}
        />
      </Field>
      <Field label="Main contact" htmlFor="deal-contact" error={errors.contact?.message}>
        <Controller
          control={control}
          name="contact"
          render={({ field }) => (
            <ContactPicker
              id="deal-contact"
              label="Main contact"
              organizationId={organization?.id ?? null}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      </Field>
    </>
  )
}
