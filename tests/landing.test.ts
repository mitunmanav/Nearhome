import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import nextConfig from "../next.config";
import Welcome from "@/app/page";
import { questions, sarvamUses, stepTexts, tries } from "@/features/landing/content";
import { steps } from "@/features/sample/sample";
import { moreStories } from "@/features/sample/stories";
import { sitePages, SiteFooter } from "@/ui/site-footer";
import { nextTheme, THEME_KEY, themeScript } from "@/ui/theme";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => undefined }), usePathname: () => "/" }));

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");
const plain = (text: string) => text.replace(/<[^>]+>/g, "").replaceAll("&#x27;", "'").replaceAll("&amp;", "&").replaceAll("&quot;", '"');
const html = renderToStaticMarkup(createElement(Welcome));
const partOf = (id: string) => html.slice(html.indexOf(`aria-labelledby="${id}"`)).split("</section>")[0];

describe("the front page", () => {
  it("says what this is, and starts with Nani's story and one's own", () => {
    const hero = html.slice(0, html.indexOf("<main"));
    expect(plain(hero)).toContain("Stories that stopbefore the ending.");
    expect(hero).toMatch(/btn-grape[^>]*href="\/demo\/bedtime"/);
    expect(plain(hero)).toContain("Hear Nani's story");
    expect(hero).toMatch(/href="\/demo\/try"[^>]*>Tell your own</);
    expect(plain(hero)).toContain("No account. Nani and Meera are made up.");
    expect(hero).toMatch(/href="\/start"[^>]*>Your family</);
  });

  it("has its parts in this order", () => {
    const headings = [...html.matchAll(/<h[12][^>]*>(.*?)<\/h[12]>/g)].map((match) => plain(match[1]));
    expect(headings.slice(1)).toEqual(["One story, five steps", "In their own language", "Now you", "Grown-ups get a story too.", "Where Sarvam works", "Questions"]);
  });

  it("shows the walk with the names, numbers and order of its own screens", () => {
    expect(stepTexts).toHaveLength(steps.length);
    const links = [...partOf("steps").matchAll(/<a class="step" href="([^"]+)">(.*?)<\/a>/g)];
    expect(links.map((link) => link[1])).toEqual(steps.map((step) => step.href));
    links.forEach((link, i) => expect(plain(link[2])).toBe(`${i + 1}${steps[i].name}${stepTexts[i]}`));
  });

  it("opens all six stories at their bedtime, the crow first", () => {
    const shelf = partOf("languages");
    const links = [...shelf.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
    expect(links).toEqual(["/demo/bedtime", ...moreStories.map((story) => story.steps[0].href)]);
    expect(links).toHaveLength(6);
    for (const story of moreStories) for (const words of [story.english, story.story.title, story.teller]) expect(shelf).toContain(words);
    expect(shelf).toContain("प्यासा कौआ");
    expect(shelf).toContain("Voice by Sarvam. The families are made up.");
  });

  it("offers three things to do for real, then a family", () => {
    expect(tries.map((one) => [one.title, one.href])).toEqual([
      ["Tell half a story", "/demo/try"],
      ["Call a second phone", "/demo/ring"],
      ["Cook from a recipe", "/demo/recipe"],
    ]);
    const part = partOf("now-you");
    expect([...part.matchAll(/href="([^"]+)"/g)].map((match) => match[1])).toEqual([...tries.map((one) => one.href), "/start"]);
    expect(plain(part)).toContain("Start your family.No email and no password.");
  });

  it("lets old links to the grown-ups land on their part", () => {
    expect(html).toMatch(/<section id="grown-ups"/);
    expect(partOf("grown-ups-title")).toContain('href="/demo/grown-ups"');
  });

  it("names the eleven Sarvam products of the README and no voice model", () => {
    const table = read("README.md").split("## Sarvam products")[1].split("\n## ")[0];
    const products = [...table.matchAll(/^\| \*\*([^*]+)\*\*/gm)].map((match) => match[1]);
    expect(products).toHaveLength(11);
    expect(sarvamUses.map((use) => use.product).sort()).toEqual([...products].sort());
    // What needs a family of one's own leads there, never to a sample screen that doesn't show it.
    const rows = table.split("\n").filter((row) => /\| Family: /.test(row));
    expect(rows).toHaveLength(3);
    for (const use of sarvamUses) expect(use.href === "/start", use.product).toBe(rows.some((row) => row.includes(`**${use.product}**`)));
    expect(plain(html)).not.toMatch(/bulbul[ :]?v|saaras[ :]?v|-v\d|v4|flash|roopa/i);
    expect(html).toContain('href="https://github.com/mitunmanav/Nearhome"');
  });

  it("answers at most four questions and leads to the rest", () => {
    expect(questions.length).toBeLessThanOrEqual(4);
    for (const { question, answer } of questions) {
      expect(plain(partOf("questions"))).toContain(question);
      expect(answer.length).toBeGreaterThan(40);
    }
    expect(partOf("questions")).toMatch(/href="\/faq"[^>]*>All questions</);
  });

  it("ends with the same links as every other screen", () => {
    const own = html.slice(html.indexOf("<footer"));
    const other = renderToStaticMarkup(createElement(SiteFooter));
    for (const { name, href } of sitePages) for (const footer of [own, other]) expect(footer).toMatch(new RegExp(`href="${href}"[^>]*>${name}<`));
    expect(sitePages.map((page) => page.name)).toEqual(["For your own family", "Questions", "Privacy", "Code"]);
    expect(own).not.toMatch(/Family book|Add a recipe|Sample family|FAQ/);
  });

  it("has no modes, no preview and no sign-in left", () => {
    for (const gone of ["At home", "Phones down", "Sign in", "have=account", "#bedtime", "#at-home", 'id="nav"', "<dialog"]) expect(html).not.toContain(gone);
    const source = read("src/features/landing/landing.tsx") + read("src/app/landing.css");
    expect(source).not.toMatch(/data-world|modePanel|at-home/);
  });
});

describe("the old address of the sample family", () => {
  it("leads to the front page for now, and leaves the screens under it alone", async () => {
    expect(await nextConfig.redirects?.()).toEqual([{ source: "/demo", destination: "/", permanent: false }]);
    expect(existsSync(resolve(process.cwd(), "src/app/demo/page.tsx"))).toBe(false);
  });
});

describe("landing assets", () => {
  it("links only stylesheet assets that exist in public", () => {
    for (const file of ["src/app/landing.css", "src/app/globals.css"]) {
      const css = read(file);
      const assets = [...css.matchAll(/url\(\s*["']?(\/nearhome\/[^"')]+)["']?\s*\)/g)].map((match) => match[1]);
      expect(assets.length, file).toBeGreaterThan(0);
      for (const asset of assets) expect(existsSync(resolve(process.cwd(), "public", asset.slice(1))), file + ": " + asset).toBe(true);
    }
  });
});

describe("theme choice", () => {
  it("flips between light and dark", () => {
    expect(nextTheme("dark")).toBe("light");
    expect(nextTheme("light")).toBe("dark");
    expect(nextTheme(null)).toBe("dark");
    expect(nextTheme("something else")).toBe("dark");
  });

  it("runs before paint, reads the stored choice, falls back to the phone's setting, and keeps a fixed key", () => {
    expect(THEME_KEY).toBe("nearhome.theme");
    expect(themeScript).toContain("localStorage.getItem");
    expect(themeScript).toContain(THEME_KEY);
    expect(themeScript).toContain("prefers-color-scheme: dark");
    expect(themeScript).toContain("document.documentElement.dataset.theme");
  });
});
