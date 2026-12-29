import type { InputHTMLAttributes } from 'react'
import { Search } from 'lucide-react'
import { cn } from '@/lib/utils'

export function SearchField({ label, className, ...props }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <span className={cn('relative block', className)}>
      <Search size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-soft" aria-hidden />
      <input type="search" enterKeyHint="search" autoComplete="off" aria-label={label} placeholder={label} className="input rounded-full pl-12" {...props} />
    </span>
  )
}
