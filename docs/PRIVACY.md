# Privacy

The page for families is `/privacy`, and its words are in `src/features/help/privacy.ts`. When something here changes, change it there too, with its date.

Nearhome is an early version. No outside expert has checked its security yet. We say "built with consent", and never that it is "fully compliant" with a law.

## Who can see what

- Only family members can open a family's stories. The database checks this on each request. See [Database](DATABASE.md#who-may-do-what).
- A grandparent can open the full recording only of the stories they told. The database refuses the other grandparents in the family.
- The parent hears each story first. It shows in the child's room only after a yes.
- The child's phone gets a separate copy of the recording that stops before the ending. It can't open the full recording, the written story, or cards from after that point.
- Drawings are seen by the family only. A photo of a paper drawing is painted anew on the phone, so the place and the camera's details never leave it. A drawing goes to Sarvam only if a parent agreed, see below.
- **A question in the child's own voice** is heard by the grandparent who told the story, by parents, and by the child's own phone. The database refuses the other grandparents in the family. A grandparent can also open the recipe photos of the family.
- A computer's guess about a story is seen by parents only. It holds two yes or no answers and no words of the story.
- A recipe and its photo show in the child's room only after a parent's yes. The photo is painted anew on the phone, like a drawing: camera details are stripped and it is reduced to a JPEG of at most 2 MB before it leaves the phone. A story can also be chosen from a sound file already on the phone (MP3, M4A, WAV, WebM or Ogg, up to 10 minutes and 8 MB); it is kept and treated like a recording.
- **For grown-ups:** a short message from a grandparent to the parents is heard by parents and by the grandparent who recorded it. Never by children, and here the database refuses the other grandparents too. Its sound goes to no other company. A planned call, and the parts of the day when a grandparent is free, with their time zone, are seen by parents and that grandparent only.
- Nothing is public. There is no feed, no search and no ranking.

## What we ask for

- **Parent:** first name only. No email and no password. Supabase holds a number for the parent's browser in place of an email. Accounts made before December 27, 2026 still sign in with an email and a password.
- **Grandparent and child:** first name, and language for the grandparent. No email, photo or last name.
- **A family started without an account** belongs to that browser. If its data is cleared, or Nearhome opens in another browser, there is no way back to it. The phones that came in with a link keep working.
- **A grandparent's phone number, only if a parent adds it.** It is for a normal phone call. Parents and children of the family can read it, other grandparents can't. It goes to no other company. A parent can remove it, and it goes when the family is deleted.

## Other companies

- **Supabase** holds the sign-ins, the database and all files. It also carries the call line.
- **Vercel** runs the site. What goes to Sarvam passes through our server there.
- **Resend** sends the sign-up and password mails, only for accounts made before December 27, 2026. It gets the parent's email address and the mail, with its link that works once.
- **Cloudflare** sees the internet address of both phones in a call. **Metered** would too, once its relay is set up. It is not yet.
- **WhatsApp** gets a message only when somebody taps to send it, see [Links](#links). "Tell Nani on WhatsApp" after a planned call is the same: the parent sees the text and sends it themself.
- **The parent's own calendar** gets a planned call only if they tap "Add to my calendar". The file is made on the phone, and Nearhome reads no calendar.
- Sarvam gets the most, see below.

## What goes to Sarvam

- The recording, to turn it into text. The grandparent is told this before they agree.
- The text of the story, for cards and English. When a parent opens a story to check it, the text goes once more, to guess if the ending slipped out or if it may not suit a young child.
- First names in the family, so that they are heard right.
- For "And then?": one fixed sentence for each language. No names, and nothing about the family or the story. A question in the child's own voice does not go to Sarvam or any other company. It is only stored for the family.
- **A drawing, only if a parent agreed** in the family settings, and only when the grandparent taps to hear it. Just the picture is sent, without names, title or story. What is written on the drawing itself can be seen. The description then goes to be translated and spoken. A drawing saved from a parent's phone needs the yes for every child in the family.
- **A recording of names, only if the parent taps "Say the names instead".** It holds the names in it. Nearhome keeps neither the recording nor what was heard, until the parent saves the form.
- **The photo of a recipe,** when somebody sends one. The page says so before. Its text goes on to be sorted into cards and translated. Take care with a page that holds more than the recipe.
- From a visitor who tries their own story or recipe: the recording or the photo, and its text, after a grown-up agrees. No names.
- **English in a visitor's voice, or in the sample voice, only after a grown-up ticks the box:** the first 14 seconds of the recording they chose (their own, or Nani's sample recording) and the English lines of their story. Sarvam makes English speech that sounds like that voice, for that one job. A family's voices are never copied. Nearhome keeps neither the clip nor a saved voice; the English sounds stay in the visitor's browser with the story.
- **Three questions about a visitor's story, after they tap "What can I ask?":** the teller's name, the story's language, its title and the text of each card. Sarvam's Managed Agent reads the text and suggests the questions. Nearhome keeps the answer only in the visitor's browser with the story.
- **The practice call, after a grown-up, or a child with a grown-up, taps "I'm a grown-up. Start":** the voice and what is said, the story's title, the teller's name, the three questions and the language. They go to Sarvam's Voice Agents. **Sarvam may keep a recording of the practice call.** A real call between two phones still has no AI in it and is not recorded.

