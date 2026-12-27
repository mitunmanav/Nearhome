import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import {
  FOOTER_LINKS,
  LISTENER_LABELS,
  LISTENER_TIPS,
  nextQuestion,
  PROMPTS,
  ROLES,
  SPEECH,
  WORLD_IDS,
  WORLDS,
  isWorldId,
} from "@/features/landing/modes";
import { nextTheme, THEME_KEY, themeScript } from "@/ui/theme";

const STEP_HREFS = [...WORLDS.bedtime.steps, ...WORLDS["grown-ups"].steps].map((step) => step.href);

/** Every screen a link points at must exist as a real Next.js page. */
function realPage(href: string) {
  const path = href.split(/[?#]/)[0].replace(/^\/+|\/+$/g, "");
  return existsSync(resolve(process.cwd(), "src/app", path, "page.tsx"));
}

describe("landing worlds", () => {
  it("has one entry for every mode, in nav order", () => {
    expect(new Set(WORLD_IDS).size).toBe(WORLD_IDS.length);
    expect(Object.keys(WORLDS).sort()).toEqual([...WORLD_IDS].sort());
    for (const id of WORLD_IDS) expect(WORLDS[id].nav.length).toBeGreaterThan(0);
    expect(isWorldId("bedtime")).toBe(true);
    expect(isWorldId("bedtime#faq")).toBe(false);
  });

  it("has a greeting, label and tips for every mode", () => {
    expect(SPEECH).toHaveLength(WORLD_IDS.length);
    for (const id of WORLD_IDS) {
      expect(LISTENER_LABELS[id].length).toBeGreaterThan(0);
      expect(LISTENER_TIPS[id].length).toBeGreaterThan(0);
    }
  });

  it("has step-by-step content for the two reading modes and none for the preview", () => {
    expect(WORLDS.bedtime.steps.map((step) => step.href)).toEqual(["/demo/try", "/demo/bedtime", "/demo/call", "/demo/draw"]);
    expect(WORLDS.bedtime.actions.map((action) => [action.label, action.href])).toEqual([
      ["Try it now", "/demo/try"],
      ["Hear a sample", "/demo/bedtime"],
    ]);
    expect(WORLDS["grown-ups"].steps.length).toBeGreaterThanOrEqual(2);
    expect(WORLDS["at-home"].steps).toEqual([]);
    expect(WORLDS["at-home"].actions).toEqual([]);
    expect(ROLES.find((role) => role.label === "Parent")?.href).toBe("/demo/grown-ups");
    expect(FOOTER_LINKS).toContainEqual({ label: "Start your family", href: "/start" });
  });

  it("has no sign-in link on the front page, and keeps Start your family in the footer", () => {
    const source = readFileSync(resolve(process.cwd(), "src/features/landing/landing.tsx"), "utf8");
    expect(source).not.toContain("/start?have=account");
    expect(source).not.toContain("Sign in");
    expect(FOOTER_LINKS).toContainEqual({ label: "Start your family", href: "/start" });
  });

  it("leaves Family home out of the footer, since the sample family is already there", () => {
    expect(FOOTER_LINKS.map((link) => link.label)).not.toContain("Family home");
    expect(FOOTER_LINKS.map((link) => link.href)).not.toContain("/home");
  });

  it("has real questions and answers for every mode", () => {
    for (const id of WORLD_IDS) {
      expect(WORLDS[id].faq.length).toBeGreaterThan(0);
      for (const [question, answer] of WORLDS[id].faq) {
        expect(question.trim().length).toBeGreaterThan(0);
        expect(answer.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("offers four topics of three different questions each, and cycles them 1 → 2 → 3 → 1", () => {
    expect(PROMPTS.map((entry) => entry.topic)).toEqual(["Today", "Growing up", "Family", "Imagine"]);
    for (const { questions } of PROMPTS) {
      expect(questions).toHaveLength(3);
      expect(new Set(questions).size).toBe(3);
      for (const question of questions) expect(question.trim().length).toBeGreaterThan(0);
    }
    expect(nextQuestion(1)).toBe(2);
    expect(nextQuestion(2)).toBe(3);
    expect(nextQuestion(3)).toBe(1);
  });

  it("points every landing link at a page that exists", () => {
    const hrefs = [
      ...WORLDS.bedtime.actions.map((action) => action.href),
      ...WORLDS["grown-ups"].actions.map((action) => action.href),
      ...STEP_HREFS,
      ...ROLES.map((role) => role.href),
      ...FOOTER_LINKS.map((link) => link.href),
      "/book",
      "/tell/teaser",
      "/demo/grown-ups",
      "/demo/recipe",
      "/demo/ring",
    ];
    expect(hrefs.length).toBeGreaterThan(15);
    for (const href of hrefs) expect(realPage(href), href).toBe(true);
  });
});

describe("landing assets", () => {
  it("links only stylesheet assets that exist in public", () => {
    for (const file of ["src/app/landing.css", "src/app/globals.css"]) {
      const css = readFileSync(resolve(process.cwd(), file), "utf8");
      const assets = [...css.matchAll(/url\(\s*["']?(\/nearhome\/[^"')]+)["']?\s*\)/g)].map((match) => match[1]);
      expect(assets.length, file).toBeGreaterThan(0);
      for (const asset of assets) expect(existsSync(resolve(process.cwd(), "public", asset.slice(1))), file + ": " + asset).toBe(true);
    }
  });
});

describe("theme choice", () => {
  it("flips between light and dark", () => {
    expect(nextTheme("dark")).toBe("light");
    expect(nextTheme("light")).toBe("dark");
    expect(nextTheme(null)).toBe("dark");
    expect(nextTheme("something else")).toBe("dark");
  });

  it("runs before paint, reads the stored choice, falls back to the phone's setting, and keeps a fixed key", () => {
    expect(THEME_KEY).toBe("nearhome.theme");
    expect(themeScript).toContain("localStorage.getItem");
    expect(themeScript).toContain(THEME_KEY);
    expect(themeScript).toContain("prefers-color-scheme: dark");
    expect(themeScript).toContain("document.documentElement.dataset.theme");
  });
});
