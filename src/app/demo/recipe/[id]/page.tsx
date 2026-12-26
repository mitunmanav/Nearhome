import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SampleCook } from "@/features/recipe/sample-cook";
import { sampleRecipes } from "@/features/recipe/samples";
import { SampleFrame } from "@/features/sample/frame";
import { ButtonLink } from "@/ui/button";

type Props = { params: Promise<{ id: string }> };

export function generateStaticParams() {
  return sampleRecipes.map(({ id }) => ({ id }));
}

export const dynamicParams = false;

async function find(params: Props["params"]) {
  const { id } = await params;
  return sampleRecipes.find((recipe) => recipe.id === id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const recipe = await find(params);
  return { title: `${recipe?.english ?? ""}, sample recipe` };
}

export default async function SampleRecipePage({ params }: Props) {
  const recipe = await find(params);
  if (!recipe) notFound();

  return (
    <SampleFrame>
      <p className="mb-5 max-w-[52ch] text-sm text-soft">A made-up sample. A computer wrote this page. In your family, it is a photo of the real paper.</p>
      <SampleCook recipe={recipe} />
      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink href="/demo/recipe#own">Cook your own recipe</ButtonLink>
        <ButtonLink href="/demo/recipe" look="plain">
          More sample recipes
        </ButtonLink>
      </div>
    </SampleFrame>
  );
}
