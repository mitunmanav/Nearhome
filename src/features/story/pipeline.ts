import { findLanguage } from "@/lib/languages";
import { SarvamError, type SarvamRequest } from "@/lib/sarvam/client";
import { englishByCard, sharedEnglish, type EnglishCard } from "@/lib/sarvam/english";
import { readSpeechJob, startSpeechJob, type Transcript } from "@/lib/sarvam/speech";
import { translate } from "@/lib/sarvam/translate";
import type { Story } from "@/lib/supabase/types";
import { soundSeconds } from "@/lib/sound/length";
import { LimitReached } from "@/lib/usage";
import { checkEnglish, usableEnglish } from "./english";
import { ownWords } from "./own-words";
import { planStory, type StoryPlan } from "./plan";
import { comparePlans, coversEnough, hasLatinLetter, isGoodPlan, joined, plainPlan, stopPoint, toCards, toSentences, toSpans, toWords, type CardDraft, type Span, type WordDraft } from "./shape";

/**
 * uploaded, transcribing, transcribed, ready.
 * Each step saves its result, so work can stop anywhere and carry on later.
 */

/** Recorders stop at 10 minutes, but a phone that is busy with something else may stop up to a minute late. */
export const mostStorySeconds = 660;

export type StoryStore = {
  /** Returns nothing if another phone is already working on this story. */
  claim(): Promise<Story | null>;
  release(): Promise<void>;
  names(story: Story): Promise<string[]>;
  readAudio(story: Story): Promise<Blob>;
  /** The measured length, so that the database notes the cost of what is really sent. */
  saveLength(seconds: number): Promise<void>;
  /** Asked before every paid run. The database works out the cost and counts the tries. */
  reserve(story: Story): Promise<void>;
  saveJob(jobId: string): Promise<void>;
  /** What was said, if an earlier run saved it. */
  readTranscript(story: Story): Promise<Transcript | null>;
  saveTranscript(story: Story, transcript: Transcript): Promise<void>;
  saveCards(result: { title: string; stopAt: number; cards: (CardDraft & { text_english: string | null })[]; words: WordDraft[] }): Promise<void>;
  fail(code: string): Promise<void>;
  /** Not a failure: the story waits, and the family sees why. */
  wait(code: string): Promise<void>;
};

type Tools = {
  store: StoryStore;
  sarvam: SarvamRequest;
  budgetMs?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<unknown>;
};

export async function workOnStory({ store, sarvam, budgetMs = 240_000, now = Date.now, sleep = wait }: Tools): Promise<void> {
  const finishBy = now() + budgetMs;
  const story = await store.claim();
  if (!story) return;
  // Once the words are heard and saved, a refusal says nothing about the recording.
  let heard = false;

  try {
    let jobId = story.speech_job_id;
    let transcript = story.status === "transcribed" ? await store.readTranscript(story) : null;
    let reserved = false;

    if (story.status === "uploaded") {
      const sound = await store.readAudio(story);
      const seconds = await soundSeconds(sound);
      if (seconds === null) return await store.fail("length_unknown");
      if (seconds > mostStorySeconds) return await store.fail("recording_too_long");
      // Always written, also when it seems the same: the row may have changed since it was read.
      await store.saveLength(seconds);
      await store.reserve(story);
      reserved = true;
      jobId = await startSpeechJob(sarvam, {
        data: sound,
        fileName: story.audio_path?.split("/").pop() ?? "recording",
        type: story.audio_type ?? "audio/webm",
        language: story.language,
        names: await store.names(story),
      });
      await store.saveJob(jobId);
    } else if (story.status !== "transcribing" && story.status !== "transcribed") {
      return await store.release();
    }

    while (!transcript) {
      if (!jobId) return await store.fail("speech_failed");
      const job = await readSpeechJob(sarvam, jobId);
      if (job.state === "failed") return await store.fail("speech_failed");
      if (job.state === "done") {
        transcript = job.transcript;
        if (!transcript.words.some((w) => w.text.trim())) return await store.fail("nothing_heard");
        await store.saveTranscript(story, transcript);
      } else {
        if (now() + 4_000 > finishBy) return await store.release();
        await sleep(4_000);
      }
    }

    heard = true;
    // Cards cost money too, so a run that only makes cards also counts as a try.
    if (!reserved) await store.reserve(story);
    await store.saveCards(await makeCards(sarvam, transcript, story.language));
  } catch (error) {
    if (error instanceof LimitReached) return await store.wait(error.code);
    if (error instanceof SarvamError) {
      return error.code === "refused" && !heard ? await store.fail("speech_refused") : await store.wait(`sarvam_${error.code}`);
    }
    await store.wait("unexpected");
    throw error;
  }
}

