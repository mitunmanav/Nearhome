"use client";

import { Picture } from "@/features/book/picture";
import { elderText } from "@/features/story/elder-text";

import { freshPhoto } from "./actions";

export type PhotoOf = { id: string; url: string | null; width: number; height: number };

/** The paper itself. A tap shows it large. */
export function RecipePhoto({ photo, fresh = freshPhoto }: { photo: PhotoOf; fresh?: typeof freshPhoto }) {
  const { text } = elderText("en-IN");
  return <Picture drawing={{ ...photo, missing: false }} alt={text.recipe.photo} text={text} freshUrl={() => fresh(photo.id)} />;
}
