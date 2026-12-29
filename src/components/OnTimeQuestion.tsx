import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { answerOnTime, hasAnswered } from '@/services/results'
import { errorText } from '@/lib/utils'

/** Asked once, on an order that was collected. */
export function OnTimeQuestion({ orderId }: { orderId: string }) {
  const qc = useQueryClient()
  const [onTime, setOnTime] = useState<boolean>()
  const [comment, setComment] = useState('')
  const queryKey = ['answered', orderId]
  const { data: answered } = useQuery({ queryKey, queryFn: () => hasAnswered(orderId) })
  const send = useMutation({
    mutationFn: () => answerOnTime(orderId, onTime!, comment),
    onSuccess: () => qc.setQueryData(queryKey, true),
  })

  if (answered === undefined) return null
  if (answered) return <p role="status" className="card">Thanks for telling us if it was on time.</p>

  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); send.mutate() }}>
      <fieldset>
        <legend className="mb-3 text-lg font-bold">Was it ready on time?</legend>
        <div className="flex gap-2">
          {[true, false].map((value) => (
            <label key={String(value)} className="choice min-h-11 flex-1">
              <input type="radio" name="on-time" className="sr-only" checked={onTime === value} onChange={() => setOnTime(value)} />
              {value ? 'Yes' : 'No'}
            </label>
          ))}
        </div>
      </fieldset>
      {onTime !== undefined && (
        <>
          <label className="mt-4 block">Anything to add? (optional)
            <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} rows={3} className="input mt-1 h-auto py-2.5" />
          </label>
          <p className="mt-1 text-sm text-ink-soft">The people who run Nomu read this. Your name isn’t shown.</p>
          {send.error && <p role="alert" className="mt-3 text-red-700">{errorText(send.error)}</p>}
          <Button className="mt-4 w-full" disabled={send.isPending}>Send answer</Button>
        </>
      )}
    </form>
  )
}
