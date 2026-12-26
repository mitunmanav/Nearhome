import type { Take } from "./use-recorder";

/** Common speech formats the phone can open and the backend accepts. */
export const speechFormats = {
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/wav": "wav",
  "audio/webm": "webm",
  "audio/ogg": "ogg",
} as const;
export type SpeechType = keyof typeof speechFormats;

const aliases: Record<string, SpeechType> = {
  "audio/mp3": "audio/mpeg",
  "audio/x-mp3": "audio/mpeg",
  "audio/x-m4a": "audio/mp4",
  "audio/m4a": "audio/mp4",
  "audio/x-wav": "audio/wav",
  "audio/wave": "audio/wav",
  "audio/vnd.wave": "audio/wav",
};
const byExtension: Record<string, SpeechType> = { mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav", webm: "audio/webm", ogg: "audio/ogg" };

/** The one MIME type we store for a file, or null when it isn't a supported speech file. */
export function canonicalAudioType(file: { type: string; name?: string }): SpeechType | null {
  const type = file.type.split(";")[0].trim().toLowerCase();
  if (type && type !== "application/octet-stream") {
    return type in speechFormats ? (type as SpeechType) : (aliases[type] ?? null);
  }
  const extension = file.name?.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1];
  return extension ? byExtension[extension] ?? null : null;
}

export type AudioFileProblem = "empty" | "type" | "big" | "unreadable" | "short" | "long";

export type AudioLimits = { mostBytes: number; shortestSeconds: number; longestSeconds: number };
export const storyAudioLimits: AudioLimits = { mostBytes: 8 * 1024 * 1024, shortestSeconds: 5, longestSeconds: 600 };

/** Checks type, size and emptiness before decoding, then measures and checks the length. */
export async function checkAudioFile(
  file: File,
  limits: AudioLimits,
  measure: (sound: Blob) => Promise<number>,
): Promise<{ ok: true; take: Take } | { ok: false; problem: AudioFileProblem }> {
  if (!file.size) return { ok: false, problem: "empty" };
  const type = canonicalAudioType(file);
  if (!type) return { ok: false, problem: "type" };
  if (file.size > limits.mostBytes) return { ok: false, problem: "big" };
  let seconds: number;
  try {
    seconds = await measure(file);
  } catch {
    return { ok: false, problem: "unreadable" };
  }
  if (!Number.isFinite(seconds) || seconds <= 0) return { ok: false, problem: "unreadable" };
  const rounded = Math.round(seconds * 100) / 100;
  if (rounded < limits.shortestSeconds) return { ok: false, problem: "short" };
  if (rounded > limits.longestSeconds) return { ok: false, problem: "long" };
  return { ok: true, take: { sound: file, type, seconds: rounded } };
}
