// @vitest-environment node
import { beforeAll, expect, test } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'

// Runs the real migrations against in-process Postgres, with Supabase's auth schema stubbed.
const sources = import.meta.glob('./migrations/*.sql', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const campusMenus = Object.values(import.meta.glob('./campus_menus.sql', { query: '?raw', import: 'default', eager: true }))[0] as string
const migrations = Object.keys(sources).sort().map((k) => sources[k])

const OUTLET = '00000000-0000-4000-8000-000000000001'
const OTHER_OUTLET = '00000000-0000-4000-8000-000000000002'
const DOSA = '00000000-0000-4000-8000-000000000021'
const BURGER = '00000000-0000-4000-8000-000000000024'
const [ALICE, BOB, VENDOR, RIVAL, ADMIN, CAROL, INVITED] = [1, 2, 3, 4, 5, 6, 7].map((n) => `10000000-0000-4000-8000-00000000000${n}`)

let db: PGlite
let slot: string

async function as(user: string | null, sql: string, params: unknown[] = []) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('test.uid', $1, true)`, [user ?? ''])
    await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`)
    return (await tx.query<any>(sql, params)).rows
  })
}
const place = async (user: string | null, items: object[], total: number, at = slot, outlet = OUTLET, request: string | null = crypto.randomUUID()) =>
  (await as(user, 'select place_order($1, $2, $3, $4, $5) as id', [outlet, at, JSON.stringify(items), total, request]))[0].id as string
const setStatus = (user: string, id: string, status: string) =>
  as(user, 'select update_order_status($1, $2)', [id, status])
const reserved = async () =>
  (await db.query<any>('select reserved_orders as n from pickup_slots where outlet_id = $1 and slot_start = $2', [OUTLET, slot])).rows[0].n
const dosa = [{ menu_item_id: DOSA, quantity: 1 }]

