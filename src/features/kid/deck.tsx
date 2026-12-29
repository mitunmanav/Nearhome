"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Ask, type AskProps } from "@/features/ask/ask";
import { englishBeside, englishOf } from "@/features/story/card-english";
import { useClip } from "@/features/story/use-clip";
import { htmlLang } from "@/lib/languages";
import type { Card, Word } from "@/lib/supabase/types";
import { clothLook, type Cloth } from "@/ui/art/cloth";
import { Hoop } from "@/ui/art/hoop";
import { Button, ButtonLink } from "@/ui/button";
import { Problem } from "@/ui/layout";
import { PlayMark } from "@/ui/play-mark";

import { restingEnd } from "./bedtime-end";

export type KidStory = {
  title: string;
  teller: string;
  language: string;
  stopAt: number;
  cards: (Pick<Card, "position" | "text_original" | "text_english"> & { start_seconds: number; end_seconds: number })[];
  words: Pick<Word, "position" | "word" | "romanised" | "meaning" | "start_seconds" | "end_seconds">[];
};

/** Per card position: whether its English clip is playing, and what a tap on its button does. */
export type SpokenEnglish = {
  cards: Partial<Record<number, { playing: boolean; tap: () => void }>>;
  /** Stops any English clip, for a page turn or the teller's voice. */
  stop: () => void;
};

type Props = {
  story: KidStory;
  url: string | null;
  cloth: Cloth;
  /** One picture for the whole story, or one for each card and the first for the rest. */
  pictures: ReactNode[];
  /** The teller's face for the last page. Only the made-up families have one, so a real family's hoop stays empty. */
  face?: ReactNode;
  bedtime?: string;
  ask?: AskProps | null;
  draw?: string;
  /** Only the demo's own cards pass this. Family pages never do. */
  english?: SpokenEnglish;
  /** A quiet way on under the last page. Only the sample stories pass one. */
  more?: ReactNode;
};

/** The button between the two arrows. */
const wide = "min-h-16 min-w-0 flex-1 text-lg max-[24rem]:px-3 sm:max-w-80 md:text-xl short:min-h-13";
const tints = ["bg-sky", "bg-mint", "bg-lilac"];
/** From this many letters on, a card's text is smaller on a phone, so that it fits without scrolling. */
const longText = 100;

/**
 * One story, one swipe at a time. The line around the picture grows with each page and never
 * closes: the missing piece is the ending, and only a call has it. On the last page the hoop is
 * empty for the same reason, or it shows the face of the one who knows.
 *
 * A phone has the picture on top, a tablet makes one tall page of both, and a wide screen opens
 * them like a book. The height is fixed, so the buttons below never leave the screen and only
 * a very long text scrolls inside its page. `--above` is what the frame around it takes.
 *
 * `ask` is missing for the sample family, who has nobody to ask. It is null for a grandparent
 * who isn't to be asked or called. `draw` is the way to the drawing screen.
 *
 * In a sample story (`ask.pretend`) one button on every page leads on, and it says where to.
 */
