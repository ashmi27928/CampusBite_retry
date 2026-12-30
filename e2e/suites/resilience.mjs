import assert from 'node:assert/strict'

const PIZZA = '5a000000-0000-4000-8000-000000000003'

// Bad connections, shared phones and second tabs
export default async function ({ server, visitor, login, step, problems }) {
  await server.sql(`update outlets set is_paused = false, opening_time = '08:00', closing_time = '20:00' where id = '${PIZZA}'`)
  // Every step has its own student, so they can run at the same time
  const start = async (name) => { const page = await visitor(`${name}@srmap.edu.in`); await login(page); return page }
  const [asha, ravi, mira, dev] = await Promise.all(['asha', 'ravi', 'mira', 'dev'].map(start))
  const cartOf = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('nomu_cart')).items.map((i) => i.item_name_snapshot))
  const add = async (page) => {
    await page.goto(`/outlets/${PIZZA}`)
    await page.getByRole('button', { name: /^Add / }).first().click()
    await page.getByRole('link', { name: 'View cart' }).first().waitFor()
  }
  const choose = async (page, time) => {
    await page.getByText('Tomorrow', { exact: true }).click()
    await page.locator('label', { hasText: time }).first().click()
  }
  const orders = async (name) => (await server.sql(`select o.order_status, to_char(o.scheduled_pickup_at at time zone 'Asia/Kolkata', 'HH24:MI') as at from orders o join profiles p on p.id = o.student_id where p.email = $1 order by o.created_at`, [`${name}@srmap.edu.in`])).rows
  const loseReply = (page) => page.route('**/rpc/place_order', async (route) => { await route.fetch(); await route.abort() }, { times: 1 })

  await step('the next person on a phone does not get the last person\'s cart, even when signing out offline', async () => {
    await add(asha)
    await asha.goto('/profile')
    await asha.getByRole('button', { name: 'Sign out' }).waitFor()
    await asha.context().setOffline(true)
    await asha.getByRole('button', { name: 'Sign out' }).click()
    await asha.waitForFunction(() => !Object.keys(localStorage).some((k) => k.endsWith('-auth-token')))
    await asha.waitForURL('**/login')
    await asha.context().setOffline(false)
    await asha.goto('/')
    assert.deepEqual(await cartOf(asha), [])
  })

  await step('a lost reply never makes two orders, and a changed time is explained', async () => {
    await add(ravi)
    await ravi.goto(`/checkout?outlet=${PIZZA}`)
    await choose(ravi, '9:45')
    await ravi.getByLabel('Note for the kitchen').fill('Less spicy')
    await loseReply(ravi)
    await ravi.getByRole('button', { name: 'Place order' }).click()
    await ravi.getByText('you won’t get two orders').waitFor()
    await choose(ravi, '10:30')
    await ravi.getByRole('button', { name: 'Place order' }).click()
    await ravi.getByText('Your first try had already gone through').waitFor()
    assert.deepEqual(await orders('ravi'), [{ order_status: 'PLACED', at: '09:45' }])
  })

  await step('the same cart makes a new order once the first one was collected', async () => {
    await add(mira)
    await mira.goto(`/checkout?outlet=${PIZZA}`)
    await choose(mira, '9:45')
    await mira.getByLabel('Note for the kitchen').fill('No onion')
    await loseReply(mira)
    await mira.getByRole('button', { name: 'Place order' }).click()
    await mira.getByText('you won’t get two orders').waitFor()
    await server.sql(`update orders set order_status = 'COLLECTED' where student_id = (select id from profiles where email = 'mira@srmap.edu.in')`)
    await mira.reload()
    assert.equal(await mira.getByLabel('Note for the kitchen').inputValue(), 'No onion') // kept after a reload
    await choose(mira, '11:15')
    await mira.getByRole('button', { name: 'Place order' }).click()
    await mira.getByText('Waiting for the outlet').waitFor()
    assert.deepEqual(await orders('mira'), [{ order_status: 'COLLECTED', at: '09:45' }, { order_status: 'PLACED', at: '11:15' }])
  })

  await step('without internet, pages say so instead of saying there is nothing', async () => {
    await dev.goto('/cart')
    await dev.getByText('Your cart is empty').waitFor()
    await dev.context().setOffline(true)
    await dev.getByRole('link', { name: 'My orders' }).first().click()
    await dev.getByText('No connection').or(dev.getByRole('button', { name: 'Try again' })).first().waitFor()
    assert.equal(await dev.getByText('No orders yet').count(), 0)
    // A page that was never opened can't load now, but the menu stays
    await dev.getByRole('link', { name: 'Profile' }).first().click()
    await dev.getByRole('heading', { name: 'This page didn’t load' }).waitFor()
    await dev.getByRole('link', { name: 'Cart' }).first().click()
    await dev.getByText('Your cart is empty').waitFor()
    await dev.context().setOffline(false)
  })

  await step('two tabs share one cart, and the keyboard follows to the new page', async () => {
    const second = await dev.context().newPage()
    await add(dev)
    await second.goto(`${server.url}/outlets/${PIZZA}`)
    await second.getByRole('button', { name: /^Add / }).nth(1).click()
    await dev.waitForFunction(() => JSON.parse(localStorage.getItem('nomu_cart')).items.length === 2)
    await dev.getByRole('button', { name: /^Add / }).nth(3).click()
    await dev.waitForFunction(() => JSON.parse(localStorage.getItem('nomu_cart')).items.length === 3)
    await dev.getByRole('link', { name: 'My orders' }).first().click()
    await dev.waitForFunction(() => document.activeElement?.id === 'main')
  })
  // The browser reports every request that these steps cut off on purpose
  problems.splice(0, problems.length, ...problems.filter((p) => !/ERR_INTERNET_DISCONNECTED|ERR_FAILED|Failed to fetch/.test(p)))
}
