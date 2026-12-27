import { describe, expect, it } from "vitest";

import { numberedSteps, plainRecipe, toRecipeCards } from "@/features/recipe/cards";
import type { Line } from "@/features/recipe/lines";
import samples from "@/features/recipe/samples.json";

const line = (text: string, sure = true): Line => ({ text, sure });
type Sample = { id: string; title: string; ingredients: string[][]; steps: string[][] };
const recipe = (id: string) => (samples as Sample[]).find((item) => item.id === id)!;
const page = (id: string, prefix = (i: number) => `${i + 1}. `) => [
  line(recipe(id).title),
  ...recipe(id).ingredients.map(([own]) => line(own)),
  ...recipe(id).steps.map(([own], i) => line(`${prefix(i)}${own}`)),
];
const allLines = (title: string | null, cards: { text_original: string }[]) =>
  [title, ...cards.flatMap((card) => card.text_original.split("\n"))].filter((text): text is string => text !== null);

describe("numbered steps on the paper", () => {
  it.each(["masala-chai", "lemon-rice", "methi-thepla"])("%s follows the paper, whatever the plan says", (id) => {
    const lines = page(id);
    const sample = recipe(id);
    const plans = [
      { title_line: 0, cards: [{ starts_at: 0, part: "step" as const }], unclear: [] },
      { title_line: 99, cards: Array.from({ length: 30 }, (_, i) => ({ starts_at: i, part: "step" as const })), unclear: [] },
      plainRecipe(lines),
    ];
    for (const plan of plans) {
      const { title, cards } = toRecipeCards(plan, lines);
      expect(title).toBe(sample.title);
      expect(cards).toHaveLength(1 + sample.steps.length);
      expect(cards[0]).toMatchObject({ position: 1, part: "ingredients", text_original: sample.ingredients.map(([own]) => own).join("\n") });
      expect(cards.slice(1).map((card) => card.text_original)).toEqual(sample.steps.map(([own], i) => `${i + 1}. ${own}`));
      expect(allLines(title, cards)).toEqual(lines.map((item) => item.text));
    }
  });

  it("takes the first line as the title also when step 1 comes right after it", () => {
    const lines = [line("नींबू चावल"), line("1. चावल पकाओ"), line("2. नींबू डालो")];
    const { title, cards } = toRecipeCards({ title_line: null, cards: [], unclear: [] }, lines);
    expect(title).toBe("नींबू चावल");
    expect(cards.map(({ part, text_original }) => [part, text_original])).toEqual([["step", "1. चावल पकाओ"], ["step", "2. नींबू डालो"]]);
    // Without a line before step 1 there is no title to take.
    expect(toRecipeCards({ title_line: null, cards: [], unclear: [] }, lines.slice(1)).title).toBeNull();
  });

  it("reads numbers in Devanagari digits", () => {
    const digits = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"];
    const lines = page("masala-chai", (i) => `${digits[i + 1]}. `);
    expect(numberedSteps(lines)).toEqual(lines.map((_, i) => i).slice(1 + recipe("masala-chai").ingredients.length));
    const { cards } = toRecipeCards(plainRecipe(lines), lines);
    expect(cards).toHaveLength(1 + recipe("masala-chai").steps.length);
    expect(cards[1].text_original).toMatch(/^१. /);
    expect(cards.at(-1)?.text_original).toMatch(/^५. /);
  });

  it("keeps a step that runs over two lines as one card", () => {
    const sample = recipe("lemon-rice");
    const lines = [
      line(sample.title),
      ...sample.ingredients.map(([own]) => line(own)),
      line(`1. ${sample.steps[0][0]}`),
      line(`2. ${sample.steps[1][0]}`),
      line("3. பச்சை மிளகாய், கறிவேப்பிலை, மஞ்சள்"),
      line("தூள் சேர்."),
      line(`4. ${sample.steps[3][0]}`),
      line(`5. ${sample.steps[4][0]}`),
    ];
    const { cards } = toRecipeCards(plainRecipe(lines), lines);
    expect(cards).toHaveLength(6);
    expect(cards[3]).toMatchObject({ part: "step", text_original: "3. பச்சை மிளகாய், கறிவேப்பிலை, மஞ்சள்\nதூள் சேர்." });
    expect(allLines(sample.title, cards)).toEqual(lines.map((item) => item.text));
  });

  it("puts what doesn't fit after 12 cards onto the last one", () => {
    const steps = Array.from({ length: 15 }, (_, i) => line(`${i + 1}. step ${i + 1}`));
    const lines = [line("Long dish"), line("1 cup water"), ...steps];
    const { title, cards } = toRecipeCards(plainRecipe(lines), lines);
    expect(cards).toHaveLength(12);
    expect(cards.every((card, i) => card.part === (i === 0 ? "ingredients" : "step"))).toBe(true);
    expect(allLines(title, cards)).toEqual(lines.map((item) => item.text));
    expect(cards.at(-1)?.text_original.split("\n")).toEqual(steps.slice(10).map((item) => item.text));
  });

  it("takes no amount like 1.5 or 1 कप for a step", () => {
    expect(numberedSteps([line("1.5 cups"), line("1 कप पानी")])).toBeNull();
    const lines = [line("Kheer"), line("1.5 cups milk"), line("1 कप rice"), line("1. Boil"), line("2. Serve")];
    expect(numberedSteps(lines)).toEqual([3, 4]);
    const { cards } = toRecipeCards(plainRecipe(lines), lines);
    expect(cards[0]).toMatchObject({ part: "ingredients", text_original: "1.5 cups milk\n1 कप rice" });
    expect(cards).toHaveLength(3);
  });

  it("needs at least two steps, starting at 1 and going up by one", () => {
    expect(numberedSteps([line("Dish"), line("1. One")])).toBeNull();
    expect(numberedSteps([line("2. Two"), line("3. Three")])).toBeNull();
    expect(numberedSteps([line("1. One"), line("3. Three")])).toBeNull();
    expect(numberedSteps([line("1. One"), line("2. Two")])).toEqual([0, 1]);
  });

  it("drops a step's own number from unclear when numberedSteps found it", () => {
    const lines = [line("Kheer"), line("1. Boil the milk"), line("2. Add sugar"), line("3. Serve")];
    const plan = {
      title_line: 0,
      cards: [],
      unclear: [
        { line: 1, piece: "1." },
        { line: 2, piece: "2." },
        { line: 3, piece: "3." },
        { line: 2, piece: "sugar" },
      ],
    };
    const { cards } = toRecipeCards(plan, lines);
    expect(cards.map((card) => card.unclear)).toEqual([[], ["sugar"], []]);
    expect(cards.map((card) => card.text_original)).toEqual(["1. Boil the milk", "2. Add sugar", "3. Serve"]);
  });

  it("keeps a number doubt when numberedSteps did not find the step", () => {
    const lines = [line("Kheer"), line("1. Boil the milk"), line("Serve")];
    const plan = { title_line: 0, cards: [{ starts_at: 1, part: "step" as const }], unclear: [{ line: 1, piece: "1." }] };
    const { cards } = toRecipeCards(plan, lines);
    expect(cards[0].unclear).toContain("1.");
  });

  it("keeps an unclear title on the ingredients card", () => {
    const lines = page("masala-chai");
    lines[0] = line(recipe("masala-chai").title, false);
    const { title, cards } = toRecipeCards(plainRecipe(lines), lines);
    expect(title).toBeNull();
    expect(cards[0].part).toBe("ingredients");
    expect(cards[0].text_original.split("\n")[0]).toBe(recipe("masala-chai").title);
    expect(cards[0].unclear).toContain(recipe("masala-chai").title);
  });
});
