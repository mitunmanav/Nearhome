# Testing

## Checks that run by themselves

On each push, `.github/workflows/check.yml` runs all of these.

| Command | Covers |
| --- | --- |
| `npm run typecheck` | Types |
| `npm run lint` | Style and common mistakes |
| `npm test` | "And then?" in each language, its speech call and the guard on paying twice. How bedtime light changes, the bedtime copy, and story steps with pretend Sarvam answers: sentences, cards, stop point, words, waiting, limits, starting again |
| `npm run build` | The site builds |
| `npm run test:db` | Access rules, links and limits, on a throwaway Postgres |

`npm run check` runs the first three. On a clean copy, run `npx next typegen` before it.

`test:db` needs Postgres installed (`sudo apt install postgresql`), and no Docker. It starts its own server and removes it. If you set `DATABASE_URL`, point it at an empty throwaway database, never a real one.

## Not covered yet

- Clicking through the site in a browser. Good next step: Playwright, with Chromium's pretend microphone (`--use-fake-device-for-media-stream --use-fake-ui-for-media-stream`), from link to child's room, on a throwaway Supabase project.
- A scan for leaked keys.

## By hand, on real phones

1. Parent makes an account, taps the link in the mail, sets up a family.
2. Send the link on WhatsApp. Open it on a second phone.
3. Record for a minute, stop, listen, send. Then again with the internet off, and send it later.
4. Parent listens, moves the stop point, approves.
5. Child's room: each card and word plays the right piece.
6. Tap "Listen at bedtime", then play. Sound starts within a second, the screen dims and stays on, and the voice stops at "And then?". Try a phone call in the middle, the lock screen buttons, and the internet off and on.
7. Tap "Ask Nani", in the light and again in the dark. On the grandparent's phone the question shows, plays with sound, and is gone after opening the page again. Then the child's screen says it was heard.
8. Open the used link on a third phone. It must refuse.
9. Repeat with Android recording and iPhone listening, and the other way round.
10. Watch a grandparent do step 3 without help.

Microphones work only on `localhost` and on https, so use the live site or a preview on phones.

## Speed goals

On a normal Android phone with 4G: first screen in 2.5 seconds, a tap answers in 0.1 seconds, bedtime sound starts in 1 second.
