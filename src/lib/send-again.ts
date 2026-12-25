"use client";

import { useEffect, useRef, useState } from "react";

type Page = Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">;
type Phone = Pick<Window, "addEventListener" | "removeEventListener"> & { navigator: { onLine: boolean } };

/**
 * Calls `go` now, when the internet comes back, and when the page is shown again. Never on a timer,
 * so a send that keeps failing can't run in circles.
 */
export function whenBack(go: () => void, page: Page = document, phone: Phone = window) {
  const ifReady = () => {
    if (page.visibilityState === "visible" && phone.navigator.onLine) go();
  };
  phone.addEventListener("online", ifReady);
  page.addEventListener("visibilitychange", ifReady);
  ifReady();
  return () => {
    phone.removeEventListener("online", ifReady);
    page.removeEventListener("visibilitychange", ifReady);
  };
}

const running = new Set<string>();

/**
 * Runs `work` unless the same thing is being sent already, here or in another tab of this browser.
 * Says whether it ran.
 */
export async function oneAtATime(name: string, work: () => Promise<void>, locks = globalThis.navigator?.locks): Promise<boolean> {
  if (running.has(name)) return false;
  running.add(name);
  try {
    if (!locks) {
      await work();
      return true;
    }
    return await locks.request(`nearhome ${name}`, { ifAvailable: true }, async (lock) => {
      if (lock) await work();
      return lock !== null;
    });
  } finally {
    running.delete(name);
  }
}

/**
 * Sends by itself what a person already tapped to send. `waiting` names it, and is null if there
 * is nothing, or nothing that was tapped. On `hold`, during a recording or a call, nothing goes out.
 */
export function useSendAgain(waiting: string | null, hold: boolean, send: () => void) {
  const latest = useRef(send);
  useEffect(() => {
    latest.current = send;
  });
  useEffect(() => {
    if (waiting && !hold) return whenBack(() => latest.current());
  }, [waiting, hold]);
}

export type Going = "nothing" | "going" | "failed" | "sent";

/**
 * The same for a page that is about something else, such as the story room for a drawing that was
 * tapped to save yesterday. `find` looks for all that waits. `send` says whether an item is through.
 */
export function useOutbox<Item>(name: string, hold: boolean, find: () => Promise<Item[]>, send: (item: Item) => Promise<boolean>): Going {
  const [state, setState] = useState<Going>("nothing");
  useSendAgain(name, hold, () => {
    void oneAtATime(name, async () => {
      const items = await find().catch(() => []);
      if (!items.length) return;
      setState("going");
      let through = true;
      for (const item of items) through = (await send(item).catch(() => false)) && through;
      setState(through ? "sent" : "failed");
    });
  });
  return state;
}
