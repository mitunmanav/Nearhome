"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { Deck, type KidStory } from "@/features/kid/deck";
import { clock } from "@/features/record/format";
import { Listen } from "@/features/record/tell";
import { useRecorder, type Take } from "@/features/record/use-recorder";
import { VoiceLine } from "@/features/record/voice-line";
import { elderText } from "@/features/story/elder-text";
import { languages } from "@/lib/languages";
import { clothOf, Place } from "@/ui/art/places";
import { Button, ButtonLink } from "@/ui/button";
import { Field, Select } from "@/ui/field";
import { Problem } from "@/ui/layout";

import { longestTrySeconds, tryReply, type TryProblem } from "./try-limits";

const says: Record<TryProblem | "offline" | "short", string> = {
  closed: "Trying your own story isn't open right now. The sample story still works.",
  full: "Visitors have used up today's tries. Come back tomorrow, or walk through the sample story.",
  busy: "The cards didn't come this time. Your recording is still on this page. Try again in a minute.",
  quiet: "No words were heard. Tell it again, a little closer to the microphone.",
  refused: "This recording couldn't be read. Tell it again, or use another browser.",
  too_big: "This recording is too large. Tell a shorter one.",
  offline: "It didn't get through. Your recording is still on this page. Check the internet, then try again.",
  short: "That was very short. Tell a little more.",
};
/** After these, sending the same recording again makes sense. */
const worthAnother: (keyof typeof says)[] = ["busy", "offline"];

const shortestSeconds = 5;
const usualName = "Nani";

/** One try a day in each browser. Only a polite limit: the real one is the visitors' pot in the database. */
const triedKey = "nearhome-tried";
const today = () => new Date().toDateString();
const triedToday = () => {
  try {
    return localStorage.getItem(triedKey) === today();
  } catch {
    return false;
  }
};
const noteTry = () => {
  try {
    localStorage.setItem(triedKey, today());
  } catch {}
};
const never = () => () => undefined;
const nothing = () => undefined;

