import { Plate } from '@/components/Plate'

export function EmptyState({ title, hint, plate = false, children }: { title: string; hint?: string; plate?: boolean; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      {plate && <Plate filled={0} className="mx-auto mb-6 w-36" />}
      <h2 className="text-2xl">{title}</h2>
      {hint && <p className="mt-2 text-ink-soft">{hint}</p>}
      {children && <div className="mt-6">{children}</div>}
    </div>
  )
}
