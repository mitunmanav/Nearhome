"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";

import { PhoneMark } from "@/features/call/call-screen";
import { useLockScreen } from "@/features/kid/use-lock-screen";
import { useStorySound } from "@/features/kid/use-story-sound";
import { clock } from "@/features/record/format";
import { elderText } from "@/features/story/elder-text";
import type { DayPart } from "@/lib/supabase/types";
import { Hoop } from "@/ui/art/hoop";
import { Button, ButtonLink } from "@/ui/button";
import { Problem } from "@/ui/layout";
import { PlayMark } from "@/ui/play-mark";

import { cancelCallPlan, makeCallPlan, markTeaserHeard, teaserUrl } from "./actions";
import { calendarFile, download, whatsAppLink } from "./calendar";
import { RemoveTeaser } from "./remove-teaser";
import { clocksDiffer, nextTimes, whenText } from "./times";
import { useZone } from "./use-zone";

export type CardTeaser = { id: string; url: string | null; seconds: number; sentAt: string; heard: boolean };

type Props = {
  elder: { id: string; name: string; language: string; phone?: string | null; callsOff: boolean };
  /** Nothing if there is only a plan to show. */
  teaser: CardTeaser | null;
  times: { parts: DayPart[]; zone: string };
  plan: { id: string; callAt: string } | null;
  /** The call screen for this grandparent. It offers the phone's own call where that is better. */
  callHref: string;
  /** The sample family: nothing is saved, sent or called. */
  pretend?: { say: string; onPlan?: (callAt: string | null) => void };
};

const english = { today: "Today", tomorrow: "Tomorrow" };
const tryAgain = "That wasn't saved. Check the internet, then try again.";

/**
 * At the top of a parent's page: a few seconds from their own mother or father, that stop before
 * the best part. Then a call now, or a promise of one at a time that suits the grandparent.
 */
