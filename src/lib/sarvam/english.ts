import { z } from "zod";

/** What Sarvam 105B answers when it writes the English of numbered cards. */
export const cardEnglish = z.object({
  cards: z
    .array(
      z.object({
        card: z.number().int().describe("Number of the card"),
        english: z.string().describe("The English of this card"),
      }),
    )
    .describe("The English of every card, one for each card number"),
});
export type CardEnglish = z.infer<typeof cardEnglish>;

export type EnglishCard = { card: number; original: string };

/** Each card as 105B reads it: its number and its original text. */
export const cardBlocks = (cards: EnglishCard[]) => cards.map(({ card, original }) => `Card ${card}\n${original}`);
