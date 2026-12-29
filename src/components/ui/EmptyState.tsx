import { FoodTile, type FoodKind } from '@/components/Food'

export function EmptyState({ title, hint, food, children }: { title: string; hint?: string; food?: FoodKind; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      {food && <FoodTile kind={food} className="mx-auto mb-6 h-32 w-32" />}
      <h2 className="text-3xl">{title}</h2>
      {hint && <p className="mt-2 text-ink-soft">{hint}</p>}
      {children && <div className="mt-6">{children}</div>}
    </div>
  )
}
