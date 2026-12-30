import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Pause, Play } from 'lucide-react'
import { OutletPhoto } from '@/components/OutletCard'
import { BigTime } from '@/components/BigTime'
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

function Hero({ onToggle }: { onToggle: (playing: boolean) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [starts] = useState(autoPlay)
  const [playing, setPlaying] = useState(false)
  const toggle = () => {
    if (playing) video.current?.pause()
    else video.current?.play()
    onToggle(!playing)
  }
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
        onClick={toggle}
        aria-label={playing ? 'Pause video and moving food' : 'Play video and moving food'}
        className="absolute bottom-5 right-5 grid h-12 w-12 place-items-center rounded-full bg-black/50 transition-colors hover:bg-black/70"
      >
        {playing ? <Pause size={20} aria-hidden /> : <Play size={20} aria-hidden />}
      </button>
    </section>
  )
}

/** A piece of food hanging in the air, with its shadow on the ground below. */
function Floating({ photo, width, height, className }: { photo: string; width: number; height: number; className: string }) {
  return (
    <div className={cn('absolute', className)}>
      <img src={`/food/${photo}.webp`} alt="" width={width} height={height} loading="lazy" className="float h-auto w-full" />
      <span className="float-shadow" />
    </div>
  )
}

function Lunch() {
  return (
    <section className="lunch overflow-hidden px-5 text-center">
      <div className="relative mx-auto flex w-full max-w-[90rem] flex-col items-center justify-center">
        <div aria-hidden>
          <Floating photo="samosa-cut" width={760} height={480} className="left-[-5%] top-[5%] w-[calc(var(--food)*1.2)] md:left-[5%] md:top-[9%]" />
          <Floating photo="chutney-cut" width={292} height={311} className="left-[41%] top-[17%] w-[calc(var(--food)*0.42)] [--pace:3.1s] [--wait:-2.2s] md:left-[25%] md:top-[43%]" />
          <Floating photo="momos-plate" width={800} height={800} className="right-[-9%] top-[5%] w-[--food] [--pace:4.6s] [--wait:-3.4s] md:right-[7%] md:top-[7%]" />
          <Floating photo="coffee-cut" width={760} height={529} className="bottom-[4%] left-[-3%] w-[calc(var(--food)*1.1)] [--pace:4.2s] [--wait:-1.3s] md:left-[9%]" />
          <Floating photo="pizza-plate" width={800} height={800} className="bottom-[3%] right-[-7%] w-[--food] [--pace:3.5s] [--wait:-5s] md:right-[11%]" />
        </div>
        <h2 className="relative max-w-[9ch] text-[length:min(3rem,7svh)] font-extrabold leading-[1.02] text-primary md:text-[length:min(4.75rem,11svh)]">What’s for lunch today?</h2>
        <p className="relative mt-3 max-w-[32ch] text-ink-soft md:mt-4 md:text-lg">Samosas between classes, biryani with friends, or a late coffee. See the price before you leave class.</p>
      </div>
    </section>
  )
}

/** The pickup time, with two real plates for its zeros. */
function OneOClock() {
  return (
    <section className="overflow-hidden border-t border-line px-5 py-14 text-center md:py-16">
      <h2 className="sr-only">Lunch at 1:00</h2>
      <BigTime />
      <p className="mt-8 text-4xl font-extrabold leading-tight tracking-tight md:mt-10 md:text-5xl">Order for 1:00. <br className="md:hidden" />Walk in at 1:00.</p>
      <p className="mx-auto mt-3 max-w-[38ch] text-lg text-ink-soft md:max-w-none">Pick the time you’re free. The kitchen knows when to have it ready.</p>
    </section>
  )
}

function HowItWorks() {
  return (
    <section className="overflow-hidden bg-wash pt-14 md:pt-16">
      <div className="mx-auto max-w-6xl px-5 md:px-4">
        <h2 className="text-3xl md:text-5xl">How it works</h2>
        <ol className="mt-8 grid gap-12 md:mt-9 md:grid-cols-3 md:gap-8">
          {steps.map(({ title, text, photo, alt }, i) => (
            <li key={title} className="flex flex-col">
              <h3 className="text-xl font-bold md:text-2xl">{i + 1}. {title}</h3>
              <p className="mb-6 mt-1 max-w-[34ch] text-ink-soft">{text}</p>
              <img src={`/landing/${photo}.webp`} alt={alt} width={780} height={1160} loading="lazy" className="phone mx-auto mt-auto" />
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

export default function Landing() {
  const outlets = useOutlets()
  const [still, setStill] = useState(false)
  return (
    // The pause button stops everything that moves by itself
    <div className={cn(still && 'is-still')}>
      <Hero onToggle={(playing) => setStill(!playing)} />
      <Lunch />
      <OneOClock />

      <HowItWorks />

      {/* One outlet alone looks unfinished */}
      {!!outlets.data && outlets.data.length > 1 && (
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
    </div>
  )
}
