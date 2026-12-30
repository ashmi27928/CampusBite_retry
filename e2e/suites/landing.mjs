import assert from 'node:assert/strict'

const SLICE = '5a000000-0000-4000-8000-000000000001'

export default async function ({ server, visitor, login, step, checkPage }) {
  const page = await visitor('new@srmap.edu.in')

  await step('visitors see what Nomu is, and the video plays without sound', async () => {
    await page.goto('/')
    await page.getByRole('heading', { level: 1, name: 'Skip the canteen queue' }).waitFor()
    await page.waitForFunction(() => { const v = document.querySelector('video'); return v.muted && !v.paused && v.currentTime > 0 })
    await page.getByRole('button', { name: 'Pause video and moving food' }).click()
    assert.equal(await page.evaluate(() => document.querySelector('video').paused), true)
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.float')).animationPlayState), 'paused')
    await page.getByRole('button', { name: 'Play video and moving food' }).waitFor()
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

  await step('the example order works by keyboard, starts again, and sends nothing', async () => {
    const sent = []
    const watch = (r) => r.method() !== 'GET' && sent.push(r.url())
    page.on('request', watch)
    await page.getByRole('radio', { name: 'Samosa' }).focus()
    await page.keyboard.press('ArrowDown')
    await page.getByText('Now pick a time.').waitFor()
    await page.getByRole('radio', { name: '12:45 pm' }).focus()
    await page.keyboard.press('ArrowRight')
    await page.getByText('1 Momos, ₹80').waitFor()
    await page.getByText('Example, no real order').waitFor()
    await page.getByText('Show the code, pay and eat.').waitFor()
    await checkPage(page, 'finished example order')
    await page.getByRole('button', { name: 'Start again' }).press('Enter')
    await page.getByText('Your example order appears here.').waitFor()
    assert.equal(await page.evaluate(() => document.activeElement.name), 'try-dish')
    page.off('request', watch)
    assert.deepEqual(sent, [])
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
