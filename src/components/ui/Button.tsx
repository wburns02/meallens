import type { ButtonHTMLAttributes } from 'react'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary'
  /** Stretch to fill the container width. */
  full?: boolean
}

const VARIANT_CLASSES: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary:
    'bg-accent text-accent-ink font-semibold hover:bg-accent-deep active:bg-accent-deep',
  secondary:
    'bg-card-raised text-ink border border-line hover:border-ink-dim/40 active:bg-card',
}

export function Button({
  variant = 'primary',
  full = false,
  className = '',
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-[2.75rem] items-center justify-center gap-2 rounded-xl px-5 py-3 text-[0.9375rem] transition-colors disabled:pointer-events-none disabled:opacity-40 ${VARIANT_CLASSES[variant]} ${full ? 'w-full' : ''} ${className}`}
      {...rest}
    />
  )
}
