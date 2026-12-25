"use client";

import { useEffect, useState } from "react";

import { clock } from "@/features/record/format";
import { Button } from "@/ui/button";
import { Problem } from "@/ui/layout";
import { PlayMark } from "@/ui/play-mark";
import { useClip } from "./use-clip";

type Props = {
  url: string | null;
  seconds: number;
  stopAt: number | null;
  busy: boolean;
  onPick: (seconds: number) => void;
};

/** Listen to the recording and mark where bedtime stops. */
export function StopPicker({ url, seconds, stopAt, busy, onPick }: Props) {
  const { play, stop, position, playing, problem } = useClip(url);
  const [at, setAt] = useState(0);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      const now = position();
      if (now !== null) setAt(Math.min(now, seconds));
    }, 100);
    return () => clearInterval(timer);
  }, [playing, position, seconds]);

  const toggle = () => {
    if (playing) return stop();
    const from = at >= seconds - 0.5 ? 0 : at;
    void play("story", from, seconds);
  };

  if (!url) return <Problem>The recording isn&apos;t here yet. If the phone lost its signal, open the story link on it and send again.</Problem>;

  return (
    <div className="rounded-3xl bg-sheet p-5 md:row-span-3 md:p-6">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Pause" : "Listen"}
          className="grid size-16 shrink-0 place-items-center rounded-full bg-ink text-sheet transition-transform active:scale-95"
        >
          <PlayMark playing={playing !== null} />
        </button>
        <div className="relative flex-1">
          <input
            type="range"
            aria-label="Place in the story"
            aria-valuetext={clock(at)}
            min={0}
            max={seconds}
            step={0.1}
            value={at}
            onChange={(event) => {
              stop();
              setAt(Number(event.target.value));
            }}
            className="h-11 w-full accent-ink"
          />
          {/* Where bedtime stops: the gap in the line. */}
          {stopAt !== null && seconds > 0 && (
            <span aria-hidden="true" className="pointer-events-none absolute inset-x-2 top-0 block h-11">
              <span className="absolute top-1/2 h-7 w-1.5 -translate-1/2 rounded-full border border-ink bg-lamp" style={{ left: `${Math.min(100, (stopAt / seconds) * 100)}%` }} />
            </span>
          )}
          <p className="flex justify-between text-sm text-soft tabular-nums">
            <span>{clock(at)}</span>
            <span>{clock(seconds)}</span>
          </p>
        </div>
      </div>
      <p className="mt-4 text-soft">
        {stopAt ? (
          <>
            Bedtime stops at <strong className="text-ink tabular-nums">{clock(stopAt)}</strong>. Anything after that is kept for the call.
          </>
        ) : (
          "Listen, and pause just before the ending."
        )}
      </p>
      <Button look="plain" className="mt-3 w-full" disabled={busy || at < 1} onClick={() => onPick(at)}>
        {at < 1 ? "Play the story to pick a place" : `Stop bedtime at ${clock(at)}`}
      </Button>
      {problem && (
        <div className="mt-3">
          <Problem>The recording didn&apos;t play. Check your internet, then tap again.</Problem>
        </div>
      )}
    </div>
  );
}
