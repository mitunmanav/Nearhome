/**
 * A phone number as people type it, turned into the form that every phone understands: +919876543210.
 * Without a country in front it counts as Indian. Returns null if it can't be a phone number.
 */
export function readPhone(typed: string): string | null {
  const plain = typed.replace(/[\s().\-\u2010-\u2015]/g, "").replace(/^00/, "+");
  if (/^\+91/.test(plain)) return /^\+91[1-9]\d{9}$/.test(plain) ? plain : null;
  if (plain.startsWith("+")) return /^\+[1-9]\d{7,14}$/.test(plain) ? plain : null;
  if (/^0?[1-9]\d{9}$/.test(plain)) return `+91${plain.slice(-10)}`;
  if (/^91[1-9]\d{9}$/.test(plain)) return `+${plain}`;
  return null;
}

/** The same number with gaps, so that it can be read and dialled by hand. The gaps don't break a line. */
export const showPhone = (number: string) => number.replace(/^(\+91)(\d{5})(\d{5})$/, "$1\u00a0$2\u00a0$3");
