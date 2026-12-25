"use client";

import { useState, useTransition } from "react";

import { Button } from "@/ui/button";
import { Problem } from "@/ui/layout";

import { setVoiceConsent, type VoiceConsent } from "./consent";

type Props = { childId: string; childName: string; on: boolean; save?: typeof setVoiceConsent };

/** Off by default. It says what is kept and who hears it before a parent can say yes. */
export function VoiceSwitch({ childId, childName, on, save = setVoiceConsent }: Props) {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<VoiceConsent>("saved");
  const [busy, start] = useTransition();

  const change = (to: boolean) =>
    start(async () => {
      const now = await save(childId, to).catch(() => "failed" as const);
      setResult(now);
      if (now !== "failed") setOpen(false);
    });

  return (
    <div className="mt-2 w-full">
      {on ? (
        <>
          <p className="text-soft">{childName} can ask &quot;And then?&quot; with their own voice. The grandparent hears the recording.</p>
          <Button look="quiet" className="-ml-6" onClick={() => change(false)} disabled={busy}>
            Stop, and delete the recordings
          </Button>
        </>
      ) : open ? (
        <div className="animate-arrive max-w-[60ch] rounded-3xl bg-sheet p-5">
          <h3 className="text-xl">Let {childName} ask in their own voice</h3>
          <p className="mt-2">
            After a story, {childName} can record a question of up to 15 seconds, hear it, and send it. The grandparent who told the story hears it. The button that asks with a computer&apos;s voice stays too.
          </p>
          <p className="mt-2 text-soft">
            The recording is kept for your family only. It goes to no other company, nobody writes down what is said in it, and no voice is copied from it. You can stop at any time. Then the recordings are deleted, also those made on a parent&apos;s phone. On a parent&apos;s phone this works once you have said yes for every child.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button look="plain" onClick={() => change(true)} disabled={busy}>
              Yes, I agree
            </Button>
            <Button look="quiet" onClick={() => setOpen(false)} disabled={busy}>
              Not now
            </Button>
          </div>
        </div>
      ) : (
        <Button look="quiet" className="-ml-6" onClick={() => setOpen(true)}>
          Let {childName} ask in their own voice
        </Button>
      )}
      {result === "failed" && <Problem>That wasn&apos;t saved. Check the internet, then try again.</Problem>}
      {result === "left" && (
        <>
          <Problem>It is off, and no grandparent can hear the recordings. But some of them weren&apos;t deleted yet.</Problem>
          <Button look="quiet" className="-ml-6" onClick={() => change(false)} disabled={busy}>
            Delete them now
          </Button>
        </>
      )}
    </div>
  );
}
