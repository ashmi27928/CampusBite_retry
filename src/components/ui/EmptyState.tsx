import { Utensils } from 'lucide-react'

export function EmptyState({ title, hint, photo, children }: { title: string; hint?: string; photo?: 'samosa' | 'biryani'; children?: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-14 text-center">
      {photo
        ? <img src={`/food/${photo}.webp`} alt="" width={208} height={208} className="mb-6 h-36 w-36 rounded-full object-cover shadow-card" />
        : <span className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-primary-pale text-primary"><Utensils size={32} strokeWidth={1.75} aria-hidden /></span>}
      <h2 className="text-xl md:text-2xl">{title}</h2>
      {hint && <p className="mt-1.5 text-ink-soft">{hint}</p>}
      {children && <div className="mt-5">{children}</div>}
    </div>
  )
}
