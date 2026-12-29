import assert from 'node:assert/strict'

// The four real campus menus, and every page a student, vendor and admin opens
export default async function ({ server, visitor, login, step, checkPage }) {
  const page = await visitor('student@srmap.edu.in')
  await login(page)

  await step('every paused outlet shows its whole menu and no Add button', async () => {
    const { rows } = await server.sql(`select o.id, o.name, count(m.id)::int as items from outlets o join menu_items m on m.outlet_id = o.id where o.is_paused group by o.id`)
    assert.equal(rows.length, 4)
    for (const { id, name } of rows) {
      await page.goto(`/outlets/${id}`)
      await page.getByRole('heading', { level: 1, name }).waitFor()
      await page.getByText('You can still read the menu').waitFor()
      assert.equal(await page.getByRole('button', { name: /^Add / }).count(), 0)
      await checkPage(page, name)
    }
  })

  await step('search finds a dish across outlets', async () => {
    await page.goto('/outlets')
    await checkPage(page, 'outlets')
    await page.getByLabel('Search for a dish').fill('momos')
    await page.getByRole('link', { name: /momos|Open|See all/i }).first().waitFor()
    await checkPage(page, 'search results')
    await page.getByLabel('Search for a dish').fill('zzzz')
    await page.getByText('No dishes found').waitFor()
  })

  await step('a size can be chosen, and Clear cart can be undone', async () => {
    await server.sql(`update outlets set is_paused = false, opening_time = '08:00', closing_time = '20:00' where name = 'US Pizza'`)
    await page.goto('/outlets/5a000000-0000-4000-8000-000000000003?q=Margherita')
    await page.getByText('Large', { exact: true }).first().click()
    await page.getByRole('button', { name: /^Add Margherita/ }).first().click()
    await page.goto('/cart')
    await page.getByText(/Margherita.*Large/).first().waitFor()
    await checkPage(page, 'cart')
    await page.getByText('Clear cart').click()
    await page.getByText('Undo clear cart').click()
    await page.getByText(/Margherita.*Large/).first().waitFor()
  })

  await step('checkout, orders, vendor and admin pages are accessible', async () => {
    await page.goto('/checkout?outlet=5a000000-0000-4000-8000-000000000003')
    await page.getByText('Tomorrow', { exact: true }).click()
    await page.locator('label', { hasText: '9:45' }).first().click()
    await checkPage(page, 'checkout')
    await page.getByRole('button', { name: 'Place order' }).click()
    await page.waitForURL('**/student/orders/*')
    await page.getByText('Pickup time').waitFor()
    await checkPage(page, 'order')
    await page.goto('/student/orders')
    await page.getByText('US Pizza').first().waitFor()
    await checkPage(page, 'my orders')
    await server.sql(`update profiles set role = 'vendor', outlet_id = '5a000000-0000-4000-8000-000000000003'`)
    for (const [path, text] of [['/vendor', 'Accept'], ['/vendor/menu', 'Add an item']]) {
      await page.goto(path)
      await page.getByText(text).first().waitFor()
      await checkPage(page, path)
    }
    await server.sql(`update profiles set role = 'admin', outlet_id = null`)
    await page.goto('/admin')
    await page.getByText('Add an outlet').waitFor()
    await checkPage(page, '/admin')
  })
}
