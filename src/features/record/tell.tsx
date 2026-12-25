"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { elderText, type ElderText } from "@/features/story/elder-text";
import { oneAtATime, useSendAgain } from "@/lib/send-again";
import { Button } from "@/ui/button";
import { Problem } from "@/ui/layout";
import { PlayMark } from "@/ui/play-mark";
import { clock, plainType, soundLength } from "./format";
import { findKept, forget, isKept, keep, type Recording } from "./kept";
import { sendRecording } from "./send";
import { longestSeconds, useRecorder, type Take } from "./use-recorder";
import { VoiceLine } from "./voice-line";

type Props = {
  /** The child, or all children of the family. */
  childName: string;
  /** True if childName holds more than one name. */
  several?: boolean;
  teller: { id: string; familyId: string; language: string };
  /** A parent can also use a voice note that already exists, such as one from WhatsApp. */
  canUseFile?: boolean;
  /** False if nobody should be asked to call this grandparent, or the other way round. */
  calls?: boolean;
  /** Told when the microphone goes on and off. */
  onRecording?: (on: boolean) => void;
  /** During a call. A story that waits doesn't go out by itself then. */
  hold?: boolean;
  send?: typeof sendRecording;
};

const shortestSeconds = 5;

/** Record, listen, send. One big thing to do at each step. */
export function Tell({ childName, several = false, teller, canUseFile = false, calls = true, onRecording, hold = false, send = sendRecording }: Props) {
  const { text, lang } = elderText(teller.language);
  const [recording, setRecording] = useState<Recording | null>(null);
  const [found, setFound] = useState(false);
  const [sending, setSending] = useState<"no" | "busy" | "failed" | "sent">("no");
  const [tooShort, setTooShort] = useState(false);
  const [badFile, setBadFile] = useState(false);
  const storyId = useRef("");
  /** True if the phone's own storage holds this recording. In private mode it may not. */
  const stored = useRef(false);

  const toRecording = useCallback(
    (take: Take): Recording => ({ ...take, id: storyId.current, familyId: teller.familyId, tellerId: teller.id, language: teller.language }),
    [teller.familyId, teller.id, teller.language],
  );
  // A phone in private mode has no storage. Recording still works there.
  const save = useCallback((take: Take) => void keep(toRecording(take)).catch(() => undefined), [toRecording]);
  const finish = useCallback(
    (take: Take) => {
      if (take.seconds < shortestSeconds) {
        setTooShort(true);
        void forget(storyId.current).catch(() => undefined);
        return;
      }
      save(take);
      setRecording(toRecording(take));
    },
    [save, toRecording],
  );
  const recorder = useRecorder({ onSave: save, onDone: finish });
  const listening = recorder.state === "asking" || recorder.state === "recording";
  useEffect(() => onRecording?.(listening), [listening, onRecording]);

  useEffect(() => {
    let current = true;
    findKept(teller.id)
      .then((kept) => {
        if (!kept || !current || storyId.current) return;
        storyId.current = kept.id;
        stored.current = true;
        setRecording(kept);
        setFound(true);
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [teller.id]);

  const begin = () => {
    if (recording) void forget(recording.id).catch(() => undefined);
    storyId.current = crypto.randomUUID();
    stored.current = false;
    setRecording(null);
    setFound(false);
    setTooShort(false);
    setSending("no");
    void recorder.start();
  };

  const takeFile = async (file: File) => {
    const seconds = await soundLength(file).catch(() => 0);
    if (!seconds || seconds > longestSeconds || file.size > 25 * 1024 * 1024) return setBadFile(true);
    storyId.current = crypto.randomUUID();
    stored.current = false;
    setBadFile(false);
    finish({ sound: file, type: plainType(file.type), seconds });
  };

  const go = async (tapped: boolean) => {
    if (!recording) return;
    const wanted = { ...recording, wanted: true };
    const ran = await oneAtATime(`recording ${wanted.id}`, async () => {
      // Another tab was faster. Sending it once more could bring back a story that was removed since.
      if (!tapped && stored.current && !(await isKept(wanted.id).catch(() => true))) return setSending("sent");
      setSending("busy");
      if (tapped) {
        setRecording(wanted);
        stored.current = await keep(wanted).then(() => true, () => false);
      }
      try {
        await send(wanted);
        await forget(wanted.id).catch(() => undefined);
        setSending("sent");
      } catch {
        setSending("failed");
      }
    });
    if (!ran && tapped) setSending((now) => (now === "busy" ? now : "failed"));
  };
  const waits = recording?.wanted === true && sending !== "sent";
  useSendAgain(waits ? recording.id : null, hold || listening, () => void go(false));

  if (recorder.state === "recording") {
    return (
      <div lang={lang} className="animate-arrive fixed inset-0 z-10 flex flex-col items-center justify-between gap-6 bg-night px-6 pt-[max(3rem,env(safe-area-inset-top))] pb-[max(3rem,env(safe-area-inset-bottom))] text-center text-day">
        <div>
          <p className="font-heading text-6xl font-bold tabular-nums">{clock(recorder.seconds)}</p>
          <p className="mt-2 text-xl text-day/80">{text.hint}</p>
        </div>
        <VoiceLine sound={recorder.sound} />
        <button type="button" onClick={recorder.stop} className="flex flex-col items-center gap-5 text-day">
          <span className="grid size-36 place-items-center rounded-full border-4 border-lamp transition-transform active:scale-95">
            <span className="size-14 rounded-xl bg-lamp" />
          </span>
          <span className="text-2xl font-semibold">{text.stop}</span>
        </button>
      </div>
    );
  }

  if (recording && sending === "sent") {
    return (
      <div lang={lang} className="animate-arrive">
        <h1 className="mb-8 text-[2.4rem]">{text.sent(childName)}</h1>
        {calls && <p className="-mt-5 mb-8 text-xl">{text.sentMore}</p>}
        <Button look="plain" onClick={begin} className="w-full">
          {text.another}
        </Button>
      </div>
    );
  }

  if (recording) {
    return (
      <div lang={lang} className="animate-arrive flex flex-col gap-4">
        {found && <h1 className="text-3xl">{recording.wanted && sending === "busy" ? text.leaving : text.kept}</h1>}
        <Listen key={recording.id} recording={recording} text={text} />
        {waits && sending !== "busy" && <Problem>{text.noSignal}</Problem>}
        <Button onClick={() => void go(true)} disabled={sending === "busy"} className="min-h-18 text-2xl">
          {sending === "busy" ? text.sending : text.send}
        </Button>
        <Button look="quiet" onClick={begin} disabled={sending === "busy"}>
          {text.again}
        </Button>
      </div>
    );
  }

  return (
    <div lang={lang}>
      <h1 className="text-[2.4rem]">{text.asks(childName, several)}</h1>
      <p className="mt-3 text-xl">{calls ? text.how : text.howOnly}</p>
      <button type="button" onClick={begin} disabled={recorder.state === "asking"} className="mt-10 flex w-full flex-col items-center gap-5 disabled:opacity-60">
        <span className="grid size-40 place-items-center rounded-full bg-lamp transition-transform active:scale-95">
          <svg viewBox="0 0 24 24" className="size-18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
          </svg>
        </span>
        <span className="text-2xl font-semibold">{text.record}</span>
      </button>
      <div className="mt-6">
        {recorder.state === "blocked" && <Problem>{text.noMic}</Problem>}
        {tooShort && <Problem>{text.tooShort}</Problem>}
        {badFile && <Problem>This file didn&apos;t open. Pick a sound file under 10 minutes.</Problem>}
      </div>
      {canUseFile && (
        <label lang="en" className="mx-auto mt-4 flex min-h-13 w-fit cursor-pointer items-center font-semibold text-leaf underline underline-offset-4 focus-within:outline-3 focus-within:outline-leaf">
          Use a voice note from this phone
          <input
            type="file"
            accept="audio/*"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void takeFile(file);
            }}
          />
        </label>
      )}
    </div>
  );
}

export function Listen({ recording, text }: { recording: Pick<Recording, "sound" | "seconds">; text: ElderText }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);

  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    const url = URL.createObjectURL(recording.sound);
    element.src = url;
    return () => {
      element.removeAttribute("src");
      URL.revokeObjectURL(url);
    };
  }, [recording.sound]);

  const toggle = () => {
    const element = audio.current;
    if (!element) return;
    if (element.paused) void element.play();
    else element.pause();
  };

  return (
    <div className="flex items-center gap-4 rounded-3xl bg-sheet p-4">
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? text.pause : text.listen}
        className="grid size-18 shrink-0 place-items-center rounded-full bg-ink text-sheet transition-transform active:scale-95"
      >
        <PlayMark playing={playing} />
      </button>
      <div className="flex-1">
        <p className="text-xl font-semibold">{playing ? text.pause : text.listen}</p>
        <p className="text-soft tabular-nums">
          {clock(at)} / {clock(recording.seconds)}
        </p>
      </div>
      <audio
        ref={audio}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setAt(0)}
        onTimeUpdate={(event) => setAt(event.currentTarget.currentTime)}
      />
    </div>
  );
}
