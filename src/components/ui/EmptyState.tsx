import { Burner } from '@/components/Burner'

/** The gas is off: nothing here yet. */
export function EmptyState({ title, hint, children }: { title: string; hint?: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-14">
      <Burner lit={0} jets={20} className="mb-6 w-20" />
      <h2 className="text-3xl md:text-4xl">{title}</h2>
      {hint && <p className="mt-3 text-lg text-ink-soft">{hint}</p>}
      {children && <div className="mt-6">{children}</div>}
    </div>
  )
}
