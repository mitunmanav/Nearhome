import { shelf } from "@/lib/shelf";

/** A teaser that waits on the phone until the server has it, like a story's recording. */
export type Draft = {
  id: string;
  familyId: string;
  tellerId: string;
  sound: Blob;
  type: string;
  seconds: number;
  /** Somebody tapped "send". Only then may it go out by itself later. */
  wanted?: boolean;
};

const drafts = shelf<Draft>("nearhome-teasers", "teasers");

export const keep = drafts.put;
export const forget = drafts.remove;

/** False once another tab has sent it, or if this phone keeps nothing. */
export const isKept = async (id: string) => (await drafts.get(id)) !== undefined;

/** The last unsent teaser of this person, if there is one. */
export async function findKept(tellerId: string): Promise<Draft | null> {
  const all = await drafts.all();
  return all.filter((d) => d.tellerId === tellerId).pop() ?? null;
}
