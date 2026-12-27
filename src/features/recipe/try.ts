import { PotEmpty, TooSoon, thrifty } from "@/features/sample/try";
import { isJpeg } from "@/lib/first-bytes";
import { SarvamError, type SarvamRequest } from "@/lib/sarvam/client";
import { readPageJob, startPageJob } from "@/lib/sarvam/document";

import { makeRecipe } from "./pipeline";
import type { RecipeProblem, RecipeReply } from "./try-limits";

type Try = {
  photo: Blob;
  language: string;
  /** Asked before anything is paid. Throws `PotEmpty` when there is no money left today. */
  reserve: () => Promise<void>;
  sarvam: SarvamRequest;
  budgetMs?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<unknown>;
};

const askAgainMs = 2_000;

/**
 * One photo of a handwritten recipe to cards, while the visitor waits. Nearhome keeps nothing.
 * In a family the unclear words are asked first. Here they only stand below their card.
 */
export async function tryRecipe({ photo, language, reserve, sarvam, budgetMs = 120_000, now = Date.now, sleep = wait }: Try): Promise<RecipeReply> {
  const request = thrifty(sarvam);
  try {
    // Checked first, so that another kind of file uses up no try.
    if (!(await isJpeg(photo))) return problem("refused");
    await reserve();
    const finishBy = now() + budgetMs;
    const jobId = await startPageJob(request, { data: photo, fileName: "recipe.jpg", language });
    let job = await readPageJob(request, jobId);
    while (job.state === "running") {
      if (now() + askAgainMs > finishBy) {
        noteProblem("too_slow");
        return problem("busy");
      }
      await sleep(askAgainMs);
      job = await readPageJob(request, jobId);
    }
    if (job.state === "failed") return problem("refused");
    const made = await makeRecipe(request, job.blocks, language, { evenUnclear: true });
    if (typeof made === "string") return problem(made === "recipe_too_long" ? "too_big" : "unread");
    return { ok: true, ...made };
  } catch (error) {
    if (error instanceof PotEmpty) return problem("full");
    if (error instanceof TooSoon) return problem("slow");
    if (error instanceof SarvamError) {
      noteProblem(error.code);
      return problem(reasons[error.code]);
    }
    throw error;
  }
}

/** A short code for the log. Never anything that stood on the paper. */
const noteProblem = (code: SarvamError["code"] | "too_slow") => console.warn(JSON.stringify({ event: "visitor_recipe_sarvam", code }));

const problem = (code: RecipeProblem): RecipeReply => ({ ok: false, problem: code });

const reasons: Record<SarvamError["code"], RecipeProblem> = { no_key: "closed", no_credit: "closed", busy: "busy", timeout: "busy", bad_reply: "busy", refused: "refused" };

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
