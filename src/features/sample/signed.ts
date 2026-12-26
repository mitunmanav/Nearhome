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

/** HMAC-SHA256 with a key made from the Sarvam key and a fixed label. */
const signingKey = () =>
  createHmac("sha256", process.env.SARVAM_API_KEY ?? "")
    .update(label)
    .digest();

export function signStory(story: SignedStory): string {
  return createHmac("sha256", signingKey()).update(storyText(story)).digest("hex");
}

/** True only for the signature we made for this story. A malformed signature is just wrong. */
export function checkStory(story: SignedStory, signature: unknown): boolean {
  if (typeof signature !== "string" || !/^[0-9a-f]{64}$/i.test(signature)) return false;
  const expected = Buffer.from(signStory(story), "hex");
  const given = Buffer.from(signature, "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}
