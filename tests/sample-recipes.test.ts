import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";

import SampleRecipePage, { generateMetadata, generateStaticParams } from "@/app/demo/recipe/[id]/page";
import { sameNumbers } from "@/features/recipe/cards";
import { SampleShelf } from "@/features/recipe/sample-shelf";
import { sampleRecipes } from "@/features/recipe/samples";
import { htmlLang, isLanguage } from "@/lib/languages";

// Cook's photo falls back to a server action only for a family recipe; sample pages always pass their own fresh address.
vi.mock("@/features/recipe/actions", () => ({ freshPhoto: async () => null }));

describe("six sample recipes", () => {
  it("has six recipes with unique ids in six known languages", () => {
    expect(sampleRecipes).toHaveLength(6);
    expect(new Set(sampleRecipes.map((recipe) => recipe.id)).size).toBe(6);
    for (const recipe of sampleRecipes) expect(isLanguage(recipe.language), recipe.language).toBe(true);
    expect(new Set(sampleRecipes.map((recipe) => recipe.language)).size).toBe(6);
  });

  it("has text in both languages with the same numbers on every card", () => {
    for (const recipe of sampleRecipes) {
      for (const card of recipe.cards) {
        expect(card.text_original.trim().length, recipe.id).toBeGreaterThan(0);
        expect(card.text_english?.trim().length ?? 0, recipe.id).toBeGreaterThan(0);
        expect(sameNumbers(card.text_original, card.text_english ?? ""), `${recipe.id} card ${card.position}`).toBe(true);
      }
    }
  });

  it("puts one ingredients card first, then 4 to 6 steps, at most 12 cards", () => {
    for (const recipe of sampleRecipes) {
      expect(recipe.cards[0].part, recipe.id).toBe("ingredients");
      expect(recipe.cards.filter((card) => card.part === "ingredients"), recipe.id).toHaveLength(1);
      const steps = recipe.cards.filter((card) => card.part === "step");
      expect(steps.length, recipe.id).toBeGreaterThanOrEqual(4);
      expect(steps.length, recipe.id).toBeLessThanOrEqual(6);
      expect(recipe.cards.length, recipe.id).toBeLessThanOrEqual(12);
      expect(
        recipe.cards.map((card) => card.position),
        recipe.id,
      ).toEqual(recipe.cards.map((_, i) => i + 1));
    }
  });

  it("has a 900 x 1200 WebP picture for each", async () => {
    for (const recipe of sampleRecipes) {
      const file = resolve(process.cwd(), "public", (recipe.photo.url ?? "").replace(/^\/+/, ""));
      expect(existsSync(file), file).toBe(true);
      const meta = await sharp(file).metadata();
      expect(meta.format, recipe.id).toBe("webp");
      expect([meta.width, meta.height], recipe.id).toEqual([900, 1200]);
    }
  });
});

describe("the sample shelf and pages", () => {
  it("links the shelf to every sample", () => {
    const html = renderToStaticMarkup(createElement(SampleShelf));
    for (const recipe of sampleRecipes) expect(html).toContain(`href="/demo/recipe/${recipe.id}"`);
  });

  it("renders each sample page with its English name and its own language", async () => {
    expect(generateStaticParams()).toEqual(sampleRecipes.map(({ id }) => ({ id })));
    for (const recipe of sampleRecipes) {
      const params = Promise.resolve({ id: recipe.id });
      const html = renderToStaticMarkup(await SampleRecipePage({ params }));
      expect(html, recipe.id).toContain(recipe.english);
      expect(html, recipe.id).toContain(recipe.cards[0].text_original);
      expect(html, recipe.id).toContain(`lang="${htmlLang(recipe.language).lang}"`);
      expect((await generateMetadata({ params })).title, recipe.id).toBe(`${recipe.english}, sample recipe`);
    }
  });
});
