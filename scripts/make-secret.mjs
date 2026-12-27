// Makes NEARHOME_SECRET, puts it on the Windows clipboard without showing it, and prints only
// the safe hash of the resulting gate key. Run with: npm run secret
import { spawnSync } from "node:child_process";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { pathToFileURL } from "node:url";

export const GATE_LABEL = "nearhome database gate v1";

export const makeSecret = () => randomBytes(32).toString("base64url");

export const gateKeyFrom = (secret) => createHmac("sha256", secret).update(GATE_LABEL).digest("hex");

/** The same value the server stores as gate_hash, which is safe to show. */
export const gateHashFrom = (secret) => createHash("sha256").update(gateKeyFrom(secret)).digest("hex");

function main() {
  if (process.platform !== "win32") {
    console.error("Can't copy to the clipboard on this system. Run npm run secret on Windows.");
    process.exitCode = 1;
    return;
  }
  const secret = makeSecret();
  const copied = spawnSync("clip.exe", [], { input: secret });
  if (copied.error || copied.status !== 0) {
    console.error("Couldn't copy the secret to the clipboard. Try again.");
    process.exitCode = 1;
    return;
  }
  console.log("Paste it into Vercel as NEARHOME_SECRET, for Production");
  console.log(`Gate hash: ${gateHashFrom(secret)}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
