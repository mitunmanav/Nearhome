"use client";

import { useEffect, useRef, useState } from "react";

const waitMs = 4_000;
/** A quick double tap is one tap to a small child, so it doesn't count as two. */
const tooFastMs = 400;

type Props = { label: string; sure: string; onSure: () => void; disabled?: boolean; className?: string };

/** For something that can't be undone: the first tap asks, the second does it. */
export function TwoTaps({ label, sure, onSure, disabled, className = "" }: Props) {
  const [asking, setAsking] = useState(false);
  const since = useRef(0);

  useEffect(() => {
    if (!asking) return;
    const timer = setTimeout(() => setAsking(false), waitMs);
    return () => clearTimeout(timer);
  }, [asking]);

  const tap = (at: number) => {
    if (!asking) {
      since.current = at;
      return setAsking(true);
    }
    if (at - since.current < tooFastMs) return;
    setAsking(false);
    onSure();
  };

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={(event) => tap(event.timeStamp)}
      className={`inline-flex min-h-12 items-center justify-center rounded-full border-2 px-4 font-semibold transition-[transform,background-color] active:scale-[0.97] disabled:opacity-50 ${asking ? "border-alarm bg-alarm text-sheet" : "border-line text-alarm"} ${className}`}
    >
      <span aria-live="polite">{asking ? sure : label}</span>
    </button>
  );
}
