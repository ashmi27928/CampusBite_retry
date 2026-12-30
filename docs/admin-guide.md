# Admin guide

Admins see an **Admin** link in the menu, with a tab for each page below. The first admin is created during [setup](./setup.md#make-yourself-the-first-admin).

![The admin page with outlets, hours and vendors](./images/admin.webp)

## Add an outlet

Open **Add an outlet** at the top of the page and fill in the form. If the outlet closes after midnight, enter the real closing time, such as 02:00.

## Hours and capacity

Change them under the outlet and tap **Save changes**. **Orders per slot** is how many orders the kitchen can take for each 15-minute pickup time. Existing orders are not changed.

Vendors can also change these under **Settings**, along with closed days.

Enter the outlet's 14-digit **FSSAI licence** here too. Students see it on the outlet's page. Look the number up on the FSSAI website first, because Nomu only checks its length.

Change the opening time only when the outlet has no upcoming orders. It moves the pickup times, so new orders could be added on top of old ones at nearly the same time.

## Add a vendor

Enter their Google email under the outlet and tap **Make vendor**.

- If they have signed in before, they become a vendor straight away. They may need to reload the page.
- If not, they are listed as invited and become a vendor when they first sign in. The email can be from outside the college.

::: warning Check the spelling
Whoever owns that Google account gets access to the outlet's orders and menu.
:::

A person can be a vendor at one outlet. Adding them to another moves them.

## Remove a vendor

Tap **Remove** next to their email. They keep their account as a normal customer.

## Close an outlet

Switch off **Accepting orders**. The outlet disappears from the site for students. Its vendors can still finish the orders they have. For a short break, vendors can use **Pause new orders** themselves.

## See how the trial is going

Open the **Results** tab. For each outlet it shows, for the last 14 days:

- how many orders were collected, not collected, rejected, cancelled or expired
- orders for each day, and the busiest pickup times
- how many students said their food was ready on time, and their comments

It counts orders by pickup day, and never shows names or emails. The [launch checklist](./launch-checklist.md#first-two-weeks) says which numbers to watch.

## Block a student

1. Open **Users** and search for their name or email.
2. Tap **Block**. They can still log in and ask for help, but can't order. **Unblock** undoes it.

## Forgive uncollected orders

After 3 uncollected orders in 30 days, a student can't order for a while. If an outlet marked one by mistake, open **Users** and tap **Forgive**. This clears all of them for that student.

## Answer help messages

![A help message with an answer being written](./images/admin-help.webp)

Open **Help**. The longest waiting message is first.

- **Answer and mark solved** closes it. **Answer, keep open** is for when you still have to do something.
- The student gets a notification if theirs are on, and reads the answer on their Help page.
- Nomu marks messages waiting over 48 hours, or open for over a month. Those are the limits in India's e-commerce rules.

## See who changed what

**History** lists changes to roles, blocks, outlets and prices, and items added or deleted, with who made them. Nobody can edit it in the app.

## Look for crashes

**Problems** lists pages that crashed for signed-in people in the last 30 days, without saying who. If the same one keeps coming back, send it to a developer.
