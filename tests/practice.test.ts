import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import SampleCallPage from "@/app/demo/call/page";
import MyCallPage from "@/app/demo/mine/call/page";
import { MyCall, practiceShown } from "@/features/sample/my-call";
import { PracticeCall, PracticeIntro, stopPracticeAgent, withoutSignedAddressLogs } from "@/features/sample/practice";
import {
  practiceApiKey,
  practiceBaseUrl,
  practiceConfig,
  practiceConnectedState,
  practiceEndOn,
  practiceHiddenMs,
  practiceHiddenTooLong,
  practiceIsOver,
  practiceLanguageName,
  practiceLeftMs,
  practiceLineLost,
  practiceMessages,
  practiceQuestionLines,
  practiceRateLimited,
  practiceSeconds,
  practiceSecondsLeft,
  practiceShouldHangUp,
  practiceStartFailed,
  practiceStartTimeoutMs,
  practiceVariables,
} from "@/features/sample/practice-plan";
import { AskQuestions } from "@/features/sample/questions";
import { sampleQuestions, sampleStory } from "@/features/sample/sample";
import { findLanguage, languages } from "@/lib/languages";

const sub = { text: "आगे क्या हुआ?", romanised: "Aage kya hua?", english: "What happened next?" };

describe("practice call setup", () => {
  it("offers only the 11 languages in our table that Voice Agents speaks", () => {
    const allowed = ["hi-IN", "bn-IN", "gu-IN", "kn-IN", "ml-IN", "mr-IN", "od-IN", "pa-IN", "ta-IN", "te-IN", "en-IN"];
    for (const code of allowed) expect(practiceLanguageName(code)).toBe(findLanguage(code).english);
    for (const { code } of languages) {
      if (!allowed.includes(code)) expect(practiceLanguageName(code)).toBeNull();
    }
    expect(practiceLanguageName("as-IN")).toBeNull();
    expect(practiceLanguageName("ur-IN")).toBeNull();
  });

  it("builds the config with our made-up ids, one random id, the variables and the numbered questions", () => {
    expect(practiceApiKey).toBe("");
    expect(practiceBaseUrl).toBe("/api/try/practice/");
    expect(practiceSeconds).toBe(120);
    const config = practiceConfig({ language: "hi-IN", title: "The thirsty crow", teller: "Nani", questions: sampleQuestions, userId: "call-1" });
    expect(config).toEqual({
      user_identifier_type: "custom",
      user_identifier: "call-1",
      org_id: "nearhome",
      workspace_id: "nearhome",
      app_id: "nearhome",
      interaction_type: "call",
      input_sample_rate: 16000,
      output_sample_rate: 16000,
      initial_language_name: "Hindi",
      agent_variables: {
        language_name: "Hindi",
        story_title: "The thirsty crow",
        teller: "Nani",
        questions: practiceQuestionLines(sampleQuestions),
      },
    });
    expect(practiceQuestionLines(sampleQuestions)).toBe(
      ["1. फिर क्या हुआ, नानी?", "2. क्या कौए को पानी मिला?", "3. आपने यह कहानी किससे सुनी थी?"].join("\n"),
    );
    expect(practiceVariables({ languageName: "Odia", title: "T", teller: "Dadi", questions: [sub] })).toEqual({
      language_name: "Odia",
      story_title: "T",
      teller: "Dadi",
      questions: "1. आगे क्या हुआ?",
    });
    expect(practiceConfig({ language: "as-IN", title: "T", teller: "Nani", questions: [sub], userId: "x" })).toBeNull();
    expect(practiceConfig({ language: "hi-IN", title: "T", teller: "Nani", questions: [sub], userId: "call-2" })?.user_identifier).not.toBe("call-1");
  });
});

