"use client";

import { useCallback } from "react";

import { elderText } from "@/features/story/elder-text";
import { oneAtATime, useOutbox } from "@/lib/send-again";
import { Problem } from "@/ui/layout";

import { forgetRecipe, isRecipeKept, keptRecipes } from "./kept";
import { sendRecipe, type NewRecipe } from "./send";

/** The tap to send was yesterday, the internet is back today. The lock is shared with the page that adds recipes. */
async function sendKept(recipe: NewRecipe, send: typeof sendRecipe) {
  let through = true;
  await oneAtATime(`recipe ${recipe.id}`, async () => {
    if (!(await isRecipeKept(recipe.id))) return;
    through = false;
    await send(recipe);
    await forgetRecipe(recipe.id);
    through = true;
  });
  return through;
}

type Props = { tellerId: string; language: string; childName: string; hold: boolean; send?: typeof sendRecipe };

/** One line on the grandparent's screen about recipes that go out by themselves. */
export function WaitingRecipes({ tellerId, language, childName, hold, send = sendRecipe }: Props) {
  const { text, lang } = elderText(language);
  const find = useCallback(() => keptRecipes(tellerId), [tellerId]);
  const state = useOutbox("recipes", hold, find, (recipe) => sendKept(recipe, send));
  return (
    <div lang={lang} role="status" className={`text-lg empty:hidden not-empty:mb-8 ${hold ? "invisible" : ""}`}>
      {state === "going" && <p>{text.recipe.leaving}</p>}
      {state === "sent" && <p>{text.recipe.sent(childName)}</p>}
      {state === "failed" && <Problem>{text.recipe.failed}</Problem>}
    </div>
  );
}
