"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";

import type { KidStory, SpokenEnglish } from "@/features/kid/deck";
import { englishOf } from "@/features/story/card-english";
import { wavRate, wavUpTo } from "@/features/story/wav";
import { Button } from "@/ui/button";

import { keepEnglish, type EnglishSound } from "./my-story";
import { mostVoiceCards, mostVoiceLetters, mostSoundBytes } from "./visitor-story";
import { tryProblems } from "./try-limits";
import { SampleWayOn } from "./way-on";

type EnglishCard = { position?: number; text_original?: string; text_english: string | null };

/** One English line for each card that has English, in the server's own order. A story told in English is spoken from its own words. */
export function englishLines(story: { language?: string; cards: EnglishCard[] }) {
  return story.cards.flatMap((card, index) => {
    const text = englishOf({ text_original: card.text_original ?? "", text_english: card.text_english }, story.language ?? "");
    return text ? [{ position: card.position ?? index + 1, text }] : [];
  });
}

/** True only when the server will accept this story's English lines, so no tap ends in too_big. */
export function canSpeakEnglish(story: { language?: string; cards: EnglishCard[] }, signature: string | undefined): boolean {
  if (!signature) return false;
  const lines = englishLines(story);
  return (
    lines.length > 0 &&
    lines.length <= mostVoiceCards &&
    lines.reduce((letters, line) => letters + line.text.length, 0) <= mostVoiceLetters
  );
}

const reply = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    sounds: z.array(z.object({ position: z.number().int(), mp3: z.string().min(1) })).min(1),
  }),
  z.object({ ok: z.literal(false), problem: z.enum(tryProblems) }),
]);

export type EnglishProblem = (typeof tryProblems)[number] | "offline" | "bad";

/** Said under a card when the English sound fails, in the same plain words as the story cards. */
export const englishSays: Record<EnglishProblem, string> = {
  closed: "Making the English voice isn't open right now. The sample story still works.",
  full: "Visitors have used up today's tries. Come back tomorrow, or walk through the sample story.",
  slow: "That was a lot in a short time. Take a break of half an hour, then go on. The sample family always works.",
  busy: "The English voice didn't come this time. Try again in a minute.",
  quiet: "The English voice didn't come this time. Try again in a minute.",
  refused: "This recording couldn't be read for English. Try again, or walk through the sample story.",
  too_big: "This story has too many English lines for the English voice.",
  offline: "It didn't get through. Check the internet, then try again.",
  bad: "The English voice didn't come back right. Try again in a minute.",
};

const voiceStory = (story: KidStory, signature: string) => ({
  language: story.language,
  title: story.title,
  cards: story.cards.map((card, index) => ({
    position: card.position ?? index + 1,
    text_original: card.text_original,
    text_english: card.text_english,
  })),
  signature,
});

export function englishForm(story: KidStory, signature: string, clip: Blob): FormData {
  const form = new FormData();
  form.set("sound", clip, "voice.wav");
  form.set("story", JSON.stringify(voiceStory(story, signature)));
  return form;
}

export const englishTimeoutMs = 60_000;

