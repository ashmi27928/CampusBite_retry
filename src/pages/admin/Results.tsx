import { useQuery } from '@tanstack/react-query'
import { PageHead } from '@/components/PageHead'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageSkeleton } from '@/components/ui/Skeleton'
import { dayLabel, formatTime } from '@/lib/utils'
import { getTrialResults, type OutletResults } from '@/services/results'

const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : 'No answers')

function Results({ outlet }: { outlet: OutletResults }) {
  const count = (...statuses: (keyof OutletResults['statuses'])[]) => statuses.reduce((sum, s) => sum + (outlet.statuses[s] ?? 0), 0)
  const most = Math.max(...outlet.days.map((d) => d.orders))
  const totals: [string, number | string, string?][] = [
    ['Orders', outlet.orders],
    ['Collected', count('COLLECTED')],
    ['Not collected', count('UNCOLLECTED')],
    ['Rejected', count('REJECTED')],
    ['Cancelled', count('CANCELLED')],
    ['Expired', count('EXPIRED')],
    ['Still open', count('PLACED', 'ACCEPTED', 'PREPARING', 'READY')],
    ['Ready on time', percent(outlet.on_time, outlet.answers), outlet.answers ? `${outlet.on_time} of ${outlet.answers} answers` : undefined],
  ]

  return (
    <section className="card md:p-6">
      <h2 className="text-xl">{outlet.name}</h2>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
        {totals.map(([label, value, note]) => (
          <div key={label}>
            <dt className="text-sm text-ink-soft">{label}</dt>
            <dd className="text-2xl font-bold tabular-nums">{value}</dd>
            {note && <dd className="text-sm text-ink-soft">{note}</dd>}
          </div>
        ))}
      </dl>

      <div className="mt-8 grid gap-8 md:grid-cols-[3fr_2fr]">
        <div>
          <h3 className="text-lg">Orders each day</h3>
          <ul className="mt-3 space-y-1.5">
            {outlet.days.map(({ day, orders }) => (
              <li key={day} className="grid grid-cols-[6rem_1fr] items-center gap-3 text-sm">
                <span className="text-ink-soft">{dayLabel(day)}</span>
                <span className="flex items-center gap-2 tabular-nums">
                  {orders > 0 && <span aria-hidden className="h-4 rounded-r bg-primary" style={{ width: `${(orders / most) * 85}%` }} />}
                  {orders}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="text-lg">Busiest pickup times</h3>
          <ol className="mt-3 space-y-1.5">
            {outlet.times.map(({ time, orders }) => (
              <li key={time} className="flex justify-between gap-4"><span>{formatTime(time)}</span><span className="tabular-nums text-ink-soft">{orders} {orders === 1 ? 'order' : 'orders'}</span></li>
            ))}
          </ol>
        </div>
      </div>

      {outlet.comments.length > 0 && (
        <>
          <h3 className="mt-8 text-lg">What students said</h3>
          <ul className="mt-2 divide-y divide-line">
            {outlet.comments.map(({ on_time, text }, i) => (
              <li key={i} className="py-3">
                <p className="break-words">{text}</p>
                <p className="text-sm text-ink-soft">{on_time ? 'Ready on time' : 'Not ready on time'}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

export function AdminResults() {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['results'], queryFn: getTrialResults })

  if (isLoading) return <PageSkeleton />
  if (!data) return <ErrorState message={error?.message ?? 'Could not load the results'} onRetry={() => refetch()} />

  return (
    <>
      <PageHead title="Trial results" back={{ to: '/admin', label: 'Manage outlets' }} className="max-w-4xl">
        Orders with a pickup time in the last 14 days, including today.
      </PageHead>
      <div className="page max-w-4xl space-y-4">
        {data.length === 0
          ? <EmptyState title="No orders yet" hint="Results appear after the first pickup day." />
          : data.map((outlet) => <Results key={outlet.id} outlet={outlet} />)}
      </div>
    </>
  )
}
