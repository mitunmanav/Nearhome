export type BookDrawing = {
  id: string;
  width: number;
  height: number;
  url: string | null;
  /** The row is there, but its picture never arrived. Only a parent sees this, to clear it away. */
  missing: boolean;
  /** This grandparent may hear what is in it, because a parent said yes. */
  aloud?: boolean;
};

export type BookStory = {
  id: string;
  title: string | null;
  /** The title in English, under one in another script. Only the sample book has it. */
  english?: string;
  teller: string;
  day: string;
  /** The bedtime copy, up to the stop point. `until` says where that is, if the file goes on. */
  voice: { url: string | null; until?: number } | null;
  drawings: BookDrawing[];
};

export type NewestDrawing = Pick<BookDrawing, "id" | "width" | "height"> & {
  url: string;
  /** The child who made it, or null if nobody knows, because a parent's phone saved it for one of several. */
  by: string | null;
};

/** What this person sees of a story's drawings, and whether its line is closed. */
export function drawingsFor(drawings: BookDrawing[], isParent: boolean) {
  return { shown: drawings.filter((d) => isParent || !d.missing), closed: drawings.some((d) => !d.missing) };
}
