import { describe, expect, it } from "vitest";

import { qrCode } from "@/lib/qr";

const sizes = [[16, 10, 1], [28, 16, 1], [44, 26, 1], [32, 18, 2], [43, 24, 2], [27, 16, 4]];
const masks = [
  (i: number, j: number) => (i + j) % 2, (i: number) => i % 2, (_: number, j: number) => j % 3, (i: number, j: number) => (i + j) % 3,
  (i: number, j: number) => (Math.floor(i / 2) + Math.floor(j / 3)) % 2, (i: number, j: number) => ((i * j) % 2) + ((i * j) % 3),
  (i: number, j: number) => (((i * j) % 2) + ((i * j) % 3)) % 2, (i: number, j: number) => (((i + j) % 2) + ((i * j) % 3)) % 2,
];
/** What the standard prints beside the corners for correction M and masks 0 to 7. */
const formats = ["101010000010010", "101000100100101", "101111001111100", "101101101001011", "100010111111001", "100000011001110", "100111110010111", "100101010100000"];

const power: number[] = [1];
for (let i = 1; i < 255; i++) power.push((power[i - 1] * 2) ^ (power[i - 1] > 127 ? 0x11d : 0));
const times = (a: number, b: number) => (a && b ? power[(power.indexOf(a) + power.indexOf(b)) % 255] : 0);

/** Reads a code the way a camera app does, written apart from the code that draws it. */
function read(code: boolean[][]) {
  const n = code.length;
  const version = (n - 17) / 4;
  const at = (row: number, column: number) => (code[row][column] ? "1" : "0");
  const format = [0, 1, 2, 3, 4, 5, 7].map((c) => at(8, c)).join("") + at(8, 8) + [7, 5, 4, 3, 2, 1, 0].map((r) => at(r, 8)).join("");
  const again = [1, 2, 3, 4, 5, 6, 7].map((r) => at(n - r, 8)).join("") + [8, 7, 6, 5, 4, 3, 2, 1].map((c) => at(8, n - c)).join("");
  expect(again).toBe(format);
  const mask = formats.indexOf(format);
  expect(mask).toBeGreaterThanOrEqual(0);

  const fixed = (r: number, c: number) =>
    (r < 9 && c < 9) || (r < 9 && c >= n - 8) || (r >= n - 8 && c < 9) || r === 6 || c === 6 || (version > 1 && Math.abs(r - (n - 7)) <= 2 && Math.abs(c - (n - 7)) <= 2);
  let bits = "";
  let up = true;
  for (let c = n - 1; c > 0; c -= 2) {
    if (c === 6) c--;
    for (let i = 0; i < n; i++) {
      const r = up ? n - 1 - i : i;
      for (const column of [c, c - 1]) if (!fixed(r, column)) bits += code[r][column] !== (masks[mask](r, column) === 0) ? "1" : "0";
    }
    up = !up;
  }

  const [data, extra, count] = sizes[version - 1];
  const words = Array.from({ length: (data + extra) * count }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8), 2));
  const blocks = Array.from({ length: count }, (_, b) => words.filter((_, i) => i % count === b));
  // Without a mistake, every block gives zero at each root.
  for (const block of blocks) for (let i = 0; i < extra; i++) expect(block.reduce((sum, word) => times(sum, power[i]) ^ word, 0)).toBe(0);

  const all = blocks.flatMap((block) => block.slice(0, data)).map((word) => word.toString(2).padStart(8, "0")).join("");
  expect(all.slice(0, 4)).toBe("0100");
  const length = parseInt(all.slice(4, 12), 2);
  return new TextDecoder().decode(Uint8Array.from({ length }, (_, i) => parseInt(all.slice(12 + i * 8, 20 + i * 8), 2)));
}

describe("a QR code", () => {
  it.each(["a", "https://nearhome.oddlybuilt.in/demo/ring#0b5c7c0e-6d1f-4a55-9d3b-2f8f0c1d2e3f", "नानी", "x".repeat(26), "x".repeat(42), "x".repeat(62), "x".repeat(84), "x".repeat(106)])("can be read again: %s", (text) => {
    expect(read(qrCode(text)!)).toBe(text);
  });

  it("has the three corners, and gives nothing for a text that is too long", () => {
    const code = qrCode("corners")!;
    const n = code.length;
    for (const [r, c] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
      expect(code.slice(r, r + 7).map((row) => row.slice(c, c + 7).map(Number).join(""))).toEqual(["1111111", "1000001", "1011101", "1011101", "1011101", "1000001", "1111111"]);
    }
    expect(qrCode("x".repeat(107))).toBeNull();
  });
});
