import { inflateRawSync } from "node:zlib";

/** Never unpack more than this, whatever the file says about itself. */
const mostBytes = 5_000_000;

const endMark = 0x06054b50;
const entryMark = 0x02014b50;

/** The files in a small ZIP whose names pass `wanted`, as text. Throws when the ZIP is broken or too large. */
export function unzipText(zip: Buffer, wanted: (name: string) => boolean): string[] {
  let end = zip.length - 22;
  while (end >= 0 && zip.readUInt32LE(end) !== endMark) end--;
  if (end < 0) throw new Error("not a zip");

  const found: string[] = [];
  let room = mostBytes;
  let at = zip.readUInt32LE(end + 16);
  for (let left = zip.readUInt16LE(end + 10); left > 0; left--) {
    if (zip.readUInt32LE(at) !== entryMark) throw new Error("broken zip");
    const packing = zip.readUInt16LE(at + 10);
    const size = zip.readUInt32LE(at + 20);
    const nameSize = zip.readUInt16LE(at + 28);
    const name = zip.toString("utf8", at + 46, at + 46 + nameSize);
    const start = zip.readUInt32LE(at + 42);
    at += 46 + nameSize + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
    if (!wanted(name)) continue;

    if (packing !== 0 && packing !== 8) throw new Error("unknown packing");
    // The name and the extra part may have other sizes here than in the list at the end.
    const from = start + 30 + zip.readUInt16LE(start + 26) + zip.readUInt16LE(start + 28);
    const packed = zip.subarray(from, from + size);
    if (packing === 0 && packed.length > room) throw new Error("too large");
    const content = packing === 0 ? packed : inflateRawSync(packed, { maxOutputLength: room });
    room -= content.length;
    found.push(content.toString("utf8"));
  }
  return found;
}
