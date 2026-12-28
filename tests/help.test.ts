import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import HowItWorks from "@/app/how-it-works/page";
import { groups } from "@/features/help/faq";
import { moreParts, steps } from "@/features/help/how";
import { privacyParts } from "@/features/help/privacy";
import type { Part } from "@/features/help/text";

const howParts: Part[] = [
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

  it("keeps the page to setting up a family, without the steps of the sample story", () => {
    const html = renderToStaticMarkup(createElement(HowItWorks));
    expect(html).toMatch(/<h1[^>]*>For your own family<\/h1>/);
    expect([...html.matchAll(/<h1/g)]).toHaveLength(1);
    expect(html).not.toContain("One story in five steps");
    expect(html).not.toMatch(/href="\/demo\/(bedtime|story|call|draw|book|try|ring)"/);
    for (const step of steps) expect(html, step.id).toContain(`id="${step.id}"`);
  });

  it("starts the family steps with setting up the family, without an account step", () => {
    expect(steps[0].id).toBe("family");
    expect(steps.map((step) => step.title)).not.toContain("Make an account");
    const words = JSON.stringify(steps[0]);
    expect(words).toContain("Start your family");
    expect(words).toContain("/start");
    expect(words).toContain("no email and no password");
    expect(words).toContain("this browser");
  });

  it("says a parent sets it up without an email or password", () => {
    const html = renderToStaticMarkup(createElement(HowItWorks));
    expect(html).toContain("A parent sets it up, without an email or password.");
    expect(html).toContain("Start your family");
    expect(html).not.toContain("Make an account");
  });

  it("links only to parts that exist", () => {
    const links = Object.values(pages).flat().flatMap((part) => part.blocks.flatMap((block) => (typeof block === "object" && "links" in block ? block.links : [])));
    const toParts = links.map((link) => link.href.split("#")).filter(([, id]) => id);
    expect(toParts.length).toBeGreaterThan(0);
    for (const [page, id] of toParts) expect(pages[page].map((part) => part.id)).toContain(id);
  });
});