beforeAll(async () => {
  db = new PGlite({ extensions: { pgcrypto } })
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb,
      raw_app_meta_data jsonb default '{"provider": "google"}');
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
    create publication supabase_realtime;
    create schema net; create table net.sent (url text, body jsonb, headers jsonb);
    create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds integer default 5000)
      returns bigint language sql as $$ insert into net.sent values (url, body, headers); select 1::bigint $$;
    create schema storage; grant usage on schema storage to authenticated;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (bucket_id text, name text); alter table storage.objects enable row level security;
    grant all on storage.objects to authenticated;
    create schema vault; create table vault.decrypted_secrets (name text, decrypted_secret text);
    insert into vault.decrypted_secrets values ('notify_url', 'https://notify.test'), ('notify_secret', 'password');
  `)
  for (const m of migrations) await db.exec(m)
  for (const m of migrations) await db.exec(m) // re-running must be safe
  for (const [i, id] of [ALICE, BOB, VENDOR, RIVAL, ADMIN, CAROL].entries()) {
    await db.query('insert into auth.users values ($1, $2, $3)', [id, `u${i}@srmap.edu.in`, { full_name: `U${i}`, role: 'admin' }])
  }
  await db.query(`update profiles set role = 'vendor', outlet_id = $2 where id = $1`, [VENDOR, OUTLET])
  await db.query(`update profiles set role = 'vendor', outlet_id = $2 where id = $1`, [RIVAL, OTHER_OUTLET])
  await db.query(`update profiles set role = 'admin' where id = $1`, [ADMIN])
  await db.query('update outlets set max_orders_per_slot = 2 where id = $1', [OUTLET])
  // Tomorrow, so the result does not depend on the time of day the tests run.
  const rows = await as(null, `select * from available_slots($1, (now() at time zone 'Asia/Kolkata')::date + 1)`, [OUTLET])
  expect(rows).toHaveLength(48) // 08:00-20:00 in 15 minute slots
  slot = rows[0].slot_start.toISOString()
}, 60_000)

test('sign-up creates a student profile and ignores a role in the metadata', async () => {
  expect(await as(ALICE, 'select id, role, full_name from profiles')).toEqual([{ id: ALICE, role: 'student', full_name: 'U0' }])
})

test('an outlet open past midnight has slots on both sides of it', async () => {
  const rows = await as(null, `select to_char(slot_start at time zone 'Asia/Kolkata', 'HH24:MI') as t
    from available_slots($1, (now() at time zone 'Asia/Kolkata')::date + 1)`, [OTHER_OUTLET])
  const times = rows.map((r) => r.t)
  expect(await as(null, `select 1 from available_slots($1, '-infinity')`, [OTHER_OUTLET])).toEqual([])
  expect([times[0], times[7], times[8], times.at(-1)]).toEqual(['00:00', '01:45', '18:00', '23:45'])
})

test('bad orders are refused', async () => {
  await expect(place(null, dosa, 6000)).rejects.toThrow(/permission denied/)
  await expect(place(ALICE, [], 0)).rejects.toThrow(/empty/)
  await expect(place(ALICE, dosa, 1)).rejects.toThrow(/Prices have changed/)
  await expect(place(ALICE, [{ menu_item_id: DOSA, quantity: -1 }], -6000)).rejects.toThrow(/Quantity/)
  await expect(place(ALICE, [{ menu_item_id: BURGER, quantity: 1 }], 8000)).rejects.toThrow(/no longer on the menu/)
  await expect(place(ALICE, [...dosa, ...dosa], 12000)).rejects.toThrow(/duplicate key/)
  await expect(place(ALICE, dosa, 6000, '2020-01-01T05:00:00Z')).rejects.toThrow(/slot is no longer/)
})

test('slot capacity holds, and cancelling frees a place', async () => {
  const a = await place(ALICE, [{ menu_item_id: DOSA, quantity: 2 }], 12000)
  const b = await place(BOB, dosa, 6000)
  await expect(place(BOB, dosa, 6000)).rejects.toThrow(/slot is no longer/)
  await expect(setStatus(BOB, a, 'CANCELLED')).rejects.toThrow(/not found/)
  await setStatus(ALICE, a, 'CANCELLED')
  await expect(setStatus(ALICE, a, 'CANCELLED')).rejects.toThrow(/cannot go/)
  expect(await reserved()).toBe(1)
  await setStatus(VENDOR, b, 'REJECTED')
  expect(await reserved()).toBe(0)
})

test('only the outlet vendor moves an order along, in order, and collection marks it paid', async () => {
  const id = await place(ALICE, dosa, 6000)
  await expect(setStatus(ALICE, id, 'ACCEPTED')).rejects.toThrow(/cannot go/)
  await expect(setStatus(RIVAL, id, 'ACCEPTED')).rejects.toThrow(/not found/)
  await expect(setStatus(VENDOR, id, 'READY')).rejects.toThrow(/cannot go/)
  for (const s of ['ACCEPTED', 'PREPARING', 'READY', 'COLLECTED']) await setStatus(VENDOR, id, s)
  expect(await as(ALICE, 'select order_status, payment_status from orders where id = $1', [id]))
    .toEqual([{ order_status: 'COLLECTED', payment_status: 'PAID' }])
  expect(await as(BOB, 'select 1 from orders where id = $1', [id])).toEqual([])
  expect(await as(RIVAL, 'select 1 from orders where id = $1', [id])).toEqual([])
  expect(await as(VENDOR, 'select 1 from order_items where order_id = $1', [id])).toHaveLength(1)
})

test('writes are limited to the right role', async () => {
  await expect(as(ALICE, `update orders set total_amount = 0`)).rejects.toThrow(/permission denied/)
  expect(await as(ALICE, `update profiles set role = 'admin' returning id`)).toEqual([])
  expect(await as(RIVAL, 'update menu_items set price = 1 where id = $1 returning id', [DOSA])).toEqual([])
  expect(await as(VENDOR, 'update menu_items set price = 6000 where id = $1 returning id', [DOSA])).toHaveLength(1)
  await expect(as(VENDOR, `insert into outlets (name) values ('x')`)).rejects.toThrow(/row-level security/)
  expect(await as(ADMIN, `insert into outlets (name) values ('x') returning name`)).toHaveLength(1)
  expect(await as(ADMIN, `update profiles set role = 'vendor', outlet_id = $2 where id = $1 returning id`, [BOB, OUTLET])).toHaveLength(1)
})

test('outside emails need a vendor invite, which only admins can create', async () => {
  const signUp = (email: string) => db.query('insert into auth.users values ($1, $2, $3)', [INVITED, email, {}])
  const invite = `insert into vendor_invites (email, outlet_id) values ('cook@gmail.com', $1)`
  await expect(signUp('cook@gmail.com')).rejects.toThrow(/college account/)
  await expect(signUp('x@evil-srmap.edu.in.com')).rejects.toThrow(/college account/)
  await expect(as(ALICE, invite, [OUTLET])).rejects.toThrow(/row-level security/)
  await as(ADMIN, invite, [OUTLET])
  await signUp('Cook@gmail.com')
  expect(await as(INVITED, 'select role, outlet_id from profiles')).toEqual([{ role: 'vendor', outlet_id: OUTLET }])
  expect(await as(ADMIN, 'select 1 from vendor_invites')).toEqual([])
})

test('a student can have two upcoming orders; past ones do not count and unaccepted ones expire', async () => {
  await db.query('update outlets set max_orders_per_slot = 20 where id = $1', [OUTLET])
  const first = await place(CAROL, dosa, 6000)
  await place(CAROL, dosa, 6000)
  await expect(place(CAROL, dosa, 6000)).rejects.toThrow(/2 upcoming orders/)
  await db.query(`update orders set scheduled_pickup_at = now() - interval '1 minute' where id = $1`, [first])
  await place(CAROL, dosa, 6000)
  await db.exec('select expire_orders()')
  expect(await as(CAROL, 'select order_status as s, count(*)::int as n from orders group by 1 order by 1'))
    .toEqual([{ s: 'EXPIRED', n: 1 }, { s: 'PLACED', n: 2 }])
})

test('a vendor can reject an accepted order, which frees the slot, but not a ready one', async () => {
  await db.query('update orders set scheduled_pickup_at = now() where student_id = $1', [ALICE])
  const before = await reserved()
  const id = await place(ALICE, dosa, 6000)
  await setStatus(VENDOR, id, 'ACCEPTED')
  await setStatus(VENDOR, id, 'REJECTED')
  expect(await reserved()).toBe(before)
  const second = await place(ALICE, dosa, 6000)
  await setStatus(VENDOR, second, 'ACCEPTED')
  await setStatus(VENDOR, second, 'PREPARING')
  await expect(setStatus(ALICE, second, 'REJECTED')).rejects.toThrow(/cannot go/)
  await setStatus(VENDOR, second, 'READY')
  await expect(setStatus(VENDOR, second, 'REJECTED')).rejects.toThrow(/cannot go/)

  const status = async () => (await db.query<any>('select order_status as s from orders where id = $1', [second])).rows[0].s
  await db.query(`update orders set scheduled_pickup_at = now() - interval '11 hours' where id = $1`, [second])
  await db.exec('select expire_orders()')
  expect(await status()).toBe('READY')
  await db.query(`update orders set scheduled_pickup_at = now() - interval '13 hours' where id = $1`, [second])
  await db.exec('select expire_orders()')
  expect(await status()).toBe('EXPIRED')
})

test('pausing stops new orders at the vendor\'s own outlet only', async () => {
  const pause = (user: string, paused: boolean) => as(user, 'select set_outlet_paused($1)', [paused])
  const paused = async () => (await db.query('select id from outlets where is_paused')).rows
  await expect(pause(ALICE, true)).rejects.toThrow(/not a vendor/)
  await pause(VENDOR, true)
  expect(await paused()).toEqual([{ id: OUTLET }])
  await expect(place(ALICE, dosa, 6000)).rejects.toThrow(/slot is no longer/)
  await pause(VENDOR, false)
  await place(ALICE, dosa, 6000)
})

test('sending the same order twice creates one order', async () => {
  const [DAN, EVE] = [8, 9].map((n) => `10000000-0000-4000-8000-00000000000${n}`)
  for (const id of [DAN, EVE]) await db.query('insert into auth.users values ($1, $2, null)', [id, `${id.slice(-2)}@srmap.edu.in`])
  const later = new Date(Date.parse(slot) + 8 * 3_600_000).toISOString()
  const key = crypto.randomUUID()
  const send = (user: string, items = dosa, total = 6000) => place(user, items, total, later, OUTLET, key)

  const first = await send(DAN)
  // Even if the menu or cart changed in between, the student gets the order that was already placed
  expect(await send(DAN, dosa, 1)).toBe(first)
  expect(await as(DAN, 'select id from orders')).toEqual([{ id: first }])
  expect(await send(EVE)).not.toBe(first)
  await expect(place(DAN, dosa, 6000, later, OUTLET, null)).rejects.toThrow(/reload/)

  await setStatus(DAN, first, 'CANCELLED')
  expect(await send(DAN)).not.toBe(first)
})

test('menu rules hold for direct API calls, and sold-out items are named', async () => {
  const change = (sql: string) => as(VENDOR, `update menu_items set ${sql} where id = $1`, [DOSA])
  for (const bad of ['price = -1', 'price = 0', 'preparation_minutes = -5', `diet = 'vegan?'`]) await expect(change(bad)).rejects.toThrow(/check constraint/)
  await expect(as(ADMIN, 'update outlets set slot_interval_minutes = 0 where id = $1', [OUTLET])).rejects.toThrow(/check constraint/)

  await change('is_available = false')
  await expect(place(CAROL, dosa, 6000)).rejects.toThrow(/Sold out: Masala Dosa/)
  expect(await as(null, 'select is_available from menu_items where id = $1', [DOSA])).toEqual([{ is_available: false }])
  await change('is_available = true')

  expect(await as(RIVAL, 'delete from menu_items where id = $1 returning id', [DOSA])).toEqual([])
  expect(await as(VENDOR, 'delete from menu_items where id = $1 returning id', [DOSA])).toHaveLength(1)
  expect((await db.query('select 1 from order_items where item_name_snapshot = $1 and menu_item_id is null', ['Masala Dosa'])).rows.length).toBeGreaterThan(0)
})

test('only Google can create an account, even for an invited or college email', async () => {
  const signUp = (provider: string | null) =>
    db.query('insert into auth.users values ($1, $2, null, $3)', [crypto.randomUUID(), 'new@srmap.edu.in', { provider }])
  for (const provider of ['email', null]) await expect(signUp(provider)).rejects.toThrow(/Sign in with Google/)
  await signUp('google')
})

test('placing and cancelling over and over is stopped', async () => {
  const FAY = '10000000-0000-4000-8000-000000000010'
  await db.query('insert into auth.users values ($1, $2, null)', [FAY, 'fay@srmap.edu.in'])
  const later = new Date(Date.parse(slot) + 9 * 3_600_000).toISOString()
  const idli = [{ menu_item_id: '00000000-0000-4000-8000-000000000022', quantity: 1 }]
  for (let i = 0; i < 10; i++) await setStatus(FAY, await place(FAY, idli, 3000, later), 'CANCELLED')
  await expect(place(FAY, idli, 3000, later)).rejects.toThrow(/10 orders in the last hour/)
  expect(await as(FAY, 'select 1 from pickup_slots')).toEqual([])
})

test('the outlet list gets the first pickup time that is really free', async () => {
  const id = '00000000-0000-4000-8000-0000000000aa'
  const first = async () => (await as(null, 'select slot_start from first_slots() where outlet_id = $1', [id]))[0]?.slot_start?.getTime()
  // Every slot of the next 2 days, from the same function checkout uses
  const slots = async () => (await as(null, `select slot_start from generate_series(0, 1) d,
    available_slots($1, (now() at time zone 'Asia/Kolkata')::date + d) order by 1`, [id])).map((r) => r.slot_start.getTime())
  const set = (sql: string) => db.query(`update outlets set ${sql} where id = $1`, [id])

  await db.query(`insert into outlets (id, name, opening_time, closing_time) values ($1, 'All Day', '00:00', '00:00')`, [id])
  expect(await first()).toBeUndefined() // nothing on sale
  await db.query(`insert into menu_items (outlet_id, name, price, preparation_minutes) values ($1, 'Slow', 100, 60), ($1, 'Quick', 100, 20)`, [id])
  const possible = (await slots()).filter((t) => t >= Date.now() + 20 * 60_000)
  expect(await first()).toBe(possible[0])

  await db.query(`insert into pickup_slots (outlet_id, slot_start, slot_end, max_orders, reserved_orders)
    select id, $2::timestamptz, $2::timestamptz + interval '15 minutes', max_orders_per_slot, max_orders_per_slot from outlets where id = $1`,
    [id, new Date(possible[0]).toISOString()])
  expect(await first()).toBe(possible[1]) // the first one is full

  // Closed for today: opened and closed again just after midnight
  await set(`opening_time = '00:00', closing_time = '00:15'`)
  // Late at night that slot can be the one filled above, or too soon
  const [next] = (await slots()).filter((t) => t >= Date.now() + 20 * 60_000 && t !== possible[0])
  expect(await first()).toBe(next)

  await set('is_paused = true')
  expect(await first()).toBeUndefined()
})

test('campus menus load once, and nobody can order until the outlet resumes', async () => {
  for (let i = 0; i < 2; i++) await db.exec(campusMenus)
  const rows = await as(null, `select o.name, count(*)::int as items, min(m.price) as cheapest, bool_and(m.diet is not null) as marked
    from outlets o join menu_items m on m.outlet_id = o.id join menu_categories c on c.id = m.category_id
    where o.is_paused and o.id::text like '5a000000-%' group by 1 order by 1`)
  expect(rows).toEqual([
    { name: 'Nescafé', items: 127, cheapest: 500, marked: true },
    { name: 'Paradise Biryani', items: 30, cheapest: 9900, marked: true },
    { name: 'Slice of Life', items: 53, cheapest: 2500, marked: true },
    { name: 'US Pizza', items: 181, cheapest: 2000, marked: true },
  ])
  // Resumed without opening hours: still nothing to book
  await db.query(`update outlets set is_paused = false where id::text like '5a000000-%'`)
  expect(await as(null, `select * from first_slots() where outlet_id::text like '5a000000-%'`)).toEqual([])
})

test('only the student who collected an order can say if it was on time, once', async () => {
  const GITA = '10000000-0000-4000-8000-000000000011'
  await db.query('insert into auth.users values ($1, $2, null)', [GITA, 'gita@srmap.edu.in'])
  const id = await place(GITA, [{ menu_item_id: '00000000-0000-4000-8000-000000000022', quantity: 1 }], 3000, new Date(Date.parse(slot) + 8 * 3_600_000).toISOString())
  const answer = (user: string | null, onTime: boolean | null, comment: string | null = null) =>
    as(user, 'select answer_on_time($1, $2, $3)', [id, onTime, comment])

  await expect(answer(GITA, true)).rejects.toThrow(/after you collect/)
  for (const status of ['ACCEPTED', 'PREPARING', 'READY', 'COLLECTED']) await setStatus(VENDOR, id, status)
  await expect(answer(null, true)).rejects.toThrow(/permission denied/)
  for (const someoneElse of [BOB, VENDOR, ADMIN]) await expect(answer(someoneElse, true)).rejects.toThrow(/Order not found/)
  await expect(answer(GITA, null)).rejects.toThrow(/Yes or No/)
  await expect(answer(GITA, true, 'x'.repeat(501))).rejects.toThrow(/500 characters/)
  await expect(as(GITA, 'insert into feedback (order_id, student_id, outlet_id, on_time) values ($1, $2, $3, true)', [id, GITA, OUTLET])).rejects.toThrow(/permission denied/)

  await answer(GITA, false, '  Ten minutes late ')
  await expect(answer(GITA, true)).rejects.toThrow(/already answered/)
  expect(await as(GITA, 'select on_time, comment from feedback')).toEqual([{ on_time: false, comment: 'Ten minutes late' }])
  expect(await as(BOB, 'select 1 from feedback')).toEqual([])
})

test('trial results match the orders, for admins only', async () => {
  const id = '00000000-0000-4000-8000-0000000000bb'
  const HARI = '10000000-0000-4000-8000-000000000012'
  await db.query('insert into auth.users values ($1, $2, null)', [HARI, 'hari@srmap.edu.in'])
  await db.query(`insert into outlets (id, name) values ($1, 'Results Test')`, [id])
  // Days before today, status, and the student's answer
  const orders: [number, string, boolean | null, string | null][] = [
    [0, 'COLLECTED', true, 'Great'], [0, 'COLLECTED', false, null], [0, 'REJECTED', null, null],
    [13, 'UNCOLLECTED', null, null], [14, 'COLLECTED', true, 'Too old'], [-1, 'PLACED', null, null],
  ]
  for (const [i, [ago, status, onTime, comment]] of orders.entries()) {
    const { rows: [order] } = await db.query<any>(`insert into orders (order_number, student_id, outlet_id, order_status, scheduled_pickup_at)
      values ($1, $2, $3, $4, (((now() at time zone 'Asia/Kolkata')::date - $5::int) + time '12:30') at time zone 'Asia/Kolkata') returning id`,
      [`T-${i}`, HARI, id, status, ago])
    if (onTime !== null) await db.query('insert into feedback (order_id, student_id, outlet_id, on_time, comment) values ($1, $2, $3, $4, $5)', [order.id, HARI, id, onTime, comment])
  }
  for (const user of [ALICE, VENDOR]) await expect(as(user, 'select trial_results()')).rejects.toThrow(/Only admins/)
  await expect(as(null, 'select trial_results()')).rejects.toThrow(/permission denied/)

  const all = (await as(ADMIN, 'select trial_results() as r'))[0].r
  const mine = all.find((o: any) => o.id === id)
  expect(mine).toMatchObject({
    name: 'Results Test', orders: 4, statuses: { COLLECTED: 2, REJECTED: 1, UNCOLLECTED: 1 },
    times: [{ time: '12:30', orders: 4 }], answers: 2, on_time: 1, comments: [{ on_time: true, text: 'Great' }],
  })
  expect(mine.days.map((d: any) => d.orders)).toEqual([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3])
  expect(JSON.stringify(all)).not.toMatch(/@srmap|student/)
})

const phone = (n: string | number, host = 'fcm.googleapis.com') => [`https://${host}/send/${n}`, 'B'.repeat(87), 'a'.repeat(22)]
const savePhone = (user: string | null, ...args: Parameters<typeof phone>) => as(user, 'select save_push($1, $2, $3)', phone(...args))
const phonesOf = async (user: string) => (await as(user, 'select endpoint from push_subscriptions order by created_at')).map((r) => r.endpoint.split('/').pop())

