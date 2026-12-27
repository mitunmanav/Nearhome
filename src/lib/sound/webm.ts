import { opusSeconds, vorbisSeconds } from "./packets";

const ids = { segment: 0x18538067, info: 0x1549a966, scale: 0x2ad7b1, duration: 0x4489, tracks: 0x1654ae6b, track: 0xae, number: 0xd7, codec: 0x86, setup: 0x63a2, packed: 0x6d80, cluster: 0x1f43b675, time: 0xe7, simple: 0xa3, group: 0xa0, block: 0xa1 };
/** These hold other elements, so we look inside. A browser often leaves out how long they are. */
const holders = new Set([ids.segment, ids.info, ids.tracks, ids.cluster, ids.group]);

type Track = { codec: string; setup: Uint8Array };

/** The three headers of Vorbis stand in one field: how many, the sizes of the first two, then the headers. */
function vorbisHeaders(setup: Uint8Array): [Uint8Array, Uint8Array] | null {
  if (setup[0] !== 2) return null;
  let at = 1;
  const size = () => {
    let sum = 0;
    while (setup[at] === 255) sum += setup[at++];
    return sum + (setup[at++] ?? 0);
  };
  const [first, second] = [size(), size()];
  return [setup.subarray(at, at + first), setup.subarray(at + first + second)];
}

/**
 * WebM, with Opus or Vorbis inside. Chrome writes no length into the file it records, so this adds
 * up the packets. The times and the length that the file names count too, whichever is the longest.
 */
export function webmSeconds(bytes: Uint8Array): number | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tracks = new Map<number, Track>();
  const measures = new Map<number, ((packet: Uint8Array) => number) | null>();
  const heard = new Map<number, number>();
  let scale = 1_000_000;
  let named = 0;
  let clusterAt = 0;
  let lastAt = 0;
  let strange = false;

  /** A number whose first byte says how long it is. `keep` leaves that mark in, as an element's name has it. */
  const varint = (at: number, keep = false) => {
    const length = Math.clz32(bytes[at] ?? 0) - 23;
    if (length > 8 || at + length > bytes.length) return null;
    let value = keep ? bytes[at] : bytes[at] & (0xff >> length);
    let unknown = value === 0xff >> length;
    for (let i = 1; i < length; i++) {
      value = value * 256 + bytes[at + i];
      unknown &&= bytes[at + i] === 0xff;
    }
    return { value, length, unknown: unknown && !keep };
  };
  const whole = (from: number, to: number) => bytes.subarray(from, to).reduce((sum, byte) => sum * 256 + byte, 0);

  const readBlock = (from: number, to: number) => {
    const track = varint(from);
    if (!track) return false;
    const head = from + track.length;
    if (head + 3 > to) return true;
    lastAt = Math.max(lastAt, clusterAt + view.getInt16(head));
    const known = tracks.get(track.value);
    if (!known) return true;
    // Several packets in one block. No browser records like that.
    if (bytes[head + 2] & 0x06) return false;
    if (!measures.has(track.value)) {
      const headers = known.codec === "A_VORBIS" ? vorbisHeaders(known.setup) : null;
      measures.set(track.value, known.codec === "A_OPUS" ? opusSeconds : headers && vorbisSeconds(...headers));
    }
    const measure = measures.get(track.value);
    if (!measure) return false;
    heard.set(track.value, (heard.get(track.value) ?? 0) + measure(bytes.subarray(head + 3, to)));
    return true;
  };

  const readTrack = (from: number, to: number) => {
    let number = 0;
    const track: Track = { codec: "", setup: new Uint8Array() };
    for (let at = from; at < to; ) {
      const id = varint(at, true);
      const size = id && varint(at + id.length);
      if (!id || !size) return;
      // Packets that are packed once more can't be read. No browser does that.
      strange ||= id.value === ids.packed;
      const start = at + id.length + size.length;
      at = start + size.value;
      if (id.value === ids.number) number = whole(start, at);
      if (id.value === ids.codec) track.codec = String.fromCharCode(...bytes.subarray(start, at)).replace(/\0+$/, "");
      if (id.value === ids.setup) track.setup = bytes.subarray(start, at);
    }
    if (track.codec.startsWith("A_")) tracks.set(number, track);
  };

  for (let at = 0; at < bytes.length; ) {
    const id = varint(at, true);
    const size = id && varint(at + id.length);
    if (!id || !size) {
      // A recording that was cut off ends in the middle of an element. Anything else is no recording.
      if (bytes.length - at > 12) return null;
      break;
    }
    const from = at + id.length + size.length;
    if (holders.has(id.value)) {
      at = from;
      continue;
    }
    if (size.unknown) return null;
    const to = Math.min(from + size.value, bytes.length);
    if (id.value === ids.scale) scale = whole(from, to);
    else if (id.value === ids.duration) named = size.value === 4 ? view.getFloat32(from) : size.value === 8 ? view.getFloat64(from) : 0;
    else if (id.value === ids.track) readTrack(from, to);
    else if (id.value === ids.time) clusterAt = whole(from, to);
    else if ((id.value === ids.simple || id.value === ids.block) && !readBlock(from, to)) return null;
    at = from + size.value;
  }

  const packets = Math.max(0, ...heard.values());
  if (!packets || strange) return null;
  const longest = Math.max(packets, (lastAt * scale) / 1e9, (named * scale) / 1e9);
  return Number.isFinite(longest) ? longest : null;
}
