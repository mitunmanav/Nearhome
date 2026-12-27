"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * One short sound that can be played again and again. It is fetched before the tap, because
 * phones only start a sound straight after one. `state` is "none" when there is no sound to play.
 */
export function useVoice(url: string | null, onEnd: (name: string) => void) {
  const player = useRef<HTMLAudioElement | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "none">("loading");
  const [playing, setPlaying] = useState<string | null>(null);

  useEffect(() => {
    if (!url) return;
    const giveUp = new AbortController();
    let address = "";
    fetch(url, { signal: giveUp.signal })
      .then((response) => (response.status === 200 ? response.blob() : Promise.reject(new Error("no voice"))))
      .then((sound) => {
        if (giveUp.signal.aborted) return;
        address = URL.createObjectURL(sound);
        player.current = new Audio(address);
        setState("ready");
      })
      .catch(() => {
        if (!giveUp.signal.aborted) setState("none");
      });
    return () => {
      giveUp.abort();
      player.current?.pause();
      player.current = null;
      URL.revokeObjectURL(address);
    };
  }, [url]);

  const stop = useCallback(() => {
    player.current?.pause();
    setPlaying(null);
  }, []);

  const play = (name: string) => {
    const sound = player.current;
    if (!sound) return;
    sound.currentTime = 0;
    sound.onended = () => {
      setPlaying(null);
      onEnd(name);
    };
    setPlaying(name);
    sound.play().catch((error: unknown) => {
      const why = error instanceof DOMException ? error.name : "";
      // A tap stopped it before it began.
      if (why === "AbortError") return;
      setPlaying(null);
      // Unless the phone only wants one more tap, it can't play this sound.
      if (why !== "NotAllowedError") setState("none");
    });
  };

  return { state: url ? state : "none", playing, play, stop };
}