/** A visitor tells half a story and sees its cards. Recording and cards live in this page only. */
export function TryStory() {
  const { text } = elderText("en-IN");
  const [language, setLanguage] = useState("hi-IN");
  const [name, setName] = useState(usualName);
  const [take, setTake] = useState<Take | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<keyof typeof says | null>(null);
  const [made, setMade] = useState<{ story: KidStory; url: string } | null>(null);
  const tried = useSyncExternalStore(never, triedToday, () => false);

  const done = useCallback((next: Take) => {
    if (next.seconds < shortestSeconds) return setProblem("short");
    setTake(next);
  }, []);
  const recorder = useRecorder({ onSave: nothing, onDone: done, longest: longestTrySeconds });

  const address = useRef("");
  useEffect(() => () => URL.revokeObjectURL(address.current), []);

  const begin = () => {
    setTake(null);
    setProblem(null);
    void recorder.start();
  };

  const send = async () => {
    if (!take || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const response = await fetch(`/api/try?language=${language}`, { method: "POST", headers: { "content-type": take.type }, body: take.sound });
      const reply = tryReply.parse(await response.json());
      if (reply.ok) {
        noteTry();
        address.current = URL.createObjectURL(take.sound);
        setMade({ story: { ...reply.story, teller: name.trim() || usualName, language }, url: address.current });
      } else setProblem(reply.problem);
    } catch {
      setProblem("offline");
    }
    setBusy(false);
  };

  if (made) {
    return (
      <div className="animate-arrive flex w-full flex-1 flex-col short:[--above:6.75rem]">
        <p role="status" className="text-sm text-soft transition-colors duration-500 group-has-data-[night=true]/page:text-day/80">
          Your story is ready. It is only on this page, and gone when you leave it.
        </p>
        <Deck story={made.story} url={made.url} cloth={clothOf("tree")} pictures={[<Place key="tree" name="tree" />]} />
      </div>
    );
  }

  if (recorder.state === "recording") {
    return (
      <div className="animate-arrive fixed inset-0 z-10 flex flex-col items-center justify-between gap-6 overflow-y-auto bg-night px-6 pt-[max(3rem,env(safe-area-inset-top))] pb-[max(3rem,env(safe-area-inset-bottom))] short:grid short:grid-cols-[minmax(0,1fr)_minmax(0,17rem)] short:content-center-safe short:items-center short:gap-x-8 short:px-[max(2rem,env(safe-area-inset-left),env(safe-area-inset-right))] short:py-4 text-center text-day">
        <div>
          <p role="timer" className="font-heading text-6xl font-bold tabular-nums">
            {clock(Math.ceil(longestTrySeconds - recorder.seconds))}
          </p>
          <h1 className="mt-2 text-2xl">{text.hint}</h1>
        </div>
        <div className="w-full max-w-3xl">
          <VoiceLine sound={recorder.sound} />
        </div>
        <button type="button" autoFocus onClick={recorder.stop} className="flex flex-col items-center gap-5 text-day short:col-start-2 short:row-span-2 short:row-start-1 short:gap-3">
          <span className="grid size-32 place-items-center rounded-full border-4 border-lamp transition-transform active:scale-95">
            <span className="size-12 rounded-xl bg-lamp" />
          </span>
          <span className="text-2xl font-semibold short:text-xl">{text.stop}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="grid flex-1 content-center gap-x-10 gap-y-6 lg:grid-cols-2 lg:items-center">
      <div className="rounded-3xl md:stitched md:bg-indigo md:print-dots md:p-9 md:text-day lg:self-stretch lg:p-12 short:p-6">
        <h1 className="text-[2.6rem] leading-[1.05] md:text-6xl short:text-4xl">Tell half a story</h1>
        <p className="mt-3 max-w-[46ch] text-lg text-soft md:text-day/90">
          Tell the start of any story, in your own language, for up to half a minute. Stop just before the ending. You get story cards with your own voice.
        </p>
        <h2 className="mt-7 text-xl md:text-2xl">Before you start</h2>
        <ul className="mt-2 flex max-w-[50ch] list-disc flex-col gap-1.5 pl-5 text-soft md:text-day/90">
          <li>This is for a grown-up.</li>
          <li>When you tap “{makeCardsLabel}”, the recording goes through our server to a company called Sarvam, which turns it into text. Sarvam has its own rules about what it keeps.</li>
          <li>Nearhome keeps nothing: no recording, no text, no cards. They are gone when you leave this page.</li>
        </ul>
      </div>

      <div className="flex flex-col gap-4 rounded-3xl bg-sheet p-5 sm:p-7">
        {tried && !take ? (
          <>
            <h2 className="text-2xl">You had your try today</h2>
            <p className="text-soft">Each try costs a little, so there is one a day. With your own family there is room for more.</p>
            <ButtonLink href="/start">Start your family</ButtonLink>
          </>
        ) : take ? (
          <div className="animate-arrive flex flex-col gap-4">
            <Listen key={take.seconds} recording={take} text={text} />
            {problem && <Problem>{says[problem]}</Problem>}
            <p role="status" className="empty:hidden">
              {busy && "Making your cards. This can take a minute."}
            </p>
            {(!problem || worthAnother.includes(problem)) && (
              <Button onClick={send} disabled={busy} className="min-h-16 text-xl">
                {busy ? "One moment" : problem ? "Try again" : makeCardsLabel}
              </Button>
            )}
            <Button look="quiet" onClick={begin} disabled={busy}>
              {text.again}
            </Button>
          </div>
        ) : (
          <>
            <Select label="Your language" value={language} onChange={(event) => setLanguage(event.target.value)}>
              {languages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.english === l.native ? l.english : `${l.english}, ${l.native}`}
                </option>
              ))}
            </Select>
            <Field label="What would a child call you?" hint="Shown on the cards. It never leaves this page." value={name} maxLength={40} autoComplete="off" onChange={(event) => setName(event.target.value)} />
            {recorder.state === "blocked" && <Problem>{text.noMic}</Problem>}
            {problem && <Problem>{says[problem]}</Problem>}
            <Button onClick={begin} disabled={recorder.state === "asking"} className="min-h-16 py-2 text-xl">
              I&apos;m a grown-up and I agree. Start
            </Button>
          </>
        )}
        <ButtonLink href="/demo" look="quiet">
          Back to the sample family
        </ButtonLink>
      </div>
    </div>
  );
}

const makeCardsLabel = "Make my cards";
