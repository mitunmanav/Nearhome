import { shelf } from "@/lib/shelf";

import type { Picture } from "./picture";
import type { Sheet, Stroke } from "./strokes";

export type Work = {
  /** A changed drawing gets a new one. Sending the same drawing again keeps it, so it is saved once. */
  drawingId: string;
  sheet: Sheet | null;
  strokes: Stroke[];
  photo: Picture | null;
  /** Somebody tapped "save". Only then may it go out by itself later. Any change takes this away. */
  wanted?: boolean;
};

/** The drawing for one story, kept on the phone until it is saved. A reload or a lost signal doesn't lose it. */
const drawings = shelf<Work & { id: string }>("nearhome-drawings", "drawings");

/** Writes one after another, so an old state can't land on top of a newer one. */
let last: Promise<unknown> = Promise.resolve();
/** Says whether it worked. A phone in private mode may have no storage. Drawing still works there. */
const inTurn = (work: () => Promise<unknown>) => {
  const done = last.then(work).then(
    () => true,
    () => false,
  );
  last = done;
  return done;
};

export const keepWork = (key: string, work: Work) => inTurn(() => drawings.put({ ...work, id: key }));
/** With a drawing's id, only if that drawing is still the one there. The child may have changed it in another tab. */
export const forgetWork = (key: string, drawingId?: string) =>
  inTurn(async () => {
    if (!drawingId || (await drawings.get(key))?.drawingId === drawingId) await drawings.remove(key);
  });
export const findWork = (key: string) => drawings.get(key).catch(() => undefined);

/** One drawing for each story and person. */
export const workKey = (storyId: string, saverId: string) => `${storyId}:${saverId}`;

/** Every drawing that this person tapped to save, and that hasn't gone yet. */
export async function wantedWork(saverId: string) {
  const all = await drawings.all();
  return all.flatMap(({ id, ...work }) => {
    const [storyId, saver] = id.split(":");
    return work.wanted && saver === saverId ? [{ storyId, work }] : [];
  });
}
