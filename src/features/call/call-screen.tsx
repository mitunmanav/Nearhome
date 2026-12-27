"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";

import { drawAddress } from "@/features/draw/address";

import { clock } from "@/features/record/format";
import { elderText } from "@/features/story/elder-text";
import { Hoop } from "@/ui/art/hoop";
import { ButtonLink } from "@/ui/button";

import type { Ending } from "@/features/draw/endings";

import type { CallProps } from "./call-props";
import { showPhone } from "./phone-number";
import { familyText, type CallText } from "./family-text";
import type { Room, View } from "./room";
import { inCall, noAnswerMs, type End } from "./steps";

/** The words for the person on this phone, and the language they are in. */
export function callWords({ side, language }: Pick<CallProps, "side" | "language">): { text: CallText; lang: string } {
  if (side === "family") return { text: familyText, lang: "en" };
  const { text, lang } = elderText(language);
  return { text: text.call, lang };
}

const never = () => () => undefined;
/** A line that is open takes a moment. Say nothing before that. */
const lineSlowMs = 6_000;

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);
  return now;
}

type Props = { room: Room; view: View; call: CallProps; back: ReactNode };

const pill =
  "inline-flex min-h-16 items-center justify-center rounded-full border-2 border-lamp px-7 py-2 text-xl font-semibold text-day no-underline low:min-h-13 low:text-lg low:leading-snug short:min-h-13 short:px-5 short:text-base short:leading-snug transition-transform active:scale-[0.97]";

/** As large as the screen allows, and small enough that the buttons stay in sight. */
const hoop = "w-[min(60vw,26dvh)] low:w-[18dvh] md:w-[min(24rem,38dvh)] landscape:w-[min(30rem,38vw,66dvh)]";

/**
 * The whole call on one dark screen, for both sides. It fills the phone until the call is closed.
 * Upright, everything stands on one line. On its side or on a laptop the hoop stands on the left.
 */
