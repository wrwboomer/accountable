import { Slot } from 'radix-ui'
import type { ComponentProps } from 'react'

const VARIANTS = {
  primary: 'bg-sea-green text-midnight hover:bg-sea-green-hover',
  secondary: 'bg-midnight/[0.07] text-midnight hover:bg-midnight/[0.12]',
  danger: 'bg-raspberry-strong text-white hover:bg-[#ad3350]',
  ghost: 'text-muted hover:bg-midnight/5 hover:text-midnight',
  onDark: 'bg-white/10 text-white hover:bg-white/15',
}
const SIZES = {
  md: 'h-9 px-3.5 text-[13.5px] gap-1.5',
  sm: 'h-8 px-3 text-[13px] gap-1.5',
  icon: 'size-8 justify-center',
}

export type ButtonProps = ComponentProps<'button'> & {
  variant?: keyof typeof VARIANTS
  size?: keyof typeof SIZES
  asChild?: boolean
}

/** Primary is Sea Green with Midnight text; secondary is a light Midnight tint; delete is
 * Raspberry strong with white text; icon buttons are plain until hovered. */
export function Button({
  variant = 'primary',
  size = 'md',
  asChild,
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  const Component = asChild ? Slot.Root : 'button'
  return (
    <Component
      type={asChild ? undefined : type}
      className={`inline-flex shrink-0 items-center rounded-control font-medium whitespace-nowrap transition-colors duration-150 disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    />
  )
}
