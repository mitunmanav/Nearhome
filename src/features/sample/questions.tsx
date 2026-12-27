"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";

import type { KidStory } from "@/features/kid/deck";
import { htmlLang } from "@/lib/languages";

import { nameToSend } from "./teller-name";
import { plannerAnswer, type PlannerAnswer } from "./visitor-story";
import { tryProblems } from "./try-limits";

export type Question = { text: string; romanised: string; english: string };

/** Three questions to ask the teller, one at a time. All of them hold the place, so nothing moves from one to the next. */
export function AskQuestions({ teller, language, questions }: { teller: string; language: string; questions: Question[] }) {
  const [at, setAt] = useState(0);
  const { lang, dir } = htmlLang(language);
  const arrow = "grid size-12 shrink-0 place-items-center rounded-full border-2 border-current transition-transform active:scale-95 disabled:opacity-35";
  return (
    <section aria-labelledby="what-to-ask" className="min-w-0 rounded-3xl bg-sheet p-5 text-ink md:p-7 short:p-3">
      <h2 id="what-to-ask" className="text-lg wrap-anywhere text-soft md:text-xl short:text-base">
        What will you ask {teller}?
      </h2>
      <ol aria-live="polite" className="mt-2 grid *:col-start-1 *:row-start-1 md:mt-3">
        {questions.map((question, i) => (
          <li key={i} className={i === at ? "" : "invisible"}>
            <p lang={lang} dir={dir} className="text-xl leading-snug font-bold wrap-anywhere md:text-3xl short:text-lg">
              {question.text}
            </p>
            <p className="mt-0.5 leading-snug text-soft wrap-anywhere">{question.romanised}</p>
            <p className="leading-snug text-soft wrap-anywhere">{question.english}</p>
          </li>
        ))}
      </ol>
      {questions.length > 1 && (
        <div className="mt-3 flex items-center justify-between gap-3 short:mt-1">
          <button type="button" aria-label="Question before" disabled={at === 0} onClick={() => setAt(at - 1)} className={arrow}>
            <Point flip />
          </button>
          <p className="text-sm text-soft tabular-nums">
            {at + 1} of {questions.length}
          </p>
          <button type="button" aria-label="Next question" disabled={at === questions.length - 1} onClick={() => setAt(at + 1)} className={arrow}>
            <Point />
          </button>
        </div>
      )}
    </section>
  );
}

function Point({ flip = false }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={`size-6 ${flip ? "-scale-x-100" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m9 5 7 7-7 7" />
    </svg>
  );
}

export type QuestionsProblem = (typeof tryProblems)[number] | "offline" | "bad";

export const questionSays: Record<QuestionsProblem, string> = {
  closed: "Asking for questions isn't open right now. The sample story still works.",
  full: "Visitors have used up today's tries. Come back tomorrow, or walk through the sample story.",
  slow: "That was a lot in a short time. Take a break of half an hour, then go on. The sample family always works.",
  busy: "The questions didn't come this time. Try again in a minute.",
  quiet: "The questions didn't come this time. Try again in a minute.",
  refused: "This story couldn't be read for questions. Try again, or walk through the sample story.",
  too_big: "This story is too big for questions.",
  offline: "It didn't get through. Check the internet, then try again.",
  bad: "The questions didn't come back right. Try again in a minute.",
};

const reply = z.discriminatedUnion("ok", [
  plannerAnswer.extend({ ok: z.literal(true) }),
  z.object({ ok: z.literal(false), problem: z.enum(tryProblems) }),
]);

export function questionsBody(story: KidStory, signature: string) {
  return {
    story: {
      language: story.language,
      title: story.title,
      cards: story.cards.map((card, index) => ({
        position: card.position ?? index + 1,
        text_original: card.text_original,
        text_english: card.text_english,
      })),
      signature,
    },
    teller: nameToSend(story.teller),
  };
}

export const questionsTimeoutMs = 60_000;

/** Sends the signed story once, and gives back the three questions or a problem. Never past 60 seconds. */
export async function fetchQuestions(
  story: KidStory,
  signature: string,
  { fetcher = fetch, timeoutMs = questionsTimeoutMs }: { fetcher?: typeof fetch; timeoutMs?: number } = {},
): Promise<{ ok: true; answer: PlannerAnswer } | { ok: false; problem: QuestionsProblem }> {
  try {
    const response = await fetcher("/api/try/questions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(questionsBody(story, signature)),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const parsed = reply.safeParse(await response.json().catch(() => undefined));
    if (!parsed.success) return { ok: false, problem: "bad" };
    if (!parsed.data.ok) return { ok: false, problem: parsed.data.problem };
    return { ok: true, answer: { opening: parsed.data.opening, questions: parsed.data.questions } };
  } catch (error) {
    return { ok: false, problem: error instanceof Error && error.name === "TimeoutError" ? "busy" : "offline" };
  }
}

/** True only while a signed story has no kept questions and no request is already on its way. */
export function shouldAskQuestions({ signature, kept, busy }: { signature?: string; kept?: PlannerAnswer; busy: boolean }) {
  return Boolean(signature) && !kept && !busy;
}

/** Asks for the visitor's questions once, keeps them with the story, and never asks twice at once. */
export function useVisitorQuestions({
  story,
  signature,
  kept,
  save,
  ask = fetchQuestions,
}: {
  story: KidStory;
  signature?: string;
  kept?: PlannerAnswer;
  save: (answer: PlannerAnswer) => Promise<void>;
  ask?: typeof fetchQuestions;
}) {
  const [questions, setQuestions] = useState<PlannerAnswer | undefined>(kept);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const alive = useRef(true);
  const asking = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  /** Says whether there are questions now. */
  const request = useCallback(async (): Promise<boolean> => {
    if (!signature || !shouldAskQuestions({ signature, kept: questions, busy: asking.current })) return Boolean(questions);
    asking.current = true;
    setBusy(true);
    setProblem(null);
    const result = await ask(story, signature);
    // Kept with the story first: the visitor may have gone to another page, and these are paid for.
    if (result.ok) await save(result.answer).catch(() => undefined);
    if (!alive.current) return false;
    asking.current = false;
    setBusy(false);
    if (!result.ok) {
      setProblem(questionSays[result.problem]);
      return false;
    }
    setQuestions(result.answer);
    return true;
  }, [ask, questions, save, signature, story]);

  return { questions, busy, problem, request };
}
