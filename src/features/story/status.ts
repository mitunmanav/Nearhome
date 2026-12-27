import type { Story } from "@/lib/supabase/types";

type Progress = Pick<Story, "status" | "error_code" | "approved_at">;

/** Reasons a story is waiting or has failed, in the parent's words. The story itself is always safe. */
const reasons: Record<string, string> = {
  sarvam_no_key: "The recording is saved. Cards will be made once Sarvam is connected.",
  sarvam_no_credit: "The recording is saved. The Sarvam account has no credit left, so cards are waiting.",
  sarvam_busy: "Sarvam is busy. Try again in a minute.",
  sarvam_timeout: "Sarvam took too long. Try again.",
  sarvam_bad_reply: "Sarvam's answer didn't make sense. Try again.",
  sarvam_refused: "Sarvam didn't make the cards this time. The recording is safe. Try again.",
  limit_family: "Your family made 3 stories with cards today. This one can go on tomorrow.",
  limit_app: "Nearhome reached its limit for today. This story can go on tomorrow.",
  limit_story: "The cards for this story were tried too many times. You can still use it by voice alone.",
  unexpected: "Something broke on our side. Try again.",
  speech_failed: "Sarvam couldn't read this recording.",
  speech_refused: "Sarvam couldn't read this recording.",
  nothing_heard: "No words were heard in this recording.",
  length_unknown: "The length of this recording couldn't be read, so no cards were made. The story can be told again in Nearhome, and then the cards come.",
  recording_too_long: "This recording is longer than 10 minutes, so no cards were made. Tell a long story in two parts, and each part gets its cards.",
};

/** The same for a recipe. */
const recipeReasons: Record<string, string> = {
  sarvam_no_key: "The photo is saved. Cards will be made once Sarvam is connected.",
  sarvam_no_credit: "The photo is saved. The Sarvam account has no credit left, so cards are waiting.",
  sarvam_refused: "Sarvam didn't make the cards this time. The photo is safe. Try again.",
  limit_family: "Your family read 3 recipes today. This one can go on tomorrow.",
  limit_app: "Nearhome reached its limit for today. This recipe can go on tomorrow.",
  limit_story: "This recipe was tried too many times. You can still open its photo here.",
  photo_failed: "Sarvam couldn't read this photo. A new one in better light may work.",
  nothing_read: "No words were found on this photo. A new one in better light may work.",
  recipe_too_long: "There is too much text on this photo. Take one photo for each recipe, or for each page.",
};

export const recipeReasonFor = (code: string | null) => (code ? (recipeReasons[code] ?? reasons[code] ?? reasons.unexpected) : null);

export const reasonFor = (code: string | null) => (code ? (reasons[code] ?? reasons.unexpected) : null);

/** Where a failed story starts again: from what was heard, if that is saved, or else from the recording. */
export const retryFrom = (heard: boolean) => (heard ? { status: "transcribed" as const } : { status: "uploaded" as const, speech_job_id: null });

export const isWorking = (story: Progress) => !story.error_code && ["uploaded", "transcribing", "transcribed"].includes(story.status);

/** One short line for lists of recipes. */
export function recipeLine(recipe: Progress) {
  if (recipe.approved_at) return "Ready to cook";
  return recipe.status === "ready" ? "Compare and approve" : statusLine(recipe);
}

/** One short line for lists. */
export function statusLine(story: Progress) {
  if (story.approved_at) return "Ready for bedtime";
  if (story.status === "ready") return "Listen and approve";
  if (story.status === "failed") return "Needs you";
  if (story.status === "uploading") return "Not fully sent yet";
  return story.error_code ? "Waiting" : "Making cards";
}
