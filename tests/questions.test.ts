import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  AskQuestions,
  fetchQuestions,
  questionSays,
  questionsBody,
  questionsTimeoutMs,
  shouldAskQuestions,
} from "@/features/sample/questions";
import { sampleQuestions, sampleStory } from "@/features/sample/sample";
import story from "@/features/sample/story.json";

const signature = "b".repeat(64);
const good = {
  opening: "Hello, let us call Nani.",
  questions: [
    { text: "आगे क्या हुआ?", romanised: "Aage kya hua?", english: "What happened next?" },
    { text: "फिर क्या हुआ?", romanised: "Phir kya hua?", english: "What happened then?" },
    { text: "कौआ कहाँ गया?", romanised: "Kaua kahan gaya?", english: "Where did the crow go?" },
  ],
};

describe("the three questions to ask", () => {
  it("uses exactly the sample questions in story.json", () => {
    expect(questionsText(story.questions)).toEqual([
      ["फिर क्या हुआ, नानी?", "phir kyaa huaa, naani?", "What happened next, Nani?"],
      ["क्या कौए को पानी मिला?", "kyaa kaue ko paani milaa?", "Did the crow get the water?"],
      ["आपने यह कहानी किससे सुनी थी?", "aapne yah kahaani kisse suni thi?", "Who told you this story?"],
    ]);
    expect(questionsText(sampleQuestions)).toEqual(questionsText(story.questions));
  });

  it("renders the heading and rows in the story's language, its direction, romanised and English", () => {
    const html = renderToStaticMarkup(
      createElement(AskQuestions, { teller: "Nani", language: "hi-IN", questions: sampleQuestions }),
    );
    expect(html).toContain("What will you ask Nani?");
    expect(html).toContain('lang="hi"');
    expect(html).toContain('dir="ltr"');
    for (const question of sampleQuestions) {
      expect(html).toContain(question.text);
      expect(html).toContain(question.romanised);
      expect(html).toContain(question.english);
    }
    const rtl = renderToStaticMarkup(
      createElement(AskQuestions, { teller: "Dadi", language: "ur-IN", questions: sampleQuestions }),
    );
    expect(rtl).toContain('lang="ur"');
    expect(rtl).toContain('dir="rtl"');
  });
});

describe("asking Sarvam's helper for questions", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sends the signed story body once, waits 60 seconds at most, and returns the three questions", async () => {
    expect(questionsTimeoutMs).toBe(60_000);
    let sent: { url: string; method?: string; body: unknown; signal?: AbortSignal | null } | undefined;
    const fetcher = (async (url: unknown, init?: RequestInit) => {
      sent = { url: String(url), method: init?.method, body: JSON.parse(String(init?.body)), signal: init?.signal };
      return Response.json({ ok: true, ...good });
    }) as typeof fetch;
    const result = await fetchQuestions(sampleStory, signature, { fetcher });
    expect(result).toEqual({ ok: true, answer: good });
    expect(sent?.url).toBe("/api/try/questions");
    expect(sent?.method).toBe("POST");
    expect(sent?.signal).toBeInstanceOf(AbortSignal);
    expect(sent?.body).toEqual(questionsBody(sampleStory, signature));
    const body = sent?.body as { story: Record<string, unknown> };
    expect(body.story.signature).toBe(signature);
    expect(body.story.language).toBe("hi-IN");
    expect(body.story.cards).toHaveLength(5);
    expect(Object.keys((body.story.cards as Record<string, unknown>[])[0]).sort()).toEqual(["position", "text_english", "text_original"]);
  });

  it("turns wrong answers and slow or lost requests into clear problems", async () => {
    for (const body of [{ ok: true }, { ok: true, ...good, questions: good.questions.slice(0, 2) }, { ok: false, problem: "other" }]) {
      const fetcher = (async () => Response.json(body)) as typeof fetch;
      expect(await fetchQuestions(sampleStory, signature, { fetcher })).toEqual({ ok: false, problem: "bad" });
    }
    const full = (async () => Response.json({ ok: false, problem: "full" })) as typeof fetch;
    expect(await fetchQuestions(sampleStory, signature, { fetcher: full })).toEqual({ ok: false, problem: "full" });
    expect(questionSays.full).toContain("used up today's tries");

    const slow = (async (_url: unknown, init?: RequestInit) =>
      new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const error = new Error("slow");
          error.name = "TimeoutError";
          reject(error);
        });
      })) as typeof fetch;
    expect(await fetchQuestions(sampleStory, signature, { fetcher: slow, timeoutMs: 20 })).toEqual({ ok: false, problem: "busy" });

    const lost = (async () => {
      throw new TypeError("network");
    }) as typeof fetch;
    expect(await fetchQuestions(sampleStory, signature, { fetcher: lost })).toEqual({ ok: false, problem: "offline" });
  });

  it("asks once only: not before a signature, not while busy and never again once kept", () => {
    expect(shouldAskQuestions({ signature, busy: false })).toBe(true);
    expect(shouldAskQuestions({ signature: undefined, busy: false })).toBe(false);
    expect(shouldAskQuestions({ signature, busy: true })).toBe(false);
    expect(shouldAskQuestions({ signature, kept: good, busy: false })).toBe(false);
    expect(shouldAskQuestions({ signature, kept: good, busy: true })).toBe(false);
  });
});

function questionsText(list: { text: string; romanised: string; english: string }[]) {
  return list.map((question) => [question.text, question.romanised, question.english]);
}
