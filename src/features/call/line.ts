import { browserClient } from "@/lib/supabase/client";

import { lineName, readMessage, type Message } from "./message";

/** Carries messages between the phones of one family. Never sound. Tests bring their own. */
export type Line = { say: (message: Message) => void; close: () => void };
export type OpenLine = (elderId: string, on: { message: (message: Message) => void; up: (up: boolean) => void }) => Line;

const openAgainMs = 30_000;
/** Closing takes a moment. A new line with the same name has to wait for it, or it is closed too. */
const closing = new Map<string, Promise<unknown>>();

/** The line of one family's grandparent. */
export const supabaseLine: OpenLine = (elderId, on) => privateLine(lineName(elderId), on);

/** For two visitors without an account. Who knows the random id is in, as with a private link. */
export const tryLine: OpenLine = (id, on) => privateLine(`try:${id}`, on);

/** A private Supabase Realtime channel. The database decides who may join. */
const privateLine: OpenLine = (name, on) => {
  const db = browserClient();
  let over = false;
  let channel: ReturnType<typeof db.channel> | null = null;
  let retry: ReturnType<typeof setTimeout> | undefined;

  const drop = () => {
    const old = channel;
    channel = null;
    if (old) closing.set(name, db.removeChannel(old).catch(() => undefined));
  };

  const open = async () => {
    clearTimeout(retry);
    await closing.get(name);
    // Without a wait here the phone can join before its sign-in is ready, and is refused.
    await db.realtime.setAuth().catch(() => undefined);
    if (over || channel) return;
    const mine = db.channel(name, { config: { private: true, broadcast: { self: false } } });
    channel = mine;
    mine.on("broadcast", { event: "call" }, ({ payload }) => {
      const message = readMessage(payload);
      if (message) on.message(message);
    });
    mine.subscribe((status, error) => {
      if (over || channel !== mine) return;
      on.up(status === "SUBSCRIBED");
      // Realtime comes back by itself after a network gap, but not after a no or an old sign-in.
      if (status === "CLOSED" || /unauthorized|token/i.test(error?.message ?? "")) {
        drop();
        retry = setTimeout(open, openAgainMs);
      }
    });
  };

  const seen = () => {
    if (document.visibilityState === "visible" && !channel) void open();
  };
  document.addEventListener("visibilitychange", seen);
  void open();

  return {
    say: (message) => void channel?.send({ type: "broadcast", event: "call", payload: message }).catch(() => undefined),
    close() {
      over = true;
      clearTimeout(retry);
      document.removeEventListener("visibilitychange", seen);
      drop();
    },
  };
};
