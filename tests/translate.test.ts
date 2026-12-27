import { describe, expect, it } from "vitest";

import { sarvamClient } from "@/lib/sarvam/client";
import { translate, withoutLeadIn } from "@/lib/sarvam/translate";

describe("the lead-in of Translate's answer", () => {
  it.each([
    "Here's the translation of the given Marathi text to English:",
    "Here is the English translation:",
    "Sure, here's the translation:",
    "The translation is:",
    "English translation:",
    "Translation:",
  ])("takes off %s", (opening) => {
    expect(withoutLeadIn(`${opening}\n\n1 cup of water\n1 cup of milk`)).toBe("1 cup of water\n1 cup of milk");
  });

  it("takes off an opening with a curly apostrophe", () => {
    expect(withoutLeadIn("Here’s the translation of the given Marathi text to English:\n\n1 cup of water")).toBe("1 cup of water");
  });

  it.each(["Here is the pot:", "He asked for a translation.", "Here's what the crow said: caw", "He translated the song: caw", "The crow said: caw"])("leaves a real sentence alone: %s", (text) => {
    expect(withoutLeadIn(text)).toBe(text);
  });

  it("turns several spaces or tabs into one and keeps line breaks", () => {
    expect(withoutLeadIn("Translation:  1 cup\t\twater\n\nboil   2   minutes")).toBe("1 cup water\n\nboil 2 minutes");
  });

  it("trims the result", () => {
    expect(withoutLeadIn("Translation:  \n\n  2 cups\n")).toBe("2 cups");
  });
});

describe("Translate", () => {
  const answer = "Here's the translation:\n\n1 cup of water";
  const request = sarvamClient("key", (async () => Response.json({ translated_text: answer })) as typeof fetch);

  it("cleans an English answer, and leaves other languages as they are", async () => {
    expect(await translate(request, "एक कप पानी", "hi-IN", "en-IN")).toBe("1 cup of water");
    expect(await translate(request, "एक कप पानी", "hi-IN", "ta-IN")).toBe(answer);
  });
});
