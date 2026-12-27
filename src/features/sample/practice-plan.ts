import { findLanguage } from "@/lib/languages";

import type { Question } from "./questions";

/** The languages Sarvam's Voice Agents can speak. Others get no practice button. */
const practiceLanguages = new Set([
  "hi-IN",
  "bn-IN",
  "gu-IN",
  "kn-IN",
  "ml-IN",
  "mr-IN",
  "od-IN",
  "pa-IN",
  "ta-IN",
  "te-IN",
  "en-IN",
]);

export const practiceBaseUrl = "/api/try/practice/";
export const practiceApiKey = "";
export const practiceSeconds = 120;
export const practiceHiddenMs = 20_000;
export const practiceStartTimeoutMs = 12_000;

export const practiceMessages = {
  microphone: "The microphone is off. Allow it for this page, then try again.",
  start: "The practice call couldn't start. Check the internet, then try again.",
  full: "Visitors have used up today's tries. Come back tomorrow, or make a real call between two phones.",
  busy: "Sarvam is very busy right now. Try again in a minute.",
  slow: "That was a lot in a short time. Take a break of half an hour, then go on. The sample family always works.",
} as const;

/** The language's Voice Agents name, from our one table, or null when practice isn't offered. */
export function practiceLanguageName(code: string): string | null {
  return practiceLanguages.has(code) ? findLanguage(code).english : null;
}

/** The three questions as numbered lines, for the agent's questions variable. */
export function practiceQuestionLines(questions: Question[]): string {
  return questions.map((question, i) => `${i + 1}. ${question.text}`).join("\n");
}

export function practiceVariables({ languageName, title, teller, questions }: { languageName: string; title: string; teller: string; questions: Question[] }) {
  return {
    language_name: languageName,
    story_title: title,
    teller,
    questions: practiceQuestionLines(questions),
  };
}

/** The signed call's config. The ids are made up; our server uses its own settings. */
export function practiceConfig({
  language,
  title,
  teller,
  questions,
  userId,
}: {
  language: string;
  title: string;
  teller: string;
  questions: Question[];
  userId: string;
}) {
  const languageName = practiceLanguageName(language);
  if (!languageName) return null;
  return {
    user_identifier_type: "custom",
    user_identifier: userId,
    org_id: "nearhome",
    workspace_id: "nearhome",
    app_id: "nearhome",
    interaction_type: "call",
    input_sample_rate: 16000,
    output_sample_rate: 16000,
    initial_language_name: languageName,
    agent_variables: practiceVariables({ languageName, title, teller, questions }),
  };
}

/** Milliseconds left of the two-minute practice call. */
export const practiceLeftMs = (endsAt: number, now: number) => Math.max(0, endsAt - now);

/** Whole seconds shown on the timer; 0 means it is over. */
export const practiceSecondsLeft = (endsAt: number, now: number) => Math.max(0, Math.ceil(practiceLeftMs(endsAt, now) / 1000));

/** True at 0:00, when the page hangs up by itself. */
export const practiceIsOver = (endsAt: number, now: number) => practiceLeftMs(endsAt, now) <= 0;

/** True after the page has been hidden for more than 20 seconds. */
export const practiceHiddenTooLong = (hiddenForMs: number) => hiddenForMs > practiceHiddenMs;

/** Hang up at 0:00, after being hidden for more than 20 seconds, or when the page is left. */
export function practiceShouldHangUp({ endsAt, now, hiddenForMs, left = false }: { endsAt: number; now: number; hiddenForMs?: number; left?: boolean }) {
  return left || practiceIsOver(endsAt, now) || (hiddenForMs !== undefined && practiceHiddenTooLong(hiddenForMs));
}

/** Only listening or speaking means the call really connected. */
export function practiceConnectedState(state: string): boolean {
  return state === "listening" || state === "speaking";
}

/** SDK telemetry that means the line failed or dropped. */
export function practiceLineLost(event: string): boolean {
  return event === "ws_error" || event === "ws_disconnected";
}

/** The SDK's RateLimitError, also when our own server answered 429. */
export function practiceRateLimited(error: unknown): boolean {
  const failed = error as { name?: unknown; statusCode?: unknown } | null;
  return Boolean(failed && (failed.name === "RateLimitError" || failed.statusCode === 429));
}

/**
 * Why a call didn't start. Our own server names the problem in its answer, which the SDK puts into
 * the error's message. A limit without such a name is Sarvam's own.
 */
export function practiceStartFailed(error: unknown): "slow" | "rate_limited" | "busy" | "failed" {
  const said = error instanceof Error ? error.message : "";
  const problem = (name: string) => new RegExp(`"problem"\\s*:\\s*"${name}"`).test(said);
  if (problem("slow")) return "slow";
  if (problem("full")) return "rate_limited";
  return problem("busy") || practiceRateLimited(error) ? "busy" : "failed";
}

export type PracticeEndReason =
  | "mic_denied"
  | "rate_limited"
  | "slow"
  | "busy"
  | "failed"
  | "service_end"
  | "timeout"
  | "hang_up"
  | "time_up"
  | "left";

export type PracticeOutcome = { stage: "intro"; problem: string } | { stage: "done" } | { stage: "closed" };

/** Which screen and message follow a call that ends, before or after it connected. */
export function practiceEndOn(reason: PracticeEndReason, connected: boolean): PracticeOutcome {
  if (reason === "mic_denied") return { stage: "intro", problem: practiceMessages.microphone };
  if (reason === "slow") return { stage: "intro", problem: practiceMessages.slow };
  if (reason === "busy") return { stage: "intro", problem: practiceMessages.busy };
  if (reason === "rate_limited") return { stage: "intro", problem: practiceMessages.full };
  if (reason === "timeout") return { stage: "intro", problem: practiceMessages.start };
  if (reason === "hang_up" || reason === "time_up" || reason === "left") return connected ? { stage: "done" } : { stage: "closed" };
  return connected ? { stage: "done" } : { stage: "intro", problem: practiceMessages.start };
}
