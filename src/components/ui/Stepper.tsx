import { Minus, Plus } from 'lucide-react'

export function Stepper({ name, quantity, onAdd, onRemove }: {
  name: string
  quantity: number
  onAdd: () => void
  onRemove: () => void
}) {
  const button = 'flex h-11 w-11 items-center justify-center rounded-full hover:bg-ink/5 active:bg-ink/10'
  return (
    <div className="flex shrink-0 items-center rounded-full border border-primary/60 bg-white text-primary">
      <button className={button} onClick={onRemove} aria-label={`Remove one ${name}`}><Minus size={18} aria-hidden /></button>
      <span aria-live="polite" className="w-6 text-center font-semibold tabular-nums">{quantity}</span>
      <button className={button} onClick={onAdd} aria-label={`Add one ${name}`}><Plus size={18} aria-hidden /></button>
    </div>
  )
}
