import { describe, expect, it } from "vitest";

import { groups } from "@/features/help/faq";
import { moreParts, steps, storySteps, tryParts } from "@/features/help/how";
import { privacyParts } from "@/features/help/privacy";
import type { Part } from "@/features/help/text";
import { steps as sampleSteps } from "@/features/sample/sample";

const howParts: Part[] = [
  { id: "story", title: "One story in five steps", blocks: [] },
  ...tryParts,
  { id: "own", title: "For your own family", blocks: [] },
  ...steps,
  ...moreParts,
];

const pages: Record<string, Part[]> = {
  "/privacy": privacyParts,
  "/how-it-works": howParts,
  "/faq": groups.flatMap((group) => [{ ...group, blocks: [] }, ...group.questions]),
};

describe("help pages", () => {
  it.each(Object.entries(pages))("%s gives every part its own address", (_page, parts) => {
    const ids = parts.map((part) => part.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z][a-z-]*$/);
  });

  it("tells the sample story in as many picture steps, none empty", () => {
    expect(storySteps).toHaveLength(sampleSteps.length);
    for (const step of storySteps) {
      expect(step.text.trim()).not.toBe("");
      expect(step.link.trim()).not.toBe("");
    }
  });

  it("keeps story and own for the page's own parts only", () => {
    const ids = [...tryParts, ...steps, ...moreParts].map((part) => part.id);
    expect(ids).not.toContain("story");
    expect(ids).not.toContain("own");
  });

  it("links only to parts that exist", () => {
    const links = Object.values(pages).flat().flatMap((part) => part.blocks.flatMap((block) => (typeof block === "object" && "links" in block ? block.links : [])));
    const toParts = links.map((link) => link.href.split("#")).filter(([, id]) => id);
    expect(toParts.length).toBeGreaterThan(0);
    for (const [page, id] of toParts) expect(pages[page].map((part) => part.id)).toContain(id);
  });
});
