import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import Start from "@/app/start/page";
import { enterAsGuest } from "@/features/family/guest";
import { entryProblem, startFamily } from "@/features/family/family-form";

const { getSession, signInAnonymously, current, family, redirect } = vi.hoisted(() => ({
  getSession: vi.fn(),
  signInAnonymously: vi.fn(),
  current: { now: null as { id: string; isGuest: boolean } | null },
  family: { now: null as object | null },
  redirect: vi.fn((to: string) => {
    throw new Error(`redirect ${to}`);
  }),
}));

vi.mock("@/lib/supabase/client", () => ({ browserClient: () => ({ auth: { getSession, signInAnonymously } }) }));
vi.mock("@/lib/supabase/server", () => ({ currentUser: async () => current.now }));
vi.mock("@/features/family/queries", () => ({ myFamily: async () => family.now }));
vi.mock("@/lib/env", () => ({ supabaseIsSet: true }));
vi.mock("next/navigation", () => ({ redirect, useRouter: () => ({ replace: vi.fn() }) }));

const renderStart = async (query: Record<string, string> = {}) =>
  renderToStaticMarkup(await Start({ params: Promise.resolve({}), searchParams: Promise.resolve(query) }));

const names = [
  "Who is in your family?",
  "No email and no password. First names are enough.",
  "This is for a parent or guardian.",
  "Make our family",
  "Open the sample family",
];

describe("starting a family", () => {
  beforeEach(() => {
    getSession.mockReset();
    signInAnonymously.mockReset();
    redirect.mockClear();
    current.now = null;
    family.now = null;
  });

  it.each([
    ["visitor", null],
    ["guest without a family", { id: "g", isGuest: true }],
    ["parent without a family", { id: "p", isGuest: false }],
  ] as const)("shows the names to a %s", async (_label, user) => {
    current.now = user;
    const html = await renderStart();
    for (const text of names) expect(html).toContain(text);
    expect(html).not.toContain("Welcome back");
  });

  it("shows sign-in only with ?have=account", async () => {
    const html = await renderStart({ have: "account" });
    expect(html).toContain("Welcome back");
    expect(html).toContain("Sign in");
    expect(html).toContain("Start a new family");
    expect(html).not.toContain("Who is in your family?");
  });

  it("sends someone who has a family to /open", async () => {
    current.now = { id: "p", isGuest: true };
    family.now = { id: "fam" };
    await expect(renderStart()).rejects.toThrow("redirect /open");
    expect(redirect).toHaveBeenCalledWith("/open");
  });
});

describe("entering as a guest", () => {
  beforeEach(() => {
    getSession.mockReset();
    signInAnonymously.mockReset();
  });

  it("does nothing when there is a session already", async () => {
    getSession.mockResolvedValue({ data: { session: { access_token: "x" } } });
    await expect(enterAsGuest()).resolves.toBeNull();
    expect(signInAnonymously).not.toHaveBeenCalled();
  });

  it("signs in when there is no session", async () => {
    getSession.mockResolvedValue({ data: { session: null } });
    signInAnonymously.mockResolvedValue({ data: { user: { id: "g" }, session: {} }, error: null });
    await expect(enterAsGuest()).resolves.toBeNull();
    expect(signInAnonymously).toHaveBeenCalledTimes(1);
  });

  it("returns a refusal code, and a network code when offline", async () => {
    getSession.mockResolvedValue({ data: { session: null } });
    signInAnonymously.mockResolvedValue({ data: { user: null, session: null }, error: { code: "over_request_rate_limit" } });
    await expect(enterAsGuest()).resolves.toBe("over_request_rate_limit");
    signInAnonymously.mockResolvedValue({ data: { user: null, session: null }, error: { code: "anonymous_provider_disabled" } });
    await expect(enterAsGuest()).resolves.toBe("anonymous_provider_disabled");
    signInAnonymously.mockRejectedValue(new TypeError("offline"));
    await expect(enterAsGuest()).resolves.toBe("network");
  });
});

describe("making a family", () => {
  it("enters first, then saves", async () => {
    const log: string[] = [];
    await expect(
      startFamily(
        async () => {
          log.push("enter");
          return null;
        },
        async () => {
          log.push("save");
          return "";
        },
        "",
        new FormData(),
      ),
    ).resolves.toBe("");
    expect(log).toEqual(["enter", "save"]);
  });

  it("keeps the form and shows a plain problem when entry fails", async () => {
    const save = vi.fn(async () => "");
    const form = new FormData();
    form.set("parent", "Anu");
    await expect(startFamily(async () => "over_request_rate_limit", save, "", form)).resolves.toBe(
      "Too many families were started from here. Wait a little, then try again.",
    );
    await expect(startFamily(async () => "network", save, "", form)).resolves.toBe("It didn't work. Check the internet, then try again.");
    expect(save).not.toHaveBeenCalled();
    expect(entryProblem("over_request_rate_limit")).toBe("Too many families were started from here. Wait a little, then try again.");
  });

  it("links to ?have=account only from the old-account pages", () => {
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? walk(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
      });
    const found = walk(resolve(process.cwd(), "src"))
      .filter((file) => readFileSync(file, "utf8").includes("have=account"))
      .map((file) => relative(process.cwd(), file).replaceAll("\\", "/"))
      .sort();
    expect(found).toEqual(["src/app/start/forgot/page.tsx", "src/features/family/confirm.tsx"]);
  });
});
