import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { QrCode } from 'lucide-react'
import { OutletGrid } from '@/components/OutletGrid'
import { OrderSteps, PickupTime, OrderCard } from '@/components/OrderCard'
import { Button } from '@/components/ui/Button'
import { cn, docsUrl } from '@/lib/utils'

const steps = [
  { title: 'Choose a pickup time', text: 'Pick an outlet, add food, and take a 15-minute slot between classes.', color: 'bg-primary', to: '/outlets', action: 'See outlets' },
  { title: 'Follow your order', text: 'See when the kitchen accepts it, starts cooking and has it ready.', color: 'bg-gold', to: '/student/orders', action: 'My orders' },
  { title: 'Show your QR code and pay', text: 'Skip the ordering queue, pay at the counter and take your food.', color: 'bg-green-700', href: docsUrl('student-guide'), action: 'Read the guide' },
]

// Plates, trays and slices, as [shape, background, foreground]
const tiles = [
  ['circle', '#DC2626', '#FEF2F2'], ['half', '#A16207', '#FECACA'], ['square', '#F87171', '#450A0A'], ['quarter', '#FEF2F2', '#DC2626'],
  ['quarter', '#FECACA', '#A16207'], ['square', '#DC2626', '#FECACA'], ['circle', '#FEF2F2', '#A16207'], ['half', '#DC2626', '#F87171'],
  ['half', '#F87171', '#FEF2F2'], ['circle', '#A16207', '#450A0A'], ['quarter', '#DC2626', '#FEF2F2'], ['square', '#FECACA', '#DC2626'],
  ['square', '#A16207', '#FEF2F2'], ['quarter', '#F87171', '#DC2626'], ['half', '#FECACA', '#450A0A'], ['circle', '#DC2626', '#F87171'],
]

const shapes: Record<string, string> = {
  circle: 'M50 12a38 38 0 1 0 .01 0z',
  half: 'M0 100a50 50 0 0 1 100 0z',
  square: 'M26 26h48v48H26z',
  quarter: 'M0 0h100A100 100 0 0 1 0 100z',
}

function Pattern() {
  return (
    <svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" className="pattern absolute inset-0 h-full w-full" aria-hidden>
      {tiles.map(([shape, background, foreground], i) => (
        <g key={i} style={{ '--i': i } as CSSProperties}>
          <svg x={(i % 4) * 100} y={Math.floor(i / 4) * 100} width="100" height="100">
            <rect width="100" height="100" fill={background} />
            <path d={shapes[shape]} fill={foreground} />
          </svg>
        </g>
      ))}
    </svg>
  )
}

function ExampleOrder() {
  return (
    <figure className="relative mx-auto w-full max-w-sm">
      <OrderCard>
        <p className="mb-3 text-lg font-medium">Main Canteen</p>
        <PickupTime time="1:15" period="pm" day="Today" />
        <div className="mt-6"><OrderSteps status="PREPARING" /></div>
        <div className="rule" />
        <ul className="space-y-1">
          <li className="flex justify-between"><span>2 Masala Dosa</span><span className="tabular-nums">₹120</span></li>
          <li className="flex justify-between"><span>1 Veg Thali</span><span className="tabular-nums">₹90</span></li>
        </ul>
        <div className="rule" />
        <p className="flex items-center gap-3 text-ink-soft">
          <QrCode size={40} strokeWidth={1.5} className="shrink-0 text-ink" aria-hidden />
          Your QR code appears here when the food is ready
        </p>
      </OrderCard>
      <figcaption className="sr-only">Example order</figcaption>
    </figure>
  )
}

export default function Landing() {
  return (
    <>
      <section className="grid bg-ink text-white md:min-h-[calc(100vh-4rem)] md:grid-cols-2">
        <div className="flex flex-col justify-center px-4 py-14 md:py-20 md:pl-[max(1rem,calc(50vw-31rem))] md:pr-12">
          <h1 className="text-5xl leading-none lg:text-6xl lg:leading-none 2xl:text-7xl 2xl:leading-none">Lunch at 1:15, not a queue at 1:15</h1>
          <p className="mt-6 max-w-md text-xl text-white/90">
            Order from campus outlets on your phone, choose when to collect, and pay at the counter.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild className="min-h-14 px-8 text-lg">
              <Link to="/outlets">See outlets</Link>
            </Button>
            <a href="#how-it-works" className="inline-flex min-h-14 items-center px-4 text-lg font-bold underline underline-offset-4">How it works</a>
          </div>
        </div>
        <div className="relative flex items-center overflow-hidden px-6 py-14 text-ink">
          <Pattern />
          <ExampleOrder />
        </div>
      </section>

      <section id="how-it-works" aria-labelledby="how-heading">
        <h2 id="how-heading" className="mx-auto max-w-5xl px-4 pb-8 pt-14 text-4xl md:pt-20 md:text-5xl">How it works</h2>
        <ol className="grid text-white md:grid-cols-3">
          {steps.map((s, i) => {
            const link = 'mt-auto inline-flex min-h-11 items-center self-start pt-6 text-lg font-bold underline underline-offset-4'
            return (
              <li key={s.title} className={cn('flex flex-col px-4 py-12 md:min-h-96 md:px-8', s.color)}>
                <span className="pickup-time text-8xl" aria-hidden>{i + 1}</span>
                <h3 className="mt-6 text-2xl font-bold leading-tight">{s.title}</h3>
                <p className="mt-2 text-lg">{s.text}</p>
                {s.to ? <Link to={s.to} className={link}>{s.action}</Link> : <a href={s.href} className={link}>{s.action}</a>}
              </li>
            )
          })}
        </ol>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-14 md:py-20">
        <h2 className="mb-6 text-4xl md:text-5xl">Outlets</h2>
        <OutletGrid limit={4} />
      </section>

      <section className="bg-primary px-4 py-14 text-center text-white md:py-20">
        <h2 className="text-4xl md:text-5xl">Order before class ends</h2>
        <Button asChild variant="outline" className="mt-8 min-h-14 border-white px-8 text-lg">
          <Link to="/outlets">See all outlets</Link>
        </Button>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 px-4 py-6 text-ink-soft">
          <span>CampusBite, for SRM AP</span>
          <div className="flex gap-6">
            <a href={docsUrl('student-guide')} className="py-3 hover:text-ink hover:underline">Help</a>
            <a href={docsUrl('privacy')} className="py-3 hover:text-ink hover:underline">Privacy</a>
            <a href={docsUrl('contact')} className="py-3 hover:text-ink hover:underline">Contact</a>
          </div>
        </div>
      </footer>
    </>
  )
}
