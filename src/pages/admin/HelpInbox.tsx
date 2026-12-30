import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { OrderStatusBadge } from '@/components/OrderStatusBadge'
import { PageHead } from '@/components/PageHead'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageSkeleton } from '@/components/ui/Skeleton'
import { StaleNotice } from '@/components/ui/StaleNotice'
import { helpTopics } from '@/lib/help'
import { errorText, pickupParts } from '@/lib/utils'
import { answerHelp, getInbox, type InboxMessage } from '@/services/admin'

const HOUR = 3_600_000

/** India's e-commerce rules: answer a complaint within 48 hours and solve it within a month. */
function late({ created_at, reply }: InboxMessage) {
  const hours = (Date.now() - Date.parse(created_at)) / HOUR
  if (hours > 30 * 24) return 'Open for over a month'
  return !reply && hours > 48 ? 'Waiting over 48 hours' : null
}

function Message({ message: m }: { message: InboxMessage }) {
  const qc = useQueryClient()
  const [reply, setReply] = useState(m.reply ?? '')
  const save = useMutation({
    mutationFn: (solved: boolean) => answerHelp(m.id, reply, solved),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['help-inbox'] }),
  })
  const sent = pickupParts(m.created_at)
  const problem = late(m)

  return (
    <li className="card">
      <div className="flex flex-wrap justify-between gap-x-4">
        <h3 className="font-semibold">{helpTopics[m.topic]}</h3>
        <p className="text-sm leading-6 text-ink-soft">{sent.day}, {sent.time} {sent.period}</p>
      </div>
      <p className="break-words text-sm text-ink-soft">{m.full_name}, {m.email}</p>
      {problem && <p className="text-sm font-semibold text-red-700">{problem}</p>}
      <p className="mt-2 whitespace-pre-line break-words">{m.message}</p>
      {m.order_number && (
        <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          {m.order_number}, {m.order_outlet} {m.order_status && <OrderStatusBadge status={m.order_status} />}
        </p>
      )}
      <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(true) }}>
        <label className="block font-semibold">Your answer
          <textarea required rows={3} maxLength={1000} value={reply} onChange={(e) => setReply(e.target.value)} className="input mt-1 h-auto py-2.5 font-normal" />
        </label>
        {save.error && <p role="alert" className="text-red-700">{errorText(save.error)}</p>}
        <div className="flex flex-wrap gap-2">
          <Button disabled={save.isPending || !reply.trim()}>Answer and mark solved</Button>
          <button type="button" className="btn-outline" disabled={save.isPending || !reply.trim() || reply.trim() === m.reply} onClick={() => save.mutate(false)}>Answer, keep open</button>
        </div>
      </form>
    </li>
  )
}

export function AdminHelp() {
  const qc = useQueryClient()
  const query = useQuery({ queryKey: ['help-inbox'], queryFn: getInbox, refetchInterval: 60_000 })
  const reopen = useMutation({ mutationFn: (m: InboxMessage) => answerHelp(m.id, m.reply!, false), onSettled: () => qc.invalidateQueries({ queryKey: ['help-inbox'] }) })

  if (query.isLoading) return <PageSkeleton />
  if (!query.data) return <ErrorState message={query.error?.message ?? ''} onRetry={() => query.refetch()} />
  const open = query.data.filter((m) => !m.solved_at)
  const solved = query.data.filter((m) => m.solved_at)

  return (
    <>
      <PageHead title="Help messages" className="max-w-2xl">
        <p>Answer within 48 hours, and solve it within a month. The person sees your answer on their Help page.</p>
      </PageHead>
      <div className="page max-w-2xl space-y-8">
        <StaleNotice query={query} />
        <section>
          <h2 className="mb-3 text-xl">Open ({open.length})</h2>
          {open.length === 0
            ? <EmptyState title="Nothing to answer" hint="New messages appear here." />
            : <ul className="space-y-4">{open.map((m) => <Message key={m.id} message={m} />)}</ul>}
        </section>
        {solved.length > 0 && (
          <section>
            <h2 className="mb-2 text-xl">Solved</h2>
            {reopen.error && <p role="alert" className="text-red-700">{errorText(reopen.error)}</p>}
            <ul className="rows">
              {solved.map((m) => (
                <li key={m.id} className="py-4">
                  <p className="font-semibold">{helpTopics[m.topic]}</p>
                  <p className="break-words text-sm text-ink-soft">{m.full_name}, {m.email}</p>
                  <p className="mt-1 whitespace-pre-line break-words">{m.message}</p>
                  <p className="mt-2 whitespace-pre-line break-words rounded-xl bg-wash p-3">{m.reply}</p>
                  <button className="min-h-11 px-1 underline underline-offset-4" aria-label={`Open again: message from ${m.full_name}`} disabled={reopen.isPending} onClick={() => reopen.mutate(m)}>Open again</button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  )
}
