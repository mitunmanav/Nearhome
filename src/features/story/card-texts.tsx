"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";

import { htmlLang } from "@/lib/languages";
import type { Card, Word } from "@/lib/supabase/types";
import { Button } from "@/ui/button";
import { Field, TextArea } from "@/ui/field";
import { Problem } from "@/ui/layout";

import { saveCardText, saveWord } from "./actions";
import { englishBeside } from "./card-english";
import { endsInTime } from "./shape";

export type ReviewCard = Pick<Card, "id" | "position" | "text_original" | "text_english" | "end_seconds" | "marked_at">;
export type ReviewWord = Pick<Word, "id" | "position" | "word" | "romanised" | "meaning">;

const noAnswer = "That didn't go through. Check the internet, then try again.";

/** One form that opens under its button, and one save. When it worked, the keyboard goes back to the button. */
function useCorrection() {
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  const run = (save: () => Promise<string | undefined>) =>
    start(async () => {
      const failed = await save().catch(() => noAnswer);
      setProblem(failed ?? "");
      if (failed) return;
      setOpen(false);
      button.current?.focus();
    });
  return { button, open, setOpen, problem, busy, run };
}

type CardsProps = { cards: ReviewCard[]; language: string; stopAt: number | null; tellerName: string; save?: typeof saveCardText };

/** What the computer wrote, with a way to put it right. The recording never changes. */
export function CardTexts({ cards, language, stopAt, tellerName, save = saveCardText }: CardsProps) {
  const marked = cards.filter((card) => card.marked_at).length;
  return (
    <section>
      <h2 className="text-2xl md:text-3xl">Cards</h2>
      <p className="mt-1 mb-3 text-soft">
        {marked > 0
          ? `${tellerName} says that the computer heard ${marked === 1 ? "a card" : `${marked} cards`} wrong. Listen again, and correct the text.`
          : "A computer wrote these and can mishear. The recording stays as it is."}
      </p>
      <ol className="grid items-start gap-3 md:max-lg:grid-cols-2">
        {cards.map((card) => (
          <CardText key={card.id} card={card} language={language} later={stopAt !== null && card.end_seconds !== null && !endsInTime(card.end_seconds, stopAt)} save={save} />
        ))}
      </ol>
    </section>
  );
}

type CardProps = { card: ReviewCard; language: string; later: boolean; save: typeof saveCardText };

function CardText({ card, language, later, save }: CardProps) {
  const { button, open, setOpen, problem, busy, run } = useCorrection();
  const { lang, dir } = htmlLang(language);
  const english = englishBeside(card, language);

  return (
    <li className={`min-w-0 rounded-2xl bg-sheet px-5 py-4 ${open ? "md:max-lg:col-span-2" : ""} ${card.marked_at ? "border-2 border-lamp-deep" : ""}`}>
      {later && <p className="mb-1 text-sm font-semibold text-soft">Kept for the call. The story room doesn&apos;t show this card.</p>}
      {english && <p className="wrap-anywhere">{english}</p>}
      <p lang={lang} dir={dir} className="mt-1 text-soft wrap-anywhere">
        {card.text_original}
      </p>
      {card.marked_at && <p className="mt-2 font-semibold">The computer heard this wrong.</p>}
      <div className="flex flex-wrap gap-x-4">
        <Button ref={button} look="quiet" className="-ml-3" aria-expanded={open} onClick={() => setOpen(!open)}>
          Correct the text
        </Button>
        {card.marked_at && !open && (
          <Button look="quiet" disabled={busy} onClick={() => run(() => save(card.id, card.text_original, card.text_english ?? ""))}>
            It is right as it is
          </Button>
        )}
      </div>
      {open && <CardForm card={card} language={language} later={later} busy={busy} onSave={(text, english) => run(() => save(card.id, text, english))} />}
      {problem && <Problem>{problem}</Problem>}
    </li>
  );
}

function CardForm({ card, language, later, busy, onSave }: { card: ReviewCard; language: string; later: boolean; busy: boolean; onSave: (text: string, english: string) => void }) {
  const [text, setText] = useState(card.text_original);
  const [english, setEnglish] = useState(card.text_english ?? "");
  const { lang, dir } = htmlLang(language);
  const inEnglish = language === "en-IN";

  const submit = (event: FormEvent) => {
    event.preventDefault();
    // A story told in English has the same words twice, or once.
    onSave(text, inEnglish ? (card.text_english ? text : "") : english);
  };

  return (
    <form onSubmit={submit} className="animate-arrive mt-1 flex flex-col gap-4 border-t-2 border-line pt-4">
      {/* It opens because somebody just asked for it. */}
      <TextArea autoFocus label="What was really said" lang={lang} dir={dir} value={text} onChange={(event) => setText(event.target.value)} maxLength={2000} required />
      {!inEnglish && <TextArea label="In English" value={english} onChange={(event) => setEnglish(event.target.value)} maxLength={2000} />}
      {!later && <p className="text-sm text-soft">Only write what this card says in the recording. The ending is for the call.</p>}
      <Button type="submit" look="plain" className="self-start" disabled={busy || !text.trim()}>
        {busy ? "Saving" : "Save"}
      </Button>
    </form>
  );
}

export function WordTexts({ words, language, save = saveWord }: { words: ReviewWord[]; language: string; save?: typeof saveWord }) {
  return (
    <section>
      <h2 className="mb-3 text-2xl md:text-3xl">Words to learn</h2>
      <ul className="flex flex-wrap items-start gap-3">
        {words.map((word) => (
          <WordText key={word.id} word={word} language={language} save={save} />
        ))}
      </ul>
    </section>
  );
}

function WordText({ word, language, save }: { word: ReviewWord; language: string; save: typeof saveWord }) {
  const { button, open, setOpen, problem, busy, run } = useCorrection();
  const [draft, setDraft] = useState({ word: word.word, romanised: word.romanised ?? "", meaning: word.meaning });
  const { lang, dir } = htmlLang(language);
  const field = (name: keyof typeof draft) => ({ value: draft[name], onChange: (event: React.ChangeEvent<HTMLInputElement>) => setDraft((old) => ({ ...old, [name]: event.target.value })) });

  return (
    <li className={`rounded-2xl bg-sheet px-5 py-3 ${open ? "w-full" : ""}`}>
      <span lang={lang} dir={dir} className="block text-xl font-semibold wrap-anywhere">
        {word.word}
      </span>
      <span className="block text-soft wrap-anywhere">
        {word.romanised && `${word.romanised}, `}
        {word.meaning}
      </span>
      <Button ref={button} look="quiet" className="-ml-3" aria-expanded={open} aria-label={`Correct ${word.meaning}`} onClick={() => setOpen(!open)}>
        Correct
      </Button>
      {open && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            run(() => save(word.id, draft.word, draft.romanised, draft.meaning));
          }}
          className="animate-arrive flex flex-col gap-4 border-t-2 border-line pt-4 pb-2"
        >
          <Field autoFocus label="Word" lang={lang} dir={dir} maxLength={60} required {...field("word")} />
          <Field label="How it sounds, in English letters" maxLength={60} {...field("romanised")} />
          <Field label="What it means" maxLength={120} required {...field("meaning")} />
          <Button type="submit" look="plain" className="self-start" disabled={busy}>
            {busy ? "Saving" : "Save"}
          </Button>
        </form>
      )}
      {problem && <Problem>{problem}</Problem>}
    </li>
  );
}
