"use client";

import { useEffect, useRef, useState } from "react";

import { hellos } from "./content";

const showsFor = 2300;

/** Meera in the picture. A tap makes her say hello, and nothing else. */
export function Hello() {
  const [said, setSaid] = useState(0);
  const [talking, setTalking] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const hello = () => {
    // The first tap says the first line, also when the mouse has shown it already.
    if (talking) setSaid((n) => n + 1);
    setTalking(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setTalking(false);
      setSaid((n) => n + 1);
    }, showsFor);
  };

  return (
    <button type="button" className={`listener ${talking ? "hi" : ""}`} aria-label="Say hello to Meera" onClick={hello}>
      <span className="speech" aria-live="polite">
        {hellos[said % hellos.length]}
      </span>
    </button>
  );
}
