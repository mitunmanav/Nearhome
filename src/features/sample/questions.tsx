"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";

import type { KidStory } from "@/features/kid/deck";
import { htmlLang } from "@/lib/languages";

import { nameToSend } from "./teller-name";
import { plannerAnswer, type PlannerAnswer } from "./visitor-story";
import { tryProblems } from "./try-limits";

export type Question = { text: string; romanised: string; english: string };

const tints = ["bg-sky", "bg-mint", "bg-lilac"];

/** Three questions to ask the teller, as rows like the words on the cards. */
export function AskQuestions({ teller, language, questions }: { teller: string; language: string; questions: Question[] }) {
  const { lang, dir } = htmlLang(language);
  return (
    <section aria-labelledby="what-to-ask" className="min-w-0">
      <h2 id="what-to-ask" className="text-2xl leading-tight wrap-anywhere md:text-3xl short:text-xl">
        What will you ask {teller}?
      </h2>
      <ol className="mt-3 grid grid-cols-1 gap-2 md:mt-4 md:gap-3 lg:grid-cols-3">
        {questions.map((question, i) => (
          <li key={i} className={`rounded-3xl px-4 py-2.5 text-ink md:px-5 md:py-3 ${tints[i % tints.length]}`}>
            <p lang={lang} dir={dir} className="text-lg leading-snug font-bold wrap-anywhere md:text-2xl short:text-base">
              {question.text}
            </p>
            <p className="text-sm leading-snug text-soft wrap-anywhere md:text-base">{question.romanised}</p>
            <p className="text-sm leading-snug text-soft wrap-anywhere md:text-base">{question.english}</p>
          </li>
        ))}
      </ol>
    </section>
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

  const request = useCallback(async () => {
    if (!signature || !shouldAskQuestions({ signature, kept: questions, busy: asking.current })) return;
    asking.current = true;
    setBusy(true);
    setProblem(null);
    const result = await ask(story, signature);
    if (!alive.current) return;
    asking.current = false;
    setBusy(false);
    if (!result.ok) return setProblem(questionSays[result.problem]);
    setQuestions(result.answer);
    await save(result.answer).catch(() => undefined);
  }, [ask, questions, save, signature, story]);

  return { questions, busy, problem, request };
}