/** Sends the clip and the story once, and gives back sounds or a problem. Never waits past 60 seconds. */
export async function fetchEnglishVoice(
  story: KidStory,
  signature: string,
  clip: Blob,
  { fetcher = fetch, timeoutMs = englishTimeoutMs }: { fetcher?: typeof fetch; timeoutMs?: number } = {},
): Promise<{ ok: true; sounds: EnglishSound[] } | { ok: false; problem: EnglishProblem }> {
  if (!clip.size || clip.size > mostSoundBytes) return { ok: false, problem: "too_big" };
  try {
    const response = await fetcher("/api/try/voice", {
      method: "POST",
      body: englishForm(story, signature, clip),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const parsed = reply.safeParse(await response.json().catch(() => undefined));
    if (!parsed.success) return { ok: false, problem: "bad" };
    if (!parsed.data.ok) return { ok: false, problem: parsed.data.problem };
    return { ok: true, sounds: parsed.data.sounds };
  } catch (error) {
    return { ok: false, problem: error instanceof Error && error.name === "TimeoutError" ? "busy" : "offline" };
  }
}

/** The first 14 seconds of the kept recording as a WAV, which Sarvam's voice clone takes. */
export async function clipToWav(sound: Blob): Promise<Blob> {
  // This kind of context never plays aloud. It unpacks the sound at the size we send.
  const context = new OfflineAudioContext(1, 1, wavRate);
  const buffer = await context.decodeAudioData(await sound.arrayBuffer());
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  return new Blob([wavUpTo(channels, buffer.sampleRate, 14)], { type: "audio/wav" });
}


/** One clip at a time. Starting another or leaving the page stops the first. */
export function useCardAudio(urls: Partial<Record<number, string>>) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);
  const [problem, setProblem] = useState(false);

  const stop = useCallback(() => {
    const current = audio.current;
    audio.current = null;
    if (current) {
      current.onended = null;
      current.onerror = null;
      current.pause();
      current.removeAttribute("src");
    }
    setPlaying(null);
  }, []);

  const tap = useCallback(
    (position: number) => {
      if (playing === position) {
        stop();
        return;
      }
      stop();
      const src = urls[position];
      if (!src) return;
      setProblem(false);
      const next = new Audio(src);
      audio.current = next;
      next.onended = () => {
        if (audio.current !== next) return;
        audio.current = null;
        setPlaying(null);
      };
      next.onerror = () => {
        if (audio.current !== next) return;
        audio.current = null;
        setPlaying(null);
        setProblem(true);
      };
      setPlaying(position);
      void next.play().catch(() => {
        if (audio.current !== next) return;
        audio.current = null;
        setPlaying(null);
        setProblem(true);
      });
    },
    [playing, stop, urls],
  );

  useEffect(() => () => stop(), [stop]);

  return { playing, tap, stop, problem };
}

type DialogState =
  | { kind: "closed" }
  | { kind: "ask"; position: number }
  | { kind: "making"; position: number }
  | { kind: "problem"; position: number; message: string }
  | { kind: "ready"; position: number };

/** No request can start before the grown-up ticks the box. */
export const mayMakeEnglish = (agreed: boolean, allowed: boolean, signed: boolean) => agreed && allowed && signed;

type Visitor = {
  key: string;
  story: KidStory;
  sound: Blob;
  signature?: string;
  english?: EnglishSound[];
  sampleVoice?: boolean;
};

/**
 * The visitor's English clips and their one-time consent. Nothing is sent before the tick
 * and a tap on Make it. The sounds are kept with the story in this browser.
 */
export function useVisitorEnglish(mine: Visitor) {
  const [sounds, setSounds] = useState<EnglishSound[]>(mine.english ?? []);
  const [agreed, setAgreed] = useState(false);
  const [dialog, setDialog] = useState<DialogState>({ kind: "closed" });
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const urls: Partial<Record<number, string>> = {};
  for (const sound of sounds) urls[sound.position] = `data:audio/mpeg;base64,${sound.mp3}`;
  const audio = useCardAudio(urls);
  const signed = Boolean(mine.signature);
  const allowed = canSpeakEnglish(mine.story, mine.signature);
  const available = signed && (allowed || sounds.length > 0);

  const tap = (position: number) => {
    if (sounds.some((sound) => sound.position === position)) {
      audio.tap(position);
      return;
    }
    if (!allowed) return;
    audio.stop();
    setAgreed(false);
    setDialog({ kind: "ask", position });
  };

  const close = () => {
    setDialog({ kind: "closed" });
    setAgreed(false);
  };

  const make = async () => {
    if (!mine.signature || dialog.kind === "closed" || dialog.kind === "making" || dialog.kind === "ready") return;
    if (!mayMakeEnglish(agreed, allowed, true)) return;
    const signature = mine.signature;
    const position = dialog.position;
    setDialog({ kind: "making", position });
    try {
      const clip = await clipToWav(mine.sound);
      const result = await fetchEnglishVoice(mine.story, signature, clip);
      // Kept with the story first: the visitor may have gone to another page, and these are paid for.
      if (result.ok) await keepEnglish(mine.key, result.sounds);
      if (!alive.current) return;
      if (!result.ok) return setDialog({ kind: "problem", position, message: englishSays[result.problem] });
      setSounds(result.sounds);
      setDialog({ kind: "ready", position });
    } catch {
      if (alive.current) setDialog({ kind: "problem", position, message: englishSays.bad });
    }
  };

  const playReady = () => {
    if (dialog.kind === "ready") audio.tap(dialog.position);
    close();
  };

  const cards: SpokenEnglish["cards"] = {};
  if (available) {
    for (const card of mine.story.cards) {
      const position = card.position;
      if (!englishOf(card, mine.story.language)) continue;
      if (!allowed && !sounds.some((sound) => sound.position === position)) continue;
      cards[position] = { playing: audio.playing === position, tap: () => tap(position) };
    }
  }
  const english: SpokenEnglish | undefined = available ? { cards, stop: audio.stop } : undefined;

  return {
    english,
    showNote: available,
    playbackProblem: audio.problem,
    dialog:
      dialog.kind === "closed" ? null : (
        <EnglishConsent
          sampleVoice={mine.sampleVoice}
          agreed={agreed}
          onAgree={setAgreed}
          making={dialog.kind === "making"}
          ready={dialog.kind === "ready"}
          problem={dialog.kind === "problem" ? dialog.message : null}
          onMake={() => void make()}
          onPlay={playReady}
          onClose={close}
        />
      ),
  };
}

