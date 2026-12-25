"use client";

import { clock } from "./format";
import { VoiceLine } from "./voice-line";

type Props = {
  lang: string;
  /** What the clock shows: the time so far, or the time that is left. */
  seconds: number;
  sound: AnalyserNode | null;
  hint: string;
  stop: string;
  onStop: () => void;
};

/** The dark screen while the microphone is on: clock, live voice line, and one big stop button. */
export function RecordingScreen({ lang, seconds, sound, hint, stop, onStop }: Props) {
  return (
    <div lang={lang} className="animate-arrive fixed inset-0 z-10 flex flex-col items-center justify-between gap-6 overflow-y-auto bg-night px-6 pt-[max(3rem,env(safe-area-inset-top))] pb-[max(3rem,env(safe-area-inset-bottom))] short:grid short:grid-cols-[minmax(0,1fr)_minmax(0,17rem)] short:content-center-safe short:items-center short:gap-x-8 short:px-[max(2rem,env(safe-area-inset-left),env(safe-area-inset-right))] short:py-4 text-center text-day">
      <div>
        <p className="font-heading text-6xl font-bold tabular-nums">{clock(seconds)}</p>
        <p className="mt-2 text-xl text-day/80">{hint}</p>
      </div>
      <VoiceLine sound={sound} />
      <button type="button" onClick={onStop} className="flex flex-col items-center gap-5 text-day short:col-start-2 short:row-span-2 short:row-start-1 short:gap-3">
        <span className="grid size-36 place-items-center rounded-full border-4 border-lamp transition-transform active:scale-95">
          <span className="size-14 rounded-xl bg-lamp" />
        </span>
        <span className="text-2xl font-semibold short:text-xl">{stop}</span>
      </button>
    </div>
  );
}
