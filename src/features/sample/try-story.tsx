"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { Deck, type KidStory } from "@/features/kid/deck";
import { checkAudioFile, type AudioFileProblem } from "@/features/record/audio-file";
import { clock, soundLength } from "@/features/record/format";
import { Listen } from "@/features/record/tell";
import { useRecorder, type Take } from "@/features/record/use-recorder";
import { VoiceLine } from "@/features/record/voice-line";
import { elderText } from "@/features/story/elder-text";
import { languages } from "@/lib/languages";
import { clothOf, Place } from "@/ui/art/places";
import { Button, ButtonLink } from "@/ui/button";
import { Field, Select } from "@/ui/field";
import { Problem } from "@/ui/layout";

import { noteTry, useTriedToday } from "./once-a-day";
import { longestTrySeconds, mostBytes, tryReply, type TryProblem } from "./try-limits";

const says: Record<TryProblem | "offline" | "short" | "empty" | "type" | "big" | "unreadable" | "long" | "file_short", string> = {
  closed: "Trying your own story isn't open right now. The sample story still works.",
  full: "Visitors have used up today's tries. Come back tomorrow, or walk through the sample story.",
  busy: "The cards didn't come this time. Your recording is still on this page. Try again in a minute.",
  quiet: "No words were heard. Tell it again, a little closer to the microphone.",
  refused: "This recording couldn't be read. Tell it again, or use another browser.",
  too_big: "This recording is too large. Tell a shorter one.",
  offline: "It didn't get through. Your recording is still on this page. Check the internet, then try again.",
  short: "That was very short. Tell a little more.",
  empty: "That file is empty. Choose another recording.",
  type: "Choose an MP3, M4A, WAV, WebM or Ogg audio file.",
  big: "That recording is larger than 1.5 MB. Choose a shorter one.",
  unreadable: "That file couldn't be opened as audio. Choose another recording.",
  long: "That recording is longer than 28 seconds. Choose one from 5 to 28 seconds.",
  file_short: "That recording is shorter than 5 seconds. Choose one from 5 to 28 seconds.",
};
const fileProblems: Record<AudioFileProblem, keyof typeof says> = { empty: "empty", type: "type", big: "big", unreadable: "unreadable", short: "file_short", long: "long" };
/** After these, sending the same recording again makes sense. */
const worthAnother: (keyof typeof says)[] = ["busy", "offline"];

const shortestSeconds = 5;
const usualName = "Nani";

const triedKey = "nearhome-tried";
const nothing = () => undefined;

/** A visitor tells half a story and sees its cards. Recording and cards live in this page only. */
export function TryStory() {
  const { text } = elderText("en-IN");
  const [language, setLanguage] = useState("hi-IN");
  const [name, setName] = useState(usualName);
  const [take, setTake] = useState<Take | null>(null);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState<keyof typeof says | null>(null);
  const [made, setMade] = useState<{ story: KidStory; url: string } | null>(null);
  const tried = useTriedToday(triedKey);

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

  const takeFile = async (file: File) => {
    setProblem(null);
    setChecking(true);
    const result = await checkAudioFile(file, { mostBytes, shortestSeconds, longestSeconds: longestTrySeconds }, soundLength);
    setChecking(false);
    if (!result.ok) return setProblem(fileProblems[result.problem]);
    setTake(result.take);
  };

  const send = async () => {
    if (!take || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const response = await fetch(`/api/try?language=${language}`, { method: "POST", headers: { "content-type": take.type }, body: take.sound });
      const reply = tryReply.parse(await response.json());
      if (reply.ok) {
        noteTry(triedKey);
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
      // No moving in on this one: a transform here would shrink the night of the last page to this box.
      <div className="flex w-full flex-1 flex-col short:[--above:6.75rem]">
        <p role="status" className="animate-arrive text-sm text-soft transition-colors duration-500 group-has-data-[night=true]/page:text-day/80">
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
            <Button onClick={begin} disabled={recorder.state === "asking" || checking} className="min-h-16 py-2 text-xl">
              I&apos;m a grown-up and I agree. Start
            </Button>
            <p className="text-sm text-soft">Or choose a recording you already have: MP3, M4A, WAV, WebM or Ogg, 5–28 seconds, up to 1.5 MB.</p>
            <label className="flex min-h-13 cursor-pointer items-center justify-center rounded-full border-2 border-ink px-6 text-center font-semibold transition-colors hover:bg-ink/5 focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-leaf has-disabled:pointer-events-none has-disabled:opacity-50">
              {checking ? "Checking the recording" : "Choose an audio file"}
              <input
                type="file"
                accept=".mp3,.m4a,.wav,.webm,.ogg,audio/mpeg,audio/mp4,audio/wav,audio/webm,audio/ogg"
                disabled={checking || recorder.state === "asking"}
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void takeFile(file);
                }}
              />
            </label>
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
