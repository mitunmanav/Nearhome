import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it, vi } from "vitest";

import { joinProblems } from "@/features/family/join";
import { says as recipeSays } from "@/features/recipe/try-recipe";
import { elderText } from "@/features/story/elder-text";
import rows from "@/features/sample/stories.json";
import recipes from "@/features/recipe/samples.json";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: () => undefined }) }));
vi.mock("@/lib/supabase/client", () => ({ browserClient: () => ({}) }));

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("words that have to be true", () => {
  it("says what stays with Sarvam when a family is deleted", () => {
    const source = read("src/features/family/family-name.tsx");
    expect(source).toContain("Nearhome keeps no copy of the voices. What Sarvam still holds goes by its own rules.");
    expect(source).not.toContain("nobody keeps a copy");
  });

  it("names every reason why a link may have stopped working", () => {
    expect(read("src/app/j/[token]/page.tsx")).toContain("It may be older than 7 days, replaced by a newer one, switched off, or already open on another phone.");
    expect(joinProblems.link_not_valid).toBe("This link doesn't work any more. It may have been replaced or switched off. Ask your family for a new link.");
  });

  it("puts the sample stories into the English that the teller says", () => {
    const english = JSON.stringify(rows);
    for (const right of ["The big elephant agreed", "The tiger said to a traveller", "The traveller felt sorry", "said to the traveller", "fit in this cage", "In the heat, the water"]) expect(english).toContain(right);
    for (const wrong of ["biggest elephant", "man walking by", "The man ", "to the man", "that cage", "hot summer"]) expect(english).not.toContain(wrong);
    expect(JSON.stringify(recipes)).not.toContain("a little oil");
  });
});

describe("the grandparent's screens in their own language", () => {
  const spelled = {
    "hi-IN": { photo: ["जेपीईजी", "पीएनजी", "वेबपी"], heic: "एचईआईसी", parent: /माँ या पापा/, elder: /कोई बड़ा/, take: "लीजिए", choose: "चुनिए" },
    "ta-IN": { photo: ["ஜேபிஇஜி", "பிஎன்ஜி", "வெப்பி"], heic: "எச்இஐசி", parent: /அம்மா அல்லது அப்பா/, elder: /பெரியவர்/, take: "எடுங்கள்", choose: "தேர்ந்தெடுங்கள்" },
    "bn-IN": { photo: ["জেপিইজি", "পিএনজি", "ওয়েবপি"], heic: "এইচইআইসি", parent: /মা বা বাবা/, elder: /বড় কেউ/, take: "তুলুন", choose: "বাছুন" },
  };

  it.each(Object.entries(spelled))("%s names the formats, the iPhone photo and the mother or father", (code, own) => {
    const { audio, recipe, own: cards, book } = elderText(code).text;
    for (const format of ["MP3", "M4A", "WAV", "WebM", "Ogg"]) expect(audio.unreadable).toContain(format);
    for (const format of own.photo) for (const line of [recipe.photoType, recipe.photoLimits]) expect(line).toContain(format);
    expect(recipe.photoUnreadable).toContain(own.heic);
    expect(recipe.photoUnreadable).toContain(own.photo[0]);
    expect(recipe.noPhoto).toContain(own.take);
    expect(recipe.noPhoto).toContain(own.choose);
    // A photo can also be chosen, so the button doesn't say "take".
    expect(recipe.other).not.toContain(own.take);
    for (const line of [cards.marked, book.emptyMore, recipe.sent("Meera")]) {
      expect(line).toMatch(own.parent);
      expect(line).not.toMatch(own.elder);
    }
  });

  it("asks a Tamil grandparent to hear the question, and offers a smaller file", () => {
    const { nudge, audio } = elderText("ta-IN").text;
    expect(nudge).toContain("கேளுங்கள்");
    expect(nudge).not.toContain("பாருங்கள்");
    expect(audio.big).toContain("கோப்பையோ");
  });
});

describe("the check in a real browser", () => {
  it("waits for the words that the pages say", () => {
    const script = read("scripts/upload-smoke.mjs");
    const story = read("src/features/sample/try-story.tsx");
    const recipe = read("src/features/recipe/try-recipe.tsx");
    const limits = [...script.matchAll(/, \/((?:MP3|JPEG)[^/]*)\/\.test/g)].map((match) => match[1]);
    expect(limits).toHaveLength(2);
    expect(story).toContain(limits[0]);
    expect(recipe).toContain(limits[1]);
    const awaited = [...script.matchAll(/page\.waitFor\("([^"]+)"\)/g)].map((match) => match[1]);
    expect(awaited.length).toBeGreaterThan(5);
    for (const words of awaited) expect(story + Object.values(recipeSays).join("\n")).toContain(words);
  });
});