test('people see and remove only their own phones, and a shared phone moves to the new person', async () => {
  await savePhone(ALICE, 'shared')
  expect(await phonesOf(BOB)).toEqual([])
  await as(BOB, 'delete from push_subscriptions')
  expect(await phonesOf(ALICE)).toEqual(['shared'])
  await savePhone(BOB, 'shared')
  expect(await phonesOf(ALICE)).toEqual([])
  expect(await phonesOf(BOB)).toEqual(['shared'])
  for (let n = 1; n <= 6; n++) {
    await savePhone(BOB, n)
    await new Promise((r) => setTimeout(r, 3)) // this Postgres counts in milliseconds, so two could tie for newest
  }
  expect(await phonesOf(BOB)).toEqual(['2', '3', '4', '5', '6']) // the newest five
  await as(BOB, 'delete from push_subscriptions')
  expect(await phonesOf(BOB)).toEqual([])
  await expect(savePhone(null, 1)).rejects.toThrow('permission denied')
  await expect(as(ALICE, `insert into push_subscriptions values ('https://x', $1, 'x', 'x')`, [ALICE])).rejects.toThrow('permission denied')
})

test('only real push services are accepted', async () => {
  for (const host of ['web.push.apple.com', 'updates.push.services.mozilla.com', 'wns2-pn1p.notify.windows.com']) await savePhone(ALICE, 1, host)
  for (const host of ['evil.com', 'evil.com/fcm.googleapis.com', 'fcm.googleapis.com@evil.com', 'fcm.googleapis.com:99', 'fcm.googleapis.com.evil.com', 'evilpush.apple.com', '127.0.0.1']) {
    await expect(savePhone(ALICE, 1, host), host).rejects.toThrow('not supported')
  }
  await expect(as(ALICE, 'select save_push($1, null, null)', [phone(1)[0]])).rejects.toThrow('not supported')
  await as(ALICE, 'delete from push_subscriptions')
})

