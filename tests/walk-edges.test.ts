import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react", async (original) => ({ ...(await original<object>()), ...(await import("./hooks")).hooks }));
const { started } = vi.hoisted(() => ({ started: vi.fn() }));
vi.mock("@sarvam/voice-agents-sdk/browser", () => ({
  BrowserAudioInterface: class {},
  ConversationAgent: class {
    start = started;
    stop = async () => undefined;
  },
}));

import { useVisitorEnglish } from "@/features/sample/english-voice";
import { useRecorder } from "@/features/record/use-recorder";
import { PracticeCall } from "@/features/sample/practice";
import { useVisitorQuestions } from "@/features/sample/questions";
import { whyNot } from "@/features/sample/try-limits";

import { find, run } from "./hooks";

const { keepEnglish } = vi.hoisted(() => ({ keepEnglish: vi.fn(async () => undefined) }));
vi.mock("@/features/sample/my-story", () => ({ keepEnglish }));

const soon = () => new Promise((resolve) => setTimeout(resolve, 5));

/** A phone whose microphone can be allowed later. */
function phone() {
  const track = { stop: vi.fn(), onended: null, enabled: true };
  const stream = { getTracks: () => [track], getAudioTracks: () => [track] };
  let allow = () => undefined as void;
  const asked = new Promise<typeof stream>((resolve) => (allow = () => resolve(stream)));
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: () => asked } });
  vi.stubGlobal("document", { hidden: false, body: { style: {} }, documentElement: { style: {} }, addEventListener: () => undefined, removeEventListener: () => undefined });
  vi.stubGlobal("window", { addEventListener: () => undefined, removeEventListener: () => undefined });
  return { track, allow };
}
class Recorder {
  static isTypeSupported = () => true;
  static made: Recorder[] = [];
  state = "inactive";
  mimeType = "audio/webm";
  onstop: (() => void) | null = null;
  constructor() {
    Recorder.made.push(this);
  }
  start() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    this.onstop?.();
  }
}
class Sound {
  createAnalyser = () => ({});
  createMediaStreamSource = () => ({ connect: () => undefined });
  close = async () => undefined;
}

beforeEach(() => {
  Recorder.made = [];
  started.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal("MediaRecorder", Recorder);
  vi.stubGlobal("AudioContext", Sound);
});
afterEach(() => vi.unstubAllGlobals());

describe("the microphone", () => {
  const recorder = () => run(() => useRecorder({ onSave: () => undefined, onDone: () => undefined }));

  it("records after the phone said yes", async () => {
    const { allow, track } = phone();
    const page = recorder();
    void page.now().start();
    expect(page.now().state).toBe("asking");
    allow();
    await soon();
    expect(page.now().state).toBe("recording");
    page.leave();
    expect(track.stop).toHaveBeenCalled();
  });

  it.each(["MediaRecorder", "AudioContext"])("is given back, and the page says so, in a browser without %s", async (missing) => {
    const { allow, track } = phone();
    vi.stubGlobal(missing, undefined);
    const page = recorder();
    const start = page.now().start();
    allow();
    await expect(start).resolves.toBeUndefined();
    expect(page.now().state).toBe("blocked");
    expect(track.stop).toHaveBeenCalled();
    page.leave();
  });

  it("stays off when the page was left before the phone said yes", async () => {
    const { allow, track } = phone();
    const page = recorder();
    void page.now().start();
    page.leave();
    allow();
    await soon();
    expect(track.stop).toHaveBeenCalled();
    expect(Recorder.made).toHaveLength(0);
  });
});

describe("the practice call", () => {
  const questions = [1, 2, 3].map((n) => ({ text: `q${n}`, romanised: `q${n}`, english: `q${n}` }));
  const call = () => run(() => PracticeCall({ enabled: true, language: "hi-IN", title: "T", teller: "Nani", questions, ways: null }));
  const openIt = async () => {
    const page = call();
    (find(page.now(), "disabled")?.onClick as () => void)();
    await soon();
    return page;
  };

  it("starts after a tap and the phone's yes", async () => {
    const { allow } = phone();
    const page = await openIt();
    (find(page.now(), "onStart")?.onStart as () => void)();
    allow();
    await soon();
    expect(started).toHaveBeenCalledTimes(1);
    page.leave();
  });

  it("doesn't start after Not now, even if the phone says yes later", async () => {
    const { allow } = phone();
    const page = await openIt();
    (find(page.now(), "onStart")?.onStart as () => void)();
    (find(page.now(), "onClose")?.onClose as () => void)();
    allow();
    await soon();
    expect(started).not.toHaveBeenCalled();
    expect(find(page.now(), "onStart")).toBeUndefined();
    page.leave();
  });
});

describe("questions that are paid for", () => {
  it("stay with the story when the page was left while they came", async () => {
    const answer = { opening: "Hi", questions: [] } as never;
    let come = () => undefined as void;
    const coming = new Promise<{ ok: true; answer: never }>((resolve) => (come = () => resolve({ ok: true, answer })));
    const save = vi.fn(async () => undefined);
    const story = {} as never;
    const page = run(() => useVisitorQuestions({ story, signature: "s", save, ask: () => coming }));
    void page.now().request();
    page.leave();
    come();
    await soon();
    expect(save).toHaveBeenCalledWith(answer);
  });
});

describe("an English voice that is paid for", () => {
  it("stays with the story when the page was left while it was made", async () => {
    const sounds = [{ position: 1, mp3: "aGk=" }];
    let come = () => undefined as void;
    vi.stubGlobal("fetch", () => new Promise((resolve) => (come = () => resolve(Response.json({ ok: true, sounds })))));
    vi.stubGlobal("OfflineAudioContext", class {
      decodeAudioData = async () => ({ numberOfChannels: 1, sampleRate: 24_000, getChannelData: () => new Float32Array(24_000) });
    });
    const story = { language: "hi-IN", title: "T", teller: "Nani", stopAt: 5, words: [], cards: [{ position: 1, text_original: "एक", text_english: "One", start_seconds: 0, end_seconds: 1 }] };
    const page = run(() => useVisitorEnglish({ key: "k", story, sound: new Blob(["x"]), signature: "s" }));
    page.now().english?.cards[1]?.tap();
    (page.now().dialog?.props as { onAgree: (yes: boolean) => void }).onAgree(true);
    (page.now().dialog?.props as { onMake: () => void }).onMake();
    await soon();
    page.leave();
    come();
    await soon();
    expect(keepEnglish).toHaveBeenCalledWith("k", sounds);
  });
});

describe("why something didn't arrive", () => {
  it("names the internet only when nothing got through", () => {
    expect(whyNot(new TypeError("Failed to fetch"))).toBe("offline");
    expect(whyNot(new DOMException("late", "TimeoutError"))).toBe("busy");
    // A page of the host instead of an answer.
    expect(whyNot(new SyntaxError("Unexpected token <"))).toBe("busy");
  });
});
