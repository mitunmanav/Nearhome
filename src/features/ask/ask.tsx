"use client";

import Link from "next/link";
import { useOptimistic, useState, useSyncExternalStore, useTransition } from "react";

import { OwnVoice } from "./own-voice";
import type { Asked } from "./question";
import type { sendVoice, VoicePlace } from "./send-voice";

export type AskProps = {
  asked: Asked;
  /** The message for the grandparent, in the language they read. */
  nudge: string;
  /** Says whether a question now waits. */
  send: () => Promise<boolean>;
  /** The call screen for this grandparent. */
  call: string;
  /** For the sample family. It says that nothing is sent, and leaves WhatsApp out. */
  pretend?: boolean;
  /** Only if a parent agreed that the child may ask in their own voice. `done` brings the page up to date. */
  voice?: { place: VoicePlace; done: () => Promise<void>; send?: typeof sendVoice };
};

const never = () => () => undefined;

type Props = AskProps & {
  teller: string;
  /** For the dark: no bright button, and buttons that fade with the others. */
  bedtime?: { hidden: boolean };
  /** False where the page has its own call button already. */
  withCall?: boolean;
};

/** One tap asks the grandparent what happened next. It shows as sent at once, and goes back if it wasn't. */
export function Ask({ asked, nudge, send, call, teller, bedtime, pretend, voice, withCall = true }: Props) {
  const [now, show] = useOptimistic(asked);
  const [failed, setFailed] = useState(false);
  const [busy, start] = useTransition();
  const [talking, setTalking] = useState(false);
  const site = useSyncExternalStore(never, () => window.location.origin, () => "");

  const ask = () => {
    if (busy) return;
    setFailed(false);
    start(async () => {
      show("waiting");
      // After a yes the page brings the real state. After a no the old one comes back by itself.
      const sent = await send().catch(() => false);
      if (!sent) start(() => setFailed(true));
    });
  };

  const askedAloud = () => {
    setTalking(false);
    setFailed(false);
    start(async () => {
      show("waiting");
      await voice?.done().catch(() => undefined);
    });
  };

  // Not at bedtime: talking to a phone would wake everybody up again.
  if (talking && voice && now !== "waiting") return <OwnVoice teller={teller} place={voice.place} send={voice.send} onAsked={askedAloud} onLeave={() => setTalking(false)} />;

  const fades = bedtime ? `transition-opacity duration-300 ${bedtime.hidden ? "opacity-0" : ""}` : "";
  const strong = `inline-flex min-h-16 items-center justify-center rounded-full px-8 text-xl font-semibold transition-transform active:scale-[0.97] ${bedtime ? "border-2 border-lamp text-day" : "bg-lamp text-[#300c43]"}`;
  const quiet = "inline-flex min-h-13 items-center font-semibold text-day underline underline-offset-4";

  return (
    <div className={`flex flex-col gap-2 text-lg ${bedtime ? "items-center lg:landscape:items-start" : "items-start"}`}>
      <p role="status" className="empty:hidden">
        {now === "waiting" && `Your question is waiting for ${teller}.`}
        {now === "heard" && `${teller} heard your question.`}
      </p>
      {/* No red here: this also shows in a dark room. */}
      {failed && now !== "waiting" && <p role="alert">Your question didn&apos;t go. Check the internet, then ask again.</p>}

      {now === "no" && (
        <button type="button" onClick={ask} className={`${strong} ${fades}`}>
          Ask {teller}
        </button>
      )}
      {now === "heard" && (
        <button type="button" onClick={ask} className={`${quiet} ${fades}`}>
          Ask again
        </button>
      )}
      {voice && !bedtime && now !== "waiting" && (
        <button type="button" onClick={() => setTalking(true)} className={quiet}>
          Ask in your own voice
        </button>
      )}
      {/* A closed page can't ring, so a person can. The address is the front door, never a private link. */}
      {now === "waiting" && !pretend && (
        <a href={`https://wa.me/?text=${encodeURIComponent(`${nudge} ${site}/open`)}`} target="_blank" rel="noreferrer" className={`${quiet} ${fades}`}>
          Tell {teller} on WhatsApp
        </a>
      )}
      {/* Only opens the call screen. Nothing rings and no microphone goes on until the tap there. */}
      {withCall && (
        <Link href={call} className={`${quiet} ${fades}`}>
          Call {teller}
        </Link>
      )}
      {pretend && <p className="text-base text-day/80">This is a sample. Nothing is sent, and nobody is rung.</p>}
    </div>
  );
}
