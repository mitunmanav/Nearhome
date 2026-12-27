"use client";

import Link from "next/link";
import type { ReactNode, SyntheticEvent } from "react";

import { ReadAloud } from "@/features/aloud/read-aloud";
import { drawAddress } from "@/features/draw/address";
import { elderText } from "@/features/story/elder-text";
import { clothLook, type Cloth } from "@/ui/art/cloth";
import { Hoop } from "@/ui/art/hoop";
import { clothOf, Place, placeFor } from "@/ui/art/places";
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
  /** A picture that belongs to one story, by its id. Only the sample has one. */
  covers?: Record<string, ReactNode>;
  actions?: { voice: typeof freshStoryVoice; picture: typeof freshPicture; remove: typeof removeDrawing };
  /** Where an undrawn story sends the child. */
  drawAt?: (storyId: string) => string;
  /**
   * Many stories to choose from, as in the sample book: small covers, each in the cloth given here, up
   * to three beside each other and read from left to right. A family's own book keeps its columns.
   */
  shelf?: Record<string, Cloth>;
};

const real = { voice: freshStoryVoice, picture: freshPicture, remove: removeDrawing };

/** One voice at a time. */
function onlyThis(event: SyntheticEvent<HTMLElement>) {
  event.currentTarget.querySelectorAll("audio").forEach((other) => other !== event.target && other.pause());
}

/**
 * Stories and their drawings. A drawing closes the line of its story. One column on a phone, then
 * two, then three. A single story opens like a book instead, with the drawing on the right page.
 */
export function Book({ stories, role, language, covers, actions = real, drawAt = drawAddress, shelf }: Props) {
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
      <ul
        lang={lang}
        onPlayCapture={onlyThis}
        className={shelf ? "grid gap-5 @2xl:grid-cols-2 @4xl:grid-cols-3" : "gap-5 @2xl:not-has-[>li:only-child]:columns-2 @5xl:not-has-[>li:only-child]:columns-3"}
      >
        {stories.map((story) => {
          const { shown, closed } = drawingsFor(story.drawings, role === "parent");
          const title = story.title?.trim() || text.book.untitled;
          const place = placeFor(story.id);
          const cloth = shelf?.[story.id] ?? (covers?.[story.id] ? "peacock" : clothOf(place));
          return (
            <li key={story.id} className={`overflow-hidden rounded-3xl bg-sheet ${shelf ? "flex flex-col" : "mb-5 break-inside-avoid @2xl:only:grid @2xl:only:grid-cols-2"}`}>
              <div className={`stitched flex items-center gap-4 p-5 text-day ${shelf ? "@4xl:min-h-72 @4xl:flex-col @4xl:items-start @4xl:p-6" : "@2xl:flex-col @2xl:items-start @2xl:justify-between @2xl:p-8"} ${clothLook[cloth]}`}>
                <Hoop dark closed={closed} className={shelf ? "w-24 @2xl:w-28 @4xl:w-32" : "w-24 @2xl:w-[min(100%,18rem)]"}>
                  {covers?.[story.id] ?? <Place name={place} />}
                </Hoop>
                <div className="min-w-0">
                  <h2 className={`wrap-anywhere ${shelf ? "" : "@2xl:text-4xl"} ${title.length > 40 ? "text-xl" : "text-2xl"}`}>{title}</h2>
                  {story.english && (
                    <p lang="en" className="mt-1 text-lg leading-snug font-semibold wrap-anywhere">
                      {story.english}
                    </p>
                  )}
                  <p className="mt-1 leading-snug text-day/90 wrap-anywhere">{text.book.told(story.teller, story.day)}</p>
                </div>
              </div>
              <div className={`min-w-0 px-5 pt-1 pb-5 empty:hidden ${shelf ? "@4xl:px-6" : "@2xl:p-6"}`}>
                {story.voice && <Voice url={story.voice.url} until={story.voice.until} freshUrl={() => actions.voice(story.id)} text={text} />}
                {shown.length > 0 && (
                  <ul className={`mt-4 grid items-start gap-3 ${shown.length > 1 ? "grid-cols-2" : shelf ? "@2xl:grid-cols-2" : ""}`}>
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
                  <Link href={drawAt(story.id)} className="mt-3 inline-flex min-h-12 items-center font-semibold text-leaf underline underline-offset-4">
                    Draw the ending
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
