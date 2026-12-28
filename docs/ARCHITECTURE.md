# Architecture

```mermaid
flowchart LR
  P[Parent's phone] --> N
  G[Grandparent's phone] --> N
  K[Child's phone] --> N
  N[Next.js on Vercel] --> D[(Supabase: database, sign-in, files)]
  N --> S[Sarvam]
  G -- recording --> D
  K <-- voice call --> G
```

One Next.js app is both the website and the small server behind it. Supabase holds people, stories and recordings. Only the server talks to Sarvam.

## Ideas that hold it together

- **The database decides who may see what.** The server acts as the signed-in person, so a mistake in a page can't open another family's stories. The app has no admin key. See [Database](DATABASE.md).
- **Nobody needs an email or password.** A parent starts a family through Supabase's anonymous sign-in, and the family belongs to that browser. If its data is cleared, or another browser opens Nearhome, the family can't be reached again. Grandparents and children join with a private link, also through anonymous sign-in; a guest who already belongs to a family may not start another or spend money for one. The link is spent by a tap, not by opening the page, because chat apps open links to draw a preview. Only accounts made before December 27, 2026 still sign in with an email and password, at `/start?have=account`.
- **The child's account can't reach the ending.** Hiding it on the page is not enough, since the child's phone can ask the database directly. So the child gets a separate sound file that stops before the ending, and the rules refuse the full recording, the transcript and later cards.
- **AI points, code decides.** Sarvam 105B picks sentence numbers and copies words. It never writes story text. Code then drops anything after the ending.
- **Every step is safe to repeat.** The phone picks the story's id, so sending twice makes one story. After an upload that failed, `src/lib/send-file.ts` asks for the size of the file that is there. The error itself proves nothing, since an answer can get lost after the file arrived.
- **What was tapped to send goes by itself.** The phone notes the tap beside the recording, drawing or photo. `src/lib/send-again.ts` tries when the page opens, when it is shown again and when the internet is back, never on a timer. One lock for each thing keeps two tabs from sending it at once.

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

1. The phone keeps the recording (microphone or a chosen MP3/M4A/WAV/WebM/Ogg file up to 10 minutes and 8 MiB) in its own storage, sends it straight to Supabase, then calls `POST /api/stories/<id>/work`. The row insert first passes the storage quota trigger: each new story reserves its audio slot and bedtime WAV headroom; a quota refusal shows what to remove and does not auto-retry. See [Uploads](UPLOADS.md).
2. That route answers at once and works in the background for up to 5 minutes.
3. `claim_story` makes sure only one phone works on a story at a time.
4. Each step saves its result. If the server stops halfway, an open story page starts the work again every minute.
5. A parent listens, moves the stop point if needed, and approves. Only then does it show in the child's room.

**The bedtime copy.** On approval, the parent's browser unpacks the recording, keeps start to stop point, and uploads it as WAV: mono, 16-bit, 16 kHz. Every phone plays WAV, it needs no extra library, and 10 minutes is about 19 MB. Path, stop point and approval are then saved in one step, so a lost connection changes nothing. Moving the stop point later makes a new copy and removes the old one. Code: `wav.ts`, `bedtime-copy.ts` and `letIn` in `actions.ts`, all in `src/features/story`.

**Waiting is not failing.** When Sarvam has no key, no credit or no time, or a daily limit is reached, the story keeps its place and `error_code` says why. `src/features/story/status.ts` turns codes into words. A refusal counts as a failure only while the recording is heard, or the photo of a recipe is read. After that it waits as `sarvam_refused`, and trying again starts from the saved text, so nothing is heard and paid for twice. One story gets 6 paid tries in all. After that it can still be used by voice.

**What a card shows.** 105B says which sentences go together, and which one matters most. A card plays all of its sentences, and shows as many as fit into 20 words, starting from the one that matters most. While there are fewer than 5 cards, a card with more than that is split into two. So about 100 words, or a minute of talking, are shown as a whole. In a longer story the cards show the main moments, and the voice has the rest. Code: `toSpans` in `src/features/story/shape.ts`.

**Plan B.** If 105B's answer makes no sense, the story is split evenly into cards. If cards can't be made at all, a parent marks the stop point and uses the story by voice.

**Story check.** When a parent opens a story that is ready, the page asks `POST /api/stories/<id>/check` once for each stop point. Prism gets the words before and after the stop point, and answers two questions with a number. Only two yes or no answers are saved, in a table that only parents can read. The parent can approve without waiting. Not checked: a story used by voice alone, and languages that Sarvam's text models don't know. The page then says so.

