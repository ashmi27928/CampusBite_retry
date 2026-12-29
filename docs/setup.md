# Set up and deploy

Everything here works on free plans. You need Node.js 22.12 or newer to run it on your own computer.

## Database

Create a project at [supabase.com](https://supabase.com). In its SQL editor, run the files in `supabase/migrations/` in order:

1. `001_schema.sql`
2. `002_functions.sql`
3. `003_rls.sql`
4. `004_seed_demo.sql` (optional demo outlets and menus)
5. `005_launch.sql`
6. `006_order_exceptions.sql`

## Google sign-in

Only `@srmap.edu.in` accounts and vendors invited by an admin can sign in. To change the
domain, edit `handle_new_user` in `005_launch.sql` and the message in `src/pages/Login.tsx`.

1. In Google Cloud Console, create a project and set up the OAuth consent screen as **External**, then publish it.
2. Create an OAuth client of type **Web application** with this redirect URI:
   `https://YOUR-PROJECT.supabase.co/auth/v1/callback`
3. In Supabase → Authentication → Providers, enable **Google** and paste the client ID and secret.
4. On the same page, **turn off the Email provider**. Vendors are recognised by email address, and only Google proves who owns it.
5. In Supabase → Authentication → URL Configuration, set the Site URL to your website and add
   `https://YOUR-SITE/login` and `http://localhost:5173/login` as redirect URLs.

## Put it online

1. In Cloudflare → Workers & Pages, create a **Pages** project from this repository.
2. Build command `npm run build`, output directory `dist`.
3. Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and `NODE_VERSION` = `22` as environment variables.

To publish these docs too, create a second Pages project from the same repository with root directory `docs`,
build command `npm run build` and output directory `.vitepress/dist`. Then set the address in `docsUrl` in `src/lib/utils.ts`.

## Make yourself the first admin

Sign in on the website once, then run this in the Supabase SQL editor with your email:

```sql
update public.profiles set role = 'admin' where email = 'you@srmap.edu.in';
```

Next, follow the [admin guide](./admin-guide.md) to add outlets and vendors.

## Living on Supabase's free plan

- **No backups.** Save one every week with the connection string from Supabase → Connect (session pooler):
  `pg_dump "CONNECTION-STRING" --schema=public > backup.sql`.
  It contains student details, so never commit it.
- **Pauses after a week without use.** Restore it from the Supabase dashboard after holidays.
- **200 live connections.** Only vendor pages use one. Student order pages check every 30 seconds instead.
- Watch egress (5 GB a month) and database size (500 MB) on the usage page.

## Run it on your computer

```bash
npm install
cp .env.example .env   # then fill in the two values below
npm run dev
```

| Variable | Where to find it |
|----------|------------------|
| `VITE_SUPABASE_URL` | Supabase project settings, API |
| `VITE_SUPABASE_ANON_KEY` | The same page, the anon or publishable key |

::: danger
Never use the `service_role` or secret key here. Everything starting with `VITE_` is visible to anyone who opens the website.
:::
