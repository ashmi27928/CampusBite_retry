# Order functions

The website reads tables directly, but it can only change orders, ratings and accounts through these functions. They run in Postgres and check the person who is asking.

Nomu has no public API. This page is for people working on the code.

## `place_order`

Creates an order and returns its id.

| Input | Meaning |
|---|---|
| `p_outlet_id` | The outlet |
| `p_slot_start` | The start of the pickup time |
| `p_items` | `[{"menu_item_id": "…", "quantity": 2}]` |
| `p_expected_total` | The total the student saw, in paise. The order is refused if the real total is different |
| `p_note` | A note for the kitchen, up to 140 characters |
| `p_request_id` | A new UUID for each cart. Sending the same one again returns the first order, unless that order is over |

| Error | Why |
|---|---|
| Please log in to place an order | Not logged in |
| Your account can't place orders right now | An admin blocked the student |
| You didn't collect 3 orders in 30 days | The no-show limit |
| Please reload the page and try again | `p_request_id` is missing |
| Your cart is empty | No items |
| Quantity must be between 1 and 50 | A quantity is out of range |
| Sold out: … | An item is switched off |
| Something in your cart is no longer on the menu | An item was deleted, or belongs to another outlet |
| … is sold out for that day, or only … left | The dish has a daily limit |
| … is limited each day | More than 5 of a dish with a daily limit |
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

Any other change is refused. `UNCOLLECTED` is allowed from 15 minutes after the pickup time. `COLLECTED` also marks the order as paid. Cancelling or rejecting gives the pickup place back.

## The others

| Function | What it does | Who can call it |
|---|---|---|
| `available_slots(outlet, date)` | Free pickup times on a date | Everyone |
| `first_slots()` | The first free time at each outlet | Everyone |
| `left_today(outlet)` | Portions left today of dishes with a daily limit | Everyone |
| `reject_order(order, reason)` | Rejects an order: `sold_out`, `busy`, `closing` or `other` | The outlet's vendor |
| `set_outlet_paused(paused)` | Pauses or resumes an outlet | Its vendor |
| `update_my_outlet(…)` | Changes hours, capacity, closed days, description and photo | Its vendor |
| `find_people(search)`, `set_blocked(…)`, `forgive_no_shows(…)` | Finds, blocks and forgives people | Admins |
| `help_inbox()`, `answer_help(…)` | Reads and answers help messages | Admins |
| `admin_changes(before)`, `crash_list()` | History and crash reports | Admins |
| `report_crash(page, error)` | Saves a crash, 5 a day for each person | Signed in |
| `my_outlet_feedback()` | Average stars and comments, without names | The outlet's vendor |
| `rate_order(order, stars, on_time, comment)` | Saves one rating for a collected order | The student who ordered |
| `outlet_ratings()` | Average stars of outlets that 10 or more students have rated | Everyone |
| `update_my_name(name)` | Changes your own name | Anyone signed in |
| `delete_my_account()` | Removes the person, keeps the outlet's orders | Anyone signed in, except admins |
| `ask_for_help(topic, message, order)` | Sends a help message, at most 5 a day | Anyone signed in |
| `save_push(endpoint, p256dh, auth)` | Turns on notifications for this device | Anyone signed in |
| `trial_results()` | Totals for the last 14 days, without names | Admins |
| `expire_orders()` | Closes forgotten orders | Only the scheduled job |
