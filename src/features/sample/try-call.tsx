"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode, type Ref } from "react";
import { z } from "zod";

import type { CallProps } from "@/features/call/call-props";
import { CallScreen } from "@/features/call/call-screen";
import { Incoming } from "@/features/call/incoming";
import { tryLine, type OpenLine } from "@/features/call/line";
import type { Side } from "@/features/call/message";
import { inCall } from "@/features/call/steps";
import { fetchServers } from "@/features/call/relay-list";
import { useRoom } from "@/features/call/use-room";
import { Hoop } from "@/ui/art/hoop";
import { Place } from "@/ui/art/places";
import { NaniPicture } from "@/ui/art/scenes";
import { Button } from "@/ui/button";
import { Qr } from "@/ui/qr";

import { child as meeraName, sampleQuestions, sampleStory, storyId, teller as naniName } from "./sample";
import { findMoreStory } from "./stories";

/** Whose call it is. Both phones know it from the address, so both show the same two names. */
type Family = {
  teller: string;
  child: string;
  /** True when nobody's name is known here, so `teller` and `child` only say who does what. */
  unnamed?: boolean;
  story: { id: string; title: string };
  drawAt: string;
  asks: string;
  search: string;
};

const crowFamily: Family = {
  teller: naniName,
  child: meeraName,
  story: { id: storyId, title: sampleStory.title },
  drawAt: "/demo/draw",
  asks: sampleQuestions[1].english,
  search: "",
};

/**
 * `?story=` names another sample story, and `?mine` the visitor's own. Only the browser that keeps
 * that story knows who told it, and the name goes nowhere else. So both phones do without names.
 */
export function familyOf(search: string): Family {
  const asked = new URLSearchParams(search);
  const more = findMoreStory(asked.get("story") ?? "");
  if (more) {
    return {
      teller: more.teller,
      child: more.child,
      story: { id: more.id, title: more.english },
      drawAt: more.steps[3].href,
      asks: more.questions[1]?.english ?? "",
      search: `?story=${more.id}`,
    };
  }
  if (!asked.has("mine")) return crowFamily;
  return { teller: "the storyteller", child: "the child", unnamed: true, story: { id: "mine", title: "Your own story" }, drawAt: "/demo/mine/draw", asks: "", search: "?mine" };
}

const atStart = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/** For a third phone on the same line. It goes away by itself once the line is free. */
const twoAlready = "Two phones are already on this call, and only two can talk. To make a call of your own, open Nearhome's front page and tell a story.";

/** What the first phone sends to the second one. */
const invite = ({ teller, unnamed }: Family, address: string) =>
  unnamed
    ? `Open this on your phone. Then I call you, or you call me, and you tell me how your story ends: ${address}`
    : `Open this and you are ${teller}, a grandmother in a sample story. Then I call you, or you call me: ${address}`;

/** What the second phone sends back while it rings. Only the browser that made the code can be the child's side, so an address would open the wrong one. */
const comeBack = "I'm calling you on Nearhome. Go back to the page with the code, and tap Answer.";

/** Made-up members, the same on every phone. */
const meera = "00000000-0000-4000-8000-00000000c11d";
const nani = "00000000-0000-4000-8000-0000000e1de5";

const roomKey = "nearhome-try-call";
const never = () => () => undefined;
const visitorServers = () => fetchServers(true);

/** The first phone makes a random room and keeps it, so that a reload doesn't lose the second phone. */
let made = "";
function ownRoom() {
  if (made) return made;
  try {
    made = z.uuid().safeParse(sessionStorage.getItem(roomKey)).data ?? "";
    if (!made) sessionStorage.setItem(roomKey, (made = crypto.randomUUID()));
  } catch {
    made ||= crypto.randomUUID();
  }
  return made;
}
/** The room stands after the #, so it never reaches a server or a log. */
const askedRoom = () => z.uuid().safeParse(window.location.hash.slice(1)).data ?? "";
const onHash = (changed: () => void) => {
  window.addEventListener("hashchange", changed);
  return () => window.removeEventListener("hashchange", changed);
};

/** A real call between two phones of a visitor, without an account. The first one is the child, the second the grandmother. */
export function TryCall() {
  const asked = useSyncExternalStore(onHash, askedRoom, () => null);
  const own = useSyncExternalStore(never, ownRoom, () => null);
  const search = useSyncExternalStore(never, () => window.location.search, () => "");
  if (asked === null || own === null) return <div className="flex-1" />;
  return asked ? <Phone key={asked} room={asked} side="elder" search={search} /> : <Phone key={own} room={own} side="family" search={search} />;
}

/** Says so when the other phone shows up, and answers its hello, so that both know in either order. */
export function noticing(open: OpenLine, side: Side, seen: () => void): OpenLine {
  return (id, on) => {
    const line = open(id, {
      up: on.up,
      message: (message) => {
        if (!("side" in message) || message.side !== side) seen();
        if (side === "elder" && message.kind === "hello" && message.side === "family") line.say({ from: crypto.randomUUID(), kind: "hello", side });
        on.message(message);
      },
    });
    return line;
  };
}

