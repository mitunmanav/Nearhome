import { expect, it } from "vitest";

import { elderText } from "@/features/story/elder-text";
import { languages } from "@/lib/languages";

const paths = (value: object, at = ""): string[] => Object.entries(value).flatMap(([name, item]) => (typeof item === "object" && item !== null ? paths(item, `${at}${name}.`) : [`${at}${name}`]));

it("says everything in every language that has its own text", () => {
  const english = elderText("en-IN").text;
  for (const { code } of languages) {
    const { text, lang } = elderText(code);
    expect(paths(text).sort()).toEqual(paths(english).sort());
    if (lang === "en") continue;
    for (const part of ["aloud", "recipe", "own"] as const) {
      for (const [name, words] of Object.entries(text[part])) {
        const said = typeof words === "function" ? words("X") : words;
        // No English words left behind in another script.
        expect(said.replace("X", ""), `${code} ${part}.${name}`).not.toMatch(/[A-Za-z]/);
      }
    }
  }
});
