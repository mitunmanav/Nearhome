# Nearhome

**Grandparents tell half a story in their own language. Kids call to hear the ending.**

[![A grandmother reads a story to her granddaughter](public/nearhome/scene.webp)](https://nearhome.oddlybuilt.in)

| | |
| --- | --- |
| **Live app** | https://nearhome.oddlybuilt.in |
| **Try it, no account** | https://nearhome.oddlybuilt.in/ |
| **Demo video** | https://youtu.be/4_PXJtQpShk |
| **Made for** | Sarvam Year-End Hackathon, track **Call Family More** |
| **Sarvam products** | [11, each with its code](#sarvam-products) |
| **Set it up yourself** | [Steps](#set-up-your-own) |

[![Check](https://github.com/mitunmanav/Nearhome/actions/workflows/check.yml/badge.svg)](https://github.com/mitunmanav/Nearhome/actions/workflows/check.yml)

## Why

Many children cannot speak their grandparents' language well, and calls get short. A story that stops before the ending gives both sides a real reason to talk.

**The app never tells the ending.** Only the grandparent does, on a call. No computer takes the grandparent's place on the call.

## Try it in three minutes

No account is needed for any of this. The [front page](https://nearhome.oddlybuilt.in/) shows the whole walk, and on each screen one big button leads on.

1. **[Hear a bedtime story](https://nearhome.oddlybuilt.in/demo/bedtime).** Nani tells it in Hindi, and it stops just before the ending. Five more, each in its own language, are on the front page.
2. **[Open the story cards](https://nearhome.oddlybuilt.in/demo/story).** Read it in Hindi and English, hear the lines in English, and learn three words.
3. **[Call Nani](https://nearhome.oddlybuilt.in/demo/call).** With somebody near you and a second phone it is a real call, and either side can start it. Alone, you can practise your questions with Asha, a computer helper. Both need a microphone. The page also shows how a family calls a button phone. On a site with the phone helper it names a number too, which any phone can ring to play Nani.
4. **[Draw the ending](https://nearhome.oddlybuilt.in/demo/draw)** and find it in the [family book](https://nearhome.oddlybuilt.in/demo/book). The drawing stays in your browser.
5. **[Tell half a story yourself](https://nearhome.oddlybuilt.in/demo/try).** Up to 28 seconds become your own cards. No microphone? Tap "Use Nani's sample recording".

More to try: [six sample recipes, or a photo of your own](https://nearhome.oddlybuilt.in/demo/recipe) and [a note for a busy grown-up](https://nearhome.oddlybuilt.in/demo/grown-ups).

## How a family uses it

1. A parent starts a family with a few first names, without an email or password, and sends the grandparent a private link. The family opens in that browser.
2. The grandparent taps once, records a story, and stops before the ending. No app, no password.
3. Sarvam turns the recording into story cards with English, and three words to learn.
4. The parent listens first and says yes.
5. The child hears the real voice, and calls to find out what happened. The call runs in the browser, straight between two phones.
6. The child draws the ending. The drawing goes into the family book, next to the grandparent's voice.

**For grown-ups too.** The grandparent can leave their busy son or daughter a short teaser of up to 20 seconds that stops before the best part. The parent hears it, then calls now or picks a time that suits the grandparent. Children never see these.

## Sarvam products

Only the server holds the keys. Every answer is checked before it is used.

| Product | What it does in Nearhome | Where | Code |
| --- | --- | --- | --- |
| **Saaras** | Turns a story into text, with a time for each word | [Demo](https://nearhome.oddlybuilt.in/demo/try) and family | [speech.ts](src/lib/sarvam/speech.ts) |
| **105B** | Plans the story cards, the three words and the recipe cards | [Demo](https://nearhome.oddlybuilt.in/demo/try) and family | [plan.ts](src/features/story/plan.ts), [chat.ts](src/lib/sarvam/chat.ts) |
| **Translate** | Puts cards and recipes into English | [Demo](https://nearhome.oddlybuilt.in/demo/try) and family | [translate.ts](src/lib/sarvam/translate.ts) |
| **Content Studio** (Voices, voice cloning) | Says a story's English lines in the teller's own voice, after a grown-up agrees | [Demo](https://nearhome.oddlybuilt.in/demo/story) | [clone.ts](src/lib/sarvam/clone.ts) |
| **Cowork** (Managed Agents) | Reads a visitor's story and suggests three questions to ask on the call | [Demo](https://nearhome.oddlybuilt.in/demo/try), at the call step of your own story | [agent.ts](src/lib/sarvam/agent.ts) |
| **Voice Agents** | Runs the practice call with Asha, for up to two minutes. Can also answer a real phone number, where one is set up | [Demo](https://nearhome.oddlybuilt.in/demo/call) | [practice.tsx](src/features/sample/practice.tsx), [phone routes](src/app/api/phone) |
| **Document AI** | Reads a photo of a handwritten recipe | [Demo](https://nearhome.oddlybuilt.in/demo/recipe) and family | [document.ts](src/lib/sarvam/document.ts) |
| **Bulbul** | Asks "And then?" aloud in the grandparent's language | [Demo](https://nearhome.oddlybuilt.in/demo/story), at "Ask Nani" on the last card, and family | [voice.ts](src/lib/sarvam/voice.ts) |
| **Prism** | Warns a parent if the ending may have slipped out, or if a story may not suit a young child | Family: [start one](https://nearhome.oddlybuilt.in/start), then on a parent's story page | [check.ts](src/features/story/check.ts), [decide.ts](src/lib/sarvam/decide.ts) |
| **Token Factory** (Gemma) | Describes a child's drawing, so a grandparent can hear what is in it | Family: [start one](https://nearhome.oddlybuilt.in/start), then in the family book, "Hear what is in the drawing" | [describe.ts](src/features/aloud/describe.ts), [look.ts](src/lib/sarvam/look.ts) |
| **Dictate** | Lets a parent say the family's names in place of typing them | Family: [start one](https://nearhome.oddlybuilt.in/start), then "Say the names instead" on the form | [dictate.ts](src/lib/sarvam/dictate.ts) |

"Family" means you [start a family](https://nearhome.oddlybuilt.in/start) first. It takes a minute and no email. The sample family's Hindi voice is made with Sarvam's latest TTS model. Models, limits and costs are in [docs/SARVAM.md](docs/SARVAM.md).

## Languages

Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi and Odia go the whole way: story, cards, English, "And then?" aloud and the practice call.

A story can also be told in English, or in 12 more Indian languages, from Assamese to Dogri. The full list is in [languages.ts](src/lib/languages.ts).

## What was really tested

On December 26, 2026, on the live site and without an account:

- A Hindi story and a Tamil story became cards with English and three questions.
- A person practised the call with Asha in Tamil. The Hindi call was tried with a made-up microphone sound.
- Our live server had a Hindi story's English lines spoken in the teller's voice.

Every push to `main` runs over 400 unit tests, a build, and the database access rules on a real Postgres. Some parts, such as handwritten recipes and drawings read aloud, have not been tried with a real family yet. [Status](docs/STATUS.md) lists each part.

## Built with

Next.js, React, TypeScript, Tailwind CSS, Supabase, Vercel and Sarvam. Calls use WebRTC. [Architecture](docs/ARCHITECTURE.md) shows how the parts fit.

## Set up your own

You need Node 22, free accounts on [Supabase](https://supabase.com) and [Vercel](https://vercel.com), and an API key from [Sarvam](https://dashboard.sarvam.ai).

1. **Get the code.** Fork this repository, then run `npm install`.
2. **Make the database.** Make a Supabase project and run the files in `supabase/migrations`, in order.
3. **Turn on sign-ins without email.** In Supabase, open Authentication, then Sign In / Providers, and turn on **Allow anonymous sign-ins**. Families and private links both need it.
4. **Deploy.** Import the repository in Vercel and add the values from `.env.example`.
5. **Get calls ready.** In Supabase, open Realtime, then Settings, and turn off **Allow public access**. Then make an account at [Metered](https://www.metered.ca) and add `METERED_DOMAIN` and `METERED_SECRET_KEY` in Vercel. Metered is optional, but without it some calls on mobile data can't connect.

Open `/setup-check` on your site to see what is still missing. Settings for accounts made before December 27, 2026 are in [Deploy](docs/DEPLOY.md#accounts-made-before-december-27-2026).

To run it on your computer, copy `.env.example` to `.env.local`, fill it in, and run `npm run dev`.

### Settings for the visitor gate

`NEARHOME_SECRET` is server only: 32 or more random characters. It guards the demo's visitor limits so a copied public database key can't empty the pot. On Windows, run `npm run secret` to make one; it copies it to the clipboard without printing it and prints only the safe `Gate hash` line. Paste it into Vercel as `NEARHOME_SECRET`, for Production, and into `.env.local` for local runs. Never give it a `NEXT_PUBLIC_` name.

### Settings for the questions and the practice call

These five are optional. When one is missing, its button is hidden and the rest of the app works. Add them in Vercel, and in `.env.local` for local runs. Never give any a `NEXT_PUBLIC_` name.

- `SARVAM_AGENTS_KEY`: the key for Voice Agents practice.
- `SARVAM_AGENTS_ORG`: the Voice Agents organization id.
- `SARVAM_AGENTS_WORKSPACE`: the Voice Agents workspace id.
- `SARVAM_AGENTS_APP`: the Voice Agents app id.
- `SARVAM_PLANNER_AGENT`: the Managed Agent id printed by `npm run extras`.

Run `npm run extras` once with your Sarvam key to make the questions agent and the sample story's five English lines. The key is asked for once in the terminal and is never saved or shown.

### Settings for the phone helper

Optional. With all of them, the call page of the crow's story shows a number that any phone can ring, and Asha answers it. When one is missing, nothing about it shows and its routes refuse. It needs `NEARHOME_SECRET`, the first three `SARVAM_AGENTS` settings above, and the first four of these:

- `SARVAM_PHONE_APP`: the id of the phone agent in Sarvam's dashboard.
- `SARVAM_PHONE_VERSION`: its version, a whole number.
- `SARVAM_PHONE_CONNECTION`: the id of the phone connection.
- `SARVAM_PHONE_NUMBER`: the number, as `+91` and ten digits. Pages show it. Keep it out of the code.
- `SARVAM_PHONE_CONNECT`: `on` lets Asha connect a grandparent with the family's phone, once a parent and both phones said yes. **Sarvam records these calls, also what the two people say.** Leave it empty until it was tested.
- `SARVAM_PHONE_CONNECT_OUT`: `on` allows the same in calls that Asha starts. Counts only beside the first.

`npm run secret` puts the secret of the agent's three tools on the clipboard in its second step. [The phone helper](docs/PHONE-HELPER.md) says what to set in the dashboard.

## Docs

- [What is built and what is not](docs/STATUS.md)
- [Plan](docs/PLAN.md)
- [Architecture](docs/ARCHITECTURE.md), [Database](docs/DATABASE.md), [Sarvam](docs/SARVAM.md), [Design](docs/DESIGN.md)
- [Privacy](docs/PRIVACY.md), [Testing](docs/TESTING.md), [Deploy](docs/DEPLOY.md), [The phone helper](docs/PHONE-HELPER.md), [Later ideas](docs/LATER.md)
- [How to work on the code](CONTRIBUTING.md)

## Privacy

Only family members can open a family's stories, and a parent hears each story before the child does. Recordings and recipe photos go to Sarvam to be turned into text, and drawings only if a parent agrees. Calls inside Nearhome are encrypted and never recorded. Calls that Asha connects go through Sarvam and are recorded. They are off until a parent turns them on. [Read more](docs/PRIVACY.md).

## License

MIT
