# Uploads and storage limits

This page records what the upload screens accept, what the database protects, and what is still
not guaranteed. The code is the source of truth:

- Client checks: `src/features/record/audio-file.ts`, `src/features/recipe/limits.ts`,
  `src/features/recipe/photo-file.ts`, `src/features/draw/picture.ts`.
- Figures used by tests: `supabase/migrations/20261226120000_upload_limits.sql`.
- Refusals and retry behaviour: `src/lib/send-file.ts`, `src/features/record/tell.tsx`,
  `src/features/record/send.ts`, `src/features/recipe/add-recipe.tsx`, `src/features/recipe/send.ts`.

## What each screen accepts

### Family story: record or choose a sound file (`/tell`)

Parents and grandparents can record with the microphone or choose a sound file already on the
phone. Both paths share one preview, length check, draft, retry and send path. A phone recording
stops at 10 minutes. A chosen file must be:

| Check | Limit |
| --- | --- |
| Type | MP3 (`audio/mpeg`), M4A (`audio/mp4`), WAV (`audio/wav`), WebM (`audio/webm`), Ogg (`audio/ogg`) |
| Size | At most 8 MiB: 8,388,608 bytes |
| Length | At least 5 seconds, at most 600 seconds (10 minutes) |
| Content | Must decode on the phone before it becomes a draft; empty, unsupported and undecodable files are refused with a clear message before anything is saved or sent |

The chosen file is stored as-is under `<family>/stories/<story>/recording.<ext>` with the matching
canonical MIME type. It is not re-encoded on the phone. Limits are shown before the file picker
opens. An invalid choice never replaces an existing valid draft or its story id.

### How long a recording is

Before a recording goes to Sarvam, the server measures it in the sound itself. `src/lib/sound`
recognises the file by its first bytes and adds up what a player would play:

| File | What is counted |
| --- | --- |
| WebM and Ogg (Opus, Vorbis) | Every packet. A recording made in Chrome names no length at all |
| MP4 and M4A (AAC, Apple Lossless) | Every frame, in one piece or in fragments, and the times in the file |
| MP3 | Every frame |
| WAV | The bytes of sound that are there |

A family's story of up to 10 minutes (and one more for a phone that stops late), and 30 seconds of a
visitor's story or of names said aloud, go on. The measured length of a family's story is saved
before its cost is noted. A longer sound, or one whose length can't be told, goes nowhere, and the
person reads what to do. A message for grown-ups never goes to Sarvam, so there the length is only
shown.

### Story or recipe saved on the phone after tapping Send

A draft that was tapped to send stays in browser storage with its id. If the send fails because
the internet dropped, it is tried again when the page opens, is shown again, or the internet comes
back (never on a timer). A server refusal (storage quota, RLS, size, or another permanent refusal)
stops that automatic retry: the draft stays on the phone with `wanted: false`, the screen says
what to do, and the same id can be sent again by tapping Send after room is freed. The database
treats an insert of an existing story or recipe id as a duplicate key, even when storage is full,
so a retry can never turn into a second row or a false quota error.

### Visitor story (`/demo/try`)

A visitor can record, choose a file, or use Nani's sample recording (`public/sample/try-nani.mp3`). All three use the existing visitor limits:

| Check | Limit |
| --- | --- |
| Type | The same five speech types above |
| Size | At most 1,500,000 bytes |
| Length | 5 to 28 seconds inclusive (client-decoded before preview) |
| Preview | Shown before the explicit "Make my cards" tap; choosing a file never sends automatically |
| Storage | The server keeps nothing: the request body goes only to the server, which sends it to Sarvam; no Supabase row or file is written for visitor media. The browser keeps the story, its sound and its drawing so the visitor can go on to bedtime, call, drawing and the family book, and "Take my story out" removes them |

Server safeguards in `POST /api/try`: non-empty body, `readUpTo` stops at 1,500,000 bytes,
type and language allow-lists, the database reserves one visitor try inside the existing daily
visitor and app spend pots before Sarvam is called, and Sarvam receives a single short-call
request. The browser checks the duration limit. The server measures the length again in the sound
itself (`src/lib/sound`), and sends nothing longer than 30 seconds or of unknown length.

### Recipe photo (`/recipes/new` and `/demo/recipe`)

Both screens keep "Take a photo" (camera capture) and "Choose a photo" (existing photo of an
already written recipe). Limits are shown before either picker:

| Check | Limit |
| --- | --- |
| Input type | JPEG, PNG, WebP, HEIC or HEIF (must decode in the browser) |
| Input size | At most 12 MiB: 12,582,912 bytes |
| Input content | Non-empty; checked before image decode or canvas work |
| Output | A re-painted JPEG, metadata stripped (canvas re-encode), at most 2 MiB: 2,097,152 bytes |

