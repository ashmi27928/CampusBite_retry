import assert from 'node:assert/strict'

const PIZZA = '5a000000-0000-4000-8000-000000000003'

// Ratings, the results page and installing the app
export default async function ({ server, visitor, login, step, checkPage }) {
  const [asha, ravi, admin] = await Promise.all(['asha', 'ravi', 'boss'].map((name) => visitor(`${name}@srmap.edu.in`)))
  await Promise.all([asha, ravi, admin].map((page) => login(page)))
  await server.sql(`update profiles set role = 'admin' where email = 'boss@srmap.edu.in'`)
  const order = async (who, status) => (await server.sql(`insert into orders (order_number, student_id, outlet_id, order_status, scheduled_pickup_at, total_amount)
    select 'NM-' || upper(left(gen_random_uuid()::text, 8)), id, $1, $2, now() - interval '1 second', 9900 from profiles where email = $3 returning id`,
    [PIZZA, status, `${who}@srmap.edu.in`])).rows[0].id
  const [collected, missed, his] = [await order('asha', 'COLLECTED'), await order('asha', 'UNCOLLECTED'), await order('ravi', 'COLLECTED')]
  await order('ravi', 'REJECTED')

  await step('a student answers once, only for an order they collected', async () => {
    await asha.goto(`/student/orders/${missed}`)
    await asha.getByRole('heading', { name: 'Not collected' }).waitFor()
    assert.equal(await asha.getByText('How was it?').count(), 0)
    await asha.goto(`/student/orders/${collected}`)
    await asha.locator('label', { hasText: '2 stars' }).click()
    await asha.locator('label', { hasText: /^No$/ }).click()
    await asha.getByLabel('Anything to add?').fill('Ten minutes late')
    await checkPage(asha, 'rating')
    await asha.getByRole('button', { name: 'Send rating' }).click()
    await asha.getByText('Thanks for rating').waitFor()
    await asha.reload()
    await asha.getByText('Thanks for rating').waitFor()
    await ravi.goto(`/student/orders/${his}`)
    await ravi.locator('label', { hasText: '5 stars' }).click()
    await ravi.locator('label', { hasText: /^Yes$/ }).click()
    await ravi.getByRole('button', { name: 'Send rating' }).click()
    await ravi.getByText('Thanks for rating').waitFor()
  })

  await step('only admins open the results, and the totals match', async () => {
    await asha.goto('/admin/results')
    await asha.waitForURL((u) => !u.pathname.startsWith('/admin'))
    await admin.goto('/admin')
    await admin.getByRole('link', { name: 'Trial results' }).click()
    await admin.getByRole('heading', { name: 'US Pizza' }).waitFor()
    const total = (label) => admin.locator('dl > div', { has: admin.locator('dt', { hasText: new RegExp(`^${label}$`) }) }).locator('dd').first().innerText()
    const shown = {}
    for (const label of ['Orders', 'Collected', 'Not collected', 'Rejected', 'Still open', 'Ready on time']) shown[label] = await total(label)
    assert.deepEqual(shown, { Orders: '4', Collected: '2', 'Not collected': '1', Rejected: '1', 'Still open': '0', 'Ready on time': '50%' })
    await admin.getByText('Ten minutes late').waitFor()
    assert.equal(await admin.locator('main').getByText('@srmap.edu.in').count(), 0)
    await checkPage(admin, 'results on a phone')
    await admin.setViewportSize({ width: 1280, height: 800 })
    await checkPage(admin, 'results on a laptop')
  })

  await step('the app can be installed', async () => {
    const devtools = await asha.context().newCDPSession(asha)
    await asha.goto('/')
    const { errors, url } = await devtools.send('Page.getAppManifest')
    assert.ok(url.endsWith('/manifest.webmanifest'))
    assert.deepEqual(errors, [])
    const { installabilityErrors } = await devtools.send('Page.getInstallabilityErrors')
    // Test browsers use private windows, which can never install apps
    assert.deepEqual(installabilityErrors.filter((e) => e.errorId !== 'in-incognito'), [])
  })
}
