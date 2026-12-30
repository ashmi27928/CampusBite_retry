import assert from 'node:assert/strict'
import fs from 'node:fs'

const PIZZA = '5a000000-0000-4000-8000-000000000003'

// Everything a student does with their own account
export default async function ({ server, visitor, login, step, checkPage: check, out }) {
  const checkPage = async (p, label) => { await check(p, label); if (process.env.SHOTS) await p.screenshot({ path: `${out}/a-${label.replaceAll(' ', '-')}.png`, fullPage: true }) }
  const [asha, vendor] = await Promise.all([visitor('asha@srmap.edu.in', { acceptDownloads: true }), visitor('cook@srmap.edu.in')])
  await Promise.all([asha, vendor].map((page) => login(page)))
  await server.sql(`update profiles set role = 'vendor', outlet_id = '${PIZZA}' where email = 'cook@srmap.edu.in'`)
  await server.sql(`update outlets set is_paused = false, opening_time = '08:00', closing_time = '20:00' where id = '${PIZZA}'`)
  const past = async (status, daysAgo) => (await server.sql(`with o as (insert into orders (order_number, student_id, outlet_id, order_status, scheduled_pickup_at, created_at, collected_at, total_amount)
      select 'NM-' || upper(left(gen_random_uuid()::text, 8)), id, $1, 'PLACED', now() - $2 * interval '1 day', now() - $2 * interval '1 day', now() - $2 * interval '1 day', 9900 from profiles where email = 'asha@srmap.edu.in' returning id),
    i as (insert into order_items (order_id, menu_item_id, item_name_snapshot, unit_price_snapshot, quantity, total_price)
      select o.id, m.id, m.name, m.price, 1, m.price from o, (select * from menu_items where outlet_id = $1 order by id limit 1) m)
    select id from o`, [PIZZA, daysAgo])).rows.map(async ({ id }) => { await server.sql('update orders set order_status = $2 where id = $1', [id, status]); return id })[0]
  const placeOrder = async (note) => {
    await asha.goto(`/checkout?outlet=${PIZZA}`)
    await asha.getByText('Tomorrow', { exact: true }).click()
    await asha.locator('label', { hasText: '9:45' }).first().click()
    await asha.getByLabel('Note for the kitchen').fill(note)
    await asha.getByRole('button', { name: 'Place order' }).click()
  }

  await step('the login page links to the rules', async () => {
    const guest = await visitor(null)
    await guest.goto('/login')
    await guest.getByRole('link', { name: 'Terms' }).waitFor()
    await checkPage(guest, 'login')
  })

  await step('a student changes their name', async () => {
    await asha.getByRole('link', { name: 'Profile' }).click()
    await asha.getByLabel('Name').fill('Asha Rao')
    await asha.getByRole('button', { name: 'Save name' }).click()
    await asha.getByText('Name saved.').waitFor()
    await asha.reload()
    assert.equal(await asha.getByLabel('Name').inputValue(), 'Asha Rao')
    await checkPage(asha, 'profile on a phone')
    for (const width of [320, 1280]) {
      await asha.setViewportSize({ width, height: 630 })
      await checkPage(asha, `profile at ${width}`)
    }
    await asha.setViewportSize({ width: 390, height: 844 })
  })

  await step('Order again is on the first page, and the outlet sees the first name and note', async () => {
    await past('COLLECTED', 2)
    await asha.goto('/outlets')
    await asha.getByRole('heading', { name: 'Order again' }).waitFor()
    await checkPage(asha, 'outlets with a past order')
    await asha.getByRole('button', { name: 'Order again' }).click()
    await asha.waitForURL('**/cart')
    await placeOrder('Less spicy')
    await asha.waitForURL('**/student/orders/*')
    await asha.getByText('Note: Less spicy').waitFor()
    await vendor.goto('/vendor')
    await vendor.getByText('Asha', { exact: true }).waitFor()
    await vendor.getByText('Less spicy').waitFor()
    assert.equal(await vendor.getByText('Rao').count(), 0)
    await checkPage(vendor, 'vendor card with a note')
  })

  await step('an account with an open order cannot be deleted', async () => {
    await asha.goto('/profile')
    await asha.getByRole('button', { name: 'Delete account' }).click()
    await checkPage(asha, 'delete question')
    await asha.getByRole('button', { name: 'Delete my account' }).click()
    await asha.getByRole('alert').getByText('You have an open order').waitFor()
  })

  await step('uncollected orders warn first, then stop new orders', async () => {
    for (const days of [9, 5]) await past('UNCOLLECTED', days)
    await asha.goto('/profile')
    await asha.getByText('2 of 3 uncollected orders').waitFor()
    await checkPage(asha, 'warning')
    await past('UNCOLLECTED', 1)
    await asha.goto('/outlets')
    await asha.getByRole('button', { name: 'Order again' }).click()
    await asha.waitForURL('**/cart')
    await placeOrder('')
    const refused = asha.locator('.action-bar').getByText('You didn’t collect 3 orders')
    await refused.waitFor()
    const day = /again on (\d+ \w+)/
    const [notice, refusal] = [await asha.getByText(/^You can order again on/).innerText(), await refused.innerText()]
    assert.equal(day.exec(notice)[1], day.exec(refusal)[1])
  })

  await step('a student asks for help and reads the answer', async () => {
    await asha.goto('/help')
    await asha.getByLabel('What is it about?').selectOption('order')
    await asha.getByLabel('What happened?').fill('I was there, but the counter was closed.')
    await asha.getByRole('button', { name: 'Send message' }).click()
    await asha.getByText('Waiting for an answer').waitFor()
    await server.sql(`update help_requests set reply = 'Sorry, we removed it.', replied_at = now()`)
    await asha.reload()
    await asha.getByText('Sorry, we removed it.').waitFor()
    await checkPage(asha, 'help')
    await asha.setViewportSize({ width: 320, height: 640 })
    await checkPage(asha, 'help on a small phone')
    await asha.setViewportSize({ width: 390, height: 844 })
  })

  await step('the data file holds their own data', async () => {
    await asha.goto('/profile')
    const [file] = await Promise.all([asha.waitForEvent('download'), asha.getByRole('button', { name: 'Download my data' }).click()])
    const data = JSON.parse(fs.readFileSync(await file.path(), 'utf8'))
    assert.equal(data.profile[0].email, 'asha@srmap.edu.in')
    assert.equal(data.orders.length, 5)
    assert.equal(data.help_messages.length, 1)
  })

  await step('deleting the account signs them out and leaves nothing personal', async () => {
    await server.sql(`update orders set order_status = 'COLLECTED' where order_status = 'PLACED'`)
    await asha.getByRole('button', { name: 'Delete account' }).click()
    await asha.getByRole('button', { name: 'Delete my account' }).click()
    await asha.getByRole('alert').getByText('You can delete your account on').waitFor()
    await server.sql(`update orders set no_show_forgiven = true, created_at = created_at - interval '2 hours'`)
    await asha.getByRole('button', { name: 'Delete my account' }).click()
    await asha.getByRole('heading', { name: 'Skip the canteen queue' }).waitFor()
    const { rows } = await server.sql(`select (select count(*)::int from profiles where email like 'asha%') as people, (select count(*)::int from help_requests) as help,
      count(*)::int as orders, count(student_name)::int + count(note)::int + count(student_id)::int as personal from orders`)
    assert.deepEqual(rows, [{ people: 0, help: 0, orders: 5, personal: 0 }])
  })
}
