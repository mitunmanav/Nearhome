/** The shapes that all help pages share. The words live in privacy.ts, how.ts and faq.ts, each in one place only. */

export type Block =
  | string
  | { list: string[] }
  /** A name on the left and what is true about it on the right. On a phone, one under the other. */
  | { rows: { name: string; text: string }[] }
  | { links: { label: string; href: string }[] }
  | { mail: true }
  /** Stands there only on a site with a phone helper, only where she may connect calls, or only where she may not. */
  | { withPhone: string }
  | { withConnect: string }
  | { withoutConnect: string };

/** One part of a page. Its id is its address, so never change one that is out in the world. */
export type Part = { id: string; title: string; blocks: Block[]; /** Only on a site with a phone helper. */ onlyWithPhone?: boolean };

/**
 * The parts as this site shows them. Without a phone helper, nothing about one is left. Calls that she connects are
 * recorded and calls inside Nearhome are not, so a page must never leave open which kind it speaks of.
 */
export const partsFor = <P extends Part>(parts: P[], site: { phone: boolean; connect: boolean }): P[] =>
  parts
    .filter((part) => site.phone || !part.onlyWithPhone)
    .map((part) => ({
      ...part,
      blocks: part.blocks.flatMap((block): Block[] => {
        if (typeof block === "string") return [block];
        if ("withPhone" in block) return site.phone ? [block.withPhone] : [];
        if ("withConnect" in block) return site.connect ? [block.withConnect] : [];
        if ("withoutConnect" in block) return site.connect ? [] : [block.withoutConnect];
        return [block];
      }),
    }));

/** Where families can write. Change it here only. */
export const contactMail = "nearhome@oddlybuilt.in";