export function EnglishConsent({
  agreed,
  onAgree,
  making,
  ready = false,
  problem,
  onMake,
  onPlay,
  onClose,
  sampleVoice = false,
}: {
  agreed: boolean;
  onAgree: (agreed: boolean) => void;
  making: boolean;
  ready?: boolean;
  problem: string | null;
  onMake: () => void;
  onPlay?: () => void;
  onClose: () => void;
  sampleVoice?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (!element.open) element.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="english-voice-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!making) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !making) onClose();
      }}
      className="fixed inset-0 m-auto min-h-[22rem] w-[min(calc(100%-2rem),24rem)] rounded-3xl border-0 bg-sheet p-0 text-ink shadow-2xl backdrop:bg-night/70"
    >
      <div className="flex min-h-[22rem] flex-col justify-center gap-4 p-5">
        <h2 id="english-voice-title" className="text-xl">
          {sampleVoice
            ? making
              ? "In the sample voice"
              : ready
                ? "The English voice is ready."
                : "English in the sample voice"
            : making
              ? "In your voice"
              : ready
                ? "Your English voice is ready."
                : "English in your voice"}
        </h2>
        {making ? (
          <p role="status" className="animate-breathe py-6 text-center text-lg font-semibold">
            Making the English voice
          </p>
        ) : ready ? (
          <div className="flex flex-col gap-2.5">
            <Button onClick={onPlay} className="min-h-13 text-lg">
              Play it
            </Button>
            <Button look="plain" onClick={onClose} className="min-h-13 text-lg">
              Close
            </Button>
          </div>
        ) : (
          <>
            {problem && (
              <p role="alert" className="rounded-2xl bg-alarm/10 px-4 py-3 font-medium text-alarm">
                {problem}
              </p>
            )}
            <label className="flex min-h-11 cursor-pointer items-start gap-3 text-base">
              <span className="relative mt-0.5 inline-flex size-6 shrink-0">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(event) => onAgree(event.target.checked)}
                  className="peer size-6 appearance-none rounded-md border-2 border-soft bg-sheet checked:border-leaf checked:bg-leaf"
                />
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="pointer-events-none absolute inset-0 hidden size-full p-1 text-sheet peer-checked:block"
                >
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              </span>
              <span>
                {sampleVoice
                  ? "I'm a grown-up, and I agree that Sarvam makes English speech that sounds like the sample recording. A computer made that voice."
                  : "I'm a grown-up, this is my own voice, and I agree that Sarvam makes English speech that sounds like me."}
              </span>
            </label>
            <div className="flex flex-col gap-2.5">
              <Button onClick={onMake} disabled={!agreed} className="min-h-13 text-lg">
                {problem ? "Try again" : "Make it"}
              </Button>
              <Button look="plain" onClick={onClose} className="min-h-13 text-lg">
                Not now
              </Button>
              {problem && <SampleWayOn />}
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
