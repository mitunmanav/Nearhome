/**
 * Draws the paper pages of the sample recipes from src/features/recipe/samples.json: node scripts/sample-recipes.mjs
 * Run it again after a text there changes. It needs Edge or another Chromium browser (EDGE_PATH), and no internet.
 */
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { promisify } from "node:util";

import sharp from "sharp";

const run = promisify(execFile);
const root = fileURLToPath(new URL("../", import.meta.url));
const out = join(root, "public/sample/recipes");
const width = 900;
const height = 1200;

const edge = [process.env.EDGE_PATH, "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find((path) => path && existsSync(path));
if (!edge) throw new Error("No Edge or Chrome found. Set EDGE_PATH.");

/** Rounded letters where a package has them. For the other scripts the computer's own font steps in. */
const font = (/** @type {string} */ name, /** @type {string} */ script) => {
  const file = join(root, `node_modules/@fontsource-variable/${name}/files/${name}-${script}-wght-normal.woff2`);
  if (!existsSync(file)) throw new Error(`Missing font: ${file}`);
  return `@font-face{font-family:Hand;src:url("${pathToFileURL(file)}");font-weight:400 800;unicode-range:${ranges[script]}}`;
};
/** @type {Record<string, string>} */
const ranges = { latin: "U+0020-007F", devanagari: "U+0900-097F,U+200C-200D,U+25CC", bengali: "U+0964-0965,U+0980-09FF,U+200C-200D", tamil: "U+0B80-0BFF,U+200C-200D" };
const fonts = [font("baloo-2", "latin"), font("baloo-2", "devanagari"), font("baloo-da-2", "bengali"), font("baloo-thambi-2", "tamil")].join("");

const inks = ["#24407f", "#2d2b55", "#1f3f6e", "#3a2a5c", "#25365f", "#1d4a63"];

/** Every line leans a little, always the same way for the same line, so a second run draws the same page. */
const lean = (/** @type {number} */ i) => `transform:rotate(${(((i * 37) % 11) - 5) * 0.09}deg) translateX(${((i * 53) % 13) - 6}px)`;

function page(/** @type {any} */ recipe, /** @type {number} */ at) {
  const lines = [...recipe.ingredients.map((/** @type {string[]} */ [text]) => `<li style="${"$"}">${text}</li>`), "<li class=gap></li>", ...recipe.steps.map((/** @type {string[]} */ [text], /** @type {number} */ i) => `<li style="${"$"}"><b>${i + 1}.</b> ${text}</li>`)];
  return `<!doctype html><html lang="${recipe.language.slice(0, 2)}"><meta charset="utf-8"><style>${fonts}
*{margin:0;padding:0;box-sizing:border-box}
body{width:${width}px;height:${height}px;overflow:hidden;color:${inks[at % inks.length]};font:500 33px/62px Hand,"Nirmala UI",sans-serif;
background:radial-gradient(circle at ${78 - at * 3}% ${84 + (at % 3) * 4}%,#0000 88px,#a8743522 92px,#a8743540 99px,#0000 105px),linear-gradient(90deg,#0000 104px,#d9707088 104px 106px,#0000 106px),repeating-linear-gradient(#0000 0 60px,#7f9cc455 60px 62px) 0 22px,linear-gradient(115deg,#fdf6e3,#f6ead0)}
main{padding:38px 46px 0 134px;filter:url(#w)}
h1{font-size:54px;line-height:124px;font-weight:700;text-decoration:underline;text-decoration-thickness:4px;text-underline-offset:13px}
li{list-style:none;transform-origin:left}.gap{height:62px}b{font-weight:600}
</style><svg width="0" height="0" style="position:absolute"><filter id="w"><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves="2" seed="${at + 4}"/><feDisplacementMap in="SourceGraphic" scale="6"/></filter></svg>
<main><h1>${recipe.title}</h1><ul>${lines.map((line, i) => line.replace("$", lean(i + at))).join("")}</ul></main></html>`;
}

const recipes = JSON.parse(await readFile(join(root, "src/features/recipe/samples.json"), "utf8"));
const work = await mkdtemp(join(tmpdir(), "nearhome-recipes-"));
await mkdir(out, { recursive: true });
try {
  // One after the other: each opens a whole browser.
  for (const [at, recipe] of recipes.entries()) {
    const html = join(work, `${recipe.id}.html`);
    const png = join(work, `${recipe.id}.png`);
    await writeFile(html, page(recipe, at));
    await run(edge, ["--headless=new", "--disable-gpu", "--allow-file-access-from-files", "--hide-scrollbars", `--user-data-dir=${join(work, "browser")}`, `--window-size=${width},${height}`, "--virtual-time-budget=3000", `--screenshot=${png}`, pathToFileURL(html).href], { timeout: 30_000 });
    const { size } = await sharp(png).resize(width, height).webp({ quality: 78 }).toFile(join(out, `${recipe.id}.webp`));
    console.log(`${recipe.id}: ${Math.round(size / 1024)} KB`);
  }
} finally {
  await rm(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => undefined);
}
