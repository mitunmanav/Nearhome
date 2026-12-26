/**
 * Makes the voice of the sample family, once: npm run voice
 * It asks for the Sarvam key, and neither shows, saves nor prints it.
 */
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";

import { acted, join, say } from "./voice-parts.mjs";

const at = (/** @type {string} */ path) => new URL(`../${path}`, import.meta.url);
const soundPath = "public/sample/voice.wav";
const timesPath = "src/features/sample/voice.json";

/**
 * A calm Hindi storyteller, a little slower than normal. The model's name isn't public yet, so it comes
 * from outside and must never be written in this repository.
 */
const voice = { model: process.env.SARVAM_SAMPLE_MODEL, speaker: "roopa_hi_narration", language_code: "hi-IN", pace: 0.9 };

/** Reads one line without showing it. */
function askSecretly(/** @type {string} */ question) {
  const { stdin, stdout } = process;
  if (!stdin.isTTY) throw new Error("Run this in a terminal window, so that you can type the key.");
  stdout.write(question);
  stdin.setRawMode(true);
  stdin.setEncoding("utf8");
  stdin.resume();
  return /** @type {Promise<string>} */ (
    new Promise((resolve, reject) => {
      let typed = "";
      const done = () => {
        stdin.off("data", read);
        stdin.setRawMode(false);
        stdin.pause();
        stdout.write("\n");
      };
      const read = (/** @type {string} */ text) => {
        // Some terminals put marks around pasted text.
        for (const letter of text.replace(/\x1b\[20[01]~/g, "")) {
          if (letter === "\r" || letter === "\n") {
            done();
            return resolve(typed.trim());
          }
          if (letter === "\x03") {
            done();
            return reject(new Error("Stopped. Nothing was changed."));
          }
          if (letter === "\b" || letter === "\x7f") typed = typed.slice(0, -1);
          else if (letter >= " ") typed += letter;
        }
      };
      stdin.on("data", read);
    })
  );
}

/** A file is either the old one or the whole new one, never half. */
async function replace(/** @type {string} */ path, /** @type {string | Buffer} */ content) {
  await writeFile(at(`${path}.new`), content);
  await rename(at(`${path}.new`), at(path));
}

try {
  if (!voice.model) throw new Error("Set SARVAM_SAMPLE_MODEL to the model's name first, see docs/SARVAM.md.");
  const story = JSON.parse(await readFile(at("src/features/sample/story.json"), "utf8"));
  const cards = acted(story.cards.map((/** @type {{ original: string }} */ card) => card.original));
  const words = story.words.map((/** @type {{ word: string }} */ word) => word.word);

  console.log(`This makes ${cards.length} sentences and ${words.length} words with Sarvam. It can take a few minutes, and uses a little of your credit.`);
  const key = await askSecretly("Paste your Sarvam key and press Enter. It stays hidden: ");
  if (!/^[\x21-\x7e]+$/.test(key)) throw new Error("That doesn't look like a key. Nothing was changed.");

  /** @type {Buffer[]} */
  const sounds = [];
  for (const text of [...cards, ...words]) {
    sounds.push(await say(key, voice, text));
    console.log(`${sounds.length} of ${cards.length + words.length} done`);
  }

  // Only now is anything written, so a failed call leaves everything as it was.
  const { file, ...times } = join(sounds.slice(0, cards.length), sounds.slice(cards.length));
  await mkdir(at("public/sample/"), { recursive: true });
  await replace(soundPath, file);
  await replace(timesPath, `${JSON.stringify({ file: "/sample/voice.mp3", by: "computer", ...times }, null, 2)}\n`);
  console.log(`\nDone. The story is ${Math.round(times.stopAt)} seconds long. Two files changed:\n  ${soundPath}\n  ${timesPath}\nListen to all of it on /demo, because a feeling or a word can go wrong. Run this again for another try.\nThen commit both together.`);
} catch (error) {
  console.error(`\nIt didn't work. ${error instanceof Error ? error.message : "Unknown problem."}`);
  process.exitCode = 1;
}
