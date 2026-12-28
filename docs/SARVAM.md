# Sarvam

Only the server calls Sarvam. Code is in `src/lib/sarvam`, one file for each product, with plain web requests. Every answer is checked with Zod before use.

Facts below come from Sarvam's docs, read on Dec 25, 2026. The direct speech call and Bulbul have answered real requests since then. The first real story, 33 seconds of Tamil on the same day, went through the batch job, 105B's plan, Translate and the check by Prism. On Dec 27, 2026, the story check (Prism), the described drawing (Token Factory) and recipes (Document AI) answered for real on the live site. Only names said aloud (Dictate) and real handwriting haven't: the shape of Dictate's answer comes from the docs alone.

## In the app now

| Job | Product | Call |
| --- | --- | --- |
| Story to text, with a time for each word | Saaras, `saaras:v4` | Batch job under `/speech-to-text/job/v1` |
| A visitor's story to text, with a time for each word | Saaras, `saaras:v4` | `POST /speech-to-text`, a form with the file. 30 seconds at most |
| Cards, 3 words, where the ending starts | 105B, `sarvam-105b` | `POST /v2/chat/completions`, strict JSON shape |
| English of a story's or recipe's cards | 105B, `sarvam-105b` | `POST /v2/chat/completions`, strict JSON shape, one call for all cards: 2,048 tokens at most for a story, 4,096 for a recipe |
| Say "And then?" aloud | Bulbul, `bulbul:v4-flash` | `POST /text-to-speech`, answer is MP3 as base64 |
| English text where 105B isn't used, and its backup | Translate, `sarvam-translate:v1` | `POST /translate`, up to 2,000 characters. Backup for each card 105B leaves out or refuses, the English of the 12 languages 105B doesn't know, a recipe's title and doubtful lines, and the picked words in `own-words.ts` |
| Story check | Prism, `sarvam-prism` | `POST /v2/systemone`, two yes or no questions, answers from 0 to 1 |
| Look at a drawing | Token Factory, `gemma4` | `POST /v2/chat/completions`, the picture inside as base64. Asked in English, then translated and spoken |
| Names said aloud | Dictate | `POST /v2/dictate`, a form with `output_rules`. 30 seconds at most, ours stops at 25 |
| Read a handwritten recipe | Document AI | `POST /doc-ai/v1/job/parse`, a form. Then status, results and a ZIP |
| Sort a recipe into cards | 105B, `sarvam-105b` | As for stories |
| English in a visitor's or sample voice | Voices | `POST /voices/clone`, a form with `ref_audio` (the first 14 seconds of the visitor's recording or the sample recording, as WAV), `text`, `language_code: en-IN` and `output_audio_codec: mp3`. At most 5 lines and 600 letters in all, one call for each line at the same time, 25 seconds at most, one try. If any line fails the answer is `busy`. The sample's five English lines are made once by `npm run extras` from the first 14 seconds of `public/sample/voice.wav` and shipped as MP3 files. Price: ₹2 for 1,000 letters, so 600 letters with GST are ₹1.42 at most |
| Three questions about a visitor's story | Managed Agents | `scripts/make-extras.mjs` (`npm run extras`) makes or updates the agent once. Our server starts a session at `https://chat.sarvamclaw.sarvam.ai`, sends the language, title, the teller's name and each card's two texts with `stream: false`, asks for the status every second for 30 seconds at most, reads the answer and always deletes the session. The answer holds `opening` and exactly 3 questions, each `text`, `romanised` and `english`. Cost is noted at ₹3 for each run until measured on the dashboard |
| Practise the call with Asha | Voice Agents, browser SDK `@sarvam/voice-agents-sdk` 0.0.42 | Our `GET /api/try/practice/orgs/[org]/workspaces/[workspace]/apps/[app]/url` notes the cost, asks Sarvam's app runtime with our key and settings, and passes on only `url` and `reference_id`. The browser asks for the microphone first. It loads the SDK only after it was allowed, so the cost is noted only then, with made-up ids, our `baseUrl`, an empty `apiKey`, and variables `language_name`, `story_title`, `teller` and `questions`. At most 2 minutes. Only the 11 languages Voice Agents speaks get the button. Price: ₹3.50 for each started minute, so 2 minutes with GST are ₹8.26 |
| Answer a phone number | Voice Agents, on a phone line | Sarvam's agent asks us, through its three tools: `POST /api/phone/start`, `/answer` and `/end`, each with a bearer token made from our secret. We send Sarvam nothing by ourselves. The agent is made by hand, see [The phone helper](PHONE-HELPER.md). Price: ₹3.90 for each started minute, so 3 minutes with GST are ₹13.81. Not tried with a real phone yet |
| Connect a grandparent with the family's phone | Voice Agents, call forwarding | Off by default. Asha forwards the call to `connect_to` after everybody said yes, and leaves it. **Sarvam records the forwarded part too, and its docs name no switch for that** (read on Dec 28, 2026). Price for each minute: ₹0.40 for the line and ₹0.80 for forwarding. 15 minutes with GST, ₹21.24, are noted before anybody is connected, and stay, because nothing tells us the real length. Not stated in the docs: forwarding in a call that the agent started, the number that the other person sees, and what tells when the talk ended. Never tried |

