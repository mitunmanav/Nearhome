/** The cloths of the quilt. White text is easy to read on each of them. */
export const cloths = ["indigo", "peacock", "jamun", "kokum"] as const;
export type Cloth = (typeof cloths)[number];

export const clothLook: Record<Cloth, string> = {
  indigo: "bg-indigo print-dots",
  peacock: "bg-peacock print-waves",
  jamun: "bg-jamun print-leaves",
  kokum: "bg-kokum print-stars",
};

/** The same number for the same id, so a story keeps its picture and its cloth everywhere. */
export function numberOf(id: string) {
  let sum = 7;
  for (const letter of id) sum = (sum * 31 + letter.charCodeAt(0)) % 9973;
  return sum;
}
