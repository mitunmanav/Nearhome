"use client";

import { useState, useTransition } from "react";

import { Button } from "@/ui/button";
import { Problem } from "@/ui/layout";

import { setDrawingConsent } from "./actions";

type Props = { childId: string; childName: string; on: boolean; save?: typeof setDrawingConsent };

/** Off by default. It says what is sent and to whom before a parent can say yes. */
export function AloudSwitch({ childId, childName, on, save = setDrawingConsent }: Props) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, start] = useTransition();

  const change = (to: boolean) =>
    start(async () => {
      const saved = await save(childId, to).catch(() => false);
      setFailed(!saved);
      if (saved) setOpen(false);
    });

  return (
    <div className="mt-2 w-full">
      {on ? (
        <>
          <p className="text-soft">Grandparents can hear what {childName} drew. A computer describes the drawing when they tap.</p>
          <Button look="quiet" className="-ml-6" onClick={() => change(false)} disabled={busy}>
            Stop sending drawings
          </Button>
        </>
      ) : open ? (
        <div className="animate-arrive max-w-[60ch] rounded-3xl bg-sheet p-5">
          <h3 className="text-xl">Read {childName}&apos;s drawings aloud</h3>
          <p className="mt-2">
            A grandparent who doesn&apos;t see well can tap a drawing and hear what is in it. For that, the picture goes to a company called Sarvam, where a computer describes it. Its voice is a computer&apos;s too.
          </p>
          <p className="mt-2 text-soft">
            Only the picture is sent, without names and without the story. If something is written on the drawing, it can be seen. You can stop at any time. Then no more drawings are sent, and descriptions that were already made are hidden. They are deleted with their drawing.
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
          Let grandparents hear {childName}&apos;s drawings
        </Button>
      )}
      {failed && <Problem>That wasn&apos;t saved. Check the internet, then try again.</Problem>}
    </div>
  );
}
