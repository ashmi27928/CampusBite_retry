import { cn } from '@/lib/utils'

/** "1:00", with a thali and a doughnut for its zeros. Decoration: say the time in text next to it. */
export function BigTime({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('one-oclock text-primary-bright', className)}>
      <svg viewBox="0 0 74 100"><path d="M12 25 48 9V91" /></svg>
      <svg viewBox="0 0 26 100"><path d="M13 32v.01M13 72v.01" /></svg>
      <img src="/food/thali-plate.webp" alt="" width={800} height={800} className="turn" />
      <img src="/food/doughnut-cut.webp" alt="" width={800} height={800} className="turn turn-back" />
    </div>
  )
}
