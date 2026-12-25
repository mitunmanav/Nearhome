// Looks for secret keys in the files of this repository, before they can be pushed.
// It prints the file and the line, never what it found, because a check's output is public too.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { pathToFileURL } from "node:url";

const shapes = [
  /\bsk_[A-Za-z0-9_-]{16,}/, // Sarvam
  /\bsb_secret_[A-Za-z0-9_-]{8,}/, // Supabase, secret key
  /\bsbp_[A-Za-z0-9]{16,}/, // Supabase, access token
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  // Metered's key looks like any other word, so its name gives it away. The other names are for keys of a new shape.
  /(?:METERED_SECRET_KEY|SARVAM_API_KEY|SUPABASE_SECRET_KEY|SUPABASE_SERVICE_ROLE_KEY)["'`]?\s*[:=]\s*["'`]?[A-Za-z0-9_-]{12,}/,
  /\bsecretKey=[A-Za-z0-9_-]{12,}/,
];
const token = /\beyJ[A-Za-z0-9_-]+\.(eyJ[A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+/g;

/** An old Supabase key or somebody's sign-in. The one for browsers ("anon") may be seen. */
function isSecretToken(body) {
  try {
    return JSON.parse(Buffer.from(body, "base64url").toString()).role !== "anon";
  } catch {
    return false;
  }
}

/** The numbers of the lines that hold a key. */
export const leaksIn = (text) =>
  text.split("\n").flatMap((line, i) => (shapes.some((shape) => shape.test(line)) || [...line.matchAll(token)].some(([, body]) => isSecretToken(body)) ? [i + 1] : []));

/** Files with real settings belong on the computer and in Vercel, never here. */
export const isSettingsFile = (path) => basename(path).startsWith(".env") && basename(path) !== ".env.example";

function scan() {
  // Tracked files, and new ones that the next commit could take in.
  const list = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const found = [...new Set(list.split("\0").filter(Boolean))].flatMap((path) => {
    if (isSettingsFile(path)) return [path];
    let text;
    try {
      text = readFileSync(path, "latin1");
    } catch (error) {
      if (error.code === "ENOENT") return []; // Deleted, but not committed yet.
      throw error;
    }
    return leaksIn(text).map((line) => `${path}:${line}`);
  });
  if (!found.length) return console.log("No keys found.");
  console.error(`This looks like a secret key:\n${found.join("\n")}\nTake it out. If it was ever pushed, make a new key, because the old one is public.`);
  process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) scan();
