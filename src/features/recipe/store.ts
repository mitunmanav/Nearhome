import "server-only";

import { bucket } from "@/features/story/files";
import { supabaseStore } from "@/features/story/store";
import type { Db } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/types";
import { reserveUsage } from "@/lib/usage";

import type { RecipeStore } from "./pipeline";

/** Keeps a recipe on Supabase. It is a row in stories, so most steps are the same as for a story. */
export function recipeStore(db: Db, recipeId: string): RecipeStore {
  const { claim, release, saveJob, fail, wait } = supabaseStore(db, recipeId);
  return {
    claim,
    release,
    saveJob,
    fail,
    wait,
    async readPhoto(story) {
      const { data, error } = await db.storage.from(bucket).download(story.photo_path ?? "");
      if (error) throw error;
      return data;
    },
    reserve: () => reserveUsage(db, recipeId, "recipe"),
    async saveCards({ title, cards }) {
      const { error } = await db.rpc("save_recipe_cards", { target_story: recipeId, story_title: title, card_rows: cards as unknown as Json });
      if (error) throw error;
    },
  };
}
