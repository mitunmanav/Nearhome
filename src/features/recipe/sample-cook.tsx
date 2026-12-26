"use client";

import { Cook } from "./cook";
import type { SampleRecipe } from "./samples";

/** Sample pages are static, so the fresh address is always the same file. */
export function SampleCook({ recipe }: { recipe: SampleRecipe }) {
  return (
    <Cook
      title={recipe.english}
      cookName={recipe.cook}
      language={recipe.language}
      cards={recipe.cards}
      photo={recipe.photo}
      fresh={() => Promise.resolve(recipe.photo.url)}
    />
  );
}
