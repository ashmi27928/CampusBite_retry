import { Minus, Plus } from 'lucide-react'

export function Stepper({ name, quantity, onAdd, onRemove }: {
  name: string
  quantity: number
  onAdd: () => void
  onRemove: () => void
}) {
  const button = 'flex h-11 w-10 items-center justify-center rounded-xl hover:bg-primary-pale active:bg-primary-pale'
  return (
    <div className="flex shrink-0 items-center rounded-xl border border-primary/40 bg-white text-primary-dark">
      <button className={button} onClick={onRemove} aria-label={`Remove one ${name}`}><Minus size={18} aria-hidden /></button>
      <span aria-live="polite" className="w-6 text-center font-semibold tabular-nums">{quantity}</span>
      <button className={button} onClick={onAdd} aria-label={`Add one ${name}`}><Plus size={18} aria-hidden /></button>
    </div>
  )
}