The npm package names `node` as a peer dependency, so `package.json` overrides `node` to `0.0.0` for it, since version `0.0.0` is an empty package and npm would otherwise download a 96 MB Node program and put it first in `node_modules/.bin`.

Batch job, step by step: make the job, ask for an upload address, `PUT` the file with header `x-ms-blob-type: BlockBlob`, start it, ask for status, ask for a download address, read the JSON. The start call takes no body.

The direct call takes `timestamp_granularity: word` too, and answers with the same `words` as a batch job. It takes what browsers record: WebM from Chrome, MP4 from Safari, Ogg from Firefox. Its docs name no file size limit. A recording over 30 seconds is refused, so ours stops at 28.

**Prism** reads at most 32,768 tokens for a question. From 0.5 on we warn. That value is our guess, so look at it again after some real stories. The questions are in `src/features/story/check.ts`.

**Gemma** isn't tuned for Indian languages, so it is asked in English. Sarvam's docs don't say how many tokens a picture counts. The prompt is in `src/features/aloud/describe.ts`.

**Dictate** doesn't promise JSON, so each field counts only if it looks like a name or a known language. Odia is `or-IN` here and `od-IN` elsewhere. We send `auto`, so it doesn't matter.

**Document AI** takes JPG, PNG, TIFF and PDF, not WebP. It takes `language`, not `language_code`. An `Idempotency-Key` stops a lost answer from being billed twice. Things to know:

- It never marks words that it couldn't read. How sure it is stands only in the ZIP, for each block, and not in the plain results. Below 0.85, or without a value, the line becomes a question for the family.
- For pictures and signatures it writes a description of its own. We drop those, because they aren't the family's words.
- The docs name the fields of the ZIP but show no whole file, so check it on the first real recipe. If the value isn't found, every line becomes a question, and the log says `recipe_confidence_missing`.

The prompt for 105B is in `src/features/story/plan.ts`, for a story's English in `src/features/story/english.ts`, and for recipes in `src/features/recipe/plan.ts`. For a recipe it only points at lines. It can't add, change or lose one.

**A story's English is written by 105B.** For languages where `findLanguage(code).thinks` is true except English, 105B writes English for all cards of the story in one call (`src/features/story/english.ts`, 2,048 tokens at most). It gets the language, the title and each card's number and original text only, never Translate's English, and answers `{ cards: [{ original, card, english }] }`: first the card's text copied letter for letter, then its number and its English. The English is simple, for a child aged 5 to 10, every card on its own and true to what it says, the same animals and people under the same name on every card, who does what to whom kept, short sentences, nothing added or left out, no comment, and never a hint of how the story goes on or ends. It sees only the cards before the ending. A card's answer is first cleaned by `withoutLeadIn`, then used only if it isn't empty, has a Latin letter, isn't longer than three times the original plus 80 letters, and has every digit of the original. Otherwise Translate writes that card.

**The English has to belong to its card.** On Dec 27, 2026, in 1 of 5 live runs of Nani's sample recording, 105B wrote the English of card 4 on card 3 too. So a card's English counts only when its `original` is that card's text: without spaces, punctuation and letter case, at least 80 of 100 letters are the same, in order, measured on the longer of the two. And when two cards with different originals got nearly the same English (at least 70 of 100 words of the shorter one, without a, an and the), Translate writes both, unless the originals are nearly the same too, as with a line that the teller repeats. Code: `src/lib/sarvam/english.ts`. The first rule holds for recipes too. Counted with the model's public tokenizer, the longest answer for a family's story (5 cards of 60 words) went from about 590 to about 1,300 tokens, and for a visitor's 600 letters from about 190 to about 380. 105B's thinking counts toward the 2,048 too, and how much it thinks here hasn't been measured. An answer that is cut off counts as `bad_reply`, so Translate writes all cards.

