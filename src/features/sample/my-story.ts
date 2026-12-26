"use client";

import { useEffect, useState } from "react";

import type { KidStory } from "@/features/kid/deck";
import { shelf } from "@/lib/shelf";

import { forgetStoryDrawing } from "./mine";
import type { PlannerAnswer } from "./visitor-story";

export type EnglishSound = { position: number; mp3: string };

/** Optional fields keep stories kept before English, signatures or questions working. */
type MyStoryItem = {
  id: "mine";
  key: string;
  story: KidStory;
  sound: Blob;
  made?: string;
  signature?: string;
  english?: EnglishSound[];
  questions?: PlannerAnswer;
  sampleVoice?: boolean;
};

export type MyStory = {
  key: string;
  story: KidStory;
  sound: Blob;
  url: string;
  made?: string;
  signature?: string;
  english?: EnglishSound[];
  questions?: PlannerAnswer;
  sampleVoice?: boolean;
};

const stories = shelf<MyStoryItem>("nearhome-my-story", "stories");

/** A browser in private mode may have no storage. Then the story lasts as long as the page. */
let here: MyStoryItem | undefined;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());

export async function keepStory(story: KidStory, sound: Blob, extras: { signature?: string; sampleVoice?: boolean } = {}): Promise<MyStoryItem> {
  const kept: MyStoryItem = { id: "mine", key: crypto.randomUUID(), story, sound, made: new Date().toISOString(), ...extras };
  here = kept;
  await forgetStoryDrawing();
  await stories.put(kept).catch(() => undefined);
  tell();
  return kept;
}

/** Keeps the English sounds with the story, and never wakes the object-URL listener above. */
export async function keepEnglish(key: string, english: EnglishSound[]): Promise<void> {
  const kept = await findStory();
  if (!kept || kept.key !== key) return;
  const next: MyStoryItem = { ...kept, english };
  here = next;
  await stories.put(next).catch(() => undefined);
}

export async function keepQuestions(key: string, questions: PlannerAnswer): Promise<void> {
  const kept = await findStory();
  if (!kept || kept.key !== key) return;
  const next: MyStoryItem = { ...kept, questions };
  here = next;
  await stories.put(next).catch(() => undefined);
}

export const findStory = async (): Promise<MyStoryItem | undefined> => here ?? stories.get("mine").catch(() => undefined);

const dayFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

/** The day a story was kept, written as the family book writes days. A story from before days were kept is today's. */
export const storyDay = (made: string | undefined, now = new Date()): string => dayFormat.format(made ? new Date(made) : now);

export async function forgetStory() {
  here = undefined;
  await forgetStoryDrawing();
  await stories.remove("mine").catch(() => undefined);
  tell();
}

/** The visitor's story and a URL for its sound. Undefined while looking, null when there is none. */
export function useMyStory(): MyStory | null | undefined {
  const [mine, setMine] = useState<MyStory | null | undefined>(undefined);

  useEffect(() => {
    let current = true;
    let url = "";
    const look = async () => {
      const kept = await findStory();
      if (!current) return;
      if (url) {
        URL.revokeObjectURL(url);
        url = "";
      }
      if (!kept) return setMine(null);
      url = URL.createObjectURL(kept.sound);
      setMine({
        key: kept.key,
        story: kept.story,
        sound: kept.sound,
        url,
        made: kept.made,
        signature: kept.signature,
        english: kept.english,
        questions: kept.questions,
        sampleVoice: kept.sampleVoice,
      });
    };
    void look();
    listeners.add(look);
    return () => {
      current = false;
      listeners.delete(look);
      if (url) URL.revokeObjectURL(url);
    };
  }, []);

  return mine;
}
