import type { ReactNode } from 'react'
import { BackLink } from '@/components/ui/BackLink'
import { cn } from '@/lib/utils'

const tones = {
  mango: 'bg-mango text-primary',
  leaf: 'on-dark bg-leaf text-white',
  plum: 'on-dark bg-primary text-white',
  plain: 'bg-line text-ink',
}

/** The coloured band that opens every page. */
export function PageHead({ title, back, tone = 'mango', live = false, className, aside, children }: {
  title: string
  back?: { to: string; label: string }
  tone?: keyof typeof tones
  /** Set when the title changes while the page is open, so screen readers hear it */
  live?: boolean
  /** Width of the content, matching the page below */
  className?: string
  aside?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className={tones[tone]}>
      <div className={cn('mx-auto max-w-6xl px-4 pb-6 pt-5 md:pb-8 md:pt-8', className)}>
        {back && <BackLink to={back.to}>{back.label}</BackLink>}
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          <div className="min-w-0 max-w-full" role={live ? 'status' : undefined}>
            <h1 className="break-words text-5xl md:text-6xl">{title}</h1>
            {children && <div className="mt-1 text-lg">{children}</div>}
          </div>
          {aside}
        </div>
      </div>
    </div>
  )
}
