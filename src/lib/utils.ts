import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { Order, Outlet } from '@/types/database'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatPrice(paise: number | null) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: (paise ?? 0) % 100 ? 2 : 0,
  }).format((paise ?? 0) / 100)
}

export function formatTime(timeString: string | null) {
  if (!timeString) return '--'
  const [hours, minutes] = timeString.split(':')
  const h = parseInt(hours, 10)
  const ampm = h >= 12 ? 'pm' : 'am'
  const displayHour = h % 12 === 0 ? 12 : h % 12
  return `${displayHour}:${minutes}\u00a0${ampm}`
}

export const CAMPUS_TIME_ZONE = 'Asia/Kolkata'

/** Campus-local date as YYYY-MM-DD, `days` from now. */
export function campusDate(days = 0, now = new Date()) {
  return new Date(now.getTime() + days * 86_400_000).toLocaleDateString('en-CA', { timeZone: CAMPUS_TIME_ZONE })
}

/** "Today", "Tomorrow" or "Thu 31 Dec" for a YYYY-MM-DD campus date. */
export function dayLabel(date: string) {
  if (date === campusDate()) return 'Today'
  if (date === campusDate(1)) return 'Tomorrow'
  return new Date(`${date}T00:00:00Z`)
    .toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })
    .replace(',', '')
}

/** The same label inside a sentence: "today", but still "Thu 31 Dec". */
export function dayInText(day: string) {
  return day === 'Today' || day === 'Tomorrow' ? day.toLowerCase() : day
}

/** A pickup moment split for display: clock time, am or pm, and the day. */
export function pickupParts(iso: string | null) {
  if (!iso) return { time: '--', period: '', day: 'No time' }
  const at = new Date(iso)
  const [time, period] = at
    .toLocaleTimeString('en-US', { timeZone: CAMPUS_TIME_ZONE, hour: 'numeric', minute: '2-digit' })
    .split(/\s/)
  return { time, period: period.toLowerCase(), day: dayLabel(at.toLocaleDateString('en-CA', { timeZone: CAMPUS_TIME_ZONE })) }
}

/** Campus-local hour, 0 to 23. */
export function campusHour(iso: string) {
  return Number(new Date(iso).toLocaleTimeString('en-GB', { timeZone: CAMPUS_TIME_ZONE }).slice(0, 2))
}

type Hours = Pick<Outlet, 'is_active' | 'is_paused' | 'opening_time' | 'closing_time'> & Partial<Pick<Outlet, 'closed_weekdays' | 'closed_dates'>>

/** Whether an outlet is closed for a whole campus day, YYYY-MM-DD. */
export function isClosedOn({ closed_weekdays = [], closed_dates = [] }: Partial<Pick<Outlet, 'closed_weekdays' | 'closed_dates'>>, date: string) {
  return closed_dates.includes(date) || closed_weekdays.includes(new Date(`${date}T00:00:00Z`).getUTCDay())
}

/** Whether an outlet is inside its opening hours right now, campus time. Closing before opening means past midnight. */
export function isOpenNow(outlet: Hours, now = new Date()) {
  const { is_active, is_paused, opening_time: opens, closing_time: closes } = outlet
  if (!is_active || is_paused || !opens || !closes) return false
  const time = now.toLocaleTimeString('en-GB', { timeZone: CAMPUS_TIME_ZONE })
  const afterMidnight = opens >= closes && time < closes // still the night that began yesterday
  if (isClosedOn(outlet, campusDate(afterMidnight ? -1 : 0, now))) return false
  return opens < closes ? time >= opens && time < closes : time >= opens || afterMidnight
}

/** "2 Masala dosa, 1 Filter coffee" */
export function dishNames(order: Pick<Order, 'order_items'>) {
  return order.order_items.map((i) => `${i.quantity} ${i.item_name_snapshot}`).join(', ')
}

export const REPO_URL = 'https://github.com/ashmi27928/NOMU'

/** Link to a docs page. `npm run build:site` puts the docs at /docs. */
export function docsUrl(page: string) {
  return `/docs/${page}`
}

/** What a student needs to know about an outlet right now. */
export function openingStatus(outlet: Hours) {
  if (outlet.is_paused) return 'Not taking new orders right now'
  if (!outlet.opening_time || !outlet.closing_time) return 'Opening hours not set yet'
  if (isOpenNow(outlet)) return `Open until ${formatTime(outlet.closing_time)}`
  return isClosedOn(outlet, campusDate()) ? 'Closed today' : `Closed, opens ${formatTime(outlet.opening_time)}`
}

/** Error text for people. Browsers word a failed request differently, and none of them help. */
export function errorText({ message }: { message: string }) {
  return /fetch|network|load failed/i.test(message) ? 'No connection. Check your internet and try again.' : message
}
