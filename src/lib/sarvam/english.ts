import { z } from "zod";

/** What Sarvam 105B answers when it writes the English of numbered cards. */
export const cardEnglish = z.object({
  cards: z
    .array(
      z.object({
        // Asked for on every card. One card without it loses only its own English, not everybody's.
        original: z.preprocess((copied) => copied ?? "", z.string().describe("The text of this card, copied letter for letter")),
        card: z.number().int().describe("Number of the card"),
        english: z.string().describe("The English of exactly the text in original"),
      }),
    )
    .describe("The English of every card, one for each card number"),
});
export type CardEnglish = z.infer<typeof cardEnglish>;

export type EnglishCard = { card: number; original: string };

/** Each card as 105B reads it: its number and its original text. */
export const cardBlocks = (cards: EnglishCard[]) => cards.map(({ card, original }) => `Card ${card}\n${original}`);

/** Copying first makes 105B read the right card before it writes, and the copy shows which card it read. */
export const copyFirst = `For every card, first copy its text letter for letter into "original", then write the English of exactly that text into "english".`;

/** Only what is said: no spaces, punctuation or letter case, and one way to write each letter. */
const letters = (text: string) => text.normalize("NFC").toLocaleLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");

/** How many letters stand in both texts in the same order. */
function lettersInOrder(a: string[], b: string[]) {
  let row = new Array<number>(b.length + 1).fill(0);
  for (const letter of a) {
    const next = [0];
    for (let i = 0; i < b.length; i++) next.push(letter === b[i] ? row[i] + 1 : Math.max(row[i + 1], next[i]));
    row = next;
  }
  return row[b.length];
}

const sameLetters = 0.8;

/** True when 105B copied this card's text and not another's. A slip in a few letters is fine, a part or more than the card is not. */
export function isCopyOf(original: string, copied: string): boolean {
  const [a, b] = [[...letters(original)], [...letters(copied)]];
  if (!a.length || !b.length) return false;
  return lettersInOrder(a, b) >= sameLetters * Math.max(a.length, b.length);
}

/** What 105B wrote for each card, only where it also copied that card's own text. */
export function englishByCard(cards: EnglishCard[], answer: CardEnglish): Map<number, string> {
  const found = new Map<number, string>();
  for (const { card, original } of cards) {
    const item = answer.cards.find((one) => one.card === card && isCopyOf(original, one.original));
    if (item) found.set(card, item.english);
  }
  return found;
}

const articles = new Set(["a", "an", "the"]);
const wordsOf = (text: string) => text.split(/[\s\p{Pd}]+/u).map(letters).filter((word) => word && !articles.has(word));

const sameWords = 0.7;

/** True when most words of the shorter text stand in the longer one too, each counted as often as it is there. */
export function nearlySame(a: string, b: string): boolean {
  const [shorter, longer] = [wordsOf(a), wordsOf(b)].sort((x, y) => x.length - y.length);
  if (!shorter.length) return false;
  const left = new Map<string, number>();
  for (const word of longer) left.set(word, (left.get(word) ?? 0) + 1);
  let shared = 0;
  for (const word of shorter) {
    const count = left.get(word) ?? 0;
    if (!count) continue;
    left.set(word, count - 1);
    shared++;
  }
  return shared >= sameWords * shorter.length;
}

/**
 * Cards that tell different things but got nearly the same English: one of them has the other's.
 * Nobody can say which, so both are named. A line that the teller repeats is no mistake.
 */
export function sharedEnglish(cards: EnglishCard[], english: Map<number, string>): Set<number> {
  const written = cards.flatMap(({ card, original }) => (english.has(card) ? [{ card, original, english: english.get(card)! }] : []));
  const doubted = new Set<number>();
  written.forEach((one, i) => {
    for (const other of written.slice(i + 1)) {
      if (nearlySame(one.english, other.english) && !nearlySame(one.original, other.original)) doubted.add(one.card).add(other.card);
    }
  });
  return doubted;
}
