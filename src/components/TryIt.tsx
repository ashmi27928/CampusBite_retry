import { useEffect, useState } from 'react'
import { OrderSteps, PickupTime } from '@/components/OrderCard'
import { Button } from '@/components/ui/Button'
import { QRCodeComponent } from '@/components/ui/QRCode'
import { cn, formatPrice } from '@/lib/utils'

const dishes = [
  { name: 'Samosa', photo: 'samosa', price: 2500 },
  { name: 'Momos', photo: 'momos', price: 8000 },
  { name: 'Coffee', photo: 'coffee', price: 3500 },
]
const times = ['12:45', '1:00', '1:15', '1:30']
const progress = ['PLACED', 'ACCEPTED', 'PREPARING', 'READY'] as const
const notes = ['The outlet sees your order straight away.', 'The outlet said yes.', 'Your food is being cooked.', 'Show the code, pay and eat.']

/** A pretend order that lives only on this page. It never talks to the database. */
export function TryIt() {
  const [dish, setDish] = useState<(typeof dishes)[number]>()
  const [time, setTime] = useState<string>()
  const [at, setAt] = useState(0)
  const started = !!dish && !!time

  useEffect(() => {
    if (!started || at === progress.length - 1) return
    const next = setTimeout(() => setAt(at + 1), 1100)
    return () => clearTimeout(next)
  }, [started, at])

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_1fr_1.15fr] lg:gap-8">
      <fieldset className="min-w-0">
        <legend className="mb-4 text-xl font-bold md:text-2xl">1. Pick your food</legend>
        <div className="grid gap-3">
          {dishes.map((d) => (
            <label key={d.name} className="choice justify-start gap-4 p-3">
              <input type="radio" name="try-dish" className="sr-only" checked={dish === d} onChange={() => setDish(d)} />
              <img src={`/food/${d.photo}.webp`} alt="" width={64} height={64} loading="lazy" className="h-16 w-16 rounded-full object-cover" />
              <span className="text-lg">{d.name}</span>
              <span className="ml-auto pr-2 tabular-nums">{formatPrice(d.price)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="min-w-0">
        <legend className="mb-4 text-xl font-bold md:text-2xl">2. Pick a time</legend>
        <div className="grid grid-cols-2 gap-3">
          {times.map((t) => (
            <label key={t} className="choice min-h-[5.5rem] text-3xl font-bold tabular-nums tracking-tight">
              <input type="radio" name="try-time" className="sr-only" checked={time === t} onChange={() => setTime(t)} />
              <span>{t}<span className="sr-only"> pm</span></span>
            </label>
          ))}
        </div>
        <p className="mt-4 text-ink-soft">In the app you only see times the kitchen can still make.</p>
      </fieldset>

      <section aria-labelledby="try-order" className="min-w-0">
        <h3 id="try-order" className="mb-4 text-xl font-bold md:text-2xl">3. Collect it</h3>
        {started ? (
          <div className="card p-5">
            <PickupTime time={time} period="pm" day="Today" />
            <p className="mt-2">1 {dish.name}, {formatPrice(dish.price)}</p>
            <OrderSteps status={progress[at]} className="mt-5" />
            <p role="status" className="mt-4 text-ink-soft">{notes[at]}</p>
            {/* Opens the home page, so scanning it does no harm */}
            <div className={cn('mx-auto mt-3 max-w-[11rem] transition-opacity duration-300', at < 3 && 'opacity-10')} aria-hidden={at < 3}>
              <QRCodeComponent value={window.location.origin} />
            </div>
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-dashed border-line pt-3">
              <p className="text-sm text-ink-soft">Example, no real order</p>
              <Button
                variant="ghost"
                onClick={() => {
                  setDish(undefined)
                  setTime(undefined)
                  setAt(0)
                  // This button disappears, so keyboard focus goes back to the first choice
                  document.querySelector<HTMLInputElement>('[name=try-dish]')?.focus()
                }}
              >
                Start again
              </Button>
            </div>
          </div>
        ) : (
          <p className="grid min-h-[12.5rem] place-items-center rounded-2xl border border-dashed border-ink/25 px-8 text-center text-lg text-ink-soft">
            {dish ? 'Now pick a time.' : time ? 'Now pick your food.' : 'Your example order appears here.'}
          </p>
        )}
      </section>
    </div>
  )
}