`photoPicture` paints the decoded image upright on a white canvas, at most 2,400 pixels on the
longest side. If the JPEG is over 2 MiB it first lowers JPEG quality (0.85 down to 0.55) and then
scales down (to 0.42× at the smallest, about 1,008 pixels on the longest side), trying to keep
handwriting legible. If it still cannot fit, the choice is refused with an actionable message.
Only the cleaned JPEG is kept, sent or stored; the original photo is never copied. An invalid
replacement choice leaves an existing prepared photo and its recipe id untouched.

For a visitor recipe, `POST /api/try/recipe` accepts only `image/jpeg`, enforces the 2 MiB
body cap through `readUpTo`, rejects empty bodies, and reserves the existing visitor recipe try
before Sarvam is called. It stores nothing.

## Family storage quota

Defaults live in `private.limits` and are deliberately conservative for the Supabase free plan:

| Limit | Bytes |
| --- | --- |
| One family | 100,000,000 |
| Whole app bucket `family` | 800,000,000 |

### When it is checked

A `BEFORE INSERT` trigger on `public.stories` (both stories and recipes) checks the quota before
the row exists. The client inserts the row first and uploads the file only after the row is
accepted, so the quota runs before any upload bytes can be sent. The trigger takes one
transaction-level advisory lock (`story_upload_storage`) so concurrent inserts see each other and
take turns; the lock is held only for the insert transaction, not for the upload.

A retry that inserts the same story or recipe id returns early from the quota check and reaches
the primary key, which reports duplicate key (`23505`). The clients already treat that code as
"row is already there" and continue to the safe file upload check.

### What is counted

For the whole bucket `family` and for the inserting family:

1. **Existing objects**: the sum of `metadata->>'size'` over every row in `storage.objects`
   with `bucket_id = 'family'`. A family's share uses the first path segment as the family id
   (`private.path_family`). This includes old rows, drawings, question voices, teasers, bedtime
   copies and anything else stored in the bucket. Metadata itself is only read; the migration
   never updates `storage` tables and installs no trigger there.
2. **Reservations for every story and recipe row**:
   - A story with no recording object yet reserves 8,388,608 bytes for its pending or abandoned
     upload. Once its recording object exists, actual storage bytes replace that reservation
     (the reservation becomes 0).
   - Every story row also reserves 19,200,044 bytes of bedtime WAV headroom: 10 minutes of
     16 kHz mono 16-bit WAV plus a 44-byte header. This stays even after a bedtime copy exists,
     because moving the stop point or re-approving uploads a new copy before the old one is
     removed (the real existing copy is also counted in existing objects).
   - A recipe with no photo object yet reserves 2,097,152 bytes. Once its photo object exists,
     actual bytes replace that reservation.
3. **The new row's own reservation**, using the same rules, is added to both totals before the
   insert is allowed.

The insert is allowed only when both `family total + new row <= family_storage_bytes` and
`app total + new row <= app_storage_bytes`. Otherwise the trigger raises
`storage_quota` (`P0001`, detail `family` or `overall`).

### Consequences

- From empty, a family can have at most 3 pending stories
  (3 × 27,588,652 = 82,765,956; a 4th would be 110,354,608) or 47 pending recipes
  (47 × 2,097,152 = 98,566,144); mixed rows follow the same formula.
- An abandoned `uploading` row keeps holding its reservation until the row is deleted, so
  unlimited new rows are impossible.
- Deleting a story or recipe row frees its reservation; deleting or cleaning up its object
  frees real bytes. The app empties the story folder before deleting the row, as before.
- Old saved rows are never blocked by this trigger: reads, updates and deletes continue even if
  a family is already over the new cap. Only new inserts are checked.
- The trigger does not change the existing daily processing limits (3 stories / 3 recipes per
  owner per day), app/visitor spend pots, roles or approval rules.

### Upload byte guards in storage RLS

The migration replaces three `INSERT` policies on `storage.objects`, keeping their existing
row-ownership and role rules and adding a size check from read-only `metadata.size`:

| Upload | Path row it must match | Maximum bytes |
| --- | --- | --- |
| Story recording | `stories.audio_path` (kind `story`) | 8,388,608 |
| Bedtime copy | parent-owned `stories` with `private.is_cut_path` | 19,200,044 |
| Recipe photo | `stories.photo_path` (kind `recipe`, unapproved) | 2,097,152 |

A null metadata or null `metadata.size` is allowed for Supabase's legitimate preflight row.
A non-null size must be a positive integer within the cap; zero, malformed or larger values are
refused. Other upload policies (drawings, question voices, teasers, drawing-word sound) are
unchanged and keep their row-count/ownership rules and the bucket's existing 25 MiB limit.

