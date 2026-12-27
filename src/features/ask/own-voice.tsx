"use client";

import { useEffect, useRef, useState } from "react";

import { clock } from "@/features/record/format";
import { Listen } from "@/features/record/listen";
import { useRecorder, type Take } from "@/features/record/use-recorder";
import { VoiceLine } from "@/features/record/voice-line";
import { elderText } from "@/features/story/elder-text";
import { Button } from "@/ui/button";

import type { sendVoice, VoicePlace } from "./send-voice";

type Props = {
  teller: string;
  place: VoicePlace;
  /** A question waits now, this one or another. */
  onAsked: () => void;
  onLeave: () => void;
  send?: typeof sendVoice;
};

/** The database allows one second more, for recorders that stop late. */
const longestVoiceSeconds = 15;
const shortestSeconds = 0.8;
/**
 * What sends is large, because it brings the database along, and the sample stories use this screen's
 * neighbours but never send. So it comes only when a child opens this. If it can't come, that reads
 * like any other try that failed.
 */
const load = () => import("./send-voice");
const sendForReal: typeof sendVoice = async (...what) => (await load()).sendVoice(...what);
const nothing = () => undefined;
/** The button that was tapped is gone, so the keyboard and a screen reader go on from the new words. */
const goOnHere = (words: HTMLElement | null) => words?.focus();

const says = {
  blocked: "The microphone is off. Ask a grown-up to allow it beside the web address.",
  short: "That was very short. Say it once more.",
  failed: "It didn't go yet. Check the internet, then tap again.",
  closed: "This isn't possible right now. Go back and tap the button to ask.",
  full: "There are enough recordings for now. Go back and tap the button to ask.",
};

/** The child says the question, hears it, and only then sends it. On the dark last page of a story. */
export function OwnVoice({ teller, place, onAsked, onLeave, send = sendForReal }: Props) {
  const [take, setTake] = useState<Take | null>(null);
  const [state, setState] = useState<"still" | "sending" | keyof typeof says>("still");
  // Kept through a failed try, so that sending again doesn't ask twice.
  const questionId = useRef("");

  const recorder = useRecorder({
    onSave: nothing,
    onDone: (done) => {
      if (done.seconds < shortestSeconds) return setState("short");
      questionId.current = crypto.randomUUID();
      setTake(done);
    },
    longest: longestVoiceSeconds,
  });

  // Early, so that a tap on "Send" doesn't wait for it.
  useEffect(() => void load().catch(() => undefined), []);

  const begin = () => {
    setTake(null);
    setState("still");
    void recorder.start();
  };

  const go = async () => {
    if (!take || state === "sending") return;
    setState("sending");
    const sent = await send(questionId.current, take, place).catch(() => "failed" as const);
    if (sent === "sent" || sent === "waiting") return onAsked();
    setState(sent);
  };

  const problem = recorder.state === "blocked" ? says.blocked : state in says ? says[state as keyof typeof says] : "";
  const quiet = "inline-flex min-h-13 items-center self-start font-semibold underline underline-offset-4 disabled:opacity-50";

  if (recorder.state === "recording") {
    return (
      <div className="flex max-w-md flex-col gap-4">
        <VoiceLine sound={recorder.sound} />
        <div className="flex items-center justify-between gap-4">
          <p role="timer" className="font-heading text-3xl font-bold tabular-nums">
            {clock(Math.ceil(longestVoiceSeconds - recorder.seconds))}
          </p>
          <Button autoFocus onClick={recorder.stop} className="min-h-16 px-8 text-xl">
            Done
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-arrive flex max-w-md flex-col gap-3">
      <p key={take ? "hear" : "say"} ref={goOnHere} tabIndex={-1} className="text-xl outline-none">
        {take ? `This is what ${teller} will hear.` : `What do you want to know? You hear it first, before ${teller} does.`}
      </p>
      {take && (
        <div className="text-ink">
          <Listen recording={take} text={elderText("en-IN").text} />
        </div>
      )}
      {/* No red here, as with the button to ask. */}
      {problem && <p role="alert">{problem}</p>}
      {take ? (
        <>
          <Button onClick={() => void go()} disabled={state === "sending" || state === "closed" || state === "full"} className="min-h-16 text-xl">
            {state === "sending" ? "Sending" : `Send it to ${teller}`}
          </Button>
          <button type="button" onClick={begin} disabled={state === "sending"} className={quiet}>
            Say it again
          </button>
        </>
      ) : (
        <Button onClick={begin} disabled={recorder.state === "asking"} className="min-h-16 text-xl">
          Start talking
        </Button>
      )}
      <button type="button" onClick={onLeave} disabled={state === "sending"} className={quiet}>
        Go back
      </button>
    </div>
  );
}
