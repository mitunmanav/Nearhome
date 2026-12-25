import { describe, expect, it } from "vitest";

import { brightness, buttonsHidden, light, lineDone, type Moment } from "@/features/kid/light";

const listening: Moment = { scene: "listening", heard: 0, sinceTap: 60, sinceEnd: 0, stepped: false };
const ended: Moment = { ...listening, scene: "ended", heard: 300 };
const over = (moment: Moment, key: "heard" | "sinceTap" | "sinceEnd", to: number) =>
  Array.from({ length: to * 2 + 1 }, (_, i) => brightness({ ...moment, [key]: i / 2 }));

describe("bedtime light", () => {
  it("dims slowly while the story is told, and stays there", () => {
    const levels = over(listening, "heard", 90);
    expect(levels[0]).toBe(light.full);
    expect(levels[60]).toBeGreaterThan(light.dark);
    expect(levels[60]).toBeLessThan(light.quiet);
    expect(levels[120]).toBeCloseTo(light.dark);
    expect(levels.at(-1)).toBeCloseTo(light.dark);
    levels.slice(1).forEach((level, i) => expect(levels[i] - level).toBeLessThan(0.02));
  });

  it("comes back for a few seconds after a tap, with the buttons", () => {
    const deep = { ...listening, heard: 200 };
    expect(brightness({ ...deep, sinceTap: 0 })).toBe(light.full);
    expect(buttonsHidden({ ...deep, sinceTap: 4 })).toBe(false);
    expect(buttonsHidden({ ...deep, sinceTap: 6 })).toBe(true);
    expect(brightness({ ...deep, sinceTap: 10 })).toBeCloseTo(light.dark);
  });

  it("changes in a few steps with reduced motion", () => {
    expect(new Set(over({ ...listening, stepped: true }, "heard", 90)).size).toBe(4);
    expect(new Set(over({ ...listening, heard: 200, stepped: true }, "sinceTap", 20)).size).toBeLessThanOrEqual(4);
  });

  it("ends quietly, then goes almost black", () => {
    expect(brightness({ ...ended, sinceEnd: 0 })).toBeCloseTo(light.dark);
    expect(brightness({ ...ended, sinceEnd: 30 })).toBeCloseTo(light.quiet);
    expect(buttonsHidden({ ...ended, sinceEnd: 30 })).toBe(false);
    expect(brightness({ ...ended, sinceEnd: 90 })).toBeCloseTo(light.out);
    expect(buttonsHidden({ ...ended, sinceEnd: 90 })).toBe(true);
  });

  it("stays lit when paused, and never hides the button after a problem", () => {
    expect(brightness({ ...listening, scene: "still", heard: 200 })).toBe(light.full);
    expect(brightness({ ...listening, scene: "stuck", heard: 200 })).toBe(light.quiet);
    expect(buttonsHidden({ ...listening, scene: "stuck" })).toBe(false);
  });
});

describe("the line", () => {
  it("follows the voice and stays inside its ends", () => {
    expect(lineDone(30, 120)).toBe(0.25);
    expect(lineDone(130, 120)).toBe(1);
    expect(lineDone(5, 0)).toBe(0);
    expect(lineDone(5, NaN)).toBe(0);
    expect(lineDone(5, Infinity)).toBe(0);
  });
});
