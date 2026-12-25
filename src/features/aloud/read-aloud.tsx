"use client";

import { useRef, useState } from "react";

import { elderText } from "@/features/story/elder-text";
import { htmlLang } from "@/lib/languages";
import { PlayMark } from "@/ui/play-mark";

import { askAloud, type AloudReply } from "./reply";

/**
 * A hundredth of a second of silence. The description takes a while to make, and an iPhone lets a
 * page start a sound only right after a tap. So the tap starts this one, and the same player may
 * then go on with the real one.
 */
const silence =
  "data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==";

type Props = {
  drawingId: string;
  /** The language of the words around the drawing. */
  language: string;
  ask?: (drawingId: string) => Promise<AloudReply>;
};

type Heard = Extract<AloudReply, { ok: true }>;

/** "Hear what is in the drawing", for a grandparent. The words stay on the page, so they can be read too. */
export function ReadAloud({ drawingId, language, ask = askAloud }: Props) {
  const { text } = elderText(language);
  const player = useRef<HTMLAudioElement>(null);
  const [state, setState] = useState<"still" | "working" | "failed" | "enough">("still");
  const [heard, setHeard] = useState<Heard | null>(null);
  const [playing, setPlaying] = useState(false);

  const start = (sound: HTMLAudioElement, url: string) => {
    sound.src = url;
    // If the phone wants one more tap, the button is still there.
    sound.play().catch(() => setPlaying(false));
  };

  const tap = async () => {
    const sound = player.current;
    if (!sound || state === "working") return;
    if (playing) return sound.pause();
    if (heard?.url) return start(sound, heard.url);

    setState("working");
    sound.src = silence;
    void sound.play().catch(() => undefined);
    const reply = await ask(drawingId).catch((): AloudReply => ({ ok: false, problem: "failed" }));
    if (!reply.ok) return setState(reply.problem);
    setHeard(reply);
    setState("still");
    // The page may have been left while the computer was looking.
    if (reply.url && sound.isConnected) start(sound, reply.url);
  };

  // An address works for an hour. After that the next tap asks for a new one, which costs nothing.
  const broke = () => {
    setPlaying(false);
    if (heard?.url) {
      setHeard({ ...heard, url: null });
      setState("failed");
    }
  };

  const isSilence = () => player.current?.src.startsWith("data:") ?? true;
  const words = heard && htmlLang(heard.language);
  return (
    <div className="mt-3">
      <button type="button" onClick={() => void tap()} disabled={state === "working"} className="flex min-h-14 items-center gap-3 text-left text-lg font-semibold disabled:opacity-60">
        <span className={`grid size-14 shrink-0 place-items-center rounded-full border-2 border-ink transition-[transform,background-color] active:scale-95 ${playing ? "bg-ink text-sheet" : ""} ${state === "working" ? "animate-breathe" : ""}`}>
          <PlayMark playing={playing} />
        </span>
        <span>{playing ? text.pause : text.aloud.ask}</span>
      </button>
      <div aria-live="polite">
        {state === "working" && <p className="mt-2 text-soft">{text.aloud.wait}</p>}
        {(state === "failed" || state === "enough") && <p className="mt-2 text-alarm">{text.aloud[state]}</p>}
        {heard && (
          <>
            <p {...words} className="animate-arrive mt-3 text-xl">
              {heard.text}
            </p>
            <p className="mt-1 text-soft">{heard.url ? text.aloud.byVoice : text.aloud.byText}</p>
          </>
        )}
      </div>
      <audio ref={player} preload="none" onPlay={() => !isSilence() && setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} onError={broke} />
    </div>
  );
}
