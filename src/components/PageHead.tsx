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
    <div className={cn('mx-auto max-w-6xl px-4 pt-5 md:pt-8', className)}>
      {back && <BackLink to={back.to}>{back.label}</BackLink>}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 max-w-full">
          <h1 className="break-words text-2xl md:text-3xl">{title}</h1>
          {children && <div className="mt-1 text-ink-soft">{children}</div>}
        </div>
        {aside}
      </div>
    </div>
  )
}
