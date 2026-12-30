import { useQuery } from '@tanstack/react-query'
import { Star } from 'lucide-react'
import { PageHead } from '@/components/PageHead'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageSkeleton } from '@/components/ui/Skeleton'
import { useAuth } from '@/contexts/AuthContext'
import { getMyFeedback } from '@/services/results'

export function VendorFeedback() {
  const outletId = useAuth().profile?.outlet_id
  const { data, isLoading, isLoadingError, error, refetch } = useQuery({ queryKey: ['feedback', outletId], queryFn: getMyFeedback, enabled: !!outletId })

  if (!outletId) return <EmptyState title="No outlet assigned" hint="Ask the campus admin to assign you to an outlet." />
  if (isLoading) return <PageSkeleton />
  if (isLoadingError) return <ErrorState message={error.message} onRetry={() => refetch()} />
  if (!data?.answers) return <EmptyState title="Not enough ratings yet" hint="They show here the day after, once 5 students have answered. That keeps each answer private." />

  return (
    <>
      <PageHead title="Feedback" className="max-w-2xl">
        <p>Only you and Nomu’s admins can read the comments. New ratings show the next day. Students see your stars once 10 of them have rated you.</p>
      </PageHead>
      <div className="page max-w-2xl space-y-8">
        <dl className="card grid grid-cols-2 gap-4">
          <div className="flex flex-col-reverse justify-end">
            <dt className="text-sm text-ink-soft">out of 5, from {data.ratings} {data.ratings === 1 ? 'rating' : 'ratings'}</dt>
            <dd className="text-3xl font-bold tabular-nums">{data.average?.toFixed(1) ?? '--'}</dd>
          </div>
          <div className="flex flex-col-reverse justify-end">
            <dt className="text-sm text-ink-soft">ready on time, from {data.answers} {data.answers === 1 ? 'answer' : 'answers'}</dt>
            <dd className="text-3xl font-bold tabular-nums">{Math.round((100 * data.on_time) / data.answers)}%</dd>
          </div>
        </dl>
        <section>
          <h2 className="mb-2 text-xl">Comments</h2>
          {data.comments.length === 0 && <p className="text-ink-soft">Nobody has written one yet.</p>}
          <ul className="rows">
            {data.comments.map((c, i) => (
              <li key={i} className="py-3">
                <p className="flex items-center gap-3 text-sm text-ink-soft">
                  {c.rating && (
                    <span className="inline-flex items-center gap-1 font-semibold text-ink">
                      <Star size={16} className="fill-primary-bright text-primary-bright" aria-hidden />{c.rating}<span className="sr-only"> out of 5</span>
                    </span>
                  )}
                  {c.on_time !== null && (c.on_time ? 'Ready on time' : 'Not ready on time')}
                </p>
                <p className="mt-0.5 whitespace-pre-line break-words">{c.text}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}
