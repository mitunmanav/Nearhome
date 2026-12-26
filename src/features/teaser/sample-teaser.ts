import type { DayPart } from "@/lib/supabase/types";

/**
 * The sample teaser: the computer-made voice Nani left for Priya, the same sample note as the V4
 * reference. Its 8 seconds were measured from public/sample/note.mp3. Nothing is called or sent.
 */
export const sampleTeaser = {
  file: "/sample/note.mp3" as string | null,
  seconds: 8,
  parent: "Priya",
  language: "hi-IN",
  words: "तुम्हारे मामा ने शादी में जो किया, सुनोगी तो यक़ीन नहीं होगा। सब नाच रहे थे, और तभी…",
  english: "You won't believe what your uncle did at the wedding. Everyone was dancing, and then…",
  parts: ["evening"] as DayPart[],
};