describe("hanging up a practice call", () => {
  it("counts down from 2:00 and hangs up at 0:00", () => {
    const endsAt = 1_000_000 + practiceSeconds * 1000;
    expect(practiceSecondsLeft(endsAt, 1_000_000)).toBe(120);
    expect(practiceSecondsLeft(endsAt, endsAt - 1)).toBe(1);
    expect(practiceLeftMs(endsAt, endsAt - 500)).toBe(500);
    expect(practiceSecondsLeft(endsAt, endsAt)).toBe(0);
    expect(practiceIsOver(endsAt, endsAt - 1)).toBe(false);
    expect(practiceIsOver(endsAt, endsAt)).toBe(true);
    expect(practiceShouldHangUp({ endsAt, now: endsAt - 1 })).toBe(false);
    expect(practiceShouldHangUp({ endsAt, now: endsAt })).toBe(true);
  });

  it("hangs up when the page is left, or hidden for more than 20 seconds", () => {
    const endsAt = 200_000;
    expect(practiceHiddenTooLong(practiceHiddenMs)).toBe(false);
    expect(practiceHiddenTooLong(practiceHiddenMs + 1)).toBe(true);
    expect(practiceShouldHangUp({ endsAt, now: 100_000, hiddenForMs: practiceHiddenMs })).toBe(false);
    expect(practiceShouldHangUp({ endsAt, now: 100_000, hiddenForMs: practiceHiddenMs + 1 })).toBe(true);
    expect(practiceShouldHangUp({ endsAt, now: 100_000, left: true })).toBe(true);
  });

  it("silences only the SDK's signed address lines while the call starts, then restores console", async () => {
    const original = console.log;
    const seen: unknown[][] = [];
    const spy = (...args: unknown[]) => {
      seen.push(args);
    };
    console.log = spy as typeof console.log;
    try {
      expect(
        await withoutSignedAddressLogs(async () => {
          console.log("[SDK] Got signed URL:", "wss://call.sarvam.ai/ws?token=secret");
          console.log("[SDK] Final WebSocket URL:", "wss://call.sarvam.ai/ws?token=secret");
          console.log("[SDK] Fetching signed URL from:", "/api/try/practice/orgs/nearhome/workspaces/nearhome/apps/nearhome/url");
          console.log("other", 1);
          return "started";
        }),
      ).toBe("started");
      expect(console.log).toBe(spy);
      expect(seen).toEqual([
        ["[SDK] Fetching signed URL from:", "/api/try/practice/orgs/nearhome/workspaces/nearhome/apps/nearhome/url"],
        ["other", 1],
      ]);
      expect(JSON.stringify(seen)).not.toContain("secret");
      await expect(
        withoutSignedAddressLogs(async () => {
          console.log("[SDK] Got signed URL:", "wss://call.sarvam.ai/ws?token=secret");
          throw new Error("stop");
        }),
      ).rejects.toThrow("stop");
      expect(console.log).toBe(spy);
      expect(JSON.stringify(seen)).not.toContain("secret");
    } finally {
      console.log = original;
    }
  });
});

