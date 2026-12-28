# Database

Supabase Postgres. Files in `supabase/migrations` are the source of truth.

## Tables

| Table | Holds |
| --- | --- |
| `families` | Name and owner |
| `members` | Person, role (`parent`, `child`, `grandparent`), language, what the child calls them, linked sign-in. `calls_off` for a grandparent who isn't to be called |
| `elder_phones` | A grandparent's phone number, if a parent added one, and when that phone said yes to Asha and to recorded calls. Nobody can write either by hand, and a changed number loses both. Kept apart, because every grandparent can read `members` |
| `family_phones` | The family's own phone number, for calls that Asha connects, and when that phone said yes to her. Only parents see it |
| `invites` | Hash of the link's secret, person, expiry, when it was opened or replaced |
| `consents` | Who agreed to what, and when. `recording` is noted when a grandparent opens their link. `child_drawing` is a parent's yes to drawings being described, with the time it was taken back. `child_voice` is the same for a child's own voice in "And then?". `connected_calls` is a parent's yes to calls that Asha connects and Sarvam records |
| `stories` | Status, recording path, stop point, path of the bedtime copy, approval. With `kind` set to `recipe`: a photo's path and size instead of a recording and stop point. The kind never changes |
| `story_transcripts` | What was said, word by word. Kept apart because it can hold the ending |
| `cards` | Order, original text, English, start and end second. For a recipe: `part` (`ingredients` or `step`) instead of seconds, and `unclear`, the pieces that were hard to read. `marked_at`: when the grandparent said that the computer heard it wrong |
| `words` | Word, how to say it, meaning, start and end second |
| `questions` | "And then?": which story, who asked, when, and when it was heard. `voice_path` and `voice_seconds` if the child recorded it. No words |
| `drawings` | A picture for a story: file path, width, height, who saved it, when. At most 10 for one story |
| `story_checks` | Two yes or no guesses about a story, and the stop point they were made for. No words |
| `drawing_words` | What a computer saw in a drawing, in the teller's language |
| `usage_events` | What was used, for which story, estimated cost, number of tries, and the family's owner. A later try has a row of its own with product `again`. Stays when the family is deleted. A visitor's try is a row with product `visitor` and no family or owner, so nobody can read it |
| `teasers` | "For grown-ups": up to 20 seconds of a grandparent's voice for the parents. Teller, file path, length, when it was sent and when a parent heard it. No words |
| `call_plans` | A parent's promise to call a grandparent at one moment (`timestamptz`), maybe for a teaser, and when it was cancelled |
| `good_times` | Parts of a grandparent's day when they are usually free (`morning`, `afternoon`, `evening`), and their time zone |
| `private.limits` | One row: 3 stories a day for one owner, ₹60 a day for the whole app, ₹20 of it at most for visitors, 6 tries for one item, 3 families for one parent. For the extras, a day and owner: 10 checks, 5 drawings, 3 recipes. For spoken setup: 5 a day for one parent, ₹6 for all of them. 8 people in a family. Recorded questions: 5 that wait in a family, 10 for one story. Teasers: 5 a day for one grandparent. The visitor gate: `gate_hash` (null until set), ₹4 a day for unproven visitors (₹60 before `20261227160000_small_rules.sql`), a burst of 25 uses in 10 minutes, 80 uses in 24 hours for one visitor, and a lasting budget of ₹1,00,00,000 from `budget_from`. The phone helper: ₹100 a day, 3 calls in 10 minutes and 6 in 24 hours for one number, 2 connected calls in 24 hours for one family, and what calls leave for story cards: ₹25 a day and the last ₹500 of the budget. These are the numbers of a new copy. A site can change its own row |
| `private.visits` | One row for each allowed visitor use: the daily visitor key, the product and the time. No internet address. Kept for at most two days |
| `private.pauses` | A visitor key, the time its pause ends and how many pauses it had that day. Kept for at most two days |
| `private.phone_calls` | One row for each call with the phone helper: a code of the number or `hidden`, mode, state, start, end, seconds and its cost note. For a call that was connected: when, and the code of the family's phone. No number and no words. Rows older than 30 days are deleted by the next calls, 200 at most each time |
| `private.phone_never` | Codes of phones that said "stop" |
| `private.unproven_uses` | Which `public.usage_events` rows came from a missing or wrong gate, so the small unproven pot can be counted |

