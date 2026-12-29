# Architecture

Nomu is a website that talks directly to a Supabase project. There's no server of our own.

| Part | What it does |
|---|---|
| React app (`src/`) | Shows the screens and asks for things |
| Supabase Auth | Logs people in with Google |
| Postgres (`supabase/migrations/`) | Stores everything and enforces every rule |
| Supabase Realtime | Tells vendor pages about new orders |
| `pg_cron` | Closes forgotten orders every 5 minutes |
| VitePress (`docs/`) | This site, published at `/docs` |

## Order flow

```text
PLACED ─► ACCEPTED ─► PREPARING ─► READY ─► COLLECTED

PLACED                         ─► CANCELLED    by the student
PLACED                         ─► EXPIRED      not accepted before the pickup time
PLACED, ACCEPTED, PREPARING    ─► REJECTED     by the vendor
READY                          ─► UNCOLLECTED  nobody came
```

Any order still open 12 hours after its pickup time also becomes `EXPIRED`.

## Pickup times

Times are worked out from an outlet's opening hours, in India time. A row is stored in `pickup_slots` only once somebody books that time. Items cook side by side, so an order takes as long as its slowest item.

## Staying within the free plan

- Only vendor pages hold a live connection. Supabase's free plan allows 200 at once.
- Student order pages check every 30 seconds, and stop when the order is finished or the tab is hidden.
- Vendor pages load active orders and the last 20 finished ones. They also check every minute, in case the live connection drops.

## Not built yet

Online payment and notifications. The `payments`, `pickup_tokens` and `notifications` tables exist but aren't used.
