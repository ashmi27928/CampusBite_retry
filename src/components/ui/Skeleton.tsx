export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-md bg-brown-600/10 ${className}`}
    />
  )
}
