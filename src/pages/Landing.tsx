import { useState, type CSSProperties } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { FoodTile, type FoodKind } from '@/components/Food'
import { OrderSteps, PickupTime, steps } from '@/components/OrderCard'
import { OutletGrid } from '@/components/OutletGrid'
import { SearchField } from '@/components/SearchField'
import { cn, docsUrl } from '@/lib/utils'
import type { Order } from '@/types/database'

type Status = Order['order_status']

const dishes: [FoodKind, string][] = [
  ['samosa', 'Samosa'], ['coffee', 'Coffee'], ['noodles', 'Maggi'], ['pizza', 'Pizza'],
  ['biryani', 'Biryani'], ['momos', 'Momos'], ['sandwich', 'Sandwich'], ['shake', 'Shakes'],
  ['burger', 'Burger'], ['roll', 'Rolls'], ['fries', 'Fries'], ['juice', 'Juice'],
]

const stepText: Partial<Record<Status, string>> = {
  PLACED: 'The outlet sees your food and pickup time. You can still cancel.',
  ACCEPTED: 'The outlet has agreed to make your order.',
  PREPARING: 'The kitchen is making your food.',
  READY: 'Your QR code appears. Show it at the counter and pay.',
  COLLECTED: 'You have your food, and the order is complete.',
}

const questions = [
  { q: 'Who can order?', a: 'Anyone with an @srmap.edu.in Google account.' },
  { q: 'How do I pay?', a: 'At the counter when you collect, in cash or with the outlet’s UPI QR. Online payment is coming soon.' },
  { q: 'Can I cancel?', a: 'Yes, until the outlet accepts your order.' },
  { q: 'How far ahead can I order?', a: 'For today or the next six days, if the outlet has times left.' },
  { q: 'How many orders can I have?', a: 'Two upcoming orders at a time.' },
  { q: 'What if the outlet can’t make it?', a: 'Your order page tells you, and you don’t need to pay.' },
]

function FollowAnOrder() {
  const [status, setStatus] = useState<Status>('READY')
  return (
    <div className="grid items-center gap-8 md:grid-cols-2 md:gap-16">
      <ol>
        {steps.map((step) => (
          <li key={step.status}>
            <button
              onClick={() => setStatus(step.status)}
              aria-pressed={status === step.status}
              className={cn(
                'w-full rounded-2xl px-5 py-3 text-left transition-colors',
                status === step.status ? 'bg-mango text-primary' : 'hover:bg-white/10 active:bg-white/20'
              )}
            >
              <span className="block font-display text-2xl font-bold leading-tight">{step.label}</span>
              <span className="block">{stepText[step.status]}</span>
            </button>
          </li>
        ))}
      </ol>
      <figure className="rounded-2xl bg-white p-6 text-ink">
        <figcaption className="text-ink-soft">Example order</figcaption>
        <div className="mb-6 mt-3 flex items-center justify-between gap-4">
          <PickupTime time="1:15" period="pm" day="Today" />
          <FoodTile kind="sandwich" className="h-20 w-20" />
        </div>
        <OrderSteps status={status} />
      </figure>
    </div>
  )
}

export default function Landing() {
  const navigate = useNavigate()
  return (
    <>
      <section className="bg-mango text-primary">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 pb-10 pt-8 md:min-h-[min(calc(100vh-4rem),44rem)] md:grid-cols-[1fr_1.1fr] md:gap-14 md:py-12">
          <div>
            <h1 className="text-6xl leading-[0.9] sm:text-7xl sm:leading-[0.9] md:text-6xl md:leading-[0.9] lg:text-[5.5rem] lg:leading-[0.9]">
              Pick your food, <span className="block">pick your time</span>
            </h1>
            <p className="mt-4 max-w-md text-lg md:text-xl">
              Order ahead from SRM AP outlets, then collect with a QR code and pay at the counter.
            </p>
            <form
              role="search"
              className="mt-6 flex max-w-md gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                navigate(`/outlets?q=${encodeURIComponent(String(new FormData(e.currentTarget).get('q')).trim())}`)
              }}
            >
              <SearchField name="q" label="Search for a dish" className="min-w-0 flex-1" />
              <button className="btn-primary shrink-0">Search</button>
            </form>
            <Link to="/outlets" className="mt-2 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">See all outlets</Link>
          </div>
          <ul aria-label="Popular searches" className="lay-out grid grid-cols-4 gap-x-2 gap-y-3 sm:gap-4">
            {dishes.map(([kind, name], i) => (
              <li key={kind} style={{ '--i': i } as CSSProperties}>
                <Link to={`/outlets?q=${name}`} className="group block text-center font-semibold max-[359px]:text-sm">
                  <FoodTile kind={kind} className="aspect-square w-full rounded-2xl duration-150 [transition-property:transform] motion-safe:group-active:scale-[0.97]" />
                  <span className="mt-1 block group-hover:underline">{name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 md:py-20">
        <h2 className="mb-6 text-5xl">Where to order</h2>
        <OutletGrid limit={6} />
      </section>

      <section className="on-dark bg-primary py-14 text-white md:py-20">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-5xl">What happens after you order</h2>
          <p className="mb-8 mt-2 text-lg">Tap a step to see it on the order.</p>
          <FollowAnOrder />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 md:py-20">
        <h2 className="mb-8 text-5xl">Before you order</h2>
        <dl className="grid gap-x-16 gap-y-8 md:grid-cols-2">
          {questions.map(({ q, a }) => (
            <div key={q}>
              <dt className="font-display text-2xl font-bold leading-tight">{q}</dt>
              <dd className="mt-1 text-lg text-ink-soft">{a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <footer className="bg-mango text-primary">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-4xl">Work at an outlet?</h2>
          <p className="mt-2 max-w-xl text-lg">
            Accept orders, mark them ready and pause new ones during a rush. The campus admin can add your outlet and invite you.
          </p>
          <a href={docsUrl('vendor-guide')} className="mt-2 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Read the vendor guide</a>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-x-6 border-t border-primary/30 pt-4">
            <span>CampusBite, for SRM AP</span>
            <div className="flex gap-6">
              <a href={docsUrl('student-guide')} className="py-3 hover:underline">Help</a>
              <a href={docsUrl('privacy')} className="py-3 hover:underline">Privacy</a>
              <a href={docsUrl('contact')} className="py-3 hover:underline">Contact</a>
            </div>
          </div>
        </div>
      </footer>
    </>
  )
}