How long Sarvam keeps data is set in your own Sarvam account. Check its settings before real families use your copy. For photos of recipes, Sarvam's own docs disagree: one page says 8 days, another 45. Removing a recipe in Nearhome does not remove Sarvam's copy earlier.

## Visitors without an account

- **Sample family:** made-up people. "And then?" and the call in the walk-through are pretend: nothing is sent, nobody is rung and the microphone stays off.
- **A visitor's drawing** stays in their browser. It never goes to a server, and they can take it out of the sample book. Their browser also keeps which sample stories were heard, to offer a new one next.
- **A visitor's own story:** goes through our server to Sarvam, and comes back as cards. Nearhome writes no sound, text or cards to a database, a file or a log. The story, its sound, the English sounds if a grown-up made them, the three questions if asked, and its drawing stay in the visitor's browser, so they are there on a new visit in the same browser, and the visitor can take them out in the family book. "Take my story out" removes the sounds and questions too, because they belong to that story. These notes of a try stay as below, and nothing else is kept on our servers.
- **A visitor's English, questions and practice call:** the clip and the story's English lines go to Sarvam only after a grown-up ticks the box on the card; the story's text, its signature and the teller's name go only after tapping "What can I ask?", or "I'm alone" where the story has no questions yet; and after "I'm a grown-up. Start" on the practice call, voice, the story's title, teller's name, three questions and language go to Sarvam's Voice Agents. Sarvam may keep a recording of the practice call. The practice is with a computer called Asha, never with a real grandparent.
- **A visitor's recipe:** the photo goes the same way as a visitor's story, and nothing of it is kept either.
- **A visitor's call:** goes straight from one phone to the other, as in a family. The two phones find each other on a line with a random name, which stands after the `#` of the link and so never reaches a web server. Supabase carries that line. Nobody's name is asked.
- **What stays:** one note in the database that somebody tried, with the time and cost. The browser keeps no count of tries. To stop misuse, Nearhome also keeps for two days how often one internet address used the demo, only as a scrambled code that changes every day, never the address. The daily guard is the shared visitors' pot, the app's day and the lasting budget in the database, and the note does not say who it was or what was said.

## Calls

