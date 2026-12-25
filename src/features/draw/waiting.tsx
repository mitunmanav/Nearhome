"use client";

import { useCallback } from "react";

import { oneAtATime, useOutbox } from "@/lib/send-again";

import { findWork, forgetWork, wantedWork, workKey } from "./kept";
import { sendDrawing, sendWork, type Place } from "./send";

type Props = Pick<Place, "familyId" | "saverId"> & { send?: typeof sendDrawing };

/** One line in the story room about drawings that were tapped to save and go out by themselves now. */
export function WaitingDrawings({ familyId, saverId, send = sendDrawing }: Props) {
  const find = useCallback(() => wantedWork(saverId), [saverId]);
  const state = useOutbox("drawings", false, find, async ({ storyId, work }) => {
    const key = workKey(storyId, saverId);
    let through = true;
    // The lock is shared with the drawing screen.
    await oneAtATime(`drawing ${work.drawingId}`, async () => {
      if ((await findWork(key))?.drawingId !== work.drawingId) return;
      through = false;
      if ((await sendWork(work, { familyId, storyId, saverId }, send)) !== "saved") return;
      await forgetWork(key, work.drawingId);
      through = true;
    });
    return through;
  });
  return (
    <p role="status" className="mb-6 rounded-2xl bg-sheet px-5 py-4 text-lg empty:hidden">
      {state === "going" && "Your drawing is on its way."}
      {state === "sent" && "Your drawing is in the family book now."}
      {state === "failed" && "Your drawing still waits on this phone. Open its story to look at it."}
    </p>
  );
}
