import type { ReactNode } from 'react'
import { BackLink } from '@/components/ui/BackLink'
import { cn } from '@/lib/utils'

/** The title at the top of a page. */
export function PageHead({ title, back, className, aside, children }: {
  title: string
  back?: { to: string; label: string }
  /** Width of the content, matching the page below */
  className?: string
  aside?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className={cn('mx-auto max-w-6xl px-4 pt-6 md:pt-10', className)}>
      {back && <BackLink to={back.to}>{back.label}</BackLink>}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 max-w-full">
          <h1 className="break-words text-4xl md:text-6xl">{title}</h1>
          {children && <div className="mt-3 text-lg text-ink-soft">{children}</div>}
        </div>
        {aside}
      </div>
    </div>
  )
}
