import { isVorbisStart, opusSeconds, vorbisSeconds } from "./packets";

type Stream = { parts: Uint8Array[]; packets: number; first: Uint8Array; measure: ((packet: Uint8Array) => number) | null; seconds: number };

const startsWith = (packet: Uint8Array, word: string) => [...word].every((letter, i) => packet[i] === letter.charCodeAt(0));

const joined = (parts: Uint8Array[]) => {
  if (parts.length === 1) return parts[0];
  const whole = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    whole.set(part, at);
    at += part.length;
  }
  return whole;
};

/** Ogg, with Opus or Vorbis inside: adds up all packets of all streams. The length on the last page may be missing or wrong. */
export function oggSeconds(bytes: Uint8Array): number | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const streams = new Map<number, Stream>();
  let at = 0;

  while (at + 27 <= bytes.length) {
    if (!startsWith(bytes.subarray(at, at + 4), "OggS")) return null;
    const flags = bytes[at + 5];
    const serial = view.getUint32(at + 14, true);
    const sizes = bytes.subarray(at + 27, at + 27 + bytes[at + 26]);
    at += 27 + bytes[at + 26];

    // A stream may end and another one start under the same number.
    let stream = streams.get(serial);
    const done = flags & 2 ? (stream?.seconds ?? 0) : 0;
    if (!stream || flags & 2) streams.set(serial, (stream = { parts: [], packets: 0, first: new Uint8Array(), measure: null, seconds: done }));

    let from = at;
    for (const size of sizes) {
      at += size;
      if (size === 255) continue;
      stream.parts.push(bytes.subarray(from, Math.min(at, bytes.length)));
      from = at;
      if (!take(stream, joined(stream.parts))) return null;
      stream.parts = [];
    }
    if (from < at) stream.parts.push(bytes.subarray(from, Math.min(at, bytes.length)));
  }

  const seconds = [...streams.values()].reduce((sum, stream) => sum + stream.seconds, 0);
  return seconds > 0 ? seconds : null;
}

/** One whole packet. False when it is a kind of sound we don't know. */
function take(stream: Stream, packet: Uint8Array): boolean {
  stream.packets += 1;
  if (stream.packets === 1) {
    stream.first = packet;
    if (startsWith(packet, "OpusHead")) stream.measure = opusSeconds;
    return stream.measure !== null || isVorbisStart(packet);
  }
  if (stream.measure === opusSeconds) {
    if (!startsWith(packet, "OpusTags")) stream.seconds += opusSeconds(packet);
    return true;
  }
  if (stream.packets === 3) stream.measure = vorbisSeconds(stream.first, packet);
  if (stream.packets > 3 && stream.measure) stream.seconds += stream.measure(packet);
  return stream.packets < 3 || stream.measure !== null;
}
