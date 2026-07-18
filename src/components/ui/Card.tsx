import type { HTMLAttributes, ReactNode } from 'react'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  /** Extra classes merged after the base card styles. */
  className?: string
}

export function Card({ children, className = '', ...rest }: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-line bg-card p-5 ${className}`}
      {...rest}
    >
      {children}
    </div>
  )
}
