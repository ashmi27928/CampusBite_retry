import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Pause, Play } from 'lucide-react'
import { OutletPhoto } from '@/components/OutletCard'
import { BigTime } from '@/components/BigTime'
import { TryIt } from '@/components/TryIt'
import { useOutlets } from '@/hooks/useOutlets'
import { docsUrl } from '@/lib/utils'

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

/** The pickup time, with two real plates for its zeros. */
function OneOClock() {
  return (
    <section className="overflow-hidden px-5 pb-20 pt-20 text-center md:pb-28 md:pt-28">
      <h2 className="sr-only">Lunch at 1:00</h2>
      <BigTime />
      <p className="mt-10 text-4xl font-extrabold leading-tight tracking-tight md:mt-14 md:text-5xl">Order for 1:00. <br className="md:hidden" />Walk in at 1:00.</p>
      <p className="mx-auto mt-4 max-w-[38ch] text-lg text-ink-soft md:text-xl">Pick the time you’re free. The kitchen knows when to have it ready.</p>
    </section>
  )
}

/** One word across the screen, with food in front of it. */
function Hungry() {
  return (
    <section className="overflow-hidden pb-20 pt-24 text-center md:pb-28 md:pt-32">
      <div className="relative">
        <h2 className="hungry text-primary-bright">HUNGRY?</h2>
        <img src="/food/samosa-cut.webp" alt="" width={520} height={391} loading="lazy" className="drift absolute left-[9%] top-[38%] w-[34vw] md:w-[27vw]" />
        <img src="/food/coffee-cut.webp" alt="" width={520} height={362} loading="lazy" className="drift drift-more absolute right-[5%] top-[58%] w-[28vw] md:w-[21vw]" />
      </div>
      <p className="mx-auto mt-24 max-w-[34ch] px-5 text-lg text-ink-soft md:mt-36 md:text-xl">Samosas between classes, biryani with friends, or a late coffee. See the price before you leave class.</p>
    </section>
  )
}

export default function Landing() {
  const outlets = useOutlets()
  const moment = new URLSearchParams(window.location.search).get('moment')
  return (
    <>
      <Hero />

      {moment !== 'hungry' && <OneOClock />}

      <section className="bg-wash py-16 md:py-24">
        <div className="mx-auto max-w-6xl px-5 md:px-4">
          <h2 className="text-3xl md:text-5xl">Try it now</h2>
          <p className="mt-3 max-w-[46ch] text-lg text-ink-soft">Make an example order. You don’t need to log in, and no real food gets cooked.</p>
          <div className="mt-10 md:mt-12"><TryIt /></div>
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

      {moment !== 'time' && <Hungry />}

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
