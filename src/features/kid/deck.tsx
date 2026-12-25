"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Ask, type AskProps } from "@/features/ask/ask";
import { useClip } from "@/features/story/use-clip";
import { htmlLang } from "@/lib/languages";
import type { Card, Word } from "@/lib/supabase/types";
import { ButtonLink } from "@/ui/button";
import { Problem } from "@/ui/layout";
import { PlayMark } from "@/ui/play-mark";

import { restingEnd } from "./bedtime-end";
import { UnfinishedLine } from "./unfinished-line";

export type KidStory = {
  title: string;
  teller: string;
  language: string;
  stopAt: number;
  cards: (Pick<Card, "position" | "text_original" | "text_english"> & { start_seconds: number; end_seconds: number })[];
  words: Pick<Word, "position" | "word" | "romanised" | "meaning" | "start_seconds" | "end_seconds">[];
};

/**
 * One story, one swipe at a time. The line on top grows with each page and
 * never closes: the missing piece is the ending, and only a call has it.
 *
 * `ask` is missing for the sample family, who has nobody to ask. It is null for a grandparent
 * who isn't to be asked or called. `draw` is the way to the drawing screen.
 */
export function Deck({ story, url, bedtime, ask, draw }: { story: KidStory; url: string | null; bedtime?: string; ask?: AskProps | null; draw?: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const { play, stop, playing, problem } = useClip(url);
  const { lang, dir } = htmlLang(story.language);
  const last = 1 + story.cards.length + (story.words.length ? 1 : 0);
  const atEnd = page === last;

  const go = (to: number) => {
    const element = track.current;
    element?.scrollTo({ left: to * element.clientWidth, behavior: "smooth" });
  };

  const onScroll = () => {
    const element = track.current;
    if (!element) return;
    const now = Math.round(element.scrollLeft / element.clientWidth);
    if (now === page) return;
    setPage(now);
    stop();
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const by = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
      const element = track.current;
      if (!by || !element || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.target instanceof Element && event.target.closest("input, textarea, select, audio")) return;
      event.preventDefault();
      // A key turns the page at once. Sliding is for the finger and the buttons.
      element.scrollTo({ left: (Math.round(element.scrollLeft / element.clientWidth) + by) * element.clientWidth, behavior: "instant" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const toggle = (name: string, from: number, to: number) => (playing === name ? stop() : void play(name, from, to));

  return (
    <div data-night={atEnd} // The line stands above the pages, and beside them on a wide screen or a phone on its side.
      // On its side a phone has little height, so there a long page scrolls and the buttons stay in sight.
      className={`-mx-5 flex flex-1 flex-col transition-colors duration-500 landscape:grid landscape:grid-cols-[auto_minmax(0,1fr)] landscape:grid-rows-[minmax(0,1fr)_auto] short:h-[calc(100dvh-5.5rem)] short:flex-none ${atEnd ? "text-day" : ""}`}
    >
      <div aria-hidden="true" className={`fixed inset-0 -z-10 transition-colors duration-500 ${atEnd ? "bg-night" : "bg-day"}`} />
      <UnfinishedLine done={page / last} open={atEnd} className="mx-auto size-24 md:size-40 landscape:row-span-2 landscape:mx-5 landscape:size-[min(20rem,28vw,45dvh)] landscape:self-center" />

      <div ref={track} onScroll={onScroll} className="no-scrollbar flex flex-1 snap-x snap-mandatory overflow-x-auto overscroll-x-contain">
        <Slide label="The story">
          <h1 className="text-[2.6rem] wrap-anywhere lg:text-6xl short:text-4xl">{story.title}</h1>
          <p className="mt-2 text-xl text-soft">{story.teller} tells it</p>
          {bedtime && (
            <ButtonLink href={bedtime} className="mt-8 min-h-16 self-start px-8 text-xl short:mt-4 short:min-h-13">
              Listen at bedtime
            </ButtonLink>
          )}
        </Slide>

        {story.cards.map((card) => (
          <Slide key={card.position} label={`Card ${card.position}`}>
            <p className="font-heading text-[1.9rem] leading-tight font-bold wrap-anywhere md:text-4xl lg:text-[2.6rem] short:text-xl">{card.text_english ?? card.text_original}</p>
            {card.text_english && (
              <p lang={lang} dir={dir} className="mt-4 text-xl text-soft wrap-anywhere md:text-2xl short:mt-2 short:text-base">
                {card.text_original}
              </p>
            )}
            {url && (
              <BigPlay
                on={playing === `card ${card.position}`}
                label={`Hear ${story.teller}`}
                onClick={() => toggle(`card ${card.position}`, card.start_seconds, Math.min(card.end_seconds, story.stopAt))}
              />
            )}
          </Slide>
        ))}

        {story.words.length > 0 && (
          <Slide label="Words">
            <h2 className="text-[2.2rem] short:text-2xl">Say it like {story.teller}</h2>
            <ul className="mt-6 flex flex-col gap-3 short:mt-3 short:grid short:grid-cols-3">
              {story.words.map((word) => {
                const { start_seconds: from, end_seconds: to } = word;
                const name = `word ${word.position}`;
                return (
                  <li key={word.position} className="min-w-0">
                    <button
                      type="button"
                      disabled={!url || from === null || to === null}
                      // A little room on both sides, so the word isn't clipped.
                      onClick={() => toggle(name, Math.max(0, (from ?? 0) - 0.12), (to ?? 0) + 0.12)}
                      className={`w-full rounded-3xl px-5 py-4 text-left transition-[transform,background-color] active:scale-[0.98] ${playing === name ? "bg-lamp" : "bg-sheet"}`}
                    >
                      <span lang={lang} className="block text-2xl font-bold wrap-anywhere">
                        {word.word}
                      </span>
                      <span className="text-lg text-soft wrap-anywhere">
                        {word.romanised && `${word.romanised}, `}
                        {word.meaning}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Slide>
        )}

        <Slide label={ask === null ? "The end for now" : "And then?"}>
          <h2 className="text-[3.4rem] short:text-4xl">{ask === null ? restingEnd.title : "And then?"}</h2>
          <p className="mt-4 text-2xl short:mt-2 short:text-xl">{ask === null ? restingEnd.more : `Only ${story.teller} knows the ending.`}</p>
          {ask !== null && (
            <p className="mt-2 text-xl text-day/80">
              {ask ? `Ask, or call ${story.teller} and find out what happened.` : `Ask a grown-up to call ${story.teller}, and find out what happened.`}
            </p>
          )}
          {ask && (
            <div className="mt-8 short:mt-4">
              <Ask {...ask} teller={story.teller} />
            </div>
          )}
          {/* For a family that called on a normal phone, or that doesn't call. */}
          {draw && (
            <Link href={draw} className="mt-6 inline-flex min-h-13 items-center self-start text-lg font-semibold text-day underline underline-offset-4">
              {ask === null ? "Draw what you think" : "Heard the ending? Draw it"}
            </Link>
          )}
        </Slide>
      </div>

      {problem && (
        <div className="px-5 landscape:col-start-2">
          <Problem>The voice didn&apos;t play. Check the internet, then tap again.</Problem>
        </div>
      )}

      <div className="flex justify-between px-5 pt-4 landscape:col-start-2 short:pt-1">
        <Step label="Back" flip hidden={page === 0} onClick={() => go(page - 1)} />
        <Step label="Next" hidden={atEnd} onClick={() => go(page + 1)} />
      </div>
    </div>
  );
}

function Slide({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="flex w-full shrink-0 snap-center snap-always flex-col justify-center-safe overflow-y-auto px-5 py-4 *:max-w-2xl short:py-1">
      {children}
    </section>
  );
}

function BigPlay({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="mt-8 flex items-center gap-4 self-start short:mt-3">
      <span className={`grid size-20 shrink-0 place-items-center short:size-14 rounded-full transition-[transform,background-color] active:scale-95 ${on ? "bg-ink text-sheet" : "bg-lamp"}`}>
        <PlayMark playing={on} />
      </span>
      <span className="text-left text-xl font-semibold wrap-anywhere">{on ? "Stop" : label}</span>
    </button>
  );
}

function Step({ label, flip = false, hidden, onClick }: { label: string; flip?: boolean; hidden: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={hidden}
      className="grid size-16 place-items-center short:size-12 rounded-full border-2 border-current transition-[transform,opacity] duration-200 active:scale-95 disabled:opacity-0"
    >
      <svg viewBox="0 0 24 24" className={`size-7 ${flip ? "-scale-x-100" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m9 5 7 7-7 7" />
      </svg>
    </button>
  );
}
