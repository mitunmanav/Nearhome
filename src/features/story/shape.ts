import type { SpokenWord } from "@/lib/sarvam/speech";
import type { StoryPlan } from "./plan";

/**
 * Pure steps that turn a timed transcript and a plan into cards.
 * The plan only points at sentences. Every word on a card is the grandparent's own.
 */

export type Sentence = { text: string; words: { text: string; start: number; end: number }[]; start: number; end: number };

export type CardDraft = { position: number; text_original: string; start_seconds: number; end_seconds: number };
export type WordDraft = {
  position: number;
  word: string;
  romanised: string | null;
  meaning: string;
  start_seconds: number | null;
  end_seconds: number | null;
};

const longPauseSeconds = 0.9;
/**
 * Speech without a full stop has to end somewhere, but never in the middle of a thought, because
 * the halves would land on two cards. From `longSentence` words on, a comma, a dash or a short
 * breath is enough to end it. `mostWords` ends it anywhere, so a story without any mark still becomes cards.
 */
const longSentence = 30;
const mostWords = 60;
const shortPauseSeconds = 0.35;
const endsSentence = /[.?!।॥۔]["'”’)]*$/;
const softBreak = /[,،;؛\p{Pd}]["'”’)]*$/u;
const cardLimit = 5;
/** What a child can take in from one card. A single longer sentence still stays whole. */
const wordsOnCard = 20;

/** Some words come back without a time. They borrow the end of the word before them. */
export function fillTimes(words: SpokenWord[]) {
  let last = 0;
  return words
    .filter((w) => w.text.trim())
    .map((w) => {
      const start = Math.max(w.start ?? last, last);
      const end = Math.max(w.end ?? start, start);
      last = end;
      return { text: w.text.trim(), start, end };
    });
}

export function toSentences(words: SpokenWord[]): Sentence[] {
  const sentences: Sentence[] = [];
  let open: Sentence["words"] = [];

  const close = () => {
    if (!open.length) return;
    sentences.push({ text: open.map((w) => w.text).join(" "), words: open, start: open[0].start, end: open[open.length - 1].end });
    open = [];
  };

  for (const word of fillTimes(words)) {
    const previous = open[open.length - 1];
    const pause = previous ? word.start - previous.end : 0;
    if ((open.length >= 4 && pause > longPauseSeconds) || (open.length >= longSentence && roundSeconds(pause) >= shortPauseSeconds)) close();
    open.push(word);
    if (endsSentence.test(word.text) || (open.length >= longSentence && softBreak.test(word.text)) || open.length >= mostWords) close();
  }
  close();
  return sentences;
}

/** Even split, used when the model is not sure. Better plain cards than none. */
export function plainPlan(sentences: Sentence[]): StoryPlan {
  const count = Math.min(cardLimit, sentences.length);
  const cards = Array.from({ length: count }, (_, i) => {
    const from = Math.floor((i * sentences.length) / count);
    return { from, to: Math.floor(((i + 1) * sentences.length) / count) - 1, key: from };
  });
  return { title: "", ending_starts_at: null, cards, words: [] };
}

/** Index of the first sentence that gives the ending away, or the sentence count if none does. */
function endingIndex(plan: StoryPlan, sentences: Sentence[]) {
  const index = plan.ending_starts_at;
  // An "ending" at the very start would leave nothing to hear, so it must be a mistake.
  return index !== null && index > 0 && index < sentences.length ? index : sentences.length;
}

export function stopPoint(plan: StoryPlan, sentences: Sentence[]): number {
  return roundSeconds(sentences[endingIndex(plan, sentences) - 1].end);
}

/** One card, in sentence numbers: its voice plays `from` to `to`, and its text shows `first` to `last`. */
export type Span = { from: number; to: number; first: number; last: number };

/**
 * Cards in order, without overlaps, and never past the ending. A short story is shown as a whole:
 * while there is room for more cards, a card with too much to show becomes two.
 */
export function toSpans(plan: StoryPlan, sentences: Sentence[]): Span[] {
  const ending = endingIndex(plan, sentences);
  const count = (from: number, to: number) => sentences.slice(from, to + 1).reduce((sum, s) => sum + s.words.length, 0);
  const parts: StoryPlan["cards"] = [];
  let next = 0;

  for (const card of [...plan.cards].sort((a, b) => a.from - b.from)) {
    const from = Math.max(card.from, next);
    const to = Math.min(card.to, ending - 1);
    if (from > to || parts.length === cardLimit) continue;
    parts.push({ from, to, key: card.key >= from && card.key <= to ? card.key : from });
    next = to + 1;
  }

  while (parts.length < cardLimit) {
    const tooLong = parts.filter((p) => p.to > p.from && count(p.from, p.to) > wordsOnCard);
    if (!tooLong.length) break;
    const longest = tooLong.reduce((a, b) => (count(b.from, b.to) > count(a.from, a.to) ? b : a));
    parts.splice(parts.indexOf(longest), 1, ...halves(longest, count));
  }

  return parts.map(({ from, to, key }) => {
    // Starts with the sentence that matters most, and takes in its neighbours while there is room.
    let first = key;
    let last = key;
    for (;;) {
      if (last < to && count(first, last + 1) <= wordsOnCard) last++;
      else if (first > from && count(first - 1, last) <= wordsOnCard) first--;
      else return { from, to, first, last };
    }
  });
}

/** Two cards from one, cut between sentences so that both hold about the same number of words. */
function halves({ from, to, key }: StoryPlan["cards"][number], count: (from: number, to: number) => number): StoryPlan["cards"] {
  let cut = from;
  const gap = (at: number) => Math.abs(count(from, at) - count(at + 1, to));
  for (let at = from + 1; at < to; at++) if (gap(at) < gap(cut)) cut = at;
  return [
    { from, to: cut, key: key <= cut ? key : from },
    { from: cut + 1, to, key: key > cut ? key : cut + 1 },
  ];
}

export function toCards(spans: Span[], sentences: Sentence[]): CardDraft[] {
  return spans.map(({ from, to, first, last }, i) => {
    const start = roundSeconds(sentences[from].start);
    return {
      position: i + 1,
      text_original: joined(sentences, first, last),
      start_seconds: start,
      end_seconds: Math.max(roundSeconds(sentences[to].end), start + 0.1),
    };
  });
}

export const joined = (sentences: { text: string }[], first: number, last: number) =>
  sentences
    .slice(first, last + 1)
    .map((s) => s.text)
    .join(" ");

export const bare = (text: string) => text.toLocaleLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");

/** The words said before the ending, with their places in the recording. */
export function wordsBeforeEnding(plan: StoryPlan, sentences: Sentence[]) {
  return sentences.slice(0, endingIndex(plan, sentences)).flatMap((s) => s.words);
}

/** Keeps only words the grandparent really said before the ending, each with its place in the recording. */
export function toWords(plan: StoryPlan, sentences: Sentence[]): WordDraft[] {
  const spoken = wordsBeforeEnding(plan, sentences);
  const seen = new Set<string>();
  const words: WordDraft[] = [];

  for (const item of plan.words) {
    const wanted = bare(item.word);
    const said = spoken.find((w) => bare(w.text) === wanted);
    if (!wanted || !said || seen.has(wanted) || words.length === 3) continue;
    seen.add(wanted);
    const timed = said.end > said.start;
    words.push({
      position: words.length + 1,
      word: item.word.trim(),
      romanised: item.romanised.trim() || null,
      meaning: item.meaning.trim(),
      start_seconds: timed ? roundSeconds(said.start) : null,
      end_seconds: timed ? roundSeconds(said.end) : null,
    });
  }
  return words;
}

/** "The ending starts at the first sentence" would leave nothing to hear. It is a mistake, so nothing else in such a plan is trusted at once. */
const endsAtOnce = (plan: StoryPlan) => plan.ending_starts_at !== null && plan.ending_starts_at <= 0;

/** A plan is good enough to show when it leaves something to hear, its cards cover most of the story before the ending, its words are all there and its title can be read. */
export function isGoodPlan(plan: StoryPlan, sentences: Sentence[], needsWords = true): boolean {
  return !endsAtOnce(plan) && coversEnough(plan, sentences) && (!needsWords || hasAllWords(plan, sentences)) && hasLatinLetter(plan.title);
}

/** True when the plan has cards and they cover at least two thirds of the words before the ending. */
export function coversEnough(plan: StoryPlan, sentences: Sentence[]): boolean {
  const spans = toSpans(plan, sentences);
  if (!spans.length) return false;
  const before = sentences.slice(0, endingIndex(plan, sentences));
  const total = before.reduce((sum, s) => sum + s.words.length, 0);
  const covered = spans.reduce((sum, { from, to }) => sum + sentences.slice(from, to + 1).reduce((n, s) => n + s.words.length, 0), 0);
  return covered * 3 >= total * 2;
}

function hasAllWords(plan: StoryPlan, sentences: Sentence[]): boolean {
  const before = sentences.slice(0, endingIndex(plan, sentences));
  const different = new Set(before.flatMap((s) => s.words.map((w) => bare(w.text))).filter(Boolean)).size;
  return toWords(plan, sentences).length >= Math.min(3, different);
}

export const hasLatinLetter = (text: string) => /\p{Script=Latin}/u.test(text);

/** Positive if a is the better plan: one that leaves something to hear first, then cards that cover enough, then more words, then a readable title. */
export function comparePlans(a: StoryPlan, b: StoryPlan, sentences: Sentence[]): number {
  const ending = Number(endsAtOnce(b)) - Number(endsAtOnce(a));
  if (ending) return ending;
  const cover = Number(coversEnough(a, sentences)) - Number(coversEnough(b, sentences));
  if (cover) return cover;
  const words = toWords(a, sentences).length - toWords(b, sentences).length;
  if (words) return words;
  return Number(hasLatinLetter(a.title)) - Number(hasLatinLetter(b.title));
}

/**
 * True if a card or word is over by the stop point. The child sees nothing later.
 * A very short card may end up to 0.1 seconds late from rounding. The database has the same rule.
 */
export const endsInTime = (end: number, stopAt: number) => Math.round((end - stopAt) * 100) <= 10;

export const roundSeconds = (seconds: number) => Math.round(seconds * 100) / 100;
