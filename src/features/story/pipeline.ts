import { findLanguage } from "@/lib/languages";
import { SarvamError, type SarvamRequest } from "@/lib/sarvam/client";
import { readSpeechJob, startSpeechJob, type SpokenWord, type Transcript } from "@/lib/sarvam/speech";
import { translate } from "@/lib/sarvam/translate";
import type { Story } from "@/lib/supabase/types";
import { planStory, type StoryPlan } from "./plan";
import { plainPlan, stopPoint, toCards, toSentences, toWords, type CardDraft, type WordDraft } from "./shape";

/**
 * uploaded, transcribing, transcribed, ready.
 * Each step saves its result, so work can stop anywhere and carry on later.
 */

export type StoryStore = {
  /** Returns nothing if another phone is already working on this story. */
  claim(): Promise<Story | null>;
  release(): Promise<void>;
  names(story: Story): Promise<string[]>;
  readAudio(story: Story): Promise<Blob>;
  reserve(story: Story, costPaise: number): Promise<void>;
  saveJob(jobId: string): Promise<void>;
  saveTranscript(transcript: Transcript): Promise<void>;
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

const gst = 1.18;
const speechPaisePerMinute = 49;
const cardsPaise = 250;

export function storyCostPaise(seconds: number) {
  return Math.ceil(((seconds / 60) * speechPaisePerMinute + cardsPaise) * gst);
}

export class LimitReached extends Error {
  constructor(readonly code: "limit_family" | "limit_app") {
    super(code);
    this.name = "LimitReached";
  }
}

export async function workOnStory({ store, sarvam, budgetMs = 240_000, now = Date.now, sleep = wait }: Tools): Promise<void> {
  const finishBy = now() + budgetMs;
  const story = await store.claim();
  if (!story) return;

  try {
    let jobId = story.speech_job_id;
    let transcript: Transcript | null =
      story.status === "transcribed" ? { text: story.transcript ?? "", words: (story.transcript_words ?? []) as SpokenWord[] } : null;

    if (story.status === "uploaded") {
      await store.reserve(story, storyCostPaise(story.duration_seconds ?? 600));
      jobId = await startSpeechJob(sarvam, {
        data: await store.readAudio(story),
        fileName: story.audio_path.split("/").pop() ?? "recording",
        type: story.audio_type,
        language: story.language,
        names: await store.names(story),
      });
      await store.saveJob(jobId);
    } else if (story.status !== "transcribing" && story.status !== "transcribed") {
      return await store.release();
    }

    while (!transcript) {
      const job = await readSpeechJob(sarvam, jobId ?? "");
      if (job.state === "failed") return await store.fail("speech_failed");
      if (job.state === "done") {
        transcript = job.transcript;
        if (!transcript.words.some((w) => w.text.trim())) return await store.fail("nothing_heard");
        await store.saveTranscript(transcript);
      } else {
        if (now() + 4_000 > finishBy) return await store.release();
        await sleep(4_000);
      }
    }

    await store.saveCards(await makeCards(sarvam, transcript, story.language));
  } catch (error) {
    if (error instanceof LimitReached) return await store.wait(error.code);
    if (error instanceof SarvamError) {
      return error.code === "refused" ? await store.fail("speech_refused") : await store.wait(`sarvam_${error.code}`);
    }
    await store.wait("unexpected");
    throw error;
  }
}

async function makeCards(sarvam: SarvamRequest, transcript: Transcript, languageCode: string) {
  const sentences = toSentences(transcript.words);
  const language = findLanguage(languageCode);

  // The planner knows 10 Indian languages. For the others it reads an English copy, but cards keep the original.
  const readable = language.thinks
    ? sentences
    : await Promise.all(sentences.map(async (s) => ({ ...s, text: await translate(sarvam, s.text, languageCode, "en-IN") })));

  let plan: StoryPlan;
  try {
    plan = await planStory(sarvam, readable, language.thinks ? language.english : "English");
  } catch (error) {
    if (!(error instanceof SarvamError) || error.code !== "bad_reply") throw error;
    plan = plainPlan(sentences);
  }

  let cards = toCards(plan, sentences);
  if (!cards.length) {
    plan = { ...plainPlan(sentences), title: plan.title, words: plan.words };
    cards = toCards(plan, sentences);
  }

  return {
    title: plan.title.trim().slice(0, 80) || "A new story",
    stopAt: stopPoint(plan, sentences),
    cards: await Promise.all(
      cards.map(async (card) => ({ ...card, text_english: await translate(sarvam, card.text_original, languageCode, "en-IN") })),
    ),
    words: toWords(plan, sentences),
  };
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
