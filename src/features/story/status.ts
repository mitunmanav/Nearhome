import type { Story } from "@/lib/supabase/types";

type Progress = Pick<Story, "status" | "error_code" | "approved_at">;

/** Reasons a story is waiting or has failed, in the parent's words. The story itself is always safe. */
const reasons: Record<string, string> = {
  sarvam_no_key: "The recording is saved. Cards will be made once Sarvam is connected.",
  sarvam_no_credit: "The recording is saved. The Sarvam account has no credit left, so cards are waiting.",
  sarvam_busy: "Sarvam is busy. Try again in a minute.",
  sarvam_timeout: "Sarvam took too long. Try again.",
  sarvam_bad_reply: "Sarvam's answer didn't make sense. Try again.",
  limit_family: "Your family made 3 stories with cards today. This one can go on tomorrow.",
  limit_app: "Nearhome reached its limit for today. This story can go on tomorrow.",
  limit_story: "The cards for this story were tried too many times. You can still use it by voice alone.",
  unexpected: "Something broke on our side. Try again.",
  speech_failed: "Sarvam couldn't read this recording.",
  speech_refused: "Sarvam couldn't read this recording.",
  nothing_heard: "No words were heard in this recording.",
};

export const reasonFor = (code: string | null) => (code ? (reasons[code] ?? reasons.unexpected) : null);

export const isWorking = (story: Progress) => !story.error_code && ["uploaded", "transcribing", "transcribed"].includes(story.status);

/** One short line for lists. */
export function statusLine(story: Progress) {
  if (story.approved_at) return "Ready for bedtime";
  if (story.status === "ready") return "Listen and approve";
  if (story.status === "failed") return "Needs you";
  if (story.status === "uploading") return "Not fully sent yet";
  return story.error_code ? "Waiting" : "Making cards";
}