**Corrections.** On the review page a parent changes the text of a card, its English, or a word. On `/tell/stories/<id>` the grandparent reads their own cards, hears each piece, and can say that the computer heard it wrong. The app never says that the grandparent told it wrong. The recording and the times never change. Code: `card-texts.tsx` and `own-cards.tsx`.

## From a recipe photo to cooking

1. The phone paints the photo anew as JPEG, 2,400 pixels at most and at most 2 MiB (original input up to 12 MiB; metadata stripped, no original kept), saves the row and the file, then calls the same `/api/stories/<id>/work`. The same storage quota trigger reserves 2 MiB for a new recipe row before upload. That route looks at `kind`.
2. Document AI reads the page as a job. Its number is saved, so a later run goes on instead of paying again.
3. 105B points at lines: which one names the dish, where each card begins, and what was probably misread. Code copies the lines onto cards, so none can get lost, change or be added. When the paper numbers its steps from 1, the paper decides instead: each numbered line starts a step card, and the lines before the first number are ingredients (`cards.ts`).
4. What was hard to read goes into `unclear`. A family's cards with a doubt are not translated yet; a visitor's are, because a visitor is never asked about them. English is left out if its numbers differ from the original. After translation, for languages where `findLanguage(code).thinks` is true except English, 105B checks all cards together (`english.ts`), and its checked line is used only if it passes the same number, Latin-letter and length rules. A failed check keeps the translation and logs `recipe_english_unchecked`.
5. A parent sees photo and cards side by side, and answers each question from the paper. "Add the English" then translates what is missing, in one go.
6. After a yes, `/recipes/<id>` shows one card at a time in large text, and keeps the screen awake.

Code: `src/features/recipe`.

## From "And then?" to the grandparent

1. The child taps "Ask Nani". It shows as sent at once, and goes back if it wasn't. The database keeps one waiting question for each story.
2. The child's phone offers a WhatsApp message with the plain address `/open`. A closed page can't be told anything, so a person does it.
3. `/tell` shows the oldest waiting question. It looks for new ones when the page is shown again, and once a minute while it is open. It asks through a server action and not a page refresh, because a refresh without internet would leave the page while a story may be waiting on it.
4. The phone fetches the sound from `/api/voice/<language>` before the tap. The route needs no session, since it says one fixed sentence for each language, made once for everyone. Without a Sarvam key it answers 204, and the screen shows the words alone. Playing it to the end marks the question heard, but only on the grandparent's own phone. In the sample family, "Ask Nani" shows the same sentence and plays it on the tap.
5. While the microphone is on, questions are hidden and silent.
6. With a parent's yes the child can also ask in their own voice, but not on the bedtime screen. The phone sends row and file itself, see `send-voice.ts`. The grandparent then hears that recording. If it is missing or can't be played, the fixed sentence takes its place.

## The website call

Voice only, between two phones, with the browser's own WebRTC. Code: `src/features/call`.

```mermaid
sequenceDiagram
  participant F as Child or parent
  participant L as Private line
  participant G as Grandparent
  F->>L: ring, again and again
  L->>G: card with "Answer"
  G->>L: answer
  F->>L: accept, then offer
  G->>L: reply
  F-->>G: voice, straight between the phones
```