- Voice goes encrypted from phone to phone. Nothing is recorded, and no AI listens. The microphone is on only from the tap until the call ends.
- If two phones can't reach each other directly, a relay from Metered passes the sound on. It stays encrypted, so the relay can't hear it.
- To connect, the two phones learn each other's internet address. Cloudflare's or Metered's server sees that address too.
- Supabase passes on who rings and how to connect, through a private line for one family. The app keeps no list of calls.
- A normal phone call is made by the phone itself. Nearhome doesn't know if it took place.
- This section is about the real call between two phones, inside Nearhome. Calls that Asha connects are recorded and are not meant here. Phone calls with Asha are a different thing, see [below](#phone-calls-with-asha). The demo's practice call talks to a computer called Asha, not to a grandparent, and Sarvam may keep a recording of it; see "What goes to Sarvam".

## Phone calls with Asha

**Two kinds of calls, never to be mixed up:** a call inside Nearhome goes from phone to phone and is not recorded. A call that Asha connects goes through Sarvam and is recorded, also what the two people say. Every page that says "not recorded" must say which kind it means.

Only on a site where the phone helper is set up. The page for families shows its part about her only there too.

- Anybody may ring the number. Asha says that she is a computer, asks how the sample story of the thirsty crow ends, and listens. She never tells an ending, never plays a family member, and asks for no name, address, code or money.
- Sarvam's Voice Agents handles the call. It gets the caller's phone number and what is said, and records it. We ask Sarvam to delete it soon. How soon is a setting in the Sarvam account of whoever runs the site.
- Our server gets the caller's number for the moment of each request, to make a scrambled code of it. The number goes into no table and no log. The code can't be turned back without the server's secret.
- The database keeps that code, the time, the length and the cost of a call, and no words. Each new call deletes notes older than 30 days. Without new calls they stay until the next one.
- Who says "stop" has their code kept on a list of phones that don't want to be rung. Callers who hide their number share one mark, so nothing is kept for them.
- Nearhome rings nobody. A saved number alone changes nothing: only a phone that said yes to Asha itself hears anything about a family. The part in which a phone says that first yes isn't built yet, so today everybody hears the sample story.

**Calls that Asha connects.** Off unless `SARVAM_PHONE_CONNECT` is `on`, and then still off in every family.

- **Who must have said yes:** a parent, under "People and settings", after reading that Sarvam records these calls and what the two people say. The family's own phone, to Asha. The grandparent's phone, to Asha and to recorded calls. And the grandparent once more in every call. All of it is checked when the call starts and again right before anybody is connected.
- **Who doesn't hear the notice:** whoever answers the family's phone, maybe a child. That is why the parent's yes comes first and says so. It covers the whole family, and is a yes of its own beside the one for a child's voice in "And then?".
- **What Sarvam gets:** both phone numbers, the first name of the child, what the child calls the grandparent, the story's title, and everything that is said until the end of the call.
- **What we keep:** the family's number, which only its parents see. The time of each yes. For each call the codes of both phones, never the numbers, and that it was connected. No words, and not how long the two talked.
- **How to stop it:** "Stop connecting calls" for a parent, "stop" to Asha from either phone, or a new number, which has to say yes again. What Sarvam already recorded goes by the setting in the Sarvam account.

## Links

- A private link opens once, on one phone, and stops working after 7 days.
- Only a scrambled form of its secret is stored.
- A parent can switch off a link that nobody opened yet, or sign out a phone that is in. From the next request on, the database gives that phone nothing. Two things can last up to an hour longer: a sound or picture that is already open on its screen, because its address works for an hour, and a call line that is already open.
- What was kept on the phone itself, such as a recording that wasn't sent, stays on that phone.
- The WhatsApp message with a grandparent's link holds that link and the names of the children. A child's link holds the child's name.
- WhatsApp messages about a question or a call hold only the site's plain address, never a private link.
- Pages opened by a secret link are kept out of search engines and don't pass their address on to other sites.

## Taking back the yes for drawings

A parent can tap "Stop sending drawings" at any time. From then on nothing more is sent, and the database refuses it too. Descriptions that were already made are no longer offered on the page. They stay stored, and are deleted with their drawing or story. A request that is on its way at that moment can't be called back.

## Taking back the yes for the child's voice

A child can record a question only after a parent said yes for that child. On a parent's phone nobody knows who speaks, so every child needs a yes there. When a parent takes it back, three things happen. No new recording can be sent. No grandparent and no child can open the old ones. And the recordings from that child's phone and from parents' phones are deleted. If a file can't be deleted at that moment, the page says so and offers to try again. Otherwise it goes with its story.

A recording is also deleted with its story. A story holds at most 10 of them, and at most 5 wait to be heard in a family. The app never writes down what is said in a recording, and never makes a voice from it.

## Removing things

- A parent can remove any story, and a grandparent their own. The recording, the child's copy, drawings, their descriptions and questions about it, spoken ones too, go with it. The same goes for a recipe, its photo and its cards.
- A parent can remove a single drawing for everyone. Its description and its sound go too.
- Notes of what was spent stay, even if the family is deleted, so that daily limits can't be reset. They hold the parent's sign-in number, a story number, length, cost, tries and date. No names, and nothing that was said. For two days, Nearhome keeps how often one internet address used the demo, only as a scrambled code that changes every day, never the address.
- The parent who set up a family can delete all of it, under "People and settings". First every file goes, then every name, story, card, question, link and yes. What stays: the notes of what was spent, the sign-in records without any family (one made with an email before December 27, 2026 keeps that email address; one made since holds only a number for the browser), and what is still on people's own phones. To remove a sign-in record too, whoever runs the site deletes it in Supabase. Copies in Supabase's backups, if the plan has them, and at Sarvam go by their own rules.
- One person can't be removed alone yet. Their phone can be signed out.

## Rules for parts still to come

- **Child's voice as text:** would go to Sarvam, so it needs its own yes from the parent. The yes of today does not cover it.
- **A cloned voice for families:** not offered. The demo's English copy is only in a grown-up's own voice or the sample voice, after the tick, and never for a child.
