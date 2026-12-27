"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { clock } from "@/features/record/format";
import { useRecorder, type Take } from "@/features/record/use-recorder";
import { VoiceLine } from "@/features/record/voice-line";
import { Button } from "@/ui/button";
import { Problem } from "@/ui/layout";

import { enterAsGuest } from "./guest";
import { longestSetupSeconds, setupReply, type SetupReply, type SpokenNames } from "./spoken";

const says = {
  closed: "Saying the names isn't possible right now. Type them below.",
  enough: "Saying the names has reached its limit for today. Type them below.",
  unclear: "The names weren't clear. Say them again, or type them below.",
  length: "That recording couldn't be used. Say the names again in less than 25 seconds, or type them below.",
  blocked: "The microphone is off. Type the names below, or allow the microphone beside the web address.",
};

const shortestSeconds = 1.5;
const nothing = () => undefined;

async function askServer(take: Take): Promise<SetupReply> {
  const response = await fetch("/api/setup/names", { method: "POST", headers: { "content-type": take.type }, body: take.sound });
  return setupReply.parse(await response.json());
}

type Props = {
  /** Fills in the form. The parent still checks it and saves it by hand. */
  onNames: (names: SpokenNames) => void;
  ask?: (take: Take) => Promise<SetupReply>;
};

/** Say the names instead of typing them. Nothing here is needed: the fields below always work. */
export function SayNames({ onNames, ask = askServer }: Props) {
  const [state, setState] = useState<"still" | "busy" | "filled" | keyof typeof says>("still");

  // Leaving the page stops the microphone, and that counts as "done" too. It must not send anything.
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => void (here.current = false);
  }, []);

  const done = useCallback(
    async (take: Take) => {
      if (!here.current) return;
      if (take.seconds < shortestSeconds) return setState("unclear");
      setState("busy");
      // The session is needed only to send, not to record. A visitor becomes a guest here.
      if (await enterAsGuest()) return setState("closed");
      const reply = await ask(take).catch((): SetupReply => ({ ok: false, problem: "closed" }));
      if (!reply.ok) return setState(reply.problem);
      onNames(reply.names);
      setState("filled");
    },
    [ask, onNames],
  );
  const recorder = useRecorder({ onSave: nothing, onDone: (take) => void done(take), longest: longestSetupSeconds });
  const problem = recorder.state === "blocked" ? "blocked" : state in says ? (state as keyof typeof says) : null;

  if (recorder.state === "recording") {
    return (
      <section className="flex flex-col gap-3 rounded-3xl bg-night p-5 text-day">
        <p className="text-lg font-semibold">
          Say it in your own words, such as “I&apos;m Anu. My daughter is Meera. Her grandmother is Lakshmi, she calls her Nani, and she tells stories in Hindi.”
        </p>
        <VoiceLine sound={recorder.sound} />
        <div className="flex items-center justify-between gap-4">
          <p role="timer" className="tabular-nums">
            {clock(Math.ceil(longestSetupSeconds - recorder.seconds))}
          </p>
          <Button autoFocus onClick={recorder.stop}>
            Done
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-3xl bg-sky p-5">
      <Button look="plain" onClick={() => void recorder.start()} disabled={state === "busy" || recorder.state === "asking"}>
        {state === "busy" ? "One moment" : state === "still" ? "Say the names instead" : "Say them again"}
      </Button>
      <p className="mt-3 text-sm text-soft">
        The recording goes to a company called Sarvam, which writes the names down. Nearhome doesn&apos;t keep it.
      </p>
      <div aria-live="polite" className="empty:hidden">
        {state === "filled" && !problem && <p className="mt-3 font-semibold text-leaf">Filled in below. Check every name, because names are easily misheard.</p>}
      </div>
      {problem && (
        <div className="mt-3">
          <Problem>{says[problem]}</Problem>
        </div>
      )}
    </section>
  );
}
