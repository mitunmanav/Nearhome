# Status

As of Dec 25, 2026, with the full sample family. If code and this page differ, the code is right. Fix the page.

## Built and really tested

Seen working on the live site, or proven by a test that runs the real thing.

- **Front page:** opens, with the line that draws itself.
- **Start and forgot password pages:** open and read well at phone width.
- **Old mail links:** a bad or expired link gets a clear message and a way to ask for a new one.
- **Setup check page:** reads the live settings and says what is missing.
- **Database access rules:** another family, a stranger, a child before approval, and used or replaced links are all refused. The ending stays out of the child's reach. Daily limits, "And then?", call lines and drawings hold too. Tested on a real Postgres in GitHub Actions, outside Supabase. No real person has used them yet. The rules for visitors are newer, see below.
- **Live deploy:** each push to `main` goes live by itself.
- **Automatic checks:** types, style, unit tests, build and database rules run on each push.

## Built, not tested for real

Code is there. Some parts ran with made-up data. None has been used by a real person yet.

- **Sign up and sign in:** email and password, "check your mail", send again.
- **Confirm email and new password:** no real mail has been sent yet.
- **Family setup:** parent, one child, one grandparent, language.
- **Private links:** make one, send on WhatsApp or copy, open with one tap.
- **Recording:** big button, live voice line, listen, tell again, send.
- **Recording kept on the phone:** until it is safely sent.
- **Voice note file:** parent can use one instead of a new recording.
- **Recording to cards:** speech to text, cards, English, 3 words, stop point. Tested only with pretend Sarvam answers.
- **Parent check:** listen, move the stop point, rename, approve, take out, remove.
- **Bedtime copy:** made on the parent's phone when they approve, and stops before the ending. The WAV maker has unit tests. Not tried on a real phone, or with a 10 minute story.
- **The ending is out of the child's reach:** rules for transcript, full recording and later cards. Their tests pass on a real Postgres. Not tried signed in.
- **Daily limits:** cost worked out in the database, limit by owner, 6 tries for each story. Their tests pass on a real Postgres. Not tried with real Sarvam costs.
- **Story without cards:** voice only, if Sarvam can't be used.
- **Child's room:** approved stories, swipe cards, tap to hear the voice.
- **Bedtime screen:** dark, dims slowly, stops by itself at "And then?". Tried in a desktop browser at phone width with a made-up sound: play, pause, dimming, wake by tap, the end, a slow start, lost internet and an address that stopped working. Not tried signed in, with a real story, or on a real phone. Keeping the screen awake and the lock screen buttons need a real phone.
- **"And then?" message:** child taps "Ask Nani" on the last card or at the end of bedtime, and can tell the grandparent on WhatsApp. The grandparent's screen shows the question on top and plays it aloud. Tried in a desktop browser at phone width with pretend data and a pretend sound: sending, a failed send, asking in the dark, playing, languages without speech, a parent looking in, and recording while a question waits. Not tried signed in, on a real phone, or with Sarvam's real voice. The tests of its database rules pass.
- **Website call:** private voice call between the family's phones and one grandparent. Tried in a desktop browser at phone width, with several pages of one browser, a pretend line between them and a made-up tone as the microphone. Sound arrived on both sides. Also tried: calling and joining from each side, no answer for 45 seconds, a third phone, hanging up, leaving the page, mute, a blocked microphone, a call during a recording, starting the connection again after a pretend drop, and a phone that vanishes. Not tried: Supabase Realtime, signed in, a relay, two real phones, two networks, an iPhone, the ring sound. The tests of its database rules pass.
- **Calls off:** a parent can switch off everything that asks to call or write to a grandparent. Stories stay. The words and the switch were tried with pretend data, not with the database.
- **Draw the ending:** with a finger, or a photo of a paper drawing. The line closes into a loop when it is saved. Ways in: the end of a website call, the last story card, and the book. Tried in a desktop browser at phone width with pretend data: drawing, a second finger, rubber, undo, start over, turning the phone, a reload, a photo that lies on its side, a broken file, an empty sheet, a failed save and trying again, and less motion. Not tried: signed in, a real save to Supabase, a real finger or camera, an iPhone, a browser that can't make WebP. The tests of its database rules pass. Two phones that save the tenth drawing at the same moment can't be tried by these tests.
- **Family book:** stories, voice up to the stop point, and drawings, for child, parent and grandparent. A parent can remove a drawing. A new drawing shows on the grandparent's screen. Tried in the same way: many pictures, none, long names, an address that stopped working, Hindi, Tamil and Bengali. Not tried with real files.
- **Sample family:** `/demo` leads through bedtime, story cards, the call, drawing and the family book, without an account. Asking and calling are pretend, and the page says so. Tried in a desktop browser at phone, tablet and laptop width: every step, a drawing that is saved and shown in the book without anything being sent, the keyboard, and the reduced motion rules switched on by hand. Not tried on a real phone.
- **Voice of the sample family:** not made yet. `npm run voice` makes it, see [Sarvam](SARVAM.md#the-sample-voice). The script and the screens with sound were tried with pretend answers and plain tones. No call to Bulbul has been made. Until the file is there, the sample shows no play buttons.
- **A visitor's own story:** `/demo/try` turns up to 28 seconds into cards and keeps nothing. Tried in a desktop browser with a tone as the microphone and pretend cards, and in unit tests with pretend Sarvam answers. Not tried: a real voice, Sarvam's direct speech call, an iPhone, the database behind it.
- **Database rules for visitors:** tests are written, but have not run yet, because this needs Postgres. They run on the next push. Until the change is applied, `/demo/try` says that it isn't open.
- **Grandparent's screens in Hindi, Tamil and Bengali:** need a native speaker's check, now with the words of the family book. So do the spoken questions in all 10 Indian languages, in `src/features/ask/question.ts`. Other languages show English there.

## Not built

**Extras**

- **Story check:** warn a parent if the ending slipped out, or a story may not suit a child.
- **Drawing read aloud** to the grandparent.
- **Recipe photo** to cook-along cards.
- **Spoken setup:** parent says the names instead of typing.
- **Cloned voice** for translated messages, only if time is left.

**Small gaps**

- Add a second child or grandparent, or change a name.
- Switch off a link without making a new one.
- Delete the whole family from the app, files included.
- Correct card text, and a "sounds wrong" button.
- The child's own voice in "And then?", with the parent's yes.
- A new question or call shows only when the page is open or opened again. A closed page can't be told, so the caller's phone offers WhatsApp.
- Send again by itself when the signal comes back. Today a person taps send.
- Loading shapes on story and recording pages. Moves between screens.
- Browser tests with a pretend microphone, and a scan for leaked keys.

## Waiting on setup

- The site address, in Supabase.
- A mail service, then the two mail texts in `supabase/mail`.
- The database change for visitors, `20261225073000_visitors.sql`.
- The voice of the sample family: run `npm run voice` once.
- The two Realtime steps for calls, and a relay account at Metered. Without the relay, some calls on mobile data won't connect.

The Sarvam key is set on the live site, and anonymous sign-ins are on. Steps for the rest are in the [main README](../README.md#set-up-your-own). `/setup-check` shows what is left.

## What comes next

1. Finish setup. Then run the whole loop on two real phones: sign up, link, record, approve, listen.
2. Send one real story through Sarvam. Compare its answers with the shapes in `src/lib/sarvam`, and fix what differs.
3. Make a call between two real phones, one on Wi-Fi and one on mobile data.
4. Draw an ending on a real phone, with a finger and with the camera, and look at the book on another phone.
5. Apply the visitors' database change, make the sample voice, and try `/demo/try` with a real voice on an Android phone and an iPhone.
6. Extras, in the order in the [plan](PLAN.md#if-time-runs-out).
