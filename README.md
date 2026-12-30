# Nomu

Food pre-ordering for the SRM AP campus. Students order ahead and choose a pickup time, outlets cook to schedule, and orders are collected with a QR code.

> **Status:** ready for a first trial with one outlet. The database is set up on Supabase. Google sign-in works on the live site. Real phones are still to be tested.

## What it does

**Visitors** see a landing page that explains Nomu. Outlets and menus open after they log in.

**Students** sign in with their college Google account, order from an outlet's menu, choose a pickup slot, and follow the order until it's ready. They pay at the counter, in cash or with the outlet's UPI QR. Online payment is planned.

**Vendors** accept and prepare orders as they arrive, manage their menu, pause new orders during a rush, and scan a QR code to hand food over.

**Admins** add outlets, set opening hours and slot capacity, invite vendors, and see how the trial is going.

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

The [architecture](docs/architecture.md) and [security model](docs/security-model.md) pages cover this in detail.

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
npm run e2e      # the whole journey in a browser, see docs/local-development.md
```

The database tests run the real migrations in an in-process Postgres, so they need no Supabase project or Docker. GitHub runs the tests, the builds and the browser journey on every pull request.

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
  functions/    Sends phone notifications
e2e/            Browser tests
docs/           Documentation website
```

To change the database, add a new numbered migration. Don't edit one that has already been run.

## Documentation

| Page | For |
|---|---|
| [Quick start](docs/quick-start.md) | Everyone, in one minute |
| [Student guide](docs/student-guide.md) | Ordering, tracking and collecting |
| [Vendor guide](docs/vendor-guide.md) | Running an outlet day to day |
| [Admin guide](docs/admin-guide.md) | Outlets, hours and vendors |
| [Set up and deploy](docs/setup.md) | Database, sign-in, hosting and backups |
| [Launch checklist](docs/launch-checklist.md) | What to finish before real students order |
| [Architecture](docs/architecture.md) | How the parts fit together |
| [Contributing](docs/contributing.md) | Changing the code |

`npm run build:site` builds the app with these docs at `/docs`.

## Not included

Online payment is not built. Orders are paid at pickup.

## Questions and problems

[Open an issue](https://github.com/ashmi27928/NOMU/issues). Issues are public, so leave out personal details. For a security problem, follow [SECURITY.md](SECURITY.md).

## License

This code is public to read, but no license is granted to reuse it. All rights reserved by its authors. See [LICENSE](LICENSE).
