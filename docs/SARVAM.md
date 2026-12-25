# Sarvam

Only the server calls Sarvam. Code is in `src/lib/sarvam`, one file for each product, with plain web requests. Every answer is checked with Zod before use.

Facts below come from Sarvam's docs, read on Dec 25, 2026. The direct speech call and Bulbul have answered real requests since then. It isn't known yet if 105B planned the first real cards, or if the even split stepped in. The batch job hasn't run for real, so check it on the first real story.

## In the app now

| Job | Product | Call |
| --- | --- | --- |
| Story to text, with a time for each word | Saaras, `saaras:v4` | Batch job under `/speech-to-text/job/v1` |
| A visitor's story to text, with a time for each word | Saaras, `saaras:v4` | `POST /speech-to-text`, a form with the file. 30 seconds at most |
| Cards, 3 words, where the ending starts | 105B, `sarvam-105b` | `POST /v2/chat/completions`, strict JSON shape |
| Say "And then?" aloud | Bulbul, `bulbul:v4-flash` | `POST /text-to-speech`, answer is MP3 as base64 |
| English text | Translate, `sarvam-translate:v1` | `POST /translate`, up to 2,000 characters |

Batch job, step by step: make the job, ask for an upload address, `PUT` the file with header `x-ms-blob-type: BlockBlob`, start it, ask for status, ask for a download address, read the JSON. The start call takes no body.

The direct call takes `timestamp_granularity: word` too, and answers with the same `words` as a batch job. It takes what browsers record: WebM from Chrome, MP4 from Safari, Ogg from Firefox. Its docs name no file size limit. A recording over 30 seconds is refused, so ours stops at 28.

The prompt for 105B is in `src/features/story/plan.ts`.

## Planned

| Job | Product | Call | Limits |
| --- | --- | --- | --- |
| Describe a drawing aloud | Bulbul | `POST /text-to-speech` | 2,500 characters |
| Child's own question to text | Saaras | `POST /speech-to-text` | 30 seconds |
| Story check | Prism, `sarvam-prism` | `POST /v2/systemone` | Text in, probabilities out |
| Look at a drawing | Token Factory, `gemma4` | Chat request with the picture inside | Ask in English, then translate |
| Read a handwritten recipe | Document AI | `POST /doc-ai/v1/job/parse`, `content_type: handwritten` | JPG, PNG or PDF. Not WebP |
| Spoken setup | Dictate | `POST /v2/dictate` with `output_rules` | 30 seconds. JSON is not promised, so let the parent confirm |
| Cloned voice, if time is left | Voices | `/voices/create`, `/voices/clone` | Beta. 10 to 15 second clip |

The voice model's name is a setting, `SARVAM_VOICE_MODEL`. Empty means `bulbul:v4-flash`. The speaker is the model's default. The language goes in `language_code`, not `target_language_code`.

## The sample voice

Run this once, in a terminal on Windows, Mac or Linux:

```
npm run voice
```

It asks for the Sarvam key and never shows, saves or prints it. Bulbul (`bulbul:v4-flash`, speaker `roopa_hi_narration`) then speaks the 5 sentences and 3 words in `src/features/sample/story.json` as WAV. The script joins them into `public/sample/voice.wav` and writes the real times to `src/features/sample/voice.json`. Commit both files together. It costs about a rupee, and doesn't count toward the app's daily limit. If a call fails, nothing is changed.

**To use a real person's recording instead:** put the sound file into `public/sample`. In `voice.json`, set `file` to its address, such as `/sample/nani.m4a`, and `by` to `person`, so that the pages stop saying that a computer made the voice. Then write the start and end of each card and word in seconds. The words may lie inside the story. `stopAt` is where the story ends, before the ending is told. `npm test` checks that the file is there and no time is missing. Cut the ending out of the file, because anyone can open it.

## Languages

`src/lib/languages.ts` is the one list. Codes differ between products, so never write one by hand elsewhere.

- **Hears:** 22 Indian languages and English.
- **Speaks and plans cards:** Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia and English.
- **Others:** 105B reads an English copy, but cards keep the grandparent's own words.

## When Sarvam fails

- No voice for "And then?": the grandparent reads the question and taps "I heard it". That call is never repeated by itself.
- Time limits: 20 seconds for most calls, 90 for 105B, 60 for sending a recording.
- Tries again only on 429, 500, 502 and 503, or when the network drops.
- 402 means no credit left. The story waits.
- Errors keep a short code only, never a key or a family's words.

## Cost

Before a story starts, the database notes an estimate: speech at ₹0.49 a minute, plus ₹2.50 for cards and English, plus GST. That is about ₹6 for a 5 minute story. The prices are in `private.story_cost_paise`.

Every run that starts a speech job or makes cards asks `reserve_usage` first. The first run notes the cost. Later runs of the same story only add to its tries, up to 6, and their cost is not added to the day's total. So real spending can be higher than the noted sum when stories are tried again.

**A visitor's try** is noted by `reserve_visitor_try` as ₹2, the most it can cost: half a minute of speech, two tries at planning cards, 600 letters of translation, plus GST. The code holds to these sizes: speech is asked once, longer text is cut, and no sentence is translated twice. The price of 105B is an introductory one until the end of 2026. If it changes, change `private.visitor_try_cost_paise` in a new migration.

Daily limits are in the [database](DATABASE.md#tables), since Sarvam has no spending limit of its own.

**"And then?" does not go through `reserve_usage`.** It is one fixed sentence for each of 11 languages, about 30 letters, so making all of them costs about one rupee. Each is made once and kept in the server's lasting cache (`src/features/ask/voice.ts`). The key holds only language and wording, so nothing a person sends can cause a new paid call. Noting it per family would count money that isn't spent, and a reached daily limit would silence a question that is already paid for.

- A failure is never kept. After one, that server rests for 1 minute, then 2, 4 and so on up to 12 hours, so an answer that keeps failing can't run up a bill.
- The hosting company may drop or split its cache, for example by region or after a new deploy. Then a sentence is made again, for a few paise.
- The model isn't in the key. After changing `SARVAM_VOICE_MODEL`, old sounds stay until you clear the data cache in your hosting. Phones keep a sound for up to a week.

Prices read on Dec 25, 2026, before GST: Translate and Bulbul ₹2 for 1,000 characters, Document AI ₹0.50 a page, Dictate ₹0.50 a minute.
