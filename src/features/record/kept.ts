import { shelf } from "@/lib/shelf";

/**
 * Keeps a recording on the phone until the server has it. A grandparent will
 * not tell the same story twice because a tab closed or the signal dropped.
 */

export type Recording = {
  id: string;
  familyId: string;
  tellerId: string;
  language: string;
  sound: Blob;
  type: string;
  seconds: number;
};

const recordings = shelf<Recording>("nearhome", "recordings");

export const keep = recordings.put;
export const forget = recordings.remove;

/** The last unsent recording for this person, if there is one. */
export async function findKept(tellerId: string): Promise<Recording | null> {
  const all = await recordings.all();
  return all.filter((r) => r.tellerId === tellerId).pop() ?? null;
}
