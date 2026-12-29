import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** A gas ring seen from above. Flames take the text colour. Whatever is inside sits on the iron cap. */
export function Burner({ lit, jets = 60, cooking = false, className, children }: {
  /** Out of 60, clockwise from the top */
  lit: number
  /** Fewer, bigger flames for small sizes */
  jets?: 20 | 60
  cooking?: boolean
  className?: string
  children?: ReactNode
}) {
  const small = jets === 20
  return (
    <div className={cn('relative aspect-square shrink-0', cooking && 'cooking', className)}>
      <svg viewBox="-100 -100 200 200" className="h-full w-full" aria-hidden>
        <circle r={small ? 54 : 80} className="fill-ink" />
        {small ? <circle r="22" className="fill-white" /> : <circle r="76.5" fill="none" className="stroke-ink-soft/60" strokeWidth="0.8" />}
        {Array.from({ length: jets }, (_, i) => {
          const on = i < (lit * jets) / 60
          return (
            <g key={i} transform={`rotate(${((i + 0.5) * 360) / jets}) translate(0 ${small ? -57 : -82})`}>
              <circle r={small ? 3 : 1.3} className="fill-ink-soft" />
              <g className="flame" style={{ '--i': i, transform: on ? undefined : 'scaleY(0)' } as CSSProperties}>
                {small ? (
                  <path d="M0 1C-9 0-8-12 0-33 8-12 9 0 0 1z" fill="currentColor" />
                ) : (
                  <>
                    <path d="M0 1C-5 0-4.5-6 0-17 4.5-6 5 0 0 1z" fill="currentColor" />
                    <path d="M0 0C-2.2-1-2-4 0-8 2-4 2.2-1 0 0z" className="fill-white/70" />
                  </>
                )}
              </g>
            </g>
          )
        })}
        {/* The iron arms that hold the pan */}
        {[45, 135, 225, 315].map((angle) => (
          <rect key={angle} transform={`rotate(${angle})`} x={small ? -8 : -3} y="-100" width={small ? 16 : 6} height={small ? 50 : 24} rx={small ? 3 : 1.5} className="fill-ink" />
        ))}
      </svg>
      {children && <div className="absolute inset-[13%] flex flex-col items-center justify-center rounded-full text-center text-white">{children}</div>}
    </div>
  )
}

/** The name, with the ring as its o. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span translate="no" className={cn('inline-flex items-center font-display font-black leading-none tracking-tight [font-stretch:125%]', className)}>
      <span className="sr-only">Nomu</span>
      <span aria-hidden>n</span>
      <Burner lit={60} jets={20} className="mx-[0.02em] h-[1.05em] text-primary" />
      <span aria-hidden>mu</span>
    </span>
  )
}
