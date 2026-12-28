"use client";

import Link from "next/link";
import { useOptimistic, useState, useSyncExternalStore, useTransition } from "react";

import { htmlLang } from "@/lib/languages";
import { ButtonLink } from "@/ui/button";

import { OwnVoice } from "./own-voice";
import { voiceAddress, writtenQuestion, type Asked } from "./question";
import type { sendVoice, VoicePlace } from "./send-voice";
import { useVoice } from "./use-voice";

export type AskProps = {
  asked: Asked;
  /** The message for the grandparent, in the language they read. */
  nudge: string;
  /** Says whether a question now waits. */
  send: () => Promise<boolean>;
  /** The call screen for this grandparent. */
  call: string;
  /** For the sample stories. It says that nothing is sent, leaves WhatsApp out, and the call is the main button. */
  pretend?: boolean;
  /** For the sample family only: the story's language, so "And then?" can be heard aloud. */
  aloud?: { language: string };
  /** Only if a parent agreed that the child may ask in their own voice. `done` brings the page up to date. */
  voice?: { place: VoicePlace; done: () => Promise<void>; send?: typeof sendVoice };
};

const never = () => () => undefined;
const quietEnd = () => undefined;

type Props = AskProps & {
  teller: string;
  /** For the dark: buttons that fade with the others. Only a sample story has a bright one, for the call. */
  bedtime?: { hidden: boolean };
  /** False where the page has its own call button already. */
  withCall?: boolean;
};

/** One tap asks the grandparent what happened next. It shows as sent at once, and goes back if it wasn't. */
export function Ask({ asked, nudge, send, call, teller, bedtime, pretend, aloud, voice, withCall = true }: Props) {
  const [now, show] = useOptimistic(asked);
  const [failed, setFailed] = useState(false);
  const [busy, start] = useTransition();
  const [talking, setTalking] = useState(false);
  const site = useSyncExternalStore(never, () => window.location.origin, () => "");
  // Only the sample asks aloud. The sound is fetched early, so the tap that asks can play it.
  const spoken = pretend ? aloud : undefined;
  const sound = useVoice(spoken ? voiceAddress(spoken.language) : null, quietEnd);

  const ask = () => {
    if (busy) return;
    setFailed(false);
    sound.play("ask");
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
  const words = spoken ? writtenQuestion(spoken.language) : null;
  const callFirst = pretend === true && withCall;
  const askLook = callFirst ? "inline-flex min-h-13 items-center justify-center rounded-full border-2 border-day/60 px-6 font-semibold text-day transition-transform active:scale-[0.97]" : strong;

  return (
    <div className={`flex flex-col gap-2 text-lg ${bedtime ? "items-center lg:landscape:items-start" : "items-start"}`}>
      <p role="status" className="empty:hidden">
        {now === "waiting" && `Your question is waiting for ${teller}.`}
        {now === "heard" && `${teller} heard your question.`}
      </p>
      {/* No red here: this also shows in a dark room. */}
      {failed && now !== "waiting" && <p role="alert">Your question didn&apos;t go. Check the internet, then ask again.</p>}

      {now === "waiting" && words && (
        <div className={`flex max-w-full flex-col items-start gap-2 ${fades}`}>
          <p {...htmlLang(words.language)} className="font-heading text-2xl leading-tight font-bold wrap-anywhere md:text-3xl short:text-xl">
            {words.text}
          </p>
          {sound.state === "none" ? (
            <p className="text-base text-day/80">{teller} gets this question.</p>
          ) : (
            <>
              <p className="text-base text-day/80">{teller} hears this, spoken by Sarvam.</p>
              <button type="button" onClick={() => sound.play("ask")} disabled={sound.state === "loading"} className={`${quiet} disabled:opacity-50`}>
                Hear it again
              </button>
            </>
          )}
        </div>
      )}

      {callFirst && (
        <ButtonLink href={call} data-next="" className={`min-h-16 px-8 text-xl ${fades}`}>
          Call {teller}
        </ButtonLink>
      )}
      {now === "no" && (
        <button type="button" onClick={ask} className={`${askLook} ${fades}`}>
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
      {withCall && !callFirst && (
        <Link href={call} className={`${quiet} ${fades}`}>
          Call {teller}
        </Link>
      )}
      {pretend && <p className="text-base text-day/80">This is a sample. Nothing is sent, and nobody is rung.</p>}
    </div>
  );
}
