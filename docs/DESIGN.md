# Design

## One idea: an unfinished line

The line draws itself, and stops before it closes. The gap is the ending. Only a call can fill it. When the child draws the ending, the line closes into a loop, once. That is the one big moment.

## One thread through the screens

Kids mode reads as one story thread, never a menu of features: story, bedtime, "And then?", the call, the drawing, the family book. The front page is the demo. It shows the five steps of the walk with the same names and numbers as the walk's own screens, each a link to its screen: bedtime, story cards, the call, draw the ending, family book. On every screen of the walk one main button leads to the next, and after the book to a story of one's own. What a visitor can do for real stands together under "Now you": tell half a story, call a second phone, cook from a recipe. In the child's room the newest story carries its one next step, from what is saved: ask the grandparent, then draw the ending, then see it in the family book. A call is not saved for a story, so it is never a step there.

"For grown-ups" is the second mode. It gets one short part on the front page, linking to `/demo/grown-ups`, so the children's story keeps the page.

You see the line today in the logo, on the front page, in the voice line while recording, around the picture of every story, and in the family book. There a story with a drawing has a closed line. The piece that closes it is lamp yellow, because the ending was the missing piece.

## The look: a grandmother's quilt

- **Patches.** A story is a piece of cloth in one of four dyes, with a block print and a running stitch along its edge. A family's stories lie together like a quilt.
- **Hoop.** The picture of a story sits in a round embroidery hoop. The rim of the hoop is the unfinished line, so it has a gap, and the lamp dot marks it. At "And then?" the hoop is empty.
- **Pictures.** Places are drawn in code, in `src/ui/art`. A visitor's own story also gets pictures for each card from `public/nearhome/story` (Fluent Emoji 3D, MIT) or our own crow pictures.
- **A picture never hints at an ending.** A visitor's story gets a place and up to two pictures for each card, found by a fixed list of words in that card's English. Only shown cards are read, so nothing after the stop point can show. A family's story still gets a quiet place from its id.
- **A story keeps its cloth.** It wears the same one on its story cards and in the sample book. The crow's is peacock.
- **Quiet around it.** Forms, settings and long texts stay plain, so that the patches stand out.

## Screens

```mermaid
flowchart TD
  A[Family setup] -->|private link| B[Tell a story, stop before the ending]
  B --> C[Parent listens and approves]
  C --> D[Bedtime]
  D --> E[Story cards and 3 words]
  E -->|And then?| F[Real call: the ending]
  F --> G[Draw the ending]
  G --> H[Family book]
  H -->|next story| B
```

## Colours

Set once in `src/app/globals.css`. Light is the default, and `html[data-theme="dark"]` flips the page values. `day` and `night` stay the same in both themes.

| Name | Light | Dark | Used for |
| --- | --- | --- | --- |
| `day` | `#FFFBF6` | `#FFFBF6` | Fixed light: text on dark cloth and night screens. `bg-day` turns into `milk` in the dark theme |
| `milk` | `#FFFBF6` | `#1A1526` | The page |
| `sheet` | `#FFFFFF` | `#403154` | Raised areas |
| `line` | `#E6D6EF` | `#524160` | Edges, the line that is still empty |
| `ink` | `#300C43` | `#FFF8F1` | Text and lines |
| `soft` | `#725D81` | `#D3C4E1` | Second text |
| `leaf` | `#7211C9` | `#DEB3FF` | Links, good news |
| `night` | `#231833` | `#231833` | Recording, bedtime, "And then?" |
| `lamp` | `#FFBE19` | `#FFD166` | The gap in the line, the voice, and the main button |
| `lamp-deep` | `#E39F2A` | `#E0A63A` | The lower edge of the lamp button |
| `alarm` | `#B61B41` | `#FF9BB3` | Problems, removing |
| `berry` | `#7E0BD1` | `#E1B4FF` | The main button's glow and other strong accents |
| `indigo` | `#3D2A7A` | `#33235F` | Cloth. Also the side of short pages |
| `peacock` | `#24557A` | `#1F4A66` | Cloth |
| `jamun` | `#5B2A86` | `#47206B` | Cloth |
| `kokum` | `#8A3468` | `#6B284F` | Cloth |
| `sky` | `#F5EDFF` | `#322544` | Light area: empty screens |
| `blush` | `#FFECE2` | `#49283D` | Light area: problems |
| `mint` | `#E0F5EA` | `#1E3B3C` | Light area: good news |
| `lilac` | `#F2E8FF` | `#39284F` | Light area: words |

Keep lamp rare, so eyes know where to tap. Text on every cloth is `day` or `sheet`, and all text reaches a contrast of at least 4.5 to 1, or 3 to 1 when it is large. On cloth, a quiet button needs `text-day!`.

## Type

Fredoka for headings and text in Latin letters. Noto faces, named Nearhome Script, for Devanagari, Tamil and Bengali. All are free, and their files are in `public/nearhome/fonts`. A phone downloads only the scripts it shows. Body text is 17 px, and never under 16 px in a field, since iPhones zoom in on smaller ones.

Until a font has loaded, a system font stands in at nearly the same width, so lines don't jump. Heading Meanwhile and Body Meanwhile cover Latin letters. The other scripts have no such stand-in yet, so the grandparent's screens can still move a little on the first visit.

## Layout