test('vendors hear about new orders, students about ready and rejected ones, and nothing else is sent', async () => {
  const IVY = '10000000-0000-4000-8000-0000000000a9'
  await db.query('insert into auth.users values ($1, $2, $3)', [IVY, 'ivy@srmap.edu.in', { full_name: 'Ivy' }])
  await savePhone(IVY, 'ivy'); await savePhone(VENDOR, 'vendor'); await savePhone(RIVAL, 'rival'); await savePhone(ALICE, 'alice')
  await db.exec('delete from net.sent')
  const order = async () => (await db.query<any>(`insert into orders (order_number, student_id, outlet_id, scheduled_pickup_at, total_amount)
    values ('NM-' || gen_random_uuid(), $1, $2, '2030-01-02 07:15+00', 100) returning id`, [IVY, OUTLET])).rows[0].id
  const sent = async () => (await db.query<any>(`select url, headers ->> 'x-notify-secret' as password, body -> 'message' ->> 'title' as title,
    body -> 'message' ->> 'url' as opens, body -> 'to' as phones from net.sent`)).rows.map((r) => [r.title, r.opens, r.phones.map((p: any) => p.endpoint.split('/').pop()), r.url, r.password])
  await db.query(`update profiles set role = 'student', outlet_id = null where id = $1`, [ALICE])
  const id = await order()
  for (const status of ['ACCEPTED', 'PREPARING', 'READY', 'COLLECTED']) await setStatus(VENDOR, id, status)
  const other = await order()
  await setStatus(VENDOR, other, 'REJECTED')
  const secrets = ['https://notify.test', 'password']
  expect(await sent()).toEqual([
    ['New order for 12:45 pm', '/vendor', ['vendor'], ...secrets],
    ['Your food is ready', `/student/orders/${id}`, ['ivy'], ...secrets],
    ['New order for 12:45 pm', '/vendor', ['vendor'], ...secrets],
    ['The outlet can’t make your order', `/student/orders/${other}`, ['ivy'], ...secrets],
  ])
  // An order still works when sending fails
  await db.exec('drop table net.sent')
  await setStatus(VENDOR, await order(), 'ACCEPTED')
})

test('a hidden outlet hides its menu from everyone but its vendor', async () => {
  const items = async (user: string | null) => (await as(user, 'select 1 from menu_items where outlet_id = $1', [OTHER_OUTLET])).length
  const all = await items(null)
  expect(all).toBeGreaterThan(0)
  await db.query('update outlets set is_active = false where id = $1', [OTHER_OUTLET])
  expect(await Promise.all([items(null), items(ALICE), items(RIVAL)])).toEqual([0, 0, all])
  await db.query('update outlets set is_active = true where id = $1', [OTHER_OUTLET])
})

