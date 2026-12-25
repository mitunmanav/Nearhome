"use client";

import { useState, useTransition } from "react";

import { Button } from "@/ui/button";
import { Problem } from "@/ui/layout";

import { setCallsOff } from "./actions";

type Props = { elderId: string; name: string; childName: string; off: boolean; save?: typeof setCallsOff };

/**
 * For a family whose grandparent can't be called any more. The words fit any reason and ask for
 * none. It takes two taps, and can be undone.
 */
export function CallsSwitch({ elderId, name, childName, off, save = setCallsOff }: Props) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, start] = useTransition();

  const change = (to: boolean) =>
    start(async () => {
      const saved = await save(elderId, to).catch(() => false);
      setFailed(!saved);
      if (saved) setOpen(false);
    });

  return (
    <div className="mt-2 w-full">
      {off ? (
        <>
          <p className="text-soft">
            Calls are off. Nothing asks {childName} to call or write to {name}. All stories stay.
          </p>
          <Button look="quiet" className="-ml-3" onClick={() => change(false)} disabled={busy}>
            Turn calls on again
          </Button>
        </>
      ) : open ? (
        <div className="animate-arrive rounded-3xl bg-sheet p-5">
          <p>
            Sometimes calling isn&apos;t possible any more. If you turn calls off, nothing asks {childName} to call or write to {name}. Every story and {name}&apos;s
            voice stay with you. You can turn calls on again at any time.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button look="plain" onClick={() => change(true)} disabled={busy}>
              Turn calls off
            </Button>
            <Button look="quiet" onClick={() => setOpen(false)} disabled={busy}>
              Keep calls on
            </Button>
          </div>
        </div>
      ) : (
        <Button look="quiet" className="-ml-3" onClick={() => setOpen(true)}>
          If {name} can&apos;t be called
        </Button>
      )}
      {failed && <Problem>That wasn&apos;t saved. Check the internet, then try again.</Problem>}
    </div>
  );
}
