import { cloneElement, isValidElement } from 'react'
import { cn } from '@/lib/utils'

export function Button({ children, className = '', variant = 'primary', size = 'md', asChild = false, disabled = false, onClick }: {
  children: React.ReactNode
  className?: string
  variant?: 'primary' | 'outline' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
  asChild?: boolean
  disabled?: boolean
  onClick?: () => void
}) {
  const base = 'font-medium rounded-lg transition-colors disabled:opacity-70 disabled:pointer-events-none'
  const variants = {
    primary: 'bg-orange-500 text-white hover:bg-orange-600',
    outline: 'border border-brown-600 text-brown-600 hover:bg-brown-600 hover:text-white',
    ghost: 'bg-transparent text-brown-600 hover:bg-brown-50',
  }
  const sizes = {
    sm: 'py-2 px-3 text-sm',
    md: 'py-3 px-6 text-base',
    lg: 'py-3.5 px-8 text-lg',
  }

  const classes = cn(base, variants[variant], sizes[size], className)

  if (asChild && isValidElement<{ className?: string }>(children)) {
    return cloneElement(children, { className: cn('inline-block text-center', classes, children.props.className) })
  }

  return (
    <button className={classes} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  )
}
