"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { checkAudioFile, type AudioFileProblem } from "@/features/record/audio-file";
import { clock, soundLength } from "@/features/record/format";
import { Listen } from "@/features/record/tell";
import { useRecorder, type Take } from "@/features/record/use-recorder";
import { VoiceLine } from "@/features/record/voice-line";
import { elderText } from "@/features/story/elder-text";
import { languages } from "@/lib/languages";
import { useLineAwake } from "@/lib/line-awake";
import { Button, ButtonLink } from "@/ui/button";
import { Field, Select } from "@/ui/field";
import { Problem } from "@/ui/layout";

import { findStory, keepStory } from "./my-story";
import { longestTrySeconds, mostBytes, tryReply, type TryProblem } from "./try-limits";

export const says: Record<TryProblem | "no_cards" | "offline" | "sample" | "short" | "empty" | "type" | "big" | "unreadable" | "long" | "file_short", string> = {
  closed: "Trying your own story isn't open right now. The sample story still works.",
  full: "Visitors have used up today's tries. Come back tomorrow, or walk through the sample story.",
  slow: "That was a lot in a short time. Take a break of half an hour, then go on. The sample family always works.",
  busy: "The cards didn't come this time. Your recording is still on this page. Try again in a minute.",
  quiet: "No words were heard. Tell it again, a little closer to the microphone.",
  refused: "This recording couldn't be read. Tell it again, or use another browser.",
  no_cards: "Sarvam didn't make the cards this time. Try again, or use Nani's sample recording.",
  too_big: "This recording is too large. Tell a shorter one.",
  offline: "It didn't get through. Your recording is still on this page. Check the internet, then try again.",
  sample: "The sample recording didn't load. Check the internet, then try again, or choose your own.",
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
const worthAnother: (keyof typeof says)[] = ["busy", "offline", "no_cards", "sample"];
/** These speak of the sample, so its button stands beside the recording too. */
const offersSample: (keyof typeof says | null)[] = ["no_cards", "sample"];

const shortestSeconds = 5;
const usualName = "Nani";

const nothing = () => undefined;

/** A visitor tells half a story and sees its cards. The recording and cards stay in this browser. */
export function TryStory() {
  const router = useRouter();
  const { text } = elderText("en-IN");
  const [language, setLanguage] = useState("hi-IN");
  const [name, setName] = useState(usualName);
  const [take, setTake] = useState<Take | null>(null);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState<keyof typeof says | null>(null);
  const [haveStory, setHaveStory] = useState(false);
  const [sampleVoice, setSampleVoice] = useState(false);

  useEffect(() => {
    let current = true;
    void findStory().then((kept) => {
      if (current) setHaveStory(Boolean(kept));
    });
    return () => {
      current = false;
    };
  }, []);

  const done = useCallback((next: Take) => {
    setSampleVoice(false);
    if (next.seconds < shortestSeconds) return setProblem("short");
    setTake(next);
  }, []);
  const recorder = useRecorder({ onSave: nothing, onDone: done, longest: longestTrySeconds });
  useLineAwake(recorder.state);

  const begin = () => {
    setTake(null);
    setProblem(null);
    setSampleVoice(false);
    void recorder.start();
  };

  const takeFile = async (file: File) => {
    setProblem(null);
    setSampleVoice(false);
    setChecking(true);
    const result = await checkAudioFile(file, { mostBytes, shortestSeconds, longestSeconds: longestTrySeconds }, soundLength);
    setChecking(false);
    if (!result.ok) return setProblem(fileProblems[result.problem]);
    setTake(result.take);
  };

  const takeSample = async () => {
    setProblem(null);
    setChecking(true);
    try {
      const response = await fetch("/sample/try-nani.mp3");
      if (!response.ok) throw new Error("sample");
      const file = new File([await response.blob()], "try-nani.mp3", { type: "audio/mpeg" });
      const result = await checkAudioFile(file, { mostBytes, shortestSeconds, longestSeconds: longestTrySeconds }, soundLength);
      // Only now, so that the visitor's own recording keeps its language when the sample doesn't load.
      if (result.ok) setLanguage("hi-IN");
      if (!result.ok) return setProblem(fileProblems[result.problem]);
      setSampleVoice(true);
      setTake(result.take);
    } catch {
      setProblem("sample");
    } finally {
      setChecking(false);
    }
  };

  const send = async () => {
    if (!take || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const response = await fetch(`/api/try?language=${language}`, { method: "POST", headers: { "content-type": take.type }, body: take.sound, signal: AbortSignal.timeout(60_000) });
      const reply = tryReply.parse(await response.json());
      if (!reply.ok) {
        setProblem(reply.problem);
        setBusy(false);
        return;
      }
      await keepStory({ ...reply.story, teller: name.trim() || usualName, language }, take.sound, { signature: reply.signature, sampleVoice });
      router.push("/demo/mine/story");
    } catch (error) {
      setProblem(error instanceof Error && error.name === "TimeoutError" ? "busy" : "offline");
      setBusy(false);
    }
  };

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
    <div className="grid flex-1 content-center gap-x-10 gap-y-4 md:gap-y-6 lg:grid-cols-2 lg:items-center">
      <div className="contents rounded-3xl md:block md:stitched md:bg-indigo md:print-dots md:p-9 md:text-day lg:self-stretch lg:p-12 short:p-6">
        <div className="order-1">
          <h1 className="text-[2.6rem] leading-[1.05] md:text-6xl short:text-4xl">Tell half a story</h1>
          <p className="mt-2 max-w-[46ch] text-base text-soft md:hidden">Tell the start of any story, then stop before the ending.</p>
          <p className="mt-3 hidden max-w-[46ch] text-lg text-soft md:block md:text-day/90">
            Tell the start of any story, in your own language, for up to half a minute. Stop just before the ending. You get story cards with your own voice.
          </p>
        </div>
        <div className="order-3">
          <h2 className="text-xl md:mt-7 md:text-2xl">Before you start</h2>
          <ul className="mt-2 flex max-w-[50ch] list-disc flex-col gap-1.5 pl-5 text-soft md:text-day/90">
            <li>This is for a grown-up.</li>
            <li>When you tap “{makeCardsLabel}”, the recording goes through our server to a company called Sarvam, which turns it into text. Sarvam has its own rules about what it keeps.</li>
            <li>Nearhome&apos;s server keeps nothing. Your story stays in this browser, and you can take it out in the family book.</li>
          </ul>
        </div>
      </div>

      <div className="order-2 flex flex-col gap-3 rounded-3xl bg-sheet p-5 md:gap-4 sm:p-7">
        {haveStory && !take && (
          <ButtonLink href="/demo/mine/story" look="quiet" className="-ml-3 self-start">
            Go on with your story
          </ButtonLink>
        )}
        {take ? (
          <div className="animate-arrive flex flex-col gap-4">
            <Listen key={take.seconds} recording={take} text={text} />
            {problem && <Problem>{says[problem]}</Problem>}
            {busy ? (
              // Exactly as tall as the two buttons underneath, so the page never moves while it waits.
              <div role="status" className="flex h-[8.25rem] flex-col gap-3">
                <p>Making your cards. This can take a minute.</p>
                <div aria-hidden="true" className="animate-breathe flex min-h-0 flex-1 items-center gap-3 rounded-3xl bg-sky px-4">
                  <span className="size-9 shrink-0 rounded-full bg-sheet shadow-[inset_0_0_0_1px_var(--color-line)]" />
                  <span className="flex min-w-0 flex-1 flex-col gap-2">
                    <span className="h-2.5 w-full rounded-full bg-sheet shadow-[inset_0_0_0_1px_var(--color-line)]" />
                    <span className="h-2.5 w-2/3 rounded-full bg-sheet shadow-[inset_0_0_0_1px_var(--color-line)]" />
                  </span>
                </div>
              </div>
            ) : (
              <>
                {(!problem || worthAnother.includes(problem)) && (
                  <>
                    <Button onClick={send} disabled={checking} className="min-h-16 text-xl">
                      {problem && problem !== "sample" ? "Try again" : makeCardsLabel}
                    </Button>
                    {offersSample.includes(problem) && (
                      <Button look="plain" onClick={() => void takeSample()} disabled={checking}>
                        Use Nani&apos;s sample recording
                      </Button>
                    )}
                  </>
                )}
                <Button look="quiet" onClick={begin}>
                  {text.again}
                </Button>
              </>
            )}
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
            <Field label="What would a child call you?" hint="Shown on the cards. Sarvam gets it only when you ask for questions or practise the call." value={name} maxLength={40} autoComplete="off" onChange={(event) => setName(event.target.value)} />
            {recorder.state === "blocked" && <Problem>{text.noMic}</Problem>}
            {problem && <Problem>{says[problem]}</Problem>}
            <p className="text-sm text-soft md:hidden">This is for a grown-up. Your recording goes to Sarvam.</p>
            <Button onClick={begin} disabled={recorder.state === "asking" || checking} className="min-h-16 py-2 text-xl">
              I&apos;m a grown-up and I agree. Start
            </Button>
            <Button look="plain" onClick={() => void takeSample()} disabled={checking || recorder.state === "asking"}>
              Use Nani&apos;s sample recording
            </Button>
            <p className="text-sm text-soft">No microphone? This one tells a story in Hindi. Voice by Sarvam.</p>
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
