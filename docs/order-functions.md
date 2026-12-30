# Order functions

The website reads tables directly, but it can only change an order through these functions. They run in Postgres and check the person who is asking.

Nomu has no public API. This page is for people working on the code.

## `place_order`

Creates an order and returns its id.

| Input | Meaning |
|---|---|
| `p_outlet_id` | The outlet |
| `p_slot_start` | The start of the pickup time |
| `p_items` | `[{"menu_item_id": "…", "quantity": 2}]` |
| `p_expected_total` | The total the student saw, in paise. The order is refused if the real total is different |
| `p_request_id` | A new UUID for each cart. Sending the same one again returns the first order |

| Error | Why |
|---|---|
| Please log in to place an order | Not logged in, or blocked |
| Please reload the page and try again | `p_request_id` is missing |
| Your cart is empty | No items |
| Quantity must be between 1 and 50 | A quantity is out of range |
| Sold out: … | An item is switched off |
| Something in your cart is no longer on the menu | An item was deleted, or belongs to another outlet |
| Prices have changed | The total doesn't match the menu |
| That pickup slot is no longer available | Closed, paused, full, in the past, or more than 6 days ahead |
| That pickup slot just filled up | Someone else took the last place |
| This order needs … minutes to prepare | The time is too soon |
| You already have 2 upcoming orders | The limit for one student |
| You have placed 10 orders in the last hour | The hourly limit |

## `update_order_status`

Moves an order to its next step. Inputs are `p_order_id` and `p_status`.

| From | To | Who |
|---|---|---|
| `PLACED` | `CANCELLED` | The student |
| `PLACED` | `ACCEPTED`, `REJECTED` | The outlet's vendor |
| `ACCEPTED` | `PREPARING`, `REJECTED` | The outlet's vendor |
| `PREPARING` | `READY`, `REJECTED` | The outlet's vendor |
| `READY` | `COLLECTED`, `UNCOLLECTED` | The outlet's vendor |

Any other change is refused. `COLLECTED` also marks the order as paid. Cancelling or rejecting gives the pickup place back.

## The others

| Function | What it does | Who can call it |
|---|---|---|
| `available_slots(outlet, date)` | Free pickup times on a date | Everyone |
| `first_slots()` | The first free time at each outlet | Everyone |
| `set_outlet_paused(paused)` | Pauses or resumes an outlet | Its vendor |
| `answer_on_time(order, on_time, comment)` | Saves one answer for a collected order | The student who ordered |
| `save_push(endpoint, p256dh, auth)` | Turns on notifications for this device | Anyone signed in |
| `trial_results()` | Totals for the last 14 days, without names | Admins |
| `expire_orders()` | Closes forgotten orders | Only the scheduled job |
