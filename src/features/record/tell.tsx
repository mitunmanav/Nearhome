"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { elderText, type ElderText } from "@/features/story/elder-text";
import { oneAtATime, useSendAgain } from "@/lib/send-again";
import { isPermanentUploadError, isQuotaError } from "@/lib/send-file";
import { Hoop } from "@/ui/art/hoop";
import { MicMark } from "@/ui/art/marks";
import { Button } from "@/ui/button";
import { Problem } from "@/ui/layout";
import { PlayMark } from "@/ui/play-mark";
import { checkAudioFile, storyAudioLimits, type AudioFileProblem } from "./audio-file";
import { clock, soundLength } from "./format";
import { findKept, forget, isKept, keep, type Recording } from "./kept";
import { sendRecording } from "./send";
import { RecordingScreen } from "./recording-screen";
import { useRecorder, type Take } from "./use-recorder";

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
  const [fileProblem, setFileProblem] = useState<AudioFileProblem | null>(null);
  const [checking, setChecking] = useState(false);
  const [halted, setHalted] = useState<"quota" | "stuck" | null>(null);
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
    setFileProblem(null);
    setHalted(null);
    void recorder.start();
  };

  const takeFile = async (file: File) => {
    setFileProblem(null);
    setHalted(null);
    setChecking(true);
    const result = await checkAudioFile(file, storyAudioLimits, soundLength);
    setChecking(false);
    if (!result.ok) return setFileProblem(result.problem);
    if (recording) void forget(recording.id).catch(() => undefined);
    storyId.current = crypto.randomUUID();
    stored.current = false;
    setSending("no");
    finish(result.take);
  };

  const go = async (tapped: boolean) => {
    if (!recording) return;
    const wanted = { ...recording, wanted: true };
    const ran = await oneAtATime(`recording ${wanted.id}`, async () => {
      // Another tab was faster. Sending it once more could bring back a story that was removed since.
      if (!tapped && stored.current && !(await isKept(wanted.id).catch(() => true))) return setSending("sent");
      setSending("busy");
      setHalted(null);
      if (tapped) {
        setRecording(wanted);
        stored.current = await keep(wanted).then(() => true, () => false);
      }
      try {
        await send(wanted);
        await forget(wanted.id).catch(() => undefined);
        setSending("sent");
      } catch (error) {
        if (isPermanentUploadError(error)) {
          const stopped = { ...wanted, wanted: false };
          setRecording((now) => (now ? { ...now, wanted: false } : now));
          if (stored.current) stored.current = await keep(stopped).then(() => true, () => false);
          setHalted(isQuotaError(error) ? "quota" : "stuck");
          setSending("no");
        } else {
          setSending("failed");
        }
      }
    });
    if (!ran && tapped) setSending((now) => (now === "busy" ? now : "failed"));
  };
  const waits = recording?.wanted === true && sending !== "sent";
  useSendAgain(waits ? recording.id : null, hold || listening, () => void go(false));

  if (recorder.state === "recording") {
    return <RecordingScreen lang={lang} seconds={recorder.seconds} sound={recorder.sound} hint={text.hint} stop={text.stop} onStop={recorder.stop} />;
  }

  if (recording && sending === "sent") {
    return (
      <div lang={lang} className="animate-arrive mx-auto w-full max-w-2xl">
        <Hoop className="mb-6 w-32 md:w-44" />
        <h1 className="mb-8 text-[2.2rem] wrap-anywhere md:text-5xl">{text.sent(childName)}</h1>
        {calls && <p className="-mt-5 mb-8 text-xl">{text.sentMore}</p>}
        <Button look="plain" onClick={begin} className="w-full">
          {text.another}
        </Button>
      </div>
    );
  }

  if (recording) {
    return (
      <div lang={lang} className="animate-arrive mx-auto flex w-full max-w-2xl flex-col gap-4">
        {found && <h1 className="text-3xl">{recording.wanted && sending === "busy" ? text.leaving : text.kept}</h1>}
        <Listen key={recording.id} recording={recording} text={text} />
        {halted && <Problem>{halted === "quota" ? text.audio.quota : text.audio.stuck}</Problem>}
        {!halted && waits && sending !== "busy" && <Problem>{text.noSignal}</Problem>}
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
    // The microphone stands in the hoop: under the words on a phone, large in the middle of an upright
    // tablet, and beside the words on a wide screen.
    <div
      lang={lang}
      className="grid items-center gap-y-7 md:portrait:gap-y-12 md:portrait:pt-6 md:portrait:text-center lg:gap-x-20 md:landscape:grid-cols-2 short:grid-cols-[minmax(0,1fr)_auto] short:gap-x-8"
    >
      <div className="md:landscape:row-span-3">
        <h1 className="text-[clamp(1.9rem,8.6vw,2.4rem)] wrap-anywhere md:text-5xl xl:text-6xl short:text-3xl">{text.asks(childName, several)}</h1>
        <p className="mt-3 text-xl md:mt-5 lg:text-2xl short:mt-2 short:text-lg">{calls ? text.how : text.howOnly}</p>
      </div>
      <button type="button" onClick={begin} disabled={recorder.state === "asking" || checking} className="group mx-auto flex w-full max-w-md flex-col items-center gap-4 rounded-3xl disabled:opacity-60 short:gap-2">
        <Hoop className="w-[min(70vw,17rem)] md:w-[min(26rem,40dvh)] md:landscape:w-[min(24rem,48dvh)] short:w-[min(11rem,46dvh)]">
          <span className="grid scale-[0.86] place-items-center rounded-full bg-lamp text-[#300c43] transition-transform duration-150 ease-settle group-active:scale-[0.82]">
            <MicMark className="size-[42%]" />
          </span>
        </Hoop>
        <span className="text-2xl font-semibold wrap-anywhere lg:text-3xl short:max-w-64 short:text-xl">{text.record}</span>
      </button>
      <div className="empty:hidden md:landscape:col-start-2">
        {recorder.state === "blocked" && <Problem>{text.noMic}</Problem>}
        {tooShort && <Problem>{text.tooShort}</Problem>}
        {fileProblem && <Problem>{audioProblemText(fileProblem, text)}</Problem>}
      </div>
      {canUseFile && (
        <div className="mx-auto flex w-full max-w-md flex-col items-center gap-2 md:landscape:col-start-2">
          <p className="text-center text-sm text-soft">{text.audio.limits}</p>
          <label className="flex min-h-13 w-fit cursor-pointer items-center font-semibold text-leaf underline underline-offset-4 focus-within:outline-3 focus-within:outline-leaf">
            {checking ? text.audio.checking : text.audio.choose}
            <input
              type="file"
              accept=".mp3,.m4a,.wav,.webm,.ogg,audio/mpeg,audio/mp4,audio/wav,audio/webm,audio/ogg"
              disabled={checking || recorder.state === "asking"}
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void takeFile(file);
              }}
            />
          </label>
        </div>
      )}
    </div>
  );
}

function audioProblemText(problem: AudioFileProblem, text: ElderText) {
  switch (problem) {
    case "empty":
      return text.audio.empty;
    case "type":
      return text.audio.type;
    case "big":
      return text.audio.big;
    case "unreadable":
      return text.audio.unreadable;
    case "short":
      return text.audio.short;
    default:
      return text.audio.long;
  }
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