For new story rows the insert guard also accepts only the five supported speech MIME types and
requires the path extension to match (`mp3`, `m4a`, `wav`, `webm`, `ogg`). Old rows are not
revalidated.

## Refusals on the phone

- `storage_quota` and other permanent server refusals show an actionable message in the
  grandparent's language (or English for parents/visitors): free room by removing an old story or
  recipe, then tap Send again. The draft remains on the phone with the same id.
- The draft is marked as no longer wanted so reconnect/visibility listeners do not loop on a
  permanent error. Network failures still use the existing safe retry behaviour.
- Quota and permanent refusal detection lives in `src/lib/send-file.ts`.

## Remaining risks and limits

- **Metadata size is the only byte source available to RLS and the quota trigger.** Existing
  objects with null or malformed `metadata.size` count as 0 in the quota. Real Supabase storage
  sets this field on completed objects, but that is an external assumption; preflight rows are
  intentionally allowed with null metadata and are not counted until completed.
- **The overall cap counts bucket `family` only**, not other buckets or Supabase overhead. The
  free plan's 1 GB has roughly 273 MB left above the 800 MB cap for overhead and other usage;
  there is no promise that unrelated buckets, logs, metadata or database size fit in that gap.
- **Other uploads are not byte-capped by these policies.** Drawings, question voices, teasers and
  drawing-word sounds still rely on their existing per-row caps and the bucket limit; they do
  count as existing objects against a family's story/recipe quota once present.
- **Imported audio is checked by MIME/extension, size and browser decode, not server-side content
  sniffing.** A crafted client could store arbitrary bytes under an allowed audio type/path up
  to 8 MiB. It stays within the family's own quota, and nothing goes to Sarvam: the server first
  measures the length, as the next section says.
- **The demo duration window (5–28 s) is enforced in the browser.** The visitor route enforces
  type, language, non-empty body, 1.5 MB cap, spend caps and at most 30 measured seconds. A
  shorter file cannot exceed the reserved visitor cost or store anything.
- **HEIC/HEIF decoding depends on the browser.** The phone must be able to decode the chosen
  image; if not, the screen asks for another photo. Very dense or noisy pages can hit the 2 MiB
  floor and be refused rather than destroying the writing.
- **Canvas re-encoding removes metadata, not visible content.** What is visible on the paper is
  still sent to Sarvam, as the privacy page already says.
- **The advisory lock serializes new story/recipe inserts across the app.** It does not lock file
  uploads or other tables; insert rate is tiny (daily limits already cap paid work).
- **A family over the cap** can still read, update and delete old data, but cannot add new
  stories/recipes until enough rows/files are removed. There is no automatic cleanup of abandoned
  `uploading` rows; a parent can remove them from the family screens (as before).

## Rollout and sequencing

The migration `20261226120000_upload_limits.sql` is forward-only and does not edit any earlier
migration or existing data. Recommended order:

1. Deploy the app code first. It only uses already-existing tables, adds the five speech MIME
   types/paths that the old trigger already accepted by its extension regex, keeps files under the
   old limits, and understands `storage_quota` if it ever appears. With the old database it works
   as before.
2. Apply the migration in a quiet moment (or in the same release if the app is already deployed).
   It adds the two limit columns with defaults, the helper functions, the trigger and the three
   tightened storage insert policies in one transaction. No old row or object is modified.
3. Verify with `npm.cmd run test:db` on a disposable Postgres and check a throwaway family's
   story/recipe upload, preflight, retry and removal.

Rollback: the migration has no down migration. If a cap is wrong in an emergency, a database
owner can raise `private.limits.family_storage_bytes` / `app_storage_bytes` (private table, not
client-accessible) without touching data; reverting to old app code while the trigger remains
would show generic retry text for quota refusals and could cause automatic retries, so deploy the
quota-aware app code first and do not run old frontend code against the new trigger.

## Tests

- `tests/uploads.test.ts`: speech/photo type, size and length validation before decode, preview
  boundaries, quota/permanent error classification, same-id retry and recipe/story send helpers.
- `supabase/tests/uploads.test.sql`: default caps, pending/abandoned row reservations, exact
  recipe/story boundaries, same-id retry at cap, deletion freeing room, existing objects, actual
  recording bytes replacing the 8 MiB reservation while keeping WAV headroom, old rows readable
  and editable over quota, overall 800,000,000 boundary, supported/mismatched audio formats,
  storage RLS byte/preflight/role boundaries for recordings, recipe photos and bedtime copies,
  and no triggers installed on `storage.objects`.
- `tests/try.test.ts`, `tests/try-recipe.test.ts`: visitor limits and no-storage routes.
- `scripts/upload-smoke.mjs`: real Edge/Chromium interaction checks against the built site for
  the public demo upload screens, with file picking, preview, validation errors and no send or
  network write.
