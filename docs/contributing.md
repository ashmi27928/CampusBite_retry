# Contributing

1. Fork the repository and create a branch.
2. [Run it on your computer](./local-development.md).
3. Make one focused change.
4. Run `npm run build` and `npm test`.
5. Open a pull request. Say what changed and why, and add a screenshot if people will see it.

## Rules that keep Nomu safe

- Put every new rule about orders, prices or permissions in the database, with a test. A check in the website is only there to help people.
- Never edit a migration that has already been run. Add a new one.
- Never commit `.env` files, keys, backups or anyone's personal details.

## Style

- Use the existing components and colours before adding new ones.
- Write short, plain sentences. Say what a button does: **Place order**, not **Submit**.
- Every page has to work at 320 pixels wide, with a keyboard, and with reduced motion.
