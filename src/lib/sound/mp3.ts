const rates = [44100, 48000, 32000];
/** Kilobits a second, by version and layer, then by the number in the header. */
const speeds: Record<string, number[]> = {
  "1-1": [0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448],
  "1-2": [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384],
  "1-3": [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  "2-1": [0, 32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 224, 256],
  "2-2": [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
};
/** The slowest MP3 there is has 1,000 bytes a second. */
const slowest = 1_000;

/** Size and length of the frame at this place, or null if there is none. */
function frameAt(bytes: Uint8Array, at: number) {
  if (bytes[at] !== 0xff || (bytes[at + 1] & 0xe0) !== 0xe0) return null;
  const version = [2.5, 0, 2, 1][(bytes[at + 1] >> 3) & 3];
  const layer = 4 - ((bytes[at + 1] >> 1) & 3);
  const rate = rates[(bytes[at + 2] >> 2) & 3] / (version === 1 ? 1 : version === 2 ? 2 : 4);
  const speed = speeds[`${version === 1 ? 1 : 2}-${version === 1 ? layer : Math.min(layer, 2)}`]?.[bytes[at + 2] >> 4];
  if (!version || layer === 4 || !rate || !speed) return null;
  const padding = (bytes[at + 2] >> 1) & 1;
  const samples = layer === 1 ? 384 : layer === 3 && version !== 1 ? 576 : 1152;
  const size = layer === 1 ? (Math.floor((12_000 * speed) / rate) + padding) * 4 : Math.floor(((samples / 8) * 1000 * speed) / rate) + padding;
  return { size, seconds: samples / rate };
}

/**
 * MP3: adds up every frame, since only a header at the front, if any, names a length. Bytes that are
 * no frame count as the slowest sound there is, so the length never comes out too short.
 */
export function mp3Seconds(bytes: Uint8Array): number | null {
  let end = bytes.length;
  // The old title block at the end.
  if (end > 128 && String.fromCharCode(...bytes.subarray(end - 128, end - 125)) === "TAG") end -= 128;
  let at = 0;
  // Titles and cover pictures at the front.
  while (String.fromCharCode(...bytes.subarray(at, at + 3)) === "ID3") {
    at += 10 + bytes.subarray(at + 6, at + 10).reduce((sum, byte) => sum * 128 + (byte & 127), 0) + (bytes[at + 5] & 16 ? 10 : 0);
  }

  let seconds = 0;
  let frames = 0;
  let other = 0;
  let sure = false;
  while (at < end) {
    const frame = frameAt(bytes, at);
    // After a gap, one frame alone may be an accident. The next one proves it.
    if (frame && (sure || at + frame.size >= end || frameAt(bytes, at + frame.size))) {
      seconds += frame.seconds;
      frames += 1;
      at += frame.size;
      sure = true;
    } else {
      sure = false;
      other += 1;
      at += 1;
    }
  }
  return frames > 1 ? seconds + other / slowest : null;
}
