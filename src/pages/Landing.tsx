import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Pause, Play } from 'lucide-react'
import { OutletPhoto } from '@/components/OutletCard'
import { useOutlets } from '@/hooks/useOutlets'
import { cn, docsUrl } from '@/lib/utils'

const steps = [
  { title: 'Pick your food', text: 'Read every outlet’s full menu with prices, and search for a dish.', photo: 'menu', alt: 'A menu in Nomu with veg marks, prices and Add buttons' },
  { title: 'Pick a time', text: 'You only see pickup times the kitchen can still make.', photo: 'time', alt: 'Choosing a day and a 15-minute pickup time' },
  { title: 'Show your code', text: 'It appears when the food is ready. Show it, pay at the counter and eat.', photo: 'ready', alt: 'An order that is ready, with its QR code and order number' },
]

const questions = [
  { q: 'Who can order?', a: 'Anyone with an @srmap.edu.in Google account.' },
  { q: 'How do I pay?', a: 'At the counter when you collect, in cash or with the outlet’s UPI QR. Online payment is coming soon.' },
  { q: 'Can I cancel?', a: 'Yes, until the outlet accepts your order.' },
  { q: 'How far ahead can I order?', a: 'For today or the next six days, if the outlet has times left.' },
  { q: 'How many orders can I have?', a: 'Two upcoming orders at a time.' },
  { q: 'What if the outlet can’t make it?', a: 'Your order page tells you, and you don’t need to pay.' },
]

// People who asked for less motion or less data get the still picture, and can still press play
const autoPlay = () =>
  !matchMedia('(prefers-reduced-motion: reduce)').matches &&
  !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData

function Hero() {
  const video = useRef<HTMLVideoElement>(null)
  const [starts] = useState(autoPlay)
  const [playing, setPlaying] = useState(false)
  return (
    <section className="on-dark relative flex min-h-svh items-end overflow-hidden bg-ink text-white md:items-center">
      <video
        ref={video}
        src="/hero.mp4"
        poster="/hero.webp"
        autoPlay={starts}
        preload={starts ? 'auto' : 'none'}
        muted
        loop
        playsInline
        aria-hidden
        tabIndex={-1}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        className="absolute inset-0 h-full w-full object-cover object-[64%_50%]"
      />
      <div aria-hidden className="hero-shade absolute inset-0" />
      <div className="relative mx-auto w-full max-w-6xl px-5 pb-24 pt-24 md:px-4 md:pb-16">
        <h1 className="max-w-[11ch] text-5xl font-extrabold leading-[1.02] md:text-7xl lg:text-8xl">Skip the canteen queue</h1>
        <p className="mt-4 max-w-[36ch] text-lg text-white/90 md:mt-6 md:text-xl">Order from SRM AP’s campus outlets, choose a pickup time, and collect your food when it’s ready.</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link to="/login" className="btn-primary min-h-14 px-8 text-lg">Sign up</Link>
          <Link to="/login" className="btn-accent min-h-14 px-8 text-lg">Log in</Link>
        </div>
      </div>
      <button
        onClick={() => (playing ? video.current?.pause() : video.current?.play())}
        aria-label={playing ? 'Pause background video' : 'Play background video'}
        className="absolute bottom-5 right-5 grid h-12 w-12 place-items-center rounded-full bg-black/50 transition-colors hover:bg-black/70"
      >
        {playing ? <Pause size={20} aria-hidden /> : <Play size={20} aria-hidden />}
      </button>
    </section>
  )
}

function CutOut({ photo, width, height, className }: { photo: string; width: number; height: number; className: string }) {
  return <img src={`/food/${photo}.webp`} alt="" width={width} height={height} loading="lazy" className={cn('drift absolute h-auto drop-shadow-xl', className)} />
}

export default function Landing() {
  const outlets = useOutlets()
  return (
    <>
      <Hero />

      <section className="relative overflow-hidden py-60 text-center md:py-56">
        <CutOut photo="samosa-cut" width={520} height={391} className="-left-6 top-10 w-52 md:left-[5%] md:top-14 md:w-80" />
        <CutOut photo="momos-plate" width={520} height={520} className="drift-more -right-14 top-6 w-48 md:right-[5%] md:top-16 md:w-72" />
        <CutOut photo="coffee-cut" width={520} height={362} className="drift-more -left-8 bottom-8 w-48 md:bottom-12 md:left-[12%] md:w-64" />
        <CutOut photo="pizza-plate" width={520} height={520} className="-bottom-6 -right-16 w-52 md:-bottom-10 md:right-[11%] md:w-72" />
        <div className="relative mx-auto max-w-md px-5">
          <h2 className="text-4xl font-extrabold text-primary md:text-6xl">What’s for lunch today?</h2>
          <p className="mx-auto mt-4 max-w-[32ch] text-lg text-ink-soft">Samosas between classes, biryani with friends, or a late coffee. See the price before you leave class.</p>
        </div>
      </section>

      <section className="bg-wash py-16 md:py-24">
        <div className="mx-auto max-w-6xl px-5 md:px-4">
          <h2 className="text-3xl md:text-5xl">How it works</h2>
          <ol className="mt-8 grid gap-12 md:mt-12 md:grid-cols-3 md:gap-8">
            {steps.map(({ title, text, photo, alt }, i) => (
              <li key={title}>
                <div className="overflow-hidden rounded-3xl bg-primary-pale px-8 pt-8">
                  <img src={`/landing/${photo}.webp`} alt={alt} width={390} height={585} loading="lazy" className="mx-auto w-full max-w-[17rem] rounded-t-2xl shadow-card" />
                </div>
                <h3 className="mt-5 text-xl font-bold md:text-2xl">{i + 1}. {title}</h3>
                <p className="mt-1 text-ink-soft md:text-lg">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {!!outlets.data?.length && (
        <section className="mx-auto max-w-6xl px-5 py-16 md:px-4 md:py-24">
          <h2 className="text-3xl md:text-5xl">Outlets on campus</h2>
          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 md:mt-12 md:grid-cols-4 md:gap-6">
            {outlets.data.map((outlet) => (
              <li key={outlet.id}>
                <OutletPhoto outlet={outlet} className="aspect-[4/3] w-full rounded-2xl" />
                <h3 className="mt-3 text-lg font-bold">{outlet.name}</h3>
                <p className="text-ink-soft">{outlet.description}</p>
              </li>
            ))}
          </ul>
          <Link to="/login" className="btn-primary mt-10 min-h-14 px-8 text-lg">Log in to see the menus</Link>
        </section>
      )}

      <section className="border-t border-line">
        <div className="mx-auto grid max-w-6xl gap-x-16 gap-y-6 px-5 py-16 md:grid-cols-[2fr_3fr] md:px-4 md:py-24">
          <h2 className="text-3xl md:text-5xl">Before you sign up</h2>
          <dl>
            {questions.map(({ q, a }) => (
              <div key={q} className="border-b border-line py-5 first:pt-0 last:border-0 last:pb-0">
                <dt className="text-lg font-bold">{q}</dt>
                <dd className="mt-1 text-ink-soft md:text-lg">{a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="on-dark bg-primary text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-14 md:px-4 md:py-20">
          <div className="max-w-2xl">
            <h2 className="text-3xl md:text-5xl">Run an outlet at SRM AP?</h2>
            <p className="mt-3 text-lg">See orders before the rush starts. You accept each one, and can pause new ones when the counter gets busy.</p>
          </div>
          <a href={docsUrl('vendor-guide')} className="btn-accent min-h-14 px-8 text-lg">Read the vendor guide</a>
        </div>
      </section>
    </>
  )
}
