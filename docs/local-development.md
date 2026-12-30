# Run it locally

You need Node.js 22.12 or newer and a [Supabase project](./setup.md#database).

## Run it

```bash
npm install
cp .env.example .env   # then fill in the values below
npm run dev
```

| Variable | Where to find it |
|----------|------------------|
| `VITE_SUPABASE_URL` | Supabase project settings, API |
| `VITE_SUPABASE_ANON_KEY` | The same page, the anon or publishable key |
| `VITE_PUSH_PUBLIC_KEY` | Optional. The public key from [Phone notifications](./setup.md#phone-notifications) |

::: danger
Never use the `service_role` or secret key here. Everything starting with `VITE_` is visible to anyone who opens the website.
:::

For login to work, the Supabase project needs [Google sign-in](./setup.md#google-sign-in) with `http://localhost:5173` allowed.

## See the whole website

`npm run dev` shows only the app, so links to the docs don't open there. To see both together:

```bash
npm run build:site
npm run preview
```

To write docs with live updates, run `npm install` and `npm run dev` inside `docs/`.

## Test

```bash
npm test         # ordering rules, permissions and helpers
npm run build    # type-check and production build
```

The database tests run the real migrations in an in-process Postgres. They don't need Docker or a Supabase project.

The browser tests open the built website and go through every step as a student, vendor and admin, with Google login simulated. They need Chrome, and Linux on x86-64:

```bash
./e2e/get-postgrest.sh   # once
npm run e2e
```

GitHub runs all of this on every pull request.

## Where things are

```text
src/
  pages/        Screens: public, student/, vendor/, admin/
  components/   Shared UI
  contexts/     Login and cart
  hooks/        Data fetching and live updates
  services/     Outlet, menu and vendor queries
supabase/
  migrations/   Tables, functions and access rules, run in order
e2e/            Browser tests
docs/           This site
```
