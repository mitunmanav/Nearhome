"use client";

import Link from "next/link";
import type { SyntheticEvent } from "react";

import { ReadAloud } from "@/features/aloud/read-aloud";
import { drawAddress } from "@/features/draw/address";
import { UnfinishedLine } from "@/features/kid/unfinished-line";
import { elderText } from "@/features/story/elder-text";
import { Empty } from "@/ui/layout";

import { freshPicture, freshStoryVoice, removeDrawing } from "./actions";
import { drawingsFor, type BookStory } from "./book-story";
import { Picture } from "./picture";
import { Voice } from "./voice";

type Props = {
  stories: BookStory[];
  role: "parent" | "child" | "grandparent";
  /** The language of the words around the stories. */
  language: string;
  actions?: { voice: typeof freshStoryVoice; picture: typeof freshPicture; remove: typeof removeDrawing };
};

const real = { voice: freshStoryVoice, picture: freshPicture, remove: removeDrawing };

/** One voice at a time. */
function onlyThis(event: SyntheticEvent<HTMLElement>) {
  event.currentTarget.querySelectorAll("audio").forEach((other) => other !== event.target && other.pause());
}

/** Stories and their drawings. A drawing closes the line of its story. */
export function Book({ stories, role, language, actions = real }: Props) {
  const { text, lang } = elderText(language);
  if (!stories.length) {
    return (
      <div lang={lang}>
        <Empty title={text.book.empty}>
          <p>{text.book.emptyMore}</p>
        </Empty>
      </div>
    );
  }

  return (
    // Two beside each other once the book itself has the room, wherever it stands.
    <div className="@container">
      <ul lang={lang} onPlayCapture={onlyThis} className="gap-6 @2xl:columns-2">
        {stories.map((story) => {
          const { shown, closed } = drawingsFor(story.drawings, role === "parent");
          const title = story.title ?? text.book.untitled;
          return (
            <li key={story.id} className="mb-6 break-inside-avoid rounded-3xl bg-sheet p-5">
              <div className="flex items-start gap-4">
                <UnfinishedLine done={1} open={!closed} closed={closed ? "before" : undefined} night={false} className="size-14 shrink-0" />
                <div className="min-w-0">
                  <h2 className="text-2xl wrap-anywhere">{title}</h2>
                  <p className="mt-1 text-soft wrap-anywhere">{text.book.told(story.teller, story.day)}</p>
                </div>
              </div>
              {story.voice && <Voice url={story.voice.url} until={story.voice.until} freshUrl={() => actions.voice(story.id)} text={text} />}
              {shown.length > 0 && (
                <ul className={`mt-4 grid items-start gap-3 ${shown.length > 1 ? "grid-cols-2" : ""}`}>
                  {shown.map((drawing) => (
                    <li key={drawing.id}>
                      <Picture
                        drawing={drawing}
                        alt={text.book.drawing(title)}
                        text={text}
                        freshUrl={() => actions.picture(drawing.id)}
                        remove={role === "parent" ? () => actions.remove(drawing.id) : undefined}
                      />
                      {drawing.aloud && role === "grandparent" && <ReadAloud drawingId={drawing.id} language={language} />}
                    </li>
                  ))}
                </ul>
              )}
              {!closed && role !== "grandparent" && (
                <Link href={drawAddress(story.id)} className="mt-3 inline-flex min-h-12 items-center font-semibold text-leaf underline underline-offset-4">
                  Draw the ending
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
