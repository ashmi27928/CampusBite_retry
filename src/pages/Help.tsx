import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PageHead } from '@/components/PageHead'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { useAuth } from '@/contexts/AuthContext'
import { useOrders } from '@/hooks/useOrders'
import { helpTopics } from '@/lib/help'
import { dayInText, docsUrl, errorText, pickupParts } from '@/lib/utils'
import { askForHelp, getMyHelpRequests } from '@/services/account'

export function Help() {
  const { user } = useAuth()
  const qc = useQueryClient()
  const [params] = useSearchParams()
  const [topic, setTopic] = useState(params.has('order') ? 'order' : '')
  const [orderId, setOrderId] = useState(params.get('order') ?? '')
  const [message, setMessage] = useState('')
  const { data: orders = [] } = useOrders(user?.id)
  const queryKey = ['help', user?.id]
  const asked = useQuery({ queryKey, queryFn: () => getMyHelpRequests(user!.id) })
  const send = useMutation({
    mutationFn: () => askForHelp(topic, message, orderId || null),
    onSuccess: () => {
      setMessage('')
      return qc.invalidateQueries({ queryKey })
    },
  })

  return (
    <>
      <PageHead title="Help" className="max-w-2xl">
        <p>Many answers are in the <a className="underline underline-offset-4" href={docsUrl('faq')}>common questions</a>. For food you’re waiting for now, ask at the outlet’s counter first.</p>
      </PageHead>
      <div className="page max-w-2xl space-y-8">
        <form className="card space-y-4" onSubmit={(e) => { e.preventDefault(); send.mutate() }}>
          <label className="block font-semibold">What is it about?
            <select required value={topic} onChange={(e) => setTopic(e.target.value)} className="input mt-1 font-normal">
              <option value="" disabled>Choose a topic</option>
              {Object.entries(helpTopics).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          {orders.length > 0 && (
            <label className="block font-semibold">Which order? (optional)
              <select value={orderId} onChange={(e) => setOrderId(e.target.value)} className="input mt-1 font-normal">
                <option value="">Not about one order</option>
                {orders.map((o) => {
                  const { day, time, period } = pickupParts(o.scheduled_pickup_at)
                  return <option key={o.id} value={o.id}>{o.outlets?.name ?? 'Outlet'}, {day} {time} {period}</option>
                })}
              </select>
            </label>
          )}
          <label className="block font-semibold">What happened?
            <textarea required value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} rows={5} className="input mt-1 h-auto py-2.5 font-normal" />
          </label>
          <p className="text-sm text-ink-soft">Only you and Nomu’s admins can read this. The answer appears on this page.</p>
          {send.error && <p role="alert" className="text-red-700">{errorText(send.error)}</p>}
          {send.isSuccess && !message && <p role="status" className="font-semibold text-ready">Message sent. It’s in the list below.</p>}
          <Button className="w-full" disabled={send.isPending}>{send.isPending ? 'Sending…' : 'Send message'}</Button>
        </form>

        {asked.isLoading && <div role="status" aria-label="Loading your messages"><Skeleton className="h-24" /></div>}
        {asked.isLoadingError && <ErrorState message={asked.error.message} onRetry={() => asked.refetch()} />}
        {!!asked.data?.length && (
          <section>
            <h2 className="mb-3 text-xl">Your messages</h2>
            <ul className="space-y-3">
              {asked.data.map((request) => (
                <li key={request.id} className="card">
                  <p className="flex flex-wrap justify-between gap-x-4">
                    <span className="font-semibold">{helpTopics[request.topic]}</span>
                    <span className="text-sm leading-6 text-ink-soft">{request.solved_at ? 'Solved' : request.reply ? 'Answered' : 'Waiting for an answer'}, sent {dayInText(pickupParts(request.created_at).day)}</span>
                  </p>
                  <p className="mt-1 whitespace-pre-line break-words">{request.message}</p>
                  {request.order_id && <Link to={`/student/orders/${request.order_id}`} className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">See the order</Link>}
                  {request.reply && (
                    <div className="mt-3 rounded-xl bg-wash p-3">
                      <p className="text-sm font-semibold">Nomu’s answer</p>
                      <p className="whitespace-pre-line break-words">{request.reply}</p>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  )
}
