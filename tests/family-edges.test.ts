import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react", async (original) => ({ ...(await original<object>()), ...(await import("./hooks")).hooks }));
vi.mock("next/navigation", async (original) => ({ ...(await original<object>()), useRouter: () => ({ refresh: () => undefined }) }));
const { lost } = vi.hoisted(() => ({ lost: vi.fn(async (): Promise<never> => { throw new TypeError("Failed to fetch"); }) }));
vi.mock("@/features/story/actions", () => ({ letIn: lost, renameStory: lost, retryStory: lost, setStopPoint: lost, skipCards: lost, takeOut: lost, removeStory: lost }));
vi.mock("@/features/family/actions", () => ({ makeLink: lost, createFamily: lost }));

import { redirect } from "next/navigation";

import { startFamily } from "@/features/family/family-form";
import { LinkButton } from "@/features/family/link-button";
import { RemoveButton } from "@/features/story/remove-button";
import { Review } from "@/features/story/review";

import { broke, find, run } from "./hooks";

const soon = () => new Promise((resolve) => setTimeout(resolve, 5));
const text = (tree: unknown): string => (Array.isArray(tree) ? tree.map(text).join(" ") : typeof tree === "string" ? tree : text((tree as { props?: { children?: unknown } })?.props?.children ?? ""));
const checkInternet = /Check (the|your) internet, then try again/;

beforeEach(() => {
  broke.length = 0;
  lost.mockClear();
  vi.stubGlobal("window", { confirm: () => true, location: { origin: "https://x.test" } });
});

describe("when the internet goes away, a page of the family stays and says so", () => {
  it("while a parent changes a story", async () => {
    const story = { id: "s", family_id: "f", status: "ready" as const, error_code: null, approved_at: null, title: "T", language: "hi-IN", duration_seconds: 60, stop_at_seconds: 20 };
    const page = run(() => Review({ story, cards: [], words: [], transcript: null, url: "u", childName: "Meera", tellerName: "Nani", check: { is: "impossible" } }));
    (find(page.now(), "onPick")?.onPick as (at: number) => void)(10);
    await soon();
    expect(broke).toEqual([]);
    expect(text(page.now())).toMatch(checkInternet);
  });

  it("while a story is removed", async () => {
    const page = run(() => RemoveButton({ storyId: "s", label: "Remove", sure: "Sure?" }));
    (find(page.now(), "onClick")?.onClick as () => void)();
    await soon();
    expect(broke).toEqual([]);
    expect(text(page.now())).toMatch(checkInternet);
  });

  it("while a link is made", async () => {
    const page = run(() => LinkButton({ memberId: "m", message: "Hi", label: "Make a link" }));
    (find(page.now(), "onClick")?.onClick as () => void)();
    await soon();
    expect(broke).toEqual([]);
    expect(text(page.now())).toMatch(checkInternet);
  });

  it("while a family is set up, so that no name has to be typed again", async () => {
    expect(await startFamily(async () => null, lost, "", new FormData())).toMatch(checkInternet);
  });
});

it("still goes to the next page when that is what the server answers", async () => {
  const goes = async () => redirect("/home");
  await expect(startFamily(async () => null, goes, "", new FormData())).rejects.toThrow("NEXT_REDIRECT");
  lost.mockImplementationOnce(goes as never);
  const page = run(() => RemoveButton({ storyId: "s", label: "Remove", sure: "Sure?", goTo: "/home" }));
  (find(page.now(), "onClick")?.onClick as () => void)();
  await soon();
  expect(String(broke[0])).toContain("NEXT_REDIRECT");
});

it("says so when a link can't be copied", async () => {
  lost.mockResolvedValueOnce({ path: "/j/x" } as never);
  vi.stubGlobal("navigator", { clipboard: { writeText: async () => Promise.reject(new Error("not allowed")) } });
  const page = run(() => LinkButton({ memberId: "m", message: "Hi", label: "Make a link" }));
  (find(page.now(), "onClick")?.onClick as () => void)();
  await soon();
  await expect((find(page.now(), "onClick")?.onClick as () => Promise<void>)()).resolves.toBeUndefined();
  expect(text(page.now())).toContain("Send it on WhatsApp");
});
