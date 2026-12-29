import { Minus, Plus } from 'lucide-react'

export function Stepper({ name, quantity, onAdd, onRemove }: {
  name: string
  quantity: number
  onAdd: () => void
  onRemove: () => void
}) {
  const button = 'flex h-11 w-11 items-center justify-center rounded-lg hover:bg-ink/5 active:bg-ink/10'
  return (
    <div className="flex shrink-0 items-center rounded-lg border border-ink/30 bg-white">
      <button className={button} onClick={onRemove} aria-label={`Remove one ${name}`}><Minus size={18} aria-hidden /></button>
      <span aria-live="polite" className="w-6 text-center font-medium tabular-nums">{quantity}</span>
      <button className={button} onClick={onAdd} aria-label={`Add one ${name}`}><Plus size={18} aria-hidden /></button>
    </div>
  )
}
