import { mp3Seconds } from "./mp3";
import { mp4Seconds } from "./mp4";
import { oggSeconds } from "./ogg";
import { wavSeconds } from "./wav";
import { webmSeconds } from "./webm";

/**
 * How long a recording lasts, measured in the sound itself. A file may name no length or a
 * wrong one, and Sarvam's price goes by the real one. The first bytes say which kind
 * of file it is, not its name. Null when it can't be told, and then nothing may be sent.
 */
export async function soundSeconds(sound: Blob): Promise<number | null> {
  const bytes = new Uint8Array(await sound.arrayBuffer());
  const word = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  try {
    const seconds =
      word(0, 4) === "RIFF" && word(8, 12) === "WAVE"
        ? wavSeconds(bytes)
        : word(0, 4) === "OggS"
          ? oggSeconds(bytes)
          : word(0, 4) === "\x1a\x45\xdf\xa3"
            ? webmSeconds(bytes)
            : word(4, 8) === "ftyp"
              ? mp4Seconds(bytes)
              : word(0, 3) === "ID3" || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)
                ? mp3Seconds(bytes)
                : null;
    return seconds !== null && Number.isFinite(seconds) && seconds > 0 ? seconds : null;
  } catch {
    // A broken file points outside of itself.
    return null;
  }
}
