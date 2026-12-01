import { Check } from 'lucide-react'
import { Checkbox as CheckboxPrimitive } from 'radix-ui'

type Props = {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  label: string
  disabled?: boolean
  id?: string
}

export function Checkbox({ checked, onCheckedChange, label, disabled, id }: Props) {
  return (
    <CheckboxPrimitive.Root
      id={id}
      checked={checked}
      disabled={disabled}
      onCheckedChange={(value) => onCheckedChange(value === true)}
      aria-label={label}
      className="grid size-[18px] shrink-0 place-items-center rounded-[5px] border border-input bg-panel data-[state=checked]:border-sea-green-text data-[state=checked]:bg-sea-green-text"
    >
      <CheckboxPrimitive.Indicator>
        <Check size={13} strokeWidth={3} className="text-white" />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}
