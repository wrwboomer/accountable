import { useEffect } from 'react'

/** Puts the cursor in a dialog's first field when its form appears, so the user can start typing.
 * Without it, the dialog would focus its Close button. */
export function FocusOnMount({ id }: { id: string }) {
  useEffect(() => {
    document.getElementById(id)?.focus()
  }, [id])
  return null
}
