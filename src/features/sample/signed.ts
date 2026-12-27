import { createHmac, timingSafeEqual } from "node:crypto";

const label = "nearhome visitor story v1";

/** What our server wrote for a visitor's story, in the order that is signed. */
export type SignedStory = {
  language: string;
  title: string;
  cards: { text_original: string; text_english: string | null }[];
};

/** The story as one JSON array: the language, the title, then each card's original and English text. */
const storyText = ({ language, title, cards }: SignedStory) =>
  JSON.stringify([language, title, ...cards.flatMap((card) => [card.text_original, card.text_english])]);

/** HMAC-SHA256 with a key made from the Sarvam key and a fixed label. Nothing without a Sarvam key, because anybody knows an empty one. */
function sign(story: SignedStory): string | null {
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key) return null;
  return createHmac("sha256", createHmac("sha256", key).update(label).digest()).update(storyText(story)).digest("hex");
}

export function signStory(story: SignedStory): string {
  const signature = sign(story);
  if (!signature) throw new Error("no key to sign with");
  return signature;
}

/** True only for the signature we made for this story. A malformed signature is just wrong. */
export function checkStory(story: SignedStory, signature: unknown): boolean {
  if (typeof signature !== "string" || !/^[0-9a-f]{64}$/i.test(signature)) return false;
  const wanted = sign(story);
  if (!wanted) return false;
  const expected = Buffer.from(wanted, "hex");
  const given = Buffer.from(signature, "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}
