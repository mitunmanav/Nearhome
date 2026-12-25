# Design

## One idea: an unfinished line

The line draws itself, and stops before it closes. The gap is the ending. Only a call can fill it. When the child draws the ending, the line closes into a loop, once. That is the one big moment.

You see it today in the logo, on the front page, in the voice line while recording, above the story cards, around the play button at bedtime, and beside each story in the family book. There a story with a drawing has a closed line. The piece that closes it is lamp yellow, because the ending was the missing piece.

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

Set once in `src/app/globals.css`.

| Name | Value | Used for |
| --- | --- | --- |
| `day` | `#F3F6FB` | Page by day |
| `sheet` | `#FFFFFF` | Raised areas |
| `ink` | `#211D47` | Text and lines |
| `soft` | `#575379` | Second text |
| `leaf` | `#1C7A5A` | Links, good news |
| `night` | `#17143A` | Recording, bedtime, "And then?" |
| `lamp` | `#F3B64C` | The gap in the line, the voice, and the main button |
| `alarm` | `#B3304D` | Problems, removing |

Keep lamp rare, so eyes know where to tap.

## Type

Baloo 2 for headings, with its Bengali and Tamil sisters. Noto Sans for text. Both are free and made for Indian scripts. A phone downloads only the scripts it shows. Body text is 17 px, and never under 16 px in a field, since iPhones zoom in on smaller ones.

## Layout

- Every screen is made for a phone, a tablet and a laptop. None of them is a stretched version of another.
- `Page` in `src/ui/layout.tsx` is the frame. By itself it is one narrow column, for a form or one single thing to do. With `wide` it uses the whole screen, and the content decides what stands side by side.
- **Front page and sign-up:** the words beside the unfinished line. On a phone the line stands between the words and the buttons.
- **Family page:** stories on the left, people on the right, from tablet width on. Settings have their own page, so that this one stays about stories.
- **Checking a story:** on a laptop the voice and the yes stand beside what the computer wrote.
- **Story room:** tiles in two columns on a tablet and three on a laptop. The newest story is the big one.
- **Story cards:** the line stands above the page, and beside it on a wide screen. The arrow keys turn the page at once, and only a finger or a button slides it.
- **Family book:** two columns once the book itself has the room.
- **Recipes, family settings and the grandparent's cards:** two columns from tablet width on.
- **Sample family:** its steps stand beside the content on a laptop, and above it on a phone or tablet.
- **A phone on its side** is wide but low. The `short` variant in `src/app/globals.css` is for it: smaller text, and the buttons stay in sight.
- One main button on each screen. The grandparent's is very large.
- Loading shapes hold the real place, so nothing jumps.
- An empty screen says what will appear, and how to get it.

## Motion

- Each move has a job: the voice line shows that the phone hears you, a button presses in, cards slide with the finger.
- Most take under a third of a second. Night and the line are slower on purpose.
- Bedtime dims over about 45 seconds. A tap brings the light and the buttons back for a few seconds. In the dark, the first tap does nothing else.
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
