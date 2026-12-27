"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { pickFormat, plainType } from "./format";

export type Take = { sound: Blob; type: string; seconds: number };

export const longestSeconds = 600;
const saveEveryMs = 5_000;

type Options = {
  /** Called every few seconds with everything so far, and once more at the end. */
  onSave: (take: Take) => void;
  onDone: (take: Take) => void;
  /** Seconds after which it stops by itself. */
  longest?: number;
};

/** Microphone recording. Stops by itself after 10 minutes or `longest`, or if the phone takes the microphone away. */
export function useRecorder({ onSave, onDone, longest = longestSeconds }: Options) {
  const [state, setState] = useState<"idle" | "asking" | "recording" | "blocked">("idle");
  const [seconds, setSeconds] = useState(0);
  const [sound, setSound] = useState<AnalyserNode | null>(null);
  const stopNow = useRef<(() => void) | null>(null);
  const gone = useRef(false);

  const start = useCallback(async () => {
    setState("asking");
    let microphone: MediaStream;
    try {
      microphone = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true },
      });
    } catch {
      return setState("blocked");
    }

    const giveBack = () => microphone.getTracks().forEach((track) => track.stop());
    // The page was left while the phone was still asking.
    if (gone.current) return giveBack();

    let recorder: MediaRecorder;
    let context: AudioContext;
    let meter: AnalyserNode;
    try {
      recorder = new MediaRecorder(microphone, {
        mimeType: pickFormat((type) => MediaRecorder.isTypeSupported(type)),
        audioBitsPerSecond: 48_000,
      });
      context = new AudioContext();
      meter = context.createAnalyser();
      meter.fftSize = 512;
      context.createMediaStreamSource(microphone).connect(meter);
    } catch {
      // An old browser that can't record. The microphone must not stay on for nothing.
      giveBack();
      return setState("blocked");
    }
    // Without this the screen sleeps in the middle of a story.
    const awake = await navigator.wakeLock?.request("screen").catch(() => null);
    if (gone.current) {
      void context.close();
      void awake?.release();
      return giveBack();
    }

    const parts: Blob[] = [];
    const type = plainType(recorder.mimeType);
    const began = performance.now();
    const passed = () => Math.min((performance.now() - began) / 1000, longest);
    const take = (): Take => ({ sound: new Blob(parts, { type }), type, seconds: Math.round(passed() * 100) / 100 });

    const ticker = setInterval(() => {
      setSeconds(passed());
      if (passed() >= longest) stop();
    }, 250);

    const stop = () => {
      if (recorder.state !== "inactive") recorder.stop();
    };

    recorder.ondataavailable = (event) => {
      if (!event.data.size) return;
      parts.push(event.data);
      if (recorder.state === "recording") onSave(take());
    };
    recorder.onstop = () => {
      clearInterval(ticker);
      giveBack();
      void context.close();
      void awake?.release();
      stopNow.current = null;
      setSound(null);
      setState("idle");
      onDone(take());
    };
    microphone.getAudioTracks()[0].onended = stop;

    stopNow.current = stop;
    recorder.start(saveEveryMs);
    setSeconds(0);
    setSound(meter);
    setState("recording");
  }, [onSave, onDone, longest]);

  const stop = useCallback(() => stopNow.current?.(), []);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      stopNow.current?.();
    };
  }, []);

  return { state, seconds, sound, start, stop };
}
