import { OutletGrid } from '@/components/OutletGrid'

export default function Outlets() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <h1 className="font-display text-3xl font-bold text-charcoal-900 mb-2">Campus food outlets</h1>
      <p className="mb-8 text-brown-600">
        Pick an outlet, build your order and choose when to collect it.
      </p>
      <OutletGrid />
    </div>
  )
}
