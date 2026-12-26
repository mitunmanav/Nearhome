import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import pkg from "../package.json";
import { beginning, rate, samplesOf } from "../scripts/voice-parts.mjs";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("the extras script", () => {
  it("replaces the planner script and asks for the key once for both halves", () => {
    expect(pkg.scripts.extras).toBe("node scripts/make-extras.mjs");
    expect("planner" in pkg.scripts).toBe(false);
    expect(existsSync(resolve(process.cwd(), "scripts/make-extras.mjs"))).toBe(true);
    expect(existsSync(resolve(process.cwd(), "scripts/make-planner.mjs"))).toBe(false);
    const source = read("scripts/make-extras.mjs");
    expect(source.match(/await askSecretly\(/g)).toHaveLength(1);
    expect(source).toContain("/v2/agents");
    expect(source).toContain("https://api.sarvam.ai/voices/clone");
    expect(source).toContain('form.set("language_code", "en-IN")');
    expect(source).toContain('form.set("output_audio_codec", "mp3")');
    expect(source).toContain("beginning(");
    expect(source).toContain("english: true");
    expect(source).toContain("The questions agent part did not finish");
    expect(source).toContain("The sample English voice part did not finish");
  });

  it("keeps the english field out when it makes a new Hindi sample voice", () => {
    const source = read("scripts/sample-voice.mjs");
    expect(source).not.toMatch(/english/i);
  });
});

describe("the first 14 seconds of the sample recording", () => {
  it("are a valid 24 kHz WAV with the same samples as the start of voice.wav", () => {
    const whole = readFileSync(resolve(process.cwd(), "public/sample/voice.wav"));
    const clip = beginning(whole, 14);
    expect(clip.toString("latin1", 0, 4)).toBe("RIFF");
    expect(clip.toString("latin1", 8, 12)).toBe("WAVE");
    expect(clip.readUInt32LE(24)).toBe(rate);
    expect(clip.readUInt32LE(40)).toBe(14 * rate * 2);
    expect(samplesOf(clip)).toEqual(samplesOf(whole).subarray(0, 14 * rate * 2));
    expect(() => beginning(whole, 60)).toThrow("shorter");
  });
});
