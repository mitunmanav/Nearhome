"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type ChangeEvent, type CSSProperties } from "react";

import { oneAtATime, useSendAgain } from "@/lib/send-again";
import { Button, ButtonLink } from "@/ui/button";
import { Problem } from "@/ui/layout";

import { Canvas } from "./canvas";
import { Closing } from "./closing";
import { findWork, forgetWork, keepWork, workKey, type Work } from "./kept";
import { photoPicture, type Picture } from "./picture";
import { sendDrawing, sendWork, type Place } from "./send";
import { colours, eraser, sizes, tallSheet, wideSheet, type Sheet } from "./strokes";
import { Tools, type Brush } from "./tools";

const says = {
  photo: "This picture didn't open. Try another one, or take a new photo.",
  empty: "There's nothing on the paper yet.",
  failed: "It isn't saved yet. Your drawing is safe on this phone. When the internet is back and this page is open, it goes by itself.",
  full: "This story can't hold more drawings. A grown-up can take one out of the family book. Yours waits here.",
  closed: "This story isn't in the room right now. Your drawing waits here on this phone.",
};

const sideways = "(orientation: landscape)";
function watchTurn(changed: () => void) {
  const screen = window.matchMedia(sideways);
  screen.addEventListener("change", changed);
  return () => screen.removeEventListener("change", changed);
}

const fresh = (): Work => ({ drawingId: crypto.randomUUID(), sheet: null, strokes: [], photo: null });

type Props = {
  place: Place;
  back: string;
  /** For a grandparent who can't be called. The child draws what they think, and nothing asks about a call. */
  rests: boolean;
  send?: typeof sendDrawing;
  /** The address of the family book. The sample stories have their own, and can be walked on without drawing. */
  book?: string;
};

