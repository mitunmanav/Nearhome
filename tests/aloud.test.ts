import { describe, expect, it } from "vitest";

import { soundPath } from "@/features/aloud/address";
import { yesFor } from "@/features/aloud/consent";
import { mostSpoken, tellDrawing, tidy, type AloudStore } from "@/features/aloud/describe";
import { sarvamClient } from "@/lib/sarvam/client";
import { LimitReached } from "@/lib/usage";

const picture = { base64: "cGljdHVyZQ==", type: "image/webp" as const };

function setUp(change: Partial<AloudStore> = {}, status: Record<string, number> = {}) {
  const kept: { words: { text: string; language: string } | null; voice: string | null } = { words: null, voice: null };
  const log: string[] = [];
  const store: AloudStore = {
    words: async () => kept.words,
    voice: async () => (kept.voice ? "https://files.test/voice.mp3" : null),
    reserve: async () => void log.push("reserve"),
    allowed: async () => true,
    picture: async () => picture,
    saveWords: async (text, language) => (kept.words = { text, language }),
    saveVoice: async (mp3) => void (kept.voice = mp3),
    ...change,
  };
  const sent: { path: string; body: Record<string, unknown> }[] = [];
  const sarvam = sarvamClient("k", (async (url: string, init: RequestInit) => {
    const path = url.replace("https://api.sarvam.ai", "");
    const body = JSON.parse(String(init.body));
    sent.push({ path, body });
    log.push(path);
    if (status[path]) return new Response("{}", { status: status[path] });
    if (path === "/v2/chat/completions") return Response.json({ choices: [{ message: { content: "A **red** bird sits on a tree." } }] });
    if (path === "/translate") return Response.json({ translated_text: `HI(${body.input})` });
    return Response.json({ audios: ["bXAz"] });
  }) as unknown as typeof fetch);
  return { store, kept, log, sent, sarvam };
}

describe("a drawing read aloud", () => {
  it("asks the database, looks, translates and speaks, in this order", async () => {
    const { store, sarvam, log } = setUp();
    expect(await tellDrawing(store, sarvam, "hi-IN")).toEqual({ text: "HI(A red bird sits on a tree.)", language: "hi-IN", url: "https://files.test/voice.mp3" });
    expect(log.slice(0, 3)).toEqual(["reserve", "/v2/chat/completions", "/translate"]);
    expect(log).toHaveLength(4);
  });

  it("sends the picture inside the request, and nothing else about the family", async () => {
    const { store, sarvam, sent } = setUp();
    await tellDrawing(store, sarvam, "hi-IN");
    const messages = sent[0].body.messages as { role: string; content: unknown }[];
    expect(messages[1].content).toEqual([
      { type: "text", text: "What can be seen in this drawing?" },
      { type: "image_url", image_url: { url: `data:image/webp;base64,${picture.base64}` } },
    ]);
  });

  it("is made once", async () => {
    const { store, sarvam, sent } = setUp();
    await tellDrawing(store, sarvam, "hi-IN");
    const calls = sent.length;
    await tellDrawing(store, sarvam, "hi-IN");
    expect(sent).toHaveLength(calls);
  });

  it("sends nothing without a yes or without room in the day", async () => {
    for (const code of ["no_consent", "limit_family", "limit_app"] as const) {
      const { store, sarvam, sent } = setUp({ reserve: async () => { throw new LimitReached(code); } });
      await expect(tellDrawing(store, sarvam, "hi-IN")).rejects.toMatchObject({ code });
      expect(sent).toEqual([]);
    }
  });

  it("stops and keeps nothing when the yes is taken back halfway", async () => {
    const answers = [true, false];
    const { store, kept, sarvam, sent } = setUp({ allowed: async () => answers.shift() ?? false });
    await expect(tellDrawing(store, sarvam, "hi-IN")).rejects.toMatchObject({ code: "no_consent" });
    expect(sent).toHaveLength(1);
    expect(kept.words).toBeNull();
  });

  it("says nothing after the yes is taken back, also not what was made before", async () => {
    const reads: string[] = [];
    const { store, sarvam, sent, log } = setUp({
      allowed: async () => false,
      words: async () => (reads.push("words"), { text: "एक चिड़िया।", language: "hi-IN" }),
      voice: async () => (reads.push("voice"), "https://files.test/voice.mp3"),
    });
    await expect(tellDrawing(store, sarvam, "hi-IN")).rejects.toMatchObject({ code: "no_consent" });
    expect([...reads, ...sent, ...log]).toEqual([]);
  });

  it("shows text alone in a language that Bulbul doesn't speak", async () => {
    const { store, sarvam, sent } = setUp();
    expect(await tellDrawing(store, sarvam, "ur-IN")).toMatchObject({ language: "ur-IN", url: null });
    expect(sent.map((call) => call.path)).toEqual(["/v2/chat/completions", "/translate"]);
  });

  it("shows the words when only the voice fails, and tries the voice alone next time", async () => {
    const first = setUp({}, { "/text-to-speech": 400 });
    expect(await tellDrawing(first.store, first.sarvam, "hi-IN")).toMatchObject({ url: null });
    const second = setUp({ words: async () => first.kept.words });
    expect((await tellDrawing(second.store, second.sarvam, "hi-IN")).url).toBeTruthy();
    expect(second.sent).toHaveLength(1);
  });

  it("cuts long text after a whole sentence, and never goes over", () => {
    expect(tidy("One bird. Two birds. Three birds", 24)).toBe("One bird. Two birds.");
    expect(tidy("एक चिड़िया है। दो पेड़ हैं", 18)).toBe("एक चिड़िया है।");
    expect(tidy("word ".repeat(400), mostSpoken).length).toBeLessThanOrEqual(mostSpoken);
  });
});

describe("whose yes counts", () => {
  const people = [
    { id: "p", role: "parent" as const },
    { id: "a", role: "child" as const },
    { id: "b", role: "child" as const },
  ];

  it("takes the child who saved it, or else every child", () => {
    expect(yesFor("a", people, ["a"])).toBe(true);
    expect(yesFor("b", people, ["a"])).toBe(false);
    expect(yesFor("p", people, ["a"])).toBe(false);
    expect(yesFor(null, people, ["a", "b"])).toBe(true);
    expect(yesFor(null, [people[0]], [])).toBe(false);
  });

  it("keeps the sound beside the picture", () => {
    expect(soundPath("f/stories/s/drawing-1.webp")).toBe("f/stories/s/drawing-1.mp3");
    expect(soundPath("f/stories/s/drawing-1.jpg")).toBe("f/stories/s/drawing-1.mp3");
  });
});
