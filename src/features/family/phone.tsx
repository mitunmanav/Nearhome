"use client";

import { useState, useTransition } from "react";

import { Button } from "@/ui/button";
import { Problem } from "@/ui/layout";

import { signOutPhone, switchOffLink } from "./actions";
import { LinkButton } from "./link-button";

const real = { signOutPhone, switchOffLink };

type Props = {
  memberId: string;
  name: string;
  /** Their phone is in: it opened a link. */
  isIn: boolean;
  /** The last day of a link that nobody opened yet. */
  waitsUntil: string | null;
  message: string;
  actions?: typeof real;
};

/** One person's link and phone. It says what each button does before it is tapped. */
export function Phone({ memberId, name, isIn, waitsUntil, message, actions = real }: Props) {
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  // A link that is switched off must not stay on the screen, ready to send.
  const [round, setRound] = useState(0);

  const run = (action: (id: string) => Promise<string | undefined>) =>
    start(async () => {
      const failed = await action(memberId).catch(() => "That wasn't saved. Check the internet, then try again.");
      setProblem(failed ?? "");
      if (!failed) setRound((old) => old + 1);
    });

  return (
    <div className="flex w-full flex-col items-start gap-3">
      <p className="text-soft">{isIn ? `${name}'s phone is in.` : waitsUntil ? "No phone is in yet." : "No phone is in, and no link is open."}</p>
      <LinkButton
        key={round}
        memberId={memberId}
        label={isIn || waitsUntil ? "Make a new link" : "Make a link"}
        message={message}
        warning={isIn ? `The phone that is in now stops working for ${name} once the new link is opened. Go on?` : undefined}
      />
      {waitsUntil && (
        <div>
          <Button look="quiet" className="-ml-6" disabled={busy} onClick={() => run(actions.switchOffLink)}>
            Switch off the link
          </Button>
          <p className="text-sm text-soft">
            A link waits to be opened until {waitsUntil}. Switched off, it opens for nobody.{isIn && " The phone that is in stays in."}
          </p>
        </div>
      )}
      {isIn && (
        <div>
          <Button
            look="alarm"
            className="-ml-6"
            disabled={busy}
            onClick={() => {
              if (window.confirm(`Sign ${name}'s phone out? To come back, it needs a new link.`)) run(actions.signOutPhone);
            }}
          >
            Sign this phone out
          </Button>
          <p className="text-sm text-soft">For a lost phone, or one that was sold. It can&apos;t open anything new from then on. What is already open on its screen can still play for up to an hour. All stories stay.</p>
        </div>
      )}
      {problem && <Problem>{problem}</Problem>}
    </div>
  );
}
