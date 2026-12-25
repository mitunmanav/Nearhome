/** Small, clear for speech, and playable on both iPhone and Android where the phone allows. */
const wanted = ["audio/mp4;codecs=mp4a.40.2", "audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"];

export const pickFormat = (supported: (type: string) => boolean) => wanted.find(supported);

/** "audio/webm;codecs=opus" becomes "audio/webm". */
export const plainType = (type: string) => type.split(";")[0].trim() || "audio/webm";

export function extensionFor(type: string) {
  const known: Record<string, string> = { "audio/mp4": "m4a", "audio/webm": "webm", "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/wav": "wav", "audio/aac": "aac" };
  return known[plainType(type)] ?? "audio";
}

export function clock(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

/** Opens a sound file to measure it. This also proves that the phone can play it. */
export async function soundLength(file: Blob) {
  const context = new AudioContext({ sampleRate: 24_000 });
  try {
    const { duration } = await context.decodeAudioData(await file.arrayBuffer());
    return Math.round(duration * 100) / 100;
  } finally {
    void context.close();
  }
}
