import assert from 'node:assert/strict'

// One order from the admin adding an outlet to the student collecting the food
export default async function ({ server, visitor, login, step }) {
  const [student, vendor, admin, outsider] = await Promise.all([
    visitor('student@srmap.edu.in'), visitor('vendor@gmail.com'), visitor('admin@srmap.edu.in'), visitor('someone@gmail.com'),
  ])
  for (const p of [student, vendor, admin]) p.on('dialog', (d) => (d.type() === 'prompt' ? d.accept('75') : d.accept()))

  await step('an account from outside the college is refused', async () => {
    await outsider.goto('/login')
    await outsider.click('text=Continue with Google')
    await outsider.getByRole('alert').getByText('Use your @srmap.edu.in account').waitFor()
  })

  await step('an admin adds an outlet and invites its vendor', async () => {
    await login(admin)
    await server.sql(`update profiles set role = 'admin' where email = 'admin@srmap.edu.in'`)
    await admin.goto('/admin')
    await admin.getByText('Add an outlet').click()
    await admin.fill('[name=name]', 'Juice Bar')
    await admin.getByLabel('Opens').first().fill('09:00')
    await admin.getByLabel('Closes').first().fill('21:00')
    await admin.getByRole('button', { name: 'Add outlet' }).click()
    await admin.getByRole('heading', { name: 'Juice Bar' }).waitFor()
    const juiceBar = admin.locator('li, article').filter({ has: admin.getByRole('heading', { name: 'Juice Bar' }) }).last()
    await juiceBar.getByLabel('Google email').fill('vendor@gmail.com')
    await juiceBar.getByRole('button', { name: 'Make vendor' }).click()
    await admin.getByText('vendor@gmail.com').first().waitFor()
  })

  await step('the vendor logs in and adds an item', async () => {
    await login(vendor)
    await vendor.goto('/vendor/menu') // the form is already open while the menu is empty
    await vendor.fill('[name=name]', 'Mango Juice')
    await vendor.fill('[name=category]', 'Juices')
    await vendor.fill('[name=price]', '60')
    await vendor.selectOption('[name=diet]', 'veg')
    await vendor.getByRole('button', { name: 'Add item' }).click()
    await vendor.getByText('Mango Juice').first().waitFor()
  })

  let order
  await step('a student logs in, fills the cart and places the order', async () => {
    await login(student)
    await student.getByRole('link', { name: /Juice Bar/ }).first().click()
    await student.getByRole('button', { name: 'Add Mango Juice' }).click()
    await student.goto('/cart')
    await student.getByText('Choose pickup time').click()
    await student.getByText('Tomorrow', { exact: true }).click()
    await student.locator('label', { hasText: '9:45' }).first().click()
    await student.getByRole('button', { name: 'Place order' }).click()
    await student.waitForURL('**/student/orders/*')
    await student.getByText('₹60').first().waitFor()
    order = new URL(student.url()).pathname.split('/').pop()
  })

  await step('the student cannot open vendor or admin pages', async () => {
    await student.goto('/admin')
    await student.waitForURL((u) => u.pathname !== '/admin')
    await student.goto('/vendor')
    await student.waitForURL((u) => u.pathname !== '/vendor')
  })

  await step('the vendor accepts, prepares and finishes it', async () => {
    await vendor.goto('/vendor')
    for (const name of ['Accept', 'Start preparing', 'Mark ready']) await vendor.getByRole('button', { name }).first().click()
    await vendor.getByRole('button', { name: 'Mark collected' }).waitFor()
  })

  await step('the student sees the QR code, and the vendor hands it over', async () => {
    await student.goto(`/student/orders/${order}`)
    await student.getByRole('heading', { name: 'Ready to collect' }).waitFor()
    await vendor.goto(`/vendor/orders/${order}`)
    await vendor.getByRole('button', { name: 'Mark collected' }).click()
    await vendor.getByText('Collected').first().waitFor()
    await student.reload()
    await student.getByText('Collected').first().waitFor()
  })

  await step('Order again fills the cart', async () => {
    await student.getByText('Order again').click()
    await student.waitForURL('**/cart')
    await student.getByText('Mango Juice').first().waitFor()
  })
  assert.deepEqual(server.refused.filter((r) => !/PGRST116/.test(r)), [])
}
