"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";

import { Ask, type AskProps } from "@/features/ask/ask";
import { Hoop } from "@/ui/art/hoop";
import { ButtonLink } from "@/ui/button";
import { PlayMark } from "@/ui/play-mark";

import { BedtimeEnd } from "./bedtime-end";
import { lineDone } from "./light";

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
  /** Shown faintly in the hoop while the story is told. It is gone when the voice stops. */
  picture: ReactNode;
  /** The teller's face in the hoop once the voice stops. Only the made-up families have one, so a real family's hoop stays empty. */
  face?: ReactNode;
  /** Called when the voice is asked to start. Only the sample stories use it. */
  onHear?: () => void;
  /** A quiet link beside "Story cards" once the story is over. Only the sample stories pass one. */
  more?: ReactNode;
  /** A frame with the logo and the steps stands around it, as in the sample stories. It goes dark and fades with this screen. */
  framed?: boolean;
};

/** Without a frame it is the whole screen and keeps its own edges. */
const alone =
  "min-h-dvh bg-night pt-[max(1.5rem,env(safe-area-inset-top))] pr-[max(1.25rem,env(safe-area-inset-right))] pb-[max(1.25rem,env(safe-area-inset-bottom))] pl-[max(1.25rem,env(safe-area-inset-left))]";

/** How large things are. Inside a frame less room is left, and the screen should still not scroll. */
const sizes = {
  alone: {
    room: "gap-8 low:gap-4 md:gap-12 lg:landscape:gap-x-20 lg:landscape:gap-y-10",
    title: "text-[2.6rem] low:text-3xl md:text-6xl",
    hoop: "w-[min(78vw,42dvh)] low:w-[36dvh] md:w-[min(32rem,46dvh)] lg:landscape:w-[min(36rem,66dvh,44vw)] short:w-[min(18rem,66dvh)]",
    play: "size-24 md:size-28 short:size-20",
  },
  framed: {
    room: "gap-5 [@media(orientation:portrait)_and_(max-height:48rem)]:gap-3 md:gap-10 lg:landscape:gap-x-14 lg:landscape:gap-y-8",
    title: "text-[2.3rem] low:text-[1.7rem] md:text-5xl lg:landscape:text-[3.4rem]",
    hoop: "w-[min(62vw,29dvh)] [@media(orientation:portrait)_and_(max-height:48rem)]:w-[20dvh] md:w-[min(28rem,38dvh)] lg:landscape:w-[min(30rem,56dvh,34vw)] short:w-[min(16rem,54dvh)]",
    play: "size-24 low:size-18 md:size-28 short:size-20",
  },
};

/**
 * One dark screen for falling asleep to a story. No cards and no reading: those wait for the morning.
 * Upright, the hoop stands in the middle under the title. On a wide screen it is large on the left.
 */