const IDLI = [{ menu_item_id: '00000000-0000-4000-8000-000000000022', quantity: 1 }]
let people = 0x100
/** A new student with their own id. */
async function student(name = 'Some One') {
  const id = `10000000-0000-4000-8000-${(people++).toString(16).padStart(12, '0')}`
  await db.query('insert into auth.users values ($1, $2, $3)', [id, `s${people}@srmap.edu.in`, { full_name: name }])
  return id
}
const quiet = () => new Date(Date.parse(slot) + 10 * 3_600_000).toISOString()
const placeWithNote = async (user: string, note: string | null, request = crypto.randomUUID()) =>
  (await as(user, 'select place_order($1, $2, $3, $4, $5, $6) as id', [OUTLET, quiet(), JSON.stringify(IDLI), 3000, request, note]))[0].id as string
const pastOrder = async (user: string, status: string, daysAgo: number, outlet = OUTLET) =>
  (await db.query<any>(`insert into orders (order_number, student_id, outlet_id, order_status, scheduled_pickup_at, created_at)
    values ('P-' || gen_random_uuid(), $1, $2, 'PLACED', now() - $3 * interval '1 day', now() - $3 * interval '1 day') returning id`, [user, outlet, daysAgo])).rows
    .map(async ({ id }) => { await db.query('update orders set order_status = $2 where id = $1', [id, status]); return id as string })[0]

test('people change their own name, and nothing else about themselves', async () => {
  const jo = await student()
  await as(jo, 'select update_my_name($1)', ['  Jo\n  Rao '])
  expect(await as(jo, 'select full_name, role from profiles')).toEqual([{ full_name: 'Jo Rao', role: 'student' }])
  for (const bad of ['', '   ', null, 'x'.repeat(61)]) await expect(as(jo, 'select update_my_name($1)', [bad])).rejects.toThrow(/60 characters/)
  expect(await as(jo, `update profiles set role = 'admin', is_active = true returning id`)).toEqual([])
  await expect(as(null, `select update_my_name('x')`)).rejects.toThrow(/permission denied/)
})

test('an order carries the first name and a note, which only the student and the outlet see', async () => {
  const kim = await student('Kim Das')
  const request = crypto.randomUUID()
  const id = await placeWithNote(kim, '  less   spicy ', request)
  const seen = 'select student_name, note from orders where id = $1'
  expect(await as(VENDOR, seen, [id])).toEqual([{ student_name: 'Kim', note: 'less spicy' }])
  expect(await as(RIVAL, seen, [id])).toEqual([])
  // Trying again keeps one order and takes the new note, until the outlet has accepted it
  expect(await placeWithNote(kim, 'no onion', request)).toBe(id)
  await setStatus(VENDOR, id, 'ACCEPTED')
  expect(await placeWithNote(kim, 'extra onion', request)).toBe(id)
  expect(await as(kim, seen, [id])).toEqual([{ student_name: 'Kim', note: 'no onion' }])
  await expect(placeWithNote(kim, 'x'.repeat(141))).rejects.toThrow(/140 characters/)
})

test('a blocked student is told the real reason and can still ask for help', async () => {
  const lee = await student()
  await db.query('update profiles set is_active = false where id = $1', [lee])
  await expect(placeWithNote(lee, null)).rejects.toThrow(/Open Help/)
  await as(lee, `select ask_for_help('account', 'Why?')`)
  expect(await as(lee, 'select topic, message from help_requests')).toEqual([{ topic: 'account', message: 'Why?' }])
})

test('three uncollected orders in 30 days stop new ones, until one is old or forgiven', async () => {
  const max = await student()
  for (const days of [31, 20, 10]) await pastOrder(max, 'UNCOLLECTED', days)
  await setStatus(max, await placeWithNote(max, null), 'CANCELLED') // only two count
  const third = await pastOrder(max, 'UNCOLLECTED', 1)
  await expect(placeWithNote(max, null)).rejects.toThrow(/didn’t collect 3 orders/)
  await expect(place(max, IDLI, 3000, quiet())).rejects.toThrow(/didn’t collect 3 orders/) // the old call too
  await expect(as(max, 'update orders set no_show_forgiven = true')).rejects.toThrow(/permission denied/)
  await db.query('update orders set no_show_forgiven = true where id = $1', [third])
  await placeWithNote(max, null)
})

test('stars show once 10 different students have rated, one voice each', async () => {
  const id = '00000000-0000-4000-8000-0000000000cc'
  await db.query(`insert into outlets (id, name) values ($1, 'Rated')`, [id])
  const rate = async (user: string, stars: number | null) =>
    as(user, 'select rate_order($1, $2, true, null)', [await pastOrder(user, 'COLLECTED', 1, id), stars])
  const shown = async () => (await as(null, 'select rating::float, students::int from outlet_ratings() where outlet_id = $1', [id]))
  const loud = await student()
  for (let i = 0; i < 12; i++) await rate(loud, 1)
  for (let i = 0; i < 8; i++) await rate(await student(), 5)
  expect(await shown()).toEqual([])
  const last = await student()
  for (const bad of [0, 6, null]) await expect(rate(last, bad)).rejects.toThrow(/1 to 5/)
  await rate(last, 5)
  expect(await shown()).toEqual([{ rating: 4.6, students: 10 }])
  await expect(as(BOB, 'select rate_order($1, 5, true, null)', [await pastOrder(last, 'COLLECTED', 1, id)])).rejects.toThrow(/Order not found/)
})

test('help messages are private, belong to the right order, and stop at 5 a day', async () => {
  const [nia, omi] = [await student(), await student()]
  const order = await pastOrder(nia, 'COLLECTED', 1)
  const ask = (user: string | null, message: string, orderId: string | null = null, topic = 'order') => as(user, 'select ask_for_help($1, $2, $3)', [topic, message, orderId])
  await ask(nia, ' Wrong item ', order)
  await expect(ask(omi, 'Mine', order)).rejects.toThrow(/Order not found/)
  await expect(ask(omi, '  ')).rejects.toThrow(/1,000/)
  await expect(ask(omi, 'x', null, 'spam')).rejects.toThrow(/check constraint/)
  await expect(ask(null, 'x')).rejects.toThrow(/permission denied/)
  const read = 'select message, order_id from help_requests where user_id = $1'
  expect(await as(nia, read, [nia])).toEqual([{ message: 'Wrong item', order_id: order }])
  expect(await as(ADMIN, read, [nia])).toHaveLength(1)
  for (const other of [omi, VENDOR]) expect(await as(other, read, [nia])).toEqual([])
  await expect(as(nia, `update help_requests set reply = 'x'`)).rejects.toThrow(/permission denied/)
  for (let i = 0; i < 4; i++) await ask(nia, 'Again')
  await expect(ask(nia, 'Sixth')).rejects.toThrow(/5 messages today/)
})

