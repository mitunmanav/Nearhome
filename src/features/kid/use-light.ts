"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import { brightness, buttonsHidden, settleSeconds, type Moment } from "./light";

const tick = 0.5;
const lessMotion = "(prefers-reduced-motion: reduce)";

function watchMotion(changed: () => void) {
  const query = window.matchMedia(lessMotion);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
}

/**
 * Dims the screen while the story is told. `wake` brings the light back for a few seconds.
 * `linger` keeps the quiet light of the end on for longer, without getting brighter.
 */
export function useLight(scene: Moment["scene"], heard: number) {
  const [sinceTap, setSinceTap] = useState(0);
  const [end, setEnd] = useState(0);
  const stepped = useSyncExternalStore(watchMotion, () => window.matchMedia(lessMotion).matches, () => false);

  useEffect(() => {
    if (scene === "still") return;
    const timer = setInterval(() => {
      setSinceTap((seconds) => seconds + tick);
      if (scene === "ended") setEnd((seconds) => seconds + tick);
    }, tick * 1000);
    return () => clearInterval(timer);
  }, [scene]);

  const wake = useCallback(() => setSinceTap(0), []);
  const linger = useCallback(() => setEnd((seconds) => Math.min(seconds, settleSeconds)), []);
  const now = { scene, heard, sinceTap, sinceEnd: end, stepped };
  return { level: brightness(now), hidden: buttonsHidden(now), wake, linger };
}
