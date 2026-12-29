import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

const [plum, mango, chili, leaf, cream] = ['#4B1238', '#FFC72C', '#D63A22', '#2E8B4F', '#FFF6E3']
const [crust, crustDark, bread, white] = ['#EBA43C', '#C97B1F', '#F3C173', '#FFFFFF']

const glass = 'M30 26h36l-5 56q-.5 4-4.5 4h-17q-4 0-4.5-4z'
const bowl = 'M12 48h72q-1 34-28 36H40Q13 82 12 48z'

/** Flat drawings on a 96 by 96 grid. */
const drawings = {
  samosa: (
    <>
      <path d="M40 20 70 70q-28 9-58 0z" fill={crust} stroke={crust} strokeWidth="8" strokeLinejoin="round" />
      <path d="M40 22 32 71M40 22l16 47" stroke={crustDark} strokeWidth="3.5" strokeLinecap="round" fill="none" />
      <path d="M52 62h36q-1 20-18 20T52 62z" fill={plum} />
      <ellipse cx="70" cy="62" rx="18" ry="6" fill={leaf} />
    </>
  ),
  chaat: (
    <>
      <ellipse cx="48" cy="66" rx="40" ry="16" fill={plum} />
      <ellipse cx="48" cy="62" rx="40" ry="16" fill={white} />
      {[[28, 50], [66, 50], [47, 38]].map(([x, y]) => (
        <g key={x}>
          <circle cx={x} cy={y} r="17" fill={crust} />
          <ellipse cx={x} cy={y - 6} rx="10" ry="6" fill={crustDark} />
          <ellipse cx={x} cy={y - 7} rx="7" ry="4" fill={leaf} />
          <circle cx={x + 2} cy={y - 8} r="2.5" fill={chili} />
        </g>
      ))}
    </>
  ),
  pav: (
    <>
      <path d="M14 46q0-26 34-26t34 26z" fill={crust} />
      <path d="M26 33q8-7 20-7" stroke={bread} strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M16 46h64l-4 12H20z" fill={mango} />
      <circle cx="34" cy="52" r="9" fill={crustDark} /><circle cx="56" cy="52" r="9" fill={crustDark} />
      <path d="M10 48q8 8 14 1 8 9 16 1 8 8 16 0 8 8 15-1 7 6 14-1" stroke={leaf} strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M14 60h68q0 18-14 18H28q-14 0-14-18z" fill={bread} />
    </>
  ),
  sandwich: (
    <>
      <path d="M12 72 60 24l24 48z" fill={bread} stroke={bread} strokeWidth="8" strokeLinejoin="round" />
      <path d="M22 70 58 34l18 36z" fill={cream} />
      <path d="M10 66q8 7 14 0 8 7 15 0 8 7 15 0 8 7 15 0 8 7 17 0v8H10z" fill={leaf} />
      <path d="M10 72h76v6H10z" fill={chili} />
      <path d="M8 77h80v3q0 6-6 6H14q-6 0-6-6z" fill={crust} />
    </>
  ),
  burger: (
    <>
      <path d="M12 44q0-28 36-28t36 28z" fill={crust} />
      <g fill={cream}><circle cx="34" cy="30" r="2.5" /><circle cx="48" cy="25" r="2.5" /><circle cx="62" cy="31" r="2.5" /><circle cx="44" cy="36" r="2.5" /></g>
      <path d="M9 46q8 9 15 1 8 9 16 1 8 9 16 0 8 9 16-1 7 7 15-1v7H9z" fill={leaf} />
      <path d="M12 54h72v8q-10 0-14 8-4-8-14-8H12z" fill={mango} />
      <rect x="11" y="60" width="74" height="12" rx="6" fill={plum} />
      <path d="M14 74h68v2q0 9-9 9H23q-9 0-9-9z" fill={crust} />
    </>
  ),
  pizza: (
    <>
      <path d="M14 26q34-16 68 0L50 86q-2 4-4 0z" fill={mango} stroke={mango} strokeWidth="4" strokeLinejoin="round" />
      <path d="M12 30q36-20 72 0" stroke={crust} strokeWidth="12" strokeLinecap="round" fill="none" />
      <circle cx="36" cy="44" r="7" fill={chili} /><circle cx="59" cy="46" r="7" fill={chili} /><circle cx="47" cy="66" r="6" fill={chili} />
      <path d="M46 52q7-8 12 0-6 7-12 0zM40 57q-7-3-6-9" fill={leaf} />
    </>
  ),
  noodles: (
    <>
      <path d="m62 8 6 2-14 42h-7zM76 12l5 3-20 38h-7z" fill={crustDark} />
      <path d="M14 48q0-20 34-20t34 20z" fill={mango} />
      <path d="M20 46q4-12 12-6t12-4 12 4 12-4 9 9M26 38q8-8 16-2t16-2 12 4" stroke={crustDark} strokeWidth="3" strokeLinecap="round" fill="none" />
      <ellipse cx="33" cy="42" rx="10" ry="7" fill={white} /><circle cx="33" cy="42" r="4" fill={crust} />
      <path d="M52 40q6-6 11 0-5 6-11 0z" fill={leaf} />
      <path d={bowl} fill={chili} />
      <path d="M20 58h56" stroke={cream} strokeWidth="4" strokeLinecap="round" strokeDasharray="1 9" />
    </>
  ),
  pasta: (
    <>
      <path d="M14 50q0-22 34-22t34 22z" fill={chili} />
      <g stroke={mango} strokeWidth="8" strokeLinecap="round"><path d="m24 42 10-5M44 34l10 5M62 42l9-4M38 45l9-2" /></g>
      <path d="M56 30q8-8 13 0-6 8-13 0z" fill={leaf} />
      <path d={bowl} fill={plum} />
      <path d="M22 60q26 10 52 0" stroke={mango} strokeWidth="3.5" strokeLinecap="round" fill="none" />
    </>
  ),
  biryani: (
    <>
      <path d="M22 40q2-24 26-24t26 24z" fill={cream} />
      <g strokeWidth="3.5" strokeLinecap="round"><path d="m32 34 5-3M44 24l5 2M58 28l4 4M40 36l6 1M56 38l5-2" stroke={crust} /><path d="m50 33 5-3M36 25l4-2M65 37l3 1" stroke={chili} /></g>
      <path d="M46 18q5-10 13-6-3 9-13 6z" fill={leaf} />
      <rect x="14" y="38" width="68" height="9" rx="4.5" fill={crustDark} />
      <path d="M18 47h60q12 36-22 38H40Q6 83 18 47z" fill={chili} />
      <path d="M20 60q28 9 56 0" stroke={mango} strokeWidth="4" fill="none" />
    </>
  ),
  momos: (
    <>
      <ellipse cx="48" cy="72" rx="42" ry="13" fill={plum} />
      {[[28, 54], [66, 54], [47, 38]].map(([x, y]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <path d="M-20 10q0-22 20-26 20 4 20 26-20 10-40 0z" fill={cream} />
          <path d="M0-16-9 4M0-16v21M0-16 9 4" stroke="#DDC9A4" strokeWidth="3" strokeLinecap="round" />
        </g>
      ))}
      <ellipse cx="48" cy="73" rx="13" ry="6" fill={chili} />
    </>
  ),
  roll: (
    <g transform="rotate(35 48 48)">
      <rect x="32" y="4" width="32" height="60" rx="14" fill={bread} />
      <ellipse cx="48" cy="14" rx="12" ry="8" fill={crustDark} />
      <circle cx="43" cy="13" r="4" fill={leaf} /><circle cx="52" cy="12" r="4" fill={chili} /><circle cx="49" cy="18" r="3" fill={cream} />
      <path d="M40 32v8M54 26v8M50 40v6" stroke={crustDark} strokeWidth="3.5" strokeLinecap="round" />
      <path d="m28 46 10 6 10-6 10 6 10-6v36q0 8-8 8H36q-8 0-8-8z" fill={chili} />
      <path d="M28 64h40M28 76h40" stroke={cream} strokeWidth="4" />
    </g>
  ),
  fries: (
    <>
      <g fill={mango}><rect x="24" y="22" width="9" height="40" rx="2" transform="rotate(-10 28 42)" /><rect x="36" y="12" width="9" height="48" rx="2" /><rect x="49" y="16" width="9" height="46" rx="2" transform="rotate(5 53 40)" /><rect x="62" y="22" width="9" height="40" rx="2" transform="rotate(12 66 42)" /></g>
      <g fill={crust}><rect x="30" y="20" width="8" height="40" rx="2" transform="rotate(-4 34 40)" /><rect x="56" y="12" width="8" height="46" rx="2" transform="rotate(8 60 36)" /></g>
      <path d="M18 44q30 16 60 0l-7 38q-1 5-6 5H31q-5 0-6-5z" fill={chili} />
      <circle cx="48" cy="69" r="8" fill={cream} />
    </>
  ),
  coffee: (
    <>
      <path d="M36 12q-6 6 0 12t0 11M54 10q-6 6 0 12t0 12" stroke={plum} strokeWidth="4" strokeLinecap="round" fill="none" opacity=".45" />
      <ellipse cx="46" cy="82" rx="38" ry="6" fill={plum} />
      <path d="M70 50h6q10 0 10 9t-11 9h-8" stroke={white} strokeWidth="7" fill="none" />
      <path d="M16 42h58q0 36-20 38H36Q16 78 16 42z" fill={white} />
      <ellipse cx="45" cy="43" rx="29" ry="7" fill="#7A3E1D" />
      <path d="M34 43q6-5 11 0 5-5 11 0-5 5-11 3-6 2-11-3z" fill={bread} />
    </>
  ),
  shake: (
    <>
      <path d="M58 4h6L56 36h-6z" fill={chili} />
      <path d={glass} fill="#F6A5A0" />
      <path d="M31 38q17 9 34 0l-2 22q-15 8-30 0z" fill="#EC7F7C" />
      <path d="M26 30q-2-10 9-11 3-10 13-8 10-2 13 8 11 1 9 11-22 8-44 0z" fill={cream} />
      <circle cx="42" cy="12" r="6" fill={chili} />
      <path d="M37 46v24" stroke={white} strokeWidth="4" strokeLinecap="round" opacity=".7" />
    </>
  ),
  juice: (
    <>
      <path d="M52 6h6l-6 34h-6z" fill={plum} />
      <path d={glass} fill={white} />
      <path d="M31.5 38h33L61 82q-.5 4-4.5 4h-17q-4 0-4.5-4z" fill={crust} />
      <rect x="37" y="44" width="11" height="11" rx="2" fill={white} opacity=".6" transform="rotate(-14 42 50)" /><rect x="49" y="55" width="10" height="10" rx="2" fill={white} opacity=".6" transform="rotate(18 54 60)" />
      <circle cx="67" cy="27" r="15" fill={leaf} /><circle cx="67" cy="27" r="11" fill="#D9F0B4" />
      <path d="M67 16v22M57.5 21.5l19 11M57.5 32.5l19-11" stroke={leaf} strokeWidth="2.5" />
    </>
  ),
  dessert: (
    <>
      <circle cx="48" cy="30" r="18" fill={cream} />
      <path d="M30 30q0-19 18-19t18 19q-5 7-9 0-4 12-9 1-5 7-9 0-4 5-9-1z" fill="#7A3E1D" />
      <circle cx="54" cy="10" r="5" fill={chili} />
      <path d="M14 46h68v14H14z" fill="#8C4A25" /><path d="M14 60h68v18q0 4-4 4H18q-4 0-4-4z" fill={plum} />
      <path d="M26 46v12M46 46v8M66 46v14" stroke={cream} strokeWidth="6" strokeLinecap="round" />
    </>
  ),
  chicken: (
    <>
      <path d="m56 58 22 20" stroke={cream} strokeWidth="11" strokeLinecap="round" />
      <circle cx="82" cy="75" r="7" fill={cream} /><circle cx="75" cy="83" r="7" fill={cream} />
      <path d="M14 38q2-26 28-26 26 2 28 28 0 14-8 24-6 6-16 2Q12 64 14 38z" fill={crustDark} />
      <path d="M22 36q3-15 18-16" stroke={crust} strokeWidth="6" strokeLinecap="round" fill="none" />
      <g fill={crust}><circle cx="44" cy="38" r="3" /><circle cx="56" cy="46" r="3" /><circle cx="38" cy="50" r="3" /></g>
    </>
  ),
  bottle: (
    <>
      <rect x="38" y="6" width="20" height="10" rx="3" fill={plum} />
      <path d="M40 16h16v8q12 5 12 16v42q0 6-6 6H34q-6 0-6-6V40q0-11 12-16z" fill="#8FC7E8" />
      <path d="M28 46h40v22H28z" fill={white} />
      <path d="M36 60q6-8 12 0t12-2" stroke={leaf} strokeWidth="4" strokeLinecap="round" fill="none" />
    </>
  ),
} satisfies Record<string, ReactNode>

