import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import '@fontsource-variable/baloo-2/wght.css'
import { wordsOpacity } from '@/landing/timeline'
import { useOutlets } from '@/hooks/useOutlets'
import { cn, docsUrl } from '@/lib/utils'

const questions = [
  { q: 'Who can order?', a: 'Anyone with an @srmap.edu.in Google account.' },
  { q: 'How do I pay?', a: 'At the counter when you collect, in cash or with the outlet’s UPI QR. Online payment is coming soon.' },
  { q: 'Can I cancel?', a: 'Yes, until the outlet accepts your order.' },
  { q: 'How far ahead can I order?', a: 'For today or the next six days, if the outlet has times left.' },
  { q: 'How many orders can I have?', a: 'Two upcoming orders at a time.' },
  { q: 'What if the outlet can’t make it?', a: 'Your order page tells you, and you don’t need to pay.' },
]

/** One step of the story. Its words stay put while the scene holds, then scroll away. Without 3D (`flat`) the steps are a plain list. */
function Step({ flat, light, last, className, children }: { flat: boolean; light?: boolean; last?: boolean; className?: string; children: ReactNode }) {
  return (
    <div className={cn(!flat && (last ? 'h-[133svh]' : 'h-[150svh]'))}>
      <div data-words className={cn('mx-auto flex max-w-7xl flex-col px-5 md:px-10', flat ? 'py-12' : 'sticky top-0 h-svh pb-8 pt-24 max-md:[@media(max-height:700px)]:pt-16 md:justify-center md:pt-16', light ? 'on-dark text-white' : 'text-ink', className)}>
        {children}
      </div>
    </div>
  )
}

const title = 'landing-title max-w-[11ch] text-[2.75rem] sm:text-6xl lg:text-8xl max-md:[@media(max-height:700px)]:text-4xl'
const text = 'mt-3 max-w-[34ch] text-pretty text-lg font-medium leading-snug md:mt-5 md:text-xl max-md:[@media(max-height:700px)]:text-base'

function clock(minutes: number) {
  const hour = Math.floor(minutes / 60)
  return `${hour > 12 ? hour - 12 : hour}:${String(minutes % 60).padStart(2, '0')} ${hour < 12 ? 'am' : 'pm'}`
}

export default function Landing() {
  const outlets = useOutlets()
  const story = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const time = useRef<HTMLSpanElement>(null)
  const [scene, setScene] = useState<'loading' | 'on' | 'failed'>('loading')

  const flat = scene === 'failed'

  useEffect(() => {
    let stop: (() => void) | undefined
    let left = false
    // The 3D code is large, so the words and buttons come first
    import('@/landing/scene')
      .then(({ startScene }) => {
        if (left || !canvas.current || !story.current) return
        const box = story.current
        const words = [...box.querySelectorAll<HTMLElement>('[data-words]')]
        stop = startScene(canvas.current, () => -box.getBoundingClientRect().top / (innerHeight * 1.5), {
          still: matchMedia('(prefers-reduced-motion: reduce)').matches,
          onFrame: (scrolled, minutes) => {
            words.forEach((el, i) => {
              const opacity = wordsOpacity(scrolled, i, words.length)
              el.style.opacity = String(opacity)
              el.style.pointerEvents = opacity > 0.5 ? '' : 'none'
            })
            if (time.current) time.current.textContent = clock(minutes)
          },
        })
        setScene('on')
      })
      .catch(() => setScene('failed')) // No WebGL, or the file did not load
    return () => {
      left = true
      stop?.()
    }
  }, [])

  return (
    <>
      <section ref={story} aria-label="How Nomu works" className="relative bg-[#ffb51f]">
        {!flat && <div aria-hidden className="absolute inset-0">
          <div className="sticky top-0 h-svh overflow-hidden">
            <canvas ref={canvas} className={cn('h-full w-full transition-opacity duration-500', scene === 'on' ? 'opacity-100' : 'opacity-0')} />
          </div>
        </div>}
        <div className={cn('relative', flat && 'pt-16')}>
          <Step flat={flat}>
            <h1 className={title}>Your bag shouldn’t have to queue</h1>
            <p className={text}>Order food from SRM AP’s campus outlets ahead of time. Walk over when it’s ready.</p>
            <div className="mt-5 flex flex-wrap gap-3 md:mt-7">
              <Link to="/login" className="btn-landing bg-ink text-white">Sign up</Link>
              <Link to="/login" className="btn-landing bg-white text-ink">Log in</Link>
            </div>
            {flat && <img src="/landing.webp" alt="" width={1200} height={620} className="mt-8 w-full" />}
          </Step>
          <Step flat={flat}>
            <h2 className={title}>So leave the line</h2>
            <p className={text}>Open Nomu in class, in your hostel, or on the walk over.</p>
          </Step>
          <Step flat={flat} light={scene === 'on'}>
            <h2 className={title}>Pick your food</h2>
            <p className={text}>
              {outlets.data?.length
                ? `Full menus and prices from ${outlets.data.map((o) => o.name).join(', ')}.`
                : 'See each outlet’s full menu and prices.'}
            </p>
          </Step>
          <Step flat={flat} light={scene === 'on'}>
            <h2 className={title}>Pick your time</h2>
            <p className={text}>You only see pickup times the outlet can still take.</p>
            <p aria-hidden className="landing-title mt-3 text-4xl tabular-nums text-[#ffb51f] md:mt-6 md:text-7xl"><span ref={time}>12:45 pm</span></p>
          </Step>
          <Step flat={flat}>
            <h2 className={title}>Show your code</h2>
            <p className={text}>Your QR code appears when the food is ready. Show it, pay at the counter, and eat.</p>
          </Step>
          <Step flat={flat} last className="items-center text-center md:!justify-start md:pt-24">
            <h2 className="landing-title max-w-[16ch] text-[2.5rem] sm:text-6xl lg:text-7xl max-md:[@media(max-height:700px)]:text-3xl">See you at the counter</h2>
            <Link to="/login" className="btn-landing mt-5 bg-primary text-white">Sign up with Google</Link>
          </Step>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-x-16 gap-y-8 px-5 py-16 md:grid-cols-[2fr_3fr] md:px-10 md:py-28">
        <h2 className="landing-title text-4xl md:text-6xl">Before you sign up</h2>
        <dl>
          {questions.map(({ q, a }) => (
            <div key={q} className="border-b border-line py-5 first:pt-0 last:border-0">
              <dt className="text-lg font-bold">{q}</dt>
              <dd className="mt-1 text-ink-soft md:text-lg">{a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="on-dark bg-[#0d4a3c] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-6 px-5 py-14 md:px-10 md:py-20">
          <div className="max-w-2xl">
            <h2 className="landing-title text-4xl md:text-6xl">Run an outlet at SRM AP?</h2>
            <p className="mt-3 text-lg">The campus admin adds your outlet and invites you. You accept each order, and can pause new ones when the counter gets busy.</p>
          </div>
          <a href={docsUrl('vendor-guide')} className="btn-landing bg-white text-ink">Read the vendor guide</a>
        </div>
      </section>

      <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-8 px-5 py-6 text-ink-soft md:px-10">
        <p>Nomu is for students of SRM University, AP.</p>
        <div className="flex gap-6">
          <a href={docsUrl('student-guide')} className="py-3 hover:underline">Help</a>
          <a href={docsUrl('privacy')} className="py-3 hover:underline">Privacy</a>
          <a href={docsUrl('contact')} className="py-3 hover:underline">Contact</a>
        </div>
      </footer>
    </>
  )
}