export function CallScreen({ room, view, call, back }: Props) {
  const { text, lang } = callWords(call);
  const now = useNow();
  const site = useSyncExternalStore(never, () => window.location.origin, () => "");

  const other = (id: string | null | undefined) => (id && call.names[id]) || call.name;
  const who = other(view.who);
  // The other person reads this message, so it is in their language. It holds the plain address only.
  const nudge = elderText(call.side === "family" ? call.language : "en-IN").text.callNudge;
  const whatsapp = (
    <a
      href={`https://wa.me/?text=${encodeURIComponent(call.invitation ?? `${nudge} ${site}/call`)}`}
      target="_blank"
      rel="noreferrer"
      className={pill}
    >
      {text.tell(who)}
    </a>
  );
  // The phone's own call screen takes over. This page can't know what happens there.
  const [dialled, setDialled] = useState(false);
  const phone = call.side === "family" ? call.phone : undefined;
  const toDial = phone && {
    href: `tel:${phone}`,
    onClick: () => {
      if (inCall(view)) room.hangUp();
      setDialled(true);
    },
  };
  const dial = toDial && (
    <a {...toDial} className={pill}>
      {text.dialInstead}
    </a>
  );
  const passed = view.talkingSince === null ? 0 : (now - view.talkingSince) / 1000;
  const waited = now - view.since;

  let title = "";
  let more: ReactNode = null;
  let middle: ReactNode = <Hoop dark lamp={view.stage === "talking"} className={`${hoop} ${inCall(view) && view.stage !== "talking" ? "animate-breathe" : ""}`} />;
  let buttons: ReactNode = null;

  const begin = view.incoming ? (
    <Round label={text.join} onClick={room.answer} />
  ) : toDial && call.noApp ? (
    <Round label={text.dial?.(call.name) ?? ""} {...toDial} />
  ) : (
    <Round label={text.call(call.name)} onClick={room.call} />
  );
  const hangUp = (
    <button type="button" onClick={room.hangUp} className="flex flex-col items-center gap-3 max-md:flex-row short:flex-row">
      <span className="grid size-24 shrink-0 place-items-center rounded-full bg-alarm low:size-18 short:size-16 text-sheet transition-transform active:scale-95">
        <PhoneMark down />
      </span>
      <span className="text-xl font-semibold short:text-lg">{text.hangUp}</span>
    </button>
  );

  switch (view.stage) {
    case "idle":
      title = view.incoming ? text.waits(other(view.incoming.who)) : text.call(call.name);
      more = (
        <>
          {view.blocked ? <p role="alert">{text.noMic}</p> : <p>{dial && call.noApp ? text.dialHow : text.how}</p>}
          {view.busyAt !== null && !view.incoming && <p>{text.busy(call.name)}</p>}
        </>
      );
      middle = begin;
      buttons = (
        <>
          {!call.noApp && !view.incoming && dial}
          {back}
        </>
      );
      break;

    case "asking":
      title = text.asking;
      buttons = hangUp;
      break;

    case "ringing":
      title = text.ringing(who);
      more = (
        <p>
          {!view.lineUp && waited > lineSlowMs
            ? text.noLine
            : view.tellingAt !== null && text.telling
              ? text.telling(who)
              : waited > noAnswerMs
                ? ((dial && text.noAnswerDial) || text.noAnswer)(who)
                : text.ringingMore(who)}
        </p>
      );
      buttons = (
        <>
          {whatsapp}
          {waited > noAnswerMs && dial}
          {hangUp}
        </>
      );
      break;

    case "answering":
    case "connecting":
      title = who;
      more = <p>{text.connecting}</p>;
      buttons = hangUp;
      break;

    case "talking":
    case "again":
      title = who;
      more = <p>{view.stage === "again" ? text.again : view.muted ? text.muted : ""}</p>;
      middle = (
        <div className="grid place-items-center *:col-start-1 *:row-start-1">
          {middle}
          <p role="timer" className="z-10 font-heading text-4xl font-bold tabular-nums md:text-6xl">
            {clock(passed)}
          </p>
        </div>
      );
      buttons = (
        <>
          {view.stuck && (
            <button type="button" onClick={room.hearIt} className="btn-grape min-h-18 w-full rounded-full px-6 text-2xl font-semibold active:scale-[0.97]">
              {text.hear}
            </button>
          )}
          <button
            type="button"
            aria-pressed={view.muted}
            onClick={() => room.mute(!view.muted)}
            className={`inline-flex min-h-16 items-center justify-center rounded-full border-2 px-7 py-2 text-xl font-semibold transition-transform active:scale-[0.97] ${view.muted ? "border-day bg-day text-[#300c43]" : "border-day/50"}`}
          >
            {view.muted ? text.unmute : text.mute}
          </button>
          {hangUp}
        </>
      );
      break;

    case "over":
      if (view.incoming) {
        title = text.waits(other(view.incoming.who));
        middle = begin;
        buttons = back;
      } else if (view.end === "done") {
        title = text.over(who);
        more = <p>{text.overMore}</p>;
        buttons = (
          <>
            {call.side === "family" && <DrawEnding endings={call.endings ?? []} at={call.drawAt} text={text} />}
            {back}
          </>
        );
      } else {
        const why: Record<Exclude<End, "done">, string> = {
          busy: text.busy(who),
          later: text.later?.(who) ?? text.tired(who),
          gone: text.gone(who),
          lost: text.lost,
          tired: text.tired(who),
        };
        title = why[view.end ?? "gone"];
        middle = begin;
        buttons = (
          <>
            {!call.noApp && dial}
            {back}
          </>
        );
      }
      break;
  }

  if (dialled && phone && !inCall(view) && !view.incoming) {
    title = text.dialled?.(call.name) ?? "";
    more = (
      <>
        <p>{text.dialledMore}</p>
        <p>{text.dialByHand?.(showPhone(phone))}</p>
      </>
    );
    middle = <Hoop dark lamp className={`${hoop} low:hidden`} />;
    buttons = (
      <>
        <DrawEnding endings={call.endings ?? []} at={call.drawAt} text={text} />
        {dial}
        {back}
      </>
    );
  }

  return (
    <div
      lang={lang}
      className="animate-arrive fixed inset-0 z-30 flex flex-col items-center justify-between gap-6 low:gap-3 overflow-y-auto bg-night md:portrait:justify-center-safe md:portrait:gap-14 landscape:grid landscape:grid-cols-2 landscape:content-center-safe landscape:gap-x-16 landscape:gap-y-6 landscape:text-left short:gap-x-8 short:gap-y-3 px-6 pt-[max(2.5rem,env(safe-area-inset-top))] low:pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center text-day"
    >
      <div role="status" className="w-full max-w-md md:max-w-xl landscape:col-start-2 landscape:self-end">
        {/* On a visitor's own call "the storyteller" can stand first in a sentence. */}
        <h1 className={`wrap-anywhere first-letter:uppercase short:text-2xl ${title.length > 40 ? "text-3xl low:text-2xl md:text-4xl" : "text-[2.4rem] low:text-[1.75rem] md:text-6xl"}`}>{title}</h1>
        <div className="mt-3 flex min-h-8 flex-col gap-3 *:first-letter:uppercase text-xl text-day/85 low:mt-2 low:text-lg low:leading-snug short:mt-1 short:text-base short:leading-snug">{more}</div>
      </div>
      <div className="grid place-items-center landscape:col-start-1 landscape:row-span-2 landscape:row-start-1 landscape:justify-self-end">{middle}</div>
      <div className="flex w-full max-w-md flex-col items-center gap-5 landscape:col-start-2 landscape:items-start landscape:self-start short:gap-3">{buttons}</div>
    </div>
  );
}

