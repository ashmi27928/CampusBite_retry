// Sends one message to a list of phones. Only the orders_notify trigger in 010_push.sql calls this.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { sendNotification } from 'npm:web-push@4.0.0'

const secret = Deno.env.get('NOTIFY_SECRET')
const vapidDetails = {
  subject: 'https://github.com/ashmi27928/NOMU',
  publicKey: Deno.env.get('VAPID_PUBLIC_KEY')!,
  privateKey: Deno.env.get('VAPID_PRIVATE_KEY')!,
}

Deno.serve(async (req) => {
  if (!secret || req.headers.get('x-notify-secret') !== secret) return new Response('Not allowed', { status: 401 })
  const { to, message } = await req.json()
  let sent = 0
  const gone: string[] = []
  await Promise.all(to.map((phone: { endpoint: string; keys: { p256dh: string; auth: string } }) =>
    sendNotification(phone, JSON.stringify(message), { vapidDetails, TTL: 3600, urgency: 'high', timeout: 10_000 })
      .then(() => { sent++ }, (e: { statusCode?: number; message: string }) => {
        if (e.statusCode === 404 || e.statusCode === 410) gone.push(phone.endpoint)
        else console.error('Not sent:', new URL(phone.endpoint).host, e.statusCode ?? e.message)
      })
  ))
  if (gone.length) {
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const { error } = await db.from('push_subscriptions').delete().in('endpoint', gone)
    if (error) return new Response(`Old phones not removed: ${error.message}`, { status: 500 })
  }
  return Response.json({ sent, gone: gone.length, failed: to.length - sent - gone.length })
})
