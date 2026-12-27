"use client";

import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/ui/button";
import { Problem } from "@/ui/layout";
import { removeStory } from "./actions";

type Props = { storyId: string; label: string; sure: string; goTo?: string };

/** Removes a story and its recording for the whole family, after one clear question. */
export function RemoveButton({ storyId, label, sure, goTo }: Props) {
  const [busy, start] = useTransition();
  const [problem, setProblem] = useState("");

  const remove = () => {
    if (!window.confirm(sure)) return;
    start(async () => {
      const failed = await removeStory(storyId, goTo).catch((error: unknown) => {
        // Going to the next page arrives as an error too.
        unstable_rethrow(error);
        return "That didn't go through. Check the internet, then try again.";
      });
      setProblem(failed ?? "");
    });
  };

  return (
    <>
      <Button look="alarm" onClick={remove} disabled={busy}>
        {label}
      </Button>
      {problem && <Problem>{problem}</Problem>}
    </>
  );
}