/** One button if the story is known. Otherwise the newest stories, because only the child knows which one it was. */
function DrawEnding({ endings, at, text }: { endings: Ending[]; at?: string; text: CallText }) {
  if (endings.length === 1) {
    return (
      <ButtonLink href={at ?? drawAddress(endings[0].id)} className="min-h-18 w-full text-2xl">
        {text.draw}
      </ButtonLink>
    );
  }
  return (
    endings.length > 1 && (
      <>
        <p className="text-xl">{text.drawWhich}</p>
        {endings.map(({ id, title }) => (
          <ButtonLink key={id} href={drawAddress(id)} className="min-h-16 w-full py-2 text-xl">
            <span className="line-clamp-2 wrap-anywhere">{title}</span>
          </ButtonLink>
        ))}
      </>
    )
  );
}

/** With an address it opens the phone's own call screen. */
function Round({ label, onClick, href }: { label: string; onClick: () => void; href?: string }) {
  const look = "group flex max-w-[30rem] flex-col items-center gap-4 text-day no-underline short:gap-2";
  const inside = (
    <>
      <Hoop dark className={`${hoop} low:w-[26dvh]! short:w-[min(30vw,54dvh)]`}>
        <span className="grid scale-[0.86] place-items-center rounded-full bg-lamp text-[#300c43] transition-transform duration-150 ease-settle group-active:scale-[0.82]">
          <PhoneMark size="size-[42%]" />
        </span>
      </Hoop>
      <span className="text-center text-2xl font-semibold low:text-xl wrap-anywhere md:text-3xl short:text-lg">{label}</span>
    </>
  );
  return href ? (
    <a href={href} onClick={onClick} className={look}>
      {inside}
    </a>
  ) : (
    <button type="button" onClick={onClick} className={look}>
      {inside}
    </button>
  );
}

export function PhoneMark({ size = "size-10", down = false }: { size?: string; down?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={`${size} shrink-0 ${down ? "rotate-[135deg]" : ""}`} fill="currentColor" aria-hidden="true">
      <path d="M6.6 3.2 9 3.6c.5.1.9.5 1 1l.6 3c.1.5-.1 1-.5 1.3L8.5 10.2a13 13 0 0 0 5.3 5.3l1.3-1.6c.3-.4.8-.6 1.3-.5l3 .6c.5.1.9.5 1 1l.4 2.4c.1.7-.3 1.3-1 1.5-.8.2-1.6.3-2.4.3C10 19.2 4.8 14 4.8 6.6c0-.8.1-1.6.3-2.4.2-.7.8-1.1 1.5-1z" />
    </svg>
  );
}