test('deleting an account removes the person and keeps the outlet\'s order', async () => {
  const pia = await student('Pia Sen')
  const leave = (user: string | null) => as(user, 'select delete_my_account()')
  const open = await placeWithNote(pia, 'no nuts')
  await expect(leave(pia)).rejects.toThrow(/open order/)
  for (const s of ['ACCEPTED', 'PREPARING', 'READY', 'COLLECTED']) await setStatus(VENDOR, open, s)
  await as(pia, 'select rate_order($1, 4, true, $2)', [open, 'Good'])
  await as(pia, `select ask_for_help('other', 'Hi')`)
  await expect(leave(null)).rejects.toThrow(/permission denied/)
  await expect(leave(ADMIN)).rejects.toThrow(/Admins can’t/)
  await expect(leave(pia)).rejects.toThrow(/less than an hour ago/)
  await db.query(`update orders set created_at = now() - interval '2 hours' where student_id = $1`, [pia])
  await leave(pia)
  for (const [table, column] of [['auth.users', 'id'], ['profiles', 'id'], ['feedback', 'student_id'], ['help_requests', 'user_id'], ['orders', 'student_id']]) {
    expect((await db.query(`select 1 from ${table} where ${column} = $1`, [pia])).rows, table).toEqual([])
  }
  expect((await db.query('select student_id, student_name, note, order_status, total_amount from orders where id = $1', [open])).rows)
    .toEqual([{ student_id: null, student_name: null, note: null, order_status: 'COLLECTED', total_amount: 3000 }])
  await expect(placeWithNote(pia, null)).rejects.toThrow(/log in/)
})

test('a limited dish cannot be oversold, and a cancelled order gives its portions back', async () => {
  const item = '00000000-0000-4000-8000-0000000000d1'
  await db.query(`insert into menu_items (id, outlet_id, name, price, daily_limit) values ($1, $2, 'Thali', 5000, 3)`, [item, OUTLET])
  const [amy, ben] = [await student(), await student()]
  const order = (user: string, quantity: number, at = quiet()) => place(user, [{ menu_item_id: item, quantity }], quantity * 5000, at)
  const first = await order(amy, 2)
  await expect(order(ben, 2)).rejects.toThrow(/Only 1 left of Thali/)
  await order(ben, 1)
  await expect(order(ben, 1)).rejects.toThrow(/Thali is sold out for that day/)
  await order(ben, 3, new Date(Date.parse(quiet()) + 86_400_000).toISOString()) // the next day has its own
  await setStatus(amy, first, 'CANCELLED')
  await order(amy, 2)
  const left = async () => (await as(null, 'select portions from left_today($1) where menu_item_id = $2', [OUTLET, item]))[0].portions
  expect(await left()).toBe(3) // all of those are for later days
  await db.query('update orders set scheduled_pickup_at = now() where id in (select order_id from order_items where menu_item_id = $1)', [item])
  expect(await left()).toBe(0)
  await expect(as(null, 'select portions_ordered($1, current_date)', [item])).rejects.toThrow(/permission denied/)
})

test('an outlet rejects with a reason, only for its own orders', async () => {
  const id = await placeWithNote(await student(), null)
  const reject = (user: string, reason: string | null) => as(user, 'select reject_order($1, $2)', [id, reason])
  await expect(reject(RIVAL, 'busy')).rejects.toThrow(/Order not found/)
  await expect(reject(VENDOR, 'rude words')).rejects.toThrow(/check constraint/)
  await expect(reject(VENDOR, null)).rejects.toThrow(/Choose a reason/)
  await reject(VENDOR, 'sold_out')
  expect(await as(VENDOR, 'select order_status, reject_reason from orders where id = $1', [id])).toEqual([{ order_status: 'REJECTED', reject_reason: 'sold_out' }])
  await expect(reject(VENDOR, 'busy')).rejects.toThrow(/cannot go/)
})

test('an outlet changes its own hours and closed days, and closed days cannot be booked', async () => {
  const save = (user: string | null, weekdays: number[], dates: string[], image: string | null = null, capacity = 20) =>
    as(user, `select update_my_outlet('Food', '08:00', '20:00', $4, $1, $2, $3)`, [weekdays, dates, image, capacity])
  const slots = async (outlet = OUTLET) => (await as(null, `select 1 from available_slots($1, (now() at time zone 'Asia/Kolkata')::date + 1)`, [outlet])).length
  const day = (await db.query<any>(`select ((now() at time zone 'Asia/Kolkata')::date + 1)::text as date, extract(dow from (now() at time zone 'Asia/Kolkata')::date + 1)::int as dow`)).rows[0]
  await expect(save(ALICE, [], [])).rejects.toThrow(/not a vendor/)
  await expect(save(null, [], [])).rejects.toThrow(/permission denied/)
  await expect(save(VENDOR, [7], [])).rejects.toThrow(/check constraint/)
  await expect(save(VENDOR, [], [], null, 0)).rejects.toThrow(/check constraint/)
  await save(VENDOR, [], [day.date, '2020-01-01'])
  expect((await db.query('select closed_dates::text as d from outlets where id = $1', [OUTLET])).rows).toEqual([{ d: `{${day.date}}` }]) // old dates are dropped
  expect(await slots()).toBe(0)
  await expect(placeWithNote(await student(), null)).rejects.toThrow(/slot is no longer/)
  await save(VENDOR, [day.dow], [])
  expect(await slots()).toBe(0)
  // The night outlet is closed that day, but the night before still runs past midnight into it
  await db.query('update outlets set closed_weekdays = $2 where id = $1', [OTHER_OUTLET, [day.dow]])
  expect(await slots(OTHER_OUTLET)).toBe(8)
  await db.query(`update outlets set closed_weekdays = '{}' where id = $1`, [OTHER_OUTLET])
  await save(VENDOR, [], [])
  expect(await slots()).toBe(48)
})

test('photos stay in the outlet\'s own folder, and no other picture can be used', async () => {
  const upload = (user: string, name: string, bucket = 'photos') => as(user, 'insert into storage.objects values ($1, $2) returning name', [bucket, name])
  expect(await upload(VENDOR, `${OUTLET}/a.jpg`)).toHaveLength(1)
  for (const [user, name, bucket] of [[RIVAL, `${OUTLET}/b.jpg`], [ALICE, `${OUTLET}/b.jpg`], [ALICE, 'x.jpg'], [VENDOR, `../${OUTLET}/b.jpg`], [VENDOR, `${OUTLET}/b.jpg`, 'other']]) {
    await expect(upload(user, name, bucket), name).rejects.toThrow(/row-level security/)
  }
  expect(await as(RIVAL, 'delete from storage.objects returning name')).toEqual([])
  const item = '00000000-0000-4000-8000-000000000022'
  const use = (image: string) => as(VENDOR, 'update menu_items set image_url = $2 where id = $1 returning id', [item, image])
  for (const bad of ['https://evil.com/x.jpg', '//evil.com/x.jpg', `${OTHER_OUTLET}/a.jpg`, `${OUTLET}/../x.jpg`]) await expect(use(bad), bad).rejects.toThrow(/check constraint/)
  expect(await use(`${OUTLET}/a.jpg`)).toHaveLength(1)
  await expect(as(VENDOR, `update menu_items set allergens = '{milk,love}' where id = $1`, [item])).rejects.toThrow(/check constraint/)
})

