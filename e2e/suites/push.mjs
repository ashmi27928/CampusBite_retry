import assert from 'node:assert/strict'

const PIZZA = '5a000000-0000-4000-8000-000000000003'
// Test browsers can't reach a push service, so only the subscription is pretend. The service worker is real
const pretendPush = () => {
  const phone = () => localStorage.phone && {
    endpoint: localStorage.phone,
    toJSON: () => ({ endpoint: localStorage.phone, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } }),
    unsubscribe: async () => { delete localStorage.phone; return true },
  }
  PushManager.prototype.subscribe = async () => { localStorage.phone = 'https://fcm.googleapis.com/send/test'; return phone() }
  PushManager.prototype.getSubscription = async () => phone() || null
}

export default async function ({ server, visitor, login, step, checkPage }) {
  const phones = async () => (await server.sql('select email from push_subscriptions join profiles on profiles.id = user_id')).rows.map((r) => r.email)
  const order = async (who) => (await server.sql(`insert into orders (order_number, student_id, outlet_id, scheduled_pickup_at, total_amount)
    select 'NM-' || upper(left(gen_random_uuid()::text, 8)), id, $1, now() + interval '1 hour', 9900 from profiles where email = $2 returning id`, [PIZZA, who])).rows[0].id
  const start = async (who, script) => {
    const page = await visitor(who)
    await page.addInitScript(script)
    await login(page)
    return page
  }
  const ask = 'Tell me when it’s ready'
  const [asha, vendor] = await Promise.all([start('asha@srmap.edu.in', pretendPush), start('vendor@srmap.edu.in', pretendPush)])
  await Promise.all([asha, vendor].map((p) => p.context().grantPermissions(['notifications'])))

  await step('a student turns notifications on, and they stay on', async () => {
    await asha.goto(`/student/orders/${await order('asha@srmap.edu.in')}`)
    await asha.getByRole('button', { name: ask }).waitFor()
    await checkPage(asha, 'order with the notification button')
    await asha.getByRole('button', { name: ask }).click()
    await asha.getByText('Notifications are on').waitFor()
    assert.deepEqual(await phones(), ['asha@srmap.edu.in'])
    await asha.reload()
    await asha.getByText('Notifications are on').waitFor()
    await checkPage(asha, 'order with notifications on')
  })

  await step('a message shows as a notification', async () => {
    const devtools = await asha.context().newCDPSession(asha)
    const registered = new Promise((resolve) => devtools.on('ServiceWorker.workerRegistrationUpdated', ({ registrations: [r] }) => r && resolve(r.registrationId)))
    await devtools.send('ServiceWorker.enable')
    const registrationId = await registered
    let shown
    // A busy computer can drop the first message, so send it again. The same tag never shows twice
    for (let i = 0; i < 10 && !shown; i++) {
      await devtools.send('ServiceWorker.deliverPushMessage', {
        origin: server.url, registrationId,
        data: JSON.stringify({ title: 'Your food is ready', body: 'Show your QR code at the counter.', url: '/student/orders', tag: '1' }),
      })
      await asha.waitForTimeout(1000)
      shown = await asha.evaluate(async () => {
        const [n] = await (await navigator.serviceWorker.ready).getNotifications()
        return n && [n.title, n.data]
      })
    }
    assert.deepEqual(shown, ['Your food is ready', '/student/orders'])
  })

  await step('signing out removes the phone', async () => {
    await asha.goto('/profile')
    await asha.getByText('Notifications are on').waitFor()
    await asha.getByRole('button', { name: 'Sign out' }).click()
    await asha.getByRole('heading', { name: 'Skip the canteen queue' }).waitFor()
    assert.deepEqual(await phones(), [])
  })

  await step('a vendor can turn alerts on and off', async () => {
    await server.sql(`update profiles set role = 'vendor', outlet_id = '${PIZZA}' where email = 'vendor@srmap.edu.in'`)
    await vendor.goto('/vendor')
    await vendor.getByRole('button', { name: 'Turn on alerts' }).click()
    await vendor.getByRole('button', { name: 'Turn off notifications' }).waitFor()
    assert.deepEqual(await phones(), ['vendor@srmap.edu.in'])
    await checkPage(vendor, 'vendor page with alerts on')
    await vendor.getByRole('button', { name: 'Turn off notifications' }).click()
    await vendor.getByRole('button', { name: 'Turn on alerts' }).waitFor()
    assert.deepEqual(await phones(), [])
  })

  await step('a refused permission says what to do, and iPhones are told about the home screen', async () => {
    const refuses = await start('ravi@srmap.edu.in', () => { Notification.requestPermission = async () => 'denied' })
    await refuses.goto(`/student/orders/${await order('ravi@srmap.edu.in')}`)
    await refuses.getByRole('button', { name: ask }).click()
    await refuses.getByText('Notifications are blocked').waitFor()
    const iphone = await start('mira@srmap.edu.in', () => { delete window.PushManager; navigator.standalone = false })
    await iphone.goto(`/student/orders/${await order('mira@srmap.edu.in')}`)
    await iphone.getByRole('link', { name: 'add Nomu to your home screen' }).waitFor()
    assert.equal(await iphone.getByRole('button', { name: ask }).count(), 0)
    await checkPage(iphone, 'order on an iPhone')
  })
}
