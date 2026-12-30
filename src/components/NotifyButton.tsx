import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { canPush, isPushOn, needsHomeScreen, turnOffPush, turnOnPush } from '@/services/push'
import { docsUrl, errorText } from '@/lib/utils'

export function NotifyButton({ label, className }: { label: string; className?: string }) {
  const qc = useQueryClient()
  const { data: on } = useQuery({ queryKey: ['push'], queryFn: isPushOn, enabled: canPush })
  const change = useMutation({
    mutationFn: () => (on ? turnOffPush() : turnOnPush()),
    onSettled: () => qc.invalidateQueries({ queryKey: ['push'] }),
  })

  if (needsHomeScreen) {
    return (
      <p className={className}>
        To get notifications on an iPhone, <a className="underline" href={docsUrl('install')}>add Nomu to your home screen</a> first.
      </p>
    )
  }
  if (on === undefined) return null

  return (
    <div className={className}>
      {on && <p role="status" className="text-center">Notifications are on for this device.</p>}
      <Button variant={on ? 'ghost' : 'outline'} className="w-full" disabled={change.isPending} onClick={() => change.mutate()}>
        {on ? 'Turn off notifications' : label}
      </Button>
      {change.error && <p role="alert" className="mt-3 text-red-700">{errorText(change.error)}</p>}
    </div>
  )
}
