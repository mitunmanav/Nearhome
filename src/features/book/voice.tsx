"use client";

import { useEffect, useState } from "react";

import { useStorySound } from "@/features/kid/use-story-sound";
import { clock } from "@/features/record/format";
import type { ElderText } from "@/features/story/elder-text";
import { PlayMark } from "@/ui/play-mark";

type Props = { url: string | null; freshUrl: () => Promise<string | null>; text: ElderText; until?: number };

/** The story up to its stop point. Nothing loads before the tap. */
export function Voice(props: Props) {
  // A sound that has ended can't start again, so the next time is a new one.
  const [round, setRound] = useState(0);
  return <Player key={round} {...props} onEnd={() => setRound(round + 1)} />;
}

function Player({ url, freshUrl, text, until, onEnd }: Props & { onEnd: () => void }) {
  const { audio, src, events, phase, seconds, play, pause } = useStorySound(url, freshUrl, until);
  const on = phase === "playing" || phase === "starting";
  useEffect(() => {
    if (phase === "ended") onEnd();
  }, [phase, onEnd]);

  return (
    <div className="mt-3">
      <button type="button" onClick={on ? pause : play} className="flex min-h-14 items-center gap-3 text-left font-semibold">
        <span className={`grid size-14 shrink-0 place-items-center rounded-full border-2 border-ink transition-[transform,background-color] active:scale-95 ${on ? "bg-ink text-sheet" : ""} ${phase === "starting" ? "animate-breathe" : ""}`}>
          <PlayMark playing={on} />
        </span>
        <span>{on ? text.pause : text.book.hear}</span>
        {seconds > 0 && <span className="text-soft tabular-nums">{clock(seconds)}</span>}
      </button>
      {phase === "stuck" && (
        <p role="alert" className="mt-2 text-alarm">
          {text.book.noVoice}
        </p>
      )}
      <audio ref={audio} src={src} preload="none" {...events} />
    </div>
  );
}
