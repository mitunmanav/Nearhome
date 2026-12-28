"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { ConversationAgent, InteractionConfig } from "@sarvam/voice-agents-sdk/browser";

import { clock } from "@/features/record/format";
import { htmlLang } from "@/lib/languages";
import { Button } from "@/ui/button";

import { Choice, choiceLook, OneMicrophone } from "./call-room";
import {
  practiceApiKey,
  practiceBaseUrl,
  practiceConfig,
  practiceConnectedState,
  practiceEndOn,
  practiceLanguageName,
  practiceLineLost,
  practiceSeconds,
  practiceSecondsLeft,
  practiceShouldHangUp,
  practiceStartFailed,
  practiceStartTimeoutMs,
  type PracticeEndReason,
} from "./practice-plan";
import type { Question } from "./questions";
import { SampleWayOn } from "./way-on";

/**
 * The SDK logs the signed call address, and anyone who reads that address can join the call.
 * Silence only those two lines, only while the call is starting, and pass every other log through.
 */
export async function withoutSignedAddressLogs<T>(work: () => Promise<T>): Promise<T> {
  const log = console.log;
  console.log = (...args: unknown[]) => {
    if (typeof args[0] === "string" && (args[0].startsWith("[SDK] Got signed URL:") || args[0].startsWith("[SDK] Final WebSocket URL:"))) return;
    log.apply(console, args);
  };
  try {
    return await work();
  } finally {
    console.log = log;
  }
}

const stopAgainMs = 1_500;

/**
 * Stop an agent now and once more later. A stop during the signed-address fetch or the
 * microphone prompt can be undone when that wait resolves, so the second stop closes the gap.
 */
export function stopPracticeAgent(agent: Pick<ConversationAgent, "stop">): void {
  const stop = () => {
    try {
      void Promise.resolve(agent.stop()).catch(() => undefined);
    } catch {
      // A failed stop must not prevent the hang-up or the delayed stop.
    }
  };
  stop();
  setTimeout(stop, stopAgainMs);
}

async function allowMicrophone(): Promise<boolean> {
  try {
    const media = navigator.mediaDevices;
    if (!media?.getUserMedia) return false;
    const stream = await media.getUserMedia({ audio: true });
    for (const track of stream.getTracks()) track.stop();
    return true;
  } catch {
    return false;
  }
}

type Props = {
  /** A plain true or false from the server page: never a setting's value. */
  enabled: boolean;
  language: string;
  title: string;
  teller: string;
  questions: Question[];
  /** The ways this page already offers to reach the real teller. */
  ways: ReactNode;
  /** What the button says under its name. */
  hint?: string;
  /** For a story without questions yet: gets them first, and says whether they came. */
  prepare?: () => Promise<boolean>;
  /** True while they are on their way. */
  waiting?: boolean;
};

type Stage = "closed" | "intro" | "live" | "done";

export const practiceHint = "Practise with Asha, a computer helper. She doesn't know the ending.";

