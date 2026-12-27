import { SarvamError, type SarvamRequest } from "@/lib/sarvam/client";
import { translate } from "@/lib/sarvam/translate";

import type { StoryPlan } from "./plan";
import { bare, hasLatinLetter, roundSeconds, wordsBeforeEnding, type Sentence, type WordDraft } from "./shape";

/** Words that carry no meaning alone, so they are no word for a child to learn. */
const littleWords = new Set([
  "the", "a", "an", "and", "or", "but", "of", "to", "in", "on", "at", "is", "was", "were", "be",
  "that", "this", "it", "he", "she", "they", "his", "her", "their", "then", "there", "so", "not",
  "very", "had", "has", "have", "with", "from", "for", "by", "as",
]);

const mostCandidates = 8;
const mostEnglishWords = 3;
const mostWords = 3;

type Candidate = { text: string; key: string; count: number; first: number; start: number; end: number };

const cutEnd = (text: string) => text.trim().replace(/[\p{P}\p{S}]+$/u, "").trim();
const countOf = (text: string) => [...text].length;

/**
 * Words for a story in a language 105B doesn't know. The plan's words are English, so they can't be
 * found in the recording. We pick words the grandparent really said before the ending, translate
 * each one alone, and keep the best three, in the order they are spoken.
 */
export async function ownWords(request: SarvamRequest, plan: StoryPlan, sentences: Sentence[], languageCode: string): Promise<WordDraft[]> {
  const seen = new Map<string, Candidate>();
  wordsBeforeEnding(plan, sentences).forEach((item, index) => {
    const text = cutEnd(item.text);
    const key = bare(text);
    if (countOf(key) < 3 || /\p{Nd}/u.test(text)) return;
    const found = seen.get(key);
    if (found) found.count += 1;
    else seen.set(key, { text, key, count: 1, first: index, start: item.start, end: item.end });
  });

  const candidates = [...seen.values()]
    .sort((a, b) => b.count - a.count || countOf(b.key) - countOf(a.key) || a.first - b.first)
    .slice(0, mostCandidates);

  const asked = await Promise.all(
    candidates.map(async (candidate) => {
      try {
        return { ...candidate, english: cutEnd(await translate(request, candidate.text, languageCode, "en-IN")) };
      } catch (error) {
        // One word that Sarvam can't translate drops that word only.
        if (error instanceof SarvamError) return null;
        throw error;
      }
    }),
  );

  const kept: (Candidate & { english: string })[] = [];
  for (const item of asked) {
    if (!item) continue;
    const { english } = item;
    if (!english || !hasLatinLetter(english)) continue;
    if (english.split(/\s+/).filter(Boolean).length > mostEnglishWords) continue;
    if (english.toLocaleLowerCase() === item.text.toLocaleLowerCase()) continue;
    if (littleWords.has(english.toLocaleLowerCase())) continue;
    if (kept.some((other) => other.english.toLocaleLowerCase() === english.toLocaleLowerCase())) continue;
    kept.push(item);
  }

  const planned = new Set(plan.words.flatMap((item) => [item.word.trim().toLocaleLowerCase(), item.meaning.trim().toLocaleLowerCase()]).filter(Boolean));
  const chosen = [...kept.filter((item) => planned.has(item.english.toLocaleLowerCase())), ...kept.filter((item) => !planned.has(item.english.toLocaleLowerCase()))]
    .slice(0, mostWords)
    .sort((a, b) => a.first - b.first);

  return chosen.map((item, i) => {
    const timed = item.end > item.start;
    return {
      position: i + 1,
      word: item.text,
      romanised: null,
      meaning: item.english,
      start_seconds: timed ? roundSeconds(item.start) : null,
      end_seconds: timed ? roundSeconds(item.end) : null,
    };
  });
}
