# Database

The files in `supabase/migrations/` are the source of truth. All money is stored in **paise**, so ₹25 is `2500`.

| Table | What it holds | Who can read it |
|---|---|---|
| `profiles` | Name, email and role of each person | The person, and admins |
| `outlets` | Name, hours, capacity, licence number, and whether it's open or paused | Everyone, unless the admin has hidden it |
| `menu_categories`, `menu_items` | The menus | Whoever can see the outlet |
| `pickup_slots` | How many orders each booked time has | Nobody directly |
| `orders`, `order_items` | Orders, with the name and price at that moment | The student, and that outlet's vendors |
| `vendor_invites` | Emails that become vendors at their first login | Admins |
| `feedback` | Stars, on-time answers and comments | The student who wrote it. The outlet and admins see comments without names |
| `help_requests` | Help messages and answers | The person who wrote it, and admins |
| `admin_history` | Who changed roles, blocks, outlets and prices | Admins, through `admin_changes()` |
| `crash_reports` | Pages that crashed, for 30 days | Admins, through `crash_list()`, without the person |
| `push_subscriptions` | Phones that asked for notifications, at most 5 for each person | Their owner |
| `payments`, `pickup_tokens`, `notifications` | Not used yet | Nobody, or only their owner |

## Details worth knowing

- `orders.request_id` stops a repeated request from creating a second order.
- `order_items` copies the name and price, so changing a menu never changes an old order.
- `menu_items.daily_limit` counts portions for one pickup day. Nothing stores what is left: it's worked out from the orders, so cancelled ones give theirs back.
- Photos are files in the `photos` storage bucket, in a folder named after the outlet. `image_url` holds the path.
- `outlets.is_active` belongs to the admin, and `is_paused` to the vendor. A vendor can't reopen an outlet the admin closed.
- `profiles.is_active` is `false` for a blocked person.
- `orders.student_id` is empty once the student has deleted their account. Their name and note are cleared too.
- `orders.no_show_forgiven` stops an uncollected order from counting against the student.

## Change it

Add a new numbered file in `supabase/migrations/`. Don't edit one that has already been run. Write it so that running it twice is safe, because the tests run every file twice.
