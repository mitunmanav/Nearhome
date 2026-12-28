/**
 * Makes the voices of the other sample stories: npm run voices
 * With ids after --, makes or remakes just those stories. It asks for the Sarvam key once.
 */
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { askSecretly } from "./ask-key.mjs";
import { join as joinSounds, say } from "./voice-parts.mjs";

const model = "bulbul:v4-flash";

/** True only when the story has a sound, every card, every word and its stop point. */
export function hasWholeVoice(story, voice) {
  return Boolean(
    voice &&
      typeof voice.file === "string" &&
      voice.file &&
      typeof voice.stopAt === "number" &&
      Number.isFinite(voice.stopAt) &&
      Array.isArray(voice.cards) &&
      voice.cards.length === story.cards.length &&
      Array.isArray(voice.words) &&
      voice.words.length === story.words.length,
  );
}

/** Ids given on the command line, or every story that has no voice yet. */
export function chooseStories(stories, voices, args = []) {
  const known = stories.map((story) => story.id);
  if (args.length) {
    const unknown = args.filter((id) => !known.includes(id));
    if (unknown.length) throw new Error(`Unknown story id${unknown.length === 1 ? "" : "s"}: ${unknown.join(", ")}. Known ids: ${known.join(", ")}.`);
    const wanted = new Set(args);
    return stories.filter((story) => wanted.has(story.id));
  }
  return stories.filter((story) => !hasWholeVoice(story, voices[story.id]));
}

/** The plain text of every sound for one story: its sentences, then its words. */
export function storySounds(story) {
  return [...story.cards.map((card) => card.original), ...story.words.map((word) => word.word)];
}

/** Bulbul v4 Flash with the speaker and language of this story. */
export function storyVoice(story) {
  return { model, speaker: story.speaker, language_code: story.language, pace: 0.9 };
}

/** A file is either the old one or the whole new one, never half. */
async function replace(path, content) {
  await writeFile(`${path}.new`, content);
  await rename(`${path}.new`, path);
}

/** Makes each chosen story as soon as it is whole, and goes on after one fails. */
export async function makeStoryVoices({
  root = fileURLToPath(new URL("../", import.meta.url)),
  args = process.argv.slice(2),
  ask = askSecretly,
  saySound = say,
  log = console.log,
  error = console.error,
} = {}) {
  const storiesPath = join(root, "src/features/sample/stories.json");
  const voicesPath = join(root, "src/features/sample/story-voices.json");
  const stories = JSON.parse(await readFile(storiesPath, "utf8"));
  let voices = {};
  try {
    voices = JSON.parse(await readFile(voicesPath, "utf8"));
  } catch (problem) {
    if (problem?.code !== "ENOENT") throw problem;
  }

  const chosen = chooseStories(stories, voices, args);
  if (!chosen.length) {
    log(args.length ? "No story to make." : "Every story already has a voice.");
    return { ok: true, made: [], failed: [] };
  }

  const allSounds = chosen.flatMap((story) => storySounds(story));
  const letters = allSounds.reduce((total, text) => total + text.length, 0);
  log(`This makes ${allSounds.length} sounds and ${letters} letters with Sarvam.`);
  const key = await ask("Paste your Sarvam key and press Enter. It stays hidden: ");
  if (!/^[\x21-\x7e]+$/.test(key)) throw new Error("That doesn't look like a key. Nothing was changed.");
  const safe = (text) => String(text).split(key).join("***");

  const made = [];
  const failed = [];
  for (const story of chosen) {
    try {
      const texts = storySounds(story);
      const voice = storyVoice(story);
      const sounds = [];
      for (const text of texts) {
        sounds.push(await saySound(key, voice, text));
        log(`${story.id}: ${sounds.length} of ${texts.length} done`);
      }
      const times = joinSounds(sounds.slice(0, story.cards.length), sounds.slice(story.cards.length));
      const folder = join(root, "public/sample/stories");
      await mkdir(folder, { recursive: true });
      const entry = {
        // The page plays the smaller MP3 of the same sound, see docs/SARVAM.md.
        file: `/sample/stories/${story.id}.mp3`,
        by: "computer",
        stopAt: times.stopAt,
        cards: times.cards,
        words: times.words,
      };
      await replace(join(folder, `${story.id}.wav`), times.file);
      voices = { ...voices, [story.id]: entry };
      await replace(voicesPath, `${JSON.stringify(voices, null, 2)}\n`);
      made.push(story.id);
      log(`${story.id}: saved public/sample/stories/${story.id}.wav. Now make ${story.id}.mp3 from it, at 64 kbit/s.`);
    } catch (problem) {
      const reason = safe(problem instanceof Error ? problem.message : "Unknown problem.");
      error(`${story.id} didn't finish: ${reason}`);
      failed.push({ id: story.id, reason });
    }
  }

  log("Listen to each one on the front page before you commit.");
  return { ok: failed.length === 0, made, failed };
}

/** Runs the script, reports failures, and gives the exit code without ever showing the key. */
export async function runStoryVoices(options = {}) {
  const error = options.error ?? console.error;
  try {
    const result = await makeStoryVoices(options);
    return result.ok ? 0 : 1;
  } catch (problem) {
    error(`\nIt didn't work. ${problem instanceof Error ? problem.message : "Unknown problem."}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await runStoryVoices();
}
