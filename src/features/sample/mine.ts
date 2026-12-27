import type { Picture } from "@/features/draw/picture";
import { shelf } from "@/lib/shelf";

/** A visitor's own drawing. It stays in this browser and is never sent anywhere. The newest one counts. */
type Mine = Picture & { id: "mine" };
type StoryDrawing = Picture & { id: "story"; key: string };
type MoreDrawing = Picture & { id: `more:${string}`; storyId: string };
type Kept = Mine | StoryDrawing | MoreDrawing;

const drawings = shelf<Kept>("nearhome-sample", "drawings");

/**
 * Only what the storage didn't take. A browser in private mode may have none, and then the drawing
 * lasts as long as the page. Everything else is read from the storage, because another tab may
 * have taken it out.
 */
let here: Mine | undefined;
let hereStory: StoryDrawing | undefined;
const hereMore = new Map<string, MoreDrawing>();
const moreId = (storyId: string) => `more:${storyId}` as const;

/** Says whether the storage took it. */
const stored = (item: Kept) =>
  drawings.put(item).then(
    () => true,
    () => false,
  );

/** Stands in for sending. It fits the `send` of the drawing screen. */
export async function keepMine(_drawingId: string, picture: Picture): Promise<"saved"> {
  const kept: Mine = { ...picture, id: "mine" };
  here = (await stored(kept)) ? undefined : kept;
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
  const kept: StoryDrawing = { ...picture, id: "story", key };
  hereStory = (await stored(kept)) ? undefined : kept;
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
  if (await stored(kept)) hereMore.delete(storyId);
  else hereMore.set(storyId, kept);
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
