import { useDeferredValue, useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PageHead } from '@/components/PageHead'
import { SearchField } from '@/components/SearchField'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { errorText } from '@/lib/utils'
import { findPeople, forgiveNoShows, setBlocked, type Person } from '@/services/admin'

const roles: Record<Person['role'], string> = { student: 'Student', vendor: 'Vendor', admin: 'Admin' }

export function AdminUsers() {
  const qc = useQueryClient()
  const [text, setText] = useState('')
  const search = useDeferredValue(text.trim())
  const { data: people, isLoadingError, error, refetch } = useQuery({
    queryKey: ['people', search],
    queryFn: () => findPeople(search),
    placeholderData: keepPreviousData,
  })
  const change = useMutation({
    mutationFn: (run: () => Promise<void>) => run(),
    onSettled: () => qc.invalidateQueries({ queryKey: ['people'] }),
  })

  return (
    <>
      <PageHead title="Users" className="max-w-3xl">
        <p>Blocked people and uncollected orders come first. Search to find anyone else.</p>
      </PageHead>
      <div className="page max-w-3xl space-y-5">
        <SearchField label="Search by name or email" value={text} onChange={(e) => setText(e.target.value)} />
        {change.error && <p role="alert" className="text-red-700">{errorText(change.error)}</p>}
        {isLoadingError ? <ErrorState message={error.message} onRetry={() => refetch()} />
        : !people ? <div role="status" aria-label="Loading people"><Skeleton className="h-48" /></div>
        : people.length === 0 ? <EmptyState title="Nobody found" hint="Check the spelling. People appear here after they log in once." />
        : (
          <ul className="card rows py-1">
            {people.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4">
                <div className="min-w-0 flex-1 basis-56">
                  <p className="break-words font-semibold">{p.full_name}</p>
                  <p className="break-all text-ink-soft">{p.email}</p>
                  <p className="text-sm text-ink-soft">{roles[p.role]}{p.outlet && ` at ${p.outlet}`}</p>
                  {!p.is_active && <p className="text-sm font-semibold text-red-700">Blocked from ordering</p>}
                  {p.no_shows > 0 && <p className="text-sm font-semibold text-red-700">{p.no_shows} uncollected {p.no_shows === 1 ? 'order' : 'orders'} in 30 days</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {p.no_shows > 0 && (
                    <button className="btn-outline" aria-label={`Forgive uncollected orders of ${p.full_name}`} disabled={change.isPending} onClick={() => change.mutate(() => forgiveNoShows(p.id))}>Forgive</button>
                  )}
                  {p.role !== 'admin' && (
                    <button
                      className={p.is_active ? 'btn-ghost text-red-700' : 'btn-outline'}
                      aria-label={`${p.is_active ? 'Block' : 'Unblock'} ${p.full_name}`}
                      disabled={change.isPending}
                      onClick={() => {
                        if (!p.is_active || window.confirm(`Block ${p.full_name} from ordering? They can still ask for help.`)) change.mutate(() => setBlocked(p.id, p.is_active))
                      }}
                    >
                      {p.is_active ? 'Block' : 'Unblock'}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}