export function Deck({ story, url, cloth, pictures, face, bedtime, ask, draw, english, more }: Props) {
  const track = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const { play, stop, playing, problem } = useClip(url);
  const { lang, dir } = htmlLang(story.language);
  const last = 1 + story.cards.length + (story.words.length ? 1 : 0);
  const atEnd = page === last;
  const walk = ask?.pretend === true;
  // On a short phone the picture steps back on the words page, so all three words fit.
  const onWords = story.words.length > 0 && page === last - 1;
  const card = story.cards[page - 1];
  const picture = pictures.length > 1 && card ? pictures[(page - 1) % pictures.length] : pictures[0];

  const go = (to: number) => {
    const element = track.current;
    stop();
    english?.stop();
    element?.scrollTo({ left: to * element.clientWidth, behavior: "smooth" });
  };

  const onScroll = () => {
    const element = track.current;
    if (!element) return;
    const now = Math.round(element.scrollLeft / element.clientWidth);
    if (now === page) return;
    setPage(now);
    stop();
    english?.stop();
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

  const toggle = (name: string, from: number, to: number) => {
    if (playing === name) return stop();
    english?.stop();
    void play(name, from, to);
  };

  return (
    <div
      data-night={atEnd}
      className={`relative grid h-[max(100dvh_-_var(--above),25rem)] max-h-[70rem] grid-rows-[auto_minmax(0,1fr)_auto] transition-colors duration-500 landscape:max-h-[48rem] landscape:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] landscape:grid-rows-[minmax(0,1fr)_auto] short:h-[calc(100dvh_-_var(--above))] short:min-h-60 short:grid-cols-[auto_minmax(0,1fr)] ${atEnd ? "text-day" : ""}`}
    >
      <div aria-hidden="true" className={`fixed inset-0 -z-10 transition-colors duration-500 ${atEnd ? "bg-night" : "bg-day"}`} />
      {/* The page of the book. At the end it goes, and only the night is left. */}
      <div aria-hidden="true" className={`absolute inset-0 -z-[5] hidden rounded-[2rem] bg-sheet transition-opacity duration-500 md:block short:hidden ${atEnd ? "opacity-0" : ""}`} />

      <div
        aria-hidden="true"
        className={`stitched relative isolate grid place-items-center rounded-3xl py-4 text-day after:transition-opacity after:duration-500 md:rounded-b-none md:rounded-t-[2rem] md:py-8 landscape:row-span-2 landscape:rounded-l-[2rem] landscape:rounded-r-none landscape:py-0 short:rounded-3xl short:px-3 ${atEnd ? "after:opacity-0" : ""}`}
      >
        <div className={`absolute inset-0 -z-10 rounded-[inherit] transition-opacity duration-500 ${clothLook[cloth]} ${atEnd ? "opacity-0" : ""}`} />
        <Hoop dark done={page / last} lamp={atEnd} className={`${atEnd ? "w-[calc((100dvh_-_var(--above))*0.18)] [@media(orientation:portrait)_and_(max-height:48rem)]:w-[calc((100dvh_-_var(--above))*0.14)]" : `w-[min(70vw,(100dvh_-_var(--above))*0.5_-_4rem)] ${onWords ? "low:w-[calc((100dvh_-_var(--above))*0.12)]" : ""}`} ${atEnd ? "md:w-[min(64vw,(100dvh_-_var(--above))*0.3)]" : "md:w-[min(64vw,(100dvh_-_var(--above))*0.46)]"} landscape:w-[min(82%,34rem,(100dvh_-_var(--above))*0.86)] short:w-[min(34vw,(100dvh_-_var(--above))*0.9)]`}>
          {!atEnd && (
            <div key={pictures.length > 1 ? page : 0} className="transition-opacity duration-200 ease-settle *:size-full starting:opacity-0">
              {picture}
            </div>
          )}
          {atEnd && face && <div className="transition-opacity duration-500 ease-settle *:size-full starting:opacity-0">{face}</div>}
        </Hoop>
      </div>

      <div ref={track} onScroll={onScroll} className="no-scrollbar flex min-h-0 snap-x mask-b-from-[calc(100%_-_1.25rem)] snap-mandatory overflow-x-auto overscroll-x-contain">
        <Slide label="The story">
          <h1 className={`wrap-anywhere md:text-6xl lg:text-[3.6rem] short:text-3xl ${story.title.length > 40 ? "text-3xl" : "text-[2.6rem]"}`}>{story.title}</h1>
          <p className="mt-2 text-xl text-soft short:text-lg">{story.teller} tells it</p>
          {walk && bedtime && (
            <Link href={bedtime} className="mt-3 inline-flex min-h-12 items-center self-start font-semibold text-leaf underline underline-offset-4 hover:text-ink short:mt-1">
              Listen at bedtime
            </Link>
          )}
        </Slide>

        {story.cards.map((card) => {
          const beside = englishBeside(card, story.language);
          const main = beside ?? card.text_original;
          const spoken = englishOf(card, story.language) ? english?.cards[card.position] : undefined;
          return (
            <Slide key={card.position} label={`Card ${card.position}`}>
              <p
                className={`font-heading leading-tight font-bold wrap-anywhere md:text-4xl lg:text-[2.4rem] short:text-xl ${main.length > longText ? "text-[clamp(1.2rem,5.2vw,1.45rem)]" : "text-[clamp(1.45rem,6.6vw,1.8rem)]"}`}
              >
                {main}
              </p>
              {beside && (
                <p lang={lang} dir={dir} className={`mt-3 text-soft wrap-anywhere md:mt-5 md:text-2xl short:mt-2 short:text-base ${card.text_original.length > longText ? "text-base" : "text-lg"}`}>
                  {card.text_original}
                </p>
              )}
              {spoken && (
                <button
                  type="button"
                  onClick={() => {
                    stop();
                    spoken.tap();
                  }}
                  className="mt-3 inline-flex min-h-11 items-center gap-2 self-start rounded-full bg-sheet px-4 text-base font-semibold text-ink shadow-[0_2px_1px_#49206a12,inset_0_0_0_1px_var(--color-line)] transition-transform ease-settle active:scale-[0.97] short:mt-2 short:min-h-11 short:text-sm"
                >
                  <PlayMark playing={spoken.playing} small />
                  In English
                </button>
              )}
            </Slide>
          );
        })}

        {story.words.length > 0 && (
          <Slide label="Words">
            <h2 className="text-3xl wrap-anywhere md:text-4xl low:text-2xl short:text-2xl">Say it like {story.teller}</h2>
            <ul className="mt-4 flex flex-col gap-3 md:mt-6 low:mt-2 low:gap-2 short:mt-2 short:gap-2">
              {story.words.map((word, i) => {
                const { start_seconds: from, end_seconds: to } = word;
                const name = `word ${word.position}`;
                const audible = url !== null && from !== null && to !== null;
                return (
                  <li key={word.position} className="min-w-0">
                    <button
                      type="button"
                      disabled={!audible}
                      // A little room on both sides, so the word isn't clipped.
                      onClick={() => toggle(name, Math.max(0, (from ?? 0) - 0.12), (to ?? 0) + 0.12)}
                      className={`flex w-full items-center gap-4 rounded-3xl py-3 pr-5 pl-3 text-left text-ink transition-transform ease-settle active:scale-[0.98] max-md:py-2 short:py-2 ${tints[i % tints.length]}`}
                    >
                      {audible && (
                        <span className={`grid size-12 shrink-0 place-items-center rounded-full transition-colors max-md:size-10 short:size-10 ${playing === name ? "bg-ink text-sheet" : "bg-lamp text-[#300c43]"}`}>
                          <PlayMark playing={playing === name} small />
                        </span>
                      )}
                      {/* On a phone, upright or on its side, the word and its meaning share a line, so three words fit without scrolling. */}
                      <span className="min-w-0 max-md:flex max-md:flex-wrap max-md:items-baseline max-md:gap-x-2 short:flex short:flex-wrap short:items-baseline short:gap-x-2">
                        <span lang={lang} className="block text-xl leading-snug font-bold wrap-anywhere md:text-2xl">
                          {word.word}
                        </span>
                        <span className="block text-soft wrap-anywhere md:text-lg">
                          {word.romanised && `${word.romanised}, `}
                          {word.meaning}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Slide>
        )}

        <Slide label={ask === null ? "The end for now" : "And then?"}>
          <h2 className="text-[2.6rem] low:text-3xl md:text-7xl short:text-4xl">{ask === null ? restingEnd.title : "And then?"}</h2>
          <p className="mt-2 text-xl low:mt-1 low:text-lg md:mt-4 md:text-2xl">{ask === null ? restingEnd.more : `Only ${story.teller} knows the ending.`}</p>
          {ask !== null && (
            <p className={`mt-2 text-lg text-day/80 md:text-xl ${ask ? "[@media(orientation:portrait)_and_(max-height:48rem)]:hidden" : ""}`}>
              {ask ? `Ask, or call ${story.teller} and find out what happened.` : `Ask a grown-up to call ${story.teller}, and find out what happened.`}
            </p>
          )}
          {ask && (
            <div className="mt-4 low:mt-2 md:mt-8 short:mt-3">
              <Ask {...ask} teller={story.teller} />
            </div>
          )}
          {/* For a family that called on a normal phone, or that doesn't call. */}
          {(draw || more) && (
            <div className="mt-2 flex flex-wrap items-center gap-x-6">
              {draw && (
                <Link href={draw} className="inline-flex min-h-13 items-center text-lg font-semibold text-day underline underline-offset-4">
                  {ask === null ? "Draw what you think" : "Heard the ending? Draw it"}
                </Link>
              )}
              {more}
            </div>
          )}
        </Slide>
      </div>

      {problem && (
        <div className="absolute inset-x-3 bottom-24 z-10 rounded-2xl bg-sheet shadow-lg shadow-ink/15 landscape:left-[45%]">
          <Problem>The voice didn&apos;t play. Check the internet, then tap again.</Problem>
        </div>
      )}

      {/* What the page is for stands between the two arrows, always at the same place under the thumb. */}
      <div className="flex min-h-20 items-center justify-between gap-3 pt-3 md:px-8 md:pt-2 md:pb-8 landscape:col-start-2 short:min-h-0 short:px-4 short:pt-1 short:pb-0">
        <Step label="Back" flip hidden={page === 0} onClick={() => go(page - 1)} />
        {walk && page === 0 && (
          <Button onClick={() => go(1)} data-next="" className={wide}>
            Read the cards
          </Button>
        )}
        {walk && onWords && (
          <Button onClick={() => go(last)} data-next="" className={wide}>
            And then?
          </Button>
        )}
        {!walk && page === 0 && bedtime && (
          <ButtonLink href={bedtime} className={wide}>
            Listen at bedtime
          </ButtonLink>
        )}
        {card && url && (
          <BigPlay
            on={playing === `card ${card.position}`}
            label={`Hear ${story.teller}`}
            onClick={() => toggle(`card ${card.position}`, card.start_seconds, Math.min(card.end_seconds, story.stopAt))}
          />
        )}
        <Step label="Next" word={walk} hidden={atEnd || (walk && !card)} onClick={() => go(page + 1)} />
      </div>
    </div>
  );
}

function Slide({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="flex w-full shrink-0 snap-center snap-always flex-col justify-center-safe overflow-y-auto overscroll-y-contain px-1 pt-3 pb-6 md:px-12 landscape:px-10 low:pt-2 low:pb-3 short:px-5 short:pt-1 short:pb-4">
      {children}
    </section>
  );
}

function BigPlay({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-16 min-w-0 flex-1 items-center justify-center gap-2.5 rounded-full px-4 max-[24rem]:px-2 transition-[transform,background-color] duration-150 ease-settle active:scale-[0.97] sm:max-w-80 short:min-h-13 ${on ? "bg-ink text-sheet" : "bg-lamp text-[#300c43] shadow-[inset_0_-3px_0_var(--color-lamp-deep)]"}`}
    >
      <span className="shrink-0">
        <PlayMark playing={on} />
      </span>
      <span className="line-clamp-2 min-w-0 text-left text-lg leading-tight font-semibold wrap-anywhere md:text-xl">{on ? "Stop" : label}</span>
    </button>
  );
}

/** An arrow. With `word` its name stands beside it. */
function Step({ label, word = false, flip = false, hidden, onClick }: { label: string; word?: boolean; flip?: boolean; hidden: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={hidden}
      className={`flex h-14 shrink-0 items-center justify-center gap-1 rounded-full border-2 border-current transition-[transform,opacity] duration-150 ease-settle active:scale-95 disabled:opacity-0 md:h-16 short:h-12 ${word ? "pr-2.5 pl-4 text-lg font-semibold" : "w-14 md:w-16 short:w-12"}`}
    >
      {word && label}
      <svg viewBox="0 0 24 24" className={`size-7 ${flip ? "-scale-x-100" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m9 5 7 7-7 7" />
      </svg>
    </button>
  );
}