export function Phone({ room, side, openLine = tryLine, search = "" }: { room: string; side: Side; openLine?: OpenLine; search?: string }) {
  const family = useMemo(() => familyOf(search), [search]);
  const { teller, child } = family;
  const [here, setHere] = useState(false);
  const [open] = useState(() => noticing(openLine, side, () => setHere(true)));
  const address = `${window.location.origin}/demo/ring${family.search}#${room}`;
  const call = useMemo<CallProps>(
    () => ({
      elderId: room,
      side,
      me: side === "family" ? meera : nani,
      language: "en-IN",
      name: side === "family" ? teller : child,
      names: { [meera]: child, [nani]: teller },
      invitation: side === "elder" ? comeBack : invite(family, address),
      endings: [family.story],
      drawAt: family.drawAt,
    }),
    [room, side, address, family, teller, child],
  );
  // A visitor has one phone on each side. So "not now" on the child's phone ends the ringing, as it does on the other.
  const line = useRoom({ elderId: room, side, me: call.me, openLine: open, servers: visitorServers, only: side === "family" });
  if (!line) return null;

  if (inCall(line.view) || line.view.stage === "over") {
    return (
      <CallScreen
        {...line}
        call={call}
        back={
          <button type="button" onClick={line.room.close} className="min-h-13 px-4 text-lg font-semibold text-day underline underline-offset-4">
            Back
          </button>
        }
      />
    );
  }
  return (
    <>
      <Incoming {...line} call={call} />
      {side === "family" ? (
        <Caller family={family} address={address} invitation={invite(family, address)} here={here} taken={line.view.busyAt !== null} rings={line.view.incoming !== null} onCall={line.room.call} />
      ) : (
        <Answerer family={family} taken={line.view.busyAt !== null} rings={line.view.incoming !== null} onCall={line.room.call} />
      )}
    </>
  );
}

const heading = "text-[2.1rem] leading-[1.05] md:text-5xl lg:text-6xl short:text-3xl";
const link = "inline-flex min-h-12 items-center font-semibold text-leaf underline underline-offset-4 hover:text-ink";

type CallerProps = {
  family: Family;
  address: string;
  invitation: string;
  /** The other phone said hello. It can also be there without, when that hello got lost. So nothing here is ever locked. */
  here: boolean;
  taken: boolean;
  /** The other phone calls right now. */
  rings?: boolean;
  onCall: () => void;
};

