import { Link } from 'react-router-dom'
import { QrCode } from 'lucide-react'
import { OutletGrid } from '@/components/OutletGrid'
import { OrderSteps, PickupTime, Slip } from '@/components/Slip'
import { Button } from '@/components/ui/Button'
import { docsUrl } from '@/lib/utils'

const howItWorks = [
  { title: 'Choose a pickup time', text: 'Pick an outlet, add food, and take a 15-minute slot between classes.' },
  { title: 'Follow your order', text: 'See when the kitchen accepts it, starts cooking and has it ready.' },
  { title: 'Show your QR code and pay', text: 'Skip the ordering queue, pay at the counter and take your food.' },
]

function ExampleSlip() {
  return (
    <figure className="mx-auto w-full max-w-sm">
      <Slip>
        <p className="mb-3 text-lg font-medium">Main Canteen</p>
        <PickupTime time="1:15" period="pm" day="Today" />
        <div className="mt-6"><OrderSteps status="PREPARING" /></div>
        <div className="tear" />
        <ul className="space-y-1">
          <li className="flex justify-between"><span>2 Masala Dosa</span><span className="tabular-nums">₹120</span></li>
          <li className="flex justify-between"><span>1 Veg Thali</span><span className="tabular-nums">₹90</span></li>
        </ul>
        <div className="tear" />
        <p className="flex items-center gap-3 text-ink-soft">
          <QrCode size={40} strokeWidth={1.5} className="shrink-0 text-ink" aria-hidden />
          Your QR code appears here when the food is ready
        </p>
      </Slip>
      <figcaption className="mt-4 text-center text-sm text-ink-muted">Example order</figcaption>
    </figure>
  )
}

export default function Landing() {
  return (
    <>
      <section className="mx-auto grid max-w-5xl items-center gap-12 px-4 py-12 md:min-h-[calc(100vh-8rem)] md:grid-cols-2 md:py-16">
        <div>
          <h1 className="text-5xl leading-none md:text-7xl md:leading-none">Lunch at 1:15, not a queue at 1:15</h1>
          <p className="mt-5 max-w-md text-xl text-ink-soft">
            Order from campus outlets on your phone, choose when to collect, and pay at the counter.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild className="min-h-12 px-6 text-lg">
              <Link to="/outlets">See outlets</Link>
            </Button>
            <Button asChild variant="ghost" className="min-h-12 text-lg">
              <a href="#how-it-works">How it works</a>
            </Button>
          </div>
        </div>
        <ExampleSlip />
      </section>

      <section id="how-it-works" className="bg-white py-14 md:py-20">
        <div className="mx-auto max-w-5xl px-4">
          <h2 className="mb-8 text-3xl">How it works</h2>
          <ol className="grid gap-8 md:grid-cols-3">
            {howItWorks.map((s, i) => (
              <li key={s.title} className="flex gap-4">
                <span className="pickup-time w-7 shrink-0 text-5xl text-orange-700" aria-hidden>{i + 1}</span>
                <div>
                  <h3 className="text-lg font-semibold">{s.title}</h3>
                  <p className="mt-1 text-ink-soft">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-14 md:py-20">
        <div className="mb-6 flex items-end justify-between">
          <h2 className="text-3xl">Outlets</h2>
          <Link to="/outlets" className="py-2 font-medium underline underline-offset-4">View all</Link>
        </div>
        <OutletGrid limit={4} />
      </section>

      <footer className="border-t border-ink/10">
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
