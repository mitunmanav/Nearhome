import { existsSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { pictureFile, pictureIds, picturesFor, type PictureCard, type Scene } from "@/features/story/pictures";

const card = (text_english: string | null, text_original = ""): PictureCard => ({ text_english, text_original });
const story = (cards: PictureCard[], language = "hi-IN") => picturesFor(cards, language);

describe("pictures for a visitor's story", () => {
  it("gives the crow story its four shown panels and never the pebble panel", () => {
    const { place, scenes } = story(
      [
        card("One afternoon in summer, a crow was very thirsty."),
        card("He flew over the village but could not find any water."),
        card("That is when he saw a pot in the courtyard of a house."),
        card("There was water in the pot, but it was very low."),
      ],
      "en-IN",
    );
    expect(place).toBe("yard");
    expect(scenes).toEqual([{ crow: 0 }, { crow: 1 }, { crow: 2 }, { crow: 3 }]);

    const pebbles = story([card("The crow looked around. Some small pebbles were lying nearby.")], "en-IN");
    expect(pebbles.scenes).toEqual([{ crow: 1 }]);
    for (const scene of scenes as Scene[]) {
      if ("crow" in scene) expect(scene.crow).toBeLessThan(4);
    }
  });

  it("puts a lion and a rabbit at a well", () => {
    expect(story([card("A lion and a rabbit lived near a well.")], "en-IN")).toEqual({
      place: "well",
      scenes: [{ shows: ["lion", "rabbit"] }],
    });
  });

  it("puts a monkey and a crocodile at a river", () => {
    expect(story([card("A monkey and a crocodile sat by a river.")], "en-IN")).toEqual({
      place: "river",
      scenes: [{ shows: ["monkey", "crocodile"] }],
    });
  });

  it("knows the hare is a rabbit and the tortoise is a turtle", () => {
    expect(story([card("A hare and a tortoise raced.")], "en-IN")).toEqual({
      place: "hills",
      scenes: [{ shows: ["rabbit", "turtle"] }],
    });
  });

  it("puts a crown on a king and maps him to the prince picture", () => {
    expect(story([card("The king wore a crown.")], "en-IN")).toEqual({
      place: "hills",
      scenes: [{ shows: ["king", "crown"] }],
    });
    expect(pictureFile("king")).toBe("prince");
    expect(pictureFile("queen")).toBe("princess");
  });

  it("puts a train journey at a bridge with mangoes, and leaves the train off the bridge", () => {
    expect(story([card("He took a train journey with mangoes.")], "en-IN")).toEqual({
      place: "bridge",
      scenes: [{ shows: ["mango"] }],
    });
  });

  it("does not make a well out of 'well, he said'", () => {
    expect(story([card("Well, he said.")], "en-IN")).toEqual({
      place: "hills",
      scenes: [{ shows: [] }],
    });
  });

  it("does not make a bear out of 'could not bear it'", () => {
    expect(story([card("He could not bear it.")], "en-IN")).toEqual({
      place: "hills",
      scenes: [{ shows: [] }],
    });
  });

  it("shows nothing after no, any, without or not a", () => {
    expect(story([card("There was no water.")], "en-IN").scenes).toEqual([{ shows: [] }]);
    expect(story([card("He went without water.")], "en-IN").scenes).toEqual([{ shows: [] }]);
    expect(story([card("He found not a key.")], "en-IN").scenes).toEqual([{ shows: [] }]);
  });

  it("shows one person for old man and old woman", () => {
    expect(story([card("An old man walked.")], "en-IN").scenes).toEqual([{ shows: ["grandfather"] }]);
    expect(story([card("An old woman walked.")], "en-IN").scenes).toEqual([{ shows: ["grandmother"] }]);
  });

  it("reads no English card, and reads original English only in en-IN", () => {
    expect(story([card(null, "A lion by a river.")], "hi-IN")).toEqual({
      place: "hills",
      scenes: [{ shows: [] }],
    });
    expect(story([card(null, "A lion by a river.")], "en-IN")).toEqual({
      place: "river",
      scenes: [{ shows: ["lion"] }],
    });
  });

  it("shows at most two pictures and leaves weak ones for last", () => {
    const crowded = story([card("The lion, tiger and elephant saw a pot and a crown.")], "en-IN");
    expect(crowded.scenes[0]).toEqual({ shows: ["lion", "tiger"] });

    const moon = story([card("He saw a pot and the moon.")], "en-IN");
    expect(moon.scenes[0]).toEqual({ shows: ["pot", "moon"] });

    const lionMoon = story([card("A lion saw a pot and the moon.")], "en-IN");
    expect(lionMoon.scenes[0]).toEqual({ shows: ["lion", "pot"] });
  });

  it("keeps the last living thing for the next card, but never changes an earlier card", () => {
    const { scenes } = story([card("A fox saw a mango."), card("He saw a pot.")], "en-IN");
    expect(scenes).toEqual([{ shows: ["fox", "mango"] }, { shows: ["fox", "pot"] }]);
  });

  it("hides water, boats and trees when the place already shows them", () => {
    expect(story([card("There was water in a pond.")], "en-IN").scenes).toEqual([{ shows: [] }]);
    expect(story([card("A boat sailed on a river.")], "en-IN").scenes).toEqual([{ shows: [] }]);
    expect(story([card("A bird sat in a tree.")], "en-IN").scenes).toEqual([{ shows: ["bird"] }]);
  });

  it("has a file for every picture id, and uses every file in the folder", () => {
    const dir = resolve(process.cwd(), "public/nearhome/story");
    const files = readdirSync(dir)
      .filter((name) => name.endsWith(".webp"))
      .sort();
    const expected = pictureIds.map((id) => `${pictureFile(id)}.webp`);
    for (const id of pictureIds) expect(existsSync(resolve(dir, `${pictureFile(id)}.webp`)), id).toBe(true);
    expect(new Set(expected).size).toBe(expected.length);
    expect([...expected].sort()).toEqual(files);
    expect(files.length).toBe(98);
  });
});
