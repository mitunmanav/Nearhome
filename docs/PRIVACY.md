# Privacy

Nearhome is an early version. No outside expert has checked its security yet. We say "built with consent", and never that it is "fully compliant" with a law.

## Who can see what

- Only family members can open a family's stories. The database checks this on each request. See [Database](DATABASE.md#who-may-do-what).
- The parent hears each story first. It shows in the child's room only after a yes.
- The child's phone gets a separate copy of the recording that stops before the ending. It can't open the full recording, the written story, or cards from after that point.
- Drawings are seen by the family only. A photo of a paper drawing is painted anew on the phone, so the place and the camera's details never leave it. A drawing goes to Sarvam only if a parent agreed, see below.
- A computer's guess about a story is seen by parents only. It holds two yes or no answers and no words of the story.
- A recipe and its photo show in the child's room only after a parent's yes. The photo is painted anew on the phone, like a drawing.
- Nothing is public. There is no feed, no search and no ranking.

## What we ask for

- **Parent:** email, password and first name.
- **Grandparent and child:** first name, and language for the grandparent. No email, phone number, photo or last name.

## What goes to Sarvam

- The recording, to turn it into text. The grandparent is told this before they agree.
- The text of the story, for cards and English. When a parent opens a story to check it, the text goes once more, to guess if the ending slipped out or if it may not suit a young child.
- First names in the family, so that they are heard right.
- For "And then?": one fixed sentence for each language. No names, and nothing about the family or the story.
- **A drawing, only if a parent agreed** on the family page, and only when the grandparent taps to hear it. Just the picture is sent, without names, title or story. What is written on the drawing itself can be seen. The description then goes to be translated and spoken. A drawing saved from a parent's phone needs the yes for every child in the family.
- **A recording of names, only if the parent taps "Say the names instead".** It holds the names in it. Nearhome keeps neither the recording nor what was heard, until the parent saves the form.
- **The photo of a recipe,** when somebody sends one. The page says so before. Its text goes on to be sorted into cards and translated. Take care with a page that holds more than the recipe.
- From a visitor who tries their own story: the recording and its text, after a grown-up agrees. No names.

How long Sarvam keeps data is set in your own Sarvam account. Check its settings before real families use your copy. For photos of recipes, Sarvam's own docs disagree: one page says 8 days, another 45. Removing a recipe in Nearhome does not remove Sarvam's copy earlier.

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

## Taking back the yes for drawings

A parent can tap "Stop sending drawings" at any time. From then on nothing more is sent, and the database refuses it too. Descriptions that were already made are no longer offered on the page. They stay stored, and are deleted with their drawing or story. A request that is on its way at that moment can't be called back.

## Removing things

- A parent can remove any story, and a grandparent their own. The recording, the child's copy, drawings, their descriptions and questions about it go too. The same goes for a recipe, its photo and its cards.
- A parent can remove a single drawing for everyone. Its description and its sound go too.
- Notes of what was spent stay, even if the family is deleted, so that daily limits can't be reset. They hold the parent's account number, a story number, length, cost, tries and date. No names, and nothing that was said.
- Removing a whole family from the app is not built yet.

## Rules for parts still to come

- **Child's voice:** goes to Sarvam only if the parent says yes.
- **Cloned voice:** never for a child. A grandparent must say yes, and can switch it off.
