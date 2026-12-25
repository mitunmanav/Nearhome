const headerBytes = 44;

/** Voice needs no more than this. Ten minutes come to about 19 MB, under the 25 MB file limit. */
export const wavRate = 16_000;

/** Packs the start of a sound, up to a second, as a WAV file: mono, 16-bit. Nothing after that second goes in. */
export function wavUpTo(channels: Float32Array[], rate: number, seconds: number): ArrayBuffer {
  const length = Math.min(channels[0]?.length ?? 0, Math.floor(seconds * rate));
  if (!(length > 0)) throw new Error("nothing to pack");

  const file = new ArrayBuffer(headerBytes + length * 2);
  const view = new DataView(file);
  const write = (at: number, text: string) => [...text].forEach((letter, i) => view.setUint8(at + i, letter.charCodeAt(0)));

  write(0, "RIFF");
  view.setUint32(4, file.byteLength - 8, true);
  write(8, "WAVEfmt ");
  view.setUint32(16, 16, true); // size of this part
  view.setUint16(20, 1, true); // plain samples, not packed
  view.setUint16(22, 1, true); // one channel
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true); // bytes a second
  view.setUint16(32, 2, true); // bytes a sample
  view.setUint16(34, 16, true); // bits a sample
  write(36, "data");
  view.setUint32(40, length * 2, true);

  for (let i = 0; i < length; i++) {
    let sum = 0;
    for (const channel of channels) sum += channel[i];
    const level = Math.max(-1, Math.min(1, sum / channels.length));
    view.setInt16(headerBytes + i * 2, Math.round(level < 0 ? level * 0x8000 : level * 0x7fff), true);
  }
  return file;
}
