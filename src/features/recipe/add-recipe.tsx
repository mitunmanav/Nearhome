"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import type { Picture } from "@/features/draw/picture";
import { elderText, type ElderText } from "@/features/story/elder-text";
import { languages } from "@/lib/languages";
import { oneAtATime, useSendAgain } from "@/lib/send-again";
import { isPermanentUploadError, isQuotaError } from "@/lib/send-file";
import { clothLook } from "@/ui/art/cloth";
import { Hoop } from "@/ui/art/hoop";
import { Place } from "@/ui/art/places";
import { Button } from "@/ui/button";
import { Select } from "@/ui/field";
import { Problem } from "@/ui/layout";

import { forgetRecipe, isRecipeKept, keepRecipe, keptRecipes } from "./kept";
import { prepareRecipePhoto, type RecipePhotoProblem } from "./photo-file";
import { sendRecipe } from "./send";

type Props = {
  childName: string;
  teller: { id: string; familyId: string; language: string };
  /** A parent goes on to compare the cards with the paper. */
  isParent: boolean;
  send?: typeof sendRecipe;
};

/** One photo of a recipe on paper. A grandparent reads this in their language, a parent in English. */
export function AddRecipe({ childName, teller, isParent, send = sendRecipe }: Props) {
  const router = useRouter();
  const { text, lang } = elderText(isParent ? "en-IN" : teller.language);
  const [language, setLanguage] = useState(teller.language);
  const [photo, setPhoto] = useState<{ picture: Picture; url: string } | null>(null);
  const [problem, setProblem] = useState<RecipePhotoProblem | null>(null);
  const [state, setState] = useState<"still" | "opening" | "sending" | "failed" | "sent">("still");
  const [halted, setHalted] = useState<"quota" | "stuck" | null>(null);
  // Kept through a failed try, so that sending again doesn't make a second recipe.
  const recipeId = useRef("");
  /** The recipe that somebody tapped to send. From then on it may go out by itself. */
  const [wanted, setWanted] = useState<string | null>(null);
  /** True if the phone's own storage holds it. In private mode it may not. */
  const stored = useRef(false);

  // A photo that was tapped to send earlier, and didn't get through.
  useEffect(() => {
    let current = true;
    void keptRecipes(teller.id)
      .then(([kept]) => {
        if (!kept || !current || recipeId.current) return;
        recipeId.current = kept.id;
        stored.current = true;
        setLanguage(kept.language);
        setPhoto({ picture: kept.photo, url: URL.createObjectURL(kept.photo.file) });
        setWanted(kept.wanted === false ? null : kept.id);
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [teller.id]);

  const url = photo?.url;
  const preview = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!url) return;
    // On a phone the button to send would be below the edge.
    preview.current?.scrollIntoView({ block: "nearest" });
    return () => URL.revokeObjectURL(url);
  }, [url]);

  const take = async (file: File) => {
    setState("opening");
    setProblem(null);
    setHalted(null);
    const result = await prepareRecipePhoto(file);
    if (!result.ok) {
      setProblem(result.problem);
      setState("still");
      return;
    }
    if (recipeId.current) void forgetRecipe(recipeId.current).catch(() => undefined);
    recipeId.current = crypto.randomUUID();
    stored.current = false;
    setWanted(null);
    setPhoto({ picture: result.picture, url: URL.createObjectURL(result.picture.file) });
    setState("still");
  };

  const go = async (tapped: boolean) => {
    if (!photo) return;
    const recipe = { id: recipeId.current, familyId: teller.familyId, tellerId: teller.id, language, photo: photo.picture };
    const done = () => {
      setWanted(null);
      setState("sent");
      if (isParent) router.push(`/home/recipes/${recipe.id}`);
    };
    const ran = await oneAtATime(`recipe ${recipe.id}`, async () => {
      // Another tab was faster. Sending it once more could bring back a recipe that was removed since.
      if (!tapped && stored.current && !(await isRecipeKept(recipe.id).catch(() => true))) return done();
      setState("sending");
      setHalted(null);
      if (tapped) {
        setWanted(recipe.id);
        setHalted(null);
        stored.current = await keepRecipe({ ...recipe, wanted: true }).then(() => true, () => false);
      }
      try {
        await send(recipe);
        await forgetRecipe(recipe.id).catch(() => undefined);
        done();
      } catch (error) {
        if (isPermanentUploadError(error)) {
          setWanted(null);
          setHalted(isQuotaError(error) ? "quota" : "stuck");
          if (stored.current) stored.current = await keepRecipe({ ...recipe, wanted: false }).then(() => true, () => false);
        }
        setState("failed");
      }
    });
    if (!ran && tapped) setState((now) => (now === "sending" ? now : "failed"));
  };
  useSendAgain(wanted, false, () => void go(false));

  if (state === "sent") {
    return (
      <div lang={lang} role="status" className="animate-arrive max-w-xl">
        <h1 className="mb-8 text-[2.4rem]">{isParent ? text.recipe.wait : text.recipe.sent(childName)}</h1>
        {!isParent && (
          <Button
            look="plain"
            className="min-h-16 px-8 text-xl"
            onClick={() => {
              setPhoto(null);
              recipeId.current = "";
              setProblem(null);
              setHalted(null);
              setState("still");
            }}
          >
            {text.recipe.another}
          </Button>
        )}
      </div>
    );
  }

  const busy = state === "opening" || state === "sending";
  return (
    <div lang={lang} className="grid items-start gap-8 md:grid-cols-2 md:gap-12">
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-[2.2rem] wrap-anywhere md:text-5xl short:text-3xl">{text.recipe.title}</h1>
          <p className="mt-3 text-xl">{text.recipe.how}</p>
        </div>
        <Select label={text.recipe.written} value={language} onChange={(event) => setLanguage(event.target.value)} disabled={busy || wanted !== null}>
          {languages.map((l) => (
            <option key={l.code} value={l.code}>
              {l.english === l.native ? l.english : `${l.native}, ${l.english}`}
            </option>
          ))}
        </Select>
        <p className="text-soft">{text.recipe.reads}</p>
        {problem && <Problem>{photoProblemText(problem, text)}</Problem>}
        {!photo && (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-soft">{text.recipe.photoLimits}</p>
            <Pick label={state === "opening" ? text.recipe.wait : text.recipe.take} camera busy={busy} onFile={take} />
            <Pick label={text.recipe.choose} busy={busy} onFile={take} />
          </div>
        )}
      </div>
      {!photo && (
        <div aria-hidden="true" className={`stitched hidden h-full min-h-80 place-items-center rounded-3xl p-8 text-day md:grid short:hidden ${clothLook.peacock}`}>
          <Hoop dark className="w-[min(100%,26rem)]">
            <Place name="kitchen" />
          </Hoop>
        </div>
      )}
      {photo && (
        <div ref={preview} className="animate-arrive flex flex-col gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- a photo that is still on this phone */}
          <img src={photo.url} alt={text.recipe.photo} width={photo.picture.width} height={photo.picture.height} className="h-auto max-h-[60dvh] w-full rounded-2xl border-2 border-line bg-sheet object-contain" />
          {halted && <Problem>{halted === "quota" ? text.recipe.quota : text.recipe.stuck}</Problem>}
          {!halted && (state === "failed" || (wanted && state === "still")) && <Problem>{text.recipe.failed}</Problem>}
          <Button onClick={() => void go(true)} disabled={busy} className="min-h-18 text-2xl">
            {state === "sending" ? text.sending : text.recipe.send}
          </Button>
          <Pick label={text.recipe.other} busy={busy} quiet onFile={take} />
        </div>
      )}
    </div>
  );
}

function photoProblemText(problem: RecipePhotoProblem, text: ElderText) {
  switch (problem) {
    case "empty":
      return text.recipe.photoEmpty;
    case "type":
      return text.recipe.photoType;
    case "big":
      return text.recipe.photoBig;
    case "reduce":
      return text.recipe.photoReduce;
    default:
      return text.recipe.photoUnreadable;
  }
}

export function Pick({ label, camera = false, quiet = false, busy, onFile }: { label: string; camera?: boolean; quiet?: boolean; busy: boolean; onFile: (file: File) => void }) {
  const look = quiet ? "text-leaf underline underline-offset-4" : camera ? "min-h-18 bg-lamp text-2xl text-[#300c43] hover:bg-lamp-deep" : "min-h-16 border-2 border-ink text-xl hover:bg-ink/5";
  return (
    <label
      className={`flex min-h-13 cursor-pointer items-center justify-center rounded-full px-6 text-center font-semibold transition-colors focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-leaf has-disabled:pointer-events-none has-disabled:opacity-50 ${look}`}
    >
      {label}
      <input
        type="file"
        accept="image/*"
        capture={camera ? "environment" : undefined}
        disabled={busy}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
    </label>
  );
}
