import type { Metadata } from "next";

import { TryRecipe } from "@/features/recipe/try-recipe";
import { SampleFrame } from "@/features/sample/frame";

export const metadata: Metadata = { title: "Try a recipe on paper" };

export default function TryRecipePage() {
  return (
    <SampleFrame>
      <TryRecipe />
    </SampleFrame>
  );
}
