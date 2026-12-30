import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const PIZZA = '5a000000-0000-4000-8000-000000000003'

// Everything an outlet does besides moving orders along
export default async function ({ server, visitor, login, step, checkPage: check, out }) {
  const checkPage = async (p, label) => { await check(p, label); if (process.env.SHOTS) await p.screenshot({ path: `${out}/a-${label.replaceAll(' ', '-')}.png`, fullPage: true }) }
  const [asha, ravi, cook] = await Promise.all([visitor('asha@srmap.edu.in'), visitor('ravi@srmap.edu.in'), visitor('cook@srmap.edu.in', { acceptDownloads: true })])
  await Promise.all([asha, ravi, cook].map((page) => login(page)))
  await server.sql(`update profiles set role = 'vendor', outlet_id = '${PIZZA}' where email = 'cook@srmap.edu.in'`)
  await server.sql(`update outlets set is_paused = false, opening_time = '08:00', closing_time = '20:00' where id = '${PIZZA}'`)
  const tab = (name) => cook.getByRole('navigation', { name: 'Your outlet' }).getByRole('link', { name }).click()
  const order = async (page, time = '9:45') => {
    await page.goto(`/outlets/${PIZZA}?q=thali`)
    await page.getByRole('button', { name: 'Add Paneer Thali' }).click()
    await page.goto(`/checkout?outlet=${PIZZA}`)
    await page.getByText('Tomorrow', { exact: true }).click()
    await page.locator('label', { hasText: time }).first().click()
    await page.getByRole('button', { name: 'Place order' }).click()
  }

  await step('Not collected shows only once the student is late', async () => {
    await server.sql(`insert into orders (order_number, student_id, outlet_id, order_status, scheduled_pickup_at, total_amount)
      select 'NM-' || n, id, '${PIZZA}', 'READY', now() - n * interval '1 minute', 100 from profiles, (values (5), (20)) v(n) where email = 'ravi@srmap.edu.in'`)
    await cook.goto('/vendor')
    const card = (number) => cook.locator('article', { hasText: number })
    await card('NM-20').getByRole('button', { name: 'Not collected' }).waitFor()
    assert.equal(await card('NM-5').getByRole('button').count(), 1)
    await server.sql(`delete from orders where order_number in ('NM-5', 'NM-20')`)
  })

  await step('an item gets a photo, allergens and a daily limit, and a mistake keeps what was typed', async () => {
    await cook.goto('/vendor')
    await tab('Menu')
    await cook.getByText('Add an item').click()
    await cook.getByLabel('Item name').fill('Paneer Thali')
    await cook.getByLabel('Category').fill('Meals')
    await cook.getByLabel('Price').fill('90')
    await cook.getByLabel('Food type').selectOption('veg')
    await cook.getByLabel('Portions a day').fill('1')
    await cook.locator('label', { hasText: 'Milk' }).first().click()
    await cook.setInputFiles('input[type=file]', { name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a photo') })
    await cook.getByRole('alert').getByText('could not be opened').waitFor()
    assert.equal(await cook.getByLabel('Item name').inputValue(), 'Paneer Thali')
    await cook.setInputFiles('input[type=file]', path.join(import.meta.dirname, '../../public/food/thali-plate.webp'))
    await cook.getByText('Change photo').waitFor()
    await checkPage(cook, 'new item form')
    await cook.getByRole('button', { name: 'Add item' }).click()
    await cook.getByText('1 of 1 left today').waitFor()
    assert.equal(server.photos.size, 1)
    const [[name, bytes]] = server.photos
    assert.match(name, new RegExp(`^${PIZZA}/[a-f0-9-]+\\.jpg$`))
    assert.ok(bytes.length > 2000 && bytes.length < 500_000)
  })

  await step('editing changes the item, and an old photo is removed', async () => {
    await cook.getByRole('button', { name: 'Edit Paneer Thali' }).click()
    const form = cook.locator('li form')
    await form.getByLabel('Price').fill('95.50')
    await form.locator('input[type=file]').setInputFiles(path.join(import.meta.dirname, '../../public/food/biryani.webp'))
    await cook.waitForFunction(() => document.querySelector('li form img')?.src.startsWith('data:'))
    await checkPage(cook, 'edit item')
    await form.getByRole('button', { name: 'Save changes' }).click()
    await form.waitFor({ state: 'detached' })
    await cook.getByText('₹95.50').waitFor()
    assert.equal(server.photos.size, 1)
  })

  await step('students see the photo, what it contains, and get the last plate only once', async () => {
    await asha.goto(`/outlets/${PIZZA}?q=thali`)
    await asha.getByText('Contains milk').waitFor()
    await asha.getByText('1 left today').waitFor()
    await asha.waitForFunction(() => [...document.images].some((i) => i.src.includes('/storage/') && i.naturalWidth > 100))
    await checkPage(asha, 'dish with a photo')
    await order(asha)
    await asha.waitForURL('**/student/orders/*')
    await order(ravi)
    await ravi.getByText('Paneer Thali is sold out for that day').waitFor()
  })

  await step('the outlet rejects with a reason, the student reads it, and the plate is free again', async () => {
    await tab('Orders')
    await cook.getByRole('button', { name: 'Reject' }).click()
    await checkPage(cook, 'reject reasons')
    await cook.getByRole('button', { name: 'Keep this order' }).click()
    await cook.getByRole('button', { name: 'Accept' }).waitFor()
    await cook.getByRole('button', { name: 'Reject' }).click()
    await cook.getByRole('button', { name: 'Sold out' }).click()
    await cook.getByText('No active orders').waitFor()
    await asha.reload()
    await asha.getByText('Something in it has run out.').waitFor()
    await ravi.getByRole('button', { name: 'Place order' }).click()
    await ravi.waitForURL('**/student/orders/*')
  })

  await step('sales show what to cook, the money, and a file without names', async () => {
    await server.sql(`insert into orders (order_number, student_id, outlet_id, order_status, scheduled_pickup_at, total_amount)
      select 'NM-DONE0001', id, '${PIZZA}', 'COLLECTED', now() + interval '1 day', 12000 from profiles where email = 'asha@srmap.edu.in'`)
    await tab('Sales')
    await cook.getByText('No orders for this day.').waitFor()
    const tomorrow = await cook.evaluate(() => new Date(Date.now() + 86_400_000).toLocaleDateString('en-CA'))
    await cook.getByLabel('Day', { exact: true }).fill(tomorrow)
    await cook.getByRole('heading', { name: 'Still to cook' }).waitFor()
    await cook.getByText('₹120', { exact: true }).waitFor()
    await checkPage(cook, 'sales')
    const [file] = await Promise.all([cook.waitForEvent('download'), cook.getByRole('button', { name: 'This day' }).click()])
    const csv = fs.readFileSync(await file.path(), 'utf8')
    assert.match(csv, /"NM-DONE0001",.*"120","Collected"/)
    assert.doesNotMatch(csv, /Test|srmap/)
    await cook.getByLabel('Find an order').fill('done')
    await cook.getByRole('link', { name: /NM-DONE0001/ }).waitFor()
    await cook.getByLabel('Find an order').fill('zzz')
    await cook.getByText('No order with that number').waitFor()
  })

  await step('closing for a day removes its pickup times', async () => {
    await tab('Settings')
    const tomorrow = await cook.evaluate(() => new Date(Date.now() + 86_400_000).toLocaleDateString('en-CA'))
    await cook.getByLabel('Closed on these dates').fill(tomorrow)
    await cook.getByRole('button', { name: 'Add date' }).click()
    await checkPage(cook, 'settings')
    await cook.getByRole('button', { name: 'Save settings' }).click()
    await cook.getByText('Settings saved.').waitFor()
    await cook.reload()
    await cook.getByRole('button', { name: 'Remove Tomorrow' }).waitFor()
    await asha.goto(`/outlets/${PIZZA}?q=thali`)
    await asha.getByRole('button', { name: 'Add Paneer Thali' }).click()
    await asha.goto(`/checkout?outlet=${PIZZA}`)
    await asha.getByText('Tomorrow', { exact: true }).click()
    await asha.getByText('No times left on this day').waitFor()
  })

  await step('the outlet reads ratings without names', async () => {
    await tab('Feedback')
    await cook.getByText('Not enough ratings yet').waitFor()
    await server.sql(`insert into feedback (order_id, student_id, outlet_id, rating, on_time, comment) select id, student_id, outlet_id, 4, true, 'Crispy' from orders where order_number = 'NM-DONE0001'`)
    await cook.reload()
    await cook.getByText('Not enough ratings yet').waitFor()
    await server.sql(`insert into auth.users (id, email, raw_app_meta_data) select gen_random_uuid(), 'eater' || n || '@srmap.edu.in', '{"provider": "google"}' from generate_series(1, 4) n`)
    await server.sql(`insert into orders (order_number, student_id, outlet_id, order_status, scheduled_pickup_at, total_amount) select 'NM-' || upper(left(id::text, 8)), id, '${PIZZA}', 'COLLECTED', now(), 100 from profiles where email like 'eater%'`)
    await server.sql(`insert into feedback (order_id, student_id, outlet_id, rating, on_time) select o.id, o.student_id, o.outlet_id, 4, true from orders o join profiles p on p.id = o.student_id where p.email like 'eater%'`)
    await server.sql(`update feedback set created_at = created_at - interval '1 day'`)
    await cook.reload()
    await cook.getByText('Crispy').waitFor()
    assert.equal(await cook.locator('main').getByText(/srmap|NM-/).count(), 0)
    await checkPage(cook, 'feedback')
    for (const page of ['', '/day', '/menu', '/feedback', '/settings']) {
      for (const width of [320, 1280]) {
        await cook.setViewportSize({ width, height: 630 })
        await cook.goto(`/vendor${page}`)
        await cook.getByRole('heading', { level: 1 }).waitFor()
        await checkPage(cook, `vendor${page.replace('/', ' ')} at ${width}`)
      }
    }
  })
}
