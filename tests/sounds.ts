/** Small sound files, built byte by byte, for tests. They hold no voice, only what a real file is made of. */

const text = (word: string) => [...word].map((letter) => letter.charCodeAt(0));
const big = (value: number, bytes: number) => Array.from({ length: bytes }, (_, i) => Math.floor(value / 256 ** (bytes - 1 - i)) % 256);
const little = (value: number, bytes: number) => big(value, bytes).reverse();
const times = <T>(count: number, make: (i: number) => T) => Array.from({ length: count }, (_, i) => make(i));
const file = (type: string, ...parts: number[][]) => new Blob(parts.map((part) => new Uint8Array(part)), { type });

/** 8,000 bytes a second. `says` is the length that the header names. */
export function wav(seconds: number, says = seconds) {
  const size = Math.round(seconds * 8000);
  return file("audio/wav", text("RIFF"), little(36 + says * 8000, 4), text("WAVEfmt "), little(16, 4), little(1, 2), little(1, 2), little(8000, 4), little(8000, 4), little(1, 2), little(8, 2), text("data"), little(says * 8000, 4), times(size, () => 128));
}

/** One Opus packet of 20 milliseconds. */
const opus = [0x78, 1, 2, 3];
/** One Opus packet that says it holds six frames of 20 milliseconds. */
const longOpus = [0x7b, 6, 1, 2];

/** `says` is the length named by the clock on each page. */
export function ogg(seconds: number, { says = seconds, packet = opus, each = 0.02 } = {}) {
  const page = (flags: number, clock: number, packets: number[][]) => [...text("OggS"), 0, flags, ...little(clock, 8), ...little(7, 4), ...little(0, 4), ...little(0, 4), packets.length, ...packets.map((p) => p.length), ...packets.flat()];
  const count = Math.round(seconds / each);
  return file(
    "audio/ogg",
    page(2, 0, [[...text("OpusHead"), 1, 1, 0, 0, ...little(48000, 4), 0, 0, 0]]),
    page(0, 0, [[...text("OpusTags"), 0, 0, 0, 0, 0, 0, 0, 0]]),
    ...times(Math.ceil(count / 50), (i) => page(0, Math.round(says * 48000), times(Math.min(50, count - i * 50), () => packet))),
  );
}
export const oggOfLongPackets = (seconds: number) => ogg(seconds, { says: 1, packet: longOpus, each: 0.12 });

const element = (id: number[], body: number[]) => [...id, 0x08, ...big(body.length, 4), ...body];
const openEnded = (id: number[]) => [...id, 0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff];

/** As Chrome records: no length anywhere, and no sizes for the outer parts. `says` adds a length, `still` stops the clock. */
export function webm(seconds: number, { says = null as number | null, still = false, codec = "A_OPUS", cutOff = 0 } = {}) {
  const block = (at: number) => element([0xa3], [0x81, ...big(at, 2), 0x80, ...opus]);
  const parts = [
    element([0x1a, 0x45, 0xdf, 0xa3], element([0x42, 0x82], text("webm"))),
    openEnded([0x18, 0x53, 0x80, 0x67]),
    element([0x15, 0x49, 0xa9, 0x66], [...element([0x2a, 0xd7, 0xb1], big(1_000_000, 3)), ...(says === null ? [] : element([0x44, 0x89], [...new Uint8Array(new Float32Array([says * 1000]).buffer)].reverse()))]),
    element([0x16, 0x54, 0xae, 0x6b], element([0xae], [...element([0xd7], [1]), ...element([0x83], [2]), ...element([0x86], text(codec))])),
    ...times(Math.ceil(seconds), (second) => [
      ...openEnded([0x1f, 0x43, 0xb6, 0x75]),
      ...element([0xe7], big(still ? 0 : second * 1000, 3)),
      ...times(Math.min(50, Math.round((seconds - second) * 50)), (i) => block(still ? 0 : i * 20)).flat(),
    ]),
  ];
  const whole = parts.flat();
  return file("audio/webm", whole.slice(0, whole.length - cutOff));
}

const box = (name: string, ...parts: number[][]) => {
  const body = parts.flat();
  return [...big(body.length + 8, 4), ...text(name), ...body];
};
const none = (count: number) => times(count, () => 0);

/** AAC at 16,000 a second, so a frame lasts 64 milliseconds. `says` is the length that every time in the file names. */
function movie(seconds: number, says: number, { fragments = false, codec = "mp4a", frameSays = null as number | null } = {}) {
  const frames = Math.round(seconds / 0.064);
  const ticks = frameSays ?? 1024;
  const config = [0x03, 23, 0, 1, 0, 0x04, 18, 0x40, 0x15, ...none(11), 0x05, 2, 0x14, 0x08];
  const sound = box(codec, none(6), big(1, 2), none(8), big(1, 2), big(16, 2), none(4), big(16000 * 65536, 4), box("esds", none(4), config));
  const table = box(
    "stbl",
    box("stsd", none(4), big(1, 4), sound),
    fragments ? box("stts", none(8)) : box("stts", none(4), big(1, 4), big(frames, 4), big(ticks, 4)),
    box("stsz", none(4), big(0, 4), big(fragments ? 0 : frames, 4), fragments ? [] : times(frames, () => 2).flatMap((size) => big(size, 4))),
  );
  const track = box("trak", box("tkhd", none(12), big(1, 4), none(68)), box("mdia", box("mdhd", none(12), big(16000, 4), big(says * 16000, 4), none(4)), box("minf", table)));
  const usual = fragments ? box("mvex", box("trex", none(4), big(1, 4), big(1, 4), big(ticks, 4), none(8))) : [];
  const head = [box("ftyp", text("M4A "), none(4)), box("moov", box("mvhd", none(12), big(1000, 4), big(says * 1000, 4), none(80)), track, usual)];
  if (!fragments) return file("audio/mp4", ...head, box("mdat", none(frames * 2)));
  const pieces = times(Math.ceil(frames / 16), (i) => Math.min(16, frames - i * 16));
  return file("audio/mp4", ...head, ...pieces.map((count) => [...box("moof", box("mfhd", none(8)), box("traf", box("tfhd", none(4), big(1, 4)), box("trun", none(4), big(count, 4)))), ...box("mdat", none(count * 2))]));
}
export const mp4 = (seconds: number, says = seconds) => movie(seconds, says);
/** As phones record: the sound comes in pieces, and the front of the file names no length. */
export const mp4InPieces = (seconds: number) => movie(seconds, 0, { fragments: true });
/** Each frame says that it lasts one tick. */
export const mp4OfShortFrames = (seconds: number) => movie(seconds, 1, { frameSays: 1 });
export const mp4OfUnknownSound = (seconds: number) => movie(seconds, seconds, { codec: "new1" });

/** Frames of 8 kilobits at 8,000 a second: 72 bytes and 72 milliseconds each. */
export function mp3(seconds: number, { title = false, noise = 0 } = {}) {
  const frame = [0xff, 0xe3, 0x18, 0xc4, ...none(68)];
  return file("audio/mpeg", title ? [...text("ID3"), 4, 0, 0, 0, 0, 1, 0, ...none(128)] : [], ...times(Math.round(seconds / 0.072), () => frame), none(noise));
}
