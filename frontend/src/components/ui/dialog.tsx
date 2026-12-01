import { AlertDialog as AlertPrimitive, Dialog as DialogPrimitive } from 'radix-ui'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'

const OVERLAY = 'fixed inset-0 z-40 bg-midnight/40'
const CONTENT =
  'fixed top-[8vh] left-1/2 z-50 max-h-[84vh] -translate-x-1/2 overflow-y-auto rounded-panel bg-panel p-6 shadow-[0_20px_50px_rgb(7_59_76/0.25)]'

type DialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  width?: number
  children: ReactNode
}

/** Forms open as dialogs 560 pixels wide (SCR-10). */
export function Dialog({ open, onOpenChange, title, description, width = 560, children }: DialogProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className={OVERLAY} />
        <DialogPrimitive.Content className={CONTENT} style={{ width }}>
          <div className="mb-5 flex items-start justify-between gap-4">
            <DialogPrimitive.Title className="text-[18px] font-semibold">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label="Close"
              className="-m-1 grid size-8 place-items-center rounded-control text-muted hover:bg-midnight/5"
            >
              <X size={18} />
            </DialogPrimitive.Close>
          </div>
          <DialogPrimitive.Description className={description ? 'mb-4 text-muted' : 'sr-only'}>
            {description ?? title}
          </DialogPrimitive.Description>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

type ConfirmProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  children: ReactNode
  footer: ReactNode
}

/** A dialog that asks before something that can't be undone. */
export function ConfirmDialog({ open, onOpenChange, title, children, footer }: ConfirmProps) {
  return (
    <AlertPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AlertPrimitive.Portal>
        <AlertPrimitive.Overlay className={OVERLAY} />
        <AlertPrimitive.Content className={CONTENT} style={{ width: 520 }}>
          <AlertPrimitive.Title className="text-[18px] font-semibold">{title}</AlertPrimitive.Title>
          <AlertPrimitive.Description asChild>
            <div className="mt-3 text-[14px] leading-relaxed text-midnight">{children}</div>
          </AlertPrimitive.Description>
          <div className="mt-6 flex justify-end gap-2">{footer}</div>
        </AlertPrimitive.Content>
      </AlertPrimitive.Portal>
    </AlertPrimitive.Root>
  )
}

export const ConfirmCancel = AlertPrimitive.Cancel
