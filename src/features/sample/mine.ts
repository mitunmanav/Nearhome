import type { Picture } from "@/features/draw/picture";
import { shelf } from "@/lib/shelf";

/** A visitor's own drawing. It stays in this browser and is never sent anywhere. The newest one counts. */
type Mine = Picture & { id: "mine" };

const drawings = shelf<Mine>("nearhome-sample", "drawings");

/** A browser in private mode may have no storage. Then the drawing lasts as long as the page. */
let here: Mine | undefined;

/** Stands in for sending. It fits the `send` of the drawing screen. */
export async function keepMine(_drawingId: string, picture: Picture): Promise<"saved"> {
  here = { ...picture, id: "mine" };
  await drawings.put(here).catch(() => undefined);
  return "saved";
}

export const findMine = async (): Promise<Picture | undefined> => here ?? drawings.get("mine").catch(() => undefined);

export async function forgetMine() {
  here = undefined;
  await drawings.remove("mine").catch(() => undefined);
}