Calls between two phones leave no trace in the database. Only calls with the phone helper are noted, as above.

## Who may do what

Row level security is on for every table. Someone outside the family can read and change nothing.

| | Parent | Grandparent | Child |
| --- | --- | --- | --- |
| See family members | Yes | Yes | Yes |
| Add a child or grandparent, change names and languages | Yes | No | No |
| Make links, switch them off, sign a phone out | Yes | No | No |
| Delete the family | Its owner | No | No |
| Read stories | All | All in the family | Approved ones |
| Read cards and words | All | All in the family | Up to the stop point |
| Read what was said | Yes | Own stories | No |
| Open the full recording | Yes | Own stories | No |
| Open the bedtime copy | Yes | All in the family | Approved ones |
| Make the bedtime copy | Yes | No | No |
| Add or change a story | Yes | Own stories. Once it is ready: only the stop point, before approval | No |
| Correct cards and words | Yes | No | No |
| Say that the computer heard a card wrong | No | Own stories | No |
| Approve | Yes | No | No |
| Remove a story | Yes | Own stories | No |
| See questions | Yes | Yes | Yes |
| Ask "And then?" about an approved story | As themselves | No | As themselves |
| Record that question in one's own voice | With a yes for every child | No | With a yes for this child |
| Open a recorded question | Yes | Of own stories, while the yes stands | What this phone sent, while the yes stands |
| Agree that a child's voice is recorded, or take it back | Yes | No | No |
| Mark a question heard | No | About own stories | No |
| See drawings | Yes | Yes | While the story is approved |
| Add a drawing to an approved story | As themselves | No | As themselves |
| Remove a drawing | Yes | Only with their own story | No |
| See the guess about a story | Yes | No | No |
| Agree that drawings are described, or take it back | Yes | No | No |
| Read what a computer saw in a drawing | Yes | For own stories | No |
| Add a recipe, or change its cards before approval | Yes | Own recipes | No |
| See a recipe, its cards and photo | All | All in the family, including every recipe photo | Approved ones |
| Use a grandparent's call line | Yes | Their own | Yes |
| Switch calls off or on | Yes | No | No |
| Read a grandparent's phone number | Yes | No | Yes |
| Add, change or remove it | Yes | No | No |
| See, add, change or remove the family's own phone number | Yes | No | No |
| Let Asha connect calls, or take it back | Yes | No | No |
| Hear a teaser | Yes | Their own | No |
| Send a teaser | No | As themselves, while calls are on | No |
| Mark a teaser heard | Yes | No | No |
| Remove a teaser | Yes | Their own | No |
| See call plans and good times | Yes | Their own | No |
| Make or cancel a call plan | Yes, while calls are on | No | No |
| Set good times | Yes | Their own | No |
| See usage | Yes | No | No |

A visitor who is not signed in can do three things: look up a private link with its full secret and see first names, note a try of their own story or recipe, and use a call line named `try:<random id>`.

**A parent starts a family without an email or password.** Their browser gets a Supabase anonymous sign-in. A guest who has no family yet may make one, become its parent and use spoken setup. A guest who already belongs to a family came in through a private link as a child or grandparent and may not start a family or spend money for one. `create_family` checks this behind a lock for that parent, so two taps at once can't make two families. The family belongs to that browser; if its data is cleared, it can't be opened again.

**Approval and the bedtime copy go together.** A trigger on `stories` refuses approval without `kid_audio_path`. If the stop point moves and no new copy comes with it, the trigger clears both, so the child never hears an old cut.

**A recipe has no secret, but it needs a look.** The same trigger refuses to approve a recipe without cards, or with a card that still holds something in `unclear`. An approved recipe can't be changed until a parent takes it out. Recipes can't be asked about, drawn or played at bedtime.

