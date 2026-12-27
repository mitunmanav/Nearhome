"use client";

import { useEffect, useState, type ReactNode } from "react";

import type { Picture } from "@/features/draw/picture";
import { languages } from "@/lib/languages";
import { useLineAwake } from "@/lib/line-awake";
import { SampleWayOn } from "@/features/sample/way-on";
import { clothLook } from "@/ui/art/cloth";
import { Hoop } from "@/ui/art/hoop";
import { Place } from "@/ui/art/places";
import { Button, ButtonLink } from "@/ui/button";
import { Select } from "@/ui/field";
import { Problem } from "@/ui/layout";

import { Pick } from "./add-recipe";
import { prepareRecipePhoto, type RecipePhotoProblem } from "./photo-file";
import { Cook, type CookCard } from "./cook";
import { recipeReply, type RecipeProblem } from "./try-limits";

export const says: Record<RecipeProblem | "offline" | RecipePhotoProblem, string> = {
  closed: "Trying a recipe isn't open right now. The sample family still works.",
  full: "Visitors have used up today's tries. Come back tomorrow, or walk through the sample family.",
  slow: "That was a lot in a short time. Take a break of half an hour, then go on. The sample family always works.",
  busy: "The cards didn't come this time. Your photo is still on this page. Try again in a minute.",
  unread: "No words were found on this photo. Take it again, from closer and in good light.",
  refused: "This photo couldn't be read. Take another one.",
  too_big: "That is too much for one recipe. Take a photo of one page.",
  offline: "It didn't get through. Your photo is still on this page. Check the internet, then try again.",
  unreadable: "This photo couldn't be opened. Choose a JPEG, PNG or WebP photo under 12 MB. An iPhone photo may be HEIC. Send it to yourself as a JPEG, or take a new one here.",
  empty: "That file is empty. Choose a photo of a written recipe.",
  type: "Choose a photo file: JPEG, PNG or WebP.",
  big: "That photo is larger than 12 MB. Choose a smaller one.",
  reduce: "This photo couldn't be made small enough to read clearly. Try another, or a closer photo of the page.",
};
/** After these, sending the same photo again makes sense. */
const worthAnother: (keyof typeof says)[] = ["busy", "offline"];
const photoInputProblems: (keyof typeof says)[] = ["empty", "type", "big", "unreadable", "reduce"];
const makeCardsLabel = "Make cooking cards";

