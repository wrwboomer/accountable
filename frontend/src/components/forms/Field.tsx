import type { ReactNode } from 'react'
import { Label } from '@/components/ui/input'
import { ApiError } from '@/lib/api'

/** A label, the control, and the error or hint under it. Required fields are marked. */
export function Field({
  label,
  htmlFor,
  required,
  error,
  hint,
  children,
  className = '',
}: {
  label: string
  htmlFor: string
  required?: boolean
  error?: string
  hint?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <Label htmlFor={htmlFor}>
        {label}
        {required && (
          <span className="text-raspberry-strong" aria-hidden>
            {' '}
            *
          </span>
        )}
        {required && <span className="sr-only"> (required)</span>}
      </Label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-[12.5px] text-raspberry-strong">
          {error}
        </p>
      ) : (
        hint && <p className="text-[12.5px] text-muted">{hint}</p>
      )}
    </div>
  )
}

/** The dialog's Cancel and Save buttons. Save is disabled while saving. */
export function FormButtons({
  onCancel,
  saving,
  saveLabel,
}: {
  onCancel: () => void
  saving: boolean
  saveLabel: string
}) {
  return (
    <div className="mt-6 flex justify-end gap-2">
      <button
        type="button"
        onClick={onCancel}
        className="h-9 rounded-control bg-midnight/[0.07] px-3.5 text-[13.5px] font-medium hover:bg-midnight/[0.12]"
      >
        Cancel
      </button>
      <button
        type="submit"
        disabled={saving}
        className="h-9 rounded-control bg-sea-green px-3.5 text-[13.5px] font-medium text-midnight hover:bg-sea-green-hover disabled:opacity-50"
      >
        {saving ? 'Saving' : saveLabel}
      </button>
    </div>
  )
}

/** Shows the API's field errors under their fields, or a message for anything else. */
export function showSaveError(
  error: unknown,
  setFieldError: (field: string, message: string) => void,
  showMessage: (message: string) => void,
) {
  if (error instanceof ApiError && error.fieldErrors.length) {
    for (const { field, message } of error.fieldErrors) setFieldError(field, message)
  } else {
    showMessage(error instanceof Error ? error.message : String(error))
  }
}
