"use client";

import { useEffect } from "react";

/** How often to ask, and how long the keep-alive lasts on one open page. */
const every = 3_000;
const lasting = 10 * 60_000;

/** Asks for a tiny file while the page is open and visible, so the connection is not left quiet. */
export function keepLineAwake() {
  const deadline = Date.now() + lasting;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let inFlight = false;
  let stopped = false;

  const expiry = setTimeout(() => stop(), lasting);

  const hidden = () => typeof document !== "undefined" && document.hidden;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (timer !== undefined) clearTimeout(timer);
    clearTimeout(expiry);
    timer = undefined;
    if (typeof document !== "undefined") document.removeEventListener("visibilitychange", seen);
  };

  const schedule = () => {
    if (stopped || hidden()) return;
    const left = deadline - Date.now();
    if (left <= 0) {
      stop();
      return;
    }
    timer = setTimeout(() => {
      timer = undefined;
      void ask();
    }, Math.min(every, left));
  };

  const ask = async () => {
    if (stopped || hidden()) return;
    if (Date.now() >= deadline) {
      stop();
      return;
    }
    inFlight = true;
    try {
      await fetch("/icon.svg", { method: "GET", cache: "no-store" });
    } catch {
      // A failed keep-alive says nothing to the visitor; the next one tries again.
    } finally {
      inFlight = false;
      schedule();
    }
  };

  const seen = () => {
    if (stopped) return;
    if (hidden()) {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      return;
    }
    if (inFlight) return;
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    void ask();
  };

  if (typeof document !== "undefined") document.addEventListener("visibilitychange", seen);
  void ask();
  return stop;
}

/** Keeps the line awake while the page is open, and starts a new 10 minutes when `again` changes. */
export function useLineAwake(again: unknown) {
  useEffect(() => {
    // Only a change matters, not the value inside.
    void again;
    return keepLineAwake();
  }, [again]);
}
