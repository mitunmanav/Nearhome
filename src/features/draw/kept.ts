import { shelf } from "@/lib/shelf";

import type { Picture } from "./picture";
import type { Sheet, Stroke } from "./strokes";

export type Work = {
  /** A changed drawing gets a new one. Sending the same drawing again keeps it, so it is saved once. */
  drawingId: string;
  sheet: Sheet | null;
  strokes: Stroke[];
  photo: Picture | null;
};

/** The drawing for one story, kept on the phone until it is saved. A reload or a lost signal doesn't lose it. */
const drawings = shelf<Work & { id: string }>("nearhome-drawings", "drawings");

/** Writes one after another, so an old state can't land on top of a newer one. */
let last: Promise<unknown> = Promise.resolve();
const inTurn = (work: () => Promise<unknown>) => {
  // A phone in private mode may have no storage. Drawing still works there.
  last = last.then(work).catch(() => undefined);
};

export const keepWork = (key: string, work: Work) => inTurn(() => drawings.put({ ...work, id: key }));
export const forgetWork = (key: string) => inTurn(() => drawings.remove(key));
export const findWork = (key: string) => drawings.get(key).catch(() => undefined);