test('an outlet reads what students said about it, without names, and nobody else\'s', async () => {
  const read = async () => (await as(VENDOR, 'select my_outlet_feedback() as f'))[0].f
  await db.query('delete from feedback where outlet_id = $1', [OUTLET])
  const rate = async (comment: string) => {
    const who = await student()
    await as(who, 'select rate_order($1, 4, false, $2)', [await pastOrder(who, 'COLLECTED', 1), comment])
  }
  const nextDay = () => db.query(`update feedback set created_at = created_at - interval '1 day' where outlet_id = $1`, [OUTLET])
  for (let i = 0; i < 4; i++) await rate('Fine')
  await nextDay()
  expect(await read()).toMatchObject({ ratings: 0, comments: [] }) // 4 students are too few to hide in
  await rate('Ten minutes late')
  expect(await read()).toMatchObject({ ratings: 0, comments: [] }) // and a new one waits a day
  await nextDay()
  const mine = await read()
  expect(mine).toMatchObject({ ratings: 5, average: 4, answers: 5, on_time: 0 })
  expect(mine.comments.map((c: any) => c.text)).toContain('Ten minutes late')
  expect(JSON.stringify(mine)).not.toMatch(/srmap|student|NM-|U\d/)
  expect((await as(RIVAL, 'select my_outlet_feedback() as f'))[0].f).toEqual({ ratings: 0, average: null, answers: 0, on_time: 0, comments: [] })
  for (const user of [ALICE, ADMIN]) await expect(as(user, 'select my_outlet_feedback()')).rejects.toThrow(/not a vendor/)
})

test('every admin function refuses everybody else', async () => {
  const calls = ['admin_changes()', `find_people('')`, `set_blocked('${BOB}', true)`, `forgive_no_shows('${BOB}')`, 'help_inbox()', `answer_help('${BOB}', 'x', true)`, 'crash_list()']
  for (const call of calls) {
    for (const user of [ALICE, VENDOR]) await expect(as(user, `select ${call}`), call).rejects.toThrow(/Only admins/)
    await expect(as(null, `select ${call}`), call).rejects.toThrow(/permission denied/)
  }
  for (const user of [ALICE, ADMIN]) for (const table of ['admin_history', 'crash_reports']) {
    await expect(as(user, `select * from ${table}`)).rejects.toThrow(/permission denied/)
    await expect(as(user, `delete from ${table}`)).rejects.toThrow(/permission denied/)
  }
})

test('an admin finds, blocks and forgives a student, and the history says who did it', async () => {
  const amy = await student()
  await db.query(`update profiles set full_name = 'Amy 100%' where id = $1`, [amy])
  for (let i = 0; i < 3; i++) await db.query(`insert into orders (order_number, student_id, outlet_id, order_status, scheduled_pickup_at, total_amount)
    values ($1, $2, $3, 'UNCOLLECTED', now() - interval '2 days', 100)`, [`NM-AMY${i}`, amy, OUTLET])
  const find = (search: string) => as(ADMIN, 'select full_name, is_active, no_shows::int from find_people($1)', [search])
  expect(await find('AMY 100%')).toEqual([{ full_name: 'Amy 100%', is_active: true, no_shows: 3 }])
  expect(await find('%%')).toEqual([]) // a search is text, not a pattern
  await expect(placeWithNote(amy, null)).rejects.toThrow(/didn’t collect 3/)
  await as(ADMIN, 'select forgive_no_shows($1)', [amy])
  await as(ADMIN, 'select set_blocked($1, true)', [amy])
  expect(await find('amy')).toEqual([{ full_name: 'Amy 100%', is_active: false, no_shows: 0 }])
  await expect(placeWithNote(amy, null)).rejects.toThrow(/Open Help/)
  await as(ADMIN, 'select set_blocked($1, false)', [amy])
  await placeWithNote(amy, null)
  await expect(as(ADMIN, 'select set_blocked($1, true)', [ADMIN])).rejects.toThrow(/Admins can’t be blocked/)
  const history = async () => as(ADMIN, 'select what, before, after, person is not null as known from admin_changes() where actor = $1 limit 3', ['u4@srmap.edu.in'])
  expect(await history()).toEqual([
    { what: 'profiles.is_active', before: 'false', after: 'true', known: true },
    { what: 'profiles.is_active', before: 'true', after: 'false', known: true },
    { what: 'no_shows', before: '3', after: '0', known: true },
  ])
  await db.query(`delete from orders where student_id = $1`, [amy])
  await as(amy, 'select delete_my_account()')
  expect((await history()).map((h) => h.known)).toEqual([false, false, false])
})

test('prices, hours, vendors and licences are written down, pausing is not', async () => {
  const changes = () => as(ADMIN, 'select actor, outlet, item, what, before, after from admin_changes() limit 1')
  const item = '00000000-0000-4000-8000-000000000022'
  const { price, name } = (await db.query<any>('select price, name from menu_items where id = $1', [item])).rows[0]
  await as(VENDOR, 'update menu_items set price = price + 100 where id = $1', [item])
  const [change] = await changes()
  expect(change).toMatchObject({ actor: 'u2@srmap.edu.in', item: name, what: 'menu_items.price', before: String(price), after: String(price + 100) })
  await as(VENDOR, 'select set_outlet_paused(true)')
  await as(VENDOR, 'select set_outlet_paused(false)')
  expect(await changes()).toEqual([change])
  await expect(as(ADMIN, `update outlets set fssai_licence = '123' where id = $1`, [OUTLET])).rejects.toThrow(/check constraint/)
  await as(ADMIN, `update outlets set fssai_licence = '12345678901234' where id = $1`, [OUTLET])
  expect((await changes())[0]).toMatchObject({ what: 'outlets.fssai_licence', before: null, after: '12345678901234' })
  await db.query('update profiles set outlet_id = $2 where id = $1', [RIVAL, OUTLET])
  await db.query('update profiles set outlet_id = $2 where id = $1', [RIVAL, OTHER_OUTLET])
  expect((await changes())[0]).toMatchObject({ actor: null, what: 'profiles.outlet_id', before: change.outlet })
})

