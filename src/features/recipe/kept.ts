import { shelf } from "@/lib/shelf";

import type { NewRecipe } from "./send";

/**
 * A photo that somebody tapped to send, kept on the phone until the server has it. A photo that was
 * only picked is not kept, so nothing goes out that nobody sent.
 */
const recipes = shelf<NewRecipe>("nearhome-recipes", "recipes");

export const keepRecipe = recipes.put;
export const forgetRecipe = recipes.remove;
export const isRecipeKept = async (id: string) => (await recipes.get(id)) !== undefined;
export const keptRecipes = async (tellerId: string) => (await recipes.all()).filter((recipe) => recipe.tellerId === tellerId);
