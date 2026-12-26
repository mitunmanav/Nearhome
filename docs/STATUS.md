# Status

As of Dec 26, 2026, with the four extras (story check, drawing read aloud, spoken setup, recipes) and the small gaps (sending again, more people, links, deleting a family, card text, the child's own voice). If code and this page differ, the code is right. Fix the page.

## Built and really tested

Seen working on the live site, or proven by a test that runs the real thing.

- **Front page:** its new design has been live since Dec 26, 2026.
- **Start and forgot password pages:** open and read well at phone width.
- **Sign up:** a real account, made on the live site on Dec 25. The mail came through Resend, and its button confirmed the account and signed in.
- **Old mail links:** a bad or expired link gets a clear message and a way to ask for a new one.
- **Setup check page:** reads the live settings and says what is missing.
- **Database access rules:** another family, a stranger, a child before approval, and used or replaced links are all refused. The ending stays out of the child's reach. Daily limits, "And then?", call lines, drawings, visitors' tries, the four extras and the small gaps hold too. Tested on a real Postgres in GitHub Actions, outside Supabase. No real person has used them yet.
- **Live deploy:** each push to `main` goes live by itself.
- **Automatic checks:** types, style, unit tests, build and database rules run on each push.

## Built, not tested for real

Code is there. Some parts ran with made-up data. None has been used by a real person yet.

- **The look of all screens:** drawn for a phone, a phone on its side, a tablet both ways and a laptop. The screens were looked at in a desktop browser on Dec 25, 2026 at 320x568, 390x844, 844x390, 820x1180, 1180x820 and 1440x900, with full, long and empty made-up data. Nothing is wider than the screen, text contrast and the size of buttons were measured, and a few screens were tried with reduced motion. Not looked at in the new design: a call that rings in or is talking, a recipe beside its real photo, the page for an unexpected error. Not tried: a real phone or tablet, the cut-out at the edge of a phone, the keyboard on the screen, other browsers. The grandparent's screens in Indian scripts still move a little while their font loads on the first visit.
- **Sign in again and send the mail again:** with email and password.
- **New password:** its mail is connected, but none has been sent yet.
- **Help pages:** `/how-it-works`, `/faq` and `/privacy`. Looked at in a desktop browser at phone, tablet and laptop size. Not tried on a real phone, and no lawyer has read the privacy page.
- **Family setup:** parent, one child, one grandparent, language.
- **Private links:** make one, send on WhatsApp or copy, open with one tap.
- **Recording:** big button, live voice line, listen, tell again, send.
- **Recording kept on the phone:** until it is safely sent.
- **Voice note file:** parent can use one instead of a new recording.
- **Recording to cards:** speech to text, cards, English, 3 words, stop point. The first real story, 33 seconds of Tamil on Dec 25, 2026, came through, but its two cards left out half of it. Cards now show a short story as a whole. That was tried with the saved words of the same story and an assumed plan, not yet with new answers from Sarvam.
- **Parent check:** listen, move the stop point, rename, approve, take out, remove.
- **Bedtime copy:** made on the parent's phone when they approve, and stops before the ending. The WAV maker has unit tests. Not tried on a real phone, or with a 10 minute story.
- **The ending is out of the child's reach:** rules for transcript, full recording and later cards. Their tests pass on a real Postgres. Not tried signed in.
- **Daily limits:** cost worked out in the database, limit by owner, 6 tries for each story. Their tests pass on a real Postgres. Not tried with real Sarvam costs.
- **Story without cards:** voice only, if Sarvam can't be used.
- **Child's room:** approved stories, swipe cards, tap to hear the voice. The newest story shows one next step: "Ask" while no question was sent, "Draw the ending" after that, and "See it in the family book" once it has a drawing. Recipes show only when there are some. Looked at on Dec 25, 2026 in a desktop browser at 320x568, 390x844, 844x390, 820x1180, 1280 and 1440 wide with pretend data, with two grandparents and with one grandparent and no stories or recipes. Only the "Ask" step could be seen there: the pretend database has no questions or drawings, so "Draw the ending" and the family book step were not seen. The access rules let a child read the family's questions and the drawings of stories it can see.
- **Bedtime screen:** dark, dims slowly, stops by itself at "And then?". Tried in a desktop browser at phone width with a made-up sound: play, pause, dimming, wake by tap, the end, a slow start, lost internet and an address that stopped working. Not tried signed in, with a real story, or on a real phone. Keeping the screen awake and the lock screen buttons need a real phone.
- **"And then?" message:** child taps "Ask Nani" on the last card or at the end of bedtime, and can tell the grandparent on WhatsApp. The grandparent's screen shows the question on top and plays it aloud. Tried in a desktop browser at phone width with pretend data and a pretend sound: sending, a failed send, asking in the dark, playing, languages without speech, a parent looking in, and recording while a question waits. Not tried signed in, on a real phone, or with Sarvam's real voice. The tests of its database rules pass.
- **Website call:** private voice call between the family's phones and one grandparent. Tried in a desktop browser at phone width, with several pages of one browser, a pretend line between them and a made-up tone as the microphone. Sound arrived on both sides. Also tried: calling and joining from each side, no answer for 45 seconds, a third phone, hanging up, leaving the page, mute, a blocked microphone, a call during a recording, starting the connection again after a pretend drop, and a phone that vanishes. Not tried: Supabase Realtime, signed in, a relay, two real phones, two networks, an iPhone, the ring sound. The tests of its database rules pass.
- **Normal phone call, also to a button phone:** a parent adds the grandparent's number in the family settings, and the call screen opens the phone's own call. Looked at in a desktop browser at phone, tablet and laptop size with pretend data. Not tried: a real phone, a real call, saving to the live database.
- **Calls off:** a parent can switch off everything that asks to call or write to a grandparent. Stories stay. The words and the switch were tried with pretend data, not with the database.
- **Draw the ending:** with a finger, or a photo of a paper drawing. The line closes into a loop when it is saved. Ways in: the end of a website call, the last story card, and the book. Tried in a desktop browser at phone width with pretend data: drawing, a second finger, rubber, undo, start over, turning the phone, a reload, a photo that lies on its side, a broken file, an empty sheet, a failed save and trying again, and less motion. Not tried: signed in, a real save to Supabase, a real finger or camera, an iPhone, a browser that can't make WebP. The tests of its database rules pass. Two phones that save the tenth drawing at the same moment can't be tried by these tests.
- **Family book:** stories, voice up to the stop point, and drawings, for child, parent and grandparent. A parent can remove a drawing. A new drawing shows on the grandparent's screen. Tried in the same way: many pictures, none, long names, an address that stopped working, Hindi, Tamil and Bengali. Not tried with real files.
- **Sample family:** `/demo` leads through bedtime, story cards, the call, drawing and the family book, without an account. Asking and calling are pretend, and the page says so. What a visitor can try for real sits in its own step: their own story under bedtime, a real call under the call, a recipe under the family book. Tried in a desktop browser at phone, tablet and laptop width: every step, a drawing that is saved and shown in the book without anything being sent, the keyboard, and the reduced motion rules switched on by hand. Not tried on a real phone.
- **Voice of the sample family:** made by Sarvam's latest TTS model with `npm run voice`, with a feeling for each sentence, see [Sarvam](SARVAM.md#the-sample-voice). Listened to as a whole. In a desktop browser, all cards and words play, and bedtime stops at "And then?". Not tried on a real phone, and no native speaker has checked it.
- **A visitor's own story:** `/demo/try` turns up to 28 seconds into cards, or uses Nani's sample recording, then keeps the story, its sound and its drawing in this browser. The visitor's own path goes through `/demo/mine/story`, `bedtime`, `call` and `draw`, first in the family book at `/demo/book`, and "Take my story out" removes them. The old sample path still stops at the sample story. One real recording became cards on the live site on Dec 25, 2026, through Sarvam and the database. On Dec 26, 2026, 9 of 10 finished visitor tries on the live site logged `cards_split_evenly`: 105B returned no cards or words. A test of 45 real calls to 105B compared three ways of asking; see [Sarvam](SARVAM.md#in-the-app-now). The new code asks 105B again when the first plan is not good, caps visitor calls at 15 seconds per try, gives up in the browser after 60 seconds, and keeps the ending when the even split is used. Unit tests cover these changes. Its problem messages were tried only with pretend answers. On Dec 26, 2026, the saved path ran on the live site with real answers from Sarvam: cards, bedtime to "And then?", and the book. The matching pictures were tried on a computer with six made-up stories, at phone and laptop width, in light and dark. The new planning code has not been tried on the live site yet. On Dec 26, 2026, 7 of 18 sends after 22 quiet seconds were slow, 2 of 8 after 16 and 1 of 8 after 12; with a tiny request every 3 or 4 seconds, 0 of 16 to 18 were slow, measured on one PC and one network. While the page is open and visible it now asks for the 346-byte `/icon.svg` every 3 seconds, and stops after 10 minutes. Not tried: an iPhone, several languages.
- **A visitor's recipe:** `/demo/recipe` turns a photo of a handwritten page into cooking cards and keeps nothing. While its page is open and visible it asks for `/icon.svg` every 3 seconds, and stops after 10 minutes. Tried with pretend answers only. Not tried: Sarvam, real handwriting, a real camera.
- **A visitor's call:** `/demo/ring` connects two phones without an account. Tried between two tabs of one browser on a pretend line, with made-up tones: sound arrived on both sides. A second program reads the QR code back. On Dec 26, 2026, two separate browsers on one computer rang, connected and hung up through the live site. Not tried: whether both hear each other there, a phone's camera, two real phones, two networks.
- **Story check:** the parent's review page warns if the ending may have slipped out before the stop point, or if the story may not suit a young child. It is a guess, says so, and never blocks a yes.
- **Drawing read aloud:** a grandparent taps a drawing of their own story and hears in their language what can be seen in it. Off until a parent agrees in the family settings.
- **Spoken setup:** the parent says the names and the language, and the form is filled in. They check it and save it as before.
- **Recipes:** a photo of a recipe on paper becomes cards. A parent compares them with the photo and answers what was hard to read. After a yes, a cooking view shows one card at a time in large text, with the photo beside it.
- **What is true for all four extras:** they were tried only with pretend data and pretend Sarvam answers. Unit tests cover the steps, limits and failures. The screens were tried in a desktop browser at phone, tablet and laptop width, partly by keyboard. The rule for less motion is the app's shared one and was not switched on for these screens. Not tried: signed in, a real answer from Sarvam, real handwriting, a real camera, a real phone. Nobody knows yet how good the guesses, the descriptions or the reading of handwriting are. The access tests of their database change pass in GitHub Actions, and the change is applied to the live database.
- **Sending that survives a lost answer:** a recording and a recipe photo count as sent only once a file of exactly the right size is there. A drawing counts once its picture can be opened.
- **Sending again by itself:** a story, drawing or recipe that somebody tapped to send goes out when the internet is back, or when `/tell`, `/kid` or its own page is opened or shown again. What nobody tapped stays on the phone. Nothing goes out during a recording or a call, and no page can send the same thing twice at once. It can't work while the page is closed.
- **People in the family:** `/home/family` adds children and grandparents, up to 8 people, and changes names, what the children call somebody, and the language. Stories keep the language they were told in.
- **Links and phones:** a link that waits can be switched off, and a phone that is in can be signed out.
- **Deleting a family:** only its owner, after typing its name. Files go first. If it stops halfway, the family is still there and a second tap goes on.
- **Card text:** a parent corrects cards and words. The grandparent who told the story can say "This sounds wrong" on `/tell/stories/<id>`, and the parent sees which card. Once a story is ready, only a parent can change its text, also by hand.
- **The child's own voice in "And then?":** up to 15 seconds, heard before it is sent. Off until a parent agrees. The fixed sentence stays, and steps in if the recording can't be played. Nobody turns the recording into text, so the grandparent hears it as it is.
- **What is true for all of these small gaps:** the screens were tried in a desktop browser at phone, tablet and laptop width, against a pretend database on the same computer that knows none of the access rules. The microphone was a made-up tone. Tried there: an answer lost after the file arrived, no internet and its return, opening the page again, a story nobody tapped to send, adding people up to the cap, a new link and switching it off, signing a phone out, both corrections, asking by voice, and deleting a family with 240 files. The keyboard was tried on some of it. The rule for less motion is the app's shared one and was not switched on. The access tests of their database change pass in GitHub Actions, and the change is applied to the live database. Not tried: signed in for real, real Supabase storage, a real phone.
- **Grandparent's screens in Hindi, Tamil and Bengali:** need a native speaker's check, now with the words for drawings read aloud, recipes, sending again, their own story's cards and a recorded question, and those of the family book. So do the spoken questions in all 10 Indian languages, in `src/features/ask/question.ts`. Other languages show English there.

- **For grown-ups:** a grandparent records up to 20 seconds for the parents on `/tell/teaser`, stopping before the best part. The parent hears it at the top of `/home`, then calls now, or picks one of the grandparent's good times. That gives a calendar file and a WhatsApp message, and the grandparent's screen shows "Priya will call: Tomorrow, 8:00 PM". Each phone shows the time in its own time zone. Children never see teasers. Tried on Dec 25, 2026 in a desktop browser against a pretend database, at 320x568, 390x844, 844x390, 820x1180, 1280x800 and 1440x900: the parent's page, the grandparent's screens in English and Tamil, and `/demo/grown-ups`. Tried there: recording with a made-up tone, sending, playing to the end and being marked heard, hearing it again, picking a time, cancelling, the WhatsApp text in Tamil and Bengali, a grandparent in London, saving good times, removing with two taps, and calls off. The time and calendar code has unit tests. Its database rules pass on a real Postgres in GitHub Actions. Not tried: signed in for real, real Supabase storage, a real phone, the lock screen, the calendar file opening on an iPhone or Android, the daily cap of 5, and a phone with no storage. The migration `20261225172307_grown_ups.sql` is applied to the live database. The sample's voice isn't made yet: the page shows the words and says so. `/demo/grown-ups` is linked by one line on the front page and one under the steps of `/demo`.
- **Words of "For grown-ups" in Hindi, Tamil and Bengali** were written without a native speaker. They need a check, like the rest below.

## Not built

**Extras**

- **A helper that rings a button phone** and connects it to the family, with Sarvam Voice Agents. Planned next. It needs a rented number and an identity check.
- **Cloned voice** for translated messages, only if time is left.

**Small gaps**

- Remove one person, or add a second parent.
- Turn the child's own question into text and translate it, for a grandparent who doesn't speak the child's language.
- A new question or call shows only when the page is open or opened again. A closed page can't be told, so the caller's phone offers WhatsApp.
- Loading shapes on story and recording pages. Moves between screens.
- Browser tests with a pretend microphone.

## Waiting on setup

- The two Realtime steps for calls, and a relay account at Metered. Without the relay, some calls on mobile data won't connect.

The Sarvam key is set on the live site, and anonymous sign-ins are on. Steps for the rest are in the [main README](../README.md#set-up-your-own). `/setup-check` shows what is left.

## What comes next

1. Finish setup. Then run the whole loop on two real phones: sign up, link, record, approve, listen.
2. Send one real story of a family through Sarvam. It uses the batch job, which has not run for real yet. Compare its answers with the shapes in `src/lib/sarvam`, and fix what differs.
3. Make a call between two real phones, one on Wi-Fi and one on mobile data.
4. Draw an ending on a real phone, with a finger and with the camera, and look at the book on another phone.
5. Go through the sample family, and try `/demo/try`, on an Android phone and an iPhone.
6. Try each extra once for real: the check on a story whose ending is told too early, one drawing, the names said aloud, and one handwritten recipe. Compare Sarvam's answers with the shapes in `src/lib/sarvam`, first of all where Document AI says how sure it is.
7. Try the small gaps with a real family: a second child, a recording sent with the internet off, a corrected card, one question in the child's own voice, a phone signed out. Delete a test family, and look in Supabase that its folder is gone.
