/** Plain samples, plain samples with decimals, and the two old telephone kinds. All have a fixed size. */
const fixed = new Set([1, 3, 6, 7]);

/** WAV: the bytes that are there, not the number that the header names. */
export function wavSeconds(bytes: Uint8Array): number | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const name = (at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));
  let bytesASecond = 0;
  for (let at = 12; at + 8 <= bytes.length; ) {
    const size = view.getUint32(at + 4, true);
    const from = at + 8;
    if (name(at) === "fmt " && from + 16 <= bytes.length) {
      const wide = view.getUint16(from, true) === 0xfffe && from + 26 <= bytes.length;
      const kind = view.getUint16(from + (wide ? 24 : 0), true);
      const [channels, rate, block, bits] = [view.getUint16(from + 2, true), view.getUint32(from + 4, true), view.getUint16(from + 12, true), view.getUint16(from + 14, true)];
      if (!fixed.has(kind) || !channels || !bits || block !== channels * Math.ceil(bits / 8) || bytesASecond) return null;
      bytesASecond = block * rate;
    }
    if (name(at) === "data") return bytesASecond ? (bytes.length - from) / bytesASecond : null;
    at = from + size + (size % 2);
  }
  return null;
}
