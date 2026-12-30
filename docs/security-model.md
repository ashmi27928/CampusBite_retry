# Security model

**Nothing in the browser is trusted.** Anyone can change a website in their own browser or call the database directly, so every rule lives in Postgres.

## Who gets in

- Accounts can only be created through Google. The database refuses any other kind, even if another login method is switched on by mistake.
- Only `@srmap.edu.in` emails and invited vendors can sign up.
- Everyone starts as a student, or as a vendor if they were invited. Anything a person puts in their own account details is ignored.
- Only an admin can change a role.

## What each person can do

| | Student | Vendor | Admin |
|---|---|---|---|
| Read outlets and menus | Yes | Yes | Yes |
| Read orders | Their own | Their outlet's | Their own |
| Place an order | Yes | Yes | Yes |
| Move an order along | Only cancel, before it's accepted | Their outlet's | No |
| Change a menu | No | Their outlet's | Not from the website |
| Change an outlet's hours, closed days and photo | No | Their own | Hours |
| Add outlets and vendors | No | No | Yes |
| Read names and emails | Their own | Their own, and first names on their outlet's orders | Everyone's |
| Read help messages | Their own | Their own | Everyone's |

Row-level security enforces this for reading. Orders have no write permission at all, so they only change through the [order functions](./order-functions.md).

## Attacks we test for

- Sending a lower price, a negative quantity or another outlet's item
- Two people taking the last place, or the last plate, at the same moment
- Saving a photo in another outlet's folder, or showing a picture from another website
- Repeating a request after a lost connection
- Reading or changing someone else's order
- Making yourself a vendor or an admin
- Signing up with an outside email, or without Google
- Placing and cancelling over and over
- Ordering while blocked, or after 3 uncollected orders
- Reading someone else's help messages, or rating their order
- Pointing notifications at another server, or reading someone else's

These tests are in `supabase/orders.test.ts` and run on every pull request.

## The website

`public/_headers` sets a strict content security policy. Scripts can only come from Nomu itself, other sites can't put Nomu in a frame, and the page can only talk to Supabase.

## Keys

The project URL and the **anon** key are public. They're in the website's code, and are safe because of the rules above. The **service_role** or secret key skips every rule. Never put it in the website, in a `VITE_` variable, in the repository or in a chat.