- **One line for each grandparent:** a private Supabase Realtime channel, `call:<member id>`. It carries ringing, answers, connection details and goodbyes, never sound. Every message is checked with Zod, and what doesn't fit is dropped. `line.ts` is the only file that knows Supabase, so tests bring their own line.
- **`steps.ts` is the whole call as one pure function:** state and event in, next state and messages out. `room.ts` does what the state asks for: microphone, connection, sound, ring.
- **The family side always makes the offer,** so two offers can't clash. If both call at the same moment, the family's call counts and both are connected.
- **Nothing depends on one message.** Ring, answer and offer repeat until they are answered. Connection details that come before their offer wait for it.
- **A drop** shows "Connecting again" and starts the connection once more, after 3 seconds. After 30 seconds without luck the call ends.
- **A third phone** hears "busy" from the phones in the call.
- **While a story is recorded** the grandparent's phone shows nothing, and tells the caller why. An answered call covers `/tell` without leaving it, so a story that wasn't sent yet stays.
- **A closed page can't ring.** The caller sends the plain address `/call` on WhatsApp and keeps waiting. After 45 seconds the screen suggests a normal phone call too. After 10 minutes it stops.
- **Visitors can call too.** `/demo/ring` runs the same call between two phones without an account. The first phone makes a random id, shows it as a QR code (`src/lib/qr.ts`) and plays the child. The second opens it and plays the grandmother. Either of them can call. The first phone shows two steps, "Open Nani's side on the other phone" and "Call". When the other phone says hello, step 2 becomes the strong one, and on a small phone the code makes room for it. The call button is never locked, because a hello can get lost. Here each side has one phone, so "Not now" on the child's phone ends the ringing too (`only` in `steps.ts`). In a family it doesn't, because another phone may still answer. Their line is `try:<id>` and opens no family's line. They get the relay too, only from our own page: `/api/call/relay?visitor=1` with `sec-fetch-site: same-origin`. The relay's own monthly limit caps it. The room's number stays after the `#` and never reaches the server. For the visitor's own story (`?mine`) both phones say "the storyteller", because only the browser that keeps the story knows the name. A third phone reads that two are already talking.
- **The grandparent can call at any time.** `/tell` has a "Call Meera" button under the record button, in their language, also when no question waits. It rings on `/kid` and `/call` of the child's side, if one of them is open.
- **A normal phone call** is a `tel:` link to the number in `elder_phones`, so a button phone can be called. If no phone of the grandparent has opened Nearhome, it is the main button, because a website call would reach nobody. Tapping it ends a website call that still rings. The page then offers to draw the ending. It can't know if the call took place. Numbers are read by `phone-number.ts`.
- **Relay:** `/api/call/relay` gives the phone a Metered password that works for 12 hours. Everyone shares one for 6 hours, so at least 6 hours are always left. It is kept in the server's lasting cache, because a new one needs up to 2 minutes before it works. Phones ask for it when a page with a call line opens, not when the call starts. Without a relay, a public STUN server from Cloudflare is used.
- **Taps:** microphone and sound start inside the tap, because iPhones demand it.
- **Calls off:** `calls_off` on a grandparent takes away call buttons, "Ask Nani" and the line itself.

When a call ends well, the family's side offers "Draw the ending". The address of the call can carry the story (`&story=<id>`). It counts only if it is an approved story of that grandparent. Otherwise the newest three are offered. Code: `endings.ts` in `src/features/draw`.

## The phone helper

Asha answers a phone number, for people without a smartphone. She is an agent in Sarvam's Voice Agents. Code: `src/app/api/phone`, `src/features/phone` and `src/lib/sarvam/phone.ts`.

```mermaid
sequenceDiagram
  participant C as Any phone
  participant A as Asha, at Sarvam
  participant N as Our server
  participant D as Database
  C->>A: rings the number
  A->>N: start, with the caller's number
  N->>D: phone_start, with a code of the number
  D-->>N: mode and the words
  N-->>A: what to say
  A-->>C: "You are Nani. And then?"
  A->>N: end, with the length
  N->>D: phone_end, corrects the cost
```

- **All settings or nothing.** `phoneSettings()` reads all of them in one place. If one is missing or odd, or `NEARHOME_SECRET` isn't set, no page speaks of a phone and every route answers 401.
- **Two locks.** Asha's tools show a token made from our secret. The database then asks for the gate, which only our server can make. A page can't call these functions, also not a parent's.
- **The number stops at our server.** The database gets a code of it (`phoneKey`) to count calls, and keeps neither the number nor a word that was said.
- **Asha gets only what she needs to say:** mode, first name of the child, what the grandparent is called, title and language. For everybody who didn't say yes to her, all of it is from the sample story. Names and titles go through `tidyName` and `tidyTitle`, because they end up in front of a language model.
- **When something fails, she is busy.** A call that nobody noted must stay short. "Stop" is tried three times.
- **She connects only after four yeses, and only where it is turned on.** `phoneConnect()` reads the settings: off, calls that come in, or both ways. One function in the database, `private.connect_to`, checks the parent, the family's phone, the grandparent and the yes to recorded calls, with the hours and the two calls a day. `phone_start` asks it and hands out the number, the only place where one leaves the database. `/api/phone/answer` with `connect` asks it again right before, notes 15 minutes, and only `ok: true` lets Asha connect. The page for it is `connect-calls.tsx`, for parents, and it isn't there without the setting.
- **What isn't built:** how a phone says its first yes. Nothing can write `agreed_at` today, so nobody is connected.
- **The help pages** mark what belongs to her with `onlyWithPhone`, `withPhone`, `withConnect` and `withoutConnect` in `src/features/help/text.ts`, so a site without a number doesn't speak of one.

