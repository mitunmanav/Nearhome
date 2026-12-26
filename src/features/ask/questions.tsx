"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { elderText } from "@/features/story/elder-text";
import { htmlLang } from "@/lib/languages";
import { Problem } from "@/ui/layout";
import { PlayMark } from "@/ui/play-mark";

import { checkQuestions, markHeard } from "./actions";
import { voiceAddress, writtenQuestion, type Question } from "./question";
import { useVoice } from "./use-voice";

const checkEveryMs = 60_000;

type Call = { label: string; start: () => void };

type Props = {
  tellerId: string;
  language: string;
  waiting: Question[];
  /** False for a parent looking in. They can listen, but the question keeps waiting for the grandparent. */
  ownPhone: boolean;
  /** While the microphone is on, or during a call: nothing to see, and no sound that could end up in the story. */
  quiet: boolean;
  /** Calls the child. Missing for a parent looking in. */
  call?: Call;
  check?: typeof checkQuestions;
  mark?: typeof markHeard;
};

/** "And then?" on the grandparent's screen, above the record button. */
export function Questions({ tellerId, language, waiting, ownPhone, quiet, call, check = checkQuestions, mark = markHeard }: Props) {
  const [latest, setLatest] = useState(waiting);
  // The last one heard stays until the page is opened again, so it can be played once more.
  const [heard, setHeard] = useState<Question | null>(null);
  const [failed, setFailed] = useState(false);
  const shown = [...(heard ? [heard] : []), ...latest.filter((question) => question.id !== heard?.id)];

  const look = useCallback(async () => {
    const found = await check(tellerId).catch(() => null);
    if (!found) return;
    // The same recording comes with a new address each time. Loading it again would only cost data.
    setLatest((old) => found.map((question) => ({ ...question, voice: old.find((q) => q.id === question.id)?.voice ?? question.voice })));
  }, [check, tellerId]);

  const hear = async (id: string) => {
    const question = latest.find((q) => q.id === id);
    if (!ownPhone || !question || heard?.id === id) return;
    setFailed(false);
    setHeard(question);
    if (await mark(id).catch(() => false)) return look();
    setHeard(null);
    setFailed(true);
  };

  // One voice at a time.
  const playing = useRef<(() => void) | null>(null);
  const takeTurn = (stop: () => void) => {
    if (playing.current !== stop) playing.current?.();
    playing.current = stop;
  };

  useEffect(() => {
    if (quiet) return;
    // Not a page refresh: without internet that would leave the page, and a story may be waiting on it.
    const lookIfSeen = () => {
      if (document.visibilityState === "visible") void look();
    };
    const timer = setInterval(lookIfSeen, checkEveryMs);
    document.addEventListener("visibilitychange", lookIfSeen);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", lookIfSeen);
    };
  }, [quiet, look]);

  if (!shown.length) return null;

  const { text, lang } = elderText(language);
  return (
    <div lang={lang} className={`mx-auto mb-10 flex w-full max-w-3xl flex-col gap-4 ${quiet ? "invisible" : ""}`}>
      {shown.map((question) => (
        <QuestionCard
          key={question.id}
          question={question}
          language={language}
          ownPhone={ownPhone}
          quiet={quiet}
          call={call}
          done={question.id === heard?.id}
          onHeard={() => void hear(question.id)}
          onPlay={takeTurn}
        />
      ))}
      {failed && <Problem>{text.notNoted}</Problem>}
    </div>
  );
}

type CardProps = Pick<Props, "language" | "ownPhone" | "quiet" | "call"> & { question: Question; done: boolean; onHeard: () => void; onPlay: (stop: () => void) => void };

function QuestionCard({ question, language, ownPhone, quiet, call, done, onHeard, onPlay }: CardProps) {
  const { text } = elderText(language);
  const words = writtenQuestion(language);
  // The child's own voice first. If it can't be loaded or played here, the fixed sentence takes its place.
  const own = useVoice(question.voice, onHeard);
  const isOwn = own.state !== "none";
  const fixed = useVoice(isOwn ? null : voiceAddress(language), onHeard);
  const voice = isOwn ? own : fixed;
  const playing = voice.playing !== null;
  const { stop } = voice;

  useEffect(() => {
    if (quiet) stop();
  }, [quiet, stop]);

  const play = () => {
    onPlay(stop);
    voice.play(question.id);
  };

  return (
    <section className="animate-arrive rounded-3xl bg-night p-5 text-day md:p-8">
      <h2 className="text-2xl md:text-3xl">{text.question(question.who)}</h2>
      <p className="mt-1 text-lg text-day/80">
        {text.toldOn(question.day)}
        {question.opening && (
          <span {...htmlLang(question.language)} className="line-clamp-2">
            “{question.opening}”
          </span>
        )}
      </p>
      {isOwn ? (
        <p className="mt-4 text-xl">{text.ownVoice}</p>
      ) : (
        <p {...htmlLang(words.language)} className="mt-4 font-heading text-3xl leading-tight font-bold">
          {words.text}
        </p>
      )}

      {voice.state === "none" ? (
        ownPhone && (
          <button type="button" onClick={onHeard} disabled={done} className="btn-grape mt-5 min-h-16 w-full rounded-full px-6 text-xl font-semibold transition-transform active:scale-[0.97] disabled:bg-none disabled:text-day disabled:shadow-none">
            {done ? `✓ ${text.heard}` : text.heard}
          </button>
        )
      ) : (
        <button type="button" onClick={playing ? stop : play} disabled={voice.state === "loading"} className="mt-5 flex w-full items-center gap-4 text-left disabled:opacity-50">
          <span className="grid size-20 shrink-0 place-items-center rounded-full bg-lamp text-[#300c43] transition-transform active:scale-95">
            <PlayMark playing={playing} />
          </span>
          <span className="text-xl font-semibold">{playing ? text.pause : text.hear}</span>
        </button>
      )}

      <p className="mt-5 text-xl">{text.endingOnCall}</p>
      {call && (
        <button type="button" onClick={call.start} className="mt-3 min-h-16 w-full rounded-full border-2 border-lamp px-6 text-xl font-semibold transition-transform active:scale-[0.97]">
          {call.label}
        </button>
      )}
      {!ownPhone && (
        <p lang="en" className="mt-3 text-day/80">
          This keeps waiting until it is heard on the grandparent&apos;s own phone.
        </p>
      )}
    </section>
  );
}
