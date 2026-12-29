import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { OrderSteps, steps } from '@/components/OrderCard'
import { OutletGrid } from '@/components/OutletGrid'
import { Plate, platePortions } from '@/components/Plate'
import { Button } from '@/components/ui/Button'
import { cn, docsUrl } from '@/lib/utils'
import type { Order } from '@/types/database'

type Status = Order['order_status']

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

/** A banana leaf: a midrib with fine veins running off both sides. */
function Leaf() {
  const id = useId()
  return (
    <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        {[24, -24].map((angle) => (
          <pattern key={angle} id={`${id}${angle}`} width="30" height="30" patternUnits="userSpaceOnUse" patternTransform={`rotate(${angle})`}>
            <path d="M8 0V30" stroke="#2C7043" strokeWidth="2" />
            <path d="M23 0V30" stroke="#174E2C" strokeWidth="1.5" />
          </pattern>
        ))}
      </defs>
      <rect width="1200" height="610" fill={`url(#${id}24)`} />
      <rect y="610" width="1200" height="90" fill={`url(#${id}-24)`} />
      <path d="M0 602h1200v16H0z" fill="#4C8D5D" />
      <path d="M0 606h1200v4H0z" fill="#79AD84" />
    </svg>
  )
}

function FollowAnOrder() {
  const [status, setStatus] = useState<Status>('PLACED')
  return (
    <div className="grid items-center gap-8 md:grid-cols-2 md:gap-16">
      <div className="mx-auto w-full max-w-60 md:max-w-sm">
        <Plate filled={platePortions(status)} className="w-full" />
      </div>
      <ol>
        {steps.map((step) => (
          <li key={step.status}>
            <button
              onClick={() => setStatus(step.status)}
              aria-pressed={status === step.status}
              className={cn(
                'w-full rounded-lg px-4 py-3 text-left transition-colors',
                status === step.status ? 'bg-white' : 'hover:bg-ink/5 active:bg-ink/10'
              )}
            >
              <span className="block font-display text-xl font-semibold leading-snug">{step.label}</span>
              <span className={cn('block', status === step.status ? 'text-ink' : 'text-ink-soft')}>{stepText[step.status]}</span>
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
      <section className="relative overflow-hidden bg-primary text-white">
        <Leaf />
        <div className="relative mx-auto grid max-w-5xl items-center gap-10 px-4 pb-12 pt-10 md:min-h-[min(calc(100vh-4rem),46rem)] md:grid-cols-[1fr_1.05fr] md:gap-8 md:py-12">
          <div>
            <h1 className="text-5xl leading-[1.05] lg:text-6xl lg:leading-[1.05]">Campus food, ready at the time you pick</h1>
            <p className="mt-5 max-w-md text-lg md:text-xl">
              Order from SRM AP outlets on your phone, then collect with a QR code and pay at the counter.
            </p>
            <div className="mt-8 flex flex-wrap gap-2">
              <Button asChild variant="outline" className="min-h-14 border-white px-8 text-lg">
                <Link to="/outlets">See outlets</Link>
              </Button>
              <a href="#how-it-works" className="inline-flex min-h-14 items-center rounded-lg px-4 text-lg font-medium underline underline-offset-4">How it works</a>
            </div>
          </div>
          <figure className="relative mx-auto w-full max-w-[22rem] md:max-w-none">
            <Plate filled={4} serve className="w-full" />
            <figcaption className="absolute -bottom-2 left-0 w-64 rounded-lg bg-white p-4 text-ink shadow-[0_8px_20px_rgb(11_31_19/0.25)] md:bottom-6 md:-left-6">
              <span className="block text-ink-soft">Example order, Main Canteen</span>
              <span className="mb-3 mt-1 flex items-baseline gap-2">
                <span className="pickup-time text-4xl">1:15</span> pm, ready
              </span>
              <OrderSteps status="READY" compact />
            </figcaption>
          </figure>
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-5xl px-4 py-16 md:py-24">
        <h2 className="text-4xl md:text-5xl">Watch your plate fill up</h2>
        <p className="mb-10 mt-2 max-w-xl text-lg text-ink-soft">
          Add food, choose a 15-minute pickup time and place your order. Tap a step to see what happens next.
        </p>
        <FollowAnOrder />
      </section>

      <section className="border-y border-line bg-white py-16 md:py-24">
        <div className="mx-auto max-w-5xl px-4">
          <h2 className="mb-6 text-4xl">Outlets</h2>
          <OutletGrid limit={4} />
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-16 md:py-24">
        <h2 className="mb-8 text-4xl">Before you order</h2>
        <dl className="grid gap-x-16 gap-y-8 md:grid-cols-2">
          {questions.map(({ q, a }) => (
            <div key={q}>
              <dt className="font-display text-xl font-semibold leading-snug">{q}</dt>
              <dd className="mt-1 text-lg text-ink-soft">{a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <footer className="bg-ink text-white">
        <div className="mx-auto max-w-5xl px-4 py-12">
          <h2 className="text-2xl">Work at an outlet?</h2>
          <p className="mt-1 max-w-xl text-white/80">
            Accept orders, mark them ready and pause new ones during a rush. The campus admin can add your outlet and invite you.
          </p>
          <a href={docsUrl('vendor-guide')} className="mt-2 inline-flex min-h-11 items-center font-medium underline underline-offset-4">Read the vendor guide</a>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-x-6 border-t border-white/20 pt-4 text-white/80">
            <span>CampusBite, for SRM AP</span>
            <div className="flex gap-6">
              <a href={docsUrl('student-guide')} className="py-3 hover:text-white hover:underline">Help</a>
              <a href={docsUrl('privacy')} className="py-3 hover:text-white hover:underline">Privacy</a>
              <a href={docsUrl('contact')} className="py-3 hover:text-white hover:underline">Contact</a>
            </div>
          </div>
        </div>
      </footer>
    </>
  )
}
