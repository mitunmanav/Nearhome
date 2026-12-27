import { globSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");
const names = (css: string) => new Set([...css.matchAll(/--color-([a-z]+(?:-[a-z0-9]+)*):/g)].map((match) => match[1]));

/** globals.css clears Tailwind's own colours, so a class such as bg-white makes no colour at all, without a word. */
const ours = names(read("src/app/globals.css"));
const cleared = [...names(read("node_modules/tailwindcss/theme.css"))].filter((name) => !ours.has(name));
const takesColour =
  "bg|text|border(?:-[trblxyse])?|divide|outline|decoration|accent|caret|fill|stroke|from|via|to|ring|ring-offset|inset-ring|shadow|inset-shadow|drop-shadow|text-shadow|placeholder";
const dead = new RegExp(`(?<![\\w-])(?:${takesColour})-(?:${cleared.join("|")})(?![\\w-])`, "g");

describe("colour classes", () => {
  it("knows which of Tailwind's colours are cleared", () => {
    expect(read("src/app/globals.css")).toContain("--color-*: initial;");
    expect(cleared).toEqual(expect.arrayContaining(["white", "black", "red-500", "sky-500"]));
    expect(cleared).not.toContain("sky");
    expect('"grid bg-white"'.match(dead)).toEqual(["bg-white"]);
    expect("hover:bg-black/25 border-t-gray-200 !text-red-500".match(dead)).toEqual(["bg-black", "border-t-gray-200", "text-red-500"]);
    expect("bg-[#fff] bg-sky bg-indigo/40 on-white text-wrap".match(dead)).toBeNull();
  });

  it("names none of them under src", () => {
    const found = globSync("src/**/*.{ts,tsx,css}").flatMap((file) => [...read(file).matchAll(dead)].map((match) => `${file}: ${match[0]}`));
    expect(found).toEqual([]);
  });
});
