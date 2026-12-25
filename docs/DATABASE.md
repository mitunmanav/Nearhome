# Database

Supabase Postgres. Files in `supabase/migrations` are the source of truth.

## Tables

| Table | Holds |
| --- | --- |
| `families` | Name and owner |
| `members` | Person, role (`parent`, `child`, `grandparent`), language, what the child calls them, linked sign-in |
| `invites` | Hash of the link's secret, person, expiry, when it was opened or replaced |
| `consents` | Who agreed to what, and when. `recording` is noted when a grandparent opens their link |
| `stories` | Status, recording path, transcript, stop point, approval |
| `cards` | Order, original text, English, start and end second |
| `words` | Word, how to say it, meaning, start and end second |
| `usage_events` | What was used, for which story, estimated cost |
| `private.limits` | One row: 3 stories a family a day, ₹60 a day for the whole app, 3 families for one parent |

Still to add: questions, calls, drawings.

## Who may do what

Row level security is on for every table. Someone outside the family can read and change nothing.

| | Parent | Grandparent | Child |
| --- | --- | --- | --- |
| See family members | Yes | Yes | Yes |
| Make links | Yes | No | No |
| Read stories | All | All in the family | Approved ones |
| Add or change a story | Yes | Own stories | No |
| Approve | Yes | No | No |
| Remove a story | Yes | Own stories | No |
| See usage | Yes | No | No |

A visitor who is not signed in can do one thing: look up a private link with its full secret, and see first names.

## Functions

Work that needs more rights lives in the `private` schema, which the API does not expose. Thin functions in `public` call it.

- `create_family`, `create_invite`, `peek_invite`, `accept_invite`
- `claim_story`: one phone at a time
- `save_story_cards`: saves cards, words and stop point together
- `reserve_usage`: checks limits and notes cost, once for each story

A private link works for 7 days and opens once. A new link cancels the old one, and moves the person to the new phone.

## Files

One private bucket, `family`, for sound and pictures up to 25 MB. Path: `<family id>/stories/<story id>/recording.<ext>`. Files open through signed addresses that stop working after an hour.

## Changing the database

1. Add a new file in `supabase/migrations`. Never edit one that has been applied.
2. For a new table: turn on row level security, write policies, and grant access by hand. The first migration takes all default access away.
3. Add tests for it in `supabase/tests/access.test.sql`. Try to break in as an outsider and as a child.
4. Run `npm run test:db`.
5. Update `src/lib/supabase/types.ts` to match.
6. Apply it, as [Deploy](DEPLOY.md#database-changes) shows. Then run Supabase's advisor. Its note that `private.limits` has no policy is intended.
