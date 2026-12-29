# CampusBite

Campus food pre-ordering with scheduled pickup — built for university campuses.

## Tech Stack

- React 18 + TypeScript + Vite
- Tailwind CSS
- Supabase (Auth, PostgreSQL, Realtime)
- TanStack Query
- React Router DOM
- Vercel (deployment)

## Getting Started

### Prerequisites

- Node.js 18+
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

Then register in the app and make yourself the first admin from the Supabase SQL editor:

```sql
update public.profiles set role = 'admin' where email = 'you@college.edu';
```

Admins add outlets and turn registered users into vendors at `/admin`. Keep email
confirmation enabled in Supabase Auth, because vendors are assigned by email address.

In Supabase Auth → URL Configuration, set the Site URL and add your deployed `/login` URL as a redirect.

### Tests

`npm test` runs the migrations and the ordering rules against an in-process Postgres (PGlite). No Supabase project is needed.

## How ordering works

- Slots are generated from an outlet's opening hours, in India time. `place_order` reserves one atomically.
- Prices, totals and status changes are decided in the database, never by the browser.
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
| `/register` | Register | Public |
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
