# Working on Nearhome

Read [docs/STATUS.md](docs/STATUS.md) first. It says what works and what comes next. All docs are listed in [docs/README.md](docs/README.md).

## Before you push

```
npm run check      # leaked keys, types, style, unit tests
npm run build
npm run test:db    # if you touched supabase/
```

A push to `main` goes live, so push only what passes.

## Rules

- **Finish the main loop before extras.** Order is in the [plan](docs/PLAN.md).
- **Keep the product rules.** [They are here.](docs/PLAN.md#rules-that-must-not-get-lost) Above all: app and AI never tell the ending.
- **No keys in the repo**, in logs or in chat. Real values stay in `.env.local` and in your hosting settings.
- **No admin key in the app.** If a page can't read something, fix the access rule and add a test.
- **Check everything that comes from outside** with Zod: people, Sarvam, links.
- **Any paid call needs three things:** a time limit, a safe way to run twice, and a cost note through `reserve_usage`, or `reserve_visitor_try` for visitors. The one exception is [explained here](docs/SARVAM.md#cost).
- **Small files, plain names.** A comment says why, not what.
- **Words on screen** follow [Design](docs/DESIGN.md#words). A new grandparent text goes into every language in `elder-text.ts`.
- **Update docs in the same commit**, and move the line in Status.

Commit messages are one short line that says what changed.
