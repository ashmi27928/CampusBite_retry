import { supabase } from '@/lib/supabase'

const publicKey = import.meta.env.VITE_PUSH_PUBLIC_KEY // without it, the app offers no notifications

export const canPush = !!publicKey && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
/** iPhones only allow notifications for sites on the home screen. Only iPhones and iPads have `standalone`. */
export const needsHomeScreen = !!publicKey && !canPush && (navigator as { standalone?: boolean }).standalone === false

const subscription = async () => (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()

/** True if this phone gets this person's notifications, not those of someone who used it before. */
export async function isPushOn() {
  const phone = await subscription()
  if (!phone || Notification.permission !== 'granted') return false
  const { data, error } = await supabase.from('push_subscriptions').select('endpoint').eq('endpoint', phone.endpoint).maybeSingle()
  if (error) throw error
  return !!data
}

export async function turnOnPush() {
  if (await Notification.requestPermission() !== 'granted') {
    throw new Error('Notifications are blocked. Allow them for Nomu in your browser’s site settings, then try again.')
  }
  await navigator.serviceWorker.register('/sw.js')
  const { pushManager } = await navigator.serviceWorker.ready
  const { endpoint, keys } = (await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey })).toJSON()
  const { error } = await supabase.rpc('save_push', { p_endpoint: endpoint, p_p256dh: keys?.p256dh, p_auth: keys?.auth })
  if (error) throw error
}

export async function turnOffPush() {
  const phone = canPush && await subscription()
  if (!phone) return
  await phone.unsubscribe()
  const { error } = await supabase.from('push_subscriptions').delete().eq('endpoint', phone.endpoint)
  if (error) throw error
}
