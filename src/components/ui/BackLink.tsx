import { Link } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'

export function BackLink({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to} className="-ml-1 -mt-2 mb-1 inline-flex min-h-11 items-center gap-1 text-ink-soft hover:text-ink hover:underline">
      <ChevronLeft size={18} aria-hidden />
      {children}
    </Link>
  )
}
