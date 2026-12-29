import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { Outlet } from '@/types/database'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatPrice(paise: number | null) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format((paise ?? 0) / 100)
}

export function formatTime(timeString: string | null) {
  if (!timeString) return '--'
  const [hours, minutes] = timeString.split(':')
  const h = parseInt(hours, 10)
  const ampm = h >= 12 ? 'PM' : 'AM'
  const displayHour = h % 12 === 0 ? 12 : h % 12
  return `${displayHour}:${minutes} ${ampm}`
}

export const CAMPUS_TIME_ZONE = 'Asia/Kolkata'

export function formatDateTime(iso: string | null) {
  if (!iso) return '--'
  return new Date(iso).toLocaleString('en-IN', {
    timeZone: CAMPUS_TIME_ZONE,
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

/** Campus-local date as YYYY-MM-DD, `days` from now. */
export function campusDate(days = 0) {
  return new Date(Date.now() + days * 86_400_000).toLocaleDateString('en-CA', { timeZone: CAMPUS_TIME_ZONE })
}

/** Whether an outlet is inside its opening hours right now, campus time. Closing before opening means past midnight. */
export function isOpenNow(outlet: Pick<Outlet, 'is_active' | 'is_paused' | 'opening_time' | 'closing_time'>, now = new Date()) {
  const { is_active, is_paused, opening_time: opens, closing_time: closes } = outlet
  if (!is_active || is_paused || !opens || !closes) return false
  const time = now.toLocaleTimeString('en-GB', { timeZone: CAMPUS_TIME_ZONE })
  return opens < closes ? time >= opens && time < closes : time >= opens || time < closes
}

/** Link to a docs page. Once the docs site is online, return `https://YOUR-DOCS-SITE/${page}` instead. */
export function docsUrl(page: string) {
  return `https://github.com/ashmi27928/CampusBite_retry/blob/main/docs/${page}.md`
}
