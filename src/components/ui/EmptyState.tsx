export function EmptyState({ title, hint, children }: { title: string; hint?: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <h2 className="text-2xl">{title}</h2>
      {hint && <p className="mt-2 text-ink-soft">{hint}</p>}
      {children && <div className="mt-6">{children}</div>}
    </div>
  )
}
