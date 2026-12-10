export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="text-center py-20">
      <div className="text-brown-600/50 text-6xl mb-4">📭</div>
      <h3 className="font-display font-bold text-lg text-charcoal-900 mb-2">{title}</h3>
      {hint && <p className="text-brown-500 text-sm">{hint}</p>}
    </div>
  )
}
