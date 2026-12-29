# How it works

## Order flow

`PLACED → ACCEPTED → PREPARING → READY → COLLECTED`

- Students can cancel until the vendor accepts.
- Vendors can reject an order until it is ready.
- A vendor marks a ready order as collected or not collected. Collecting it also records it as paid.
- Orders nobody accepts expire after their pickup time. Other open orders expire 12 hours after it. A `pg_cron` job checks every 5 minutes.

## Rules the database enforces

The website only shows and requests things. These rules live in Postgres, so changing the website in a browser can't get around them.

- Prices and totals come from the menu, never from the browser.
- `place_order` reserves a place in a slot in one step, so two students can't take the last one.
- Orders can only be changed through `update_order_status`, which checks who is asking and which step comes next.
- Row-level security limits students to their own orders, and vendors to their own outlet's orders and menu.
- Only college accounts and invited vendors can sign up.
- Accounts can only be created through Google.
- A student can have 2 upcoming orders, and place 10 in an hour.
- Sending the same order twice creates one order. The website sends an id with each cart, so retrying after a lost connection is safe.

## Slots

Slots are worked out from an outlet's opening hours, in India time. A row is stored only once somebody books that slot. An order takes as long as its slowest item, because items cook side by side.

## Staying within the free plan

- Only vendor pages use a live connection. Supabase's free plan allows 200 at once.
- Student order pages check every 30 seconds, and stop when the order is finished or the tab is hidden.
- Vendor pages load active orders and the last 20 finished ones, and also check every minute in case the live connection drops.

## Not built yet

Online payment, notifications and feedback. The `payments`, `pickup_tokens`, `notifications` and `feedback` tables are unused so far.
