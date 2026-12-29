import type { KidStory } from "@/features/kid/deck";

import story from "./story.json";
import times from "./voice.json";

/** `npm run voice` writes voice.json. By hand is fine too: docs/SARVAM.md says how to use a real person's recording. */
export type VoiceTimes = {
  /** Address of the sound under `public`, or nothing while there is none. */
  file: string | null;
  by: "computer" | "person";
  /** The story ends here. The words, spoken once more, may come after it in the same file. */
  stopAt: number;
  cards: { start: number; end: number }[];
  words: { start: number; end: number }[];
  /** True only once `npm run extras` has made all five English lines. */
  english?: boolean;
};

const voice = times as VoiceTimes;

/** Nothing while there is no sound, so no screen asks for a file that isn't there. */
export const sampleVoice = voice.file ? { url: voice.file, until: voice.stopAt } : null;

/** The sample's five English lines exist only when the script wrote both them and `english: true`. */
export const sampleEnglish = voice.english === true;

/** Said where the visitor's own English can be played. It is their own voice that is copied, so this says plainly how. */
export const englishNote = "The English voice is made by a computer from the teller's voice.";

/** Said when a computer made the sample voice. */
export const computerVoiceNote = "This is a sample. Voice by Sarvam. In your family, it is your real grandparent.";

/** The same in a few words, under the story cards. It speaks for both voices there, the teller's and the English one. */
export const shortComputerNote = "A sample. Voice by Sarvam.";

/** Said wherever the voice can be heard, or is missing. */
export const voiceNote = !voice.file
  ? "This sample has no voice yet. In your family, you hear the real one."
  : voice.by === "computer"
    ? computerVoiceNote
    : "This is a sample family. The voice is a real person's.";
/** The one line under the crow's cards. A real person's recording still has English lines by Sarvam beside it. */
export const cardsNote = voice.file && voice.by === "computer" ? shortComputerNote : sampleEnglish ? `${voiceNote} English voice by Sarvam.` : voiceNote;

export type SampleQuestion = { text: string; romanised: string; english: string };

/** Three questions written into story.json, so the sample pays nothing for them. */
export const sampleQuestions: SampleQuestion[] = story.questions;

export const teller = "Nani";
export const child = "Meera";
export const storyId = "sample-crow";
/** The crow story's title as Nani would say it. Its cards show the English one, the book both. */
export const crowTitle = "प्यासा कौआ";

/** A made-up family's story, so anyone can look around without an account. An old fable in our own words. */
export const sampleStory: KidStory = {
  title: story.title,
  teller,
  language: story.language,
  stopAt: voice.stopAt,
  cards: story.cards.map((card, i) => ({
    position: i + 1,
    text_original: card.original,
    text_english: card.english,
    start_seconds: voice.cards[i]?.start ?? 0,
    end_seconds: voice.cards[i]?.end ?? 0,
  })),
  words: story.words.map((word, i) => ({
    position: i + 1,
    ...word,
    start_seconds: voice.words[i]?.start ?? null,
    end_seconds: voice.words[i]?.end ?? null,
  })),
};

/** The way through the sample, in the order a family lives it. */
export const steps = [
  { name: "Bedtime", href: "/demo/bedtime" },
  { name: "Story cards", href: "/demo/story" },
  { name: "The call", href: "/demo/call" },
  { name: "Draw the ending", href: "/demo/draw" },
  { name: "Family book", href: "/demo/book" },
] as const;

/** The same walk with the visitor's own story. The book is shared. */
export const mineSteps = [
  { name: "Bedtime", href: "/demo/mine/bedtime" },
  { name: "Story cards", href: "/demo/mine/story" },
  { name: "The call", href: "/demo/mine/call" },
  { name: "Draw the ending", href: "/demo/mine/draw" },
  { name: "Family book", href: "/demo/book" },
] as const;

export type StepName = (typeof steps)[number]["name"];
