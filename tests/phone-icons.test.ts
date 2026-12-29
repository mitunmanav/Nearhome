import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import manifest from "@/app/manifest";

/** Width and height stand at a fixed place in every PNG. */
const size = (path: string) => {
  const file = readFileSync(path);
  return `${file.readUInt32BE(16)}x${file.readUInt32BE(20)}`;
};

describe("the icons for a phone's home screen", () => {
  const pngs = (manifest().icons ?? []).filter((icon) => icon.type === "image/png");

  it("has the two sizes that Android asks for, and one it may cut to its own shape", () => {
    expect(pngs.map((icon) => [icon.sizes, icon.purpose])).toEqual([["192x192", undefined], ["512x512", undefined], ["512x512", "maskable"]]);
  });

  it("names a real picture of the size it says", () => {
    for (const icon of pngs) expect(size(`public${icon.src}`), icon.src).toBe(icon.sizes);
    expect(size("src/app/apple-icon.png")).toBe("180x180");
  });
});
