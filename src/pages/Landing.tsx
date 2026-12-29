import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Burner } from '@/components/Burner'
import { steps } from '@/components/OrderCard'
import { OutletGrid } from '@/components/OutletGrid'
import { SearchField } from '@/components/SearchField'
import { useFirstSlots, useOutlets } from '@/hooks/useOutlets'
import { flamesForStatus, flamesForTime } from '@/lib/burner'
import { cn, dayInText, docsUrl, pickupParts } from '@/lib/utils'
import type { Order } from '@/types/database'

type Status = Order['order_status']

const dishes = ['Maggi', 'Samosa', 'Biryani', 'Momos', 'Pizza', 'Coffee', 'Sandwich', 'Shakes', 'Burger', 'Rolls', 'Fries', 'Juice']

const stepText: Partial<Record<Status, string>> = {
  PLACED: 'The outlet sees your food and pickup time. You can still cancel.',
  ACCEPTED: 'The outlet has agreed to make your order.',
  PREPARING: 'The kitchen is making your food.',
  READY: 'Your QR code appears. Show it at the counter and pay.',
  COLLECTED: 'You have your food, and the order is closed.',
}

const questions = [
  { q: 'Who can order?', a: 'Anyone with an @srmap.edu.in Google account.' },
  { q: 'How do I pay?', a: 'At the counter when you collect, in cash or with the outlet’s UPI QR. Online payment is coming soon.' },
  { q: 'Can I cancel?', a: 'Yes, until the outlet accepts your order.' },
  { q: 'How far ahead can I order?', a: 'For today or the next six days, if the outlet has times left.' },
  { q: 'How many orders can I have?', a: 'Two upcoming orders at a time.' },
  { q: 'What if the outlet can’t make it?', a: 'Your order page tells you, and you don’t need to pay.' },
]

/** The soonest pickup on campus, or an unlit ring when nobody is taking orders. */
function NextPickup() {
  const navigate = useNavigate()
  const outlets = useOutlets()
  const slots = useFirstSlots()
  const loading = outlets.isLoading || slots.isLoading
  const [next] = (outlets.data ?? [])
    .flatMap((outlet) => (slots.data?.[outlet.id] ? [{ outlet, at: slots.data[outlet.id] }] : []))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
  const pickup = next && pickupParts(next.at)
  // A failed request is not the same as every outlet being closed
  const unknown = loading || (!next && (outlets.isError || slots.isError))

  return (
    <section className="on-dark overflow-hidden bg-primary text-white">
      <div className="mx-auto grid max-w-6xl items-center gap-x-10 gap-y-2 px-4 pb-10 md:min-h-[min(calc(100svh-4rem),46rem)] md:grid-cols-[1fr_1.05fr] md:py-10">
        <Burner lit={pickup ? flamesForTime(pickup.time) : 0} className="-mx-1 w-[calc(100%+0.5rem)] max-w-[25rem] justify-self-center text-primary-pale md:order-last md:max-w-[36rem]">
          {pickup ? (
            <p>
              <span className="block text-base md:text-xl">Next pickup</span>
              <span className="clock my-1 block text-[min(16.5vw,4.25rem)] md:text-[clamp(4rem,7.6vw,6.25rem)]">{pickup.time}</span>
              <span className="block text-lg font-semibold md:text-2xl">{pickup.period}, {dayInText(pickup.day)}</span>
            </p>
          ) : (
            <p className="px-6 text-xl font-semibold md:text-2xl">{loading ? 'Checking pickup times' : unknown ? 'Pickup times didn’t load' : 'No pickups right now'}</p>
          )}
        </Burner>
        <div>
          <h1 className="text-[2.5rem] sm:text-6xl lg:text-7xl">
            {next ? <>{next.outlet.name} can feed you first</> : unknown ? 'Order your food before you walk over' : 'No outlet is taking orders right now'}
          </h1>
          <p className="mt-4 max-w-md text-lg md:text-xl">
            {next || unknown
              ? 'Order here, walk over at your pickup time, show the QR code and pay at the counter.'
              : 'You can still read every menu, and pick what you’ll have when they start again.'}
          </p>
          <Link to={next ? `/outlets/${next.outlet.id}` : '/outlets'} className="btn-accent mt-6 min-h-14 px-7 text-lg">
            {next ? 'See the menu' : 'Read the menus'}
          </Link>
          <form
            role="search"
            className="mt-8 flex max-w-md gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              navigate(`/outlets?q=${encodeURIComponent(String(new FormData(e.currentTarget).get('q')).trim())}`)
            }}
          >
            <SearchField name="q" label="Search for a dish" className="min-w-0 flex-1" />
            <button className="btn-primary shrink-0 bg-ink hover:bg-ink/80">Search</button>
          </form>
        </div>
      </div>
    </section>
  )
}