**A guess never blocks.** Nothing in the approval looks at `story_checks`. Only a parent may write or read it, so the parent's page asks for the check, not the grandparent's phone.

**A yes for drawings** is asked in the database at each step: before money is reserved, when words are saved and when their sound is saved. If a child's phone saved the drawing, that child's yes counts. Otherwise nobody knows whose it is, and every child in the family needs one.

**The text of a story is a parent's, once its cards are made.** Before, a grandparent could rewrite cards and title by hand, even of an approved story, and the child would have seen it. Now cards and words can be written only while the story isn't ready, or by a parent. Waiting for the approval would be too late, because the text could change under a parent's open page. `save_story_cards` works once, so a slow second run can't write over a correction. A correction never moves a card, so what comes after the stop point stays hidden.

**One waiting question for a story.** A unique index refuses a second one, so asking twice or on two screens is harmless. Once it is heard, the family may ask again. Nobody can change or remove a question by hand. Questions go when their story or their asker is removed.

**Drawings: row first, then file.** The row names one exact file, and the file rule accepts only a file that the person's own row names. So the cap of 10 rows is also the cap for files, and nobody can fill the storage by hand. A trigger counts after each new row and holds a lock for that story, so two phones take turns. Counting files in a storage rule would not be safe, because Supabase checks the rule first and writes the file later. If sending stops in between, a row without a picture stays. Only a parent sees it, and can clear it away.

