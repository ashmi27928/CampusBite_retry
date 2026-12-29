import type { MenuItem } from '@/types/database'

export const dietLabels: Record<NonNullable<MenuItem['diet']>, string> = { veg: 'Veg', egg: 'Egg', nonveg: 'Non-veg' }

const colors = { veg: '#1E6B3A', egg: '#8A5A00', nonveg: '#8B2A16' }

/** The square mark used on Indian menus: a dot for veg, a triangle for the rest. Always with the word. */
export function DietMark({ diet }: { diet: MenuItem['diet'] }) {
  if (!diet) return null
  return (
    <span className="inline-flex items-center gap-1.5">
      <svg viewBox="0 0 16 16" className="h-4 w-4 shrink-0" fill={colors[diet]} aria-hidden>
        <rect x="1" y="1" width="14" height="14" rx="1" fill="none" stroke={colors[diet]} strokeWidth="2" />
        {diet === 'veg' ? <circle cx="8" cy="8" r="3.5" /> : <path d="M8 4l4 7.5H4z" />}
      </svg>
      {dietLabels[diet]}
    </span>
  )
}