## The drawing and the family book

- **A drawing is a list of strokes** on a sheet of 1280 by 1600, or the other way round. The screen only shows it larger or smaller, so turning the phone loses nothing, and undo leaves out the last stroke. An empty sheet turns with the phone. Once something is on it, it keeps its shape.
- **A photo is painted anew** at 1600 pixels or less, and only the paint is saved. So place and camera details never leave the phone.
- **Kept on the phone** in its own storage after each stroke, until it is saved. `src/lib/shelf.ts` does this for recordings, drawings and recipe photos.
- **Saving is safe to repeat.** The phone picks the drawing's id. First the row, then the file. If the answer got lost, the phone checks whether the picture can be opened. A changed drawing gets a new id.
- **The book** asks for all private addresses at once. Pictures load when they come near, voices on a tap. When an address is too old, picture and voice each ask for a new one by themselves.
- **The book plays only the bedtime copy,** for grown-ups too.
- **`/tell`** shows the newest drawing of the last 7 days, and looks once a minute like it does for questions. The phone remembers which one was opened, so the card goes away.

**Drawing read aloud.** Under a drawing of their own story, a grandparent finds a button if a parent agreed. `POST /api/drawings/<id>/words` asks the database, sends the picture to Gemma, translates the answer and has it spoken. Text and sound are kept with the drawing, so it is paid once. The consent is asked again between the steps. Code: `src/features/aloud`.

## For grown-ups

The same trick for the parent, who is the grandparent's own busy son or daughter. Code: `src/features/teaser`.

1. On `/tell`, a grandparent whose calls are on finds "Something for Priya". `/tell/teaser` records up to 20 seconds with the story's own recorder, listening and sending again: `useRecorder` with a shorter limit, `RecordingScreen`, `Listen`, `useSendAgain`. The phone keeps it in its own storage until it is sent. Row first, then file, as for a drawing. No Sarvam step: a teaser needs no text.
2. `/home` shows the newest teaser of each grandparent at the top, while it waits and for 3 days after it was heard. A teaser shows once its file is there. It plays with `useStorySound` and `useLockScreen` from bedtime, so it goes on with the screen locked. Played to the end, it is marked heard.
3. "Call now" opens the call screen, which offers the phone's own call where that is better. "Call later" offers the next three good times. A good time is a part of the grandparent's day (10 AM, 3 PM, 8 PM), worked out in their own time zone, then shown in the parent's (`times.ts`, no library). A tap saves a plan, then offers an `.ics` file made in the browser (`calendar.ts`) and a WhatsApp message in the grandparent's language.
4. `/tell` shows "Priya will call: Tomorrow, 8:00 PM" in the time of the grandparent's own phone, and three buttons for good times. Each tap saves them with that phone's time zone.
5. Calls off: no teaser button, no good times, no plan and no call buttons. A teaser from before still plays for the parent.

The sample is `/demo/grown-ups`. It sends nothing, and "Call now" leads to `/demo/ring`, the call between a visitor's own two phones. It plays Nani's 8-second sample note from `public/sample/note.mp3`, with a readable transcript. Linked from the grown-ups part of the front page (`/#grown-ups`).

## Spoken setup

On the family form a parent may say the names. The page sends up to 25 seconds of sound to `POST /api/setup/names`, entering as a guest first if there is no session yet. The route refuses only no session; the database decides who may spend money on names. Dictate writes them down, code keeps only what looks like a name or a known language, and the form is filled in. Nothing is saved until the parent does it. The recording is kept nowhere. Code: `spoken.ts`, `guest.ts` and `say-names.tsx` in `src/features/family`.

## The sample family

Code: `src/features/sample`. Its pages show the real screens with sample data, so a change to a real screen shows there too.

