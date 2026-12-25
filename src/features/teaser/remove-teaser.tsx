"use client";

import { useState, useTransition } from "react";

import { TwoTaps } from "@/ui/two-taps";

import { removeTeaser } from "./actions";

type Props = { teaserId: string; label: string; sure: string; failed: string; remove?: typeof removeTeaser };

/** Removes a teaser and its sound for everyone. Two taps, because it can't be brought back. */
export function RemoveTeaser({ teaserId, label, sure, failed, remove = removeTeaser }: Props) {
  const [busy, start] = useTransition();
  const [problem, setProblem] = useState(false);
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <TwoTaps label={label} sure={sure} disabled={busy} onSure={() => start(async () => setProblem(!(await remove(teaserId).catch(() => false))))} />
      {problem && (
        <span role="alert" className="text-sm font-medium text-alarm">
          {failed}
        </span>
      )}
    </span>
  );
}
