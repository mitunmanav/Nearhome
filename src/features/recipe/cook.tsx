"use client";

import { useState } from "react";

import { useAwake } from "@/features/kid/use-awake";
import { htmlLang } from "@/lib/languages";
import type { Card } from "@/lib/supabase/types";
import { clothLook } from "@/ui/art/cloth";
import { Hoop } from "@/ui/art/hoop";
import { Place } from "@/ui/art/places";
import { Button } from "@/ui/button";

import type { freshPhoto } from "./actions";
import { RecipePhoto, type PhotoOf } from "./photo";

export type CookCard = Pick<Card, "position" | "part" | "text_original" | "text_english"> & {
  /** What was hard to read. In a family it was asked and settled before anyone cooks. */
  unclear?: string[];
};

type Props = { title: string; cookName: string; language: string; cards: CookCard[]; photo: PhotoOf; fresh?: typeof freshPhoto };

/** One card at a time, large enough to read from across a kitchen. The screen stays on, because hands are busy. */
export function Cook({ title, cookName, language, cards, photo, fresh }: Props) {
  const [at, setAt] = useState(0);
  useAwake(true);
  const card = cards[Math.min(at, cards.length - 1)];
  const needed = cards.filter((c) => c.part === "ingredients");
  const last = at >= cards.length - 1;

  return (
    <div className="grid flex-1 gap-8 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:gap-10 lg:gap-14">
      <div className="flex min-w-0 flex-col">
        <header className={`stitched flex items-center gap-4 rounded-t-3xl p-4 text-day md:gap-6 md:p-6 ${clothLook.peacock}`}>
          <Hoop dark lamp={false} className="w-20 md:w-32 short:w-20">
            <Place name="kitchen" />
          </Hoop>
          <div className="min-w-0">
            <h1 className="text-2xl wrap-anywhere md:text-4xl short:text-2xl">{title}</h1>
            <p className="mt-1 text-day/90">{cookName}&apos;s recipe</p>
          </div>
        </header>

        <section aria-live="polite" aria-atomic="true" className="min-h-56 flex-none rounded-b-3xl bg-sheet p-6 md:min-h-72 md:p-8 short:min-h-40">
          <div key={at} className="animate-arrive">
            <p className="mb-3 text-lg font-semibold text-soft">
              {card.part === "ingredients" ? "What you need" : "What to do"}, card {at + 1} of {cards.length}
            </p>
            <Words card={card} language={language} large />
            {!!card.unclear?.length && (
              <p className="mt-4 rounded-2xl bg-sky p-4 wrap-anywhere">
                Hard to read, so look at the paper: {card.unclear.map((piece) => `“${piece}”`).join(", ")}
              </p>
            )}
          </div>
        </section>

        <div className="mt-5 flex gap-3">
          <Button look="plain" className="min-h-18 flex-1 text-xl" aria-disabled={at === 0} onClick={() => at > 0 && setAt(at - 1)}>
            Back
          </Button>
          {cards.length > 1 && (
            // One button for both, so that the keyboard keeps its place on the last card.
            <Button className="min-h-18 flex-2 text-xl" onClick={() => setAt(last ? 0 : at + 1)}>
              {last ? "To the first card" : "Next"}
            </Button>
          )}
        </div>

        {needed.length > 0 && card.part !== "ingredients" && (
          <details className="mt-5 border-t-2 border-line pt-3">
            <summary className="min-h-11 cursor-pointer text-lg font-semibold">What you need</summary>
            <div className="flex flex-col gap-3 pt-2">
              {needed.map((one) => (
                <Words key={one.position} card={one} language={language} />
              ))}
            </div>
          </details>
        )}
      </div>

      <div>
        <h2 className="mb-3 text-xl">The paper</h2>
        <RecipePhoto photo={photo} fresh={fresh} />
        <p className="mt-2 text-sm text-soft">Tap the photo to see it large.</p>
      </div>
    </div>
  );
}

function Words({ card, language, large = false }: { card: CookCard; language: string; large?: boolean }) {
  const { lang, dir } = htmlLang(language);
  const english = language !== "en-IN" && card.text_english?.trim() ? card.text_english : null;
  return (
    <>
      {english && <p className={`whitespace-pre-line wrap-anywhere ${large ? "font-heading text-3xl leading-snug font-bold lg:text-4xl lg:leading-snug" : "text-xl"}`}>{english}</p>}
      <p
        lang={lang}
        dir={dir}
        className={`whitespace-pre-line wrap-anywhere ${english ? "mt-3 text-soft" : ""} ${large ? (english ? "text-2xl" : "font-heading text-3xl leading-snug font-bold lg:text-4xl lg:leading-snug") : "text-xl"}`}
      >
        {card.text_original}
      </p>
    </>
  );
}
