import { extensionFor } from "@/features/record/format";
import { makeCards } from "@/features/story/pipeline";
import { SarvamError, type SarvamRequest } from "@/lib/sarvam/client";
import { hearShort, type SpokenWord } from "@/lib/sarvam/speech";

import { mostLetters, type TryProblem, type TryReply } from "./try-limits";

/** The day's money for visitors, or for everyone, is used up. */
export class PotEmpty extends Error {}

type Try = {
  sound: Blob;
  type: string;
  language: string;
  /** Asked before anything is paid. Throws `PotEmpty` when there is no money left today. */
  reserve: () => Promise<void>;
  sarvam: SarvamRequest;
};

/**
 * One short recording to cards, in one go. It keeps nothing: no file, no row, no words in a log.
 * Problems that a visitor can meet come back as an answer. Anything else is thrown.
 */
export async function tryStory({ sound, type, language, reserve, sarvam }: Try): Promise<TryReply> {
  try {
    await reserve();
    const heardAt = Date.now();
    const heard = await hearShort(sarvam, { data: sound, fileName: `story.${extensionFor(type)}`, language });
    const heardMs = Date.now() - heardAt;
    if (!heard.text.trim()) return problem("quiet");
    const words = firstLetters(heard.words, mostLetters);
    // Text without times can't be matched to the voice, so there is nothing honest to show.
    if (!words.some((word) => word.text.trim() && word.end)) {
      noteProblem("no_times");
      return problem("busy");
    }
    const cardsAt = Date.now();
    const story = await makeCards(thrifty(sarvam), { ...heard, words }, language);
    const cardsMs = Date.now() - cardsAt;
    if (heardMs + cardsMs > 15_000) {
      console.warn(JSON.stringify({ event: "visitor_try_slow", heard_ms: heardMs, cards_ms: cardsMs }));
    }
    return { ok: true, story };
  } catch (error) {
    if (error instanceof PotEmpty) return problem("full");
    if (error instanceof SarvamError) {
      noteProblem(error.code);
      return problem(reasons[error.code]);
    }
    throw error;
  }
}

/** A short code for the log. Never anything that was said. */
const noteProblem = (code: SarvamError["code"] | "no_times") => console.warn(JSON.stringify({ event: "visitor_try_sarvam", code }));

const problem = (code: TryProblem): TryReply => ({ ok: false, problem: code });

const reasons: Record<SarvamError["code"], TryProblem> = {
  no_key: "closed",
  no_credit: "closed",
  busy: "busy",
  timeout: "busy",
  bad_reply: "busy",
  refused: "refused",
};

/** The first words, up to a number of letters. This keeps the cost of a try under what was noted. */
export function firstLetters(words: SpokenWord[], most: number) {
  let letters = 0;
  const end = words.findIndex((word) => (letters += word.text.length + 1) > most);
  return end === -1 ? words : words.slice(0, end);
}

/** Never pays twice for the same translation, and never lets a visitor wait for minutes. */
export function thrifty(request: SarvamRequest): SarvamRequest {
  const known = new Map<string, Promise<unknown>>();
  return <T>(path: string, ...[reply, options = {}]: [Parameters<typeof request<T>>[1], Parameters<typeof request<T>>[2]?]) => {
    const ask = () => request(path, reply, { ...options, timeoutMs: Math.min(options.timeoutMs ?? 15_000, 15_000), tries: 2 });
    if (path !== "/translate") return ask();
    const key = JSON.stringify(options.body);
    const answer = (known.get(key) as Promise<T> | undefined) ?? ask();
    known.set(key, answer);
    return answer;
  };
}
