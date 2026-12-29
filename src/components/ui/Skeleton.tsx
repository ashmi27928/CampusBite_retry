export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`rounded-md bg-ink/10 motion-safe:animate-pulse ${className}`} />
}

export function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="page space-y-6">
      <Skeleton className="h-10 w-48" />
      <Skeleton className="h-64" />
    </div>
  )
}
