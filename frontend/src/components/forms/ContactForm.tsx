import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Placeholder } from '@/components/layout/Loading'
import { Dialog } from '@/components/ui/dialog'
import { FocusOnMount } from '@/components/ui/FocusOnMount'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { api } from '@/lib/api'
import { useContact, useRefreshAfterChange, useStageInfo } from '@/lib/queries'
import type { Contact, ContactInput, Ref, StatusId } from '@/lib/types'
import { Field, FormButtons, showSaveError } from './Field'
import { OrganizationPicker } from './pickers'

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(200, 'Use 200 characters or fewer'),
  email: z.union([z.literal(''), z.email('Enter an email address, such as name@example.com')]),
  phone: z.string().trim().max(50, 'Use 50 characters or fewer'),
  job_title: z.string().trim().max(200, 'Use 200 characters or fewer'),
  organization: z.object({ id: z.number(), name: z.string() }).nullable(),
  status: z.enum(['lead', 'qualified', 'customer']),
})
type Values = z.infer<typeof schema>
type Initial = { status?: StatusId; organization?: Ref | null }

function newValues(initial: Initial | undefined): Values {
  return {
    name: '',
    email: '',
    phone: '',
    job_title: '',
    organization: initial?.organization ?? null,
    status: initial?.status ?? 'lead',
  }
}

function savedValues(contact: Contact): Values {
  return {
    name: contact.name,
    email: contact.email ?? '',
    phone: contact.phone ?? '',
    job_title: contact.job_title ?? '',
    organization: contact.organization,
    status: contact.status,
  }
}

function toInput(values: Values): ContactInput {
  return {
    name: values.name,
    email: values.email || null,
    phone: values.phone || null,
    job_title: values.job_title || null,
    organization_id: values.organization?.id ?? null,
    status: values.status,
  }
}

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  contactId?: number
  /** For a new contact: the status (from the table's filter) and organization to start with. */
  initial?: Initial
  onSaved?: (contact: Contact) => void
}

/** Name, Email, Phone, Job title, Organization and Status. Warns before a change of organization
 * clears them as main contact on their deals (Decision 5). */
export function ContactForm({ open, onOpenChange, contactId, initial, onSaved }: Props) {
  const editing = contactId !== undefined
  const existing = useContact(contactId)
  const { status: initialStatus, organization: initialOrganization } = initial ?? {}
  const { statuses } = useStageInfo()
  const refresh = useRefreshAfterChange()
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: newValues(undefined),
  })
  const { register, handleSubmit, formState, reset, setError, control } = form
  const chosenOrg = useWatch({ control, name: 'organization' })

  useEffect(() => {
    if (!open) return
    const contact = editing ? existing.data : undefined
    reset(contact ? savedValues(contact) : newValues({ status: initialStatus, organization: initialOrganization }))
  }, [open, editing, existing.data, initialStatus, initialOrganization, reset])

  const contact = existing.data

  async function save(values: Values) {
    const body = toInput(values)
    try {
      const saved = editing
        ? await api.patch<Contact>(`/api/contacts/${contactId}`, body)
        : await api.post<Contact>('/api/contacts', body)
      await refresh()
      onOpenChange(false)
      toast.success(editing ? 'Contact saved' : 'Contact added')
      onSaved?.(saved)
    } catch (error) {
      showSaveError(
        error,
        (field, message) =>
          setError((field === 'organization_id' ? 'organization' : field) as keyof Values, { message }),
        toast.error,
      )
    }
  }

  const errors = formState.errors
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={editing ? 'Edit contact' : 'New contact'}>
      {editing && !contact ? (
        <Placeholder className="h-80" />
      ) : (
        <form onSubmit={handleSubmit(save)} noValidate className="grid grid-cols-2 gap-x-4 gap-y-1">
          <FocusOnMount id="contact-name" />
          <Field label="Name" htmlFor="contact-name" required error={errors.name?.message} className="col-span-2">
            <Input id="contact-name" aria-invalid={Boolean(errors.name)} {...register('name')} />
          </Field>
          <Field label="Email" htmlFor="contact-email" error={errors.email?.message}>
            <Input id="contact-email" type="email" aria-invalid={Boolean(errors.email)} {...register('email')} />
          </Field>
          <Field label="Phone" htmlFor="contact-phone" error={errors.phone?.message}>
            <Input id="contact-phone" type="tel" {...register('phone')} />
          </Field>
          <Field label="Job title" htmlFor="contact-title" error={errors.job_title?.message} className="col-span-2">
            <Input id="contact-title" {...register('job_title')} />
          </Field>
          <Field label="Organization" htmlFor="contact-org" error={errors.organization?.message}>
            <Controller
              control={control}
              name="organization"
              render={({ field }) => (
                <OrganizationPicker
                  id="contact-org"
                  label="Organization"
                  allowNone
                  value={field.value}
                  onChange={field.onChange}
                />
              )}
            />
          </Field>
          <Field label="Status" htmlFor="contact-status" required>
            <Controller
              control={control}
              name="status"
              render={({ field }) => (
                <Select
                  id="contact-status"
                  label="Status"
                  value={field.value}
                  onValueChange={(value) => field.onChange(value as StatusId)}
                  options={statuses.map((s) => ({ value: s.id, label: s.label }))}
                />
              )}
            />
          </Field>
          {editing && contact && <LeavingDealsWarning contact={contact} chosenOrg={chosenOrg} />}
          <div className="col-span-2">
            <FormButtons
              onCancel={() => onOpenChange(false)}
              saving={formState.isSubmitting}
              saveLabel={editing ? 'Save changes' : 'Add contact'}
            />
          </div>
        </form>
      )}
    </Dialog>
  )
}

/** Says which deals lose their main contact when a contact's organization changes. */
function LeavingDealsWarning({ contact, chosenOrg }: { contact: Contact; chosenOrg: Ref | null }) {
  const deals = contact.deals.length
  if (!contact.organization || chosenOrg?.id === contact.organization.id || deals === 0) return null
  return (
    <p role="status" className="col-span-2 rounded-control bg-marigold/20 px-3 py-2.5 text-[13.5px]">
      {contact.name} is the main contact on {deals === 1 ? '1 deal' : `${deals} deals`} at {contact.organization.name}.
      Saving clears the main contact on {deals === 1 ? 'that deal' : 'those deals'}.
    </p>
  )
}