- **No key, no database, no sign-in.** Text is in `story.json`. The address of the voice and all times are in `voice.json`. While its `file` is `null`, nothing asks for a sound and no play button shows.
- **One sound file holds the story and then the 3 words.** Bedtime and the book get `until`, the second at which the story ends, so they never reach the words. A real story has no `until`: its bedtime copy simply ends there.
- **Asking and calling are pretend.** `pretend` on `Ask` leaves WhatsApp out and says that nothing is sent. With `aloud`, it shows the fixed "And then?" sentence in the story's language and plays Bulbul's sound on the tap. The call page rings nobody by itself. It asks who can be the grandmother, and gives three choices: somebody near (`/demo/ring`), nobody (the practice with Asha, only where it is set up), or a button phone. The last one opens in place and tells how a family calls it. The sample has no field for a number, and its only `tel:` link is the one to our own helper, on a site that has one.
- **One main button leads on.** Bedtime, story cards, call, drawing, family book, then "Now tell your own". The link carries `data-next` on every screen of the walk, and `tests/walk.test.ts` follows it through all six stories and checks every link on the way. At bedtime the main button changes when the voice stops: at "And then?" it calls the teller, and the cards stay one tap away. A neighbour who tried the app on Dec 27 never found the call from there. `tests/bedtime-end.test.ts` checks that screen.
- **Another story each time.** "Hear a story" on the front page and "Another story" at the end of a sample story open the next one that this browser hasn't heard, and start again after all six. The browser keeps the list under `nearhome-heard-stories`, and a story counts once its voice is started. Each link has a plain address too, so it works without JavaScript. Code: `next-story.ts` in `src/features/sample`.
- **The frame.** `SampleFrame` puts the logo and the five steps around every screen of the walk. Bedtime runs in it with `framed`: the screen says with `data-hush` when its buttons fade, and the frame fades with them. A family's own bedtime has no frame.
- **A visitor's drawing** goes into the browser's own storage, not to a server. A drawing of the sample story shows with it in the sample book; a drawing of the visitor's own story stays with that story in `/demo/book`. Both can be taken out there.

**A visitor's own story**, at `/demo/try`:

1. Two equal choices: "Use my voice" and "Use Nani's sample recording". A file is a quiet third. With "Use my voice" the page says what happens to the recording, and the microphone starts only after "I'm a grown-up and I agree". It stops by itself after 28 seconds.
2. "Make my cards" sends the sound as the body of one `POST /api/try`. The server takes five sound types (WebM, MP4, Ogg, MP3 and WAV) and at most 1.5 MB, and stops reading after that.
3. The server asks `reserve_visit`. Only after a yes does it call Sarvam: direct speech to text, then the same `makeCards` as for families.
4. The cards come back in the answer. Nothing is written to the database, to files or to logs. The story, its recording and its drawing stay in the browser, under `nearhome-my-story` and `nearhome-sample`. They are read from there each time, so a story taken out in one tab is gone in the others too. The visitor's own path carries them through `/demo/mine/story`, `bedtime`, `call` and `draw`, and into `/demo/book`, where the story comes first and "Take my story out" removes the story, its sound and its drawing. "Use Nani's sample recording" loads `public/sample/try-nani.mp3`, which ends before the ending. A story made from it is marked with `sampleVoice`, and then the book leaves out the sample crow, because it is the same story.

When Sarvam heard the recording but refused to make the cards, the answer is `no_cards`, not `refused`: the recording stays on the page, to be sent again, and Nani's sample recording is offered beside it.

