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

/** The line numbers of the numbered steps, or null when the paper has no clear 1, 2, 3... at least twice. */
export function numberedSteps(lines: Line[]): number[] | null {
  const found: { at: number; number: number }[] = [];
  lines.forEach((line, at) => {
    const number = stepNumber(line.text);
    if (number !== null) found.push({ at, number });
  });
  if (found.length < 2 || found.some((step, i) => step.number !== i + 1)) return null;
  return found.map((step) => step.at);
}

/** A step begins with a number, then . or ), then something that is not a digit. 1.5 and "1 कप" are amounts. */
export function stepNumber(text: string): number | null {
  const match = text.match(/^\s*(\p{Nd}+)\s*[.)](?!\p{Nd})\s*\S/u);
  if (!match) return null;
  return Number([...match[1]].map((digit) => digitValue(digit)).join(""));
}

/** True when the English starts with the original's step number, then . or ), then a space. */
export function hasStepNumber(original: string, english: string): boolean {
  const step = stepNumber(original);
  if (step === null) return true;
  return new RegExp(`^\\s*${step}\\s*[.)]\\s+`).test(english);
}

/** The original without its leading step number, for comparing the recipe's numbers. */
export function withoutStepNumber(text: string): string {
  const match = text.match(/^\s*\p{Nd}+\s*[.)](?!\p{Nd})\s*/u);
  return match ? text.slice(match[0].length) : text;
}

/** Puts the original's step number in front of English that lacks it. */
export function withStepNumber(original: string, english: string): string {
  const step = stepNumber(original);
  if (step === null) return english;
  const text = english.trimStart();
  if (!text) return english;
  const leading = text.match(/^(\d+)([.)])(\s*)/);
  if (leading && Number(leading[1]) === step) {
    const rest = text.slice(leading[0].length);
    return rest ? `${leading[1]}${leading[2]} ${rest}` : text;
  }
  return `${step}. ${text}`;
}

/** The title for a paper with numbered steps: the plan's line if it stands before them, else the first line when it can be one. */
function titleForSteps(plan: RecipePlan, lines: Line[], unclear: string[][], firstStep: number): number | null {
  const canBeTitle = (at: number) => at >= 0 && at < lines.length && lines.length > 1 && lines[at].text.length <= longestTitle && !unclear[at].length;
  const wanted = plan.title_line;
  if (wanted !== null && wanted >= 0 && wanted < firstStep) return canBeTitle(wanted) ? wanted : null;
  // The first line can be the title also right before step 1, because not every paper lists what goes in.
  if (firstStep < 1) return null;
  return !/\p{Nd}/u.test(lines[0].text) && canBeTitle(0) ? 0 : null;
}

export function toRecipeCards(plan: RecipePlan, lines: Line[]): { title: string | null; cards: RecipeCardDraft[] } {
  const steps = numberedSteps(lines);
  const stepNumberAt = new Map((steps ?? []).map((at) => [at, stepNumber(lines[at].text)]));
  const unclear = lines.map((line, i) => {
    if (!line.sure) return [line.text];
    const pieces = plan.unclear.filter((doubt) => doubt.line === i && doubt.piece.trim()).map((doubt) => doubt.piece.trim());
    const doubted = stepNumberAt.get(i);
    // A step's own "2." is known once numberedSteps found the step.
    const kept = pieces.filter((piece) => {
      if (doubted === null || doubted === undefined) return true;
      const mark = piece.match(/^\s*(\p{Nd}+)\s*[.)]\s*$/u);
      if (!mark) return true;
      const markNumber = Number([...mark[1]].map((digit) => digitValue(digit)).join(""));
      return markNumber !== doubted;
    });
    // A piece that isn't really in its line still means that something in this line is wrong.
    return [...new Set(kept.map((piece) => (line.text.includes(piece) ? piece : line.text)))];
  });
  const named = steps
    ? titleForSteps(plan, lines, unclear, steps[0])
    : (() => {
        // A name that was hard to read stays on a card, where its question is asked.
        const titleLine = plan.title_line === null ? undefined : lines[plan.title_line];
        return titleLine && titleLine.text.length <= longestTitle && !unclear[plan.title_line ?? 0].length && lines.length > 1 ? plan.title_line : null;
      })();
  const rest = lines.flatMap((_, i) => (i === named ? [] : [i]));

  const groups: { part: RecipeCardDraft["part"]; lines: number[] }[] = [];
  if (steps) {
    const first = steps[0];
    const before = rest.filter((i) => i < first);
    if (before.length) groups.push({ part: "ingredients", lines: before });
    const starts = new Set(steps);
    for (const i of rest) {
      if (i < first) continue;
      if (starts.has(i) && groups.length < cardLimit) groups.push({ part: "step", lines: [i] });
      else groups[groups.length - 1].lines.push(i);
    }
  } else {
    const starts = new Map(plan.cards.map((card) => [card.starts_at, card.part]));
    for (const i of rest) {
      const part = starts.get(i);
      if (!groups.length || (part && groups.length < cardLimit)) groups.push({ part: part ?? "step", lines: [i] });
      else groups[groups.length - 1].lines.push(i);
    }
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
