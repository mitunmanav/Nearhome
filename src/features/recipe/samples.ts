import type { CookCard } from "./cook";
import type { PhotoOf } from "./photo";
import samples from "./samples.json";

export type SampleRecipe = {
  id: string;
  language: string;
  cook: string;
  title: string;
  english: string;
  photo: PhotoOf;
  cards: CookCard[];
};

/** Six made-up recipes that open without Sarvam. Their texts and pages are written to match. */
export const sampleRecipes: SampleRecipe[] = samples.map((recipe) => ({
  id: recipe.id,
  language: recipe.language,
  cook: recipe.cook,
  title: recipe.title,
  english: recipe.english,
  photo: { id: recipe.id, url: `/sample/recipes/${recipe.id}.webp`, width: 900, height: 1200 },
  cards: [
    {
      position: 1,
      part: "ingredients",
      text_original: recipe.ingredients.map(([own]) => own).join("\n"),
      text_english: recipe.ingredients.map(([, english]) => english).join("\n"),
    },
    ...recipe.steps.map(([own, english], i) => ({
      position: i + 2,
      part: "step" as const,
      text_original: own,
      text_english: english,
    })),
  ],
}));
