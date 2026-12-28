# Testing

## Checks that run by themselves

On each push, `.github/workflows/check.yml` runs all of these.

| Command | Covers |
| --- | --- |
| `npm run keys` | No secret key in the files. It prints only file and line |
| `npm run typecheck` | Types |
| `npm run lint` | Style and common mistakes |
| `npm test` | Upload file validation (MP3/M4A/WAV/WebM/Ogg up to 8 MiB/10 min; recipe photos up to 12 MiB in and 2 MiB JPEG out), quota refusal and no auto-retry for permanent errors, visitor demo limits. "And then?" in each language, its speech call and the guard on paying twice. How bedtime light changes, the bedtime copy, and story steps with pretend Sarvam answers: sentences, cards, stop point, words, waiting, limits, starting again. Starting a family without an account: /start for visitors and guests, guest entry, the form entering first, the names route, the sample's spoken question and old-account links. Every step of a call between pretend phones, from either side, with a third phone, a reload and lost messages, and the relay. Drawing: file names, photo sizes, strokes, the empty sheet, which story a call was about, and who sees what in the book. The sample voice: joining, times, failed calls, and that the key is never shown. A visitor's story: what may come in, what is paid and when, and the size of a try. The extras: what is sent, what is refused, what is asked when something was hard to read, and that no line of a recipe is ever lost. Sending: lost answers, half a file, when it goes by itself, never twice at once. Names of several children. Emptying a folder with more than 100 files. The phone helper: settings missing one by one, who may use its routes, callers in every spelling, what is logged, tidy names, and its part of the pages. The scan for keys |
| `npm run build` | The site builds |
| `npm run test:db` | Access rules, links and limits, upload quotas/reservations, storage RLS byte guards and same-id retry at the cap, the phone helper's gate, limits and costs, every missing yes before a call is connected, on a throwaway Postgres |

`npm run check` runs the first four. On a clean copy, run `npx next typegen` before it.

`test:db` needs Postgres installed (`sudo apt install postgresql`), and no Docker. It starts its own server and removes it. If you set `DATABASE_URL`, point it at an empty throwaway database, never a real one.

## Not covered yet

- Clicking through the site in a browser. Good next step: Playwright, with Chromium's pretend microphone (`--use-fake-device-for-media-stream --use-fake-ui-for-media-stream`), from link to child's room, on a throwaway Supabase project.

## By hand, on real phones

1. Parent starts a family without an email or password, and opens it again in the same browser. An account made before December 27, 2026 can still sign in at `/start?have=account`.
2. Send the link on WhatsApp. Open it on a second phone.
3. Record for a minute, stop, listen, send. Then again with the internet off, and send it later.
4. Parent listens, moves the stop point, approves.
5. Child's room: each card and word plays the right piece.
6. Tap "Listen at bedtime", then play. Sound starts within a second, the screen dims and stays on, and the voice stops at "And then?". Try a phone call in the middle, the lock screen buttons, and the internet off and on.
7. Tap "Ask Nani", in the light and again in the dark. On the grandparent's phone the question shows, plays with sound, and is gone after opening the page again. Then the child's screen says it was heard.
8. Call. One phone on Wi-Fi, one on mobile data, then both on mobile data. Call from each side: the grandparent has "Call Meera" under the record button on `/tell`, and the child's phone has the story room open. Answer from `/tell`, and from the WhatsApp message with the page closed. Try: sound on both sides, mute, no answer for 45 seconds, a call while a story is recorded, Wi-Fi off in the middle, a normal phone call in the middle, a third phone, and an iPhone on each side. The screen stays on.
   Then add Nani's number in the family settings and tap "Normal phone call". Her phone rings, also a button phone. Come back to the page and draw the ending.
9. As a parent, open "If Nani can't be called" and turn calls off. Call buttons and "Ask Nani" are gone, `/call` leads back, and stories still play. Turn it on again.
10. After a call, tap "Draw the ending". Draw with a finger, turn the phone, undo, reload the page, save. The line closes. Then again with a camera photo held sideways, with the internet off, and on an iPhone. The page must not scroll or zoom while drawing.
11. Open the family book as child, parent and grandparent. Leave it open for over an hour, then scroll and play. The drawing shows on `/tell`. Remove it as the parent.
12. Open the used link on a third phone. It must refuse.
13. Repeat with Android recording and iPhone listening, and the other way round.
14. Watch a grandparent do step 3 without help.
15. Open `/` as a stranger, on a phone and on a laptop, and go through every step by its main button, once with the crow and once with another language. Then `/demo/try` with a real voice, on Android and on an iPhone. Each card plays the right piece, and it stops before the ending.
    Open `/demo/ring` on a laptop, scan the code with a phone, and call. Then again with the phone on mobile data. Call from the phone too, once with "Wait for Meera's call" tapped on it and once without. The laptop shows "Nani is calling" at once, with or without a sound. Say "Not now" once, and reload one side in the middle. Then `/demo/recipe` with a real handwritten page: every amount on the cards must be the one on the paper.
16. Record a story that tells its ending, and set the stop point after it. The review page warns. Move the stop point earlier, and it checks again. As a child, nothing of this shows.
17. As a parent, agree to drawings being described. On the grandparent's phone, tap the button under a drawing, also on an iPhone. The voice starts, and a second tap is quick. Take the yes back, and the button is gone.
18. In a new account, say the names instead of typing, in English and in Hindi. Deny the microphone once. Typing still works.
19. Photograph a handwritten recipe as a grandparent. As a parent, compare every amount, answer the questions, add the English, approve. Open it in the child's room and cook one card with wet hands.
20. Record a story, turn the internet off, tap send, close the page. Turn the internet on and open the page: it goes by itself. The same with a drawing and a recipe photo. Then record one and don't tap send: it must stay.
21. In "People and settings" add a second child and another grandparent. Their names show on `/tell`, in the call and in the book. Change a grandparent's language: old stories stay as they were.
22. Make a link and switch it off. It must refuse. Sign a phone out, and open the page on that phone again.
23. As a grandparent, open a story on `/tell` and tap "This sounds wrong". As a parent, correct that card. The child sees the new text.
24. Agree to the child's own voice. Ask with it, on Android and on an iPhone, and hear it on the grandparent's phone. Take the yes back: the button and the recording are gone.
25. Delete a test family. In Supabase, its folder in the bucket and its rows are gone.
26. The phone helper, once it is set up: open `/setup-check`, then `/demo/call`, "Nani has a button phone". Ring the number from a smartphone and from a button phone, in Hindi and in another language. She says that she is a computer, and doesn't help with the ending. Say "stop" once. Ring with a hidden number. Ring four times in ten minutes: the fourth is busy. Connecting has [a test list of its own](PHONE-HELPER.md#connecting-a-grandparent-and-the-family). Then look in Sarvam's dashboard that each tool answered 200, and in Vercel's logs that no number stands there.

Microphones work only on `localhost` and on https, so use the live site or a preview on phones.

## Upload interaction checks

With the site built and running (`npm run build`, then `npm start -- -p 4321`), run the real-browser file picker checks on the public demo upload screens (no sends, no paid calls, nothing stored):

```powershell
node scripts/upload-smoke.mjs http://127.0.0.1:4321
```

It drives Edge or Chrome through the DevTools protocol (no extra packages) and checks the limits text, invalid file messages, local preview for a chosen story audio file and a cleaned recipe JPEG under 2 MiB. See [Uploads](UPLOADS.md).

## Speed goals

On a normal Android phone with 4G: first screen in 2.5 seconds, a tap answers in 0.1 seconds, bedtime sound starts in 1 second.
