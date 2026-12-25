"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";

import { UnfinishedLine } from "@/features/kid/unfinished-line";
import { elderText } from "@/features/story/elder-text";

import { checkDrawing } from "./actions";
import type { NewestDrawing } from "./book-story";

const checkEveryMs = 60_000;

/** The last drawing opened from here, on this phone. Without storage the card just stays for its week. */
const seenKey = "nearhome-drawing-seen";
const readSeen = () => {
  try {
    return localStorage.getItem(seenKey) ?? "";
  } catch {
    return "";
  }
};
const noteSeen = (id: string) => {
  try {
    localStorage.setItem(seenKey, id);
  } catch {}
};
const never = () => () => undefined;

type Props = {
  language: string;
  newest: NewestDrawing | null;
  /** While the microphone is on, or during a call: nothing to see. */
  quiet: boolean;
  check?: typeof checkDrawing;
};

/** "Meera made a drawing for your story", on the grandparent's screen until they open the book. */
export function NewDrawing({ language, newest, quiet, check = checkDrawing }: Props) {
  const [latest, setLatest] = useState(newest);
  const seen = useSyncExternalStore(never, readSeen, () => null);

  useEffect(() => {
    if (quiet) return;
    // As with questions: not a page refresh, because a story may be waiting on this page.
    const look = async () => {
      if (document.visibilityState !== "visible") return;
      const found = await check().catch(() => undefined);
      // The same drawing comes with a new address each time. Loading it again would only cost data.
      if (found !== undefined) setLatest((old) => (old && old.id === found?.id ? old : found));
    };
    const timer = setInterval(look, checkEveryMs);
    document.addEventListener("visibilitychange", look);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [quiet, check]);

  if (!latest || seen === null || seen === latest.id) return null;
  const { text, lang } = elderText(language);
  return (
    <Link
      href="/book"
      lang={lang}
      onClick={() => noteSeen(latest.id)}
      className={`animate-arrive mx-auto mb-10 flex w-full max-w-3xl items-center gap-4 rounded-3xl md:gap-6 bg-night p-5 text-day no-underline transition-transform active:scale-[0.98] ${quiet ? "invisible" : ""}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- a private address that changes each time, already small */}
      <img src={latest.url} alt="" width={latest.width} height={latest.height} className="aspect-4/5 h-auto w-28 shrink-0 rounded-2xl bg-sheet object-contain min-[375px]:w-32 md:w-40" />
      <span className="flex min-w-0 flex-col items-start gap-2">
        <UnfinishedLine night width={4} done={1} open={false} closed="before" className="size-10 shrink-0" />
        <span className="font-heading text-xl leading-tight font-bold wrap-anywhere md:text-2xl">{latest.by ? text.book.drew(latest.by) : text.book.drewNew}</span>
        <span className="text-lg leading-snug font-semibold underline underline-offset-4">{text.book.see}</span>
      </span>
    </Link>
  );
}