/** Draw the ending with a finger, or use a photo of a paper drawing. Nothing leaves the phone before "Save". */
export function Draw({ place, back, rests, send = sendDrawing, book }: Props) {
  const key = workKey(place.storyId, place.saverId);
  // Empty until something is on the paper.
  const [work, setWork] = useState<Work | null>(null);
  const touched = useRef(false);
  /** True if the phone's own storage holds this drawing. */
  const stored = useRef(false);
  const [brush, setBrush] = useState<Brush>({ colour: colours[0].value, size: sizes[1].value, rubbing: false });
  const [state, setState] = useState<"open" | "reading" | "saving" | "saved">("open");
  const [problem, setProblem] = useState<keyof typeof says | null>(null);
  const turned = useSyncExternalStore(watchTurn, () => window.matchMedia(sideways).matches, () => false);

  useEffect(() => {
    let current = true;
    void findWork(key).then((kept) => {
      if (!kept || !current || touched.current) return;
      stored.current = true;
      setWork(kept);
    });
    return () => {
      current = false;
    };
  }, [key]);

  /** Every change makes it a new drawing, so a try that arrived halfway can't be mixed up with this one. */
  const change = (next: Partial<Work>) => {
    touched.current = true;
    const changed = { ...(work ?? fresh()), ...next, drawingId: crypto.randomUUID(), wanted: false };
    setProblem(null);
    if (!changed.photo && !changed.strokes.length) {
      setWork(null);
      return void forgetWork(key);
    }
    setWork(changed);
    void keepWork(key, changed);
  };

  // An empty sheet turns with the phone. Once something is on it, it keeps its shape.
  const sheet = work?.sheet ?? (turned ? wideSheet : tallSheet);
  const strokes = work?.strokes ?? none;
  const photo = work?.photo ?? null;
  const busy = state !== "open";

  const usePhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setState("reading");
    setProblem(null);
    try {
      change({ photo: await photoPicture(file), sheet: null, strokes: [] });
    } catch {
      setProblem("photo");
    }
    setState("open");
  };

  const save = async (tapped: boolean) => {
    if (!work || busy) return;
    const wanted = { ...work, sheet, wanted: true };
    await oneAtATime(`drawing ${wanted.drawingId}`, async () => {
      // Another tab was faster. Sending it once more could bring back a drawing that was removed since.
      if (!tapped && stored.current) {
        const there = await findWork(key);
        if (there?.drawingId !== wanted.drawingId) return there ? undefined : setState("saved");
      }
      setState("saving");
      setProblem(null);
      if (tapped) {
        setWork(wanted);
        stored.current = await keepWork(key, wanted);
      }
      try {
        const sent = await sendWork(wanted, place, send);
        if (sent === "saved") {
          void forgetWork(key, wanted.drawingId);
          return setState("saved");
        }
        setProblem(sent);
        // An empty paper has nowhere to go, so it doesn't wait for the internet either.
        if (sent === "empty") {
          setWork({ ...wanted, wanted: false });
          void keepWork(key, { ...wanted, wanted: false });
        }
      } catch {
        setProblem("failed");
      }
      setState("open");
    });
  };
  useSendAgain(work?.wanted && state !== "saved" ? work.drawingId : null, false, () => void save(false));

  if (state === "saved") return <Closing rests={rests} book={book} />;

  return (
    <div className="fixed inset-0 flex touch-none flex-col gap-2 overscroll-none bg-sky pt-[max(0.5rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] select-none">
      <header className="flex items-center gap-1">
        <Link href={back} aria-label="Back to the story" className="grid size-12 shrink-0 place-items-center rounded-full text-ink">
          <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m15 5-7 7 7 7" />
          </svg>
        </Link>
        <h1 className="min-w-0 text-2xl md:text-4xl short:text-2xl">{rests ? "What happened next?" : "Draw the ending"}</h1>
        {book && (
          <ButtonLink href={book} look={work ? "plain" : "main"} data-next="" className="ml-auto min-h-12 shrink-0 px-4! max-[374px]:text-sm">
            Family book
          </ButtonLink>
        )}
      </header>

      <main className="flex min-h-0 flex-1 flex-col gap-3 landscape:flex-row">
        <div className="grid min-h-0 min-w-0 flex-1 place-items-center [container-type:size]">
          {photo ? (
            <Photo picture={photo} />
          ) : (
            // As large as fits, in the shape of the sheet.
            // An empty sheet takes the shape of the screen from the first moment, before this code runs.
            <div
              className="relative aspect-(--shape) w-[min(100cqw,100cqh*var(--shape))] [--shape:var(--tall)] landscape:[--shape:var(--wide)]"
              style={work ? shape("--tall", sheet, "--wide", sheet) : shape("--tall", tallSheet, "--wide", wideSheet)}
            >
              <Canvas
                sheet={sheet}
                strokes={strokes}
                brush={brush.rubbing ? eraser(brush.size) : { colour: brush.colour, size: brush.size }}
                disabled={busy}
                onBegin={() => {
                  touched.current = true;
                  if (!work) setWork({ ...fresh(), sheet });
                }}
                onStroke={(stroke) => change({ sheet, strokes: [...strokes, stroke] })}
              />
              {!work && <p className="pointer-events-none absolute inset-0 grid place-items-center px-6 text-center text-xl text-[#725d81]">Draw here</p>}
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-col justify-end gap-2 landscape:w-80 landscape:justify-center-safe landscape:overflow-y-auto lg:landscape:w-88 lg:landscape:gap-5 lg:landscape:self-center lg:landscape:rounded-3xl lg:landscape:bg-sheet lg:landscape:p-6">
          {problem && <Problem>{says[problem]}</Problem>}
          {photo ? (
            <Button look="quiet" disabled={busy} onClick={() => change({ photo: null })}>
              Not this picture
            </Button>
          ) : (
            <Tools
              brush={brush}
              onBrush={(change) => setBrush((old) => ({ ...old, ...change }))}
              started={work !== null}
              canUndo={strokes.length > 0 && !busy}
              onUndo={() => change({ strokes: strokes.slice(0, -1), ...(strokes.length === 1 && { sheet: null }) })}
              onClear={() => !busy && change({ strokes: [], sheet: null })}
            />
          )}

          {/* Both share one place, so the paper doesn't jump when the first line is drawn. */}
          <div className="grid *:col-start-1 *:row-start-1">
            <div className={`flex items-center justify-center gap-2 ${work ? "invisible" : ""}`}>
              <PhotoButton camera label={state === "reading" ? "One moment" : "Take a photo"} disabled={busy} onChange={usePhoto} />
              <PhotoButton label="Choose a photo" disabled={busy} onChange={usePhoto} />
            </div>
            <Button className={`min-h-16 text-xl ${work ? "" : "invisible"}`} disabled={busy || !work} onClick={() => void save(true)}>
              {state === "saving" ? "Saving" : problem === "failed" ? "Try again" : "Save my drawing"}
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}

const none: Work["strokes"] = [];
const shape = (one: string, a: Sheet, other: string, b: Sheet) => ({ [one]: a.width / a.height, [other]: b.width / b.height }) as CSSProperties;

/** Two buttons, because some phones offer only the camera or only the pictures behind a single one. */
function PhotoButton({ label, camera = false, disabled, onChange }: { label: string; camera?: boolean; disabled: boolean; onChange: (event: ChangeEvent<HTMLInputElement>) => void }) {
  return (
    <label className={`inline-flex min-h-16 flex-1 cursor-pointer items-center justify-center rounded-full border-2 border-ink px-3 text-center leading-tight font-semibold focus-within:outline-3 focus-within:outline-leaf ${disabled ? "opacity-50" : ""}`}>
      {label}
      <input type="file" accept="image/*" capture={camera ? "environment" : undefined} disabled={disabled} onChange={onChange} className="sr-only" />
    </label>
  );
}

function Photo({ picture }: { picture: Picture }) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (!image.current) return;
    const url = URL.createObjectURL(picture.file);
    image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [picture]);
  // eslint-disable-next-line @next/next/no-img-element -- it is on this phone only
  return <img ref={image} alt="Your drawing" width={picture.width} height={picture.height} className="size-auto max-h-[100cqh] max-w-[100cqw] rounded-2xl" />;
}
