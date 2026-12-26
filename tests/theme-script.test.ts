import { createContext, runInNewContext } from "node:vm";

import { describe, expect, it } from "vitest";

import { HOME_THEME_COLOR, nextTheme, themeButtonScript, THEME_CHANGED, THEME_EVENT, THEME_KEY, themeLabel, themeScript } from "@/ui/theme";

type AttrElement = { attrs: Record<string, string>; setAttribute: (name: string, value: string) => void; getAttribute: (name: string) => string | null; title?: string };

function element(): AttrElement {
  const attrs: Record<string, string> = {};
  return {
    attrs,
    setAttribute(name, value) {
      attrs[name] = String(value);
    },
    getAttribute(name) {
      return attrs[name] ?? null;
    },
  };
}

/** A small pretend page for the inline scripts: just what they touch. */
function page({ scheme = "light", stored = null, path = "/", blocked = false, buttons = 0 }: { scheme?: string; stored?: string | null; path?: string; blocked?: boolean; buttons?: number } = {}) {
  const metas: AttrElement[] = [];
  const toggles = Array.from({ length: buttons }, () => element());
  const media: { matches: boolean; change: () => void } = { matches: scheme === "dark", change: () => {} };
  const mediaListeners: (() => void)[] = [];
  const windowListeners = new Map<string, ((event: { type: string; detail?: string }) => void)[]>();
  const saved = new Map<string, string>();
  if (stored !== null) saved.set(THEME_KEY, stored);
  const changed: string[] = [];

  const document = {
    documentElement: { dataset: {} as Record<string, string> },
    head: { appendChild: (meta: AttrElement) => metas.push(meta) },
    createElement: () => element(),
    querySelector: (selector: string) => (selector.includes("data-nh-home") ? (metas.find((meta) => meta.attrs["data-nh-home"] !== undefined && meta.attrs.name === "theme-color") ?? null) : null),
    querySelectorAll: (selector: string) => (selector === "[data-theme-toggle]" ? toggles : []),
  };
  const localStorage = {
    getItem(key: string) {
      if (blocked) throw new Error("blocked");
      return saved.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      if (blocked) throw new Error("blocked");
      saved.set(key, value);
    },
  };
  const window = {
    matchMedia: () => ({
      get matches() {
        return media.matches;
      },
      addEventListener: (_type: string, listener: () => void) => mediaListeners.push(listener),
    }),
    addEventListener(type: string, listener: (event: { type: string; detail?: string }) => void) {
      windowListeners.set(type, [...(windowListeners.get(type) ?? []), listener]);
    },
    dispatchEvent(event: { type: string; detail?: string }) {
      if (event.type === THEME_CHANGED && event.detail) changed.push(event.detail);
      for (const listener of windowListeners.get(event.type) ?? []) listener(event);
      return true;
    },
  };
  class CustomEvent {
    type: string;
    detail?: string;
    constructor(type: string, init?: { detail?: string }) {
      this.type = type;
      this.detail = init?.detail;
    }
  }
  const context = createContext({ window, document, localStorage, CustomEvent, location: { pathname: path } });
  runInNewContext(themeScript, context);

  media.change = () => {
    mediaListeners.forEach((listener) => listener());
  };

  return {
    context,
    document,
    metas,
    toggles,
    saved,
    changed,
    scheme(next: string) {
      media.matches = next === "dark";
      media.change();
    },
    choose(theme: string) {
      window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: theme }));
    },
    state() {
      return {
        theme: document.documentElement.dataset.theme,
        content: metas[0]?.attrs.content ?? null,
        count: metas.length,
      };
    },
  };
}

describe("theme script before paint", () => {
  it("starts from the phone's setting, paints the right bar and follows changes while nothing is stored", () => {
    const testPage = page({ scheme: "dark" });
    expect(testPage.state()).toEqual({ theme: "dark", content: HOME_THEME_COLOR.dark, count: 1 });
    testPage.scheme("light");
    expect(testPage.state()).toEqual({ theme: "light", content: HOME_THEME_COLOR.light, count: 1 });
    testPage.scheme("dark");
    expect(testPage.state()).toEqual({ theme: "dark", content: HOME_THEME_COLOR.dark, count: 1 });
    expect(testPage.changed).toEqual(["dark", "light", "dark"]);
  });

  it("uses a stored choice even when the phone says otherwise, and saves a new one", () => {
    const testPage = page({ scheme: "dark", stored: "light" });
    expect(testPage.state()).toEqual({ theme: "light", content: HOME_THEME_COLOR.light, count: 1 });
    testPage.choose("dark");
    expect(testPage.state()).toEqual({ theme: "dark", content: HOME_THEME_COLOR.dark, count: 1 });
    expect(testPage.saved.get(THEME_KEY)).toBe("dark");
    testPage.scheme("light");
    expect(testPage.state().theme).toBe("dark");
  });

  it("ignores a stored value that is not a theme and follows the phone", () => {
    const testPage = page({ scheme: "dark", stored: "sepia" });
    expect(testPage.state()).toEqual({ theme: "dark", content: HOME_THEME_COLOR.dark, count: 1 });
  });

  it("falls back to the phone when storage throws, and keeps a manual pick for this visit", () => {
    const testPage = page({ scheme: "dark", blocked: true });
    expect(testPage.state()).toEqual({ theme: "dark", content: HOME_THEME_COLOR.dark, count: 1 });
    testPage.scheme("light");
    expect(testPage.state()).toEqual({ theme: "light", content: HOME_THEME_COLOR.light, count: 1 });
    testPage.choose("light");
    expect(testPage.state()).toEqual({ theme: "light", content: HOME_THEME_COLOR.light, count: 1 });
    expect(testPage.saved.size).toBe(0);
    testPage.scheme("dark");
    expect(testPage.state().theme).toBe("light");
  });

  it("does not touch the browser bar on other screens, leaving their own colours alone", () => {
    const testPage = page({ scheme: "dark", path: "/demo/bedtime" });
    expect(testPage.state()).toEqual({ theme: "dark", content: null, count: 0 });
    testPage.choose("light");
    expect(testPage.state()).toEqual({ theme: "light", content: null, count: 0 });
  });

  it("writes the switch's words for the theme it will move to", () => {
    expect(homeHex("light")).toBe("#dab7fb");
    expect(homeHex("dark")).toBe("#221837");
    expect(nextTheme("dark")).toBe("light");
    expect(themeLabel("light")).toBe("Switch to dark mode");
    expect(themeLabel("dark")).toBe("Switch to light mode");
  });

  it("labels a button before React wakes", () => {
    for (const [scheme, label] of [
      ["light", "Switch to dark mode"],
      ["dark", "Switch to light mode"],
    ] as const) {
      const testPage = page({ scheme, buttons: 1 });
      runInNewContext(themeButtonScript, testPage.context);
      expect(testPage.document.documentElement.dataset.theme).toBe(scheme);
      expect(testPage.toggles[0].attrs["aria-label"]).toBe(label);
      expect(testPage.toggles[0].title).toBe(label);
    }
  });
});

function homeHex(theme: "light" | "dark") {
  return HOME_THEME_COLOR[theme];
}