describe("stopping a practice agent", () => {
  it("stops it at once and once more 1.5 seconds later", async () => {
    vi.useFakeTimers();
    try {
      const stop = vi.fn(async () => {});
      stopPracticeAgent({ stop });
      expect(stop).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1_499);
      expect(stop).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(stop).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("swallows a rejected or thrown stop and still stops again later", async () => {
    vi.useFakeTimers();
    try {
      const stop = vi.fn<() => Promise<void>>();
      stop.mockImplementationOnce(() => Promise.reject(new Error("stop failed")));
      stop.mockImplementationOnce(() => {
        throw new Error("stop failed again");
      });
      stopPracticeAgent({ stop });
      expect(stop).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1_500);
      expect(stop).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("how a practice call can end", () => {
  it("counts as connected only when listening or speaking", () => {
    expect(practiceConnectedState("listening")).toBe(true);
    expect(practiceConnectedState("speaking")).toBe(true);
    for (const state of ["idle", "connecting", "connected", "error"]) expect(practiceConnectedState(state)).toBe(false);
    expect(practiceStartTimeoutMs).toBe(12_000);
  });

  it("knows the line failures and the rate limit", () => {
    expect(practiceLineLost("ws_error")).toBe(true);
    expect(practiceLineLost("ws_disconnected")).toBe(true);
    for (const name of ["ws_connecting", "ws_connected", "state_changed", "session_ended", "error"]) expect(practiceLineLost(name)).toBe(false);
    expect(practiceRateLimited({ name: "RateLimitError", statusCode: 429 })).toBe(true);
    expect(practiceRateLimited({ name: "Error", statusCode: 429 })).toBe(true);
    expect(practiceRateLimited(new Error("busy"))).toBe(false);
    expect(practiceRateLimited(null)).toBe(false);
  });

  it("tells our own full day and break apart from Sarvam's own limit", () => {
    // The SDK puts the body of a failed answer into its message.
    const failed = (body: string, name = "Error") => Object.assign(new Error(`Failed to get signed URL: ${body}`), { name });
    expect(practiceStartFailed(failed('{"ok":false,"problem":"full"}', "RateLimitError"))).toBe("rate_limited");
    expect(practiceStartFailed(failed('{"ok":false,"problem":"slow"}', "RateLimitError"))).toBe("slow");
    expect(practiceStartFailed(failed('{"ok":false,"problem":"busy"}'))).toBe("busy");
    expect(practiceStartFailed(failed("too many requests", "RateLimitError"))).toBe("busy");
    expect(practiceStartFailed(failed('{"ok":false,"problem":"closed"}'))).toBe("failed");
    expect(practiceStartFailed(null)).toBe("failed");
  });

  it("picks the start screen with the right message, the end screen or no screen", () => {
    for (const connected of [false, true]) {
      expect(practiceEndOn("mic_denied", connected)).toEqual({ stage: "intro", problem: practiceMessages.microphone });
      expect(practiceEndOn("rate_limited", connected)).toEqual({ stage: "intro", problem: practiceMessages.full });
      expect(practiceEndOn("slow", connected)).toEqual({ stage: "intro", problem: practiceMessages.slow });
      expect(practiceEndOn("busy", connected)).toEqual({ stage: "intro", problem: "Sarvam is very busy right now. Try again in a minute." });
      expect(practiceEndOn("timeout", connected)).toEqual({ stage: "intro", problem: practiceMessages.start });
      expect(practiceEndOn("failed", connected)).toEqual(connected ? { stage: "done" } : { stage: "intro", problem: practiceMessages.start });
      expect(practiceEndOn("service_end", connected)).toEqual(connected ? { stage: "done" } : { stage: "intro", problem: practiceMessages.start });
      for (const reason of ["hang_up", "time_up", "left"] as const) {
        expect(practiceEndOn(reason, connected)).toEqual(connected ? { stage: "done" } : { stage: "closed" });
      }
    }
    expect(practiceMessages.microphone).toBe("The microphone is off. Allow it for this page, then try again.");
    expect(practiceMessages.start).toBe("The practice call couldn't start. Check the internet, then try again.");
    expect(practiceMessages.full).toBe("Visitors have used up today's tries. Come back tomorrow, or make a real call between two phones.");
  });
});

describe("the practice button and server pages", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("shows the button only when enabled and the language is supported", () => {
    const props = { title: sampleStory.title, teller: "Nani", questions: sampleQuestions, ways: createElement("div", null, "ways") };
    expect(renderToStaticMarkup(createElement(PracticeCall, { ...props, enabled: true, language: "hi-IN" })).replaceAll("&#x27;", "'")).toContain("I'm alone");
    expect(renderToStaticMarkup(createElement(PracticeCall, { ...props, enabled: false, language: "hi-IN" }))).toBe("");
    expect(renderToStaticMarkup(createElement(PracticeCall, { ...props, enabled: true, language: "as-IN" }))).toBe("");
  });

  it("says who Asha is and where the voice goes, and starts only on a grown-up's tap", () => {
    const html = renderToStaticMarkup(createElement(PracticeIntro, { teller: "Paati", problem: null, onStart: () => undefined, onClose: () => undefined })).replaceAll("&#x27;", "'");
    expect(html).toMatch(/<h1[^>]*>Practise with Asha, a computer helper<\/h1>/);
    expect(html).toContain("Asha isn't Paati.");
    expect(html).toContain("Your voice goes to Sarvam, which may keep a recording.");
    expect(html).toContain("For a grown-up, or a child with a grown-up.");
    expect(html).toContain(">I'm a grown-up. Start</button>");
    expect(html).not.toContain(">Start</button>");
  });

  it("offers the real call first when the practice is over, then the drawing", () => {
    for (const name of ["KEY", "ORG", "WORKSPACE", "APP"]) vi.stubEnv(`SARVAM_AGENTS_${name}`, "set");
    const ways = renderToStaticMarkup(find(SampleCallPage(), PracticeCall)?.props.ways as ReactElement);
    expect(ways).toMatch(/href="\/demo\/ring"[^>]*>Call on a second phone<[\s\S]*href="\/demo\/draw"[^>]*>Draw the ending</);
    expect(ways.match(/btn-grape/g)).toHaveLength(1);
    expect(ways.indexOf("btn-grape")).toBeLessThan(ways.indexOf("Call on a second phone"));
  });

  it("shows practice only with the setting, a spoken language and the story's questions", () => {
    expect(practiceShown(true, "hi-IN", [])).toBe(false);
    expect(practiceShown(true, "hi-IN", sampleQuestions)).toBe(true);
    expect(practiceShown(false, "hi-IN", sampleQuestions)).toBe(false);
    expect(practiceShown(true, "as-IN", sampleQuestions)).toBe(false);
  });

  it("passes only plain booleans from the server, never a setting's value", () => {
    const secret = "very-secret-setting-value-123";
    vi.stubEnv("SARVAM_AGENTS_KEY", secret);
    vi.stubEnv("SARVAM_AGENTS_ORG", secret + "-org");
    vi.stubEnv("SARVAM_AGENTS_WORKSPACE", secret + "-work");
    vi.stubEnv("SARVAM_AGENTS_APP", secret + "-app");
    vi.stubEnv("SARVAM_PLANNER_AGENT", secret + "-planner");

    const mine = MyCallPage() as ReactElement<{ practice: boolean; questionsEnabled: boolean }>;
    expect(mine.type).toBe(MyCall);
    expect(mine.props).toEqual({ practice: true, questionsEnabled: true });
    expect(mentions(mine.props, secret)).toBe(false);

    for (const name of ["SARVAM_AGENTS_KEY", "SARVAM_AGENTS_ORG", "SARVAM_AGENTS_WORKSPACE", "SARVAM_AGENTS_APP"]) {
      vi.stubEnv(name, "");
      expect((MyCallPage() as ReactElement<{ practice: boolean }>).props.practice).toBe(false);
      vi.stubEnv(name, secret);
    }
    vi.stubEnv("SARVAM_PLANNER_AGENT", "");
    expect((MyCallPage() as ReactElement<{ questionsEnabled: boolean }>).props.questionsEnabled).toBe(false);

    vi.stubEnv("SARVAM_PLANNER_AGENT", secret + "-planner");
    const page = SampleCallPage();
    const practice = find(page, PracticeCall);
    expect(practice?.props.enabled).toBe(true);
    expect(mentions(practice?.props, secret)).toBe(false);
    const questions = find(page, AskQuestions);
    expect(questions?.props).toMatchObject({ teller: "Nani", language: "hi-IN", questions: sampleQuestions });
    expect(mentions(page, secret)).toBe(false);

    vi.stubEnv("SARVAM_AGENTS_APP", "");
    expect(find(SampleCallPage(), PracticeCall)).toBeNull();
  });
});

function find(node: unknown, type: unknown): { props: Record<string, unknown> } | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = find(child, type);
      if (found) return found;
    }
    return null;
  }
  if (!node || typeof node !== "object") return null;
  const element = node as { type?: unknown; props?: Record<string, unknown> };
  if (element.type === type) return { props: element.props ?? {} };
  // The call step hands its parts to a room of its own: the practice, the help and the face.
  for (const part of ["children", "practice", "help", "face"]) {
    const found = find(element.props?.[part], type);
    if (found) return found;
  }
  return null;
}

function mentions(value: unknown, text: string, seen = new WeakSet<object>()): boolean {
  if (typeof value === "string") return value.includes(text);
  if (!value || typeof value !== "object") return false;
  if (seen.has(value)) return false;
  seen.add(value);
  return Object.values(value).some((child) => mentions(child, text, seen));
}
