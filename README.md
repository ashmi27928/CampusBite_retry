# Nomu

Food pre-ordering for the SRM AP campus. Students order ahead and choose a pickup time, outlets cook to schedule, and orders are collected with a QR code.

> **Status:** ready for a first trial with one outlet. It has not yet run against a hosted Supabase project.

## What it does

**Visitors** see a 3D landing page that explains Nomu. Outlets and menus open after they log in.

**Students** sign in with their college Google account, order from an outlet's menu, choose a pickup slot, and follow the order until it's ready. They pay at the counter, in cash or with the outlet's UPI QR. Online payment is planned.

**Vendors** accept and prepare orders as they arrive, manage their menu, pause new orders during a rush, and scan a QR code to hand food over.

**Admins** add outlets, set opening hours and slot capacity, and invite vendors.

## How an order moves

```mermaid
stateDiagram-v2
    [*] --> Placed: student orders
    Placed --> Accepted: vendor
    Accepted --> Preparing: vendor
    Preparing --> Ready: vendor
    Ready --> Collected: QR scan, payment taken
    Placed --> Cancelled: student
    Placed --> Rejected: vendor
    Accepted --> Rejected: vendor
    Preparing --> Rejected: vendor
    Ready --> Uncollected: nobody came
```

Orders nobody accepts expire after their pickup time. Any other open order expires 12 hours after it.

## Design

The browser is never trusted. Prices, slot capacity, order limits and status changes are enforced by Postgres functions and row-level security, so a modified client can't get around them.

It is built to run on free plans. Only vendor pages hold a live connection. Student order pages check for updates every 30 seconds, which keeps the app within Supabase's limit of 200 connections.

[How it works](docs/how-it-works.md) covers the rules in detail.

| Layer | Technology |
|---|---|
| Web app | React 18, TypeScript, Vite, Tailwind CSS, TanStack Query |
| Backend | Supabase: Postgres, Google sign-in, Realtime |
| Docs | VitePress |
| Hosting | Cloudflare Pages |

## Get started

You need Node.js 22.12 or newer and a Supabase project.

```bash
npm install
cp .env.example .env   # add your Supabase URL and anon key
npm run dev
```

The app needs its database and Google sign-in before you can order anything. [Set up and deploy](docs/setup.md) walks through both, then hosting.

## Test

```bash
npm test         # ordering rules, permissions and helpers
npm run build    # type-check and production build
```

The database tests run the real migrations in an in-process Postgres, so they need no Supabase project or Docker. CI is set up to run the tests and build the app and docs on every pull request.

## Project layout

```
src/
  pages/        Screens: public, student/, vendor/, admin/
  components/   Shared UI
  contexts/     Sign-in and cart state
  hooks/        Data fetching and live updates
  services/     Outlet, menu and vendor queries
supabase/
  migrations/   Schema, functions and access rules, run in order
docs/           Documentation website
```

To change the database, add a new numbered migration. Don't edit one that has already been run.

## Documentation

| Guide | For |
|---|---|
| [Student guide](docs/student-guide.md) | Ordering, tracking and collecting |
| [Vendor guide](docs/vendor-guide.md) | Running an outlet day to day |
| [Admin guide](docs/admin-guide.md) | Outlets, hours and vendors |
| [Set up and deploy](docs/setup.md) | Database, sign-in, hosting and backups |
| [How it works](docs/how-it-works.md) | Order rules, security and limits |
| [Privacy](docs/privacy.md) | What is stored and who can see it |

To preview the docs website, run `npm install` and `npm run dev` inside `docs/`.

## Not included

Online payment, notifications and feedback are not built. Orders are paid at pickup.

## Questions and problems

[Open an issue](https://github.com/ashmi27928/NOMU/issues). Issues are public, so leave out personal details. If you find a security problem, say only that you found one and we'll arrange a private way to share it.

## License

This code is public to read, but no license is granted to reuse it. All rights reserved by its authors.
