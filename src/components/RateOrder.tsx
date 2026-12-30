import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Star } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { hasAnswered, rateOrder } from '@/services/results'
import { cn, errorText } from '@/lib/utils'

const words = ['Bad', 'Not great', 'OK', 'Good', 'Great']

/** Asked once, on an order that was collected. */
export function RateOrder({ orderId }: { orderId: string }) {
  const qc = useQueryClient()
  const [stars, setStars] = useState(0)
  const [onTime, setOnTime] = useState<boolean>()
  const [comment, setComment] = useState('')
  const queryKey = ['answered', orderId]
  const { data: answered } = useQuery({ queryKey, queryFn: () => hasAnswered(orderId) })
  const send = useMutation({
    mutationFn: () => rateOrder(orderId, stars, onTime!, comment),
    onSuccess: () => qc.setQueryData(queryKey, true),
  })

  if (answered === undefined) return null
  if (answered) return <p role="status" className="card">Thanks for rating this order.</p>

  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); send.mutate() }}>
      <fieldset>
        <legend className="text-lg font-bold">How was it?</legend>
        <div className="-ml-2 mt-1 flex items-center">
          {words.map((word, i) => (
            <label key={word} className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-xl has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ink">
              <input type="radio" name="stars" className="sr-only" checked={stars === i + 1} onChange={() => setStars(i + 1)} />
              <Star size={30} strokeWidth={1.75} aria-hidden className={cn('transition-colors', i < stars ? 'fill-primary-bright text-primary-bright' : 'text-ink-soft')} />
              <span className="sr-only">{i + 1} {i === 0 ? 'star' : 'stars'}, {word}</span>
            </label>
          ))}
          <span aria-hidden className="ml-2 font-medium">{words[stars - 1]}</span>
        </div>
      </fieldset>
      {stars > 0 && (
        <>
          <fieldset className="mt-4">
            <legend className="mb-2 font-bold">Was it ready on time?</legend>
            <div className="flex gap-2">
              {[true, false].map((value) => (
                <label key={String(value)} className="choice min-h-11 flex-1">
                  <input type="radio" name="on-time" className="sr-only" checked={onTime === value} onChange={() => setOnTime(value)} />
                  {value ? 'Yes' : 'No'}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="mt-4 block">Anything to add? (optional)
            <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} rows={3} className="input mt-1 h-auto py-2.5" />
          </label>
          <p className="mt-1 text-sm text-ink-soft">The outlet and the people who run Nomu can read this. Your name isn’t shown.</p>
          {send.error && <p role="alert" className="mt-3 text-red-700">{errorText(send.error)}</p>}
          <Button className="mt-4 w-full" disabled={send.isPending || onTime === undefined}>{send.isPending ? 'Sending…' : 'Send rating'}</Button>
        </>
      )}
    </form>
  )
}