/** A visitor photographs a recipe on paper and cooks from the cards. Photo and cards live in this page only. */
export function TryRecipe({ samples }: { samples?: ReactNode }) {
  const [language, setLanguage] = useState("hi-IN");
  const [photo, setPhoto] = useState<{ picture: Picture; url: string } | null>(null);
  const [state, setState] = useState<"still" | "opening" | "sending">("still");
  const [problem, setProblem] = useState<keyof typeof says | null>(null);
  const [made, setMade] = useState<{ title: string | null; cards: CookCard[] } | null>(null);
  useLineAwake(photo);

  const url = photo?.url;
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  const take = async (file: File) => {
    setState("opening");
    setProblem(null);
    const result = await prepareRecipePhoto(file);
    if (result.ok) setPhoto({ picture: result.picture, url: URL.createObjectURL(result.picture.file) });
    else setProblem(result.problem);
    setState("still");
  };

  const send = async () => {
    if (!photo || state !== "still") return;
    setState("sending");
    setProblem(null);
    try {
      const response = await fetch(`/api/try/recipe?language=${language}`, { method: "POST", headers: { "content-type": "image/jpeg" }, body: photo.picture.file, signal: AbortSignal.timeout(180_000) });
      const reply = recipeReply.parse(await response.json());
      if (reply.ok) {
        setMade(reply);
      } else setProblem(reply.problem);
    } catch (error) {
      setProblem(error instanceof Error && error.name === "TimeoutError" ? "busy" : "offline");
    }
    setState("still");
  };

  if (made && photo) {
    return (
      <div className="animate-arrive flex w-full flex-1 flex-col gap-5">
        <p role="status" className="text-soft">
          Your recipe is ready. A computer read it, so compare every amount with the paper. It is only on this page, and gone when you leave it.
        </p>
        <Cook
          title={made.title?.trim() || "A recipe on paper"}
          cookName="Your family"
          language={language}
          cards={made.cards}
          photo={{ id: "mine", url: photo.url, width: photo.picture.width, height: photo.picture.height }}
          fresh={async () => photo.url}
        />
      </div>
    );
  }

  const busy = state !== "still";
  return (
    <div className="flex flex-1 flex-col gap-8">
      <div>
        <h1 className="text-[2.4rem] leading-[1.05] md:text-6xl short:text-4xl">A recipe on paper</h1>
        <p className="mt-3 max-w-[46ch] text-lg text-soft">
          Every family has one: a page in a grandmother&apos;s handwriting. Cook from large cards, in English and in her own words.
        </p>
        {!photo && (
          <a href="#own" className="mt-2 inline-flex min-h-12 items-center font-semibold text-leaf underline underline-offset-4 hover:text-ink lg:hidden">
            Use your own page
          </a>
        )}
      </div>
      {!photo && samples}
      <div id="own" className="grid flex-1 content-center gap-x-10 gap-y-6 lg:grid-cols-2 lg:items-center">
        <div className={`stitched rounded-3xl p-6 text-day md:p-9 lg:self-stretch lg:p-12 ${clothLook.peacock}`}>
          <Hoop dark className="mb-5 hidden w-40 md:block lg:w-52 short:hidden">
            <Place name="kitchen" />
          </Hoop>
          <h2 className="text-[2.4rem] leading-[1.05] md:text-6xl short:text-4xl">Now with your own page</h2>
          <p className="mt-3 max-w-[46ch] text-lg text-day/90">Take a photo of it, and see it as cooking cards.</p>
          <h3 className="mt-6 text-xl md:text-2xl">Before you start</h3>
          <ul className="mt-2 flex max-w-[50ch] list-disc flex-col gap-1.5 pl-5 text-day/90">
            <li>This is for a grown-up. Leave out pages with names or addresses.</li>
            <li>When you tap “{makeCardsLabel}”, the photo goes through our server to a company called Sarvam, which reads it. Sarvam has its own rules about what it keeps.</li>
            <li>Nearhome keeps nothing: no photo, no text, no cards.</li>
          </ul>
        </div>

        <div className="flex flex-col gap-4 rounded-3xl bg-sheet p-5 sm:p-7">
          <Select label="Which language is it written in?" value={language} onChange={(event) => setLanguage(event.target.value)} disabled={busy}>
            {languages.map((l) => (
              <option key={l.code} value={l.code}>
                {l.english === l.native ? l.english : `${l.english}, ${l.native}`}
              </option>
            ))}
          </Select>
          {!photo && (
            <p className="text-sm text-soft">Use a photo you already have, or take a new one: JPEG, PNG or WebP, up to 12 MB. It is cleaned to a JPEG under 2 MB before sending.</p>
          )}
          {photo && (
            // eslint-disable-next-line @next/next/no-img-element -- a photo that is still on this phone
            <img src={photo.url} alt="Your recipe" width={photo.picture.width} height={photo.picture.height} className="h-auto max-h-[46dvh] w-full rounded-2xl border-2 border-line bg-sheet object-contain" />
          )}
          {problem && <Problem>{says[problem]}</Problem>}
          {problem && !photoInputProblems.includes(problem) && <SampleWayOn />}
          <p role="status" className="empty:hidden">
            {state === "sending" && "Reading the paper. This can take a minute."}
          </p>
          {photo ? (
            <>
              {(!problem || worthAnother.includes(problem) || photoInputProblems.includes(problem)) && (
                <Button onClick={send} disabled={busy} className="min-h-16 text-xl">
                  {state === "sending" ? "One moment" : problem ? "Try again" : makeCardsLabel}
                </Button>
              )}
              <Pick label="Take another photo" busy={busy} quiet onFile={take} />
            </>
          ) : (
            <>
              <Pick label={state === "opening" ? "One moment" : "Take a photo"} camera busy={busy} onFile={take} />
              <Pick label="Choose a photo" busy={busy} onFile={take} />
            </>
          )}
          <ButtonLink href="/" look="quiet">
            Back to the sample family
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
