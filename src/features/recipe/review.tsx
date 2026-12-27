"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { renameStory, retryStory, takeOut } from "@/features/story/actions";
import { isWorking, recipeReasonFor } from "@/features/story/status";
import { useProgress } from "@/features/story/use-progress";
import { htmlLang } from "@/lib/languages";
import type { Card, Story } from "@/lib/supabase/types";
import { clothLook } from "@/ui/art/cloth";
import { Hoop } from "@/ui/art/hoop";
import { Place } from "@/ui/art/places";
import { Button, ButtonLink } from "@/ui/button";
import { Problem, Waiting } from "@/ui/layout";

import { addEnglish, approveRecipe, freshPhoto, saveCard } from "./actions";
import { RecipePhoto, type PhotoOf } from "./photo";

export type ReviewCard = Pick<Card, "id" | "position" | "part" | "text_original" | "text_english" | "unclear">;

const real = { addEnglish, approveRecipe, freshPhoto, saveCard, renameStory, retryStory, takeOut };

type Props = {
  recipe: Pick<Story, "id" | "status" | "error_code" | "approved_at" | "title" | "language">;
  cards: ReviewCard[];
  photo: PhotoOf;
  childName: string;
  cookName: string;
  actions?: typeof real;
};

/** A parent compares the cards with the paper. What was hard to read is asked, never guessed. */
export function RecipeReview({ recipe, cards, photo, childName, cookName, actions = real }: Props) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [problem, setProblem] = useState("");
  const working = isWorking(recipe);
  useProgress(recipe.id, working);

  const run = (action: () => Promise<string | undefined>, done?: () => void) =>
    start(async () => {
      const failed = await action().catch(() => "That didn't go through. Check the internet, then try again.");
      setProblem(failed ?? "");
      if (failed) router.refresh();
      else done?.();
    });

  const reason = recipeReasonFor(recipe.error_code);
  const isReady = recipe.status === "ready";
  const approved = recipe.approved_at !== null;
  const open = cards.filter((card) => card.unclear.length).length;
  const noEnglish = recipe.language !== "en-IN" && !approved && !open && cards.some((card) => !card.text_english?.trim());

  return (
    <div className="grid items-start gap-8 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-10 lg:gap-14">
      <div className="md:sticky md:top-6">
        <RecipePhoto photo={photo} fresh={actions.freshPhoto} />
        <p className="mt-2 text-sm text-soft">Tap the photo to see it large.</p>
      </div>

      <div className="flex min-w-0 flex-col gap-6">
        <header className={`stitched flex items-center gap-4 rounded-3xl p-5 text-day md:gap-6 md:p-6 ${clothLook.peacock}`}>
          <Hoop dark lamp={false} className="w-20 md:w-28">
            <Place name="kitchen" />
          </Hoop>
          <div className="min-w-0">
            <h1 className="text-2xl wrap-anywhere md:text-4xl">{recipe.title?.trim() || `A recipe from ${cookName}`}</h1>
            {isReady && !approved && (
              <Button
                look="quiet"
                className="-ml-3 text-day! hover:text-sheet"
                disabled={busy}
                onClick={() => {
                  const title = window.prompt("Name this recipe", recipe.title ?? "");
                  if (title) run(() => actions.renameStory(recipe.id, title));
                }}
              >
                Change name
              </Button>
            )}
          </div>
        </header>

        {working && (
          <section aria-live="polite" className="rounded-3xl bg-sheet p-5">
            <h2 className="mb-3 text-2xl">Reading the paper</h2>
            <Waiting label="Reading the paper" className="h-28" />
            <p className="mt-3 text-soft">You can close this page. The work goes on without it.</p>
          </section>
        )}

        {recipe.status === "uploading" && <p className="rounded-3xl bg-blush p-5">The photo didn&apos;t arrive whole. Remove this recipe below, then take the photo again.</p>}

        {reason && (
          <section className="rounded-3xl bg-blush p-5">
            <p className="font-semibold">{reason}</p>
            <Button look="plain" className="mt-4" disabled={busy} onClick={() => run(() => actions.retryStory(recipe.id))}>
              Try again
            </Button>
          </section>
        )}

        {isReady && !approved && (
          <p>
            {open
              ? `A computer read this, and ${open === 1 ? "one card was" : `${open} cards were`} hard to read. Look at the paper, or ask ${cookName}.`
              : "A computer read this and can make mistakes. Compare every amount with the paper."}
          </p>
        )}

        {cards.length > 0 && (
          <ol className="flex flex-col gap-3">
            {cards.map((card) => (
              <CardRow key={card.id} card={card} language={recipe.language} locked={approved || busy} save={(text, done) => run(() => actions.saveCard(card.id, text), done)} />
            ))}
          </ol>
        )}

        {problem && <Problem>{problem}</Problem>}

        {isReady && noEnglish && (
          <div>
            <p className="mb-3 text-soft">Some cards have no English yet.</p>
            <Button look="plain" disabled={busy} onClick={() => run(() => actions.addEnglish(recipe.id))}>
              {busy ? "One moment" : "Add the English"}
            </Button>
          </div>
        )}

        {isReady && (
          <section className={`rounded-3xl p-5 ${approved ? "bg-leaf text-sheet" : "bg-mint"}`}>
            <h2 className="text-2xl">{approved ? `In ${childName}'s room` : "Does it match the paper?"}</h2>
            <p className="mt-1 mb-4">{approved ? "To change a card, take the recipe out first." : `${childName} can't see this recipe until you say yes.`}</p>
            {approved ? (
              <div className="flex flex-wrap gap-2">
                <ButtonLink href={`/recipes/${recipe.id}`}>Cook together</ButtonLink>
                <Button look="quiet" className="text-sheet! hover:text-day" disabled={busy} onClick={() => run(() => actions.takeOut(recipe.id))}>
                  Take it out
                </Button>
              </div>
            ) : (
              <>
                <Button className="w-full" disabled={busy || open > 0 || !cards.length} onClick={() => run(() => actions.approveRecipe(recipe.id))}>
                  Yes, {childName} can see it
                </Button>
                {open > 0 && <p className="mt-2 text-sm text-soft">Answer the questions on the cards first.</p>}
              </>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

function CardRow({ card, language, locked, save }: { card: ReviewCard; language: string; locked: boolean; save: (text: string, done?: () => void) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const { lang, dir } = htmlLang(language);
  const asked = card.unclear.length > 0;

  return (
    <li className={`rounded-2xl bg-sheet px-5 py-4 ${asked ? "border-2 border-lamp-deep" : ""}`}>
      <p className="mb-1 text-sm font-semibold text-soft">{card.part === "ingredients" ? "What you need" : "What to do"}</p>
      {draft !== null ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            save(draft, () => setDraft(null));
          }}
        >
          <textarea
            // It opens because somebody just asked for it.
            autoFocus
            aria-label="What the paper says"
            lang={lang}
            dir={dir}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            rows={Math.min(10, Math.max(3, draft.split("\n").length + 1))}
            maxLength={1500}
            className="w-full rounded-2xl border-2 border-line bg-sheet px-4 py-3 text-lg focus:border-leaf focus:outline-none"
          />
          <div className="mt-2 flex flex-wrap gap-2">
            <Button type="submit" look="plain" disabled={locked || !draft.trim()}>
              Save
            </Button>
            <Button look="quiet" disabled={locked} onClick={() => setDraft(null)}>
              Leave it
            </Button>
          </div>
        </form>
      ) : (
        <>
          <p lang={lang} dir={dir} className="text-lg whitespace-pre-line wrap-anywhere">
            {card.text_original}
          </p>
          {card.text_english?.trim() && language !== "en-IN" && <p className="mt-1 whitespace-pre-line text-soft wrap-anywhere">{card.text_english}</p>}
          {asked && (
            <div className="mt-3 border-t-2 border-line pt-3">
              <p className="font-semibold">This part was hard to read. Does the paper say this?</p>
              <ul className="mt-1">
                {card.unclear.map((piece) => (
                  <li key={piece} lang={lang} dir={dir} className="text-lg wrap-anywhere">
                    <mark className="bg-lamp/40 text-ink">{piece}</mark>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="-mb-1 flex flex-wrap gap-2">
            {asked && (
              <Button look="plain" className="mt-3" disabled={locked} onClick={() => save(card.text_original)}>
                Yes, exactly this
              </Button>
            )}
            <Button look="quiet" className={asked ? "mt-3" : "-ml-3"} disabled={locked} onClick={() => setDraft(card.text_original)}>
              {asked ? "No, change it" : "Change"}
            </Button>
          </div>
        </>
      )}
    </li>
  );
}