export function Bedtime({ title, teller, url, freshUrl, back, ask, until, note, picture, face, onHear, more, framed = false }: Props) {
  const { audio, src, events, phase, seconds, length, play, pause } = useStorySound(url, freshUrl, until);
  const on = phase === "playing" || phase === "starting";
  const ended = phase === "ended";
  const { level, hidden, wake, linger } = useLight(on ? "listening" : ended || phase === "stuck" ? phase : "still", seconds);
  useAwake(on);
  useLockScreen(phase !== "ready" && !ended, { title, teller, playing: on, play, pause });

  // Inside a frame a key may land beside this screen, on the page itself, and still has to bring everything back.
  useEffect(() => {
    if (!framed) return;
    window.addEventListener("keydown", wake);
    return () => window.removeEventListener("keydown", wake);
  }, [framed, wake]);

  const tap = () => {
    if (on) return pause();
    onHear?.();
    play();
  };

  /** In a sample story the way to the cards is the main button until the voice stops. Then the call is: only the teller knows the ending. */
  const walk = ask?.pretend === true;
  const button = `transition-[opacity,scale] duration-300 ${hidden ? "opacity-0" : ""}`;
  const size = framed ? sizes.framed : sizes.alone;
  // A frame has the page's <main> already.
  const Room = framed ? "div" : "main";
  return (
    <div
      onClick={wake}
      onKeyDown={wake}
      // The frame's header and steps read both: night colours, and gone with the buttons.
      data-night={framed || undefined}
      data-hush={framed ? hidden : undefined}
      className={`flex flex-col items-center text-center text-day ${framed ? "flex-1" : alone}`}
    >
      {/* Also covers the light page behind, when a finger pulls past the edge. */}
      <div aria-hidden="true" className="fixed inset-0 -z-10 bg-night" />
      <audio ref={audio} src={src} preload="auto" {...events} />

      <Room className={`flex w-full max-w-2xl flex-1 flex-col items-center justify-center lg:landscape:grid lg:landscape:max-w-6xl lg:landscape:grid-cols-[auto_minmax(0,1fr)] lg:landscape:content-center lg:landscape:text-left short:grid short:max-w-3xl short:grid-cols-[auto_minmax(0,1fr)] short:content-center short:gap-x-10 short:gap-y-3 ${size.room}`}>
        {/* Both texts share one place, so nothing moves when the story ends. */}
        <div className="grid items-end *:col-start-1 *:row-start-1">
          <div className={ended ? "invisible" : ""}>
            <h1 className={`wrap-anywhere short:text-3xl ${title.length > 40 ? "text-3xl low:text-2xl md:text-5xl" : size.title}`}>{title}</h1>
            <p className="mt-2 text-xl text-day/80 low:mt-1 low:text-lg md:text-2xl short:text-lg">{teller} tells it</p>
            {note && <p className="mx-auto mt-2 max-w-md text-day/80 low:mt-1 low:text-base low:leading-snug lg:landscape:mx-0 short:text-base">{note}</p>}
          </div>
          <div role="status">{ended && <BedtimeEnd teller={teller} rests={!ask} />}</div>
        </div>

        <div className="relative grid place-items-center lg:landscape:col-start-1 lg:landscape:row-span-2 lg:landscape:row-start-1 short:col-start-1 short:row-span-2 short:row-start-1">
          <Hoop dark done={ended ? 1 : lineDone(seconds, length)} lamp={ended} className={size.hoop}>
            {!ended && <div className="opacity-45 *:size-full">{picture}</div>}
            {ended && face && <div className="opacity-85 transition-opacity delay-700 duration-1000 *:size-full starting:opacity-0">{face}</div>}
          </Hoop>
          {!ended && (
            <button
              type="button"
              aria-label={on ? "Pause the story" : `Listen to ${teller}`}
              onClick={tap}
              className={`absolute grid place-items-center rounded-full bg-lamp text-[#300c43] active:scale-95 ${size.play} ${button}`}
            >
              <PlayMark playing={on} />
            </button>
          )}
        </div>

        {/* As tall as the buttons with their longest answer, so the line stays in its place at the end. */}
        <div className="flex min-h-38 max-w-80 flex-col low:min-h-32 lg:landscape:justify-self-start short:min-h-0 short:justify-self-center">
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
      </Room>

      <div className={`flex flex-wrap items-center justify-center gap-x-6 ${button}`}>
        {walk ? (
          <ButtonLink href={back} look="light" data-next={ended ? undefined : ""} className="min-h-14 px-8 text-lg short:min-h-12">
            Story cards
          </ButtonLink>
        ) : (
          <Link href={back} className="inline-flex min-h-13 items-center px-4 text-day/80 underline underline-offset-4">
            Story cards
          </Link>
        )}
        {ended && more}
      </div>

      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-10 bg-[black] transition-opacity duration-500 ease-linear" style={{ opacity: 1 - level }} />
      {/* In the dark this takes the first tap, so nobody pauses the story by touching the screen. */}
      {hidden && <div aria-hidden="true" className="fixed inset-0 z-20 cursor-pointer" />}
    </div>
  );
}
