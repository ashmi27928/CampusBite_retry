import assert from 'node:assert/strict'

const SLICE = '5a000000-0000-4000-8000-000000000001'

export default async function ({ server, visitor, login, step, checkPage }) {
  const page = await visitor('new@srmap.edu.in')

  await step('visitors see what Nomu is, and the video plays without sound', async () => {
    await page.goto('/')
    await page.getByRole('heading', { level: 1, name: 'Skip the canteen queue' }).waitFor()
    await page.waitForFunction(() => { const v = document.querySelector('video'); return v.muted && !v.paused && v.currentTime > 0 })
    await page.getByRole('button', { name: 'Pause video and moving food' }).click()
    await page.getByRole('button', { name: 'Play video and moving food' }).waitFor()
    assert.equal(await page.evaluate(() => document.querySelector('video').paused), true)
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.float')).animationPlayState), 'paused')
  })

  await step('the food keeps floating after the video leaves the screen, until someone pauses it', async () => {
    const food = () => page.evaluate(() => [...document.querySelectorAll('.float')].map((e) => e.getBoundingClientRect().top))
    await page.goto('/')
    await page.waitForFunction(() => document.querySelector('video')?.paused === false)
    await page.evaluate(() => scrollTo({ top: innerHeight + 1, behavior: 'instant' }))
    // Browsers pause a background video that nobody can see
    await page.waitForFunction(() => document.querySelector('video').paused)
    // Several looks, because each piece slows to a stop where it turns around
    const looks = []
    for (let i = 0; i < 5; i++) {
      looks.push(await food())
      await page.waitForTimeout(300)
    }
    const moved = looks[0].map((_, i) => Math.max(...looks.map((l) => l[i])) - Math.min(...looks.map((l) => l[i])))
    assert.ok(moved.length > 3 && moved.every((px) => px > 0.5), `food stands still: moved ${moved}`)
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
    await page.getByRole('button', { name: 'Pause video and moving food' }).click()
    await page.getByRole('button', { name: 'Play video and moving food' }).waitFor()
    const paused = await food()
    await page.waitForTimeout(500)
    assert.deepEqual(await food(), paused)
  })

  await step('the food and 1:00 sections fit on one screen', async () => {
    for (const [width, height] of [[1280, 630], [1440, 900], [390, 760]]) {
      await page.setViewportSize({ width, height })
      for (const name of ['What’s for lunch today?', 'Lunch at 1:00']) {
        const tall = await page.locator('section').filter({ has: page.getByRole('heading', { name }) }).evaluate((e) => e.offsetHeight)
        const space = height - await page.locator('header').evaluate((e) => e.offsetHeight)
        assert.ok(tall <= space, `${name} is ${tall}px and only ${space}px fits at ${width}x${height}`)
      }
    }
  })

  await step('the outlets section waits until there are two outlets', async () => {
    const heading = page.getByRole('heading', { name: 'Outlets on campus' })
    await heading.waitFor()
    await page.route('**/rest/v1/outlets?*', async (route) => {
      const response = await route.fetch()
      await route.fulfill({ response, json: (await response.json()).slice(0, 1) })
    })
    const loaded = page.waitForResponse('**/rest/v1/outlets?*')
    await page.goto('/')
    await loaded
    await page.waitForTimeout(300)
    assert.equal(await heading.count(), 0)
    await page.unroute('**/rest/v1/outlets?*')
  })

  await step('no sideways scroll or accessibility problems from 320 to 1440px', async () => {
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 })
      await checkPage(page, `landing at ${width}px`)
    }
    await page.setViewportSize({ width: 390, height: 844 })
  })

  await step('less motion or less data gets the still picture and no video download', async () => {
    const calm = await visitor(null, { reducedMotion: 'reduce' })
    const saver = await visitor(null)
    await saver.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }))
    for (const p of [calm, saver]) {
      const videos = []
      p.on('request', (r) => r.url().endsWith('.mp4') && videos.push(r.url()))
      await p.goto('/')
      await p.getByRole('button', { name: 'Play video and moving food' }).waitFor()
      await p.waitForTimeout(500)
      assert.deepEqual(videos, [])
    }
    assert.equal(await calm.evaluate(() => document.getAnimations().length), 0)
  })

  await step('outlets, menus and the cart need a login, and a shared link returns to its menu', async () => {
    for (const path of ['/outlets', '/cart']) {
      await page.goto(path)
      await page.waitForURL('**/login')
    }
    await page.goto(`/outlets/${SLICE}`)
    await page.waitForURL('**/login')
    await page.click('text=Continue with Google')
    await page.waitForURL(`**/outlets/${SLICE}`)
    await page.getByRole('heading', { name: 'Slice of Life' }).waitFor()
  })

  await step('logged-in people skip the landing page, and sign out returns to it', async () => {
    await page.goto('/')
    await page.waitForURL('**/outlets')
    await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' }).waitFor()
    await page.getByRole('button', { name: 'Sign out' }).click()
    await page.waitForURL('**/login')
    await page.goto('/')
    await page.getByRole('heading', { level: 1, name: 'Skip the canteen queue' }).waitFor()
  })

  await step('links inside the site lead to a page', async () => {
    const inside = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href]')].map((a) => a.href).filter((h) => h.startsWith(location.origin)))])
    for (const href of inside) {
      await page.goto(href)
      await page.locator('h1').first().waitFor()
      assert.equal(await page.getByText('Page not found').count(), 0, href)
    }
  })
}
