import { describe, expect, it } from "vitest";

import { wavRate, wavUpTo } from "@/features/story/wav";

const text = (view: DataView, at: number) => String.fromCharCode(...[0, 1, 2, 3].map((i) => view.getUint8(at + i)));

describe("bedtime copy", () => {
  it("writes a header that players understand", () => {
    const view = new DataView(wavUpTo([new Float32Array(wavRate * 2)], wavRate, 1.5));
    const data = wavRate * 1.5 * 2;
    expect([text(view, 0), text(view, 8), text(view, 12), text(view, 36)]).toEqual(["RIFF", "WAVE", "fmt ", "data"]);
    expect(view.byteLength).toBe(44 + data);
    expect(view.getUint32(4, true)).toBe(36 + data);
    expect([view.getUint16(20, true), view.getUint16(22, true)]).toEqual([1, 1]);
    expect([view.getUint32(24, true), view.getUint32(28, true)]).toEqual([16_000, 32_000]);
    expect([view.getUint16(32, true), view.getUint16(34, true)]).toEqual([2, 16]);
    expect(view.getUint32(40, true)).toBe(data);
  });

  it("holds nothing from after the stop point", () => {
    // Quiet before the stop, loud after it.
    const sound = new Float32Array(1000).fill(1, 500);
    const samples = new Int16Array(wavUpTo([sound], 1000, 0.5), 44);
    expect(samples).toHaveLength(500);
    expect(samples.every((sample) => sample === 0)).toBe(true);
  });

  it("mixes both sides into one and never wraps around", () => {
    const left = Float32Array.of(1, 1.5, -1, 0.5);
    const right = Float32Array.of(0, 1.5, -2, -0.5);
    expect([...new Int16Array(wavUpTo([left, right], 4, 1), 44)]).toEqual([16384, 32767, -32768, 0]);
  });

  it("stops at the end of a sound that is shorter than asked", () => {
    expect(wavUpTo([new Float32Array(10)], 10, 60).byteLength).toBe(44 + 20);
  });

  it("refuses to make an empty copy", () => {
    expect(() => wavUpTo([new Float32Array(10)], 10, 0)).toThrow();
    expect(() => wavUpTo([], 10, 1)).toThrow();
  });

  it("fits the longest recording under the file limit", () => {
    expect(44 + 620 * wavRate * 2).toBeLessThan(25 * 1024 * 1024);
  });
});