export type FoodKind = keyof typeof drawings

const rules: [FoodKind, RegExp][] = [
  ['noodles', /maggi|noodle|chinese/],
  ['pizza', /pizza|crust|topping|margherita/],
  ['burger', /burger|combo/],
  ['momos', /momo/],
  ['roll', /\broll|wrap/],
  ['pasta', /pasta/],
  ['fries', /fries/],
  ['pav', /\bpav\b/],
  ['chaat', /chaat|poori|puri/],
  ['samosa', /samosa|puff|snack/],
  ['sandwich', /sandwich|bread|toast/],
  ['shake', /shake|cold bev|lassi/],
  ['juice', /juice|mojito|cooler|bever|drink|soda/],
  ['coffee', /coffee|espresso|latte|cappuccino|nescaf|\btea\b|hot bev|breakfast/],
  ['dessert', /dessert|brownie|ice cream|sweet/],
  ['bottle', /add-on|extra|water/],
  ['chicken', /chicken|wing|starter|crispy|kebab/],
  ['biryani', /biryani|rice|meal|lunch|thali/],
]

/** Every kind of food a text mentions, in order. */
export function foodsFor(text: string): FoodKind[] {
  const lower = text.toLowerCase()
  return rules
    .map(([kind, pattern]) => ({ kind, at: lower.search(pattern) }))
    .filter(({ at }) => at >= 0)
    .sort((a, b) => a.at - b.at)
    .map(({ kind }) => kind)
}

