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
  for (let n = 1; n <= 6; n++) await savePhone(BOB, n)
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
