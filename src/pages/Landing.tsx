import { OutletGrid } from '@/components/OutletGrid'
import { Link } from 'react-router-dom'
import { CalendarClock, ChefHat, QrCode, Timer, Wallet, Zap } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { docsUrl } from '@/lib/utils'

const features = [
  {
    icon: CalendarClock,
    title: 'Pick your pickup time',
    text: 'Choose a slot that fits your timetable.',
  },
  {
    icon: ChefHat,
    title: 'Cooked to arrive fresh',
    text: 'Kitchens start each order based on prep time.',
  },
  {
    icon: QrCode,
    title: 'Scan and go',
    text: 'Show your pickup QR at the counter.',
  },
]

const benefits = [
  { icon: Timer, title: 'Less waiting', text: 'Your order is planned before you arrive.' },
  { icon: Wallet, title: 'Pay at pickup', text: 'Pay the outlet when you collect.' },
  { icon: Zap, title: 'Live status', text: 'Watch accepted, preparing and ready updates.' },
]

function HeroIllustration() {
  const steps = ['Placed', 'Accepted', 'Preparing', 'Ready']
  return (
    <div className="relative mx-auto w-full max-w-sm" role="img" aria-label="Order flow illustration">
      <div className="rounded-2xl border border-brown-600/20 bg-white p-6 shadow-lg">
        <div className="flex items-center justify-between mb-2">
          <span className="font-display font-bold">Night Canteen</span>
          <span className="rounded-full bg-cream-50 px-2 py-0.5 text-xs text-brown-600">Example</span>
        </div>
        <p className="mt-1 text-sm text-brown-600">Pickup today · 1:15 PM</p>
        <ul className="mt-4 space-y-1 text-sm">
          <li><b>2×</b> Veg Burger</li>
          <li><b>1×</b> Cold Coffee</li>
        </ul>
        <ol className="mt-5 grid grid-cols-4 gap-1">
          {steps.map((l, i) => (
            <li key={l} className="text-center text-[11px]">
              <div className={`mx-auto mb-1 h-1.5 rounded-full ${i < 3 ? 'bg-orange-500' : 'bg-brown-600/20'}`} />
              {l}
            </li>
          ))}
        </ol>
        <div className="mt-5 flex items-center gap-3 rounded-xl bg-cream-50 p-3">
          <QrCode className="h-9 w-9 text-brown-600/40" />
          <p className="text-xs text-brown-600">Your QR appears here when ready.</p>
        </div>
      </div>
    </div>
  )
}

export default function Landing() {
  return (
    <>
      <section className="overflow-x-clip bg-cream-50">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 md:grid-cols-2 md:py-20">
          <div>
            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl text-charcoal-900">
              Your Campus Cravings, Without the Queues.
            </h1>
            <p className="mt-4 max-w-md text-lg text-brown-600">
              Order ahead, choose your pickup time, and enjoy freshly prepared food across your campus.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link to="/outlets">Explore Food Outlets</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <a href="#how-it-works">How It Works</a>
              </Button>
            </div>
          </div>
          <HeroIllustration />
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16">
        <h2 className="font-display text-2xl font-bold text-charcoal-900 mb-8">Built around when you eat</h2>
        <div className="grid gap-6 md:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="card">
              <f.icon className="h-6 w-6 text-orange-500 mb-3" aria-hidden />
              <h3 className="font-display font-semibold text-brown-600 mb-2">{f.title}</h3>
              <p className="text-brown-500 text-sm">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white py-16 border-t border-brown-600/10">
        <div className="mx-auto max-w-7xl px-4">
          <div className="mb-8 flex items-end justify-between">
            <h2 className="font-display text-2xl font-bold text-charcoal-900">Participating outlets</h2>
            <Link to="/outlets" className="text-sm font-medium text-orange-500 hover:text-orange-600">
              View all
            </Link>
          </div>
          <OutletGrid limit={3} />
        </div>
      </section>

      <section className="bg-cream-50 py-16">
        <div className="mx-auto max-w-7xl px-4">
          <div className="grid gap-6 md:grid-cols-3">
            {benefits.map((b) => (
              <div key={b.title} className="flex gap-4">
                <b.icon className="mt-1 h-6 w-6 shrink-0 text-orange-500" aria-hidden />
                <div>
                  <h3 className="font-display font-semibold text-brown-600">{b.title}</h3>
                  <p className="text-brown-500 text-sm">{b.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-brown-600/10 py-8">
        <div className="mx-auto max-w-7xl px-4 flex flex-col md:flex-row justify-between items-center gap-4">
          <span className="text-brown-500 text-sm">CampusBite. Built for campus life.</span>
          <div className="flex gap-4 text-sm text-brown-500">
            <a href={docsUrl('student-guide')} className="hover:text-orange-500">Help</a>
            <a href={docsUrl('privacy')} className="hover:text-orange-500">Privacy</a>
            <a href={docsUrl('contact')} className="hover:text-orange-500">Contact</a>
          </div>
        </div>
      </footer>
    </>
  )
}
