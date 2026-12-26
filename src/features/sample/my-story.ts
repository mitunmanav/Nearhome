"use client";

import { useEffect, useState } from "react";

import type { KidStory } from "@/features/kid/deck";
import { shelf } from "@/lib/shelf";

import { forgetStoryDrawing } from "./mine";

type MyStoryItem = { id: "mine"; key: string; story: KidStory; sound: Blob; made?: string };

export type MyStory = { key: string; story: KidStory; url: string; made?: string };

const stories = shelf<MyStoryItem>("nearhome-my-story", "stories");

/** A browser in private mode may have no storage. Then the story lasts as long as the page. */
let here: MyStoryItem | undefined;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());

export async function keepStory(story: KidStory, sound: Blob): Promise<MyStoryItem> {
  const kept: MyStoryItem = { id: "mine", key: crypto.randomUUID(), story, sound, made: new Date().toISOString() };
  here = kept;
  await forgetStoryDrawing();
  await stories.put(kept).catch(() => undefined);
  tell();
  return kept;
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
      setMine({ key: kept.key, story: kept.story, url, made: kept.made });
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
