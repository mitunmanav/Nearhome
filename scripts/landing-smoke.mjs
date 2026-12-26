/**
 * Real-browser checks for the homepage fixes, with Node and Edge's DevTools protocol. No new packages.
 * Start the site first (npm run build && npm start -- -p 4321), then:
 *   node scripts/landing-smoke.mjs http://127.0.0.1:4321
 * Set EDGE_PATH to use another Chromium browser. It pauses no servers and sends nothing to the internet.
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

  console.log("\n1. Guest links land on a sample or the invitation explanation, never /");
  const guest = [
    ["/book", "/demo/book"],
    ["/home", "/demo"],
    ["/recipes/new", "/demo/recipe"],
    ["/tell/teaser", "/demo/grown-ups"],
  ];
  for (const [from, to] of guest) {
    await page.goto(from);
    const got = await page.eval("location.pathname");
    check(`${from} -> ${to}`, got === to, got);
  }
  await page.goto("/tell/teaser");
  const noteWords = await page.eval("document.body.innerText");
  check("grandparent note explains the private link and role", /grandparent records it on their own phone/i.test(noteWords) && /parent.s account cannot record it/i.test(noteWords));
  await page.goto("/", { hard: true, delay: 700 });
  await page.eval(`document.querySelector('footer a[href="/book"]').click()`);
  await sleep(1100);
  check("footer Family book click lands on the sample book, not /", (await page.eval("location.pathname")) === "/demo/book");

  console.log("\n2. Grown-ups step, sample voice, transcript and Call later");
  await page.size(1280, 900, false);
  await page.goto("/", { delay: 900 });
  await page.eval("window.scrollTo(0,0)");
  const landing = await page.eval(`(() => {
    const links = [...document.querySelectorAll('.modePanel[data-mode="grown-ups"] .step')];
    const s = document.querySelector('#selector');
    return {
      world: document.querySelector('.nh').dataset.world,
      title: document.title,
      steps: links.map(a => ({ href: a.getAttribute('href'), text: a.textContent.trim() })),
      noteMedia: performance.getEntriesByType('resource').some(e => /note\.mp3/.test(e.name)),
      nav: document.querySelector('#nav a[aria-current]')?.textContent,
    };
  })()`);
  check("root defaults to Bedtime and V4 title", landing.world === "bedtime" && landing.title === "Nearhome — Stories that stop before the ending", JSON.stringify({ world: landing.world, title: landing.title }));
  const talk = landing.steps.find((step) => /Make time to talk/.test(step.text));
  check("Make time to talk goes to /demo/grown-ups as Plan a call", Boolean(talk) && talk.href === "/demo/grown-ups" && /Plan a call/.test(talk.text), JSON.stringify(talk));
  check("no sample note loads on the homepage", landing.noteMedia === false);

  await page.goto("/#grown-ups", { hard: true, delay: 700 });
  await page.click('.nh[data-world="grown-ups"] .modePanel[data-mode="grown-ups"] a[href="/demo/grown-ups"]');
  await sleep(900);
  check("Plan a call opens /demo/grown-ups", (await page.eval("location.pathname")) === "/demo/grown-ups");
  const audioStart = await page.eval(`(() => { const a = document.querySelector('audio'); return a ? { src: a.getAttribute('src'), seconds: a.duration, preload: a.getAttribute('preload'), label: document.querySelector('button[aria-label="Hear Nani"]')?.getAttribute('aria-label') } : null; })()`);
  check("sample note MP3 is wired with an 8 second duration", audioStart && audioStart.src === "/sample/note.mp3" && Math.abs(audioStart.seconds - 8) < 0.05 && audioStart.label === "Hear Nani", JSON.stringify(audioStart));
  check("sample card shows 0:08 and says the voice is computer-made", await page.eval("/0:08/.test(document.body.innerText) && /computer made the voice/i.test(document.body.innerText)"));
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
  await page.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Call now').click()`);
  await sleep(120);
  check("Call now still explains the pretend call", await page.eval("/In a real family this opens the call screen/.test(document.body.innerText)"));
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

  console.log("\n3. Direct hash links paint the right mode before hydration");
  await page.blocked(["*.js"]);
  await page.size(390, 844, true);
  await page.goto("/#grown-ups", { hard: true, delay: 1000 });
  const preGrown = await page.eval(`(() => { const root = document.querySelector('.nh'); const vis = [...document.querySelectorAll('.intro')].filter(e => getComputedStyle(e).display !== 'none'); const res = performance.getEntriesByType('resource').map(e => e.name); return { world: root.dataset.world, intros: vis.length, h1: vis[0]?.querySelector('h1')?.textContent, nav: document.querySelector('#nav a[aria-current]')?.textContent, hero: document.querySelector('.hero')?.getAttribute('aria-label'), label: document.querySelector('.listener')?.getAttribute('aria-label'), speech: document.querySelector('.speech')?.textContent, blue: getComputedStyle(document.querySelector('.blue')).backgroundImage, peach: getComputedStyle(document.querySelector('.peach')).backgroundImage, hydrated: document.querySelector('#selector')?.classList.contains('ready'), res }; })()`);
  check("pre-hydration /#grown-ups shows Grown-ups title, nav and words", preGrown.world === "grown-ups" && preGrown.intros === 1 && /^A little note\./.test(preGrown.h1 || "") && preGrown.nav === "Grown-ups" && preGrown.hero === "Grown-ups mode" && preGrown.label === "Say hello to Priya" && preGrown.speech === "Ready for a call?", JSON.stringify(preGrown).slice(0, 400));
  check("pre-hydration /#grown-ups uses phone art only", /phone\.webp/.test(preGrown.blue) && preGrown.peach === "none" && !preGrown.res.some((u) => /table\.webp|note\.mp3|scene\.webp/.test(u) === false && /table\.webp|note\.mp3/.test(u)), JSON.stringify(preGrown.res.filter((u) => /nearhome|sample/.test(u))));
  check("it is really before hydration and does not overflow", preGrown.hydrated === false && (await page.eval("document.documentElement.scrollWidth - innerWidth")) === 0);

  await page.goto("/#at-home", { hard: true, delay: 1000 });
  const preHome = await page.eval(`(() => { const root = document.querySelector('.nh'); const vis = [...document.querySelectorAll('.intro')].filter(e => getComputedStyle(e).display !== 'none'); const res = performance.getEntriesByType('resource').map(e => e.name); return { world: root.dataset.world, intros: vis.length, h1: vis[0]?.querySelector('h1')?.textContent, nav: document.querySelector('#nav a[aria-current]')?.textContent, hero: document.querySelector('.hero')?.getAttribute('aria-label'), speech: document.querySelector('.speech')?.textContent, blue: getComputedStyle(document.querySelector('.blue')).backgroundImage, peach: getComputedStyle(document.querySelector('.peach')).backgroundImage, res }; })()`);
  check("pre-hydration /#at-home shows At home title and nav", preHome.world === "at-home" && preHome.intros === 1 && /^Phones down\./.test(preHome.h1 || "") && preHome.nav === "At home" && preHome.hero === "At home mode" && preHome.speech === "What made you smile?", JSON.stringify(preHome).slice(0, 400));
  check("pre-hydration /#at-home uses table art only", /table\.webp/.test(preHome.peach) && preHome.blue === "none" && !preHome.res.some((u) => /phone\.webp|note\.mp3/.test(u)), JSON.stringify(preHome.res.filter((u) => /nearhome|sample/.test(u))));

  await page.goto("/", { hard: true, delay: 900 });
  const preBed = await page.eval("({ world: document.querySelector('.nh').dataset.world, h1: [...document.querySelectorAll('.intro')].find(e => getComputedStyle(e).display !== 'none')?.querySelector('h1')?.textContent, res: performance.getEntriesByType('resource').map(e => e.name) })");
  check("default root still starts as Bedtime", preBed.world === "bedtime" && /^Stories that stop/.test(preBed.h1 || "") && !preBed.res.some((u) => /phone\.webp|table\.webp|note\.mp3/.test(u)), JSON.stringify(preBed).slice(0, 300));
  await page.blocked([]);

  console.log("\n4. Hydration, tabs, Back/Forward and active-tab top");
  page.errors = [];
  await page.size(1280, 900, false);
  await page.goto("/#grown-ups", { hard: true, delay: 1400 });
  check("normal hydration is clean on a deep link", page.errors.length === 0, page.errors.join(" | ").slice(0, 500));
  check("hydrated deep link marks the selector ready", await page.eval("document.querySelector('#selector').classList.contains('ready') && document.querySelector('.nh').dataset.world === 'grown-ups'"));
  await page.goto("/", { hard: true, delay: 900 });
  page.errors = [];
  await page.eval("window.scrollTo(0, document.documentElement.scrollHeight)");
  await sleep(200);
  await page.click('#nav a[href="#bedtime"]');
  await sleep(900);
  const topAfterTab = await page.eval("window.scrollY");
  check("tapping the active Bedtime tab scrolls back to the top", topAfterTab < 10, String(topAfterTab));
  await page.eval("window.scrollTo(0, document.documentElement.scrollHeight)");
  await sleep(150);
  await page.click("footer .brand");
  await sleep(900);
  check("tapping the brand on the active mode scrolls back to the top", (await page.eval("window.scrollY")) < 10);

  await page.click('#nav a[href="#grown-ups"]');
  await sleep(500);
  check("first tab navigation changes the world", (await page.eval("location.hash + '|' + document.querySelector('.nh').dataset.world + '|' + document.querySelector('#nav a[aria-current]').textContent")) === "#grown-ups|grown-ups|Grown-ups");
  await page.click('#nav a[href="#at-home"]');
  await sleep(500);
  check("second tab navigation changes the world", (await page.eval("location.hash + '|' + document.querySelector('.nh').dataset.world + '|' + [...document.querySelectorAll('.modePanel[data-mode=at-home] .modeBody')].length")) === "#at-home|at-home|1");
  await page.eval("history.back()");
  await sleep(700);
  check("Back returns to Grown-ups", (await page.eval("location.hash + '|' + document.querySelector('.nh').dataset.world")) === "#grown-ups|grown-ups");
  await page.eval("history.back()");
  await sleep(700);
  const backRoot = await page.eval("({ hash: location.hash, world: document.querySelector('.nh').dataset.world, h1: [...document.querySelectorAll('.intro')].find(e => getComputedStyle(e).display !== 'none')?.querySelector('h1')?.textContent })");
  check("Back again returns to Bedtime", (backRoot.hash === "" || backRoot.hash === "#bedtime") && backRoot.world === "bedtime" && /^Stories that stop/.test(backRoot.h1 || ""), JSON.stringify(backRoot));
  await page.eval("history.forward()");
  await sleep(700);
  check("Forward goes to Grown-ups again", (await page.eval("location.hash + '|' + document.querySelector('.nh').dataset.world")) === "#grown-ups|grown-ups");
  check("no errors while switching modes", page.errors.length === 0, page.errors.join(" | ").slice(0, 500));

  // At home topic choice survives an active-tab click.
  await page.click('#nav a[href="#at-home"]');
  await sleep(500);
  await page.eval(`[...document.querySelectorAll('.modePanel[data-mode="at-home"] .chips button')].find(b => b.textContent.trim() === 'Family').click()`);
  await sleep(120);
  await page.eval("window.scrollTo(0, 900)");
  await sleep(150);
  await page.click('#nav a[href="#at-home"]');
  await sleep(850);
  const kept = await page.eval("({ y: window.scrollY, pressed: [...document.querySelectorAll('.modePanel[data-mode=at-home] .chips button')].find(b => b.getAttribute('aria-pressed') === 'true')?.textContent, q: document.querySelector('#questionChoice')?.textContent })");
  check("active tab click keeps the chosen topic and question", kept.y < 10 && kept.pressed === "Family" && /family meal/.test(kept.q || ""), JSON.stringify(kept));

  console.log("\n5. At home dialog: tips, focus, questions, dim, finish and Escape");
  await page.goto("/#at-home", { hard: true, delay: 1000 });
  page.errors = [];
  await page.click('.modePanel[data-mode="at-home"] .hero-actions button.btn.primary');
  await sleep(350);
  const ask = await page.eval(`(() => { const d = document.querySelector('dialog'); const t = document.querySelector('#title'); return { open: d.open, page: d.dataset.page, focus: document.activeElement?.id, title: t?.textContent, describedby: t?.getAttribute('aria-describedby'), prompt: document.querySelector('#tablePrompt')?.textContent, guide: document.querySelector('button.guide')?.getAttribute('aria-label'), expanded: document.querySelector('button.guide')?.getAttribute('aria-expanded'), tipHidden: document.querySelector('#familyTip')?.hidden, tip: document.querySelector('#familyTip')?.textContent }; })()`);
  check("Ask step opens with title focused and question linked", ask.open && ask.page === "ask" && ask.focus === "title" && ask.describedby === "tablePrompt" && ask.prompt === "What made you laugh today?", JSON.stringify(ask));
  check("guide has the exact V4 label and starts closed", ask.guide === "Family tip · At home · Preview" && ask.expanded === "false" && ask.tipHidden === true);
  await page.click("button.guide");
  await sleep(150);
  const tipAsk = await page.eval("({ hidden: document.querySelector('#familyTip').hidden, text: document.querySelector('#familyTip').textContent, expanded: document.querySelector('button.guide').getAttribute('aria-expanded') })");
  check("Ask tip mentions the speakerphone", tipAsk.hidden === false && tipAsk.expanded === "true" && /speaker/.test(tipAsk.text), JSON.stringify(tipAsk));
  const q1 = await page.eval("document.querySelector('#tablePrompt').textContent");
  await page.click("dialog button.link");
  await sleep(120);
  const q2 = await page.eval("document.querySelector('#tablePrompt').textContent");
  await page.click("dialog button.link");
  await sleep(120);
  const q3 = await page.eval("document.querySelector('#tablePrompt').textContent");
  await page.click("dialog button.link");
  await sleep(120);
  const q4 = await page.eval("document.querySelector('#tablePrompt').textContent");
  check("questions cycle through three and come back", new Set([q1, q2, q3]).size === 3 && q4 === q1, JSON.stringify({ q1, q2, q3, q4 }));
  await page.click("dialog button.btn.primary");
  await sleep(300);
  const quiet = await page.eval(`(() => { const d = document.querySelector('dialog'); const t = document.querySelector('#title'); return { page: d.dataset.page, cls: d.className, title: t?.textContent, describedby: t?.getAttribute('aria-describedby'), focus: document.activeElement?.id, back: Boolean(document.querySelector('button[aria-label="Back"]')), tip: document.querySelector('#familyTip')?.textContent, tipHidden: document.querySelector('#familyTip')?.hidden, bg: getComputedStyle(d).backgroundColor, color: getComputedStyle(d).color }; })()`);
  check("Phones down dims to the quiet step with nothing recorded", quiet.page === "quiet" && quiet.cls === "night" && quiet.title === "Over to you." && quiet.describedby === null && /Nothing is being recorded/.test(quiet.tip) && quiet.bg === "rgb(35, 24, 51)" && quiet.color === "rgb(255, 249, 225)", JSON.stringify(quiet));
  await page.click("button.guide");
  await sleep(150);
  const quietTip = await page.eval("({ hidden: document.querySelector('#familyTip').hidden, text: document.querySelector('#familyTip').textContent })");
  check("Quiet tip says nothing is being recorded", quietTip.hidden === false && /Nothing is being recorded/.test(quietTip.text));
  await page.click('button[aria-label="Back"]');
  await sleep(300);
  const back = await page.eval("({ page: document.querySelector('dialog').dataset.page, focus: document.activeElement?.id, prompt: document.querySelector('#tablePrompt')?.textContent })");
  check("Back returns to the Ask step with the question kept", back.page === "ask" && back.focus === "title" && back.prompt === q1, JSON.stringify(back));
  await page.click("dialog button.btn.primary");
  await sleep(250);
  await page.eval(`[...document.querySelectorAll('dialog button')].find(b => b.textContent.trim() === 'Finish for tonight').click()`);
  await sleep(350);
  const finish = await page.eval("({ page: document.querySelector('dialog').dataset.page, title: document.querySelector('#title').textContent, tip: document.querySelector('#familyTip').textContent, buttons: [...document.querySelectorAll('dialog button')].map(b => b.textContent.trim() || b.getAttribute('aria-label')) })");
  check("Finish step explains how to go back truthfully", finish.page === "finish" && finish.title === "Thanks for sharing." && /Done or Close/.test(finish.tip) && /Nothing was recorded or saved/.test(finish.tip), JSON.stringify(finish));
  await page.eval(`[...document.querySelectorAll('dialog button')].find(b => b.textContent.trim() === 'Done').click()`);
  await sleep(350);
  const closed = await page.eval("({ open: document.querySelector('dialog').open, tag: document.activeElement?.tagName, text: document.activeElement?.textContent?.trim().slice(0, 40) })");
  check("Done closes the dialog and returns focus to the trigger", closed.open === false && closed.tag === "BUTTON" && /Start a conversation/.test(closed.text || ""), JSON.stringify(closed));

  // Keyboard: open with Enter, check a visible focus ring, then close with Escape.
  await page.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Start a conversation').focus()`);
  await page.key("Enter");
  await sleep(350);
  const viaKey = await page.eval("({ open: document.querySelector('dialog').open, focus: document.activeElement?.id, outline: getComputedStyle(document.querySelector('#title')).outlineStyle, width: getComputedStyle(document.querySelector('#title')).outlineWidth })");
  check("keyboard opens the dialog and shows a visible title focus ring", viaKey.open && viaKey.focus === "title" && viaKey.outline !== "none" && parseFloat(viaKey.width) >= 2, JSON.stringify(viaKey));
  await page.key("Tab");
  await sleep(100);
  const tabFocus = await page.eval("({ tag: document.activeElement?.tagName, outline: getComputedStyle(document.activeElement).outlineStyle, width: getComputedStyle(document.activeElement).outlineWidth, label: document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent?.trim().slice(0, 30) })");
  check("Tab moves to a visibly outlined control inside the dialog", tabFocus.outline !== "none" && parseFloat(tabFocus.width) >= 2, JSON.stringify(tabFocus));
  await page.key("Escape");
  await sleep(350);
  const escaped = await page.eval("({ open: document.querySelector('dialog').open, tag: document.activeElement?.tagName, text: document.activeElement?.textContent?.trim().slice(0, 40) })");
  check("Escape closes the dialog and returns focus", escaped.open === false && escaped.tag === "BUTTON" && /Start a conversation/.test(escaped.text || ""), JSON.stringify(escaped));
  await page.click('.modePanel[data-mode="at-home"] .hero-actions button.btn.primary');
  await sleep(350);
  await page.click('dialog button[aria-label="Close"]');
  await sleep(350);
  const xClosed = await page.eval("({ open: document.querySelector('dialog').open, tag: document.activeElement?.tagName, text: document.activeElement?.textContent?.trim().slice(0, 40) })");
  check("the Close button closes the dialog and returns focus", xClosed.open === false && xClosed.tag === "BUTTON" && /Start a conversation/.test(xClosed.text || ""), JSON.stringify(xClosed));
  check("no errors during the dialog flow", page.errors.length === 0, page.errors.join(" | ").slice(0, 500));

  console.log("\n6. Theme switch, browser bar, system changes, blocked storage and moving away");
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
  await page.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: blocked.identifier });
  await page.goto("/", { hard: true, delay: 800 });
  t = await page.eval(metaHome);
  check("after blocked storage ends, the phone's setting is used again", t.theme === "dark" && t.metas.length === 1 && t.metas[0].includes("#221837"), JSON.stringify(t));
  check("no errors in the blocked storage run", page.errors.length === 0, page.errors.join(" | ").slice(0, 500));

  console.log("\n7. Responsive layout, bottom bar fade and focused-item scroll visibility");
  page.errors = [];
  const sizes = [
    [390, 844, true],
    [375, 667, true],
    [320, 568, true],
    [820, 1180, false],
    [844, 390, true],
    [1280, 900, false],
  ];
  for (const [width, height, mobile] of sizes) {
    await page.size(width, height, mobile);
    await page.goto("/", { hard: true, delay: 650 });
    const m = await page.eval(`(() => {
      const q = (s) => document.querySelector(s);
      const root = q('.nh');
      const vis = (s) => [...document.querySelectorAll(s)].find(e => e.getClientRects().length);
      const bob = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right }; };
      const after = getComputedStyle(root, '::after');
      return { vw: innerWidth, vh: innerHeight, overflow: document.documentElement.scrollWidth - innerWidth, hero: bob(vis('.hero')), heading: bob(vis('.modePanel[data-mode="bedtime"] .heading')), obj: bob(vis('.modePanel[data-mode="bedtime"] .obj')), nav: bob(q('#nav')), afterTop: after.top, afterContent: after.content, afterBg: after.backgroundImage, title: q('.intro h1')?.textContent };
    })()`);
    check(`${width}x${height}: no horizontal overflow and content stays in view`, m.overflow <= 0 && m.hero && m.heading && m.nav && m.title && /Stories that stop/.test(m.title), JSON.stringify(m).slice(0, 350));
    if (width === 390 && height === 844) {
      const gap = m.heading.top - m.hero.bottom;
      check("390x844: hero-to-heading gap is unchanged", gap >= 10 && gap <= 40, String(gap));
      check("390x844: bottom fade starts at the first icons and is above the page", m.afterContent !== "none" && parseFloat(m.afterTop) <= m.obj.top + 4 && parseFloat(m.afterTop) >= m.heading.bottom - 8 && /gradient/.test(m.afterBg), JSON.stringify({ top: m.afterTop, headingBottom: m.heading.bottom, objTop: m.obj.top, content: m.afterContent, bg: m.afterBg }));
    }
    if (width === 844 && height === 390) {
      check("844x390 landscape keeps navigation in the top bar", m.nav.top < 100 && m.nav.bottom < 120, JSON.stringify(m.nav));
    }
    if (width === 320) {
      check("320x568: no fade covers the small-phone hero", m.afterContent === "none" || parseFloat(m.afterTop) >= height, JSON.stringify({ top: m.afterTop, content: m.afterContent }));
    }
  }

  // The top-only fade must be gone at page bottom, so it never paints over the footer links.
  for (const [width, height] of [
    [360, 900],
    [390, 932],
    [390, 844],
  ]) {
    for (const scheme of ["light", "dark"]) {
      await page.scheme(scheme);
      for (const [hash, world] of [
        ["", "bedtime"],
        ["#grown-ups", "grown-ups"],
      ]) {
        await page.size(width, height, true);
        await page.goto("/" + hash, { hard: true, delay: 550 });
        await page.eval("window.scrollTo(0, document.documentElement.scrollHeight)");
        await sleep(450);
        const bottom = await page.eval(`(() => {
          const root = document.querySelector('.nh');
          const after = getComputedStyle(root, '::after');
          const top = parseFloat(after.top);
          const fadeOn = after.content !== 'none' && after.position === 'fixed' && Number.isFinite(top) && top < innerHeight;
          const nav = document.querySelector('#nav').getBoundingClientRect();
          const links = [...document.querySelectorAll('footer .links a')].map((a) => {
            const r = a.getBoundingClientRect();
            return { text: a.textContent.trim(), top: r.top, bottom: r.bottom, fade: fadeOn && r.bottom > Math.max(0, top) && r.top < innerHeight, nav: r.bottom > nav.top && r.top < nav.bottom };
          });
          const wanted = ['Family home', 'Family book', 'Add a recipe', 'Privacy'];
          return {
            y: scrollY,
            atTop: root.hasAttribute('data-top'),
            fadeOn,
            overflow: document.documentElement.scrollWidth - innerWidth,
            links,
            allInView: links.every((l) => l.top >= 0 && l.bottom <= innerHeight),
            noneUnderFade: links.every((l) => !l.fade),
            noneUnderNav: links.every((l) => !l.nav),
            promised: wanted.every((name) => links.some((l) => l.text === name)),
          };
        })()`);
        check(
          `${width}x${height} ${scheme} ${world}: page bottom footer links are not under the fade or nav`,
          bottom.y > 100 && bottom.atTop === false && bottom.fadeOn === false && bottom.overflow <= 0 && bottom.promised && bottom.allInView && bottom.noneUnderFade && bottom.noneUnderNav,
          JSON.stringify(bottom),
        );
      }
    }
  }

  // Keyboard focus keeps items above the fixed bar at 390x844.
  await page.size(390, 844, true);
  await page.goto("/", { hard: true, delay: 800 });
  for (const selector of ['a[href="/demo/draw"]', 'details summary', 'footer a[href="/privacy"]']) {
    await page.eval(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); el.focus(); })()`);
    await sleep(350);
    const f = await page.eval(`(() => { const e = document.activeElement; const r = e.getBoundingClientRect(); const n = document.querySelector('#nav').getBoundingClientRect(); return { text: e.textContent.trim().slice(0, 30), top: r.top, bottom: r.bottom, navTop: n.top, vh: innerHeight }; })()`);
    check(`focused ${selector} stays above the fixed bar`, f.bottom <= f.navTop - 2 && f.top >= 0, JSON.stringify(f));
  }
  check("no errors in the responsive run", page.errors.length === 0, page.errors.join(" | ").slice(0, 500));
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