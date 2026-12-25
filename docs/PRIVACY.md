# Privacy

Nearhome is an early version. No outside expert has checked its security yet. We say "built with consent", and never that it is "fully compliant" with a law.

## Who can see what

- Only family members can open a family's stories. The database checks this on each request. See [Database](DATABASE.md#who-may-do-what).
- The parent hears each story first. It shows in the child's room only after a yes.
- The child's phone gets a separate copy of the recording that stops before the ending. It can't open the full recording, the written story, or cards from after that point.
- Drawings are seen by the family only. A photo of a paper drawing is painted anew on the phone, so the place and the camera's details never leave it. Nothing about a drawing goes to Sarvam or any other AI.
- Nothing is public. There is no feed, no search and no ranking.

## What we ask for

- **Parent:** email, password and first name.
- **Grandparent and child:** first name, and language for the grandparent. No email, phone number, photo or last name.

## What goes to Sarvam

- The recording, to turn it into text. The grandparent is told this before they agree.
- The text of the story, for cards and English.
- First names in the family, so that they are heard right.
- For "And then?": one fixed sentence for each language. No names, and nothing about the family or the story.

- From a visitor who tries their own story: the recording and its text, after a grown-up agrees. No names.

How long Sarvam keeps data is set in your own Sarvam account. Check its settings before real families use your copy.

## Visitors without an account

- **Sample family:** made-up people. "And then?" and the call are pretend: nothing is sent, nobody is rung and the microphone stays off.
- **A visitor's drawing** stays in their browser. It never goes to a server, and they can take it out of the sample book.
- **A visitor's own story:** goes through our server to Sarvam, and comes back as cards. Nearhome writes no sound, text or cards to a database, a file or a log. It is gone when the page is closed.
- **What stays:** one note in the database that somebody tried, with the time and cost, and one in the browser that today's try is used. Neither says who it was or what was said.

## Calls

- Voice goes encrypted from phone to phone. Nothing is recorded, and no AI listens. The microphone is on only from the tap until the call ends.
- If two phones can't reach each other directly, a relay from Metered passes the sound on. It stays encrypted, so the relay can't hear it.
- To connect, the two phones learn each other's internet address. Cloudflare's or Metered's server sees that address too.
- Supabase passes on who rings and how to connect, through a private line for one family. The app keeps no list of calls.

## Links

- A private link opens once, on one phone, and stops working after 7 days.
- Only a scrambled form of its secret is stored.
- WhatsApp messages about a question or a call hold only the site's plain address, never a private link.
- Pages opened by a secret link are kept out of search engines and don't pass their address on to other sites.

## Removing things

- A parent can remove any story, and a grandparent their own. The recording, the child's copy, drawings and questions about it go too.
- A parent can remove a single drawing for everyone.
- Notes of what was spent stay, even if the family is deleted, so that daily limits can't be reset. They hold the parent's account number, a story number, length, cost, tries and date. No names, and nothing that was said.
- Removing a whole family from the app is not built yet.

## Rules for parts still to come

- **Child's voice, and a drawing that is to be read aloud:** go to Sarvam only if the parent says yes.
- **Cloned voice:** never for a child. A grandparent must say yes, and can switch it off.
