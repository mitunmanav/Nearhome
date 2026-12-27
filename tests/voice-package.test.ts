import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { describe, expect, it } from "vitest";

const home = "node_modules/@sarvam/voice-agents-sdk/dist";

/** Every file that a file of the package loads, and every other package it asks for. */
function loads(file: string, files = new Set<string>(), packages = new Set<string>()) {
  if (files.has(file)) return { files, packages };
  files.add(file);
  for (const [, from] of readFileSync(file, "utf8").matchAll(/(?:\bfrom|\bimport|\bimport\(|\brequire\()\s*["']([^"']+)["']/g)) {
    const at = join(dirname(file), from);
    if (from.startsWith(".")) loads([at, `${at}.js`, join(at, "index.js")].find((path) => path.endsWith(".js") && existsSync(path))!, files, packages);
    else packages.add(from);
  }
  return { files, packages };
}

describe("the package of the practice call", () => {
  it("brings nothing for playing sound in Node into what we load", () => {
    const used = readFileSync("src/features/sample/practice.tsx", "utf8").match(/@sarvam\/voice-agents-sdk[^"]*/g);
    expect(new Set(used)).toEqual(new Set(["@sarvam/voice-agents-sdk/browser"]));
    const { files, packages } = loads(`${home}/browser.js`);
    expect(files.size).toBeGreaterThan(3);
    expect([...packages].filter((name) => /speaker|lpcm16/.test(name))).toEqual([]);
  });
});