Translate is asked only for cards that are still missing English, never when all are accepted. If the 105B call fails with a `SarvamError`, Translate writes all cards and the log gets `story_english_translated` with its code. For a visitor, the call goes through `thrifty`; if less than 20 seconds are left of the 60 seconds the browser waits, counted from the start of the request, 105B is skipped and Translate writes the cards. The words of the story (`toWords`) stay as they are.

**A recipe's English is written by 105B first.** For languages where `findLanguage(code).thinks` is true except English, 105B is asked first to write English for all cards of the recipe in one call (`src/features/recipe/english.ts`, 4,096 tokens at most), and Translate is asked only for the cards that still have none. It gets the dish's title and each card's number and original text only, never Translate's English, and answers `{ cards: [{ original, card, english }] }`, a copy of the card's lines first and then plain kitchen English, one line for each line, every number and amount kept, and a step number first as `2. `. A card's English counts only when its `original` is that card's text. It is first cleaned by `withoutLeadIn`, then used only if it isn't empty, has the same numbers as the original, has a Latin letter, isn't longer than three times the original plus 80 letters, and starts with the original's step number when the original has one. Otherwise Translate writes it. If the 105B call fails with a `SarvamError`, Translate writes all cards and the log gets `recipe_english_unchecked` with its code. The title is only cleaned, not checked. A visitor's cards with a doubt are translated too; a family's wait until somebody answers the doubt.

**Step numbers are kept for both.** If a card's original starts with a step number (`2. ` or `2) `, not an amount like `1.5`), its English must start with the same number, then `.` or `)`, then a space. If Translate's text lacks it, the number is put back instead of dropping the card. A step's own `2.` that the planner marked as unclear is no doubt once `numberedSteps` found the step.

**Words in the twelve languages 105B doesn't know.** For a language with `thinks: false`, 105B reads an English copy, so the words it picks are English. Such a plan is good without words, so 105B is asked once. `src/features/story/own-words.ts` takes the spoken words before the ending and picks at most 8 candidates: at least 3 code points of the bare form, no digits, each once, most frequent first then longest. It asks Translate for the English of each one alone. It keeps English with a Latin letter, at most 3 words, not the same as the original, not already kept, and not a little word, after trailing punctuation is removed. English that matches the plan's `word` or `meaning` comes first. It takes 3 in the order they are spoken, with `romanised` null and the times of their first saying.

For a story, 105B is asked for the fields in the system prompt as well as in the JSON shape: the title, `ending_starts_at`, 3 to 5 cards that cover every event, and 3 useful everyday words. The shape has no `minItems` or `maxItems`, and a story plan is limited to 2,048 tokens. When the first plan has no usable cards or words, or the reply is `bad_reply`, 105B is asked once more and the better plan is used.

On Dec 26, 2026, a test with real calls compared three ways of asking. The table shows 9 answers for each way. How many calls were made in all isn't certain.

| Way of asking | At least one usable card | 3 usable words |
| --- | --- | --- |
| Fields only in the JSON shape | 5 of 9 | 2 of 9 |
| Fields also described in the system prompt | 9 of 9 | 8 of 9 |
| `minItems` and `maxItems` in the shape | 8 of 9 | 7 of 9 |

With `minItems` and `maxItems`, two runs went on writing until 4,096 tokens, for about 10 seconds. That is why the prompt describes the fields and the shape has no limits. As of Dec 26, 2026, the new code had not been tried on the live site yet.

The last three rows were built on Dec 26, 2026 and ran for real on the live site the same day. Limits and costs come from the plan; questions are noted at ₹3 until measured.

## Planned

| Job | Product | Call | Limits |
| --- | --- | --- | --- |
| Child's own question to text, with its own yes from a parent. Today the recording only goes to the grandparent, never to Sarvam | Saaras | `POST /speech-to-text` | 30 seconds |

The voice model's name is a setting, `SARVAM_VOICE_MODEL`. Empty means `bulbul:v4-flash`. The speaker is the model's default. The language goes in `language_code`, not `target_language_code`.

## The sample voice

Run this once, in a terminal on Windows, Mac or Linux:

```
npm run voice
```

It asks for the Sarvam key and never shows, saves or prints it. Sarvam's latest TTS model (speaker `roopa_hi_narration`) then speaks the 5 sentences and 3 words in `src/features/sample/story.json` as WAV. The script joins them into `public/sample/voice.wav` and writes the real times to `src/features/sample/voice.json`, which plays `public/sample/voice.mp3`, the same sound at 64 kbit/s. Commit both files together. It doesn't count toward the app's daily limit. If a call fails, nothing is changed.

