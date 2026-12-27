import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import Welcome from "@/app/page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => undefined }), usePathname: () => "/" }));

/**
 * The front page's links fetch their pages ahead. What a page itself asks for early (`preload`) or
 * draws at once then loads on the front page too, though nobody has opened that page. A screen that
 * runs in the browser ("use client") only does so once it really shows.
 */
const root = process.cwd();
const read = (file: string) => readFileSync(file, "utf8");
const name = (file: string) => relative(root, file).replaceAll("\\", "/");

function find(from: string, address: string) {
  if (!/^[.@]/.test(address) || /^@(?!\/)/.test(address)) return null;
  const at = address.startsWith("@/") ? resolve(root, "src", address.slice(2)) : resolve(dirname(from), address);
  return ["", ".tsx", ".ts", "/index.ts"].map((end) => at + end).find((file) => existsSync(file) && statSync(file).isFile()) ?? null;
}

/** What a file loads with it. Types load nothing, and `import()` comes later. */
const imports = (code: string) =>
  [...code.matchAll(/^(?:import|export)\s+(?!type\b)(?:([^;"']*?)\s+from\s+)?["']([^"']+)["']/gm)]
    .filter(([, names]) => !names || !/^\{[^}]*\}$/.test(names) || names.slice(1, -1).split(",").some((one) => one.trim() && !one.trim().startsWith("type ")))
    .map(([, , address]) => address);

/** All files and packages behind a page. `stop` says where not to look further. */
function behind(start: string[], stop: (code: string) => boolean) {
  const files = new Map<string, string>();
  const packages = new Set<string>();
  const todo = [...start];
  for (let file = todo.pop(); file; file = todo.pop()) {
    if (files.has(file) || !/\.tsx?$/.test(file)) continue;
    const code = read(file);
    // Runs on the server only, whoever asks for it.
    if (/^["']use server["']/.test(code)) continue;
    if (stop(code)) continue;
    files.set(file, code);
    for (const address of imports(code)) {
      const next = find(file, address);
      if (next) todo.push(next);
      else if (!address.startsWith(".") && !address.startsWith("@/")) packages.add(address);
    }
  }
  return { files, packages };
}

function pageOf(path: string) {
  const parts = path.split("/").filter(Boolean);
  let at = resolve(root, "src/app");
  const start = [resolve(at, "layout.tsx")];
  for (const part of parts) {
    at = existsSync(resolve(at, part)) ? resolve(at, part) : resolve(at, "[id]");
    if (existsSync(resolve(at, "layout.tsx"))) start.push(resolve(at, "layout.tsx"));
  }
  return [...start, resolve(at, "page.tsx")];
}

const linked = [...new Set([...renderToStaticMarkup(createElement(Welcome)).matchAll(/<a [^>]*href="(\/[^"#?]*)"/g)].map((match) => match[1]))].filter((path) => path !== "/");
const inBrowser = (code: string) => /^["']use client["']/.test(code);
/** More than this is large for something nobody has asked for yet. */
const most = 20_000;

/** The files under public that these pages ask for by themselves. */
function asked(files: Map<string, string>) {
  return [...files].flatMap(([file, code]) => {
    const calls = [...code.matchAll(/\b(?:preload|preinit|prefetch)\(\s*([^,)]+)/g)].map((match) => match[1]);
    const tags = [...code.matchAll(/<link\b[^>]*rel="(?:preload|prefetch)"[^>]*>|<img\b(?![^>]*loading="lazy")[^>]*>/g)].map((match) => /(?:href|src)=\{?"?([^"}\s>]+)/.exec(match[0])?.[1] ?? "?");
    return [...calls, ...tags].map((one) => ({ file: name(file), what: one.replace(/["'`]/g, "").trim() }));
  });
}
const tooLarge = ({ what }: { what: string }) => {
  const file = resolve(root, `public${what}`);
  // An address that is only known later could be anything.
  return !what.startsWith("/") || !existsSync(file) || statSync(file).size > most;
};

describe("what the front page's links bring along", () => {
  it("follows every link of the front page", () => {
    expect(linked).toEqual(expect.arrayContaining(["/demo/bedtime", "/demo/try", "/demo/story", "/demo/book", "/demo/stories/monkey/bedtime", "/demo/ring", "/demo/recipe", "/demo/grown-ups", "/faq"]));
    for (const path of linked) for (const file of pageOf(path)) expect(existsSync(file), `${path}: ${name(file)}`).toBe(true);
  });

  it.each(linked)("%s asks for no large file before it is open", (path) => {
    const { files } = behind(pageOf(path), inBrowser);
    expect(files.size).toBeGreaterThan(0);
    expect(asked(files).filter(tooLarge)).toEqual([]);
  });

  // `/demo/draw` is not in this list: its screen can also save for a family, so it does bring that code.
  it.each(["/demo/bedtime", "/demo/story", "/demo/try", "/demo/call", "/demo/book", "/demo/stories/monkey/bedtime"])("%s comes without the database's code", (path) => {
    const { packages } = behind(pageOf(path), () => false);
    expect([...packages]).toContain("react");
    expect([...packages].filter((one) => one.startsWith("@supabase"))).toEqual([]);
  });

  it("still starts the crow pictures early once bedtime is open", () => {
    const screen = read(resolve(root, "src/features/sample/bedtime.tsx"));
    expect(inBrowser(screen)).toBe(true);
    expect(screen).toContain('preload("/nearhome/pages.webp"');
  });

  it("would notice a large file, an unknown one and an eager picture", () => {
    const seen = (code: string) => asked(new Map([[resolve(root, "src/app/x/page.tsx"), code]])).filter(tooLarge).map((one) => one.what);
    expect(seen('preload("/nearhome/pages.webp", { as: "image" });')).toEqual(["/nearhome/pages.webp"]);
    expect(seen("preload(address, {});")).toEqual(["address"]);
    expect(seen('<img src="/nearhome/faces.webp" alt="" />')).toEqual(["/nearhome/faces.webp"]);
    expect(seen('<img src={photo.url} alt="" loading="lazy" />')).toEqual([]);
    expect(seen('preload("/nearhome/story/book.webp", { as: "image" });')).toEqual([]);
  });
});
