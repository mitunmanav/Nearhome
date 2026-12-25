import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { callName, requireRole } from "@/features/family/queries";
import { Cook } from "@/features/recipe/cook";
import { recordingUrl } from "@/features/story/files";
import { serverClient } from "@/lib/supabase/server";
import { ButtonLink } from "@/ui/button";
import { WidePage } from "@/ui/wide-page";

export const metadata: Metadata = { title: "Cook together" };

/** Only for a recipe that a parent compared with the paper. */
export default async function CookPage({ params }: PageProps<"/recipes/[id]">) {
  const { people } = await requireRole("child", "parent");
  const id = z.uuid().safeParse((await params).id).data;
  if (!id) notFound();

  const db = await serverClient();
  const [{ data: recipe }, { data: cards }] = await Promise.all([
    db
      .from("stories")
      .select("title, language, photo_path, photo_width, photo_height, teller_id")
      .eq("id", id)
      .eq("kind", "recipe")
      .not("approved_at", "is", null)
      .maybeSingle(),
    db.from("cards").select("position, part, text_original, text_english").eq("story_id", id).order("position"),
  ]);
  if (!recipe || !cards?.length) notFound();

  const cook = people.find((p) => p.id === recipe.teller_id);
  return (
    <WidePage home="/open" aside={<ButtonLink href="/kid" look="quiet">All stories</ButtonLink>}>
      <Cook
        title={recipe.title ?? "A family recipe"}
        cookName={cook ? callName(cook) : "Our family"}
        language={recipe.language}
        cards={cards}
        photo={{ id, url: await recordingUrl(db, recipe.photo_path), width: recipe.photo_width ?? 3, height: recipe.photo_height ?? 4 }}
      />
    </WidePage>
  );
}
