import { cn } from '@/lib/utils'

/** The name. With `short`, everything after the n folds into the colon of a pickup time: "nomu" becomes "n:". */
export function Logo({ short = false, mark = 'colon', className }: { short?: boolean; mark?: string; className?: string }) {
  return (
    <svg viewBox="0 7.4 86 18.6" aria-hidden className={cn('logo h-6 w-auto overflow-visible', short && `is-short is-${mark}`, className)}>
      <path d="M3 23V10.5M3 15.5c0-3 2.4-5.2 6-5.2s6 2.2 6 5.2V23" />
      <g className="logo-o">
        <path pathLength="1" d="M22.4 16.65a6.35 6.35 0 0 1 12.7 0" />
        <path pathLength="1" d="M35.1 16.65a6.35 6.35 0 0 1-12.7 0" />
        <circle className="logo-plate" cx="28.75" cy="16.65" r="1.1" />
      </g>
      <path className="logo-m" d="M43 23V10.5M43 15c0-2.8 1.9-4.7 4.8-4.7s4.8 1.9 4.8 4.7V23M52.6 15c0-2.8 1.9-4.7 4.8-4.7s4.8 1.9 4.8 4.7V23" />
      <path className="logo-u" d="M82.2 10.5V23M70.2 10.5v7.3c0 3 2.4 5.2 6 5.2s6-2.2 6-5.2" />
    </svg>
  )
}
