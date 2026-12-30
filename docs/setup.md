# Set up and deploy

Everything here works on free plans. To try the code on your own computer first, see [Run it locally](./local-development.md).

## Database

Create a project at [supabase.com](https://supabase.com). In its SQL editor, run the files in `supabase/migrations/` in order:

1. `001_schema.sql`
2. `002_functions.sql`
3. `003_rls.sql`
4. `004_seed_demo.sql` (optional demo outlets and menus)
5. `005_launch.sql`
6. `006_order_exceptions.sql`
7. `007_order_safety.sql`
8. `008_first_slots.sql`
9. `009_trial.sql`
10. `010_push.sql`
11. `011_account.sql`
12. `012_outlet.sql`
13. `013_admin.sql`
14. `014_hardening.sql`

For the real SRM AP outlets, skip `004` and run `supabase/campus_menus.sql` last. It adds four campus outlets with their menus, all paused. In **Admin**, switch off **Accepting orders** for each one until it agrees, so students don't see it. When an outlet agrees to join:

1. Ask it to check its prices and preparation times. The menus were copied from another website.
2. In **Admin**, set its opening hours, add its vendor and switch on **Accepting orders**.
3. The vendor taps **Resume orders**.

If you ever rerun one of these files, rerun every later one too. Later files replace rules from earlier ones.

## Put it online

1. In Cloudflare → Workers & Pages, create a **Pages** project from this repository.
2. Build command `npm run build:site`, output directory `dist`. This builds the app, and these docs at `/docs`.
3. Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and `NODE_VERSION` = `22` as environment variables. [Where to find them](./local-development.md#run-it). Add `VITE_SITE_URL` too, the website's full address such as `https://nomuapp.pages.dev`, so shared links show a picture.
4. Deploy, and note the website address. The next step needs it.

## Google sign-in

Only `@srmap.edu.in` accounts and vendors invited by an admin can sign in. To allow a different domain, change it in
`005_launch.sql` before running that file, or in a new migration afterwards. Also update the message in `src/pages/Login.tsx`.

1. In Supabase → Authentication → Providers → Google, copy the **callback URL**.
2. In Google Cloud Console, create a project and set up the OAuth consent screen as **External**, then publish it.
3. Create an OAuth client of type **Web application**. Under **Authorized JavaScript origins**, add your website address
   and `http://localhost:5173`. Under **Authorized redirect URIs**, add the callback URL.
4. Back in Supabase, enable **Google** and paste the client ID and secret.
5. On the same page, **turn off the Email provider**. The database refuses accounts that don't come from Google, so this is a second lock.
6. In Supabase → Authentication → URL Configuration, set the Site URL to your website and add
   `https://YOUR-SITE/login` and `http://localhost:5173/login` as redirect URLs. If these are missing, people are sent
   to the wrong page after signing in. Remove the `localhost` address once you stop developing against this project.

## Phone notifications

This is optional. Without it, the website doesn't offer notifications. You need [Node.js](https://nodejs.org), and `npx supabase login` once.

1. Make a pair of keys with `npx web-push generate-vapid-keys`, and a long random password with `openssl rand -hex 32`.
2. In Supabase → Edge Functions → Secrets, add `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `NOTIFY_SECRET` (the password).
3. Publish the function. The database has no login to show, so the function checks the password instead:

   ```bash
   npx supabase functions deploy notify --no-verify-jwt --use-api --project-ref YOUR-PROJECT
   ```

4. Give the database the address and the same password, in the SQL editor:

   ```sql
   select vault.create_secret('https://YOUR-PROJECT.supabase.co/functions/v1/notify', 'notify_url');
   select vault.create_secret('THE-PASSWORD', 'notify_secret');
   ```

5. Add `VITE_PUSH_PUBLIC_KEY`, the **public** key, to your website's environment variables and deploy it again.

Keep the private key and the password out of the repository and out of chats. If you change the keys, everyone has to turn notifications on again.

## Make yourself the first admin

Sign in on the website once, then run this in the Supabase SQL editor with your email:

```sql
update public.profiles set role = 'admin' where email = 'you@srmap.edu.in';
```

Next, follow the [admin guide](./admin-guide.md) to add outlets and vendors, then the [launch checklist](./launch-checklist.md).

## Living on Supabase's free plan

- **No backups.** [Make your own](#back-up-every-week) every week.
- **Pauses after a week without use.** Restore it from the Supabase dashboard after holidays.
- **200 live connections.** Only vendor pages use one. Student order pages check every 30 seconds instead.
- Watch egress (5 GB a month) and database size (500 MB) on the usage page.

## Back up every week

You need `pg_dump`, version 17 or newer. Copy the session pooler connection string from Supabase → Connect, then run:

```bash
./scripts/backup.sh
```

It asks for the connection string, and saves two files in `~/nomu-backups`, which only you can open. They contain personal details, so never share or commit them. Food photos aren't included.

`users.sql` matters: without it, people who sign in to a new project are not linked to their old orders and roles.

### Restore

Try this once in a spare project, before you need it.

1. Create a new Supabase project.
2. Run `users.sql`, then `data.sql`, with `psql "CONNECTION-STRING" -v ON_ERROR_STOP=1 -f FILE`.
3. Run every file in `supabase/migrations` again. They add the parts a backup doesn't hold, such as scheduled jobs.
4. Set up Google sign-in and notifications for the new project, as described above.

::: warning Practise a restore before you rely on this
Restoring into a new project has not been tested. Restore `backup-users.sql` first, because profiles point to those users. The sign-up check on `auth.users` is in neither file, so
run `002_functions.sql` and every later migration (except the demo data in `004`) again after restoring.
:::

## Delete someone's data

People can do this themselves in **Profile**. If someone can't log in, first make sure they have no open orders. Then run this in the SQL editor. Their orders stay in the outlet's totals, without the person. It can't be undone:

```sql
delete from public.profiles where email = 'student@srmap.edu.in';
```

Then delete the user in Supabase → Authentication → Users.

## Know when the site is down

GitHub opens the live site and reads the outlets from the database every morning (`.github/workflows/health.yml`). If something fails, GitHub emails the person who last changed that file's schedule. These daily visits should also keep the free database from pausing.

GitHub switches the check off after 60 days without any changes to the repository. Turn it on again under **Actions**.