- Nobody can change a row or overwrite a file. [Supabase asks only for `INSERT`](https://supabase.com/docs/guides/storage/security/permissions) when a file is uploaded without `upsert`.
- A teller may empty the folder of their own story, because they may remove the story. By hand they could therefore remove a drawing's file and keep the story. The app doesn't offer it.

**A recorded question: the same, row first, then file.** The row names one exact file, and only while a parent's yes stands. A trigger counts under a lock. Between a yes that is taken back and the deletion of the files, the file rules already refuse everyone but parents.

**Teasers: row first, then file, like a drawing.** The row names one exact file under `<family>/teasers/`, and only its teller can send that file. Children have no policy at all on the three new tables. Unlike story files, a grandparent can't open what lies under `teasers/`, except their own. A trigger counts 5 a day for one teller, by the day in India, under a lock. A removed teaser no longer counts, but its file goes with it, so the storage can't fill. Nobody can change a teaser but its `heard_at`, or a plan but its `cancelled_at`. A plan must be for the next two weeks, for a grandparent of the family who may be called, and a teaser named in it must be theirs. Deleting a family takes all three with it, and `emptyFolder` already walks `teasers/`.

**A phone is out when `members.user_id` is empty.** Every rule looks there, so it works with the next request. The sign-in account itself stays, without a family.

**The call line** is a private Realtime channel named `call:<member id>`. Two policies on `realtime.messages` ask `private.may_use_call`, for listening and for speaking. A topic that isn't exactly in this form is refused.

- Realtime asks only when a phone joins, or gets a new sign-in token, and keeps the answer until then. So after calls are switched off, or a person moves to a new phone, an open page can stay on the line until its token is renewed, an hour at most by default. New pages are refused at once.
- Supabase owns `realtime.messages` and has row level security on already. A migration that turns it on again fails.
- The rules only guard private channels. Turn off public ones too, as [Deploy](DEPLOY.md#calls) shows.

## Functions

Work that needs more rights lives in the `private` schema, which the API does not expose. Thin functions in `public` call it.

- `create_family`, `create_invite`, `peek_invite`, `accept_invite`
  - `peek_invite` shows the names of a link until it is opened, and after that only to the phone that opened it
- `add_person`: a child or a grandparent, never a parent. Two phones take turns, so the cap holds
- `cancel_invite(target_member)`: switches off a link that nobody opened
- `sign_out_phone(target_member)`: takes the phone and all links away. Not for a parent
- `delete_family(target_family, typed_name)`: only for the owner, only with the right name, and only once no file of the family is left (`files_left`). It is the only way to delete a family, because deleting the row by hand would leave the files behind
- `save_story_card`, `save_story_word`: a parent's corrections
- `mark_card(card, heard_wrong)`: the grandparent's "This sounds wrong". It changes no text
- `set_voice_consent(kid, agreed)`, and `voice_agreed(asker)` to ask it
- `claim_story`: one phone at a time
- `save_story_cards`: saves cards, words and stop point together, for a story that isn't ready yet
- `hear_question(question)`: marks a question heard, now. Only the grandparent who told the story may call it. A second call changes nothing
- `reserve_usage(item, product_name)`: call it before every paid run. The first call checks the daily limits, the lasting budget and notes the cost. Later calls count a try, and after 6 it refuses
- `save_recipe_cards`: saves what was read from a recipe
- `save_recipe_card(card, new_text)`: a grown-up says what one card says. That clears its `unclear` and its English. A whole recipe has 1,500 letters at most
- `save_recipe_english`: adds English to cards whose text hasn't changed since
- `set_drawing_consent(kid, agreed)`, and `may_describe(drawing)` to ask it
- `reserve_visit(product, visitor, gate)`: call it before any visitor's paid use. `product` is `try`, `recipe`, `voice`, `questions` or `practice`, with the same cost and units as before (₹2, ₹4.71, ₹1.42, ₹3, ₹8.26). `visitor` is the server's 32-hex daily key and `gate` is the server's gate key; the address itself is never sent or stored. It answers `ok`, `limit_visitors`, `limit_app`, `limit_budget` or `limit_pause`, and raises `unknown_product` for anything else. It writes a usage row and a visit only for `ok`
  - With the right gate and a 32-hex visitor, a running pause answers `limit_pause`. 25 uses in 10 minutes write a 30 minute pause, doubling for each further pause that day, up to 6 hours. 80 uses in 24 hours write a pause until the next midnight in India
  - With a missing or wrong gate, the use is unproven. All unproven uses together share ₹4 a day (₹60 before `20261227160000_small_rules.sql`) once `gate_hash` is set, inside the visitors' pot, then `limit_visitors`, and they can never write a pause
  - Then the visitors' pot (₹20 a day), the app's day (₹60) and the lasting budget (₹1,00,00,000 from `budget_from`) are checked
  - Each call deletes at most 200 visits and 200 pauses older than two days. `private.limits.gate_hash` is the sha256 hex of the server's gate key, made from `NEARHOME_SECRET`; `private.gate_ok(text)` checks it without saying why not
- `phone_start(gate, number, number_key, call, connect)`, `phone_answer(gate, number_key, call, answer, connect)`, `phone_end(gate, call, seconds, state)`: for the phone helper, called by our server without a session. All refuse with `not allowed` without the right gate, and there is no small pot here
  - `phone_start` answers what to say. Everybody hears the sample story (`demo`), except a grandparent's phone that said yes, with the saved number and its code both the same: `question` with the oldest question that waits, or `hello`. After 3 calls in 10 minutes or 6 in 24 hours from one number, or with an empty pot, the mode is `busy`. Hidden callers share one key with ten times these numbers. `call` changes nothing today
  - It notes 3 minutes (₹13.81), or 1 minute (₹4.61) for `busy`, as product `phone` without a family, inside ₹100 a day for the phone, the app's day and the budget, under the same lock as the others. Calls never touch the visitors' pot, `cards_kept_paise_per_day` of the app's day and `cards_kept_paise` of the budget, whoever comes first
  - `phone_answer` keeps a "stop" for the phone that the call belongs to. It takes back every yes of that phone, in every family. `recorded` notes a grandparent's yes to recorded calls, if their phone said yes before. A plain `yes` changes nothing yet
  - With `connect` set, `phone_start` gives `connect_to`, the family's number, if `private.connect_to` finds every yes, the hour (9:00 to 20:00 in India) and a free one of 2 calls a day. It is the one place where a number leaves the database. `phone_answer` with `connect` checks all of it again and notes 15 minutes (₹21.24) before it says true. A yes that was taken back in between counts
  - `phone_end` closes a call once and corrects the cost to the started minutes, never upward. A call that never connected costs nothing. Without a length the noted cost stays, and so does the note for a connected call. In `question`, 15 seconds on the line mark the question heard
- `set_connect_consent(target_family, agreed)`: a parent's yes to connected and recorded calls, or taking it back
- The five old functions `reserve_visitor_try`, `reserve_visitor_recipe`, `reserve_visitor_voice`, `reserve_visitor_questions` and `reserve_visitor_practice` (public and private) are closed by `20261227140100_guard_close.sql`, which is applied only after the new site is live.

**A copied public key can't empty the pot.** Without the server's `NEARHOME_SECRET`, a caller can only use the small unproven pot (₹4 of the visitors' ₹20 a day, once `20261227160000_small_rules.sql` is applied). It costs no money without our server, because only our server can call Sarvam, and the sample family keeps working. With the gate, one visitor's burst gets a pause and another visitor can still go on.

**The caller never says what something costs.** Any signed-in person can call these functions by hand, so `reserve_usage` finds the item, checks who is asking and works out the cost itself. For a new paid product, add a branch to its `case`, and the product's name to `types.ts`.

**Spoken setup has no family yet,** so the signed-in parent pays, and its item is a new id for each recording. A guest who already belongs to a family (a phone that came through a private link as a child or grandparent) is refused. A guest without a family is a parent who is just starting. Because anyone can start a family, all parents share a small pot of ₹6 a day.

Refusals: `limit_family`, `limit_app`, `limit_story`, `limit_visitors`, `limit_setup`, and `no_consent` for a drawing. The daily count goes by the family's owner, across all their families, deleted ones too.

A private link works for 7 days and opens once. A new link cancels the old one, and moves the person to the new phone.

## Files

One private bucket, `family`, for sound and pictures. Files open through signed addresses that stop working after an hour. New stories and recipes are checked against storage caps before their row is inserted (100,000,000 bytes for one family, 800,000,000 bytes for the whole bucket); upload insert policies also cap recording audio at 8 MiB, recipe JPEGs at 2 MiB and bedtime WAV copies at 19,200,044 bytes. Exact counting, limits, risks and rollout are in [Uploads](UPLOADS.md).

- `<family id>/stories/<story id>/recording.<ext>`: the full recording (or chosen sound file), `.mp3`, `.m4a`, `.wav`, `.webm` or `.ogg`
- `<family id>/stories/<story id>/bedtime-<random>.wav`: the child's copy, up to the stop point
- `<family id>/stories/<story id>/drawing-<drawing id>.webp` or `.jpg`: a drawing
- The same name with `.mp3`: what can be seen in that drawing, as sound. Only the teller opens it in the app
- `<family id>/stories/<story id>/question-<question id>.webm`, `.m4a` or `.ogg`: a question in the child's own voice
- `<family id>/stories/<story id>/recipe.jpg`: the photo of a recipe. The child can open it once the recipe is approved
- `<family id>/teasers/<teaser id>.<ext>`: a teaser. Parents and its teller open it. The teller or a parent removes it, file first

**Emptying a folder** needs care: Supabase lists 100 entries at a time and one level only, and leaves out files that it may not remove without an error. `src/features/story/folder.ts` walks all of it and looks again afterwards. Use it, and don't list by hand.

File rules look at the story row, so remove files before the story. A grandparent who removes their own story may remove every file in its folder, drawings too.

A grandparent can open the full recording and recorded question only of stories they told, plus recipe photos of the family. Approved bedtime copies, drawings and their own teasers stay open as before; parents open everything.

## Changing the database

1. Add a new file in `supabase/migrations`. Never edit one that has been applied.
2. For a new table: turn on row level security, write policies, and grant access by hand. The first migration takes all default access away.
3. Add tests for it in `supabase/tests/access.test.sql` (or a new `*.test.sql`). Try to break in as an outsider and as a child.
4. Run `npm run test:db`.
5. Update `src/lib/supabase/types.ts` to match.
6. Apply it, as [Deploy](DEPLOY.md#database-changes) shows. Then run Supabase's advisor. Its note that `private.limits` has no policy is intended.
