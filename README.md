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

See [Set up and deploy](docs/setup.md) for the database, Google sign-in and hosting.

### Tests

`npm test` runs the migrations and the ordering rules against an in-process Postgres (PGlite). No Supabase project is needed.

## Documentation

- [Student guide](docs/student-guide.md), [vendor guide](docs/vendor-guide.md) and [admin guide](docs/admin-guide.md)
- [Set up and deploy](docs/setup.md)
- [How it works](docs/how-it-works.md), including what isn't built yet
- [Privacy](docs/privacy.md) and [contact](docs/contact.md)

The `docs/` folder is also a website. To preview it: `cd docs && npm install && npm run dev`.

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
