# Launch checklist

Work through this before real students order.

## People

- [ ] The outlet has agreed to join, and to have its name and menu shown
- [ ] The outlet has checked every price, food type and preparation time
- [ ] You've asked the university whether you need permission
- [ ] Someone qualified has read the [terms](./terms.md), [privacy](./privacy.md) and [refunds](./refunds.md) pages
- [ ] There's a contact email that somebody reads every day

## Setup

- [ ] The [database, website and Google sign-in](./setup.md) are set up
- [ ] The Email provider is turned off in Supabase
- [ ] `localhost` is removed from the live project's redirect addresses
- [ ] Private vulnerability reporting is turned on in GitHub → Settings → Security
- [ ] You've made a [backup](./setup.md#back-up-every-week) and tried restoring it into a spare project
- [ ] Demo outlets are removed or switched off

## Try it for real

- [ ] A student account logs in on an Android phone and an iPhone
- [ ] A personal Gmail is refused
- [ ] One full order works: order, accept, prepare, ready, scan and collect
- [ ] A new order appears on the vendor page by itself, with sound
- [ ] Reject, cancel, sold out and pause all work
- [ ] The vendor has done all of this on their own phone

## First two weeks

Start with one outlet and 50 to 100 students, and keep the limit of orders for each time low. **Trial results** on the Admin page shows these numbers.

| Watch | Good sign | Stop and fix it if |
|---|---|---|
| Ready on time | At least 8 in 10 orders | Fewer than 6 in 10 |
| Not collected | Fewer than 1 in 20 | More than 1 in 10 |
| Rejected by the outlet | Fewer than 1 in 20 | More than 1 in 10 |
| The vendor | Wants to continue | Goes back to taking orders on paper |

These numbers are our starting guess. Change them once you've seen a normal week.

If something goes wrong during a rush, tap **Pause new orders** first, then look for the cause.
