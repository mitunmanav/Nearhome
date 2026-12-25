"use client";

import { useEffect, useRef, useState } from "react";

export type Phase = "ready" | "starting" | "playing" | "paused" | "stuck" | "ended";

const patienceMs = 12_000;
/** After this much new sound, a repair counts as done and the next problem gets its own try. */
const healedSeconds = 5;

/**
 * Plays one file from start to end through an `<audio>` element, so sound starts
 * before the whole file is here. Remembers the place. When the sound fails, because
 * the internet went away or the address got too old, it asks once for a new address
 * and goes on from there. If that fails too, it waits for a tap. With `until`, the story
 * ends at that second, even if the file goes on.
 */
export function useStorySound(url: string | null, freshUrl: () => Promise<string | null>, until?: number) {
  const audio = useRef<HTMLAudioElement>(null);
  // A later page refresh brings a new address. Taking it would cut off the voice.
  const [src] = useState(url ?? undefined);
  const [phase, setPhase] = useState<Phase>("ready");
  const [seconds, setSeconds] = useState(0);
  const [length, setLength] = useState(0);
  const place = useRef(0);
  const repair = useRef<{ at: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Counts taps and tries, so a slow answer can't start the voice after a pause.
  const turn = useRef(0);
  // Stopping at `until` also makes the phone say "paused", a moment later. That isn't a pause.
  const over = useRef(false);

  function settle(next: Phase) {
    clearTimeout(timer.current);
    setPhase(next);
  }

  function wait() {
    clearTimeout(timer.current);
    setPhase("starting");
    timer.current = setTimeout(fail, patienceMs);
  }

  function fail() {
    if (!repair.current) return void renew();
    turn.current += 1;
    audio.current?.pause();
    settle("stuck");
  }

  function start(player: HTMLAudioElement) {
    const mine = turn.current;
    player.play().catch((error: unknown) => {
      // The phone wants a new tap. Other failures arrive through onError.
      if (mine === turn.current && error instanceof DOMException && error.name === "NotAllowedError") settle("paused");
    });
  }

  async function renew() {
    const mine = ++turn.current;
    repair.current = { at: place.current };
    wait();
    const fresh = await freshUrl().catch(() => null);
    if (mine !== turn.current) return;
    if (!fresh || !audio.current) return fail();
    audio.current.src = fresh;
    start(audio.current);
  }

  function play() {
    const player = audio.current;
    if (!player || phase === "ended") return;
    turn.current += 1;
    repair.current = null;
    wait();
    // Always ask inside the tap, even if this address is broken. Phones then let the next one play.
    start(player);
    if (phase === "stuck" || player.error || !src) void renew();
  }

  function pause() {
    turn.current += 1;
    audio.current?.pause();
    settle("paused");
  }

  useEffect(
    () => () => {
      turn.current += 1;
      clearTimeout(timer.current);
    },
    [],
  );

  function end() {
    over.current = true;
    settle("ended");
    // With the file gone, no button on the lock screen or headphones can start it again.
    audio.current?.removeAttribute("src");
    audio.current?.load();
  }

  const busy = phase === "playing" || phase === "starting";
  const events = {
    onLoadedMetadata: () => {
      const player = audio.current;
      if (!player) return;
      setLength(until ?? player.duration);
      if (place.current > 0) player.currentTime = place.current;
    },
    // A broken player still says "playing" after a tap. Only a new address can mend it, so keep waiting.
    onPlaying: () => {
      if (!audio.current?.error) settle("playing");
    },
    onWaiting: () => {
      if (busy) wait();
    },
    // The phone can pause by itself, for a phone call or when headphones come out.
    onPause: () => {
      if (over.current) return;
      const player = audio.current;
      if (busy && player?.paused && !player.ended && !player.error) pause();
    },
    onTimeUpdate: () => {
      const now = audio.current?.currentTime ?? 0;
      // A new address starts at 0 for a moment, and that isn't the place.
      if (now <= place.current) return;
      place.current = now;
      setSeconds(now);
      if (until !== undefined && now >= until) return end();
      if (repair.current && now > repair.current.at + healedSeconds) repair.current = null;
    },
    onError: () => {
      if (busy) fail();
    },
    onEnded: end,
  };

  return { audio, src, events, phase, seconds, length, play, pause };
}
