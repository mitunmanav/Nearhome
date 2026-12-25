"use client";

import { useEffect } from "react";

/** Keeps the screen on while `on` is true. Phones that can't do this simply go on without it. */
export function useAwake(on: boolean) {
  useEffect(() => {
    if (!on) return;
    let over = false;
    let lock: WakeLockSentinel | null = null;

    // The phone drops the lock when the page is hidden, so ask again each time it comes back.
    const ask = async () => {
      if (document.visibilityState !== "visible" || (lock && !lock.released)) return;
      const next = (await navigator.wakeLock?.request("screen").catch(() => null)) ?? null;
      if (over) void next?.release();
      else lock = next;
    };

    void ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      over = true;
      document.removeEventListener("visibilitychange", ask);
      void lock?.release();
    };
  }, [on]);
}
