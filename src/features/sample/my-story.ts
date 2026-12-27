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

/**
 * Only what the storage didn't take. A browser in private mode may have none, and then the story
 * lasts as long as the page. Everything else is read from the storage each time, because another
 * tab may have changed it or taken it out.
 */
let here: MyStoryItem | undefined;
const listeners = new Set<() => void>();
const look = () => listeners.forEach((listener) => listener());
/** The other tabs of this browser. */
const tabs = typeof window !== "undefined" && "BroadcastChannel" in window ? new BroadcastChannel("nearhome-my-story") : null;
if (tabs) tabs.onmessage = look;
const tell = () => {
  look();
  tabs?.postMessage("changed");
};

export async function keepStory(story: KidStory, sound: Blob, extras: { signature?: string; sampleVoice?: boolean } = {}): Promise<MyStoryItem> {
  const kept: MyStoryItem = { id: "mine", key: crypto.randomUUID(), story, sound, made: new Date().toISOString(), ...extras };
  here = kept;
  await forgetStoryDrawing();
  try {
    await stories.put(kept);
    here = undefined;
  } catch {
    // Full, or no storage at all. An older story must not come back in its place.
    await stories.remove("mine").catch(() => undefined);
  }
  tell();
  return kept;
}

/** Adds to the story with this key, and never brings back one that was taken out. It wakes no listener. */
async function add(key: string, more: Pick<MyStoryItem, "english"> | Pick<MyStoryItem, "questions">): Promise<void> {
  const added = (kept: MyStoryItem): MyStoryItem => (kept.key === key ? { ...kept, ...more } : kept);
  if (here) {
    here = added(here);
    return;
  }
  try {
    await stories.change("mine", added);
  } catch {
    // No room for it. It was paid for, so this page still remembers it.
    const kept = await findStory();
    if (kept?.key === key) here = added(kept);
  }
}

/** Keeps the English sounds with the story. */
export const keepEnglish = (key: string, english: EnglishSound[]): Promise<void> => add(key, { english });

export const keepQuestions = (key: string, questions: PlannerAnswer): Promise<void> => add(key, { questions });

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
    let shown = "";
    const look = async () => {
      const kept = await findStory();
      if (!current) return;
      // Nothing new, so a voice that plays isn't cut off.
      if (kept && kept.key === shown) return;
      shown = kept?.key ?? "";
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
