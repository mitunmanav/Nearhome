# Sarvam

Only the server calls Sarvam. Code is in `src/lib/sarvam`, one file for each product, with plain web requests. Every answer is checked with Zod before use.

Facts below come from Sarvam's docs, read on Dec 25, 2026. The direct speech call and Bulbul have answered real requests since then. The first real story, 33 seconds of Tamil on the same day, went through the batch job, 105B's plan, Translate and the check by Prism. Gemma, Dictate and Document AI haven't run for real. Their shapes come from the docs alone.

## In the app now

| Job | Product | Call |
| --- | --- | --- |
| Story to text, with a time for each word | Saaras, `saaras:v4` | Batch job under `/speech-to-text/job/v1` |
| A visitor's story to text, with a time for each word | Saaras, `saaras:v4` | `POST /speech-to-text`, a form with the file. 30 seconds at most |
| Cards, 3 words, where the ending starts | 105B, `sarvam-105b` | `POST /v2/chat/completions`, strict JSON shape |
| Say "And then?" aloud | Bulbul, `bulbul:v4-flash` | `POST /text-to-speech`, answer is MP3 as base64 |
| English text | Translate, `sarvam-translate:v1` | `POST /translate`, up to 2,000 characters |
| Story check | Prism, `sarvam-prism` | `POST /v2/systemone`, two yes or no questions, answers from 0 to 1 |
| Look at a drawing | Token Factory, `gemma4` | `POST /v2/chat/completions`, the picture inside as base64. Asked in English, then translated and spoken |
| Names said aloud | Dictate | `POST /v2/dictate`, a form with `output_rules`. 30 seconds at most, ours stops at 25 |
| Read a handwritten recipe | Document AI | `POST /doc-ai/v1/job/parse`, a form. Then status, results and a ZIP |
| Sort a recipe into cards | 105B, `sarvam-105b` | As for stories |

Batch job, step by step: make the job, ask for an upload address, `PUT` the file with header `x-ms-blob-type: BlockBlob`, start it, ask for status, ask for a download address, read the JSON. The start call takes no body.

The direct call takes `timestamp_granularity: word` too, and answers with the same `words` as a batch job. It takes what browsers record: WebM from Chrome, MP4 from Safari, Ogg from Firefox. Its docs name no file size limit. A recording over 30 seconds is refused, so ours stops at 28.

**Prism** reads at most 32,768 tokens for a question. From 0.5 on we warn. That value is our guess, so look at it again after some real stories. The questions are in `src/features/story/check.ts`.

**Gemma** isn't tuned for Indian languages, so it is asked in English. Sarvam's docs don't say how many tokens a picture counts. The prompt is in `src/features/aloud/describe.ts`.

**Dictate** doesn't promise JSON, so each field counts only if it looks like a name or a known language. Odia is `or-IN` here and `od-IN` elsewhere. We send `auto`, so it doesn't matter.

**Document AI** takes JPG, PNG, TIFF and PDF, not WebP. It takes `language`, not `language_code`. An `Idempotency-Key` stops a lost answer from being billed twice. Things to know:

- It never marks words that it couldn't read. How sure it is stands only in the ZIP, for each block, and not in the plain results. Below 0.85, or without a value, the line becomes a question for the family.
- For pictures and signatures it writes a description of its own. We drop those, because they aren't the family's words.
- The docs name the fields of the ZIP but show no whole file, so check it on the first real recipe. If the value isn't found, every line becomes a question, and the log says `recipe_confidence_missing`.

The prompt for 105B is in `src/features/story/plan.ts`, and for recipes in `src/features/recipe/plan.ts`. For a recipe it only points at lines. It can't add, change or lose one.

For a story, 105B is asked for the fields in the system prompt as well as in the JSON shape: the title, `ending_starts_at`, 3 to 5 cards that cover every event, and 3 useful everyday words. The shape has no `minItems` or `maxItems`, and a story plan is limited to 2,048 tokens. When the first plan has no usable cards or words, or the reply is `bad_reply`, 105B is asked once more and the better plan is used.

On Dec 26, 2026, a test of 45 real calls tried three ways of asking across 3 stories and 3 runs:

| Way of asking | At least one usable card | 3 usable words |
| --- | --- | --- |
| Fields only in the JSON shape | 5 of 9 | 2 of 9 |
| Fields also described in the system prompt | 9 of 9 | 8 of 9 |
| `minItems` and `maxItems` in the shape | 8 of 9 | 7 of 9 |

With `minItems` and `maxItems`, two runs went on writing until 4,096 tokens, for about 10 seconds. That is why the prompt describes the fields and the shape has no limits. As of Dec 26, 2026, the new code had not been tried on the live site yet.

## Planned

| Job | Product | Call | Limits |
| --- | --- | --- | --- |
| Child's own question to text, with its own yes from a parent. Today the recording only goes to the grandparent, never to Sarvam | Saaras | `POST /speech-to-text` | 30 seconds |
| Cloned voice, if time is left | Voices | `/voices/create`, `/voices/clone` | Beta. 10 to 15 second clip |

The voice model's name is a setting, `SARVAM_VOICE_MODEL`. Empty means `bulbul:v4-flash`. The speaker is the model's default. The language goes in `language_code`, not `target_language_code`.