export function TeaserCard({ elder, teaser, times, plan, callHref, pretend }: Props) {
  const zone = useZone();
  const [round, setRound] = useState(0);
  const [over, setOver] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [planned, setPlanned] = useState(plan);
  const [problem, setProblem] = useState("");
  const [note, setNote] = useState("");
  const [busy, start] = useTransition();
  const heardOnce = useRef(teaser?.heard ?? true);

  const ended = useCallback(() => {
    setOver(true);
    if (heardOnce.current || !teaser || pretend) return;
    heardOnce.current = true;
    void markTeaserHeard(teaser.id).catch(() => undefined);
  }, [teaser, pretend]);

  const choose = (at: Date) => {
    const id = crypto.randomUUID();
    const next = { id, callAt: at.toISOString() };
    setPlanned(next);
    setChoosing(false);
    setProblem("");
    if (pretend) return pretend.onPlan?.(next.callAt);
    start(async () => {
      const ok = await makeCallPlan(id, elder.id, next.callAt, teaser?.id ?? null).catch(() => false);
      if (!ok) {
        setPlanned(null);
        setProblem(tryAgain);
      }
    });
  };

  const cancel = () => {
    if (!planned) return;
    const before = planned;
    setPlanned(null);
    setProblem("");
    if (pretend) return pretend.onPlan?.(null);
    start(async () => {
      if (!(await cancelCallPlan(before.id).catch(() => false))) {
        setPlanned(before);
        setProblem(tryAgain);
      }
    });
  };

  const slots = zone ? nextTimes(times.parts, times.zone) : [];
  const local = (at: Date) => (zone ? whenText(at, { lang: "en-IN", zone, words: english }) : "");

  return (
    <section className="rounded-3xl bg-sheet p-5 md:p-7">
      <div className="flex items-center gap-4 md:gap-6">
        {teaser &&
          (teaser.url ? (
            <Player key={round} teaser={{ ...teaser, url: teaser.url }} name={elder.name} pretend={!!pretend} onEnd={ended} />
          ) : (
            <Hoop done={0.25} className="w-20 shrink-0 md:w-24" />
          ))}
        <div className="min-w-0">
          <h2 className="text-2xl leading-tight wrap-anywhere md:text-3xl">{teaser ? `${elder.name} left you something` : `Your call with ${elder.name}`}</h2>
          {teaser && (
            <p className="mt-1 text-soft">
              {zone && <>{local(new Date(teaser.sentAt))} · </>}
              {clock(teaser.seconds)}
              {teaser.heard && " · Heard"}
            </p>
          )}
          {teaser && over && (
            <Button
              look="quiet"
              className="-ml-3 min-h-11"
              onClick={() => {
                setOver(false);
                setRound(round + 1);
              }}
            >
              Hear it again
            </Button>
          )}
        </div>
      </div>
      {pretend && <p className="mt-4 rounded-2xl bg-sky px-4 py-3 text-soft">{pretend.say}</p>}

      {!elder.callsOff && (
        <>
          {teaser && <p className="mt-4 text-lg">The rest is on a call. Only {elder.name} tells it.</p>}
          <div className="mt-4 flex flex-wrap gap-3">
            {pretend ? (
              <Button onClick={() => setNote(`In a real family this opens the call screen and rings ${elder.name}. Nobody is rung here.`)} className="min-h-14 px-7 text-lg">
                <PhoneMark size="size-6" />
                Call now
              </Button>
            ) : (
              <ButtonLink href={callHref} className="min-h-14 px-7 text-lg">
                <PhoneMark size="size-6" />
                Call now
              </ButtonLink>
            )}
            {!planned && (
              <Button look="plain" aria-expanded={choosing} onClick={() => setChoosing(!choosing)} className="min-h-14 text-lg">
                Call later
              </Button>
            )}
          </div>
          {note && <p className="mt-3 text-soft">{note}</p>}

          {choosing && !planned && (
            <div className="animate-arrive mt-5">
              <p className="mb-3 text-soft">{times.parts.length ? `When ${elder.name} is usually free:` : `${elder.name} hasn't said when they are free, so here is morning, afternoon and evening:`}</p>
              <ul className="grid gap-2 sm:grid-cols-3">
                {slots.map((at) => (
                  <li key={at.toISOString()}>
                    <Button look="plain" onClick={() => choose(at)} disabled={busy} className="w-full min-h-14 px-4">
                      {local(at)}
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {planned && zone && <Planned elder={elder} times={times} plan={planned} zone={zone} pretend={!!pretend} onCancel={cancel} onNote={setNote} />}
          {problem && (
            <div className="mt-3">
              <Problem>{problem}</Problem>
            </div>
          )}
        </>
      )}

      {teaser && !pretend && (
        <div className="mt-5 flex justify-end">
          <RemoveTeaser teaserId={teaser.id} label="Remove" sure="Tap again to remove" failed="That wasn't removed. Try again." />
        </div>
      )}
    </section>
  );
}

type PlayerProps = { teaser: CardTeaser & { url: string }; name: string; pretend: boolean; onEnd: () => void };

/** One button in the hoop. The voice goes on with the screen locked, with play and pause on the lock screen. */
function Player({ teaser, name, pretend, onEnd }: PlayerProps) {
  const fresh = useCallback(() => (pretend ? Promise.resolve(teaser.url) : teaserUrl(teaser.id)), [pretend, teaser.id, teaser.url]);
  const { audio, src, events, phase, play, pause } = useStorySound(teaser.url, fresh);
  const on = phase === "playing" || phase === "starting";
  useLockScreen(phase !== "ready" && phase !== "ended", { title: `${name} left you something`, teller: name, playing: on, play, pause });
  useEffect(() => {
    if (phase === "ended") onEnd();
  }, [phase, onEnd]);

  return (
    <div className="flex shrink-0 flex-col items-center">
      <button type="button" onClick={on ? pause : play} disabled={phase === "ended"} aria-label={on ? "Pause" : `Hear ${name}`} className="group rounded-full disabled:opacity-60">
        <Hoop className="w-24 md:w-28">
          <span className="grid scale-[0.8] place-items-center rounded-full bg-night text-lamp transition-transform duration-150 ease-settle group-active:scale-[0.76]">
            <PlayMark playing={on} />
          </span>
        </Hoop>
      </button>
      {phase === "stuck" && <span className="mt-1 max-w-32 text-center text-sm text-alarm">The voice didn&apos;t come. Tap again.</span>}
      <audio ref={audio} src={src} preload="metadata" {...events} />
    </div>
  );
}

type PlannedProps = {
  elder: Props["elder"];
  times: Props["times"];
  plan: { id: string; callAt: string };
  zone: string;
  pretend: boolean;
  onCancel: () => void;
  onNote: (note: string) => void;
};

/** The promise, a file for the phone's own calendar, and a message to the grandparent. */
function Planned({ elder, times, plan, zone, pretend, onCancel, onNote }: PlannedProps) {
  const at = new Date(plan.callAt);
  const theirs = elderText(elder.language);
  const theirWhen = whenText(at, { lang: elder.language, zone: times.zone, words: theirs.text.teaser });
  const message = theirs.text.teaser.promise(theirWhen);

  const save = () => {
    const site = window.location.origin;
    download(
      `call-${elder.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "family"}.ics`,
      calendarFile({ id: plan.id, at, title: `Call ${elder.name}`, details: `${elder.name} left you something on Nearhome. The rest is on the call.`, url: `${site}/home` }),
    );
  };

  return (
    <div className="animate-arrive mt-5 rounded-2xl bg-mint p-4 md:p-5">
      <p className="text-xl font-semibold wrap-anywhere">
        You&apos;ll call {elder.name}: {whenText(at, { lang: "en-IN", zone, words: english })}
      </p>
      {clocksDiffer(zone, times.zone, at) && (
        <p className="mt-1 text-soft">
          That is {whenText(at, { lang: "en-IN", zone: times.zone, words: english })} for {elder.name}.
        </p>
      )}
      <p className="mt-1 text-soft">{elder.name}&apos;s screen shows it too.</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button look="plain" onClick={save}>
          Add to my calendar
        </Button>
        {pretend ? (
          <Button look="plain" onClick={() => onNote(`In a real family this opens WhatsApp with: “${message}” Nothing is sent here.`)}>
            Tell {elder.name} on WhatsApp
          </Button>
        ) : (
          <a href={whatsAppLink(message, elder.phone)} target="_blank" rel="noreferrer" className="inline-flex min-h-13 items-center justify-center rounded-full border-2 border-ink px-6 font-semibold text-ink no-underline hover:bg-ink/5">
            Tell {elder.name} on WhatsApp
          </a>
        )}
        <Button look="quiet" onClick={onCancel}>
          I can&apos;t make it
        </Button>
      </div>
    </div>
  );
}
