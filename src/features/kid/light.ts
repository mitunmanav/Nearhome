/** How bright the bedtime screen is, from 0 (black) to 1. */
export const light = {
  full: 1,
  /** While listening: only the line can be made out. */
  dark: 0.16,
  /** For words that can be read in a dark room without waking anyone. */
  quiet: 0.55,
  /** After the end, when nobody is looking any more. */
  out: 0.05,
};

export const litSeconds = 5;
const dimSeconds = 40;
/** How long the light takes to settle, after a tap or at the end. */
export const settleSeconds = 3;
const endSeconds = 60;
const outSeconds = 20;
/** With reduced motion the light changes in a few clear steps, and never fades. */
const steps = 3;

export type Moment = {
  scene: "listening" | "ended" | "stuck" | "still";
  /** Seconds of the story heard so far. */
  heard: number;
  sinceTap: number;
  sinceEnd: number;
  stepped: boolean;
};

export function brightness({ scene, heard, sinceTap, sinceEnd, stepped }: Moment) {
  const move = (from: number, to: number, start: number, seconds: number, now: number) => {
    const part = Math.min(1, Math.max(0, (now - start) / seconds));
    return from + (to - from) * (stepped ? Math.floor(part * steps) / steps : part);
  };

  if (scene === "still") return light.full;
  let rest = light.quiet;
  if (scene === "listening") rest = move(light.full, light.dark, litSeconds, dimSeconds, heard);
  if (scene === "ended") rest = sinceEnd < endSeconds ? move(light.dark, light.quiet, 0, settleSeconds, sinceEnd) : move(light.quiet, light.out, endSeconds, outSeconds, sinceEnd);

  // A tap brings the light back for a moment. Then it settles where it was.
  if (sinceTap < litSeconds) return light.full;
  return Math.max(rest, move(light.full, rest, litSeconds, settleSeconds, sinceTap));
}

/** In the dark the buttons are hidden, and the first tap only brings the light back. */
export function buttonsHidden({ scene, sinceTap, sinceEnd }: Pick<Moment, "scene" | "sinceTap" | "sinceEnd">) {
  if (sinceTap < litSeconds) return false;
  return scene === "listening" || (scene === "ended" && sinceEnd >= endSeconds);
}

/** How much of the line is drawn, from 0 to 1. A length that isn't known yet draws nothing. */
export function lineDone(seconds: number, length: number) {
  return length > 0 && Number.isFinite(length) ? Math.min(1, Math.max(0, seconds / length)) : 0;
}
