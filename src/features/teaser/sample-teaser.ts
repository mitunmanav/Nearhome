import type { DayPart } from "@/lib/supabase/types";

/**
 * The sample teaser. Its sound is to be made once with Sarvam's latest TTS model, like the sample
 * story. While `file` is null there is nothing to play, and the page says so.
 */
export const sampleTeaser = {
  file: null as string | null,
  seconds: 14,
  parent: "Priya",
  language: "hi-IN",
  words: "तुम्हारे मामा ने शादी में जो किया, सुनोगी तो यक़ीन नहीं होगा। सब नाच रहे थे, और तभी…",
  english: "You won't believe what your uncle did at the wedding. Everyone was dancing, and then…",
  parts: ["evening"] as DayPart[],
};
