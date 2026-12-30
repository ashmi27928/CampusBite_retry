import { cloneElement, isValidElement } from 'react'
import { cn } from '@/lib/utils'

export function Button({ children, className = '', variant = 'primary', asChild = false, disabled = false, autoFocus, onClick }: {
  children: React.ReactNode
  className?: string
  variant?: 'primary' | 'accent' | 'outline' | 'ghost'
  asChild?: boolean
  disabled?: boolean
  autoFocus?: boolean
  onClick?: () => void
}) {
  const classes = cn({ primary: 'btn-primary', accent: 'btn-accent', outline: 'btn-outline', ghost: 'btn-ghost' }[variant], className)

  if (asChild && isValidElement<{ className?: string }>(children)) {
    return cloneElement(children, { className: cn(classes, children.props.className) })
  }

  return (
    <button className={classes} disabled={disabled} autoFocus={autoFocus} onClick={onClick}>
      {children}
    </button>
  )
}
