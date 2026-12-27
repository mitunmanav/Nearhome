import { after } from "next/server";
import { z } from "zod";

import { workOnRecipe } from "@/features/recipe/pipeline";
import { recipeStore } from "@/features/recipe/store";
import { workOnStory } from "@/features/story/pipeline";
import { supabaseStore } from "@/features/story/store";
import { SarvamError, sarvamClient } from "@/lib/sarvam/client";
import { currentUser, serverClient } from "@/lib/supabase/server";

export const maxDuration = 300;

/** Starts or resumes work on a story or a recipe, then answers at once. The phone can be put away. */
export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await context.params).id);
  if (!id.success) return Response.json({ error: "not_found" }, { status: 404 });
  if (!(await currentUser())) return Response.json({ error: "signed_out" }, { status: 401 });

  const db = await serverClient();
  after(async () => {
    const store = supabaseStore(db, id.data);
    try {
      // Checked first, so waiting for the key doesn't use up the family's daily stories.
      if (!process.env.SARVAM_API_KEY) return await store.wait("sarvam_no_key");
      const { data: story } = await db.from("stories").select("kind").eq("id", id.data).maybeSingle();
      if (story?.kind === "recipe") await workOnRecipe({ store: recipeStore(db, id.data), sarvam: sarvamClient() });
      else await workOnStory({ store, sarvam: sarvamClient() });
    } catch (error) {
      // Only a short code, never an error's text or the family's words.
      console.error(JSON.stringify({ event: "story_work_failed", story: id.data, reason: error instanceof SarvamError ? error.code : error instanceof Error ? error.name : "unknown" }));
    }
  });
  return Response.json({ started: true }, { status: 202 });
}
