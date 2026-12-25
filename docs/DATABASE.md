# Database

Supabase Postgres. Files in `supabase/migrations` are the source of truth.

## Tables

| Table | Holds |
| --- | --- |
| `families` | Name and owner |
| `members` | Person, role (`parent`, `child`, `grandparent`), language, what the child calls them, linked sign-in. `calls_off` for a grandparent who isn't to be called |
| `invites` | Hash of the link's secret, person, expiry, when it was opened or replaced |
| `consents` | Who agreed to what, and when. `recording` is noted when a grandparent opens their link |
| `stories` | Status, recording path, stop point, path of the bedtime copy, approval |
| `story_transcripts` | What was said, word by word. Kept apart because it can hold the ending |
| `cards` | Order, original text, English, start and end second |
| `words` | Word, how to say it, meaning, start and end second |
| `questions` | "And then?": which story, who asked, when, and when it was heard. No words, since the question is a fixed sentence |
| `drawings` | A picture for a story: file path, width, height, who saved it, when. At most 10 for one story |
| `usage_events` | What was used, for which story, estimated cost, number of tries, and the family's owner. Stays when the family is deleted. A visitor's try is a row with product `visitor` and no family or owner, so nobody can read it |
| `private.limits` | One row: 3 stories a day for one owner, ₹60 a day for the whole app, ₹20 of it at most for visitors, 6 tries for one item, 3 families for one parent |

Calls leave no trace in the database.

## Who may do what

Row level security is on for every table. Someone outside the family can read and change nothing.

| | Parent | Grandparent | Child |
| --- | --- | --- | --- |
| See family members | Yes | Yes | Yes |
| Make links | Yes | No | No |
| Read stories | All | All in the family | Approved ones |
| Read cards and words | All | All in the family | Up to the stop point |
| Read what was said | Yes | Own stories | No |
| Open the full recording | Yes | All in the family | No |
| Open the bedtime copy | Yes | All in the family | Approved ones |
| Make the bedtime copy | Yes | No | No |
| Add or change a story | Yes | Own stories | No |
| Approve | Yes | No | No |
| Remove a story | Yes | Own stories | No |
| See questions | Yes | Yes | Yes |
| Ask "And then?" about an approved story | As themselves | No | As themselves |
| Mark a question heard | No | About own stories | No |
| See drawings | Yes | Yes | While the story is approved |
| Add a drawing to an approved story | As themselves | No | As themselves |
| Remove a drawing | Yes | Only with their own story | No |
| Use a grandparent's call line | Yes | Their own | Yes |
| Switch calls off or on | Yes | No | No |
| See usage | Yes | No | No |

A visitor who is not signed in can do two things: look up a private link with its full secret and see first names, and note a try of their own story.

**Approval and the bedtime copy go together.** A trigger on `stories` refuses approval without `kid_audio_path`. If the stop point moves and no new copy comes with it, the trigger clears both, so the child never hears an old cut.

**One waiting question for a story.** A unique index refuses a second one, so asking twice or on two screens is harmless. Once it is heard, the family may ask again. Nobody can change or remove a question by hand. Questions go when their story or their asker is removed.

**Drawings: row first, then file.** The row names one exact file, and the file rule accepts only a file that the person's own row names. So the cap of 10 rows is also the cap for files, and nobody can fill the storage by hand. A trigger counts after each new row and holds a lock for that story, so two phones take turns. Counting files in a storage rule would not be safe, because Supabase checks the rule first and writes the file later. If sending stops in between, a row without a picture stays. Only a parent sees it, and can clear it away.

- Nobody can change a row or overwrite a file. [Supabase asks only for `INSERT`](https://supabase.com/docs/guides/storage/security/permissions) when a file is uploaded without `upsert`.
- A teller may empty the folder of their own story, because they may remove the story. By hand they could therefore remove a drawing's file and keep the story. The app doesn't offer it.

**The call line** is a private Realtime channel named `call:<member id>`. Two policies on `realtime.messages` ask `private.may_use_call`, for listening and for speaking. A topic that isn't exactly in this form is refused.

- Realtime asks only when a phone joins, or gets a new sign-in token, and keeps the answer until then. So after calls are switched off, or a person moves to a new phone, an open page can stay on the line until its token is renewed, an hour at most by default. New pages are refused at once.
- Supabase owns `realtime.messages` and has row level security on already. A migration that turns it on again fails.
- The rules only guard private channels. Turn off public ones too, as [Deploy](DEPLOY.md#calls) shows.

## Functions

Work that needs more rights lives in the `private` schema, which the API does not expose. Thin functions in `public` call it.

- `create_family`, `create_invite`, `peek_invite`, `accept_invite`
- `claim_story`: one phone at a time
- `save_story_cards`: saves cards, words and stop point together
- `hear_question(question)`: marks a question heard, now. Only the grandparent who told the story may call it. A second call changes nothing
- `reserve_usage(item, product_name)`: call it before every paid run. The first call checks the daily limits and notes the cost. Later calls count a try, and after 6 it refuses
- `reserve_visitor_try()`: call it before a visitor's story is paid. It checks the visitors' pot and the app's limit, and notes ₹2, the most that one try can cost. So visitors have 10 tries a day together. Anyone may call it, signed in or not

**Anyone can empty the visitors' pot.** The function is open, so a stranger can call it by hand 10 times, and visitors can't try their own story until the next day. We accept that. It costs no money, because only our server can call Sarvam. It adds 10 rows at most. It can't touch a family's stories, daily stories or data, and at least ₹40 a day stay for families. The sample family keeps working.

**The caller never says what something costs.** Any signed-in person can call these functions by hand, so `reserve_usage` finds the item, checks who is asking and works out the cost itself. For a new paid product, add a branch to its `case`, and the product's name to `types.ts`.

Refusals: `limit_family`, `limit_app`, `limit_story`, `limit_visitors`. The daily count goes by the family's owner, across all their families, deleted ones too.

A private link works for 7 days and opens once. A new link cancels the old one, and moves the person to the new phone.

## Files

One private bucket, `family`, for sound and pictures up to 25 MB. Files open through signed addresses that stop working after an hour.

- `<family id>/stories/<story id>/recording.<ext>`: the full recording
- `<family id>/stories/<story id>/bedtime-<random>.wav`: the child's copy, up to the stop point
- `<family id>/stories/<story id>/drawing-<drawing id>.webp` or `.jpg`: a drawing

File rules look at the story row, so remove files before the story. A grandparent who removes their own story may remove every file in its folder, drawings too.

## Changing the database

1. Add a new file in `supabase/migrations`. Never edit one that has been applied.
2. For a new table: turn on row level security, write policies, and grant access by hand. The first migration takes all default access away.
3. Add tests for it in `supabase/tests/access.test.sql`. Try to break in as an outsider and as a child.
4. Run `npm run test:db`.
5. Update `src/lib/supabase/types.ts` to match.
6. Apply it, as [Deploy](DEPLOY.md#database-changes) shows. Then run Supabase's advisor. Its note that `private.limits` has no policy is intended.
