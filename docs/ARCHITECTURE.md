# Architecture

```mermaid
flowchart LR
  P[Parent's phone] --> N
  G[Grandparent's phone] --> N
  K[Child's phone] --> N
  N[Next.js on Vercel] --> D[(Supabase: database, sign-in, files)]
  N --> S[Sarvam]
  G -- recording --> D
```

One Next.js app is both the website and the small server behind it. Supabase holds people, stories and recordings. Only the server talks to Sarvam.

## Ideas that hold it together

- **The database decides who may see what.** The server acts as the signed-in person, so a mistake in a page can't open another family's stories. The app has no admin key. See [Database](DATABASE.md).
- **Grandparents and children have no password.** A private link ties their phone to one person in the family, through a Supabase anonymous sign-in. The link is spent by a tap, not by opening the page, because chat apps open links to draw a preview.
- **AI points, code decides.** Sarvam 105B picks sentence numbers and copies words. It never writes story text. Code then drops anything after the ending.
- **Every step is safe to repeat.** The phone picks the story's id, so sending twice makes one story.

## From recording to cards

```mermaid
stateDiagram-v2
  [*] --> uploading: phone makes the story
  uploading --> uploaded: recording is saved
  uploaded --> transcribing: speech job starts
  transcribing --> transcribed: words with times
  transcribed --> ready: cards, English, 3 words, stop point
  transcribing --> failed
  uploaded --> failed
```

1. The phone keeps the recording in its own storage, sends it straight to Supabase, then calls `POST /api/stories/<id>/work`.
2. That route answers at once and works in the background for up to 5 minutes.
3. `claim_story` makes sure only one phone works on a story at a time.
4. Each step saves its result. If the server stops halfway, an open story page starts the work again every minute.
5. A parent listens, moves the stop point if needed, and approves. Only then does it show in the child's room.

**Waiting is not failing.** When Sarvam has no key, no credit or no time, or a daily limit is reached, the story keeps its place and `error_code` says why. `src/features/story/status.ts` turns codes into words.

**Plan B.** If 105B's answer makes no sense, the story is split evenly into cards. If cards can't be made at all, a parent marks the stop point and uses the story by voice.

## Where code lives

```
src/app          pages and routes, kept thin
src/features     one folder for each part: family, record, story, kid
src/lib          Sarvam and Supabase clients, languages, settings
src/ui           shared buttons, fields, layout
supabase         tables, access rules, their tests, mails
tests            unit tests
```

Pages call features, features call lib. Never the other way.

| Address | For | What it does |
| --- | --- | --- |
| `/` and `/demo` | Anyone | Front page and sample story |
| `/start`, `/start/forgot`, `/confirm`, `/password` | Parent | Account, mail links, password |
| `/open` | Everyone | Sends each person to their own screen |
| `/home`, `/home/stories/<id>` | Parent | Family, links, checking a story |
| `/j/<token>` | Grandparent, child | Opens a private link |
| `/tell` | Grandparent, or a parent beside them | Records a story |
| `/kid`, `/kid/stories/<id>` | Child, or a parent | Story room and cards |
| `/setup-check` | Whoever runs the site | Says what is missing |
| `/api/stories/<id>/work` | The app | Turns a recording into cards |

## Good to know

- `src/proxy.ts` renews sign-ins. It is Next.js 16's name for middleware.
- Parents sign in, and links open, from the browser and not the server. Supabase counts tries by network address, and this way people don't share one.
- Phones can't jump to an exact second in a recorded file. `use-clip.ts` unpacks the sound first, then plays exact pieces.
- Phones open the share sheet only right after a tap. So making a link and sending it are two taps.
- `elder-text.ts` holds functions, so pass a language to client components, not the text.