A visitor's browser keeps no count of tries. The only limit is the shared visitors' pot in the [database](DATABASE.md#functions); when it is empty, the visitor is told “Visitors have used up today's tries”.

**No dead end.** When the day's tries are used up, Sarvam is slow, the microphone is refused or there is no second phone, the screen says so and links to the sample story (`way-on.tsx`), which needs only saved files.

**Pictures for a visitor's story.** `picturesFor` in `src/features/story/pictures.ts` chooses one place and up to two pictures per card from the English words of those cards only; `StoryPicture` in `src/features/sample/story-picture.tsx` puts them on the place.

## Where code lives

```
src/app          pages and routes, kept thin
src/features     one folder for each part: family, record, story, kid, ask, call, draw, book, aloud, recipe, sample, teaser, phone
src/lib          Sarvam and Supabase clients, languages, settings
src/ui           shared buttons, fields, layout
supabase         tables, access rules, their tests, mails
tests            unit tests
scripts          makes the voice of the sample family, looks for leaked keys
public/sample    its drawing, its sample story voice, the visitor sample recording and the grown-ups sample note
```

Pages call features, features call lib. Never the other way.

| Address | For | What it does |
| --- | --- | --- |
| `/` | Anyone | Front page and demo in one: the five steps, six stories, three things to try, where Sarvam works |
| `/demo` | Anyone | Leads to `/` with a temporary redirect (`next.config.ts`), because older posts link to it |
| `/demo/bedtime`, `/story`, `/call`, `/draw`, `/book` | Anyone | The sample family, step by step |
| `/demo/mine/bedtime`, `/story`, `/call`, `/draw` | Anyone with a story in this browser | The visitor's own story, step by step, with the family book at `/demo/book` |
| `/demo/try` | Anyone | Turn half a minute of your own story into cards and keep the story in this browser |
| `/demo/ring` | Anyone | A real call between a visitor's own two phones. `?story=<id>` keeps the names of another sample story, `?mine` those of the visitor's own |
| `/demo/grown-ups` | Anyone | The sample of "For grown-ups". Linked from the front page |
| `/demo/recipe/<id>` | Anyone | One of six sample recipes as cooking cards |
| `/demo/stories/<id>/bedtime`, `/story`, `/call`, `/draw` | Anyone | One of the other sample stories, step by step |
| `/how-it-works`, `/faq`, `/privacy` | Anyone | How to set up your own family, questions, privacy. The words are in `src/features/help` |
| `/start` | Parent | Start a family, without an email or password. `?have=account` shows sign-in for accounts made before December 27, 2026 |
| `/start/forgot`, `/confirm`, `/password` | Parent | Mail links and password for accounts made before December 27, 2026 |
| `/open` | Everyone | Sends each person to their own screen |
| `/home`, `/home/stories/<id>` | Parent | Family, links, checking a story |
| `/home/family` | Parent | People, links, phones, what a parent agreed to, deleting the family |
| `/recipes/new` | Grandparent, or a parent with `?for=<member id>` | Adds a recipe from a photo |
| `/home/recipes/<id>` | Parent | Compares a recipe's cards with the photo |
| `/recipes/<id>` | Child, or a parent | Cooking view |
| `/j/<token>` | Grandparent, child | Opens a private link |
| `/tell` | Grandparent, or a parent beside them | Records a story |
| `/tell/stories/<id>` | Grandparent | What the computer wrote of their own story |
| `/tell/teaser` | Grandparent | Records a teaser for the parents, and removes one |
| `/kid`, `/kid/stories/<id>` | Child, or a parent | Story room and cards |
| `/kid/stories/<id>/bedtime` | Child, or a parent | Dark screen that plays the bedtime copy |
| `/kid/stories/<id>/draw` | Child, or a parent | Draw the ending, or use a photo |
| `/book` | Child, parent, grandparent | Family book: stories and drawings |
| `/call` | Child, parent, grandparent | The call screen. `?with=<member id>` picks a grandparent if there are several, `&story=<id>` says which ending to draw after it |
| `/setup-check` | Whoever runs the site | Says what is missing |
| `/api/stories/<id>/work` | The app | Turns a recording or a recipe photo into cards |
| `/api/stories/<id>/check` | The app, for a parent | The guess about a story |
| `/api/drawings/<id>/words` | The app, for the grandparent | What can be seen in a drawing |
| `/api/setup/names` | The app, for a signed-in parent (including a guest without a family) | Names said aloud, for the form. Keeps nothing |
| `/api/try` | Anyone | A visitor's recording to cards. Keeps nothing |
| `/api/call/relay` | The app, for family members, or for visitors on our own page | How two phones can reach each other |
| `/api/phone/start`, `/answer`, `/end` | Asha's three tools, with their token | What to say on a phone call, "stop", and how long it was |
| `/api/voice/<language>` | Anyone | "And then?" as sound, one fixed sentence per language |

## Good to know

- `src/proxy.ts` renews sign-ins. It is Next.js 16's name for middleware.
- A family can have several children and grandparents. `childrenFor` in `src/features/family/names.ts` says whom a screen is about. Never look for "the child".
- Parents enter (as a guest, or with an old account) and links open, from the browser and not the server. Supabase counts tries by network address, and this way people don't share one.
- Phones can't jump to an exact second in a recorded file. `use-clip.ts` unpacks the sound first, then plays exact pieces.
- Bedtime plays one file from start to end, so `use-story-sound.ts` streams it instead and starts at once. An address works for an hour. When it stops working, the phone asks for a new one and goes on from the same place.
- With this version of `supabase-js`, a private channel can join before the sign-in is ready, and is then refused. So `line.ts` waits for `realtime.setAuth()` first. After that the library renews it by itself.
- Phones open the share sheet only right after a tap. So making a link and sending it are two taps.
- `elder-text.ts` holds functions, so pass a language to client components, not the text.