function FollowAnOrder() {
  const [status, setStatus] = useState<Status>('PREPARING')
  const ready = status === 'READY'
  return (
    <div className="grid items-center gap-8 md:grid-cols-2 md:gap-16">
      <Burner
        lit={flamesForStatus(status)}
        cooking={status === 'PREPARING'}
        className={cn('w-72 max-w-full justify-self-center md:w-[26rem]', ready ? 'text-ember' : 'text-primary')}
      >
        <p className="font-display text-3xl font-black [font-stretch:112%] md:text-4xl">{steps.find((s) => s.status === status)?.label}</p>
      </Burner>
      <ol className="rows">
        {steps.map((step) => (
          <li key={step.status}>
            <button
              onClick={() => setStatus(step.status)}
              aria-pressed={status === step.status}
              className={cn('w-full px-4 py-4 text-left transition-colors', status === step.status ? 'bg-ink text-white' : 'hover:bg-white active:bg-white')}
            >
              <span className="block text-xl font-bold leading-tight">{step.label}</span>
              <span className="mt-0.5 block">{stepText[step.status]}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}

export default function Landing() {
  return (
    <>
      <NextPickup />

      {/* The row runs off the edge on purpose, so it reads as scrollable */}
      <nav aria-label="Popular searches" className="overflow-x-auto bg-ink text-white [scrollbar-width:none]">
        <ul className="on-dark flex w-max gap-7 px-4 md:gap-10 md:px-8">
          {dishes.map((name) => (
            <li key={name}>
              <Link to={`/outlets?q=${name}`} className="flex min-h-16 items-center font-display text-2xl font-extrabold decoration-primary-pale decoration-4 underline-offset-4 [font-stretch:112%] hover:underline md:min-h-20 md:text-3xl">{name}</Link>
            </li>
          ))}
        </ul>
      </nav>

      <section className="mx-auto max-w-6xl px-4 py-14 md:py-24">
        <h2 className="mb-8 text-4xl md:text-6xl">Outlets, soonest first</h2>
        <OutletGrid />
      </section>

      <section className="bg-steel py-14 md:py-24">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="mb-8 max-w-3xl text-4xl md:mb-12 md:text-6xl">Your order page shows how far the kitchen has got</h2>
          <FollowAnOrder />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 md:py-24">
        <h2 className="mb-8 text-4xl md:text-6xl">Before you order</h2>
        <dl className="rows">
          {questions.map(({ q, a }) => (
            <div key={q} className="gap-10 py-5 md:grid md:grid-cols-2">
              <dt className="text-xl font-bold">{q}</dt>
              <dd className="mt-1 text-lg text-ink-soft md:mt-0">{a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <footer className="on-dark bg-ink text-white">
        <div className="mx-auto max-w-6xl px-4 pb-8 pt-14 md:pt-20">
          <div className="grid gap-6 md:grid-cols-2 md:gap-10">
            <h2 className="text-4xl">Do you run an outlet at SRM AP?</h2>
            <div>
              <p className="text-lg">
                You accept each order, mark it ready, and pause new ones when the counter gets busy. The campus admin adds your outlet and invites you.
              </p>
              <a href={docsUrl('vendor-guide')} className="btn-accent mt-5">Read the vendor guide</a>
            </div>
          </div>
          <div className="mt-14 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-t border-white/30 pt-6">
            <span className="font-display text-5xl font-black leading-none tracking-tight [font-stretch:125%]">nomu</span>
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
