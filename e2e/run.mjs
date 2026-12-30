// npm run e2e               every suite, three at a time
// npm run e2e -- journey    only that suite
// Uses Chrome. Set BROWSER to the path of another Chromium browser to use that instead.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'
import { PLACEHOLDER, startServer } from './server.mjs'

const here = import.meta.dirname
const repo = path.dirname(here)
const out = path.join(here, 'out')
const dist = path.join(out, 'dist')
fs.mkdirSync(out, { recursive: true })
const built = spawnSync('npx', ['vite', 'build', '--outDir', dist, '--emptyOutDir'], {
  cwd: repo, encoding: 'utf8', env: { ...process.env, VITE_SUPABASE_URL: PLACEHOLDER, VITE_SUPABASE_ANON_KEY: 'local-test-key-local-test-key', VITE_PUSH_PUBLIC_KEY: 'local-test-key' },
})
if (built.status) throw new Error(built.stdout + built.stderr)
const docs = spawnSync('npx', ['vitepress', 'build', '--outDir', path.join(dist, 'docs')], { cwd: path.join(repo, 'docs'), encoding: 'utf8' })
if (docs.status) throw new Error(docs.stdout + docs.stderr)
const names = process.argv.slice(2)
const suites = fs.readdirSync(path.join(here, 'suites')).map((f) => f.replace('.mjs', '')).filter((n) => !names.length || names.includes(n))
const axeSource = fs.readFileSync(path.join(repo, 'node_modules/axe-core/axe.min.js'), 'utf8')
const browser = await chromium.launch({ executablePath: process.env.BROWSER, channel: process.env.BROWSER ? undefined : 'chrome' })

const run = async (name, i) => {
  const lines = []
  const problems = []
  let server, last
  /** A new visitor. `who` is the Google account they will choose. */
  const visitor = async (who, options = {}) => {
    const context = await browser.newContext({ baseURL: server.url, viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Kolkata', ...options })
    context.suite = name
    if (who) await context.addCookies([{ name: 'who', value: encodeURIComponent(who), url: server.url }])
    const page = await context.newPage()
    page.setDefaultTimeout(10_000)
    page.on('pageerror', (e) => problems.push(`${who}: ${e.message}`))
    // Live updates have no stand-in here, and refused requests are checked by the suites
    page.on('console', (m) => m.type() === 'error' && !/WebSocket|status of 4/.test(m.text()) && problems.push(`${who}: ${m.text()}`))
    for (const f of ['goto', 'click', 'fill']) { const run = page[f].bind(page); page[f] = (...a) => { last = page; return run(...a) } }
    return page
  }
  const login = async (page, landsOn = '**/outlets') => {
    await page.goto('/login')
    await page.click('text=Continue with Google')
    await page.waitForURL(landsOn)
  }
  const step = async (label, run) => { await run(); lines.push(`  ok ${label}`) }
  /** Accessibility rules, and nothing wider than the screen. */
  const checkPage = async (page, label) => {
    await page.evaluate(axeSource)
    // Colours are wrong halfway through a fade
    await page.evaluate(() => Promise.race([Promise.allSettled(document.getAnimations().filter((a) => a.timeline === document.timeline).map((a) => a.finished)), new Promise((r) => setTimeout(r, 1500))]).then(() => {}))
    const { bad, wide } = await page.evaluate(async () => ({
      bad: (await axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target + ' ' + n.failureSummary).slice(0, 3).join(' | ')}`),
      wide: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }))
    if (bad.length || wide > 0) throw new Error(`${label}: ${wide > 0 ? `${wide}px too wide. ` : ''}${bad.join('\n')}`)
  }
  try {
    server = await startServer({ repo, dist, port: 15600 + i * 10 /* below the range Linux gives out at random */ })
    const { default: suite } = await import(`./suites/${name}.mjs`)
    await suite({ server, visitor, login, step, checkPage, out, problems })
    if (problems.length) throw new Error(`Errors in the browser:\n${[...new Set(problems)].join('\n')}`)
    return { ok: true, text: [`${name}: passed`, ...lines].join('\n') }
  } catch (e) {
    await last?.screenshot({ path: path.join(out, `${name}-failed.png`) }).catch(() => {})
    return { ok: false, text: [`${name}: FAILED`, ...lines, `  ${e.stack}`, ...problems].join('\n') }
  } finally {
    await Promise.all(browser.contexts().filter((c) => c.suite === name).map((c) => c.close()))
    await server?.stop()
  }
}
// More at once can fill a laptop's memory
const results = []
const waiting = suites.entries()
await Promise.all([1, 2, 3].map(async () => { for (const [i, name] of waiting) results[i] = await run(name, i) }))
await browser.close()
console.log(results.map((r) => r.text).join('\n'))
process.exit(results.every((r) => r.ok) ? 0 : 1)
