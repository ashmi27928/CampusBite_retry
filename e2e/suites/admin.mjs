import assert from 'node:assert/strict'

// People, help messages, history and crash reports
export default async function ({ server, visitor, login, step, checkPage: check, out, problems }) {
  const checkPage = async (p, label) => { await check(p, label); if (process.env.SHOTS) await p.screenshot({ path: `${out}/a-${label.replaceAll(' ', '-')}.png`, fullPage: true }) }
  const [asha, boss] = await Promise.all([visitor('asha@srmap.edu.in'), visitor('boss@srmap.edu.in')])
  await Promise.all([asha, boss].map((page) => login(page)))
  await server.sql(`update profiles set role = 'admin' where email = 'boss@srmap.edu.in'`)
  await server.sql(`update profiles set full_name = 'Asha Rao' where email = 'asha@srmap.edu.in'`)
  boss.on('dialog', (d) => d.accept())
  const tab = (name) => boss.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name }).click()

  await step('a late help message is marked, answered and read by the student', async () => {
    await asha.goto('/help')
    await asha.getByLabel('What is it about?').selectOption('food')
    await asha.getByLabel('What happened?').fill('My dosa was cold')
    await asha.getByRole('button', { name: 'Send message' }).click()
    await asha.getByText('Message sent').waitFor()
    await server.sql(`update help_requests set created_at = now() - interval '3 days'`)
    await boss.goto('/admin')
    await tab('Help')
    await boss.getByText('Waiting over 48 hours').waitFor()
    await boss.getByLabel('Your answer').fill('Sorry. We told the outlet.')
    await checkPage(boss, 'admin help')
    await boss.getByRole('button', { name: 'Answer and mark solved' }).click()
    await boss.getByText('Nothing to answer').waitFor()
    await asha.reload()
    await asha.getByText('Sorry. We told the outlet.').waitFor()
  })

  await step('an admin forgives and blocks a student, and it stops their orders', async () => {
    await server.sql(`insert into orders (order_number, student_id, outlet_id, order_status, scheduled_pickup_at, total_amount)
      select 'NM-MISS000' || n, p.id, o.id, 'UNCOLLECTED', now() - interval '1 day', 9900
      from profiles p, (select id from outlets limit 1) o, generate_series(1, 3) n where p.email = 'asha@srmap.edu.in'`)
    await tab('Users')
    await boss.getByLabel('Search by name').fill('asha')
    await boss.getByText('3 uncollected orders').waitFor()
    await checkPage(boss, 'admin users')
    await boss.getByRole('button', { name: 'Forgive uncollected orders of Asha Rao' }).click()
    await boss.getByText('3 uncollected orders').waitFor({ state: 'detached' })
    await boss.getByRole('button', { name: 'Block Asha Rao' }).click()
    await boss.getByText('Blocked from ordering').waitFor()
    assert.equal((await server.sql(`select is_active from profiles where email = 'asha@srmap.edu.in'`)).rows[0].is_active, false)
    await boss.getByRole('button', { name: 'Unblock Asha Rao' }).click()
    await boss.getByText('Blocked from ordering').waitFor({ state: 'detached' })
  })

  await step('a licence number shows on the outlet page', async () => {
    await tab('Outlets')
    const card = boss.locator('li').filter({ has: boss.getByRole('heading', { name: 'US Pizza' }) }).last()
    await card.getByLabel('Opens').fill('09:00')
    await card.getByLabel('Closes').fill('21:00')
    await card.getByLabel('FSSAI licence').fill('12345678901234')
    await card.getByRole('button', { name: 'Save changes' }).click()
    await boss.getByText('Saved').waitFor()
    await asha.goto('/outlets/5a000000-0000-4000-8000-000000000003')
    await asha.getByText('FSSAI licence 12345678901234').waitFor()
  })

  await step('history says what changed and who did it', async () => {
    await tab('History')
    await boss.getByText('FSSAI licence: nothing to 12345678901234').waitFor()
    await boss.getByText('Uncollected orders: 3 to 0').waitFor()
    assert.ok(await boss.getByText('by boss@srmap.edu.in').count() >= 4)
    await checkPage(boss, 'admin history')
  })

  await step('a crash is reported without saying who', async () => {
    // A broken answer from the server makes the page crash
    await asha.route('**/rest/v1/orders?**', (route) => route.fulfill({ json: [{ order_items: null, order_status: 'READY' }] }))
    await asha.goto('/student/orders')
    await asha.getByRole('heading', { name: 'Something went wrong' }).waitFor()
    // The one crash this test causes. Any other still fails the run
    problems.splice(0, problems.length, ...problems.filter((p) => !p.includes("Cannot read properties of null (reading 'map')")))
    await tab('Problems')
    await boss.getByText('/student/orders').waitFor()
    assert.equal(await boss.locator('main').getByText('asha').count(), 0)
    await checkPage(boss, 'admin problems')
  })

  await step('every admin page fits small phones and laptops', async () => {
    for (const page of ['', '/users', '/help', '/results', '/history', '/problems']) {
      for (const width of [320, 1280]) {
        await boss.setViewportSize({ width, height: 630 })
        await boss.goto(`/admin${page}`)
        await boss.getByRole('heading', { level: 1 }).waitFor()
        await checkPage(boss, `admin${page.replace('/', ' ')} at ${width}`)
      }
    }
  })
}