/** The visitor's browser waits 60 seconds from the start of the request. */
export const visitorWaitMs = 60_000;
/** So much time is kept before a 105B English call, or Translate is used instead. */
export const englishNeedsMs = 20_000;

type CardOptions = { deadlineAt?: number; now?: () => number };

export async function makeCards(sarvam: SarvamRequest, transcript: Transcript, languageCode: string, options: CardOptions = {}) {
  const sentences = toSentences(transcript.words);
  const language = findLanguage(languageCode);

  // The planner knows 10 Indian languages. For the others it reads an English copy, but cards keep the original.
  const readable = language.thinks
    ? sentences
    : await Promise.all(sentences.map(async (s) => ({ ...s, text: await translate(sarvam, s.text, languageCode, "en-IN") })));

  const ask = async () => {
    try {
      return await planStory(sarvam, readable, language.thinks ? language.english : "English");
    } catch (error) {
      if (error instanceof SarvamError && error.code === "bad_reply") return null;
      throw error;
    }
  };

  let plan: StoryPlan | null = await ask();
  if (!plan || !isGoodPlan(plan, sentences, language.thinks)) {
    console.warn(JSON.stringify({ event: "cards_planned_twice" }));
    try {
      const again = await ask();
      if (again && (!plan || comparePlans(again, plan, sentences) > 0)) plan = again;
    } catch (error) {
      if (!plan) throw error;
    }
  }

  let spans: Span[] = [];
  if (!plan) {
    noteFallback("bad_reply");
    plan = plainPlan(sentences);
    spans = toSpans(plan, sentences);
  } else {
    spans = toSpans(plan, sentences);
    if (!spans.length || !coversEnough(plan, sentences)) {
      noteFallback(spans.length ? "too_few" : "no_cards");
      // The even split keeps the ending, title and words the planner found.
      plan = { ...plainPlan(sentences), title: plan.title, words: plan.words, ending_starts_at: plan.ending_starts_at };
      spans = toSpans(plan, sentences);
    }
  }

  const cards = toCards(spans, sentences);
  const title = plan.title.trim();
  const toldInEnglish = languageCode === "en-IN";
  const written = language.thinks && !toldInEnglish ? await storyEnglish(sarvam, cards, languageCode, title, language.english, options) : null;
  /** A story told in English needs no second text. An empty answer is none, so no card shows an empty line. */
  const englishFor = (card: CardDraft, span: Span) => {
    if (toldInEnglish) return null;
    const english = written ? written.get(card.position) : joined(readable, span.first, span.last);
    return english?.trim() ? english : null;
  };

  return {
    title: hasLatinLetter(title) ? title.slice(0, 80) : "A new story",
    stopAt: stopPoint(plan, sentences),
    cards: cards.map((card, i) => ({ ...card, text_english: englishFor(card, spans[i]) })),
    words: language.thinks ? toWords(plan, sentences) : await ownWords(sarvam, plan, sentences, languageCode),
  };
}

/**
 * English for all cards of a story in a language 105B knows: 105B first, then Translate only
 * for cards that still have none. English counts only where 105B copied the card's own text, and
 * where no other card got nearly the same. A failed 105B call falls back to Translate for all of them.
 */
async function storyEnglish(
  sarvam: SarvamRequest,
  cards: CardDraft[],
  languageCode: string,
  title: string,
  languageName: string,
  { deadlineAt, now = Date.now }: CardOptions,
): Promise<Map<number, string>> {
  const done = new Map<number, string>();
  if (deadlineAt === undefined || deadlineAt - now() >= englishNeedsMs) {
    try {
      const asked: EnglishCard[] = cards.map((card) => ({ card: card.position, original: card.text_original }));
      const answers = englishByCard(asked, await checkEnglish(sarvam, asked, title, languageName));
      for (const card of cards) {
        const raw = answers.get(card.position);
        if (raw === undefined) continue;
        const english = usableEnglish(card.text_original, raw);
        if (english !== null) done.set(card.position, english);
      }
      for (const card of sharedEnglish(asked, done)) done.delete(card);
    } catch (error) {
      if (!(error instanceof SarvamError)) throw error;
      console.warn(JSON.stringify({ event: "story_english_translated", code: error.code }));
    }
  }

  await Promise.all(
    cards
      .filter((card) => !done.has(card.position))
      .map(async (card) => {
        done.set(card.position, await translate(sarvam, card.text_original, languageCode, "en-IN"));
      }),
  );
  return done;
}

/** The even split shows no sign of itself on the page, so the log says when 105B's plan wasn't used. Never any words. */
function noteFallback(code: "bad_reply" | "no_cards" | "too_few") {
  console.warn(JSON.stringify({ event: "cards_split_evenly", code }));
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
