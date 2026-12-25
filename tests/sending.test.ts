import { describe, expect, it, vi } from "vitest";

import { voicePath } from "@/features/ask/send-voice";
import { oneAtATime, whenBack } from "@/lib/send-again";
import { sendFile, type Files } from "@/lib/send-file";

const file = new Blob(["12345"]);
const bucket = (error: Error | null, there?: number): Files & { info: ReturnType<typeof vi.fn> } => ({
  upload: async () => ({ error }),
  info: vi.fn(async () => ({ data: there === undefined ? null : { size: there } })),
});

describe("sending a file", () => {
  it("is done when the answer says so, without asking again", async () => {
    const files = bucket(null);
    await sendFile(files, "a/b", file, "audio/webm");
    expect(files.info).not.toHaveBeenCalled();
  });

  it.each(["The resource already exists", "new row violates row-level security policy", "Failed to fetch"])("is done after '%s' if the whole file is there", async (words) => {
    await expect(sendFile(bucket(new Error(words), 5), "a/b", file, "audio/webm")).resolves.toBeUndefined();
  });

  it.each([
    ["nothing is there", undefined],
    ["half of it is there", 3],
  ])("isn't done if %s, whatever the error says", async (_, size) => {
    await expect(sendFile(bucket(new Error("The resource already exists"), size), "a/b", file, "audio/webm")).rejects.toThrow("already exists");
  });
});

function screen(visible: boolean, onLine: boolean) {
  const page = Object.assign(new EventTarget(), { visibilityState: (visible ? "visible" : "hidden") as DocumentVisibilityState });
  const phone = Object.assign(new EventTarget(), { navigator: { onLine } });
  const go = vi.fn();
  const leave = whenBack(go, page as unknown as Document, phone as unknown as Window);
  return { page, phone, go, leave };
}

describe("sending again by itself", () => {
  it("goes when the page opens, when the internet is back, and when the page is shown again", () => {
    const { page, phone, go } = screen(true, true);
    expect(go).toHaveBeenCalledTimes(1);
    phone.dispatchEvent(new Event("online"));
    page.dispatchEvent(new Event("visibilitychange"));
    expect(go).toHaveBeenCalledTimes(3);
  });

  it("waits without internet, on a hidden page, and once it isn't wanted any more", () => {
    const off = screen(true, false);
    const hidden = screen(false, true);
    hidden.page.dispatchEvent(new Event("visibilitychange"));
    expect(off.go).not.toHaveBeenCalled();
    expect(hidden.go).not.toHaveBeenCalled();
    off.leave();
    off.phone.navigator.onLine = true;
    off.phone.dispatchEvent(new Event("online"));
    expect(off.go).not.toHaveBeenCalled();
  });

  it("never sends the same thing twice at once, and can go again after a failure", async () => {
    let finish = () => {};
    const slow = oneAtATime("a", () => new Promise<void>((done) => (finish = done)), undefined);
    const second = vi.fn(async () => {});
    expect(await oneAtATime("a", second, undefined)).toBe(false);
    expect(second).not.toHaveBeenCalled();
    finish();
    expect(await slow).toBe(true);
    await expect(oneAtATime("a", async () => Promise.reject(new Error("no signal")), undefined)).rejects.toThrow("no signal");
    expect(await oneAtATime("a", second, undefined)).toBe(true);
  });

  it("leaves it to another tab that is sending", async () => {
    const work = vi.fn(async () => {});
    const taken = { request: (_name: string, _options: object, run: (lock: null) => unknown) => run(null) } as unknown as LockManager;
    expect(await oneAtATime("b", work, taken)).toBe(false);
    expect(work).not.toHaveBeenCalled();
  });
});

describe("the recording of a question", () => {
  it("lives in the one place that the database accepts", () => {
    const place = { familyId: "f", storyId: "s", askerId: "m" };
    expect(voicePath(place, "q", "audio/webm;codecs=opus")).toBe("f/stories/s/question-q.webm");
    expect(voicePath(place, "q", "audio/mp4")).toBe("f/stories/s/question-q.m4a");
    expect(voicePath(place, "q", "audio/ogg")).toBe("f/stories/s/question-q.ogg");
    expect(voicePath(place, "q", "video/unknown")).toBeNull();
  });
});
