"use client";

import Link from "next/link";

import { Ask, type AskProps } from "@/features/ask/ask";
import { PlayMark } from "@/ui/play-mark";

import { BedtimeEnd } from "./bedtime-end";
import { lineDone } from "./light";
import { UnfinishedLine } from "./unfinished-line";
import { useAwake } from "./use-awake";
import { useLight } from "./use-light";
import { useLockScreen } from "./use-lock-screen";
import { useStorySound, type Phase } from "./use-story-sound";

const says: Partial<Record<Phase, string>> = {
  ready: "Tap to listen",
  paused: "Tap to go on",
  stuck: "The voice didn't come. Check the internet, then tap to go on from here.",
};

type Props = {
  title: string;
  teller: string;
  url: string | null;
  /** The address of the voice works for an hour. This brings a new one. */
  freshUrl: () => Promise<string | null>;
  back: string;
  /** Nothing if the grandparent isn't to be asked or called. */
  ask: AskProps | null;
  /** Where the story ends, if the file goes on after it. */
  until?: number;
  /** One line under the title. */
  note?: string;
};

/** One dark screen for falling asleep to a story. No cards and no reading: those wait for the morning. */
export function Bedtime({ title, teller, url, freshUrl, back, ask, until, note }: Props) {
  const { audio, src, events, phase, seconds, length, play, pause } = useStorySound(url, freshUrl, until);
  const on = phase === "playing" || phase === "starting";
  const ended = phase === "ended";
  const { level, hidden, wake, linger } = useLight(on ? "listening" : ended || phase === "stuck" ? phase : "still", seconds);
  useAwake(on);
  useLockScreen(phase !== "ready" && !ended, { title, teller, playing: on, play, pause });

  const button = `transition-opacity duration-300 ${hidden ? "opacity-0" : ""}`;
  return (
    <div
      onClick={wake}
      onKeyDown={wake}
      className="flex min-h-dvh flex-col items-center bg-night pt-[max(1.5rem,env(safe-area-inset-top))] pr-[max(1.25rem,env(safe-area-inset-right))] pb-[max(1.25rem,env(safe-area-inset-bottom))] pl-[max(1.25rem,env(safe-area-inset-left))] text-center text-day"
    >
      {/* Also covers the light page behind, when a finger pulls past the edge. */}
      <div aria-hidden="true" className="fixed inset-0 -z-10 bg-night" />
      <audio ref={audio} src={src} preload="auto" {...events} />

      <main className="flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-8 short:grid short:max-w-3xl short:grid-cols-[auto_minmax(0,1fr)] short:content-center short:gap-x-10 short:gap-y-3">
        {/* Both texts share one place, so nothing moves when the story ends. */}
        <div className="grid items-end *:col-start-1 *:row-start-1">
          <div className={ended ? "invisible" : ""}>
            <h1 className="text-[2.6rem]">{title}</h1>
            <p className="mt-2 text-xl text-day/80">{teller} tells it</p>
            {note && <p className="mx-auto mt-2 max-w-md text-day/80">{note}</p>}
          </div>
          <div role="status">{ended && <BedtimeEnd teller={teller} rests={!ask} />}</div>
        </div>

        <div className="relative grid place-items-center short:col-start-1 short:row-span-2 short:row-start-1">
          <UnfinishedLine night width={3} done={ended ? 1 : lineDone(seconds, length)} open={ended} className="size-[min(18rem,45dvh)] md:size-[min(24rem,45dvh)] short:size-[min(18rem,60dvh)]" />
          {!ended && (
            <button
              type="button"
              aria-label={on ? "Pause the story" : `Listen to ${teller}`}
              onClick={on ? pause : play}
              className={`absolute grid size-24 place-items-center rounded-full bg-lamp text-ink active:scale-95 ${button}`}
            >
              <PlayMark playing={on} />
            </button>
          )}
        </div>

        {/* As tall as the buttons with their longest answer, so the line stays in its place at the end. */}
        <div className="flex min-h-38 max-w-80 flex-col short:min-h-0 short:justify-self-center">
          {ended ? (
            // Asking must not light up the room, so this tap doesn't reach `wake`.
            <div
              onClick={(event) => {
                event.stopPropagation();
                linger();
              }}
              onKeyDown={(event) => event.stopPropagation()}
              className="transition-opacity delay-700 duration-1000 starting:opacity-0"
            >
              {ask && <Ask {...ask} teller={teller} bedtime={{ hidden }} />}
            </div>
          ) : (
            <p role="status" className="text-lg">
              {/* A quick start needs no words, so these come only after a moment. */}
              {phase === "starting" ? <span className="animate-arrive inline-block [animation-delay:1s]">The voice is on its way</span> : says[phase]}
            </p>
          )}
        </div>
      </main>

      <Link href={back} className={`inline-flex min-h-13 items-center px-4 text-day/80 underline underline-offset-4 ${button}`}>
        Story cards
      </Link>

      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-10 bg-[black] transition-opacity duration-500 ease-linear" style={{ opacity: 1 - level }} />
      {/* In the dark this takes the first tap, so nobody pauses the story by touching the screen. */}
      {hidden && <div aria-hidden="true" className="fixed inset-0 z-20 cursor-pointer" />}
    </div>
  );
}