- Every screen is made for a phone, a tablet and a laptop. None of them is a stretched version of another. There is one copy of each recording, call and form in the page.
- `Page` in `src/ui/layout.tsx` is the frame. By itself it is one narrow column, for a form or one single thing to do. With `place` it also gets a picture: a cloth side on a laptop, a band on a tablet, nothing on a phone, where the form comes first. With `wide` it uses the whole screen, and the content decides what stands side by side.

| Screen | Phone | Tablet | Laptop |
| --- | --- | --- | --- |
| Front page | Words, two buttons, then the evening picture with both of them. The five steps one under the other, stories two by two, what Sarvam does in two columns | The same, larger. Steps three and two, stories three by three, what Sarvam does as a table | Words left, picture right. Steps in one row, six stories in one row on a wide screen, the table at most 64rem wide |
| Walk of the sample family | Numbers on top | Numbers with names on top | Numbers with names on top |
| The call of the walk | Face and heading, then three choices under each other, each as wide as the column. The first is lamp yellow, the others are quieter. The way on is a small outlined button below them, then one question at a time. On its side: face left, choices right | The same, larger | Choices left, questions right, both beginning on one line |
| The call between two phones | Two numbered steps. The one to do now has the strong edge. Once the other phone is there, the code of step 1 folds away and "Call" is in view | The steps side by side, the code stays | The same |
| Story room | Newest story as a tall patch with its next step, the others as rows | Newest across the page with its next step, two columns below | Newest is large with its next step, the others beside it |
| Story cards | Picture above the words | A large picture above the words | Picture on the left, words on the right |
| Bedtime | Hoop in the middle. In a sample story the logo and the steps stand above it | The same, larger | Hoop left, words right |
| Sample family book | One column | Two columns | Three columns with small covers, read from left to right |
| Telling half a story | Two choices, then the small print | The same, larger | Choices left and larger, the small print beside them |
| Family page | What waits for a yes, stories, then people | Stories left, people right | The same, and waiting stories in pairs on a wide one |
| Checking a story | One column | Voice beside the yes, cards two by two | Voice and yes stay in view beside the cards |
| Family book | One column | Two columns | Three columns |
| Telling a story | Words, then the microphone in the hoop, then a wide button to call the child | Large microphone in the middle | Words left, microphone right |
| Drawing | Paper above the tools | The same | Paper left, tools right |

- **Story cards have a fixed height.** A long text scrolls inside its page, so Back, Hear and Next are always in sight. `--above` says how much room the frame takes. Under the cards of the sample stories stands one short line, and `--above` counts it too (`cards-page.tsx`), so the page doesn't scroll.
- **A phone on its side** is wide but low. The `short` variant in `src/app/globals.css` is for it. The picture, the microphone or the stop button stands beside the words, and the buttons stay in sight. `low` is for very small phones held upright.
- **The footer** has the same four links everywhere (`src/ui/site-footer.tsx`): For your own family, Questions, Privacy, Code. On a phone they are two rows of two. It stands at the end of the front page, the start page, the family page, its settings and the help pages. Not on story cards, bedtime, recording, calls or drawing, which fill the screen exactly.
- **Parts of the front page** stand 3rem apart on a phone, 4rem on a tablet and 4.5rem on a laptop.
- **Only what is shown is loaded.** The front page has the crow, Priya and the dish as four small files of its own, a phone gets only its part of the evening picture (`scene-phone.webp`), and the six story titles use the phone's own font. Links fetch their pages ahead, so a page never asks for a large picture itself: the screen that shows it does (`tests/ahead.test.ts`).
- Nothing floats over text. The header of the front page scrolls away with it.
- One main button on each screen. The grandparent's is very large.
- Loading shapes hold the real place, so nothing jumps.
- An empty screen says what will appear, and how to get it.

## Motion

- Each move has a job: the voice line shows that the phone hears you, a button presses in, cards slide with the finger.
- A new page's content comes in once over 260 ms (`animate-page`), and reduced motion switches it off.
- Most take under a third of a second, and start fast and settle slowly (`ease-settle`). Night and the line are slower on purpose.
- Bedtime dims over about 45 seconds. A tap brings the light and the buttons back for a few seconds. In the dark, the first tap does nothing else. In a sample story the logo and the steps fade and come back together with the buttons, and a key brings them back too.
- When a drawing is saved, the missing piece draws itself in about 2 seconds, once. In the book it is simply closed.
- With reduced motion set on the phone, moves are switched off, and bedtime dims in a few steps.
- No confetti, no bouncing. No sound starts by itself, except two soft notes when someone calls.

## Words

- Plain and short. Say what happens when you tap.
- What can't be undone takes two taps, and a quick double tap counts as one: start over, remove a drawing.
- Problems say what went wrong and what to do, and that the story is safe when it is.
- Calls off: no word about why, and nothing that asks to call. "The story rests here." The child may still draw what they think happened next.
- A guess by a computer says that it is one, and who decides. It speaks about the story, never about how the grandparent told it. "Not checked" never looks like "all fine".
- When a card is wrong, the computer heard it wrong. Never the grandparent, who told it right.
- What was hard to read is asked: "Does the paper say this?" The app never fills the gap with a guess.
- Grandparents read their own language. Say it so that it fits any grandmother or grandfather, and any faith.
