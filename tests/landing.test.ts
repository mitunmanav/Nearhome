import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import nextConfig from "../next.config";
import Welcome from "@/app/page";
import { filmAddress, questions, sarvamUses, stepTexts, tries } from "@/features/landing/content";
import { steps } from "@/features/sample/sample";
import { moreStories } from "@/features/sample/stories";
import { findLanguage } from "@/lib/languages";
import { sitePages, SiteFooter } from "@/ui/site-footer";
import { nextTheme, THEME_KEY, themeScript } from "@/ui/theme";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => undefined }), usePathname: () => "/" }));

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");
const sarvam = sarvamUses.flatMap((group) => group.uses);
const plain = (text: string) => text.replace(/<[^>]+>/g, "").replaceAll("&#x27;", "'").replaceAll("&amp;", "&").replaceAll("&quot;", '"');
const html = renderToStaticMarkup(createElement(Welcome));
const partOf = (id: string) => html.slice(html.indexOf(`aria-labelledby="${id}"`)).split("</section>")[0];

describe("the front page", () => {
  it("says what this is, and starts with a story and one's own", () => {
    const hero = html.slice(0, html.indexOf("<main"));
    expect(plain(hero)).toContain("Stories that stopbefore the ending.");
    expect(hero).toMatch(/btn-grape[^>]*href="\/demo\/bedtime"/);
    expect(plain(hero)).toContain("Hear a story");
    expect(hero).toMatch(/href="\/demo\/try"[^>]*>Tell your own</);
    expect(plain(hero)).toContain("No account. Nani and Meera are made up.");
    expect(hero).toMatch(/href="\/start"[^>]*>Your family</);
  });

  it("links the same film as the README", () => {
    const hero = html.slice(0, html.indexOf("<main"));
    expect(hero).toMatch(new RegExp(`href="${filmAddress}"[^>]*>Watch the film`));
    expect(read("README.md")).toContain(`| **Demo video** | ${filmAddress} |`);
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
    // The language stands first on each tile, then the English title, the own title and the teller.
    const tiles = [...shelf.matchAll(/<a [^>]*>(.*?)<\/a>/g)].map((match) => plain(match[1]));
    expect(tiles.slice(1)).toEqual(moreStories.map((story) => `${findLanguage(story.story.language).english}${story.english}${story.story.title}${story.teller} tells it`));
    expect(tiles[0]).toMatch(/^HindiThe [Tt]hirsty [Cc]rowप्यासा कौआNani tells it$/);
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

  it("shows what Sarvam does as a real table, one product in each row", () => {
    const table = partOf("sarvam").match(/<table[^>]*>.*<\/table>/)?.[0] ?? "";
    expect(table).toMatch(/<caption[^>]*>[^<]+<\/caption>/);
    expect([...table.matchAll(/<th role="columnheader" scope="col"[^>]*>([^<]+)<\/th>/g)].map((match) => match[1])).toEqual(["Product", "What it does", "Try it"]);
    expect([...table.matchAll(/<th role="rowheader" scope="rowgroup" colSpan="3">([^<]+)<\/th>/gi)].map((match) => match[1])).toEqual(["In the demo", "In your own family"]);
    const rows = [...table.matchAll(/<tr role="row"><th role="rowheader" scope="row">([^<]+)<\/th><td role="cell">(.*?)<\/td><td role="cell"><a [^>]*href="([^"]+)"[^>]*>([^<]+)<\/a><\/td><\/tr>/g)].map((match) => match.slice(1).map(plain));
    expect(rows.map((row) => row[0])).toEqual(["Saaras", "105B", "Translate", "Content Studio", "Bulbul", "Cowork", "Voice Agents", "Document AI", "Prism", "Token Factory", "Dictate"]);
    expect(rows).toEqual(sarvam.map(({ product, does, href, see }) => [product, does, href, see]));
    // A row is one line on a laptop.
    for (const { product, does } of sarvam) expect(does.length, product).toBeLessThanOrEqual(60);
    for (const { href } of sarvam) expect(existsSync(resolve(process.cwd(), `src/app${href}/page.tsx`)), href).toBe(true);
    expect(plain(partOf("sarvam"))).toContain("Eleven Sarvam products, each doing one job.");
  });

  it("names the eleven Sarvam products of the README and no voice model", () => {
    const table = read("README.md").split("## Sarvam products")[1].split("\n## ")[0];
    const products = [...table.matchAll(/^\| \*\*([^*]+)\*\*/gm)].map((match) => match[1]);
    expect(products).toHaveLength(11);
    expect(sarvam.map((use) => use.product).sort()).toEqual([...products].sort());
    // What needs a family of one's own leads there, never to a sample screen that doesn't show it.
    const rows = table.split("\n").filter((row) => /\| Family: /.test(row));
    expect(rows).toHaveLength(3);
    for (const use of sarvam) expect(use.href === "/start", use.product).toBe(rows.some((row) => row.includes(`**${use.product}**`)));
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

describe("what the front page loads", () => {
  const css = read("src/app/landing.css");

  it("has small pictures of its own and leaves the sheet of six to the walk", () => {
    expect(html).toContain("/nearhome/crow-cover.webp");
    expect(html).toContain("/nearhome/crow-card.webp");
    expect(html + css).not.toContain("pages.webp");
    for (const file of ["crow-cover", "crow-card"]) expect(statSync(resolve(process.cwd(), `public/nearhome/${file}.webp`)).size).toBeLessThan(25_000);
  });

  it("has small pictures of Priya and the dish, not the sheet of four faces", () => {
    expect(html).toContain("/nearhome/priya.webp");
    expect(css).toContain("/nearhome/dish.webp");
    expect(html + css).not.toContain("faces.webp");
    for (const file of ["priya", "dish"]) expect(statSync(resolve(process.cwd(), `public/nearhome/${file}.webp`)).size).toBeLessThan(20_000);
  });

  it("gives every row of the table the same space above and below from the tablet on, and balances the line over it", () => {
    expect(css).toMatch(/@media\(min-width:768px\)\{[^@]*\.uses tbody tr:not\(\.uses-group\) :is\(th,td:nth-child\(2\)\)\{padding-block:\.625rem\}/);
    expect(html).toMatch(/<p class="[^"]*text-balance[^"]*">Eleven Sarvam products/);
  });

  it("asks for one evening picture, the phone's or the large one, first of all", () => {
    const files = [...css.matchAll(/url\("(\/nearhome\/scene[^"]*)"\)/g)].map((match) => match[1]);
    expect(files).toEqual(["/nearhome/scene.webp", "/nearhome/scene-phone.webp"]);
    const phone = "(max-width:639px) and (orientation:portrait)";
    expect(css).toContain(`@media${phone}{\n .nh .hero-art{background-image:url("/nearhome/scene-phone.webp")`);
    const page = read("src/app/page.tsx");
    expect(page).toContain(`preload("/nearhome/scene-phone.webp", { as: "image", fetchPriority: "high", media: "${phone}" })`);
    expect(page).toContain('preload("/nearhome/scene.webp", { as: "image", fetchPriority: "high", media: "(min-width:640px), (orientation:landscape)" })');
  });

  it("shows every title in another script in the phone's own font, so none of ours is loaded for it", () => {
    const ours = /[\u0900-\u0bff]/;
    for (const [, attributes, words] of html.matchAll(/<(?:span|p|h\d|a)\b([^>]*)>([^<]*)/g)) if (ours.test(words)) expect(attributes, words).toContain("font-[system-ui,sans-serif]");
  });
});

describe("the arrow on Start your family", () => {
  /** The contrast of two colours, as WCAG counts it. */
  const contrast = (one: string, two: string) => {
    const light = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
    const [dark, bright] = [light(one), light(two)].sort((a, b) => a - b);
    return (bright + 0.05) / (dark + 0.05);
  };
  const colours = (css: string) => Object.fromEntries([...css.matchAll(/--color-([a-z]+): (#[0-9a-f]{6});/g)].map((match) => [match[1], match[2]]));

  it("can be seen in light and dark, and so can its ground in dark", () => {
    const [light, dark] = read("src/app/globals.css").split('html[data-theme="dark"] {').map(colours);
    const css = read("src/app/landing.css");
    expect(css).toContain("background:var(--color-lilac);color:var(--color-leaf)}");
    expect(css).toContain("[data-theme=dark] .nh .start-pill{background:var(--color-leaf);color:#300c43}");
    expect(contrast(light.lilac, light.leaf)).toBeGreaterThan(4.5);
    expect(contrast(dark.leaf, "#300c43")).toBeGreaterThan(4.5);
    expect(contrast(dark.leaf, dark.sheet)).toBeGreaterThan(3);
    expect(plain(partOf("now-you"))).toMatch(/Start your family\.No email and no password\.Start$/);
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
