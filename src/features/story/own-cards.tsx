"use client";

import { useState, useTransition } from "react";

import { htmlLang } from "@/lib/languages";
import type { Card } from "@/lib/supabase/types";
import { Button } from "@/ui/button";
import { Problem } from "@/ui/layout";
import { PlayMark } from "@/ui/play-mark";

import { markCard } from "./actions";
import { elderText, type ElderText } from "./elder-text";
import { useClip } from "./use-clip";

export type OwnCard = Pick<Card, "id" | "text_original" | "start_seconds" | "end_seconds" | "marked_at">;

type Props = {
  cards: OwnCard[];
  /** The language the story was told in. The grandparent's own may be another one by now. */
  storyLanguage: string;
  language: string;
  url: string | null;
  mark?: typeof markCard;
};

/** The grandparent reads what the computer wrote of their own story, and can say that it heard wrong. */
export function OwnCards({ cards, storyLanguage, language, url, mark = markCard }: Props) {
  const { text } = elderText(language);
  const { play, stop, playing, problem } = useClip(url);

  if (!cards.length) return <p className="text-lg text-soft">{text.own.none}</p>;
  return (
    <>
      {problem && <Problem>{text.book.noVoice}</Problem>}
      <ol className="mt-6 grid items-start gap-4 md:grid-cols-2 lg:gap-5 xl:grid-cols-3">
        {cards.map((card) => {
          const { start_seconds: from, end_seconds: to } = card;
          const isPlaying = playing === card.id;
          return (
            <OwnCardRow key={card.id} card={card} storyLanguage={storyLanguage} text={text} mark={mark}>
              {url && from !== null && to !== null && (
                <button
                  type="button"
                  onClick={() => (isPlaying ? stop() : void play(card.id, from, to))}
                  aria-label={isPlaying ? text.pause : text.listen}
                  className="grid size-16 shrink-0 place-items-center rounded-full bg-lamp text-[#300c43] transition-transform active:scale-95"
                >
                  <PlayMark playing={isPlaying} />
                </button>
              )}
            </OwnCardRow>
          );
        })}
      </ol>
    </>
  );
}

type RowProps = { card: OwnCard; storyLanguage: string; text: ElderText; mark: typeof markCard; children: React.ReactNode };

function OwnCardRow({ card, storyLanguage, text, mark, children }: RowProps) {
  const [marked, setMarked] = useState(card.marked_at !== null);
  const [failed, setFailed] = useState(false);
  const [busy, start] = useTransition();
  const { lang, dir } = htmlLang(storyLanguage);

  const change = () =>
    start(async () => {
      const done = await mark(card.id, !marked).catch(() => false);
      setFailed(!done);
      if (done) setMarked(!marked);
    });

  return (
    <li className={`rounded-3xl border-2 bg-sheet p-5 ${marked ? "border-lamp-deep" : "border-transparent"}`}>
      <div className="flex items-start gap-4">
        {children}
        <p lang={lang} dir={dir} className="min-w-0 flex-1 text-xl wrap-anywhere">
          {card.text_original}
        </p>
      </div>
      <p aria-live="polite" className="mt-3 text-lg font-semibold empty:hidden">
        {marked && text.own.marked}
      </p>
      <Button look={marked ? "quiet" : "plain"} className="mt-3 min-h-16 text-lg" disabled={busy} onClick={change}>
        {marked ? text.own.undo : text.own.wrong}
      </Button>
      {failed && <Problem>{text.notNoted}</Problem>}
    </li>
  );
}
