import { useId, type CSSProperties, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { Order } from '@/types/database'

const portions: Partial<Record<Order['order_status'], number>> = { PLACED: 1, ACCEPTED: 2, PREPARING: 3, READY: 4, COLLECTED: 4 }

/** How full the plate is at each step. Orders that ended early have an empty plate. */
export function platePortions(status: Order['order_status']) {
  return portions[status] ?? 0
}

const bowls = [
  { x: 112, y: 130 },
  { x: 200, y: 94 },
  { x: 288, y: 130 },
]

// Rice grains, as [x, y, angle]
const grains = [
  [120, 252, 20], [138, 232, -35], [160, 222, 10], [184, 228, 50], [206, 238, -15], [226, 256, 30], [142, 262, 65], [164, 248, -20],
  [188, 256, 15], [210, 274, -50], [128, 280, -10], [152, 286, 35], [176, 280, -60], [196, 296, 5], [166, 304, -25], [222, 288, 70],
]

/**
 * A steel thali that fills as an order moves along, from 0 to 4 portions.
 * Decorative: wherever it appears, the status is also written in words.
 */
export function Plate({ filled, serve = false, className }: { filled: number; serve?: boolean; className?: string }) {
  const id = useId()
  const steel = `${id}steel`
  const well = `${id}well`
  const soft = `${id}soft`

  const portion = (n: number, food: ReactNode) => (
    <g className={cn('portion', n <= filled && 'is-served', serve && 'is-serving')} style={{ '--i': n } as CSSProperties}>{food}</g>
  )

  return (
    <svg viewBox="0 0 400 400" className={className} aria-hidden>
      <defs>
        <linearGradient id={steel} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FAFBFB" />
          <stop offset="0.45" stopColor="#C9CFCE" />
          <stop offset="0.6" stopColor="#E9ECEB" />
          <stop offset="1" stopColor="#A4ACAA" />
        </linearGradient>
        <linearGradient id={well} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#B9C0BE" />
          <stop offset="1" stopColor="#E6E9E8" />
        </linearGradient>
        <filter id={soft} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>

      <circle cx="204" cy="208" r="186" fill="#0B1F13" opacity="0.28" filter={`url(#${soft})`} />
      <circle cx="200" cy="200" r="188" fill={`url(#${steel})`} />
      <circle cx="200" cy="200" r="170" fill={`url(#${well})`} />
      <circle cx="200" cy="200" r="164" fill="#D8DDDB" />
      <path d="M62 150A148 148 0 0 1 150 61" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.7" />

      {bowls.map(({ x, y }) => (
        <g key={x}>
          <circle cx={x + 3} cy={y + 6} r="45" fill="#26332C" opacity="0.3" filter={`url(#${soft})`} />
          <circle cx={x} cy={y} r="45" fill={`url(#${steel})`} />
          <circle cx={x} cy={y} r="39" fill={`url(#${well})`} />
        </g>
      ))}

      {portion(1, (
        <>
          <circle cx="112" cy="130" r="37" fill="#E3A51E" />
          <path d="M84 122a30 30 0 0 1 22-20" fill="none" stroke="#F6CF6A" strokeWidth="4" strokeLinecap="round" />
          <path d="M104 134q9-11 20-6-9 10-20 6zM118 148q2-10 12-12-1 11-12 12z" fill="#2F6B2C" />
          <path d="M96 146q8 8 17 5" fill="none" stroke="#B3271E" strokeWidth="4" strokeLinecap="round" />
          <g fill="#5B3410"><circle cx="126" cy="114" r="2" /><circle cx="100" cy="122" r="2" /><circle cx="132" cy="130" r="2" /><circle cx="112" cy="116" r="2" /></g>
        </>
      ))}
      {portion(2, (
        <>
          <circle cx="200" cy="94" r="37" fill="#B2461F" />
          <path d="M172 86a30 30 0 0 1 22-20" fill="none" stroke="#DB7B49" strokeWidth="4" strokeLinecap="round" />
          <rect x="186" y="84" width="17" height="13" rx="3" fill="#E98B2C" transform="rotate(-18 194 90)" />
          <rect x="206" y="98" width="15" height="12" rx="3" fill="#E98B2C" transform="rotate(24 213 104)" />
          <path d="M190 112q10-10 18-2-8 9-18 2zM212 78q8-3 12 4-9 5-12-4z" fill="#3E7D34" />
        </>
      ))}
      {portion(3, (
        <>
          <circle cx="288" cy="130" r="37" fill="#3F7434" />
          <path d="M260 122a30 30 0 0 1 22-20" fill="none" stroke="#6FA25C" strokeWidth="4" strokeLinecap="round" />
          <g fill="#FBF5E4">
            <rect x="272" y="122" width="16" height="16" rx="3" transform="rotate(12 280 130)" />
            <rect x="294" y="112" width="15" height="15" rx="3" transform="rotate(-20 301 119)" />
            <rect x="292" y="138" width="16" height="15" rx="3" transform="rotate(32 300 145)" />
          </g>
        </>
      ))}
      {portion(4, (
        <>
          <path d="M288 196c30-3 56 20 55 50s-22 53-52 52-55-20-54-51 22-48 51-51z" fill="#26332C" opacity="0.25" transform="translate(3 6)" filter={`url(#${soft})`} />
          <path d="M288 196c30-3 56 20 55 50s-22 53-52 52-55-20-54-51 22-48 51-51z" fill="#EBC56F" />
          <g fill="#D7A544"><circle cx="268" cy="222" r="6" /><circle cx="300" cy="214" r="5" /><circle cx="322" cy="238" r="6" /><circle cx="284" cy="248" r="7" /><circle cx="312" cy="266" r="6" /><circle cx="282" cy="278" r="5" /><circle cx="302" cy="240" r="4" /></g>
          <path d="M172 200c44-4 82 24 80 62s-36 64-80 62-80-26-79-62 35-58 79-62z" fill="#26332C" opacity="0.25" transform="translate(3 7)" filter={`url(#${soft})`} />
          <path d="M172 200c44-4 82 24 80 62s-36 64-80 62-80-26-79-62 35-58 79-62z" fill="#FFFCF3" />
          <g stroke="#DDD3B8" strokeWidth="4" strokeLinecap="round">
            {grains.map(([x, y, angle]) => <path key={`${x},${y}`} d={`M${x - 5} ${y}h10`} transform={`rotate(${angle} ${x} ${y})`} />)}
          </g>
          <path d="M160 266q16-16 30-3-13 15-30 3z" fill="#2F6B2C" />
        </>
      ))}
    </svg>
  )
}
