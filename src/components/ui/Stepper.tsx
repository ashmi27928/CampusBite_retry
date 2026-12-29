import { Minus, Plus } from 'lucide-react'

export function Stepper({ name, quantity, onAdd, onRemove }: {
  name: string
  quantity: number
  onAdd: () => void
  onRemove: () => void
}) {
  const button = 'flex h-11 w-10 items-center justify-center rounded-xl hover:bg-primary-dark active:bg-primary-dark'
  return (
    <div className="on-dark flex shrink-0 items-center rounded-xl bg-primary text-white">
      <button className={button} onClick={onRemove} aria-label={`Remove one ${name}`}><Minus size={18} aria-hidden /></button>
      <span aria-live="polite" className="w-6 text-center font-semibold tabular-nums">{quantity}</span>
      <button className={button} onClick={onAdd} aria-label={`Add one ${name}`}><Plus size={18} aria-hidden /></button>
    </div>
  )
}