**The sample's English voice:** `npm run extras` asks for the key once. After the questions agent, it sends the first 14 seconds of `public/sample/voice.wav` and each of the story's five English lines to `/voices/clone`. Only when all five answers arrive does it write `public/sample/english-1.mp3` to `english-5.mp3` and add `"english": true` to `voice.json`. If one half fails it says which and keeps the other. `npm run voice` writes a fresh Hindi voice and keeps that field out, because old English would no longer match.

**The model acts the story.** Each sentence gets a feeling from the list in `scripts/voice-parts.mjs`. The pages never show these marks. Things to know:

- Sarvam's latest TTS model isn't public yet. Its name must stay out of this repository, so the script reads it from `SARVAM_SAMPLE_MODEL` in your terminal. The app doesn't need it, because the finished sound is a file.
- It can miss a feeling or a word, so listen to the whole story before you commit. Run the script again for another try.
- Only the sample uses it. The app keeps the model in `SARVAM_VOICE_MODEL`.

**To use a real person's recording instead:** put the sound file into `public/sample`. In `voice.json`, set `file` to its address, such as `/sample/nani.m4a`, and `by` to `person`, so that the pages stop saying that the voice is by Sarvam. Then write the start and end of each card and word in seconds. The words may lie inside the story. `stopAt` is where the story ends, before the ending is told. `npm test` checks that the file is there and no time is missing. Cut the ending out of the file, because anyone can open it.

## The other sample stories

Run `npm run voices`, or `npm run voices -- monkey lion`, to make the voices of the five made-up stories in `src/features/sample/stories.json`. It asks for the Sarvam key once and uses Bulbul v4 Flash (`bulbul:v4-flash`) with one speaker for each language. It keeps each story's sound in `public/sample/stories/<id>.wav` and its times in `src/features/sample/story-voices.json`. A story shows only once it has a voice. Listen to each one on the front page before you commit.

## Languages

`src/lib/languages.ts` is the one list. Codes differ between products, so never write one by hand elsewhere.

- **Hears:** 22 Indian languages and English.
- **Speaks and plans cards:** Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia and English.
- **Others:** 105B reads an English copy, but cards keep the grandparent's own words.

## When Sarvam fails

- No voice for "And then?": the grandparent reads the question and taps "I heard it". That call is never repeated by itself.
- Time limits: 20 seconds for most calls, 90 for 105B, 60 for sending a recording. A visitor's try caps each call at 15 seconds for each of its 2 tries.
- Tries again only on 429, 500, 502 and 503, or when the connection never opened. A request that may have arrived isn't sent again after a timeout or a lost answer, because it may have been paid. Three exceptions cost nothing twice: reading a status or result, preparing a speech job, and a recipe with its `Idempotency-Key`. When the answer to starting a speech job gets lost, the job's own status says whether it runs.
- 401 and 403 are about our key: the visitor reads that it isn't open right now, a family's story waits as `sarvam_no_key`, and the log says `sarvam_key_refused`.
- 402 means no credit left. The story waits.
- No story check: the page says that no computer has checked this story. It never looks like "all fine".
- No description of a drawing: the grandparent reads that it didn't work. If only the voice fails, the text shows, and the next tap tries the voice again.
- No names heard: the parent types, as always.
- A recipe waits like a story does, and its photo can be opened. English whose numbers differ from the paper is left out.
- Errors keep a short code only, never a key or a family's words.

**In the log,** one short line each, with a code and never any words:

| Event | Means |
| --- | --- |
| `cards_split_evenly` | 105B's plan wasn't used: `bad_reply`, `no_cards` or `too_few` (cards covered too little) |
| `cards_planned_twice` | The first plan was not good, so 105B was asked once more |
| `visitor_try_sarvam`, `visitor_recipe_sarvam` | A visitor's try ended in a Sarvam problem |
| `visitor_try_slow` | A visitor's try took more than 15 seconds in all; only numbers `heard_ms` and `cards_ms` |
| `story_check_failed`, `drawing_words_failed`, `setup_names_failed` | An extra failed, or reached a limit |
| `recipe_split_by_line` | 105B's plan for a recipe wasn't used |
| `recipe_english_unchecked` | 105B's call for a recipe's English failed with a Sarvam error; Translate writes all cards. The code says which error |
| `story_english_translated` | 105B's call for a story's English failed with a Sarvam error; Translate writes all cards instead. The code says which error |
| `visitor_voice_sarvam`, `visitor_questions_sarvam`, `visitor_practice_sarvam` | A visitor's English, questions or practice call ended in a Sarvam problem |
| `visitor_voice_not_reserved`, `visitor_questions_not_reserved`, `visitor_practice_not_reserved` | The database refused to note a visitor's cost |
| `phone_start_failed`, `phone_answer_failed`, `phone_end_failed` | The database refused or didn't answer one of the phone helper's tools. Never holds a number |
| `sarvam_key_refused` | Sarvam refused our key (401 or 403). It is wrong, expired or not allowed for this product. Never holds the key |
| `recipe_confidence_missing` | Document AI didn't say how sure it was |

