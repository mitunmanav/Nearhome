/** The steps of the sample voice that need no key and no internet, so tests can run them. */

export const rate = 24_000;
/** Seconds of quiet: between cards, between the story and the words, and after the last word. */
const gaps = { card: 0.7, story: 2, word: 0.6 };
const bytesASecond = rate * 2;

/** The bare samples of a WAV file. It must be mono, 16-bit and at our rate, or the times would be wrong. */
export function samplesOf(/** @type {Buffer} */ file) {
  if (file.toString("latin1", 0, 4) !== "RIFF" || file.toString("latin1", 8, 12) !== "WAVE") throw new Error("The answer is not a WAV sound.");
  let known = false;
  for (let at = 12; at + 8 <= file.length; ) {
    const name = file.toString("latin1", at, at + 4);
    const size = file.readUInt32LE(at + 4);
    const from = at + 8;
    if (name === "fmt ") {
      const found = [file.readUInt16LE(from + 2), file.readUInt32LE(from + 4), file.readUInt16LE(from + 14)];
      if (found.join() !== [1, rate, 16].join()) throw new Error(`The sound has an unexpected form (channels, rate, bits: ${found.join(", ")}).`);
      known = true;
    }
    if (name === "data") {
      if (!known) break;
      // A sound sent as a stream gives no real size: 0, or far too much. Then it goes to the end of the file.
      const to = size === 0 ? file.length : Math.min(from + size, file.length);
      const whole = file.subarray(from, to - ((to - from) % 2));
      if (!whole.length) throw new Error("The sound is empty.");
      return whole;
    }
    // Parts have an even length. An odd one is filled up by one byte.
    at = from + size + (size % 2);
  }
  throw new Error("The WAV sound has no samples in it.");
}

/** The model leaves up to a second of quiet around a single word. A tap on the word would then seem to do nothing. */
function withoutQuietEnds(/** @type {Buffer} */ samples) {
  const heard = (/** @type {number} */ i) => Math.abs(samples.readInt16LE(i)) > 200;
  let from = 0;
  let to = samples.length;
  while (from < to && !heard(from)) from += 2;
  while (to > from && !heard(to - 2)) to -= 2;
  if (from === to) throw new Error("The sound of a word is silent.");
  const margin = Math.round(0.05 * rate) * 2;
  return samples.subarray(Math.max(0, from - margin), Math.min(samples.length, to + margin));
}

const quiet = (/** @type {number} */ seconds) => Buffer.alloc(Math.round(seconds * rate) * 2);

function wav(/** @type {Buffer} */ samples) {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + samples.length, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // plain samples, not packed
  header.writeUInt16LE(1, 22); // one channel
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(bytesASecond, 28);
  header.writeUInt16LE(2, 32); // bytes a sample
  header.writeUInt16LE(16, 34); // bits a sample
  header.write("data", 36);
  header.writeUInt32LE(samples.length, 40);
  return Buffer.concat([header, samples]);
}

/**
 * Joins the sentences and the words into one file. The times come from the real lengths.
 * The story comes first and ends at `stopAt`, so bedtime can stop there and never reaches the words.
 */
export function join(/** @type {Buffer[]} */ cards, /** @type {Buffer[]} */ words) {
  /** @type {Buffer[]} */
  const parts = [];
  let length = 0;
  const add = (/** @type {Buffer} */ samples) => {
    const start = length / bytesASecond;
    parts.push(samples);
    length += samples.length;
    return { start: round(start), end: round(length / bytesASecond) };
  };
  const spoken = (/** @type {Buffer[]} */ sounds, /** @type {number} */ gap) =>
    sounds.map((sound, i) => {
      if (i) add(quiet(gap));
      return add(sound);
    });

  const cardTimes = spoken(cards.map(samplesOf), gaps.card);
  const stopAt = cardTimes[cardTimes.length - 1].end;
  add(quiet(gaps.story));
  const wordTimes = spoken(words.map((word) => withoutQuietEnds(samplesOf(word))), gaps.word);
  add(quiet(gaps.word));
  return { file: wav(Buffer.concat(parts)), stopAt, cards: cardTimes, words: wordTimes };
}

/** The first `seconds` of a WAV file, with its own header, for a voice clone's reference clip. */
export function beginning(/** @type {Buffer} */ file, /** @type {number} */ seconds) {
  const samples = samplesOf(file);
  const most = Math.round(seconds * rate) * 2;
  if (samples.length < most) throw new Error(`The reference sound is shorter than ${seconds} seconds.`);
  return wav(samples.subarray(0, most));
}

/**
 * How each sentence of the sample story is acted: what goes before it and after it. Only Sarvam's
 * latest TTS model knows these marks. They stay out of story.json, because the pages show that text.
 */
const feelings = [["<sad>", " [SIGH]"], ["<sad>", ""], ["<happy>", ""], ["<sad>", ""], ["<confused>", ""]];

/** The sentences with their feelings, ready for Sarvam's latest TTS model. */
export function acted(/** @type {string[]} */ sentences) {
  if (sentences.length !== feelings.length) throw new Error("The story has a new number of sentences. Give each one a feeling in scripts/voice-parts.mjs.");
  return sentences.map((sentence, i) => feelings[i][0] + sentence + feelings[i][1]);
}

const round = (/** @type {number} */ seconds) => Math.round(seconds * 1000) / 1000;

/** What went wrong, in words that help. It never holds the key or Sarvam's own text. */
const reasons = {
  400: "Sarvam did not accept the request. The voice or the model may have changed, see scripts/sample-voice.mjs.",
  402: "The Sarvam account has no credit left.",
  403: "Sarvam did not accept this key. Copy it again from the Sarvam dashboard.",
  422: "Sarvam has not switched this model on for this account. Ask Sarvam to enable it.",
  429: "Sarvam is busy, or this account sent too many requests. Wait a minute and run it again.",
};

/** One sentence as a WAV sound. Asks once, because an answer that got lost may still cost money. */
export async function say(/** @type {string} */ key, /** @type {Record<string, unknown>} */ voice, /** @type {string} */ text, fetcher = fetch) {
  let response;
  try {
    response = await fetcher("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: { "api-subscription-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ ...voice, text, output_audio_codec: "wav", speech_sample_rate: rate }),
      // The model is slow, so it gets more time than the app gives.
      signal: AbortSignal.timeout(90_000),
    });
  } catch {
    // Not the error itself: it could name a header.
    throw new Error("Sarvam did not answer. Check the internet and run it again.");
  }
  if (!response.ok) throw new Error(reasons[/** @type {keyof typeof reasons} */ (response.status)] ?? `Sarvam answered with error ${response.status}. Try again later.`);
  const answer = await response.json().catch(() => null);
  const audio = answer?.audios;
  if (!Array.isArray(audio) || audio.length !== 1 || typeof audio[0] !== "string") throw new Error("Sarvam's answer had no sound in it.");
  return Buffer.from(audio[0], "base64");
}
