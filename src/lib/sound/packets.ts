/** How long one packet of sound lasts. A player goes by what each packet says about itself. */

const opusFrameMs = (config: number) => (config < 12 ? [10, 20, 40, 60][config % 4] : config < 16 ? [10, 20][config % 2] : [2.5, 5, 10, 20][config % 4]);

/** Seconds in one Opus packet, from its first byte or two. */
export function opusSeconds(packet: Uint8Array): number {
  if (!packet.length) return 0;
  const code = packet[0] & 3;
  const frames = code === 0 ? 1 : code < 3 ? 2 : (packet[1] ?? 0) & 63;
  return (frames * opusFrameMs(packet[0] >> 3)) / 1000;
}

const isVorbis = (packet: Uint8Array, kind: number) => packet[0] === kind && String.fromCharCode(...packet.subarray(1, 7)) === "vorbis";
export const isVorbisStart = (packet: Uint8Array) => isVorbis(packet, 1);

/**
 * Seconds in each Vorbis packet, once its first and third header are known. A packet names a mode,
 * and the mode says whether its block is short or long. The modes stand at the very end of the
 * third header, so they are read backwards. Null when the headers make no sense.
 */
export function vorbisSeconds(first: Uint8Array, third: Uint8Array): ((packet: Uint8Array) => number) | null {
  if (!isVorbis(first, 1) || !isVorbis(third, 5) || first.length < 29) return null;
  const rate = new DataView(first.buffer, first.byteOffset).getUint32(12, true);
  const blocks = [1 << (first[28] & 15), 1 << (first[28] >> 4)];
  if (!rate || blocks[0] < 64 || blocks[1] > 8192 || blocks[0] > blocks[1]) return null;

  const bit = (at: number) => (third[at >> 3] >> (at & 7)) & 1;
  const number = (at: number, bits: number) => {
    let value = 0;
    for (let i = 0; i < bits; i++) value += bit(at + i) * 2 ** i;
    return value;
  };
  let end = third.length * 8 - 1;
  while (end > 56 && !bit(end)) end--;

  // Each mode is 41 bits: long or short, two empty fields of 16, and a mapping. Their number stands in front of them.
  const long: number[] = [];
  let modes: number[] | null = null;
  for (let at = end - 41; at > 62 && long.length < 64; at -= 41) {
    if (number(at + 1, 32) !== 0 || number(at + 33, 8) > 63) break;
    long.unshift(bit(at));
    if (number(at - 6, 6) + 1 === long.length) modes = [...long];
  }
  if (!modes) return null;
  const known = modes;
  const modeBits = known.length > 1 ? 32 - Math.clz32(known.length - 1) : 0;

  let before = 0;
  return (packet) => {
    if (!packet.length || packet[0] & 1) return 0;
    const block = blocks[known[(packet[0] >> 1) & ((1 << modeBits) - 1)] ?? 1];
    // Two blocks overlap by half, so the first one alone gives nothing yet.
    const samples = before ? (before + block) / 4 : 0;
    before = block;
    return samples / rate;
  };
}
