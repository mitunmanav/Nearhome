import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { DIALOG_TIPS, GUIDE_LABEL, WORLD_IDS, WORLDS, worldScript } from "@/features/landing/modes";
import { sampleTeaser } from "@/features/teaser/sample-teaser";

const grown = WORLDS["grown-ups"];

describe("homepage grown-ups path", () => {
  it("sends Make time to talk to the sample scheduler and names its action Plan a call", () => {
    const step = grown.steps.find((one) => one.title === "Make time to talk");
    expect(step).toMatchObject({ href: "/demo/grown-ups", action: "Plan a call" });
    expect(grown.steps.filter((one) => one.href === "/demo/grown-ups").length).toBeGreaterThanOrEqual(2);
  });

  it("keeps the sample family rolling with the real call path still linked elsewhere", () => {
    expect(grown.actions.map((action) => action.href)).toContain("/demo/grown-ups");
    expect(worldScript).toContain("location.hash.slice(1)");
    expect(worldScript).toContain(".dataset.world");
    expect(worldScript).toContain('"grown-ups"');
    expect(worldScript).toContain('"at-home"');
    expect(WORLD_IDS).toEqual(["bedtime", "grown-ups", "at-home"]);
  });
});

describe("sample voice note", () => {
  const asset = resolve(process.cwd(), "public", (sampleTeaser.file ?? "").replace(/^\//, ""));

  it("points at the real MP3 extracted from V4 and gives its measured length", () => {
    expect(sampleTeaser.file).toBe("/sample/note.mp3");
    expect(sampleTeaser.seconds).toBe(8);
    expect(existsSync(asset)).toBe(true);
    expect(statSync(asset).size).toBeGreaterThan(50_000);
    expect(readFileSync(asset).subarray(0, 3).toString("latin1")).toBe("ID3");
  });

  it("keeps the uncle-at-the-wedding words and credits the sample voice", () => {
    expect(sampleTeaser.english).toContain("your uncle did at the wedding");
    expect(sampleTeaser.words).toContain("मामा");
    expect(readFileSync(resolve(process.cwd(), "public/nearhome/LICENSES.txt"), "utf8")).toContain("public/sample/note.mp3");
  });
});

describe("at-home dialog wording", () => {
  it("has the V4 guide label", () => {
    expect(GUIDE_LABEL).toBe("Family tip · At home · Preview");
  });

  it("gives each step its own truthful tip", () => {
    expect(DIALOG_TIPS.ask).toMatch(/speaker/);
    expect(DIALOG_TIPS.quiet).toMatch(/Nothing is being recorded/);
    expect(DIALOG_TIPS.finish).toMatch(/Done or Close/);
    expect(DIALOG_TIPS.finish).toMatch(/Nothing was recorded or saved/);
  });
});
