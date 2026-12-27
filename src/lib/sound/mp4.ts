type Track = { id: number; scale: number; ticks: number; frames: number; frameSeconds: number | null };

const aacRates = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];

/**
 * MP4 and M4A, with AAC or Apple Lossless inside: in one piece, as files are, or in fragments, as a
 * phone records. Counts the frames, each of which has a fixed number of samples. The times
 * that the file names count too, whichever is longer.
 */
export function mp4Seconds(bytes: Uint8Array): number | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tracks: Track[] = [];
  const usual = new Map<number, number>();
  let named = 0;
  let movieScale = 0;
  /** An edit list says which parts are played, and how long that takes in all. */
  let edited = 0;
  let strange = false;
  /** The track that the boxes being read belong to. */
  let current: Track | undefined;
  let fragmentTicks = 0;

  const u32 = (at: number) => view.getUint32(at);
  const boxes = (from: number, to: number, each: (name: string, from: number, to: number) => void) => {
    for (let at = from; at + 8 <= to; ) {
      const small = u32(at);
      const name = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
      const head = small === 1 ? 16 : 8;
      const size = small === 1 ? Number(view.getBigUint64(at + 8)) : small === 0 ? to - at : small;
      if (size < head) {
        strange = true;
        return;
      }
      each(name, at + head, Math.min(at + size, to));
      at += size;
    }
  };

  const read = (name: string, from: number, to: number): void => {
    switch (name) {
      case "moov":
      case "edts":
      case "mdia":
      case "minf":
      case "stbl":
      case "mvex":
      case "moof":
        return boxes(from, to, read);
      case "trak":
        tracks.push((current = { id: 0, scale: 0, ticks: 0, frames: 0, frameSeconds: null }));
        return boxes(from, to, read);
      case "traf":
        current = undefined;
        return boxes(from, to, read);
      case "mvhd": {
        const long = bytes[from] === 1;
        const scale = u32(from + (long ? 20 : 12));
        const ticks = long ? Number(view.getBigUint64(from + 24)) : u32(from + 16);
        movieScale = scale;
        // All ones means "not known".
        if (scale && ticks < (long ? 2 ** 63 : 0xffffffff)) named = ticks / scale;
        return;
      }
      case "elst": {
        const long = bytes[from] === 1;
        const wide = long ? 20 : 12;
        const rows = Math.min(u32(from + 4), (to - from - 8) / wide);
        let sum = 0;
        for (let i = 0; i < rows; i++) sum += long ? Number(view.getBigUint64(from + 8 + i * wide)) : u32(from + 8 + i * wide);
        edited = Math.max(edited, sum);
        return;
      }
      case "tkhd":
        if (current) current.id = u32(from + (bytes[from] === 1 ? 20 : 12));
        return;
      case "mdhd":
        if (current) current.scale = u32(from + (bytes[from] === 1 ? 20 : 12));
        return;
      case "stsd":
        if (current) current.frameSeconds = frameSeconds(from + 8, to);
        return;
      case "stts": {
        const rows = Math.min(u32(from + 4), (to - from - 8) / 8);
        for (let i = 0; i < rows; i++) if (current) current.ticks += u32(from + 8 + i * 8) * u32(from + 12 + i * 8);
        return;
      }
      case "stsz":
      case "stz2":
        if (current) current.frames += u32(from + 8);
        return;
      case "trex":
        usual.set(u32(from + 4), u32(from + 12));
        return;
      case "tfhd": {
        const flags = u32(from) & 0xffffff;
        const id = u32(from + 4);
        current = tracks.find((track) => track.id === id);
        fragmentTicks = flags & 0x8 ? u32(from + 8 + (flags & 0x1 ? 8 : 0) + (flags & 0x2 ? 4 : 0)) : (usual.get(id) ?? 0);
        return;
      }
      case "trun": {
        const flags = u32(from) & 0xffffff;
        const count = u32(from + 4);
        if (!current) return;
        current.frames += count;
        const wide = 4 * [0x100, 0x200, 0x400, 0x800].filter((flag) => flags & flag).length;
        if (!(flags & 0x100)) current.ticks += count * fragmentTicks;
        else for (let i = 0, at = from + 8 + (flags & 0x1 ? 4 : 0) + (flags & 0x4 ? 4 : 0); i < count && at + 4 <= to; i++, at += wide) current.ticks += u32(at);
        return;
      }
    }
  };

  /** How long one frame of the first kind of sound lasts. Null for a kind that we don't know. */
  function frameSeconds(from: number, to: number): number | null {
    let found: number | null = null;
    boxes(from, to, (kind, start, end) => {
      if (kind !== "mp4a" && kind !== "alac") return;
      // Sound descriptions have 28 bytes of their own, and files of QuickTime have more.
      const more = [0, 16, 36][view.getUint16(start + 8)] ?? 0;
      const inside = (name: string, at: number, stop: number): void => {
        if (name === "wave") return boxes(at, stop, inside);
        if (name === "esds") found = aacFrame(at + 4, stop);
        if (name === "alac" && kind === "alac" && u32(at + 24)) found = u32(at + 4) / u32(at + 24);
      };
      boxes(start + 28 + more, end, inside);
    });
    return found;
  }

  /** AAC names its own rate in a few bits deep inside "esds". A frame is always 1,024 samples of that rate. */
  function aacFrame(from: number, to: number): number | null {
    for (let at = from; at < to; ) {
      const tag = bytes[at++];
      let size = 0;
      for (let i = 0; i < 4; i++) {
        size = size * 128 + (bytes[at] & 127);
        if (!(bytes[at++] & 128)) break;
      }
      if (tag === 3) at += 3;
      else if (tag === 4) at += 13;
      else if (tag === 5) {
        const bits = view.getUint32(at);
        const kind = bits >>> 27;
        const index = (bits >>> 23) & 15;
        const rate = index === 15 ? ((bits & 0x7fffff) << 1) | (bytes[at + 4] >> 7) : aacRates[index];
        // Plain AAC, and the two that add high tones. Others have frames of another size.
        return [2, 5, 29].includes(kind) && rate ? 1024 / rate : null;
      } else at += size;
    }
    return null;
  }

  boxes(0, bytes.length, read);
  const sounds = tracks.filter((track) => track.frames);
  if (strange || !sounds.length || sounds.some((track) => !track.frameSeconds || !track.scale)) return null;
  return Math.max(named, movieScale ? edited / movieScale : 0, ...sounds.map((track) => Math.max(track.frames * track.frameSeconds!, track.ticks / track.scale)));
}
