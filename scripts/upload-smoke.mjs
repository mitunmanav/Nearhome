/**
 * Real-browser upload interaction checks for the public demo screens, with Node and Edge's DevTools
 * protocol. No new packages, no paid calls, no signs in, no database writes.
 * Start the built site first (npm run build && npm start -- -p 4321), then:
 *   node scripts/upload-smoke.mjs http://127.0.0.1:4321
 * It picks temporary files through real <input type="file"> elements, checks clear limits and
 * validation messages, checks local preview before any send, checks the cleaned recipe JPEG is
 * at most 2 MiB with no EXIF metadata, and asserts nothing was sent to /api/try*.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const base = (process.argv[2] || process.env.BASE_URL || "http://127.0.0.1:3000").replace(/\/+$/, "");
const edge =
  [process.env.EDGE_PATH, "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(
    (path) => path && existsSync(path),
  ) || "msedge";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** 16-bit mono PCM WAV with a quiet tone, readable by the browser's audio decoder. */
function wav(seconds, rate = 16_000) {
  const samples = Math.round(seconds * rate);
  const data = Buffer.alloc(samples * 2);
  for (let i = 0; i < samples; i++) data.writeInt16LE(Math.round(Math.sin((i / rate) * 440 * Math.PI * 2) * 500), i * 2);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

class Page {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.events = [];
    this.errors = [];
    this.requests = [];
    ws.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (message.id && this.pending.has(message.id)) {
        this.pending.get(message.id)(message);
        this.pending.delete(message.id);
        return;
      }
      if (!message.method) return;
      this.events.push(message.method);
      if (message.method === "Network.requestWillBeSent") this.requests.push({ url: message.params.request.url, method: message.params.request.method });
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

  async goto(url) {
    this.events = [];
    this.requests = [];
    this.errors = [];
    await this.send("Page.navigate", { url: url.startsWith("http") ? url : base + url });
    for (let i = 0; i < 120 && !this.events.includes("Page.loadEventFired"); i++) await sleep(80);
    await sleep(550);
  }

  async pick(selector, path) {
    const doc = await this.send("DOM.getDocument", { depth: -1 });
    const found = await this.send("DOM.querySelector", { nodeId: doc.result.root.nodeId, selector });
    if (!found.result?.nodeId) throw new Error("No file input: " + selector);
    await this.send("DOM.setFileInputFiles", { nodeId: found.result.nodeId, files: [path] });
  }

  async waitFor(text, ms = 7000) {
    for (let i = 0; i < ms / 100; i++) {
      if (await this.eval("document.body.innerText.includes(" + JSON.stringify(text) + ")")) return true;
      await sleep(100);
    }
    return false;
  }

  async waitForSelector(selector, ms = 7000) {
    for (let i = 0; i < ms / 100; i++) {
      if (await this.eval("Boolean(document.querySelector(" + JSON.stringify(selector) + "))")) return true;
      await sleep(100);
    }
    return false;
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

const port = 14000 + Math.floor(Math.random() * 10000);
const profile = mkdtempSync(join(tmpdir(), "nearhome-upload-smoke-"));
const temp = mkdtempSync(join(tmpdir(), "nearhome-upload-files-"));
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

let ws;
try {
  // Build the temporary files.
  const files = {
    bigWav: join(temp, "big.wav"),
    shortWav: join(temp, "short.wav"),
    longWav: join(temp, "long.wav"),
    validWav: join(temp, "valid.wav"),
    fakeMp3: join(temp, "fake.mp3"),
    emptyWav: join(temp, "empty.wav"),
    notes: join(temp, "notes.txt"),
    bigJpg: join(temp, "big.jpg"),
    emptyJpg: join(temp, "empty.jpg"),
    validJpg: join(temp, "recipe-noise.jpg"),
  };
  writeFileSync(files.bigWav, wav(60)); // ~1.92 MB > 1.5 MB
  writeFileSync(files.shortWav, wav(2));
  writeFileSync(files.longWav, wav(29)); // 928 KB, under size cap
  writeFileSync(files.validWav, wav(6));
  writeFileSync(files.fakeMp3, Buffer.from("not really audio"));
  writeFileSync(files.emptyWav, Buffer.alloc(0));
  writeFileSync(files.notes, "hello");
  writeFileSync(files.bigJpg, Buffer.alloc(12 * 1024 * 1024 + 1));
  writeFileSync(files.emptyJpg, Buffer.alloc(0));

  let target;
  for (let i = 0; i < 120 && !target; i++) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      target = targets.find((one) => one.type === "page");
    } catch {}
    if (!target) await sleep(150);
  }
  if (!target) throw new Error("Could not reach Edge on port " + port);
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve) => ws.addEventListener("open", resolve, { once: true }));
  const page = new Page(ws);
  await page.send("Page.enable");
  await page.send("Runtime.enable");
  await page.send("Log.enable");
  await page.send("Network.enable");
  await page.send("DOM.enable");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

  // Generate a dense, high-quality JPEG with writing somewhere. Real browser canvas makes it.
  await page.goto("about:blank");
  const base64 = await page.eval(`(async () => {
    const c = document.createElement("canvas");
    c.width = 3000;
    c.height = 2000;
    const g = c.getContext("2d");
    const img = g.createImageData(c.width, c.height);
    let seed = 123456789;
    for (let i = 0; i < img.data.length; i += 4) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      img.data[i] = seed & 255;
      img.data[i + 1] = (seed >> 8) & 255;
      img.data[i + 2] = (seed >> 16) & 255;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    g.fillStyle = "#fff";
    g.fillRect(200, 300, 2200, 1100);
    g.fillStyle = "#111";
    g.font = "bold 120px serif";
    g.fillText("Recipe: 2 cups rice, 1 tsp salt", 300, 560);
    g.fillText("Boil 10 minutes. Serve hot.", 300, 800);
    const blob = await new Promise((resolve) => c.toBlob(resolve, "image/jpeg", 0.96));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let text = "";
    for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(text);
  })()`);
  writeFileSync(files.validJpg, Buffer.from(base64, "base64"));
  const generated = statSync(files.validJpg).size;
  check("test photo is a large input over 2 MiB and under 12 MiB", generated > 2 * 1024 * 1024 && generated < 12 * 1024 * 1024, String(generated));

  console.log("\n1. Visitor story upload (/demo/try)");
  await page.goto("/demo/try");
  const tryText = await page.eval("document.body.innerText");
  check("story limits are shown before choosing a file", /MP3, M4A, WAV, WebM or Ogg, 5–28 seconds, up to 1.5 MB/.test(tryText));
  check("a file picker is visible", await page.eval('document.querySelectorAll(\'input[type="file"]\').length === 1'));
  await page.pick('input[type="file"]', files.bigWav);
  check("too large audio is refused before decode", await page.waitFor("larger than 1.5 MB"));
  check("no preview before a valid choice", (await page.eval('document.querySelectorAll("audio").length')) === 0);
  await page.pick('input[type="file"]', files.shortWav);
  check("short audio is refused actionably", await page.waitFor("shorter than 5 seconds"));
  await page.pick('input[type="file"]', files.longWav);
  check("long audio is refused actionably", await page.waitFor("longer than 28 seconds"));
  await page.pick('input[type="file"]', files.fakeMp3);
  check("bogus audio is refused after decode", await page.waitFor("couldn't be opened as audio"));
  await page.pick('input[type="file"]', files.notes);
  check("unsupported audio type is refused before decode", await page.waitFor("Choose an MP3, M4A, WAV, WebM or Ogg audio file"));
  await page.pick('input[type="file"]', files.emptyWav);
  check("empty audio is refused", await page.waitFor("That file is empty"));
  await page.pick('input[type="file"]', files.validWav);
  check("valid audio shows a preview before send", await page.waitForSelector("audio"));
  check("preview has a local audio player and send button", await page.eval('document.querySelectorAll("audio").length >= 1 && document.querySelector("audio").src.startsWith("blob:") && [...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Make my cards")'));
  await sleep(400);
  check("valid audio was not sent by itself", page.requests.filter((r) => r.url.includes("/api/try")).length === 0);

  console.log("\n2. Visitor recipe upload (/demo/recipe)");
  await page.goto("/demo/recipe");
  const recipeText = await page.eval("document.body.innerText");
  check("recipe limits are shown before choosing a photo", /JPEG, PNG, WebP or HEIC, up to 12 MB/.test(recipeText));
  check("camera and existing-photo choices both exist", await page.eval('document.querySelectorAll(\'input[type="file"]\').length === 2 && document.querySelectorAll(\'input[type="file"][capture="environment"]\').length === 1'));
  const choose = 'input[type="file"]:not([capture])';
  await page.pick(choose, files.bigJpg);
  check("too large photo is refused before decode", await page.waitFor("larger than 12 MB"));
  check("no recipe preview after a failed choice", (await page.eval('document.querySelectorAll(\'img[alt="Your recipe"]\').length')) === 0);
  await page.pick(choose, files.notes);
  check("unsupported photo type is refused before decode", await page.waitFor("Choose a photo file: JPEG, PNG, WebP or HEIC"));
  await page.pick(choose, files.emptyJpg);
  check("empty photo is refused", await page.waitFor("That file is empty"));
  await page.pick(choose, files.validJpg);
  check("valid photo shows a preview before send", await page.waitForSelector('img[alt="Your recipe"]', 15_000));
  check("recipe preview image has a send button", await page.eval('document.querySelectorAll(\'img[alt="Your recipe"]\').length === 1 && [...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Make cooking cards")'));
  const prepared = await page.eval(`(async () => {
    const img = document.querySelector('img[alt="Your recipe"]');
    if (!img) return null;
    const blob = await (await fetch(img.src)).blob();
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let latin = "";
    const head = bytes.subarray(0, Math.min(bytes.length, 4096));
    for (let i = 0; i < head.length; i++) latin += String.fromCharCode(head[i]);
    return { size: blob.size, type: blob.type, marker: [bytes[0], bytes[1], bytes[2]], hasExif: latin.includes("Exif"), width: img.naturalWidth, height: img.naturalHeight };
  })()`);
  check("cleaned recipe JPEG is under 2 MiB", prepared && prepared.size > 0 && prepared.size <= 2 * 1024 * 1024, JSON.stringify(prepared));
  check("cleaned recipe is JPEG with no EXIF header", prepared && prepared.type === "image/jpeg" && prepared.marker[0] === 0xff && prepared.marker[1] === 0xd8 && prepared.hasExif === false, JSON.stringify(prepared));
  check("cleaned recipe image is legible in size", prepared && prepared.width >= 1000 && prepared.height >= 600, JSON.stringify(prepared));
  check("input photo was larger than the uploaded JPEG", prepared && generated > prepared.size, JSON.stringify({ generated, prepared }));
  await sleep(400);
  check("valid recipe was not sent by itself", page.requests.filter((r) => r.url.includes("/api/try")).length === 0);
  check("no visitor media upload went to Supabase storage", page.requests.filter((r) => /supabase|storage\/v1|\/storage\/object/.test(r.url)).length === 0);
  check("no browser runtime errors on the upload flows", page.errors.length === 0, page.errors.slice(0, 2).join(" | "));
} catch (error) {
  failures.push(String(error));
  console.log("  FAIL " + String(error));
} finally {
  try {
    ws?.close();
  } catch {}
  browser.kill();
  await sleep(300);
  rmSync(profile, { recursive: true, force: true });
  rmSync(temp, { recursive: true, force: true });
}

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) {
  for (const failure of failures) console.log(" - " + failure);
  process.exit(1);
}
