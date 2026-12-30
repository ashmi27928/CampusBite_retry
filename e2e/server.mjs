// The built site and a stand-in for Supabase on one address: real Postgres rules, real PostgREST, pretend Google.
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'
import { spawn } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'

export const PLACEHOLDER = 'http://nomu-api.invalid'
const SECRET = 'local-test-secret-local-test-secret-1234'
const types = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.html': 'text/html', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.mp4': 'video/mp4', '.json': 'application/json', '.webmanifest': 'application/manifest+json' }
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')

export async function startServer({ repo, dist, port }) {
  const db = new PGlite({ extensions: { pgcrypto } })
  await db.exec(`
    create role anon; create role authenticated; create schema auth;
    create table auth.users (id uuid primary key, email text unique, raw_user_meta_data jsonb, raw_app_meta_data jsonb default '{"provider": "google"}');
    create function auth.uid() returns uuid language sql stable as
      $$ select (nullif(current_setting('request.jwt.claims', true), '')::json ->> 'sub')::uuid $$;
    grant usage on schema auth to anon, authenticated; create publication supabase_realtime;`)
  const migrations = path.join(repo, 'supabase/migrations')
  for (const file of fs.readdirSync(migrations).sort()) await db.exec(fs.readFileSync(path.join(migrations, file), 'utf8'))
  await db.exec(fs.readFileSync(path.join(repo, 'supabase/campus_menus.sql'), 'utf8'))
  const socket = new PGLiteSocketServer({ db, port: port + 1, host: '127.0.0.1', maxConnections: 5 })
  await socket.start()

  const rest = spawn(process.env.POSTGREST ?? path.join(import.meta.dirname, 'out/postgrest'), [], {
    stdio: ['ignore', 'ignore', 'pipe'],
    env: {
      PGRST_DB_URI: `postgres://postgres:postgres@127.0.0.1:${port + 1}/postgres?sslmode=disable`, PGRST_DB_SCHEMAS: 'public', PGRST_DB_ANON_ROLE: 'anon',
      PGRST_JWT_SECRET: SECRET, PGRST_DB_POOL: '1', PGRST_DB_CHANNEL_ENABLED: 'false', PGRST_DB_PREPARED_STATEMENTS: 'false',
      PGRST_SERVER_PORT: String(port + 2), PGRST_SERVER_HOST: '127.0.0.1',
    },
  })
  let log = ''
  rest.stderr.on('data', (d) => { log = (log + d).slice(-2000) })
  const failed = new Promise((_, reject) => rest.once('error', (e) => reject(new Error(`PostgREST did not start: ${e.message}. Run e2e/get-postgrest.sh first.`))))

  // One database connection: requests and the tests' own SQL take turns, or they would land in each other's transaction
  let queue = Promise.resolve()
  const inTurn = (run) => { const result = queue.then(run); queue = result.catch(() => {}); return result }
  const sql = (text, params) => inTurn(() => (params ? db.query(text, params) : db.exec(text).then((all) => all.at(-1))))

  const userOf = ({ id, email }) => ({ id, email, aud: 'authenticated', role: 'authenticated', app_metadata: { provider: 'google' }, user_metadata: {}, created_at: new Date().toISOString() })
  async function token(email) {
    let user = (await sql('select id, email from auth.users where email = $1', [email])).rows[0]
    if (!user) {
      user = { id: crypto.randomUUID(), email }
      await sql('insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)', [user.id, email, { full_name: 'Test' }])
    }
    const head = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, role: 'authenticated', email, exp: Math.floor(Date.now() / 1000) + 3600 })}`
    return `${head}.${crypto.createHmac('sha256', SECRET).update(head).digest('base64url')}`
  }

  // The site is served with the headers it will have online, so a broken security policy fails the tests
  const headers = {}
  for (const line of fs.readFileSync(path.join(repo, 'public/_headers'), 'utf8').split('\n')) {
    if (line.startsWith('/') && line !== '/*') break
    const [, name, value] = line.match(/^\s+([\w-]+): (.*)$/) ?? []
    if (name) headers[name] = value
  }
  const photos = new Map() // the storage folder. Its access rules are tested in supabase/orders.test.ts
  const refused = [] // requests the database refused, for tests to read
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://127.0.0.1:${port}`)
    const json = (code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)) }
    try {
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      const raw = Buffer.concat(chunks)
      const body = raw.toString()
      if (url.pathname === '/auth/v1/authorize') {
        const email = decodeURIComponent(/who=([^;]+)/.exec(req.headers.cookie ?? '')?.[1] ?? '')
        const back = url.searchParams.get('redirect_to')
        const to = await token(email).then((t) => `${back}#access_token=${t}&refresh_token=r&expires_in=3600&token_type=bearer`, () => `${back}?error=server_error`)
        res.writeHead(302, { location: to })
        return res.end()
      }
      if (url.pathname === '/auth/v1/user') {
        const claims = JSON.parse(Buffer.from(req.headers.authorization.split('.')[1], 'base64url'))
        return json(200, userOf({ id: claims.sub, email: claims.email }))
      }
      if (url.pathname.startsWith('/auth/v1')) return json(200, {})
      if (url.pathname.startsWith('/storage/v1/object')) {
        const name = url.pathname.replace(/^\/storage\/v1\/object(\/public)?\/photos\/?/, '')
        if (req.method === 'DELETE') { JSON.parse(body).prefixes.forEach((p) => photos.delete(p)); return json(200, []) }
        if (req.method === 'POST') {
          // The app sends a form with the file in it
          const start = raw.indexOf(Buffer.from([0xff, 0xd8])), end = raw.lastIndexOf(Buffer.from([0xff, 0xd9]))
          photos.set(name, raw.subarray(start, end + 2))
          return json(200, { Key: `photos/${name}`, Id: name })
        }
        if (!photos.has(name)) return json(404, {})
        res.writeHead(200, { 'content-type': 'image/jpeg' })
        return res.end(photos.get(name))
      }
      if (url.pathname.startsWith('/rest/v1')) {
        const { host, connection, 'content-length': _, 'accept-encoding': __, ...pass } = req.headers
        if ((pass.authorization ?? '').split('.').length !== 3) delete pass.authorization
        const [reply, text] = await inTurn(async () => {
          const r = await fetch(`http://127.0.0.1:${port + 2}${req.url.slice(8)}`, { method: req.method, headers: pass, body: body || undefined })
          return [r, await r.text()]
        })
        if (reply.status >= 400) refused.push(`${req.method} ${url.pathname} ${reply.status} ${text}`)
        res.writeHead(reply.status, { 'content-type': reply.headers.get('content-type') ?? 'application/json' })
        return res.end(reply.status === 204 ? undefined : text)
      }
      let file = path.join(dist, path.normalize(url.pathname))
      if (fs.existsSync(`${file}.html`)) file += '.html'
      if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html')
      if (!fs.existsSync(file)) file = path.join(dist, 'index.html')
      let data = fs.readFileSync(file)
      if (file.endsWith('.js')) data = data.toString().replaceAll(PLACEHOLDER, `http://127.0.0.1:${port}`)
      const type = { 'content-type': types[path.extname(file)] ?? 'application/octet-stream', 'accept-ranges': 'bytes' }
      const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? '')
      if (range) {
        const end = range[2] ? Number(range[2]) : data.length - 1
        res.writeHead(206, { ...headers, ...type, 'content-range': `bytes ${range[1]}-${end}/${data.length}` })
        return res.end(data.subarray(Number(range[1]), end + 1))
      }
      res.writeHead(200, { ...headers, ...type })
      res.end(data)
    } catch (e) {
      json(502, { message: String(e) })
    }
  })
  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve))
  const ready = (async () => {
    for (let i = 0; i < 100; i++) {
      if (await fetch(`http://127.0.0.1:${port}/rest/v1/outlets?limit=1`).then((r) => r.ok, () => false)) return
      await new Promise((r) => setTimeout(r, 200))
    }
    throw new Error(`The test backend did not start in 20 seconds:\n${log}`)
  })()
  await Promise.race([ready, failed])
  return {
    sql, refused, photos, url: `http://127.0.0.1:${port}`,
    stop: async () => { rest.kill(); server.closeAllConnections(); server.close(); await socket.stop(); await db.close() },
  }
}
