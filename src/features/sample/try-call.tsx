"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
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
import { NaniPicture } from "@/ui/art/scenes";
import { Button } from "@/ui/button";
import { Qr } from "@/ui/qr";

import { child as meeraName, sampleQuestions, sampleStory, storyId, teller as naniName } from "./sample";
import { findMoreStory } from "./stories";

/** Whose call it is. Both phones know it from the address, so both show the same two names. */
type Family = { teller: string; child: string; story: { id: string; title: string }; drawAt: string; asks: string; search: string };

const crowFamily: Family = {
  teller: naniName,
  child: meeraName,
  story: { id: storyId, title: sampleStory.title },
  drawAt: "/demo/draw",
  asks: sampleQuestions[1].english,
  search: "",
};

/** `?story=` names another sample story, and `?mine` the visitor's own, which only its own browser knows. */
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
  return asked.has("mine") ? { ...crowFamily, drawAt: "/demo/mine/draw", asks: "" } : crowFamily;
}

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
function noticing(open: OpenLine, side: Side, seen: () => void): OpenLine {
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
      invitation: `Open this and you are ${teller}, a grandmother in a sample story. Then I call you: ${address}`,
      endings: [family.story],
      drawAt: family.drawAt,
    }),
    [room, side, address, family, teller, child],
  );
  const line = useRoom({ elderId: room, side, me: call.me, openLine: open, servers: visitorServers });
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
      {side === "family" ? <Caller family={family} address={address} invitation={call.invitation ?? ""} here={here} onCall={line.room.call} /> : <Answerer family={family} />}
    </>
  );
}

function Caller({ family: { teller, child, drawAt }, address, invitation, here, onCall }: { family: Family; address: string; invitation: string; here: boolean; onCall: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = () => void navigator.clipboard.writeText(address).then(() => setCopied(true), () => undefined);
  return (
    <div className="grid flex-1 content-start items-center gap-x-12 gap-y-6 md:grid-cols-2 md:pt-6">
      <div>
        <h1 className="text-[2.3rem] leading-[1.05] md:text-5xl lg:text-6xl short:text-4xl">Call {teller} for real</h1>
        <p className="mt-3 max-w-[44ch] text-lg text-soft">
          You need a second phone or computer. This one is {child}&apos;s, and the other one is {teller}&apos;s. Give it to somebody in another room, then call.
        </p>
        <div className="mt-6 flex flex-col items-start gap-3">
          <Button onClick={onCall} look={here ? "main" : "plain"} className="min-h-16 w-full px-8 text-xl sm:w-auto">
            Call {teller}
          </Button>
          <p role="status" className="font-semibold">
            {here ? `${teller}'s phone is ready.` : `Waiting for ${teller}'s phone. Open the code on it first.`}
          </p>
        </div>
        <p className="mt-5 max-w-[52ch] text-sm text-soft">
          Your voices go from one phone straight to the other. Nobody else listens, and nothing is recorded. To connect, the two phones learn each other&apos;s internet address, so call only somebody you know.
        </p>
      </div>
      <Panel title={`${teller}'s phone`} text="Scan this with its camera, or send the link.">
        <Qr text={address} label={`Code that opens ${teller}'s side of the call`} className="mx-auto w-[min(100%,17rem)] short:w-48" />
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
      </Panel>
      {/* Nobody may be stuck here for want of a second phone. */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 md:col-span-2">
        <p>
          No second phone?{" "}
          <Link href={drawAt} className="inline-flex min-h-12 items-center font-semibold text-leaf underline underline-offset-4 hover:text-ink">
            Go on with the story
          </Link>
        </p>
        <Link href="/" className="inline-flex min-h-12 items-center font-semibold text-leaf underline underline-offset-4 hover:text-ink">
          Back to the sample family
        </Link>
      </div>
    </div>
  );
}

function Answerer({ family: { teller, child, asks } }: { family: Family }) {
  // Browsers let a page make a sound only after a tap, so without one the phone can't ring.
  const [ready, setReady] = useState(false);
  return (
    <div className="grid flex-1 content-start items-center gap-x-12 gap-y-6 md:grid-cols-2 md:pt-6">
      <Hoop className="mx-auto w-[min(60vw,30dvh)] md:order-2 md:w-[min(24rem,46dvh)] short:w-[min(16rem,60dvh)]"><NaniPicture /></Hoop>
      <div>
        <h1 className="text-[2.3rem] leading-[1.05] md:text-5xl lg:text-6xl short:text-4xl">You are {teller} now</h1>
        <p className="mt-3 max-w-[44ch] text-lg text-soft">
          {child} heard your story, but not the ending. Tell it on the phone, in your own words.{asks && ` No story in mind? ${asks}`}
        </p>
        <div className="mt-6 flex flex-col items-start gap-3">
          {!ready && (
            <Button onClick={() => setReady(true)} className="min-h-16 w-full px-8 text-xl sm:w-auto">
              Let it ring
            </Button>
          )}
          <p role="status" className="font-semibold">
            {ready ? `Keep this page open. ${child} is about to call.` : "Tap this, so that the phone may make a sound."}
          </p>
        </div>
      </div>
    </div>
  );
}

function Panel({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-3xl bg-sheet p-5 text-center sm:p-7">
      <div>
        <h2 className="text-2xl">{title}</h2>
        <p className="mt-1 text-soft">{text}</p>
      </div>
      {children}
    </section>
  );
}