/** The drawing for a menu section, an outlet or an order. */
export function foodFor(text: string): FoodKind {
  return foodsFor(text)[0] ?? 'biryani'
}

export const tints: Record<FoodKind, string> = {
  samosa: 'bg-tint-pink', chaat: 'bg-tint-blue', pav: 'bg-tint-pink', sandwich: 'bg-tint-blue', burger: 'bg-tint-pink', pizza: 'bg-tint-blue',
  noodles: 'bg-tint-green', pasta: 'bg-tint-green', biryani: 'bg-tint-blue', momos: 'bg-tint-pink', roll: 'bg-tint-green', fries: 'bg-tint-blue',
  coffee: 'bg-tint-green', shake: 'bg-tint-blue', juice: 'bg-tint-pink', dessert: 'bg-tint-green', chicken: 'bg-tint-green', bottle: 'bg-tint-pink',
}

export function Food({ kind, className }: { kind: FoodKind; className?: string }) {
  return <svg viewBox="0 0 96 96" className={className} aria-hidden>{drawings[kind]}</svg>
}

/** A drawing on its own colour. Decorative: the food is always named next to it. */
export function FoodTile({ kind, className }: { kind: FoodKind; className?: string }) {
  return (
    <span className={cn('flex shrink-0 items-center justify-center rounded-xl', tints[kind], className)}>
      <Food kind={kind} className="h-[78%] w-[78%]" />
    </span>
  )
}
