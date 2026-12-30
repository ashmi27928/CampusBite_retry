import assert from 'node:assert/strict'

// Every docs page opens under the site's own security policy, and nothing links to a missing page or picture
export default async function ({ server, visitor, step, checkPage }) {
  const page = await visitor(null)
  const missing = []
  page.on('response', (r) => r.status() >= 400 && missing.push(r.url()))
  const seen = new Set()

  await step('every page opens, from the footer and from each other', async () => {
    await page.goto('/')
    await page.locator('footer').waitFor()
    const links = () => page.evaluate(() => [...document.querySelectorAll('a[href]')].filter((a) => a.origin === location.origin && a.pathname.startsWith('/docs') && !a.pathname.endsWith('.txt')).map((a) => a.pathname + a.hash))
    const queue = await links()
    assert.ok(queue.length > 10)
    while (queue.length) {
      const [path, hash] = queue.pop().split('#')
      if (!seen.has(path)) {
        seen.add(path)
        await page.goto(path)
        await page.locator('.VPContent h1').first().waitFor()
        assert.equal(await page.getByText('PAGE NOT FOUND').count(), 0, path)
        await checkPage(page, path)
        await page.evaluate(() => document.querySelectorAll('img').forEach((img) => (img.loading = 'eager')))
        await page.waitForFunction(() => [...document.images].every((img) => img.complete))
        assert.deepEqual(await page.evaluate(() => [...document.images].filter((img) => !img.naturalWidth).map((img) => img.src)), [], path)
        queue.push(...await links())
      }
      if (hash) {
        if (new URL(page.url()).pathname !== path) await page.goto(path)
        assert.equal(await page.evaluate((id) => !!document.getElementById(decodeURIComponent(id)), hash), true, `${path}#${hash}`)
      }
    }
    assert.deepEqual(missing, [])
  })
  assert.ok(seen.size >= 24, `only ${seen.size} pages found`)

  await step('the logo leads back to the app', async () => {
    await page.goto('/docs/student-guide')
    await page.locator('.VPNavBarTitle a').click()
    await page.getByRole('heading', { name: 'Skip the canteen queue' }).waitFor()
  })

  await step('a page can be copied as Markdown, and links to its source', async () => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.goto('/docs/student-guide')
    await page.getByRole('button', { name: 'Copy as Markdown' }).click()
    await page.getByText('Copied').waitFor()
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /^# Student guide/)
    assert.match(await page.getByRole('link', { name: 'Edit this page' }).last().getAttribute('href'), /\/edit\/main\/docs\/student-guide\.md$/)
  })

  await step('search works', async () => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/docs/')
    await page.getByRole('button', { name: /Search/ }).first().click()
    await page.getByRole('searchbox').or(page.locator('#localsearch-input')).first().fill('refund')
    await page.locator('.VPLocalSearchBox .result').first().waitFor()
  })
}
