import type { KidStory } from "@/features/kid/deck";

import { steps, type SampleQuestion, type StepName, type VoiceTimes } from "./sample";
import rawStories from "./stories.json";
import rawVoices from "./story-voices.json";

export type StoryRow = {
  id: string;
  language: string;
  teller: string;
  child: string;
  speaker: string;
  title: string;
  english: string;
  cards: { original: string; english: string }[];
  words: { word: string; romanised: string; meaning: string }[];
  questions: SampleQuestion[];
};

export type MoreStory = {
  id: string;
  teller: string;
  child: string;
  english: string;
  story: KidStory;
  voice: { url: string; until: number };
  questions: SampleQuestion[];
  steps: readonly { name: StepName; href: string }[];
};

type VoiceEntry = Partial<VoiceTimes> | undefined;

const duration = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;
const spans = (value: unknown): value is { start: number; end: number }[] =>
  Array.isArray(value) && value.every((span) => span && duration(span.start) && duration(span.end) && span.end > span.start);

/** True only when the file and every time for every card and word are there. */
export function wholeVoice(voice: VoiceEntry, cards: number, words: number) {
  return Boolean(
    voice &&
      typeof voice.file === "string" &&
      voice.file &&
      duration(voice.stopAt) &&
      spans(voice.cards) &&
      voice.cards.length === cards &&
      spans(voice.words) &&
      voice.words.length === words,
  );
}

/** The steps of one more sample story, in the same order and words as the crow story. */
export function storySteps(id: string): { name: StepName; href: string }[] {
  return steps.map(({ name }, i) => ({
    name,
    href: i === steps.length - 1 ? "/demo/book" : `/demo/stories/${id}/${["bedtime", "story", "call", "draw"][i]}`,
  }));
}

/**
 * Joins the written stories with the voices that exist. A story without a whole voice is hidden,
 * so the site looks the same until `npm run voices` has made it.
 */
export function joinStories(rows: readonly StoryRow[], voices: Readonly<Record<string, VoiceEntry>>): MoreStory[] {
  return rows.flatMap((row) => {
    const voice = voices[row.id];
    if (!wholeVoice(voice, row.cards.length, row.words.length) || !voice?.file || voice.stopAt === undefined) return [];
    const cards = row.cards.map((card, i) => ({
      position: i + 1,
      text_original: card.original,
      text_english: card.english,
      start_seconds: voice.cards![i].start,
      end_seconds: voice.cards![i].end,
    }));
    const words = row.words.map((word, i) => ({
      position: i + 1,
      ...word,
      start_seconds: voice.words![i].start,
      end_seconds: voice.words![i].end,
    }));
    return [
      {
        id: row.id,
        teller: row.teller,
        child: row.child,
        english: row.english,
        story: { title: row.title, teller: row.teller, language: row.language, stopAt: voice.stopAt, cards, words },
        voice: { url: voice.file, until: voice.stopAt },
        questions: row.questions,
        steps: storySteps(row.id),
      },
    ];
  });
}

export const storyRows = rawStories as StoryRow[];
export const storyVoiceEntries = rawVoices as Record<string, VoiceEntry>;
export const moreStories = joinStories(storyRows, storyVoiceEntries);

export const findMoreStory = (id: string, list: readonly MoreStory[] = moreStories) => list.find((story) => story.id === id);
