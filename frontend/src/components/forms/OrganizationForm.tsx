import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Placeholder } from '@/components/layout/Loading'
import { Dialog } from '@/components/ui/dialog'
import { FocusOnMount } from '@/components/ui/FocusOnMount'
import { Input, Textarea } from '@/components/ui/input'
import { api } from '@/lib/api'
import { useIndustries, useOrganization, useRefreshAfterChange } from '@/lib/queries'
import type { Organization, OrganizationInput } from '@/lib/types'
import { Field, FormButtons, showSaveError } from './Field'

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(200, 'Use 200 characters or fewer'),
  website: z.string().trim().max(300, 'Use 300 characters or fewer'),
  industry: z.string().trim().max(100, 'Use 100 characters or fewer'),
  notes: z.string().max(10_000, 'Use 10,000 characters or fewer'),
})
type Values = z.infer<typeof schema>

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  organizationId?: number
  onSaved?: (organization: Organization) => void
}

/** Name, Website, Industry (free text with suggestions from industries in use), Notes. */
export function OrganizationForm({ open, onOpenChange, organizationId, onSaved }: Props) {
  const editing = organizationId !== undefined
  const existing = useOrganization(organizationId)
  const industries = useIndustries()
  const refresh = useRefreshAfterChange()
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: { name: '', website: '', industry: '', notes: '' },
  })
  const { register, handleSubmit, formState, reset, setError } = form

  useEffect(() => {
    if (!open) return
    const org = editing ? existing.data : undefined
    reset({
      name: org?.name ?? '',
      website: org?.website ?? '',
      industry: org?.industry ?? '',
      notes: org?.notes ?? '',
    })
  }, [open, editing, existing.data, reset])

  async function save(values: Values) {
    const body: OrganizationInput = {
      name: values.name,
      website: values.website || null,
      industry: values.industry || null,
      notes: values.notes.trim() || null,
    }
    try {
      const saved = editing
        ? await api.patch<Organization>(`/api/organizations/${organizationId}`, body)
        : await api.post<Organization>('/api/organizations', body)
      await refresh()
      onOpenChange(false)
      toast.success(editing ? 'Organization saved' : 'Organization added')
      onSaved?.(saved)
    } catch (error) {
      showSaveError(error, (field, message) => setError(field as keyof Values, { message }), toast.error)
    }
  }

  const errors = formState.errors
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={editing ? 'Edit organization' : 'New organization'}>
      {editing && !existing.data ? (
        <Placeholder className="h-64" />
      ) : (
        <form onSubmit={handleSubmit(save)} noValidate className="space-y-1">
          <FocusOnMount id="org-name" />
          <Field label="Name" htmlFor="org-name" required error={errors.name?.message}>
            <Input id="org-name" aria-invalid={Boolean(errors.name)} {...register('name')} />
          </Field>
          <Field label="Website" htmlFor="org-website" error={errors.website?.message}>
            <Input id="org-website" placeholder="www.example.com" {...register('website')} />
          </Field>
          <Field label="Industry" htmlFor="org-industry" error={errors.industry?.message}>
            <Input id="org-industry" list="industries-in-use" autoComplete="off" {...register('industry')} />
            <datalist id="industries-in-use">
              {industries.data?.map((industry) => (
                <option key={industry} value={industry} />
              ))}
            </datalist>
          </Field>
          <Field label="Notes" htmlFor="org-notes" error={errors.notes?.message}>
            <Textarea id="org-notes" rows={4} {...register('notes')} />
          </Field>
          <FormButtons
            onCancel={() => onOpenChange(false)}
            saving={formState.isSubmitting}
            saveLabel={editing ? 'Save changes' : 'Add organization'}
          />
        </form>
      )}
    </Dialog>
  )
}
