"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Speaker = { context: AudioContext; sound: Promise<AudioBuffer> };

/**
 * Plays exact pieces of a recording. The whole file is unpacked once, on the
 * first tap, because phones can't jump to a precise moment in a recorded file.
 */
export function useClip(url: string | null) {
  const speaker = useRef<Speaker | null>(null);
  const source = useRef<AudioBufferSourceNode | null>(null);
  const began = useRef({ at: 0, from: 0 });
  // Counts taps, so a slow download can't start playing after a newer tap.
  const turn = useRef(0);
  const [playing, setPlaying] = useState<string | null>(null);
  const [problem, setProblem] = useState(false);

  const silence = useCallback(() => {
    turn.current += 1;
    if (source.current) {
      source.current.onended = null;
      source.current.stop();
      source.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    silence();
    setPlaying(null);
  }, [silence]);

  const play = useCallback(
    async (name: string, from: number, to: number) => {
      if (!url) return;
      silence();
      const mine = turn.current;
      setPlaying(name);
      setProblem(false);
      try {
        const { context, sound } = (speaker.current ??= load(url));
        // Phones keep sound off until a tap asks for it.
        await context.resume();
        const buffer = await sound;
        if (mine !== turn.current) return;
        const next = context.createBufferSource();
        next.buffer = buffer;
        next.connect(context.destination);
        next.onended = stop;
        next.start(0, from, Math.max(0.2, to - from));
        source.current = next;
        began.current = { at: context.currentTime, from };
      } catch {
        if (mine !== turn.current) return;
        speaker.current = null;
        setPlaying(null);
        setProblem(true);
      }
    },
    [url, silence, stop],
  );

  /** Where the voice is now, in seconds from the start of the recording. */
  const position = useCallback(() => {
    if (!source.current || !speaker.current) return null;
    return began.current.from + speaker.current.context.currentTime - began.current.at;
  }, []);

  useEffect(
    () => () => {
      silence();
      void speaker.current?.context.close();
      speaker.current = null;
    },
    [silence],
  );

  return { play, stop, position, playing, problem };
}

/** Voice needs no more than 24,000 samples a second, which halves the memory a long story takes. */
function load(url: string): Speaker {
  const context = new AudioContext({ sampleRate: 24_000 });
  const sound = fetch(url)
    .then((response) => {
      if (!response.ok) throw new Error("recording not found");
      return response.arrayBuffer();
    })
    .then((bytes) => context.decodeAudioData(bytes));
  return { context, sound };
}
