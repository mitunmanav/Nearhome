import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { requireRole } from "@/features/family/queries";
import { AddRecipe } from "@/features/recipe/add-recipe";
import { elderText } from "@/features/story/elder-text";
import { ButtonLink } from "@/ui/button";
import { WidePage } from "@/ui/wide-page";

export const metadata: Metadata = { title: "A recipe on paper" };

/** A grandparent adds their own recipe. A parent adds one for the grandparent whose recipe it is. */
export default async function NewRecipePage({ searchParams }: PageProps<"/recipes/new">) {
  const { me, people, child } = await requireRole("grandparent", "parent");
  const { for: wanted } = await searchParams;
  const isParent = me.role === "parent";
  const cook = isParent ? people.find((p) => p.role === "grandparent" && p.id === wanted) : me;
  if (!cook) redirect("/home");

  const { text, lang } = elderText(me.language);
  return (
    <WidePage
      home="/open"
      aside={
        isParent ? (
          <ButtonLink href="/home" look="quiet">
            Back to family
          </ButtonLink>
        ) : (
          <ButtonLink href="/tell" look="quiet" lang={lang}>
            {text.call.back}
          </ButtonLink>
        )
      }
    >
      <AddRecipe childName={child?.display_name ?? ""} teller={{ id: cook.id, familyId: cook.family_id, language: cook.language }} isParent={isParent} />
    </WidePage>
  );
}
