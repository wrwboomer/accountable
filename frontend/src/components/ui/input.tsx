import type { ComponentProps } from 'react'

export const CONTROL =
  'w-full rounded-control border border-input bg-panel px-3 text-[14px] text-midnight placeholder:text-mist-muted disabled:bg-card aria-[invalid=true]:border-raspberry-strong'

export function Input({ className = '', ...props }: ComponentProps<'input'>) {
  return <input className={`h-9 ${CONTROL} ${className}`} {...props} />
}

export function Textarea({ className = '', ...props }: ComponentProps<'textarea'>) {
  return <textarea className={`min-h-24 py-2 ${CONTROL} ${className}`} {...props} />
}

export function Label({ className = '', htmlFor, children, ...props }: ComponentProps<'label'>) {
  return (
    <label htmlFor={htmlFor} className={`text-[13px] font-medium text-midnight ${className}`} {...props}>
      {children}
    </label>
  )
}
