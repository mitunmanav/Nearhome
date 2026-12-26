# Plan

## The idea

A grandparent tells a story in their own language and stops before the ending. The child hears it at bedtime in the grandparent's real voice. The ending is told only on a real call. Then the child draws it.

Calls are free already. The problem is having nothing to say. An unfinished story gives the child a reason to call.

**Who it is for:** children aged about 5 to 10, with grandparents anywhere in India, whether the family lives abroad or in another Indian city.

**What we hope for:** grandparents and grandchildren so close that one day they need no translation. It is a family app, not a teaching app.

## Features

Progress for each one is in [Status](STATUS.md).

**Main loop**

1. **Family setup:** parent adds names, language, and what the child calls the grandparent.
2. **Private link:** grandparent opens it from WhatsApp. No login.
3. **Record a story:** one big button, and a reminder to stop before the ending.
4. **Bedtime:** dark screen, real voice, stops by itself.
5. **Story cards:** up to 5 cards with English, and 3 words in the grandparent's own voice.
6. **"And then?":** child asks, and the app speaks it in the grandparent's language.
7. **Website call:** private voice call on two phones. The ending is told here.
8. **Draw the ending:** saved in the family book.

**Added next**

9. **Story check:** warns the parent if the ending slipped out, or if a story may not suit a child.
10. **Drawing read aloud:** grandparent hears what the child drew.
11. **Recipe photo:** handwriting becomes cook-along cards.
12. **Sample family:** anyone can try the app without an account.

Spoken setup is part of number 1. Cloned voice for translated messages comes only if time is left. It stays off by default, needs the grandparent's spoken yes, and never mixes with a real story or a real call.

**Not in this version:** see [Later](LATER.md).

## Rules that must not get lost

- The app and AI never tell the ending. The grandparent tells it, on a call with no AI in it.
- The grandparent's real voice always plays. A child's voice is never cloned.
- The app never corrects the grandparent. Their dialect is right.
- AI does not chat freely with a child, and does not answer in the grandparent's place.
- AI never makes up religious content. Traditions come only from the grandparent's own words, in any faith.
- No streaks, counts, ranking or "you missed a day".
- The parent hears each story first, and can remove anything. The grandparent can remove their own stories.
- If a grandparent has passed away, there are no call prompts, any cloned voice stops, and real recordings stay with the family.
- Children's voices and drawings are never public.
- Anything made up for a demo is marked as a sample.

## Day by day

| Day | Work | Try that night |
| --- | --- | --- |
| Dec 25 | Repo, live site, family setup, private link, recording, story cards | Record on one phone, see cards on another |
| Dec 26 | Bedtime, "And then?", website call | Whole loop. One phone on Wi-Fi, one on mobile data |
| Dec 27 | Drawing, family book, story check, drawing read aloud, recipe photo, spoken setup | Draw the ending, grandparent hears it described |
| Dec 28 | Sample family, real family test, speed check, fixes, motion | A stranger opens the site and understands it alone |
| Dec 29 | No new features after noon. README, setup from zero, demo video | Everything is handed in |

## Notes for the next parts

**Bedtime.** Load the sound while the screen dims. Play from the start to the stop point, then show "And then?". Keep the screen awake while it plays. Cards wait for the morning.

**"And then?".** Start with one tap that sends the fixed question, spoken by Bulbul and saved once for each language. The child's own voice comes after that, with the parent's yes. Languages that Bulbul can't speak show text. Show the message at once while it sends, and undo it if sending fails.

**Website call.** Voice only, over WebRTC. Both phones join a private Supabase Realtime channel to swap connection details, then talk directly. If that fails, a relay carries the encrypted sound. The server fetches relay details, so their key never reaches a phone. After 45 seconds with no answer, offer a WhatsApp link and a normal phone call. When the call ends, open the drawing screen.

**Drawing.** Make the picture smaller on the phone. Save WebP, or JPEG where the browser can't. Load pictures in the family book only on scroll. At most 10 drawings for one story. A grandparent who can't be called still has drawings: the child draws what they think happened.

**Pictures.** A visitor's story picks its place once and up to two pictures for each card from a fixed list of words in that card's English text (pictures.ts). Only the cards it is given are read, so the pictures cannot show the ending. The files are Microsoft's Fluent Emoji 3D, MIT licensed. Families still use a place by the story's number.

**Recipes.** Use the story and card tables, with `kind` set to `recipe`. Unclear words become questions, never guesses.

**Sample family.** Runs on saved results, so it works without a Sarvam key. A visitor may record one short story. Nearhome's server keeps nothing of it: the story, its sound and its drawing stay in the browser, so the visitor can go on through bedtime, call and drawing to the family book, and can take them out there.

## What will not be perfect

- **Ringing:** a website can't reliably ring a phone when the page is closed. So the call screen also offers a WhatsApp message with the address to join.
- **Speaking:** Sarvam speaks fewer languages than it understands. See [Sarvam](SARVAM.md#languages).
- **Handwriting:** accuracy is unknown, so the family confirms unclear words.
- **Story check:** it is a guess by AI. The parent always decides.

## Risks

| What could go wrong | What we do |
| --- | --- |
| Call fails on mobile data | A relay carries it, then WhatsApp or a phone call |
| Dialect is misheard | Real voice always plays. Family names go to Sarvam as hints |
| Sarvam has no credit, is slow or down | Story is saved first and can go on later. A parent can also use it by voice alone |
| Time runs out | Drop extras in the order below |

## If time runs out

Drop first, in this order: cloned voice, recipe photo, drawing read aloud, spoken setup.

Never drop: recording, bedtime, cards, "And then?", call, drawing, sample family.
