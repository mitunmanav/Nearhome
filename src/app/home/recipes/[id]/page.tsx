import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { callName, requireRole } from "@/features/family/queries";
import { RecipeReview } from "@/features/recipe/review";
import { recordingUrl } from "@/features/story/files";
import { RemoveButton } from "@/features/story/remove-button";
import { serverClient } from "@/lib/supabase/server";
import { ButtonLink } from "@/ui/button";
import { WidePage } from "@/ui/wide-page";

export const metadata: Metadata = { title: "Recipe" };

export default async function RecipePage({ params }: PageProps<"/home/recipes/[id]">) {
  const { people, child } = await requireRole("parent");
  const id = z.uuid().safeParse((await params).id).data;
  if (!id) notFound();

  const db = await serverClient();
  const [{ data: recipe }, { data: cards }] = await Promise.all([
    db
      .from("stories")
      .select("id, status, error_code, approved_at, title, language, photo_path, photo_width, photo_height, teller_id")
      .eq("id", id)
      .eq("kind", "recipe")
      .maybeSingle(),
    db.from("cards").select("id, position, part, text_original, text_english, unclear").eq("story_id", id).order("position"),
  ]);
  if (!recipe) notFound();

  const cook = people.find((p) => p.id === recipe.teller_id);
  return (
    <WidePage home="/home" aside={<ButtonLink href="/home" look="quiet">Back to family</ButtonLink>}>
      <RecipeReview
        recipe={recipe}
        cards={cards ?? []}
        photo={{ id, url: await recordingUrl(db, recipe.photo_path), width: recipe.photo_width ?? 3, height: recipe.photo_height ?? 4 }}
        childName={child?.display_name ?? "your child"}
        cookName={cook ? callName(cook) : "your family"}
      />
      <div className="mt-10 border-t-2 border-line pt-4">
        <RemoveButton storyId={id} label="Remove this recipe" sure="Remove this recipe and its photo for everyone? It can't be brought back." goTo="/home" />
      </div>
    </WidePage>
  );
}
