"use client";

import { Button } from "@/ui/button";

import type { CallProps } from "./call-props";
import { callWords, CallScreen } from "./call-screen";
import type { Room, View } from "./room";
import { inCall } from "./steps";
import { useRoom } from "./use-room";

/**
 * A call on a page that is about something else. A card says who is calling. The call itself
 * covers the page without leaving it, so a story that wasn't sent yet stays where it is.
 */
export function Incoming({ room, view, call }: { room: Room; view: View; call: CallProps }) {
  const { text, lang } = callWords(call);
  if (inCall(view) || view.stage === "over") {
    return (
      <CallScreen
        room={room}
        view={view}
        call={call}
        back={
          <button type="button" onClick={room.close} className="min-h-13 px-4 text-lg font-semibold text-day underline underline-offset-4">
            {text.back}
          </button>
        }
      />
    );
  }

  const { incoming } = view;
  if (view.recording || (!incoming && !view.blocked)) return null;
  return (
    <section lang={lang} role="alert" className="animate-arrive sticky top-3 z-20 mx-auto mb-8 flex w-full max-w-2xl flex-col gap-4 rounded-3xl bg-night p-5 text-day shadow-xl shadow-ink/20">
      {incoming && <h2 className="text-3xl first-letter:uppercase">{text.calling(call.names[incoming.who] ?? call.name)}</h2>}
      {view.blocked && <p className="text-lg">{text.noMic}</p>}
      {incoming ? (
        <>
          <Button onClick={room.answer} className="min-h-18 text-2xl">
            {text.answer}
          </Button>
          <button type="button" onClick={room.decline} className="min-h-13 text-lg font-semibold underline underline-offset-4">
            {text.notNow}
          </button>
        </>
      ) : (
        <button type="button" onClick={room.close} className="min-h-13 text-lg font-semibold underline underline-offset-4">
          {text.back}
        </button>
      )}
    </section>
  );
}

/** Listens for a call from one grandparent while the page is open. */
export function CallWatch({ call }: { call: CallProps }) {
  const line = useRoom(call);
  return line && <Incoming {...line} call={call} />;
}