## Cost

Before a story starts, the database notes an estimate: speech at ₹0.49 a minute, plus ₹2.50 for cards and English, plus GST. That is about ₹6 for a 5 minute story. The prices are in `private.story_cost_paise`.

Every run that starts a speech job or makes cards asks `reserve_usage` first. Each run notes its cost, up to 6 tries for one story. The first run makes the story's row, which counts as one of the day's stories. Later runs add a row with product `again`, and their cost counts toward the day's total. So the noted sum can be higher than real spending when a later run skips a step that is already done.

**A visitor's recipe** is noted by `reserve_visit('recipe', ...)` as ₹4.71, the same as a family's, because it goes through the same steps and sizes. That noted cost does not count the writing of a recipe's English by 105B, which costs a few paise. 105B is asked first and Translate is only the backup for cards that are still missing English.

**The extras** each note the most that one normal run can cost, GST included:

| Product | Noted | Made of | A day for one owner |
| --- | --- | --- | --- |
| `check` | ₹0.17 | Prism, ₹4 for a million tokens | 10 |
| `drawing` | ₹2.37 | Gemma, ₹35 in and ₹90 out for a million tokens, then 400 letters of translation and 500 of speech | 5 |
| `recipe` | ₹4.71 | One page, two tries at sorting, 1,620 letters of translation | 3 |
| `setup` | ₹0.30 | Half a minute of Dictate | 5, and ₹6 for all parents together |

All of it counts toward the ₹60 a day. The code holds to these sizes. As with stories, each later try of the same thing adds its cost to the sum again, as a row with product `again`. It doesn't count as one more story or recipe of the day. That includes "Add the English" on a recipe.

**A visitor's try** is noted by `reserve_visit('try', ...)` as ₹2, the most it can cost: half a minute of speech, two tries at planning cards, 600 letters of translation, plus GST. The ₹2 already counts two questions to 105B and the one call that writes the English of the story's cards, and each call stops at 15 seconds per try. Translate is asked only for cards without English, or for all of them when 105B fails or is skipped because less than 20 seconds are left of the 60 seconds the browser waits. The code holds to these sizes: speech is asked once, longer text is cut, and no sentence is translated twice. The price of 105B is an introductory one until the end of 2026. If it changes, change `private.visitor_try_cost_paise` in a new migration.

**A visitor's limits.** `reserve_visit` checks the visitors' pot (₹20 a day), the app's day (₹60), and a lasting budget (₹1,00,00,000 from `private.limits.budget_from`). With the right server gate, one visitor gets a 30 minute pause after 25 uses in 10 minutes, doubling for each further pause that day up to 6 hours, and a pause until the next midnight in India after 80 uses in 24 hours. Without the gate, all unproven uses share ₹60 a day inside the visitors' pot and can never pause anybody. The family functions keep their daily limits and now also check the lasting budget, which raises `limit_app`.

Daily limits are in the [database](DATABASE.md#tables), since Sarvam has no spending limit of its own.

**"And then?" does not go through `reserve_usage`.** It is one fixed sentence for each of 11 languages, about 30 letters, so making all of them costs about one rupee. Each is made once and kept in the server's lasting cache (`src/features/ask/voice.ts`). The key holds only language and wording, so nothing a person sends can cause a new paid call. Noting it per family would count money that isn't spent, and a reached daily limit would silence a question that is already paid for.

- A failure is never kept. After one, that server rests for 1 minute, then 2, 4 and so on up to 12 hours, so an answer that keeps failing can't run up a bill.
- The hosting company may drop or split its cache, for example by region or after a new deploy. Then a sentence is made again, for a few paise.
- The model isn't in the key. After changing `SARVAM_VOICE_MODEL`, old sounds stay until you clear the data cache in your hosting. Phones keep a sound for up to a week.

Prices read on Dec 25, 2026, before GST: Translate and Bulbul ₹2 for 1,000 characters, Document AI ₹0.50 a page, Dictate ₹0.50 a minute.
