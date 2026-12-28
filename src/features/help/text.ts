/** The shapes that all help pages share. The words live in privacy.ts, how.ts and faq.ts, each in one place only. */

export type Block =
  | string
  | { list: string[] }
  /** A name on the left and what is true about it on the right. On a phone, one under the other. */
  | { rows: { name: string; text: string }[] }
  | { links: { label: string; href: string }[] }
  | { mail: true }
  /** Stands there only on a site with a phone helper. */
  | { withPhone: string };

/** One part of a page. Its id is its address, so never change one that is out in the world. */
export type Part = { id: string; title: string; blocks: Block[]; /** Only on a site with a phone helper. */ onlyWithPhone?: boolean };

/** The parts as this site shows them. Without a phone helper, nothing about one is left. */
export const partsFor = <P extends Part>(parts: P[], hasPhone: boolean): P[] =>
  parts
    .filter((part) => hasPhone || !part.onlyWithPhone)
    .map((part) => ({
      ...part,
      blocks: part.blocks.flatMap((block): Block[] => (typeof block === "object" && "withPhone" in block ? (hasPhone ? [block.withPhone] : []) : [block])),
    }));

/** Where families can write. Change it here only. */
export const contactMail = "nearhome@oddlybuilt.in";