## The sample voice

Run this once, in a terminal on Windows, Mac or Linux:

```
npm run voice
```

It asks for the Sarvam key and never shows, saves or prints it. Sarvam's latest TTS model (speaker `roopa_hi_narration`) then speaks the 5 sentences and 3 words in `src/features/sample/story.json` as WAV. The script joins them into `public/sample/voice.wav` and writes the real times to `src/features/sample/voice.json`, which plays `public/sample/voice.mp3`, the same sound at 64 kbit/s. Commit both files together. It doesn't count toward the app's daily limit. If a call fails, nothing is changed.

**The model acts the story.** Each sentence gets a feeling from the list in `scripts/voice-parts.mjs`. The pages never show these marks. Things to know:

- Sarvam's latest TTS model isn't public yet. Its name must stay out of this repository, so the script reads it from `SARVAM_SAMPLE_MODEL` in your terminal. The app doesn't need it, because the finished sound is a file.
- It can miss a feeling or a word, so listen to the whole story before you commit. Run the script again for another try.
- Only the sample uses it. The app keeps the model in `SARVAM_VOICE_MODEL`.

**To use a real person's recording instead:** put the sound file into `public/sample`. In `voice.json`, set `file` to its address, such as `/sample/nani.m4a`, and `by` to `person`, so that the pages stop saying that a computer made the voice. Then write the start and end of each card and word in seconds. The words may lie inside the story. `stopAt` is where the story ends, before the ending is told. `npm test` checks that the file is there and no time is missing. Cut the ending out of the file, because anyone can open it.

## Languages

`src/lib/languages.ts` is the one list. Codes differ between products, so never write one by hand elsewhere.

- **Hears:** 22 Indian languages and English.
- **Speaks and plans cards:** Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia and English.
- **Others:** 105B reads an English copy, but cards keep the grandparent's own words.

## When Sarvam fails

- No voice for "And then?": the grandparent reads the question and taps "I heard it". That call is never repeated by itself.
- Time limits: 20 seconds for most calls, 90 for 105B, 60 for sending a recording. A visitor's try caps each call at 15 seconds for each of its 2 tries.
- Tries again only on 429, 500, 502 and 503, or when the network drops.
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
| `recipe_confidence_missing` | Document AI didn't say how sure it was |

## Cost

Before a story starts, the database notes an estimate: speech at ₹0.49 a minute, plus ₹2.50 for cards and English, plus GST. That is about ₹6 for a 5 minute story. The prices are in `private.story_cost_paise`.

Every run that starts a speech job or makes cards asks `reserve_usage` first. The first run notes the cost. Later runs of the same story only add to its tries, up to 6, and their cost is not added to the day's total. So real spending can be higher than the noted sum when stories are tried again.

**A visitor's recipe** is noted by `reserve_visitor_recipe` as ₹4.71, the same as a family's, because it goes through the same steps and sizes.

**The extras** each note the most that one normal run can cost, GST included:

| Product | Noted | Made of | A day for one owner |
| --- | --- | --- | --- |
| `check` | ₹0.17 | Prism, ₹4 for a million tokens | 10 |
| `drawing` | ₹2.37 | Gemma, ₹35 in and ₹90 out for a million tokens, then 400 letters of translation and 500 of speech | 5 |
| `recipe` | ₹4.71 | One page, two tries at sorting, 1,620 letters of translation | 3 |
| `setup` | ₹0.30 | Half a minute of Dictate | 5, and ₹6 for all parents together |

All of it counts toward the ₹60 a day. The code holds to these sizes. As with stories, later tries of the same thing are counted but not added to the sum. That includes "Add the English" on a recipe.

**A visitor's try** is noted by `reserve_visitor_try` as ₹2, the most it can cost: half a minute of speech, two tries at planning cards, 600 letters of translation, plus GST. The ₹2 already counts two questions to 105B, and each call stops at 15 seconds per try. The code holds to these sizes: speech is asked once, longer text is cut, and no sentence is translated twice. The price of 105B is an introductory one until the end of 2026. If it changes, change `private.visitor_try_cost_paise` in a new migration.

Daily limits are in the [database](DATABASE.md#tables), since Sarvam has no spending limit of its own.

**"And then?" does not go through `reserve_usage`.** It is one fixed sentence for each of 11 languages, about 30 letters, so making all of them costs about one rupee. Each is made once and kept in the server's lasting cache (`src/features/ask/voice.ts`). The key holds only language and wording, so nothing a person sends can cause a new paid call. Noting it per family would count money that isn't spent, and a reached daily limit would silence a question that is already paid for.

- A failure is never kept. After one, that server rests for 1 minute, then 2, 4 and so on up to 12 hours, so an answer that keeps failing can't run up a bill.
- The hosting company may drop or split its cache, for example by region or after a new deploy. Then a sentence is made again, for a few paise.
- The model isn't in the key. After changing `SARVAM_VOICE_MODEL`, old sounds stay until you clear the data cache in your hosting. Phones keep a sound for up to a week.

Prices read on Dec 25, 2026, before GST: Translate and Bulbul ₹2 for 1,000 characters, Document AI ₹0.50 a page, Dictate ₹0.50 a minute.
