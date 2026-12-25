"use client";

import { useEffect, useRef } from "react";

type Controls = { title: string; teller: string; playing: boolean; play: () => void; pause: () => void };

/** Title, play and pause on the phone's lock screen, where the phone has them. Off once the story ends. */
export function useLockScreen(on: boolean, { title, teller, playing, play, pause }: Controls) {
  const latest = useRef({ play, pause });
  useEffect(() => {
    latest.current = { play, pause };
  });

  useEffect(() => {
    if (!on || !("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    session.metadata = new MediaMetadata({ title, artist: teller });
    session.setActionHandler("play", () => latest.current.play());
    session.setActionHandler("pause", () => latest.current.pause());
    return () => {
      session.metadata = null;
      session.playbackState = "none";
      session.setActionHandler("play", null);
      session.setActionHandler("pause", null);
    };
  }, [on, title, teller]);

  useEffect(() => {
    if (on && "mediaSession" in navigator) navigator.mediaSession.playbackState = playing ? "playing" : "paused";
  }, [on, playing]);
}
