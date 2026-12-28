// Makes NEARHOME_SECRET, puts it on the Windows clipboard without showing it, and prints only
// the safe hash of the resulting gate key. After Enter the clipboard holds the token of the phone
// helper, made from the same secret, and it isn't shown either. Run with: npm run secret
import { spawnSync } from "node:child_process";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { pathToFileURL } from "node:url";

export const GATE_LABEL = "nearhome database gate v1";
export const PHONE_LABEL = "nearhome phone helper v1";

export const makeSecret = () => randomBytes(32).toString("base64url");

export const gateKeyFrom = (secret) => createHmac("sha256", secret).update(GATE_LABEL).digest("hex");

/** The same value the server stores as gate_hash, which is safe to show. */
export const gateHashFrom = (secret) => createHash("sha256").update(gateKeyFrom(secret)).digest("hex");

/** The same token the server expects from the two tools of Asha, the phone helper. */
export const phoneTokenFrom = (secret) => createHmac("sha256", secret).update(PHONE_LABEL).digest("hex");

function toClipboard(text) {
  const copied = spawnSync("clip.exe", [], { input: text });
  return !copied.error && copied.status === 0;
}

async function waitForEnter(question) {
  const lines = createInterface({ input: process.stdin, output: process.stdout });
  await lines.question(question);
  lines.close();
}

/** Both steps. What it needs from the computer comes in from outside, so that a test can watch every word it says. */
export async function giveSecrets({ secret = makeSecret(), copy = toClipboard, wait = waitForEnter, say = console.log } = {}) {
  if (!copy(secret)) return false;
  say("Paste it into Vercel as NEARHOME_SECRET, for Production");
  say(`Gate hash: ${gateHashFrom(secret)}`);
  await wait("Done? Then press Enter for the second step, the phone helper. ");
  if (!copy(phoneTokenFrom(secret))) return false;
  say("Paste it into Sarvam as the secret of the two phone tools");
  return true;
}

async function main() {
  if (process.platform !== "win32") {
    console.error("Can't copy to the clipboard on this system. Run npm run secret on Windows.");
    process.exitCode = 1;
    return;
  }
  if (await giveSecrets()) return;
  console.error("Couldn't copy to the clipboard. Try again.");
  process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
