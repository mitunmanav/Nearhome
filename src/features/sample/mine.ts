import type { Picture } from "@/features/draw/picture";
import { shelf } from "@/lib/shelf";

/** A visitor's own drawing. It stays in this browser and is never sent anywhere. The newest one counts. */
type Mine = Picture & { id: "mine" };
type StoryDrawing = Picture & { id: "story"; key: string };
type MoreDrawing = Picture & { id: `more:${string}`; storyId: string };
type Kept = Mine | StoryDrawing | MoreDrawing;

const drawings = shelf<Kept>("nearhome-sample", "drawings");

/** A browser in private mode may have no storage. Then the drawing lasts as long as the page. */
let here: Mine | undefined;
let hereStory: StoryDrawing | undefined;
const hereMore = new Map<string, MoreDrawing>();
const moreId = (storyId: string) => `more:${storyId}` as const;

/** Stands in for sending. It fits the `send` of the drawing screen. */
export async function keepMine(_drawingId: string, picture: Picture): Promise<"saved"> {
  here = { ...picture, id: "mine" };
  await drawings.put(here).catch(() => undefined);
  return "saved";
}

export const findMine = async (): Promise<Picture | undefined> => {
  const kept = here ?? (await drawings.get("mine").catch(() => undefined));
  return kept && kept.id === "mine" ? kept : undefined;
};

export async function forgetMine() {
  here = undefined;
  await drawings.remove("mine").catch(() => undefined);
}

/** The drawing of the visitor's own story, kept apart from the sample story's drawing and tied to its key. */
export async function keepStoryDrawing(key: string, picture: Picture): Promise<"saved"> {
  hereStory = { ...picture, id: "story", key };
  await drawings.put(hereStory).catch(() => undefined);
  return "saved";
}

export const findStoryDrawing = async (key: string): Promise<Picture | undefined> => {
  const kept = hereStory ?? (await drawings.get("story").catch(() => undefined));
  return kept && kept.id === "story" && kept.key === key ? kept : undefined;
};

export async function forgetStoryDrawing() {
  hereStory = undefined;
  await drawings.remove("story").catch(() => undefined);
}

/** One more sample story keeps its own drawing, apart from the crow and the visitor's story. */
export async function keepSampleDrawing(storyId: string, picture: Picture): Promise<"saved"> {
  const kept: MoreDrawing = { ...picture, id: moreId(storyId), storyId };
  hereMore.set(storyId, kept);
  await drawings.put(kept).catch(() => undefined);
  return "saved";
}

export const findSampleDrawing = async (storyId: string): Promise<Picture | undefined> => {
  const kept = hereMore.get(storyId) ?? (await drawings.get(moreId(storyId)).catch(() => undefined));
  return kept && kept.id === moreId(storyId) && kept.storyId === storyId ? kept : undefined;
};

export async function forgetSampleDrawing(storyId: string) {
  hereMore.delete(storyId);
  await drawings.remove(moreId(storyId)).catch(() => undefined);
}