test('an admin answers a help message, and the student gets one notification', async () => {
  const kim = await student()
  await as(kim, `select ask_for_help('food', 'It was cold')`)
  await as(kim, 'select save_push($1, $2, $3)', ['https://fcm.googleapis.com/fcm/send/kim', 'p'.repeat(87), 'a'.repeat(22)])
  await db.exec('create table if not exists net.sent (url text, body jsonb, headers jsonb); delete from net.sent') // an earlier test breaks it on purpose
  const [{ id }] = await as(ADMIN, `select id from help_inbox() where message = 'It was cold'`)
  const answer = (reply: string, solved: boolean) => as(ADMIN, 'select answer_help($1, $2, $3)', [id, reply, solved])
  await expect(answer(' ', true)).rejects.toThrow(/Write an answer/)
  await answer('Sorry. We told the outlet.', false)
  await answer('Sorry. We told the outlet.', true) // only solving it sends nothing again
  expect((await db.query<any>(`select body->'message'->>'url' as url from net.sent`)).rows).toEqual([{ url: '/help' }])
  expect(await as(kim, 'select reply, solved_at is not null as solved from help_requests')).toEqual([{ reply: 'Sorry. We told the outlet.', solved: true }])
})

test('crash reports are limited, and hide ids and emails', async () => {
  const leo = await student()
  for (let i = 0; i < 7; i++) await as(leo, 'select report_crash($1, $2)', [`/student/orders/${OUTLET}?note=secret`, 'Bad thing for leo@srmap.edu.in'])
  expect(await as(ADMIN, 'select page, error, times::int from crash_list()')).toEqual([{ page: '/student/orders/…', error: 'Bad thing for …', times: 5 }])
  await expect(as(null, `select report_crash('/', 'x')`)).rejects.toThrow(/permission denied/)
})

test('leaving and coming back does not clear a block, an uncollected order or the hourly limit', async () => {
  await db.query('update menu_items set price = 3000 where id = $1', [IDLI[0].menu_item_id]) // an earlier test raises it
  const leave = (user: string) => as(user, 'select delete_my_account()')
  const [blocked, missed, busy] = [await student(), await student(), await student()]
  await db.query('update profiles set is_active = false where id = $1', [blocked])
  await expect(leave(blocked)).rejects.toThrow(/account is blocked/)
  const order = await pastOrder(missed, 'UNCOLLECTED', 2)
  await expect(leave(missed)).rejects.toThrow(/uncollected order. You can delete your account on \d+ \w+/)
  await db.query('update orders set no_show_forgiven = true where id = $1', [order])
  await leave(missed)
  await setStatus(busy, await placeWithNote(busy, null), 'CANCELLED')
  await expect(leave(busy)).rejects.toThrow(/less than an hour ago/)
})

test('an outlet cannot mark an order as not collected before its time is over', async () => {
  const id = await placeWithNote(await student(), null)
  for (const s of ['ACCEPTED', 'PREPARING', 'READY']) await setStatus(VENDOR, id, s)
  await expect(setStatus(VENDOR, id, 'UNCOLLECTED')).rejects.toThrow(/15 minutes after/)
  await db.query(`update orders set scheduled_pickup_at = now() - interval '16 minutes' where id = $1`, [id])
  await setStatus(VENDOR, id, 'UNCOLLECTED')
})

test('a cart sent again after its order was collected makes a new order', async () => {
  const [sam, request] = [await student(), crypto.randomUUID()]
  const first = await placeWithNote(sam, null, request)
  expect(await placeWithNote(sam, null, request)).toBe(first)
  for (const s of ['ACCEPTED', 'PREPARING', 'READY', 'COLLECTED']) await setStatus(VENDOR, first, s)
  const second = await placeWithNote(sam, null, request)
  expect(second).not.toBe(first)
  expect(await placeWithNote(sam, null, request)).toBe(second)
})

test('one order cannot take a limited dish from everyone', async () => {
  const item = '00000000-0000-4000-8000-0000000000d2'
  await db.query(`insert into menu_items (id, outlet_id, name, price, daily_limit) values ($1, $2, 'Special', 100, 50)`, [item, OUTLET])
  const order = async (...quantities: number[]) =>
    place(await student(), quantities.map((quantity) => ({ menu_item_id: item, quantity })), 100 * quantities.reduce((a, b) => a + b), quiet())
  await expect(order(6)).rejects.toThrow(/up to 5/)
  await expect(order(3, 3)).rejects.toThrow() // nor by listing it twice
  await order(5)
})

test('huge texts and lists are cut or refused quickly', async () => {
  const eve = await student()
  const started = Date.now()
  await as(eve, 'select report_crash($1, $2)', ['/x'.repeat(200_000), '00000000-'.repeat(100_000)])
  await expect(placeWithNote(eve, ' a'.repeat(500_000))).rejects.toThrow(/140 characters/)
  expect(Date.now() - started).toBeLessThan(2000)
  await expect(as(VENDOR, `select update_my_outlet('x', '08:00', '20:00', 20, array_fill(0::smallint, array[1000]), '{}', null)`)).rejects.toThrow(/outlets_weekdays_count/)
  await expect(as(VENDOR, `update menu_items set allergens = array_fill('milk'::text, array[1000]) where id = $1`, [IDLI[0].menu_item_id])).rejects.toThrow(/menu_items_allergens_count/)
  const add = `insert into menu_items (outlet_id, name, price) select $1, 'Item ' || n, 100 from generate_series(1, 401) n`
  await expect(as(VENDOR, add, [OUTLET])).rejects.toThrow(/up to 400 items/)
})

test('adding and deleting an item is written down with its price', async () => {
  const [{ id }] = await as(VENDOR, `insert into menu_items (outlet_id, name, price) values ($1, 'Swapped', 100) returning id`, [OUTLET])
  await as(VENDOR, 'delete from menu_items where id = $1', [id])
  expect(await as(ADMIN, 'select item, before, after from admin_changes() limit 2')).toEqual([
    { item: 'Swapped', before: '100', after: null }, { item: 'Swapped', before: null, after: '100' }])
})

test('a blocked vendor\'s phone gets no new orders', async () => {
  await as(VENDOR, 'select save_push($1, $2, $3)', ['https://fcm.googleapis.com/fcm/send/cook', 'p'.repeat(87), 'a'.repeat(22)])
  const sent = async () => {
    await db.exec('delete from net.sent')
    await placeWithNote(await student(), null)
    return (await db.query('select 1 from net.sent')).rows.length
  }
  expect(await sent()).toBe(1)
  await db.query('update profiles set is_active = false where id = $1', [VENDOR])
  expect(await sent()).toBe(0)
  await db.query('update profiles set is_active = true where id = $1', [VENDOR])
})

test('visitors and students cannot empty a table', async () => {
  for (const user of [null, ALICE]) await expect(as(user, 'truncate public.orders cascade')).rejects.toThrow(/permission denied/)
  const { rows } = await db.query(`select 1 from information_schema.role_table_grants where table_schema = 'public' and grantee in ('anon', 'authenticated') and privilege_type in ('TRUNCATE', 'TRIGGER', 'REFERENCES')`)
  expect(rows).toEqual([])
})