export function Caller({ family: { teller, child, unnamed, drawAt }, address, invitation, here, taken, rings = false, onCall }: CallerProps) {
  const [copied, setCopied] = useState(false);
  const [again, setAgain] = useState(false);
  const first = useRef<HTMLDivElement>(null);
  const second = useRef<HTMLLIElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const copy = () => void navigator.clipboard.writeText(address).then(() => setCopied(true), () => undefined);

  // On a phone the code makes room for the call. Whoever was at one of its buttons goes on at the next step.
  useEffect(() => {
    if (!here) return;
    const at = document.activeElement;
    if (at instanceof HTMLElement && at.offsetParent === null && first.current?.contains(at)) title.current?.focus({ preventScroll: true });
    second.current?.scrollIntoView({ block: "nearest" });
  }, [here]);

  return (
    <div className="flex flex-1 flex-col gap-5 md:gap-7 md:pt-4 short:gap-3 short:pt-0">
      <div>
        <h1 className={heading}>{unnamed ? "Call for the ending" : `Call ${teller} for real`}</h1>
        <p className="mt-2 max-w-[56ch] text-lg leading-snug text-soft md:mt-3 md:leading-normal">
          You need a second phone or computer. This one is {child}&apos;s, and the other one is {teller}&apos;s. Give it to somebody in another room.
        </p>
      </div>

      <ol className="grid items-start gap-4 md:grid-cols-2 md:gap-6">
        <Step number={1} strong={!here} done={here} title={`Open ${teller}'s side on the other phone`}>
          {here && (
            <button type="button" aria-expanded={again} onClick={() => setAgain(!again)} className={`${link} self-start md:hidden`}>
              {again ? "Hide the code" : "Show the code again"}
            </button>
          )}
          <div ref={first} className={`flex flex-col gap-4 ${here && !again ? "max-md:hidden" : ""}`}>
            <p className="text-soft">Scan this with its camera, or send the link.</p>
            <Qr text={address} label={`Code that opens ${teller}'s side of the call`} className="mx-auto w-[min(100%,13rem)] md:w-[min(100%,17rem)] short:w-40" />
            <div className="flex flex-wrap items-center justify-center gap-2">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(invitation)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-13 items-center rounded-full bg-leaf px-6 font-semibold text-sheet no-underline transition-transform active:scale-[0.97]"
              >
                Send on WhatsApp
              </a>
              <Button look="quiet" onClick={copy}>
                {copied ? "Copied" : "Copy link"}
              </Button>
            </div>
          </div>
        </Step>

        <Step number={2} strong={here} title="Call" itemRef={second} titleRef={title}>
          <p role="status" className={here || taken || rings ? "text-lg font-semibold" : "text-soft"}>
            {taken ? twoAlready : rings ? `${atStart(teller)} is calling. Tap “Answer”.` : here ? `${atStart(teller)}'s phone is ready.` : `This waits for ${teller}'s phone. Open the code on it first.`}
          </p>
          <Button onClick={onCall} look={here && !rings ? "main" : "plain"} className="min-h-16 w-full px-8 text-xl">
            Call {teller}
          </Button>
          <p className="text-soft">Or wait until {teller} calls you.</p>
        </Step>
      </ol>

      <p className="max-w-[72ch] text-sm text-soft">
        Your voices go encrypted between the two phones, if needed through a relay that can&apos;t hear them. Nobody else listens, and nothing is recorded. To connect, the two phones learn each other&apos;s internet address, so call only somebody you know.
      </p>
      {/* Nobody may be stuck here for want of a second phone. */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
        <p>
          No second phone?{" "}
          <Link href={drawAt} className={link}>
            Go on with the story
          </Link>
        </p>
        <Link href="/" className={link}>
          Back to the sample family
        </Link>
      </div>
    </div>
  );
}

type AnswererProps = { family: Family; taken: boolean; rings?: boolean; onCall: () => void };

/** The second phone. It can call, and it can wait. */
export function Answerer({ family: { teller, child, unnamed, asks }, taken, rings = false, onCall }: AnswererProps) {
  // Browsers let a page make a sound only after a tap, so without one the phone can't ring.
  const [ready, setReady] = useState(false);
  return (
    <div className="grid flex-1 content-start items-center gap-x-12 gap-y-5 md:grid-cols-2 md:pt-6">
      <Hoop className="mx-auto w-[min(50vw,24dvh)] md:order-2 md:w-[min(24rem,46dvh)] short:w-[min(16rem,60dvh)]">{unnamed ? <Place name="roofs" /> : <NaniPicture />}</Hoop>
      <div>
        <h1 className={heading}>You are {teller} now</h1>
        <p className="mt-3 max-w-[44ch] text-lg leading-snug text-soft md:leading-normal">
          {atStart(child)} heard your story, but not the ending. Tell it on the phone, in your own words.{asks && ` No story in mind? ${asks}`}
        </p>
        <div className="mt-5 flex flex-col items-start gap-3">
          <Button onClick={onCall} look={rings ? "plain" : "main"} className="min-h-16 w-full px-8 text-xl sm:w-auto">
            Call {child}
          </Button>
          {/* It stays in its place after the tap, so that nobody loses the spot they were at. */}
          <Button look="plain" aria-pressed={ready} onClick={() => setReady(true)} className="px-6 aria-pressed:text-leaf">
            {ready && <span aria-hidden="true">✓</span>}
            Wait for {child}&apos;s call
          </Button>
          <p role="status" className={ready || taken || rings ? "font-semibold" : "text-soft"}>
            {taken ? twoAlready : rings ? `${atStart(child)} is calling. Tap “Answer”.` : ready ? `Keep this page open. It rings when ${child} calls.` : "If you wait, tap this first. Then the phone may make a sound."}
          </p>
        </div>
      </div>
    </div>
  );
}

type StepProps = {
  number: number;
  /** The step to do now. The other one is quieter. */
  strong: boolean;
  done?: boolean;
  title: string;
  children: ReactNode;
  itemRef?: Ref<HTMLLIElement>;
  titleRef?: Ref<HTMLHeadingElement>;
};

function Step({ number, strong, done = false, title, children, itemRef, titleRef }: StepProps) {
  return (
    <li ref={itemRef} aria-current={strong ? "step" : undefined} className={`flex scroll-my-4 flex-col gap-3 rounded-3xl border-2 p-4 sm:p-6 short:p-4 ${strong ? "border-leaf bg-sheet" : "border-line"}`}>
      <div className="flex items-center gap-3">
        <span className={`grid size-9 shrink-0 place-items-center rounded-full border-2 font-semibold ${strong ? "border-leaf bg-leaf text-sheet" : "border-current"}`}>
          {done ? (
            <>
              <span aria-hidden="true">✓</span>
              <span className="sr-only">Done</span>
            </>
          ) : (
            number
          )}
        </span>
        <h2 ref={titleRef} tabIndex={titleRef ? -1 : undefined} className="min-w-0 text-xl wrap-anywhere md:text-2xl">
          {title}
        </h2>
      </div>
      {children}
    </li>
  );
}
