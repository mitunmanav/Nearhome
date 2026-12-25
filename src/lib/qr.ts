/**
 * A QR code for a short address, so that a second phone can open it with its camera. Only what we
 * need: bytes, error correction M, versions 1 to 6. Follows ISO/IEC 18004.
 */

/** For each version: words of data in one block, words of correction in one block, and blocks. */
const sizes = [
  [16, 10, 1],
  [28, 16, 1],
  [44, 26, 1],
  [32, 18, 2],
  [43, 24, 2],
  [27, 16, 4],
] as const;

/** Rows of dark (true) and light squares, or nothing if the text is longer than 106 bytes. */
export function qrCode(text: string): boolean[][] | null {
  const bytes = new TextEncoder().encode(text);
  const version = sizes.findIndex(([data, , blocks]) => bytes.length + 2 <= data * blocks) + 1;
  if (!version) return null;
  const words = correct(toWords(bytes, version), version);
  // A pattern must not look like the corners or hold long runs, so the calmest of eight masks wins.
  const drawn = masks.map((_, mask) => draw(words, version, mask));
  return drawn.reduce((best, next) => (runs(next) < runs(best) ? next : best));
}

function toWords(bytes: Uint8Array, version: number) {
  const [data, , blocks] = sizes[version - 1];
  // 4 bits that say "bytes", 8 that say how many, the bytes, then 4 empty bits.
  const nibbles = [4, bytes.length >> 4, bytes.length & 15, ...[...bytes].flatMap((byte) => [byte >> 4, byte & 15]), 0];
  const words = Array.from({ length: nibbles.length / 2 }, (_, i) => (nibbles[2 * i] << 4) | nibbles[2 * i + 1]);
  for (let i = 0; words.length < data * blocks; i++) words.push(i % 2 ? 0x11 : 0xec);
  return words;
}

function times(a: number, b: number) {
  let product = 0;
  for (let bit = 7; bit >= 0; bit--) product = (product << 1) ^ (product >> 7 ? 0x11d : 0) ^ ((b >> bit) & 1 ? a : 0);
  return product;
}

function rest(block: number[], degree: number) {
  const divisor = [...Array<number>(degree - 1).fill(0), 1];
  for (let i = 0, root = 1; i < degree; i++, root = times(root, 2)) {
    for (let j = 0; j < degree; j++) divisor[j] = times(divisor[j], root) ^ (divisor[j + 1] ?? 0);
  }
  const left = Array<number>(degree).fill(0);
  for (const word of block) {
    const factor = word ^ (left.shift() ?? 0);
    left.push(0);
    divisor.forEach((part, i) => (left[i] ^= times(part, factor)));
  }
  return left;
}

/** Adds correction to each block, then deals the words out in turn. */
function correct(words: number[], version: number) {
  const [data, extra, count] = sizes[version - 1];
  const blocks = Array.from({ length: count }, (_, i) => words.slice(i * data, (i + 1) * data));
  const extras = blocks.map((block) => rest(block, extra));
  const deal = (parts: number[][]) => parts[0].flatMap((_, i) => parts.map((part) => part[i]));
  return [...deal(blocks), ...deal(extras)];
}

const masks: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

function draw(words: number[], version: number, mask: number) {
  const size = 17 + 4 * version;
  const dark = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const taken = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const set = (x: number, y: number, on: boolean) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    dark[y][x] = on;
    taken[y][x] = true;
  };

  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  const rings = (cx: number, cy: number, reach: number, light: number[]) => {
    for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) set(cx + dx, cy + dy, !light.includes(Math.max(Math.abs(dx), Math.abs(dy))));
  };
  rings(3, 3, 4, [2, 4]);
  rings(size - 4, 3, 4, [2, 4]);
  rings(3, size - 4, 4, [2, 4]);
  if (version > 1) rings(size - 7, size - 7, 2, [1]);

  // Which correction (M is 0) and which mask, twice.
  let left = mask;
  for (let i = 0; i < 10; i++) left = (left << 1) ^ ((left >> 9) * 0x537);
  const format = ((mask << 10) | left) ^ 0x5412;
  const bit = (i: number) => ((format >> i) & 1) === 1;
  for (let i = 0; i < 15; i++) {
    set(8, i < 6 ? i : i < 8 ? i + 1 : size - 15 + i, bit(i));
    set(i < 8 ? size - 1 - i : i < 9 ? 7 : 14 - i, 8, bit(i));
  }
  set(8, size - 8, true);

  // Up and down in pairs of columns, from the right, around everything that is taken.
  let at = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const up = ((right + 1) & 2) === 0;
    for (let step = 0; step < size; step++) {
      const y = up ? size - 1 - step : step;
      for (const x of [right, right - 1]) {
        if (taken[y][x]) continue;
        const on = at < words.length * 8 && ((words[at >> 3] >> (7 - (at & 7))) & 1) === 1;
        dark[y][x] = on !== masks[mask](x, y);
        at++;
      }
    }
  }
  return dark;
}

/** How many squares stand in rows of five or more, both ways. Fewer is easier for a camera. */
function runs(dark: boolean[][]) {
  let total = 0;
  const count = (line: boolean[]) => {
    for (let i = 0, from = 0; i <= line.length; i++) {
      if (i < line.length && line[i] === line[from]) continue;
      if (i - from >= 5) total += i - from;
      from = i;
    }
  };
  dark.forEach(count);
  dark.forEach((_, x) => count(dark.map((row) => row[x])));
  return total;
}
