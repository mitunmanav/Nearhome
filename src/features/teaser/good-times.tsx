"use client";

import { useState, useTransition } from "react";

import { elderText } from "@/features/story/elder-text";
import type { DayPart } from "@/lib/supabase/types";
import { Problem } from "@/ui/layout";

import { saveGoodTimes } from "./actions";
import { dayParts, hereZone } from "./times";

type Props = { memberId: string; language: string; parts: DayPart[]; save?: typeof saveGoodTimes };

/** Three large buttons, once: when the grandparent is usually free. Each tap is saved at once. */
export function GoodTimes({ memberId, language, parts, save = saveGoodTimes }: Props) {
  const { text, lang } = elderText(language);
  const t = text.teaser;
  const [picked, setPicked] = useState<DayPart[]>(parts);
  const [failed, setFailed] = useState(false);
  const [, start] = useTransition();

  const toggle = (part: DayPart) => {
    const before = picked;
    const next = picked.includes(part) ? picked.filter((p) => p !== part) : dayParts.filter((p) => p === part || picked.includes(p));
    setPicked(next);
    setFailed(false);
    start(async () => {
      // This phone's zone, so that "evening" is the grandparent's own evening, also abroad.
      const ok = await save(memberId, next, hereZone()).catch(() => false);
      if (!ok) {
        setPicked(before);
        setFailed(true);
      }
    });
  };

  return (
    <section lang={lang} className="rounded-3xl bg-sheet p-5 md:p-6">
      <h2 className="text-2xl md:text-3xl">{t.free}</h2>
      <p className="mt-1 text-lg text-soft">{t.freeHow}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {dayParts.map((part) => {
          const on = picked.includes(part);
          return (
            <button
              key={part}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(part)}
              className={`flex min-h-16 items-center justify-center gap-3 rounded-2xl border-2 px-4 text-xl font-semibold transition-[transform,background-color] duration-150 ease-settle active:scale-[0.97] ${on ? "border-ink bg-ink text-sheet" : "border-line text-ink"}`}
            >
              <span aria-hidden="true" className={`grid size-7 shrink-0 place-items-center rounded-full border-2 ${on ? "border-lamp bg-lamp text-[#300c43]" : "border-line"}`}>
                {on && (
                  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                )}
              </span>
              {t[part]}
            </button>
          );
        })}
      </div>
      {failed && (
        <div className="mt-3">
          <Problem>{text.notNoted}</Problem>
        </div>
      )}
    </section>
  );
}
