import { describe, expect, it } from "vitest";

import { groups } from "@/features/help/faq";
import { moreParts, steps, tryParts } from "@/features/help/how";
import { privacyParts } from "@/features/help/privacy";
import type { Part } from "@/features/help/text";

const pages: Record<string, Part[]> = {
  "/privacy": privacyParts,
  "/how-it-works": [...tryParts, ...steps, ...moreParts],
  "/faq": groups.flatMap((group) => [{ ...group, blocks: [] }, ...group.questions]),
};

describe("help pages", () => {
  it.each(Object.entries(pages))("%s gives every part its own address", (_page, parts) => {
    const ids = parts.map((part) => part.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z][a-z-]*$/);
  });

  it("links only to parts that exist", () => {
    const links = Object.values(pages).flat().flatMap((part) => part.blocks.flatMap((block) => (typeof block === "object" && "links" in block ? block.links : [])));
    const toParts = links.map((link) => link.href.split("#")).filter(([, id]) => id);
    expect(toParts.length).toBeGreaterThan(0);
    for (const [page, id] of toParts) expect(pages[page].map((part) => part.id)).toContain(id);
  });
});