/** Practise the call with Asha, a computer helper, for two minutes at most. */
export function PracticeCall({ enabled, language, title, teller, questions, ways, hint = practiceHint, prepare, waiting = false }: Props) {
  const [stage, setStage] = useState<Stage>("closed");
  const [agentState, setAgentState] = useState("connecting");
  const [deadline, setDeadline] = useState(0);
  const [remaining, setRemaining] = useState(practiceSeconds);
  const [level, setLevel] = useState(0);
  const [muted, setMuted] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const agentRef = useRef<ConversationAgent | null>(null);
  const session = useRef(0);
  const finished = useRef(false);
  const mounted = useRef(true);
  const connected = useRef(false);
  const connectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const allowed = practiceLanguageName(language);
  const { lang, dir } = htmlLang(language);
  const open = stage !== "closed";

  const clearConnectTimer = useCallback(() => {
    if (connectTimer.current !== null) {
      clearTimeout(connectTimer.current);
      connectTimer.current = null;
    }
  }, []);

  const stopAgent = useCallback(() => {
    const agent = agentRef.current;
    agentRef.current = null;
    if (agent) stopPracticeAgent(agent);
  }, []);

  const endCall = useCallback(
    (reason: PracticeEndReason) => {
      if (finished.current) return;
      finished.current = true;
      session.current += 1;
      clearConnectTimer();
      stopAgent();
      if (!mounted.current) return;
      const outcome = practiceEndOn(reason, connected.current);
      setLevel(0);
      setMuted(false);
      setAgentState("idle");
      if (outcome.stage === "intro") {
        setStage("intro");
        setProblem(outcome.problem);
      } else if (outcome.stage === "done") {
        setStage("done");
        setRemaining(0);
      } else {
        setStage("closed");
        setProblem(null);
      }
    },
    [clearConnectTimer, stopAgent],
  );

  const close = useCallback(() => {
    // The phone may still ask for the microphone. A yes that comes later starts nothing.
    session.current += 1;
    setStage("closed");
    setProblem(null);
  }, []);

  const openIntro = async () => {
    if (!questions.length && !(await prepare?.())) return;
    if (!mounted.current) return;
    setProblem(null);
    setStage("intro");
  };

  const begin = async () => {
    if (stage === "live" || !allowed) return;
    setProblem(null);
    const mine = ++session.current;
    finished.current = false;

    // Nothing is asked of our server until the microphone is allowed.
    const micAllowed = await allowMicrophone();
    if (!mounted.current || mine !== session.current) return;
    if (!micAllowed) {
      endCall("mic_denied");
      return;
    }

    const config = practiceConfig({ language, title, teller, questions, userId: crypto.randomUUID() });
    if (!config) {
      finished.current = true;
      setStage("closed");
      return;
    }
    connected.current = false;
    setStage("live");
    setAgentState("connecting");
    setRemaining(practiceSeconds);
    setLevel(0);
    setMuted(false);
    // The two minutes start once the microphone is allowed, before the address is fetched.
    setDeadline(Date.now() + practiceSeconds * 1000);
    connectTimer.current = setTimeout(() => {
      connectTimer.current = null;
      if (!connected.current) endCall("timeout");
    }, practiceStartTimeoutMs);

    try {
      const sdk = await import("@sarvam/voice-agents-sdk/browser");
      if (!mounted.current || mine !== session.current) return;
      const agent = new sdk.ConversationAgent({
        apiKey: practiceApiKey,
        baseUrl: practiceBaseUrl,
        platform: "browser",
        config: config as unknown as InteractionConfig,
        audioInterface: new sdk.BrowserAudioInterface(),
        stateCallback: (next) => {
          if (!mounted.current || mine !== session.current) return;
          const state = String(next);
          if (state === "error") {
            endCall("failed");
            return;
          }
          if (practiceConnectedState(state)) connected.current = true;
          setAgentState(state);
          if (state !== "speaking") setLevel(0);
        },
        audioLevelCallback: (reading) => {
          if (!mounted.current || mine !== session.current) return;
          if (reading.direction === "output") setLevel(Math.max(0, Math.min(1, reading.rms)));
        },
        telemetryCallback: (event) => {
          if (!mounted.current || mine !== session.current) return;
          if (practiceLineLost(event.name)) endCall("failed");
        },
        endCallback: async () => {
          if (!mounted.current || mine !== session.current) return;
          endCall("service_end");
        },
      });
      agentRef.current = agent;
      await withoutSignedAddressLogs(() => agent.start());
      if (!mounted.current || mine !== session.current) stopPracticeAgent(agent);
    } catch (error) {
      if (!mounted.current || mine !== session.current) return;
      endCall(practiceStartFailed(error));
    }
  };

  // The two minutes count down from after the microphone is allowed, and 0:00 hangs up by itself.
  useEffect(() => {
    if (stage !== "live" || deadline === 0) return;
    const tick = () => {
      const now = Date.now();
      setRemaining(practiceSecondsLeft(deadline, now));
      if (practiceShouldHangUp({ endsAt: deadline, now })) endCall("time_up");
    };
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [deadline, endCall, stage]);

  // A hidden page gets 20 seconds; leaving the page hangs up at once; unmount always stops the agent.
  useEffect(() => {
    if (stage !== "live" || deadline === 0) return;
    let hiddenSince: number | null = null;
    const checkHidden = () => {
      const now = Date.now();
      if (!document.hidden) {
        if (hiddenSince !== null && practiceShouldHangUp({ endsAt: deadline, now, hiddenForMs: now - hiddenSince })) endCall("left");
        hiddenSince = null;
        return;
      }
      hiddenSince ??= now;
      if (practiceShouldHangUp({ endsAt: deadline, now, hiddenForMs: now - hiddenSince })) endCall("left");
    };
    const onLeave = () => {
      if (practiceShouldHangUp({ endsAt: deadline, now: Date.now(), left: true })) endCall("left");
    };
    const timer = setInterval(checkHidden, 500);
    document.addEventListener("visibilitychange", checkHidden);
    window.addEventListener("pagehide", onLeave);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", checkHidden);
      window.removeEventListener("pagehide", onLeave);
      window.removeEventListener("beforeunload", onLeave);
    };
  }, [deadline, endCall, stage]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      session.current += 1;
      clearConnectTimer();
      stopAgent();
    };
  }, [clearConnectTimer, stopAgent]);

  // The native dialog fills the screen and moves focus to this screen's main button.
  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    const main =
      stage === "done"
        ? dialog.querySelector<HTMLElement>("button, a[href]")
        : dialog.querySelector<HTMLElement>("[data-main]");
    main?.focus();
    wasOpen.current = true;
  }, [open, stage]);

  // Closing the dialog returns focus to the practice button.
  useEffect(() => {
    if (open || !wasOpen.current) return;
    wasOpen.current = false;
    triggerRef.current?.focus();
  }, [open]);

  // The page behind the modal never scrolls.
  useEffect(() => {
    if (!open) return;
    const body = document.body.style.overflow;
    const root = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = body;
      document.documentElement.style.overflow = root;
    };
  }, [open]);

  if (!enabled || !allowed) return null;

  const status = agentState === "speaking" ? "Asha is speaking" : agentState === "listening" ? "Your turn" : "Connecting";
  const scale = agentState === "speaking" ? 1 + level * 0.45 : 1;

  const toggleMute = () => {
    const agent = agentRef.current;
    if (!agent) return;
    if (muted) {
      agent.unmute();
      setMuted(false);
    } else {
      agent.mute();
      setMuted(true);
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => void openIntro()}
        disabled={waiting}
        className={`${choiceLook} disabled:pointer-events-none disabled:opacity-60`}
      >
        <Choice icon={<OneMicrophone />} title="I'm alone" text={hint} />
      </button>

      {open && (
        <dialog
          ref={dialogRef}
          data-night
          aria-modal="true"
          aria-label={stage === "live" ? "Practice call" : undefined}
          aria-labelledby={stage === "intro" ? "practice-intro-title" : stage === "done" ? "practice-done-title" : undefined}
          onCancel={(event) => {
            event.preventDefault();
            if (stage !== "live") close();
          }}
          className="fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden border-0 bg-night p-0 text-day backdrop:bg-night"
        >
          {stage === "intro" && <PracticeIntro teller={teller} problem={problem} onStart={() => void begin()} onClose={close} />}

          {stage === "live" && (
            <div className="animate-arrive flex size-full flex-col items-center justify-between gap-3 overflow-hidden bg-night px-5 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center text-day short:grid short:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] short:grid-rows-[auto_minmax(0,1fr)_auto] short:items-center short:justify-normal short:gap-x-6 short:gap-y-2 short:px-6 short:py-4 short:text-left">
              <div className="shrink-0 short:col-start-1 short:row-start-1 short:justify-self-start short:text-left">
                <h1 role="status" className="text-3xl md:text-5xl short:text-2xl">
                  {status}
                </h1>
                <p role="timer" className="mt-1 font-heading text-3xl font-bold tabular-nums md:text-4xl short:mt-0 short:text-2xl">
                  {clock(remaining)}
                </p>
              </div>
              <div aria-hidden="true" className="grid size-32 shrink-0 place-items-center rounded-full border-4 border-day/15 bg-day/8 low:size-24 short:col-start-1 short:row-start-2 short:size-24 short:justify-self-center short:self-center">
                <span
                  className="block size-16 rounded-full bg-lamp shadow-[0_0_24px_var(--color-lamp)] transition-transform duration-100 ease-out low:size-12 short:size-12"
                  style={{ transform: `scale(${scale})` }}
                />
              </div>
              {questions.length > 0 && (
                <div className="min-h-0 w-full flex-1 overflow-y-auto short:col-start-2 short:row-span-3 short:row-start-1 short:flex-none short:self-stretch">
                  <div className="mx-auto w-full max-w-md rounded-3xl bg-sheet px-4 py-3 text-left text-ink short:max-w-none short:py-2">
                    <ol className="flex flex-col gap-2 short:gap-1">
                      {questions.map((question, i) => (
                        <li key={i}>
                          <p lang={lang} dir={dir} className="text-lg leading-snug font-bold wrap-anywhere short:text-base">
                            {i + 1}. {question.text}
                          </p>
                          <p className="text-sm leading-snug text-soft wrap-anywhere">
                            {question.romanised} · {question.english}
                          </p>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              )}
              <div className="flex shrink-0 flex-wrap items-center justify-center gap-3 short:col-start-1 short:row-start-3 short:justify-self-start">
                <button
                  type="button"
                  aria-pressed={muted}
                  onClick={toggleMute}
                  className={`inline-flex min-h-14 items-center justify-center rounded-full border-2 px-7 text-lg font-semibold transition-transform active:scale-[0.97] short:min-h-12 ${muted ? "border-day bg-day text-[#231833]" : "border-day/50 text-day"}`}
                >
                  {muted ? "Unmute" : "Mute"}
                </button>
                <button
                  type="button"
                  data-main
                  onClick={() => endCall("hang_up")}
                  className="inline-flex min-h-14 items-center justify-center rounded-full bg-alarm px-7 text-lg font-semibold text-sheet transition-transform active:scale-[0.97] short:min-h-12"
                >
                  Hang up
                </button>
              </div>
            </div>
          )}

          {stage === "done" && (
            <div className="animate-arrive flex size-full flex-col items-center justify-center-safe gap-6 overflow-y-auto bg-night px-6 py-8 text-center text-day short:gap-3 short:py-3">
              <h1 id="practice-done-title" className="max-w-[18ch] text-3xl leading-tight md:text-5xl short:text-2xl">
                Well done. Now call the real {teller}.
              </h1>
              <div className="flex w-full max-w-sm flex-col gap-3 [&>div]:justify-center">{ways}</div>
              <Button look="light" onClick={close} className="min-h-13 text-lg short:min-h-12 short:text-base">
                Back to the call
              </Button>
            </div>
          )}
        </dialog>
      )}
    </>
  );
}

type IntroProps = { teller: string; problem: string | null; onStart: () => void; onClose: () => void };

/** Says who Asha is and where the voice goes. Only a grown-up's tap starts the call. */
export function PracticeIntro({ teller, problem, onStart, onClose }: IntroProps) {
  return (
    <div className="animate-arrive flex size-full flex-col items-center justify-center-safe gap-6 overflow-y-auto bg-night px-6 py-8 text-center text-day short:gap-3 short:py-3">
      <h1 id="practice-intro-title" className="max-w-[22ch] text-3xl leading-tight md:text-5xl short:text-2xl">
        Practise with Asha, a computer helper
      </h1>
      <div className="max-w-[40ch] text-lg text-day/85 md:text-xl short:text-base">
        <p>Asha isn&apos;t {teller}.</p>
        <p className="mt-1">Your voice goes to Sarvam, which may keep a recording.</p>
        <p className="mt-3 font-semibold text-day short:mt-1">For a grown-up, or a child with a grown-up.</p>
      </div>
      {problem && (
        <p role="alert" className="max-w-[34ch] rounded-2xl bg-alarm/15 px-4 py-3 font-medium">
          {problem}
        </p>
      )}
      <div className="flex w-full max-w-xs flex-col gap-3">
        <Button data-main onClick={onStart} className="min-h-16 text-xl">
          I&apos;m a grown-up. Start
        </Button>
        {problem && <SampleWayOn look="light" className="min-h-13 text-lg" />}
        <Button look="light" onClick={onClose} className="min-h-13 text-lg">
          Not now
        </Button>
      </div>
    </div>
  );
}
