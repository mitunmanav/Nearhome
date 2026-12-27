"use client";

import { useEffect, useRef, useState } from "react";

import type { ElderText } from "@/features/story/elder-text";
import { PlayMark } from "@/ui/play-mark";

import { clock } from "./format";
import type { Recording } from "./kept";

/** A recording that is still on this phone, to hear before it goes anywhere. In a file of its own, so that a screen that sends nothing doesn't load what sends. */
export function Listen({ recording, text }: { recording: Pick<Recording, "sound" | "seconds">; text: ElderText }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);

  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    const url = URL.createObjectURL(recording.sound);
    element.src = url;
    return () => {
      element.removeAttribute("src");
      URL.revokeObjectURL(url);
    };
  }, [recording.sound]);

  const toggle = () => {
    const element = audio.current;
    if (!element) return;
    if (element.paused) void element.play();
    else element.pause();
  };

  return (
    <div className="flex items-center gap-4 rounded-3xl bg-sheet p-4">
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? text.pause : text.listen}
        className="grid size-18 shrink-0 place-items-center rounded-full bg-ink text-sheet transition-transform active:scale-95"
      >
        <PlayMark playing={playing} />
      </button>
      <div className="flex-1">
        <p className="text-xl font-semibold">{playing ? text.pause : text.listen}</p>
        <p className="text-soft tabular-nums">
          {clock(at)} / {clock(recording.seconds)}
        </p>
      </div>
      <audio
        ref={audio}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setAt(0)}
        onTimeUpdate={(event) => setAt(event.currentTarget.currentTime)}
      />
    </div>
  );
}
