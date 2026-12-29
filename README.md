# CampusBite

Campus food pre-ordering with scheduled pickup — built for university campuses.

## Tech Stack

- React 18 + TypeScript + Vite
- Tailwind CSS
- Supabase (Auth, PostgreSQL, Realtime)
- TanStack Query
- React Router DOM
- Cloudflare Pages (deployment)

## Getting Started

### Prerequisites

- Node.js 22.12+
- A Supabase project

### Installation

```bash
# Install dependencies
npm install

# Copy environment variables
cp .env.example .env

# Fill in .env with your Supabase URL and anon key
# Get them from Supabase Project Settings → API

# Run development server
npm run dev
```

### Database Setup

Run the SQL migration files in `supabase/migrations/` against your Supabase project in order:

1. `001_schema.sql`
2. `002_functions.sql`
3. `003_rls.sql`
4. `004_seed_demo.sql` (optional demo outlets and menus)
5. `005_launch.sql`
6. `006_order_exceptions.sql`

Then set up sign-in (below), sign in once, and make yourself the first admin from the Supabase SQL editor:

```sql
update public.profiles set role = 'admin' where email = 'you@college.edu';
```

Admins add outlets, set hours and capacity, and add vendors by email at `/admin`.
See the [vendor guide](docs/vendor-guide.md) for how an outlet uses the app.

### Google sign-in

Only `@srmap.edu.in` accounts and vendors invited by an admin can sign in. To change the
domain, edit `handle_new_user` in `005_launch.sql` and the message in `src/pages/Login.tsx`.

1. In Google Cloud Console, create a project and set up the OAuth consent screen as **External**, then publish it.
2. Create an OAuth client of type **Web application** with this redirect URI:
   `https://YOUR-PROJECT.supabase.co/auth/v1/callback`
3. In Supabase → Authentication → Providers, enable **Google** and paste the client ID and secret.
4. On the same page, **turn off the Email provider**. Vendors are recognised by email address, and only Google proves who owns it.
5. In Supabase → Authentication → URL Configuration, set the Site URL to your website and add
   `https://YOUR-SITE/login` and `http://localhost:5173/login` as redirect URLs.

### Put it online (free)

1. In Cloudflare → Workers & Pages, create a **Pages** project from this repository.
2. Build command `npm run build`, output directory `dist`.
3. Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and `NODE_VERSION` = `22` as environment variables.

### Living on Supabase's free plan

- **No backups.** Save one every week with the connection string from Supabase → Connect (session pooler):
  `pg_dump "CONNECTION-STRING" --schema=public > backup.sql`.
  It contains student details, so never commit it.
- **Pauses after a week without use.** Restore it from the Supabase dashboard after holidays.
- **200 live connections.** Only vendor pages use one. Student order pages check every 30 seconds instead.
- Watch egress (5 GB a month) and database size (500 MB) on the usage page.

### Tests

`npm test` runs the migrations and the ordering rules against an in-process Postgres (PGlite). No Supabase project is needed.

## How ordering works

- Slots are generated from an outlet's opening hours, in India time. `place_order` reserves one atomically.
- Prices, totals and status changes are decided in the database, never by the browser.
- A student can have 2 upcoming orders. Orders nobody accepts expire after their pickup time (every 5 minutes, using `pg_cron`).
- `PLACED → ACCEPTED → PREPARING → READY → COLLECTED`. Students can cancel until the vendor accepts.
- The pickup QR is a link. A signed-in vendor scans it with their phone camera and marks the order collected.

## Not built yet

Online payment (Razorpay), notifications and feedback. Orders are paid at pickup. The
`payments`, `pickup_tokens`, `notifications` and `feedback` tables are unused so far.

### Environment Variables

| Variable | Description |
|----------|-------------|
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase anon public key |

## Project Structure

```
src/
  components/     # Reusable UI components
  contexts/       # React context providers (Auth)
  hooks/          # Custom React hooks
  lib/            # Supabase client, utilities
  pages/          # Page components (public, student/, vendor/, admin/)
  services/       # Supabase data access functions
  types/          # TypeScript type definitions
  ui/             # Base UI components (Button, Skeleton, etc.)
```

## Routes

| Path | Component | Access |
|------|-----------|--------|
| `/` | Landing | Public |
| `/login` | Login | Public |
| `/outlets` | Outlets | Public |
| `/outlets/:outletId` | OutletDetail | Public |
| `/cart` | Cart | Public |
| `/checkout` | Checkout | Signed in |
| `/student/orders` | StudentOrders | Signed in |
| `/student/orders/:orderId` | OrderDetail | Signed in |
| `/vendor` | VendorOrders | Vendor |
| `/vendor/menu` | VendorMenu | Vendor |
| `/vendor/orders/:orderId` | VendorOrderPage | Vendor |
| `/admin` | AdminOutlets | Admin |

## License

MIT
