import { Link, useNavigate } from 'react-router-dom'
import { Clock, QrCode, Utensils } from 'lucide-react'
import { OutletGrid } from '@/components/OutletGrid'
import { SearchField } from '@/components/SearchField'
import { useFirstSlots, useOutlets } from '@/hooks/useOutlets'
import { dayInText, docsUrl, pickupParts } from '@/lib/utils'

const dishes = [
  { name: 'Biryani', photo: 'biryani' },
  { name: 'Samosa', photo: 'samosa' },
  { name: 'Coffee', photo: 'coffee' },
  { name: 'Pizza', photo: 'pizza' },
  { name: 'Momos', photo: 'momos' },
  { name: 'Burger', photo: 'burger' },
  { name: 'Pav Bhaji', photo: 'pavbhaji' },
  { name: 'Sandwich', photo: 'sandwich' },
  { name: 'Fries', photo: 'fries' },
  { name: 'Shakes', photo: 'shake' },
]

const howItWorks = [
  { icon: Utensils, title: 'Pick your food', text: 'Choose an outlet and add what you want.' },
  { icon: Clock, title: 'Choose a pickup time', text: 'You see only the times the outlet can still take.' },
  { icon: QrCode, title: 'Show your QR code', text: 'It appears when your food is ready. Pay at the counter.' },
]

const questions = [
  { q: 'Who can order?', a: 'Anyone with an @srmap.edu.in Google account.' },
  { q: 'How do I pay?', a: 'At the counter when you collect, in cash or with the outlet’s UPI QR. Online payment is coming soon.' },
  { q: 'Can I cancel?', a: 'Yes, until the outlet accepts your order.' },
  { q: 'How far ahead can I order?', a: 'For today or the next six days, if the outlet has times left.' },
  { q: 'How many orders can I have?', a: 'Two upcoming orders at a time.' },
  { q: 'What if the outlet can’t make it?', a: 'Your order page tells you, and you don’t need to pay.' },
]

/** The soonest pickup on campus, or a plain note when nobody is taking orders. */
function NextPickup() {
  const outlets = useOutlets()
  const slots = useFirstSlots()
  if (outlets.isLoading || slots.isLoading) return <>Checking pickup times…</>
  const [next] = (outlets.data ?? [])
    .flatMap((outlet) => (slots.data?.[outlet.id] ? [{ outlet, at: slots.data[outlet.id] }] : []))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
  if (next) {
    const { time, period, day } = pickupParts(next.at)
    return (
      <>
        Next pickup: <span className="font-semibold tabular-nums text-ink">{time} {period} {dayInText(day)}</span> at{' '}
        <Link to={`/outlets/${next.outlet.id}`} className="font-semibold text-primary-dark underline underline-offset-4">{next.outlet.name}</Link>
      </>
    )
  }
  // A failed request is not the same as every outlet being closed
  if (outlets.isError || slots.isError) return <>Pickup times didn’t load. You can still look around.</>
  return <>No outlet is taking orders right now. You can still read every menu.</>
}

export default function Landing() {
  const navigate = useNavigate()
  return (
    <>
      <div className="mx-auto max-w-6xl md:px-4 md:pt-6">
        <section className="relative overflow-hidden bg-primary-pale px-4 py-7 md:rounded-3xl md:px-12 md:py-16">
          <img src="/food/pizza-plate.webp" alt="" width={520} height={520} className="absolute -right-16 -top-10 w-44 drop-shadow-xl md:-right-6 md:-top-14 md:w-[22rem]" />
          <img src="/food/momos-plate.webp" alt="" width={520} height={520} className="absolute -bottom-20 right-64 hidden w-60 drop-shadow-xl lg:block" />
          <div className="relative md:max-w-md">
            <h1 className="max-w-[13rem] text-[1.75rem] md:max-w-none md:text-[2.75rem]">Order ahead, skip the queue</h1>
            <p className="mt-2 max-w-[14rem] text-ink-soft md:max-w-none md:text-lg">Campus food, ready at the time you pick.</p>
            <form
              role="search"
              className="mt-5 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                navigate(`/outlets?q=${encodeURIComponent(String(new FormData(e.currentTarget).get('q')).trim())}`)
              }}
            >
              <SearchField name="q" label="Search for a dish" className="min-w-0 flex-1 rounded-xl shadow-card" />
              <button className="btn-primary shrink-0">Search</button>
            </form>
            <p role="status" className="mt-4 text-ink-soft"><NextPickup /></p>
          </div>
        </section>
      </div>

      <section className="mx-auto max-w-6xl pt-8 md:px-4 md:pt-12">
        <h2 className="mb-4 px-4 text-xl md:px-0 md:text-2xl">What do you feel like eating?</h2>
        {/* The row runs off the edge on phones, so it reads as scrollable */}
        <ul className="flex gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:justify-between md:gap-2 md:px-0">
          {dishes.map(({ name, photo }) => (
            <li key={name} className="shrink-0">
              <Link to={`/outlets?q=${encodeURIComponent(name)}`} className="group flex w-[4.75rem] flex-col items-center gap-2 text-center text-sm font-medium md:w-24 md:text-base">
                <img
                  src={`/food/${photo}.webp`}
                  alt=""
                  width={208}
                  height={208}
                  className="aspect-square w-full rounded-full object-cover shadow-card transition-transform group-active:scale-95 motion-safe:group-hover:scale-105"
                />
                {name}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8 md:py-12">
        <h2 className="mb-4 text-xl md:text-2xl">Outlets on campus</h2>
        <OutletGrid />
      </section>

      <section className="bg-wash py-10 md:py-14">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="mb-5 text-xl md:text-2xl">How it works</h2>
          <ol className="grid gap-3 md:grid-cols-3 md:gap-5">
            {howItWorks.map(({ icon: Icon, title, text }) => (
              <li key={title} className="card flex items-start gap-4 md:p-6">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-pale text-primary"><Icon size={22} aria-hidden /></span>
                <div>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="text-ink-soft">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10 md:py-14">
        <h2 className="mb-2 text-xl md:mb-4 md:text-2xl">Common questions</h2>
        <dl className="grid md:grid-cols-2 md:gap-x-12">
          {questions.map(({ q, a }) => (
            <div key={q} className="border-b border-line py-4">
              <dt className="font-semibold">{q}</dt>
              <dd className="mt-0.5 text-ink-soft">{a}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-primary-pale p-5 md:p-8">
          <div className="max-w-xl">
            <h2 className="text-xl">Do you run an outlet at SRM AP?</h2>
            <p className="mt-1 text-ink-soft">The campus admin adds your outlet and invites you. You accept each order, and can pause new ones when the counter gets busy.</p>
          </div>
          <a href={docsUrl('vendor-guide')} className="btn-outline">Read the vendor guide</a>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-1 px-4 py-5 text-ink-soft">
          <p className="text-sm">
            Food photos are examples. <a href={docsUrl('photo-credits')} className="inline-block py-3 underline underline-offset-4">Photo credits</a>
          </p>
          <div className="flex gap-6">
            <a href={docsUrl('student-guide')} className="py-3 hover:underline">Help</a>
            <a href={docsUrl('privacy')} className="py-3 hover:underline">Privacy</a>
            <a href={docsUrl('contact')} className="py-3 hover:underline">Contact</a>
          </div>
        </div>
      </footer>
    </>
  )
}
