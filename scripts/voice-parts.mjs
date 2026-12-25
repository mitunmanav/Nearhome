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
  const spoken = (/** @type {Buffer[]} */ files, /** @type {number} */ gap) =>
    files.map((file, i) => {
      if (i) add(quiet(gap));
      return add(samplesOf(file));
    });

  const cardTimes = spoken(cards, gaps.card);
  const stopAt = cardTimes[cardTimes.length - 1].end;
  add(quiet(gaps.story));
  const wordTimes = spoken(words, gaps.word);
  add(quiet(gaps.word));
  return { file: wav(Buffer.concat(parts)), stopAt, cards: cardTimes, words: wordTimes };
}

const round = (/** @type {number} */ seconds) => Math.round(seconds * 1000) / 1000;

/** What went wrong, in words that help. It never holds the key or Sarvam's own text. */
const reasons = {
  400: "Sarvam did not accept the request. The voice or the model may have changed, see scripts/sample-voice.mjs.",
  402: "The Sarvam account has no credit left.",
  403: "Sarvam did not accept this key. Copy it again from the Sarvam dashboard.",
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
      signal: AbortSignal.timeout(30_000),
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
