import type { Line } from "./lines";
import type { RecipePlan } from "./plan";

/**
 * Pure steps that turn lines and a plan into cards. The plan only says where a card begins, so no
 * line can get lost, change or come from somewhere else.
 */

export type RecipeCardDraft = { position: number; part: "ingredients" | "step"; text_original: string; unclear: string[] };

const cardLimit = 12;
/** A line longer than this is no name for a dish. */
const longestTitle = 80;

/** The lines spread evenly over the cards, used when the plan makes no sense or the planner doesn't know the language. */
export function plainRecipe(lines: Line[]): RecipePlan {
  const each = Math.ceil(lines.length / cardLimit);
  return { title_line: null, cards: lines.flatMap((_, i) => (i % each ? [] : [{ starts_at: i, part: "step" as const }])), unclear: [] };
}

export function toRecipeCards(plan: RecipePlan, lines: Line[]): { title: string | null; cards: RecipeCardDraft[] } {
  const unclear = lines.map((line, i) => {
    if (!line.sure) return [line.text];
    const pieces = plan.unclear.filter((doubt) => doubt.line === i && doubt.piece.trim()).map((doubt) => doubt.piece.trim());
    // A piece that isn't really in its line still means that something in this line is wrong.
    return [...new Set(pieces.map((piece) => (line.text.includes(piece) ? piece : line.text)))];
  });

  // A name that was hard to read stays on a card, where its question is asked.
  const titleLine = plan.title_line === null ? undefined : lines[plan.title_line];
  const named = titleLine && titleLine.text.length <= longestTitle && !unclear[plan.title_line ?? 0].length && lines.length > 1 ? plan.title_line : null;
  const rest = lines.flatMap((_, i) => (i === named ? [] : [i]));

  const starts = new Map(plan.cards.map((card) => [card.starts_at, card.part]));
  const groups: { part: RecipeCardDraft["part"]; lines: number[] }[] = [];
  for (const i of rest) {
    const part = starts.get(i);
    if (!groups.length || (part && groups.length < cardLimit)) groups.push({ part: part ?? "step", lines: [i] });
    else groups[groups.length - 1].lines.push(i);
  }

  return {
    title: named === null ? null : lines[named].text,
    cards: groups.map((group, i) => ({
      position: i + 1,
      part: group.part,
      text_original: group.lines.map((line) => lines[line].text).join("\n"),
      unclear: [...new Set(group.lines.flatMap((line) => unclear[line]))],
    })),
  };
}

/** Every number in a text, in our own digits, sorted. ५ and 5 are the same number. */
const numbers = (text: string) =>
  (text.normalize("NFKC").replace(/\p{Nd}/gu, (digit) => String(digitValue(digit))).match(/\d+/g) ?? []).map(Number).sort((a, b) => a - b).join(" ");

/** Digits of every script stand in rows of ten, and each row begins with its zero. */
function digitValue(digit: string) {
  const code = digit.codePointAt(0) ?? 0;
  let zero = code;
  while (code - zero < 9 && /\p{Nd}/u.test(String.fromCodePoint(zero - 1))) zero--;
  return code - zero;
}

/** A translation that changed, lost or added a number is worse than none, because somebody cooks by it. */
export const sameNumbers = (original: string, english: string) => numbers(original) === numbers(english);
