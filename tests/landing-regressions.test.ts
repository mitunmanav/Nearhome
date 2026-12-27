import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { sampleTeaser } from "@/features/teaser/sample-teaser";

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
