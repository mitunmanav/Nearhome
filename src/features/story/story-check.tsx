"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import type { CheckState } from "./check";

type Props = {
  storyId: string;
  stopAt: number;
  check: CheckState;
  childName: string;
  /** Asks the server for a guess. Says if there is one now. */
  ask?: (storyId: string) => Promise<boolean>;
};

async function askServer(storyId: string) {
  const response = await fetch(`/api/stories/${storyId}/check`, { method: "POST" });
  const reply: unknown = await response.json();
  return typeof reply === "object" && reply !== null && "checked" in reply && reply.checked === true;
}

/**
 * A computer's guess about the story, for the parent only. It never stands in the way of a yes,
 * and it speaks about the story, never about how the grandparent told it.
 */
export function StoryCheck({ storyId, stopAt, check, childName, ask = askServer }: Props) {
  const router = useRouter();
  const needed = check.is === "needed";
  // Which stop point couldn't be checked. Moving the stop point makes a new chance.
  const [failedAt, setFailedAt] = useState<number | null>(null);

  useEffect(() => {
    if (!needed) return;
    let current = true;
    ask(storyId)
      .catch(() => false)
      .then((checked) => {
        if (!current) return;
        if (checked) router.refresh();
        else setFailedAt(stopAt);
      });
    return () => {
      current = false;
    };
  }, [needed, storyId, stopAt, ask, router]);

  if (check.is === "done" && (check.guess.endingTold || check.guess.mayNotSuit)) {
    return (
      <section aria-label="A guess by a computer" className="animate-arrive flex flex-col gap-4 rounded-3xl border-2 border-alarm bg-sheet p-5">
        {check.guess.endingTold && (
          <div>
            <h2 className="text-xl">The bedtime part may already give the ending away</h2>
            <p className="mt-1">Listen to the last part once more. If you agree, pick an earlier place to stop, and the ending waits for the call.</p>
          </div>
        )}
        {check.guess.mayNotSuit && (
          <div>
            <h2 className="text-xl">This story may not suit a young child</h2>
            <p className="mt-1">Something in it may be too frightening or too grown-up at bedtime. You know {childName} best.</p>
          </div>
        )}
        <p className="text-soft">This is a guess by a computer, and it can be wrong. You decide. Only parents see it.</p>
      </section>
    );
  }

  const line =
    check.is === "done"
      ? "A computer read along and noticed nothing. It can miss things, so your own ears count."
      : needed && failedAt !== stopAt
        ? "A computer is reading along, to see if the ending slipped out. You don't have to wait for it."
        : "No computer has checked this story. Listen to all of it before you say yes.";
  return (
    <p role="status" className="text-soft">
      {line}
    </p>
  );
}
