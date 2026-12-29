/**
 * Real-browser checks for the homepage and the sample walk, with Node and Edge's DevTools protocol. No new packages.
 * Start the site first (npm run build && npm start -- -p 4321), then:
 *   node scripts/landing-smoke.mjs http://127.0.0.1:4321
 * It takes a few minutes. Set EDGE_PATH to use another Chromium browser. It pauses no servers and sends nothing to the internet.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const base = (process.argv[2] || process.env.BASE_URL || "http://127.0.0.1:3000").replace(/\/+$/, "");
const origin = new URL(base).origin;
const edge =
  [process.env.EDGE_PATH, "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(
    (path) => path && existsSync(path),
  ) || "msedge";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class Page {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.events = [];
    this.errors = [];
    this.collect = true;
    ws.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (message.id && this.pending.has(message.id)) {
        this.pending.get(message.id)(message);
        this.pending.delete(message.id);
        return;
      }
      if (!message.method) return;
      this.events.push(message.method);
      if (!this.collect) return;
      if (message.method === "Runtime.exceptionThrown") {
        const detail = message.params.exceptionDetails;
        this.errors.push(detail.exception?.description || detail.text || "exception");
      } else if (message.method === "Runtime.consoleAPICalled" && message.params.type === "error") {
        this.errors.push(message.params.args.map((arg) => arg.value ?? arg.description ?? "").join(" "));
      } else if (message.method === "Log.entryAdded" && message.params.entry.level === "error") {
        this.errors.push(message.params.entry.text);
      }
    });
  }

  send(method, params = {}) {
    return new Promise((resolve) => {
      const id = ++this.id;
      this.pending.set(id, resolve);
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const reply = await this.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (reply.result?.exceptionDetails) throw new Error(reply.result.exceptionDetails.exception?.description || reply.result.exceptionDetails.text);
    return reply.result?.result?.value;
  }

  async size(width, height, mobile) {
    await this.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
  }

  async scheme(value) {
    await this.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value }] });
  }

  async goto(url, { delay = 650, hard = false } = {}) {
    this.events = [];
    if (hard) {
      await this.send("Page.navigate", { url: "about:blank" });
      await sleep(120);
    }
    await this.send("Page.navigate", { url: url.startsWith("http") ? url : base + url });
    for (let i = 0; i < 100 && !this.events.includes("Page.loadEventFired"); i++) await sleep(80);
    await sleep(delay);
  }

  async clearStorage() {
    await this.send("Storage.clearDataForOrigin", { origin, storageTypes: "local_storage" });
  }

  async rect(selector) {
    return this.eval(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height }; })()`);
  }

  async click(selector) {
    const r = await this.rect(selector);
    if (!r) throw new Error(`Nothing to click: ${selector}`);
    await this.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: r.x, y: r.y });
    await this.send("Input.dispatchMouseEvent", { type: "mousePressed", x: r.x, y: r.y, button: "left", buttons: 1, clickCount: 1 });
    await this.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: r.x, y: r.y, button: "left", buttons: 0, clickCount: 1 });
  }

  async key(key) {
    const codes = { Enter: [13, "Enter"], Escape: [27, "Escape"], Tab: [9, "Tab"], " ": [32, "Space"] };
    const [vk, code] = codes[key];
    const text = key === "Enter" ? "\r" : key === " " ? " " : undefined;
    await this.send("Input.dispatchKeyEvent", { type: "rawKeyDown", windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, key, code });
    if (text) await this.send("Input.dispatchKeyEvent", { type: "char", text, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, key, code });
    await this.send("Input.dispatchKeyEvent", { type: "keyUp", windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, key, code });
  }

  async blocked(urls) {
    await this.send("Network.setBlockedURLs", { urls });
  }
}

let passed = 0;
const failures = [];
function check(name, condition, detail = "") {
  if (condition) {
    passed++;
    console.log("  ok   " + name);
  } else {
    failures.push(name + (detail ? " — " + detail : ""));
    console.log("  FAIL " + name + (detail ? " — " + detail : ""));
  }
}

const port = 12000 + Math.floor(Math.random() * 18000);
const profile = mkdtempSync(join(tmpdir(), "nearhome-smoke-"));
const browser = spawn(
  edge,
  [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
    "--disable-background-networking",
    "--autoplay-policy=no-user-gesture-required",
    "--remote-debugging-port=" + port,
    "--user-data-dir=" + profile,
    "about:blank",
  ],
  { stdio: "ignore" },
);

let page;
try {
  let target;
  for (let i = 0; i < 100 && !target; i++) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      target = targets.find((one) => one.type === "page");
    } catch {}
    if (!target) await sleep(150);
  }
  if (!target) throw new Error("Could not reach Edge on port " + port);
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve) => ws.addEventListener("open", resolve, { once: true }));
  page = new Page(ws);
  await page.send("Page.enable");
  await page.send("Runtime.enable");
  await page.send("Log.enable");
  await page.send("Network.enable");
  await page.size(1280, 900, false);
  await page.scheme("light");

  console.log("\n1. Guest links land on a sample screen or the front page, and /demo leads to the front page");
  const guest = [
    ["/book", "/demo/book"],
    ["/home", "/"],
    ["/recipes/new", "/demo/recipe"],
    ["/tell/teaser", "/demo/grown-ups"],
    ["/demo", "/"],
  ];
  for (const [from, to] of guest) {
    await page.goto(from);
    const got = await page.eval("location.pathname");
    check(`${from} -> ${to}`, got === to, got);
  }
  await page.goto("/tell/teaser");
  const noteWords = await page.eval("document.body.innerText");
  check("grandparent note explains the private link and role", /grandparent records it on their own phone/i.test(noteWords) && /a parent cannot record it/i.test(noteWords));

  console.log("\n2. Grown-ups part, sample voice, transcript and Call later");
  await page.size(1280, 900, false);
  await page.goto("/", { delay: 900 });
  const landing = await page.eval(`(() => ({
    title: document.title,
    h1: document.querySelector('h1').textContent,
    link: document.querySelector('#grown-ups a')?.getAttribute('href'),
    noteMedia: performance.getEntriesByType('resource').some(e => /note\\.mp3/.test(e.name)),
  }))()`);
  check("the front page has its title and heading", landing.title === "Nearhome — Stories that stop before the ending" && /^Stories that stop/.test(landing.h1), JSON.stringify(landing));
  check("no sample note loads on the front page", landing.noteMedia === false);
  await page.goto("/#grown-ups", { hard: true, delay: 900 });
  const part = await page.rect("#grown-ups");
  check("an old link to /#grown-ups lands on that part", part && part.top >= 0 && part.top < 450, JSON.stringify(part));
  await page.click('#grown-ups a[href="/demo/grown-ups"]');
  await sleep(900);
  check("its link opens /demo/grown-ups", (await page.eval("location.pathname")) === "/demo/grown-ups");
  const audioStart = await page.eval(`(() => { const a = document.querySelector('audio'); return a ? { src: a.getAttribute('src'), seconds: a.duration, preload: a.getAttribute('preload'), label: document.querySelector('button[aria-label="Hear Nani"]')?.getAttribute('aria-label') } : null; })()`);
  check("sample note MP3 is wired with an 8 second duration", audioStart && audioStart.src === "/sample/note.mp3" && Math.abs(audioStart.seconds - 8) < 0.05 && audioStart.label === "Hear Nani", JSON.stringify(audioStart));
  check("sample card shows 0:08 and names Sarvam for the voice", await page.eval("/0:08/.test(document.body.innerText) && /Voice by Sarvam/i.test(document.body.innerText)"));
  await page.click('button[aria-label="Hear Nani"]');
  await sleep(1300);
  const playing = await page.eval(`(() => { const a = document.querySelector('audio'); return { time: a.currentTime, paused: a.paused, label: document.querySelector('button[aria-label="Pause"]')?.getAttribute('aria-label') }; })()`);
  check("Hear Nani really plays the MP3", playing.time > 0.4 && !playing.paused && playing.label === "Pause", JSON.stringify(playing));
  await page.click('button[aria-label="Pause"]');
  await sleep(150);
  check("Pause stops the sample note", await page.eval("document.querySelector('audio').paused === true"));

  await page.eval(`document.querySelector('details').open = true`);
  const transcript = await page.eval("document.querySelector('details').innerText");
  check("sample transcript is readable", /You won.t believe what your uncle did at the wedding/.test(transcript) && /तुम्हारे मामा/.test(transcript), transcript.slice(0, 100));
  const callNow = await page.eval(`[...document.querySelectorAll('a')].find(a => a.textContent.trim() === 'Call now')?.getAttribute('href')`);
  check("Call now leads to the call between two phones", callNow === "/demo/ring", String(callNow));
  await page.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Call later').click()`);
  await sleep(250);
  const slotCount = await page.eval(`[...document.querySelectorAll('button')].filter(b => /^(Today|Tomorrow|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),/.test(b.textContent.trim())).length`);
  check("Call later opens scheduler slots", slotCount >= 3, String(slotCount));
  await page.eval(`[...document.querySelectorAll('button')].find(b => /^(Today|Tomorrow|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),/.test(b.textContent.trim())).click()`);
  await sleep(350);
  const planned = await page.eval("document.body.innerText");
  check("picked time shows on both family screens", /You.ll call Nani:/.test(planned) && /Priya will call:/.test(planned) && /प्रिया/.test(planned));
  await page.size(390, 844, true);
  await page.goto("/demo/grown-ups", { hard: true, delay: 900 });
  const callLaterMobile = await page.eval(`(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Call later'); if (!b) return null; const r = b.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, vh: innerHeight, overflow: document.documentElement.scrollWidth - innerWidth }; })()`);
  check("390x844: Call later is fully visible beside the sample voice", callLaterMobile && callLaterMobile.top > 0 && callLaterMobile.bottom <= callLaterMobile.vh && callLaterMobile.overflow === 0, JSON.stringify(callLaterMobile));
  await page.size(1280, 900, false);

  console.log("\n3. The page is whole without its scripts, and old links to modes simply open it");
  await page.size(390, 844, true);
  const shown = `(() => {
    const loaded = performance.getEntriesByType('resource').map((e) => new URL(e.name).pathname).filter((path) => /^\\/(nearhome|sample)\\//.test(path) && !/\\.woff2?$/.test(path));
    const used = [...document.querySelectorAll('*')].flatMap((e) => [e.currentSrc || '', getComputedStyle(e).backgroundImage, getComputedStyle(e, '::before').backgroundImage, getComputedStyle(e).maskImage || '']).join(' ');
    return {
      h1: document.querySelector('h1').textContent,
      headings: document.querySelectorAll('main h2').length,
      dialogs: document.querySelectorAll('dialog').length,
      overflow: document.documentElement.scrollWidth - innerWidth,
      unused: loaded.filter((path) => !used.includes(path)),
    };
  })()`;
  await page.blocked(["*.js"]);
  for (const hash of ["", "#at-home", "#bedtime"]) {
    await page.goto("/" + hash, { hard: true, delay: 1000 });
    const m = await page.eval(shown);
    check(`/${hash} without scripts shows the one page, no wider than the phone`, /^Stories that stop/.test(m.h1) && m.headings === 6 && m.dialogs === 0 && m.overflow <= 0, JSON.stringify(m));
    check(`/${hash} loads no picture that isn't shown`, m.unused.length === 0, JSON.stringify(m.unused));
  }
  await page.blocked([]);

  console.log("\n4. Hydration, Meera's hello and the walk by its main button");
  page.errors = [];
  await page.size(1280, 900, false);
  await page.goto("/", { hard: true, delay: 1400 });
  await page.clearStorage();
  await page.goto("/", { hard: true, delay: 1400 });
  check("the page becomes interactive without errors", page.errors.length === 0, page.errors.join(" | ").slice(0, 500));
  const reach = await page.eval(`(() => {
    const meera = document.querySelector('.listener');
    const r = meera.getBoundingClientRect();
    const parts = [0.2, 0.5, 0.8];
    return parts.flatMap((x) => parts.map((y) => document.elementFromPoint(r.left + r.width * x, r.top + r.height * y))).filter((e) => !meera.contains(e)).map((e) => e?.className || e?.tagName);
  })()`);
  check("Meera can be tapped everywhere, nothing lies over her", reach.length === 0, JSON.stringify(reach));
  await page.click(".listener");
  await sleep(400);
  const hello = await page.eval("({ opacity: getComputedStyle(document.querySelector('.speech')).opacity, path: location.pathname, text: document.querySelector('.speech').textContent })");
  check("a tap on Meera says hello and opens nothing", hello.opacity === "1" && hello.path === "/" && hello.text.length > 2, JSON.stringify(hello));
  const way = [];
  for (let i = 0; i < 6; i++) {
    const main = await page.eval("(() => { const links = [...document.querySelectorAll('a[data-next]')]; const words = links.map((a) => a.textContent.trim()); links[0]?.click(); return words; })()");
    await sleep(1300);
    way.push({ main, at: await page.eval("location.pathname") });
  }
  check(
    "the main button goes through all five steps to one's own story",
    way.every((step) => step.main.length === 1) && way.map((step) => step.at).join(" ") === "/demo/bedtime /demo/story /demo/call /demo/draw /demo/book /demo/try",
    JSON.stringify(way),
  );
  check("no errors on the walk", page.errors.length === 0, page.errors.join(" | ").slice(0, 500));

  console.log("\n5. Theme switch, browser bar, system changes, blocked storage and moving away");
  await page.size(1280, 900, false);
  await page.scheme("light");
  await page.goto("/", { hard: true, delay: 700 });
  await page.clearStorage();
  await page.goto("/", { hard: true, delay: 900 });
  page.errors = [];
  const metaHome = `(() => ({ theme: document.documentElement.dataset.theme, metas: [...document.querySelectorAll('meta[name="theme-color"]')].map(m => m.outerHTML), label: document.querySelector('[data-theme-toggle]')?.getAttribute('aria-label'), title: document.querySelector('[data-theme-toggle]')?.title, stored: (() => { try { return localStorage.getItem('nearhome.theme'); } catch { return 'blocked'; } })() }))()`;
  let t = await page.eval(metaHome);
  check("light homepage: one #dab7fb bar, switch says Switch to dark mode", t.theme === "light" && t.metas.length === 1 && t.metas[0].includes("#dab7fb") && t.label === "Switch to dark mode" && t.title === "Switch to dark mode", JSON.stringify(t));
  await page.scheme("dark");
  await sleep(200);
  t = await page.eval(metaHome);
  check("system dark is followed while nothing is stored", t.theme === "dark" && t.metas.length === 1 && t.metas[0].includes("#221837") && t.label === "Switch to light mode" && t.stored === null, JSON.stringify(t));
  await page.scheme("light");
  await sleep(200);
  t = await page.eval(metaHome);
  check("system light is followed back", t.theme === "light" && t.metas.length === 1 && t.metas[0].includes("#dab7fb") && t.label === "Switch to dark mode", JSON.stringify(t));
  await page.click("[data-theme-toggle]");
  await sleep(200);
  t = await page.eval(metaHome);
  check("manual dark saves and updates bar and label", t.theme === "dark" && t.stored === "dark" && t.metas.length === 1 && t.metas[0].includes("#221837") && t.label === "Switch to light mode", JSON.stringify(t));
  await page.scheme("dark");
  await sleep(150);
  await page.scheme("light");
  await sleep(200);
  t = await page.eval(metaHome);
  check("saved choice stays dark when the phone changes", t.theme === "dark" && t.metas.length === 1 && t.metas[0].includes("#221837"), JSON.stringify(t));
  await page.goto("/", { hard: true, delay: 800 });
  t = await page.eval(metaHome);
  check("saved dark survives a reload with one tag", t.theme === "dark" && t.stored === "dark" && t.metas.length === 1 && t.metas[0].includes("#221837") && t.label === "Switch to light mode", JSON.stringify(t));

  await page.eval(`[...document.querySelectorAll('a[href="/demo/bedtime"]')].find(a => a.getClientRects().length).click()`);
  await sleep(1000);
  const away = await page.eval(`({ path: location.pathname, theme: document.documentElement.dataset.theme, metas: [...document.querySelectorAll('meta[name="theme-color"]')].map(m => m.getAttribute('content')), homeMetas: document.querySelectorAll('meta[name="theme-color"][data-nh-home]').length })`);
  check("away at sample bedtime keeps its own #231833 bar once", away.path === "/demo/bedtime" && away.theme === "dark" && away.metas.length === 1 && away.metas[0] === "#231833" && away.homeMetas === 0, JSON.stringify(away));
  await page.eval("history.back()");
  await sleep(1000);
  const backHome = await page.eval(`({ path: location.pathname, theme: document.documentElement.dataset.theme, metas: [...document.querySelectorAll('meta[name="theme-color"]')].map(m => m.getAttribute('content')), label: document.querySelector('[data-theme-toggle]')?.getAttribute('aria-label') })`);
  check("coming back home restores one dark #221837 bar", backHome.path === "/" && backHome.theme === "dark" && backHome.metas.length === 1 && backHome.metas[0] === "#221837" && backHome.label === "Switch to light mode", JSON.stringify(backHome));
  check("no errors while changing theme and routes", page.errors.length === 0, page.errors.join(" | ").slice(0, 500));

  // Other screens keep their own colours.
  await page.clearStorage();
  await page.scheme("light");
  await page.goto("/demo/bedtime", { hard: true, delay: 800 });
  const other = await page.eval("({ theme: document.documentElement.dataset.theme, metas: [...document.querySelectorAll('meta[name=theme-color]')].map(m => m.getAttribute('content')), home: document.querySelectorAll('meta[data-nh-home]').length })");
  check("other screens keep their specific bar colour", other.theme === "light" && other.metas.length === 1 && other.metas[0] === "#231833" && other.home === 0, JSON.stringify(other));

  // Blocked storage falls back to the phone, and a manual choice still works for this visit.
  await page.clearStorage();
  await page.scheme("dark");
  const blocked = await page.send("Page.addScriptToEvaluateOnNewDocument", {
    source: 'Storage.prototype.getItem = function(){ throw new DOMException("blocked", "SecurityError"); }; Storage.prototype.setItem = function(){ throw new DOMException("blocked", "SecurityError"); };',
  });
  await page.goto("/", { hard: true, delay: 800 });
  t = await page.eval(metaHome);
  check("blocked storage starts from the phone's dark setting", t.theme === "dark" && t.stored === "blocked" && t.metas.length === 1 && t.metas[0].includes("#221837") && t.label === "Switch to light mode", JSON.stringify(t));
  await page.scheme("light");
  await sleep(200);
  t = await page.eval(metaHome);
  check("blocked storage still follows the phone before a choice", t.theme === "light" && t.metas.length === 1 && t.metas[0].includes("#dab7fb"), JSON.stringify(t));
  await page.scheme("dark");
  await sleep(200);
  await page.click("[data-theme-toggle]");
  await sleep(200);
  t = await page.eval(metaHome);
  check("blocked storage still lets the switch pick light for this visit", t.theme === "light" && t.metas.length === 1 && t.metas[0].includes("#dab7fb") && t.label === "Switch to dark mode", JSON.stringify(t));
  await page.scheme("dark");
  await sleep(180);
  await page.scheme("light");
  await sleep(180);
  await page.scheme("dark");
  await sleep(200);
  t = await page.eval(metaHome);
  check("manual light is not overridden by the phone while storage is blocked", t.theme === "light" && t.metas.length === 1 && t.metas[0].includes("#dab7fb"), JSON.stringify(t));
  await page.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: blocked.result?.identifier ?? blocked.identifier });
  await page.goto("/", { hard: true, delay: 800 });
  t = await page.eval(metaHome);
  check("after blocked storage ends, the phone's setting is used again", t.theme === "dark" && t.metas.length === 1 && t.metas[0].includes("#221837"), JSON.stringify(t));
  check("no errors in the blocked storage run", page.errors.length === 0, page.errors.join(" | ").slice(0, 500));

  console.log("\n6. Layout in every size, light and dark");
  page.errors = [];
  const watch = await page.send("Page.addScriptToEvaluateOnNewDocument", {
    source: "window.__moved = 0; new PerformanceObserver((list) => { for (const e of list.getEntries()) if (!e.hadRecentInput) window.__moved += e.value; }).observe({ type: 'layout-shift', buffered: true });",
  });
  const sizes = [
    [390, 844, true],
    [375, 667, true],
    [360, 900, true],
    [320, 568, true],
    [820, 1180, false],
    [844, 390, true],
    [1280, 900, false],
    [1440, 900, false],
  ];
  for (const scheme of ["light", "dark"]) {
    await page.scheme(scheme);
    for (const [width, height, mobile] of sizes) {
      const at = `${width}x${height} ${scheme}`;
      await page.size(width, height, mobile);
      await page.goto("/", { hard: true, delay: 700 });
      const m = await page.eval(`(() => {
        const box = (e) => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) }; };
        const q = (s) => box(document.querySelector(s));
        const art = document.querySelector('.hero-art').getBoundingClientRect();
        // The box around each face in scene.webp (1921 x 819), measured in the picture from the hair to the chin.
        const face = (left, top, right, bottom) => ({ left: Math.round(art.left + (art.width * left) / 1921), right: Math.round(art.left + (art.width * right) / 1921), top: Math.round(art.top + (art.height * top) / 819), bottom: Math.round(art.top + (art.height * bottom) / 819) });
        return {
          vw: innerWidth, vh: innerHeight, moved: window.__moved,
          overflow: document.documentElement.scrollWidth - innerWidth,
          theme: document.documentElement.dataset.theme,
          floating: [...document.querySelectorAll('.nh, .nh *')].filter((e) => ['fixed', 'sticky'].includes(getComputedStyle(e).position)).map((e) => e.className || e.tagName),
          h1: q('.hero h1'), first: q('.hero a[data-next]'), second: q('.hero-actions a[href="/demo/try"]'), hero: q('.hero'), steps: q('#steps'),
          nani: face(1290, 100, 1665, 420), meera: face(1015, 240, 1290, 490),
          rows: new Set([...document.querySelectorAll('.walk > li')].map((e) => Math.round(e.getBoundingClientRect().top))).size,
        };
      })()`);
      const seen = (box) => box.top >= 0 && box.bottom <= m.vh && box.left >= 0 && box.right <= m.vw;
      check(`${at}: nothing is wider than the screen, floats, or moves while loading`, m.vw === width && m.overflow <= 0 && m.floating.length === 0 && m.moved < 0.02 && m.theme === scheme, JSON.stringify(m));
      check(`${at}: heading and first button show without scrolling`, seen(m.h1) && seen(m.first), JSON.stringify(m));
      if (width === 390) {
        const faces = [m.nani, m.meera].every((face) => seen(face) && face.top > m.second.bottom);
        check(`${at}: both buttons and both faces show without scrolling`, seen(m.second) && faces, JSON.stringify(m));
      }
      if (width === 1440) check(`${at}: the title of the five steps peeks in`, m.steps.top < m.vh - 20, JSON.stringify(m.steps));
      const rows = width < 768 ? 5 : width < 1024 ? 2 : 1;
      if (width !== 844) check(`${at}: the five steps stand in ${rows} row${rows > 1 ? "s" : ""}`, m.rows === rows, String(m.rows));

      await page.eval("window.scrollTo(0, document.documentElement.scrollHeight)");
      await sleep(350);
      const links = await page.eval(`[...document.querySelectorAll('footer a')].map((a) => {
        const r = a.getBoundingClientRect();
        const on = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return { text: a.textContent.trim(), clear: r.top >= 0 && r.bottom <= innerHeight && Boolean(on && (a === on || a.contains(on))) };
      })`);
      const wanted = ["For your own family", "Questions", "Privacy", "Code"];
      check(`${at}: all footer links are there and free to tap`, wanted.every((name) => links.some((link) => link.text === name)) && links.every((link) => link.clear), JSON.stringify(links));
    }
  }
  await page.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: watch.result.identifier });
  await page.scheme("light");

  // Keyboard focus brings each item into view, with a ring around it.
  await page.size(390, 844, true);
  await page.goto("/", { hard: true, delay: 800 });
  for (const selector of ['a[href="/demo/draw"]', "details summary", 'footer a[href="/privacy"]']) {
    await page.eval(`document.querySelector(${JSON.stringify(selector)}).focus()`);
    await sleep(350);
    const f = await page.eval("(() => { const r = document.activeElement.getBoundingClientRect(); return { text: document.activeElement.textContent.trim().slice(0, 30), top: r.top, bottom: r.bottom, vh: innerHeight }; })()");
    check(`focused ${selector} is in view`, f.bottom <= f.vh && f.top >= 0, JSON.stringify(f));
  }

  console.log("\n7. The screens that changed most, in three sizes");
  const three = [
    [390, 844, true],
    [820, 1180, false],
    [1440, 900, false],
  ];
  for (const [width, height, mobile] of three) {
    await page.size(width, height, mobile);
    for (const [path, words] of [
      ["/demo/call", "Somebody near me"],
      ["/demo/story", "Read the cards"],
      ["/demo/try", "Use my voice"],
    ]) {
      await page.goto(path, { hard: true, delay: 700 });
      const m = await page.eval(`(() => {
        const e = [...document.querySelectorAll('a, button')].find((one) => one.textContent.includes(${JSON.stringify(words)}));
        const r = e?.getBoundingClientRect();
        return { overflow: document.documentElement.scrollWidth - innerWidth, top: r?.top, bottom: r?.bottom, vh: innerHeight };
      })()`);
      check(`${width}x${height} ${path}: "${words}" shows without scrolling`, m.overflow <= 0 && m.top >= 0 && m.bottom <= m.vh, JSON.stringify(m));
    }
  }
  check("no errors in the responsive run", page.errors.length === 0, page.errors.join(" | ").slice(0, 500));

  console.log("\n8. The front page up close: table, titles, tiles, footer and what it loads");
  await page.send("Network.setCacheDisabled", { cacheDisabled: true });
  for (const [width, height, mobile] of three) {
    const phone = width < 640;
    const at = `${width}x${height}`;
    await page.size(width, height, mobile);
    await page.goto("/", { hard: true, delay: 1500 });
    const loaded = await page.eval(`(() => {
      const all = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')];
      return { kb: Math.round(all.reduce((sum, e) => sum + e.transferSize, 0) / 1024), files: all.map((e) => new URL(e.name).pathname).filter((path) => path.startsWith('/nearhome/')) };
    })()`);
    console.log(`       ${at}: ${loaded.kb} KB loaded, page ${await page.eval("document.documentElement.scrollHeight")} pixels high`);
    if (phone) check(`${at}: under 650 KB with an empty cache`, loaded.kb < 650, `${loaded.kb} KB`);
    check(`${at}: loads neither the sheets of pictures nor a font for another script`, loaded.files.length > 0 && !loaded.files.some((path) => /(pages|faces)\.webp|devanagari|tamil|bengali/.test(path)), JSON.stringify(loaded.files));
    const scenes = loaded.files.filter((path) => /scene/.test(path));
    check(`${at}: loads one evening picture, the right one`, new Set(scenes).size === 1 && scenes[0] === (phone ? "/nearhome/scene-phone.webp" : "/nearhome/scene.webp"), JSON.stringify(scenes));
    const m = await page.eval(`(() => {
      const box = (e) => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height }; };
      const lines = (e) => new Set([...(() => { const range = document.createRange(); range.selectNodeContents(e); return range.getClientRects(); })()].map((r) => Math.round(r.top / 8))).size;
      const space = (row, e) => { const range = document.createRange(); range.selectNodeContents(e); const [r, t] = [row.getBoundingClientRect(), range.getBoundingClientRect()]; return [t.top - r.top, r.bottom - t.bottom].map(Math.round); };
      const last = (e) => { const range = document.createRange(); range.selectNodeContents(e); const all = [...range.getClientRects()]; return all.at(-1).width / Math.max(...all.map((r) => r.width)); };
      const rows = [...document.querySelectorAll('.uses tbody tr:not(.uses-group)')].map((row) => {
        const [name, text, link] = [row.children[0], row.children[1], row.children[2].firstElementChild];
        return { height: row.getBoundingClientRect().height, lines: lines(text), space: space(row, text), under: link.getBoundingClientRect().top >= text.getBoundingClientRect().bottom - 1, right: text.getBoundingClientRect().left > name.getBoundingClientRect().left + 40, tap: link.getBoundingClientRect().height };
      });
      const card = document.querySelector('.uses-card');
      return {
        rows, intro: last(card.previousElementSibling), table: box(card), wide: card.scrollWidth - card.clientWidth, font: parseFloat(getComputedStyle(document.querySelector('.uses td')).fontSize),
        title: lines(document.querySelector('#steps span')), rays: [...document.querySelectorAll('#steps svg')].filter((e) => e.getClientRects().length).length,
        tiles: [...document.querySelectorAll('section[aria-labelledby="languages"] li a')].map((e) => Math.round(e.getBoundingClientRect().height)),
        footer: [...document.querySelectorAll('footer li')].map((e) => Math.round(e.getBoundingClientRect().top)),
      };
    })()`);
    check(`${at}: the table has eleven rows, text of 17 pixels or more, and no sideways scroll`, m.rows.length === 11 && m.font >= 17 && m.wide <= 0 && m.table.width <= 1026, JSON.stringify(m));
    check(`${at}: every link in the table is at least 40 pixels high`, m.rows.every((row) => row.tap >= 39.5), JSON.stringify(m.rows));
    if (phone) check(`${at}: product left, what it does right, the link under it`, m.rows.every((row) => row.right && row.under), JSON.stringify(m.rows));
    if (!phone) check(`${at}: the same space above and below the text in every row`, m.rows.every(({ space: [above, below] }) => above >= 9 && Math.abs(above - below) <= 2) && Math.max(...m.rows.map((row) => row.space[0])) - Math.min(...m.rows.map((row) => row.space[0])) <= 3, JSON.stringify(m.rows));
    check(`${at}: the line over the table leaves no word alone`, m.intro > 0.5, String(m.intro));
    if (width === 1440) check(`${at}: each row of the table is one line`, m.rows.every((row) => row.lines === 1 && row.height < 56), JSON.stringify(m.rows));
    check(`${at}: "One story, five steps" is one line, with rays only from the tablet on`, m.title === 1 && m.rays === (phone ? 0 : 2), `${m.title} lines, ${m.rays} rays`);
    if (phone) check(`${at}: a story tile is about 230 pixels high`, m.tiles.length === 6 && Math.max(...m.tiles) <= 275, JSON.stringify(m.tiles));
    check(`${at}: the footer links stand in ${phone ? "two rows of two" : "one row"}`, new Set(m.footer).size === (phone ? 2 : 1), JSON.stringify(m.footer));
  }
  await page.send("Network.setCacheDisabled", { cacheDisabled: false });

  console.log("\n9. The walk's screens up close");
  page.errors = [];
  const over = "document.documentElement.scrollHeight - innerHeight";
  for (const [width, height, mobile] of three) {
    const at = `${width}x${height}`;
    await page.size(width, height, mobile);
    for (const path of ["/demo/story", "/demo/stories/monkey/story", "/demo/bedtime", "/demo/stories/monkey/bedtime"]) {
      await page.goto(path, { hard: true, delay: 700 });
      const more = await page.eval(over);
      check(`${at} ${path}: fits the screen without scrolling`, more <= 0, `${more} pixels more`);
      const night = path.endsWith("/bedtime");
      check(`${at} ${path}: the light and dark switch ${night ? "stays away in the dark" : "is there"}`, (await page.eval("Boolean(document.querySelector('[data-theme-toggle]')?.offsetParent)")) === !night);
    }
    await page.goto("/demo/story", { hard: true, delay: 700 });
    check(`${at} /demo/story: one note under the cards`, await page.eval("(document.body.innerText.match(/by Sarvam/g) || []).length === 1"));

    await page.goto("/demo/call", { hard: true, delay: 700 });
    if (width === 1440) {
      const [heading, questions] = [await page.rect("h1"), await page.rect('section[aria-labelledby="what-to-ask"]')];
      check(`${at} /demo/call: the questions begin level with "Call Nani"`, Math.abs(heading.top - questions.top) <= 6, `${heading.top} and ${questions.top}`);
    }

    const choices = "[...document.querySelectorAll('ul[aria-labelledby=who-can-be] > li')].map((e) => { const r = e.getBoundingClientRect(); return { title: e.querySelector('.font-heading').textContent, top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), width: Math.round(r.width) }; })";
    const stack = await page.eval(choices);
    // Without the settings of the practice there are two.
    check(`${at} /demo/call: the choices stand under each other, equally wide, without scrolling`, stack.length >= 2 && stack.every((one, i) => one.width === stack[0].width && one.left === stack[0].left && one.bottom <= height && (!i || one.top >= stack[i - 1].bottom)), JSON.stringify(stack));
    await page.eval("document.querySelector('details summary').focus()");
    await page.key("Enter");
    await sleep(300);
    const how = await page.eval("({ open: document.querySelector('details').open, steps: document.querySelectorAll('details li').length, dials: document.querySelectorAll('a[href^=\"tel:\"], main input').length, over: document.documentElement.scrollWidth - innerWidth })");
    check(`${at} /demo/call: a key opens the three steps for a button phone, and nothing dials`, how.open && how.steps === 3 && how.dials === 0 && how.over <= 0, JSON.stringify(how));

    await page.goto("/demo/try", { hard: true, delay: 700 });
    const t = await page.eval(`(() => {
      const of = (words) => [...document.querySelectorAll('h2, button')].find((e) => e.textContent.includes(words)).getBoundingClientRect();
      const [voice, sample, notes] = [of('Use my voice'), of('sample recording'), of('Before you start')];
      return { voice: voice.top, right: sample.right, notes: notes.top, notesLeft: notes.left, notesWidth: notes.width, two: sample.right - voice.left };
    })()`);
    check(`${at} /demo/try: the two choices come first and are larger than the small print`, width === 1440 ? t.notesLeft > t.right && t.two > t.notesWidth : t.voice < t.notes, JSON.stringify(t));

    await page.goto("/demo/book", { hard: true, delay: 1200 });
    const books = await page.eval(`[...document.querySelectorAll('main ul > li')].filter((e) => e.querySelector('h2')).map((e) => { const r = e.getBoundingClientRect(); return { title: e.querySelector('h2').textContent, english: e.querySelector('h2 + p[lang="en"]')?.textContent, top: Math.round(r.top), left: Math.round(r.left) }; })`);
    const across = width < 768 ? 1 : width < 1280 ? 2 : 3;
    check(`${at} /demo/book: ${across} beside each other, read from left to right`, books.length === 6 && books.every((book, i) => (i % across ? book.top === books[i - 1].top && book.left > books[i - 1].left : i === 0 || book.top > books[i - 1].top)), JSON.stringify(books));
    check(`${at} /demo/book: all six titles have their English under them`, books.filter((book) => book.english).length === 6, JSON.stringify(books));

    await page.goto("/demo/grown-ups", { hard: true, delay: 700 });
    const g = await page.eval(`(() => ({ hear: document.querySelector('button[aria-label="Hear Nani"]').getBoundingClientRect().top, before: [...document.querySelectorAll('main p.text-soft')].filter((e) => e.textContent.length > 40).map((e) => e.getBoundingClientRect().top), main: [...document.querySelectorAll('main .btn-grape')].map((e) => e.textContent.trim()) }))()`);
    check(`${at} /demo/grown-ups: no note stands before the message, and "Call now" is the one main button`, g.before.every((top) => top > g.hear) && g.main.join() === "Call now", JSON.stringify(g));
  }

  // The call's screens in the small and low sizes, in both themes. The line to the other phone stays closed.
  await page.blocked(["*supabase*"]);
  page.collect = false;
  for (const scheme of ["light", "dark"]) {
    await page.scheme(scheme);
    for (const [width, height, mobile] of sizes) {
      const at = `${width}x${height} ${scheme}`;
      await page.size(width, height, mobile);
      for (const path of ["/demo/call", "/demo/stories/elephants/call", "/demo/ring", "/demo/ring?mine", "/demo/ring#0b5c7c0e-6d1f-4a55-9d3b-2f8f0c1d2e3f"]) {
        await page.goto(path, { hard: true, delay: 500 });
        const m = await page.eval("({ over: document.documentElement.scrollWidth - innerWidth, first: [...document.querySelectorAll('main a, main button')].find((e) => /Somebody near me|^Call /.test(e.textContent.trim()))?.getBoundingClientRect().bottom, vh: innerHeight })");
        check(`${at} ${path}: nothing is wider than the screen`, m.over <= 0, JSON.stringify(m));
        if (path.includes("/call") || path.includes("#")) check(`${at} ${path}: the first choice shows without scrolling`, m.first <= m.vh, JSON.stringify(m));
      }
    }
  }
  await page.scheme("light");
  await page.blocked([]);
  page.collect = true;

  await page.size(390, 844, true);
  await page.goto("/demo/bedtime", { hard: true, delay: 900 });
  const quiet = "[...document.querySelectorAll('header, nav')].map((e) => Number(getComputedStyle(e).opacity)).join()";
  check("bedtime: the logo and the steps show before the story", (await page.eval(quiet)) === "1,1", await page.eval(quiet));
  await page.click('button[aria-label="Listen to Nani"]');
  await sleep(6500);
  check("bedtime: they are gone while the voice plays", (await page.eval(quiet)) === "0,0", await page.eval(quiet));
  await page.eval("document.activeElement?.blur()");
  await page.key("Tab");
  await sleep(900);
  check("bedtime: a key brings them back", (await page.eval(quiet)) === "1,1", await page.eval(quiet));
  await sleep(6000);
  check("bedtime: then they go again", (await page.eval(quiet)) === "0,0", await page.eval(quiet));
  await page.click('button[aria-label="Pause the story"]');
  await sleep(900);
  check("bedtime: the first tap only brings them back", (await page.eval(quiet)) === "1,1" && (await page.eval("!document.querySelector('audio').paused")), await page.eval(quiet));
  await page.click('button[aria-label="Pause the story"]');
  await sleep(6500);
  check("bedtime: they stay while the story is paused", (await page.eval(quiet)) === "1,1" && (await page.eval("document.querySelector('audio').paused")), await page.eval(quiet));
  check("no errors on these screens", page.errors.length === 0, page.errors.join(" | ").slice(0, 500));
} catch (error) {
  failures.push("smoke stopped: " + (error?.stack || error));
  console.error(error);
} finally {
  try {
    page?.ws?.close();
  } catch {}
  browser.kill();
  await sleep(300);
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {}
  console.log(`\n${passed} passed, ${failures.length} failed`);
  if (failures.length) {
    console.log("Failures:\n - " + failures.join("\n - "));
    process.exit(1);
  }
  process.exit(0);
}